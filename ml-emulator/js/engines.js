/* ============================================================================
   AI & ML Studio — Pure Client-Side Mathematical Engines (window.MLEngines)
   Zero dependencies, 100% offline, numerically stable & exact implementations.
   ============================================================================ */
(function (global) {
  'use strict';

  /* ---------- Utilities ---------- */
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gaussian(rng) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  function sigmoid(z) {
    if (z >= 0) {
      const e = Math.exp(-z);
      return 1 / (1 + e);
    }
    const e = Math.exp(z);
    return e / (1 + e);
  }

  function softmax(arr) {
    let maxVal = -Infinity;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] > maxVal) maxVal = arr[i];
    }
    if (!Number.isFinite(maxVal)) {
      return arr.map(() => 0);
    }
    const exps = new Array(arr.length);
    let sum = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] === -Infinity) {
        exps[i] = 0;
      } else {
        const e = Math.exp(arr[i] - maxVal);
        exps[i] = e;
        sum += e;
      }
    }
    return exps.map(e => (sum > 0 ? e / sum : 0));
  }

  function solveLinearSystem(A, b) {
    const n = A.length;
    const M = A.map((row, i) => row.slice().concat([b[i]]));
    for (let col = 0; col < n; col++) {
      let pivot = col;
      let maxAbs = Math.abs(M[col][col]);
      for (let r = col + 1; r < n; r++) {
        const a = Math.abs(M[r][col]);
        if (a > maxAbs) { maxAbs = a; pivot = r; }
      }
      if (maxAbs < 1e-12) return null;
      if (pivot !== col) {
        const tmp = M[col]; M[col] = M[pivot]; M[pivot] = tmp;
      }
      const diag = M[col][col];
      for (let r = col + 1; r < n; r++) {
        const factor = M[r][col] / diag;
        for (let c = col; c <= n; c++) {
          M[r][c] -= factor * M[col][c];
        }
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let sum = M[r][n];
      for (let c = r + 1; c < n; c++) sum -= M[r][c] * x[c];
      x[r] = sum / M[r][r];
    }
    return x;
  }

  /* ==========================================================================
     1. GRADIENT DESCENT & LOSS LANDSCAPES
     ========================================================================== */
  const GD_FUNCTIONS = {
    quad1d: {
      id: 'quad1d', dim: 1, name: 'f(x) = x² (Convex Bowl)',
      formula: 'f(x) = x²', gradFormula: "f'(x) = 2x",
      xRange: [-5, 5], start: [-4.2], optimal: [0],
      f: (x) => x * x,
      df: (x) => 2 * x,
      defaultLr: 0.15,
      note: 'Strictly convex parabola. Converges cleanly for 0 < α < 1. At α = 1 it oscillates forever; for α > 1 it diverges exponentially!'
    },
    nonconvex1d: {
      id: 'nonconvex1d', dim: 1, name: 'f(x) = x⁴ − 3x² + x (Non-Convex)',
      formula: 'f(x) = x⁴ − 3x² + x', gradFormula: "f'(x) = 4x³ − 6x + 1",
      xRange: [-2.4, 2.4], start: [2.0], optimal: [-1.3008],
      f: (x) => x * x * x * x - 3 * x * x + x,
      df: (x) => 4 * x * x * x - 6 * x + 1,
      defaultLr: 0.04,
      note: 'Two local minima! Starting at x = +2.0 traps vanilla SGD near x ≈ +1.13 unless Momentum or a tuned LR pushes it over the barrier to the global minimum x ≈ −1.30.'
    },
    bowl2d: {
      id: 'bowl2d', dim: 2, name: 'f(x,y) = x² + 4y² (Elongated Bowl)',
      formula: 'f(x,y) = x² + 4y²', gradFormula: '∇f = [2x, 8y]',
      xRange: [-4.5, 4.5], yRange: [-3.5, 3.5], start: [-3.8, 2.6], optimal: [0, 0],
      f: (x, y) => x * x + 4 * y * y,
      df: (x, y) => [2 * x, 8 * y],
      defaultLr: 0.16,
      note: 'Condition number κ = 4. Vanilla SGD zig-zags vertically across the steep y-axis while creeping horizontally. Momentum, RMSProp & Adam dampen oscillations!'
    },
    rosenbrock2d: {
      id: 'rosenbrock2d', dim: 2, name: 'Rosenbrock Valley (Scaled)',
      formula: 'f(x,y) = (1−x)² + 10(y−x²)²', gradFormula: '∇f = [−2(1−x)−40x(y−x²), 20(y−x²)]',
      xRange: [-2.2, 2.2], yRange: [-1.0, 3.0], start: [-1.5, 2.0], optimal: [1, 1],
      f: (x, y) => (1 - x) * (1 - x) + 10 * (y - x * x) * (y - x * x),
      df: (x, y) => [-2 * (1 - x) - 40 * x * (y - x * x), 20 * (y - x * x)],
      defaultLr: 0.012,
      note: 'Classic curved banana-shaped valley with global minimum at (1, 1). Adaptive optimizers (RMSProp, Adam) navigate the narrow canyon far more smoothly than vanilla SGD.'
    }
  };

  function createGDRunner(fnId, lr, opts) {
    const fn = GD_FUNCTIONS[fnId] || GD_FUNCTIONS.bowl2d;
    const o = Object.assign({ beta1: 0.9, beta2: 0.999, eps: 1e-8 }, opts);
    const names = ['sgd', 'momentum', 'rmsprop', 'adam'];
    const runners = {};
    names.forEach(name => {
      const p = fn.start.slice();
      const loss = fn.dim === 1 ? fn.f(p[0]) : fn.f(p[0], p[1]);
      runners[name] = {
        name,
        pos: p,
        v: new Array(fn.dim).fill(0),
        s: new Array(fn.dim).fill(0),
        t: 0,
        loss,
        grad: fn.dim === 1 ? [fn.df(p[0])] : fn.df(p[0], p[1]),
        diverged: false,
        history: [{ pos: p.slice(), loss }]
      };
    });

    function stepOne(r) {
      if (r.diverged) return;
      const g = fn.dim === 1 ? [fn.df(r.pos[0])] : fn.df(r.pos[0], r.pos[1]);
      r.grad = g;
      r.t += 1;
      for (let i = 0; i < fn.dim; i++) {
        const gi = g[i];
        if (!Number.isFinite(gi) || Math.abs(gi) > 1e7) { r.diverged = true; return; }
        if (r.name === 'sgd') {
          r.pos[i] -= lr * gi;
        } else if (r.name === 'momentum') {
          r.v[i] = o.beta1 * r.v[i] + gi;
          r.pos[i] -= lr * r.v[i];
        } else if (r.name === 'rmsprop') {
          r.s[i] = 0.9 * r.s[i] + 0.1 * gi * gi;
          r.pos[i] -= lr * gi / (Math.sqrt(r.s[i]) + o.eps);
        } else if (r.name === 'adam') {
          r.v[i] = o.beta1 * r.v[i] + (1 - o.beta1) * gi;
          r.s[i] = o.beta2 * r.s[i] + (1 - o.beta2) * gi * gi;
          const mHat = r.v[i] / (1 - Math.pow(o.beta1, r.t));
          const vHat = r.s[i] / (1 - Math.pow(o.beta2, r.t));
          r.pos[i] -= lr * mHat / (Math.sqrt(vHat) + o.eps);
        }
        if (!Number.isFinite(r.pos[i]) || Math.abs(r.pos[i]) > 1e4) {
          r.diverged = true;
          r.pos[i] = clamp(r.pos[i] || 0, -50, 50);
        }
      }
      r.loss = fn.dim === 1 ? fn.f(r.pos[0]) : fn.f(r.pos[0], r.pos[1]);
      if (!Number.isFinite(r.loss) || r.loss > 1e7) r.diverged = true;
      r.history.push({ pos: r.pos.slice(), loss: r.loss });
      if (r.history.length > 400) r.history.shift();
    }

    return {
      fn,
      lr,
      runners,
      step() {
        names.forEach(n => stepOne(runners[n]));
        return runners;
      }
    };
  }

  /* ==========================================================================
     2. LINEAR & LOGISTIC REGRESSION
     ========================================================================== */
  function linearPresets(name) {
    if (name === 'outlier') {
      return [
        { x: -4.0, y: -3.1 }, { x: -3.0, y: -2.2 }, { x: -2.0, y: -1.4 },
        { x: -1.0, y: -0.6 }, { x: 0.0, y: 0.3 }, { x: 1.0, y: 1.1 },
        { x: 2.0, y: 1.9 }, { x: 3.0, y: 2.7 }, { x: 3.8, y: -3.4 }
      ];
    }
    if (name === 'noisy') {
      const rng = mulberry32(42);
      const pts = [];
      for (let i = 0; i < 18; i++) {
        const x = -4 + (8 * i) / 17;
        pts.push({ x: +x.toFixed(2), y: +(0.72 * x + 0.5 + gaussian(rng) * 1.15).toFixed(2) });
      }
      return pts;
    }
    return [
      { x: -3.8, y: -2.6 }, { x: -2.8, y: -1.7 }, { x: -1.9, y: -1.0 },
      { x: -0.9, y: -0.1 }, { x: 0.1, y: 0.7 }, { x: 1.2, y: 1.5 },
      { x: 2.1, y: 2.4 }, { x: 3.1, y: 3.1 }, { x: 4.0, y: 3.9 }
    ];
  }

  function fitOLS(points) {
    const n = points.length;
    if (n < 2) return { w: 0, b: 0, mse: 0, rmse: 0, r2: 0, valid: false };
    let sx = 0, sy = 0;
    for (const p of points) { sx += p.x; sy += p.y; }
    const mx = sx / n, my = sy / n;
    let num = 0, den = 0;
    for (const p of points) {
      const dx = p.x - mx;
      num += dx * (p.y - my);
      den += dx * dx;
    }
    const w = den > 1e-12 ? num / den : 0;
    const b = my - w * mx;
    const stats = evalLinear(points, w, b);
    return Object.assign({ w, b, valid: den > 1e-12 }, stats);
  }

  function evalLinear(points, w, b) {
    const n = points.length;
    if (!n) return { mse: 0, rmse: 0, r2: 0 };
    let my = 0;
    for (const p of points) my += p.y;
    my /= n;
    let ssRes = 0, ssTot = 0;
    for (const p of points) {
      const pred = w * p.x + b;
      const err = pred - p.y;
      ssRes += err * err;
      ssTot += (p.y - my) * (p.y - my);
    }
    const mse = ssRes / n;
    const rmse = Math.sqrt(mse);
    const r2 = ssTot > 1e-12 ? 1 - ssRes / ssTot : (ssRes < 1e-12 ? 1 : 0);
    return { mse, rmse, r2 };
  }

  function stepLinearGD(points, state, lr) {
    const n = points.length;
    if (!n) return state;
    let dw = 0, db = 0;
    for (const p of points) {
      const err = (state.w * p.x + state.b) - p.y;
      dw += (2 / n) * err * p.x;
      db += (2 / n) * err;
    }
    state.w -= lr * dw;
    state.b -= lr * db;
    state.step += 1;
    return Object.assign(state, evalLinear(points, state.w, state.b));
  }

  function logisticPresets(name) {
    if (name === 'xor') {
      return [
        { x: -2.2, y: -2.1, c: 0 }, { x: -1.6, y: -1.4, c: 0 }, { x: 2.0, y: 2.2, c: 0 }, { x: 1.5, y: 1.6, c: 0 },
        { x: -2.0, y: 2.1, c: 1 }, { x: -1.4, y: 1.6, c: 1 }, { x: 2.1, y: -1.8, c: 1 }, { x: 1.4, y: -1.5, c: 1 }
      ];
    }
    if (name === 'overlap') {
      const rng = mulberry32(99);
      const pts = [];
      for (let i = 0; i < 12; i++) {
        pts.push({ x: +(-1.3 + gaussian(rng) * 1.1).toFixed(2), y: +(-0.8 + gaussian(rng) * 1.1).toFixed(2), c: 0 });
        pts.push({ x: +(1.3 + gaussian(rng) * 1.1).toFixed(2), y: +(0.9 + gaussian(rng) * 1.1).toFixed(2), c: 1 });
      }
      return pts;
    }
    const rng = mulberry32(7);
    const pts = [];
    for (let i = 0; i < 12; i++) {
      pts.push({ x: +(-1.9 + gaussian(rng) * 0.75).toFixed(2), y: +(-1.1 + gaussian(rng) * 0.85).toFixed(2), c: 0 });
      pts.push({ x: +(1.9 + gaussian(rng) * 0.75).toFixed(2), y: +(1.1 + gaussian(rng) * 0.85).toFixed(2), c: 1 });
    }
    return pts;
  }

  function evalLogistic(points, w1, w2, b) {
    const n = points.length;
    if (!n) return { loss: 0, acc: 0 };
    let loss = 0, ok = 0;
    const eps = 1e-12;
    for (const p of points) {
      const prob = clamp(sigmoid(w1 * p.x + w2 * p.y + b), eps, 1 - eps);
      loss += -(p.c * Math.log(prob) + (1 - p.c) * Math.log(1 - prob));
      if ((prob >= 0.5 ? 1 : 0) === p.c) ok += 1;
    }
    return { loss: loss / n, acc: ok / n };
  }

  function stepLogisticGD(points, state, lr) {
    const n = points.length;
    if (!n) return state;
    let dw1 = 0, dw2 = 0, db = 0;
    for (const p of points) {
      const prob = sigmoid(state.w1 * p.x + state.w2 * p.y + state.b);
      const diff = prob - p.c;
      dw1 += diff * p.x;
      dw2 += diff * p.y;
      db += diff;
    }
    state.w1 -= lr * (dw1 / n);
    state.w2 -= lr * (dw2 / n);
    state.b -= lr * (db / n);
    state.step += 1;
    return Object.assign(state, evalLogistic(points, state.w1, state.w2, state.b));
  }

  /* ==========================================================================
     3. NEURAL NETWORK BACKPROP PLAYGROUND (2 -> H -> 1 MLP)
     ========================================================================== */
  function nnDataset(name) {
    const pts = [];
    if (name === 'xor') {
      const rng = mulberry32(1337);
      const corners = [
        [-1, -1, 0], [1, 1, 0], [-1, 1, 1], [1, -1, 1]
      ];
      corners.forEach(([cx, cy, label]) => {
        for (let i = 0; i < 16; i++) {
          pts.push({
            x: cx * 0.62 + gaussian(rng) * 0.16,
            y: cy * 0.62 + gaussian(rng) * 0.16,
            label
          });
        }
      });
      return pts;
    }
    if (name === 'circle') {
      const rng = mulberry32(2025);
      for (let i = 0; i < 40; i++) {
        const a = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * 0.44;
        pts.push({ x: r * Math.cos(a), y: r * Math.sin(a), label: 1 });
      }
      for (let i = 0; i < 44; i++) {
        const a = rng() * Math.PI * 2;
        const r = 0.72 + rng() * 0.25;
        pts.push({ x: r * Math.cos(a), y: r * Math.sin(a), label: 0 });
      }
      return pts;
    }
    if (name === 'spiral') {
      const n = 42;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const r = 0.1 + t * 0.85;
        const a1 = t * Math.PI * 2.1;
        pts.push({ x: r * Math.cos(a1), y: r * Math.sin(a1), label: 1 });
        pts.push({ x: r * Math.cos(a1 + Math.PI), y: r * Math.sin(a1 + Math.PI), label: 0 });
      }
      return pts;
    }
    if (name === 'and') {
      const rng = mulberry32(11);
      [[-0.6, -0.6, 0], [-0.6, 0.6, 0], [0.6, -0.6, 0], [0.6, 0.6, 1]].forEach(([cx, cy, label]) => {
        for (let i = 0; i < 14; i++) pts.push({ x: cx + gaussian(rng) * 0.15, y: cy + gaussian(rng) * 0.15, label });
      });
      return pts;
    }
    // or
    const rng = mulberry32(22);
    [[-0.6, -0.6, 0], [-0.6, 0.6, 1], [0.6, -0.6, 1], [0.6, 0.6, 1]].forEach(([cx, cy, label]) => {
      for (let i = 0; i < 14; i++) pts.push({ x: cx + gaussian(rng) * 0.15, y: cy + gaussian(rng) * 0.15, label });
    });
    return pts;
  }

  function actFn(name, z) {
    if (name === 'relu') return z > 0 ? z : 0;
    if (name === 'tanh') return Math.tanh(z);
    return sigmoid(z);
  }
  function actDeriv(name, z, a) {
    if (name === 'relu') return z > 0 ? 1 : 0;
    if (name === 'tanh') return 1 - a * a;
    return a * (1 - a);
  }

  function createMLP(hiddenSize, activation, seed) {
    const H = clamp(hiddenSize | 0, 2, 6);
    const rng = mulberry32(seed || 77);
    const scale1 = activation === 'relu' ? Math.sqrt(2 / 2) * 0.9 : Math.sqrt(1 / 2) * 1.4;
    const scale2 = Math.sqrt(1 / H) * 1.3;
    const W1 = Array.from({ length: H }, () => [gaussian(rng) * scale1, gaussian(rng) * scale1]);
    const b1 = Array.from({ length: H }, () => activation === 'relu' ? 0.15 : gaussian(rng) * 0.2);
    const W2 = Array.from({ length: H }, () => gaussian(rng) * scale2);
    const b2 = 0;

    return {
      hiddenSize: H,
      activation,
      W1, b1, W2, b2,
      epoch: 0,
      lossHistory: [],
      // Adam buffers for crisp fast convergence in interactive browser playground
      t: 0,
      mW1: W1.map(r => [0, 0]), vW1: W1.map(r => [0, 0]),
      mb1: new Array(H).fill(0), vb1: new Array(H).fill(0),
      mW2: new Array(H).fill(0), vW2: new Array(H).fill(0),
      mb2: 0, vb2: 0
    };
  }

  function mlpForward(net, x, y) {
    const H = net.hiddenSize;
    const z1 = new Array(H);
    const a1 = new Array(H);
    for (let j = 0; j < H; j++) {
      z1[j] = net.W1[j][0] * x + net.W1[j][1] * y + net.b1[j];
      a1[j] = actFn(net.activation, z1[j]);
    }
    let z2 = net.b2;
    for (let j = 0; j < H; j++) z2 += net.W2[j] * a1[j];
    const out = sigmoid(z2);
    return { z1, a1, z2, out };
  }

  function mlpEvaluate(net, data) {
    if (!data.length) return { loss: 0, acc: 0 };
    const eps = 1e-12;
    let loss = 0, correct = 0;
    for (const d of data) {
      const p = clamp(mlpForward(net, d.x, d.y).out, eps, 1 - eps);
      loss += -(d.label * Math.log(p) + (1 - d.label) * Math.log(1 - p));
      if ((p >= 0.5 ? 1 : 0) === d.label) correct += 1;
    }
    return { loss: loss / data.length, acc: correct / data.length };
  }

  function mlpTrainEpoch(net, data, lr, l2) {
    const H = net.hiddenSize;
    const n = data.length;
    if (!n) return { loss: 0, acc: 0 };
    const reg = l2 || 0;
    const dW1 = Array.from({ length: H }, () => [0, 0]);
    const db1 = new Array(H).fill(0);
    const dW2 = new Array(H).fill(0);
    let db2 = 0;

    for (const d of data) {
      const fwd = mlpForward(net, d.x, d.y);
      // BCE + sigmoid exact gradient: dL/dz2 = out - y
      const dz2 = fwd.out - d.label;
      db2 += dz2;
      for (let j = 0; j < H; j++) {
        dW2[j] += dz2 * fwd.a1[j];
        const da1 = dz2 * net.W2[j];
        const dz1 = da1 * actDeriv(net.activation, fwd.z1[j], fwd.a1[j]);
        dW1[j][0] += dz1 * d.x;
        dW1[j][1] += dz1 * d.y;
        db1[j] += dz1;
      }
    }

    const b1 = 0.9, b2 = 0.999, eps = 1e-8;
    net.t += 1;
    const c1 = 1 - Math.pow(b1, net.t);
    const c2 = 1 - Math.pow(b2, net.t);

    function adamUpdate(val, g, m, v) {
      const nm = b1 * m + (1 - b1) * g;
      const nv = b2 * v + (1 - b2) * g * g;
      const step = lr * (nm / c1) / (Math.sqrt(nv / c2) + eps);
      return [val - step, nm, nv];
    }

    for (let j = 0; j < H; j++) {
      for (let k = 0; k < 2; k++) {
        const g = dW1[j][k] / n + reg * net.W1[j][k];
        const [nv, nm, ns] = adamUpdate(net.W1[j][k], g, net.mW1[j][k], net.vW1[j][k]);
        net.W1[j][k] = nv; net.mW1[j][k] = nm; net.vW1[j][k] = ns;
      }
      {
        const g = db1[j] / n;
        const [nv, nm, ns] = adamUpdate(net.b1[j], g, net.mb1[j], net.vb1[j]);
        net.b1[j] = nv; net.mb1[j] = nm; net.vb1[j] = ns;
      }
      {
        const g = dW2[j] / n + reg * net.W2[j];
        const [nv, nm, ns] = adamUpdate(net.W2[j], g, net.mW2[j], net.vW2[j]);
        net.W2[j] = nv; net.mW2[j] = nm; net.vW2[j] = ns;
      }
    }
    {
      const g = db2 / n;
      const [nv, nm, ns] = adamUpdate(net.b2, g, net.mb2, net.vb2);
      net.b2 = nv; net.mb2 = nm; net.vb2 = ns;
    }

    net.epoch += 1;
    const stats = mlpEvaluate(net, data);
    net.lossHistory.push(stats.loss);
    if (net.lossHistory.length > 350) net.lossHistory.shift();
    return stats;
  }

  /* ==========================================================================
     4. CLASSIFICATION: KNN, K-MEANS & DECISION TREE (CART)
     ========================================================================== */
  function clsPreset(name) {
    const rng = mulberry32(name === 'blobs' ? 314 : 271);
    const pts = [];
    if (name === 'moons') {
      for (let i = 0; i < 16; i++) {
        const a = (i / 15) * Math.PI;
        pts.push({ x: Math.cos(a) - 0.35 + gaussian(rng) * 0.08, y: Math.sin(a) - 0.15 + gaussian(rng) * 0.08, c: 0 });
        pts.push({ x: 0.35 - Math.cos(a) + gaussian(rng) * 0.08, y: 0.15 - Math.sin(a) + gaussian(rng) * 0.08, c: 1 });
      }
      return pts;
    }
    const centers = [[-0.95, 0.75, 0], [0.95, 0.85, 1], [0.05, -0.9, 2]];
    centers.forEach(([cx, cy, c]) => {
      for (let i = 0; i < 11; i++) {
        pts.push({ x: cx + gaussian(rng) * 0.36, y: cy + gaussian(rng) * 0.36, c });
      }
    });
    return pts;
  }

  function dist2D(a, b, metric) {
    const dx = a.x - b.x, dy = a.y - b.y;
    return metric === 'manhattan' ? Math.abs(dx) + Math.abs(dy) : Math.hypot(dx, dy);
  }

  function knnPredict(points, x, y, k, metric) {
    if (!points.length) return { label: 0, neighbors: [], votes: {} };
    const kk = Math.max(1, Math.min(k | 0, points.length));
    const q = { x, y };
    const sorted = points.map((p, idx) => ({ idx, p, d: dist2D(q, p, metric) }))
      .sort((a, b) => a.d - b.d).slice(0, kk);
    const votes = {};
    sorted.forEach(s => { votes[s.p.c] = (votes[s.p.c] || 0) + 1; });
    let bestLabel = sorted[0].p.c, bestVote = -1;
    Object.keys(votes).forEach(lbl => {
      if (votes[lbl] > bestVote) { bestVote = votes[lbl]; bestLabel = Number(lbl); }
    });
    return { label: bestLabel, neighbors: sorted, votes };
  }

  function initKMeans(points, k, seed) {
    const kk = clamp(k | 0, 2, 5);
    const rng = mulberry32(seed || 101);
    const centroids = [];
    const used = new Set();
    for (let i = 0; i < kk && i < points.length; i++) {
      let idx = Math.floor(rng() * points.length);
      let tries = 0;
      while (used.has(idx) && tries < 40) { idx = Math.floor(rng() * points.length); tries++; }
      used.add(idx);
      centroids.push({ x: points[idx].x, y: points[idx].y });
    }
    return { k: kk, centroids, assignments: points.map(() => -1), step: 0, phase: 'assign', inertia: 0, converged: false };
  }

  function kMeansAssign(points, state) {
    let changed = false;
    let inertia = 0;
    const next = points.map((p, i) => {
      let best = 0, bestD2 = Infinity;
      state.centroids.forEach((c, ci) => {
        const d2 = (p.x - c.x) * (p.x - c.x) + (p.y - c.y) * (p.y - c.y);
        if (d2 < bestD2) { bestD2 = d2; best = ci; }
      });
      inertia += bestD2;
      if (best !== state.assignments[i]) changed = true;
      return best;
    });
    state.assignments = next;
    state.inertia = inertia;
    state.phase = 'update';
    state.converged = state.step > 0 && !changed;
    return state;
  }

  function kMeansUpdate(points, state) {
    state.centroids = state.centroids.map((c, ci) => {
      let sx = 0, sy = 0, cnt = 0;
      points.forEach((p, i) => {
        if (state.assignments[i] === ci) { sx += p.x; sy += p.y; cnt++; }
      });
      return cnt ? { x: sx / cnt, y: sy / cnt } : { x: c.x, y: c.y };
    });
    let inertia = 0;
    points.forEach((p, i) => {
      const c = state.centroids[state.assignments[i]] || state.centroids[0];
      if (c) inertia += (p.x - c.x) * (p.x - c.x) + (p.y - c.y) * (p.y - c.y);
    });
    state.inertia = inertia;
    state.step += 1;
    state.phase = 'assign';
    return state;
  }

  function kMeansElbow(points, maxK) {
    const out = [];
    for (let k = 1; k <= Math.min(maxK || 6, points.length); k++) {
      let bestInertia = Infinity;
      for (let trial = 0; trial < 3; trial++) {
        const st = initKMeans(points, k, 50 + trial * 17 + k * 7);
        for (let iter = 0; iter < 15; iter++) {
          kMeansAssign(points, st);
          if (st.converged) break;
          kMeansUpdate(points, st);
        }
        if (st.inertia < bestInertia) bestInertia = st.inertia;
      }
      out.push({ k, inertia: bestInertia });
    }
    return out;
  }

  function giniImpurity(labels) {
    const n = labels.length;
    if (!n) return 0;
    const counts = {};
    for (const l of labels) counts[l] = (counts[l] || 0) + 1;
    let sumSq = 0;
    Object.keys(counts).forEach(k => { const p = counts[k] / n; sumSq += p * p; });
    return 1 - sumSq;
  }

  function entropy(labels) {
    const n = labels.length;
    if (!n) return 0;
    const counts = {};
    for (const l of labels) counts[l] = (counts[l] || 0) + 1;
    let h = 0;
    Object.keys(counts).forEach(k => {
      const p = counts[k] / n;
      if (p > 0) h -= p * Math.log2(p);
    });
    return h;
  }

  function majorityLabel(points) {
    const counts = {};
    points.forEach(p => { counts[p.c] = (counts[p.c] || 0) + 1; });
    let best = 0, bestN = -1;
    Object.keys(counts).forEach(k => {
      if (counts[k] > bestN) { bestN = counts[k]; best = Number(k); }
    });
    return best;
  }

  function buildDecisionTree(points, maxDepth, criterion) {
    const impFn = criterion === 'entropy' ? entropy : giniImpurity;
    function splitNode(pts, depth) {
      const labels = pts.map(p => p.c);
      const impurity = impFn(labels);
      const counts = {};
      labels.forEach(l => { counts[l] = (counts[l] || 0) + 1; });
      if (pts.length <= 2 || depth >= maxDepth || impurity < 1e-9) {
        return { leaf: true, prediction: majorityLabel(pts), n: pts.length, impurity, counts };
      }
      let best = { gain: 0, feature: null, threshold: 0, left: [], right: [] };
      ['x', 'y'].forEach(feat => {
        const vals = Array.from(new Set(pts.map(p => p[feat]))).sort((a, b) => a - b);
        for (let i = 0; i < vals.length - 1; i++) {
          const thr = (vals[i] + vals[i + 1]) / 2;
          const left = pts.filter(p => p[feat] <= thr);
          const right = pts.filter(p => p[feat] > thr);
          if (!left.length || !right.length) continue;
          const weighted = (left.length * impFn(left.map(p => p.c)) + right.length * impFn(right.map(p => p.c))) / pts.length;
          const gain = impurity - weighted;
          if (gain > best.gain + 1e-12) {
            best = { gain, feature: feat, threshold: thr, left, right };
          }
        }
      });
      if (!best.feature) {
        return { leaf: true, prediction: majorityLabel(pts), n: pts.length, impurity, counts };
      }
      return {
        leaf: false,
        feature: best.feature,
        threshold: best.threshold,
        gain: best.gain,
        impurity,
        n: pts.length,
        counts,
        left: splitNode(best.left, depth + 1),
        right: splitNode(best.right, depth + 1)
      };
    }
    return splitNode(points, 0);
  }

  function predictTree(node, x, y) {
    let cur = node;
    while (cur && !cur.leaf) {
      cur = (cur.feature === 'x' ? x : y) <= cur.threshold ? cur.left : cur.right;
    }
    return cur ? cur.prediction : 0;
  }

  /* ==========================================================================
     5. EVALUATION METRICS, ROC/AUC & PR CURVE
     ========================================================================== */
  function confusionMetrics(tp, fp, fn, tn) {
    const TP = Math.max(0, Number(tp) || 0);
    const FP = Math.max(0, Number(fp) || 0);
    const FN = Math.max(0, Number(fn) || 0);
    const TN = Math.max(0, Number(tn) || 0);
    const total = TP + FP + FN + TN;
    const accuracy = total ? (TP + TN) / total : 0;
    const precision = (TP + FP) ? TP / (TP + FP) : 0;
    const recall = (TP + FN) ? TP / (TP + FN) : 0;
    const f1 = (precision + recall) ? (2 * precision * recall) / (precision + recall) : 0;
    const specificity = (TN + FP) ? TN / (TN + FP) : 0;
    const fpr = (FP + TN) ? FP / (FP + TN) : 0;
    const npv = (TN + FN) ? TN / (TN + FN) : 0;
    const denom = Math.sqrt((TP + FP) * (TP + FN) * (TN + FP) * (TN + FN));
    const mcc = denom > 0 ? (TP * TN - FP * FN) / denom : 0;
    return { tp: TP, fp: FP, fn: FN, tn: TN, total, accuracy, precision, recall, f1, specificity, fpr, npv, mcc };
  }

  function generateScoreDataset(preset) {
    const rng = mulberry32(preset === 'fraud' ? 991 : preset === 'noisy' ? 505 : 202);
    let nPos = 100, nNeg = 100, muPos = 0.68, muNeg = 0.32, sd = 0.17;
    if (preset === 'fraud') { nPos = 10; nNeg = 990; muPos = 0.72; muNeg = 0.24; sd = 0.18; }
    if (preset === 'noisy') { nPos = 120; nNeg = 120; muPos = 0.57; muNeg = 0.43; sd = 0.22; }
    if (preset === 'strong') { nPos = 120; nNeg = 120; muPos = 0.78; muNeg = 0.22; sd = 0.14; }
    const samples = [];
    for (let i = 0; i < nPos; i++) samples.push({ label: 1, score: clamp(muPos + gaussian(rng) * sd, 0.001, 0.999) });
    for (let i = 0; i < nNeg; i++) samples.push({ label: 0, score: clamp(muNeg + gaussian(rng) * sd, 0.001, 0.999) });
    return samples;
  }

  function confusionAtThreshold(samples, threshold) {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    for (const s of samples) {
      const pred = s.score >= threshold ? 1 : 0;
      if (pred === 1 && s.label === 1) tp++;
      else if (pred === 1 && s.label === 0) fp++;
      else if (pred === 0 && s.label === 1) fn++;
      else tn++;
    }
    return confusionMetrics(tp, fp, fn, tn);
  }

  function computeROCandPR(samples) {
    const thresholds = [];
    for (let i = 101; i >= -1; i--) thresholds.push(i / 100);
    const roc = [];
    const pr = [];
    for (const thr of thresholds) {
      const m = confusionAtThreshold(samples, thr);
      roc.push({ thr, fpr: m.fpr, tpr: m.recall });
      if (m.tp + m.fp > 0) pr.push({ thr, recall: m.recall, precision: m.precision });
    }
    // Sort ROC by FPR ascending (then TPR ascending) for trapezoidal AUC
    roc.sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);
    let auc = 0;
    for (let i = 1; i < roc.length; i++) {
      auc += (roc[i].fpr - roc[i - 1].fpr) * (roc[i].tpr + roc[i - 1].tpr) * 0.5;
    }
    pr.sort((a, b) => a.recall - b.recall || b.precision - a.precision);
    let prAuc = 0;
    for (let i = 1; i < pr.length; i++) {
      prAuc += (pr[i].recall - pr[i - 1].recall) * (pr[i].precision + pr[i - 1].precision) * 0.5;
    }
    return { roc, auc, pr, prAuc };
  }

  /* ==========================================================================
     6. BIAS–VARIANCE, POLYNOMIAL RIDGE REGRESSION & U-CURVE
     ========================================================================== */
  function polyDataset(noise, seed) {
    const rng = mulberry32(seed || 123);
    const trueFn = (x) => Math.sin(Math.PI * x) * 0.85 + 0.15 * x;
    const train = [], val = [];
    for (let i = 0; i < 14; i++) {
      const x = -0.95 + (1.9 * i) / 13 + (rng() - 0.5) * 0.04;
      train.push({ x, y: trueFn(x) + gaussian(rng) * noise });
    }
    for (let i = 0; i < 20; i++) {
      const x = -0.92 + (1.84 * i) / 19;
      val.push({ x, y: trueFn(x) + gaussian(rng) * noise });
    }
    return { train, val, trueFn };
  }

  function polyFeatures(x, deg) {
    const row = new Array(deg + 1);
    let p = 1;
    for (let d = 0; d <= deg; d++) { row[d] = p; p *= x; }
    return row;
  }

  function fitPolyRidge(points, degree, lambda) {
    const d = clamp(degree | 0, 1, 11);
    const m = d + 1;
    const X = points.map(pt => polyFeatures(pt.x, d));
    const XtX = Array.from({ length: m }, () => new Array(m).fill(0));
    const Xty = new Array(m).fill(0);
    for (let i = 0; i < points.length; i++) {
      const xi = X[i];
      const yi = points[i].y;
      for (let r = 0; r < m; r++) {
        Xty[r] += xi[r] * yi;
        for (let c = 0; c < m; c++) XtX[r][c] += xi[r] * xi[c];
      }
    }
    // Add tiny jitter on all for stability, lambda on non-intercept weights
    for (let r = 0; r < m; r++) {
      XtX[r][r] += r === 0 ? 1e-10 : Math.max(1e-10, lambda);
    }
    const w = solveLinearSystem(XtX, Xty) || new Array(m).fill(0);
    return w;
  }

  function evalPoly(w, x) {
    let sum = 0, p = 1;
    for (let i = 0; i < w.length; i++) { sum += w[i] * p; p *= x; }
    return sum;
  }

  function polyMSE(w, points) {
    if (!points.length) return 0;
    let s = 0;
    for (const pt of points) {
      const e = evalPoly(w, pt.x) - pt.y;
      s += e * e;
    }
    return s / points.length;
  }

  function polyBiasVarianceCurve(train, val, lambda) {
    const curve = [];
    for (let d = 1; d <= 11; d++) {
      const w = fitPolyRidge(train, d, lambda);
      curve.push({
        degree: d,
        trainMse: polyMSE(w, train),
        valMse: polyMSE(w, val),
        norm: Math.sqrt(w.slice(1).reduce((a, b) => a + b * b, 0))
      });
    }
    return curve;
  }

  /* ==========================================================================
     7. TOKENIZATION, EMBEDDINGS & COSINE SIMILARITY
     ========================================================================== */
  const SUBWORD_VOCAB = {
    'the': 101, 'a': 102, 'an': 103, 'is': 104, 'are': 105, 'of': 106, 'to': 107, 'in': 108,
    'and': 109, 'for': 110, 'on': 111, 'with': 112, 'that': 113, 'this': 114, 'from': 115,
    'model': 210, 'models': 211, 'neural': 220, 'net': 221, 'work': 222, 'network': 223,
    'learn': 230, 'learning': 231, 'deep': 232, 'token': 240, 'ize': 241, 'izer': 242,
    'embed': 250, 'ding': 251, 'ings': 252, 'transform': 260, 'er': 261, 'ers': 262,
    'atten': 270, 'tion': 271, 'grad': 280, 'ient': 281, 'desc': 282, 'ent': 283,
    'back': 290, 'prop': 291, 'agation': 292, 'vector': 301, 'space': 302, 'cosine': 303,
    'king': 401, 'queen': 402, 'man': 403, 'woman': 404, 'prince': 405, 'princess': 406,
    'cat': 420, 'dog': 421, 'kitten': 422, 'puppy': 423, 'ai': 501, 'ml': 502, 'llm': 503,
    'gpu': 504, 'pre': 601, 'un': 602, 're': 603, 'sub': 604, 'ing': 605, 'ed': 606,
    's': 607, 'ly': 608, 'ness': 609, 'able': 610, 'ment': 611, 'al': 612, 'ic': 613,
    ' ': 1, '.': 2, ',': 3, '!': 4, '?': 5, '-': 6, ':': 7, "'": 8, '(': 9, ')': 10
  };

  function stableHashId(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 1000 + (Math.abs(h) % 49000);
  }

  function tokenizeBPE(text) {
    if (!text) return [];
    const pieces = text.match(/ ?[A-Za-z]+|\d+|[^\sA-Za-z\d]|\s+/g) || [];
    const tokens = [];
    const subKeys = Object.keys(SUBWORD_VOCAB).filter(k => k.length > 1).sort((a, b) => b.length - a.length);
    for (const piece of pieces) {
      const hasLeadSpace = piece.startsWith(' ') && piece.trim().length > 0;
      const core = hasLeadSpace ? piece.slice(1) : piece;
      const lower = core.toLowerCase();
      if (/^\s+$/.test(piece)) continue;
      if (SUBWORD_VOCAB[lower] && core.length <= 12) {
        tokens.push({ text: piece, id: SUBWORD_VOCAB[lower], kind: 'vocab' });
        continue;
      }
      if (/^\d+$/.test(core)) {
        for (let i = 0; i < core.length; i += 3) {
          const chunk = (i === 0 && hasLeadSpace ? ' ' : '') + core.slice(i, i + 3);
          tokens.push({ text: chunk, id: 700 + Number(core.slice(i, i + 3)), kind: 'num' });
        }
        continue;
      }
      // Greedy longest subword split (BPE-like visualization)
      let pos = 0, first = true;
      while (pos < lower.length) {
        let matched = null;
        for (const k of subKeys) {
          if (lower.startsWith(k, pos)) { matched = k; break; }
        }
        if (matched) {
          const raw = core.slice(pos, pos + matched.length);
          tokens.push({
            text: (first && hasLeadSpace ? ' ' : '') + raw,
            id: SUBWORD_VOCAB[matched],
            kind: 'subword'
          });
          pos += matched.length;
        } else {
          const chunk = core.slice(pos, Math.min(lower.length, pos + 4));
          tokens.push({
            text: (first && hasLeadSpace ? ' ' : '') + chunk,
            id: stableHashId(chunk.toLowerCase()),
            kind: 'fallback'
          });
          pos += chunk.length;
        }
        first = false;
      }
    }
    return tokens;
  }

  // Interpretable 10D semantic embeddings:
  // [Royalty, Male, Female, Youth, Tech, Science, Animal, Emotion, Food, Nature]
  const EMBED_DIMS = ['Royalty', 'Male', 'Female', 'Youth', 'Tech', 'Science', 'Animal', 'Emotion', 'Food', 'Nature'];
  const CONCEPT_VECTORS = {
    king:        { v: [0.95, 0.90, 0.00, 0.15, 0.02, 0.05, 0.00, 0.15, 0.00, 0.00], group: 'Royalty' },
    queen:       { v: [0.95, 0.00, 0.90, 0.15, 0.02, 0.05, 0.00, 0.20, 0.00, 0.00], group: 'Royalty' },
    prince:      { v: [0.85, 0.85, 0.00, 0.85, 0.00, 0.05, 0.00, 0.20, 0.00, 0.00], group: 'Royalty' },
    princess:    { v: [0.85, 0.00, 0.85, 0.85, 0.00, 0.05, 0.00, 0.25, 0.00, 0.00], group: 'Royalty' },
    man:         { v: [0.05, 0.95, 0.00, 0.20, 0.05, 0.05, 0.00, 0.15, 0.00, 0.00], group: 'People' },
    woman:       { v: [0.05, 0.00, 0.95, 0.20, 0.05, 0.05, 0.00, 0.20, 0.00, 0.00], group: 'People' },
    boy:         { v: [0.02, 0.85, 0.00, 0.92, 0.05, 0.05, 0.00, 0.25, 0.00, 0.00], group: 'People' },
    girl:        { v: [0.02, 0.00, 0.85, 0.92, 0.05, 0.05, 0.00, 0.30, 0.00, 0.00], group: 'People' },
    cat:         { v: [0.05, 0.05, 0.05, 0.30, 0.00, 0.05, 0.96, 0.35, 0.00, 0.20], group: 'Animals' },
    dog:         { v: [0.02, 0.10, 0.05, 0.30, 0.00, 0.05, 0.95, 0.45, 0.00, 0.22], group: 'Animals' },
    kitten:      { v: [0.02, 0.05, 0.05, 0.90, 0.00, 0.05, 0.92, 0.50, 0.00, 0.18], group: 'Animals' },
    puppy:       { v: [0.02, 0.08, 0.05, 0.90, 0.00, 0.05, 0.92, 0.55, 0.00, 0.18], group: 'Animals' },
    lion:        { v: [0.55, 0.40, 0.05, 0.15, 0.00, 0.05, 0.92, 0.25, 0.00, 0.65], group: 'Animals' },
    wolf:        { v: [0.10, 0.25, 0.05, 0.20, 0.00, 0.08, 0.93, 0.20, 0.00, 0.72], group: 'Animals' },
    neural:      { v: [0.00, 0.00, 0.00, 0.10, 0.94, 0.88, 0.05, 0.02, 0.00, 0.00], group: 'AI/Tech' },
    transformer: { v: [0.00, 0.00, 0.00, 0.08, 0.98, 0.85, 0.00, 0.00, 0.00, 0.00], group: 'AI/Tech' },
    algorithm:   { v: [0.00, 0.00, 0.00, 0.05, 0.88, 0.95, 0.00, 0.00, 0.00, 0.00], group: 'AI/Tech' },
    gpu:         { v: [0.00, 0.00, 0.00, 0.05, 0.98, 0.62, 0.00, 0.00, 0.00, 0.00], group: 'AI/Tech' },
    matrix:      { v: [0.00, 0.00, 0.00, 0.05, 0.68, 0.96, 0.00, 0.00, 0.00, 0.00], group: 'AI/Tech' },
    python:      { v: [0.00, 0.00, 0.00, 0.12, 0.92, 0.65, 0.22, 0.00, 0.00, 0.05], group: 'AI/Tech' },
    joy:         { v: [0.10, 0.02, 0.05, 0.40, 0.00, 0.00, 0.10, 0.96, 0.05, 0.10], group: 'Emotion' },
    love:        { v: [0.12, 0.02, 0.08, 0.25, 0.00, 0.00, 0.12, 0.98, 0.02, 0.08], group: 'Emotion' },
    sad:         { v: [0.02, 0.05, 0.05, 0.18, 0.00, 0.00, 0.05, 0.82, 0.00, 0.12], group: 'Emotion' },
    apple:       { v: [0.00, 0.00, 0.00, 0.10, 0.08, 0.05, 0.00, 0.12, 0.96, 0.55], group: 'Food/Nature' },
    banana:      { v: [0.00, 0.00, 0.00, 0.10, 0.00, 0.02, 0.05, 0.10, 0.95, 0.50], group: 'Food/Nature' },
    coffee:      { v: [0.00, 0.02, 0.02, 0.05, 0.18, 0.08, 0.00, 0.35, 0.92, 0.22], group: 'Food/Nature' },
    forest:      { v: [0.02, 0.00, 0.00, 0.08, 0.00, 0.18, 0.55, 0.22, 0.12, 0.98], group: 'Food/Nature' },
    river:       { v: [0.00, 0.00, 0.00, 0.05, 0.00, 0.15, 0.18, 0.25, 0.08, 0.96], group: 'Food/Nature' }
  };

  const EMBED_MIXER_PRESETS = {
    royal_youth: [0.90, 0.00, 0.85, 0.88, 0.00, 0.00, 0.00, 0.25, 0.00, 0.00],
    ai_research: [0.00, 0.00, 0.00, 0.05, 0.96, 0.92, 0.00, 0.00, 0.00, 0.00],
    cute_pet:    [0.00, 0.05, 0.05, 0.92, 0.00, 0.00, 0.95, 0.55, 0.00, 0.20],
    cafe:        [0.00, 0.00, 0.00, 0.05, 0.10, 0.05, 0.00, 0.30, 0.95, 0.35],
    zero:        [0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00]
  };

  const SENTENCE_POOL_HINTS = {
    royal: 'king', monarch: 'king', crown: 'queen', young: 'youth', child: 'boy',
    kid: 'girl', baby: 'kitten', pet: 'dog', canine: 'dog', feline: 'cat',
    ai: 'neural', ml: 'neural', llm: 'transformer', model: 'transformer', code: 'python',
    math: 'matrix', algebra: 'matrix', compute: 'gpu', chip: 'gpu', happy: 'joy',
    heart: 'love', grief: 'sad', fruit: 'apple', espresso: 'coffee', latte: 'coffee',
    tree: 'forest', woods: 'forest', water: 'river', stream: 'river', nature: 'forest',
    wild: 'wolf', roar: 'lion', prince: 'prince', princess: 'princess'
  };

  function vecDot(a, b) {
    let s = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) s += a[i] * b[i];
    return s;
  }
  function vecNorm(a) { return Math.sqrt(vecDot(a, a)); }
  function cosineSimilarity(a, b) {
    const na = vecNorm(a), nb = vecNorm(b);
    return (na > 1e-12 && nb > 1e-12) ? vecDot(a, b) / (na * nb) : 0;
  }
  function euclideanDistance(a, b) {
    let s = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const d = a[i] - b[i];
      s += d * d;
    }
    return Math.sqrt(s);
  }
  function manhattanDistance(a, b) {
    let s = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) s += Math.abs(a[i] - b[i]);
    return s;
  }
  function solveAnalogy(wordA, wordB, wordC) {
    const a = CONCEPT_VECTORS[wordA], b = CONCEPT_VECTORS[wordB], c = CONCEPT_VECTORS[wordC];
    if (!a || !b || !c) return { target: [], ranked: [] };
    const target = a.v.map((x, i) => x - b.v[i] + c.v[i]);
    const ranked = Object.keys(CONCEPT_VECTORS)
      .filter(w => w !== wordA && w !== wordB && w !== wordC)
      .map(w => ({ word: w, sim: cosineSimilarity(target, CONCEPT_VECTORS[w].v) }))
      .sort((x, y) => y.sim - x.sim);
    return { target, ranked };
  }
  function findNearestNeighbors(queryVec, metric = 'cosine', k = 5, excludeWords = []) {
    const ex = new Set(excludeWords);
    const rows = Object.keys(CONCEPT_VECTORS)
      .filter(w => !ex.has(w))
      .map(w => {
        const v = CONCEPT_VECTORS[w].v;
        let score;
        if (metric === 'dot') score = vecDot(queryVec, v);
        else if (metric === 'euclidean') score = euclideanDistance(queryVec, v);
        else if (metric === 'manhattan') score = manhattanDistance(queryVec, v);
        else score = cosineSimilarity(queryVec, v);
        return { word: w, group: CONCEPT_VECTORS[w].group, score, cos: cosineSimilarity(queryVec, v) };
      });
    const higherIsBetter = metric === 'cosine' || metric === 'dot';
    rows.sort((a, b) => higherIsBetter ? b.score - a.score : a.score - b.score);
    return rows.slice(0, Math.max(1, k));
  }
  function poolSentenceEmbedding(text) {
    const words = (text || '').toLowerCase().match(/[a-z]+/g) || [];
    const dim = EMBED_DIMS.length;
    const sum = new Array(dim).fill(0);
    const matched = [];
    for (const w of words) {
      if (CONCEPT_VECTORS[w]) {
        const v = CONCEPT_VECTORS[w].v;
        for (let i = 0; i < dim; i++) sum[i] += v[i];
        matched.push({ token: w, via: w });
      } else if (w === 'youth' || w === 'young') {
        sum[3] += 0.92;
        matched.push({ token: w, via: 'dim:Youth' });
      } else if (SENTENCE_POOL_HINTS[w]) {
        const key = SENTENCE_POOL_HINTS[w];
        const v = CONCEPT_VECTORS[key].v;
        for (let i = 0; i < dim; i++) sum[i] += v[i];
        matched.push({ token: w, via: key });
      }
    }
    const avg = matched.length ? sum.map(x => x / matched.length) : sum;
    return { vector: avg, matched, totalWords: words.length };
  }
  function projectConcept2D(v) {
    const f = v[8] || 0, nat = v[9] || 0;
    const x = 0.88 * v[4] + 0.68 * v[5] - 0.82 * v[0] - 0.42 * v[6] + 0.30 * (v[2] - v[1]) + 0.28 * nat - 0.32 * f;
    const y = 0.84 * v[0] + 0.38 * v[7] + 0.28 * v[3] - 0.72 * v[6] - 0.18 * v[4] - 0.62 * f - 0.48 * nat;
    return { x, y };
  }
  function computePCA2D(extraVec = null) {
    const keys = Object.keys(CONCEPT_VECTORS);
    const dim = EMBED_DIMS.length;
    const n = keys.length;
    const mean = new Array(dim).fill(0);
    for (const k of keys) {
      const v = CONCEPT_VECTORS[k].v;
      for (let i = 0; i < dim; i++) mean[i] += v[i] / n;
    }
    const centered = keys.map(k => CONCEPT_VECTORS[k].v.map((x, i) => x - mean[i]));
    // Sample covariance matrix (dim × dim)
    const cov = Array.from({ length: dim }, () => new Array(dim).fill(0));
    for (const row of centered) {
      for (let i = 0; i < dim; i++) {
        for (let j = 0; j < dim; j++) cov[i][j] += row[i] * row[j] / Math.max(1, n - 1);
      }
    }
    let totalVar = 0;
    for (let i = 0; i < dim; i++) totalVar += cov[i][i];

    const matVec = (M, vec) => M.map(r => r.reduce((acc, val, j) => acc + val * vec[j], 0));
    const powerIter = (M, initSeed) => {
      let u = Array.from({ length: dim }, (_, i) => Math.sin((i + 1) * initSeed) + 0.5);
      let norm = vecNorm(u) || 1;
      u = u.map(x => x / norm);
      let eig = 0;
      for (let it = 0; it < 120; it++) {
        const w = matVec(M, u);
        eig = vecDot(u, w);
        norm = vecNorm(w);
        if (norm < 1e-12) break;
        u = w.map(x => x / norm);
      }
      return { vec: u, eig: Math.max(0, eig) };
    };
    const p1 = powerIter(cov, 1.37);
    const covDefl = cov.map((r, i) => r.map((val, j) => val - p1.eig * p1.vec[i] * p1.vec[j]));
    const p2 = powerIter(covDefl, 2.71);
    // Gram-Schmidt orthogonalize p2 against p1
    const proj12 = vecDot(p2.vec, p1.vec);
    let u2 = p2.vec.map((x, i) => x - proj12 * p1.vec[i]);
    const u2n = vecNorm(u2) || 1;
    u2 = u2.map(x => x / u2n);

    const project = (v) => {
      const c = v.map((x, i) => x - mean[i]);
      return { x: vecDot(c, p1.vec), y: vecDot(c, u2) };
    };
    const coords = {};
    keys.forEach(k => { coords[k] = project(CONCEPT_VECTORS[k].v); });
    return {
      coords,
      project,
      extraCoord: extraVec ? project(extraVec) : null,
      mean,
      pc1: p1.vec,
      pc2: u2,
      explainedVar1: totalVar > 1e-12 ? p1.eig / totalVar : 0,
      explainedVar2: totalVar > 1e-12 ? p2.eig / totalVar : 0,
      totalExplained: totalVar > 1e-12 ? (p1.eig + p2.eig) / totalVar : 0
    };
  }

  /* ==========================================================================
     8. TRANSFORMER SCALED DOT-PRODUCT SELF-ATTENTION
     ========================================================================== */
  const ATTN_PRESETS = [
    { id: 'cat', label: 'The cat sat on the mat', text: 'The cat sat on the mat' },
    { id: 'pronoun', label: 'Alice gave Bob her book', text: 'Alice gave Bob her book' },
    { id: 'ml', label: 'Small neural nets learn XOR', text: 'Small neural nets learn XOR' },
    { id: 'attn', label: 'Tokens attend to context words', text: 'Tokens attend to context words' }
  ];

  function deterministicTokenEmbed(tok, dModel) {
    const key = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
    // Lightweight semantic hints so related words show realistic attention affinity
    const hints = {
      the: [0.2, 0.1, 0.1, 0.8], a: [0.2, 0.1, 0.1, 0.7], on: [0.1, 0.2, 0.8, 0.3], to: [0.1, 0.2, 0.8, 0.3],
      cat: [0.9, 0.2, 0.1, 0.1], sat: [0.7, 0.7, 0.3, 0.1], mat: [0.5, 0.2, 0.7, 0.2],
      alice: [0.9, 0.1, 0.8, 0.2], bob: [0.8, 0.2, 0.2, 0.2], her: [0.88, 0.1, 0.85, 0.15],
      gave: [0.5, 0.9, 0.3, 0.2], book: [0.4, 0.4, 0.3, 0.8],
      small: [0.2, 0.2, 0.1, 0.7], neural: [0.9, 0.8, 0.2, 0.1], nets: [0.85, 0.75, 0.2, 0.15],
      learn: [0.6, 0.9, 0.3, 0.2], xor: [0.7, 0.4, 0.8, 0.3],
      tokens: [0.9, 0.3, 0.2, 0.2], attend: [0.8, 0.9, 0.4, 0.1], context: [0.85, 0.5, 0.7, 0.2], words: [0.88, 0.35, 0.3, 0.25]
    };
    const base = hints[key];
    const rng = mulberry32(stableHashId(key || tok));
    const vec = new Array(dModel);
    for (let i = 0; i < dModel; i++) {
      vec[i] = base && i < base.length ? +(base[i] + (rng() - 0.5) * 0.2).toFixed(3) : +((rng() * 2 - 1) * 0.8).toFixed(3);
    }
    return vec;
  }

  function matMul(A, B) {
    const m = A.length, k = A[0].length, n = B[0].length;
    const out = Array.from({ length: m }, () => new Array(n).fill(0));
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        let s = 0;
        for (let p = 0; p < k; p++) s += A[i][p] * B[p][j];
        out[i][j] = s;
      }
    }
    return out;
  }

  function randomMatrix(rows, cols, rng, scale) {
    return Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => (rng() * 2 - 1) * scale)
    );
  }

  function computeSelfAttention(tokens, opts) {
    const o = Object.assign({ dModel: 4, dK: 4, causal: false, seed: 42 }, opts);
    const clean = tokens.slice(0, 10);
    if (!clean.length) return null;
    const X = clean.map(t => deterministicTokenEmbed(t, o.dModel));
    const rng = mulberry32(o.seed);
    const Wq = randomMatrix(o.dModel, o.dK, rng, 0.9);
    const Wk = randomMatrix(o.dModel, o.dK, rng, 0.9);
    const Wv = randomMatrix(o.dModel, o.dK, rng, 0.9);
    const Q = matMul(X, Wq);
    const K = matMul(X, Wk);
    const V = matMul(X, Wv);
    const scale = Math.sqrt(o.dK);

    const n = clean.length;
    const rawScores = Array.from({ length: n }, () => new Array(n).fill(0));
    const scaledScores = Array.from({ length: n }, () => new Array(n).fill(0));
    const weights = Array.from({ length: n }, () => new Array(n).fill(0));

    for (let i = 0; i < n; i++) {
      const row = new Array(n);
      for (let j = 0; j < n; j++) {
        let dot = 0;
        for (let d = 0; d < o.dK; d++) dot += Q[i][d] * K[j][d];
        rawScores[i][j] = dot;
        const sc = dot / scale;
        scaledScores[i][j] = sc;
        row[j] = (o.causal && j > i) ? -Infinity : sc;
      }
      weights[i] = softmax(row);
    }

    const output = matMul(weights, V);
    return { tokens: clean, dModel: o.dModel, dK: o.dK, scale, causal: o.causal, X, Q, K, V, rawScores, scaledScores, weights, output };
  }

  /* ==========================================================================
     9. LLM SCALING, VRAM, KV-CACHE & ALGORITHM ADVISOR
     ========================================================================== */
  const PRECISION_BYTES = { FP32: 4, FP16: 2, BF16: 2, INT8: 1, INT4: 0.5 };

  function computeLLMScaling(cfg) {
    const paramsB = Math.max(0.1, Number(cfg.paramsB) || 7);
    const precision = PRECISION_BYTES[cfg.precision] ? cfg.precision : 'FP16';
    const bpp = PRECISION_BYTES[precision];
    const seqLen = Math.max(128, Number(cfg.seqLen) || 4096);
    const batchSize = Math.max(1, Number(cfg.batchSize) || 1);
    const layers = Math.max(1, Number(cfg.layers) || 32);
    const hidden = Math.max(64, Number(cfg.hidden) || 4096);
    const kvHeads = Math.max(1, Number(cfg.kvHeads) || 8);
    const headDim = Math.max(16, Number(cfg.headDim) || 128);
    const tokensB = Math.max(1, Number(cfg.tokensB) || paramsB * 20);

    const N = paramsB * 1e9;
    const D = tokensB * 1e9;
    const weightsGB = (N * bpp) / 1e9;
    const weightsGiB = (N * bpp) / (1024 ** 3);
    // KV cache: 2 (K & V) * layers * kvHeads * headDim * seqLen * batch * bytes (stored at min FP16/BF16 unless INT8/INT4 quantized)
    const kvBytes = 2 * layers * kvHeads * headDim * seqLen * batchSize * Math.min(2, Math.max(1, bpp === 0.5 ? 1 : bpp));
    const kvGB = kvBytes / 1e9;
    const overheadGB = Math.max(0.8, weightsGB * 0.08 + (batchSize * seqLen * hidden * 2) / 1e9);
    const totalInferGB = weightsGB + kvGB + overheadGB;

    // Mixed-precision AdamW training memory (FP16 weights + grads + FP32 master + m + v ≈ 16 bytes/param)
    const trainStatesGB = (N * 16) / 1e9;
    const trainFlops = 6 * N * D; // Kaplan/Hoffmann approximation 6ND
    const chinchillaTokensB = 20 * paramsB;
    const chinchillaFlops = 6 * N * (chinchillaTokensB * 1e9);
    const h100Hours = trainFlops / (989e12 * 0.35 * 3600); // H100 BF16 @ 35% MFU

    return {
      paramsB, precision, bpp, seqLen, batchSize, layers, hidden, kvHeads, headDim, tokensB,
      weightsGB, weightsGiB, kvGB, overheadGB, totalInferGB,
      trainStatesGB, trainFlops, chinchillaTokensB, chinchillaFlops, h100Hours,
      fitsSingle: totalInferGB <= 24 ? '1× RTX 4090 (24 GB)' : totalInferGB <= 48 ? '1× A6000 / L40S (48 GB)' : totalInferGB <= 80 ? '1× A100/H100 (80 GB)' : `${Math.ceil(totalInferGB / 80)}× 80 GB GPUs`
    };
  }

  function adviseAlgorithm(answers) {
    const { task, dataType, size, explain } = answers;
    if (task === 'cluster') {
      return {
        primary: size === 'large' ? 'Mini-Batch K-Means' : 'K-Means / DBSCAN',
        alt: 'PCA (dim reduction) + GMM (soft clusters)',
        why: 'No labels available. K-Means finds spherical clusters fast (O(nkt)); switch to DBSCAN if clusters are irregular or noisy.'
      };
    }
    if (task === 'generation') {
      return {
        primary: dataType === 'text' ? 'Decoder Transformer (LLM + LoRA/RAG)' : 'Diffusion / Transformer',
        alt: 'RAG before fine-tuning for grounded facts',
        why: 'Autoregressive Transformers dominate text generation; ground domain knowledge with embeddings + vector search (RAG) first.'
      };
    }
    if (dataType === 'image') {
      return {
        primary: 'Fine-tuned ViT / ConvNeXt / ResNet',
        alt: size === 'small' ? 'Transfer learning (frozen backbone + linear head)' : 'End-to-end CNN/ViT training',
        why: 'Spatial inductive bias (CNNs) or patch attention (ViTs) massively outperforms tabular models on pixels.'
      };
    }
    if (dataType === 'text') {
      return {
        primary: size === 'small' ? 'TF-IDF + Logistic Regression / Linear SVM' : 'Fine-tuned Encoder (DeBERTa / BERT) or Embeddings',
        alt: 'Zero/few-shot LLM classifier for rapid baseline',
        why: 'Start with a fast linear bag-of-words baseline — surprisingly hard to beat on small labeled corpora before paying Transformer cost.'
      };
    }
    // Tabular
    if (explain === 'high') {
      return {
        primary: task === 'regression' ? 'Ridge / Lasso Linear Regression' : 'Logistic Regression / Shallow Decision Tree',
        alt: 'GAMs or SHAP-explained Gradient Boosting',
        why: 'Transparent coefficients or readable if/else splits satisfy regulated environments (finance, healthcare) with zero black-box risk.'
      };
    }
    if (size === 'small') {
      return {
        primary: task === 'regression' ? 'Ridge Regression / Random Forest' : 'Random Forest / Logistic Regression / SVM',
        alt: 'KNN (with standardized features)',
        why: 'With small tabular datasets, strong regularization or bagged trees prevent overfitting far better than deep neural networks.'
      };
    }
    return {
      primary: task === 'regression' ? 'XGBoost / LightGBM Regressor' : 'XGBoost / LightGBM / CatBoost',
      alt: 'Tabular MLP / Ensembled GBDT + Linear stack',
      why: 'Gradient-boosted decision trees handle mixed feature scales, missing values & nonlinear interactions best on tabular data.'
    };
  }

  global.MLEngines = {
    clamp, mulberry32, sigmoid, softmax, solveLinearSystem,
    GD_FUNCTIONS, createGDRunner,
    linearPresets, fitOLS, evalLinear, stepLinearGD,
    logisticPresets, evalLogistic, stepLogisticGD,
    nnDataset, createMLP, mlpForward, mlpEvaluate, mlpTrainEpoch,
    clsPreset, knnPredict, initKMeans, kMeansAssign, kMeansUpdate, kMeansElbow,
    giniImpurity, entropy, buildDecisionTree, predictTree,
    confusionMetrics, generateScoreDataset, confusionAtThreshold, computeROCandPR,
    polyDataset, fitPolyRidge, evalPoly, polyMSE, polyBiasVarianceCurve,
    SUBWORD_VOCAB, tokenizeBPE, EMBED_DIMS, CONCEPT_VECTORS, EMBED_MIXER_PRESETS,
    vecDot, vecNorm, cosineSimilarity, euclideanDistance, manhattanDistance,
    solveAnalogy, findNearestNeighbors, poolSentenceEmbedding, projectConcept2D, computePCA2D,
    ATTN_PRESETS, computeSelfAttention,
    PRECISION_BYTES, computeLLMScaling, adviseAlgorithm
  };
})(typeof window !== 'undefined' ? window : globalThis);
