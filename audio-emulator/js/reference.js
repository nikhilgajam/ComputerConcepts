/* ============================================================================
   Audio & Music DSP Studio — Searchable Quick Reference Cheat Sheet
   Exports: window.AUDIO_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.AUDIO_REFERENCE = [
    {
      cat: 'Synthesis & ADSR',
      title: 'Classic Oscillator Waveforms & Harmonics',
      code: 'Sine     : Pure fundamental f₀ (no overtones)\nTriangle : Odd harmonics only, amplitude 1/k² (soft, flute-like)\nSquare   : Odd harmonics only, amplitude 1/k  (hollow, clarinet/retro)\nSawtooth : All harmonics (even & odd), 1/k    (bright, brass/strings)',
      notes: 'Subtractive synthesis starts with harmonically rich Sawtooth/Square waves and sculpts brightness using a resonant low-pass filter.'
    },
    {
      cat: 'Synthesis & ADSR',
      title: 'ADSR Amplitude Envelope Stages',
      code: 'Attack  (A): Time 0 → 1.0 peak after key press\nDecay   (D): Time 1.0 → Sustain level\nSustain (S): Held amplitude level (0.0 – 1.0) while key is down\nRelease (R): Time Sustain → 0.0 after key release',
      notes: 'Percussive plucks use short A + short D + low S. Lush pads use slow A + long R.'
    },
    {
      cat: 'Synthesis & ADSR',
      title: 'Resonant Low-Pass Filter (Cutoff & Q)',
      code: 'Cutoff f_c : Frequency where output drops −3 dB (slope −12 dB/oct per biquad)\nQ Factor   : Bandwidth/resonance (Q = 0.707 flat Butterworth, Q > 2 peaks at f_c)\nSelf-osc.  : Very high Q turns the filter itself into a sine oscillator',
      notes: 'Sweeping cutoff downward removes high harmonics first, turning a bright sawtooth into a warm bass.'
    },
    {
      cat: 'Music Theory & MIDI',
      title: 'MIDI Note to Frequency (12-TET Equal Temperament)',
      code: 'f(n) = 440 × 2^((n − 69) / 12)   Hz\nn(f) = 69 + 12 × log₂(f / 440)\nExamples: A4 (MIDI 69) = 440.00 Hz | C4 (60) = 261.63 Hz | A3 (57) = 220.00 Hz\n1 semitone = 2^(1/12) ≈ 1.05946  |  100 cents = 1 semitone',
      notes: 'Every +12 MIDI notes doubles frequency (one octave). Every cent is 1/100th of a semitone (1/1200 octave).'
    },
    {
      cat: 'Music Theory & MIDI',
      title: 'Just Intonation vs 12-TET Deviation',
      code: 'Perfect 5th (3:2 = 1.5000) vs 2^(7/12) = 1.4983  →  −2.0 cents\nPerfect 4th (4:3 = 1.3333) vs 2^(5/12) = 1.3348  →  +2.0 cents\nMajor 3rd   (5:4 = 1.2500) vs 2^(4/12) = 1.2599  → +13.7 cents\nMinor 3rd   (6:5 = 1.2000) vs 2^(3/12) = 1.1892  → −15.6 cents',
      notes: '12-TET slightly compromises pure ratios so instruments can modulate freely across all 12 musical keys.'
    },
    {
      cat: 'Music Theory & MIDI',
      title: 'Wavelength & Period in Air',
      code: 'Period     : T = 1000 / f   (ms)\nWavelength : λ = c / f      (m), where c ≈ 343 m/s at 20 °C\nExample    : 100 Hz → λ = 3.43 m | 1 kHz → 34.3 cm | 10 kHz → 3.43 cm',
      notes: 'Room standing waves and acoustic treatment sizes depend directly on physical wavelength λ.'
    },
    {
      cat: 'Mel & Spectrograms',
      title: 'Hz ↔ Mel Perceptual Scale Formulas',
      code: 'm(f) = 2595 × log₁₀(1 + f / 700)\nf(m) = 700 × (10^(m / 2595) − 1)\nExamples: 700 Hz → 781 Mel | 1000 Hz → 1000 Mel | 4000 Hz → 2146 Mel',
      notes: 'Human hearing resolves pitch finely below 1 kHz and logarithmically above it; Mel filterbanks mirror cochlear spacing.'
    },
    {
      cat: 'Mel & Spectrograms',
      title: 'STFT & Log-Mel Spectrograms for Speech AI',
      code: '1. Frame audio (e.g. 25 ms window, 10 ms hop)\n2. Multiply by Hann window & run FFT → power spectrum |X[k]|²\n3. Apply M overlapping triangular Mel filters (e.g. 80 or 128 bands)\n4. Take log(E_m + ε) → decibel-compressed features for Whisper / ASR',
      notes: 'Log-Mel spectrograms mimic human loudness (log) and frequency (Mel) perception, dramatically shrinking input dimension for neural models.'
    },
    {
      cat: 'Pitch Detection',
      title: 'Autocorrelation Function R(τ)',
      code: 'R(τ) = Σ x[n] · x[n + τ],   r(τ) = R(τ) / R(0)\nPeak lag τ* after first zero crossing → f₀ = f_s / τ*\nParabolic fit: δ = 0.5 · (r[τ−1] − r[τ+1]) / (r[τ−1] − 2r[τ] + r[τ+1])',
      notes: 'Autocorrelation works even on missing-fundamental voices because all harmonics share the fundamental period τ*.'
    },
    {
      cat: 'Dynamics & Loudness',
      title: 'Compressor Static Transfer Curve',
      code: 'Below Threshold (x ≤ T) : y = x\nAbove Threshold (x > T) : y = T + (x − T) / R   (dB)\nSoft Knee (width W)     : Quadratic blend over [T − W/2, T + W/2]\nLimiter                 : Ratio R → ∞ (brickwall ceiling)',
      notes: 'Gain reduction reduces Crest Factor (Peak − RMS). Adding makeup gain raises perceived loudness while taming peaks.'
    },
    {
      cat: 'Dynamics & Loudness',
      title: 'Soft Clipping & LUFS Loudness',
      code: 'Soft clip (tanh) : y = tanh(drive · x) / tanh(drive)\ndBFS             : 0 dBFS = digital full-scale peak (above clips!)\nLUFS             : K-weighted integrated loudness (−14 LUFS typical streaming)',
      notes: 'Soft saturation introduces pleasant odd harmonics gradually instead of harsh flat-top hard clipping.'
    },
    {
      cat: 'EQ & Delay',
      title: 'RBJ Biquad EQ Filters (Low Shelf, Peaking, High Shelf)',
      code: 'y[n] = b₀x[n] + b₁x[n−1] + b₂x[n−2] − a₁y[n−1] − a₂y[n−2]\nA = 10^(gainDb / 40),  ω₀ = 2π·f₀ / f_s,  α = sin(ω₀) / (2Q)\nUnity gain = 0 dB (A = 1.0 → filter becomes a transparent wire)',
      notes: 'Cascading Low Shelf + Peaking Mid + High Shelf biquads creates a musical, phase-coherent 3-band parametric equalizer.'
    },
    {
      cat: 'EQ & Delay',
      title: 'Feedback Delay & RT60 Decay Time',
      code: 'y[n] = (1 − w)·x[n] + w·d[n],   d[n] = x[n − D] + g·d[n − D]\nEcho amplitudes : w, w·g, w·g², w·g³, ...\nRT60 (−60 dB)   : T₆₀ = D_ms × (−3 / log₁₀(g))   (for 0 < g < 1)',
      notes: 'Keep feedback g < 1.0 for stability; g = 0.50 drops by 6 dB per echo and reaches −60 dB after 10 echoes.'
    },
    {
      cat: 'Quantization & PCM',
      title: 'PCM Dynamic Range, Bitrate & File Size',
      code: 'Levels      = 2^N\nDynamic Rng = 6.02 · N + 1.76 dB   (16-bit: 98.08 dB, 24-bit: 146.24 dB)\nBitrate     = f_s × N × channels   (CD: 44100 × 16 × 2 = 1,411,200 bps)\nSize/min    = (Bitrate / 8) × 60 / 1,048,576  =  10.09 MB/min (MiB)',
      notes: 'TPDF dithering adds tiny triangular noise (±1 LSB) before truncation, turning correlated distortion into gentle hiss.'
    },
    {
      cat: 'Codecs & Latency',
      title: 'Audio Buffer Latency Calculation',
      code: 'Single Buffer : t_buf = (bufferSamples / sampleRate) × 1000 ms\nRoundtrip     : t_rt  = 2 × t_buf + converter/driver overhead\nExample       : 128 @ 48 kHz = 2.67 ms buffer (~5.33 ms I/O)',
      notes: 'Small buffers (64–128) reduce latency for live monitoring; larger buffers (512–2048) prevent clicks/dropouts during mixing.'
    },
    {
      cat: 'Codecs & Latency',
      title: 'Common Audio Codec Tradeoffs',
      code: 'WAV/PCM : Uncompressed | 1411 kbps (CD) | <1 ms latency  | Editing/Masters\nFLAC    : Lossless     | ~880 kbps      | 5–20 ms        | Archival/Hi-Fi\nMP3     : Lossy        | 128–320 kbps   | 25–60 ms       | Compatibility\nAAC-LC  : Lossy        | 96–256 kbps    | 20–45 ms       | Streaming/Mobile\nOpus    : Lossy Hybrid | 24–160 kbps    | 2.5–26.5 ms    | WebRTC/Discord',
      notes: 'Opus combines SILK (speech linear prediction) and CELT (MDCT music coding) to beat MP3 and AAC at almost every bitrate.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
