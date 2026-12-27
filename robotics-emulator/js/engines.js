/* ============================================================================
   Robotics, Path Planning & Estimation Studio — Exact Math & Simulation Engines
   Zero-dependency, deterministic, Node-testable.
   Exports: window.RoboticsEngines (or module.exports in Node)
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     Shared Utilities & Deterministic PRNG
     -------------------------------------------------------------------------- */
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function radToDeg(rad) {
    return (rad * 180) / Math.PI;
  }

  function wrapAngle(rad) {
    let a = rad;
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeGaussian(rng) {
    let spare = null;
    return function () {
      if (spare !== null) {
        const s = spare;
        spare = null;
        return s;
      }
      let u = 0;
      let v = 0;
      while (u <= 1e-12) u = rng();
      while (v <= 1e-12) v = rng();
      const mag = Math.sqrt(-2.0 * Math.log(u));
      spare = mag * Math.sin(2.0 * Math.PI * v);
      return mag * Math.cos(2.0 * Math.PI * v);
    };
  }

  class MinHeap {
    constructor() {
      this.a = [];
    }
    get size() {
      return this.a.length;
    }
    push(item) {
      this.a.push(item);
      this._up(this.a.length - 1);
    }
    pop() {
      if (!this.a.length) return null;
      const top = this.a[0];
      const last = this.a.pop();
      if (this.a.length) {
        this.a[0] = last;
        this._down(0);
      }
      return top;
    }
    _less(i, j) {
      const x = this.a[i];
      const y = this.a[j];
      if (x.f !== y.f) return x.f < y.f;
      if (x.h !== y.h) return x.h < y.h;
      return x.seq < y.seq;
    }
    _up(i) {
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (!this._less(i, p)) break;
        const tmp = this.a[i];
        this.a[i] = this.a[p];
        this.a[p] = tmp;
        i = p;
      }
    }
    _down(i) {
      const n = this.a.length;
      while (true) {
        let m = i;
        const l = 2 * i + 1;
        const r = l + 1;
        if (l < n && this._less(l, m)) m = l;
        if (r < n && this._less(r, m)) m = r;
        if (m === i) break;
        const tmp = this.a[i];
        this.a[i] = this.a[m];
        this.a[m] = tmp;
        i = m;
      }
    }
  }

  /* --------------------------------------------------------------------------
     LAB 1: Grid Path Planning (Dijkstra, A*, Greedy Best-First)
     -------------------------------------------------------------------------- */
  const GRID_COLS = 24;
  const GRID_ROWS = 14;

  function makeEmptyWalls(cols, rows) {
    const w = [];
    for (let r = 0; r < rows; r++) w.push(new Array(cols).fill(0));
    return w;
  }

  function addWallRect(walls, c0, r0, c1, r1) {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (r >= 0 && r < walls.length && c >= 0 && c < walls[0].length) {
          walls[r][c] = 1;
        }
      }
    }
  }

  function getGridPreset(name) {
    const walls = makeEmptyWalls(GRID_COLS, GRID_ROWS);
    let start = { c: 2, r: 7 };
    let goal = { c: 21, r: 6 };

    if (name === 'utrap') {
      start = { c: 4, r: 7 };
      goal = { c: 20, r: 7 };
      addWallRect(walls, 12, 2, 13, 11);
      addWallRect(walls, 7, 2, 12, 2);
      addWallRect(walls, 7, 11, 12, 11);
      walls[6][12] = 1;
      walls[7][12] = 1;
    } else if (name === 'narrow') {
      start = { c: 2, r: 7 };
      goal = { c: 21, r: 7 };
      addWallRect(walls, 8, 0, 8, 13);
      walls[3][8] = 0;
      addWallRect(walls, 15, 0, 15, 13);
      walls[10][15] = 0;
    } else if (name === 'maze') {
      start = { c: 1, r: 1 };
      goal = { c: 22, r: 12 };
      addWallRect(walls, 4, 0, 4, 10);
      addWallRect(walls, 8, 3, 8, 13);
      addWallRect(walls, 12, 0, 12, 9);
      addWallRect(walls, 16, 4, 16, 13);
      addWallRect(walls, 19, 1, 19, 10);
      walls[6][4] = 0;
      walls[9][8] = 0;
      walls[4][12] = 0;
      walls[7][16] = 0;
      walls[11][12] = 1;
      walls[12][12] = 1;
      addWallRect(walls, 1, 5, 2, 5);
      addWallRect(walls, 5, 8, 6, 8);
      addWallRect(walls, 13, 11, 14, 11);
      addWallRect(walls, 17, 2, 18, 2);
    } else {
      // 'open'
      start = { c: 3, r: 7 };
      goal = { c: 20, r: 7 };
    }
    walls[start.r][start.c] = 0;
    walls[goal.r][goal.c] = 0;
    return { cols: GRID_COLS, rows: GRID_ROWS, walls, start, goal };
  }

  function gridHeuristic(c1, r1, c2, r2, type) {
    const dx = Math.abs(c1 - c2);
    const dy = Math.abs(r1 - r2);
    if (type === 'euclidean') return Math.hypot(dx, dy);
    if (type === 'octile') {
      const F = Math.SQRT2 - 1;
      return dx < dy ? F * dx + dy : F * dy + dx;
    }
    // manhattan
    return dx + dy;
  }

  function runSingleGridSearch(opts) {
    const { walls, start, goal, algo, heuristic, connectivity } = opts;
    const rows = walls.length;
    const cols = walls[0].length;
    const dirs4 = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1]
    ];
    const dirs8 = dirs4.concat([
      [1, 1, Math.SQRT2],
      [1, -1, Math.SQRT2],
      [-1, 1, Math.SQRT2],
      [-1, -1, Math.SQRT2]
    ]);
    const dirs = connectivity === 8 ? dirs8 : dirs4;

    const total = rows * cols;
    const idx = (c, r) => r * cols + c;
    const gScore = new Float64Array(total);
    gScore.fill(Infinity);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const closed = new Uint8Array(total);

    const startId = idx(start.c, start.r);
    const goalId = idx(goal.c, goal.r);
    gScore[startId] = 0;

    const h0 = algo === 'dijkstra' ? 0 : gridHeuristic(start.c, start.r, goal.c, goal.r, heuristic);
    const heap = new MinHeap();
    let seq = 0;
    heap.push({
      id: startId,
      c: start.c,
      r: start.r,
      g: 0,
      h: h0,
      f: algo === 'greedy' ? h0 : h0,
      seq: seq++
    });

    const visitedOrder = [];
    let frontierMax = 1;
    let found = false;

    while (heap.size > 0) {
      if (heap.size > frontierMax) frontierMax = heap.size;
      const cur = heap.pop();
      if (closed[cur.id]) continue;
      closed[cur.id] = 1;
      visitedOrder.push({ c: cur.c, r: cur.r, g: cur.g, h: cur.h, f: cur.f });

      if (cur.id === goalId) {
        found = true;
        break;
      }

      for (let i = 0; i < dirs.length; i++) {
        const dc = dirs[i][0];
        const dr = dirs[i][1];
        const step = dirs[i][2];
        const nc = cur.c + dc;
        const nr = cur.r + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        if (walls[nr][nc]) continue;
        // Prevent diagonal corner cutting
        if (dc !== 0 && dr !== 0 && (walls[cur.r][nc] || walls[nr][cur.c])) continue;

        const nid = idx(nc, nr);
        if (closed[nid]) continue;
        const tentativeG = cur.g + step;
        if (tentativeG + 1e-12 < gScore[nid]) {
          gScore[nid] = tentativeG;
          parent[nid] = cur.id;
          const h = algo === 'dijkstra' ? 0 : gridHeuristic(nc, nr, goal.c, goal.r, heuristic);
          const f = algo === 'greedy' ? h : algo === 'astar' ? tentativeG + h : tentativeG;
          heap.push({ id: nid, c: nc, r: nr, g: tentativeG, h, f, seq: seq++ });
        }
      }
    }

    const path = [];
    let cost = Infinity;
    if (found) {
      cost = gScore[goalId];
      let p = goalId;
      while (p !== -1) {
        path.push({ c: p % cols, r: Math.floor(p / cols) });
        p = parent[p];
      }
      path.reverse();
    }

    return {
      algo,
      heuristic,
      connectivity: connectivity === 8 ? 8 : 4,
      found,
      path,
      visitedOrder,
      expandedCount: visitedOrder.length,
      pathSteps: path.length > 0 ? path.length - 1 : 0,
      cost,
      frontierMax
    };
  }

  function planGrid(opts) {
    const algo = opts.algo || 'astar';
    const heuristic = opts.heuristic || 'manhattan';
    const connectivity = opts.connectivity === 8 ? 8 : 4;
    const res = runSingleGridSearch({
      walls: opts.walls,
      start: opts.start,
      goal: opts.goal,
      algo,
      heuristic,
      connectivity
    });
    const ref = algo === 'dijkstra'
      ? res
      : runSingleGridSearch({
          walls: opts.walls,
          start: opts.start,
          goal: opts.goal,
          algo: 'dijkstra',
          heuristic: 'manhattan',
          connectivity
        });
    res.optimalCost = ref.cost;
    res.dijkstraExpanded = ref.expandedCount;
    res.isOptimal = res.found && ref.found ? Math.abs(res.cost - ref.cost) <= 1e-6 : !res.found && !ref.found;
    res.admissible = !(connectivity === 8 && heuristic === 'manhattan' && algo === 'astar') && algo !== 'greedy';
    return res;
  }

  /* --------------------------------------------------------------------------
     Geometry Helpers (Segment-AABB & Closest-Point-on-AABB)
     -------------------------------------------------------------------------- */
  function pointInRect(x, y, rect, margin) {
    const m = margin || 0;
    return (
      x >= rect.x - m &&
      x <= rect.x + rect.w + m &&
      y >= rect.y - m &&
      y <= rect.y + rect.h + m
    );
  }

  // Exact Liang-Barsky slab segment-AABB intersection. Returns entry t in [0,1] or null.
  function rayRectIntersect(x0, y0, dx, dy, rect, margin) {
    const m = margin || 0;
    const minX = rect.x - m;
    const maxX = rect.x + rect.w + m;
    const minY = rect.y - m;
    const maxY = rect.y + rect.h + m;

    let tmin = 0;
    let tmax = Infinity;

    if (Math.abs(dx) < 1e-12) {
      if (x0 < minX || x0 > maxX) return null;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - x0) * inv;
      let t2 = (maxX - x0) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    if (Math.abs(dy) < 1e-12) {
      if (y0 < minY || y0 > maxY) return null;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - y0) * inv;
      let t2 = (maxY - y0) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }

    return tmax >= 0 ? Math.max(0, tmin) : null;
  }

  function segmentIntersectsRect(x1, y1, x2, y2, rect, margin) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const t = rayRectIntersect(x1, y1, dx, dy, rect, margin);
    return t !== null && t <= 1.0 + 1e-12;
  }

  function segmentClear(x1, y1, x2, y2, obstacles, margin) {
    for (let i = 0; i < obstacles.length; i++) {
      if (segmentIntersectsRect(x1, y1, x2, y2, obstacles[i], margin)) return false;
    }
    return true;
  }

  function pointClear(x, y, obstacles, margin) {
    for (let i = 0; i < obstacles.length; i++) {
      if (pointInRect(x, y, obstacles[i], margin)) return false;
    }
    return true;
  }

  function pathLength2D(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return total;
  }

  /* --------------------------------------------------------------------------
     LAB 2: RRT (Rapidly-Exploring Random Tree) Motion Planner
     -------------------------------------------------------------------------- */
  const RRT_BOUNDS = { w: 100, h: 60 };

  const RRT_PRESETS = {
    bug_wall: {
      label: 'Center Barrier',
      start: { x: 10, y: 30 },
      goal: { x: 90, y: 30 },
      obstacles: [
        { x: 42, y: 8, w: 10, h: 36 },
        { x: 64, y: 20, w: 9, h: 32 },
        { x: 24, y: 34, w: 8, h: 20 }
      ]
    },
    corridor: {
      label: 'Narrow Corridor',
      start: { x: 10, y: 12 },
      goal: { x: 90, y: 48 },
      obstacles: [
        { x: 25, y: 0, w: 12, h: 42 },
        { x: 49, y: 18, w: 12, h: 42 },
        { x: 72, y: 0, w: 10, h: 38 }
      ]
    },
    clutter: {
      label: 'Obstacle Field',
      start: { x: 8, y: 30 },
      goal: { x: 92, y: 30 },
      obstacles: [
        { x: 22, y: 10, w: 10, h: 16 },
        { x: 25, y: 36, w: 12, h: 14 },
        { x: 44, y: 21, w: 11, h: 18 },
        { x: 62, y: 6, w: 12, h: 15 },
        { x: 64, y: 38, w: 11, h: 16 },
        { x: 78, y: 22, w: 7, h: 13 }
      ]
    },
    utrap: {
      label: 'U-Shape Escape',
      start: { x: 24, y: 30 },
      goal: { x: 88, y: 30 },
      obstacles: [
        { x: 46, y: 10, w: 8, h: 40 },
        { x: 18, y: 10, w: 28, h: 7 },
        { x: 18, y: 43, w: 28, h: 7 }
      ]
    }
  };

  function shortcutPath(path, obstacles, margin, seed) {
    if (!path || path.length < 3) return path ? path.slice() : [];
    let pts = path.map((p) => ({ x: p.x, y: p.y }));
    const rng = mulberry32(seed || 1337);
    // Deterministic backward greedy shortcutting first
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < pts.length - 2; i++) {
        for (let j = pts.length - 1; j >= i + 2; j--) {
          if (segmentClear(pts[i].x, pts[i].y, pts[j].x, pts[j].y, obstacles, margin)) {
            pts.splice(i + 1, j - i - 1);
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
    }
    // Slight randomized pruning pass for tighter diagonals
    for (let k = 0; k < 24 && pts.length > 2; k++) {
      const i = Math.floor(rng() * (pts.length - 2));
      const j = i + 2 + Math.floor(rng() * (pts.length - i - 2));
      if (j < pts.length && segmentClear(pts[i].x, pts[i].y, pts[j].x, pts[j].y, obstacles, margin)) {
        pts.splice(i + 1, j - i - 1);
      }
    }
    return pts;
  }

  function runRRT(opts) {
    const start = opts.start || { x: 10, y: 30 };
    const goal = opts.goal || { x: 90, y: 30 };
    const obstacles = opts.obstacles || [];
    const bounds = opts.bounds || RRT_BOUNDS;
    const stepSize = clamp(Number(opts.stepSize) || 5.5, 1.5, 25);
    const goalBias = clamp(Number(opts.goalBias ?? 0.12), 0, 0.8);
    const maxIterations = clamp(Math.floor(Number(opts.maxIterations) || 1200), 50, 4000);
    const goalRadius = clamp(Number(opts.goalRadius) || 4.5, 1.5, 12);
    const margin = Math.max(0, Number(opts.margin) || 0.9);
    const seed = opts.seed !== undefined ? opts.seed : 42;

    const rng = mulberry32(seed);
    const nodes = [{ x: start.x, y: start.y, parent: -1 }];
    const samples = [];
    let goalNodeIdx = -1;
    let rejected = 0;
    let iter = 0;

    for (iter = 1; iter <= maxIterations; iter++) {
      const biasHit = rng() < goalBias;
      const sx = biasHit ? goal.x : rng() * bounds.w;
      const sy = biasHit ? goal.y : rng() * bounds.h;
      if (samples.length < 180) samples.push({ x: sx, y: sy, bias: biasHit });

      // Find nearest existing tree node
      let nearestIdx = 0;
      let bestDistSq = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        const dx = sx - nodes[i].x;
        const dy = sy - nodes[i].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          nearestIdx = i;
        }
      }

      const nr = nodes[nearestIdx];
      const dist = Math.sqrt(bestDistSq);
      if (dist < 1e-6) continue;
      const steer = Math.min(dist, stepSize);
      const nx = clamp(nr.x + ((sx - nr.x) / dist) * steer, 0, bounds.w);
      const ny = clamp(nr.y + ((sy - nr.y) / dist) * steer, 0, bounds.h);

      if (!segmentClear(nr.x, nr.y, nx, ny, obstacles, margin)) {
        rejected++;
        continue;
      }

      const newIdx = nodes.length;
      nodes.push({ x: nx, y: ny, parent: nearestIdx });

      const dGoal = Math.hypot(goal.x - nx, goal.y - ny);
      if (dGoal <= Math.max(goalRadius, stepSize * 0.9) && segmentClear(nx, ny, goal.x, goal.y, obstacles, margin)) {
        goalNodeIdx = nodes.length;
        nodes.push({ x: goal.x, y: goal.y, parent: newIdx });
        break;
      }
    }

    const path = [];
    if (goalNodeIdx !== -1) {
      let idx = goalNodeIdx;
      while (idx !== -1) {
        path.push({ x: nodes[idx].x, y: nodes[idx].y });
        idx = nodes[idx].parent;
      }
      path.reverse();
    }

    const smoothPath = path.length > 0 ? shortcutPath(path, obstacles, margin, seed + 7) : [];
    const edges = [];
    for (let i = 1; i < nodes.length; i++) {
      const p = nodes[nodes[i].parent];
      edges.push({ x1: p.x, y1: p.y, x2: nodes[i].x, y2: nodes[i].y });
    }

    return {
      found: path.length > 0,
      nodes,
      edges,
      samples,
      path,
      smoothPath,
      iterations: Math.min(iter, maxIterations),
      rejected,
      treeSize: nodes.length,
      rawLength: pathLength2D(path),
      smoothLength: pathLength2D(smoothPath),
      start,
      goal,
      obstacles,
      bounds,
      margin
    };
  }

  /* --------------------------------------------------------------------------
     LAB 3: Artificial Potential Fields & Local Minima
     -------------------------------------------------------------------------- */
  const APF_BOUNDS = { w: 100, h: 60 };

  const APF_PRESETS = {
    utrap: {
      label: 'U-Shaped Local Minimum Trap',
      start: { x: 18, y: 30 },
      goal: { x: 86, y: 30 },
      kAtt: 1.0,
      kRep: 2200,
      d0: 14,
      obstacles: [
        { x: 52, y: 12, w: 6, h: 36 },
        { x: 32, y: 12, w: 20, h: 5 },
        { x: 32, y: 43, w: 20, h: 5 }
      ]
    },
    slalom: {
      label: 'Smooth Obstacle Slalom',
      start: { x: 10, y: 30 },
      goal: { x: 90, y: 30 },
      kAtt: 1.0,
      kRep: 1800,
      d0: 13,
      obstacles: [
        { x: 30, y: 15, w: 10, h: 12 },
        { x: 58, y: 33, w: 10, h: 12 }
      ]
    },
    center_block: {
      label: 'Symmetric Saddle Point',
      start: { x: 12, y: 30 },
      goal: { x: 88, y: 30 },
      kAtt: 1.0,
      kRep: 2600,
      d0: 14,
      obstacles: [
        { x: 46, y: 20, w: 10, h: 20 }
      ]
    },
    twin_gate: {
      label: 'Twin Pillars Gate',
      start: { x: 10, y: 30 },
      goal: { x: 90, y: 30 },
      kAtt: 1.0,
      kRep: 1600,
      d0: 12,
      obstacles: [
        { x: 44, y: 6, w: 10, h: 18 },
        { x: 44, y: 36, w: 10, h: 18 }
      ]
    }
  };

  function closestPointOnRect(x, y, r) {
    const cx = clamp(x, r.x, r.x + r.w);
    const cy = clamp(y, r.y, r.y + r.h);
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d > 1e-6) {
      return { dist: d, nx: dx / d, ny: dy / d, inside: false };
    }
    // Inside obstacle: push toward nearest edge
    const dl = x - r.x;
    const dr = r.x + r.w - x;
    const dt = y - r.y;
    const db = r.y + r.h - y;
    const m = Math.min(dl, dr, dt, db);
    if (m === dl) return { dist: -dl, nx: -1, ny: 0, inside: true };
    if (m === dr) return { dist: -dr, nx: 1, ny: 0, inside: true };
    if (m === dt) return { dist: -dt, nx: 0, ny: -1, inside: true };
    return { dist: -db, nx: 0, ny: 1, inside: true };
  }

  function computeAPFField(x, y, goal, obstacles, params) {
    const kAtt = params.kAtt ?? 1.0;
    const kRep = params.kRep ?? 2200;
    const d0 = params.d0 ?? 14;
    const dxG = goal.x - x;
    const dyG = goal.y - y;
    const distG = Math.hypot(dxG, dyG);

    // Conic-quadratic attractive potential (capped gradient for numerical stability)
    const dStar = 25;
    let fxAtt = 0;
    let fyAtt = 0;
    let uAtt = 0;
    if (distG <= dStar) {
      uAtt = 0.5 * kAtt * distG * distG;
      fxAtt = kAtt * dxG;
      fyAtt = kAtt * dyG;
    } else {
      uAtt = dStar * kAtt * distG - 0.5 * kAtt * dStar * dStar;
      fxAtt = dStar * kAtt * (dxG / distG);
      fyAtt = dStar * kAtt * (dyG / distG);
    }

    let fxRep = 0;
    let fyRep = 0;
    let uRep = 0;
    let inside = false;
    let minObsDist = Infinity;

    for (let i = 0; i < obstacles.length; i++) {
      const cp = closestPointOnRect(x, y, obstacles[i]);
      if (cp.dist < minObsDist) minObsDist = cp.dist;
      if (cp.inside) {
        inside = true;
        fxRep += cp.nx * 120;
        fyRep += cp.ny * 120;
        uRep += 5000;
      } else if (cp.dist < d0) {
        const dEff = Math.max(cp.dist, 0.8);
        const term = 1 / dEff - 1 / d0;
        const mag = kRep * term * (1 / (dEff * dEff));
        fxRep += mag * cp.nx;
        fyRep += mag * cp.ny;
        uRep += 0.5 * kRep * term * term;
      }
    }

    const fx = fxAtt + fxRep;
    const fy = fyAtt + fyRep;
    return {
      fx,
      fy,
      fMag: Math.hypot(fx, fy),
      fxAtt,
      fyAtt,
      fxRep,
      fyRep,
      uAtt,
      uRep,
      uTotal: uAtt + uRep,
      distG,
      minObsDist,
      inside
    };
  }

  function simulateAPF(opts) {
    const start = opts.start || { x: 18, y: 30 };
    const goal = opts.goal || { x: 86, y: 30 };
    const obstacles = opts.obstacles || [];
    const bounds = opts.bounds || APF_BOUNDS;
    const params = {
      kAtt: Number(opts.kAtt ?? 1.0),
      kRep: Number(opts.kRep ?? 2200),
      d0: Number(opts.d0 ?? 14)
    };
    const stepSize = clamp(Number(opts.stepSize) || 0.75, 0.2, 2.5);
    const maxSteps = clamp(Math.floor(Number(opts.maxSteps) || 320), 20, 800);
    const goalTol = 2.0;

    let x = start.x;
    let y = start.y;
    const path = [{ x, y }];
    let status = 'max_steps';
    let finalForce = 0;

    for (let s = 0; s < maxSteps; s++) {
      const f = computeAPFField(x, y, goal, obstacles, params);
      finalForce = f.fMag;
      if (f.distG <= goalTol) {
        path.push({ x: goal.x, y: goal.y });
        status = 'reached';
        break;
      }
      if (f.fMag < 0.08) {
        status = 'local_min';
        break;
      }
      // Smooth velocity step capped at stepSize
      const move = Math.min(stepSize, f.fMag * 0.055);
      const nx = clamp(x + (f.fx / f.fMag) * move, 1, bounds.w - 1);
      const ny = clamp(y + (f.fy / f.fMag) * move, 1, bounds.h - 1);
      path.push({ x: nx, y: ny });
      x = nx;
      y = ny;

      // Detect oscillation / trapped in local minimum basin
      if (path.length >= 28) {
        const prev = path[path.length - 25];
        if (Math.hypot(x - prev.x, y - prev.y) < 1.35 && f.distG > goalTol * 2) {
          status = 'local_min';
          break;
        }
      }
    }

    const end = path[path.length - 1];
    return {
      status,
      path,
      steps: path.length - 1,
      pathLength: pathLength2D(path),
      finalDistToGoal: Math.hypot(goal.x - end.x, goal.y - end.y),
      finalForce,
      stuckPoint: status === 'local_min' ? end : null,
      start,
      goal,
      obstacles,
      bounds,
      params
    };
  }

  /* --------------------------------------------------------------------------
     LAB 4: 2-DOF Planar Robotic Arm (Exact FK & Law-of-Cosines IK)
     -------------------------------------------------------------------------- */
  function solveFK(L1, L2, theta1Deg, theta2Deg) {
    const t1 = degToRad(theta1Deg);
    const t2 = degToRad(theta2Deg);
    const elbowX = L1 * Math.cos(t1);
    const elbowY = L1 * Math.sin(t1);
    const endX = elbowX + L2 * Math.cos(t1 + t2);
    const endY = elbowY + L2 * Math.sin(t1 + t2);
    const detJ = L1 * L2 * Math.sin(t2);
    const singular = Math.abs(Math.sin(t2)) < 0.05;
    const r = Math.hypot(endX, endY);
    const rMin = Math.abs(L1 - L2);
    const rMax = L1 + L2;
    return {
      L1,
      L2,
      theta1Deg,
      theta2Deg,
      theta1Rad: t1,
      theta2Rad: t2,
      elbow: { x: elbowX, y: elbowY },
      end: { x: endX, y: endY },
      r,
      rMin,
      rMax,
      detJ,
      manipulability: Math.abs(detJ) / Math.max(1e-9, L1 * L2),
      singular,
      singularityType: singular ? (Math.cos(t2) > 0 ? 'fully_extended' : 'fully_folded') : 'none',
      jacobian: [
        [-L1 * Math.sin(t1) - L2 * Math.sin(t1 + t2), -L2 * Math.sin(t1 + t2)],
        [L1 * Math.cos(t1) + L2 * Math.cos(t1 + t2), L2 * Math.cos(t1 + t2)]
      ]
    };
  }

  function solveIK(L1, L2, x, y, elbowConfig) {
    const mode = elbowConfig === 'down' ? 'down' : 'up';
    const r = Math.hypot(x, y);
    const rMin = Math.abs(L1 - L2);
    const rMax = L1 + L2;
    const denom = 2 * L1 * L2;
    const rawCos2 = denom > 1e-12 ? (x * x + y * y - L1 * L1 - L2 * L2) / denom : 2;
    const eps = 1e-9;

    const reachable = r <= rMax + eps && r >= rMin - eps && Math.abs(rawCos2) <= 1 + eps;
    let reason = 'reachable';
    let tx = x;
    let ty = y;

    if (!reachable) {
      reason = r > rMax + eps ? 'beyond_max' : 'inside_min';
      const angle = r > 1e-9 ? Math.atan2(y, x) : 0;
      const rc = reason === 'beyond_max' ? rMax : rMin;
      tx = rc * Math.cos(angle);
      ty = rc * Math.sin(angle);
    }

    const cos2 = clamp(
      denom > 1e-12 ? (tx * tx + ty * ty - L1 * L1 - L2 * L2) / denom : 1,
      -1,
      1
    );
    const sin2Mag = Math.sqrt(Math.max(0, 1 - cos2 * cos2));
    // Elbow-up uses negative theta2 (bends elbow above line-of-sight in Y-up frame)
    const t2 = mode === 'up' ? -Math.atan2(sin2Mag, cos2) : Math.atan2(sin2Mag, cos2);
    const k1 = L1 + L2 * Math.cos(t2);
    const k2 = L2 * Math.sin(t2);
    const t1 = Math.atan2(ty, tx) - Math.atan2(k2, k1);

    const theta1Deg = radToDeg(wrapAngle(t1));
    const theta2Deg = radToDeg(wrapAngle(t2));
    const fk = solveFK(L1, L2, theta1Deg, theta2Deg);
    const targetErr = Math.hypot(fk.end.x - x, fk.end.y - y);

    return {
      reachable,
      reason,
      elbowConfig: mode,
      target: { x, y },
      clampedTarget: { x: tx, y: ty },
      cosTheta2: rawCos2,
      theta1Deg,
      theta2Deg,
      theta1Rad: wrapAngle(t1),
      theta2Rad: wrapAngle(t2),
      elbow: fk.elbow,
      end: fk.end,
      r,
      rMin,
      rMax,
      detJ: fk.detJ,
      manipulability: fk.manipulability,
      singular: fk.singular,
      singularityType: fk.singularityType,
      targetErr
    };
  }

  /* --------------------------------------------------------------------------
     LAB 5: 1D Scalar Kalman Filter (Exact Predict <-> Update)
     -------------------------------------------------------------------------- */
  function runKalman1D(opts) {
    const steps = clamp(Math.floor(Number(opts.steps) || 60), 10, 200);
    const Q = clamp(Number(opts.Q ?? 0.35), 0.001, 20);
    const R = clamp(Number(opts.R ?? 4.0), 0.05, 50);
    const dt = Number(opts.dt) || 1.0;
    const profile = opts.profile || 'constant';
    const seed = opts.seed !== undefined ? opts.seed : 2025;
    const initP = Number(opts.initP ?? 10.0);

    const rng = mulberry32(seed);
    const gauss = makeGaussian(rng);

    const sigmaQ = Math.sqrt(Q);
    const sigmaR = Math.sqrt(R);

    let xTrue = 0;
    let xEst = 0;
    let P = initP;

    const history = [];
    let sqErrSensor = 0;
    let sqErrKalman = 0;

    for (let k = 0; k < steps; k++) {
      let u = 1.0;
      if (profile === 'sine') u = 1.2 * Math.cos(k * 0.16);
      else if (profile === 'stop_go') u = k < 18 ? 1.4 : k < 36 ? 0.0 : 1.1;
      else if (profile === 'step') u = k === 25 ? 8.0 : 0.3;

      const processNoise = k === 0 ? 0 : sigmaQ * gauss() * 0.45;
      if (k > 0) xTrue += u * dt + processNoise;
      const z = xTrue + sigmaR * gauss();

      // PREDICT
      const xPred = k === 0 ? xEst : xEst + u * dt;
      const PPred = k === 0 ? P : P + Q;

      // UPDATE
      const S = PPred + R;
      const K = PPred / S;
      const innovation = z - xPred;
      xEst = xPred + K * innovation;
      P = (1 - K) * PPred;

      const errS = z - xTrue;
      const errK = xEst - xTrue;
      sqErrSensor += errS * errS;
      sqErrKalman += errK * errK;

      history.push({
        k,
        t: k * dt,
        u,
        xTrue,
        z,
        xPred,
        xEst,
        P,
        sigma: Math.sqrt(P),
        K,
        innovation
      });
    }

    // Exact theoretical steady-state Riccati gain for P_next = P - P^2/(P+R) + Q
    const Pss = (-Q + Math.sqrt(Q * Q + 4 * Q * R)) / 2;
    const Kss = (Pss + Q) / (Pss + Q + R);

    const mseSensor = sqErrSensor / steps;
    const mseKalman = sqErrKalman / steps;

    return {
      steps,
      Q,
      R,
      profile,
      history,
      mseSensor,
      mseKalman,
      rmseSensor: Math.sqrt(mseSensor),
      rmseKalman: Math.sqrt(mseKalman),
      improvementPct: mseSensor > 1e-12 ? ((mseSensor - mseKalman) / mseSensor) * 100 : 0,
      finalK: history[history.length - 1].K,
      finalSigma: history[history.length - 1].sigma,
      steadyStateK: Kss,
      steadyStateP: Pss
    };
  }

  /* --------------------------------------------------------------------------
     LAB 6: 2D Covariance Ellipse & Sensor Fusion (Exact 2x2 Matrix Math)
     -------------------------------------------------------------------------- */
  function rotCov2D(sx, sy, angleDeg) {
    const a = degToRad(angleDeg);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const vx = sx * sx;
    const vy = sy * sy;
    return [
      [c * c * vx + s * s * vy, c * s * (vx - vy)],
      [c * s * (vx - vy), s * s * vx + c * c * vy]
    ];
  }

  function add2x2(A, B) {
    return [
      [A[0][0] + B[0][0], A[0][1] + B[0][1]],
      [A[1][0] + B[1][0], A[1][1] + B[1][1]]
    ];
  }

  function sub2x2(A, B) {
    return [
      [A[0][0] - B[0][0], A[0][1] - B[0][1]],
      [A[1][0] - B[1][0], A[1][1] - B[1][1]]
    ];
  }

  function mul2x2(A, B) {
    return [
      [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
      [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]
    ];
  }

  function transpose2x2(A) {
    return [
      [A[0][0], A[1][0]],
      [A[0][1], A[1][1]]
    ];
  }

  function inv2x2(A) {
    const det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
    if (Math.abs(det) < 1e-12) return null;
    const invD = 1 / det;
    return [
      [A[1][1] * invD, -A[0][1] * invD],
      [-A[1][0] * invD, A[0][0] * invD]
    ];
  }

  function covarianceEllipse(P, scale) {
    const s = scale !== undefined ? scale : 2.0; // default 2σ
    const a = P[0][0];
    const b = 0.5 * (P[0][1] + P[1][0]);
    const c = P[1][1];
    const trace = a + c;
    const diff = a - c;
    const root = Math.sqrt(Math.max(0, diff * diff + 4 * b * b));
    const lambda1 = Math.max(0, 0.5 * (trace + root));
    const lambda2 = Math.max(0, 0.5 * (trace - root));
    const angleRad = 0.5 * Math.atan2(2 * b, diff);
    const rx = s * Math.sqrt(lambda1);
    const ry = s * Math.sqrt(lambda2);
    return {
      lambda1,
      lambda2,
      angleRad,
      angleDeg: radToDeg(angleRad),
      rx,
      ry,
      area: Math.PI * rx * ry,
      trace
    };
  }

  function fuse2DGaussian(muPred, PPred, muMeas, PMeas, scale) {
    const S = add2x2(PPred, PMeas);
    const SInv = inv2x2(S);
    if (!SInv) throw new Error('Singular innovation covariance');
    const K = mul2x2(PPred, SInv);
    const y = [muMeas.x - muPred.x, muMeas.y - muPred.y];
    const muPost = {
      x: muPred.x + K[0][0] * y[0] + K[0][1] * y[1],
      y: muPred.y + K[1][0] * y[0] + K[1][1] * y[1]
    };
    // Joseph stabilized form guarantees symmetry & PSD
    const IKH = sub2x2([[1, 0], [0, 1]], K);
    const PPost = add2x2(
      mul2x2(mul2x2(IKH, PPred), transpose2x2(IKH)),
      mul2x2(mul2x2(K, PMeas), transpose2x2(K))
    );
    // Symmetrize floating-point noise
    const b = 0.5 * (PPost[0][1] + PPost[1][0]);
    PPost[0][1] = b;
    PPost[1][0] = b;

    const mahalSq =
      y[0] * (SInv[0][0] * y[0] + SInv[0][1] * y[1]) +
      y[1] * (SInv[1][0] * y[0] + SInv[1][1] * y[1]);

    const sc = scale !== undefined ? scale : 2.0;
    const ePred = covarianceEllipse(PPred, sc);
    const eMeas = covarianceEllipse(PMeas, sc);
    const ePost = covarianceEllipse(PPost, sc);

    return {
      muPred,
      muMeas,
      muPost,
      PPred,
      PMeas,
      PPost,
      K,
      S,
      innovation: { x: y[0], y: y[1] },
      mahalanobis: Math.sqrt(Math.max(0, mahalSq)),
      ellipses: { pred: ePred, meas: eMeas, post: ePost },
      areaReductionPct: ePred.area > 1e-12 ? ((ePred.area - ePost.area) / ePred.area) * 100 : 0
    };
  }

  const COVARIANCE_PRESETS = {
    orthogonal: {
      label: 'Crossed Uncertainty (Tightest Fusion)',
      pred: { x: -2.0, y: -0.6, sx: 4.0, sy: 1.2, angle: 10 },
      meas: { x: 2.2, y: 1.1, sx: 4.0, sy: 1.0, angle: 100 }
    },
    gps_fix: {
      label: 'Drift Odometry + Isotropic GPS',
      pred: { x: -3.2, y: 0.4, sx: 4.6, sy: 2.4, angle: 25 },
      meas: { x: 1.5, y: -0.8, sx: 1.6, sy: 1.6, angle: 0 }
    },
    range_only: {
      label: 'Sharp Bearing Landmark Update',
      pred: { x: -1.8, y: 1.2, sx: 2.6, sy: 2.6, angle: 0 },
      meas: { x: 2.4, y: -0.9, sx: 5.0, sy: 0.7, angle: -35 }
    },
    outlier: {
      label: 'High-Innovation (Outlier Check)',
      pred: { x: -4.8, y: -1.5, sx: 1.4, sy: 1.1, angle: 0 },
      meas: { x: 4.6, y: 2.2, sx: 1.4, sy: 1.1, angle: 0 }
    }
  };

  /* --------------------------------------------------------------------------
     LAB 7: Lidar Raycasting & Log-Odds Occupancy Grid Mapping
     -------------------------------------------------------------------------- */
  const LIDAR_BOUNDS = { w: 120, h: 80 };
  const OCC_COLS = 30;
  const OCC_ROWS = 20;

  const LIDAR_PRESETS = {
    office: {
      label: 'Office Floorplan',
      robot: { x: 32, y: 40, thetaDeg: 15 },
      obstacles: [
        { x: 22, y: 14, w: 16, h: 8 },
        { x: 54, y: 0, w: 6, h: 30 },
        { x: 54, y: 48, w: 6, h: 32 },
        { x: 78, y: 22, w: 22, h: 10 },
        { x: 76, y: 54, w: 18, h: 12 },
        { x: 16, y: 58, w: 20, h: 8 }
      ]
    },
    corridor: {
      label: 'Hallway Pillars',
      robot: { x: 18, y: 40, thetaDeg: 0 },
      obstacles: [
        { x: 0, y: 0, w: 120, h: 14 },
        { x: 0, y: 66, w: 120, h: 14 },
        { x: 36, y: 26, w: 8, h: 10 },
        { x: 64, y: 44, w: 8, h: 10 },
        { x: 92, y: 26, w: 8, h: 10 }
      ]
    },
    courtyard: {
      label: 'Central Courtyard',
      robot: { x: 60, y: 40, thetaDeg: -30 },
      obstacles: [
        { x: 26, y: 20, w: 12, h: 14 },
        { x: 82, y: 20, w: 12, h: 14 },
        { x: 26, y: 46, w: 12, h: 14 },
        { x: 82, y: 46, w: 12, h: 14 }
      ]
    }
  };

  function createOccGrid(cols, rows) {
    const c = cols || OCC_COLS;
    const r = rows || OCC_ROWS;
    return {
      cols: c,
      rows: r,
      logOdds: new Float32Array(c * r)
    };
  }

  function logOddsToProb(l) {
    return 1 - 1 / (1 + Math.exp(l));
  }

  function castLidarScan(opts) {
    const robot = opts.robot || { x: 32, y: 40, thetaDeg: 0 };
    const obstacles = opts.obstacles || [];
    const bounds = opts.bounds || LIDAR_BOUNDS;
    const numBeams = clamp(Math.floor(Number(opts.numBeams) || 48), 8, 180);
    const fovDeg = clamp(Number(opts.fovDeg) || 270, 30, 360);
    const maxRange = clamp(Number(opts.maxRange) || 55, 12, 110);
    const noiseStd = clamp(Number(opts.noiseStd) || 0, 0, 3);
    const seed = opts.seed !== undefined ? opts.seed : 99;

    const rng = mulberry32(seed);
    const gauss = makeGaussian(rng);

    // Build boundary walls around the room
    const wallT = 0.5;
    const allRects = obstacles.concat([
      { x: -wallT, y: -wallT, w: bounds.w + 2 * wallT, h: wallT },
      { x: -wallT, y: bounds.h, w: bounds.w + 2 * wallT, h: wallT },
      { x: -wallT, y: 0, w: wallT, h: bounds.h },
      { x: bounds.w, y: 0, w: wallT, h: bounds.h }
    ]);

    const rays = [];
    const baseRad = degToRad(robot.thetaDeg);
    const fovRad = degToRad(fovDeg);

    for (let i = 0; i < numBeams; i++) {
      const frac = fovDeg >= 359.5 ? i / numBeams : numBeams === 1 ? 0.5 : i / (numBeams - 1);
      const rel = -fovRad / 2 + frac * fovRad;
      const ang = baseRad + rel;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);

      let bestT = maxRange;
      let hit = false;
      for (let j = 0; j < allRects.length; j++) {
        const t = rayRectIntersect(robot.x, robot.y, dx, dy, allRects[j], 0);
        if (t !== null && t < bestT && t > 1e-4) {
          bestT = t;
          hit = true;
        }
      }

      const trueDist = bestT;
      let measuredDist = trueDist;
      if (hit && noiseStd > 0) {
        measuredDist = clamp(trueDist + gauss() * noiseStd, 1.0, maxRange);
      }

      rays.push({
        angleRad: ang,
        relAngleDeg: radToDeg(rel),
        hit,
        trueDist,
        dist: measuredDist,
        hx: clamp(robot.x + dx * measuredDist, 0, bounds.w),
        hy: clamp(robot.y + dy * measuredDist, 0, bounds.h)
      });
    }

    return { rays, robot, maxRange, fovDeg, bounds };
  }

  function bresenhamCells(c0, r0, c1, r1) {
    const cells = [];
    let x0 = c0;
    let y0 = r0;
    const dx = Math.abs(c1 - x0);
    const dy = Math.abs(r1 - y0);
    const sx = x0 < c1 ? 1 : -1;
    const sy = y0 < r1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      cells.push([x0, y0]);
      if (x0 === c1 && y0 === r1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    return cells;
  }

  function updateOccGrid(grid, scan, opts) {
    const lOcc = (opts && opts.lOcc) || 0.85;
    const lFree = (opts && opts.lFree) || -0.42;
    const lMin = -4.0;
    const lMax = 4.0;
    const cellW = scan.bounds.w / grid.cols;
    const cellH = scan.bounds.h / grid.rows;

    const rc = clamp(Math.floor(scan.robot.x / cellW), 0, grid.cols - 1);
    const rr = clamp(Math.floor(scan.robot.y / cellH), 0, grid.rows - 1);

    for (let i = 0; i < scan.rays.length; i++) {
      const ray = scan.rays[i];
      const hc = clamp(Math.floor(ray.hx / cellW), 0, grid.cols - 1);
      const hr = clamp(Math.floor(ray.hy / cellH), 0, grid.rows - 1);
      const line = bresenhamCells(rc, rr, hc, hr);

      const freeEnd = ray.hit ? line.length - 1 : line.length;
      for (let k = 0; k < freeEnd; k++) {
        const c = line[k][0];
        const r = line[k][1];
        if (c >= 0 && c < grid.cols && r >= 0 && r < grid.rows) {
          const id = r * grid.cols + c;
          grid.logOdds[id] = clamp(grid.logOdds[id] + lFree, lMin, lMax);
        }
      }
      if (ray.hit) {
        const id = hr * grid.cols + hc;
        grid.logOdds[id] = clamp(grid.logOdds[id] + lOcc, lMin, lMax);
      }
    }

    let freeCount = 0;
    let occCount = 0;
    let unknownCount = 0;
    for (let i = 0; i < grid.logOdds.length; i++) {
      const l = grid.logOdds[i];
      if (l > 0.25) occCount++;
      else if (l < -0.2) freeCount++;
      else unknownCount++;
    }
    const total = grid.logOdds.length;
    return {
      freeCount,
      occCount,
      unknownCount,
      mappedPct: ((freeCount + occCount) / total) * 100
    };
  }

  /* --------------------------------------------------------------------------
     LAB 8: Differential-Drive Odometry & Unicycle Kinematics
     -------------------------------------------------------------------------- */
  function stepUnicycleExact(pose, v, omega, dt) {
    if (Math.abs(omega) < 1e-9) {
      return {
        x: pose.x + v * dt * Math.cos(pose.theta),
        y: pose.y + v * dt * Math.sin(pose.theta),
        theta: pose.theta
      };
    }
    const R = v / omega;
    const nt = pose.theta + omega * dt;
    return {
      x: pose.x + R * (Math.sin(nt) - Math.sin(pose.theta)),
      y: pose.y - R * (Math.cos(nt) - Math.cos(pose.theta)),
      theta: nt
    };
  }

  const DIFF_PRESETS = {
    straight: {
      label: 'Straight Line',
      wheelbase: 0.6,
      dt: 0.05,
      steps: 120,
      vL: 1.5,
      vR: 1.5,
      schedule: null
    },
    circle: {
      label: 'Constant Circle',
      wheelbase: 0.6,
      dt: 0.05,
      steps: 168,
      vL: 1.2,
      vR: 2.0,
      schedule: null
    },
    figure8: {
      label: 'Figure-8 Trajectory',
      wheelbase: 0.6,
      dt: 0.05,
      steps: 240,
      vL: 1.1,
      vR: 2.1,
      schedule: function (t, totalT) {
        return t < totalT / 2 ? { vL: 1.0, vR: 2.2 } : { vL: 2.2, vR: 1.0 };
      }
    },
    square: {
      label: 'Square Patrol',
      wheelbase: 0.6,
      dt: 0.05,
      steps: 280,
      vL: 1.6,
      vR: 1.6,
      schedule: function (t) {
        const seg = Math.floor(t / 3.5) % 4;
        const local = t - Math.floor(t / 3.5) * 3.5;
        if (local < 2.2) return { vL: 1.8, vR: 1.8 };
        // Turn ~90 deg in 1.3s: omega = (pi/2)/1.3 ≈ 1.2083 rad/s -> dV = omega * L
        const half = (Math.PI / 2 / 1.3) * 0.6 * 0.5;
        void seg;
        return { vL: -half, vR: half };
      }
    }
  };

  function simulateDiffDrive(opts) {
    const L = clamp(Number(opts.wheelbase) || 0.6, 0.15, 2.0);
    const dt = clamp(Number(opts.dt) || 0.05, 0.01, 0.2);
    const steps = clamp(Math.floor(Number(opts.steps) || 160), 10, 600);
    const baseVL = Number(opts.vL ?? 1.2);
    const baseVR = Number(opts.vR ?? 2.0);
    const slipPctL = clamp(Number(opts.slipL ?? 0), -30, 30);
    const slipPctR = clamp(Number(opts.slipR ?? 0), -30, 30);
    const wheelRadiusBiasPct = clamp(Number(opts.radiusBiasPct ?? 0), -15, 15);
    const schedule = typeof opts.schedule === 'function' ? opts.schedule : null;
    const totalT = steps * dt;

    let odom = { x: 0, y: 0, theta: 0 };
    let truth = { x: 0, y: 0, theta: 0 };

    const odomPath = [{ x: 0, y: 0, theta: 0, t: 0, v: 0, omega: 0 }];
    const truePath = [{ x: 0, y: 0, theta: 0, t: 0 }];
    let distance = 0;

    for (let i = 1; i <= steps; i++) {
      const t = (i - 1) * dt;
      const cmd = schedule ? schedule(t, totalT) : { vL: baseVL, vR: baseVR };
      const vCmd = 0.5 * (cmd.vR + cmd.vL);
      const wCmd = (cmd.vR - cmd.vL) / L;

      // Actual wheel velocities incorporate slip + slight right-wheel radius mismatch
      const vLReal = cmd.vL * (1 - slipPctL / 100);
      const vRReal = cmd.vR * (1 - slipPctR / 100) * (1 + wheelRadiusBiasPct / 100);
      const vReal = 0.5 * (vRReal + vLReal);
      const wReal = (vRReal - vLReal) / L;

      odom = stepUnicycleExact(odom, vCmd, wCmd, dt);
      truth = stepUnicycleExact(truth, vReal, wReal, dt);
      distance += Math.abs(vReal) * dt;

      odomPath.push({ x: odom.x, y: odom.y, theta: odom.theta, t: i * dt, v: vCmd, omega: wCmd });
      truePath.push({ x: truth.x, y: truth.y, theta: truth.theta, t: i * dt });
    }

    const v0 = 0.5 * (baseVR + baseVL);
    const w0 = (baseVR - baseVL) / L;
    const turnRadius = Math.abs(w0) < 1e-9 ? Infinity : v0 / w0;
    const posErr = Math.hypot(truth.x - odom.x, truth.y - odom.y);
    const headingErrDeg = radToDeg(wrapAngle(truth.theta - odom.theta));

    return {
      L,
      dt,
      steps,
      totalT,
      v: v0,
      omega: w0,
      turnRadius,
      odomPath,
      truePath,
      finalOdom: odom,
      finalTrue: truth,
      posErr,
      headingErrDeg,
      distance
    };
  }

  /* --------------------------------------------------------------------------
     Export Namespace
     -------------------------------------------------------------------------- */
  const RoboticsEngines = {
    clamp,
    degToRad,
    radToDeg,
    wrapAngle,
    mulberry32,
    GRID_COLS,
    GRID_ROWS,
    getGridPreset,
    gridHeuristic,
    planGrid,
    RRT_BOUNDS,
    RRT_PRESETS,
    segmentIntersectsRect,
    segmentClear,
    pointClear,
    pathLength2D,
    shortcutPath,
    runRRT,
    APF_BOUNDS,
    APF_PRESETS,
    closestPointOnRect,
    computeAPFField,
    simulateAPF,
    solveFK,
    solveIK,
    runKalman1D,
    rotCov2D,
    covarianceEllipse,
    fuse2DGaussian,
    COVARIANCE_PRESETS,
    LIDAR_BOUNDS,
    OCC_COLS,
    OCC_ROWS,
    LIDAR_PRESETS,
    createOccGrid,
    logOddsToProb,
    castLidarScan,
    updateOccGrid,
    stepUnicycleExact,
    DIFF_PRESETS,
    simulateDiffDrive
  };

  global.RoboticsEngines = RoboticsEngines;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RoboticsEngines;
  }
})(typeof window !== 'undefined' ? window : globalThis);
