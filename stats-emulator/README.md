# Queueing Theory, Experimentation & Metrics Studio

An interactive, zero-dependency, 100% offline workbench for learning queueing theory, online experimentation, product metrics, Monte Carlo forecasting, and statistical traps.

## Labs Included

1. **Queueing Theory (`M/M/1`, `M/M/c`, Erlang-C)** — Live sliders for arrival rate (`λ`), service rate (`μ`), and server count (`c`), exact Little's Law checks (`L = λ·W`, `Lq = λ·Wq`), and the hockey-stick latency curve with `M/D/1` comparison at `c=1`.
2. **Discrete-Event Simulator** — Compare Poisson, Bursty (MMPP), and Regular arrivals against Exponential (`M/M/1`), Constant (`M/D/1`), and Heavy-Tail service times with finite-buffer drops, latency histograms, and queue-depth timelines.
3. **A/B Test & SRM Detector** — Two-proportion pooled Z-test, unpooled confidence intervals, observed statistical power, `P(T > C)`, Null vs Effect distribution curves, and Chi-Square Sample Ratio Mismatch detection (`5200 vs 4800` preset included).
4. **Sample Size & MDE Planner** — Power calculator demonstrating the `1 / MDE²` inverse-square law, interactive MDE curve, and reverse budget-to-MDE solver.
5. **Peeking & Multiple Testing Simulator** — Runs 200 identical A/A experiments with daily peeking to demonstrate false-positive inflation, alongside Bonferroni and Benjamini–Hochberg (FDR) corrections.
6. **Funnel & Cohort Retention** — Editable 6-step conversion funnel with multiplicative `+5pp` leverage analysis and a Week 0–8 cohort retention heatmap (`B2B SaaS`, `Consumer Social`, `Mobile Gaming`).
7. **Monte Carlo Studio** — Three sub-labs: `π` dartboard & `1/√N` convergence trace, triangular Project Delivery (`P50`/`P85`/`P95` & variance drivers), and Gambler's Ruin random-walk simulation verified against closed-form probability.
8. **Percentiles & Simpson's Paradox** — Heavy-tailed latency analyzer with `p50`/`p95`/`p99` and Tukey IQR outlier fences, plus an interactive Simpson's Paradox explorer with post-stratification weighting.

## Features

- **18-Lesson Curriculum** (`Tutorial (18)`) with `localStorage` progress tracking and deep-link buttons to each lab.
- **Searchable Quick Reference** (`? Ref`) with category filters covering formulas and rules of thumb.
- **Keyboard Shortcuts**: `1`–`8` switch labs, `Ctrl+K` opens the Command Palette, `?` opens Reference, `Esc` closes modals.
- **Shared Theme**: Reuses `../dbms-emulator/css/styles.css` unmodified for visual consistency across ComputerConcepts.

## Files

- `index.html` — Layout, 8 lab panels, and Tutorial / Reference / Command Palette modals.
- `js/engines.js` — Deterministic seeded PRNG (`Mulberry32`) and exact math/simulation engines (`window.StatsEngines`).
- `js/reference.js` — Cheat-sheet entries (`window.STATS_REFERENCE`).
- `js/tutorial.js` — 18 structured lessons (`window.STATS_TUTORIAL`).
- `js/app.js` — UI wiring, SVG chart renderers, modals, and keyboard shortcuts.
- `favicon.svg` — Studio icon.

## Usage

Open `index.html` directly in any modern browser or launch it from the main ComputerConcepts hub (`../index.html`). No build step, server, or network access required.
