/* ============================================================================
   Robotics, Path Planning & Estimation Studio — Interactive UI & SVG Renderers
   Zero dependencies, 100% offline. Wires all 8 labs, modals, Ctrl+K & Tutorial.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.RoboticsEngines;
  const REF = window.ROBOTICS_REFERENCE || [];
  const TUT = window.ROBOTICS_TUTORIAL || [];
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TUT_STORAGE_KEY = 'robotics_studio_tutorial_done_v1';

  const VIEW_ORDER = ['grid', 'rrt', 'apf', 'arm', 'kalman', 'cov2d', 'lidar', 'diff'];
  const VIEW_META = {
    grid: { title: 'Grid Path Planning', sub: 'A*, Dijkstra & Greedy BFS', key: '1' },
    rrt: { title: 'RRT Motion Planner', sub: 'Sampling & Path Shortcutting', key: '2' },
    apf: { title: 'Potential Fields', sub: '-∇U Vector Field & Local Minima', key: '3' },
    arm: { title: '2-DOF Arm FK / IK', sub: 'Law of Cosines & Jacobian', key: '4' },
    kalman: { title: '1D Kalman Filter', sub: 'Predict ↔ Update & Gain K', key: '5' },
    cov2d: { title: '2D Covariance Fusion', sub: 'Ellipses & Mahalanobis Gating', key: '6' },
    lidar: { title: 'Lidar & Occupancy Grid', sub: 'Raycasting & Log-Odds Mapping', key: '7' },
    diff: { title: 'Differential Drive', sub: 'Exact Arc Odometry & Slip Drift', key: '8' }
  };

  /* --------------------------------------------------------------------------
     DOM & SVG Helpers
     -------------------------------------------------------------------------- */
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        if (attrs[k] !== undefined && attrs[k] !== null) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  function clearEl(el) {
    if (!el) return;
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function setActiveSeg(selector, matchAttr, val) {
    $$(selector).forEach((btn) => {
      btn.classList.toggle('active', String(btn.getAttribute(matchAttr)) === String(val));
    });
  }

  function clientToSvg(svg, clientX, clientY) {
    if (svg.createSVGPoint && svg.getScreenCTM) {
      const ctm = svg.getScreenCTM();
      if (ctm) {
        const pt = svg.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const p = pt.matrixTransform(ctm.inverse());
        return { x: p.x, y: p.y };
      }
    }
    const r = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    return {
      x: vb.x + ((clientX - r.left) / Math.max(1, r.width)) * vb.width,
      y: vb.y + ((clientY - r.top) / Math.max(1, r.height)) * vb.height
    };
  }

  function fmt(n, digits) {
    const d = digits === undefined ? 2 : digits;
    if (!Number.isFinite(n)) return '∞';
    const val = Math.abs(n) < Math.pow(10, -(d + 2)) ? 0 : n;
    return val.toFixed(d);
  }

  function pointsStr(pts, fx, fy) {
    return pts.map((p) => `${fx(p).toFixed(2)},${fy(p).toFixed(2)}`).join(' ');
  }

  function showToast(msg, kind) {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = msg;
    wrap.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transition = 'opacity 0.25s';
      setTimeout(() => t.remove(), 260);
    }, 2400);
  }

  function setKpiClass(el, cls) {
    if (!el) return;
    el.className = 'kpi-value' + (cls ? ' ' + cls : '');
  }

  function formatMat2(name, M) {
    const c00 = fmt(M[0][0], 3).padStart(7);
    const c01 = fmt(M[0][1], 3).padStart(7);
    const c10 = fmt(M[1][0], 3).padStart(7);
    const c11 = fmt(M[1][1], 3).padStart(7);
    const pad = ' '.repeat(name.length + 3);
    return `${name} = [ ${c00}  ${c01} ]\n${pad}[ ${c10}  ${c11} ]`;
  }

  /* --------------------------------------------------------------------------
     Global State
     -------------------------------------------------------------------------- */
  const state = {
    view: 'grid',
    grid: {
      preset: 'maze',
      algo: 'astar',
      heuristic: 'manhattan',
      connectivity: 4,
      tool: 'wall',
      speed: 5,
      walls: [],
      start: { c: 1, r: 1 },
      goal: { c: 22, r: 12 },
      result: null,
      animRaf: null,
      animCount: Infinity,
      painting: false,
      paintVal: 1
    },
    rrt: {
      preset: 'bug_wall',
      seed: 42,
      stepSize: 5.5,
      goalBias: 0.12,
      maxIterations: 1200,
      margin: 0.9,
      showSmooth: true,
      showSamples: false,
      result: null,
      animRaf: null,
      animEdges: Infinity
    },
    apf: {
      preset: 'utrap',
      start: { x: 18, y: 30 },
      goal: { x: 86, y: 30 },
      obstacles: [],
      kAtt: 1.0,
      kRep: 2200,
      d0: 14,
      showField: true,
      showInfluence: false,
      dragIdx: -1,
      dragOffX: 0,
      dragOffY: 0
    },
    arm: {
      mode: 'ik',
      elbow: 'up',
      L1: 120,
      L2: 90,
      theta1: 35,
      theta2: -65,
      target: { x: 120, y: 90 },
      dragging: false
    },
    kalman: {
      profile: 'constant',
      seed: 2025,
      Q: 0.35,
      R: 6.0,
      initP: 10.0,
      steps: 60
    },
    cov2d: {
      preset: 'orthogonal',
      scale: 2,
      pred: { x: -2.0, y: -0.6, sx: 4.0, sy: 1.2, angle: 10 },
      meas: { x: 2.2, y: 1.1, sx: 4.0, sy: 1.0, angle: 100 },
      dragWhich: null
    },
    lidar: {
      preset: 'office',
      robot: { x: 32, y: 40, thetaDeg: 15 },
      obstacles: [],
      numBeams: 56,
      fovDeg: 270,
      maxRange: 55,
      noiseStd: 0.3,
      liveMap: true,
      showObs: true,
      seed: 99,
      grid: null,
      dragging: false,
      autoRaf: null,
      autoActive: false,
      autoT: 0,
      lastStats: { freeCount: 0, occCount: 0, mappedPct: 0 }
    },
    diff: {
      preset: 'circle',
      vL: 1.2,
      vR: 2.0,
      L: 0.6,
      slipL: 0,
      slipR: 6,
      bias: 1.5,
      result: null,
      animRaf: null,
      animPlaying: false,
      animIdx: Infinity
    },
    tut: {
      idx: 0,
      done: loadTutDone()
    },
    ref: {
      cat: 'All',
      query: ''
    },
    pal: {
      items: [],
      filtered: [],
      active: 0
    }
  };

  function loadTutDone() {
    try {
      const raw = localStorage.getItem(TUT_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveTutDone() {
    try {
      localStorage.setItem(TUT_STORAGE_KEY, JSON.stringify(state.tut.done));
    } catch (_) {
      // Ignore storage quota/private-mode errors
    }
  }

  /* --------------------------------------------------------------------------
     View Switching & Animation Cleanup
     -------------------------------------------------------------------------- */
  function stopAnimations() {
    if (state.grid.animRaf) {
      cancelAnimationFrame(state.grid.animRaf);
      state.grid.animRaf = null;
    }
    if (state.rrt.animRaf) {
      cancelAnimationFrame(state.rrt.animRaf);
      state.rrt.animRaf = null;
    }
    if (state.lidar.autoRaf) {
      cancelAnimationFrame(state.lidar.autoRaf);
      state.lidar.autoRaf = null;
      state.lidar.autoActive = false;
      const b = $('btnLidarAuto');
      if (b) b.innerHTML = '&#9654; Auto-Map';
    }
    if (state.diff.animRaf) {
      cancelAnimationFrame(state.diff.animRaf);
      state.diff.animRaf = null;
      state.diff.animPlaying = false;
      const b = $('btnDiffPlay');
      if (b) b.innerHTML = '&#9654; Play';
    }
  }

  function switchView(name) {
    if (!VIEW_META[name]) return;
    if (state.view !== name) stopAnimations();
    state.view = name;
    $$('.nav-item').forEach((el) => el.classList.toggle('active', el.dataset.view === name));
    $$('.view').forEach((el) => el.classList.toggle('active', el.id === 'view-' + name));
    renderCurrentView();
  }

  function renderCurrentView() {
    if (state.view === 'grid') renderGrid();
    else if (state.view === 'rrt') renderRrt();
    else if (state.view === 'apf') renderApf();
    else if (state.view === 'arm') renderArm();
    else if (state.view === 'kalman') renderKalman();
    else if (state.view === 'cov2d') renderCov2d();
    else if (state.view === 'lidar') renderLidar();
    else if (state.view === 'diff') renderDiff();
  }

  /* --------------------------------------------------------------------------
     LAB 1: Grid Path Planning (A*, Dijkstra, Greedy BFS)
     -------------------------------------------------------------------------- */
  function loadGridPreset(name) {
    if (state.grid.animRaf) { cancelAnimationFrame(state.grid.animRaf); state.grid.animRaf = null; }
    state.grid.preset = name;
    const p = E.getGridPreset(name);
    state.grid.walls = p.walls;
    state.grid.start = { c: p.start.c, r: p.start.r };
    state.grid.goal = { c: p.goal.c, r: p.goal.r };
    state.grid.animCount = Infinity;
    setActiveSeg('.grid-preset', 'data-preset', name);
    solveAndRenderGrid();
  }

  function solveAndRenderGrid() {
    state.grid.result = E.planGrid({
      walls: state.grid.walls,
      start: state.grid.start,
      goal: state.grid.goal,
      algo: state.grid.algo,
      heuristic: state.grid.heuristic,
      connectivity: state.grid.connectivity
    });
    renderGrid();
  }

  function renderGrid() {
    if (!state.grid.result) {
      state.grid.result = E.planGrid({
        walls: state.grid.walls,
        start: state.grid.start,
        goal: state.grid.goal,
        algo: state.grid.algo,
        heuristic: state.grid.heuristic,
        connectivity: state.grid.connectivity
      });
    }
    const res = state.grid.result;
    const svg = $('gridSvg');
    clearEl(svg);

    const cell = 30;
    const cols = E.GRID_COLS;
    const rows = E.GRID_ROWS;

    // Background grid
    svgEl('rect', { x: 0, y: 0, width: cols * cell, height: rows * cell, fill: '#070b12' }, svg);

    const shownVisited = Math.min(state.grid.animCount, res.visitedOrder.length);
    const showPath = shownVisited >= res.visitedOrder.length;

    // Draw visited expansion wave
    for (let i = 0; i < shownVisited; i++) {
      const n = res.visitedOrder[i];
      if ((n.c === state.grid.start.c && n.r === state.grid.start.r) ||
          (n.c === state.grid.goal.c && n.r === state.grid.goal.r)) continue;
      const frac = i / Math.max(1, res.visitedOrder.length - 1);
      const fill = state.grid.algo === 'greedy'
        ? `rgba(192,132,252,${(0.16 + 0.34 * frac).toFixed(2)})`
        : state.grid.algo === 'dijkstra'
          ? `rgba(129,140,248,${(0.14 + 0.34 * frac).toFixed(2)})`
          : `rgba(56,189,248,${(0.14 + 0.36 * frac).toFixed(2)})`;
      svgEl('rect', {
        x: n.c * cell + 1,
        y: n.r * cell + 1,
        width: cell - 2,
        height: cell - 2,
        rx: 2,
        fill
      }, svg);
    }

    // Current wave head highlight during animation
    if (!showPath && shownVisited > 0) {
      const cur = res.visitedOrder[shownVisited - 1];
      svgEl('rect', {
        x: cur.c * cell + 2,
        y: cur.r * cell + 2,
        width: cell - 4,
        height: cell - 4,
        rx: 3,
        fill: 'none',
        stroke: '#fbbf24',
        'stroke-width': 2
      }, svg);
    }

    // Walls
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (state.grid.walls[r][c]) {
          svgEl('rect', {
            x: c * cell + 0.8,
            y: r * cell + 0.8,
            width: cell - 1.6,
            height: cell - 1.6,
            rx: 3,
            fill: '#334155',
            stroke: '#475569',
            'stroke-width': 0.8
          }, svg);
        }
      }
    }

    // Grid lines
    for (let c = 0; c <= cols; c++) {
      svgEl('line', { x1: c * cell, y1: 0, x2: c * cell, y2: rows * cell, stroke: '#151e2e', 'stroke-width': 1 }, svg);
    }
    for (let r = 0; r <= rows; r++) {
      svgEl('line', { x1: 0, y1: r * cell, x2: cols * cell, y2: r * cell, stroke: '#151e2e', 'stroke-width': 1 }, svg);
    }

    // Final path polyline
    if (showPath && res.found && res.path.length > 1) {
      const pts = pointsStr(res.path, (p) => p.c * cell + cell / 2, (p) => p.r * cell + cell / 2);
      svgEl('polyline', {
        points: pts,
        fill: 'none',
        stroke: '#fbbf24',
        'stroke-width': 4,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }, svg);
      svgEl('polyline', {
        points: pts,
        fill: 'none',
        stroke: '#fef3c7',
        'stroke-width': 1.2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        opacity: 0.75
      }, svg);
    }

    // Start & Goal markers
    const sx = state.grid.start.c * cell + cell / 2;
    const sy = state.grid.start.r * cell + cell / 2;
    svgEl('rect', { x: state.grid.start.c * cell + 3, y: state.grid.start.r * cell + 3, width: cell - 6, height: cell - 6, rx: 5, fill: '#34d399', stroke: '#052e1c', 'stroke-width': 1.5 }, svg);
    const st = svgEl('text', { x: sx, y: sy + 4, 'text-anchor': 'middle', fill: '#052e1c', 'font-size': 12, 'font-weight': 800, 'font-family': 'monospace' }, svg);
    st.textContent = 'S';

    const gx = state.grid.goal.c * cell + cell / 2;
    const gy = state.grid.goal.r * cell + cell / 2;
    svgEl('rect', { x: state.grid.goal.c * cell + 3, y: state.grid.goal.r * cell + 3, width: cell - 6, height: cell - 6, rx: 5, fill: '#fb7185', stroke: '#4c0519', 'stroke-width': 1.5 }, svg);
    const gt = svgEl('text', { x: gx, y: gy + 4, 'text-anchor': 'middle', fill: '#4c0519', 'font-size': 12, 'font-weight': 800, 'font-family': 'monospace' }, svg);
    gt.textContent = 'G';

    // KPIs
    $('gridExpanded').textContent = String(res.expandedCount);
    const saved = res.dijkstraExpanded > 0
      ? Math.round(((res.dijkstraExpanded - res.expandedCount) / res.dijkstraExpanded) * 100)
      : 0;
    $('gridVsDijk').textContent = state.grid.algo === 'dijkstra'
      ? 'Reference baseline'
      : `vs Dijkstra: ${res.dijkstraExpanded} (${saved >= 0 ? '-' + saved : '+' + Math.abs(saved)}%)`;
    $('gridCost').textContent = res.found ? fmt(res.cost, 2) : 'NO PATH';
    $('gridSteps').textContent = res.found ? `${res.pathSteps} steps` : 'Blocked';
    $('gridOptCost').textContent = Number.isFinite(res.optimalCost) ? fmt(res.optimalCost, 2) : 'NO PATH';
    $('gridFrontier').textContent = String(res.frontierMax);

    const vEl = $('gridVerdict');
    if (!res.found) {
      vEl.textContent = 'BLOCKED';
      setKpiClass(vEl, 'err');
    } else if (res.isOptimal) {
      vEl.textContent = 'OPTIMAL';
      setKpiClass(vEl, 'ok');
    } else {
      vEl.textContent = 'SUBOPT';
      setKpiClass(vEl, 'warn');
    }

    const inadmiss8 = state.grid.connectivity === 8 && state.grid.heuristic === 'manhattan' && state.grid.algo === 'astar';
    $('gridAdmiss').textContent = state.grid.algo === 'greedy'
      ? 'Ignores g(n)'
      : state.grid.algo === 'dijkstra'
        ? 'h(n) = 0 (exact)'
        : inadmiss8
          ? 'Inadmissible on 8-way!'
          : 'Admissible h(n)';

    const algoLabel = state.grid.algo === 'dijkstra' ? 'Dijkstra' : state.grid.algo === 'greedy' ? 'Greedy BFS' : 'A*';
    $('gridAlgoTag').textContent = algoLabel;

    let note = '';
    if (inadmiss8) {
      note = 'Warning: Manhattan distance overestimates diagonal moves (√2 < 2), so A* loses its optimality guarantee on 8-way grids. Switch to Octile or Euclidean.';
    } else if (state.grid.algo === 'greedy') {
      note = 'Greedy BFS ignores path cost g(n) and chases h(n) only — fast in open space, prone to dead-ends and suboptimal detours.';
    } else if (state.grid.algo === 'dijkstra') {
      note = 'Dijkstra explores uniformly in cost order (h = 0), guaranteeing optimal length as the baseline comparison.';
    } else {
      note = 'A* guarantees optimal path length with an admissible heuristic while pruning nodes away from the goal.';
    }
    $('gridNote').textContent = note;
  }

  function animateGrid() {
    if (state.grid.animRaf) { cancelAnimationFrame(state.grid.animRaf); state.grid.animRaf = null; }
    state.grid.result = E.planGrid({
      walls: state.grid.walls,
      start: state.grid.start,
      goal: state.grid.goal,
      algo: state.grid.algo,
      heuristic: state.grid.heuristic,
      connectivity: state.grid.connectivity
    });
    const total = state.grid.result.visitedOrder.length;
    state.grid.animCount = 0;

    function tick() {
      state.grid.animCount += state.grid.speed;
      if (state.grid.animCount >= total) {
        state.grid.animCount = Infinity;
        state.grid.animRaf = null;
        renderGrid();
        return;
      }
      renderGrid();
      state.grid.animRaf = requestAnimationFrame(tick);
    }
    state.grid.animRaf = requestAnimationFrame(tick);
  }

  function gridCellFromPointer(ev) {
    const pt = clientToSvg($('gridSvg'), ev.clientX, ev.clientY);
    const c = Math.floor(pt.x / 30);
    const r = Math.floor(pt.y / 30);
    if (c < 0 || c >= E.GRID_COLS || r < 0 || r >= E.GRID_ROWS) return null;
    return { c, r };
  }

  function applyGridTool(cell, isStart) {
    if (!cell) return;
    if (state.grid.animRaf) { cancelAnimationFrame(state.grid.animRaf); state.grid.animRaf = null; state.grid.animCount = Infinity; }
    const { c, r } = cell;
    if (state.grid.tool === 'start') {
      if ((c === state.grid.goal.c && r === state.grid.goal.r) || state.grid.walls[r][c]) return;
      state.grid.start = { c, r };
    } else if (state.grid.tool === 'goal') {
      if ((c === state.grid.start.c && r === state.grid.start.r) || state.grid.walls[r][c]) return;
      state.grid.goal = { c, r };
    } else {
      if ((c === state.grid.start.c && r === state.grid.start.r) ||
          (c === state.grid.goal.c && r === state.grid.goal.r)) return;
      if (isStart) state.grid.paintVal = state.grid.walls[r][c] ? 0 : 1;
      if (state.grid.walls[r][c] === state.grid.paintVal) return;
      state.grid.walls[r][c] = state.grid.paintVal;
    }
    state.grid.animCount = Infinity;
    solveAndRenderGrid();
  }

  /* --------------------------------------------------------------------------
     LAB 2: RRT Motion Planner
     -------------------------------------------------------------------------- */
  function solveRrt() {
    const p = E.RRT_PRESETS[state.rrt.preset] || E.RRT_PRESETS.bug_wall;
    state.rrt.result = E.runRRT({
      start: p.start,
      goal: p.goal,
      obstacles: p.obstacles,
      stepSize: state.rrt.stepSize,
      goalBias: state.rrt.goalBias,
      maxIterations: state.rrt.maxIterations,
      margin: state.rrt.margin,
      seed: state.rrt.seed
    });
  }

  function renderRrt() {
    if (!state.rrt.result) solveRrt();
    const res = state.rrt.result;
    const svg = $('rrtSvg');
    clearEl(svg);
    const sx = 7; // 100 * 7 = 700
    const sy = 7; // 60 * 7 = 420

    svgEl('rect', { x: 0, y: 0, width: 700, height: 420, fill: '#070b12' }, svg);
    // Subtle background grid
    for (let x = 10; x < 100; x += 10) {
      svgEl('line', { x1: x * sx, y1: 0, x2: x * sx, y2: 420, stroke: '#101826', 'stroke-width': 1 }, svg);
    }
    for (let y = 10; y < 60; y += 10) {
      svgEl('line', { x1: 0, y1: y * sy, x2: 700, y2: y * sy, stroke: '#101826', 'stroke-width': 1 }, svg);
    }

    // Obstacles + clearance inflation
    for (const obs of res.obstacles) {
      if (res.margin > 0) {
        svgEl('rect', {
          x: (obs.x - res.margin) * sx,
          y: (obs.y - res.margin) * sy,
          width: (obs.w + 2 * res.margin) * sx,
          height: (obs.h + 2 * res.margin) * sy,
          rx: 4,
          fill: 'rgba(148,163,184,0.08)',
          stroke: '#475569',
          'stroke-width': 1,
          'stroke-dasharray': '3,3'
        }, svg);
      }
      svgEl('rect', {
        x: obs.x * sx,
        y: obs.y * sy,
        width: obs.w * sx,
        height: obs.h * sy,
        rx: 2,
        fill: '#243247',
        stroke: '#64748b',
        'stroke-width': 1.2
      }, svg);
    }

    // Optional random samples
    if (state.rrt.showSamples) {
      for (const sp of res.samples) {
        svgEl('circle', {
          cx: sp.x * sx,
          cy: sp.y * sy,
          r: 1.8,
          fill: sp.bias ? '#fb7185' : '#64748b',
          opacity: sp.bias ? 0.65 : 0.45
        }, svg);
      }
    }

    // Tree edges
    const maxEdges = Math.min(state.rrt.animEdges, res.edges.length);
    const done = maxEdges >= res.edges.length;
    for (let i = 0; i < maxEdges; i++) {
      const e = res.edges[i];
      svgEl('line', {
        x1: e.x1 * sx,
        y1: e.y1 * sy,
        x2: e.x2 * sx,
        y2: e.y2 * sy,
        stroke: '#38bdf8',
        'stroke-width': 1.05,
        opacity: 0.48
      }, svg);
    }

    // Goal capture radius ring
    svgEl('circle', {
      cx: res.goal.x * sx,
      cy: res.goal.y * sy,
      r: 4.5 * sx,
      fill: 'rgba(251,113,133,0.08)',
      stroke: '#fb7185',
      'stroke-width': 1,
      'stroke-dasharray': '4,3'
    }, svg);

    // Raw path
    if (done && res.found && res.path.length > 1) {
      svgEl('polyline', {
        points: pointsStr(res.path, (p) => p.x * sx, (p) => p.y * sy),
        fill: 'none',
        stroke: '#fbbf24',
        'stroke-width': state.rrt.showSmooth ? 2.4 : 3.4,
        opacity: state.rrt.showSmooth ? 0.78 : 0.96,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }, svg);
    }

    // Smoothed shortcutted path
    if (done && state.rrt.showSmooth && res.smoothPath.length > 1) {
      svgEl('polyline', {
        points: pointsStr(res.smoothPath, (p) => p.x * sx, (p) => p.y * sy),
        fill: 'none',
        stroke: '#34d399',
        'stroke-width': 3.6,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }, svg);
      for (const p of res.smoothPath) {
        svgEl('circle', { cx: p.x * sx, cy: p.y * sy, r: 3.4, fill: '#052e1c', stroke: '#34d399', 'stroke-width': 1.6 }, svg);
      }
    }

    // Start & Goal markers
    svgEl('circle', { cx: res.start.x * sx, cy: res.start.y * sy, r: 8, fill: '#34d399', stroke: '#052e1c', 'stroke-width': 2 }, svg);
    svgEl('circle', { cx: res.goal.x * sx, cy: res.goal.y * sy, r: 8, fill: '#fb7185', stroke: '#4c0519', 'stroke-width': 2 }, svg);
    const sTxt = svgEl('text', { x: res.start.x * sx, y: res.start.y * sy + 3.5, 'text-anchor': 'middle', fill: '#052e1c', 'font-size': 10, 'font-weight': 800, 'font-family': 'monospace' }, svg);
    sTxt.textContent = 'S';
    const gTxt = svgEl('text', { x: res.goal.x * sx, y: res.goal.y * sy + 3.5, 'text-anchor': 'middle', fill: '#4c0519', 'font-size': 10, 'font-weight': 800, 'font-family': 'monospace' }, svg);
    gTxt.textContent = 'G';

    // KPIs
    const stEl = $('rrtStatus');
    stEl.textContent = res.found ? 'FOUND' : 'MAX ITER';
    setKpiClass(stEl, res.found ? 'ok' : 'warn');
    $('rrtSeedSub').textContent = `Seed #${state.rrt.seed}`;
    $('rrtIters').textContent = String(res.iterations);
    $('rrtRejected').textContent = `${res.rejected} collisions`;
    $('rrtNodes').textContent = String(res.treeSize);
    $('rrtRawLen').textContent = res.found ? fmt(res.rawLength, 1) : '—';
    $('rrtRawPts').textContent = res.found ? `${res.path.length} waypoints` : 'No path';
    $('rrtSmoothLen').textContent = res.found ? fmt(res.smoothLength, 1) : '—';
    if (res.found && res.rawLength > 1e-6) {
      const save = ((res.rawLength - res.smoothLength) / res.rawLength) * 100;
      $('rrtSavings').textContent = `${fmt(save, 1)}% shorter (${res.smoothPath.length} pts)`;
    } else {
      $('rrtSavings').textContent = '—';
    }
  }

  function animateRrt() {
    if (state.rrt.animRaf) { cancelAnimationFrame(state.rrt.animRaf); state.rrt.animRaf = null; }
    solveRrt();
    const total = state.rrt.result.edges.length;
    state.rrt.animEdges = 0;
    const step = Math.max(2, Math.ceil(total / 85));
    function tick() {
      state.rrt.animEdges += step;
      if (state.rrt.animEdges >= total) {
        state.rrt.animEdges = Infinity;
        state.rrt.animRaf = null;
        renderRrt();
        return;
      }
      renderRrt();
      state.rrt.animRaf = requestAnimationFrame(tick);
    }
    state.rrt.animRaf = requestAnimationFrame(tick);
  }

  /* --------------------------------------------------------------------------
     LAB 3: Artificial Potential Fields & Local Minima
     -------------------------------------------------------------------------- */
  function loadApfPreset(name) {
    state.apf.preset = name;
    const p = E.APF_PRESETS[name] || E.APF_PRESETS.utrap;
    state.apf.start = { x: p.start.x, y: p.start.y };
    state.apf.goal = { x: p.goal.x, y: p.goal.y };
    state.apf.obstacles = p.obstacles.map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h }));
    state.apf.kAtt = p.kAtt;
    state.apf.kRep = p.kRep;
    state.apf.d0 = p.d0;
    $('apfKAtt').value = p.kAtt;
    $('apfKAttVal').textContent = fmt(p.kAtt, 1);
    $('apfKRep').value = p.kRep;
    $('apfKRepVal').textContent = String(p.kRep);
    $('apfD0').value = p.d0;
    $('apfD0Val').textContent = String(p.d0);
    setActiveSeg('.apf-preset', 'data-preset', name);
    renderApf();
  }

  function renderApf() {
    const svg = $('apfSvg');
    clearEl(svg);
    const sx = 7;
    const sy = 7;
    const params = { kAtt: state.apf.kAtt, kRep: state.apf.kRep, d0: state.apf.d0 };
    const sim = E.simulateAPF({
      start: state.apf.start,
      goal: state.apf.goal,
      obstacles: state.apf.obstacles,
      kAtt: params.kAtt,
      kRep: params.kRep,
      d0: params.d0
    });

    svgEl('rect', { x: 0, y: 0, width: 700, height: 420, fill: '#070b12' }, svg);

    // Influence radii
    if (state.apf.showInfluence) {
      for (const obs of state.apf.obstacles) {
        svgEl('rect', {
          x: (obs.x - params.d0) * sx,
          y: (obs.y - params.d0) * sy,
          width: (obs.w + 2 * params.d0) * sx,
          height: (obs.h + 2 * params.d0) * sy,
          rx: params.d0 * sx,
          fill: 'rgba(251,113,133,0.06)',
          stroke: 'rgba(251,113,133,0.35)',
          'stroke-width': 1,
          'stroke-dasharray': '4,4'
        }, svg);
      }
    }

    // Force vector arrows
    if (state.apf.showField) {
      const cols = 20;
      const rows = 12;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const wx = (c + 0.5) * (E.APF_BOUNDS.w / cols);
          const wy = (r + 0.5) * (E.APF_BOUNDS.h / rows);
          const f = E.computeAPFField(wx, wy, state.apf.goal, state.apf.obstacles, params);
          if (f.inside || f.fMag < 0.05) continue;
          const len = Math.min(18, 5 + Math.log1p(f.fMag) * 2.8);
          const ux = f.fx / f.fMag;
          const uy = f.fy / f.fMag;
          const x1 = wx * sx;
          const y1 = wy * sy;
          const x2 = x1 + ux * len;
          const y2 = y1 + uy * len;
          const hot = f.minObsDist < params.d0 * 0.55;
          const stroke = hot ? 'rgba(251,113,133,0.52)' : 'rgba(56,189,248,0.42)';
          svgEl('line', { x1, y1, x2, y2, stroke, 'stroke-width': 1.15 }, svg);
          // Arrowhead
          const ax = x2 - ux * 3.8 + uy * 2.1;
          const ay = y2 - uy * 3.8 - ux * 2.1;
          const bx = x2 - ux * 3.8 - uy * 2.1;
          const by = y2 - uy * 3.8 + ux * 2.1;
          svgEl('polygon', { points: `${x2.toFixed(1)},${y2.toFixed(1)} ${ax.toFixed(1)},${ay.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`, fill: stroke }, svg);
        }
      }
    }

    // Trajectory
    if (sim.path.length > 1) {
      svgEl('polyline', {
        points: pointsStr(sim.path, (p) => p.x * sx, (p) => p.y * sy),
        fill: 'none',
        stroke: sim.status === 'reached' ? '#34d399' : '#fbbf24',
        'stroke-width': 3.2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }, svg);
    }

    // Draggable obstacles
    state.apf.obstacles.forEach((obs, idx) => {
      svgEl('rect', {
        x: obs.x * sx,
        y: obs.y * sy,
        width: obs.w * sx,
        height: obs.h * sy,
        rx: 3,
        fill: '#243247',
        stroke: state.apf.dragIdx === idx ? '#38bdf8' : '#64748b',
        'stroke-width': state.apf.dragIdx === idx ? 2.2 : 1.3,
        class: 'draggable',
        'data-obs-idx': idx
      }, svg);
    });

    // Local minimum indicator
    if (sim.stuckPoint) {
      const lx = sim.stuckPoint.x * sx;
      const ly = sim.stuckPoint.y * sy;
      svgEl('circle', { cx: lx, cy: ly, r: 12, fill: 'rgba(251,191,36,0.18)', stroke: '#fbbf24', 'stroke-width': 1.8, 'stroke-dasharray': '3,2' }, svg);
      svgEl('circle', { cx: lx, cy: ly, r: 4.5, fill: '#fbbf24' }, svg);
      const lt = svgEl('text', { x: lx, y: ly - 16, 'text-anchor': 'middle', fill: '#fde68a', 'font-size': 10.5, 'font-weight': 700, 'font-family': 'monospace' }, svg);
      lt.textContent = 'LOCAL MIN';
    }

    // Start & Goal
    svgEl('circle', { cx: sim.start.x * sx, cy: sim.start.y * sy, r: 8, fill: '#34d399', stroke: '#052e1c', 'stroke-width': 2 }, svg);
    svgEl('circle', { cx: sim.goal.x * sx, cy: sim.goal.y * sy, r: 9, fill: '#fb7185', stroke: '#4c0519', 'stroke-width': 2 }, svg);
    const st = svgEl('text', { x: sim.start.x * sx, y: sim.start.y * sy + 3.5, 'text-anchor': 'middle', fill: '#052e1c', 'font-size': 10, 'font-weight': 800, 'font-family': 'monospace' }, svg);
    st.textContent = 'S';
    const gt = svgEl('text', { x: sim.goal.x * sx, y: sim.goal.y * sy + 3.5, 'text-anchor': 'middle', fill: '#4c0519', 'font-size': 10, 'font-weight': 800, 'font-family': 'monospace' }, svg);
    gt.textContent = 'G';

    // KPIs
    const stEl = $('apfStatus');
    if (sim.status === 'reached') {
      stEl.textContent = 'REACHED';
      setKpiClass(stEl, 'ok');
      $('apfStatusSub').textContent = 'Converged to goal';
    } else if (sim.status === 'local_min') {
      stEl.textContent = 'LOCAL MIN';
      setKpiClass(stEl, 'warn');
      $('apfStatusSub').textContent = 'Trapped in pocket';
    } else {
      stEl.textContent = 'TIMEOUT';
      setKpiClass(stEl, 'err');
      $('apfStatusSub').textContent = 'Max steps reached';
    }
    $('apfDist').textContent = fmt(sim.finalDistToGoal, 1);
    $('apfLen').textContent = fmt(sim.pathLength, 1);
    $('apfSteps').textContent = `${sim.steps} steps`;
    $('apfForce').textContent = fmt(sim.finalForce, 2);
  }

  /* --------------------------------------------------------------------------
     LAB 4: 2-DOF Planar Robotic Arm (FK & Analytical IK)
     -------------------------------------------------------------------------- */
  function renderArm() {
    const svg = $('armSvg');
    clearEl(svg);
    const { L1, L2, elbow, mode } = state.arm;
    let res;
    if (mode === 'ik') {
      res = E.solveIK(L1, L2, state.arm.target.x, state.arm.target.y, elbow);
      state.arm.theta1 = res.theta1Deg;
      state.arm.theta2 = res.theta2Deg;
      $('armS1').value = Math.round(res.theta1Deg);
      $('armS2').value = Math.round(res.theta2Deg);
    } else {
      const fk = E.solveFK(L1, L2, state.arm.theta1, state.arm.theta2);
      state.arm.target = { x: fk.end.x, y: fk.end.y };
      res = {
        reachable: true,
        reason: 'reachable',
        elbowConfig: fk.theta2Deg < 0 ? 'up' : 'down',
        target: fk.end,
        clampedTarget: fk.end,
        cosTheta2: Math.cos(fk.theta2Rad),
        theta1Deg: fk.theta1Deg,
        theta2Deg: fk.theta2Deg,
        elbow: fk.elbow,
        end: fk.end,
        r: fk.r,
        rMin: fk.rMin,
        rMax: fk.rMax,
        detJ: fk.detJ,
        singular: fk.singular,
        singularityType: fk.singularityType,
        targetErr: 0
      };
    }

    $('armL1Val').textContent = String(L1);
    $('armL2Val').textContent = String(L2);
    $('armS1Val').textContent = `${fmt(res.theta1Deg, 0)}°`;
    $('armS2Val').textContent = `${fmt(res.theta2Deg, 0)}°`;
    $('armCfgTag').textContent = res.elbowConfig === 'up' ? 'Elbow-Up' : 'Elbow-Down';

    // Coordinate axes
    svgEl('line', { x1: -255, y1: 0, x2: 255, y2: 0, stroke: '#172235', 'stroke-width': 1 }, svg);
    svgEl('line', { x1: 0, y1: -255, x2: 0, y2: 255, stroke: '#172235', 'stroke-width': 1 }, svg);
    for (const ring of [60, 120, 180, 240]) {
      svgEl('circle', { cx: 0, cy: 0, r: ring, fill: 'none', stroke: '#101826', 'stroke-width': 1 }, svg);
    }

    // Reachable workspace annulus
    svgEl('circle', {
      cx: 0, cy: 0, r: res.rMax,
      fill: 'rgba(56,189,248,0.045)',
      stroke: 'rgba(56,189,248,0.42)',
      'stroke-width': 1.2,
      'stroke-dasharray': '6,4'
    }, svg);
    if (res.rMin > 1) {
      svgEl('circle', {
        cx: 0, cy: 0, r: res.rMin,
        fill: '#080c13',
        stroke: 'rgba(251,113,133,0.45)',
        'stroke-width': 1.2,
        'stroke-dasharray': '5,4'
      }, svg);
    }

    // Axis labels (right-side up)
    const xl = svgEl('text', { x: 244, y: -6, fill: '#64748b', 'font-size': 10, 'font-family': 'monospace' }, svg);
    xl.textContent = '+X';
    const yl = svgEl('text', { x: 6, y: -242, fill: '#64748b', 'font-size': 10, 'font-family': 'monospace' }, svg);
    yl.textContent = '+Y';

    // Convert Y-up math coords to SVG Y-down coords
    const ex = res.elbow.x;
    const ey = -res.elbow.y;
    const px = res.end.x;
    const py = -res.end.y;

    // Ghost alternate elbow solution in IK mode
    if (mode === 'ik') {
      const alt = E.solveIK(L1, L2, state.arm.target.x, state.arm.target.y, elbow === 'up' ? 'down' : 'up');
      svgEl('line', { x1: 0, y1: 0, x2: alt.elbow.x, y2: -alt.elbow.y, stroke: '#475569', 'stroke-width': 3, 'stroke-dasharray': '4,4', opacity: 0.4 }, svg);
      svgEl('line', { x1: alt.elbow.x, y1: -alt.elbow.y, x2: alt.end.x, y2: -alt.end.y, stroke: '#475569', 'stroke-width': 2.5, 'stroke-dasharray': '4,4', opacity: 0.4 }, svg);
    }

    // Out-of-reach line to clamped point
    if (!res.reachable) {
      svgEl('line', {
        x1: px, y1: py,
        x2: state.arm.target.x, y2: -state.arm.target.y,
        stroke: '#fb7185', 'stroke-width': 1.5, 'stroke-dasharray': '4,3'
      }, svg);
    }

    // Link L1
    svgEl('line', { x1: 0, y1: 0, x2: ex, y2: ey, stroke: '#38bdf8', 'stroke-width': 9, 'stroke-linecap': 'round' }, svg);
    // Link L2
    svgEl('line', { x1: ex, y1: ey, x2: px, y2: py, stroke: '#818cf8', 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);

    // Joints
    svgEl('circle', { cx: 0, cy: 0, r: 9, fill: '#0f172a', stroke: '#38bdf8', 'stroke-width': 2.5 }, svg);
    svgEl('circle', { cx: ex, cy: ey, r: 7, fill: '#0f172a', stroke: res.singular ? '#fbbf24' : '#cbd5e1', 'stroke-width': 2.2 }, svg);
    svgEl('circle', { cx: px, cy: py, r: 5.5, fill: '#38bdf8', stroke: '#08101a', 'stroke-width': 1.5 }, svg);

    // Target reticle (in IK mode)
    if (mode === 'ik') {
      const tx = state.arm.target.x;
      const ty = -state.arm.target.y;
      const tColor = res.reachable ? '#34d399' : '#fb7185';
      svgEl('circle', { cx: tx, cy: ty, r: 9, fill: 'none', stroke: tColor, 'stroke-width': 1.8 }, svg);
      svgEl('line', { x1: tx - 13, y1: ty, x2: tx + 13, y2: ty, stroke: tColor, 'stroke-width': 1.2 }, svg);
      svgEl('line', { x1: tx, y1: ty - 13, x2: tx, y2: ty + 13, stroke: tColor, 'stroke-width': 1.2 }, svg);
    }

    // KPIs
    $('armXY').textContent = `(${fmt(res.end.x, 1)}, ${fmt(res.end.y, 1)})`;
    $('armRadius').textContent = `r = ${fmt(res.r, 1)}`;
    $('armT1').textContent = `${fmt(res.theta1Deg, 1)}°`;
    $('armT2').textContent = `${fmt(res.theta2Deg, 1)}°`;
    $('armAnnulus').textContent = `[${fmt(res.rMin, 0)} .. ${fmt(res.rMax, 0)}]`;

    const rEl = $('armReach');
    if (res.reachable) {
      rEl.textContent = 'REACHABLE';
      setKpiClass(rEl, 'ok');
    } else {
      rEl.textContent = res.reason === 'beyond_max' ? 'TOO FAR' : 'INNER HOLE';
      setKpiClass(rEl, 'err');
    }

    const dEl = $('armDetJ');
    dEl.textContent = fmt(res.detJ, 0);
    setKpiClass(dEl, res.singular ? 'warn' : '');
    $('armSing').textContent = res.singular
      ? (res.singularityType === 'fully_extended' ? 'Singularity (extended)' : 'Singularity (folded)')
      : 'Well-conditioned';

    $('armHint').textContent = mode === 'ik'
      ? 'IK Mode: click or drag anywhere inside the canvas to solve analytical Law-of-Cosines inverse kinematics.'
      : 'FK Mode: drag θ1 / θ2 joint angle sliders on the right to sweep the arm across the workspace.';

    const reachLine = res.reachable
      ? `|cos(θ2)| ≤ 1  → Exact IK (err ${res.targetErr.toExponential(1)})`
      : `Clamped to (${fmt(res.clampedTarget.x, 1)}, ${fmt(res.clampedTarget.y, 1)})`;
    $('armReadout').textContent =
      `cos(θ2) = ${fmt(res.cosTheta2, 4)}\n` +
      `target  = (${fmt(state.arm.target.x, 1)}, ${fmt(state.arm.target.y, 1)})\n` +
      `det(J)  = L1·L2·sin(θ2) = ${fmt(res.detJ, 1)}\n` +
      reachLine;
  }

  /* --------------------------------------------------------------------------
     LAB 5: 1D Kalman Filter
     -------------------------------------------------------------------------- */
  function renderKalman() {
    const res = E.runKalman1D({
      profile: state.kalman.profile,
      Q: state.kalman.Q,
      R: state.kalman.R,
      initP: state.kalman.initP,
      steps: state.kalman.steps,
      seed: state.kalman.seed
    });
    const hist = res.history;

    // Main state plot
    const svg = $('kfSvg');
    clearEl(svg);
    const W = 740, H = 265, pl = 48, pr = 16, pt = 14, pb = 26;
    const pw = W - pl - pr, ph = H - pt - pb;

    let yMin = Infinity, yMax = -Infinity;
    for (const h of hist) {
      yMin = Math.min(yMin, h.xTrue, h.z, h.xEst - 2 * h.sigma);
      yMax = Math.max(yMax, h.xTrue, h.z, h.xEst + 2 * h.sigma);
    }
    if (yMax - yMin < 1) { yMin -= 1; yMax += 1; }
    const pad = (yMax - yMin) * 0.08;
    yMin -= pad; yMax += pad;

    const mapX = (i) => pl + (i / Math.max(1, hist.length - 1)) * pw;
    const mapY = (v) => pt + (1 - (v - yMin) / (yMax - yMin)) * ph;

    svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: '#070b12' }, svg);
    // Horizontal grid
    for (let g = 0; g <= 4; g++) {
      const yVal = yMin + (g / 4) * (yMax - yMin);
      const yPx = mapY(yVal);
      svgEl('line', { x1: pl, y1: yPx, x2: W - pr, y2: yPx, stroke: '#141e2f', 'stroke-width': 1 }, svg);
      const lbl = svgEl('text', { x: pl - 6, y: yPx + 3.5, 'text-anchor': 'end', fill: '#64748b', 'font-size': 10, 'font-family': 'monospace' }, svg);
      lbl.textContent = fmt(yVal, 1);
    }
    // X axis labels
    for (let g = 0; g <= 4; g++) {
      const idx = Math.round((g / 4) * (hist.length - 1));
      const xPx = mapX(idx);
      const lbl = svgEl('text', { x: xPx, y: H - 8, 'text-anchor': 'middle', fill: '#64748b', 'font-size': 10, 'font-family': 'monospace' }, svg);
      lbl.textContent = `t=${idx}`;
    }

    // ±2σ uncertainty band polygon
    const upper = hist.map((h, i) => `${mapX(i).toFixed(1)},${mapY(h.xEst + 2 * h.sigma).toFixed(1)}`);
    const lower = hist.slice().reverse().map((h, ri) => {
      const i = hist.length - 1 - ri;
      return `${mapX(i).toFixed(1)},${mapY(h.xEst - 2 * h.sigma).toFixed(1)}`;
    });
    svgEl('polygon', {
      points: upper.concat(lower).join(' '),
      fill: 'rgba(56,189,248,0.18)',
      stroke: 'rgba(56,189,248,0.32)',
      'stroke-width': 0.8
    }, svg);

    // Noisy measurements z
    for (let i = 0; i < hist.length; i++) {
      svgEl('circle', { cx: mapX(i), cy: mapY(hist[i].z), r: 2.3, fill: '#fb7185', opacity: 0.78 }, svg);
    }
    // True trajectory
    svgEl('polyline', {
      points: hist.map((h, i) => `${mapX(i).toFixed(1)},${mapY(h.xTrue).toFixed(1)}`).join(' '),
      fill: 'none', stroke: '#34d399', 'stroke-width': 2.2, 'stroke-dasharray': '5,3'
    }, svg);
    // Kalman estimate
    svgEl('polyline', {
      points: hist.map((h, i) => `${mapX(i).toFixed(1)},${mapY(h.xEst).toFixed(1)}`).join(' '),
      fill: 'none', stroke: '#38bdf8', 'stroke-width': 2.6, 'stroke-linejoin': 'round'
    }, svg);

    // Kalman Gain K(t) plot
    const gSvg = $('kfGainSvg');
    clearEl(gSvg);
    const GW = 740, GH = 130, gpl = 48, gpr = 16, gpt = 12, gpb = 22;
    const gpw = GW - gpl - gpr, gph = GH - gpt - gpb;
    const gMapX = (i) => gpl + (i / Math.max(1, hist.length - 1)) * gpw;
    const gMapY = (k) => gpt + (1 - E.clamp(k, 0, 1)) * gph;

    svgEl('rect', { x: 0, y: 0, width: GW, height: GH, fill: '#070b12' }, gSvg);
    for (const kv of [0, 0.25, 0.5, 0.75, 1.0]) {
      const yp = gMapY(kv);
      svgEl('line', { x1: gpl, y1: yp, x2: GW - gpr, y2: yp, stroke: '#141e2f', 'stroke-width': 1 }, gSvg);
      const lbl = svgEl('text', { x: gpl - 6, y: yp + 3.5, 'text-anchor': 'end', fill: '#64748b', 'font-size': 9.5, 'font-family': 'monospace' }, gSvg);
      lbl.textContent = kv.toFixed(2);
    }
    // Steady-state K_ss dashed reference
    const ssY = gMapY(res.steadyStateK);
    svgEl('line', { x1: gpl, y1: ssY, x2: GW - gpr, y2: ssY, stroke: '#34d399', 'stroke-width': 1.4, 'stroke-dasharray': '5,4' }, gSvg);
    const ssLbl = svgEl('text', { x: GW - gpr - 4, y: Math.max(11, ssY - 4), 'text-anchor': 'end', fill: '#34d399', 'font-size': 10, 'font-family': 'monospace' }, gSvg);
    ssLbl.textContent = `K_ss = ${fmt(res.steadyStateK, 3)}`;

    // Live K(t) curve
    svgEl('polyline', {
      points: hist.map((h, i) => `${gMapX(i).toFixed(1)},${gMapY(h.K).toFixed(1)}`).join(' '),
      fill: 'none', stroke: '#fbbf24', 'stroke-width': 2.2
    }, gSvg);

    // KPIs
    $('kfRmseRaw').textContent = fmt(res.rmseSensor, 2);
    $('kfMseRaw').textContent = `MSE: ${fmt(res.mseSensor, 2)}`;
    $('kfRmseEst').textContent = fmt(res.rmseKalman, 2);
    $('kfMseEst').textContent = `MSE: ${fmt(res.mseKalman, 2)}`;
    const pctEl = $('kfGainPct');
    pctEl.textContent = `${res.improvementPct >= 0 ? '' : ''}${fmt(res.improvementPct, 1)}%`;
    setKpiClass(pctEl, res.improvementPct >= 0 ? 'accent' : 'err');
    $('kfFinalK').textContent = fmt(res.finalK, 3);
    $('kfSsK').textContent = `Theory K_ss: ${fmt(res.steadyStateK, 3)}`;
    $('kfSigma').textContent = fmt(res.finalSigma, 2);
  }

  /* --------------------------------------------------------------------------
     LAB 6: 2D Covariance Ellipse & Sensor Fusion
     -------------------------------------------------------------------------- */
  function loadCovPreset(name) {
    state.cov2d.preset = name;
    const p = E.COVARIANCE_PRESETS[name] || E.COVARIANCE_PRESETS.orthogonal;
    state.cov2d.pred = Object.assign({}, p.pred);
    state.cov2d.meas = Object.assign({}, p.meas);
    syncCovSliders();
    setActiveSeg('.cov-preset', 'data-preset', name);
    renderCov2d();
  }

  function syncCovSliders() {
    const { pred, meas } = state.cov2d;
    $('covPx').value = pred.x; $('covPxVal').textContent = fmt(pred.x, 1);
    $('covPsx').value = pred.sx; $('covPsxVal').textContent = fmt(pred.sx, 1);
    $('covPsy').value = pred.sy; $('covPsyVal').textContent = fmt(pred.sy, 1);
    $('covPa').value = pred.angle; $('covPaVal').textContent = `${Math.round(pred.angle)}°`;
    $('covMx').value = meas.x; $('covMxVal').textContent = fmt(meas.x, 1);
    $('covMsx').value = meas.sx; $('covMsxVal').textContent = fmt(meas.sx, 1);
    $('covMsy').value = meas.sy; $('covMsyVal').textContent = fmt(meas.sy, 1);
    $('covMa').value = meas.angle; $('covMaVal').textContent = `${Math.round(meas.angle)}°`;
  }

  function renderCov2d() {
    const svg = $('covSvg');
    clearEl(svg);
    const { pred, meas, scale } = state.cov2d;
    const PPred = E.rotCov2D(pred.sx, pred.sy, pred.angle);
    const PMeas = E.rotCov2D(meas.sx, meas.sy, meas.angle);
    const res = E.fuse2DGaussian({ x: pred.x, y: pred.y }, PPred, { x: meas.x, y: meas.y }, PMeas, scale);

    // Background grid (viewBox="-12 -8 24 16")
    for (let x = -12; x <= 12; x += 2) {
      svgEl('line', { x1: x, y1: -8, x2: x, y2: 8, stroke: x === 0 ? '#243247' : '#101826', 'stroke-width': x === 0 ? 0.08 : 0.04 }, svg);
    }
    for (let y = -8; y <= 8; y += 2) {
      svgEl('line', { x1: -12, y1: y, x2: 12, y2: y, stroke: y === 0 ? '#243247' : '#101826', 'stroke-width': y === 0 ? 0.08 : 0.04 }, svg);
    }

    function drawEllipse(mu, e, stroke, fill, dashed) {
      const cx = mu.x;
      const cy = -mu.y; // Y-up
      const ang = -e.angleDeg; // negate rotation for Y-down SVG
      const g = svgEl('g', { transform: `translate(${cx.toFixed(3)},${cy.toFixed(3)}) rotate(${ang.toFixed(2)})` }, svg);
      svgEl('ellipse', {
        cx: 0, cy: 0,
        rx: Math.max(0.05, e.rx), ry: Math.max(0.05, e.ry),
        fill, stroke, 'stroke-width': 0.11,
        'stroke-dasharray': dashed ? '0.35,0.22' : null
      }, g);
      // Principal axes
      svgEl('line', { x1: -e.rx, y1: 0, x2: e.rx, y2: 0, stroke, 'stroke-width': 0.045, opacity: 0.65 }, g);
      svgEl('line', { x1: 0, y1: -e.ry, x2: 0, y2: e.ry, stroke, 'stroke-width': 0.045, opacity: 0.65 }, g);
    }

    drawEllipse(res.muPred, res.ellipses.pred, '#fbbf24', 'rgba(251,191,36,0.11)', true);
    drawEllipse(res.muMeas, res.ellipses.meas, '#818cf8', 'rgba(129,140,248,0.12)', true);
    drawEllipse(res.muPost, res.ellipses.post, '#34d399', 'rgba(52,211,153,0.20)', false);

    // Innovation line
    svgEl('line', {
      x1: res.muPred.x, y1: -res.muPred.y,
      x2: res.muMeas.x, y2: -res.muMeas.y,
      stroke: res.mahalanobis > 2.4477 ? '#fb7185' : '#64748b',
      'stroke-width': 0.07,
      'stroke-dasharray': '0.25,0.2'
    }, svg);

    // Mean markers (pred & meas draggable!)
    svgEl('circle', { cx: res.muPred.x, cy: -res.muPred.y, r: 0.28, fill: '#fbbf24', stroke: '#070b12', 'stroke-width': 0.08, class: 'draggable', 'data-cov-pt': 'pred' }, svg);
    svgEl('circle', { cx: res.muMeas.x, cy: -res.muMeas.y, r: 0.28, fill: '#818cf8', stroke: '#070b12', 'stroke-width': 0.08, class: 'draggable', 'data-cov-pt': 'meas' }, svg);
    svgEl('circle', { cx: res.muPost.x, cy: -res.muPost.y, r: 0.26, fill: '#34d399', stroke: '#052e1c', 'stroke-width': 0.08 }, svg);

    const pLbl = svgEl('text', { x: res.muPred.x, y: -res.muPred.y - 0.45, 'text-anchor': 'middle', fill: '#fde68a', 'font-size': 0.56, 'font-family': 'monospace' }, svg);
    pLbl.textContent = 'Pred';
    const mLbl = svgEl('text', { x: res.muMeas.x, y: -res.muMeas.y - 0.45, 'text-anchor': 'middle', fill: '#c7d2fe', 'font-size': 0.56, 'font-family': 'monospace' }, svg);
    mLbl.textContent = 'Meas';
    const fLbl = svgEl('text', { x: res.muPost.x, y: -res.muPost.y + 0.85, 'text-anchor': 'middle', fill: '#6ee7b7', 'font-size': 0.56, 'font-family': 'monospace', 'font-weight': 700 }, svg);
    fLbl.textContent = 'Post';

    // KPIs & matrices
    $('covMuPost').textContent = `(${fmt(res.muPost.x, 2)}, ${fmt(res.muPost.y, 2)})`;
    $('covAreaPred').textContent = fmt(res.ellipses.pred.area, 1);
    $('covAreaPost').textContent = fmt(res.ellipses.post.area, 1);
    $('covShrink').textContent = `${fmt(res.areaReductionPct, 1)}% smaller`;
    const mEl = $('covMahal');
    mEl.textContent = fmt(res.mahalanobis, 2);
    const isOutlier = res.mahalanobis > 2.4477;
    setKpiClass(mEl, isOutlier ? 'err' : 'accent');
    $('covGate').textContent = isOutlier ? 'OUTLIER (>2.45)' : 'Inlier (≤2.45)';
    $('covMatK').textContent = formatMat2('K', res.K);
    $('covMatPost').textContent = formatMat2('P', res.PPost);
  }

  /* --------------------------------------------------------------------------
     LAB 7: Lidar Raycasting & Log-Odds Occupancy Grid
     -------------------------------------------------------------------------- */
  function loadLidarPreset(name) {
    if (state.lidar.autoRaf) {
      cancelAnimationFrame(state.lidar.autoRaf);
      state.lidar.autoRaf = null;
      state.lidar.autoActive = false;
      $('btnLidarAuto').innerHTML = '&#9654; Auto-Map';
    }
    state.lidar.preset = name;
    const p = E.LIDAR_PRESETS[name] || E.LIDAR_PRESETS.office;
    state.lidar.robot = { x: p.robot.x, y: p.robot.y, thetaDeg: p.robot.thetaDeg };
    state.lidar.obstacles = p.obstacles.map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h }));
    $('lidHeading').value = p.robot.thetaDeg;
    $('lidHeadingVal').textContent = `${Math.round(p.robot.thetaDeg)}°`;
    state.lidar.grid = E.createOccGrid(E.OCC_COLS, E.OCC_ROWS);
    state.lidar.lastStats = { freeCount: 0, occCount: 0, mappedPct: 0 };
    setActiveSeg('.lidar-preset', 'data-preset', name);
    stampLidarScan();
  }

  function currentLidarScan() {
    return E.castLidarScan({
      robot: state.lidar.robot,
      obstacles: state.lidar.obstacles,
      numBeams: state.lidar.numBeams,
      fovDeg: state.lidar.fovDeg,
      maxRange: state.lidar.maxRange,
      noiseStd: state.lidar.noiseStd,
      seed: state.lidar.seed
    });
  }

  function stampLidarScan() {
    if (!state.lidar.grid) state.lidar.grid = E.createOccGrid(E.OCC_COLS, E.OCC_ROWS);
    state.lidar.seed = (state.lidar.seed + 7) % 100000;
    const scan = currentLidarScan();
    state.lidar.lastStats = E.updateOccGrid(state.lidar.grid, scan);
    renderLidar(scan);
  }

  function renderLidar(existingScan) {
    if (!state.lidar.grid) state.lidar.grid = E.createOccGrid(E.OCC_COLS, E.OCC_ROWS);
    const scan = existingScan || currentLidarScan();
    const svg = $('lidarSvg');
    clearEl(svg);
    const sx = 6; // 120 * 6 = 720
    const sy = 6; // 80 * 6 = 480
    const grid = state.lidar.grid;
    const cw = 720 / grid.cols;
    const ch = 480 / grid.rows;

    svgEl('rect', { x: 0, y: 0, width: 720, height: 480, fill: '#060a11' }, svg);

    // Log-odds occupancy grid cells
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const l = grid.logOdds[r * grid.cols + c];
        if (Math.abs(l) < 0.05) continue;
        let fill = null;
        if (l > 0.25) {
          const alpha = E.clamp(0.32 + (l / 4.0) * 0.65, 0.3, 0.96);
          fill = `rgba(245,158,11,${alpha.toFixed(2)})`;
        } else if (l < -0.2) {
          const alpha = E.clamp(0.28 + (Math.abs(l) / 4.0) * 0.55, 0.25, 0.85);
          fill = `rgba(20,56,92,${alpha.toFixed(2)})`;
        }
        if (fill) {
          svgEl('rect', { x: c * cw, y: r * ch, width: cw - 0.5, height: ch - 0.5, fill }, svg);
        }
      }
    }

    // Subtle cell lines
    for (let c = 1; c < grid.cols; c++) {
      svgEl('line', { x1: c * cw, y1: 0, x2: c * cw, y2: 480, stroke: '#101826', 'stroke-width': 0.6, opacity: 0.45 }, svg);
    }
    for (let r = 1; r < grid.rows; r++) {
      svgEl('line', { x1: 0, y1: r * ch, x2: 720, y2: r * ch, stroke: '#101826', 'stroke-width': 0.6, opacity: 0.45 }, svg);
    }

    // Ground truth obstacles
    if (state.lidar.showObs) {
      for (const obs of state.lidar.obstacles) {
        svgEl('rect', {
          x: obs.x * sx,
          y: obs.y * sy,
          width: obs.w * sx,
          height: obs.h * sy,
          fill: 'rgba(30,41,59,0.58)',
          stroke: '#64748b',
          'stroke-width': 1.4
        }, svg);
      }
    }

    // Lidar rays & hit points
    const rx = state.lidar.robot.x * sx;
    const ry = state.lidar.robot.y * sy;
    let hits = 0;
    for (const ray of scan.rays) {
      const hx = ray.hx * sx;
      const hy = ray.hy * sy;
      svgEl('line', {
        x1: rx, y1: ry, x2: hx, y2: hy,
        stroke: ray.hit ? 'rgba(56,189,248,0.42)' : 'rgba(56,189,248,0.16)',
        'stroke-width': 1.0
      }, svg);
      if (ray.hit) {
        hits++;
        svgEl('circle', { cx: hx, cy: hy, r: 2.3, fill: '#fbbf24' }, svg);
      }
    }

    // Robot body + heading arrow
    const th = E.degToRad(state.lidar.robot.thetaDeg);
    svgEl('circle', {
      cx: rx, cy: ry, r: 11,
      fill: '#0b1829', stroke: '#38bdf8', 'stroke-width': 2.5,
      class: 'draggable', id: 'lidarRobotHandle'
    }, svg);
    svgEl('line', {
      x1: rx, y1: ry,
      x2: rx + Math.cos(th) * 20, y2: ry + Math.sin(th) * 20,
      stroke: '#34d399', 'stroke-width': 2.6, 'stroke-linecap': 'round',
      style: 'pointer-events:none'
    }, svg);

    // KPIs
    $('lidMapped').textContent = `${fmt(state.lidar.lastStats.mappedPct, 0)}%`;
    $('lidFree').textContent = String(state.lidar.lastStats.freeCount);
    $('lidOcc').textContent = String(state.lidar.lastStats.occCount);
    $('lidHits').textContent = `${hits} / ${scan.rays.length}`;
  }

  function toggleLidarAuto() {
    const btn = $('btnLidarAuto');
    if (state.lidar.autoActive) {
      if (state.lidar.autoRaf) cancelAnimationFrame(state.lidar.autoRaf);
      state.lidar.autoRaf = null;
      state.lidar.autoActive = false;
      btn.innerHTML = '&#9654; Auto-Map';
      return;
    }
    state.lidar.autoActive = true;
    btn.innerHTML = '&#9632; Stop';
    let frame = 0;

    function tick() {
      if (!state.lidar.autoActive) return;
      frame++;
      // Gentle obstacle-avoiding patrol walk around the room
      const cur = state.lidar.robot;
      const rad = E.degToRad(cur.thetaDeg);
      const speed = 0.9;
      let nx = E.clamp(cur.x + Math.cos(rad) * speed, 6, E.LIDAR_BOUNDS.w - 6);
      let ny = E.clamp(cur.y + Math.sin(rad) * speed, 6, E.LIDAR_BOUNDS.h - 6);

      const probeX = cur.x + Math.cos(rad) * 10;
      const probeY = cur.y + Math.sin(rad) * 10;
      const blocked =
        probeX < 5 || probeX > E.LIDAR_BOUNDS.w - 5 ||
        probeY < 5 || probeY > E.LIDAR_BOUNDS.h - 5 ||
        !E.pointClear(probeX, probeY, state.lidar.obstacles, 3.2) ||
        !E.pointClear(nx, ny, state.lidar.obstacles, 2.5);

      if (blocked) {
        cur.thetaDeg = E.radToDeg(E.wrapAngle(E.degToRad(cur.thetaDeg + 38)));
      } else {
        cur.x = nx;
        cur.y = ny;
        cur.thetaDeg = E.radToDeg(E.wrapAngle(E.degToRad(cur.thetaDeg + Math.sin(frame * 0.04) * 1.8)));
      }
      $('lidHeading').value = Math.round(cur.thetaDeg);
      $('lidHeadingVal').textContent = `${Math.round(cur.thetaDeg)}°`;
      if (frame % 4 === 0) stampLidarScan();
      else renderLidar();
      state.lidar.autoRaf = requestAnimationFrame(tick);
    }
    state.lidar.autoRaf = requestAnimationFrame(tick);
  }

  /* --------------------------------------------------------------------------
     LAB 8: Differential-Drive Odometry & Unicycle Kinematics
     -------------------------------------------------------------------------- */
  function loadDiffPreset(name) {
    if (state.diff.animRaf) { cancelAnimationFrame(state.diff.animRaf); state.diff.animRaf = null; }
    state.diff.animPlaying = false;
    $('btnDiffPlay').innerHTML = '&#9654; Play';
    state.diff.preset = name;
    const p = E.DIFF_PRESETS[name] || E.DIFF_PRESETS.circle;
    state.diff.vL = p.vL;
    state.diff.vR = p.vR;
    state.diff.L = p.wheelbase;
    $('diffVL').value = p.vL; $('diffVLVal').textContent = fmt(p.vL, 1);
    $('diffVR').value = p.vR; $('diffVRVal').textContent = fmt(p.vR, 1);
    $('diffL').value = p.wheelbase; $('diffLVal').textContent = fmt(p.wheelbase, 2);
    state.diff.animIdx = Infinity;
    setActiveSeg('.diff-preset', 'data-preset', name);
    solveAndRenderDiff();
  }

  function solveAndRenderDiff() {
    const p = E.DIFF_PRESETS[state.diff.preset] || E.DIFF_PRESETS.circle;
    state.diff.result = E.simulateDiffDrive({
      wheelbase: state.diff.L,
      dt: p.dt,
      steps: p.steps,
      vL: state.diff.vL,
      vR: state.diff.vR,
      slipL: state.diff.slipL,
      slipR: state.diff.slipR,
      radiusBiasPct: state.diff.bias,
      schedule: p.schedule
    });
    renderDiff();
  }

  function renderDiff() {
    if (!state.diff.result) solveAndRenderDiff();
    const res = state.diff.result;
    const svg = $('diffSvg');
    clearEl(svg);
    const W = 700, H = 420, pad = 42;

    const allPts = res.truePath.concat(res.odomPath);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of allPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const spanX = Math.max(2.0, maxX - minX);
    const spanY = Math.max(2.0, maxY - minY);
    const scale = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const mapX = (x) => W / 2 + (x - cx) * scale;
    const mapY = (y) => H / 2 - (y - cy) * scale; // Y-up world

    svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: '#070b12' }, svg);

    // Subtle meter grid
    const gridStep = spanX > 14 ? 2 : 1;
    for (let gx = Math.floor((minX - 4) / gridStep) * gridStep; gx <= maxX + 4; gx += gridStep) {
      const px = mapX(gx);
      if (px >= 0 && px <= W) {
        svgEl('line', { x1: px, y1: 0, x2: px, y2: H, stroke: gx === 0 ? '#243247' : '#101826', 'stroke-width': gx === 0 ? 1.3 : 0.8 }, svg);
      }
    }
    for (let gy = Math.floor((minY - 4) / gridStep) * gridStep; gy <= maxY + 4; gy += gridStep) {
      const py = mapY(gy);
      if (py >= 0 && py <= H) {
        svgEl('line', { x1: 0, y1: py, x2: W, y2: py, stroke: gy === 0 ? '#243247' : '#101826', 'stroke-width': gy === 0 ? 1.3 : 0.8 }, svg);
      }
    }

    const endIdx = Math.min(state.diff.animIdx, res.truePath.length - 1);
    const tSlice = res.truePath.slice(0, endIdx + 1);
    const oSlice = res.odomPath.slice(0, endIdx + 1);

    // Paths
    if (oSlice.length > 1) {
      svgEl('polyline', {
        points: pointsStr(oSlice, (p) => mapX(p.x), (p) => mapY(p.y)),
        fill: 'none', stroke: '#fbbf24', 'stroke-width': 2.6, 'stroke-dasharray': '6,4'
      }, svg);
    }
    if (tSlice.length > 1) {
      svgEl('polyline', {
        points: pointsStr(tSlice, (p) => mapX(p.x), (p) => mapY(p.y)),
        fill: 'none', stroke: '#34d399', 'stroke-width': 3.0
      }, svg);
    }

    // Start marker
    svgEl('circle', { cx: mapX(0), cy: mapY(0), r: 5, fill: '#cbd5e1', stroke: '#070b12', 'stroke-width': 1.5 }, svg);

    const tPose = res.truePath[endIdx];
    const oPose = res.odomPath[endIdx];

    // Error vector line between final odometry and true pose
    svgEl('line', {
      x1: mapX(oPose.x), y1: mapY(oPose.y),
      x2: mapX(tPose.x), y2: mapY(tPose.y),
      stroke: '#fb7185', 'stroke-width': 1.6, 'stroke-dasharray': '3,3'
    }, svg);

    function drawBot(pose, color) {
      const px = mapX(pose.x);
      const py = mapY(pose.y);
      const ang = -E.radToDeg(pose.theta);
      const g = svgEl('g', { transform: `translate(${px.toFixed(1)},${py.toFixed(1)}) rotate(${ang.toFixed(1)})` }, svg);
      svgEl('rect', { x: -10, y: -7.5, width: 20, height: 15, rx: 3, fill: '#0b1422', stroke: color, 'stroke-width': 2 }, g);
      // Wheels
      svgEl('rect', { x: -6, y: -10.5, width: 12, height: 3, rx: 1, fill: '#cbd5e1' }, g);
      svgEl('rect', { x: -6, y: 7.5, width: 12, height: 3, rx: 1, fill: '#cbd5e1' }, g);
      // Heading arrow
      svgEl('line', { x1: 0, y1: 0, x2: 18, y2: 0, stroke: color, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g);
      svgEl('polygon', { points: '20,0 14,-3.5 14,3.5', fill: color }, g);
    }

    drawBot(oPose, '#fbbf24');
    drawBot(tPose, '#38bdf8');

    // KPIs
    $('diffVW').textContent = `${fmt(res.v, 2)} / ${fmt(res.omega, 2)}`;
    $('diffR').textContent = Number.isFinite(res.turnRadius) ? `${fmt(res.turnRadius, 2)} m` : '∞ (straight)';
    $('diffDist').textContent = `${fmt(res.distance, 2)} m`;
    $('diffPosErr').textContent = `${fmt(res.posErr, 2)} m`;
    $('diffAngErr').textContent = `${fmt(res.headingErrDeg, 1)}°`;
    $('diffPoseSummary').textContent =
      `True: (${fmt(tPose.x, 2)}m, ${fmt(tPose.y, 2)}m, ${fmt(E.radToDeg(E.wrapAngle(tPose.theta)), 1)}°)  |  ` +
      `Odom: (${fmt(oPose.x, 2)}m, ${fmt(oPose.y, 2)}m, ${fmt(E.radToDeg(E.wrapAngle(oPose.theta)), 1)}°)`;
  }

  function toggleDiffPlay() {
    const btn = $('btnDiffPlay');
    if (state.diff.animPlaying) {
      if (state.diff.animRaf) cancelAnimationFrame(state.diff.animRaf);
      state.diff.animRaf = null;
      state.diff.animPlaying = false;
      btn.innerHTML = '&#9654; Play';
      return;
    }
    solveAndRenderDiff();
    const last = state.diff.result.truePath.length - 1;
    state.diff.animIdx = 0;
    state.diff.animPlaying = true;
    btn.innerHTML = '&#9632; Pause';
    const step = Math.max(1, Math.ceil(last / 140));
    function tick() {
      if (!state.diff.animPlaying) return;
      state.diff.animIdx += step;
      if (state.diff.animIdx >= last) {
        state.diff.animIdx = Infinity;
        state.diff.animPlaying = false;
        state.diff.animRaf = null;
        btn.innerHTML = '&#9654; Play';
        renderDiff();
        return;
      }
      renderDiff();
      state.diff.animRaf = requestAnimationFrame(tick);
    }
    state.diff.animRaf = requestAnimationFrame(tick);
  }

  /* --------------------------------------------------------------------------
     Tutorial Modal (18 Lessons + localStorage Progress)
     -------------------------------------------------------------------------- */
  function countTutDone() {
    let n = 0;
    for (const l of TUT) if (state.tut.done[l.id]) n++;
    return n;
  }

  function renderTut() {
    if (!TUT.length) return;
    const total = TUT.length;
    state.tut.idx = E.clamp(state.tut.idx, 0, total - 1);
    const doneN = countTutDone();
    const pct = Math.round((doneN / total) * 100);
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgPct').textContent = `${doneN}/${total} (${pct}%)`;
    $('tutProgress').textContent = `${state.tut.idx + 1} / ${total}`;

    const sb = $('tutSidebar');
    sb.innerHTML = TUT.map((l, i) => {
      const active = i === state.tut.idx ? ' active' : '';
      const dot = state.tut.done[l.id] ? '<span class="tut-done-dot">✓</span>' : '';
      return `<button class="tut-nav-item${active}" data-tut-idx="${i}">
        <span class="tut-nav-title">${escHtml(l.title)}${dot}</span>
        <span class="tut-nav-badge">${escHtml(l.level)} · ${escHtml(l.est)}</span>
      </button>`;
    }).join('');
    $$('.tut-nav-item', sb).forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tut.idx = Number(btn.dataset.tutIdx);
        renderTut();
      });
    });

    const cur = TUT[state.tut.idx];
    const isDone = !!state.tut.done[cur.id];
    const content = $('tutContent');
    content.innerHTML = `
      <div class="row-gap">
        <span class="tag">${escHtml(cur.level)}</span>
        <span class="tab-meta">Lesson ${cur.id} of ${total} · ${escHtml(cur.est)}</span>
      </div>
      <h3>${escHtml(cur.title)}</h3>
      <div>${cur.body}</div>
      <div class="tut-done-bar">
        <label class="check-lbl">
          <input type="checkbox" id="tutDoneChk" ${isDone ? 'checked' : ''} />
          Mark lesson completed
        </label>
        <button type="button" class="btn btn-accent btn-sm" id="btnTutOpenLab">${escHtml(cur.labLabel || 'Open Live Lab')} &rarr;</button>
      </div>`;

    $('tutDoneChk').addEventListener('change', (ev) => {
      if (ev.target.checked) state.tut.done[cur.id] = true;
      else delete state.tut.done[cur.id];
      saveTutDone();
      renderTut();
    });
    $('btnTutOpenLab').addEventListener('click', () => {
      closeModal('tutModal');
      switchView(cur.labView || 'grid');
      showToast(`Opened ${VIEW_META[cur.labView || 'grid'].title}`, 'ok');
    });

    $('btnTutPrev').disabled = state.tut.idx === 0;
    $('btnTutNext').disabled = state.tut.idx >= total - 1;
    content.scrollTop = 0;
  }

  function openTut(idx) {
    if (typeof idx === 'number') state.tut.idx = idx;
    renderTut();
    $('tutModal').classList.remove('hidden');
  }

  /* --------------------------------------------------------------------------
     Reference Modal (Searchable Cheat Sheet)
     -------------------------------------------------------------------------- */
  function renderRefCats() {
    const cats = ['All'];
    for (const r of REF) if (!cats.includes(r.cat)) cats.push(r.cat);
    const wrap = $('refCats');
    wrap.innerHTML = cats.map((c) =>
      `<button class="btn btn-seg btn-xs${state.ref.cat === c ? ' active' : ''}" data-ref-cat="${escHtml(c)}">${escHtml(c)}</button>`
    ).join('');
    $$('[data-ref-cat]', wrap).forEach((btn) => {
      btn.addEventListener('click', () => {
        state.ref.cat = btn.dataset.refCat;
        renderRefCats();
        renderRefBody();
      });
    });
  }

  function renderRefBody() {
    const q = state.ref.query.trim().toLowerCase();
    const list = REF.filter((r) => {
      if (state.ref.cat !== 'All' && r.cat !== state.ref.cat) return false;
      if (!q) return true;
      return (r.cat + ' ' + r.title + ' ' + r.code + ' ' + r.notes).toLowerCase().includes(q);
    });
    const body = $('refBody');
    if (!list.length) {
      body.innerHTML = '<div class="muted small">No matching reference entries found.</div>';
      return;
    }
    body.innerHTML = list.map((r) => `
      <div class="card">
        <div class="card-head">
          <span>${escHtml(r.title)}</span>
          <span class="tag">${escHtml(r.cat)}</span>
        </div>
        <div class="card-body tight">
          <div class="code-block mt-0">${escHtml(r.code)}</div>
          <div class="small muted">${escHtml(r.notes)}</div>
        </div>
      </div>`).join('');
  }

  function openRef() {
    renderRefCats();
    renderRefBody();
    $('refModal').classList.remove('hidden');
    setTimeout(() => $('refSearch').focus({ preventScroll: true }), 10);
  }

  /* --------------------------------------------------------------------------
     Command Palette (Ctrl+K)
     -------------------------------------------------------------------------- */
  function buildPaletteItems() {
    const items = [];
    for (const v of VIEW_ORDER) {
      const m = VIEW_META[v];
      items.push({ cat: `Lab ${m.key}`, label: m.title, sub: m.sub, action: () => switchView(v) });
    }
    for (let i = 0; i < TUT.length; i++) {
      const l = TUT[i];
      items.push({ cat: 'Tutorial', label: l.title, sub: `${l.level} · ${l.est}`, action: () => openTut(i) });
    }
    for (const r of REF) {
      items.push({
        cat: 'Reference',
        label: r.title,
        sub: r.cat,
        action: () => {
          state.ref.cat = 'All';
          state.ref.query = r.title;
          $('refSearch').value = r.title;
          openRef();
        }
      });
    }
    state.pal.items = items;
  }

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    state.pal.filtered = state.pal.items.filter((it) =>
      !q || (it.cat + ' ' + it.label + ' ' + it.sub).toLowerCase().includes(q)
    ).slice(0, 40);
    if (state.pal.active >= state.pal.filtered.length) state.pal.active = 0;
    const list = $('palList');
    if (!state.pal.filtered.length) {
      list.innerHTML = '<div class="muted small" style="padding:10px 12px;">No matches.</div>';
      return;
    }
    list.innerHTML = state.pal.filtered.map((it, idx) =>
      `<button class="pal-item${idx === state.pal.active ? ' active' : ''}" data-pal-idx="${idx}">
        <span>${escHtml(it.label)} <span class="muted small">— ${escHtml(it.sub)}</span></span>
        <span class="pal-cat">${escHtml(it.cat)}</span>
      </button>`
    ).join('');
    $$('.pal-item', list).forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = state.pal.filtered[Number(btn.dataset.palIdx)];
        closeModal('palModal');
        if (picked) picked.action();
      });
    });
  }

  function openPalette() {
    if (!state.pal.items.length) buildPaletteItems();
    $('palInput').value = '';
    state.pal.active = 0;
    renderPalette();
    $('palModal').classList.remove('hidden');
    setTimeout(() => $('palInput').focus({ preventScroll: true }), 10);
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  }

  function closeAllModals() {
    closeModal('tutModal');
    closeModal('refModal');
    closeModal('palModal');
  }

  /* --------------------------------------------------------------------------
     Event Wiring
     -------------------------------------------------------------------------- */
  function bindEvents() {
    // Sidebar & navigation
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));

    // Topbar modals
    $('btnTutorial').addEventListener('click', () => openTut());
    $('btnRef').addEventListener('click', openRef);
    $('btnPalette').addEventListener('click', openPalette);

    // Tutorial controls
    $('btnCloseTut').addEventListener('click', () => closeModal('tutModal'));
    $('btnTutPrev').addEventListener('click', () => { state.tut.idx--; renderTut(); });
    $('btnTutNext').addEventListener('click', () => { state.tut.idx++; renderTut(); });
    $('btnResetTut').addEventListener('click', () => {
      state.tut.done = {};
      saveTutDone();
      renderTut();
      showToast('Tutorial progress reset', 'warn');
    });

    // Reference controls
    $('btnCloseRef').addEventListener('click', () => closeModal('refModal'));
    $('refSearch').addEventListener('input', (ev) => {
      state.ref.query = ev.target.value;
      renderRefBody();
    });

    // Palette controls
    $('palInput').addEventListener('input', () => { state.pal.active = 0; renderPalette(); });
    $('palInput').addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        state.pal.active = Math.min(state.pal.filtered.length - 1, state.pal.active + 1);
        renderPalette();
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        state.pal.active = Math.max(0, state.pal.active - 1);
        renderPalette();
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        const picked = state.pal.filtered[state.pal.active];
        closeModal('palModal');
        if (picked) picked.action();
      }
    });

    // Backdrop click closes modal
    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (ev) => {
        if (ev.target.id === id) closeModal(id);
      });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (ev) => {
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';

      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        openPalette();
        return;
      }
      if (ev.key === 'Escape') {
        closeAllModals();
        return;
      }
      if (inInput) return;

      if (ev.key === '?') {
        ev.preventDefault();
        openRef();
        return;
      }
      const digit = parseInt(ev.key, 10);
      if (digit >= 1 && digit <= 8 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        switchView(VIEW_ORDER[digit - 1]);
      }
    });

    // ---- Lab 1: Grid ----
    $$('.grid-preset').forEach((b) => b.addEventListener('click', () => loadGridPreset(b.dataset.preset)));
    $$('.grid-algo').forEach((b) => b.addEventListener('click', () => {
      state.grid.algo = b.dataset.algo;
      setActiveSeg('.grid-algo', 'data-algo', b.dataset.algo);
      state.grid.animCount = Infinity;
      solveAndRenderGrid();
    }));
    $$('.grid-heur').forEach((b) => b.addEventListener('click', () => {
      state.grid.heuristic = b.dataset.heur;
      setActiveSeg('.grid-heur', 'data-heur', b.dataset.heur);
      state.grid.animCount = Infinity;
      solveAndRenderGrid();
    }));
    $$('.grid-conn').forEach((b) => b.addEventListener('click', () => {
      state.grid.connectivity = Number(b.dataset.conn);
      setActiveSeg('.grid-conn', 'data-conn', b.dataset.conn);
      state.grid.animCount = Infinity;
      solveAndRenderGrid();
    }));
    $$('.grid-tool').forEach((b) => b.addEventListener('click', () => {
      state.grid.tool = b.dataset.tool;
      setActiveSeg('.grid-tool', 'data-tool', b.dataset.tool);
      const hints = {
        wall: 'Paint mode: click or drag empty cells to draw walls, click walls to erase.',
        start: 'Move Start mode: click any free cell to reposition S.',
        goal: 'Move Goal mode: click any free cell to reposition G.'
      };
      $('gridHint').textContent = hints[state.grid.tool];
    }));
    $('gridSpeed').addEventListener('input', (ev) => {
      state.grid.speed = Number(ev.target.value);
      $('gridSpeedVal').textContent = `${state.grid.speed}x`;
    });
    $('btnGridAnimate').addEventListener('click', animateGrid);
    $('btnGridClear').addEventListener('click', () => {
      if (state.grid.animRaf) { cancelAnimationFrame(state.grid.animRaf); state.grid.animRaf = null; }
      for (let r = 0; r < E.GRID_ROWS; r++) state.grid.walls[r].fill(0);
      state.grid.animCount = Infinity;
      solveAndRenderGrid();
      showToast('Walls cleared', 'ok');
    });
    const gridSvg = $('gridSvg');
    gridSvg.addEventListener('pointerdown', (ev) => {
      state.grid.painting = true;
      gridSvg.setPointerCapture(ev.pointerId);
      applyGridTool(gridCellFromPointer(ev), true);
    });
    gridSvg.addEventListener('pointermove', (ev) => {
      if (!state.grid.painting) return;
      applyGridTool(gridCellFromPointer(ev), false);
    });
    gridSvg.addEventListener('pointerup', () => { state.grid.painting = false; });
    gridSvg.addEventListener('pointercancel', () => { state.grid.painting = false; });

    // ---- Lab 2: RRT ----
    $$('.rrt-preset').forEach((b) => b.addEventListener('click', () => {
      if (state.rrt.animRaf) { cancelAnimationFrame(state.rrt.animRaf); state.rrt.animRaf = null; }
      state.rrt.preset = b.dataset.preset;
      state.rrt.animEdges = Infinity;
      setActiveSeg('.rrt-preset', 'data-preset', b.dataset.preset);
      solveRrt();
      renderRrt();
    }));
    $('btnRrtAnimate').addEventListener('click', animateRrt);
    $('btnRrtReseed').addEventListener('click', () => {
      state.rrt.seed = (state.rrt.seed * 1664525 + 1013904223) % 997 + 1;
      state.rrt.animEdges = Infinity;
      solveRrt();
      renderRrt();
    });
    const bindRrtSlider = (id, outId, key, fmtFn) => {
      $(id).addEventListener('input', (ev) => {
        state.rrt[key] = Number(ev.target.value);
        $(outId).textContent = fmtFn(state.rrt[key]);
        state.rrt.animEdges = Infinity;
        solveRrt();
        renderRrt();
      });
    };
    bindRrtSlider('rrtStep', 'rrtStepVal', 'stepSize', (v) => fmt(v, 1));
    bindRrtSlider('rrtBias', 'rrtBiasVal', 'goalBias', (v) => `${Math.round(v * 100)}%`);
    bindRrtSlider('rrtMaxIter', 'rrtMaxIterVal', 'maxIterations', (v) => String(Math.round(v)));
    bindRrtSlider('rrtMargin', 'rrtMarginVal', 'margin', (v) => fmt(v, 1));
    $('rrtShowSmooth').addEventListener('change', (ev) => { state.rrt.showSmooth = ev.target.checked; renderRrt(); });
    $('rrtShowSamples').addEventListener('change', (ev) => { state.rrt.showSamples = ev.target.checked; renderRrt(); });

    // ---- Lab 3: APF ----
    $$('.apf-preset').forEach((b) => b.addEventListener('click', () => loadApfPreset(b.dataset.preset)));
    $('btnApfReset').addEventListener('click', () => loadApfPreset(state.apf.preset));
    $('apfKAtt').addEventListener('input', (ev) => { state.apf.kAtt = Number(ev.target.value); $('apfKAttVal').textContent = fmt(state.apf.kAtt, 1); renderApf(); });
    $('apfKRep').addEventListener('input', (ev) => { state.apf.kRep = Number(ev.target.value); $('apfKRepVal').textContent = String(state.apf.kRep); renderApf(); });
    $('apfD0').addEventListener('input', (ev) => { state.apf.d0 = Number(ev.target.value); $('apfD0Val').textContent = String(state.apf.d0); renderApf(); });
    $('apfShowField').addEventListener('change', (ev) => { state.apf.showField = ev.target.checked; renderApf(); });
    $('apfShowInfluence').addEventListener('change', (ev) => { state.apf.showInfluence = ev.target.checked; renderApf(); });

    const apfSvg = $('apfSvg');
    apfSvg.addEventListener('pointerdown', (ev) => {
      const target = ev.target;
      const idxAttr = target && target.getAttribute ? target.getAttribute('data-obs-idx') : null;
      if (idxAttr === null) return;
      const idx = Number(idxAttr);
      const pt = clientToSvg(apfSvg, ev.clientX, ev.clientY);
      const wx = pt.x / 7;
      const wy = pt.y / 7;
      state.apf.dragIdx = idx;
      state.apf.dragOffX = wx - state.apf.obstacles[idx].x;
      state.apf.dragOffY = wy - state.apf.obstacles[idx].y;
      apfSvg.setPointerCapture(ev.pointerId);
      renderApf();
    });
    apfSvg.addEventListener('pointermove', (ev) => {
      if (state.apf.dragIdx < 0) return;
      const pt = clientToSvg(apfSvg, ev.clientX, ev.clientY);
      const obs = state.apf.obstacles[state.apf.dragIdx];
      obs.x = E.clamp(pt.x / 7 - state.apf.dragOffX, 0, E.APF_BOUNDS.w - obs.w);
      obs.y = E.clamp(pt.y / 7 - state.apf.dragOffY, 0, E.APF_BOUNDS.h - obs.h);
      renderApf();
    });
    const endApfDrag = () => {
      if (state.apf.dragIdx >= 0) {
        state.apf.dragIdx = -1;
        renderApf();
      }
    };
    apfSvg.addEventListener('pointerup', endApfDrag);
    apfSvg.addEventListener('pointercancel', endApfDrag);

    // ---- Lab 4: 2-DOF Arm ----
    $$('.arm-mode').forEach((b) => b.addEventListener('click', () => {
      state.arm.mode = b.dataset.mode;
      setActiveSeg('.arm-mode', 'data-mode', b.dataset.mode);
      renderArm();
    }));
    $$('.arm-elbow').forEach((b) => b.addEventListener('click', () => {
      state.arm.elbow = b.dataset.elbow;
      setActiveSeg('.arm-elbow', 'data-elbow', b.dataset.elbow);
      renderArm();
    }));
    $('armL1').addEventListener('input', (ev) => { state.arm.L1 = Number(ev.target.value); renderArm(); });
    $('armL2').addEventListener('input', (ev) => { state.arm.L2 = Number(ev.target.value); renderArm(); });
    $('armS1').addEventListener('input', (ev) => {
      state.arm.mode = 'fk';
      setActiveSeg('.arm-mode', 'data-mode', 'fk');
      state.arm.theta1 = Number(ev.target.value);
      renderArm();
    });
    $('armS2').addEventListener('input', (ev) => {
      state.arm.mode = 'fk';
      setActiveSeg('.arm-mode', 'data-mode', 'fk');
      state.arm.theta2 = Number(ev.target.value);
      renderArm();
    });
    $$('.arm-quick').forEach((b) => b.addEventListener('click', () => {
      state.arm.mode = 'ik';
      setActiveSeg('.arm-mode', 'data-mode', 'ik');
      state.arm.target = { x: Number(b.dataset.x), y: Number(b.dataset.y) };
      renderArm();
    }));
    const armSvg = $('armSvg');
    const setArmFromPointer = (ev) => {
      const pt = clientToSvg(armSvg, ev.clientX, ev.clientY);
      state.arm.mode = 'ik';
      setActiveSeg('.arm-mode', 'data-mode', 'ik');
      state.arm.target = { x: E.clamp(pt.x, -250, 250), y: E.clamp(-pt.y, -250, 250) };
      renderArm();
    };
    armSvg.addEventListener('pointerdown', (ev) => {
      state.arm.dragging = true;
      armSvg.setPointerCapture(ev.pointerId);
      setArmFromPointer(ev);
    });
    armSvg.addEventListener('pointermove', (ev) => {
      if (!state.arm.dragging) return;
      setArmFromPointer(ev);
    });
    armSvg.addEventListener('pointerup', () => { state.arm.dragging = false; });
    armSvg.addEventListener('pointercancel', () => { state.arm.dragging = false; });

    // ---- Lab 5: Kalman ----
    $$('.kf-profile').forEach((b) => b.addEventListener('click', () => {
      state.kalman.profile = b.dataset.profile;
      setActiveSeg('.kf-profile', 'data-profile', b.dataset.profile);
      renderKalman();
    }));
    $('btnKfReseed').addEventListener('click', () => {
      state.kalman.seed = (state.kalman.seed + 37) % 100000;
      renderKalman();
    });
    $('kfQ').addEventListener('input', (ev) => { state.kalman.Q = Number(ev.target.value); $('kfQVal').textContent = fmt(state.kalman.Q, 2); renderKalman(); });
    $('kfR').addEventListener('input', (ev) => { state.kalman.R = Number(ev.target.value); $('kfRVal').textContent = fmt(state.kalman.R, 1); renderKalman(); });
    $('kfP0').addEventListener('input', (ev) => { state.kalman.initP = Number(ev.target.value); $('kfP0Val').textContent = fmt(state.kalman.initP, 1); renderKalman(); });
    $('kfSteps').addEventListener('input', (ev) => { state.kalman.steps = Number(ev.target.value); $('kfStepsVal').textContent = String(state.kalman.steps); renderKalman(); });

    // ---- Lab 6: 2D Covariance ----
    $$('.cov-preset').forEach((b) => b.addEventListener('click', () => loadCovPreset(b.dataset.preset)));
    $$('.cov-scale').forEach((b) => b.addEventListener('click', () => {
      state.cov2d.scale = Number(b.dataset.scale);
      setActiveSeg('.cov-scale', 'data-scale', b.dataset.scale);
      renderCov2d();
    }));
    const bindCov = (id, outId, obj, key, fmtFn) => {
      $(id).addEventListener('input', (ev) => {
        state.cov2d[obj][key] = Number(ev.target.value);
        $(outId).textContent = fmtFn(state.cov2d[obj][key]);
        renderCov2d();
      });
    };
    bindCov('covPx', 'covPxVal', 'pred', 'x', (v) => fmt(v, 1));
    bindCov('covPsx', 'covPsxVal', 'pred', 'sx', (v) => fmt(v, 1));
    bindCov('covPsy', 'covPsyVal', 'pred', 'sy', (v) => fmt(v, 1));
    bindCov('covPa', 'covPaVal', 'pred', 'angle', (v) => `${Math.round(v)}°`);
    bindCov('covMx', 'covMxVal', 'meas', 'x', (v) => fmt(v, 1));
    bindCov('covMsx', 'covMsxVal', 'meas', 'sx', (v) => fmt(v, 1));
    bindCov('covMsy', 'covMsyVal', 'meas', 'sy', (v) => fmt(v, 1));
    bindCov('covMa', 'covMaVal', 'meas', 'angle', (v) => `${Math.round(v)}°`);

    const covSvg = $('covSvg');
    covSvg.addEventListener('pointerdown', (ev) => {
      const which = ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-cov-pt') : null;
      if (!which) return;
      state.cov2d.dragWhich = which;
      covSvg.setPointerCapture(ev.pointerId);
    });
    covSvg.addEventListener('pointermove', (ev) => {
      if (!state.cov2d.dragWhich) return;
      const pt = clientToSvg(covSvg, ev.clientX, ev.clientY);
      const tgt = state.cov2d[state.cov2d.dragWhich];
      tgt.x = E.clamp(pt.x, -10.5, 10.5);
      tgt.y = E.clamp(-pt.y, -6.5, 6.5);
      syncCovSliders();
      renderCov2d();
    });
    covSvg.addEventListener('pointerup', () => { state.cov2d.dragWhich = null; });
    covSvg.addEventListener('pointercancel', () => { state.cov2d.dragWhich = null; });

    // ---- Lab 7: Lidar ----
    $$('.lidar-preset').forEach((b) => b.addEventListener('click', () => loadLidarPreset(b.dataset.preset)));
    $('btnLidarStamp').addEventListener('click', stampLidarScan);
    $('btnLidarAuto').addEventListener('click', toggleLidarAuto);
    $('btnLidarClear').addEventListener('click', () => {
      state.lidar.grid = E.createOccGrid(E.OCC_COLS, E.OCC_ROWS);
      state.lidar.lastStats = { freeCount: 0, occCount: 0, mappedPct: 0 };
      renderLidar();
      showToast('Log-odds map cleared', 'ok');
    });
    $('lidHeading').addEventListener('input', (ev) => {
      state.lidar.robot.thetaDeg = Number(ev.target.value);
      $('lidHeadingVal').textContent = `${Math.round(state.lidar.robot.thetaDeg)}°`;
      if (state.lidar.liveMap) stampLidarScan();
      else renderLidar();
    });
    $('lidBeams').addEventListener('input', (ev) => { state.lidar.numBeams = Number(ev.target.value); $('lidBeamsVal').textContent = String(state.lidar.numBeams); renderLidar(); });
    $('lidFov').addEventListener('input', (ev) => { state.lidar.fovDeg = Number(ev.target.value); $('lidFovVal').textContent = `${state.lidar.fovDeg}°`; renderLidar(); });
    $('lidRange').addEventListener('input', (ev) => { state.lidar.maxRange = Number(ev.target.value); $('lidRangeVal').textContent = String(state.lidar.maxRange); renderLidar(); });
    $('lidNoise').addEventListener('input', (ev) => { state.lidar.noiseStd = Number(ev.target.value); $('lidNoiseVal').textContent = fmt(state.lidar.noiseStd, 1); renderLidar(); });
    $('lidLiveMap').addEventListener('change', (ev) => { state.lidar.liveMap = ev.target.checked; });
    $('lidShowObs').addEventListener('change', (ev) => { state.lidar.showObs = ev.target.checked; renderLidar(); });

    const lidarSvg = $('lidarSvg');
    const moveLidarBot = (ev) => {
      const pt = clientToSvg(lidarSvg, ev.clientX, ev.clientY);
      const wx = E.clamp(pt.x / 6, 2.5, E.LIDAR_BOUNDS.w - 2.5);
      const wy = E.clamp(pt.y / 6, 2.5, E.LIDAR_BOUNDS.h - 2.5);
      if (!E.pointClear(wx, wy, state.lidar.obstacles, 1.2)) return;
      state.lidar.robot.x = wx;
      state.lidar.robot.y = wy;
      if (state.lidar.liveMap) stampLidarScan();
      else renderLidar();
    };
    lidarSvg.addEventListener('pointerdown', (ev) => {
      state.lidar.dragging = true;
      lidarSvg.setPointerCapture(ev.pointerId);
      moveLidarBot(ev);
    });
    lidarSvg.addEventListener('pointermove', (ev) => {
      if (!state.lidar.dragging) return;
      moveLidarBot(ev);
    });
    lidarSvg.addEventListener('pointerup', () => { state.lidar.dragging = false; });
    lidarSvg.addEventListener('pointercancel', () => { state.lidar.dragging = false; });

    // ---- Lab 8: Differential Drive ----
    $$('.diff-preset').forEach((b) => b.addEventListener('click', () => loadDiffPreset(b.dataset.preset)));
    $('btnDiffPlay').addEventListener('click', toggleDiffPlay);
    const bindDiff = (id, outId, key, fmtFn) => {
      $(id).addEventListener('input', (ev) => {
        state.diff[key] = Number(ev.target.value);
        $(outId).textContent = fmtFn(state.diff[key]);
        state.diff.animIdx = Infinity;
        solveAndRenderDiff();
      });
    };
    bindDiff('diffVL', 'diffVLVal', 'vL', (v) => fmt(v, 1));
    bindDiff('diffVR', 'diffVRVal', 'vR', (v) => fmt(v, 1));
    bindDiff('diffL', 'diffLVal', 'L', (v) => fmt(v, 2));
    bindDiff('diffSlipL', 'diffSlipLVal', 'slipL', (v) => `${Math.round(v)}%`);
    bindDiff('diffSlipR', 'diffSlipRVal', 'slipR', (v) => `${Math.round(v)}%`);
    bindDiff('diffBias', 'diffBiasVal', 'bias', (v) => `${v >= 0 ? '+' : ''}${fmt(v, 1)}%`);
  }

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */
  function init() {
    if (!E) {
      showToast('RoboticsEngines failed to load', 'err');
      return;
    }
    bindEvents();
    // Initialize default states for all 8 labs cleanly
    const gp = E.getGridPreset('maze');
    state.grid.walls = gp.walls;
    state.grid.start = { c: gp.start.c, r: gp.start.r };
    state.grid.goal = { c: gp.goal.c, r: gp.goal.r };

    const ap = E.APF_PRESETS.utrap;
    state.apf.start = { x: ap.start.x, y: ap.start.y };
    state.apf.goal = { x: ap.goal.x, y: ap.goal.y };
    state.apf.obstacles = ap.obstacles.map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h }));

    const lp = E.LIDAR_PRESETS.office;
    state.lidar.robot = { x: lp.robot.x, y: lp.robot.y, thetaDeg: lp.robot.thetaDeg };
    state.lidar.obstacles = lp.obstacles.map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h }));
    state.lidar.grid = E.createOccGrid(E.OCC_COLS, E.OCC_ROWS);
    state.lidar.lastStats = E.updateOccGrid(state.lidar.grid, currentLidarScan());

    syncCovSliders();
    renderGrid();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
