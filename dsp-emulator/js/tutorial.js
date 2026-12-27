/* ============================================================================
   Signals, DSP & Embedded Studio — 18-Lesson Curriculum
   Zero quizzes, no leading numbers in titles, localStorage progress supported.
   Exports: window.DSP_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.DSP_TUTORIAL = [
    {
      id: 1,
      level: 'Beginner',
      est: '5 min',
      labView: 'fourier',
      labLabel: 'Open Waveform & Fourier Lab',
      title: 'Analog Signals, Frequency & Phase',
      body: `
        <p>Every signal in audio, RF, radar, and embedded sensors is a function of time <code>x(t)</code>. The fundamental building block is the sinusoid:</p>
        <pre>x(t) = A · sin(2πft + φ)</pre>
        <ul>
          <li><strong>Amplitude (A):</strong> Peak excursion from zero. Peak-to-peak voltage is <code>2A</code> for a symmetric sine wave.</li>
          <li><strong>Frequency (f):</strong> Cycles per second in Hertz (<code>Hz</code>), inverse of the period <code>T = 1/f</code>.</li>
          <li><strong>Phase (φ):</strong> Horizontal time shift in radians or degrees.</li>
        </ul>
        <p>Try sliding the fundamental amplitude <code>H1</code> in the Waveform Lab and watch <strong>RMS</strong> (<code>A/√2</code> for a pure sine) and <strong>Crest Factor</strong> (<code>√2 ≈ 1.414</code>) update live.</p>`
    },
    {
      id: 2,
      level: 'Beginner',
      est: '7 min',
      labView: 'fourier',
      labLabel: 'Open Fourier Series Builder',
      title: 'Fourier Series & Harmonic Synthesis',
      body: `
        <p>Joseph Fourier proved that any periodic waveform can be constructed by summing pure sine and cosine harmonics at integer multiples of the fundamental frequency <code>f, 2f, 3f, ...</code>.</p>
        <pre>Square   : (4/π) [sin(ωt) + (1/3)sin(3ωt) + (1/5)sin(5ωt) + ...]
Triangle : (8/π²)[sin(ωt) − (1/9)sin(3ωt) + (1/25)sin(5ωt) − ...]
Sawtooth : (2/π) [sin(ωt) − (1/2)sin(2ωt) + (1/3)sin(3ωt) − ...]</pre>
        <p>Load the <strong>Square</strong>, <strong>Triangle</strong>, and <strong>Sawtooth</strong> presets. Notice why a triangle converges so smoothly (<code>1/k²</code> roll-off) while a square needs strong odd harmonics (<code>1/k</code>).</p>`
    },
    {
      id: 3,
      level: 'Beginner',
      est: '6 min',
      labView: 'fourier',
      labLabel: 'Inspect Gibbs Overshoot',
      title: 'Gibbs Phenomenon & RMS Metrics',
      body: `
        <p>When you approximate a sharp vertical jump (like an ideal square wave) with a finite sum of smooth sine waves, a characteristic ringing overshoot appears near every edge. Even as you add hundreds of harmonics, the peak overshoot never drops below <strong>~8.95%</strong> of the step height — the <strong>Gibbs phenomenon</strong>.</p>
        <h4>Waveform Telemetry</h4>
        <ul>
          <li><strong>RMS (Root Mean Square):</strong> Equivalent DC heating value — <code>sqrt(mean(x²))</code>.</li>
          <li><strong>Crest Factor:</strong> <code>Peak / RMS</code>. Lower for square waves (<code>1.0</code>), higher for spiky audio or PWM pulses.</li>
          <li><strong>THD (%):</strong> Total Harmonic Distortion measures how much energy lives outside the fundamental <code>H1</code>.</li>
        </ul>`
    },
    {
      id: 4,
      level: 'Beginner',
      est: '7 min',
      labView: 'sampling',
      labLabel: 'Open Sampling & Nyquist Lab',
      title: 'Sampling Theorem & Nyquist Limit',
      body: `
        <p>Microcontrollers cannot store continuous voltages — they sample at discrete intervals <code>T_s = 1/f_s</code>. The <strong>Nyquist–Shannon Sampling Theorem</strong> states that exact reconstruction requires:</p>
        <pre>f_s &gt; 2 · f_max   (equivalently, f_max &lt; f_s / 2)</pre>
        <p>Half the sample rate (<code>f_s / 2</code>) is the <strong>Nyquist frequency</strong>. Set <code>f = 20 Hz</code> and <code>f_s = 100 Hz</code> in the lab — five samples per cycle trace the sine cleanly with no ambiguity.</p>`
    },
    {
      id: 5,
      level: 'Beginner',
      est: '7 min',
      labView: 'sampling',
      labLabel: 'Trigger Aliasing Live',
      title: 'Aliasing & Frequency Folding',
      body: `
        <p>Whenever a signal contains energy above <code>f_s / 2</code>, those high frequencies masquerade ("alias") as lower frequencies inside the first Nyquist zone:</p>
        <pre>f_alias = |f − k · f_s|,   where k = round(f / f_s)</pre>
        <p>Test <code>f = 70 Hz</code> with <code>f_s = 100 Hz</code>: the discrete stems sit identically on a <strong>30 Hz inverted sine wave</strong>! Once aliasing happens inside the ADC, no digital filter can undo it — you must use an analog <em>anti-aliasing filter</em> before sampling.</p>`
    },
    {
      id: 6,
      level: 'Intermediate',
      est: '8 min',
      labView: 'sampling',
      labLabel: 'Sweep ADC Bit Depth',
      title: 'Quantization Noise & SNR Formula',
      body: `
        <p>After sampling in <em>time</em>, an N-bit ADC rounds each voltage to one of <code>2^N</code> discrete levels in <em>amplitude</em>. The rounding residual behaves like white quantization noise uniformly distributed across <code>±LSB/2</code>.</p>
        <pre>Theoretical Full-Scale Sine SNR = 6.02 · N + 1.76 dB</pre>
        <ul>
          <li><strong>8-bit ADC:</strong> <code>49.92 dB</code> (256 levels) — audible hiss in music.</li>
          <li><strong>12-bit MCU ADC:</strong> <code>74.00 dB</code> (4,096 levels) — standard sensor telemetry.</li>
          <li><strong>16-bit Audio ADC:</strong> <code>98.08 dB</code> (65,536 levels) — CD dynamic range.</li>
        </ul>`
    },
    {
      id: 7,
      level: 'Intermediate',
      est: '8 min',
      labView: 'fft',
      labLabel: 'Open FFT Spectrum Analyzer',
      title: 'Discrete Fourier Transform & Radix-2 FFT',
      body: `
        <p>The Discrete Fourier Transform (DFT) correlates an N-sample buffer against N complex sinusoids to reveal frequency content, taking <code>O(N²)</code> operations. The <strong>Cooley–Tukey Radix-2 FFT</strong> exploits symmetry and bit-reversal indexing to compute the exact same result in <code>O(N log₂ N)</code>.</p>
        <pre>Frequency bin spacing:  Δf = f_s / N
Nyquist bin index:      k = N / 2</pre>
        <p>In the FFT Analyzer, double <code>N</code> from <code>64</code> to <code>256</code> and watch closely spaced tones separate into crisp peaks — and verify Parseval's energy conservation readout matches time and frequency domains!</p>`
    },
    {
      id: 8,
      level: 'Intermediate',
      est: '9 min',
      labView: 'fft',
      labLabel: 'Compare Window Functions',
      title: 'Spectral Leakage & Window Functions',
      body: `
        <p>The FFT implicitly assumes your captured frame repeats forever end-to-end. If a tone does not fit an exact integer number of cycles inside the frame, the sharp jump at the boundary sprays energy across every neighboring bin — <strong>spectral leakage</strong>.</p>
        <ul>
          <li><strong>Rectangular:</strong> Narrowest main lobe, worst sidelobes (<code>−13 dB</code>).</li>
          <li><strong>Hann / Hamming:</strong> Smooth taper cuts sidelobes to <code>−31 dB / −43 dB</code> with mild broadening.</li>
          <li><strong>Blackman:</strong> Ultra-clean <code>−58 dB</code> sidelobes for revealing tiny tones buried beside huge interferers.</li>
        </ul>
        <p>Set <code>f1 = 33.5 Hz</code> (off-bin!) in the FFT Lab and toggle Rectangular → Hann → Blackman to watch the leakage skirt vanish.</p>`
    },
    {
      id: 9,
      level: 'Intermediate',
      est: '8 min',
      labView: 'filters',
      labLabel: 'Open Digital Filters Lab',
      title: 'FIR Moving Average Filters',
      body: `
        <p>Finite Impulse Response (FIR) filters compute each output purely from a weighted sum of current and past inputs. The simplest and most widely deployed embedded FIR is the <strong>Moving Average</strong>:</p>
        <pre>y[n] = (1/M) · (x[n] + x[n−1] + ... + x[n−M+1])</pre>
        <p>Moving averages are guaranteed stable and have <em>linear phase</em> (constant group delay <code>(M−1)/2</code> samples), making them great for smoothing noisy ADC readings and rejecting 50/60 Hz hum when <code>M = f_s / f_hum</code>. Their downside is sluggish frequency roll-off.</p>`
    },
    {
      id: 10,
      level: 'Expert',
      est: '10 min',
      labView: 'filters',
      labLabel: 'Tune IIR Biquad Cutoff & Q',
      title: 'IIR Biquad Filters & Resonance',
      body: `
        <p>Infinite Impulse Response (IIR) filters feed previous outputs back into the calculation. A single second-order <strong>biquad</strong> section needs only 5 multiply-adds per sample yet delivers a sharp 12 dB/octave roll-off:</p>
        <pre>y[n] = b₀x[n] + b₁x[n−1] + b₂x[n−2] − a₁y[n−1] − a₂y[n−2]</pre>
        <p>Switch between <strong>Low-Pass</strong>, <strong>High-Pass</strong>, and <strong>Band-Pass</strong>, and drag <strong>Q</strong> above <code>0.707</code> (Butterworth). Higher <code>Q</code> creates a resonant peak right at <code>f_c</code> — ideal for isolating narrow tones, dangerous if pushed into oscillation.</p>`
    },
    {
      id: 11,
      level: 'Beginner',
      est: '7 min',
      labView: 'uart',
      labLabel: 'Open UART Frame Decoder',
      title: 'Asynchronous Serial Communication (UART)',
      body: `
        <p>UART sends bytes over two wires (<code>TX</code> and <code>RX</code>) with <strong>no shared clock line</strong>. Both devices agree ahead of time on the baud rate (bits/sec) and frame layout, such as <code>8N1</code> (8 data bits, No parity, 1 stop bit).</p>
        <pre>IDLE (1) → START (0) → D₀ D₁ D₂ D₃ D₄ D₅ D₆ D₇ (LSB first!) → [P] → STOP (1)</pre>
        <p>Because the line rests HIGH, the falling edge of the START bit synchronizes the receiver's internal oversampling clock (typically 16× baud) to sample the center of each subsequent bit.</p>`
    },
    {
      id: 12,
      level: 'Intermediate',
      est: '7 min',
      labView: 'uart',
      labLabel: 'Inspect Parity & Efficiency',
      title: 'UART Parity, Framing & Throughput',
      body: `
        <p>Single-bit parity detects odd numbers of flipped bits during noisy cable runs: <strong>Even</strong> parity makes total 1-bits even; <strong>Odd</strong> parity makes them odd. However, parity adds 1 overhead bit to every byte and cannot detect 2-bit errors (real protocols add CRC-16/32).</p>
        <p>With standard <code>8N1</code>, every 8 useful data bits require 10 wire bits — <strong>80% framing efficiency</strong>. At <code>115200 baud</code>, peak throughput is <code>11,520 bytes/s</code>, or <code>86.8 µs</code> per frame.</p>`
    },
    {
      id: 13,
      level: 'Intermediate',
      est: '8 min',
      labView: 'buses',
      labLabel: 'Open SPI Mode Visualizer',
      title: 'SPI Synchronous Bus & CPOL/CPHA Modes',
      body: `
        <p>SPI achieves multi-MHz full-duplex throughput by sharing a dedicated clock (<code>SCLK</code>) plus separate data lines (<code>MOSI</code>, <code>MISO</code>) and an active-low chip select (<code>CS</code>) per target device.</p>
        <ul>
          <li><strong>CPOL:</strong> Clock resting polarity (<code>0</code> = idle LOW, <code>1</code> = idle HIGH).</li>
          <li><strong>CPHA:</strong> Sampling phase (<code>0</code> = capture on 1st edge, <code>1</code> = capture on 2nd edge).</li>
        </ul>
        <p>Modes 0 and 3 both sample on the <strong>rising edge</strong>; Modes 1 and 2 sample on the <strong>falling edge</strong>. Mismatching SPI mode between MCU and flash/IMU chips produces bit-shifted garbage reads.</p>`
    },
    {
      id: 14,
      level: 'Intermediate',
      est: '8 min',
      labView: 'buses',
      labLabel: 'Open I²C Frame Decoder',
      title: 'I²C Open-Drain Addressing & ACK',
      body: `
        <p>I²C connects dozens of sensors using just <strong>two open-drain wires</strong> (<code>SDA</code> and <code>SCL</code>) pulled HIGH via external resistors. Devices can only pull lines LOW, safely avoiding short-circuit bus contention.</p>
        <pre>START (SDA↓ while SCL=1) → 7-bit Addr + R/W → ACK → Data Byte → ACK → STOP (SDA↑ while SCL=1)</pre>
        <p>After every 8 bits, the receiver pulls <code>SDA</code> LOW on the 9th clock pulse to send <strong>ACK</strong>. Leaving it HIGH signals <strong>NACK</strong> (missing device, busy, or end of read).</p>`
    },
    {
      id: 15,
      level: 'Beginner',
      est: '7 min',
      labView: 'pwm',
      labLabel: 'Open PWM & ADC Lab',
      title: 'PWM Synthesis & Duty Cycle Control',
      body: `
        <p>Microcontrollers without a DAC still dim LEDs, spin motors, and synthesize analog voltages using <strong>Pulse-Width Modulation (PWM)</strong> — rapidly switching a digital pin at fixed frequency <code>f_PWM</code> while varying the ON fraction (duty cycle <code>D</code>):</p>
        <pre>V_avg = D · V_cc     |     V_rms = √D · V_cc     |     OCR = round(D · (2^bits − 1))</pre>
        <p>Because human eyes and motor coils naturally low-pass filter fast pulses, adjusting duty cycle smoothly scales perceived brightness and torque with minimal switching heat.</p>`
    },
    {
      id: 16,
      level: 'Intermediate',
      est: '7 min',
      labView: 'pwm',
      labLabel: 'Convert ADC Sensor Readings',
      title: 'ADC Counts, Scaling & Sensor Calibration',
      body: `
        <p>An N-bit ADC outputs an integer count from <code>0</code> to <code>2^N − 1</code> representing the ratio <code>V_in / V_ref</code>. Converting that integer back to physical units (millivolts, °C, PSI) requires exact scaling:</p>
        <pre>V_in = (raw / (2^N − 1)) · V_ref
TMP36: T(°C) = (V_in − 0.50) · 100
LM35 : T(°C) = V_in · 100</pre>
        <p>Compare <code>10-bit</code> vs <code>16-bit</code> resolution in the lab: a 10-bit 3.3 V ADC has a <code>3.22 mV</code> step (~0.32 °C for TMP36), while 16-bit resolves <code>0.05 mV</code> (~0.005 °C) before sensor noise dominates.</p>`
    },
    {
      id: 17,
      level: 'Expert',
      est: '10 min',
      labView: 'pid',
      labLabel: 'Open PID Loop Tuner',
      title: 'Closed-Loop Feedback & PID Control',
      body: `
        <p>Open-loop commands drift whenever battery voltage sags or friction changes. Closed-loop <strong>PID control</strong> continuously measures error <code>e(t) = r(t) − y(t)</code> and combines three terms:</p>
        <pre>u(t) = Kp·e(t) + Ki·∫e(τ)dτ + Kd·de(t)/dt</pre>
        <ul>
          <li><strong>Proportional (Kp):</strong> Reacts immediately to present error; alone it leaves steady-state droop.</li>
          <li><strong>Integral (Ki):</strong> Accumulates past error to drive steady-state error to zero.</li>
          <li><strong>Derivative (Kd):</strong> Anticipates rate of change to damp overshoot and oscillation.</li>
        </ul>
        <p>Load <code>P-Only</code> vs <code>PID Tuned</code> on the DC Motor plant to see steady-state error collapse cleanly to zero.</p>`
    },
    {
      id: 18,
      level: 'Expert',
      est: '10 min',
      labView: 'pid',
      labLabel: 'Test Anti-Windup & Disturbance',
      title: 'Integrator Windup, Derivative Kick & Tuning',
      body: `
        <p>Textbook PID fails in real hardware unless you guard against two classic nonlinear bugs:</p>
        <ul>
          <li><strong>Integrator Windup:</strong> When the actuator saturates (e.g. 100% motor PWM), the integral keeps accumulating error, causing huge overshoot after recovery. <em>Conditional anti-windup</em> pauses integration while saturated in the error direction.</li>
          <li><strong>Derivative Kick:</strong> Differentiating step changes in setpoint creates giant spikes. Real controllers compute <em>derivative-on-measurement</em> (<code>−Kd·dy/dt</code>) with a light low-pass filter.</li>
        </ul>
        <p>Enable the <strong>Load Disturbance</strong> checkbox in the PID Tuner and toggle <strong>Anti-Windup</strong> on/off under the <code>Underdamped</code> preset to observe the difference directly in overshoot and settling time.</p>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
