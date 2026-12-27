# Digital Electronics & HDL Studio

An interactive, zero-dependency, 100% offline (`file://` and GitHub Pages ready) workbench covering sequential logic, combinational design, Boolean minimization, static timing analysis, metastability/CDC, and synthesizable Verilog/SystemVerilog RTL.

## 8 Interactive Labs

1. **Flip-Flops & Clock Timing Diagram Lab** — Interactive `SR`, `JK`, `D`, `T`, and level-sensitive `D Latch` simulator with a live 12-cycle waveform SVG (`CLK`, inputs, `Q`, `Q̄`), rising/falling edge toggle, `SR=11` forbidden state warnings, and setup/hold aperture diagram.
2. **Counters & Shift Registers Lab** — Live 4-bit Asynchronous (Ripple) vs Synchronous Binary Counter, Ring & Johnson counters with propagation delay glitch detection, plus a 4-bit `SISO/SIPO/PISO` shift register.
3. **Mealy vs Moore FSM Designer** — Interactive presets (`1011` overlapping sequence detector, traffic light controller, 5/10/15¢ vending machine, odd parity checker) with dual SVG state diagrams and step-by-step Moore vs Mealy trace comparison.
4. **4-Variable K-Map Simplifier (Quine–McCluskey)** — Clickable 4×4 Gray-code K-Map (`0 → 1 → X`) backed by exact Quine–McCluskey + Essential Prime Implicant + Petrick's Method minimization with colored group overlays (including wrap-around).
5. **Combinational Blocks Lab** — `4:1 / 8:1 MUX`, `2:4 / 3:8 Decoder`, `4:2 Priority Encoder`, and `4-Bit Magnitude Comparator` with illuminated active signal path SVGs and truth tables.
6. **7-Segment BCD Decoder & Arithmetic Circuits** — Glowing 7-Segment LED SVG (`0–F`, Common Cathode / Common Anode) with minimal BCD equations `a..g`, plus 4-bit Carry-Lookahead (`O(log n)`) vs Ripple-Carry (`O(n)`) adder delay scaling.
7. **Timing Analysis, Metastability & Clock Domains** — Interactive `f_max`, setup slack, frequency-independent hold check, timing budget bar SVG, and 2-FF synchronizer CDC MTBF estimator.
8. **Verilog / SystemVerilog RTL Explorer** — Side-by-side circuit spec ↔ synthesizable Verilog RTL (D-FF, counter, 4:1 MUX, Moore FSM, FIFO) with a built-in static RTL bug linter (blocking `=` in clocked blocks, non-blocking `<=` in combinational blocks, inferred latches, incomplete sensitivity lists) and testbench waveform previews.

## Additional Features

- **18-Lesson Curriculum** (`Tutorial (18)`) spanning Beginner → Expert with `localStorage` completion tracking and "Open Live Lab" buttons.
- **Searchable Quick Reference (`? Ref`)** covering Flip-Flops, Counters, FSMs, K-Maps, Boolean Algebra, Arithmetic, Timing/CDC, and Verilog RTL.
- **Quick Jump Command Palette (`Ctrl+K`)** and keyboard shortcuts `1–8` (switch labs), `?` (reference), `Esc` (close modals).

## Offline / Local Verification

Open `index.html` directly in any modern browser — zero build step, zero external requests, and reuses `../dbms-emulator/css/styles.css`.
