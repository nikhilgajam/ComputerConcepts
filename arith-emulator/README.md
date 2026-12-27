# Computer Arithmetic, ECC & OoO Studio

Interactive, 100% offline simulator covering **signed multiplication, binary division, fast adder/multiplier trees, CRC & Hamming/SECDED error control, Tomasulo out-of-order execution, fixed-point & AI floating-point formats, and dynamic branch prediction**.

Part of the [ComputerConcepts](../index.html) suite — zero external dependencies, runs directly from `file://` or GitHub Pages.

## Labs Included

1. **Booth's Signed Multiplier (`1`)** — 4/6/8-bit step tracer with `(n+1)`-bit accumulator `A`, exact handling of `-2^(n-1)`, and `(Q0, Q-1)` op badges.
2. **Restoring vs Non-Restoring Division (`2`)** — Unsigned binary division with side-by-side operation counts, rollback highlights, and final correction detection.
3. **CSA, CLA & Wallace Tree (`3`)** — Unit gate-delay comparison bars (`RCA` vs `CLA` vs `Kogge-Stone` vs `Wallace`), per-bit `G/P` table, and interactive 3:2 CSA dot-reduction SVG.
4. **CRC Polynomial Division (`4`)** — `CRC-4`, `CRC-8`, `CRC-16-CCITT`, and `CRC-32 (IEEE 802.3)` GF(2) long-division XOR trace and clickable bit-flip channel tester.
5. **Hamming (7,4) & SECDED (`5`)** — Interactive clickable 8-bit SVG codeword, syndrome calculation `(s4 s2 s1)`, overall parity `p0`, and live single-correction / double-detection vs aliasing toggle.
6. **Tomasulo OoO Simulator (`6`)** — Cycle-by-cycle `RAT`, `RS`, `CDB`, `ROB`, and `ARF` state stepper with in-order commit verification and RAW/WAR/WAW hazard counts.
7. **Fixed-Point & AI Float Formats (`7`)** — `Q8.8`/`Q16.16` converter with saturating vs wraparound addition, plus side-by-side `FP32`, `BFloat16`, `FP16`, `FP8 E4M3`, and `FP8 E5M2` bit-field SVGs.
8. **BTB & Tournament Branch Predictor (`8`)** — Compares 1-bit, 2-bit saturating, `gshare`, and Tournament meta-predictors alongside an 8-entry direct-mapped BTB and flush penalty cycle counter.

## Features

- **18-Lesson Academy** (`Tutorial (18)`) — Beginner to Expert walkthroughs with live lab links and completion tracking (`localStorage`).
- **Searchable Reference** (`? Ref`) — Booth rules, division comparison, gate-delay tables, CRC polynomials, Hamming positions, Tomasulo structures, float formats, and branch predictors.
- **Quick Jump Palette** (`Ctrl+K`) and keyboard shortcuts (`1`–`8` for labs, `Esc` to close modals).
- Reuses `../dbms-emulator/css/styles.css` unmodified for a cohesive dark engineering theme.

## Files

- `index.html` — Layout shell, 8 interactive lab views, and modals.
- `js/engines.js` — Bit-exact, Node-testable simulation engines (`window.ArithEngines`).
- `js/reference.js` — Searchable cheat-sheet datasets (`window.ARITH_REFERENCE`).
- `js/tutorial.js` — 18 structured lessons (`window.ARITH_TUTORIAL`).
- `js/app.js` — UI controller, SVG renderers, modal wiring, and keyboard shortcuts.
- `favicon.svg` — Studio icon.
