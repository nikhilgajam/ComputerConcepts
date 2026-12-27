/* ============================================================================
   Signals, DSP & Embedded Studio — Mathematical & Protocol Engines
   Zero-dependency, deterministic, offline-ready, mathematically exact.
   Exports: window.DSPEngines
   ============================================================================ */
(function (global) {
  'use strict';

  const PI = Math.PI;
  const TAU = Math.PI * 2;

  /* --------------------------------------------------------------------------
     1. WAVEFORM GENERATOR & FOURIER SERIES BUILDER
     -------------------------------------------------------------------------- */
  const FOURIER_PRESETS = {
    sine: {
      name: 'Sine (Pure)',
      formula: 'x(t) = sin(2πft)',
      harmonics: [1, 0, 0, 0, 0, 0, 0],
      idealType: 'sine'
    },
    square: {
      name: 'Square (Odd 4/πk)',
      formula: 'x(t) = (4/π)[sin(ωt) + ⅓sin(3ωt) + ⅕sin(5ωt) + ⅐sin(7ωt)]',
      harmonics: [4 / PI, 0, 4 / (3 * PI), 0, 4 / (5 * PI), 0, 4 / (7 * PI)],
      idealType: 'square'
    },
    triangle: {
      name: 'Triangle (8/π²k²)',
      formula: 'x(t) = (8/π²)[sin(ωt) − ⅑sin(3ωt) + 1/25·sin(5ωt) − 1/49·sin(7ωt)]',
      harmonics: [8 / (PI * PI), 0, -8 / (9 * PI * PI), 0, 8 / (25 * PI * PI), 0, -8 / (49 * PI * PI)],
      idealType: 'triangle'
    },
    sawtooth: {
      name: 'Sawtooth (2/πk)',
      formula: 'x(t) = (2/π)[sin(ωt) − ½sin(2ωt) + ⅓sin(3ωt) − ¼sin(4ωt) + ...]',
      harmonics: [
        2 / PI,
        -2 / (2 * PI),
        2 / (3 * PI),
        -2 / (4 * PI),
        2 / (5 * PI),
        -2 / (6 * PI),
        2 / (7 * PI)
      ],
      idealType: 'sawtooth'
    }
  };

  function idealWaveSample(type, phaseRad) {
    const p = ((phaseRad % TAU) + TAU) % TAU;
    const u = p / TAU; // [0, 1)
    if (type === 'square') return u < 0.5 ? 1 : -1;
    if (type === 'triangle') {
      if (u < 0.25) return 4 * u;
      if (u < 0.75) return 2 - 4 * u;
      return 4 * u - 4;
    }
    if (type === 'sawtooth') {
      return u < 0.5 ? 2 * u : 2 * u - 2;
    }
    return Math.sin(p);
  }

  function generateFourierWave(opts) {
    const harmonics = (opts.harmonics || [1, 0, 0, 0, 0, 0, 0]).slice(0, 7);
    const freq = Math.max(0.5, Number(opts.freq) || 2);
    const cycles = Math.max(1, Number(opts.cycles) || 2);
    const numSamples = Math.max(128, Number(opts.numSamples) || 400);
    const idealType = opts.idealType || null;
    const duration = cycles / freq;

    const t = new Array(numSamples);
    const sum = new Array(numSamples);
    const ideal = idealType ? new Array(numSamples) : null;
    const components = harmonics.map(() => new Array(numSamples));

    for (let i = 0; i < numSamples; i++) {
      const ti = (i / (numSamples - 1)) * duration;
      const w = TAU * freq * ti;
      t[i] = ti;
      let y = 0;
      for (let h = 0; h < harmonics.length; h++) {
        const amp = Number(harmonics[h]) || 0;
        const val = amp * Math.sin((h + 1) * w);
        components[h][i] = val;
        y += val;
      }
      sum[i] = y;
      if (ideal) ideal[i] = idealWaveSample(idealType, w);
    }

    const stats = computeWaveStats(sum, harmonics);
    return { t, sum, ideal, components, duration, stats };
  }

  function computeWaveStats(samples, harmonics) {
    const n = samples.length || 1;
    let sumSq = 0;
    let sumVal = 0;
    let maxVal = -Infinity;
    let minVal = Infinity;
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i];
      sumVal += v;
      sumSq += v * v;
      if (v > maxVal) maxVal = v;
      if (v < minVal) minVal = v;
    }
    const mean = sumVal / n;
    const rms = Math.sqrt(sumSq / n);
    const peak = Math.max(Math.abs(maxVal), Math.abs(minVal));
    const vpp = maxVal - minVal;
    const crestFactor = rms > 1e-12 ? peak / rms : 0;

    let thdPct = 0;
    if (harmonics && harmonics.length > 1) {
      const h1 = Math.abs(Number(harmonics[0]) || 0);
      let harmSq = 0;
      for (let k = 1; k < harmonics.length; k++) {
        const hk = Number(harmonics[k]) || 0;
        harmSq += hk * hk;
      }
      thdPct = h1 > 1e-9 ? (Math.sqrt(harmSq) / h1) * 100 : (harmSq > 0 ? Infinity : 0);
    }

    // Ideal Gibbs peak overshoot for unit square is ~1.1789 (8.95% of step height 2)
    return { mean, rms, peakPos: maxVal, peakNeg: minVal, peak, vpp, crestFactor, thdPct };
  }

  /* --------------------------------------------------------------------------
     2. SAMPLING, QUANTIZATION & NYQUIST ALIASING LAB
     -------------------------------------------------------------------------- */
  function computeAliasing(fInput, fsInput) {
    const f = Math.max(0, Number(fInput) || 0);
    const fs = Math.max(1e-6, Number(fsInput) || 100);
    const nyquist = fs / 2;
    const k = Math.round(f / fs);
    const diff = f - k * fs;
    const fAlias = Math.abs(diff);
    // Sign of sin(2π(f - k·fs)t) is negative if diff < 0 -> phase inverted relative to cos? Actually sin(-ωt) = -sin(ωt)!
    const phaseSign = diff < 0 ? -1 : 1;
    const isAliased = f > nyquist + 1e-9;
    const atNyquist = Math.abs(f - nyquist) < 1e-6;
    const nyquistZone = Math.floor(f / nyquist) + 1;
    const osr = f > 1e-9 ? fs / (2 * f) : Infinity;

    return {
      f,
      fs,
      nyquist,
      k,
      fAlias: Number(fAlias.toFixed(6)),
      phaseSign,
      isAliased,
      atNyquist,
      nyquistZone,
      osr
    };
  }

  function computeQuantizationMetrics(bitsInput, vRefInput) {
    const bits = Math.max(1, Math.min(24, Math.round(Number(bitsInput) || 8)));
    const vRef = Math.max(0.1, Number(vRefInput) || 2.0);
    const levels = Math.pow(2, bits);
    const lsb = vRef / levels;
    // Exact textbook SQNR for full-scale sine wave: 6.02·N + 1.76 dB
    const snrDb = Number((6.02 * bits + 1.76).toFixed(2));
    const snrExactDb = Number((20 * Math.log10(Math.pow(2, bits)) + 10 * Math.log10(1.5)).toFixed(2));
    const dynamicRangeDb = Number((6.02 * bits).toFixed(2));
    return { bits, vRef, levels, lsb, snrDb, snrExactDb, dynamicRangeDb };
  }

  function quantizeValue(v, bits, amp) {
    const A = Math.max(1e-6, amp || 1);
    const levels = Math.pow(2, bits);
    const minV = -A;
    const maxV = A;
    const step = (maxV - minV) / (levels - 1);
    const idx = Math.max(0, Math.min(levels - 1, Math.round((v - minV) / step)));
    const q = minV + idx * step;
    return { q, code: idx, err: q - v, step };
  }

  function simulateSampling(opts) {
    const f = Math.max(0.5, Number(opts.f) || 70);
    const fs = Math.max(2, Number(opts.fs) || 100);
    const bits = Math.max(2, Math.min(12, Math.round(Number(opts.bits) || 6)));
    const amp = 1.0;
    const alias = computeAliasing(f, fs);
    const quant = computeQuantizationMetrics(bits, 2 * amp);

    // Choose window showing 2–5 cycles of either signal or alias, keeping samples readable
    const duration = Math.max(0.05, Math.min(0.25, opts.duration || 0.1));
    const analogCount = 480;
    const analog = new Array(analogCount);
    const recon = new Array(analogCount);

    for (let i = 0; i < analogCount; i++) {
      const t = (i / (analogCount - 1)) * duration;
      analog[i] = { t, y: amp * Math.sin(TAU * f * t) };
      recon[i] = { t, y: alias.phaseSign * amp * Math.sin(TAU * alias.fAlias * t) };
    }

    const dt = 1 / fs;
    const samples = [];
    let errSqSum = 0;
    let sigSqSum = 0;
    for (let n = 0; n * dt <= duration + 1e-12; n++) {
      const t = n * dt;
      const raw = amp * Math.sin(TAU * f * t);
      const qRes = quantizeValue(raw, bits, amp);
      samples.push({ n, t, raw, q: qRes.q, code: qRes.code, err: qRes.err });
      errSqSum += qRes.err * qRes.err;
      sigSqSum += raw * raw;
    }

    const rmsError = samples.length ? Math.sqrt(errSqSum / samples.length) : 0;
    const measuredSqnrDb = errSqSum > 1e-12 ? 10 * Math.log10(sigSqSum / errSqSum) : 999;

    return {
      alias,
      quant,
      duration,
      analog,
      recon,
      samples,
      rmsError,
      measuredSqnrDb
    };
  }

  /* --------------------------------------------------------------------------
     3. INTERACTIVE FFT SPECTRUM ANALYZER (Cooley–Tukey Radix-2 DIT)
     -------------------------------------------------------------------------- */
  function windowCoefficients(N, type) {
    const w = new Array(N);
    const kind = (type || 'hann').toLowerCase();
    const denom = N > 1 ? N - 1 : 1;
    let sum = 0;
    let sumSq = 0;

    for (let n = 0; n < N; n++) {
      let val = 1;
      if (kind === 'hann') {
        val = 0.5 * (1 - Math.cos((TAU * n) / denom));
      } else if (kind === 'hamming') {
        val = 0.54 - 0.46 * Math.cos((TAU * n) / denom);
      } else if (kind === 'blackman') {
        val = 0.42 - 0.5 * Math.cos((TAU * n) / denom) + 0.08 * Math.cos((2 * TAU * n) / denom);
      } else {
        val = 1; // rectangular
      }
      w[n] = val;
      sum += val;
      sumSq += val * val;
    }

    const coherentGain = sum / N;
    const enbwBins = (N * sumSq) / (sum * sum);
    return { coeffs: w, coherentGain, enbwBins, type: kind };
  }

  function isPowerOfTwo(n) {
    return n > 0 && (n & (n - 1)) === 0;
  }

  function fftRadix2(reInput, imInput) {
    const N = reInput.length;
    if (!isPowerOfTwo(N)) {
      throw new Error('FFT length N must be a power of 2 (got ' + N + ').');
    }
    const re = Array.from(reInput, (v) => Number(v) || 0);
    const im = imInput ? Array.from(imInput, (v) => Number(v) || 0) : new Array(N).fill(0);

    // Bit-reversal permutation
    let j = 0;
    for (let i = 1; i < N; i++) {
      let bit = N >> 1;
      while (j & bit) {
        j ^= bit;
        bit >>= 1;
      }
      j ^= bit;
      if (i < j) {
        let tmp = re[i]; re[i] = re[j]; re[j] = tmp;
        tmp = im[i]; im[i] = im[j]; im[j] = tmp;
      }
    }

    // Cooley–Tukey iterative butterflies
    for (let len = 2; len <= N; len <<= 1) {
      const half = len >> 1;
      const ang = -TAU / len;
      const wLenRe = Math.cos(ang);
      const wLenIm = Math.sin(ang);
      for (let i = 0; i < N; i += len) {
        let wRe = 1;
        let wIm = 0;
        for (let k = 0; k < half; k++) {
          const idx1 = i + k;
          const idx2 = idx1 + half;
          const uRe = re[idx1];
          const uIm = im[idx1];
          const vRe = re[idx2] * wRe - im[idx2] * wIm;
          const vIm = re[idx2] * wIm + im[idx2] * wRe;
          re[idx1] = uRe + vRe;
          im[idx1] = uIm + vIm;
          re[idx2] = uRe - vRe;
          im[idx2] = uIm - vIm;
          const nextWRe = wRe * wLenRe - wIm * wLenIm;
          wIm = wRe * wLenIm + wIm * wLenRe;
          wRe = nextWRe;
        }
      }
    }

    return { re, im };
  }

  function analyzeFFT(samples, opts) {
    const N = samples.length;
    const fs = Math.max(1, Number(opts && opts.fs) || 256);
    const windowType = (opts && opts.windowType) || 'rectangular';
    const win = windowCoefficients(N, windowType);

    const windowed = new Array(N);
    let parsevalTimeEnergy = 0;
    for (let n = 0; n < N; n++) {
      const xv = samples[n] * win.coeffs[n];
      windowed[n] = xv;
      parsevalTimeEnergy += xv * xv;
    }

    const { re, im } = fftRadix2(windowed);

    let parsevalFreqSum = 0;
    for (let k = 0; k < N; k++) {
      parsevalFreqSum += re[k] * re[k] + im[k] * im[k];
    }
    const parsevalFreqEnergy = parsevalFreqSum / N;

    const halfN = N >> 1;
    const bins = [];
    const cg = win.coherentGain || 1;
    let peakMag = -1;
    let peakBin = 0;
    let refMag = 1; // 0 dBFS = unit amplitude sine wave

    for (let k = 0; k <= halfN; k++) {
      const rawMag = Math.hypot(re[k], im[k]);
      const scale = (k === 0 || k === halfN) ? 1 / (N * cg) : 2 / (N * cg);
      const magLinear = rawMag * scale;
      const magDb = 20 * Math.log10(Math.max(magLinear / refMag, 1e-6));
      const freqHz = (k * fs) / N;
      bins.push({
        k,
        freqHz,
        rawMag,
        magLinear,
        magDb,
        power: rawMag * rawMag
      });
      if (k > 0 && magLinear > peakMag) {
        peakMag = magLinear;
        peakBin = k;
      }
    }

    if (peakMag < 0 && bins.length) {
      peakBin = 0;
      peakMag = bins[0].magLinear;
    }

    // Parabolic interpolation peak estimate
    let estPeakFreq = bins[peakBin].freqHz;
    if (peakBin > 0 && peakBin < halfN) {
      const a = bins[peakBin - 1].magLinear;
      const b = bins[peakBin].magLinear;
      const c = bins[peakBin + 1].magLinear;
      const denom = a - 2 * b + c;
      if (Math.abs(denom) > 1e-12) {
        const delta = 0.5 * (a - c) / denom;
        estPeakFreq = ((peakBin + delta) * fs) / N;
      }
    }

    return {
      N,
      fs,
      windowType: win.type,
      coherentGain: win.coherentGain,
      enbwBins: win.enbwBins,
      dfHz: fs / N,
      windowed,
      bins,
      peakBin,
      peakFreq: bins[peakBin].freqHz,
      estPeakFreq,
      peakMag,
      parsevalTimeEnergy,
      parsevalFreqEnergy,
      parsevalDiff: Math.abs(parsevalTimeEnergy - parsevalFreqEnergy)
    };
  }

  function makeSeededRng(seed) {
    let s = (seed >>> 0) || 123456789;
    return function () {
      s = (1664525 * s + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function generateSignalForFFT(opts) {
    const N = opts.N || 128;
    const fs = opts.fs || 256;
    const f1 = Number(opts.f1) || 0;
    const a1 = Number(opts.a1) || 0;
    const f2 = Number(opts.f2) || 0;
    const a2 = Number(opts.a2) || 0;
    const noiseStd = Math.max(0, Number(opts.noiseStd) || 0);
    const rng = makeSeededRng(opts.seed || 42);

    const x = new Array(N);
    for (let n = 0; n < N; n++) {
      const t = n / fs;
      let v = a1 * Math.sin(TAU * f1 * t) + a2 * Math.sin(TAU * f2 * t);
      if (noiseStd > 0) {
        const u1 = Math.max(1e-9, rng());
        const u2 = rng();
        const g = Math.sqrt(-2 * Math.log(u1)) * Math.cos(TAU * u2);
        v += noiseStd * g;
      }
      x[n] = v;
    }
    return x;
  }

  /* --------------------------------------------------------------------------
     4. DIGITAL FILTERS (FIR Moving Average & IIR Biquad)
     -------------------------------------------------------------------------- */
  function designMovingAvg(tapsInput) {
    const taps = Math.max(2, Math.min(31, Math.round(Number(tapsInput) || 5)));
    const b = new Array(taps).fill(1 / taps);
    const a = [1];
    return { type: 'ma', taps, b, a };
  }

  function designBiquad(opts) {
    const type = (opts.type || 'lowpass').toLowerCase();
    const fs = Math.max(10, Number(opts.fs) || 2000);
    const nyquist = fs / 2;
    const fc = Math.max(1, Math.min(nyquist * 0.96, Number(opts.fc) || 250));
    const Q = Math.max(0.15, Math.min(20, Number(opts.Q) || 0.707));

    const w0 = (TAU * fc) / fs;
    const cosW0 = Math.cos(w0);
    const sinW0 = Math.sin(w0);
    const alpha = sinW0 / (2 * Q);

    let b0 = 1, b1 = 0, b2 = 0;
    let a0 = 1, a1 = 0, a2 = 0;

    if (type === 'lowpass') {
      b0 = (1 - cosW0) / 2;
      b1 = 1 - cosW0;
      b2 = (1 - cosW0) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cosW0;
      a2 = 1 - alpha;
    } else if (type === 'highpass') {
      b0 = (1 + cosW0) / 2;
      b1 = -(1 + cosW0);
      b2 = (1 + cosW0) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cosW0;
      a2 = 1 - alpha;
    } else if (type === 'bandpass') {
      // Constant 0 dB peak gain
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      a0 = 1 + alpha;
      a1 = -2 * cosW0;
      a2 = 1 - alpha;
    } else {
      throw new Error('Unknown biquad type: ' + type);
    }

    return {
      type,
      fc,
      fs,
      Q,
      b: [b0 / a0, b1 / a0, b2 / a0],
      a: [1, a1 / a0, a2 / a0]
    };
  }

  function applyFilter(x, b, a) {
    const N = x.length;
    const y = new Array(N).fill(0);
    const a0 = a && a.length ? a[0] : 1;
    for (let n = 0; n < N; n++) {
      let acc = 0;
      for (let k = 0; k < b.length; k++) {
        if (n - k >= 0) acc += b[k] * x[n - k];
      }
      if (a) {
        for (let k = 1; k < a.length; k++) {
          if (n - k >= 0) acc -= a[k] * y[n - k];
        }
      }
      y[n] = acc / a0;
    }
    return y;
  }

  function computeFreqResponse(b, a, fs, numPoints) {
    const M = numPoints || 200;
    const nyquist = fs / 2;
    const out = new Array(M);
    for (let i = 0; i < M; i++) {
      const freq = (i / (M - 1)) * nyquist;
      const w = (TAU * freq) / fs;
      let numRe = 0, numIm = 0;
      for (let k = 0; k < b.length; k++) {
        numRe += b[k] * Math.cos(w * k);
        numIm -= b[k] * Math.sin(w * k);
      }
      let denRe = 0, denIm = 0;
      for (let k = 0; k < a.length; k++) {
        denRe += a[k] * Math.cos(w * k);
        denIm -= a[k] * Math.sin(w * k);
      }
      const denMag2 = denRe * denRe + denIm * denIm || 1e-18;
      const hRe = (numRe * denRe + numIm * denIm) / denMag2;
      const hIm = (numIm * denRe - numRe * denIm) / denMag2;
      const mag = Math.hypot(hRe, hIm);
      const magDb = Math.max(-60, 20 * Math.log10(Math.max(mag, 1e-6)));
      const phaseDeg = (Math.atan2(hIm, hRe) * 180) / PI;
      out[i] = { freq, mag, magDb, phaseDeg };
    }
    return out;
  }

  function generateFilterTestSignal(opts) {
    const N = opts.N || 220;
    const fs = opts.fs || 2000;
    const mode = opts.mode || 'mixed';
    const x = new Array(N);
    const rng = makeSeededRng(77);
    for (let n = 0; n < N; n++) {
      const t = n / fs;
      if (mode === 'step') {
        x[n] = n < 30 ? 0 : (1.0 + 0.18 * Math.sin(TAU * 650 * t));
      } else if (mode === 'noisy') {
        x[n] = Math.sin(TAU * 60 * t) + 0.35 * Math.sin(TAU * 580 * t) + 0.12 * (rng() - 0.5) * 2;
      } else {
        // mixed: 45 Hz baseline + 260 Hz mid + 720 Hz high
        x[n] = 0.65 * Math.sin(TAU * 45 * t) + 0.6 * Math.sin(TAU * 260 * t) + 0.5 * Math.sin(TAU * 720 * t);
      }
    }
    return x;
  }

  /* --------------------------------------------------------------------------
     5. UART SERIAL FRAME DECODER
     -------------------------------------------------------------------------- */
  function computeParityBit(dataBitsArr, parityMode) {
    const mode = (parityMode || 'none').toLowerCase();
    if (mode === 'none') return null;
    let ones = 0;
    for (let i = 0; i < dataBitsArr.length; i++) ones += dataBitsArr[i] ? 1 : 0;
    if (mode === 'even') return ones % 2 === 0 ? 0 : 1;
    if (mode === 'odd') return ones % 2 === 0 ? 1 : 0;
    return null;
  }

  function encodeUartFrame(char, opts) {
    const dataBits = opts.dataBits === 7 ? 7 : 8;
    const parity = (opts.parity || 'none').toLowerCase();
    const stopBits = opts.stopBits === 2 ? 2 : 1;
    const code = char.charCodeAt(0) & ((1 << dataBits) - 1);

    const bits = [];
    const dataArr = [];
    bits.push({ kind: 'START', label: 'ST', value: 0 });
    for (let i = 0; i < dataBits; i++) {
      const bitVal = (code >> i) & 1; // LSB first!
      dataArr.push(bitVal);
      bits.push({ kind: 'DATA', label: 'D' + i, value: bitVal });
    }
    const pBit = computeParityBit(dataArr, parity);
    if (pBit !== null) {
      bits.push({ kind: 'PARITY', label: parity === 'even' ? 'PE' : 'PO', value: pBit });
    }
    for (let s = 0; s < stopBits; s++) {
      bits.push({ kind: 'STOP', label: stopBits > 1 ? 'SP' + (s + 1) : 'SP', value: 1 });
    }

    return {
      char,
      ascii: char.charCodeAt(0),
      maskedValue: code,
      hex: '0x' + code.toString(16).toUpperCase().padStart(2, '0'),
      binaryLsbFirst: dataArr.join(''),
      binaryMsbFirst: dataArr.slice().reverse().join(''),
      parityBit: pBit,
      bits
    };
  }

  function encodeUartMessage(text, opts) {
    const baud = Math.max(300, Number(opts.baud) || 115200);
    const dataBits = opts.dataBits === 7 ? 7 : 8;
    const parity = (opts.parity || 'none').toLowerCase();
    const stopBits = opts.stopBits === 2 ? 2 : 1;
    const cleanText = String(text || 'A');
    const parityCount = parity === 'none' ? 0 : 1;
    const frameBits = 1 + dataBits + parityCount + stopBits;
    const bitTimeUs = 1e6 / baud;
    const frameTimeMs = (frameBits / baud) * 1000;
    const totalChars = cleanText.length;
    const totalBits = totalChars * frameBits;
    const totalTimeMs = (totalBits / baud) * 1000;
    const efficiencyPct = (dataBits / frameBits) * 100;
    const maxBytesPerSec = baud / frameBits;
    const payloadBps = (baud * dataBits) / frameBits;

    const frames = [];
    for (let i = 0; i < totalChars; i++) {
      frames.push(encodeUartFrame(cleanText[i], { dataBits, parity, stopBits }));
    }

    return {
      text: cleanText,
      baud,
      dataBits,
      parity,
      stopBits,
      configStr: `${dataBits}${parity === 'none' ? 'N' : parity === 'even' ? 'E' : 'O'}${stopBits}`,
      frameBits,
      bitTimeUs,
      frameTimeMs,
      totalChars,
      totalBits,
      totalTimeMs,
      efficiencyPct,
      maxBytesPerSec,
      payloadBps,
      frames
    };
  }

  /* --------------------------------------------------------------------------
     6. SPI & I²C BUS PROTOCOL TIMING VISUALIZER
     -------------------------------------------------------------------------- */
  function buildSpiTiming(opts) {
    const mode = Math.max(0, Math.min(3, Math.round(Number(opts.mode) || 0)));
    const cpol = (mode >> 1) & 1;
    const cpha = mode & 1;
    const txByte = Math.max(0, Math.min(255, Number(opts.txByte) || 0xA5));
    const rxByte = Math.max(0, Math.min(255, Number(opts.rxByte) || 0x3C));

    // Mode 0 (0,0): sample rising, shift falling
    // Mode 1 (0,1): sample falling, shift rising
    // Mode 2 (1,0): sample falling, shift rising
    // Mode 3 (1,1): sample rising, shift falling
    const sampleOnRising = (cpol ^ cpha) === 0;
    const samplingEdge = sampleOnRising ? 'Rising ↑' : 'Falling ↓';
    const shiftEdge = sampleOnRising ? 'Falling ↓' : 'Rising ↑';

    const bits = [];
    for (let i = 7; i >= 0; i--) {
      bits.push({
        idx: i,
        mosi: (txByte >> i) & 1,
        miso: (rxByte >> i) & 1
      });
    }

    // Half-cycle timeline: 0 = idle before CS low, 1..16 = 8 clock pulses, 17 = idle after CS high
    const activeClk = cpol ? 0 : 1;
    const sclk = [];
    for (let b = 0; b < 8; b++) {
      // First half of bit period
      sclk.push(cpha === 0 ? cpol : activeClk);
      // Second half of bit period
      sclk.push(cpha === 0 ? activeClk : cpol);
    }

    // Sampling edge occurs at transition into second half (offset +1.0) if CPHA=0,
    // wait: for CPHA=0, leading edge (offset 0.5) samples data; trailing edge (offset 1.0) shifts.
    // For CPHA=1, leading edge (offset 0.0) shifts data; trailing edge (offset 0.5) samples.
    // To keep waveform visually exact: each bit occupies 2 half-slots: [2b, 2b+1].
    //   CPHA=0: data valid from 2b..2b+2; leading edge at 2b+0.5 samples!
    //   CPHA=1: leading edge at 2b shifts; trailing edge at 2b+1 samples!
    const sampleSlots = [];
    for (let b = 0; b < 8; b++) {
      sampleSlots.push(cpha === 0 ? 2 * b + 1 : 2 * b + 1);
    }

    return {
      mode,
      cpol,
      cpha,
      txByte,
      rxByte,
      txHex: '0x' + txByte.toString(16).toUpperCase().padStart(2, '0'),
      rxHex: '0x' + rxByte.toString(16).toUpperCase().padStart(2, '0'),
      idleClk: cpol,
      activeClk,
      sampleOnRising,
      samplingEdge,
      shiftEdge,
      bits,
      sclk,
      sampleSlots
    };
  }

  function buildI2cFrame(opts) {
    const addr7 = Math.max(0, Math.min(0x7F, Number(opts.addr7) & 0x7F));
    const rw = opts.rw ? 1 : 0; // 0=Write, 1=Read
    const dataByte = Math.max(0, Math.min(0xFF, Number(opts.dataByte) & 0xFF));
    const ackAddr = opts.ackAddr !== false; // true => ACK (SDA low)
    const ackData = opts.ackData !== false;

    const addrByte = (addr7 << 1) | rw;
    const events = [];

    events.push({ kind: 'IDLE', label: 'IDLE', sda: 1, scl: 1 });
    events.push({ kind: 'START', label: 'S', sda: 0, scl: 1 });
    for (let i = 6; i >= 0; i--) {
      events.push({ kind: 'ADDR', label: 'A' + i, sda: (addr7 >> i) & 1, scl: 'pulse' });
    }
    events.push({ kind: 'RW', label: rw ? 'R' : 'W', sda: rw, scl: 'pulse' });
    events.push({ kind: 'ACK', label: ackAddr ? 'ACK' : 'NACK', sda: ackAddr ? 0 : 1, scl: 'pulse' });
    for (let i = 7; i >= 0; i--) {
      events.push({ kind: 'DATA', label: 'D' + i, sda: (dataByte >> i) & 1, scl: 'pulse' });
    }
    events.push({ kind: 'ACK', label: ackData ? 'ACK' : 'NACK', sda: ackData ? 0 : 1, scl: 'pulse' });
    events.push({ kind: 'STOP', label: 'P', sda: 1, scl: 1 });

    return {
      addr7,
      addrHex: '0x' + addr7.toString(16).toUpperCase().padStart(2, '0'),
      rw,
      rwLabel: rw ? 'READ (1)' : 'WRITE (0)',
      addrByteHex: '0x' + addrByte.toString(16).toUpperCase().padStart(2, '0'),
      dataByte,
      dataHex: '0x' + dataByte.toString(16).toUpperCase().padStart(2, '0'),
      ackAddr,
      ackData,
      events
    };
  }

  /* --------------------------------------------------------------------------
     7. PWM & ADC SENSOR SCALING LAB
     -------------------------------------------------------------------------- */
  function computePwm(opts) {
    const freqHz = Math.max(1, Number(opts.freqHz) || 1000);
    const dutyPct = Math.max(0, Math.min(100, Number(opts.dutyPct) || 0));
    const vcc = Math.max(0.5, Number(opts.vcc) || 3.3);
    const timerBits = Math.max(4, Math.min(16, Math.round(Number(opts.timerBits) || 8)));

    const d = dutyPct / 100;
    const periodMs = 1000 / freqHz;
    const periodUs = 1e6 / freqHz;
    const onTimeUs = periodUs * d;
    const offTimeUs = periodUs * (1 - d);
    const vAvg = d * vcc;
    const vRms = Math.sqrt(d) * vcc;
    const maxTimer = (1 << timerBits) - 1;
    const compareCount = Math.round(d * maxTimer);

    return {
      freqHz,
      dutyPct,
      vcc,
      timerBits,
      maxTimer,
      compareCount,
      periodMs,
      periodUs,
      onTimeUs,
      offTimeUs,
      vAvg,
      vRms
    };
  }

  function convertAdc(opts) {
    const bits = Math.max(8, Math.min(16, Math.round(Number(opts.bits) || 12)));
    const vRef = Math.max(0.5, Number(opts.vRef) || 3.3);
    const sensor = opts.sensor || 'tmp36';
    const maxCount = Math.pow(2, bits) - 1;
    const lsbV = vRef / Math.pow(2, bits);

    function vToTemp(v) {
      if (sensor === 'lm35') return v * 100; // 10 mV/°C from 0 V
      if (sensor === 'linear100') return (v / vRef) * 100;
      return (v - 0.5) * 100; // TMP36: 500 mV offset at 0°C, 10 mV/°C
    }
    function tempToV(t) {
      if (sensor === 'lm35') return t / 100;
      if (sensor === 'linear100') return (t / 100) * vRef;
      return 0.5 + t / 100;
    }

    let voltage = 0.75;
    if (opts.source === 'raw') {
      const r = Math.max(0, Math.min(maxCount, Number(opts.raw) || 0));
      voltage = (r / maxCount) * vRef;
    } else if (opts.source === 'temp') {
      voltage = Math.max(0, Math.min(vRef, tempToV(Number(opts.tempC) || 0)));
    } else {
      voltage = Math.max(0, Math.min(vRef, Number(opts.voltage) || 0));
    }

    const raw = Math.max(0, Math.min(maxCount, Math.round((voltage / vRef) * maxCount)));
    const quantizedVoltage = (raw / maxCount) * vRef;
    const tempC = vToTemp(quantizedVoltage);
    const tempF = tempC * 1.8 + 32;
    const hexRaw = '0x' + raw.toString(16).toUpperCase().padStart(Math.ceil(bits / 4), '0');
    const tempResC = sensor === 'linear100' ? (lsbV / vRef) * 100 : lsbV * 100;

    return {
      bits,
      vRef,
      sensor,
      maxCount,
      lsbMv: lsbV * 1000,
      raw,
      hexRaw,
      voltage: quantizedVoltage,
      tempC,
      tempF,
      tempResC,
      pctFs: (raw / maxCount) * 100
    };
  }

  /* --------------------------------------------------------------------------
     8. PID CONTROL LOOP LIVE TUNER (Discrete-Time 2nd-Order Plants)
     -------------------------------------------------------------------------- */
  const PID_PLANTS = {
    motor: {
      name: 'DC Motor Speed',
      unit: 'RPM',
      setpoint: 100,
      dt: 0.02,
      steps: 250, // 5.0 s
      wn: 3.4,
      zeta: 0.35,
      gain: 1.0,
      uMax: 250,
      presets: {
        p_only: { kp: 1.4, ki: 0.0, kd: 0.0, antiWindup: true },
        underdamped: { kp: 3.8, ki: 3.5, kd: 0.12, antiWindup: false },
        critically_damped: { kp: 1.5, ki: 2.2, kd: 0.65, antiWindup: true },
        pid_tuned: { kp: 2.2, ki: 4.0, kd: 0.55, antiWindup: true }
      }
    },
    oven: {
      name: 'Temperature Oven',
      unit: '°C',
      setpoint: 100,
      dt: 0.1,
      steps: 250, // 25 s
      wn: 0.65,
      zeta: 0.9,
      gain: 1.0,
      uMax: 220,
      presets: {
        p_only: { kp: 2.0, ki: 0.0, kd: 0.0, antiWindup: true },
        underdamped: { kp: 7.5, ki: 2.6, kd: 0.2, antiWindup: false },
        critically_damped: { kp: 2.6, ki: 1.25, kd: 1.6, antiWindup: true },
        pid_tuned: { kp: 3.8, ki: 1.9, kd: 1.4, antiWindup: true }
      }
    },
    drone: {
      name: 'Drone Altitude',
      unit: 'm',
      setpoint: 10,
      dt: 0.02,
      steps: 300, // 6.0 s
      wn: 2.2,
      zeta: 0.18,
      gain: 1.0,
      uMax: 35,
      presets: {
        p_only: { kp: 1.2, ki: 0.0, kd: 0.0, antiWindup: true },
        underdamped: { kp: 3.2, ki: 2.4, kd: 0.1, antiWindup: false },
        critically_damped: { kp: 1.8, ki: 1.6, kd: 1.25, antiWindup: true },
        pid_tuned: { kp: 2.4, ki: 2.5, kd: 1.15, antiWindup: true }
      }
    }
  };

  function simulatePid(opts) {
    const plantKey = PID_PLANTS[opts.plant] ? opts.plant : 'motor';
    const plant = PID_PLANTS[plantKey];
    const kp = Math.max(0, Number(opts.kp) || 0);
    const ki = Math.max(0, Number(opts.ki) || 0);
    const kd = Math.max(0, Number(opts.kd) || 0);
    const antiWindup = opts.antiWindup !== false;
    const sp = Number(opts.setpoint) || plant.setpoint;
    const dt = plant.dt;
    const steps = plant.steps;
    const wn2 = plant.wn * plant.wn;
    const twoZetaWn = 2 * plant.zeta * plant.wn;
    const uMax = plant.uMax;
    const disturbance = Boolean(opts.disturbance);

    let y = 0;
    let yDot = 0;
    let prevY = 0;
    let integral = 0;
    let dFilt = 0;
    const dAlpha = 0.25; // lightweight derivative low-pass

    const t = new Array(steps);
    const yArr = new Array(steps);
    const uArr = new Array(steps);
    const spArr = new Array(steps);

    for (let i = 0; i < steps; i++) {
      const ti = i * dt;
      const err = sp - y;

      // Derivative on measurement avoids derivative kick
      const dyMeas = i === 0 ? 0 : -(y - prevY) / dt;
      dFilt = dFilt + dAlpha * (dyMeas - dFilt);

      const candidateInt = integral + err * dt;
      const uRaw = kp * err + ki * candidateInt + kd * dFilt;
      const uSat = Math.max(0, Math.min(uMax, uRaw));

      // Anti-windup: stop integrating when saturated in the direction of error
      if (antiWindup) {
        const pushingHigh = uRaw > uMax && err > 0;
        const pushingLow = uRaw < 0 && err < 0;
        if (!pushingHigh && !pushingLow) {
          integral = candidateInt;
        }
      } else {
        integral = candidateInt;
      }

      const loadDist = disturbance && i >= Math.floor(steps * 0.58) && i < Math.floor(steps * 0.72) ? -0.35 * sp : 0;

      // Integrate 2nd-order plant: y'' + 2ζω_n·y' + ω_n²·y = K·ω_n²·(u + d)
      // Sub-stepped RK2 for crisp numerical stability
      const subSteps = 4;
      const h = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const acc1 = wn2 * (plant.gain * uSat + loadDist - y) - twoZetaWn * yDot;
        const yMid = y + 0.5 * h * yDot;
        const vMid = yDot + 0.5 * h * acc1;
        const acc2 = wn2 * (plant.gain * uSat + loadDist - yMid) - twoZetaWn * vMid;
        y += h * vMid;
        yDot += h * acc2;
      }

      prevY = yArr[i > 0 ? i - 1 : 0] || 0;
      t[i] = ti;
      yArr[i] = y;
      uArr[i] = uSat;
      spArr[i] = sp;
    }

    const metrics = computeStepMetrics(t, yArr, uArr, sp);
    return { plantKey, plant, t, y: yArr, u: uArr, sp: spArr, metrics, kp, ki, kd, antiWindup };
  }

  function computeStepMetrics(t, y, u, sp) {
    const n = y.length;
    const peak = Math.max(...y);
    const overshootPct = sp > 0 ? Math.max(0, ((peak - sp) / sp) * 100) : 0;
    const finalY = y[n - 1];
    const steadyStateError = Math.abs(sp - finalY);
    const steadyStateErrorPct = sp > 0 ? (steadyStateError / sp) * 100 : 0;

    let t10 = null;
    let t90 = null;
    for (let i = 0; i < n; i++) {
      if (t10 === null && y[i] >= 0.1 * sp) t10 = t[i];
      if (t90 === null && y[i] >= 0.9 * sp) t90 = t[i];
    }
    const riseTime = t10 !== null && t90 !== null ? Math.max(0, t90 - t10) : null;

    // 2% settling band
    const band = 0.02 * sp;
    let lastOutIdx = -1;
    for (let i = 0; i < n; i++) {
      if (Math.abs(y[i] - sp) > band) lastOutIdx = i;
    }
    const settled = lastOutIdx < n - 1;
    const settlingTime = settled ? t[Math.min(n - 1, lastOutIdx + 1)] : null;

    let iae = 0;
    const dt = n > 1 ? t[1] - t[0] : 0;
    for (let i = 0; i < n; i++) iae += Math.abs(sp - y[i]) * dt;

    return { peak, overshootPct, riseTime, settlingTime, settled, finalY, steadyStateError, steadyStateErrorPct, iae };
  }

  global.DSPEngines = {
    FOURIER_PRESETS,
    generateFourierWave,
    computeWaveStats,
    computeAliasing,
    computeQuantizationMetrics,
    simulateSampling,
    windowCoefficients,
    fftRadix2,
    analyzeFFT,
    generateSignalForFFT,
    designMovingAvg,
    designBiquad,
    applyFilter,
    computeFreqResponse,
    generateFilterTestSignal,
    computeParityBit,
    encodeUartFrame,
    encodeUartMessage,
    buildSpiTiming,
    buildI2cFrame,
    computePwm,
    convertAdc,
    PID_PLANTS,
    simulatePid,
    computeStepMetrics
  };
})(typeof window !== 'undefined' ? window : globalThis);
