/* ============================================================================
   Numerical Methods & Scientific Computing Studio — Quick Reference
   Exports: window.NUMERIC_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.NUMERIC_REFERENCE = [
    {
      cat: 'Root-Finding',
      title: 'Bisection Method (Bracketed, Linear)',
      code: 'Require: f(a)·f(b) < 0  (continuous on [a, b])\nm = (a + b) / 2\nIf f(a)·f(m) < 0 then b = m else a = m\nError bound: |xₙ − r| ≤ (b − a) / 2ⁿ   (order p = 1)',
      notes: 'Guaranteed to converge on any sign-changing continuous bracket. Gains roughly 1 binary bit (0.301 decimal digits) per iteration.'
    },
    {
      cat: 'Root-Finding',
      title: 'Newton–Raphson Method (Quadratic)',
      code: 'xₙ₊₁ = xₙ − f(xₙ) / f′(xₙ)\nError: eₙ₊₁ ≈ [f″(r) / (2 f′(r))] · eₙ²   (order p = 2)\nMultiple root (multiplicity m): drops to linear rate (m−1)/m',
      notes: 'Doubles the number of accurate digits every step near a simple root! Fails when f′(x) ≈ 0, enters limit cycles, or diverges from bad starting points.'
    },
    {
      cat: 'Root-Finding',
      title: 'Secant Method (Superlinear, Derivative-Free)',
      code: 'xₙ₊₁ = xₙ − f(xₙ) · (xₙ − xₙ₋₁) / (f(xₙ) − f(xₙ₋₁))\nOrder p = φ = (1 + √5) / 2 ≈ 1.6180339887…',
      notes: 'Replaces f′(xₙ) with a finite difference using the two most recent points. Needs only 1 new function evaluation per step — often faster in wall-clock time than Newton!'
    },
    {
      cat: 'Integration',
      title: 'Newton–Cotes Quadrature Error Orders',
      code: 'Left Riemann : I ≈ h · Σ f(xᵢ)                        |E| = O(h)\nTrapezoid    : I ≈ h · [½f₀ + f₁ + … + ½fₙ]           |E| = O(h²)\nSimpson 1/3  : I ≈ (h/3) · [f₀ + 4f₁ + 2f₂ + … + fₙ]  |E| = O(h⁴)',
      notes: 'Doubling N cuts error by 2× (Riemann), 4× (Trapezoid), or 16× (Simpson’s 1/3). Simpson is exact for all polynomials up to degree 3!'
    },
    {
      cat: 'Integration',
      title: 'Gauss–Legendre Quadrature (Spectral Accuracy)',
      code: '∫₋₁¹ f(x) dx ≈ Σᵢ₌₁ⁿ wᵢ · f(xᵢ)\nNodes xᵢ = roots of Legendre polynomial Pₙ(x)\nExact for ALL polynomials up to degree 2n − 1!',
      notes: 'By optimizing both node locations and weights, n-point Gauss–Legendre doubles the polynomial exactness of Newton–Cotes and converges exponentially on smooth integrands.'
    },
    {
      cat: 'ODE Solvers',
      title: 'Euler, Midpoint (RK2) & Classical RK4',
      code: 'Euler (1st)   : yₙ₊₁ = yₙ + h·f(tₙ, yₙ)\nMidpoint (2nd): k₁ = f(tₙ, yₙ),  k₂ = f(tₙ + h/2, yₙ + h/2·k₁)\n                yₙ₊₁ = yₙ + h·k₂\nRK4 (4th)     : yₙ₊₁ = yₙ + (h/6)·(k₁ + 2k₂ + 2k₃ + k₄)',
      notes: 'Global error scales as O(h) for Euler, O(h²) for Midpoint, and O(h⁴) for RK4. RK4 is the classic workhorse for smooth non-stiff ODEs.'
    },
    {
      cat: 'ODE Solvers',
      title: 'Absolute Stability & Stiff Equations',
      code: 'Test equation: y′ = λy  (Re(λ) < 0)\nEuler stability   : |1 + hλ| ≤ 1   ⇒  h ≤ 2 / |λ|\nMidpoint stability: |1 + hλ + (hλ)²/2| ≤ 1  ⇒  h ≤ 2 / |λ|\nRK4 stability     : h ≤ 2.7853 / |λ|   (on real negative axis)\nBackward Euler    : |1 / (1 − hλ)| ≤ 1   (A-stable for ALL h > 0!)',
      notes: 'For stiff problems (e.g., y′ = −15y), explicit step size is dictated by stability (h < 2/15 = 0.1333) rather than accuracy!'
    },
    {
      cat: 'Interpolation',
      title: 'Runge Phenomenon & Chebyshev Nodes',
      code: 'Error: f(x) − Pₙ(x) = [f⁽ⁿ⁺¹⁾(ξ) / (n+1)!] · Π(x − xᵢ)\nChebyshev nodes on [−1, 1]:\n  xₖ = cos( (2k + 1)π / (2n) ),   k = 0, …, n−1',
      notes: 'Clustering nodes near the endpoints minimizes the nodal polynomial Π(x − xᵢ) and suppresses edge blow-up. Lebesgue constant grows as O(log n) instead of O(2ⁿ / n log n)!'
    },
    {
      cat: 'Interpolation',
      title: 'Natural Cubic Spline (C² Piecewise Cubic)',
      code: 'Each interval [xᵢ, xᵢ₊₁] uses a cubic polynomial Sᵢ(x).\nEnforce: Sᵢ continuous, Sᵢ′ continuous, Sᵢ″ continuous (C²).\nNatural boundary condition: S″(x₀) = S″(xₙ) = 0\nSolve symmetric tridiagonal system in O(n) via Thomas algorithm.',
      notes: 'Minimizes integrated squared curvature ∫(S″(x))² dx among all C² interpolants — eliminates oscillation without raising polynomial degree.'
    },
    {
      cat: 'Linear Systems',
      title: 'Direct Factorization: PA = LU & Cholesky',
      code: 'PA = LU  (partial pivoting):  O(⅔ n³) flops\n  Solve: Ly = Pb (forward), then Ux = y (back)\nCholesky (A = LLᵀ, SPD only): O(⅓ n³) flops\n  Half the work & storage; guaranteed stable without pivoting!',
      notes: 'Partial pivoting chooses the largest |U[i][k]| in each column to prevent division by zero and control roundoff growth.'
    },
    {
      cat: 'Linear Systems',
      title: 'Iterative Solvers: Jacobi & Gauss–Seidel',
      code: 'Jacobi       : xᵢ⁽ᵏ⁺¹⁾ = (bᵢ − Σⱼ≠ᵢ aᵢⱼ xⱼ⁽ᵏ⁾) / aᵢᵢ\nGauss–Seidel : xᵢ⁽ᵏ⁺¹⁾ = (bᵢ − Σⱼ<ᵢ aᵢⱼ xⱼ⁽ᵏ⁺¹⁾ − Σⱼ>ᵢ aᵢⱼ xⱼ⁽ᵏ⁾) / aᵢᵢ\nSufficient condition: strict diagonal dominance |aᵢᵢ| > Σⱼ≠ᵢ |aᵢⱼ|',
      notes: 'Convergence holds iff spectral radius ρ(T) < 1. Gauss–Seidel reuses fresh values immediately, typically converging about twice as fast as Jacobi.'
    },
    {
      cat: 'Floating-Point',
      title: 'Condition Number κ(A) & Error Amplification',
      code: 'κ₂(A) = ‖A‖₂ · ‖A⁻¹‖₂ = σ_max / σ_min  ≥ 1\nRelative error bound:\n  ‖δx‖ / ‖x‖ ≤ κ(A) · (‖δb‖ / ‖b‖)\nRule of thumb: lose ≈ log₁₀(κ(A)) decimal digits of accuracy',
      notes: 'Conditioning is a property of the PROBLEM (matrix A), not the algorithm! Even exact IEEE-754 arithmetic loses ~12 digits if κ(A) ≈ 10¹².'
    },
    {
      cat: 'Floating-Point',
      title: 'Catastrophic Cancellation & Kahan Summation',
      code: 'Machine epsilon (float64): ε = 2⁻⁵² ≈ 2.22 × 10⁻¹⁶\n√(x+1) − √x  →  1 / (√(x+1) + √x)     (rationalize!)\nb − √(b²−c)  →  c / (b + √(b²−c))      (Citardauq form!)\nKahan sum:  y = x − c;  t = s + y;  c = (t − s) − y;  s = t',
      notes: 'Subtracting two nearly equal rounded numbers cancels leading significant bits and exposes trailing rounding noise. Kahan tracks lost low-order bits in a compensation variable c.'
    },
    {
      cat: 'Sparse Matrices',
      title: 'COO, CSR & CSC Storage Formats',
      code: 'Dense (n×n):  8·n² bytes (float64)\nCOO        :  values[nnz], rows[nnz], cols[nnz]      → 16·nnz B\nCSR        :  values[nnz], colIdx[nnz], rowPtr[n+1]  → 12·nnz + 4(n+1) B\nCSC        :  values[nnz], rowIdx[nnz], colPtr[n+1]  → 12·nnz + 4(n+1) B',
      notes: 'CSR is ideal for row-sliced SpMV (y = Ax). CSC excels for column slicing and direct sparse LU. Break-even vs dense float64 is ~66% density for large n.'
    },
    {
      cat: 'Differentiation',
      title: 'Finite Differences & Complex-Step Derivative',
      code: 'Forward : (f(x+h) − f(x)) / h      err ≈ O(h)  + O(ε/h),  h* ≈ √ε ≈ 1.5e-8\nCentral : (f(x+h) − f(x−h)) / 2h   err ≈ O(h²) + O(ε/h),  h* ≈ ∛ε ≈ 6.1e-6\nComplex : Im(f(x + i·h)) / h       err ≈ O(h²), NO cancellation!',
      notes: 'Complex-step differentiation avoids subtracting nearly equal numbers altogether, hitting full machine precision (~10⁻¹⁶) for any tiny h down to 10⁻¹⁶!'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
