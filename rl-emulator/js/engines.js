/* ============================================================================
   RL & Game AI Studio — Mathematically Exact Engines (window.RLEngines)
   Zero-dependency, pure JS, works offline (file://) and in Node VM tests.
   ============================================================================ */
(function (global) {
  'use strict';

  /* ---------- Deterministic PRNG (Mulberry32) ---------- */
  function createRng(seed) {
    let a = (seed >>> 0) || 1;
    return function rand() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randNormal(rng) {
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  /* Marsaglia-Tsang Gamma(shape, 1) sampler for exact Beta(alpha, beta) */
  function sampleGamma(shape, rng) {
    if (shape < 1) {
      const u = Math.max(1e-12, rng());
      return sampleGamma(shape + 1, rng) * Math.pow(u, 1 / shape);
    }
    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    for (let i = 0; i < 1000; i++) {
      let x, v;
      do {
        x = randNormal(rng);
        v = 1 + c * x;
      } while (v <= 0);
      v = v * v * v;
      const u = rng();
      if (u < 1 - 0.0331 * x * x * x * x) return d * v;
      if (Math.log(Math.max(1e-12, u)) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
    return shape;
  }

  function sampleBeta(alpha, beta, rng) {
    const x = sampleGamma(alpha, rng);
    const y = sampleGamma(beta, rng);
    const sum = x + y;
    return sum > 0 ? x / sum : 0.5;
  }

  /* ==========================================================================
     1. GRIDWORLD MDP — Value Iteration & Policy Iteration
     ========================================================================== */
  const DIRS = [
    { id: 0, name: 'U', sym: '↑', dr: -1, dc: 0 },
    { id: 1, name: 'R', sym: '→', dr: 0, dc: 1 },
    { id: 2, name: 'D', sym: '↓', dr: 1, dc: 0 },
    { id: 3, name: 'L', sym: '←', dr: 0, dc: -1 }
  ];

  const GRID_PRESETS = {
    classic5: {
      name: 'Classic 5×5',
      rows: 5, cols: 5,
      gamma: 0.9, living: -0.04, slip: 0.2,
      start: [4, 0],
      cells: {
        '0,4': { type: 'goal', reward: 1 },
        '1,4': { type: 'trap', reward: -1 },
        '1,1': { type: 'wall' },
        '2,1': { type: 'wall' },
        '3,3': { type: 'wall' }
      }
    },
    cliff5: {
      name: 'Bridge Hazard 5×5',
      rows: 5, cols: 5,
      gamma: 0.95, living: -0.03, slip: 0.2,
      start: [2, 0],
      cells: {
        '2,4': { type: 'goal', reward: 1 },
        '4,1': { type: 'trap', reward: -1 },
        '4,2': { type: 'trap', reward: -1 },
        '4,3': { type: 'trap', reward: -1 },
        '0,2': { type: 'wall' },
        '1,2': { type: 'wall' }
      }
    },
    detour5: {
      name: 'Two Rewards 5×5',
      rows: 5, cols: 5,
      gamma: 0.9, living: -0.04, slip: 0.1,
      start: [4, 0],
      cells: {
        '0,0': { type: 'goal', reward: 1 },
        '0,4': { type: 'goal', reward: 2 },
        '2,2': { type: 'trap', reward: -1 },
        '1,1': { type: 'wall' },
        '3,2': { type: 'wall' },
        '3,3': { type: 'wall' }
      }
    },
    maze6: {
      name: 'Maze 6×6',
      rows: 6, cols: 6,
      gamma: 0.95, living: -0.04, slip: 0.15,
      start: [5, 0],
      cells: {
        '0,5': { type: 'goal', reward: 1 },
        '2,5': { type: 'trap', reward: -1 },
        '4,3': { type: 'trap', reward: -1 },
        '1,1': { type: 'wall' },
        '1,2': { type: 'wall' },
        '2,1': { type: 'wall' },
        '3,1': { type: 'wall' },
        '3,3': { type: 'wall' },
        '3,4': { type: 'wall' },
        '4,1': { type: 'wall' },
        '1,4': { type: 'wall' }
      }
    }
  };

  function createGridWorld(opts) {
    const preset = GRID_PRESETS[(opts && opts.preset) || 'classic5'] || GRID_PRESETS.classic5;
    const rows = (opts && opts.rows) || preset.rows;
    const cols = (opts && opts.cols) || preset.cols;
    const cells = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const key = r + ',' + c;
        const spec = (opts && opts.cells && opts.cells[key]) || preset.cells[key];
        if (spec) {
          row.push({ type: spec.type, reward: spec.reward || 0 });
        } else {
          row.push({ type: 'empty', reward: 0 });
        }
      }
      cells.push(row);
    }
    const start = (opts && opts.start) ? opts.start.slice() : preset.start.slice();
    const V = Array.from({ length: rows }, () => Array(cols).fill(0));
    const policy = Array.from({ length: rows }, () => Array(cols).fill(1)); // default Right
    return {
      rows, cols, cells, start,
      gamma: opts && opts.gamma !== undefined ? opts.gamma : preset.gamma,
      living: opts && opts.living !== undefined ? opts.living : preset.living,
      slip: opts && opts.slip !== undefined ? opts.slip : preset.slip,
      V, policy,
      iterations: 0,
      lastDelta: 0,
      converged: false,
      policyStable: false
    };
  }

  function isTerminalCell(cell) {
    return cell.type === 'goal' || cell.type === 'trap';
  }

  function resetGridValues(gw) {
    for (let r = 0; r < gw.rows; r++) {
      for (let c = 0; c < gw.cols; c++) {
        gw.V[r][c] = isTerminalCell(gw.cells[r][c]) ? gw.cells[r][c].reward : 0;
        gw.policy[r][c] = 1;
      }
    }
    gw.iterations = 0;
    gw.lastDelta = 0;
    gw.converged = false;
    gw.policyStable = false;
    return gw;
  }

  function stepOutcome(gw, r, c, dirIdx) {
    const d = DIRS[dirIdx];
    const nr = r + d.dr;
    const nc = c + d.dc;
    if (nr < 0 || nr >= gw.rows || nc < 0 || nc >= gw.cols || gw.cells[nr][nc].type === 'wall') {
      return [r, c];
    }
    return [nr, nc];
  }

  function getTransitions(gw, r, c, actionIdx) {
    const slip = Math.max(0, Math.min(0.8, gw.slip));
    const pMain = 1 - slip;
    const pSide = slip / 2;
    const leftIdx = (actionIdx + 3) % 4;
    const rightIdx = (actionIdx + 1) % 4;
    const out = [];
    const main = stepOutcome(gw, r, c, actionIdx);
    out.push({ r: main[0], c: main[1], prob: pMain, dir: actionIdx });
    if (pSide > 0) {
      const l = stepOutcome(gw, r, c, leftIdx);
      const ri = stepOutcome(gw, r, c, rightIdx);
      out.push({ r: l[0], c: l[1], prob: pSide, dir: leftIdx });
      out.push({ r: ri[0], c: ri[1], prob: pSide, dir: rightIdx });
    }
    return out;
  }

  function computeQ(gw, r, c, actionIdx, Vsrc) {
    const cell = gw.cells[r][c];
    if (cell.type === 'wall') return 0;
    if (isTerminalCell(cell)) return cell.reward;
    const V = Vsrc || gw.V;
    const trans = getTransitions(gw, r, c, actionIdx);
    let q = 0;
    for (let i = 0; i < trans.length; i++) {
      const t = trans[i];
      const nextCell = gw.cells[t.r][t.c];
      const reward = gw.living;
      const nextVal = isTerminalCell(nextCell) ? nextCell.reward : V[t.r][t.c];
      q += t.prob * (reward + gw.gamma * nextVal);
    }
    return q;
  }

  function getAllQ(gw, r, c) {
    return [0, 1, 2, 3].map(a => computeQ(gw, r, c, a));
  }

  function getOptimalActions(gw, r, c, eps) {
    const tol = eps === undefined ? 1e-6 : eps;
    const qs = getAllQ(gw, r, c);
    const maxQ = Math.max.apply(null, qs);
    const best = [];
    for (let a = 0; a < 4; a++) {
      if (Math.abs(qs[a] - maxQ) <= tol) best.push(a);
    }
    return { actions: best, qValues: qs, maxQ };
  }

  function valueIterationStep(gw) {
    const nextV = Array.from({ length: gw.rows }, () => Array(gw.cols).fill(0));
    let maxDelta = 0;
    for (let r = 0; r < gw.rows; r++) {
      for (let c = 0; c < gw.cols; c++) {
        const cell = gw.cells[r][c];
        if (cell.type === 'wall') { nextV[r][c] = 0; continue; }
        if (isTerminalCell(cell)) { nextV[r][c] = cell.reward; continue; }
        let bestQ = -Infinity;
        let bestA = 0;
        for (let a = 0; a < 4; a++) {
          const q = computeQ(gw, r, c, a, gw.V);
          if (q > bestQ + 1e-12) {
            bestQ = q;
            bestA = a;
          }
        }
        nextV[r][c] = bestQ;
        gw.policy[r][c] = bestA;
        const d = Math.abs(bestQ - gw.V[r][c]);
        if (d > maxDelta) maxDelta = d;
      }
    }
    gw.V = nextV;
    gw.iterations += 1;
    gw.lastDelta = maxDelta;
    gw.converged = maxDelta < 1e-6;
    gw.policyStable = gw.converged;
    return { delta: maxDelta, iterations: gw.iterations, converged: gw.converged };
  }

  function valueIterationConverge(gw, maxIter, tol) {
    const limit = maxIter || 500;
    const eps = tol || 1e-6;
    let res = { delta: 0, iterations: gw.iterations, converged: false };
    for (let i = 0; i < limit; i++) {
      res = valueIterationStep(gw);
      if (res.delta < eps) {
        gw.converged = true;
        gw.policyStable = true;
        break;
      }
    }
    return res;
  }

  function policyEvaluation(gw, maxSweeps, tol) {
    const limit = maxSweeps || 200;
    const eps = tol || 1e-6;
    let delta = 0;
    for (let k = 0; k < limit; k++) {
      delta = 0;
      const nextV = Array.from({ length: gw.rows }, () => Array(gw.cols).fill(0));
      for (let r = 0; r < gw.rows; r++) {
        for (let c = 0; c < gw.cols; c++) {
          const cell = gw.cells[r][c];
          if (cell.type === 'wall') { nextV[r][c] = 0; continue; }
          if (isTerminalCell(cell)) { nextV[r][c] = cell.reward; continue; }
          const v = computeQ(gw, r, c, gw.policy[r][c], gw.V);
          nextV[r][c] = v;
          const d = Math.abs(v - gw.V[r][c]);
          if (d > delta) delta = d;
        }
      }
      gw.V = nextV;
      if (delta < eps) break;
    }
    return delta;
  }

  function policyIterationStep(gw) {
    const evalDelta = policyEvaluation(gw, 250, 1e-7);
    let stable = true;
    for (let r = 0; r < gw.rows; r++) {
      for (let c = 0; c < gw.cols; c++) {
        const cell = gw.cells[r][c];
        if (cell.type === 'wall' || isTerminalCell(cell)) continue;
        const oldA = gw.policy[r][c];
        const oldQ = computeQ(gw, r, c, oldA, gw.V);
        let bestA = oldA;
        let bestQ = oldQ;
        for (let a = 0; a < 4; a++) {
          const q = computeQ(gw, r, c, a, gw.V);
          if (q > bestQ + 1e-9) {
            bestQ = q;
            bestA = a;
          }
        }
        if (bestA !== oldA) {
          gw.policy[r][c] = bestA;
          stable = false;
        }
      }
    }
    gw.iterations += 1;
    gw.lastDelta = evalDelta;
    gw.policyStable = stable;
    gw.converged = stable;
    return { delta: evalDelta, iterations: gw.iterations, stable, converged: stable };
  }

  function policyIterationConverge(gw, maxIter) {
    const limit = maxIter || 100;
    let res = { delta: 0, iterations: gw.iterations, stable: false, converged: false };
    for (let i = 0; i < limit; i++) {
      res = policyIterationStep(gw);
      if (res.stable) break;
    }
    return res;
  }

  /* ==========================================================================
     2. CLIFF WALKING — Q-Learning (Off-Policy) vs SARSA (On-Policy)
     ========================================================================== */
  function createCliffWalker(opts) {
    const rows = 4, cols = 12;
    const makeQ = () => Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => [0, 0, 0, 0])
    );
    return {
      rows, cols,
      start: [3, 0],
      goal: [3, 11],
      alpha: opts && opts.alpha !== undefined ? opts.alpha : 0.5,
      gamma: opts && opts.gamma !== undefined ? opts.gamma : 0.99,
      epsilon: opts && opts.epsilon !== undefined ? opts.epsilon : 0.1,
      qTableQ: makeQ(),     // Q-Learning table
      qTableSarsa: makeQ(), // SARSA table
      returnsQ: [],
      returnsSarsa: [],
      fallsQ: 0,
      fallsSarsa: 0,
      episodes: 0,
      rng: createRng((opts && opts.seed) || 42)
    };
  }

  function isCliffCell(r, c) {
    return r === 3 && c >= 1 && c <= 10;
  }

  function cliffEnvStep(r, c, a) {
    const d = DIRS[a];
    const nr = Math.max(0, Math.min(3, r + d.dr));
    const nc = Math.max(0, Math.min(11, c + d.dc));
    if (isCliffCell(nr, nc)) {
      return { r: 3, c: 0, reward: -100, done: false, fell: true };
    }
    if (nr === 3 && nc === 11) {
      return { r: nr, c: nc, reward: 0, done: true, fell: false };
    }
    return { r: nr, c: nc, reward: -1, done: false, fell: false };
  }

  function epsGreedyAction(qRow, epsilon, rng) {
    if (rng() < epsilon) return Math.floor(rng() * 4);
    let maxV = -Infinity;
    const best = [];
    for (let a = 0; a < 4; a++) {
      if (qRow[a] > maxV + 1e-12) {
        maxV = qRow[a];
        best.length = 0;
        best.push(a);
      } else if (Math.abs(qRow[a] - maxV) <= 1e-12) {
        best.push(a);
      }
    }
    return best[Math.floor(rng() * best.length)];
  }

  function runCliffEpisode(cw, maxSteps) {
    const limit = maxSteps || 500;
    // --- Q-Learning (off-policy) ---
    let rq = 3, cq = 0, retQ = 0;
    for (let t = 0; t < limit; t++) {
      const a = epsGreedyAction(cw.qTableQ[rq][cq], cw.epsilon, cw.rng);
      const ns = cliffEnvStep(rq, cq, a);
      retQ += ns.reward;
      if (ns.fell) cw.fallsQ++;
      const maxNext = ns.done ? 0 : Math.max.apply(null, cw.qTableQ[ns.r][ns.c]);
      const tdTarget = ns.reward + cw.gamma * maxNext;
      cw.qTableQ[rq][cq][a] += cw.alpha * (tdTarget - cw.qTableQ[rq][cq][a]);
      rq = ns.r; cq = ns.c;
      if (ns.done) break;
    }
    cw.returnsQ.push(retQ);

    // --- SARSA (on-policy) ---
    let rs = 3, cs = 0, retS = 0;
    let as = epsGreedyAction(cw.qTableSarsa[rs][cs], cw.epsilon, cw.rng);
    for (let t = 0; t < limit; t++) {
      const ns = cliffEnvStep(rs, cs, as);
      retS += ns.reward;
      if (ns.fell) cw.fallsSarsa++;
      const aNext = ns.done ? 0 : epsGreedyAction(cw.qTableSarsa[ns.r][ns.c], cw.epsilon, cw.rng);
      const nextQ = ns.done ? 0 : cw.qTableSarsa[ns.r][ns.c][aNext];
      const tdTarget = ns.reward + cw.gamma * nextQ;
      cw.qTableSarsa[rs][cs][as] += cw.alpha * (tdTarget - cw.qTableSarsa[rs][cs][as]);
      rs = ns.r; cs = ns.c; as = aNext;
      if (ns.done) break;
    }
    cw.returnsSarsa.push(retS);
    cw.episodes += 1;
    return { retQ, retS, episodes: cw.episodes };
  }

  function trainCliffEpisodes(cw, count) {
    for (let i = 0; i < count; i++) runCliffEpisode(cw, 500);
    return cw;
  }

  function traceGreedyPath(qTable, maxSteps) {
    const limit = maxSteps || 40;
    const path = [[3, 0]];
    const seen = new Set(['3,0']);
    let r = 3, c = 0;
    let fell = false;
    let reached = false;
    for (let t = 0; t < limit; t++) {
      const qRow = qTable[r][c];
      let bestA = 0, bestV = qRow[0];
      for (let a = 1; a < 4; a++) {
        if (qRow[a] > bestV + 1e-12) { bestV = qRow[a]; bestA = a; }
      }
      const ns = cliffEnvStep(r, c, bestA);
      if (ns.fell) { fell = true; break; }
      path.push([ns.r, ns.c]);
      if (ns.done) { reached = true; break; }
      const k = ns.r + ',' + ns.c;
      if (seen.has(k)) break;
      seen.add(k);
      r = ns.r; c = ns.c;
    }
    return { path, fell, reached };
  }

  /* ==========================================================================
     3. MULTI-ARMED BANDITS — ε-Greedy, Optimistic, UCB1, Thompson Sampling
     ========================================================================== */
  const BANDIT_PRESETS = {
    standard: { name: 'Standard 5-Arm', probs: [0.15, 0.35, 0.55, 0.78, 0.42] },
    close: { name: 'Close Arms (Hard)', probs: [0.48, 0.52, 0.55, 0.62, 0.50] },
    needle: { name: 'One Winner', probs: [0.10, 0.12, 0.14, 0.15, 0.85] },
    balanced: { name: 'Wide Spread', probs: [0.05, 0.25, 0.50, 0.70, 0.90] }
  };

  function runBanditSimulation(opts) {
    const probs = (opts && opts.probs ? opts.probs : BANDIT_PRESETS.standard.probs)
      .map(p => Math.max(0.01, Math.min(0.99, Number(p) || 0.5)));
    const K = probs.length;
    const steps = Math.max(50, Math.min(5000, (opts && opts.steps) || 1000));
    const runs = Math.max(1, Math.min(50, (opts && opts.runs) || 10));
    const epsilon = opts && opts.epsilon !== undefined ? opts.epsilon : 0.1;
    const optInit = opts && opts.optInit !== undefined ? opts.optInit : 2.0;
    const ucbC = opts && opts.ucbC !== undefined ? opts.ucbC : 1.4;
    const seed = (opts && opts.seed) || 1337;

    let bestP = -1, bestArm = 0;
    for (let i = 0; i < K; i++) {
      if (probs[i] > bestP) { bestP = probs[i]; bestArm = i; }
    }

    const algos = ['random', 'egreedy', 'optimistic', 'ucb1', 'thompson'];
    const labels = {
      random: 'Random',
      egreedy: 'ε-Greedy (ε=' + epsilon.toFixed(2) + ')',
      optimistic: 'Optimistic (Q₀=' + optInit.toFixed(1) + ')',
      ucb1: 'UCB1 (c=' + ucbC.toFixed(2) + ')',
      thompson: 'Thompson (Beta)'
    };

    const cumRegret = {};
    const optPct = {};
    const armCounts = {};
    const armWins = {};
    algos.forEach(a => {
      cumRegret[a] = new Array(steps).fill(0);
      optPct[a] = new Array(steps).fill(0);
      armCounts[a] = new Array(K).fill(0);
      armWins[a] = new Array(K).fill(0);
    });

    for (let run = 0; run < runs; run++) {
      const rng = createRng(seed + run * 7919);
      // Pre-generate uniform outcome matrix so all algorithms face identical coin flips per step/arm
      const rolls = new Array(steps);
      for (let t = 0; t < steps; t++) {
        rolls[t] = rng();
      }
      const algoRngs = {};
      algos.forEach((a, idx) => { algoRngs[a] = createRng(seed + run * 3571 + idx * 101); });

      algos.forEach(algo => {
        const N = new Array(K).fill(0);
        const Q = new Array(K).fill(algo === 'optimistic' ? optInit : 0);
        const alpha = new Array(K).fill(1);
        const beta = new Array(K).fill(1);
        const aRng = algoRngs[algo];
        let reg = 0;
        let optSum = 0;

        for (let t = 0; t < steps; t++) {
          let arm = 0;
          if (algo === 'random') {
            arm = Math.floor(aRng() * K);
          } else if (algo === 'egreedy') {
            if (aRng() < epsilon) {
              arm = Math.floor(aRng() * K);
            } else {
              let best = -Infinity;
              const ties = [];
              for (let i = 0; i < K; i++) {
                if (Q[i] > best + 1e-12) { best = Q[i]; ties.length = 0; ties.push(i); }
                else if (Math.abs(Q[i] - best) <= 1e-12) ties.push(i);
              }
              arm = ties[Math.floor(aRng() * ties.length)];
            }
          } else if (algo === 'optimistic') {
            let best = -Infinity;
            const ties = [];
            for (let i = 0; i < K; i++) {
              if (Q[i] > best + 1e-12) { best = Q[i]; ties.length = 0; ties.push(i); }
              else if (Math.abs(Q[i] - best) <= 1e-12) ties.push(i);
            }
            arm = ties[Math.floor(aRng() * ties.length)];
          } else if (algo === 'ucb1') {
            if (t < K) {
              arm = t;
            } else {
              let best = -Infinity;
              for (let i = 0; i < K; i++) {
                const u = Q[i] + ucbC * Math.sqrt(Math.log(t + 1) / Math.max(1, N[i]));
                if (u > best) { best = u; arm = i; }
              }
            }
          } else if (algo === 'thompson') {
            let best = -Infinity;
            for (let i = 0; i < K; i++) {
              const sample = sampleBeta(alpha[i], beta[i], aRng);
              if (sample > best) { best = sample; arm = i; }
            }
          }

          const reward = rolls[t] < probs[arm] ? 1 : 0;
          N[arm] += 1;
          Q[arm] += (reward - Q[arm]) / (algo === 'optimistic' ? Math.max(1, N[arm] + 1) : N[arm]);
          if (algo === 'thompson') {
            if (reward === 1) alpha[arm] += 1;
            else beta[arm] += 1;
          }

          reg += (bestP - probs[arm]);
          if (arm === bestArm) optSum += 1;
          cumRegret[algo][t] += reg / runs;
          optPct[algo][t] += (optSum / (t + 1)) * 100 / runs;
          armCounts[algo][arm] += 1 / runs;
          armWins[algo][arm] += reward / runs;
        }
      });
    }

    const finalRegret = {};
    algos.forEach(a => { finalRegret[a] = cumRegret[a][steps - 1]; });
    return {
      probs, K, steps, runs, bestArm, bestP,
      algos, labels, cumRegret, optPct, armCounts, armWins, finalRegret
    };
  }

  /* ==========================================================================
     4. TD(0), MONTE CARLO & N-STEP TD — Random Walk MRP
     ========================================================================== */
  function trueRandomWalkValues(numStates, gamma) {
    // States 1..numStates, terminal 0 (reward 0), terminal numStates+1 (reward 1)
    // Solve (I - gamma * P) V = r via Gaussian elimination
    const n = numStates;
    const A = Array.from({ length: n }, () => Array(n + 1).fill(0));
    for (let i = 0; i < n; i++) {
      A[i][i] = 1;
      if (i > 0) A[i][i - 1] = -0.5 * gamma;
      if (i < n - 1) A[i][i + 1] = -0.5 * gamma;
      A[i][n] = (i === n - 1) ? 0.5 : 0; // reward 1 on transitioning right from rightmost state
    }
    for (let i = 0; i < n; i++) {
      let maxR = i;
      for (let k = i + 1; k < n; k++) {
        if (Math.abs(A[k][i]) > Math.abs(A[maxR][i])) maxR = k;
      }
      const tmp = A[i]; A[i] = A[maxR]; A[maxR] = tmp;
      const piv = A[i][i];
      for (let j = i; j <= n; j++) A[i][j] /= piv;
      for (let k = 0; k < n; k++) {
        if (k === i) continue;
        const f = A[k][i];
        for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j];
      }
    }
    return A.map(row => row[n]);
  }

  function rmsError(V, Vtrue) {
    let s = 0;
    for (let i = 0; i < Vtrue.length; i++) {
      const d = V[i] - Vtrue[i];
      s += d * d;
    }
    return Math.sqrt(s / Vtrue.length);
  }

  function generateRandomWalkEpisode(numStates, rng) {
    const start = Math.floor(numStates / 2); // middle state (0-indexed: 2 for 5 states, 3 for 7)
    const states = [start];
    const rewards = [];
    let s = start;
    for (let t = 0; t < 300; t++) {
      const dir = rng() < 0.5 ? -1 : 1;
      const ns = s + dir;
      if (ns < 0) {
        rewards.push(0);
        states.push(-1);
        break;
      }
      if (ns >= numStates) {
        rewards.push(1);
        states.push(numStates);
        break;
      }
      rewards.push(0);
      states.push(ns);
      s = ns;
    }
    return { states, rewards };
  }

  function runTDvsMC(opts) {
    const numStates = (opts && opts.numStates) || 5;
    const alpha = opts && opts.alpha !== undefined ? opts.alpha : 0.1;
    const gamma = opts && opts.gamma !== undefined ? opts.gamma : 1.0;
    const nStep = Math.max(1, Math.min(16, (opts && opts.nStep) || 3));
    const episodes = Math.max(10, Math.min(300, (opts && opts.episodes) || 100));
    const runs = Math.max(1, Math.min(40, (opts && opts.runs) || 20));
    const seed = (opts && opts.seed) || 2025;

    const Vtrue = trueRandomWalkValues(numStates, gamma);
    const rmsMC = new Array(episodes).fill(0);
    const rmsTD = new Array(episodes).fill(0);
    const rmsN = new Array(episodes).fill(0);
    const vMCavg = new Array(numStates).fill(0);
    const vTDavg = new Array(numStates).fill(0);
    const vNavg = new Array(numStates).fill(0);
    let sampleTrace = [];

    for (let run = 0; run < runs; run++) {
      const rng = createRng(seed + run * 4999);
      const vMC = new Array(numStates).fill(0.5);
      const vTD = new Array(numStates).fill(0.5);
      const vN = new Array(numStates).fill(0.5);

      for (let ep = 0; ep < episodes; ep++) {
        const { states, rewards } = generateRandomWalkEpisode(numStates, rng);
        const T = rewards.length;

        // Capture a clean trace from run 0, episode 0
        if (run === 0 && ep === episodes - 1) {
          sampleTrace = [];
          const Garr = new Array(T).fill(0);
          let g = 0;
          for (let t = T - 1; t >= 0; t--) {
            g = rewards[t] + gamma * g;
            Garr[t] = g;
          }
          for (let t = 0; t < T; t++) {
            const s = states[t];
            const ns = states[t + 1];
            const vNext = (ns < 0 || ns >= numStates) ? 0 : vTD[ns];
            const tdTarget = rewards[t] + gamma * vNext;
            let nRet = 0;
            const end = Math.min(T, t + nStep);
            for (let k = t; k < end; k++) nRet += Math.pow(gamma, k - t) * rewards[k];
            if (end < T) {
              const sEnd = states[end];
              const vEnd = (sEnd < 0 || sEnd >= numStates) ? 0 : vN[sEnd];
              nRet += Math.pow(gamma, nStep) * vEnd;
            }
            sampleTrace.push({
              t, state: s, nextState: ns, reward: rewards[t],
              vBefore: vTD[s],
              mcTarget: Garr[t],
              tdTarget,
              nTarget: nRet,
              tdError: tdTarget - vTD[s]
            });
          }
        }

        // TD(0) update
        for (let t = 0; t < T; t++) {
          const s = states[t];
          const ns = states[t + 1];
          const vNext = (ns < 0 || ns >= numStates) ? 0 : vTD[ns];
          vTD[s] += alpha * (rewards[t] + gamma * vNext - vTD[s]);
        }

        // Every-visit Monte Carlo update
        let G = 0;
        for (let t = T - 1; t >= 0; t--) {
          G = rewards[t] + gamma * G;
          const s = states[t];
          vMC[s] += alpha * (G - vMC[s]);
        }

        // n-step TD update
        for (let t = 0; t < T; t++) {
          let Gn = 0;
          const end = Math.min(T, t + nStep);
          for (let k = t; k < end; k++) Gn += Math.pow(gamma, k - t) * rewards[k];
          if (end < T) {
            const sEnd = states[end];
            Gn += Math.pow(gamma, nStep) * ((sEnd < 0 || sEnd >= numStates) ? 0 : vN[sEnd]);
          }
          vN[states[t]] += alpha * (Gn - vN[states[t]]);
        }

        rmsMC[ep] += rmsError(vMC, Vtrue) / runs;
        rmsTD[ep] += rmsError(vTD, Vtrue) / runs;
        rmsN[ep] += rmsError(vN, Vtrue) / runs;
      }

      for (let i = 0; i < numStates; i++) {
        vMCavg[i] += vMC[i] / runs;
        vTDavg[i] += vTD[i] / runs;
        vNavg[i] += vN[i] / runs;
      }
    }

    const stateNames = Array.from({ length: numStates }, (_, i) => String.fromCharCode(65 + i));
    return {
      numStates, stateNames, alpha, gamma, nStep, episodes, runs,
      Vtrue, vMC: vMCavg, vTD: vTDavg, vN: vNavg,
      rmsMC, rmsTD, rmsN, sampleTrace
    };
  }

  /* ==========================================================================
     5. MINIMAX & ALPHA-BETA PRUNING TREE ENGINE
     ========================================================================== */
  const TREE_PRESETS = {
    classic3: {
      name: 'Classic 3-Ply (8 Leaves)',
      depth: 3, branching: 2,
      leaves: [3, 5, 6, 9, 1, 2, 0, -1]
    },
    deepCutoff3: {
      name: 'Heavy Pruning 3-Ply',
      depth: 3, branching: 2,
      leaves: [8, 6, 9, 12, 2, 5, 1, 3]
    },
    worstOrder3: {
      name: 'Worst Ordering 3-Ply',
      depth: 3, branching: 2,
      leaves: [1, 2, 3, 4, 5, 6, 7, 8]
    },
    bestOrder3: {
      name: 'Best Ordering 3-Ply',
      depth: 3, branching: 2,
      leaves: [8, 7, 6, 5, 4, 3, 2, 1]
    },
    deep4: {
      name: '4-Ply Tree (16 Leaves)',
      depth: 4, branching: 2,
      leaves: [10, 4, 6, 14, 5, 8, 2, 7, 9, 3, 1, 11, 12, 0, -2, 15]
    }
  };

  function buildGameTree(leaves, depth, branching) {
    const b = branching || 2;
    let nextId = 0;
    let leafIdx = 0;
    function makeNode(d) {
      const id = nextId++;
      const isMax = (d % 2 === 0);
      if (d === depth) {
        const val = leaves[leafIdx] !== undefined ? Number(leaves[leafIdx]) : 0;
        leafIdx++;
        return { id, depth: d, isMax, isLeaf: true, value: val, children: [], leafIndex: leafIdx - 1 };
      }
      const children = [];
      for (let i = 0; i < b; i++) children.push(makeNode(d + 1));
      return { id, depth: d, isMax, isLeaf: false, value: null, children };
    }
    return makeNode(0);
  }

  function cloneTree(node) {
    return {
      id: node.id,
      depth: node.depth,
      isMax: node.isMax,
      isLeaf: node.isLeaf,
      value: node.value,
      leafIndex: node.leafIndex,
      children: node.children.map(cloneTree)
    };
  }

  function runMinimaxTrace(leaves, depth, branching) {
    const root = buildGameTree(leaves, depth, branching);
    const events = [];
    let evaluated = 0;
    const nodeValues = {};
    const bestChild = {};

    function dfs(node) {
      evaluated++;
      events.push({ type: 'visit', nodeId: node.id, isMax: node.isMax, note: node.isLeaf ? `Read leaf score ${node.value}` : `Enter ${node.isMax ? 'MAX' : 'MIN'} node` });
      if (node.isLeaf) {
        nodeValues[node.id] = node.value;
        events.push({ type: 'value', nodeId: node.id, value: node.value, note: `Leaf returns ${node.value}` });
        return node.value;
      }
      let best = node.isMax ? -Infinity : Infinity;
      let chosen = node.children[0].id;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        const v = dfs(child);
        if (node.isMax ? v > best : v < best) {
          best = v;
          chosen = child.id;
        }
        events.push({ type: 'update', nodeId: node.id, childId: child.id, value: best, note: `${node.isMax ? 'MAX' : 'MIN'} updates best → ${best}` });
      }
      nodeValues[node.id] = best;
      bestChild[node.id] = chosen;
      events.push({ type: 'done', nodeId: node.id, value: best, bestChild: chosen, note: `Node finalized at ${best}` });
      return best;
    }

    const rootValue = dfs(root);
    const pv = [];
    let cur = root;
    while (cur) {
      pv.push(cur.id);
      if (cur.isLeaf) break;
      const cid = bestChild[cur.id];
      cur = cur.children.find(ch => ch.id === cid);
    }
    return { root, rootValue, evaluated, nodeValues, bestChild, pv, events };
  }

  function markSubtreePruned(node, prunedSet) {
    prunedSet.add(node.id);
    for (let i = 0; i < node.children.length; i++) markSubtreePruned(node.children[i], prunedSet);
  }

  function runAlphaBetaTrace(leaves, depth, branching) {
    const root = buildGameTree(leaves, depth, branching);
    const events = [];
    let evaluated = 0;
    let cutoffs = 0;
    const nodeValues = {};
    const nodeBounds = {};
    const bestChild = {};
    const prunedIds = new Set();

    function ab(node, alpha, beta) {
      evaluated++;
      nodeBounds[node.id] = { alpha, beta };
      events.push({
        type: 'visit', nodeId: node.id, isMax: node.isMax, alpha, beta,
        note: node.isLeaf ? `Read leaf score ${node.value}` : `Enter ${node.isMax ? 'MAX' : 'MIN'} [α=${fmtInf(alpha)}, β=${fmtInf(beta)}]`
      });
      if (node.isLeaf) {
        nodeValues[node.id] = node.value;
        events.push({ type: 'value', nodeId: node.id, value: node.value, alpha, beta, note: `Leaf returns ${node.value}` });
        return node.value;
      }
      let best = node.isMax ? -Infinity : Infinity;
      let chosen = node.children[0].id;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        const v = ab(child, alpha, beta);
        if (node.isMax) {
          if (v > best) { best = v; chosen = child.id; }
          if (v > alpha) alpha = v;
        } else {
          if (v < best) { best = v; chosen = child.id; }
          if (v < beta) beta = v;
        }
        nodeBounds[node.id] = { alpha, beta };
        events.push({
          type: 'update', nodeId: node.id, childId: child.id, value: best, alpha, beta,
          note: `${node.isMax ? 'MAX' : 'MIN'} → v=${best}, [α=${fmtInf(alpha)}, β=${fmtInf(beta)}]`
        });
        if (alpha >= beta && i < node.children.length - 1) {
          cutoffs++;
          const prunedList = [];
          for (let j = i + 1; j < node.children.length; j++) {
            markSubtreePruned(node.children[j], prunedIds);
            prunedList.push(node.children[j].id);
          }
          events.push({
            type: 'prune', nodeId: node.id, prunedChildren: prunedList,
            alpha, beta, value: best,
            note: `PRUNE! α (${fmtInf(alpha)}) ≥ β (${fmtInf(beta)}) → skip ${prunedList.length} remaining branch(es)`
          });
          break;
        }
      }
      nodeValues[node.id] = best;
      bestChild[node.id] = chosen;
      events.push({
        type: 'done', nodeId: node.id, value: best, bestChild: chosen, alpha, beta,
        note: `Node finalized at ${best}`
      });
      return best;
    }

    const rootValue = ab(root, -Infinity, Infinity);
    const pv = [];
    let cur = root;
    while (cur) {
      pv.push(cur.id);
      if (cur.isLeaf) break;
      const cid = bestChild[cur.id];
      cur = cur.children.find(ch => ch.id === cid);
    }
    return {
      root, rootValue, evaluated, cutoffs,
      nodeValues, nodeBounds, bestChild,
      prunedIds: Array.from(prunedIds),
      pv, events
    };
  }

  function fmtInf(v) {
    if (v === Infinity) return '+∞';
    if (v === -Infinity) return '−∞';
    return String(v);
  }

  /* ==========================================================================
     6. PLAYABLE TIC-TAC-TOE AI (Minimax + Alpha-Beta)
     ========================================================================== */
  const TTT_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  function checkTTTWinner(board) {
    for (let i = 0; i < TTT_LINES.length; i++) {
      const [a, b, c] = TTT_LINES[i];
      if (board[a] && board[a] === board[b] && board[b] === board[c]) {
        return { winner: board[a], line: TTT_LINES[i] };
      }
    }
    if (board.every(cell => cell !== null && cell !== '')) {
      return { winner: 'D', line: null };
    }
    return { winner: null, line: null };
  }

  function evaluateTTTMoves(board, player, mode) {
    // player is 'X' (maximizing +1) or 'O' (minimizing -1)
    const opp = player === 'X' ? 'O' : 'X';
    const algo = mode || 'alphabeta';
    const isMaxPlayer = (player === 'X');
    let nodes = 0;

    function minimaxScore(b, turn, depth, alpha, beta, useAB, maxDepth) {
      nodes++;
      const res = checkTTTWinner(b);
      if (res.winner === 'X') return { score: 1, dist: depth };
      if (res.winner === 'O') return { score: -1, dist: depth };
      if (res.winner === 'D') return { score: 0, dist: depth };
      if (maxDepth !== null && depth >= maxDepth) {
        return { score: 0, dist: depth };
      }

      const maxim = (turn === 'X');
      let best = { score: maxim ? -Infinity : Infinity, dist: maxim ? Infinity : -Infinity };
      for (let i = 0; i < 9; i++) {
        if (b[i]) continue;
        b[i] = turn;
        const r = minimaxScore(b, turn === 'X' ? 'O' : 'X', depth + 1, alpha, beta, useAB, maxDepth);
        b[i] = null;

        // Prefer faster wins and slower losses while keeping exact +1/0/-1 score
        const better = maxim
          ? (r.score > best.score || (r.score === best.score && (r.score > 0 ? r.dist < best.dist : r.dist > best.dist)))
          : (r.score < best.score || (r.score === best.score && (r.score < 0 ? r.dist < best.dist : r.dist > best.dist)));
        if (better) best = r;

        if (useAB) {
          if (maxim) {
            if (r.score > alpha) alpha = r.score;
          } else {
            if (r.score < beta) beta = r.score;
          }
          if (alpha > beta) break; // strict > keeps tie-breaking distance exact
        }
      }
      return best;
    }

    const useAB = (algo === 'alphabeta');
    const maxDepth = (algo === 'weak') ? 2 : null;
    const moves = [];
    for (let i = 0; i < 9; i++) {
      if (board[i]) continue;
      const copy = board.slice();
      copy[i] = player;
      const res = minimaxScore(copy, opp, 1, -Infinity, Infinity, useAB, maxDepth);
      moves.push({ idx: i, score: res.score, dist: res.dist });
    }

    // Sort best first from player's perspective
    moves.sort((a, b) => {
      if (isMaxPlayer) {
        if (b.score !== a.score) return b.score - a.score;
        return a.score > 0 ? a.dist - b.dist : b.dist - a.dist;
      } else {
        if (a.score !== b.score) return a.score - b.score;
        return a.score < 0 ? a.dist - b.dist : b.dist - a.dist;
      }
    });

    const bestMove = moves.length ? moves[0].idx : -1;
    return { moves, bestMove, nodes, mode: algo };
  }

  function pickTTTMove(board, player, mode, rng) {
    const empty = [];
    for (let i = 0; i < 9; i++) if (!board[i]) empty.push(i);
    if (!empty.length) return { move: -1, eval: null };
    if (mode === 'random') {
      const r = rng || Math.random;
      return { move: empty[Math.floor(r() * empty.length)], eval: evaluateTTTMoves(board, player, 'alphabeta') };
    }
    const ev = evaluateTTTMoves(board, player, mode);
    if (mode === 'weak') {
      const r = rng || Math.random;
      // 45% chance to pick second-best move so beginners can beat it
      if (ev.moves.length > 1 && r() < 0.45) {
        return { move: ev.moves[1].idx, eval: ev };
      }
    }
    return { move: ev.bestMove, eval: ev };
  }

  /* ==========================================================================
     7. MCTS (MONTE CARLO TREE SEARCH) EXPLORER
     ========================================================================== */
  const MCTS_PRESETS = {
    asymmetric: {
      name: 'Asymmetric Decision Tree',
      // True rollout win probabilities for leaf nodes (8 leaves, 2 choices at each level for depth 3)
      leafProbs: [0.32, 0.45, 0.25, 0.88, 0.55, 0.40, 0.72, 0.20]
    },
    trap: {
      name: 'Deceptive Left Branch',
      leafProbs: [0.60, 0.15, 0.20, 0.22, 0.45, 0.92, 0.65, 0.30]
    },
    balanced: {
      name: 'Close Competition',
      leafProbs: [0.48, 0.52, 0.55, 0.46, 0.50, 0.68, 0.44, 0.51]
    }
  };

  function createMCTSTree(presetKey, cVal, seed) {
    const preset = MCTS_PRESETS[presetKey] || MCTS_PRESETS.asymmetric;
    const probs = preset.leafProbs;
    let id = 0;
    function makeHidden(depth, lo, hi, label) {
      const node = {
        id: id++,
        label,
        depth,
        lo, hi,
        trueProb: probs.slice(lo, hi + 1).reduce((a, b) => a + b, 0) / (hi - lo + 1),
        N: 0,
        W: 0,
        parent: null,
        children: [],
        expanded: false,
        potentialChildren: []
      };
      if (depth < 3) {
        const mid = Math.floor((lo + hi) / 2);
        node.potentialChildren = [
          { label: label === 'Root' ? 'L' : label + 'L', depth: depth + 1, lo, hi: mid },
          { label: label === 'Root' ? 'R' : label + 'R', depth: depth + 1, lo: mid + 1, hi }
        ];
      }
      return node;
    }
    const root = makeHidden(0, 0, probs.length - 1, 'Root');
    return {
      root,
      nodes: [root],
      leafProbs: probs.slice(),
      c: cVal !== undefined ? cVal : Math.SQRT2,
      iterations: 0,
      rng: createRng(seed || 777),
      nextId: 1,
      lastTrace: null
    };
  }

  function ucb1Score(child, parentN, c) {
    if (child.N === 0) return Infinity;
    const exploit = child.W / child.N;
    const explore = c * Math.sqrt(Math.log(Math.max(1, parentN)) / child.N);
    return exploit + explore;
  }

  function mctsStep(tree) {
    const trace = {
      selectedPath: [tree.root.id],
      ucbSteps: [],
      expandedId: null,
      rolloutNodeId: null,
      rolloutLeafIdx: null,
      rolloutProb: 0,
      reward: 0,
      backpropIds: []
    };

    // 1. SELECTION
    let node = tree.root;
    while (node.potentialChildren.length === 0 && node.children.length > 0) {
      let bestChild = node.children[0];
      let bestScore = -Infinity;
      const details = [];
      for (let i = 0; i < node.children.length; i++) {
        const ch = node.children[i];
        const sc = ucb1Score(ch, node.N, tree.c);
        details.push({
          id: ch.id, label: ch.label, N: ch.N, W: ch.W,
          exploit: ch.N > 0 ? ch.W / ch.N : 0,
          explore: ch.N > 0 ? tree.c * Math.sqrt(Math.log(Math.max(1, node.N)) / ch.N) : Infinity,
          ucb: sc
        });
        if (sc > bestScore) { bestScore = sc; bestChild = ch; }
      }
      trace.ucbSteps.push({ parentId: node.id, parentLabel: node.label, parentN: node.N, chosenId: bestChild.id, details });
      node = bestChild;
      trace.selectedPath.push(node.id);
    }

    // 2. EXPANSION (if not terminal leaf and still has unexpanded children)
    if (node.potentialChildren.length > 0) {
      const spec = node.potentialChildren.shift();
      const child = {
        id: tree.nextId++,
        label: spec.label,
        depth: spec.depth,
        lo: spec.lo,
        hi: spec.hi,
        trueProb: tree.leafProbs.slice(spec.lo, spec.hi + 1).reduce((a, b) => a + b, 0) / (spec.hi - spec.lo + 1),
        N: 0,
        W: 0,
        parent: node.id,
        children: [],
        potentialChildren: spec.depth < 3 ? [
          { label: spec.label + 'L', depth: spec.depth + 1, lo: spec.lo, hi: Math.floor((spec.lo + spec.hi) / 2) },
          { label: spec.label + 'R', depth: spec.depth + 1, lo: Math.floor((spec.lo + spec.hi) / 2) + 1, hi: spec.hi }
        ] : []
      };
      node.children.push(child);
      tree.nodes.push(child);
      node = child;
      trace.expandedId = child.id;
      trace.selectedPath.push(child.id);
    }

    // 3. SIMULATION (random rollout inside node's reachable leaf range)
    const span = node.hi - node.lo + 1;
    const leafIdx = node.lo + Math.floor(tree.rng() * span);
    const p = tree.leafProbs[leafIdx];
    const reward = tree.rng() < p ? 1 : 0;
    trace.rolloutNodeId = node.id;
    trace.rolloutLeafIdx = leafIdx;
    trace.rolloutProb = p;
    trace.reward = reward;

    // 4. BACKPROPAGATION
    let cur = node;
    while (cur) {
      cur.N += 1;
      cur.W += reward;
      trace.backpropIds.push(cur.id);
      cur = cur.parent !== null ? tree.nodes.find(n => n.id === cur.parent) : null;
    }

    tree.iterations += 1;
    tree.lastTrace = trace;
    return trace;
  }

  function mctsRunMany(tree, count) {
    let last = null;
    for (let i = 0; i < count; i++) last = mctsStep(tree);
    return last;
  }

  /* ==========================================================================
     8. POLICY GRADIENT, SOFTMAX, ENTROPY & PPO CLIPPED OBJECTIVE
     ========================================================================== */
  function softmaxPolicy(logits, temp) {
    const t = Math.max(0.05, temp || 1);
    const scaled = logits.map(z => z / t);
    const m = Math.max.apply(null, scaled);
    const exps = scaled.map(s => Math.exp(s - m));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map(e => e / sum);
  }

  function policyEntropy(probs) {
    let h = 0;
    for (let i = 0; i < probs.length; i++) {
      if (probs[i] > 1e-12) h -= probs[i] * Math.log(probs[i]);
    }
    return h;
  }

  function policyGradientStats(logits, advantages, temp, entropyBeta) {
    const t = Math.max(0.05, temp || 1);
    const beta = entropyBeta !== undefined ? entropyBeta : 0.05;
    const probs = softmaxPolicy(logits, t);
    const entropy = policyEntropy(probs);
    const expectedAdv = probs.reduce((s, p, i) => s + p * advantages[i], 0);
    // Exact expected gradient w.r.t. logit z_k of E_pi[A] + beta * H(pi):
    // d/dz_k E[A] = (1/t) * pi_k * (A_k - E[A])
    // d/dz_k H(pi) = -(1/t) * pi_k * (log pi_k + H(pi))
    const gradAdv = probs.map((p, i) => (p * (advantages[i] - expectedAdv)) / t);
    const gradEnt = probs.map((p) => (-p * (Math.log(Math.max(1e-12, p)) + entropy)) / t);
    const gradTotal = gradAdv.map((g, i) => g + beta * gradEnt[i]);
    return { probs, entropy, maxEntropy: Math.log(probs.length), expectedAdv, gradAdv, gradEnt, gradTotal };
  }

  function ppoClipObjective(ratio, advantage, epsilon) {
    const eps = Math.max(0.01, Math.min(0.6, epsilon !== undefined ? epsilon : 0.2));
    const unclipped = ratio * advantage;
    const clippedRatio = Math.max(1 - eps, Math.min(1 + eps, ratio));
    const clipped = clippedRatio * advantage;
    return {
      ratio,
      clippedRatio,
      unclipped,
      clipped,
      objective: Math.min(unclipped, clipped),
      isClipped: Math.abs(clippedRatio - ratio) > 1e-12 && clipped < unclipped
    };
  }

  /* ---------- Export ---------- */
  global.RLEngines = {
    createRng,
    sampleBeta,
    DIRS,
    GRID_PRESETS,
    createGridWorld,
    resetGridValues,
    getTransitions,
    computeQ,
    getAllQ,
    getOptimalActions,
    valueIterationStep,
    valueIterationConverge,
    policyEvaluation,
    policyIterationStep,
    policyIterationConverge,
    createCliffWalker,
    isCliffCell,
    cliffEnvStep,
    runCliffEpisode,
    trainCliffEpisodes,
    traceGreedyPath,
    BANDIT_PRESETS,
    runBanditSimulation,
    trueRandomWalkValues,
    rmsError,
    runTDvsMC,
    TREE_PRESETS,
    runMinimaxTrace,
    runAlphaBetaTrace,
    fmtInf,
    checkTTTWinner,
    evaluateTTTMoves,
    pickTTTMove,
    MCTS_PRESETS,
    createMCTSTree,
    ucb1Score,
    mctsStep,
    mctsRunMany,
    softmaxPolicy,
    policyEntropy,
    policyGradientStats,
    ppoClipObjective
  };
})(typeof window !== 'undefined' ? window : globalThis);
