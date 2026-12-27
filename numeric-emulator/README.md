# Numerical Methods & Scientific Computing Studio

An offline-ready, zero-dependency interactive laboratory for numerical analysis and scientific computing (`file://` and GitHub Pages compatible).

## Interactive Labs

1. **Root-Finding Comparator** — Compare Bisection (`O(1)` linear), Secant (`p ≈ 1.618` superlinear), and Newton–Raphson (`p = 2` quadratic) across `x² − 2`, `x³ − x − 2`, `cos(x) − x`, `eˣ − 3x`, and the flat-derivative / 2-cycle pitfall (`x³ − 2x + 2`). Includes live tangent/secant/bracket SVG plots, iteration table, and log-error convergence chart.
2. **Numerical Integration** — Visualize Left Riemann, Trapezoid, Simpson's 1/3, and Gauss–Legendre quadrature on `sin(x)`, `e⁻ˣ²`, `1/(1+x²)`, and `x³ − 2x + 4`, paired with exact log–log error slope plots (`O(h)`, `O(h²)`, `O(h⁴)`, spectral).
3. **ODE Solvers & Stiff Trap** — Solve `y' = −y`, `y' = y`, Logistic Growth, Damped Harmonic Oscillator, and Stiff `y' = −15y` comparing exact analytical solutions against Forward Euler, Midpoint (RK2), and Classical RK4 — complete with live explicit stability blow-up detection (`|1 + hλ| > 1`).
4. **Polynomial Interpolation, Runge's Phenomenon & Cubic Splines** — Click/drag nodes interactively or load Runge `1/(1+25x²)`, Sharp Step, and Sine presets. Compare equispaced barycentric Lagrange, Chebyshev nodes, and Natural Cubic Splines (`C²`).
5. **Linear Systems: PA = LU, Cholesky, Jacobi & Gauss–Seidel** — Editable `3×3` / `4×4` matrices comparing direct factorization against iterative residual convergence curves.
6. **Condition Number, Catastrophic Cancellation & Floating-Point Error** — 2×2 Hilbert / near-singular perturbation demo plus `√(x+1) − √x` rationalization, Citardauq quadratic formula, float32 harmonic sum order, and Kahan compensated summation.
7. **Sparse Matrix Formats (Dense, COO, CSR, CSC)** — Interactive `6×6` click-to-toggle sparse grid showing live `values`, `colIdx`, `rowPtr`, byte savings, and exact `SpMV (y = Ax)` trace.
8. **Finite Difference Derivatives & Error U-Curve** — Sweep `h = 10⁻¹..10⁻¹⁶` comparing Forward, Central, and cancellation-free Complex-Step `Im(f(x+ih))/h`.

## Built-In Features

- **18-Lesson Curriculum** (`📖 Tutorial (18)`) with `localStorage` progress tracking and one-click *Open Live Lab* buttons.
- **Quick Reference Cheat Sheet** (`?`) searchable across all categories.
- **Quick Jump Command Palette** (`Ctrl+K`) and numeric keyboard shortcuts (`1–8`, `Esc`).
- Zero external URLs; reuses shared dark engineering styles from `../dbms-emulator/css/styles.css`.

## Local Checks

```bash
node --check js/engines.js js/reference.js js/tutorial.js js/app.js
```
