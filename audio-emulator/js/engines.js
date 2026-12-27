/* ============================================================================
   Audio & Music DSP Studio — Pure-JS DSP, Acoustics & Music Theory Engines
   Zero dependencies, works identically in Browser & Node.js.
   Exports: window.AudioEngines (globalThis.AudioEngines)
   ============================================================================ */
(function (global) {
  'use strict';

  const TWO_PI = Math.PI * 2;
  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const SPEED_OF_SOUND_MS = 343.0; // m/s at 20 °C

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function dbToLin(db) {
    return Math.pow(10, db / 20);
  }

  function linToDb(lin, floorDb) {
    const floor = floorDb === undefined ? -96 : floorDb;
    if (lin <= 0) return floor;
    return Math.max(floor, 20 * Math.log10(lin));
  }

  /* --------------------------------------------------------------------------
     1. SYNTHESIZER WAVEFORMS, ADSR ENVELOPE & RESONANT LPF (PURE-JS PREVIEW)
     -------------------------------------------------------------------------- */
  function synthWaveform(type, phaseRad) {
    // Normalize phase to [0, 1)
    let p = (phaseRad / TWO_PI) % 1;
    if (p < 0) p += 1;
    switch (type) {
      case 'square':
        return p < 0.5 ? 1 : -1;
      case 'triangle':
        return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
      case 'sawtooth':
        return 2 * p - 1;
      case 'sine':
      default:
        return Math.sin(TWO_PI * p);
    }
  }

  /**
   * Evaluate ADSR envelope amplitude in [0, 1] at time t (seconds).
   * Note is held from t = 0 to t = holdDur, then released.
   */
  function evalADSR(t, env, holdDur) {
    const a = Math.max(0.001, Number(env.attack) || 0.01);
    const d = Math.max(0.001, Number(env.decay) || 0.1);
    const s = clamp(Number(env.sustain !== undefined ? env.sustain : 0.7), 0, 1);
    const r = Math.max(0.001, Number(env.release) || 0.2);
    const hold = Math.max(0.01, Number(holdDur) || 0.5);

    if (t <= 0) return 0;
    if (t < a) {
      return clamp(t / a, 0, 1);
    }
    if (t < a + d) {
      const k = (t - a) / d;
      return clamp(1 - (1 - s) * k, 0, 1);
    }
    if (t <= hold) {
      return s;
    }
    // Level at release start (handles release before attack/decay finishes)
    let startLvl;
    if (hold < a) {
      startLvl = hold / a;
    } else if (hold < a + d) {
      startLvl = 1 - (1 - s) * ((hold - a) / d);
    } else {
      startLvl = s;
    }
    const relT = t - hold;
    if (relT >= r) return 0;
    return clamp(startLvl * (1 - relT / r), 0, 1);
  }

  function sampleADSRCurve(env, holdDur, numPoints) {
    const a = Math.max(0.001, Number(env.attack) || 0.01);
    const d = Math.max(0.001, Number(env.decay) || 0.1);
    const r = Math.max(0.001, Number(env.release) || 0.2);
    const hold = Math.max(holdDur || (a + d + 0.25), 0.15);
    const total = hold + r;
    const n = numPoints || 200;
    const points = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * total;
      points.push({ t, v: evalADSR(t, env, hold) });
    }
    return { points, totalDur: total, holdDur: hold, attackEnd: a, decayEnd: a + d };
  }

  function biquadLowPass(cutoffHz, sampleRate, Q) {
    const fc = clamp(cutoffHz, 20, sampleRate * 0.48);
    const q = Math.max(0.1, Q || 0.7071);
    const w0 = TWO_PI * fc / sampleRate;
    const cosw = Math.cos(w0);
    const sinw = Math.sin(w0);
    const alpha = sinw / (2 * q);
    const a0 = 1 + alpha;
    return {
      b0: ((1 - cosw) / 2) / a0,
      b1: (1 - cosw) / a0,
      b2: ((1 - cosw) / 2) / a0,
      a1: (-2 * cosw) / a0,
      a2: (1 - alpha) / a0
    };
  }

  function applyBiquad(samples, coeffs) {
    const out = new Float64Array(samples.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const { b0, b1, b2, a1, a2 } = coeffs;
    for (let i = 0; i < samples.length; i++) {
      const x = samples[i];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      out[i] = y;
      x2 = x1; x1 = x;
      y2 = y1; y1 = y;
    }
    return out;
  }

  function sampleOscWaveform(type, freq, cutoffHz, q, masterVol, sampleRate, numSamples) {
    const fs = sampleRate || 44100;
    const n = numSamples || 512;
    const raw = new Float64Array(n);
    const vol = clamp(masterVol !== undefined ? masterVol : 0.7, 0, 1);
    for (let i = 0; i < n; i++) {
      raw[i] = synthWaveform(type, TWO_PI * freq * (i / fs)) * vol;
    }
    // Pre-warm filter a few cycles so oscilloscope trace shows steady-state shape
    const warm = Math.min(2048, n * 2);
    const full = new Float64Array(warm + n);
    for (let i = 0; i < warm + n; i++) {
      full[i] = synthWaveform(type, TWO_PI * freq * (i / fs)) * vol;
    }
    const coeffs = biquadLowPass(cutoffHz || 8000, fs, q || 0.707);
    const filteredFull = applyBiquad(full, coeffs);
    const filtered = filteredFull.slice(warm);
    return { raw, filtered };
  }

  /* --------------------------------------------------------------------------
     2. MUSIC THEORY, MIDI, EQUAL TEMPERAMENT & JUST INTONATION
     -------------------------------------------------------------------------- */
  function midiToFreq(midi) {
    return 440 * Math.pow(2, (Number(midi) - 69) / 12);
  }

  function freqToMidi(freq) {
    if (freq <= 0) return { midi: 0, exact: 0, cents: 0 };
    const exact = 69 + 12 * Math.log2(freq / 440);
    const midi = Math.round(exact);
    const cents = (exact - midi) * 100;
    return { midi, exact, cents };
  }

  function midiToNoteName(midi) {
    const m = Math.round(midi);
    const name = NOTE_NAMES[((m % 12) + 12) % 12];
    const octave = Math.floor(m / 12) - 1;
    return name + octave;
  }

  function freqToPeriodMs(freq) {
    return freq > 0 ? 1000 / freq : 0;
  }

  function freqToWavelengthM(freq, speedOfSound) {
    const c = speedOfSound || SPEED_OF_SOUND_MS;
    return freq > 0 ? c / freq : 0;
  }

  const JUST_RATIOS = {
    0: { num: 1, den: 1, label: 'Unison (P1)' },
    1: { num: 16, den: 15, label: 'Minor 2nd (m2)' },
    2: { num: 9, den: 8, label: 'Major 2nd (M2)' },
    3: { num: 6, den: 5, label: 'Minor 3rd (m3)' },
    4: { num: 5, den: 4, label: 'Major 3rd (M3)' },
    5: { num: 4, den: 3, label: 'Perfect 4th (P4)' },
    6: { num: 45, den: 32, label: 'Tritone (A4)' },
    7: { num: 3, den: 2, label: 'Perfect 5th (P5)' },
    8: { num: 8, den: 5, label: 'Minor 6th (m6)' },
    9: { num: 5, den: 3, label: 'Major 6th (M6)' },
    10: { num: 9, den: 5, label: 'Minor 7th (m7)' },
    11: { num: 15, den: 8, label: 'Major 7th (M7)' },
    12: { num: 2, den: 1, label: 'Octave (P8)' }
  };

  const SCALES_AND_CHORDS = {
    major: { name: 'Major Scale', kind: 'Scale', intervals: [0, 2, 4, 5, 7, 9, 11, 12], formula: 'W–W–H–W–W–W–H' },
    minor: { name: 'Natural Minor', kind: 'Scale', intervals: [0, 2, 3, 5, 7, 8, 10, 12], formula: 'W–H–W–W–H–W–W' },
    pentatonic: { name: 'Major Pentatonic', kind: 'Scale', intervals: [0, 2, 4, 7, 9, 12], formula: '1–2–3–5–6' },
    dorian: { name: 'Dorian Mode', kind: 'Scale', intervals: [0, 2, 3, 5, 7, 9, 10, 12], formula: 'W–H–W–W–W–H–W' },
    maj7: { name: 'Major 7th (Maj7)', kind: 'Chord', intervals: [0, 4, 7, 11], formula: '1–3–5–7' },
    min7: { name: 'Minor 7th (Min7)', kind: 'Chord', intervals: [0, 3, 7, 10], formula: '1–♭3–5–♭7' },
    dom7: { name: 'Dominant 7th (Dom7)', kind: 'Chord', intervals: [0, 4, 7, 10], formula: '1–3–5–♭7' },
    dim: { name: 'Diminished (Dim)', kind: 'Chord', intervals: [0, 3, 6], formula: '1–♭3–♭5' }
  };

  function buildChordOrScale(rootMidi, key) {
    const def = SCALES_AND_CHORDS[key] || SCALES_AND_CHORDS.maj7;
    const rootFreq = midiToFreq(rootMidi);
    const notes = def.intervals.map((semi) => {
      const midi = rootMidi + semi;
      const tetFreq = midiToFreq(midi);
      const just = JUST_RATIOS[semi] || { num: Math.pow(2, semi / 12), den: 1, label: '+' + semi + ' st' };
      const justFreq = rootFreq * (just.num / just.den);
      const centsDiff = 1200 * Math.log2(tetFreq / justFreq); // + means 12-TET is sharper than Just
      return {
        semi,
        midi,
        name: midiToNoteName(midi),
        label: just.label,
        ratioStr: just.num + ':' + just.den,
        tetFreq,
        justFreq,
        centsDiff
      };
    });
    return { def, rootMidi, rootName: midiToNoteName(rootMidi), rootFreq, notes };
  }

  /* --------------------------------------------------------------------------
     3. MEL-SCALE FILTERBANK, RADIX-2 FFT & STFT SPECTROGRAM
     -------------------------------------------------------------------------- */
  function hzToMel(f) {
    return 2595 * Math.log10(1 + Math.max(0, f) / 700);
  }

  function melToHz(m) {
    return 700 * (Math.pow(10, Math.max(0, m) / 2595) - 1);
  }

  function buildMelFilterbank(numFilters, fMin, fMax, fftSize, sampleRate) {
    const M = Math.max(3, numFilters || 16);
    const lo = Math.max(0, fMin !== undefined ? fMin : 0);
    const hi = Math.min(sampleRate / 2, fMax !== undefined ? fMax : sampleRate / 2);
    const melLo = hzToMel(lo);
    const melHi = hzToMel(hi);
    const nBins = (fftSize || 512) / 2 + 1;
    const melPts = [];
    const hzPts = [];
    const binPts = [];
    for (let i = 0; i <= M + 1; i++) {
      const m = melLo + (i / (M + 1)) * (melHi - melLo);
      const hz = melToHz(m);
      melPts.push(m);
      hzPts.push(hz);
      binPts.push(Math.floor(((fftSize || 512) + 1) * hz / sampleRate));
    }
    const filters = [];
    for (let m = 1; m <= M; m++) {
      const fLeft = hzPts[m - 1];
      const fCenter = hzPts[m];
      const fRight = hzPts[m + 1];
      const weights = new Float64Array(nBins);
      for (let k = 0; k < nBins; k++) {
        const f = (k / (nBins - 1)) * (sampleRate / 2);
        if (f >= fLeft && f <= fCenter && fCenter > fLeft) {
          weights[k] = (f - fLeft) / (fCenter - fLeft);
        } else if (f > fCenter && f <= fRight && fRight > fCenter) {
          weights[k] = (fRight - f) / (fRight - fCenter);
        }
      }
      filters.push({ index: m - 1, fLeft, fCenter, fRight, weights, binPts: [binPts[m - 1], binPts[m], binPts[m + 1]] });
    }
    return { filters, hzPts, melPts, fMin: lo, fMax: hi };
  }

  function radix2FFT(reIn, imIn) {
    const N = reIn.length;
    const re = new Float64Array(reIn);
    const im = imIn ? new Float64Array(imIn) : new Float64Array(N);
    // Bit-reversal permutation
    let j = 0;
    for (let i = 1; i < N; i++) {
      let bit = N >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        const tr = re[i]; re[i] = re[j]; re[j] = tr;
        const ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }
    for (let len = 2; len <= N; len <<= 1) {
      const ang = -TWO_PI / len;
      const wlenR = Math.cos(ang);
      const wlenI = Math.sin(ang);
      for (let i = 0; i < N; i += len) {
        let wr = 1, wi = 0;
        const half = len >> 1;
        for (let k = 0; k < half; k++) {
          const ur = re[i + k];
          const ui = im[i + k];
          const vr = re[i + k + half] * wr - im[i + k + half] * wi;
          const vi = re[i + k + half] * wi + im[i + k + half] * wr;
          re[i + k] = ur + vr;
          im[i + k] = ui + vi;
          re[i + k + half] = ur - vr;
          im[i + k + half] = ui - vi;
          const nwr = wr * wlenR - wi * wlenI;
          wi = wr * wlenI + wi * wlenR;
          wr = nwr;
        }
      }
    }
    return { re, im };
  }

  function generateSpectrogramSignal(preset, sampleRate, durationSec) {
    const fs = sampleRate || 8000;
    const dur = durationSec || 1.2;
    const N = Math.floor(fs * dur);
    const x = new Float64Array(N);
    // Deterministic PRNG for reproducible noise bursts / fricatives
    let seed = 0x1234567;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };

    if (preset === 'chirp') {
      // Exponential sweep from 120 Hz to 3600 Hz
      const f0 = 120, f1 = Math.min(3600, fs * 0.45);
      const k = Math.log(f1 / f0) / dur;
      for (let i = 0; i < N; i++) {
        const t = i / fs;
        const phase = TWO_PI * f0 * (Math.exp(k * t) - 1) / k;
        const phase2 = TWO_PI * (f0 * 0.5 + (f1 * 0.35 - f0 * 0.5) * (t / dur) * 0.5) * t;
        x[i] = 0.72 * Math.sin(phase) + 0.25 * Math.sin(phase2);
      }
    } else if (preset === 'chord') {
      // Staggered C4–E4–G4–B4–D5 chord with rich harmonics
      const notes = [
        { f: midiToFreq(60), t0: 0.00 },
        { f: midiToFreq(64), t0: 0.20 },
        { f: midiToFreq(67), t0: 0.40 },
        { f: midiToFreq(71), t0: 0.60 },
        { f: midiToFreq(74), t0: 0.80 }
      ];
      for (let i = 0; i < N; i++) {
        const t = i / fs;
        let sum = 0;
        for (const n of notes) {
          if (t >= n.t0) {
            const dt = t - n.t0;
            const env = Math.min(1, dt / 0.025) * Math.exp(-dt * 1.4);
            sum += env * (0.55 * Math.sin(TWO_PI * n.f * t) + 0.28 * Math.sin(TWO_PI * 2 * n.f * t) + 0.14 * Math.sin(TWO_PI * 3 * n.f * t));
          }
        }
        x[i] = clamp(sum * 0.55, -1, 1);
      }
    } else {
      // Speech-like synthetic utterance: /a/ vowel -> /s/ fricative -> /i/ vowel -> /u/ vowel
      let glottalPhase = 0;
      for (let i = 0; i < N; i++) {
        const t = i / fs;
        const f0 = 135 + 22 * Math.sin(TWO_PI * 1.6 * t); // natural pitch contour
        glottalPhase += TWO_PI * f0 / fs;
        let val = 0;
        if (t < 0.34) {
          // /a/: formants ~730, 1090, 2440 Hz
          const env = Math.sin(Math.PI * (t / 0.34));
          val = env * (
            0.55 * Math.sin(glottalPhase * 5) * 0.7 +
            0.48 * Math.sin(TWO_PI * 730 * t) +
            0.35 * Math.sin(TWO_PI * 1090 * t) +
            0.22 * Math.sin(TWO_PI * 2440 * t) +
            0.30 * Math.sin(glottalPhase) + 0.25 * Math.sin(glottalPhase * 2)
          ) * 0.45;
        } else if (t >= 0.36 && t < 0.52) {
          // /s/ fricative: high-frequency sibilance burst
          const env = Math.sin(Math.PI * ((t - 0.36) / 0.16));
          val = env * 0.45 * (rand() * 0.65 + 0.35 * Math.sin(TWO_PI * 3100 * t + rand() * 0.8));
        } else if (t >= 0.54 && t < 0.86) {
          // /i/: formants ~270, 2290, 3010 Hz
          const env = Math.sin(Math.PI * ((t - 0.54) / 0.32));
          val = env * (
            0.48 * Math.sin(glottalPhase * 2) +
            0.22 * Math.sin(TWO_PI * 270 * t) +
            0.42 * Math.sin(TWO_PI * 2290 * t) +
            0.26 * Math.sin(TWO_PI * 3010 * t) +
            0.18 * Math.sin(glottalPhase * 4)
          ) * 0.5;
        } else if (t >= 0.88 && t < 1.18) {
          // /u/: formants ~300, 870 Hz
          const env = Math.sin(Math.PI * ((t - 0.88) / 0.30));
          val = env * (
            0.50 * Math.sin(glottalPhase) +
            0.45 * Math.sin(TWO_PI * 300 * t) +
            0.32 * Math.sin(TWO_PI * 870 * t) +
            0.16 * Math.sin(glottalPhase * 3)
          ) * 0.5;
        }
        x[i] = clamp(val, -1, 1);
      }
    }
    return { samples: x, sampleRate: fs, durationSec: dur };
  }

  function computeSpectrogram(samples, sampleRate, fftSize, hopSize) {
    const N = fftSize || 512;
    const hop = hopSize || 128;
    const nBins = N / 2 + 1;
    const win = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      win[i] = 0.5 * (1 - Math.cos(TWO_PI * i / (N - 1)));
    }
    const frames = [];
    for (let start = 0; start + N <= samples.length; start += hop) {
      const re = new Float64Array(N);
      for (let i = 0; i < N; i++) re[i] = samples[start + i] * win[i];
      const spec = radix2FFT(re);
      const magsDb = new Float32Array(nBins);
      for (let k = 0; k < nBins; k++) {
        const mag = Math.hypot(spec.re[k], spec.im[k]) / (N * 0.25);
        magsDb[k] = linToDb(mag, -72);
      }
      frames.push(magsDb);
    }
    return { frames, nBins, fftSize: N, hopSize: hop, sampleRate, nyquist: sampleRate / 2 };
  }

  /* --------------------------------------------------------------------------
     4. PITCH DETECTION (AUTOCORRELATION / YIN-STYLE NORMALIZED)
     -------------------------------------------------------------------------- */
  function synthPitchTestSignal(mode, freqHz, sampleRate, numSamples, noiseLevel) {
    const fs = sampleRate || 16000;
    const N = numSamples || 1024;
    const f = clamp(freqHz || 220, 65, 1200);
    const noise = clamp(noiseLevel || 0, 0, 0.8);
    const x = new Float64Array(N);
    let seed = 0x51a7b3d9;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };

    for (let i = 0; i < N; i++) {
      const t = i / fs;
      let s = 0;
      if (mode === 'harmonic') {
        s = 0.50 * Math.sin(TWO_PI * f * t)
          + 0.32 * Math.sin(TWO_PI * 2 * f * t + 0.4)
          + 0.22 * Math.sin(TWO_PI * 3 * f * t + 0.9)
          + 0.14 * Math.sin(TWO_PI * 4 * f * t + 1.3);
      } else if (mode === 'voice') {
        // Strong 2nd/3rd harmonics with weaker fundamental (missing-fundamental test!)
        s = 0.28 * Math.sin(TWO_PI * f * t)
          + 0.52 * Math.sin(TWO_PI * 2 * f * t + 0.2)
          + 0.44 * Math.sin(TWO_PI * 3 * f * t + 0.8)
          + 0.26 * Math.sin(TWO_PI * 4 * f * t + 1.5)
          + 0.15 * Math.sin(TWO_PI * 5 * f * t);
      } else {
        s = Math.sin(TWO_PI * f * t);
      }
      x[i] = s + noise * rand();
    }
    // Remove DC mean
    let mean = 0;
    for (let i = 0; i < N; i++) mean += x[i];
    mean /= N;
    for (let i = 0; i < N; i++) x[i] -= mean;
    return x;
  }

  function computeAutocorrelation(samples, maxLag) {
    const N = samples.length;
    const L = Math.min(maxLag || Math.floor(N / 2), N - 1);
    const r = new Float64Array(L + 1);
    for (let lag = 0; lag <= L; lag++) {
      let sum = 0;
      const limit = N - lag;
      for (let i = 0; i < limit; i++) {
        sum += samples[i] * samples[i + lag];
      }
      r[lag] = sum;
    }
    const r0 = r[0] || 1e-12;
    const norm = new Float64Array(L + 1);
    for (let lag = 0; lag <= L; lag++) norm[lag] = r[lag] / r0;
    return { raw: r, norm, r0 };
  }

  function detectPitchAutocorr(samples, sampleRate, fMin, fMax) {
    const fs = sampleRate || 16000;
    const minLag = Math.max(2, Math.floor(fs / (fMax || 1000)));
    const maxLag = Math.min(Math.floor(samples.length * 0.5), Math.ceil(fs / (fMin || 60)));
    const ac = computeAutocorrelation(samples, maxLag + 2);
    const r = ac.norm;

    // Step 1: Wait until normalized autocorrelation drops below 0 (first zero crossing / dip)
    let start = minLag;
    while (start < maxLag && r[start] > 0) start++;
    if (start >= maxLag - 2) start = minLag;

    // Step 2: Find the global maximum after the first dip, then pick the FIRST peak
    // reaching >= 88% of that maximum to avoid octave errors (2τ*, 3τ*).
    let globalMax = -Infinity;
    for (let lag = start; lag <= maxLag; lag++) {
      if (r[lag] > globalMax) globalMax = r[lag];
    }
    const thresh = globalMax * 0.88;
    let bestLag = start;
    let found = false;
    for (let lag = start + 1; lag < maxLag; lag++) {
      if (r[lag] >= thresh && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) {
        bestLag = lag;
        found = true;
        break;
      }
    }
    if (!found) {
      let peak = -Infinity;
      for (let lag = start; lag <= maxLag; lag++) {
        if (r[lag] > peak) { peak = r[lag]; bestLag = lag; }
      }
    }

    // Parabolic interpolation for sub-sample lag precision
    let refinedLag = bestLag;
    if (bestLag > 0 && bestLag < r.length - 1) {
      const y1 = r[bestLag - 1];
      const y2 = r[bestLag];
      const y3 = r[bestLag + 1];
      const denom = (y1 - 2 * y2 + y3);
      if (Math.abs(denom) > 1e-12) {
        const shift = clamp(0.5 * (y1 - y3) / denom, -0.5, 0.5);
        refinedLag = bestLag + shift;
      }
    }

    const freqHz = refinedLag > 0 ? fs / refinedLag : 0;
    const midiInfo = freqToMidi(freqHz);
    return {
      autocorr: r,
      bestLag,
      refinedLag,
      confidence: clamp(r[bestLag], 0, 1),
      freqHz,
      midi: midiInfo.midi,
      noteName: midiToNoteName(midiInfo.midi),
      cents: midiInfo.cents,
      minLag,
      maxLag
    };
  }

  /* --------------------------------------------------------------------------
     5. DYNAMICS COMPRESSOR, LIMITER & SOFT CLIPPING
     -------------------------------------------------------------------------- */
  function evalCompressorTransfer(inputDb, params) {
    const T = Number(params.thresholdDb !== undefined ? params.thresholdDb : -18);
    const R = params.ratio === Infinity ? Infinity : Math.max(1, Number(params.ratio !== undefined ? params.ratio : 4));
    const W = Math.max(0, Number(params.kneeDb !== undefined ? params.kneeDb : 6));
    const M = Number(params.makeupDb !== undefined ? params.makeupDb : 0);
    const slope = R === Infinity ? 1 : (1 - 1 / R);

    let outDb;
    if (W > 0 && 2 * (inputDb - T) > -W && 2 * (inputDb - T) < W) {
      const diff = inputDb - T + W / 2;
      outDb = inputDb - slope * (diff * diff) / (2 * W);
    } else if (inputDb <= T) {
      outDb = inputDb;
    } else {
      outDb = inputDb - slope * (inputDb - T);
    }
    const gainReductionDb = inputDb - outDb; // >= 0
    return {
      inputDb,
      outNoMakeupDb: outDb,
      outputDb: outDb + M,
      gainReductionDb: Math.max(0, gainReductionDb)
    };
  }

  function softClipSample(x, drive) {
    const d = Math.max(0.5, drive || 1);
    return Math.tanh(x * d) / Math.tanh(d);
  }

  function compressWaveform(samples, params) {
    const out = new Float64Array(samples.length);
    const softClip = Boolean(params.softClip);
    let peakIn = 0, peakOut = 0, sumSqIn = 0, sumSqOut = 0, maxGR = 0;

    for (let i = 0; i < samples.length; i++) {
      const x = samples[i];
      const absX = Math.abs(x);
      if (absX > peakIn) peakIn = absX;
      sumSqIn += x * x;

      const inDb = linToDb(absX, -96);
      const tr = evalCompressorTransfer(inDb, params);
      if (tr.gainReductionDb > maxGR) maxGR = tr.gainReductionDb;
      const gainLin = dbToLin(tr.outputDb - inDb);
      let y = x * gainLin;
      if (softClip) y = Math.tanh(y);
      out[i] = y;

      const absY = Math.abs(y);
      if (absY > peakOut) peakOut = absY;
      sumSqOut += y * y;
    }

    const rmsIn = Math.sqrt(sumSqIn / Math.max(1, samples.length));
    const rmsOut = Math.sqrt(sumSqOut / Math.max(1, samples.length));
    return {
      out,
      peakInDb: linToDb(peakIn, -96),
      peakOutDb: linToDb(peakOut, -96),
      rmsInDb: linToDb(rmsIn, -96),
      rmsOutDb: linToDb(rmsOut, -96),
      crestInDb: linToDb(peakIn, -96) - linToDb(rmsIn, -96),
      crestOutDb: linToDb(peakOut, -96) - linToDb(rmsOut, -96),
      maxGRDb: maxGR
    };
  }

  function generateTransientTestWave(numSamples) {
    const N = numSamples || 360;
    const x = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const t = i / N;
      // Quiet sustained pad + two loud percussive transients
      let env = 0.22;
      if (t > 0.14 && t < 0.34) env = 0.22 + 0.78 * Math.exp(-(t - 0.14) * 26);
      if (t > 0.56 && t < 0.78) env = 0.22 + 0.70 * Math.exp(-(t - 0.56) * 22);
      if (t > 0.80 && t < 0.96) env = 0.16;
      x[i] = env * Math.sin(TWO_PI * 18 * t);
    }
    return x;
  }

  /* --------------------------------------------------------------------------
     6. PARAMETRIC EQ (RBJ BIQUADS) & STEREO DELAY / ECHO
     -------------------------------------------------------------------------- */
  function biquadLowShelf(f0, fs, gainDb, Q) {
    const A = Math.pow(10, gainDb / 40);
    const w0 = TWO_PI * clamp(f0, 20, fs * 0.48) / fs;
    const cosw = Math.cos(w0);
    const sinw = Math.sin(w0);
    const alpha = sinw / (2 * Math.max(0.1, Q || 0.7071));
    const sA = 2 * Math.sqrt(A) * alpha;
    const a0 = (A + 1) + (A - 1) * cosw + sA;
    return {
      b0: (A * ((A + 1) - (A - 1) * cosw + sA)) / a0,
      b1: (2 * A * ((A - 1) - (A + 1) * cosw)) / a0,
      b2: (A * ((A + 1) - (A - 1) * cosw - sA)) / a0,
      a1: (-2 * ((A - 1) + (A + 1) * cosw)) / a0,
      a2: ((A + 1) + (A - 1) * cosw - sA) / a0
    };
  }

  function biquadPeaking(f0, fs, gainDb, Q) {
    const A = Math.pow(10, gainDb / 40);
    const w0 = TWO_PI * clamp(f0, 20, fs * 0.48) / fs;
    const cosw = Math.cos(w0);
    const sinw = Math.sin(w0);
    const alpha = sinw / (2 * Math.max(0.15, Q || 1.2));
    const a0 = 1 + alpha / A;
    return {
      b0: (1 + alpha * A) / a0,
      b1: (-2 * cosw) / a0,
      b2: (1 - alpha * A) / a0,
      a1: (-2 * cosw) / a0,
      a2: (1 - alpha / A) / a0
    };
  }

  function biquadHighShelf(f0, fs, gainDb, Q) {
    const A = Math.pow(10, gainDb / 40);
    const w0 = TWO_PI * clamp(f0, 20, fs * 0.48) / fs;
    const cosw = Math.cos(w0);
    const sinw = Math.sin(w0);
    const alpha = sinw / (2 * Math.max(0.1, Q || 0.7071));
    const sA = 2 * Math.sqrt(A) * alpha;
    const a0 = (A + 1) - (A - 1) * cosw + sA;
    return {
      b0: (A * ((A + 1) + (A - 1) * cosw + sA)) / a0,
      b1: (-2 * A * ((A - 1) + (A + 1) * cosw)) / a0,
      b2: (A * ((A + 1) + (A - 1) * cosw - sA)) / a0,
      a1: (2 * ((A - 1) - (A + 1) * cosw)) / a0,
      a2: ((A + 1) - (A - 1) * cosw - sA) / a0
    };
  }

  function evalBiquadMagDb(coeffs, freqHz, fs) {
    const w = TWO_PI * freqHz / fs;
    const c1 = Math.cos(w), s1 = Math.sin(w);
    const c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    const numR = coeffs.b0 + coeffs.b1 * c1 + coeffs.b2 * c2;
    const numI = -(coeffs.b1 * s1 + coeffs.b2 * s2);
    const denR = 1 + coeffs.a1 * c1 + coeffs.a2 * c2;
    const denI = -(coeffs.a1 * s1 + coeffs.a2 * s2);
    const mag = Math.hypot(numR, numI) / Math.max(1e-12, Math.hypot(denR, denI));
    return linToDb(mag, -60);
  }

  function evalThreeBandEQ(freqs, fs, eqParams) {
    const low = biquadLowShelf(eqParams.lowFreq || 180, fs, eqParams.lowGainDb || 0, 0.707);
    const mid = biquadPeaking(eqParams.midFreq || 1200, fs, eqParams.midGainDb || 0, eqParams.midQ || 1.2);
    const high = biquadHighShelf(eqParams.highFreq || 4800, fs, eqParams.highGainDb || 0, 0.707);
    return freqs.map((f) => ({
      f,
      lowDb: evalBiquadMagDb(low, f, fs),
      midDb: evalBiquadMagDb(mid, f, fs),
      highDb: evalBiquadMagDb(high, f, fs),
      totalDb: evalBiquadMagDb(low, f, fs) + evalBiquadMagDb(mid, f, fs) + evalBiquadMagDb(high, f, fs)
    }));
  }

  function computeDelayImpulseTaps(delayMs, feedback, wetMix, maxTaps) {
    const fb = clamp(Number(feedback !== undefined ? feedback : 0.45), 0, 0.92);
    const wet = clamp(Number(wetMix !== undefined ? wetMix : 0.5), 0, 1);
    const dMs = Math.max(20, Number(delayMs || 250));
    const count = maxTaps || 12;
    const taps = [{ tap: 0, timeMs: 0, amp: 1 - wet * 0.35, label: 'Dry' }];
    let cur = wet;
    for (let k = 1; k < count; k++) {
      taps.push({ tap: k, timeMs: k * dMs, amp: cur, label: 'Echo ' + k });
      cur *= fb;
    }
    const rt60Ms = fb > 0.001 && fb < 1 ? dMs * (-3 / Math.log10(fb)) : 0;
    return { taps, rt60Ms, feedback: fb, delayMs: dMs, wetMix: wet };
  }

  /* --------------------------------------------------------------------------
     7. BIT DEPTH, SAMPLE RATE, BITCRUSHER & PCM FILE SIZE
     -------------------------------------------------------------------------- */
  function bitcrushSignal(samples, bitDepth, downsampleFactor, addDither) {
    const bits = clamp(Math.round(bitDepth || 8), 1, 16);
    const factor = clamp(Math.round(downsampleFactor || 1), 1, 16);
    const levels = Math.pow(2, bits);
    const step = 2 / Math.max(1, levels - 1);
    const out = new Float64Array(samples.length);

    let seed = 0x9e3779b9;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    let held = 0;
    let sqErr = 0;
    for (let i = 0; i < samples.length; i++) {
      if (i % factor === 0) {
        let v = clamp(samples[i], -1, 1);
        if (addDither) {
          // TPDF dither: sum of two uniform [-0.5, 0.5] scaled by LSB step
          v = clamp(v + ((rand() - 0.5) + (rand() - 0.5)) * step, -1, 1);
        }
        held = Math.round((v + 1) / step) * step - 1;
      }
      out[i] = held;
      const err = samples[i] - held;
      sqErr += err * err;
    }
    const rmsErr = Math.sqrt(sqErr / Math.max(1, samples.length));
    const sigRms = Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / Math.max(1, samples.length));
    const measuredSnrDb = rmsErr > 1e-12 ? linToDb(sigRms / rmsErr, 0) : 120;
    return { out, bits, factor, levels, step, measuredSnrDb };
  }

  function computePCMMetrics(sampleRate, bitDepth, channels, durationSec) {
    const fs = Number(sampleRate) || 44100;
    const bits = clamp(Math.round(Number(bitDepth) || 16), 1, 32);
    const ch = Math.max(1, Math.round(Number(channels) || 2));
    const dur = durationSec !== undefined ? Number(durationSec) : 60;
    const bitrateBps = fs * bits * ch;
    const bytesPerSec = bitrateBps / 8;
    const bytesPerMin = bytesPerSec * 60;
    const mbPerMin = bytesPerMin / (1024 * 1024); // Binary MiB reported as MB/min (CD = 10.09 MB/min)
    const fileSizeBytes = bytesPerSec * dur;
    const dynamicRangeDb = 6.02 * bits + 1.76;
    return {
      sampleRate: fs,
      bitDepth: bits,
      channels: ch,
      levels: Math.pow(2, bits),
      dynamicRangeDb,
      bitrateBps,
      bitrateKbps: bitrateBps / 1000,
      bytesPerSec,
      mbPerMin,
      fileSizeMB: fileSizeBytes / (1024 * 1024)
    };
  }

  /* --------------------------------------------------------------------------
     8. DIGITAL AUDIO CODECS, LATENCY & STREAMING
     -------------------------------------------------------------------------- */
  function computeAudioLatency(bufferSamples, sampleRate, extraMs) {
    const buf = Math.max(16, Number(bufferSamples) || 256);
    const fs = Math.max(8000, Number(sampleRate) || 48000);
    const extra = Math.max(0, Number(extraMs) || 0);
    const bufferMs = (buf / fs) * 1000;
    const roundtripMs = bufferMs * 2 + extra;
    let feel;
    if (roundtripMs <= 6) feel = 'Imperceptible (Live Tracking / Drums)';
    else if (roundtripMs <= 12) feel = 'Very Tight (Vocals / Guitar Monitoring)';
    else if (roundtripMs <= 25) feel = 'Noticeable (Software Synths / Gaming)';
    else feel = 'High Latency (Mixing / Playback Only)';
    return { bufferSamples: buf, sampleRate: fs, bufferMs, roundtripMs, extraMs: extra, feel };
  }

  const CODECS = [
    { id: 'wav', name: 'WAV / PCM', type: 'Uncompressed', bitrateKbps: 1411.2, typicalRange: '705–4608 kbps', ratio: '1.0×', latency: '< 1 ms', useCase: 'Mastering, DAW stems, editing, zero CPU decode' },
    { id: 'flac', name: 'FLAC', type: 'Lossless', bitrateKbps: 880, typicalRange: '600–1100 kbps', ratio: '1.6–2.3×', latency: '5–20 ms', useCase: 'Archival, Hi-Fi streaming, bit-exact backups' },
    { id: 'mp3', name: 'MP3 (LAME)', type: 'Lossy', bitrateKbps: 192, typicalRange: '128–320 kbps', ratio: '4.4–11×', latency: '25–60 ms', useCase: 'Legacy players, podcasts, broad compatibility' },
    { id: 'aac', name: 'AAC-LC', type: 'Lossy', bitrateKbps: 128, typicalRange: '96–256 kbps', ratio: '5.5–15×', latency: '20–45 ms', useCase: 'Apple Music, YouTube, Bluetooth & mobile apps' },
    { id: 'opus', name: 'Opus', type: 'Lossy (Hybrid)', bitrateKbps: 64, typicalRange: '24–160 kbps', ratio: '9–58×', latency: '2.5–26.5 ms', useCase: 'Discord, WebRTC voice calls, low-latency streaming' }
  ];

  function estimateCodecSizeMB(bitrateKbps, durationMin) {
    const bytes = (Number(bitrateKbps) * 1000 / 8) * (Number(durationMin) * 60);
    return bytes / (1024 * 1024);
  }

  global.AudioEngines = {
    NOTE_NAMES,
    SPEED_OF_SOUND_MS,
    SCALES_AND_CHORDS,
    JUST_RATIOS,
    CODECS,
    clamp,
    dbToLin,
    linToDb,
    synthWaveform,
    evalADSR,
    sampleADSRCurve,
    biquadLowPass,
    applyBiquad,
    sampleOscWaveform,
    midiToFreq,
    freqToMidi,
    midiToNoteName,
    freqToPeriodMs,
    freqToWavelengthM,
    buildChordOrScale,
    hzToMel,
    melToHz,
    buildMelFilterbank,
    radix2FFT,
    generateSpectrogramSignal,
    computeSpectrogram,
    synthPitchTestSignal,
    computeAutocorrelation,
    detectPitchAutocorr,
    evalCompressorTransfer,
    softClipSample,
    compressWaveform,
    generateTransientTestWave,
    biquadLowShelf,
    biquadPeaking,
    biquadHighShelf,
    evalBiquadMagDb,
    evalThreeBandEQ,
    computeDelayImpulseTaps,
    bitcrushSignal,
    computePCMMetrics,
    computeAudioLatency,
    estimateCodecSizeMB
  };
})(typeof window !== 'undefined' ? window : globalThis);
