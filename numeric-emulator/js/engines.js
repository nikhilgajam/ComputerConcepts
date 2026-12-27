/* ============================================================================
   Numerical Methods & Scientific Computing Studio — Pure Math Engines
   Zero DOM dependencies (runs identically in browser & Node VM).
   Exports: window.NumericEngines
   ============================================================================ */
(function (global) {
  'use strict';

  const EPS = Number.EPSILON; // 2^-52 ≈ 2.220446049250313e-16

  // --------------------------------------------------------------------------
  // 1. ROOT-FINDING: Bisection, Newton–Raphson, Secant
  // --------------------------------------------------------------------------
  const ROOT_PRESETS = {
    sqrt2: {
      id: 'sqrt2',
      name: 'x² − 2 (√2)',
      expr: 'x² − 2',
      dfExpr: '2x',
      f: (x) => x * x - 2,
      df: (x) => 2 * x,
      a: 1,
      b: 2,
      x0: 1.5,
      x1: 1.9,
      exact: Math.SQRT2,
      xMin: 0,
      xMax: 2.5,
      note: 'Classic smooth simple root. Newton hits <1e-14 in ~4 iterations!'
    },
    cubic: {
      id: 'cubic',
      name: 'x³ − x − 2',
      expr: 'x³ − x − 2',
      dfExpr: '3x² − 1',
      f: (x) => x * x * x - x - 2,
      df: (x) => 3 * x * x - 1,
      a: 1,
      b: 2,
      x0: 1.5,
      x1: 1.9,
      exact: 1.5213797068045676,
      xMin: 0.2,
      xMax: 2.4,
      note: 'Classic cubic from Cardano/Newton textbooks (one real root ≈ 1.52138).'
    },
    cosx: {
      id: 'cosx',
      name: 'cos(x) − x',
      expr: 'cos(x) − x',
      dfExpr: '−sin(x) − 1',
      f: (x) => Math.cos(x) - x,
      df: (x) => -Math.sin(x) - 1,
      a: 0,
      b: 1.5,
      x0: 0.2,
      x1: 1.2,
      exact: 0.7390851332151607,
      xMin: -0.2,
      xMax: 1.8,
      note: 'The Dottie number: unique fixed point of cos(x) = x.'
    },
    exp3x: {
      id: 'exp3x',
      name: 'eˣ − 3x',
      expr: 'eˣ − 3x',
      dfExpr: 'eˣ − 3',
      f: (x) => Math.exp(x) - 3 * x,
      df: (x) => Math.exp(x) - 3,
      a: 0,
      b: 1,
      x0: 0.2,
      x1: 0.9,
      exact: 0.6190612867359451,
      xMin: -0.2,
      xMax: 1.8,
      note: 'Transcendental equation with two real roots (0.6191 and 1.5121). Local min at x = ln(3) ≈ 1.0986!'
    },
    flat: {
      id: 'flat',
      name: 'x³ − 2x + 2 (Flat Pitfall)',
      expr: 'x³ − 2x + 2',
      dfExpr: '3x² − 2',
      f: (x) => x * x * x - 2 * x + 2,
      df: (x) => 3 * x * x - 2,
      a: -2.2,
      b: -1,
      x0: 0.0,
      x1: 0.9,
      exact: -1.7692923542386314,
      xMin: -2.4,
      xMax: 1.6,
      note: 'Pitfall! Starting Newton at x₀ = 0 traps it in a 2-cycle (0 → 1 → 0 → 1). Near x₀ = √(2/3) ≈ 0.8165, f′(x) ≈ 0 shoots iterates off to infinity!'
    }
  };

  function estimateOrders(errors) {
    // p_n ≈ ln(e_{n+1}/e_n) / ln(e_n/e_{n-1}) when errors are strictly decreasing above machine noise
    const orders = errors.map(() => null);
    for (let i = 2; i < errors.length; i++) {
      const e0 = errors[i - 2], e1 = errors[i - 1], e2 = errors[i];
      if (e0 > 1e-13 && e1 > 1e-13 && e2 > 1e-15 && e1 < e0 && e2 < e1) {
        const d1 = Math.log(e1 / e0);
        const d2 = Math.log(e2 / e1);
        if (Math.abs(d1) > 1e-9) {
          const p = d2 / d1;
          if (Number.isFinite(p) && p > 0 && p < 5) orders[i] = p;
        }
      }
    }
    return orders;
  }

  function runBisection(f, a, b, tol, maxIter, exact) {
    let lo = a, hi = b;
    let flo = f(lo), fhi = f(hi);
    const steps = [];
    if (flo * fhi > 0) {
      return { method: 'Bisection', converged: false, status: 'Invalid bracket: f(a) and f(b) have the same sign', steps, root: NaN, iters: 0 };
    }
    let converged = false;
    let root = (lo + hi) / 2;
    for (let k = 1; k <= maxIter; k++) {
      const mid = lo + (hi - lo) / 2;
      const fm = f(mid);
      const err = exact !== undefined ? Math.abs(mid - exact) : (hi - lo) / 2;
      steps.push({ k, x: mid, fx: fm, a: lo, b: hi, bracket: hi - lo, err });
      root = mid;
      if (Math.abs(fm) === 0 || (hi - lo) / 2 < tol) {
        converged = true;
        break;
      }
      if (flo * fm < 0) {
        hi = mid;
        fhi = fm;
      } else {
        lo = mid;
        flo = fm;
      }
    }
    const orders = estimateOrders(steps.map((s) => s.err));
    steps.forEach((s, i) => { s.order = orders[i]; });
    return {
      method: 'Bisection',
      converged,
      status: converged ? 'Converged' : 'Max iterations reached',
      root,
      iters: steps.length,
      finalErr: steps.length ? steps[steps.length - 1].err : NaN,
      steps
    };
  }

  function runNewton(f, df, x0, tol, maxIter, exact) {
    const steps = [];
    let x = x0;
    let converged = false;
    let status = 'Max iterations reached';
    for (let k = 1; k <= maxIter; k++) {
      const fx = f(x);
      const dfx = df(x);
      if (!Number.isFinite(fx) || !Number.isFinite(dfx)) {
        status = 'Overflow / NaN encountered';
        break;
      }
      if (Math.abs(dfx) < 1e-14) {
        steps.push({ k, x, fx, dfx, next: NaN, err: exact !== undefined ? Math.abs(x - exact) : Math.abs(fx), step: NaN });
        status = 'Zero derivative (f′(x) ≈ 0) — tangent is horizontal!';
        break;
      }
      const next = x - fx / dfx;
      const step = Math.abs(next - x);
      const err = exact !== undefined ? Math.abs(x - exact) : step;
      steps.push({ k, x, fx, dfx, next, step, err });
      x = next;
      if (Math.abs(x) > 1e8 || !Number.isFinite(x)) {
        status = 'Diverged to infinity';
        break;
      }
      if (step < tol || Math.abs(f(x)) < tol * 0.1) {
        const finalErr = exact !== undefined ? Math.abs(x - exact) : Math.abs(f(x));
        steps.push({ k: k + 1, x, fx: f(x), dfx: df(x), next: x, step: 0, err: finalErr });
        converged = true;
        status = 'Converged';
        break;
      }
      // Detect 2-cycle trap (e.g. 0 -> 1 -> 0 -> 1)
      if (k >= 4 && Math.abs(x - steps[k - 2].x) < 1e-10 && Math.abs(err) > 1e-3) {
        status = 'Trapped in limit cycle (oscillating)!';
        break;
      }
    }
    const orders = estimateOrders(steps.map((s) => s.err));
    steps.forEach((s, i) => { s.order = orders[i]; });
    return {
      method: 'Newton–Raphson',
      converged,
      status,
      root: x,
      iters: converged ? steps.length - 1 : steps.length,
      finalErr: steps.length ? steps[steps.length - 1].err : NaN,
      steps
    };
  }

  function runSecant(f, x0, x1, tol, maxIter, exact) {
    const steps = [];
    let a = x0, b = x1;
    let fa = f(a), fb = f(b);
    let converged = false;
    let status = 'Max iterations reached';
    steps.push({ k: 0, x: a, fx: fa, err: exact !== undefined ? Math.abs(a - exact) : Math.abs(fa), step: NaN });
    steps.push({ k: 1, x: b, fx: fb, err: exact !== undefined ? Math.abs(b - exact) : Math.abs(fb), step: Math.abs(b - a) });
    for (let k = 2; k <= maxIter + 1; k++) {
      const denom = fb - fa;
      if (Math.abs(denom) < 1e-15) {
        status = 'Division by zero (f(x_n) ≈ f(x_{n-1}))';
        break;
      }
      const next = b - fb * (b - a) / denom;
      const fnext = f(next);
      const step = Math.abs(next - b);
      const err = exact !== undefined ? Math.abs(next - exact) : step;
      steps.push({ k, x: next, fx: fnext, prevX: b, prevPrevX: a, prevFx: fb, prevPrevFx: fa, step, err });
      a = b; fa = fb;
      b = next; fb = fnext;
      if (!Number.isFinite(b) || Math.abs(b) > 1e8) {
        status = 'Diverged to infinity';
        break;
      }
      if (step < tol || Math.abs(fb) < tol * 0.1) {
        converged = true;
        status = 'Converged';
        break;
      }
    }
    const orders = estimateOrders(steps.map((s) => s.err));
    steps.forEach((s, i) => { s.order = orders[i]; });
    return {
      method: 'Secant',
      converged,
      status,
      root: b,
      iters: Math.max(0, steps.length - 2),
      finalErr: steps.length ? steps[steps.length - 1].err : NaN,
      steps
    };
  }

  function compareRoots(presetId, params) {
    const p = ROOT_PRESETS[presetId] || ROOT_PRESETS.sqrt2;
    const tol = params && params.tol ? params.tol : 1e-12;
    const maxIter = params && params.maxIter ? params.maxIter : 40;
    const a = params && Number.isFinite(params.a) ? params.a : p.a;
    const b = params && Number.isFinite(params.b) ? params.b : p.b;
    const x0 = params && Number.isFinite(params.x0) ? params.x0 : p.x0;
    const x1 = params && Number.isFinite(params.x1) ? params.x1 : p.x1;
    return {
      preset: p,
      bisection: runBisection(p.f, a, b, tol, maxIter, p.exact),
      newton: runNewton(p.f, p.df, x0, tol, maxIter, p.exact),
      secant: runSecant(p.f, x0, x1, tol, maxIter, p.exact)
    };
  }

  // --------------------------------------------------------------------------
  // 2. NUMERICAL INTEGRATION: Riemann, Trapezoid, Simpson 1/3, Gauss–Legendre
  // --------------------------------------------------------------------------
  // High-precision Gauss–Legendre nodes & weights on [-1, 1]
  const GL_CACHE = {};
  function gaussLegendreRule(m) {
    if (GL_CACHE[m]) return GL_CACHE[m];
    const x = new Array(m);
    const w = new Array(m);
    const half = Math.floor((m + 1) / 2);
    for (let i = 0; i < half; i++) {
      let z = Math.cos(Math.PI * (i + 0.75) / (m + 0.5));
      let pp = 0;
      for (let it = 0; it < 40; it++) {
        let p1 = 1, p2 = 0;
        for (let j = 1; j <= m; j++) {
          const p3 = p2;
          p2 = p1;
          p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j;
        }
        pp = m * (z * p1 - p2) / (z * z - 1);
        const dz = p1 / pp;
        z -= dz;
        if (Math.abs(dz) < 1e-16) break;
      }
      x[i] = -z;
      x[m - 1 - i] = z;
      const wi = 2 / ((1 - z * z) * pp * pp);
      w[i] = wi;
      w[m - 1 - i] = wi;
    }
    GL_CACHE[m] = { x, w };
    return GL_CACHE[m];
  }

  function gaussLegendreSingle(f, a, b, m) {
    const { x, w } = gaussLegendreRule(m);
    const mid = (a + b) / 2;
    const half = (b - a) / 2;
    let sum = 0;
    for (let i = 0; i < m; i++) {
      sum += w[i] * f(mid + half * x[i]);
    }
    return half * sum;
  }

  // Exact integral of e^(-x^2) from 0 to 2 computed accurately to ~1e-15 via composite 16-pt GL
  const GAUSS_EXACT_0_2 = (() => {
    let s = 0;
    const f = (t) => Math.exp(-t * t);
    for (let i = 0; i < 8; i++) s += gaussLegendreSingle(f, i * 0.25, (i + 1) * 0.25, 16);
    return s;
  })();

  const QUAD_PRESETS = {
    sin: {
      id: 'sin',
      name: 'sin(x) on [0, π]',
      expr: 'sin(x)',
      a: 0,
      b: Math.PI,
      exact: 2.0,
      exactLabel: '2',
      f: (x) => Math.sin(x),
      note: 'Smooth periodic function — Simpson and Gauss–Legendre achieve astonishing accuracy.'
    },
    gauss: {
      id: 'gauss',
      name: 'e⁻ˣ² on [0, 2]',
      expr: 'e⁻ˣ²',
      a: 0,
      b: 2,
      exact: GAUSS_EXACT_0_2,
      exactLabel: '(√π/2)·erf(2) ≈ 0.88208139',
      f: (x) => Math.exp(-x * x),
      note: 'No elementary antiderivative! Numerical quadrature is the only way to evaluate erf(x).'
    },
    atan: {
      id: 'atan',
      name: '1/(1+x²) on [0, 1]',
      expr: '1 / (1 + x²)',
      a: 0,
      b: 1,
      exact: Math.PI / 4,
      exactLabel: 'π/4 ≈ 0.78539816',
      f: (x) => 1 / (1 + x * x),
      note: 'Classic method to compute π via quadrature (arctangent integral).'
    },
    poly: {
      id: 'poly',
      name: 'x³ − 2x + 4 on [0, 3]',
      expr: 'x³ − 2x + 4',
      a: 0,
      b: 3,
      exact: 23.25,
      exactLabel: '93/4 = 23.25',
      f: (x) => x * x * x - 2 * x + 4,
      note: 'Degree 3 polynomial! Simpson’s 1/3 is EXACT for polynomials up to degree 3 (even N=2)!'
    }
  };

  function riemannLeft(f, a, b, n) {
    const h = (b - a) / n;
    let s = 0;
    for (let i = 0; i < n; i++) s += f(a + i * h);
    return h * s;
  }

  function trapezoid(f, a, b, n) {
    const h = (b - a) / n;
    let s = 0.5 * (f(a) + f(b));
    for (let i = 1; i < n; i++) s += f(a + i * h);
    return h * s;
  }

  function simpson13(f, a, b, n) {
    const evenN = n % 2 === 0 ? n : n + 1;
    const h = (b - a) / evenN;
    let s = f(a) + f(b);
    for (let i = 1; i < evenN; i++) {
      s += (i % 2 === 1 ? 4 : 2) * f(a + i * h);
    }
    return { value: (h / 3) * s, usedN: evenN };
  }

  function gaussLegendreComposite(f, a, b, n) {
    // Use n total quadrature points directly up to 16, or composite 4-point panels for fair N-comparison
    if (n <= 16) {
      return { value: gaussLegendreSingle(f, a, b, n), mode: `${n}-pt GL` };
    }
    const panels = Math.max(2, Math.round(n / 4));
    const h = (b - a) / panels;
    let s = 0;
    for (let i = 0; i < panels; i++) {
      s += gaussLegendreSingle(f, a + i * h, a + (i + 1) * h, 4);
    }
    return { value: s, mode: `${panels}×4-pt GL` };
  }

  function compareQuadrature(presetId, n) {
    const p = QUAD_PRESETS[presetId] || QUAD_PRESETS.sin;
    const N = Math.max(2, Math.round(n));
    const rVal = riemannLeft(p.f, p.a, p.b, N);
    const tVal = trapezoid(p.f, p.a, p.b, N);
    const simp = simpson13(p.f, p.a, p.b, N);
    const gl = gaussLegendreComposite(p.f, p.a, p.b, N);
    const makeRow = (name, val, order, extra) => ({
      name,
      value: val,
      err: Math.abs(val - p.exact),
      relErr: Math.abs(val - p.exact) / (Math.abs(p.exact) || 1),
      order,
      extra: extra || ''
    });
    return {
      preset: p,
      N,
      methods: {
        riemann: makeRow('Left Riemann', rVal, 'O(h)', `N=${N}`),
        trapezoid: makeRow('Trapezoid', tVal, 'O(h²)', `N=${N}`),
        simpson: makeRow("Simpson's 1/3", simp.value, 'O(h⁴)', `N=${simp.usedN}`),
        gauss: makeRow('Gauss–Legendre', gl.value, 'Spectral', gl.mode)
      }
    };
  }

  function quadConvergence(presetId) {
    const p = QUAD_PRESETS[presetId] || QUAD_PRESETS.sin;
    const ns = [4, 8, 16, 32, 64, 128, 256];
    const pts = ns.map((n) => {
      const r = Math.max(1e-16, Math.abs(riemannLeft(p.f, p.a, p.b, n) - p.exact));
      const t = Math.max(1e-16, Math.abs(trapezoid(p.f, p.a, p.b, n) - p.exact));
      const s = Math.max(1e-16, Math.abs(simpson13(p.f, p.a, p.b, n).value - p.exact));
      const gl = gaussLegendreSingle(p.f, p.a, p.b, Math.min(16, n));
      const g = Math.max(1e-16, Math.abs(gl - p.exact));
      return { n, h: (p.b - p.a) / n, riemann: r, trapezoid: t, simpson: s, gauss: g };
    });
    // Estimate log-log slopes using n=16 and n=128
    const slope = (key, i1, i2) => {
      const e1 = pts[i1][key], e2 = pts[i2][key];
      if (e1 < 1e-14 || e2 < 1e-14) return null;
      return Math.log(e1 / e2) / Math.log(pts[i2].n / pts[i1].n);
    };
    return {
      points: pts,
      slopes: {
        riemann: slope('riemann', 1, 5),
        trapezoid: slope('trapezoid', 1, 5),
        simpson: slope('simpson', 1, 3)
      }
    };
  }

  // --------------------------------------------------------------------------
  // 3. ODE SOLVERS: Euler, Midpoint (RK2), Classical RK4 & Stiff Trap
  // --------------------------------------------------------------------------
  const ODE_PRESETS = {
    decay: {
      id: 'decay',
      name: "Exponential Decay: y' = −y",
      eq: "y' = −y,  y(0) = 1",
      t0: 0,
      tEnd: 5,
      defaultH: 0.4,
      minH: 0.05,
      maxH: 1.5,
      y0: [1],
      lambda: -1,
      eulerLimit: 2.0,
      f: (t, y) => [-y[0]],
      exact: (t) => Math.exp(-t),
      note: 'Stable for Euler when h < 2.0. Watch RK4 hug the exact curve even at h = 0.5!'
    },
    growth: {
      id: 'growth',
      name: "Exponential Growth: y' = y",
      eq: "y' = y,  y(0) = 1",
      t0: 0,
      tEnd: 3,
      defaultH: 0.3,
      minH: 0.05,
      maxH: 0.8,
      y0: [1],
      lambda: 1,
      eulerLimit: null,
      f: (t, y) => [y[0]],
      exact: (t) => Math.exp(t),
      note: 'Errors compound exponentially with t; Euler consistently underestimates convex growth.'
    },
    logistic: {
      id: 'logistic',
      name: "Logistic Growth: y' = y(1 − y)",
      eq: "y' = y(1 − y),  y(0) = 0.1",
      t0: 0,
      tEnd: 10,
      defaultH: 0.6,
      minH: 0.1,
      maxH: 2.0,
      y0: [0.1],
      lambda: -1,
      eulerLimit: null,
      f: (t, y) => [y[0] * (1 - y[0])],
      exact: (t) => 1 / (1 + 9 * Math.exp(-t)),
      note: 'S-curve population model saturating at carrying capacity K = 1.'
    },
    oscillator: {
      id: 'oscillator',
      name: "Damped Oscillator: y'' + 0.4y' + 4y = 0",
      eq: "y'' + 0.4y' + 4y = 0,  y(0)=1, y'(0)=0",
      t0: 0,
      tEnd: 10,
      defaultH: 0.25,
      minH: 0.05,
      maxH: 0.6,
      y0: [1, 0],
      lambda: null,
      eulerLimit: null,
      f: (t, y) => [y[1], -0.4 * y[1] - 4 * y[0]],
      exact: (t) => {
        const wd = Math.sqrt(4 - 0.04);
        return Math.exp(-0.2 * t) * (Math.cos(wd * t) + (0.2 / wd) * Math.sin(wd * t));
      },
      note: 'Forward Euler adds artificial energy on oscillatory systems and can spiral outward!'
    },
    stiff: {
      id: 'stiff',
      name: "Stiff Decay: y' = −15y (Stability Trap)",
      eq: "y' = −15y,  y(0) = 1",
      t0: 0,
      tEnd: 1.5,
      defaultH: 0.15,
      minH: 0.02,
      maxH: 0.25,
      y0: [1],
      lambda: -15,
      eulerLimit: 2 / 15,
      rk4Limit: 2.7853 / 15,
      f: (t, y) => [-15 * y[0]],
      exact: (t) => Math.exp(-15 * t),
      note: 'STIFF TRAP! Euler & Midpoint blow up when h > 2/15 ≈ 0.1333! RK4 stays stable until h ≈ 0.1857. Implicit methods (Backward Euler) are unconditionally A-stable.'
    }
  };

  function stepVec(a, b, s) {
    const out = new Array(a.length);
    for (let i = 0; i < a.length; i++) out[i] = a[i] + s * b[i];
    return out;
  }

  function integrateMethod(f, t0, tEnd, h, y0, kind) {
    const ts = [t0];
    const ys = [y0[0]];
    let t = t0;
    let y = y0.slice();
    const maxSteps = 2000;
    for (let s = 0; s < maxSteps && t < tEnd - 1e-12; s++) {
      const dt = Math.min(h, tEnd - t);
      if (kind === 'euler') {
        const k1 = f(t, y);
        y = stepVec(y, k1, dt);
      } else if (kind === 'midpoint') {
        const k1 = f(t, y);
        const yMid = stepVec(y, k1, dt * 0.5);
        const k2 = f(t + dt * 0.5, yMid);
        y = stepVec(y, k2, dt);
      } else {
        const k1 = f(t, y);
        const k2 = f(t + dt * 0.5, stepVec(y, k1, dt * 0.5));
        const k3 = f(t + dt * 0.5, stepVec(y, k2, dt * 0.5));
        const k4 = f(t + dt, stepVec(y, k3, dt));
        const next = new Array(y.length);
        for (let i = 0; i < y.length; i++) {
          next[i] = y[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
        }
        y = next;
      }
      t += dt;
      ts.push(t);
      ys.push(y[0]);
      if (!Number.isFinite(y[0]) || Math.abs(y[0]) > 1e8) {
        return { ts, ys, blewUp: true };
      }
    }
    return { ts, ys, blewUp: false };
  }

  function solveODE(presetId, hVal) {
    const p = ODE_PRESETS[presetId] || ODE_PRESETS.decay;
    const h = Math.max(0.01, hVal || p.defaultH);
    const euler = integrateMethod(p.f, p.t0, p.tEnd, h, p.y0, 'euler');
    const midpoint = integrateMethod(p.f, p.t0, p.tEnd, h, p.y0, 'midpoint');
    const rk4 = integrateMethod(p.f, p.t0, p.tEnd, h, p.y0, 'rk4');
    const stats = (sol) => {
      let maxErr = 0;
      for (let i = 0; i < sol.ts.length; i++) {
        const e = Math.abs(sol.ys[i] - p.exact(sol.ts[i]));
        if (e > maxErr) maxErr = e;
      }
      const lastT = sol.ts[sol.ts.length - 1];
      const finalErr = Math.abs(sol.ys[sol.ys.length - 1] - p.exact(lastT));
      return { maxErr, finalErr, steps: sol.ts.length - 1, blewUp: sol.blewUp || maxErr > 50 };
    };
    const exactCurve = [];
    const samples = 200;
    for (let i = 0; i <= samples; i++) {
      const t = p.t0 + ((p.tEnd - p.t0) * i) / samples;
      exactCurve.push({ t, y: p.exact(t) });
    }
    return {
      preset: p,
      h,
      exactCurve,
      euler: { ...euler, ...stats(euler) },
      midpoint: { ...midpoint, ...stats(midpoint) },
      rk4: { ...rk4, ...stats(rk4) },
      eulerAmpFactor: p.lambda !== null ? Math.abs(1 + h * p.lambda) : null
    };
  }

  // --------------------------------------------------------------------------
  // 4. INTERPOLATION: Equispaced Lagrange, Chebyshev, Natural Cubic Spline
  // --------------------------------------------------------------------------
  const INTERP_PRESETS = {
    runge: {
      id: 'runge',
      name: 'Runge: 1/(1+25x²)',
      f: (x) => 1 / (1 + 25 * x * x),
      note: 'Equispaced high-degree polynomials explode near ±1 (Runge’s phenomenon)! Chebyshev nodes & Natural Cubic Splines tame it completely.'
    },
    step: {
      id: 'step',
      name: 'Sharp Step: tanh(8x)',
      f: (x) => Math.tanh(8 * x),
      note: 'Steep transition triggers ringing with equispaced polynomials; cubic splines stay smooth and bounded.'
    },
    sine: {
      id: 'sine',
      name: 'Smooth Sine: sin(πx)',
      f: (x) => Math.sin(Math.PI * x),
      note: 'Entire analytic function — both Chebyshev and equispaced polynomials converge quickly here!'
    }
  };

  function equispacedNodes(n, a = -1, b = 1) {
    const xs = [];
    for (let i = 0; i < n; i++) xs.push(a + ((b - a) * i) / (n - 1));
    return xs;
  }

  function chebyshevNodes(n, a = -1, b = 1) {
    // Chebyshev nodes of the first kind mapped to [a, b] and sorted ascending
    const xs = [];
    for (let k = 0; k < n; k++) {
      const z = Math.cos(((2 * k + 1) * Math.PI) / (2 * n));
      xs.push(0.5 * (a + b) + 0.5 * (b - a) * z);
    }
    return xs.sort((u, v) => u - v);
  }

  // Barycentric Lagrange weights + evaluator (numerically stable!)
  function barycentricWeights(xs) {
    const n = xs.length;
    const w = new Array(n).fill(1);
    for (let j = 0; j < n; j++) {
      let prod = 1;
      for (let k = 0; k < n; k++) {
        if (k !== j) prod *= (xs[j] - xs[k]);
      }
      w[j] = 1 / prod;
    }
    return w;
  }

  function buildLagrange(xs, ys) {
    const w = barycentricWeights(xs);
    return (x) => {
      let num = 0, den = 0;
      for (let j = 0; j < xs.length; j++) {
        const diff = x - xs[j];
        if (Math.abs(diff) < 1e-14) return ys[j];
        const term = w[j] / diff;
        num += term * ys[j];
        den += term;
      }
      return num / den;
    };
  }

  // Natural Cubic Spline (S''(x_0) = S''(x_{n-1}) = 0) via tridiagonal Thomas algorithm
  function naturalCubicSpline(xs, ys) {
    const n = xs.length;
    if (n < 2) return () => ys[0] || 0;
    if (n === 2) {
      const m = (ys[1] - ys[0]) / (xs[1] - xs[0]);
      return (x) => ys[0] + m * (x - xs[0]);
    }
    const h = new Array(n - 1);
    for (let i = 0; i < n - 1; i++) h[i] = xs[i + 1] - xs[i];

    const m = n - 2; // interior second derivatives
    const a = new Array(m).fill(0);
    const b = new Array(m).fill(0);
    const c = new Array(m).fill(0);
    const d = new Array(m).fill(0);

    for (let i = 0; i < m; i++) {
      const idx = i + 1;
      if (i > 0) a[i] = h[idx - 1];
      b[i] = 2 * (h[idx - 1] + h[idx]);
      if (i < m - 1) c[i] = h[idx];
      d[i] = 6 * ((ys[idx + 1] - ys[idx]) / h[idx] - (ys[idx] - ys[idx - 1]) / h[idx - 1]);
    }

    // Thomas algorithm
    for (let i = 1; i < m; i++) {
      const w = a[i] / b[i - 1];
      b[i] -= w * c[i - 1];
      d[i] -= w * d[i - 1];
    }
    const M = new Array(n).fill(0);
    M[n - 2] = d[m - 1] / b[m - 1];
    for (let i = m - 2; i >= 0; i--) {
      M[i + 1] = (d[i] - c[i] * M[i + 2]) / b[i];
    }

    return (x) => {
      let i = 0;
      if (x <= xs[0]) i = 0;
      else if (x >= xs[n - 1]) i = n - 2;
      else {
        let lo = 0, hi = n - 2;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (x >= xs[mid] && x <= xs[mid + 1]) { i = mid; break; }
          if (x < xs[mid]) hi = mid - 1; else lo = mid + 1;
        }
      }
      const hi = h[i];
      const t1 = xs[i + 1] - x;
      const t2 = x - xs[i];
      return (M[i] * t1 * t1 * t1 + M[i + 1] * t2 * t2 * t2) / (6 * hi) +
        (ys[i] / hi - (M[i] * hi) / 6) * t1 +
        (ys[i + 1] / hi - (M[i + 1] * hi) / 6) * t2;
    };
  }

  function analyzeInterp(presetId, nNodes, customPoints) {
    const p = INTERP_PRESETS[presetId] || INTERP_PRESETS.runge;
    let eqX, eqY;
    if (customPoints && customPoints.length >= 3) {
      const sorted = customPoints.slice().sort((u, v) => u.x - v.x);
      // Guard distinct x values
      eqX = []; eqY = [];
      sorted.forEach((pt) => {
        if (!eqX.length || Math.abs(pt.x - eqX[eqX.length - 1]) > 1e-4) {
          eqX.push(pt.x); eqY.push(pt.y);
        }
      });
    } else {
      const n = Math.max(3, Math.min(21, Math.round(nNodes || 11)));
      eqX = equispacedNodes(n, -1, 1);
      eqY = eqX.map(p.f);
    }
    const n = eqX.length;
    const chX = chebyshevNodes(n, -1, 1);
    const chY = chX.map(p.f);

    const lagEq = buildLagrange(eqX, eqY);
    const lagCh = buildLagrange(chX, chY);
    const splineEq = naturalCubicSpline(eqX, eqY);

    const samples = 240;
    const xs = [], trueY = [], eqPolyY = [], chPolyY = [], splY = [];
    let maxErrEq = 0, maxErrCh = 0, maxErrSpl = 0;
    for (let i = 0; i <= samples; i++) {
      const x = -1 + (2 * i) / samples;
      const yt = p.f(x);
      const ye = lagEq(x);
      const yc = lagCh(x);
      const ys = splineEq(x);
      xs.push(x); trueY.push(yt); eqPolyY.push(ye); chPolyY.push(yc); splY.push(ys);
      maxErrEq = Math.max(maxErrEq, Math.abs(ye - yt));
      maxErrCh = Math.max(maxErrCh, Math.abs(yc - yt));
      maxErrSpl = Math.max(maxErrSpl, Math.abs(ys - yt));
    }
    return {
      preset: p,
      isCustom: Boolean(customPoints && customPoints.length >= 3),
      n,
      eqNodes: eqX.map((x, i) => ({ x, y: eqY[i] })),
      chNodes: chX.map((x, i) => ({ x, y: chY[i] })),
      xs, trueY, eqPolyY, chPolyY, splY,
      maxErrEq, maxErrCh, maxErrSpl
    };
  }

  // --------------------------------------------------------------------------
  // 5. LINEAR SYSTEMS: PA = LU, Cholesky (LL^T), Jacobi & Gauss–Seidel
  // --------------------------------------------------------------------------
  const LIN_PRESETS = {
    spd3: {
      id: 'spd3',
      name: '3×3 SPD (Diagonally Dominant)',
      A: [[4, 1, 0], [1, 4, 1], [0, 1, 3]],
      b: [5, 6, 4],
      note: 'Symmetric Positive Definite + strictly diagonally dominant. LU, Cholesky, Jacobi, and Gauss–Seidel all succeed!'
    },
    dom4: {
      id: 'dom4',
      name: '4×4 Diag-Dominant (Exact [1,2,−1,1])',
      A: [
        [10, -1, 2, 0],
        [-1, 11, -1, 3],
        [2, -1, 10, -1],
        [0, 3, -1, 8]
      ],
      b: [6, 25, -11, 15],
      note: 'Classic textbook 4×4 system! Exact solution is [1, 2, −1, 1]. Gauss–Seidel converges ~2× faster than Jacobi.'
    },
    nondom3: {
      id: 'nondom3',
      name: '3×3 Non-Dominant (Iterative Diverges!)',
      A: [[1, 3, 2], [4, 1, 1], [2, 2, 5]],
      b: [6, 6, 9],
      note: 'Fails diagonal dominance! Direct PA = LU finds the exact solution instantly while Jacobi & Gauss–Seidel blow up!'
    },
    pivot3: {
      id: 'pivot3',
      name: '3×3 Zero Pivot (Needs PA = LU)',
      A: [[0, 2, 1], [1, -2, -3], [-1, 1, 2]],
      b: [-8, 0, 3],
      note: 'A[0][0] = 0 breaks naive Gaussian elimination AND Jacobi division by zero, but Partial Pivoting (PA = LU) solves it cleanly!'
    }
  };

  function matVec(A, x) {
    return A.map((row) => row.reduce((acc, v, j) => acc + v * x[j], 0));
  }

  function vecNorm2(v) {
    return Math.sqrt(v.reduce((acc, x) => acc + x * x, 0));
  }

  function relResidual(A, x, b) {
    const Ax = matVec(A, x);
    const r = b.map((bi, i) => bi - Ax[i]);
    const nb = vecNorm2(b) || 1;
    return vecNorm2(r) / nb;
  }

  function isDiagDominant(A) {
    let strict = true;
    for (let i = 0; i < A.length; i++) {
      const diag = Math.abs(A[i][i]);
      let off = 0;
      for (let j = 0; j < A.length; j++) if (i !== j) off += Math.abs(A[i][j]);
      if (diag <= off) strict = false;
    }
    return strict;
  }

  function luDecompose(A) {
    const n = A.length;
    const U = A.map((r) => r.slice());
    const L = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
    const P = Array.from({ length: n }, (_, i) => i);
    let swaps = 0;

    for (let k = 0; k < n; k++) {
      let maxRow = k;
      let maxVal = Math.abs(U[k][k]);
      for (let i = k + 1; i < n; i++) {
        if (Math.abs(U[i][k]) > maxVal) { maxVal = Math.abs(U[i][k]); maxRow = i; }
      }
      if (maxVal < 1e-14) {
        return { ok: false, error: 'Matrix is singular (zero pivot column).' };
      }
      if (maxRow !== k) {
        [U[k], U[maxRow]] = [U[maxRow], U[k]];
        [P[k], P[maxRow]] = [P[maxRow], P[k]];
        for (let j = 0; j < k; j++) {
          [L[k][j], L[maxRow][j]] = [L[maxRow][j], L[k][j]];
        }
        swaps++;
      }
      for (let i = k + 1; i < n; i++) {
        const factor = U[i][k] / U[k][k];
        L[i][k] = factor;
        U[i][k] = 0;
        for (let j = k + 1; j < n; j++) {
          U[i][j] -= factor * U[k][j];
        }
      }
    }
    let det = swaps % 2 === 0 ? 1 : -1;
    for (let i = 0; i < n; i++) det *= U[i][i];
    return { ok: true, L, U, P, swaps, det };
  }

  function solveLU(A, b) {
    const lu = luDecompose(A);
    if (!lu.ok) return { ok: false, error: lu.error };
    const n = A.length;
    const pb = lu.P.map((idx) => b[idx]);
    // Forward substitution Ly = Pb
    const y = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let s = pb[i];
      for (let j = 0; j < i; j++) s -= lu.L[i][j] * y[j];
      y[i] = s;
    }
    // Back substitution Ux = y
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = y[i];
      for (let j = i + 1; j < n; j++) s -= lu.U[i][j] * x[j];
      x[i] = s / lu.U[i][i];
    }
    return { ok: true, x, ...lu, residual: relResidual(A, x, b) };
  }

  function solveCholesky(A, b) {
    const n = A.length;
    // Symmetry check
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(A[i][j] - A[j][i]) > 1e-10) {
          return { ok: false, error: 'Matrix is not symmetric (A ≠ Aᵀ).' };
        }
      }
    }
    const L = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        let sum = A[i][j];
        for (let k = 0; k < j; k++) sum -= L[i][k] * L[j][k];
        if (i === j) {
          if (sum <= 1e-14) return { ok: false, error: 'Matrix is not positive definite.' };
          L[i][j] = Math.sqrt(sum);
        } else {
          L[i][j] = sum / L[j][j];
        }
      }
    }
    // Solve Ly = b
    const y = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let s = b[i];
      for (let j = 0; j < i; j++) s -= L[i][j] * y[j];
      y[i] = s / L[i][i];
    }
    // Solve L^T x = y
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = y[i];
      for (let j = i + 1; j < n; j++) s -= L[j][i] * x[j];
      x[i] = s / L[i][i];
    }
    return { ok: true, L, x, residual: relResidual(A, x, b) };
  }

  function jacobiSolve(A, b, tol = 1e-10, maxIter = 45) {
    const n = A.length;
    for (let i = 0; i < n; i++) {
      if (Math.abs(A[i][i]) < 1e-14) {
        return { ok: false, error: `Zero diagonal at A[${i}][${i}] — Jacobi cannot divide.`, residuals: [], x: [], iters: 0 };
      }
    }
    let x = new Array(n).fill(0);
    const residuals = [relResidual(A, x, b)];
    let converged = false;
    for (let k = 1; k <= maxIter; k++) {
      const next = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        let s = b[i];
        for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * x[j];
        next[i] = s / A[i][i];
      }
      x = next;
      const r = relResidual(A, x, b);
      residuals.push(r);
      if (!Number.isFinite(r) || r > 1e10) {
        return { ok: false, error: 'Diverged!', residuals, x, iters: k, converged: false };
      }
      if (r < tol) { converged = true; break; }
    }
    return { ok: converged, converged, error: converged ? null : 'Max iterations reached', residuals, x, iters: residuals.length - 1, residual: residuals[residuals.length - 1] };
  }

  function gaussSeidelSolve(A, b, tol = 1e-10, maxIter = 45) {
    const n = A.length;
    for (let i = 0; i < n; i++) {
      if (Math.abs(A[i][i]) < 1e-14) {
        return { ok: false, error: `Zero diagonal at A[${i}][${i}] — Gauss–Seidel cannot divide.`, residuals: [], x: [], iters: 0 };
      }
    }
    const x = new Array(n).fill(0);
    const residuals = [relResidual(A, x, b)];
    let converged = false;
    for (let k = 1; k <= maxIter; k++) {
      for (let i = 0; i < n; i++) {
        let s = b[i];
        for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * x[j];
        x[i] = s / A[i][i];
      }
      const r = relResidual(A, x, b);
      residuals.push(r);
      if (!Number.isFinite(r) || r > 1e10) {
        return { ok: false, error: 'Diverged!', residuals, x: x.slice(), iters: k, converged: false };
      }
      if (r < tol) { converged = true; break; }
    }
    return { ok: converged, converged, error: converged ? null : 'Max iterations reached', residuals, x: x.slice(), iters: residuals.length - 1, residual: residuals[residuals.length - 1] };
  }

  // --------------------------------------------------------------------------
  // 6. CONDITION NUMBER, CATASTROPHIC CANCELLATION & KAHAN SUMMATION
  // --------------------------------------------------------------------------
  const COND_PRESETS = {
    hilbert: { id: 'hilbert', name: '2×2 Hilbert', a: 1, b: 0.5, c: 0.5, d: 1 / 3, b1: 1.5, b2: 1.0, db1: 0.001, db2: -0.001 },
    nearsing: { id: 'nearsing', name: 'Near-Singular (κ ≈ 4000)', a: 1, b: 1, c: 1, d: 1.001, b1: 2, b2: 2.001, db1: 0, db2: 0.001 },
    well: { id: 'well', name: 'Well-Conditioned (κ ≈ 1.6)', a: 3, b: 1, c: 1, d: 2, b1: 4, b2: 3, db1: 0.001, db2: -0.001 }
  };

  function analyzeCond2x2(a, b, c, d, b1, b2, db1, db2) {
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-16) {
      return { singular: true, det: 0 };
    }
    const inv = [[d / det, -b / det], [-c / det, a / det]];
    const x1 = inv[0][0] * b1 + inv[0][1] * b2;
    const x2 = inv[1][0] * b1 + inv[1][1] * b2;
    const bp1 = b1 + db1, bp2 = b2 + db2;
    const xp1 = inv[0][0] * bp1 + inv[0][1] * bp2;
    const xp2 = inv[1][0] * bp1 + inv[1][1] * bp2;

    // Exact 2-norm singular values of 2x2 matrix A
    const t = a * a + b * b + c * c + d * d;
    const disc = Math.sqrt(Math.max(0, t * t - 4 * det * det));
    const sMax = Math.sqrt(0.5 * (t + disc));
    const sMin = Math.sqrt(Math.max(0, 0.5 * (t - disc)));
    const kappa2 = sMin > 0 ? sMax / sMin : Infinity;

    const normInfA = Math.max(Math.abs(a) + Math.abs(b), Math.abs(c) + Math.abs(d));
    const normInfInv = Math.max(Math.abs(inv[0][0]) + Math.abs(inv[0][1]), Math.abs(inv[1][0]) + Math.abs(inv[1][1]));
    const kappaInf = normInfA * normInfInv;

    const relB = Math.hypot(db1, db2) / (Math.hypot(b1, b2) || 1);
    const relX = Math.hypot(xp1 - x1, xp2 - x2) / (Math.hypot(x1, x2) || 1);
    const amp = relB > 0 ? relX / relB : 0;

    return {
      singular: false,
      det,
      inv,
      x: [x1, x2],
      xPert: [xp1, xp2],
      sMax, sMin,
      kappa2,
      kappaInf,
      relB, relX,
      amplification: amp,
      bound: kappa2 * relB,
      digitsLost: Math.max(0, Math.log10(kappa2))
    };
  }

  function cancellationSqrt(exponents) {
    const exps = exponents || [0, 2, 4, 6, 8, 10, 12, 14, 15, 16];
    return exps.map((e) => {
      const x = Math.pow(10, e);
      const naive = Math.sqrt(x + 1) - Math.sqrt(x);
      const stable = 1 / (Math.sqrt(x + 1) + Math.sqrt(x));
      const relErr = Math.abs(naive - stable) / (Math.abs(stable) || 1);
      return { exp: e, x, naive, stable, relErr };
    });
  }

  function cancellationQuadratic(b = 1e7, c = 1) {
    const disc = Math.sqrt(b * b - c);
    // For x^2 - 2bx + c = 0, smaller root is b - sqrt(b^2 - c)
    const rBig = b + disc;
    const rSmallNaive = b - disc;
    const rSmallStable = c / (b + disc);
    const exactSmall = rSmallStable;
    const relErrNaive = Math.abs(rSmallNaive - exactSmall) / Math.abs(exactSmall);
    return {
      b, c,
      bigRoot: rBig,
      naiveSmall: rSmallNaive,
      stableSmall: rSmallStable,
      relErrNaive,
      residualNaive: rSmallNaive * rSmallNaive - 2 * b * rSmallNaive + c,
      residualStable: rSmallStable * rSmallStable - 2 * b * rSmallStable + c
    };
  }

  function harmonicSumCompare(N = 200000) {
    // Compare float32 (Math.fround) forward vs backward against high-precision float64 reference
    let exact64 = 0;
    for (let k = N; k >= 1; k--) exact64 += 1 / k;

    let fwd32 = 0;
    for (let k = 1; k <= N; k++) fwd32 = Math.fround(fwd32 + Math.fround(1 / k));

    let bwd32 = 0;
    for (let k = N; k >= 1; k--) bwd32 = Math.fround(bwd32 + Math.fround(1 / k));

    return {
      N,
      exact64,
      fwd32,
      bwd32,
      errFwd: Math.abs(fwd32 - exact64),
      errBwd: Math.abs(bwd32 - exact64)
    };
  }

  function kahanSumDemo(base = 1e8, count = 10000, delta = 1e-3) {
    // Exact mathematical value: base + count * delta
    const exact = base + count * delta;
    let naive = base;
    for (let i = 0; i < count; i++) naive += delta;

    // Kahan compensated summation
    let kahan = base;
    let comp = 0;
    for (let i = 0; i < count; i++) {
      const y = delta - comp;
      const t = kahan + y;
      comp = (t - kahan) - y;
      kahan = t;
    }

    // Neumaier variant (handles |input| > |sum| too)
    let neum = base;
    let cn = 0;
    for (let i = 0; i < count; i++) {
      const t = neum + delta;
      cn += Math.abs(neum) >= Math.abs(delta) ? (neum - t) + delta : (delta - t) + neum;
      neum = t;
    }
    neum += cn;

    return {
      base, count, delta,
      exact,
      naive,
      kahan,
      neumaier: neum,
      errNaive: Math.abs(naive - exact),
      errKahan: Math.abs(kahan - exact),
      errNeumaier: Math.abs(neum - exact)
    };
  }

  // --------------------------------------------------------------------------
  // 7. SPARSE MATRIX FORMATS: Dense vs COO vs CSR vs CSC & SpMV
  // --------------------------------------------------------------------------
  const SPARSE_PRESETS = {
    banded: {
      id: 'banded',
      name: 'Tridiagonal Banded',
      M: [
        [4, -1, 0, 0, 0, 0],
        [-1, 4, -1, 0, 0, 0],
        [0, -1, 4, -1, 0, 0],
        [0, 0, -1, 4, -1, 0],
        [0, 0, 0, -1, 4, -1],
        [0, 0, 0, 0, -1, 4]
      ],
      x: [1, 2, 3, 4, 5, 6]
    },
    diagonal: {
      id: 'diagonal',
      name: 'Pure Diagonal',
      M: [
        [5, 0, 0, 0, 0, 0],
        [0, 3, 0, 0, 0, 0],
        [0, 0, 8, 0, 0, 0],
        [0, 0, 0, 2, 0, 0],
        [0, 0, 0, 0, 7, 0],
        [0, 0, 0, 0, 0, 4]
      ],
      x: [2, 1, 3, 4, 1, 2]
    },
    graph: {
      id: 'graph',
      name: 'Graph Adjacency (Directed)',
      M: [
        [0, 1, 0, 1, 0, 0],
        [0, 0, 1, 0, 0, 0],
        [1, 0, 0, 0, 1, 0],
        [0, 0, 1, 0, 0, 1],
        [0, 0, 0, 1, 0, 0],
        [0, 1, 0, 0, 0, 0]
      ],
      x: [1, 2, 1, 3, 2, 1]
    },
    random: {
      id: 'random',
      name: 'Random Sparse (~22%)',
      M: [
        [0, 3, 0, 0, 0, 2],
        [0, 0, 0, 4, 0, 0],
        [1, 0, 5, 0, 0, 0],
        [0, 0, 0, 0, 7, 0],
        [0, 2, 0, 0, 0, 0],
        [6, 0, 0, 0, 1, 0]
      ],
      x: [1, -1, 2, 3, 0, 4]
    }
  };

  function denseToCOO(M) {
    const rows = [], cols = [], values = [];
    for (let r = 0; r < M.length; r++) {
      for (let c = 0; c < M[r].length; c++) {
        if (M[r][c] !== 0) {
          rows.push(r);
          cols.push(c);
          values.push(M[r][c]);
        }
      }
    }
    return { rows, cols, values, nnz: values.length };
  }

  function denseToCSR(M) {
    const values = [], colIdx = [], rowPtr = [0];
    for (let r = 0; r < M.length; r++) {
      for (let c = 0; c < M[r].length; c++) {
        if (M[r][c] !== 0) {
          values.push(M[r][c]);
          colIdx.push(c);
        }
      }
      rowPtr.push(values.length);
    }
    return { values, colIdx, rowPtr, nnz: values.length };
  }

  function denseToCSC(M) {
    const m = M.length, n = M[0].length;
    const values = [], rowIdx = [], colPtr = [0];
    for (let c = 0; c < n; c++) {
      for (let r = 0; r < m; r++) {
        if (M[r][c] !== 0) {
          values.push(M[r][c]);
          rowIdx.push(r);
        }
      }
      colPtr.push(values.length);
    }
    return { values, rowIdx, colPtr, nnz: values.length };
  }

  function spmvDense(M, x) {
    return M.map((row) => row.reduce((acc, v, c) => acc + v * x[c], 0));
  }

  function spmvCOO(coo, x, nRows) {
    const y = new Array(nRows).fill(0);
    for (let k = 0; k < coo.values.length; k++) {
      y[coo.rows[k]] += coo.values[k] * x[coo.cols[k]];
    }
    return y;
  }

  function spmvCSR(csr, x) {
    const nRows = csr.rowPtr.length - 1;
    const y = new Array(nRows).fill(0);
    const trace = [];
    for (let r = 0; r < nRows; r++) {
      const start = csr.rowPtr[r];
      const end = csr.rowPtr[r + 1];
      let sum = 0;
      const terms = [];
      for (let k = start; k < end; k++) {
        const c = csr.colIdx[k];
        const v = csr.values[k];
        sum += v * x[c];
        terms.push(`${v}·x[${c}](${x[c]})`);
      }
      y[r] = sum;
      trace.push({ row: r, start, end, terms, value: sum });
    }
    return { y, trace };
  }

  function sparseMemoryStats(M) {
    const n = M.length;
    const total = n * n;
    let nnz = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (M[r][c] !== 0) nnz++;
    // Float64 values (8B) + Int32 indices (4B)
    const denseBytes = total * 8;
    const cooBytes = nnz * (8 + 4 + 4);
    const csrBytes = nnz * (8 + 4) + (n + 1) * 4;
    const cscBytes = nnz * (8 + 4) + (n + 1) * 4;
    const density = nnz / total;
    // Projected 10,000 × 10,000 matrix with SAME density
    const bigN = 10000;
    const bigNnz = Math.round(bigN * bigN * density);
    const bigDenseMB = (bigN * bigN * 8) / (1024 * 1024);
    const bigCsrMB = (bigNnz * 12 + (bigN + 1) * 4) / (1024 * 1024);
    return {
      n, total, nnz, density,
      denseBytes, cooBytes, csrBytes, cscBytes,
      csrSavingsPct: (1 - csrBytes / denseBytes) * 100,
      cooSavingsPct: (1 - cooBytes / denseBytes) * 100,
      bigDenseMB, bigCsrMB,
      bigSavingsPct: (1 - bigCsrMB / bigDenseMB) * 100
    };
  }

  // --------------------------------------------------------------------------
  // 8. FINITE DIFFERENCE DERIVATIVES & ERROR U-CURVE (incl. Complex-Step)
  // --------------------------------------------------------------------------
  const FD_PRESETS = {
    sin: {
      id: 'sin',
      name: 'sin(x) at x = 1.0',
      expr: 'sin(x)',
      x: 1.0,
      f: (x) => Math.sin(x),
      dfExact: (x) => Math.cos(x),
      // Im(sin(x + ih)) = cos(x)·sinh(h)
      fComplexIm: (x, h) => Math.cos(x) * Math.sinh(h),
      note: 'Textbook example! Central difference bottoms out near h ≈ 6e-6 (err ~1e-11), while Complex-Step hits ~1e-16 all the way down to h = 1e-16!'
    },
    exp: {
      id: 'exp',
      name: 'eˣ at x = 1.0',
      expr: 'eˣ',
      x: 1.0,
      f: (x) => Math.exp(x),
      dfExact: (x) => Math.exp(x),
      // Im(exp(x + ih)) = e^x · sin(h)
      fComplexIm: (x, h) => Math.exp(x) * Math.sin(h),
      note: 'Exponential function has all derivatives equal to eˣ — perfect testbed for truncation slopes.'
    },
    log: {
      id: 'log',
      name: 'ln(x) at x = 2.0',
      expr: 'ln(x)',
      x: 2.0,
      f: (x) => Math.log(x),
      dfExact: (x) => 1 / x,
      // Im(ln(x + ih)) = atan2(h, x)
      fComplexIm: (x, h) => Math.atan2(h, x),
      note: 'Logarithm shows exact O(h) vs O(h²) vs machine-precision complex-step!'
    },
    expCos: {
      id: 'expCos',
      name: 'eˣ / (sin³x + cos³x) at x = 0.5',
      expr: 'eˣ / (sin³x + cos³x)',
      x: 0.5,
      f: (x) => {
        const s = Math.sin(x), c = Math.cos(x);
        return Math.exp(x) / (s * s * s + c * c * c);
      },
      dfExact: (x) => {
        const s = Math.sin(x), c = Math.cos(x);
        const den = s * s * s + c * c * c;
        const dden = 3 * s * s * c - 3 * c * c * s;
        return Math.exp(x) * (den - dden) / (den * den);
      },
      fComplexIm: (x, h) => {
        // Exact complex arithmetic for e^z / (sin^3 z + cos^3 z)
        const cAdd = (a, b) => [a[0] + b[0], a[1] + b[1]];
        const cMul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
        const cDiv = (a, b) => {
          const d = b[0] * b[0] + b[1] * b[1];
          return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
        };
        const ex = Math.exp(x);
        const num = [ex * Math.cos(h), ex * Math.sin(h)];
        const sz = [Math.sin(x) * Math.cosh(h), Math.cos(x) * Math.sinh(h)];
        const cz = [Math.cos(x) * Math.cosh(h), -Math.sin(x) * Math.sinh(h)];
        const sz3 = cMul(cMul(sz, sz), sz);
        const cz3 = cMul(cMul(cz, cz), cz);
        return cDiv(num, cAdd(sz3, cz3))[1];
      },
      note: 'Famous Martins & Squire (2003) benchmark! Forward & central struggle around 1e-8/1e-10 while complex-step stays rock solid!'
    }
  };

  function computeFiniteDiffCurve(presetId, xOverride) {
    const p = FD_PRESETS[presetId] || FD_PRESETS.sin;
    const x = Number.isFinite(xOverride) ? xOverride : p.x;
    const exact = p.dfExact(x);
    const points = [];
    for (let k = 1; k <= 16; k++) {
      const h = Math.pow(10, -k);
      const fwd = (p.f(x + h) - p.f(x)) / h;
      const cen = (p.f(x + h) - p.f(x - h)) / (2 * h);
      const cpx = p.fComplexIm(x, h) / h;
      points.push({
        k, h,
        fwd, cen, cpx,
        errFwd: Math.abs(fwd - exact),
        errCen: Math.abs(cen - exact),
        errCpx: Math.abs(cpx - exact)
      });
    }
    const bestOf = (key) => points.reduce((best, pt) => (pt[key] < best[key] ? pt : best), points[0]);
    return {
      preset: p,
      x,
      exact,
      points,
      bestFwd: bestOf('errFwd'),
      bestCen: bestOf('errCen'),
      bestCpx: bestOf('errCpx'),
      optHForward: Math.sqrt(EPS),
      optHCentral: Math.cbrt(EPS)
    };
  }

  global.NumericEngines = {
    EPS,
    // Lab 1
    ROOT_PRESETS, runBisection, runNewton, runSecant, compareRoots,
    // Lab 2
    QUAD_PRESETS, gaussLegendreRule, riemannLeft, trapezoid, simpson13, gaussLegendreComposite, compareQuadrature, quadConvergence,
    // Lab 3
    ODE_PRESETS, solveODE,
    // Lab 4
    INTERP_PRESETS, equispacedNodes, chebyshevNodes, buildLagrange, naturalCubicSpline, analyzeInterp,
    // Lab 5
    LIN_PRESETS, matVec, vecNorm2, relResidual, isDiagDominant, luDecompose, solveLU, solveCholesky, jacobiSolve, gaussSeidelSolve,
    // Lab 6
    COND_PRESETS, analyzeCond2x2, cancellationSqrt, cancellationQuadratic, harmonicSumCompare, kahanSumDemo,
    // Lab 7
    SPARSE_PRESETS, denseToCOO, denseToCSR, denseToCSC, spmvDense, spmvCOO, spmvCSR, sparseMemoryStats,
    // Lab 8
    FD_PRESETS, computeFiniteDiffCurve
  };
})(typeof window !== 'undefined' ? window : globalThis);
