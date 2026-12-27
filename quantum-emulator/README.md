# Quantum Computing Studio

Interactive, 100% offline **quantum computing workbench** powered by an exact double-precision complex statevector simulator (`big-endian` basis ordering `|q0 q1 … q_{n-1}⟩`) with zero external dependencies.

Open [`index.html`](index.html) directly in any modern browser.

## Interactive Labs

1. **Bloch Sphere & Single-Qubit Gates** (`1`) — Orbitable 3D-projected SVG Bloch sphere, `θ`/`φ` sliders, presets (`|0⟩`, `|1⟩`, `|+⟩`, `|−⟩`, `|+i⟩`, `|−i⟩`), gates (`H`, `X`, `Y`, `Z`, `S`, `S†`, `T`, `T†`, `Rx`, `Ry`, `Rz`), Z/X/Y basis projections, exact 2×2 unitary readout, and Born-rule measurement collapse.
2. **Multi-Qubit Circuit Composer** (`2`) — Build 2–4 qubit circuits with single- and multi-qubit gates (`CNOT`, `CZ`, `SWAP`, `CCX`/Toffoli), step column by column, inspect complex amplitudes & phase dots, view per-qubit reduced purity, and overlay Born-rule shot histograms (100 / 1,000 / 10,000 shots).
3. **Entanglement, Bell / GHZ / W & Purity** (`3`) — Compare all four Bell states, `|GHZ₃⟩`, `|W₃⟩`, and separable `|++⟩` using reduced density matrices `ρ_k`, shrinking Bloch radii, Von Neumann entropy, concurrence, and live single-qubit collapse simulation.
4. **Grover’s Search & Amplitude Amplification** (`4`) — Signed amplitude bar chart with the dashed mean line `μ` for inversion-about-mean, post-oracle phase-flip toggle, 2D rotation-plane geometry, and over-rotation probability curve (`n = 2, 3, 4`).
5. **Deutsch–Jozsa Algorithm** (`5`) — Single-query phase-kickback oracle demo for constant and balanced functions with truth table, step-by-step circuit highlight, and input-register marginal probabilities.
6. **Quantum Teleportation** (`6`) — Arbitrary `|ψ⟩` teleportation protocol with circuit diagram, side-by-side Bloch spheres (input, Bob raw, Bob corrected), and exact `1.0000` fidelity verification across all 4 measurement branches.
7. **3-Qubit Bit-Flip Error Correction & T1/T2** (`7`) — Encode `α|000⟩ + β|111⟩`, toggle `X` errors on any subset of qubits, inspect `Z₀Z₁`/`Z₁Z₂` stabilizer syndromes (including 2-error distance-3 failure), and explore `T1`/`T2` relaxation curves obeying `T2 ≤ 2·T1`.
8. **3-Qubit QFT & Shor’s Period-Finding** (`8`) — Forward/inverse QFT with amplitude/phase dials and round-trip fidelity check, plus Shor’s modular period-finding demo (`N = 15, 21, 33, 35`) with a 64-bin counting-register QFT spectrum.

## Built-In Learning & Shortcuts

- **Tutorial (18 lessons)** — Beginner-to-Expert curriculum with local completion tracking and direct **Open Live Lab** buttons.
- **Quick Reference (`? Ref`)** — Searchable formulas and identities for Dirac notation, gates, entanglement, algorithms, QEC, QFT, and Shor’s reduction.
- **Keyboard Shortcuts** — `1`–`8` switch labs, `Ctrl+K` Quick Jump palette, `Esc` closes modals.

## Files

- `index.html` — Layout, 8 labs, and modals (reuses `../dbms-emulator/css/styles.css` unmodified)
- `js/engines.js` — Exact complex arithmetic, statevector simulator, reduced density matrices, Grover, DJ, Teleportation, Bit-Flip QEC, T1/T2, QFT, and Shor period-finding
- `js/reference.js` — Searchable cheat sheet entries
- `js/tutorial.js` — 18-lesson curriculum
- `js/app.js` — Interactive UI controller, 3D Bloch projection, and SVG visualizations
- `favicon.svg` — Studio icon
