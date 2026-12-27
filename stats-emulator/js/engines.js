/* ============================================================================
   Queueing Theory, Experimentation & Metrics Studio — Exact Math & Sim Engines
   Zero-dependency, 100% offline, deterministic seeded PRNG.
   Exports: window.StatsEngines
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     Seeded PRNG (Mulberry32) & Random Samplers
     -------------------------------------------------------------------------- */
  function createRng(seed) {
    let a = (Number(seed) >>> 0) || 0x12345678;
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randExp(rng, rate) {
    if (rate <= 0) return Infinity;
    const u = Math.max(1e-12, 1 - rng());
    return -Math.log(u) / rate;
  }

  function randNormal(rng) {
    let u1 = 0;
    let u2 = 0;
    while (u1 <= 1e-12) u1 = rng();
    u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  function randTriangular(rng, min, mode, max) {
    const lo = Number(min);
    const md = Math.min(Math.max(Number(mode), lo), Number(max));
    const hi = Math.max(Number(max), lo);
    if (hi <= lo) return lo;
    const fc = (md - lo) / (hi - lo);
    const u = rng();
    if (u < fc) {
      return lo + Math.sqrt(u * (hi - lo) * (md - lo));
    }
    return hi - Math.sqrt((1 - u) * (hi - lo) * (hi - md));
  }

  function randBinomial(rng, n, p) {
    if (n <= 0 || p <= 0) return 0;
    if (p >= 1) return n;
    if (n <= 40) {
      let s = 0;
      for (let i = 0; i < n; i++) if (rng() < p) s++;
      return s;
    }
    const mean = n * p;
    const sd = Math.sqrt(n * p * (1 - p));
    if (sd < 3) {
      // Exact Poisson fallback for very small np
      const L = Math.exp(-mean);
      let k = 0;
      let prod = 1;
      do {
        k++;
        prod *= rng();
      } while (prod > L && k < n + 1);
      return Math.min(n, k - 1);
    }
    const val = Math.round(mean + sd * randNormal(rng));
    return Math.min(n, Math.max(0, val));
  }

  /* --------------------------------------------------------------------------
     Special Math & Distribution Functions
     -------------------------------------------------------------------------- */
  const SQRT2 = Math.SQRT2;
  const SQRT2PI = Math.sqrt(2 * Math.PI);

  // Abramowitz & Stegun 7.1.26 (|error| < 1.5e-7)
  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * ax);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-ax * ax);
    return sign * y;
  }

  function normPdf(x) {
    return Math.exp(-0.5 * x * x) / SQRT2PI;
  }

  function normCdf(x) {
    return 0.5 * (1 + erf(x / SQRT2));
  }

  // Peter J. Acklam's rational approximation (relative error < 1.15e-9)
  function normInv(p) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const pLow = 0.02425;
    const pHigh = 1 - pLow;
    let q, r;
    if (p < pLow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
             ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= pHigh) {
      q = p - 0.5;
      r = q * q;
      return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
             (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  // Exact survival function for Chi-Square with df = 1: P(X >= x2) = 1 - erf(sqrt(x2/2))
  function chi2PValue1df(x2) {
    if (!Number.isFinite(x2) || x2 <= 0) return 1;
    const z = Math.sqrt(x2);
    return Math.max(0, 2 * (1 - normCdf(z)));
  }

  function percentile(sorted, p) {
    if (!sorted.length) return 0;
    if (sorted.length === 1) return sorted[0];
    const idx = (Math.min(100, Math.max(0, p)) / 100) * (sorted.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    const frac = idx - lo;
    return sorted[lo] * (1 - frac) + sorted[hi] * frac;
  }

  function summaryStats(values) {
    const clean = values.filter(v => Number.isFinite(v));
    const n = clean.length;
    if (!n) {
      return { n: 0, mean: 0, median: 0, std: 0, min: 0, max: 0, p25: 0, p50: 0, p75: 0, p90: 0, p95: 0, p99: 0, iqr: 0, outliers: 0, skew: 0 };
    }
    const sorted = clean.slice().sort((a, b) => a - b);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += sorted[i];
    const mean = sum / n;
    let m2 = 0;
    let m3 = 0;
    for (let i = 0; i < n; i++) {
      const d = sorted[i] - mean;
      m2 += d * d;
      m3 += d * d * d;
    }
    const variance = n > 1 ? m2 / (n - 1) : 0;
    const std = Math.sqrt(variance);
    const p25 = percentile(sorted, 25);
    const p50 = percentile(sorted, 50);
    const p75 = percentile(sorted, 75);
    const iqr = p75 - p25;
    const loFence = p25 - 1.5 * iqr;
    const hiFence = p75 + 1.5 * iqr;
    let outliers = 0;
    for (let i = 0; i < n; i++) if (sorted[i] < loFence || sorted[i] > hiFence) outliers++;
    const skew = std > 1e-12 ? (m3 / n) / Math.pow(std, 3) : 0;
    return {
      n,
      mean,
      median: p50,
      std,
      min: sorted[0],
      max: sorted[n - 1],
      p25,
      p50,
      p75,
      p90: percentile(sorted, 90),
      p95: percentile(sorted, 95),
      p99: percentile(sorted, 99),
      iqr,
      loFence,
      hiFence,
      outliers,
      skew
    };
  }

  function buildHistogram(values, numBins, minOverride, maxOverride) {
    if (!values.length) return [];
    let min = minOverride !== undefined ? minOverride : Infinity;
    let max = maxOverride !== undefined ? maxOverride : -Infinity;
    if (minOverride === undefined || maxOverride === undefined) {
      for (let i = 0; i < values.length; i++) {
        if (values[i] < min) min = values[i];
        if (values[i] > max) max = values[i];
      }
    }
    if (max <= min) max = min + 1;
    const bins = Math.max(4, Math.min(60, Math.round(numBins || 20)));
    const width = (max - min) / bins;
    const counts = new Array(bins).fill(0);
    for (let i = 0; i < values.length; i++) {
      let b = Math.floor((values[i] - min) / width);
      if (b < 0) b = 0;
      if (b >= bins) b = bins - 1;
      counts[b]++;
    }
    const out = [];
    for (let i = 0; i < bins; i++) {
      out.push({
        x0: min + i * width,
        x1: min + (i + 1) * width,
        mid: min + (i + 0.5) * width,
        count: counts[i],
        frac: counts[i] / values.length
      });
    }
    return out;
  }

  /* --------------------------------------------------------------------------
     LAB 1: Queueing Theory (M/M/1, M/D/1 & M/M/c Erlang-C)
     -------------------------------------------------------------------------- */
  function mm1(lambda, mu) {
    const lam = Math.max(0, Number(lambda));
    const m = Math.max(1e-9, Number(mu));
    const rho = lam / m;
    if (rho >= 1) {
      return {
        lambda: lam, mu: m, c: 1, offeredLoad: rho, rho, stable: false,
        p0: 0, erlangC: 1, pWait: 1,
        L: Infinity, Lq: Infinity, W: Infinity, Wq: Infinity,
        littleCheckL: NaN, littleCheckLq: NaN, littleDiffL: 0, littleDiffLq: 0
      };
    }
    const p0 = 1 - rho;
    const L = rho / (1 - rho);
    const Lq = (rho * rho) / (1 - rho);
    const W = 1 / (m - lam);
    const Wq = rho / (m - lam);
    return {
      lambda: lam, mu: m, c: 1, offeredLoad: rho, rho, stable: true,
      p0, erlangC: rho, pWait: rho,
      L, Lq, W, Wq,
      littleCheckL: lam * W,
      littleCheckLq: lam * Wq,
      littleDiffL: Math.abs(L - lam * W),
      littleDiffLq: Math.abs(Lq - lam * Wq)
    };
  }

  function md1(lambda, mu) {
    const lam = Math.max(0, Number(lambda));
    const m = Math.max(1e-9, Number(mu));
    const rho = lam / m;
    if (rho >= 1) {
      return { lambda: lam, mu: m, rho, stable: false, L: Infinity, Lq: Infinity, W: Infinity, Wq: Infinity };
    }
    const Lq = (rho * rho) / (2 * (1 - rho));
    const L = Lq + rho;
    const Wq = lam > 0 ? Lq / lam : 0;
    const W = Wq + 1 / m;
    return { lambda: lam, mu: m, rho, stable: true, L, Lq, W, Wq };
  }

  function mmc(lambda, mu, c) {
    const lam = Math.max(0, Number(lambda));
    const m = Math.max(1e-9, Number(mu));
    const servers = Math.max(1, Math.round(Number(c) || 1));
    const a = lam / m; // offered load in Erlangs
    const rho = lam / (servers * m);
    if (rho >= 1) {
      return {
        lambda: lam, mu: m, c: servers, offeredLoad: a, rho, stable: false,
        p0: 0, erlangC: 1, pWait: 1,
        L: Infinity, Lq: Infinity, W: Infinity, Wq: Infinity,
        serviceTime: 1 / m, littleCheckL: NaN, littleCheckLq: NaN, littleDiffL: 0, littleDiffLq: 0
      };
    }
    // Iterative term calculation avoids factorial overflow for large c
    let term = 1; // a^0 / 0!
    let sumTerms = 1;
    for (let k = 1; k < servers; k++) {
      term = (term * a) / k;
      sumTerms += term;
    }
    const termC = (term * a) / servers; // a^c / c!
    const tail = termC / (1 - rho);
    const p0 = 1 / (sumTerms + tail);
    const erlangC = tail * p0;
    const Lq = erlangC * (rho / (1 - rho));
    const Wq = lam > 0 ? Lq / lam : 0;
    const W = Wq + 1 / m;
    const L = Lq + a; // identical to lambda * W
    return {
      lambda: lam,
      mu: m,
      c: servers,
      offeredLoad: a,
      rho,
      stable: true,
      p0,
      erlangC,
      pWait: erlangC,
      serviceTime: 1 / m,
      L,
      Lq,
      W,
      Wq,
      littleCheckL: lam * W,
      littleCheckLq: lam * Wq,
      littleDiffL: Math.abs(L - lam * W),
      littleDiffLq: Math.abs(Lq - lam * Wq),
      utilIdleProb: Math.pow(1 - rho, 1)
    };
  }

  function queueHockeyCurve(mu, c, maxRho, steps) {
    const m = Math.max(1e-9, Number(mu));
    const servers = Math.max(1, Math.round(Number(c) || 1));
    const top = Math.min(0.985, Math.max(0.5, Number(maxRho) || 0.96));
    const count = Math.max(20, Math.round(Number(steps) || 80));
    const pts = [];
    for (let i = 0; i <= count; i++) {
      const rho = 0.02 + ((top - 0.02) * i) / count;
      const lam = rho * servers * m;
      const res = mmc(lam, m, servers);
      const md = servers === 1 ? md1(lam, m) : null;
      pts.push({
        rho,
        lambda: lam,
        W: res.W,
        Wq: res.Wq,
        L: res.L,
        Lq: res.Lq,
        erlangC: res.erlangC,
        md1W: md ? md.W : null,
        md1Wq: md ? md.Wq : null
      });
    }
    return pts;
  }

  /* --------------------------------------------------------------------------
     LAB 2: Discrete-Event Queue Simulator (Bursty vs Smooth, M/M/1 vs M/D/1)
     -------------------------------------------------------------------------- */
  function simulateQueue(opts) {
    const lambda = Math.max(0.1, Number(opts.lambda) || 8);
    const mu = Math.max(0.1, Number(opts.mu) || 10);
    const c = Math.max(1, Math.min(16, Math.round(Number(opts.c) || 1)));
    const numRequests = Math.max(50, Math.min(10000, Math.round(Number(opts.numRequests) || 1500)));
    const maxQueue = Math.max(0, Math.round(Number(opts.maxQueue) || 0)); // 0 = infinite
    const arrivalType = opts.arrivalType || 'poisson'; // 'poisson' | 'bursty' | 'regular'
    const serviceType = opts.serviceType || 'exponential'; // 'exponential' | 'constant' | 'heavy'
    const seed = opts.seed !== undefined ? opts.seed : 42;
    const rng = createRng(seed);

    const serverFreeAt = new Array(c).fill(0);
    const latencies = [];
    const waits = [];
    const timeline = [];
    let dropped = 0;
    let totalBusyTime = 0;
    let t = 0;
    let inBurst = false;
    let burstRemaining = 0;

    // Bursty MMPP: mean rate stays equal to lambda!
    // Low phase: 0.45 * lambda (prob 0.8), High burst phase: 3.2 * lambda (prob 0.2)
    // Weighted avg = 0.8 * 0.45 + 0.2 * 3.2 = 0.36 + 0.64 = 1.00 * lambda
    const lowRate = lambda * 0.45;
    const highRate = lambda * 3.2;

    for (let i = 0; i < numRequests; i++) {
      let interArrival;
      if (arrivalType === 'regular') {
        interArrival = 1 / lambda;
      } else if (arrivalType === 'bursty') {
        if (burstRemaining <= 0) {
          inBurst = rng() < 0.2;
          burstRemaining = inBurst ? 8 + Math.floor(rng() * 14) : 12 + Math.floor(rng() * 20);
        }
        burstRemaining--;
        interArrival = randExp(rng, inBurst ? highRate : lowRate);
      } else {
        interArrival = randExp(rng, lambda);
      }
      t += interArrival;

      let serviceTime;
      if (serviceType === 'constant') {
        serviceTime = 1 / mu;
      } else if (serviceType === 'heavy') {
        // Lognormal-like mixture keeping mean near 1/mu: 88% fast (0.5/mu), 12% slow (4.67/mu)
        serviceTime = rng() < 0.88 ? (0.5 / mu) * (0.6 + 0.8 * rng()) : (4.67 / mu) * (0.7 + 0.6 * rng());
      } else {
        serviceTime = randExp(rng, mu);
      }

      // Count how many requests are currently waiting in queue (serverFreeAt[s] > t means busy; track finish times)
      // Find earliest free server
      let bestIdx = 0;
      let earliest = serverFreeAt[0];
      for (let s = 1; s < c; s++) {
        if (serverFreeAt[s] < earliest) {
          earliest = serverFreeAt[s];
          bestIdx = s;
        }
      }

      const start = Math.max(t, earliest);
      const wait = start - t;

      // Finite buffer check using in-flight queue approximation with exact scheduled completions
      // Track active queue depth when maxQueue > 0
      if (maxQueue > 0) {
        // Prune finished jobs from active queue tracker
        if (!simulateQueue._buf) simulateQueue._buf = [];
        // We use a local finish list below instead
      }

      // Local exact buffer tracking (initialized outside loop below)
      void wait;
      // Compute with clean separate block below
      break;
    }

    // Re-run cleanly with exact finishTimes queue tracker
    const rng2 = createRng(seed);
    serverFreeAt.fill(0);
    latencies.length = 0;
    waits.length = 0;
    timeline.length = 0;
    dropped = 0;
    totalBusyTime = 0;
    t = 0;
    inBurst = false;
    burstRemaining = 0;
    const activeFinishes = []; // finish times > t

    let maxDepthSeen = 0;
    let sumDepth = 0;
    const sampleStep = Math.max(1, Math.floor(numRequests / 160));

    for (let i = 0; i < numRequests; i++) {
      let interArrival;
      if (arrivalType === 'regular') {
        interArrival = 1 / lambda;
      } else if (arrivalType === 'bursty') {
        if (burstRemaining <= 0) {
          inBurst = rng2() < 0.2;
          burstRemaining = inBurst ? 8 + Math.floor(rng2() * 14) : 12 + Math.floor(rng2() * 20);
        }
        burstRemaining--;
        interArrival = randExp(rng2, inBurst ? highRate : lowRate);
      } else {
        interArrival = randExp(rng2, lambda);
      }
      t += interArrival;

      // Prune completed requests
      let writeIdx = 0;
      for (let j = 0; j < activeFinishes.length; j++) {
        if (activeFinishes[j] > t) activeFinishes[writeIdx++] = activeFinishes[j];
      }
      activeFinishes.length = writeIdx;

      const inSystem = activeFinishes.length;
      const waitingNow = Math.max(0, inSystem - c);
      sumDepth += waitingNow;
      if (waitingNow > maxDepthSeen) maxDepthSeen = waitingNow;

      let serviceTime;
      if (serviceType === 'constant') {
        serviceTime = 1 / mu;
      } else if (serviceType === 'heavy') {
        serviceTime = rng2() < 0.88 ? (0.5 / mu) * (0.6 + 0.8 * rng2()) : (4.67 / mu) * (0.7 + 0.6 * rng2());
      } else {
        serviceTime = randExp(rng2, mu);
      }

      if (maxQueue > 0 && waitingNow >= maxQueue) {
        dropped++;
        if (i % sampleStep === 0) {
          timeline.push({ idx: i, t, depth: waitingNow, latencyMs: null, dropped: true });
        }
        continue;
      }

      let bestIdx = 0;
      let earliest = serverFreeAt[0];
      for (let s = 1; s < c; s++) {
        if (serverFreeAt[s] < earliest) {
          earliest = serverFreeAt[s];
          bestIdx = s;
        }
      }
      const start = Math.max(t, earliest);
      const finish = start + serviceTime;
      serverFreeAt[bestIdx] = finish;
      activeFinishes.push(finish);
      totalBusyTime += serviceTime;

      const waitMs = (start - t) * 1000;
      const latMs = (finish - t) * 1000;
      waits.push(waitMs);
      latencies.push(latMs);

      if (i % sampleStep === 0) {
        timeline.push({ idx: i, t, depth: waitingNow, latencyMs: latMs, dropped: false });
      }
    }

    const latStats = summaryStats(latencies);
    const waitStats = summaryStats(waits);
    const simEnd = Math.max(t, Math.max.apply(null, serverFreeAt));
    const utilEst = simEnd > 0 ? Math.min(1, totalBusyTime / (c * simEnd)) : 0;

    // Clip histogram upper bound at max(p99 * 1.15, min + 1) so tail is legible
    const histMax = latStats.n ? Math.max(latStats.p99 * 1.15, latStats.min + 1) : 100;
    const histogram = buildHistogram(latencies, 22, 0, Math.min(latStats.max, histMax));

    const theoMMc = mmc(lambda, mu, c);
    const theoMD1 = c === 1 ? md1(lambda, mu) : null;

    return {
      params: { lambda, mu, c, numRequests, maxQueue, arrivalType, serviceType, seed },
      completed: latencies.length,
      dropped,
      dropRate: numRequests > 0 ? dropped / numRequests : 0,
      simDurationSec: simEnd,
      utilEst,
      avgQueueDepth: sumDepth / numRequests,
      maxQueueDepth: maxDepthSeen,
      latStats,
      waitStats,
      histogram,
      histClippedMax: histMax,
      timeline,
      theoreticalMMc: {
        rho: theoMMc.rho,
        stable: theoMMc.stable,
        Wms: theoMMc.stable ? theoMMc.W * 1000 : Infinity,
        WqMs: theoMMc.stable ? theoMMc.Wq * 1000 : Infinity,
        Lq: theoMMc.Lq
      },
      theoreticalMD1: theoMD1 ? {
        stable: theoMD1.stable,
        Wms: theoMD1.stable ? theoMD1.W * 1000 : Infinity,
        WqMs: theoMD1.stable ? theoMD1.Wq * 1000 : Infinity,
        Lq: theoMD1.Lq
      } : null
    };
  }

  /* --------------------------------------------------------------------------
     LAB 3: A/B Testing: Z-Test, p-value, CI, Power & SRM Check
     -------------------------------------------------------------------------- */
  function abTest(opts) {
    const n1 = Math.max(1, Math.round(Number(opts.n1) || 1));
    const c1 = Math.min(n1, Math.max(0, Math.round(Number(opts.c1) || 0)));
    const n2 = Math.max(1, Math.round(Number(opts.n2) || 1));
    const c2 = Math.min(n2, Math.max(0, Math.round(Number(opts.c2) || 0)));
    const alpha = Math.min(0.25, Math.max(0.001, Number(opts.alpha) || 0.05));
    const expectedSplit = Math.min(0.95, Math.max(0.05, Number(opts.expectedSplit) || 0.5)); // fraction to Control

    const p1 = c1 / n1;
    const p2 = c2 / n2;
    const absDiff = p2 - p1;
    const relLift = p1 > 0 ? absDiff / p1 : 0;

    // Pooled Z-test (under H0: p1 = p2)
    const pPool = (c1 + c2) / (n1 + n2);
    const sePool = Math.sqrt(Math.max(1e-18, pPool * (1 - pPool) * (1 / n1 + 1 / n2)));
    const z = absDiff / sePool;
    const pValueTwoSided = Math.min(1, Math.max(0, 2 * (1 - normCdf(Math.abs(z)))));
    const pValueOneSided = Math.min(1, Math.max(0, 1 - normCdf(z)));
    const zCrit = normInv(1 - alpha / 2);
    const significant = pValueTwoSided < alpha;

    // Unpooled SE for confidence interval of (p2 - p1)
    const seUnpooled = Math.sqrt(Math.max(1e-18, (p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2));
    const ciLow = absDiff - zCrit * seUnpooled;
    const ciHigh = absDiff + zCrit * seUnpooled;
    const ciRelLow = p1 > 0 ? ciLow / p1 : 0;
    const ciRelHigh = p1 > 0 ? ciHigh / p1 : 0;

    // Observed statistical power (two-sided)
    const delta = Math.abs(absDiff);
    const ncp = delta / seUnpooled;
    const power = Math.min(1, Math.max(0, (1 - normCdf(zCrit - ncp)) + normCdf(-zCrit - ncp)));

    // Sample Ratio Mismatch (SRM) Chi-Square test (df = 1)
    const totalN = n1 + n2;
    const expected1 = totalN * expectedSplit;
    const expected2 = totalN * (1 - expectedSplit);
    const srmChi2 = Math.pow(n1 - expected1, 2) / expected1 + Math.pow(n2 - expected2, 2) / expected2;
    const srmPValue = chi2PValue1df(srmChi2);
    const srmAlert = srmPValue < 0.001;
    const srmWarn = !srmAlert && srmPValue < 0.01;

    // Probability Treatment beats Control (Bayesian-style normal approx)
    const probBeatControl = normCdf(absDiff / seUnpooled);

    return {
      n1, c1, n2, c2, totalN, alpha, expectedSplit,
      p1, p2, absDiff, relLift,
      pPool, sePool, seUnpooled,
      z, zCrit, pValueTwoSided, pValueOneSided, significant,
      ciLow, ciHigh, ciRelLow, ciRelHigh,
      power, probBeatControl,
      expected1, expected2,
      observedSplit: n1 / totalN,
      srmChi2, srmPValue, srmAlert, srmWarn
    };
  }

  /* --------------------------------------------------------------------------
     LAB 4: Sample Size & MDE Planner
     -------------------------------------------------------------------------- */
  function sampleSize(opts) {
    const baseline = Math.min(0.99, Math.max(0.0005, Number(opts.baseline) || 0.05));
    const relMde = Math.min(2.0, Math.max(0.005, Number(opts.relMde) || 0.1));
    const alpha = Math.min(0.25, Math.max(0.001, Number(opts.alpha) || 0.05));
    const power = Math.min(0.995, Math.max(0.5, Number(opts.power) || 0.8));
    const dailyTraffic = Math.max(10, Math.round(Number(opts.dailyTraffic) || 10000));
    const variants = Math.max(2, Math.min(10, Math.round(Number(opts.variants) || 2)));
    const twoSided = opts.twoSided !== false;

    const p1 = baseline;
    const p2 = Math.min(0.9999, baseline * (1 + relMde));
    const absMde = p2 - p1;
    const pBar = (p1 + p2) / 2;

    const zAlpha = normInv(twoSided ? 1 - alpha / 2 : 1 - alpha);
    const zBeta = normInv(power);

    const num = Math.pow(
      zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) +
      zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)),
      2
    );
    const nPerVariant = Math.ceil(num / Math.max(1e-18, absMde * absMde));
    const totalSample = nPerVariant * variants;
    const days = Math.ceil(totalSample / dailyTraffic);
    const exactDays = totalSample / dailyTraffic;

    return {
      baseline: p1,
      targetRate: p2,
      relMde,
      absMde,
      alpha,
      power,
      twoSided,
      dailyTraffic,
      variants,
      zAlpha,
      zBeta,
      nPerVariant,
      totalSample,
      days,
      exactDays
    };
  }

  function mdeCurve(opts) {
    const rels = [0.02, 0.03, 0.04, 0.05, 0.07, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5];
    return rels.map(r => {
      const res = sampleSize({
        baseline: opts.baseline,
        relMde: r,
        alpha: opts.alpha,
        power: opts.power,
        dailyTraffic: opts.dailyTraffic,
        variants: opts.variants,
        twoSided: opts.twoSided
      });
      return { relMde: r, absMde: res.absMde, nPerVariant: res.nPerVariant, days: res.days };
    });
  }

  function inverseMde(baseline, nPerVariant, alpha, power) {
    let lo = 0.002;
    let hi = 1.5;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const req = sampleSize({ baseline, relMde: mid, alpha, power, dailyTraffic: 1000, variants: 2 }).nPerVariant;
      if (req > nPerVariant) lo = mid;
      else hi = mid;
    }
    return hi;
  }

  /* --------------------------------------------------------------------------
     LAB 5: Peeking Problem & Multiple Testing Simulator
     -------------------------------------------------------------------------- */
  function benjaminiHochberg(pValues, alpha) {
    const m = pValues.length;
    if (!m) return { rejectedIndices: [], rejectedCount: 0, threshold: 0 };
    const indexed = pValues.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
    let maxRank = -1;
    let critP = 0;
    for (let k = 0; k < m; k++) {
      const threshold = ((k + 1) / m) * alpha;
      if (indexed[k].p <= threshold) {
        maxRank = k;
        critP = threshold;
      }
    }
    const rejectedIndices = [];
    if (maxRank >= 0) {
      for (let k = 0; k <= maxRank; k++) rejectedIndices.push(indexed[k].i);
    }
    return { rejectedIndices, rejectedCount: rejectedIndices.length, threshold: critP };
  }

  function peekingSim(opts) {
    const numExperiments = Math.max(40, Math.min(1000, Math.round(Number(opts.numExperiments) || 200)));
    const days = Math.max(3, Math.min(60, Math.round(Number(opts.days) || 21)));
    const usersPerDay = Math.max(20, Math.min(20000, Math.round(Number(opts.usersPerDay) || 500)));
    const baseRate = Math.min(0.5, Math.max(0.005, Number(opts.baseRate) || 0.08));
    const alpha = Math.min(0.2, Math.max(0.005, Number(opts.alpha) || 0.05));
    const seed = opts.seed !== undefined ? opts.seed : 2026;
    const rng = createRng(seed);

    let fixedFP = 0;
    let peekFP = 0;
    let bonfFP = 0;
    let bhFP = 0;
    const bonfAlpha = alpha / days;
    const firstPeekDay = new Array(days).fill(0);
    const finalPValues = [];
    const minPValues = [];
    const samplePaths = [];

    for (let e = 0; e < numExperiments; e++) {
      let n1 = 0, c1 = 0, n2 = 0, c2 = 0;
      let everPeek = false;
      let everBonf = false;
      let firstDay = -1;
      let minP = 1;
      const pPath = [];
      const zPath = [];

      for (let d = 0; d < days; d++) {
        n1 += usersPerDay;
        n2 += usersPerDay;
        c1 += randBinomial(rng, usersPerDay, baseRate);
        c2 += randBinomial(rng, usersPerDay, baseRate);

        const pPool = (c1 + c2) / (n1 + n2);
        const se = Math.sqrt(Math.max(1e-18, pPool * (1 - pPool) * (1 / n1 + 1 / n2)));
        const z = ((c2 / n2) - (c1 / n1)) / se;
        const pVal = Math.min(1, Math.max(0, 2 * (1 - normCdf(Math.abs(z)))));

        pPath.push(pVal);
        zPath.push(z);
        if (pVal < minP) minP = pVal;

        if (pVal < alpha && !everPeek) {
          everPeek = true;
          firstDay = d;
        }
        if (pVal < bonfAlpha) everBonf = true;
      }

      const finalP = pPath[days - 1];
      finalPValues.push(finalP);
      minPValues.push(minP);

      if (finalP < alpha) fixedFP++;
      if (everPeek) {
        peekFP++;
        if (firstDay >= 0) firstPeekDay[firstDay]++;
      }
      if (everBonf) bonfFP++;

      const bh = benjaminiHochberg(pPath, alpha);
      if (bh.rejectedCount > 0) bhFP++;

      if (e < 18) {
        samplePaths.push({
          id: e + 1,
          pPath,
          zPath,
          peekHit: everPeek,
          fixedHit: finalP < alpha,
          bonfHit: everBonf,
          firstDay: firstDay >= 0 ? firstDay + 1 : null
        });
      }
    }

    // Cumulative peeking FPR by day
    const cumPeekRate = [];
    let running = 0;
    for (let d = 0; d < days; d++) {
      running += firstPeekDay[d];
      cumPeekRate.push(running / numExperiments);
    }

    // Also compute BH across the final p-values of the entire family (for context)
    const familyBhFinal = benjaminiHochberg(finalPValues, alpha).rejectedCount;

    return {
      params: { numExperiments, days, usersPerDay, baseRate, alpha, bonfAlpha, seed },
      fixedFP,
      fixedFPR: fixedFP / numExperiments,
      peekFP,
      peekFPR: peekFP / numExperiments,
      bonfFP,
      bonfFPR: bonfFP / numExperiments,
      bhFP,
      bhFPR: bhFP / numExperiments,
      familyBhFinal,
      firstPeekDay,
      cumPeekRate,
      samplePaths,
      theoryFWER: 1 - Math.pow(1 - alpha, days)
    };
  }

  function multipleTestingCurve(maxTests, alpha) {
    const mMax = Math.max(2, Math.min(50, Math.round(maxTests || 20)));
    const a = Math.min(0.25, Math.max(0.001, alpha || 0.05));
    const pts = [];
    for (let m = 1; m <= mMax; m++) {
      pts.push({
        m,
        fwer: 1 - Math.pow(1 - a, m),
        bonfAlpha: a / m
      });
    }
    return pts;
  }

  /* --------------------------------------------------------------------------
     LAB 6: Cohort Retention & Funnel Analysis
     -------------------------------------------------------------------------- */
  const COHORT_PRESETS = {
    saas: {
      name: 'B2B SaaS',
      desc: 'Sharp W1 activation drop, then flat high-value plateau (~38–48% W8 retention).',
      cohorts: [
        { label: 'W-08 (Oct 6)', size: 1240, ret: [100, 58, 49, 44, 42, 41, 40, 39, 38] },
        { label: 'W-07 (Oct 13)', size: 1310, ret: [100, 60, 51, 46, 44, 43, 42, 41, null] },
        { label: 'W-06 (Oct 20)', size: 1420, ret: [100, 61, 53, 49, 46, 45, 44, null, null] },
        { label: 'W-05 (Oct 27)', size: 1380, ret: [100, 63, 55, 50, 48, 47, null, null, null] },
        { label: 'W-04 (Nov 3)', size: 1510, ret: [100, 64, 56, 52, 49, null, null, null, null] },
        { label: 'W-03 (Nov 10)', size: 1640, ret: [100, 65, 58, 54, null, null, null, null, null] },
        { label: 'W-02 (Nov 17)', size: 1590, ret: [100, 66, 59, null, null, null, null, null, null] },
        { label: 'W-01 (Nov 24)', size: 1720, ret: [100, 67, null, null, null, null, null, null, null] },
        { label: 'W-00 (Dec 1)', size: 1850, ret: [100, null, null, null, null, null, null, null, null] }
      ]
    },
    social: {
      name: 'Consumer Social',
      desc: 'Strong habit loop with network effects — slower decay, high core engagement.',
      cohorts: [
        { label: 'W-08 (Oct 6)', size: 8400, ret: [100, 46, 36, 30, 26, 24, 22, 21, 20] },
        { label: 'W-07 (Oct 13)', size: 9100, ret: [100, 48, 37, 31, 27, 25, 23, 22, null] },
        { label: 'W-06 (Oct 20)', size: 8900, ret: [100, 49, 39, 33, 29, 26, 25, null, null] },
        { label: 'W-05 (Oct 27)', size: 9600, ret: [100, 51, 41, 35, 31, 28, null, null, null] },
        { label: 'W-04 (Nov 3)', size: 10200, ret: [100, 52, 42, 36, 32, null, null, null, null] },
        { label: 'W-03 (Nov 10)', size: 11400, ret: [100, 54, 44, 38, null, null, null, null, null] },
        { label: 'W-02 (Nov 17)', size: 10800, ret: [100, 55, 45, null, null, null, null, null, null] },
        { label: 'W-01 (Nov 24)', size: 12100, ret: [100, 56, null, null, null, null, null, null, null] },
        { label: 'W-00 (Dec 1)', size: 12800, ret: [100, null, null, null, null, null, null, null, null] }
      ]
    },
    gaming: {
      name: 'Mobile Gaming',
      desc: 'Classic leaky bucket — huge early churn (W1 ~28%), steady long-tail whales.',
      cohorts: [
        { label: 'W-08 (Oct 6)', size: 22000, ret: [100, 27, 16, 11, 9, 7, 6, 5, 5] },
        { label: 'W-07 (Oct 13)', size: 24500, ret: [100, 28, 17, 12, 9, 8, 7, 6, null] },
        { label: 'W-06 (Oct 20)', size: 23100, ret: [100, 29, 18, 13, 10, 8, 7, null, null] },
        { label: 'W-05 (Oct 27)', size: 25800, ret: [100, 30, 19, 13, 10, 9, null, null, null] },
        { label: 'W-04 (Nov 3)', size: 27400, ret: [100, 31, 20, 14, 11, null, null, null, null] },
        { label: 'W-03 (Nov 10)', size: 28900, ret: [100, 32, 21, 15, null, null, null, null, null] },
        { label: 'W-02 (Nov 17)', size: 26700, ret: [100, 33, 21, null, null, null, null, null, null] },
        { label: 'W-01 (Nov 24)', size: 30200, ret: [100, 34, null, null, null, null, null, null, null] },
        { label: 'W-00 (Dec 1)', size: 31500, ret: [100, null, null, null, null, null, null, null, null] }
      ]
    }
  };

  function funnelAnalysis(steps, arpu) {
    const clean = steps.map(s => ({
      name: String(s.name || 'Step'),
      users: Math.max(0, Math.round(Number(s.users) || 0))
    }));
    const revPerUser = Math.max(1, Number(arpu) || 120);
    const first = clean.length ? Math.max(1, clean[0].users) : 1;
    const last = clean.length ? clean[clean.length - 1].users : 0;
    const rows = [];
    let worstIdx = -1;
    let lowestConv = Infinity;
    let maxLeverageGainPct = 0;
    let bestLeverageIdx = -1;

    for (let i = 0; i < clean.length; i++) {
      const prevUsers = i === 0 ? clean[0].users : clean[i - 1].users;
      const stepConv = i === 0 ? 1 : (prevUsers > 0 ? clean[i].users / prevUsers : 0);
      const dropUsers = i === 0 ? 0 : Math.max(0, prevUsers - clean[i].users);
      const dropRate = 1 - stepConv;
      const cumConv = clean[i].users / first;

      // Leverage: if we improve this step's conversion rate by +5 percentage points (capped at 100%)
      let gainUsers5pp = 0;
      let gainPct5pp = 0;
      let gainRev5pp = 0;
      if (i > 0 && stepConv > 0 && stepConv < 1) {
        const improved = Math.min(1, stepConv + 0.05);
        const mult = improved / stepConv;
        const projectedFinal = last * mult;
        gainUsers5pp = projectedFinal - last;
        gainPct5pp = (mult - 1) * 100;
        gainRev5pp = gainUsers5pp * revPerUser;
        if (gainPct5pp > maxLeverageGainPct) {
          maxLeverageGainPct = gainPct5pp;
          bestLeverageIdx = i;
        }
        if (stepConv < lowestConv) {
          lowestConv = stepConv;
          worstIdx = i;
        }
      }

      rows.push({
        index: i,
        name: clean[i].name,
        users: clean[i].users,
        prevUsers,
        stepConv,
        dropUsers,
        dropRate,
        cumConv,
        gainUsers5pp,
        gainPct5pp,
        gainRev5pp
      });
    }

    return {
      rows,
      topUsers: first,
      finalUsers: last,
      overallConv: last / first,
      totalRevenue: last * revPerUser,
      arpu: revPerUser,
      worstStepIdx: worstIdx,
      bestLeverageIdx,
      bestLeverageGainPct: maxLeverageGainPct
    };
  }

  function cohortSummary(presetKey) {
    const preset = COHORT_PRESETS[presetKey] || COHORT_PRESETS.saas;
    const avgByWeek = [];
    for (let w = 0; w <= 8; w++) {
      let sum = 0;
      let count = 0;
      for (let r = 0; r < preset.cohorts.length; r++) {
        const val = preset.cohorts[r].ret[w];
        if (val !== null && val !== undefined) {
          sum += val;
          count++;
        }
      }
      avgByWeek.push(count > 0 ? sum / count : null);
    }
    return {
      key: presetKey,
      name: preset.name,
      desc: preset.desc,
      cohorts: preset.cohorts,
      avgByWeek
    };
  }

  /* --------------------------------------------------------------------------
     LAB 7: Monte Carlo Simulation Workbench
     -------------------------------------------------------------------------- */
  function monteCarloPi(opts) {
    const samples = Math.max(50, Math.min(20000, Math.round(Number(opts.samples) || 1500)));
    const seed = opts.seed !== undefined ? opts.seed : 31415;
    const rng = createRng(seed);
    let inside = 0;
    const points = [];
    const maxPts = 1800;
    const ptStep = Math.max(1, Math.floor(samples / maxPts));
    const trace = [];
    const traceStep = Math.max(1, Math.floor(samples / 120));

    for (let i = 1; i <= samples; i++) {
      const x = rng() * 2 - 1;
      const y = rng() * 2 - 1;
      const hit = x * x + y * y <= 1;
      if (hit) inside++;
      if (points.length < maxPts && (i % ptStep === 0 || i <= 200)) {
        points.push({ x, y, hit });
      }
      if (i % traceStep === 0 || i === samples) {
        trace.push({ n: i, pi: (4 * inside) / i });
      }
    }
    const piEst = (4 * inside) / samples;
    return {
      samples,
      inside,
      piEst,
      error: piEst - Math.PI,
      absError: Math.abs(piEst - Math.PI),
      se: 4 * Math.sqrt((Math.PI / 4) * (1 - Math.PI / 4) / samples),
      points,
      trace
    };
  }

  function monteCarloProject(opts) {
    const tasks = Array.isArray(opts.tasks) && opts.tasks.length ? opts.tasks : [];
    const trials = Math.max(200, Math.min(20000, Math.round(Number(opts.trials) || 3000)));
    const seed = opts.seed !== undefined ? opts.seed : 101;
    const rng = createRng(seed);

    const totals = new Array(trials);
    const taskSum = new Array(tasks.length).fill(0);
    const taskSumSq = new Array(tasks.length).fill(0);

    for (let t = 0; t < trials; t++) {
      let sum = 0;
      for (let i = 0; i < tasks.length; i++) {
        const tk = tasks[i];
        const dur = randTriangular(rng, tk.min, tk.mode, tk.max);
        sum += dur;
        taskSum[i] += dur;
        taskSumSq[i] += dur * dur;
      }
      totals[t] = sum;
    }

    const stats = summaryStats(totals);
    const sorted = totals.slice().sort((a, b) => a - b);
    const p85 = percentile(sorted, 85);
    const histogram = buildHistogram(totals, 24);
    const detModeSum = tasks.reduce((acc, tk) => acc + Number(tk.mode || 0), 0);

    let totalVar = 0;
    const taskDrivers = tasks.map((tk, i) => {
      const mean = taskSum[i] / trials;
      const variance = Math.max(0, taskSumSq[i] / trials - mean * mean);
      totalVar += variance;
      return { name: tk.name, mean, variance, std: Math.sqrt(variance) };
    });
    taskDrivers.forEach(d => {
      d.varPct = totalVar > 0 ? (d.variance / totalVar) * 100 : 0;
    });

    return {
      trials,
      stats: Object.assign({}, stats, { p85 }),
      detModeSum,
      histogram,
      taskDrivers
    };
  }

  function exactGamblersRuin(start, target, p) {
    if (start <= 0) return 1;
    if (start >= target) return 0;
    if (Math.abs(p - 0.5) < 1e-12) {
      return 1 - start / target;
    }
    const q = 1 - p;
    const r = q / p;
    const num = Math.pow(r, start) - Math.pow(r, target);
    const den = 1 - Math.pow(r, target);
    return num / den;
  }

  function monteCarloRuin(opts) {
    const startBankroll = Math.max(1, Math.round(Number(opts.startBankroll) || 20));
    const targetBankroll = Math.max(startBankroll + 1, Math.round(Number(opts.targetBankroll) || 50));
    const winProb = Math.min(0.95, Math.max(0.05, Number(opts.winProb) || 0.48));
    const betSize = Math.max(1, Math.round(Number(opts.betSize) || 1));
    const maxSteps = Math.max(50, Math.min(10000, Math.round(Number(opts.maxSteps) || 2000)));
    const trials = Math.max(100, Math.min(3000, Math.round(Number(opts.trials) || 600)));
    const seed = opts.seed !== undefined ? opts.seed : 777;
    const rng = createRng(seed);

    let ruined = 0;
    let reached = 0;
    let undecided = 0;
    const durations = [];
    const samplePaths = [];

    for (let t = 0; t < trials; t++) {
      let bank = startBankroll;
      const keep = t < 16;
      const path = keep ? [bank] : null;
      let step = 0;
      while (step < maxSteps && bank > 0 && bank < targetBankroll) {
        step++;
        bank += rng() < winProb ? betSize : -betSize;
        if (keep && (step % Math.max(1, Math.floor(maxSteps / 180)) === 0 || bank <= 0 || bank >= targetBankroll)) {
          path.push(Math.max(0, Math.min(targetBankroll, bank)));
        }
      }
      if (bank <= 0) ruined++;
      else if (bank >= targetBankroll) reached++;
      else undecided++;
      durations.push(step);
      if (keep) samplePaths.push({ path, outcome: bank <= 0 ? 'ruin' : bank >= targetBankroll ? 'win' : 'open' });
    }

    const durStats = summaryStats(durations);
    const histogram = buildHistogram(durations, 20);
    // Exact formula applies for unit bet size (scaled to steps)
    const exactUnitRuin = exactGamblersRuin(
      Math.round(startBankroll / betSize),
      Math.round(targetBankroll / betSize),
      winProb
    );

    return {
      params: { startBankroll, targetBankroll, winProb, betSize, maxSteps, trials, seed },
      ruined,
      reached,
      undecided,
      ruinProb: ruined / trials,
      winProbEmp: reached / trials,
      undecidedProb: undecided / trials,
      exactRuinProb: exactUnitRuin,
      avgSteps: durStats.mean,
      p95Steps: durStats.p95,
      histogram,
      samplePaths
    };
  }

  /* --------------------------------------------------------------------------
     LAB 8: Percentiles, Outliers & Simpson's Paradox
     -------------------------------------------------------------------------- */
  function parseDataset(text) {
    const tokens = String(text || '').split(/[\s,;]+/);
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      if (!tokens[i]) continue;
      const v = Number(tokens[i]);
      if (Number.isFinite(v)) out.push(v);
    }
    return out;
  }

  function latencyAnalysis(values) {
    const stats = summaryStats(values);
    const histogram = buildHistogram(values, Math.min(20, Math.max(8, Math.round(Math.sqrt(values.length || 1) * 2.5))));
    const meanMedianRatio = stats.median > 0 ? stats.mean / stats.median : 1;
    const p99MedianRatio = stats.median > 0 ? stats.p99 / stats.median : 1;
    return { stats, histogram, meanMedianRatio, p99MedianRatio };
  }

  function simpsonsParadox(opts) {
    const g1cN = Math.max(1, Math.round(Number(opts.g1cN) || 1));
    const g1cC = Math.min(g1cN, Math.max(0, Math.round(Number(opts.g1cC) || 0)));
    const g1tN = Math.max(1, Math.round(Number(opts.g1tN) || 1));
    const g1tC = Math.min(g1tN, Math.max(0, Math.round(Number(opts.g1tC) || 0)));

    const g2cN = Math.max(1, Math.round(Number(opts.g2cN) || 1));
    const g2cC = Math.min(g2cN, Math.max(0, Math.round(Number(opts.g2cC) || 0)));
    const g2tN = Math.max(1, Math.round(Number(opts.g2tN) || 1));
    const g2tC = Math.min(g2tN, Math.max(0, Math.round(Number(opts.g2tC) || 0)));

    const g1cRate = g1cC / g1cN;
    const g1tRate = g1tC / g1tN;
    const g1Diff = g1tRate - g1cRate;

    const g2cRate = g2cC / g2cN;
    const g2tRate = g2tC / g2tN;
    const g2Diff = g2tRate - g2cRate;

    const aggCN = g1cN + g2cN;
    const aggCC = g1cC + g2cC;
    const aggTN = g1tN + g2tN;
    const aggTC = g1tC + g2tC;

    const aggCRate = aggCC / aggCN;
    const aggTRate = aggTC / aggTN;
    const aggDiff = aggTRate - aggCRate;

    const paradoxPos = g1Diff > 0 && g2Diff > 0 && aggDiff < 0;
    const paradoxNeg = g1Diff < 0 && g2Diff < 0 && aggDiff > 0;
    const paradox = paradoxPos || paradoxNeg;

    // Traffic weights (share of Control vs Treatment in Group 1)
    const cWeightG1 = g1cN / aggCN;
    const tWeightG1 = g1tN / aggTN;

    // Reweighted Treatment rate using Control's segment mix (post-stratification fix!)
    const balancedTRate = cWeightG1 * g1tRate + (1 - cWeightG1) * g2tRate;
    const balancedDiff = balancedTRate - aggCRate;

    return {
      g1: { name: opts.g1Name || 'Mobile', cN: g1cN, cC: g1cC, cRate: g1cRate, tN: g1tN, tC: g1tC, tRate: g1tRate, diff: g1Diff },
      g2: { name: opts.g2Name || 'Desktop', cN: g2cN, cC: g2cC, cRate: g2cRate, tN: g2tN, tC: g2tC, tRate: g2tRate, diff: g2Diff },
      agg: { cN: aggCN, cC: aggCC, cRate: aggCRate, tN: aggTN, tC: aggTC, tRate: aggTRate, diff: aggDiff },
      cWeightG1,
      tWeightG1,
      balancedTRate,
      balancedDiff,
      paradox,
      direction: paradoxPos ? 'wins-both-loses-overall' : paradoxNeg ? 'loses-both-wins-overall' : 'consistent'
    };
  }

  /* --------------------------------------------------------------------------
     Export Public API
     -------------------------------------------------------------------------- */
  global.StatsEngines = {
    createRng,
    randExp,
    randNormal,
    randTriangular,
    randBinomial,
    erf,
    normPdf,
    normCdf,
    normInv,
    chi2PValue1df,
    percentile,
    summaryStats,
    buildHistogram,
    mm1,
    md1,
    mmc,
    queueHockeyCurve,
    simulateQueue,
    abTest,
    sampleSize,
    mdeCurve,
    inverseMde,
    benjaminiHochberg,
    peekingSim,
    multipleTestingCurve,
    COHORT_PRESETS,
    funnelAnalysis,
    cohortSummary,
    monteCarloPi,
    monteCarloProject,
    exactGamblersRuin,
    monteCarloRuin,
    parseDataset,
    latencyAnalysis,
    simpsonsParadox
  };
})(typeof window !== 'undefined' ? window : globalThis);
