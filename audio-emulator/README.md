# Audio & Music DSP Studio

Interactive, zero-dependency browser lab for sound synthesis, music theory, speech-AI spectral analysis, pitch detection, audio dynamics, filtering, quantization, and codec/latency engineering.

## 8 Interactive Labs

1. **Synth & ADSR** — Playable 1.5-octave Web Audio API piano keyboard (click/drag or keys `Z–M`, `S/D/G/H/J`), 4 classic waveforms (`sawtooth`, `square`, `triangle`, `sine`), ADSR envelope curve & presets, resonant low-pass filter, and live oscilloscope SVG.
2. **MIDI & Theory** — Bidirectional `MIDI ↔ Frequency ↔ Period ↔ Wavelength` converter, interactive chord/scale builder with highlighted keyboard, chord/arpeggio playback, and **12-TET vs Just Intonation** cents comparison table.
3. **Mel & Spectrogram** — `Hz ↔ Mel` converter, adjustable overlapping triangular Mel filterbank SVG, and procedural Radix-2 STFT spectrogram `<canvas>` with **Log / Mel** vs **Linear Hz** toggle and audition playback.
4. **Pitch Detection** — Synthesizes pure, harmonic, or missing-fundamental voice waveforms with noise; computes normalized autocorrelation `R(τ)/R(0)`, YIN-style first-peak lag `τ*`, and parabolic sub-sample pitch estimation.
5. **Compressor & Limiter** — Interactive static transfer curve SVG (threshold, ratio, soft knee, makeup gain, brickwall limiter `∞:1`, optional `tanh` soft clip) and before/after transient waveform with crest factor readout.
6. **Parametric EQ & Delay** — Real RBJ biquad Low Shelf, Peaking Mid, and High Shelf magnitude response SVG (20 Hz – 20 kHz), feedback delay impulse stem plot with RT60 readout, and Dry vs Wet Web Audio demo playback.
7. **Bitcrusher & PCM** — Quantize to `1–16 bits` with `1–16×` sample-and-hold decimation and optional TPDF dither; live staircase SVG, measured SNR, PCM dynamic range (`6.02N + 1.76 dB`), bitrate, and `MB/min` calculator.
8. **Codecs & Latency** — Audio buffer roundtrip latency calculator (`2 × buffer / sampleRate + ADC`) with visual signal-path bar and WAV / FLAC / MP3 / AAC / Opus bitrate, size, and latency comparison.

## Features

- **100% Offline & Zero External URLs** — Pure HTML/CSS/SVG/Canvas/JS reusing shared styles from `../dbms-emulator/css/styles.css`.
- **Mute-Safe Web Audio** — Lazy click-to-unlock `AudioContext` with topbar mute toggle and live status indicator.
- **18-Lesson Tutorial** — Beginner-to-Expert curriculum with `localStorage` completion tracking and one-click **Open Live Lab** buttons.
- **Searchable Reference (`?`) & Quick Jump (`Ctrl+K`)** — Instant formula cheat sheet and command palette.
- **Keyboard Shortcuts** — `1`–`8` switch labs, `Ctrl+K` palette, `?` reference, `Esc` closes modals, `Z–M` play piano notes in Synth view.

## Files

- `index.html` — Layout, 8 lab views, modals, and `← Hub` navigation (`../index.html`).
- `js/engines.js` — Pure-JS DSP, acoustics, FFT/STFT, autocorrelation, RBJ biquad, dynamics, bitcrusher, and codec math (`window.AudioEngines`).
- `js/reference.js` — Searchable DSP cheat sheet (`window.AUDIO_REFERENCE`).
- `js/tutorial.js` — 18-lesson curriculum (`window.AUDIO_TUTORIAL`).
- `js/app.js` — UI wiring, Web Audio playback, SVG/Canvas rendering, modals, and shortcuts.
- `favicon.svg` — Studio icon.
