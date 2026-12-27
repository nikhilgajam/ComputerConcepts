/* ============================================================================
   Signals, DSP & Embedded Studio — Searchable Reference Cheat Sheet
   Exports: window.DSP_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.DSP_REFERENCE = [
    {
      cat: 'Signals & Fourier',
      title: 'Standard Waveform Fourier Series',
      code: 'Square   : (4/π) [sin(ωt) + (1/3)sin(3ωt) + (1/5)sin(5ωt) + ...]\nTriangle : (8/π²) [sin(ωt) − (1/9)sin(3ωt) + (1/25)sin(5ωt) − ...]\nSawtooth : (2/π) [sin(ωt) − (1/2)sin(2ωt) + (1/3)sin(3ωt) − ...]',
      notes: 'Square & Triangle use only odd harmonics (half-wave symmetry). Gibbs phenomenon leaves a persistent ~8.95% overshoot at jump discontinuities.'
    },
    {
      cat: 'Signals & Fourier',
      title: 'RMS, Peak-to-Peak & Crest Factor',
      code: 'RMS   = sqrt((1/N) · Σ x[n]²)\nVpp   = max(x) − min(x)\nCrest = V_peak / RMS   (Sine = √2 ≈ 1.414, Square = 1.0, Triangle = √3 ≈ 1.732)\nTHD%  = 100 · sqrt(A₂² + A₃² + ...) / A₁',
      notes: 'Crest factor measures how "peaky" a waveform is; audio limiters and power amplifiers are sized around crest factor.'
    },
    {
      cat: 'Sampling & ADC',
      title: 'Nyquist-Shannon Sampling & Aliasing',
      code: 'Nyquist limit : f_s > 2 · f_max\nAlias freq    : f_alias = |f − k · f_s|,  k = round(f / f_s)\nExample       : f = 70 Hz, f_s = 100 Hz → k = 1 → f_alias = 30 Hz',
      notes: 'Always place an analog anti-aliasing low-pass filter before the ADC with cutoff safely below f_s / 2.'
    },
    {
      cat: 'Sampling & ADC',
      title: 'ADC Resolution, LSB & Quantization SNR',
      code: 'Levels  = 2^N\nLSB (V) = V_ref / 2^N\nSNR(dB) = 6.02 · N + 1.76   (8-bit: 49.92 dB, 12-bit: 74.00 dB, 16-bit: 98.08 dB)\nENOB    = (SINAD_dB − 1.76) / 6.02',
      notes: 'Each extra bit of ADC resolution cuts quantization step size in half and adds ~6.02 dB of theoretical dynamic range.'
    },
    {
      cat: 'FFT & Spectral',
      title: 'Cooley-Tukey Radix-2 FFT & Parseval',
      code: 'DFT       : X[k] = Σ x[n] · e^(−j·2π·k·n/N)\nBin width : Δf = f_s / N    (Nyquist bin = N / 2)\nParseval  : Σ |x[n]|² = (1/N) · Σ |X[k]|²\nComplexity: O(N log₂ N) vs naive DFT O(N²)',
      notes: 'Increasing N improves frequency resolution Δf but reduces time localization (time-frequency uncertainty tradeoff).'
    },
    {
      cat: 'FFT & Spectral',
      title: 'Window Functions & Spectral Leakage',
      code: 'Rectangular : CG = 1.00, ENBW = 1.00 bin, Sidelobe = −13 dB\nHann        : CG = 0.50, ENBW = 1.50 bin, Sidelobe = −31 dB\nHamming     : CG = 0.54, ENBW = 1.36 bin, Sidelobe = −43 dB\nBlackman    : CG = 0.42, ENBW = 1.73 bin, Sidelobe = −58 dB',
      notes: 'When a tone does not land cleanly on an FFT bin, windowing tapers frame edges to suppress spectral leakage sidelobes.'
    },
    {
      cat: 'Digital Filters',
      title: 'FIR Moving Average Filter',
      code: 'y[n] = (1/M) · Σ_{k=0}^{M-1} x[n − k]\nGroup delay = (M − 1) / 2 samples   (linear phase!)\nNulls at f = m · (f_s / M) for m = 1, 2, ...',
      notes: 'Always unconditionally stable and exact linear phase, but has slow roll-off and -13 dB stopband sidelobes.'
    },
    {
      cat: 'Digital Filters',
      title: 'IIR Biquad Difference Equation (RBJ)',
      code: 'y[n] = b₀x[n] + b₁x[n−1] + b₂x[n−2] − a₁y[n−1] − a₂y[n−2]\nω₀ = 2π·f_c / f_s,   α = sin(ω₀) / (2·Q)\nButterworth maximally flat: Q = 1/√2 ≈ 0.7071',
      notes: 'Biquads give sharp frequency roll-off with only 5 multiplies per sample. Higher Q introduces a resonant peak at f_c.'
    },
    {
      cat: 'Serial Buses',
      title: 'UART Frame Format & Timing',
      code: 'IDLE (1) → START (0) → D₀..D₆/D₇ (LSB first!) → [PARITY] → STOP (1/2)\nBit period = 1 / baud\nFrame time = (frame_bits / baud) × 1000 ms\n8N1 efficiency = 8 / 10 = 80%',
      notes: 'UART is asynchronous (no shared clock wire). Both ends must agree on baud rate within ~±2–3% to avoid framing errors.'
    },
    {
      cat: 'Serial Buses',
      title: 'SPI Clock Modes (CPOL / CPHA)',
      code: 'Mode 0 (CPOL=0, CPHA=0): Idle LOW,  Sample Rising  ↑, Shift Falling ↓\nMode 1 (CPOL=0, CPHA=1): Idle LOW,  Sample Falling ↓, Shift Rising  ↑\nMode 2 (CPOL=1, CPHA=0): Idle HIGH, Sample Falling ↓, Shift Rising  ↑\nMode 3 (CPOL=1, CPHA=1): Idle HIGH, Sample Rising  ↑, Shift Falling ↓',
      notes: 'Full-duplex synchronous bus using SCLK, MOSI, MISO, and active-low CS. Fast (tens of MHz), requires 1 CS line per peripheral.'
    },
    {
      cat: 'Serial Buses',
      title: 'I²C Open-Drain Framing Protocol',
      code: 'START: SDA ↓ while SCL = HIGH\nADDR : 7-bit A₆..A₀ + R/W (0=Write, 1=Read) + ACK/NACK\nDATA : 8-bit D₇..D₀ + ACK/NACK (repeated)\nSTOP : SDA ↑ while SCL = HIGH',
      notes: 'Requires external pull-up resistors (typically 2.2 kΩ – 10 kΩ) to VDD. Supports multiple targets on just 2 shared wires.'
    },
    {
      cat: 'Embedded I/O',
      title: 'PWM Averages & Timer Compare',
      code: 'T = 1 / f_PWM,   t_on = D · T,   t_off = (1 − D) · T\nV_avg = D · V_cc\nV_rms = √D · V_cc\nOCR   = round(D · (2^bits − 1))',
      notes: 'Higher PWM frequency reduces visible flicker and eases RC low-pass filtering, at the cost of higher switching losses.'
    },
    {
      cat: 'Embedded I/O',
      title: 'Temperature Sensor Scaling (ADC)',
      code: 'TMP36     : V = 0.50 + 0.01·T  →  T(°C) = (V − 0.50) × 100\nLM35      : V = 0.01·T         →  T(°C) = V × 100\nRaw→Volt  : V = (raw / (2^N − 1)) · V_ref',
      notes: 'TMP36 measures negative temperatures down to −40°C on a single unipolar supply thanks to its 500 mV offset.'
    },
    {
      cat: 'Control Systems',
      title: 'Discrete PID Controller & Anti-Windup',
      code: 'e[k] = r[k] − y[k]\nu[k] = Kp·e[k] + Ki·Σ(e·Δt) − Kd·(Δy/Δt)\nDerivative-on-measurement avoids setpoint step "derivative kick".\nAnti-windup halts integration while actuator is saturated in error direction.',
      notes: 'Kp speeds rise time, Ki eliminates steady-state error, and Kd damps overshoot & oscillation (sensitive to measurement noise).'
    },
    {
      cat: 'Control Systems',
      title: 'Step Response Performance Metrics',
      code: 'Rise Time (t_r)     : Time from 10% to 90% of setpoint\nOvershoot (%OS)     : max(0, (peak − r) / r) × 100%\nSettling Time (t_s) : Time to stay within ±2% of setpoint\nSteady-State Error  : |r − y(∞)|',
      notes: 'Good embedded loops balance fast t_r against acceptable %OS and reject load disturbances without actuator saturation.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
