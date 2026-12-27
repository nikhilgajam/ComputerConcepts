/* ============================================================================
   Quantum Computing Studio — Exact Complex Statevector Engine
   Big-endian basis ordering: |q0 q1 ... q_{n-1}⟩ (q0 is MSB).
   Zero dependencies, 100% deterministic complex double-precision math.
   ============================================================================ */
(function (global) {
  'use strict';

  const INV_SQRT2 = Math.SQRT1_2;
  const PI = Math.PI;
  const EPS = 1e-10;

  // --- Complex Number Arithmetic ---
  const c = (re, im = 0) => ({ re, im });
  const cAdd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
  const cSub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
  const cMul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
  const cConj = (a) => ({ re: a.re, im: -a.im });
  const cScale = (a, s) => ({ re: a.re * s, im: a.im * s });
  const cAbs2 = (a) => a.re * a.re + a.im * a.im;
  const cAbs = (a) => Math.hypot(a.re, a.im);
  const cArg = (a) => (cAbs2(a) < EPS * EPS ? 0 : Math.atan2(a.im, a.re));
  const cExpI = (phi) => ({ re: Math.cos(phi), im: Math.sin(phi) });
  const cClone = (a) => ({ re: a.re, im: a.im });

  function cleanZero(x, tol = 1e-9) {
    return Math.abs(x) < tol ? 0 : x;
  }

  function fmtNum(x, digits = 3) {
    const v = cleanZero(x);
    return v.toFixed(digits);
  }

  function fmtComplex(z, digits = 3) {
    const r = cleanZero(z.re);
    const i = cleanZero(z.im);
    if (r === 0 && i === 0) return '0';
    if (i === 0) return r.toFixed(digits);
    if (r === 0) {
      if (Math.abs(i - 1) < 1e-6) return 'i';
      if (Math.abs(i + 1) < 1e-6) return '-i';
      return `${i.toFixed(digits)}i`;
    }
    const sign = i >= 0 ? '+' : '-';
    return `${r.toFixed(digits)} ${sign} ${Math.abs(i).toFixed(digits)}i`;
  }

  function fmtKetLabel(index, n) {
    return '|' + index.toString(2).padStart(n, '0') + '⟩';
  }

  function fmtAngleRad(rad) {
    const piMult = rad / PI;
    if (Math.abs(piMult) < 1e-6) return '0';
    const known = [
      [0.25, 'π/4'], [-0.25, '-π/4'],
      [0.5, 'π/2'], [-0.5, '-π/2'],
      [0.75, '3π/4'], [-0.75, '-3π/4'],
      [1, 'π'], [-1, '-π'],
      [1.5, '3π/2'], [-1.5, '-3π/2'],
      [2, '2π'], [-2, '-2π']
    ];
    for (const [val, lbl] of known) {
      if (Math.abs(piMult - val) < 1e-3) return lbl;
    }
    return `${piMult.toFixed(2)}π (${Math.round((rad * 180) / PI)}°)`;
  }

  // --- Single-Qubit Gate Matrices ---
  function singleGateMatrix(name, angle = PI / 2) {
    const h = angle / 2;
    const ch = Math.cos(h);
    const sh = Math.sin(h);
    switch (name) {
      case 'I':   return [[c(1), c(0)], [c(0), c(1)]];
      case 'H':   return [[c(INV_SQRT2), c(INV_SQRT2)], [c(INV_SQRT2), c(-INV_SQRT2)]];
      case 'X':   return [[c(0), c(1)], [c(1), c(0)]];
      case 'Y':   return [[c(0), c(0, -1)], [c(0, 1), c(0)]];
      case 'Z':   return [[c(1), c(0)], [c(0), c(-1)]];
      case 'S':   return [[c(1), c(0)], [c(0), c(0, 1)]];
      case 'Sdg': return [[c(1), c(0)], [c(0), c(0, -1)]];
      case 'T':   return [[c(1), c(0)], [c(0), cExpI(PI / 4)]];
      case 'Tdg': return [[c(1), c(0)], [c(0), cExpI(-PI / 4)]];
      case 'Rx':  return [[c(ch), c(0, -sh)], [c(0, -sh), c(ch)]];
      case 'Ry':  return [[c(ch), c(-sh)], [c(sh), c(ch)]];
      case 'Rz':  return [[cExpI(-h), c(0)], [c(0), cExpI(h)]];
      default:    throw new Error('Unknown single-qubit gate: ' + name);
    }
  }

  function matMul2(A, B) {
    const out = [[c(0), c(0)], [c(0), c(0)]];
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        out[i][j] = cAdd(cMul(A[i][0], B[0][j]), cMul(A[i][1], B[1][j]));
      }
    }
    return out;
  }

  function matApproxEqual(A, B, tol = 1e-9, ignoreGlobalPhase = false) {
    let phase = null;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        if (!ignoreGlobalPhase) {
          if (cAbs(cSub(A[i][j], B[i][j])) > tol) return false;
        } else {
          const aAbs = cAbs(A[i][j]);
          const bAbs = cAbs(B[i][j]);
          if (Math.abs(aAbs - bAbs) > tol) return false;
          if (bAbs > tol) {
            const ratio = cMul(A[i][j], cScale(cConj(B[i][j]), 1 / (bAbs * bAbs)));
            if (phase === null) phase = ratio;
            else if (cAbs(cSub(ratio, phase)) > tol) return false;
          }
        }
      }
    }
    return true;
  }

  function applyGate2(pair, U) {
    const [a, b] = pair;
    return [
      cAdd(cMul(U[0][0], a), cMul(U[0][1], b)),
      cAdd(cMul(U[1][0], a), cMul(U[1][1], b))
    ];
  }

  // --- Single-Qubit Bloch Sphere Helpers ---
  function stateFromBloch(theta, phi) {
    return [
      c(Math.cos(theta / 2), 0),
      cScale(cExpI(phi), Math.sin(theta / 2))
    ];
  }

  function blochFromState(alpha, beta) {
    const p0 = cAbs2(alpha);
    const p1 = cAbs2(beta);
    const norm = Math.sqrt(p0 + p1) || 1;
    const a = cScale(alpha, 1 / norm);
    const b = cScale(beta, 1 / norm);
    // Bloch coordinates: x = 2 Re(a* b), y = 2 Im(a* b), z = |a|^2 - |b|^2
    const ab = cMul(cConj(a), b);
    const x = cleanZero(2 * ab.re);
    const y = cleanZero(2 * ab.im);
    const z = cleanZero(cAbs2(a) - cAbs2(b));
    const zClamped = Math.max(-1, Math.min(1, z));
    const theta = Math.acos(zClamped);
    let phi = 0;
    if (Math.hypot(x, y) > 1e-8) {
      phi = Math.atan2(y, x);
      if (phi < 0) phi += 2 * PI;
    }
    const globalPhase = cAbs(a) > 1e-8 ? cArg(a) : cArg(b);
    return {
      x, y, z: zClamped,
      theta, phi,
      globalPhase,
      p0: cAbs2(a),
      p1: cAbs2(b),
      alpha: a,
      beta: b
    };
  }

  function stripGlobalPhase(alpha, beta) {
    const phi0 = cAbs(alpha) > 1e-8 ? cArg(alpha) : cArg(beta);
    const factor = cExpI(-phi0);
    return [cMul(alpha, factor), cMul(beta, factor)];
  }

  // --- Multi-Qubit Statevector Simulator ---
  function createZeroState(n) {
    const size = 1 << n;
    const sv = new Array(size);
    for (let i = 0; i < size; i++) sv[i] = c(i === 0 ? 1 : 0, 0);
    return sv;
  }

  function cloneState(sv) {
    return sv.map(cClone);
  }

  function stateNorm2(sv) {
    let s = 0;
    for (let i = 0; i < sv.length; i++) s += cAbs2(sv[i]);
    return s;
  }

  function normalizeState(sv) {
    const nrm = Math.sqrt(stateNorm2(sv)) || 1;
    return sv.map((z) => cScale(z, 1 / nrm));
  }

  function stateOverlapFidelity(sv1, sv2) {
    let acc = c(0, 0);
    for (let i = 0; i < sv1.length; i++) {
      acc = cAdd(acc, cMul(cConj(sv1[i]), sv2[i]));
    }
    return cAbs2(acc);
  }

  function bitMask(n, q) {
    return 1 << (n - 1 - q);
  }

  function applySingleQubit(sv, n, target, U) {
    const out = cloneState(sv);
    const mask = bitMask(n, target);
    const size = 1 << n;
    for (let i = 0; i < size; i++) {
      if ((i & mask) !== 0) continue;
      const j = i | mask;
      const a = sv[i];
      const b = sv[j];
      out[i] = cAdd(cMul(U[0][0], a), cMul(U[0][1], b));
      out[j] = cAdd(cMul(U[1][0], a), cMul(U[1][1], b));
    }
    return out;
  }

  function applyCNOT(sv, n, control, target) {
    const out = cloneState(sv);
    const cMask = bitMask(n, control);
    const tMask = bitMask(n, target);
    const size = 1 << n;
    for (let i = 0; i < size; i++) {
      if ((i & cMask) !== 0 && (i & tMask) === 0) {
        const j = i | tMask;
        out[i] = cClone(sv[j]);
        out[j] = cClone(sv[i]);
      }
    }
    return out;
  }

  function applyCZ(sv, n, qA, qB) {
    const out = cloneState(sv);
    const mA = bitMask(n, qA);
    const mB = bitMask(n, qB);
    for (let i = 0; i < sv.length; i++) {
      if ((i & mA) !== 0 && (i & mB) !== 0) {
        out[i] = cScale(sv[i], -1);
      }
    }
    return out;
  }

  function applyControlledPhase(sv, n, control, target, phi) {
    const out = cloneState(sv);
    const cMask = bitMask(n, control);
    const tMask = bitMask(n, target);
    const factor = cExpI(phi);
    for (let i = 0; i < sv.length; i++) {
      if ((i & cMask) !== 0 && (i & tMask) !== 0) {
        out[i] = cMul(sv[i], factor);
      }
    }
    return out;
  }

  function applySWAP(sv, n, qA, qB) {
    if (qA === qB) return cloneState(sv);
    const out = cloneState(sv);
    const mA = bitMask(n, qA);
    const mB = bitMask(n, qB);
    for (let i = 0; i < sv.length; i++) {
      const a = (i & mA) !== 0;
      const b = (i & mB) !== 0;
      if (a && !b) {
        const j = (i & ~mA) | mB;
        out[i] = cClone(sv[j]);
        out[j] = cClone(sv[i]);
      }
    }
    return out;
  }

  function applyToffoli(sv, n, c1, c2, target) {
    const out = cloneState(sv);
    const m1 = bitMask(n, c1);
    const m2 = bitMask(n, c2);
    const mT = bitMask(n, target);
    for (let i = 0; i < sv.length; i++) {
      if ((i & m1) !== 0 && (i & m2) !== 0 && (i & mT) === 0) {
        const j = i | mT;
        out[i] = cClone(sv[j]);
        out[j] = cClone(sv[i]);
      }
    }
    return out;
  }

  function applyGateOp(sv, n, op) {
    if (!op || !op.gate) return sv;
    switch (op.gate) {
      case 'H': case 'X': case 'Y': case 'Z':
      case 'S': case 'Sdg': case 'T': case 'Tdg':
        return applySingleQubit(sv, n, op.target, singleGateMatrix(op.gate));
      case 'Rx': case 'Ry': case 'Rz':
        return applySingleQubit(sv, n, op.target, singleGateMatrix(op.gate, op.angle ?? PI / 2));
      case 'CNOT':
        return applyCNOT(sv, n, op.control, op.target);
      case 'CZ':
        return applyCZ(sv, n, op.control, op.target);
      case 'SWAP':
        return applySWAP(sv, n, op.control, op.target);
      case 'CCX':
        return applyToffoli(sv, n, op.control, op.control2, op.target);
      default:
        return sv;
    }
  }

  function simulateCircuit(n, ops, maxStep = ops.length) {
    let sv = createZeroState(n);
    const snapshots = [cloneState(sv)];
    const limit = Math.max(0, Math.min(ops.length, maxStep));
    for (let s = 0; s < limit; s++) {
      const col = ops[s];
      if (Array.isArray(col)) {
        for (const op of col) sv = applyGateOp(sv, n, op);
      } else if (col) {
        sv = applyGateOp(sv, n, col);
      }
      snapshots.push(cloneState(sv));
    }
    const probs = sv.map(cAbs2);
    return {
      n,
      state: sv,
      probs,
      norm2: probs.reduce((a, b) => a + b, 0),
      snapshots
    };
  }

  // --- Born-Rule Measurement ---
  function sampleMeasurements(sv, shots = 1000, rng = Math.random) {
    const probs = sv.map(cAbs2);
    const counts = new Array(sv.length).fill(0);
    const cdf = new Array(sv.length);
    let acc = 0;
    for (let i = 0; i < probs.length; i++) {
      acc += probs[i];
      cdf[i] = acc;
    }
    for (let s = 0; s < shots; s++) {
      const r = rng() * acc;
      let idx = 0;
      while (idx < cdf.length - 1 && r > cdf[idx]) idx++;
      counts[idx]++;
    }
    return { counts, probs, shots };
  }

  function measureSingleQubit(sv, n, target, outcome = null, rng = Math.random) {
    const mask = bitMask(n, target);
    let p0 = 0;
    let p1 = 0;
    for (let i = 0; i < sv.length; i++) {
      if ((i & mask) === 0) p0 += cAbs2(sv[i]);
      else p1 += cAbs2(sv[i]);
    }
    let result = outcome;
    if (result === null || result === undefined) {
      result = rng() < p0 ? 0 : 1;
    }
    const chosenProb = result === 0 ? p0 : p1;
    const out = sv.map((amp, i) => {
      const bit = (i & mask) === 0 ? 0 : 1;
      if (bit !== result || chosenProb < EPS) return c(0, 0);
      return cScale(amp, 1 / Math.sqrt(chosenProb));
    });
    return { outcome: result, prob: chosenProb, p0, p1, collapsed: out };
  }

  // --- Partial Trace, Reduced Density Matrix, Purity, Entropy, Concurrence ---
  function reducedDensityMatrix(sv, n, keepQubit) {
    const mask = bitMask(n, keepQubit);
    let r00 = 0;
    let r11 = 0;
    let r01 = c(0, 0);
    for (let i = 0; i < sv.length; i++) {
      if ((i & mask) !== 0) continue;
      const j = i | mask;
      r00 += cAbs2(sv[i]);
      r11 += cAbs2(sv[j]);
      // ρ_ab = Σ_env ψ_{a,env} ψ*_{b,env}
      r01 = cAdd(r01, cMul(sv[i], cConj(sv[j])));
    }
    const r10 = cConj(r01);
    return [[c(r00, 0), r01], [r10, c(r11, 0)]];
  }

  function purity2x2(rho) {
    const r00 = rho[0][0].re;
    const r11 = rho[1][1].re;
    const off2 = cAbs2(rho[0][1]);
    return cleanZero(r00 * r00 + r11 * r11 + 2 * off2, 1e-12);
  }

  function vonNeumannEntropy2x2(rho) {
    // Eigenvalues of 2x2 Hermitian matrix
    const tr = rho[0][0].re + rho[1][1].re;
    const det = rho[0][0].re * rho[1][1].re - cAbs2(rho[0][1]);
    const disc = Math.max(0, tr * tr - 4 * det);
    const l1 = Math.max(0, 0.5 * (tr + Math.sqrt(disc)));
    const l2 = Math.max(0, 0.5 * (tr - Math.sqrt(disc)));
    const h = (l) => (l > 1e-12 ? -l * Math.log2(l) : 0);
    return cleanZero(h(l1) + h(l2), 1e-9);
  }

  function blochFromDensity2x2(rho) {
    const r01 = rho[0][1];
    return {
      x: cleanZero(2 * r01.re),
      y: cleanZero(-2 * r01.im),
      z: cleanZero(rho[0][0].re - rho[1][1].re)
    };
  }

  function concurrence2Q(sv) {
    if (sv.length !== 4) return null;
    // C = 2 |c00*c11 - c01*c10|
    const term = cSub(cMul(sv[0], sv[3]), cMul(sv[1], sv[2]));
    return Math.min(1, 2 * cAbs(term));
  }

  function entanglementPreset(preset) {
    let n = 2;
    let ops = [];
    let label = '';
    let formula = '';
    let note = '';
    switch (preset) {
      case 'phi-plus':
        label = '|Φ⁺⟩ Bell State';
        formula = '(|00⟩ + |11⟩) / √2';
        ops = [{ gate: 'H', target: 0 }, { gate: 'CNOT', control: 0, target: 1 }];
        note = 'Perfect positive correlation in both Z and X bases. Measuring q0=0 instantly fixes q1=0.';
        break;
      case 'phi-minus':
        label = '|Φ⁻⟩ Bell State';
        formula = '(|00⟩ − |11⟩) / √2';
        ops = [{ gate: 'X', target: 0 }, { gate: 'H', target: 0 }, { gate: 'CNOT', control: 0, target: 1 }];
        note = 'Relative phase of π flips X-basis correlations while Z-basis outcomes remain perfectly correlated.';
        break;
      case 'psi-plus':
        label = '|Ψ⁺⟩ Bell State';
        formula = '(|01⟩ + |10⟩) / √2';
        ops = [{ gate: 'H', target: 0 }, { gate: 'X', target: 1 }, { gate: 'CNOT', control: 0, target: 1 }];
        note = 'Anti-correlated in Z basis: measuring q0=0 guarantees q1=1, and vice versa.';
        break;
      case 'psi-minus':
        label = '|Ψ⁻⟩ Singlet State';
        formula = '(|01⟩ − |10⟩) / √2';
        ops = [{ gate: 'X', target: 0 }, { gate: 'X', target: 1 }, { gate: 'H', target: 0 }, { gate: 'CNOT', control: 0, target: 1 }];
        note = 'Rotationally invariant singlet! Opposite measurement outcomes along EVERY axis (X, Y, or Z).';
        break;
      case 'ghz3':
        n = 3;
        label = '|GHZ₃⟩ Greenberger–Horne–Zeilinger';
        formula = '(|000⟩ + |111⟩) / √2';
        ops = [{ gate: 'H', target: 0 }, { gate: 'CNOT', control: 0, target: 1 }, { gate: 'CNOT', control: 0, target: 2 }];
        note = 'Genuine 3-party entanglement, yet tracing out ANY single qubit leaves a maximally mixed 2-qubit state (fragile to loss).';
        break;
      case 'w3': {
        n = 3;
        label = '|W₃⟩ Entangled State';
        formula = '(|001⟩ + |010⟩ + |100⟩) / √3';
        const sv = new Array(8).fill(null).map(() => c(0, 0));
        const amp = 1 / Math.sqrt(3);
        sv[1] = c(amp); sv[2] = c(amp); sv[4] = c(amp);
        return {
          n: 3, state: sv, label, formula,
          ops: [
            { gate: 'Ry', target: 0, angle: 2 * Math.acos(Math.sqrt(2 / 3)) },
            { gate: 'CH', control: 0, target: 1 },
            { gate: 'CNOT', control: 1, target: 2 },
            { gate: 'X', target: 0 }
          ],
          note: 'Robust 3-qubit entanglement: unlike GHZ, tracing out one qubit leaves the remaining two still entangled!'
        };
      }
      case 'separable':
      default:
        label = '|++⟩ Separable Product State';
        formula = '(|0⟩+|1⟩)/√2 ⊗ (|0⟩+|1⟩)/√2';
        ops = [{ gate: 'H', target: 0 }, { gate: 'H', target: 1 }];
        note = 'Equal superposition of all 4 basis states, yet ZERO entanglement! Purity = 1.0000 and Concurrence = 0.0000.';
        break;
    }
    const sim = simulateCircuit(n, ops);
    return { n, state: sim.state, label, formula, ops, note };
  }

  // --- Grover's Search Algorithm ---
  function groverInit(n) {
    let sv = createZeroState(n);
    const H = singleGateMatrix('H');
    for (let q = 0; q < n; q++) sv = applySingleQubit(sv, n, q, H);
    return sv;
  }

  function groverOracle(sv, targetIdx) {
    const out = cloneState(sv);
    out[targetIdx] = cScale(out[targetIdx], -1);
    return out;
  }

  function groverDiffusion(sv) {
    const N = sv.length;
    let sum = c(0, 0);
    for (let i = 0; i < N; i++) sum = cAdd(sum, sv[i]);
    const mean = cScale(sum, 1 / N);
    const twoMean = cScale(mean, 2);
    return sv.map((amp) => cSub(twoMean, amp));
  }

  function groverRun(n, targetIdx, maxIters = 6) {
    const N = 1 << n;
    const t = ((targetIdx % N) + N) % N;
    const optimal = Math.max(1, Math.floor((PI / 4) * Math.sqrt(N)));
    const halfAngle = Math.asin(1 / Math.sqrt(N));
    let sv = groverInit(n);
    const steps = [{
      iter: 0,
      phase: 'Init (H⊗n)',
      state: cloneState(sv),
      targetProb: cAbs2(sv[t]),
      targetAmp: cClone(sv[t]),
      otherAmp: cClone(sv[(t + 1) % N]),
      angle: halfAngle
    }];
    for (let k = 1; k <= maxIters; k++) {
      const afterOracle = groverOracle(sv, t);
      const afterDiff = groverDiffusion(afterOracle);
      sv = afterDiff;
      steps.push({
        iter: k,
        phase: `Iter ${k}: Oracle + Diffusion`,
        afterOracle: cloneState(afterOracle),
        state: cloneState(sv),
        targetProb: cAbs2(sv[t]),
        targetAmp: cClone(sv[t]),
        otherAmp: cClone(sv[(t + 1) % N]),
        angle: (2 * k + 1) * halfAngle
      });
    }
    return { n, N, targetIdx: t, optimal, halfAngle, steps };
  }

  // --- Deutsch–Jozsa Algorithm ---
  function djOracleEval(oracleType, x, n) {
    switch (oracleType) {
      case 'constant-0': return 0;
      case 'constant-1': return 1;
      case 'balanced-x0': return (x >> (n - 1)) & 1;
      case 'balanced-parity': {
        let p = 0;
        for (let b = 0; b < n; b++) p ^= (x >> b) & 1;
        return p;
      }
      case 'balanced-half': {
        const half = 1 << (n - 1);
        return x < half ? 0 : 1;
      }
      default: return 0;
    }
  }

  function runDeutschJozsa(n, oracleType) {
    const total = n + 1;
    const size = 1 << total;
    const H = singleGateMatrix('H');
    // Step 0: |0...0⟩|1⟩
    let sv = createZeroState(total);
    sv = applySingleQubit(sv, total, n, singleGateMatrix('X'));
    const s0 = cloneState(sv);

    // Step 1: H on all qubits (inputs + ancilla |−⟩)
    for (let q = 0; q < total; q++) sv = applySingleQubit(sv, total, q, H);
    const s1 = cloneState(sv);

    // Step 2: Oracle U_f |x⟩|y⟩ -> |x⟩|y ⊕ f(x)⟩
    const s2 = new Array(size);
    const oracleTable = [];
    for (let x = 0; x < (1 << n); x++) {
      oracleTable.push({ x, bits: x.toString(2).padStart(n, '0'), fx: djOracleEval(oracleType, x, n) });
    }
    for (let i = 0; i < size; i++) {
      const x = i >> 1;
      const y = i & 1;
      const fx = djOracleEval(oracleType, x, n);
      const outIdx = (x << 1) | (y ^ fx);
      s2[outIdx] = cClone(s1[i]);
    }

    // Step 3: H on input register (0..n-1)
    let s3 = cloneState(s2);
    for (let q = 0; q < n; q++) s3 = applySingleQubit(s3, total, q, H);

    // Marginal probabilities of input register x (trace out ancilla)
    const inputProbs = new Array(1 << n).fill(0);
    for (let i = 0; i < size; i++) {
      inputProbs[i >> 1] += cAbs2(s3[i]);
    }
    const probAllZero = inputProbs[0];
    const isConstant = probAllZero > 0.99;

    return {
      n,
      total,
      oracleType,
      oracleTable,
      steps: [
        { name: 'Init |0…0⟩|1⟩', state: s0 },
        { name: 'Apply H⊗(n+1) (Phase Kickback Ready)', state: s1 },
        { name: 'Single Oracle Query U_f', state: s2 },
        { name: 'Apply H⊗n to Input Register', state: s3 }
      ],
      inputProbs,
      probAllZero,
      verdict: isConstant ? 'Constant' : 'Balanced',
      queriesUsed: 1,
      classicalWorstCase: (1 << (n - 1)) + 1
    };
  }

  // --- Quantum Teleportation Protocol (3 qubits) ---
  function runTeleportation(theta, phi) {
    const [alpha, beta] = stateFromBloch(theta, phi);
    const inputState = [alpha, beta];

    // Step 0: |ψ⟩ ⊗ |00⟩
    let s0 = createZeroState(3);
    s0[0] = cClone(alpha); // |000⟩
    s0[4] = cClone(beta);  // |100⟩

    // Step 1: Create Bell pair on (q1, q2)
    let s1 = applySingleQubit(s0, 3, 1, singleGateMatrix('H'));
    s1 = applyCNOT(s1, 3, 1, 2);

    // Step 2: Alice entangling ops on (q0, q1)
    let s2 = applyCNOT(s1, 3, 0, 1);
    s2 = applySingleQubit(s2, 3, 0, singleGateMatrix('H'));

    // Step 3: Evaluate all 4 measurement branches (m0, m1)
    const branches = [];
    for (let m0 = 0; m0 <= 1; m0++) {
      for (let m1 = 0; m1 <= 1; m1++) {
        const prefix = (m0 << 2) | (m1 << 1);
        const bobRaw = [cClone(s2[prefix]), cClone(s2[prefix | 1])];
        const prob = cAbs2(bobRaw[0]) + cAbs2(bobRaw[1]);
        const inv = 1 / (Math.sqrt(prob) || 1);
        const bobBefore = [cScale(bobRaw[0], inv), cScale(bobRaw[1], inv)];

        // Corrections: if m1 == 1 apply X; if m0 == 1 apply Z
        let bobAfter = bobBefore.map(cClone);
        const corrOps = [];
        if (m1 === 1) {
          bobAfter = applyGate2(bobAfter, singleGateMatrix('X'));
          corrOps.push('X');
        }
        if (m0 === 1) {
          bobAfter = applyGate2(bobAfter, singleGateMatrix('Z'));
          corrOps.push('Z');
        }
        const fidelityBefore = stateOverlapFidelity(inputState, bobBefore);
        const fidelityAfter = stateOverlapFidelity(inputState, bobAfter);
        branches.push({
          m0, m1,
          bits: `${m0}${m1}`,
          prob,
          bobBefore,
          bobAfter,
          correction: corrOps.length ? corrOps.join(' → ') : 'I (none)',
          fidelityBefore,
          fidelityAfter,
          blochBefore: blochFromState(bobBefore[0], bobBefore[1]),
          blochAfter: blochFromState(bobAfter[0], bobAfter[1])
        });
      }
    }

    return {
      theta, phi,
      inputState,
      inputBloch: blochFromState(alpha, beta),
      steps: [
        { name: 'Prepare |ψ⟩ ⊗ |00⟩', state: s0 },
        { name: 'Share Bell Pair (q1, q2)', state: s1 },
        { name: 'Alice Bell-Basis (CNOT₀₁, H₀)', state: s2 }
      ],
      branches
    };
  }

  // --- 3-Qubit Bit-Flip Error Correction Code ---
  function runBitFlipCode(theta, phi, errorQubits = []) {
    const [alpha, beta] = stateFromBloch(theta, phi);
    const input = [alpha, beta];

    // Step 0: |ψ⟩|00⟩
    let s0 = createZeroState(3);
    s0[0] = cClone(alpha);
    s0[4] = cClone(beta);

    // Step 1: Encode α|000⟩ + β|111⟩
    let s1 = applyCNOT(s0, 3, 0, 1);
    s1 = applyCNOT(s1, 3, 0, 2);

    // Step 2: Inject bit-flip errors X on chosen qubits
    let s2 = cloneState(s1);
    const X = singleGateMatrix('X');
    const errs = [...new Set(errorQubits.filter((q) => q >= 0 && q <= 2))].sort();
    for (const q of errs) s2 = applySingleQubit(s2, 3, q, X);

    // Step 3: Exact stabilizer syndrome Z0Z1, Z1Z2 (computed from support eigenvalue)
    let expZ0Z1 = 0;
    let expZ1Z2 = 0;
    for (let i = 0; i < 8; i++) {
      const p = cAbs2(s2[i]);
      if (p < EPS) continue;
      const b0 = (i >> 2) & 1;
      const b1 = (i >> 1) & 1;
      const b2 = i & 1;
      expZ0Z1 += p * ((b0 ^ b1) === 0 ? 1 : -1);
      expZ1Z2 += p * ((b1 ^ b2) === 0 ? 1 : -1);
    }
    const syn0 = expZ0Z1 < 0 ? 1 : 0; // Z0Z1 = -1 => 1
    const syn1 = expZ1Z2 < 0 ? 1 : 0; // Z1Z2 = -1 => 1
    const syndrome = `${syn0}${syn1}`;
    const recoveryMap = { '00': null, '10': 0, '11': 1, '01': 2 };
    const fixQubit = recoveryMap[syndrome];

    // Step 4: Recovery X on syndrome-indicated qubit
    let s4 = cloneState(s2);
    if (fixQubit !== null) s4 = applySingleQubit(s4, 3, fixQubit, X);

    // Step 5: Decode back to q0|00⟩
    let s5 = applyCNOT(s4, 3, 0, 2);
    s5 = applyCNOT(s5, 3, 0, 1);

    // Extract recovered q0 state (expected on |00⟩ ancillas)
    const recoveredQ0 = [cClone(s5[0]), cClone(s5[4])];
    const fidelity = stateOverlapFidelity(input, recoveredQ0);
    const decodedNorm = cAbs2(recoveredQ0[0]) + cAbs2(recoveredQ0[1]);

    return {
      input,
      errors: errs,
      syndrome,
      z0z1: expZ0Z1 > 0 ? '+1' : '−1',
      z1z2: expZ1Z2 > 0 ? '+1' : '−1',
      fixQubit,
      fixLabel: fixQubit === null ? 'No correction (I)' : `Apply X on q${fixQubit}`,
      steps: [
        { name: 'Initial |ψ⟩|00⟩', state: s0 },
        { name: 'Encoded α|000⟩+β|111⟩', state: s1 },
        { name: errs.length ? `After X error (${errs.map((q) => 'q' + q).join(', ')})` : 'No Error Injected', state: s2 },
        { name: `Recovered (${fixQubit === null ? 'I' : 'X' + fixQubit})`, state: s4 },
        { name: 'Decoded State', state: s5 }
      ],
      recoveredQ0,
      decodedNorm,
      fidelity,
      succeeded: fidelity > 0.9999
    };
  }

  function decoherenceCurve(T1, T2req, tMax = 150, points = 60) {
    const T2eff = Math.min(T2req, 2 * T1);
    const clamped = T2req > 2 * T1;
    const data = [];
    for (let i = 0; i <= points; i++) {
      const t = (tMax * i) / points;
      data.push({
        t,
        pop1: Math.exp(-t / T1),
        coherence: Math.exp(-t / T2eff),
        dephasing: Math.exp(-t / (1 / Math.max(1e-6, 1 / T2eff - 1 / (2 * T1))))
      });
    }
    return { T1, T2req, T2eff, clamped, tMax, data };
  }

  // --- QFT (Quantum Fourier Transform) & Shor's Period-Finding ---
  function applyQFT(sv, n, inverse = false) {
    let out = cloneState(sv);
    const sign = inverse ? -1 : 1;
    const H = singleGateMatrix('H');
    if (!inverse) {
      for (let i = 0; i < n; i++) {
        out = applySingleQubit(out, n, i, H);
        for (let j = i + 1; j < n; j++) {
          const k = j - i + 1;
          const phi = sign * (2 * PI) / (1 << k);
          out = applyControlledPhase(out, n, j, i, phi);
        }
      }
      for (let i = 0; i < Math.floor(n / 2); i++) {
        out = applySWAP(out, n, i, n - 1 - i);
      }
    } else {
      for (let i = 0; i < Math.floor(n / 2); i++) {
        out = applySWAP(out, n, i, n - 1 - i);
      }
      for (let i = n - 1; i >= 0; i--) {
        for (let j = n - 1; j > i; j--) {
          const k = j - i + 1;
          const phi = sign * (2 * PI) / (1 << k);
          out = applyControlledPhase(out, n, j, i, phi);
        }
        out = applySingleQubit(out, n, i, H);
      }
    }
    return out;
  }

  function qftPresetState(preset) {
    const sv = createZeroState(3);
    if (preset === 'ket0') return { label: '|000⟩', state: sv };
    if (preset === 'ket1') { sv[0] = c(0); sv[1] = c(1); return { label: '|001⟩', state: sv }; }
    if (preset === 'ket3') { sv[0] = c(0); sv[3] = c(1); return { label: '|011⟩', state: sv }; }
    if (preset === 'ket5') { sv[0] = c(0); sv[5] = c(1); return { label: '|101⟩', state: sv }; }
    if (preset === 'period2') {
      sv[0] = c(INV_SQRT2); sv[4] = c(INV_SQRT2);
      return { label: '(|000⟩ + |100⟩)/√2 (Period 4)', state: sv };
    }
    if (preset === 'period4') {
      sv[0] = c(0.5); sv[2] = c(0.5); sv[4] = c(0.5); sv[6] = c(0.5);
      return { label: '(|000⟩+|010⟩+|100⟩+|110⟩)/2 (Period 2)', state: sv };
    }
    return { label: '|000⟩', state: sv };
  }

  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  function modPow(base, exp, mod) {
    let res = 1;
    let b = ((base % mod) + mod) % mod;
    let e = exp;
    while (e > 0) {
      if (e & 1) res = (res * b) % mod;
      b = (b * b) % mod;
      e >>= 1;
    }
    return res;
  }

  function shorPeriodDemo(N, a) {
    const g = gcd(a, N);
    const seq = [];
    let r = null;
    for (let x = 0; x <= Math.min(N + 4, 24); x++) {
      const val = modPow(a, x, N);
      seq.push({ x, val });
      if (x > 0 && val === 1 && r === null) r = x;
    }
    let trivial = false;
    let evenR = false;
    let nonTrivialRoot = false;
    let f1 = null;
    let f2 = null;
    let halfPow = null;
    let success = false;
    if (g > 1 && g < N) {
      trivial = true;
      f1 = g;
      f2 = N / g;
      success = true;
    } else if (r !== null) {
      evenR = r % 2 === 0;
      if (evenR) {
        halfPow = modPow(a, r / 2, N);
        nonTrivialRoot = halfPow !== 1 && halfPow !== N - 1;
        f1 = gcd(halfPow - 1, N);
        f2 = gcd(halfPow + 1, N);
        if (f1 > 1 && f1 < N && f2 > 1 && f2 < N) success = true;
      }
    }

    // Build exact QFT spectrum for a 6-qubit (M = 64) counting register observing period r
    const M = 64;
    const spectrum = new Array(M).fill(0);
    if (r !== null && r > 0) {
      // Collapse onto coset x0 = 0: |0⟩ + |r⟩ + |2r⟩ + ...
      const idxs = [];
      for (let x = 0; x < M; x += r) idxs.push(x);
      const norm = idxs.length;
      for (let k = 0; k < M; k++) {
        let re = 0;
        let im = 0;
        for (const x of idxs) {
          const ang = (2 * PI * k * x) / M;
          re += Math.cos(ang);
          im += Math.sin(ang);
        }
        spectrum[k] = (re * re + im * im) / (M * norm);
      }
    }

    return { N, a, gcdInitial: g, trivial, r, evenR, halfPow, nonTrivialRoot, f1, f2, success, seq, M, spectrum };
  }

  global.QuantumEngines = {
    INV_SQRT2, PI, EPS,
    c, cAdd, cSub, cMul, cConj, cScale, cAbs2, cAbs, cArg, cExpI,
    fmtNum, fmtComplex, fmtKetLabel, fmtAngleRad,
    singleGateMatrix, matMul2, matApproxEqual, applyGate2,
    stateFromBloch, blochFromState, stripGlobalPhase,
    createZeroState, cloneState, stateNorm2, normalizeState, stateOverlapFidelity,
    applySingleQubit, applyCNOT, applyCZ, applyControlledPhase, applySWAP, applyToffoli,
    applyGateOp, simulateCircuit, sampleMeasurements, measureSingleQubit,
    reducedDensityMatrix, purity2x2, vonNeumannEntropy2x2, blochFromDensity2x2, concurrence2Q,
    entanglementPreset,
    groverInit, groverOracle, groverDiffusion, groverRun,
    djOracleEval, runDeutschJozsa,
    runTeleportation,
    runBitFlipCode, decoherenceCurve,
    applyQFT, qftPresetState,
    gcd, modPow, shorPeriodDemo
  };
})(window);
