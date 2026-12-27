# Signals, DSP & Embedded Studio

Zero-dependency, 100% offline (`file://` and GitHub Pages ready) interactive workbench for **Signals, Digital Signal Processing (DSP), Serial Protocols, PWM/ADC Scaling, and PID Control**.

## Interactive Labs (8)

1. **Waveform Generator & Fourier Series Builder** — Mix harmonics `H1`–`H7`, toggle Sine/Square/Triangle/Sawtooth presets, observe **Gibbs phenomenon** overshoot, and inspect live RMS, `Vpp`, Crest Factor, and THD telemetry.
2. **Sampling, Quantization & Nyquist Aliasing Lab** — Sweep signal frequency `f`, sample rate `f_s`, and ADC bit depth (`2–12 bits`). Visualizes `f_alias = |f − k·f_s|`, phase inversion, Nyquist warning (`f_s < 2f`), quantization residual, and exact SNR (`6.02·N + 1.76 dB`).
3. **Interactive FFT Spectrum Analyzer** — Live **Cooley–Tukey Radix-2 FFT** (`N = 64 / 128 / 256`) with 2-tone + Gaussian noise synthesis, `Rectangular / Hann / Hamming / Blackman` window functions, Linear/dBFS view, peak bin readout, and Parseval energy verification.
4. **Digital Filters (FIR Moving Avg & IIR Biquad)** — Real **FIR Moving Average** plus RBJ **IIR Low-Pass, High-Pass, and Band-Pass** biquad filters with live magnitude response (dB) and before/after time-domain SVG plots.
5. **UART Serial Frame Decoder** — Encode ASCII strings with configurable baud rate, data bits (`7/8`), parity (`None/Even/Odd`), and stop bits (`1/2`) into exact `IDLE → START → LSB..MSB → PARITY → STOP` timing diagrams with efficiency & transfer duration math.
6. **SPI & I²C Bus Protocol Timing Visualizer** — Toggle **SPI Modes 0–3** (`CPOL`/`CPHA`) with highlighted sampling edges across `CS`, `SCLK`, `MOSI`, and `MISO`; decode open-drain **I²C** frames (`START → 7-bit Addr + R/W → ACK/NACK → Data → ACK/NACK → STOP`).
7. **PWM & ADC Sensor Scaling Lab** — Live PWM timing diagram, `V_avg = D × V_cc`, `V_rms`, timer compare count, animated LED & DC motor preview, and bidirectional `Raw Counts ↔ Voltage ↔ Temperature` converter (`10/12/16-bit`, `TMP36`, `LM35`, Linear `0–100°C`).
8. **PID Control Loop Live Tuner** — Discrete-time closed-loop PID controller (`Kp`, `Ki`, `Kd`, conditional Anti-Windup, load disturbance) driving 2nd-order DC Motor, Temperature Oven, and Drone Altitude plants with live Step Response SVG and exact Rise Time, Overshoot %, Settling Time (±2%), Steady-State Error, and IAE metrics.

## Included Learning Tools

- **Quick Jump (`Ctrl+K`)** across all 8 labs, 18 lessons, and reference entries
- **Searchable Reference (`?`)** cheat sheet covering Fourier, Nyquist, FFT, filters, serial buses, PWM/ADC, and PID formulas
- **18-Lesson Guided Tutorial** (`localStorage` completion tracking, Beginner → Intermediate → Expert, direct "Open Live Lab" buttons)

## Files

- `favicon.svg` — Custom waveform & spectrum icon
- `index.html` — Shell, 8 lab views, modals (reuses `../dbms-emulator/css/styles.css`)
- `js/engines.js` — Mathematical & protocol engines (`window.DSPEngines`)
- `js/reference.js` — Searchable cheat sheet (`window.DSP_REFERENCE`)
- `js/tutorial.js` — 18-lesson curriculum (`window.DSP_TUTORIAL`)
- `js/app.js` — UI controller, SVG renderers, and shortcuts
