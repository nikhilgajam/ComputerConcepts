/* ============================================================================
   Numerical Methods & Scientific Computing Studio — 18-Lesson Curriculum
   Zero quizzes, no leading numbers in titles, localStorage progress supported.
   Exports: window.NUMERIC_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.NUMERIC_TUTORIAL = [
    {
      id: 1,
      level: 'Beginner',
      est: '5 min',
      labView: 'cond',
      labLabel: 'Open Floating-Point Lab',
      title: 'IEEE-754 Precision & Machine Epsilon',
      body: `
        <p>Computers cannot store real numbers with infinite digits. Standard double precision (<code>float64</code>) allocates 1 sign bit, 11 exponent bits, and 52 mantissa bits — giving roughly <strong>15–17 decimal digits</strong> of precision.</p>
        <pre>ε = 2⁻⁵² ≈ 2.220446049250313 × 10⁻¹⁶</pre>
        <p><strong>Machine epsilon (<code>ε</code>)</strong> is the gap between <code>1.0</code> and the very next representable floating-point number. Any calculation that tries to add something smaller than <code>|x| · ε/2</code> loses it entirely during rounding!</p>
        <p>Open the Conditioning &amp; Error Lab to see how rounding noise propagates in sums, subtractions, and linear systems.</p>`
    },
    {
      id: 2,
      level: 'Beginner',
      est: '6 min',
      labView: 'cond',
      labLabel: 'Test Cancellation Live',
      title: 'Catastrophic Cancellation & Stable Algebra',
      body: `
        <p>Adding two numbers is usually safe. <strong>Subtracting two nearly equal rounded numbers</strong> destroys your leading accurate digits and leaves pure rounding noise behind.</p>
        <pre>Naive   : √(x + 1) − √x           (cancels at large x!)
Rational: 1 / (√(x + 1) + √x)     (adds positive terms — exact!)</pre>
        <p>The same trick rescues the quadratic formula when <code>b² ≫ c</code>: instead of computing <code>b − √(b² − c)</code>, use the <strong>Citardauq form</strong> <code>c / (b + √(b² − c))</code>. Try it across <code>x = 10⁰..10¹⁶</code> in the lab!</p>`
    },
    {
      id: 3,
      level: 'Beginner',
      est: '6 min',
      labView: 'cond',
      labLabel: 'Run Kahan Summation',
      title: 'Harmonic Sums & Kahan Compensated Summation',
      body: `
        <p>In floating-point arithmetic, addition is <strong>not associative</strong>: <code>(a + b) + c ≠ a + (b + c)</code>. When summing terms of vastly different sizes, adding small numbers first prevents them from vanishing against a huge running total.</p>
        <pre>Kahan Compensation:
  y = x − c          // restore lost low-order bits
  t = s + y          // add into running sum
  c = (t − s) − y    // capture the new rounding error
  s = t</pre>
        <p>Even summing <code>10,000 × 10⁻³</code> onto <code>10⁸</code> accumulates dramatic naive drift — Kahan summation tracks the dropped tail bits and restores full precision!</p>`
    },
    {
      id: 4,
      level: 'Beginner',
      est: '5 min',
      labView: 'roots',
      labLabel: 'Open Root-Finding Lab',
      title: 'Bracketing Roots Safely with Bisection',
      body: `
        <p>If a continuous function <code>f(x)</code> changes sign across <code>[a, b]</code> — meaning <code>f(a)·f(b) &lt; 0</code> — the Intermediate Value Theorem guarantees at least one root inside.</p>
        <p>Bisection simply cuts the bracket in half every step:</p>
        <pre>|xₙ − r| ≤ (b − a) / 2ⁿ</pre>
        <p>Its convergence is <strong>linear (order p = 1)</strong>: slow and steady, gaining about 3.3 iterations per decimal digit. Its superpower? It <em>cannot</em> diverge or shoot off to infinity.</p>`
    },
    {
      id: 5,
      level: 'Intermediate',
      est: '7 min',
      labView: 'roots',
      labLabel: 'Compare Newton vs Bisection',
      title: 'Newton–Raphson & Quadratic Convergence',
      body: `
        <p>Newton–Raphson replaces the curve <code>f(x)</code> with its tangent line at <code>xₙ</code> and jumps straight to where the tangent hits the x-axis:</p>
        <pre>xₙ₊₁ = xₙ − f(xₙ) / f′(xₙ)</pre>
        <p>Near a simple root (<code>f′(r) ≠ 0</code>), error satisfies <code>eₙ₊₁ ≈ C · eₙ²</code> — <strong>quadratic convergence (p = 2)</strong>! That means accurate digits roughly <em>double</em> every step: 2 → 4 → 8 → 16 digits in just 4 iterations.</p>
        <p>Load the <code>x² − 2</code> preset in the lab and inspect the straight steep drop on the log-error plot.</p>`
    },
    {
      id: 6,
      level: 'Intermediate',
      est: '6 min',
      labView: 'roots',
      labLabel: 'Trigger the Flat-Derivative Trap',
      title: 'Secant Order & Newton Pitfalls',
      body: `
        <p>When derivatives are unavailable or expensive, the <strong>Secant method</strong> approximates the slope with a chord through the last two points. Its convergence order is the <strong>golden ratio</strong> <code>φ = (1 + √5)/2 ≈ 1.618</code> — superlinear with only one new evaluation per step.</p>
        <p>Be wary of Newton’s classic failure modes:</p>
        <ul>
          <li><strong>Flat derivative:</strong> <code>f′(x) ≈ 0</code> shoots the next iterate miles away.</li>
          <li><strong>Limit cycles:</strong> Try preset <code>x³ − 2x + 2</code> at <code>x₀ = 0</code> and watch Newton bounce forever <code>0 → 1 → 0 → 1</code>!</li>
        </ul>
        <p>Production solvers (like Brent’s method) combine Bisection’s safety with superlinear speed.</p>`
    },
    {
      id: 7,
      level: 'Beginner',
      est: '6 min',
      labView: 'quad',
      labLabel: 'Open Integration Lab',
      title: 'Riemann Sums & The Trapezoidal Rule',
      body: `
        <p>Numerical quadrature approximates definite integrals by replacing the curve with simple shapes on <code>N</code> subintervals of width <code>h = (b − a) / N</code>:</p>
        <ul>
          <li><strong>Left Riemann:</strong> flat rectangles — error shrinks as <code>O(h)</code>.</li>
          <li><strong>Trapezoid:</strong> straight chords — error shrinks as <code>O(h²)</code>.</li>
        </ul>
        <p>On a log–log plot of error vs <code>N</code>, the slope reveals the order directly: slope <code>−1</code> for Riemann, slope <code>−2</code> for Trapezoid. Doubling <code>N</code> cuts Trapezoid error by 4×.</p>`
    },
    {
      id: 8,
      level: 'Intermediate',
      est: '6 min',
      labView: 'quad',
      labLabel: 'Inspect Simpson’s O(h⁴) Slope',
      title: 'Simpson’s 1/3 Rule & Fourth-Order Accuracy',
      body: `
        <p>Instead of straight lines, Simpson’s 1/3 rule fits a <strong>parabola</strong> through every consecutive pair of intervals (requiring even <code>N</code>):</p>
        <pre>I ≈ (h / 3) · [f(x₀) + 4f(x₁) + 2f(x₂) + 4f(x₃) + … + f(xₙ)]</pre>
        <p>Because symmetric cubic error terms cancel out, Simpson is <strong>exact for polynomials up to degree 3</strong> and achieves <code>O(h⁴)</code> error! Doubling <code>N</code> slashes the error by <strong>16×</strong> — watch it integrate <code>sin(x)</code> on <code>[0, π]</code> to better than <code>10⁻⁶</code> with tiny <code>N</code>.</p>`
    },
    {
      id: 9,
      level: 'Expert',
      est: '7 min',
      labView: 'quad',
      labLabel: 'Compare Gauss–Legendre',
      title: 'Gauss–Legendre Quadrature & Spectral Magic',
      body: `
        <p>Newton–Cotes rules fix the sample locations evenly and only solve for weights. <strong>Gauss–Legendre</strong> frees <em>both</em> the nodes <code>xᵢ</code> and weights <code>wᵢ</code>, placing nodes at roots of the Legendre polynomial <code>Pₙ(x)</code>.</p>
        <p>With <code>2n</code> free parameters, an <code>n</code>-point Gauss–Legendre rule integrates <strong>every polynomial up to degree 2n − 1 exactly</strong>! For smooth integrands like <code>e⁻ˣ²</code>, error plummets to machine epsilon in a handful of evaluations.</p>`
    },
    {
      id: 10,
      level: 'Beginner',
      est: '6 min',
      labView: 'ode',
      labLabel: 'Open ODE Solver Lab',
      title: 'Forward Euler & Local vs Global Error',
      body: `
        <p>An ordinary differential equation <code>y′ = f(t, y)</code> specifies the slope at every point. Forward Euler takes a blind straight-line step using the slope at the start of the interval:</p>
        <pre>yₙ₊₁ = yₙ + h · f(tₙ, yₙ)</pre>
        <p>Each single step introduces <code>O(h²)</code> local truncation error. Across <code>T / h</code> steps, those errors accumulate into <strong><code>O(h)</code> global error</strong> — forcing painfully small step sizes for accurate trajectories.</p>`
    },
    {
      id: 11,
      level: 'Intermediate',
      est: '7 min',
      labView: 'ode',
      labLabel: 'Compare RK4 vs Euler',
      title: 'Midpoint (RK2) & Classical Runge–Kutta (RK4)',
      body: `
        <p>Runge–Kutta methods probe the slope <em>inside</em> the step before committing:</p>
        <ul>
          <li><strong>Midpoint (RK2):</strong> peeks halfway across the interval — <code>O(h²)</code> global accuracy.</li>
          <li><strong>Classical RK4:</strong> blends four weighted slopes (<code>k₁, 2k₂, 2k₃, k₄</code>) divided by 6 — <strong><code>O(h⁴)</code> global accuracy</strong>!</li>
        </ul>
        <p>On <code>y′ = −y</code>, cutting <code>h</code> in half makes RK4 <strong>16× more accurate</strong>. On the damped oscillator, notice how RK4 preserves phase and amplitude while Euler drifts wildly.</p>`
    },
    {
      id: 12,
      level: 'Expert',
      est: '7 min',
      labView: 'ode',
      labLabel: 'Trigger the Stiff Blow-Up',
      title: 'Stiff ODEs & Explicit Stability Limits',
      body: `
        <p>Accuracy is not the only constraint on step size <code>h</code> — <strong>stability</strong> can dominate completely. Consider the stiff decay <code>y′ = −15y</code>. The true solution vanishes almost immediately, yet Forward Euler multiplies the state by <code>(1 − 15h)</code> each step:</p>
        <pre>Stable iff |1 + hλ| ≤ 1   ⇒   h ≤ 2 / 15 ≈ 0.1333</pre>
        <p>Set <code>h = 0.15</code> on the Stiff preset: even though the curve is nearly flat, Euler and Midpoint <em>explode with alternating signs</em>! Real-world stiff solvers (chemical kinetics, circuits) use implicit A-stable methods like Backward Euler or BDF.</p>`
    },
    {
      id: 13,
      level: 'Intermediate',
      est: '6 min',
      labView: 'interp',
      labLabel: 'See Runge’s Phenomenon',
      title: 'Lagrange Interpolation & Runge’s Phenomenon',
      body: `
        <p>Through any <code>n</code> points with distinct <code>x</code>-values passes a unique polynomial of degree <code>n − 1</code>. Intuitively, adding more evenly spaced points should always make the fit better.</p>
        <p>It doesn’t! For the classic <strong>Runge function</strong> <code>1 / (1 + 25x²)</code>, increasing equispaced nodes creates catastrophic wild oscillations near the edges <code>x = ±1</code>. Higher degree can make the max error <em>diverge to infinity</em>.</p>`
    },
    {
      id: 14,
      level: 'Expert',
      est: '7 min',
      labView: 'interp',
      labLabel: 'Compare Chebyshev & Splines',
      title: 'Chebyshev Nodes & Natural Cubic Splines',
      body: `
        <p>Two powerful cures completely tame Runge’s phenomenon:</p>
        <ul>
          <li><strong>Chebyshev nodes:</strong> project equispaced angles on a semicircle down onto the x-axis: <code>xₖ = cos((2k+1)π / 2n)</code>. Clustering nodes near the endpoints shrinks the edge error term dramatically.</li>
          <li><strong>Natural Cubic Splines:</strong> stitch together low-degree cubics with matching value, slope, and curvature (<code>C²</code>) and zero second derivative at the boundaries — smooth, local, and rock solid!</li>
        </ul>`
    },
    {
      id: 15,
      level: 'Intermediate',
      est: '7 min',
      labView: 'linear',
      labLabel: 'Open Linear Systems Lab',
      title: 'Direct Solvers: PA = LU & Cholesky',
      body: `
        <p>Solving <code>Ax = b</code> directly factors <code>A</code> into triangular matrices that solve in fast <code>O(n²)</code> sweeps:</p>
        <ul>
          <li><strong>Partial Pivoting (<code>PA = LU</code>):</strong> swaps the largest column entry into the pivot position to prevent division by zero and limit roundoff growth. Try the <em>Zero Pivot</em> preset!</li>
          <li><strong>Cholesky (<code>A = LLᵀ</code>):</strong> for Symmetric Positive Definite (SPD) matrices, cuts flops and memory in <strong>half</strong> with no pivoting needed.</li>
        </ul>`
    },
    {
      id: 16,
      level: 'Intermediate',
      est: '7 min',
      labView: 'linear',
      labLabel: 'Compare Jacobi vs Gauss–Seidel',
      title: 'Iterative Solvers & Condition Number Amplification',
      body: `
        <p>For giant sparse systems, direct factorization can fill memory with non-zeros. Iterative methods refine a guess step by step:</p>
        <ul>
          <li><strong>Jacobi</strong> updates every entry simultaneously from the previous vector.</li>
          <li><strong>Gauss–Seidel</strong> uses freshly updated entries immediately — typically converging ~2× faster!</li>
        </ul>
        <p>Diagonal dominance guarantees convergence; break it and iterations diverge! Meanwhile, regardless of solver, <strong>condition number <code>κ(A)</code></strong> bounds how much tiny input noise amplifies into solution error (<code>~log₁₀ κ(A)</code> digits lost).</p>`
    },
    {
      id: 17,
      level: 'Intermediate',
      est: '6 min',
      labView: 'sparse',
      labLabel: 'Explore CSR & SpMV',
      title: 'Sparse Matrix Formats: COO, CSR & CSC',
      body: `
        <p>Physical simulations, web graphs, and finite-element meshes often have <code>99.9%+</code> zeros. Storing them densely wastes gigabytes and billions of zero multiplications.</p>
        <ul>
          <li><strong>COO:</strong> simple list of <code>(row, col, val)</code> triples — great for constructing matrices.</li>
          <li><strong>CSR:</strong> packs <code>values</code>, <code>colIdx</code>, and compact <code>rowPtr</code> — blazing fast for row-wise <code>SpMV (y = Ax)</code>.</li>
          <li><strong>CSC:</strong> column-compressed twin — ideal for column slicing and sparse LU.</li>
        </ul>
        <p>Click cells in the 6×6 grid to toggle non-zeros and watch <code>rowPtr</code> and memory savings update live!</p>`
    },
    {
      id: 18,
      level: 'Expert',
      est: '7 min',
      labView: 'fd',
      labLabel: 'Inspect the Error U-Curve',
      title: 'Finite Differences & The Complex-Step Trick',
      body: `
        <p>Shrinking step size <code>h</code> should make <code>(f(x+h) − f(x)) / h</code> more accurate — until <strong>floating-point cancellation takes over</strong>! That duel creates the iconic <strong>V / U-curve</strong>:</p>
        <ul>
          <li><strong>Forward difference:</strong> bottoms out near <code>h* ≈ √ε ≈ 1.5 × 10⁻⁸</code> (~8 digits lost!).</li>
          <li><strong>Central difference:</strong> bottoms out near <code>h* ≈ ∛ε ≈ 6.1 × 10⁻⁶</code> (~11 digits accurate).</li>
          <li><strong>Complex-Step (<code>Im(f(x+ih))/h</code>):</strong> has <em>zero subtraction</em> — stays accurate to full machine precision (~<code>10⁻¹⁶</code>) all the way down to <code>h = 10⁻¹⁶</code>!</li>
        </ul>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
