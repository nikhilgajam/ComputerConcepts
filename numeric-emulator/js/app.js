/* ============================================================================
   Numerical Methods & Scientific Computing Studio — Interactive UI Controller
   Uses window.NumericEngines, window.NUMERIC_REFERENCE, window.NUMERIC_TUTORIAL
   ============================================================================ */
(function () {
  'use strict';

  const E = window.NumericEngines;
  const REF = window.NUMERIC_REFERENCE || [];
  const TUT = window.NUMERIC_TUTORIAL || [];
  const LS_KEY = 'numeric_studio_tut_done_v1';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmtSci = (v, d = 2) => {
    if (!Number.isFinite(v)) return String(v);
    if (v === 0) return '0';
    if (Math.abs(v) >= 1e-3 && Math.abs(v) < 1e5) return Number(v.toPrecision(d + 3)).toString();
    return v.toExponential(d);
  };
  const fmtFix = (v, d = 6) => (Number.isFinite(v) ? v.toFixed(d) : String(v));
  const fmtErr = (v) => {
    if (!Number.isFinite(v)) return '∞';
    if (v === 0) return '0';
    return v.toExponential(2);
  };

  function toast(msg, kind = '') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  // Shared SVG grid & axes helper
  function svgAxes(W, H, pad, xMin, xMax, yMin, yMax, opts = {}) {
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const sx = (x) => pad.l + ((x - xMin) / (xMax - xMin || 1)) * pw;
    const sy = (y) => pad.t + ph - ((y - yMin) / (yMax - yMin || 1)) * ph;
    const nx = opts.xTicks || 5;
    const ny = opts.yTicks || 5;
    let out = '';
    for (let i = 0; i <= nx; i++) {
      const xv = xMin + ((xMax - xMin) * i) / nx;
      const px = sx(xv);
      out += `<line x1="${px.toFixed(1)}" y1="${pad.t}" x2="${px.toFixed(1)}" y2="${H - pad.b}" stroke="#1a2436" stroke-width="1"/>`;
      const lbl = opts.xFmt ? opts.xFmt(xv) : fmtSci(xv, 1);
      out += `<text x="${px.toFixed(1)}" y="${H - pad.b + 16}" fill="#64748b" font-size="10.5" font-family="monospace" text-anchor="middle">${esc(lbl)}</text>`;
    }
    for (let i = 0; i <= ny; i++) {
      const yv = yMin + ((yMax - yMin) * i) / ny;
      const py = sy(yv);
      out += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${W - pad.r}" y2="${py.toFixed(1)}" stroke="#1a2436" stroke-width="1"/>`;
      const lbl = opts.yFmt ? opts.yFmt(yv) : fmtSci(yv, 1);
      out += `<text x="${pad.l - 7}" y="${(py + 3.5).toFixed(1)}" fill="#64748b" font-size="10.5" font-family="monospace" text-anchor="end">${esc(lbl)}</text>`;
    }
    out += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="#2d3d57" stroke-width="1"/>`;
    if (yMin < 0 && yMax > 0) {
      out += `<line x1="${pad.l}" y1="${sy(0).toFixed(1)}" x2="${W - pad.r}" y2="${sy(0).toFixed(1)}" stroke="#475569" stroke-width="1.2" stroke-dasharray="3 3"/>`;
    }
    if (xMin < 0 && xMax > 0) {
      out += `<line x1="${sx(0).toFixed(1)}" y1="${pad.t}" x2="${sx(0).toFixed(1)}" y2="${H - pad.b}" stroke="#475569" stroke-width="1.2" stroke-dasharray="3 3"/>`;
    }
    if (opts.xLabel) {
      out += `<text x="${pad.l + pw / 2}" y="${H - 5}" fill="#94a3b8" font-size="11" font-family="sans-serif" text-anchor="middle">${esc(opts.xLabel)}</text>`;
    }
    if (opts.yLabel) {
      out += `<text x="14" y="${pad.t + ph / 2}" fill="#94a3b8" font-size="11" font-family="sans-serif" text-anchor="middle" transform="rotate(-90 14 ${pad.t + ph / 2})">${esc(opts.yLabel)}</text>`;
    }
    return { svg: out, sx, sy, pw, ph };
  }

  function polyPath(pts, sx, sy, clipYMin, clipYMax) {
    let d = '';
    let penDown = false;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (!Number.isFinite(y) || (clipYMin !== undefined && (y < clipYMin || y > clipYMax))) {
        penDown = false;
        continue;
      }
      const cmd = penDown ? 'L' : 'M';
      d += `${cmd}${sx(x).toFixed(1)},${sy(y).toFixed(1)} `;
      penDown = true;
    }
    return d;
  }

  // --------------------------------------------------------------------------
  // State
  // --------------------------------------------------------------------------
  const VIEWS = ['roots', 'quad', 'ode', 'interp', 'linear', 'cond', 'sparse', 'fd'];
  const state = {
    view: 'roots',
    // Lab 1
    rootPreset: 'sqrt2',
    rootTableMethod: 'newton',
    rootInspectStep: 2,
    rootData: null,
    // Lab 2
    quadPreset: 'sin',
    quadVis: 'simpson',
    // Lab 3
    odePreset: 'decay',
    // Lab 4
    interpPreset: 'runge',
    interpCustom: null,
    interpDragIdx: -1,
    // Lab 5
    linPreset: 'spd3',
    linA: E.LIN_PRESETS.spd3.A.map((r) => r.slice()),
    linB: E.LIN_PRESETS.spd3.b.slice(),
    // Lab 6
    condPreset: 'hilbert',
    // Lab 7
    spPreset: 'banded',
    spM: E.SPARSE_PRESETS.banded.M.map((r) => r.slice()),
    spX: E.SPARSE_PRESETS.banded.x.slice(),
    // Lab 8
    fdPreset: 'sin',
    // Modals
    tutIdx: 0,
    tutDone: loadTutDone(),
    refCat: 'All',
    palIdx: 0,
    palItems: []
  };

  function loadTutDone() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch { return new Set(); }
  }
  function saveTutDone() {
    try { localStorage.setItem(LS_KEY, JSON.stringify([...state.tutDone])); } catch {}
  }

  // --------------------------------------------------------------------------
  // Navigation
  // --------------------------------------------------------------------------
  function switchView(v) {
    if (!VIEWS.includes(v)) return;
    state.view = v;
    document.querySelectorAll('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === v));
    document.querySelectorAll('.view').forEach((el) => el.classList.toggle('active', el.id === 'view-' + v));
    renderCurrent();
  }

  function renderCurrent() {
    switch (state.view) {
      case 'roots': renderRoots(); break;
      case 'quad': renderQuad(); break;
      case 'ode': renderODE(); break;
      case 'interp': renderInterp(); break;
      case 'linear': renderLinear(); break;
      case 'cond': renderCond(); break;
      case 'sparse': renderSparse(); break;
      case 'fd': renderFD(); break;
    }
  }

  // --------------------------------------------------------------------------
  // LAB 1: ROOT-FINDING
  // --------------------------------------------------------------------------
  function loadRootPreset(id) {
    state.rootPreset = id;
    const p = E.ROOT_PRESETS[id];
    $('rootA').value = p.a;
    $('rootB').value = p.b;
    $('rootX0').value = p.x0;
    $('rootX1').value = p.x1;
    state.rootInspectStep = id === 'flat' ? 2 : 1;
    document.querySelectorAll('.root-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === id));
    renderRoots();
  }

  function renderRoots() {
    const a = parseFloat($('rootA').value);
    const b = parseFloat($('rootB').value);
    const x0 = parseFloat($('rootX0').value);
    const x1 = parseFloat($('rootX1').value);
    const tol = parseFloat($('rootTol').value);
    const res = E.compareRoots(state.rootPreset, { a, b, x0, x1, tol, maxIter: 50 });
    state.rootData = res;
    const p = res.preset;

    $('rootExprTitle').textContent = `f(x) = ${p.expr}   |   f′(x) = ${p.dfExpr}`;
    $('rootExactTag').textContent = `exact ≈ ${fmtFix(p.exact, 10)}`;
    $('rootNote').textContent = p.note;

    const slider = $('rootStepSlider');
    const maxK = Math.max(1, Math.min(8, Math.max(res.newton.steps.length, res.secant.steps.length - 1, res.bisection.steps.length)));
    slider.max = maxK;
    if (state.rootInspectStep > maxK) state.rootInspectStep = maxK;
    slider.value = state.rootInspectStep;

    const card = (label, r, cls) => `
      <div class="kpi-card">
        <span class="kpi-label">${label}</span>
        <span class="kpi-value ${r.converged ? cls : 'err'}">${r.converged ? r.iters + ' iters' : 'FAILED'}</span>
        <span class="kpi-sub">${r.converged ? `err ${fmtErr(r.finalErr)}` : esc(r.status)}</span>
      </div>`;
    $('rootKpis').innerHTML =
      card('Bisection (Order 1.0)', res.bisection, 'accent') +
      card('Secant (Order 1.618)', res.secant, 'warn') +
      card('Newton–Raphson (Order 2.0)', res.newton, 'ok') +
      `<div class="kpi-card">
        <span class="kpi-label">Inspected Step k</span>
        <span class="kpi-value">${state.rootInspectStep}</span>
        <span class="kpi-sub">Drag slider to animate tangents</span>
      </div>`;

    // Function plot SVG
    const W = 640, H = 310, pad = { l: 52, r: 18, t: 18, b: 36 };
    const xMin = Math.min(p.xMin, a - 0.1), xMax = Math.max(p.xMax, b + 0.1);
    const pts = [];
    let yMin = Infinity, yMax = -Infinity;
    for (let i = 0; i <= 200; i++) {
      const x = xMin + ((xMax - xMin) * i) / 200;
      const y = p.f(x);
      pts.push([x, y]);
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
    const yPad = (yMax - yMin) * 0.12 || 1;
    yMin -= yPad; yMax += yPad;
    const ax = svgAxes(W, H, pad, xMin, xMax, yMin, yMax, { xLabel: 'x', yLabel: 'f(x)' });
    let s = `<defs><clipPath id="rootClip"><rect x="${pad.l}" y="${pad.t}" width="${ax.pw}" height="${ax.ph}"/></clipPath></defs>` + ax.svg;
    s += `<g clip-path="url(#rootClip)">`;

    // Bracket shading for selected step
    const biStep = res.bisection.steps[Math.min(state.rootInspectStep - 1, res.bisection.steps.length - 1)];
    if (biStep) {
      const bx1 = ax.sx(biStep.a), bx2 = ax.sx(biStep.b);
      s += `<rect x="${Math.min(bx1, bx2)}" y="${pad.t}" width="${Math.abs(bx2 - bx1)}" height="${ax.ph}" fill="#c084fc" fill-opacity="0.08" stroke="#c084fc" stroke-opacity="0.35" stroke-dasharray="3 3"/>`;
    }
    // Function curve
    s += `<path d="${polyPath(pts, ax.sx, ax.sy)}" fill="none" stroke="#38bdf8" stroke-width="2.4"/>`;

    // Newton tangent at step k
    const nwStep = res.newton.steps[Math.min(state.rootInspectStep - 1, res.newton.steps.length - 1)];
    if (nwStep && Number.isFinite(nwStep.x) && Number.isFinite(nwStep.next)) {
      const px = ax.sx(nwStep.x), py = ax.sy(nwStep.fx);
      const nx = ax.sx(nwStep.next), ny = ax.sy(0);
      s += `<line x1="${px}" y1="${ax.sy(0)}" x2="${px}" y2="${py}" stroke="#34d399" stroke-opacity="0.55" stroke-dasharray="3 3"/>`;
      s += `<line x1="${px}" y1="${py}" x2="${nx}" y2="${ny}" stroke="#34d399" stroke-width="2"/>`;
      s += `<circle cx="${px}" cy="${py}" r="4.5" fill="#34d399"/>`;
      s += `<circle cx="${nx}" cy="${ny}" r="4" fill="#0b1120" stroke="#34d399" stroke-width="2"/>`;
    }
    // Secant line at step k
    const secStep = res.secant.steps[Math.min(state.rootInspectStep + 1, res.secant.steps.length - 1)];
    if (secStep && Number.isFinite(secStep.prevX) && Number.isFinite(secStep.prevPrevX)) {
      s += `<line x1="${ax.sx(secStep.prevPrevX)}" y1="${ax.sy(secStep.prevPrevFx)}" x2="${ax.sx(secStep.prevX)}" y2="${ax.sy(secStep.prevFx)}" stroke="#fbbf24" stroke-width="1.8" stroke-dasharray="5 3"/>`;
      s += `<circle cx="${ax.sx(secStep.x)}" cy="${ax.sy(0)}" r="3.5" fill="#fbbf24"/>`;
    }
    // True root marker
    s += `<circle cx="${ax.sx(p.exact)}" cy="${ax.sy(0)}" r="5" fill="#fb7185" stroke="#0b1120" stroke-width="1.5"/>`;
    s += `</g>`;
    $('rootPlotSvg').innerHTML = s;

    // Log-error convergence SVG
    const maxLen = Math.max(res.bisection.steps.length, res.newton.steps.length, res.secant.steps.length, 4);
    const cax = svgAxes(W, H, { l: 58, r: 18, t: 18, b: 36 }, 0, maxLen, -16, 1, {
      xTicks: Math.min(8, maxLen),
      xFmt: (v) => Math.round(v),
      yFmt: (v) => `1e${Math.round(v)}`,
      xLabel: 'Iteration k',
      yLabel: 'log₁₀(|error|)'
    });
    const toLog = (steps) => steps.map((st, i) => [i + 1, Math.max(-16, Math.min(1, Math.log10(Math.max(1e-16, st.err))))]);
    let cs = cax.svg;
    const drawLine = (arr, color) => {
      if (!arr.length) return '';
      let h = `<path d="${polyPath(arr, cax.sx, cax.sy)}" fill="none" stroke="${color}" stroke-width="2.2"/>`;
      arr.forEach(([x, y]) => { h += `<circle cx="${cax.sx(x)}" cy="${cax.sy(y)}" r="2.8" fill="${color}"/>`; });
      return h;
    };
    cs += drawLine(toLog(res.bisection.steps), '#c084fc');
    cs += drawLine(toLog(res.secant.steps.slice(1)), '#fbbf24');
    cs += drawLine(toLog(res.newton.steps), '#34d399');
    cs += `<text x="${W - 26}" y="36" fill="#c084fc" font-size="11" font-family="monospace" text-anchor="end">Bisection (p=1)</text>`;
    cs += `<text x="${W - 26}" y="52" fill="#fbbf24" font-size="11" font-family="monospace" text-anchor="end">Secant (p≈1.618)</text>`;
    cs += `<text x="${W - 26}" y="68" fill="#34d399" font-size="11" font-family="monospace" text-anchor="end">Newton (p=2)</text>`;
    $('rootConvSvg').innerHTML = cs;

    renderRootTable();
  }

  function renderRootTable() {
    if (!state.rootData) return;
    const m = resMethod(state.rootData, state.rootTableMethod);
    let html = `<table class="mono-table"><thead><tr><th>k</th><th class="num">xₖ</th><th class="num">f(xₖ)</th><th class="num">|Error|</th><th class="num">Est. Order p</th></tr></thead><tbody>`;
    m.steps.forEach((s) => {
      html += `<tr><td>${s.k}</td><td class="num">${fmtFix(s.x, 12)}</td><td class="num">${fmtErr(s.fx)}</td><td class="num">${fmtErr(s.err)}</td><td class="num">${s.order ? s.order.toFixed(2) : '—'}</td></tr>`;
    });
    html += '</tbody></table>';
    $('rootTableWrap').innerHTML = html;
  }
  function resMethod(data, name) { return data[name] || data.newton; }

  // --------------------------------------------------------------------------
  // LAB 2: NUMERICAL INTEGRATION
  // --------------------------------------------------------------------------
  function renderQuad() {
    const N = parseInt($('quadN').value, 10);
    $('quadNVal').textContent = N;
    const res = E.compareQuadrature(state.quadPreset, N);
    const p = res.preset;
    $('quadTitle').textContent = `Integrand: ${p.name}`;
    $('quadExactTag').textContent = `Exact = ${p.exactLabel}`;
    $('quadNote').textContent = p.note;

    const mk = (m, cls) => `
      <div class="kpi-card">
        <span class="kpi-label">${m.name} (${m.order})</span>
        <span class="kpi-value ${cls}">${fmtFix(m.value, 6)}</span>
        <span class="kpi-sub">err ${fmtErr(m.err)} &middot; ${m.extra}</span>
      </div>`;
    $('quadKpis').innerHTML =
      mk(res.methods.riemann, 'err') +
      mk(res.methods.trapezoid, 'warn') +
      mk(res.methods.simpson, 'accent') +
      mk(res.methods.gauss, 'ok');

    // Area plot SVG
    const W = 640, H = 310, pad = { l: 50, r: 18, t: 18, b: 36 };
    const curvePts = [];
    let yMin = 0, yMax = -Infinity;
    for (let i = 0; i <= 200; i++) {
      const x = p.a + ((p.b - p.a) * i) / 200;
      const y = p.f(x);
      curvePts.push([x, y]);
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
    yMax += (yMax - yMin) * 0.14 || 0.5;
    const ax = svgAxes(W, H, pad, p.a, p.b, yMin, yMax, { xLabel: 'x', yLabel: 'f(x)' });
    let s = ax.svg;
    const vis = state.quadVis;
    $('quadVisTag').textContent = { riemann: 'Left Riemann', trapezoid: 'Trapezoid', simpson: "Simpson's 1/3", gauss: 'Gauss–Legendre Nodes' }[vis];

    const drawN = Math.min(N, 24);
    const h = (p.b - p.a) / drawN;
    if (vis === 'riemann') {
      for (let i = 0; i < drawN; i++) {
        const xl = p.a + i * h;
        const yv = p.f(xl);
        s += `<rect x="${ax.sx(xl)}" y="${ax.sy(Math.max(0, yv))}" width="${ax.sx(xl + h) - ax.sx(xl)}" height="${Math.abs(ax.sy(yv) - ax.sy(0))}" fill="#fb7185" fill-opacity="0.22" stroke="#fb7185" stroke-width="1"/>`;
      }
    } else if (vis === 'trapezoid') {
      for (let i = 0; i < drawN; i++) {
        const x1 = p.a + i * h, x2 = x1 + h;
        const y1 = p.f(x1), y2 = p.f(x2);
        s += `<polygon points="${ax.sx(x1)},${ax.sy(0)} ${ax.sx(x1)},${ax.sy(y1)} ${ax.sx(x2)},${ax.sy(y2)} ${ax.sx(x2)},${ax.sy(0)}" fill="#fbbf24" fill-opacity="0.2" stroke="#fbbf24" stroke-width="1"/>`;
      }
    } else if (vis === 'simpson') {
      const evenN = drawN % 2 === 0 ? drawN : drawN + 1;
      const hs = (p.b - p.a) / evenN;
      for (let i = 0; i < evenN; i += 2) {
        const x0 = p.a + i * hs, x1 = x0 + hs, x2 = x0 + 2 * hs;
        const y0 = p.f(x0), y1 = p.f(x1), y2 = p.f(x2);
        let path = `M${ax.sx(x0)},${ax.sy(0)} `;
        for (let t = 0; t <= 16; t++) {
          const xx = x0 + (2 * hs * t) / 16;
          // Lagrange quadratic through (x0,y0),(x1,y1),(x2,y2)
          const L0 = ((xx - x1) * (xx - x2)) / ((x0 - x1) * (x0 - x2));
          const L1 = ((xx - x0) * (xx - x2)) / ((x1 - x0) * (x1 - x2));
          const L2 = ((xx - x0) * (xx - x1)) / ((x2 - x0) * (x2 - x1));
          path += `L${ax.sx(xx).toFixed(1)},${ax.sy(L0 * y0 + L1 * y1 + L2 * y2).toFixed(1)} `;
        }
        path += `L${ax.sx(x2)},${ax.sy(0)} Z`;
        s += `<path d="${path}" fill="#38bdf8" fill-opacity="0.18" stroke="#38bdf8" stroke-opacity="0.7" stroke-width="1"/>`;
      }
    } else {
      const m = Math.min(16, N);
      const { x: glx } = E.gaussLegendreRule(m);
      const mid = (p.a + p.b) / 2, half = (p.b - p.a) / 2;
      glx.forEach((xi) => {
        const xv = mid + half * xi;
        const yv = p.f(xv);
        s += `<line x1="${ax.sx(xv)}" y1="${ax.sy(0)}" x2="${ax.sx(xv)}" y2="${ax.sy(yv)}" stroke="#34d399" stroke-width="1.6" stroke-dasharray="3 2"/>`;
        s += `<circle cx="${ax.sx(xv)}" cy="${ax.sy(yv)}" r="4" fill="#34d399" stroke="#0b1120" stroke-width="1.2"/>`;
      });
    }
    s += `<path d="${polyPath(curvePts, ax.sx, ax.sy)}" fill="none" stroke="#f8fafc" stroke-width="2.2"/>`;
    $('quadAreaSvg').innerHTML = s;

    // Log-log convergence SVG
    const conv = E.quadConvergence(state.quadPreset);
    const sTxt = (v) => (v ? v.toFixed(2) : '—');
    $('quadSlopeTag').textContent = `R:${sTxt(conv.slopes.riemann)} | T:${sTxt(conv.slopes.trapezoid)} | S:${sTxt(conv.slopes.simpson)}`;
    const cax = svgAxes(W, H, { l: 58, r: 18, t: 18, b: 36 }, Math.log10(4), Math.log10(256), -16, 1, {
      xTicks: 6,
      xFmt: (v) => Math.round(Math.pow(10, v)),
      yFmt: (v) => `1e${Math.round(v)}`,
      xLabel: 'Subintervals N (log scale)',
      yLabel: '|Error| (log scale)'
    });
    let cs = cax.svg;
    const line = (key, color) => {
      const arr = conv.points.map((pt) => [Math.log10(pt.n), Math.max(-16, Math.min(1, Math.log10(pt[key])))]);
      let out = `<path d="${polyPath(arr, cax.sx, cax.sy)}" fill="none" stroke="${color}" stroke-width="2.2"/>`;
      arr.forEach(([x, y]) => { out += `<circle cx="${cax.sx(x)}" cy="${cax.sy(y)}" r="3" fill="${color}"/>`; });
      return out;
    };
    cs += line('riemann', '#fb7185') + line('trapezoid', '#fbbf24') + line('simpson', '#38bdf8') + line('gauss', '#34d399');
    cs += `<text x="${W - 24}" y="34" fill="#fb7185" font-size="11" font-family="monospace" text-anchor="end">Riemann O(h)</text>`;
    cs += `<text x="${W - 24}" y="50" fill="#fbbf24" font-size="11" font-family="monospace" text-anchor="end">Trapezoid O(h²)</text>`;
    cs += `<text x="${W - 24}" y="66" fill="#38bdf8" font-size="11" font-family="monospace" text-anchor="end">Simpson O(h⁴)</text>`;
    cs += `<text x="${W - 24}" y="82" fill="#34d399" font-size="11" font-family="monospace" text-anchor="end">Gauss–Legendre</text>`;
    $('quadConvSvg').innerHTML = cs;
  }

  // --------------------------------------------------------------------------
  // LAB 3: ODE SOLVERS & STIFF TRAP
  // --------------------------------------------------------------------------
  function loadODEPreset(id) {
    state.odePreset = id;
    const p = E.ODE_PRESETS[id];
    const slider = $('odeH');
    slider.min = p.minH;
    slider.max = p.maxH;
    slider.step = id === 'stiff' ? 0.005 : 0.01;
    slider.value = p.defaultH;
    document.querySelectorAll('.ode-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === id));
    renderODE();
  }

  function renderODE() {
    const h = parseFloat($('odeH').value);
    $('odeHVal').textContent = h.toFixed(3);
    const res = E.solveODE(state.odePreset, h);
    const p = res.preset;
    $('odeEqTitle').textContent = p.eq;
    $('odeNote').textContent = p.note;
    $('odeLimitTag').textContent = p.eulerLimit
      ? `Euler limit: h ≤ ${p.eulerLimit.toFixed(4)}${p.rk4Limit ? ` | RK4: ${p.rk4Limit.toFixed(4)}` : ''}`
      : 'No real-negative decay limit';

    const banner = $('odeBanner');
    if (res.euler.blewUp || (res.eulerAmpFactor !== null && p.lambda < 0 && res.eulerAmpFactor > 1)) {
      banner.className = 'status-banner err';
      $('odeBannerTitle').textContent = 'STABILITY BLOW-UP DETECTED!';
      $('odeBannerDetail').textContent = `Euler amplification |1 + hλ| = ${res.eulerAmpFactor ? res.eulerAmpFactor.toFixed(3) : '∞'} > 1 → oscillating divergence!`;
    } else if (res.euler.maxErr > 0.2) {
      banner.className = 'status-banner warn';
      $('odeBannerTitle').textContent = 'STABLE BUT INACCURATE';
      $('odeBannerDetail').textContent = `Euler max error = ${fmtErr(res.euler.maxErr)} — shrink h or switch to RK4!`;
    } else {
      banner.className = 'status-banner ok';
      $('odeBannerTitle').textContent = 'STABLE REGION';
      $('odeBannerDetail').textContent = p.lambda < 0 ? `|1 + hλ| = ${res.eulerAmpFactor.toFixed(3)} ≤ 1` : 'All explicit solvers tracking cleanly';
    }

    const mk = (lbl, s, cls) => `
      <div class="kpi-card">
        <span class="kpi-label">${lbl}</span>
        <span class="kpi-value ${s.blewUp ? 'err' : cls}">${s.blewUp ? 'BLOW-UP' : fmtErr(s.maxErr)}</span>
        <span class="kpi-sub">final err ${fmtErr(s.finalErr)} &middot; ${s.steps} steps</span>
      </div>`;
    $('odeKpis').innerHTML =
      mk('Forward Euler Max Err', res.euler, 'warn') +
      mk('Midpoint (RK2) Max Err', res.midpoint, 'accent') +
      mk('Classical RK4 Max Err', res.rk4, 'ok') +
      `<div class="kpi-card"><span class="kpi-label">RK4 vs Euler Gain</span><span class="kpi-value ok">${res.rk4.maxErr > 0 ? Math.min(1e9, res.euler.maxErr / res.rk4.maxErr).toFixed(0) + '×' : '∞'}</span><span class="kpi-sub">more accurate at same h</span></div>`;

    // Determine Y bounds from exact curve (so blow-ups visibly shoot off chart rather than flattening exact curve)
    let yMin = Infinity, yMax = -Infinity;
    res.exactCurve.forEach((pt) => { if (pt.y < yMin) yMin = pt.y; if (pt.y > yMax) yMax = pt.y; });
    const span = yMax - yMin || 1;
    yMin -= span * 0.35; yMax += span * 0.35;
    if (p.id === 'stiff') { yMin = -1.2; yMax = 1.6; }

    const W = 960, H = 350, pad = { l: 58, r: 20, t: 18, b: 36 };
    const ax = svgAxes(W, H, pad, p.t0, p.tEnd, yMin, yMax, { xLabel: 'Time t', yLabel: 'y(t)' });
    let s = `<defs><clipPath id="odeClip"><rect x="${pad.l}" y="${pad.t}" width="${ax.pw}" height="${ax.ph}"/></clipPath></defs>` + ax.svg;
    s += `<g clip-path="url(#odeClip)">`;
    s += `<path d="${polyPath(res.exactCurve.map((c) => [c.t, c.y]), ax.sx, ax.sy)}" fill="none" stroke="#f8fafc" stroke-width="2.4" stroke-dasharray="6 4"/>`;
    const drawSol = (sol, color) => {
      const pts = sol.ts.map((t, i) => [t, sol.ys[i]]);
      let hStr = `<path d="${polyPath(pts, ax.sx, ax.sy, yMin - 5, yMax + 5)}" fill="none" stroke="${color}" stroke-width="2.1"/>`;
      if (pts.length <= 60) {
        pts.forEach(([t, y]) => {
          if (Number.isFinite(y) && y > yMin - 2 && y < yMax + 2) {
            hStr += `<circle cx="${ax.sx(t)}" cy="${ax.sy(y)}" r="2.8" fill="${color}"/>`;
          }
        });
      }
      return hStr;
    };
    s += drawSol(res.euler, '#fb7185') + drawSol(res.midpoint, '#fbbf24') + drawSol(res.rk4, '#34d399');
    s += `</g>`;
    $('odePlotSvg').innerHTML = s;
  }

  // --------------------------------------------------------------------------
  // LAB 4: INTERPOLATION, RUNGE & CUBIC SPLINES (interactive drag/click!)
  // --------------------------------------------------------------------------
  let interpCoordHelper = null;
  function renderInterp() {
    const n = parseInt($('interpN').value, 10);
    $('interpNVal').textContent = state.interpCustom ? state.interpCustom.length : n;
    const res = E.analyzeInterp(state.interpPreset, n, state.interpCustom);
    $('interpNote').textContent = res.preset.note;
    $('interpModeTag').textContent = res.isCustom ? `Custom (${res.n} pts)` : `Preset (${res.n} nodes)`;

    const showEq = $('chkEqPoly').checked;
    const showCh = $('chkChPoly').checked;
    const showSp = $('chkSpline').checked;

    $('interpKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Equispaced Max |Err|</span><span class="kpi-value ${res.maxErrEq > 0.3 ? 'err' : 'warn'}">${res.isCustom ? 'custom' : fmtSci(res.maxErrEq, 2)}</span><span class="kpi-sub">Runge blows up at edges</span></div>
      <div class="kpi-card"><span class="kpi-label">Chebyshev Max |Err|</span><span class="kpi-value accent">${res.isCustom ? 'custom' : fmtSci(res.maxErrCh, 2)}</span><span class="kpi-sub">Clustered near ±1</span></div>
      <div class="kpi-card"><span class="kpi-label">Cubic Spline Max |Err|</span><span class="kpi-value ok">${res.isCustom ? 'custom' : fmtSci(res.maxErrSpl, 2)}</span><span class="kpi-sub">Piecewise C² smooth</span></div>
      <div class="kpi-card"><span class="kpi-label">Degree / Mode</span><span class="kpi-value">${res.n - 1}</span><span class="kpi-sub">${res.n} interpolation nodes</span></div>`;

    const W = 960, H = 370, pad = { l: 52, r: 20, t: 18, b: 36 };
    const yMin = -1.35, yMax = 1.65;
    const ax = svgAxes(W, H, pad, -1.05, 1.05, yMin, yMax, { xLabel: 'x', yLabel: 'y' });
    interpCoordHelper = { W, H, pad, xMin: -1.05, xMax: 1.05, yMin, yMax, pw: ax.pw, ph: ax.ph, nodes: res.eqNodes };

    let s = `<defs><clipPath id="intClip"><rect x="${pad.l}" y="${pad.t}" width="${ax.pw}" height="${ax.ph}"/></clipPath></defs>` + ax.svg;
    s += `<g clip-path="url(#intClip)">`;
    if (!res.isCustom) {
      s += `<path d="${polyPath(res.xs.map((x, i) => [x, res.trueY[i]]), ax.sx, ax.sy)}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 4"/>`;
    }
    if (showEq) s += `<path d="${polyPath(res.xs.map((x, i) => [x, res.eqPolyY[i]]), ax.sx, ax.sy, -6, 6)}" fill="none" stroke="#fb7185" stroke-width="2.1"/>`;
    if (showCh && !res.isCustom) s += `<path d="${polyPath(res.xs.map((x, i) => [x, res.chPolyY[i]]), ax.sx, ax.sy, -6, 6)}" fill="none" stroke="#38bdf8" stroke-width="2.1"/>`;
    if (showSp) s += `<path d="${polyPath(res.xs.map((x, i) => [x, res.splY[i]]), ax.sx, ax.sy, -6, 6)}" fill="none" stroke="#34d399" stroke-width="2.4"/>`;

    // Draw draggable equispaced/custom nodes
    res.eqNodes.forEach((pt, idx) => {
      s += `<circle data-idx="${idx}" cx="${ax.sx(pt.x)}" cy="${ax.sy(pt.y)}" r="5.5" fill="#fbbf24" stroke="#0b1120" stroke-width="1.8" style="cursor:ns-resize"/>`;
    });
    // Draw Chebyshev node ticks along bottom
    if (showCh && !res.isCustom) {
      res.chNodes.forEach((pt) => {
        s += `<line x1="${ax.sx(pt.x)}" y1="${H - pad.b - 6}" x2="${ax.sx(pt.x)}" y2="${H - pad.b}" stroke="#38bdf8" stroke-width="2"/>`;
      });
    }
    s += `</g>`;
    $('interpSvg').innerHTML = s;
  }

  function svgToMath(svgEl, evt) {
    const h = interpCoordHelper;
    const rect = svgEl.getBoundingClientRect();
    const px = ((evt.clientX - rect.left) / rect.width) * h.W;
    const py = ((evt.clientY - rect.top) / rect.height) * h.H;
    const x = h.xMin + ((px - h.pad.l) / h.pw) * (h.xMax - h.xMin);
    const y = h.yMax - ((py - h.pad.t) / h.ph) * (h.yMax - h.yMin);
    return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1.3, Math.min(1.5, y)) };
  }

  // --------------------------------------------------------------------------
  // LAB 5: LINEAR SYSTEMS (PA = LU, Cholesky, Jacobi, Gauss-Seidel)
  // --------------------------------------------------------------------------
  function loadLinPreset(id) {
    state.linPreset = id;
    const p = E.LIN_PRESETS[id];
    state.linA = p.A.map((r) => r.slice());
    state.linB = p.b.slice();
    document.querySelectorAll('.lin-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === id));
    buildLinInputs();
    renderLinear();
  }

  function buildLinInputs() {
    const n = state.linA.length;
    const mat = $('linMatA');
    const vec = $('linVecB');
    mat.style.gridTemplateColumns = `repeat(${n}, 62px)`;
    vec.style.gridTemplateColumns = '62px';
    mat.innerHTML = '';
    vec.innerHTML = '';
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const inp = document.createElement('input');
        inp.type = 'number'; inp.step = '0.5'; inp.className = 'mat-cell-in';
        inp.value = state.linA[i][j];
        inp.addEventListener('change', () => { state.linA[i][j] = parseFloat(inp.value) || 0; renderLinear(); });
        mat.appendChild(inp);
      }
      const bi = document.createElement('input');
      bi.type = 'number'; bi.step = '0.5'; bi.className = 'mat-cell-in';
      bi.value = state.linB[i];
      bi.addEventListener('change', () => { state.linB[i] = parseFloat(bi.value) || 0; renderLinear(); });
      vec.appendChild(bi);
    }
  }

  function fmtMatrixHtml(M) {
    const n = M[0].length;
    let h = `<div class="mat-static" style="grid-template-columns:repeat(${n},auto);">`;
    M.forEach((row) => row.forEach((v) => {
      const z = Math.abs(v) < 1e-12;
      h += `<span class="${z ? 'zero' : ''}">${z ? '0' : Number(v.toFixed(3))}</span>`;
    }));
    return h + '</div>';
  }

  function renderLinear() {
    const A = state.linA, b = state.linB;
    const dom = E.isDiagDominant(A);
    const lu = E.solveLU(A, b);
    const chol = E.solveCholesky(A, b);
    const jac = E.jacobiSolve(A, b, 1e-10, 45);
    const gs = E.gaussSeidelSolve(A, b, 1e-10, 45);
    const p = E.LIN_PRESETS[state.linPreset];
    $('linNote').textContent = p ? p.note : '';

    const banner = $('linBanner');
    if (dom) {
      banner.className = 'status-banner ok';
      $('linBannerTitle').textContent = 'STRICTLY DIAGONALLY DOMINANT';
      $('linBannerDetail').textContent = 'Both Jacobi & Gauss–Seidel are guaranteed to converge.';
    } else {
      banner.className = 'status-banner warn';
      $('linBannerTitle').textContent = 'NOT DIAGONALLY DOMINANT';
      $('linBannerDetail').textContent = 'Iterative solvers may diverge — Direct PA = LU stays rock solid!';
    }
    $('linDetTag').textContent = lu.ok ? `det(A) = ${fmtSci(lu.det, 3)}` : 'SINGULAR';
    $('linCholTag').textContent = chol.ok ? 'SPD ✓' : 'Not SPD';
    $('linCholTag').className = 'tag ' + (chol.ok ? 'ok' : 'err');

    const vecStr = (x) => '[' + x.map((v) => Number(v.toFixed(5))).join(', ') + ']';
    $('linSummary').innerHTML = `
      <div><span>PA = LU (Direct)</span><code>${lu.ok ? vecStr(lu.x) : esc(lu.error)}</code></div>
      <div><span>LU Residual</span><code>${lu.ok ? fmtErr(lu.residual) : '—'} (${lu.swaps || 0} swaps)</code></div>
      <div><span>Cholesky (LLᵀ)</span><code>${chol.ok ? vecStr(chol.x) : esc(chol.error)}</code></div>
      <div><span>Jacobi</span><code>${jac.converged ? `${jac.iters} iters · ${fmtErr(jac.residual)}` : esc(jac.error)}</code></div>
      <div><span>Gauss–Seidel</span><code>${gs.converged ? `${gs.iters} iters · ${fmtErr(gs.residual)}` : esc(gs.error)}</code></div>`;

    // Factors display
    if (lu.ok) {
      let fh = `<div class="row-gap" style="gap:14px; align-items:flex-start;">`;
      fh += `<div><div class="small muted mb-8">L (unit lower)</div>${fmtMatrixHtml(lu.L)}</div>`;
      fh += `<div><div class="small muted mb-8">U (upper)</div>${fmtMatrixHtml(lu.U)}</div>`;
      if (chol.ok) fh += `<div><div class="small muted mb-8">Cholesky L</div>${fmtMatrixHtml(chol.L)}</div>`;
      fh += `</div><div class="small muted mt-8">Pivot order P = [${lu.P.join(', ')}]</div>`;
      $('linFactorsBox').innerHTML = fh;
    } else {
      $('linFactorsBox').innerHTML = `<div class="callout err">${esc(lu.error)}</div>`;
    }

    // Residual convergence curve SVG
    const W = 640, H = 280, pad = { l: 58, r: 18, t: 18, b: 36 };
    const maxK = Math.max(jac.residuals.length, gs.residuals.length, 5);
    const ax = svgAxes(W, H, pad, 0, maxK - 1, -12, 3, {
      xTicks: Math.min(8, maxK - 1),
      xFmt: (v) => Math.round(v),
      yFmt: (v) => `1e${Math.round(v)}`,
      xLabel: 'Iteration k',
      yLabel: 'log₁₀(Rel. Residual)'
    });
    let s = ax.svg;
    const drawRes = (arr, color) => {
      if (!arr || !arr.length) return '';
      const pts = arr.map((r, k) => [k, Math.max(-12, Math.min(3, Math.log10(Math.max(1e-12, r))))]);
      let out = `<path d="${polyPath(pts, ax.sx, ax.sy)}" fill="none" stroke="${color}" stroke-width="2.2"/>`;
      pts.forEach(([x, y]) => { out += `<circle cx="${ax.sx(x)}" cy="${ax.sy(y)}" r="2.6" fill="${color}"/>`; });
      return out;
    };
    s += drawRes(jac.residuals, '#fbbf24') + drawRes(gs.residuals, '#34d399');
    s += `<text x="${W - 24}" y="34" fill="#fbbf24" font-size="11" font-family="monospace" text-anchor="end">Jacobi</text>`;
    s += `<text x="${W - 24}" y="50" fill="#34d399" font-size="11" font-family="monospace" text-anchor="end">Gauss–Seidel</text>`;
    $('linConvSvg').innerHTML = s;
  }

  // --------------------------------------------------------------------------
  // LAB 6: CONDITION NUMBER, CATASTROPHIC CANCELLATION & KAHAN
  // --------------------------------------------------------------------------
  function loadCondPreset(id) {
    state.condPreset = id;
    const p = E.COND_PRESETS[id];
    $('cA').value = p.a; $('cB').value = p.b; $('cC').value = p.c; $('cD').value = Number(p.d.toFixed(7));
    $('cB1').value = p.b1; $('cB2').value = p.b2;
    $('cDb1').value = p.db1; $('cDb2').value = p.db2;
    document.querySelectorAll('.cond-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === id));
    renderCond();
  }

  function renderCond() {
    const a = parseFloat($('cA').value) || 0, b = parseFloat($('cB').value) || 0;
    const c = parseFloat($('cC').value) || 0, d = parseFloat($('cD').value) || 0;
    const b1 = parseFloat($('cB1').value) || 0, b2 = parseFloat($('cB2').value) || 0;
    const db1 = parseFloat($('cDb1').value) || 0, db2 = parseFloat($('cDb2').value) || 0;
    const res = E.analyzeCond2x2(a, b, c, d, b1, b2, db1, db2);
    if (res.singular) {
      $('condKappaTag').textContent = 'κ(A) = ∞ (SINGULAR)';
      $('condStatsBox').innerHTML = `<div class="callout err">Matrix is singular (det = 0).</div>`;
    } else {
      $('condKappaTag').textContent = `κ₂(A) = ${fmtSci(res.kappa2, 2)}`;
      $('condKappaTag').className = 'tag ' + (res.kappa2 > 500 ? 'err' : res.kappa2 > 20 ? 'warn' : 'ok');
      $('condStatsBox').innerHTML = `
        <div><span>det(A) / κ∞(A)</span><code>${fmtSci(res.det, 3)} / ${fmtSci(res.kappaInf, 2)}</code></div>
        <div><span>Exact x</span><code>[${res.x.map((v) => v.toFixed(4)).join(', ')}]</code></div>
        <div><span>Perturbed x̂</span><code>[${res.xPert.map((v) => v.toFixed(4)).join(', ')}]</code></div>
        <div><span>Input Noise ‖δb‖/‖b‖</span><code>${(res.relB * 100).toFixed(4)}%</code></div>
        <div><span>Output Error ‖δx‖/‖x‖</span><code class="${res.relX > 0.05 ? 'text-err' : 'text-ok'}">${(res.relX * 100).toFixed(3)}% (${res.amplification.toFixed(1)}× amp!)</code></div>
        <div><span>Digits Lost ≈ log₁₀(κ)</span><code>~${res.digitsLost.toFixed(2)} digits</code></div>`;
    }

    // Cancellation table: sqrt(x+1) - sqrt(x)
    const sqRows = E.cancellationSqrt();
    let tbl = `<table class="mono-table"><thead><tr><th>x</th><th class="num">Naive √(x+1)−√x</th><th class="num">Stable 1/(√+√)</th><th class="num">Rel. Err</th></tr></thead><tbody>`;
    sqRows.forEach((r) => {
      const cls = r.relErr > 1e-2 ? 'text-err' : r.relErr > 1e-6 ? 'text-warn' : 'text-ok';
      tbl += `<tr><td>10<sup>${r.exp}</sup></td><td class="num">${fmtErr(r.naive)}</td><td class="num">${fmtErr(r.stable)}</td><td class="num ${cls}">${r.relErr === 0 ? '0' : (r.relErr * 100).toFixed(r.relErr > 0.01 ? 1 : 5) + '%'}</td></tr>`;
    });
    $('condSqrtWrap').innerHTML = tbl + '</tbody></table>';

    // Kahan + Quadratic + Harmonic
    const qd = E.cancellationQuadratic(1e7, 1);
    const hm = E.harmonicSumCompare(200000);
    const kh = E.kahanSumDemo(1e8, 10000, 1e-3);
    $('condStableWrap').innerHTML = `
      <div class="callout ${kh.errKahan < kh.errNaive ? 'ok' : ''} mb-12">
        <strong>Kahan Summation (1e8 + 10,000 × 1e-3 = 100,000,010)</strong>
        <div class="kv-list mt-8">
          <div><span>Naive Float64 Err</span><code class="text-err">${fmtErr(kh.errNaive)}</code></div>
          <div><span>Kahan Compensated Err</span><code class="text-ok">${fmtErr(kh.errKahan)}</code></div>
        </div>
      </div>
      <div class="callout mb-12">
        <strong>Citardauq Quadratic (x² − 2·10⁷x + 1 = 0, small root)</strong>
        <div class="kv-list mt-8">
          <div><span>Naive b − √(b²−c)</span><code class="text-err">${fmtErr(qd.naiveSmall)} (rel err ${(qd.relErrNaive * 100).toFixed(2)}%)</code></div>
          <div><span>Stable c / (b + √(b²−c))</span><code class="text-ok">${fmtErr(qd.stableSmall)}</code></div>
        </div>
      </div>
      <div class="callout">
        <strong>Harmonic Sum Σ 1/k (N = 200,000 in float32 vs float64)</strong>
        <div class="kv-list mt-8">
          <div><span>Forward (1 → N) Err</span><code class="text-err">${fmtErr(hm.errFwd)}</code></div>
          <div><span>Backward (N → 1) Err</span><code class="text-ok">${fmtErr(hm.errBwd)}</code></div>
        </div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // LAB 7: SPARSE MATRIX FORMATS
  // --------------------------------------------------------------------------
  function loadSparsePreset(id) {
    state.spPreset = id;
    const p = E.SPARSE_PRESETS[id];
    state.spM = p.M.map((r) => r.slice());
    state.spX = p.x.slice();
    document.querySelectorAll('.sp-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === id));
    renderSparse();
  }

  function renderArr(label, arr, cls = '') {
    return `<div class="mb-8"><span class="small muted mono">${label} [${arr.length}]:</span><div class="arr-strip">${arr.map((v) => `<span class="arr-box ${cls}">${v}</span>`).join('') || '<span class="muted small">empty</span>'}</div></div>`;
  }

  function renderSparse() {
    const M = state.spM, x = state.spX;
    const coo = E.denseToCOO(M);
    const csr = E.denseToCSR(M);
    const csc = E.denseToCSC(M);
    const mem = E.sparseMemoryStats(M);
    const yDense = E.spmvDense(M, x);
    const yCoo = E.spmvCOO(coo, x, M.length);
    const csrRes = E.spmvCSR(csr, x);
    const match = yDense.every((v, i) => v === csrRes.y[i] && v === yCoo[i]);

    $('spDensityTag').textContent = `${mem.nnz}/${mem.total} (${(mem.density * 100).toFixed(1)}%)`;
    $('spMatchTag').textContent = match ? 'EXACT MATCH' : 'MISMATCH';
    $('spMatchTag').className = 'tag ' + (match ? 'ok' : 'err');

    $('spKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Non-Zeros (nnz)</span><span class="kpi-value accent">${mem.nnz} / ${mem.total}</span><span class="kpi-sub">${(mem.density * 100).toFixed(1)}% density</span></div>
      <div class="kpi-card"><span class="kpi-label">Dense (6×6 float64)</span><span class="kpi-value">${mem.denseBytes} B</span><span class="kpi-sub">36 × 8 bytes</span></div>
      <div class="kpi-card"><span class="kpi-label">CSR Storage</span><span class="kpi-value ${mem.csrSavingsPct > 0 ? 'ok' : 'warn'}">${mem.csrBytes} B</span><span class="kpi-sub">${mem.csrSavingsPct.toFixed(1)}% savings</span></div>
      <div class="kpi-card"><span class="kpi-label">At 10,000×10,000</span><span class="kpi-value ok">${mem.bigCsrMB.toFixed(0)} MB</span><span class="kpi-sub">vs ${mem.bigDenseMB.toFixed(0)} MB dense (${mem.bigSavingsPct.toFixed(1)}%)</span></div>`;

    // Interactive 6x6 grid
    const grid = $('spGrid');
    grid.innerHTML = '';
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const v = M[r][c];
        const cell = document.createElement('button');
        cell.className = 'sp-cell' + (v > 0 ? ' nz' : v < 0 ? ' nz-neg' : '');
        cell.textContent = v;
        cell.title = `A[${r}][${c}] = ${v} (click to toggle)`;
        cell.addEventListener('click', () => {
          M[r][c] = v === 0 ? ((r + c) % 5) + 1 : v > 0 ? -v : 0;
          renderSparse();
        });
        grid.appendChild(cell);
      }
    }

    // Editable x vector
    const vx = $('spVecX');
    vx.innerHTML = '';
    x.forEach((xv, i) => {
      const inp = document.createElement('input');
      inp.type = 'number'; inp.style.width = '48px'; inp.style.padding = '3px 4px'; inp.style.fontFamily = 'var(--font-mono)'; inp.style.textAlign = 'center';
      inp.value = xv;
      inp.addEventListener('change', () => { state.spX[i] = parseFloat(inp.value) || 0; renderSparse(); });
      vx.appendChild(inp);
    });

    $('spArraysBox').innerHTML =
      renderArr('values', csr.values, 'hi') +
      renderArr('colIdx', csr.colIdx, 'idx') +
      renderArr('rowPtr', csr.rowPtr, 'ptr');

    $('spCooCscBox').innerHTML = `
      <div class="grid-2">
        <div><strong class="small">COO (Coordinate Triples)</strong>${renderArr('rows', coo.rows, 'ptr')}${renderArr('cols', coo.cols, 'idx')}${renderArr('values', coo.values, 'hi')}</div>
        <div><strong class="small">CSC (Compressed Sparse Column)</strong>${renderArr('values', csc.values, 'hi')}${renderArr('rowIdx', csc.rowIdx, 'idx')}${renderArr('colPtr', csc.colPtr, 'ptr')}</div>
      </div>`;

    $('spTraceBox').textContent =
      `y = Ax (via CSR rowPtr slicing):\n` +
      csrRes.trace.map((tr) => `row ${tr.row} [k=${tr.start}..${tr.end - 1}]: ${tr.terms.length ? tr.terms.join(' + ') : '0'} = ${tr.value}`).join('\n') +
      `\n\nDense y : [${yDense.join(', ')}]\nCOO   y : [${yCoo.join(', ')}]\nCSR   y : [${csrRes.y.join(', ')}]`;
  }

  // --------------------------------------------------------------------------
  // LAB 8: FINITE DIFFERENCE U-CURVE
  // --------------------------------------------------------------------------
  function loadFDPreset(id) {
    state.fdPreset = id;
    $('fdX').value = E.FD_PRESETS[id].x;
    document.querySelectorAll('.fd-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === id));
    renderFD();
  }

  function renderFD() {
    const x = parseFloat($('fdX').value);
    const res = E.computeFiniteDiffCurve(state.fdPreset, x);
    const p = res.preset;
    $('fdTitle').textContent = `f(x) = ${p.expr} at x = ${res.x}`;
    $('fdExactTag').textContent = `Exact f′(x) = ${fmtFix(res.exact, 10)}`;
    $('fdNote').textContent = p.note;

    $('fdKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Forward Best Err</span><span class="kpi-value err">${fmtErr(res.bestFwd.errFwd)}</span><span class="kpi-sub">at h = 10⁻${res.bestFwd.k} (opt √ε ≈ 1.5e-8)</span></div>
      <div class="kpi-card"><span class="kpi-label">Central Best Err</span><span class="kpi-value warn">${fmtErr(res.bestCen.errCen)}</span><span class="kpi-sub">at h = 10⁻${res.bestCen.k} (opt ∛ε ≈ 6.1e-6)</span></div>
      <div class="kpi-card"><span class="kpi-label">Complex-Step Best Err</span><span class="kpi-value ok">${fmtErr(res.bestCpx.errCpx)}</span><span class="kpi-sub">at h = 10⁻${res.bestCpx.k} (NO cancellation!)</span></div>
      <div class="kpi-card"><span class="kpi-label">Machine Epsilon ε</span><span class="kpi-value accent">2.22e-16</span><span class="kpi-sub">IEEE-754 float64 limit</span></div>`;

    const W = 960, H = 350, pad = { l: 62, r: 22, t: 18, b: 38 };
    const ax = svgAxes(W, H, pad, -16, -1, -17, 1, {
      xTicks: 15,
      xFmt: (v) => `1e${Math.round(v)}`,
      yFmt: (v) => `1e${Math.round(v)}`,
      xLabel: 'Step size h (log₁₀ scale — smaller to the left)',
      yLabel: '|f′(x) approx − exact| (log₁₀)'
    });
    let s = ax.svg;
    // Theoretical optimal h vertical markers
    const mxFwd = ax.sx(Math.log10(res.optHForward));
    const mxCen = ax.sx(Math.log10(res.optHCentral));
    s += `<line x1="${mxFwd}" y1="${pad.t}" x2="${mxFwd}" y2="${H - pad.b}" stroke="#fb7185" stroke-opacity="0.4" stroke-dasharray="4 3"/>`;
    s += `<text x="${mxFwd + 4}" y="${pad.t + 14}" fill="#fb7185" font-size="10" font-family="monospace">√ε ≈ 1.5e-8</text>`;
    s += `<line x1="${mxCen}" y1="${pad.t}" x2="${mxCen}" y2="${H - pad.b}" stroke="#fbbf24" stroke-opacity="0.4" stroke-dasharray="4 3"/>`;
    s += `<text x="${mxCen + 4}" y="${pad.t + 28}" fill="#fbbf24" font-size="10" font-family="monospace">∛ε ≈ 6.1e-6</text>`;

    const draw = (key, color) => {
      const pts = res.points.map((pt) => [-pt.k, Math.max(-17, Math.min(1, Math.log10(Math.max(1e-17, pt[key]))))]);
      let out = `<path d="${polyPath(pts, ax.sx, ax.sy)}" fill="none" stroke="${color}" stroke-width="2.3"/>`;
      pts.forEach(([lx, ly]) => { out += `<circle cx="${ax.sx(lx)}" cy="${ax.sy(ly)}" r="3.2" fill="${color}"/>`; });
      return out;
    };
    s += draw('errFwd', '#fb7185') + draw('errCen', '#fbbf24') + draw('errCpx', '#34d399');
    $('fdPlotSvg').innerHTML = s;

    let tbl = `<table class="mono-table"><thead><tr><th>h</th><th class="num">Forward Err</th><th class="num">Central Err</th><th class="num">Complex-Step Err</th></tr></thead><tbody>`;
    res.points.forEach((pt) => {
      tbl += `<tr><td>10<sup>−${pt.k}</sup></td><td class="num">${fmtErr(pt.errFwd)}</td><td class="num">${fmtErr(pt.errCen)}</td><td class="num text-ok">${fmtErr(pt.errCpx)}</td></tr>`;
    });
    $('fdTableWrap').innerHTML = tbl + '</tbody></table>';
  }

  // --------------------------------------------------------------------------
  // MODALS: Tutorial (18), Reference, Command Palette
  // --------------------------------------------------------------------------
  function renderTutorial() {
    const lesson = TUT[state.tutIdx] || TUT[0];
    $('tutProgress').textContent = `${state.tutIdx + 1} / ${TUT.length}`;
    const pct = Math.round((state.tutDone.size / TUT.length) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${pct}% (${state.tutDone.size}/${TUT.length})`;

    const sb = $('tutSidebar');
    sb.innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === state.tutIdx ? 'active' : ''}" data-i="${i}">
        <span class="tut-nav-title">${esc(l.title)}${state.tutDone.has(l.id) ? '<span class="tut-done-dot">●</span>' : ''}</span>
        <span class="tut-nav-badge">${l.level} · ${l.est}</span>
      </button>`).join('');
    sb.querySelectorAll('.tut-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => { state.tutIdx = parseInt(btn.dataset.i, 10); renderTutorial(); });
    });

    const isDone = state.tutDone.has(lesson.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8"><span class="tag">${lesson.level}</span><span class="tag indigo">${lesson.est}</span></div>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.body}
      <div class="tut-done-bar">
        <label class="tut-check-lbl"><input type="checkbox" id="tutDoneChk" ${isDone ? 'checked' : ''} /> Mark lesson complete</label>
        <button class="btn btn-accent btn-sm" id="tutOpenLabBtn">${esc(lesson.labLabel)} &rarr;</button>
      </div>`;
    $('tutDoneChk').addEventListener('change', (e) => {
      if (e.target.checked) state.tutDone.add(lesson.id); else state.tutDone.delete(lesson.id);
      saveTutDone();
      renderTutorial();
    });
    $('tutOpenLabBtn').addEventListener('click', () => {
      $('tutModal').classList.add('hidden');
      switchView(lesson.labView);
      toast(`Opened ${lesson.labLabel}`, 'ok');
    });
    $('btnTutPrev').disabled = state.tutIdx === 0;
    $('btnTutNext').disabled = state.tutIdx === TUT.length - 1;
  }

  function renderRef() {
    const cats = ['All', ...new Set(REF.map((r) => r.cat))];
    const catWrap = $('refCats');
    catWrap.innerHTML = cats.map((c) => `<button class="btn btn-xs btn-seg ${state.refCat === c ? 'active' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
    catWrap.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => { state.refCat = btn.dataset.c; renderRef(); });
    });
    const q = $('refSearch').value.trim().toLowerCase();
    const list = REF.filter((r) =>
      (state.refCat === 'All' || r.cat === state.refCat) &&
      (!q || (r.title + ' ' + r.cat + ' ' + r.code + ' ' + r.notes).toLowerCase().includes(q))
    );
    $('refBody').innerHTML = list.map((r) => `
      <div class="card">
        <div class="card-head"><span>${esc(r.title)}</span><span class="tag">${esc(r.cat)}</span></div>
        <div class="card-body">
          <pre class="code-block mt-0">${esc(r.code)}</pre>
          <div class="small muted">${esc(r.notes)}</div>
        </div>
      </div>`).join('') || `<div class="muted small">No matching reference cards.</div>`;
  }

  function buildPaletteItems() {
    const items = [
      ...document.querySelectorAll('.nav-item')
    ].map((el) => ({
      cat: 'LAB',
      label: el.querySelector('.nav-label').textContent,
      run: () => switchView(el.dataset.view)
    }));
    TUT.forEach((l, i) => items.push({
      cat: 'LESSON',
      label: l.title,
      run: () => { state.tutIdx = i; $('tutModal').classList.remove('hidden'); renderTutorial(); }
    }));
    REF.forEach((r) => items.push({
      cat: 'REF',
      label: r.title,
      run: () => { $('refSearch').value = r.title.split(' ')[0]; state.refCat = 'All'; $('refModal').classList.remove('hidden'); renderRef(); }
    }));
    return items;
  }

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const all = buildPaletteItems();
    state.palItems = all.filter((it) => !q || (it.label + ' ' + it.cat).toLowerCase().includes(q)).slice(0, 30);
    if (state.palIdx >= state.palItems.length) state.palIdx = 0;
    const list = $('palList');
    list.innerHTML = state.palItems.map((it, i) => `
      <button class="pal-item ${i === state.palIdx ? 'active' : ''}" data-i="${i}">
        <span>${esc(it.label)}</span><span class="pal-cat">${it.cat}</span>
      </button>`).join('');
    list.querySelectorAll('.pal-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.i, 10);
        $('palModal').classList.add('hidden');
        state.palItems[idx].run();
      });
    });
  }

  // --------------------------------------------------------------------------
  // Bind Events
  // --------------------------------------------------------------------------
  function bindEvents() {
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    document.querySelectorAll('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));

    // Lab 1
    document.querySelectorAll('.root-preset').forEach((b) => b.addEventListener('click', () => loadRootPreset(b.dataset.preset)));
    ['rootA', 'rootB', 'rootX0', 'rootX1', 'rootTol'].forEach((id) => $(id).addEventListener('change', renderRoots));
    $('rootStepSlider').addEventListener('input', (e) => { state.rootInspectStep = parseInt(e.target.value, 10); renderRoots(); });
    document.querySelectorAll('.root-tbl-tab').forEach((b) => b.addEventListener('click', () => {
      state.rootTableMethod = b.dataset.method;
      document.querySelectorAll('.root-tbl-tab').forEach((t) => t.classList.toggle('active', t === b));
      renderRootTable();
    }));

    // Lab 2
    document.querySelectorAll('.quad-preset').forEach((b) => b.addEventListener('click', () => {
      state.quadPreset = b.dataset.preset;
      document.querySelectorAll('.quad-preset').forEach((x) => x.classList.toggle('active', x === b));
      renderQuad();
    }));
    $('quadN').addEventListener('input', renderQuad);
    document.querySelectorAll('.quad-vis').forEach((b) => b.addEventListener('click', () => {
      state.quadVis = b.dataset.vis;
      document.querySelectorAll('.quad-vis').forEach((x) => x.classList.toggle('active', x === b));
      renderQuad();
    }));

    // Lab 3
    document.querySelectorAll('.ode-preset').forEach((b) => b.addEventListener('click', () => loadODEPreset(b.dataset.preset)));
    $('odeH').addEventListener('input', renderODE);

    // Lab 4
    document.querySelectorAll('.interp-preset').forEach((b) => b.addEventListener('click', () => {
      state.interpPreset = b.dataset.preset;
      state.interpCustom = null;
      document.querySelectorAll('.interp-preset').forEach((x) => x.classList.toggle('active', x === b));
      renderInterp();
    }));
    $('interpResetBtn').addEventListener('click', () => { state.interpCustom = null; renderInterp(); toast('Reset to preset nodes', 'ok'); });
    $('interpN').addEventListener('input', () => { state.interpCustom = null; renderInterp(); });
    ['chkEqPoly', 'chkChPoly', 'chkSpline'].forEach((id) => $(id).addEventListener('change', renderInterp));

    const interpSvg = $('interpSvg');
    interpSvg.addEventListener('pointerdown', (e) => {
      const idxAttr = e.target.getAttribute && e.target.getAttribute('data-idx');
      if (idxAttr !== null && idxAttr !== undefined && idxAttr !== '') {
        if (!state.interpCustom) state.interpCustom = interpCoordHelper.nodes.map((pt) => ({ ...pt }));
        state.interpDragIdx = parseInt(idxAttr, 10);
        interpSvg.setPointerCapture(e.pointerId);
      } else if (interpCoordHelper) {
        const pt = svgToMath(interpSvg, e);
        if (!state.interpCustom) state.interpCustom = interpCoordHelper.nodes.map((n) => ({ ...n }));
        if (state.interpCustom.length < 18) {
          state.interpCustom.push(pt);
          renderInterp();
        }
      }
    });
    interpSvg.addEventListener('pointermove', (e) => {
      if (state.interpDragIdx < 0 || !state.interpCustom) return;
      const pt = svgToMath(interpSvg, e);
      state.interpCustom[state.interpDragIdx].y = pt.y;
      renderInterp();
    });
    interpSvg.addEventListener('pointerup', () => { state.interpDragIdx = -1; });

    // Lab 5
    document.querySelectorAll('.lin-preset').forEach((b) => b.addEventListener('click', () => loadLinPreset(b.dataset.preset)));
    $('btnLinSolve').addEventListener('click', () => { renderLinear(); toast('Solved & updated residuals', 'ok'); });

    // Lab 6
    document.querySelectorAll('.cond-preset').forEach((b) => b.addEventListener('click', () => loadCondPreset(b.dataset.preset)));
    ['cA', 'cB', 'cC', 'cD', 'cB1', 'cB2', 'cDb1', 'cDb2'].forEach((id) => $(id).addEventListener('input', renderCond));

    // Lab 7
    document.querySelectorAll('.sp-preset').forEach((b) => b.addEventListener('click', () => loadSparsePreset(b.dataset.preset)));
    $('spClearBtn').addEventListener('click', () => {
      state.spM = Array.from({ length: 6 }, () => new Array(6).fill(0));
      renderSparse();
    });

    // Lab 8
    document.querySelectorAll('.fd-preset').forEach((b) => b.addEventListener('click', () => loadFDPreset(b.dataset.preset)));
    $('fdX').addEventListener('input', renderFD);

    // Modals
    $('btnTutorial').addEventListener('click', () => { $('tutModal').classList.remove('hidden'); renderTutorial(); });
    $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
    $('btnTutPrev').addEventListener('click', () => { if (state.tutIdx > 0) { state.tutIdx--; renderTutorial(); } });
    $('btnTutNext').addEventListener('click', () => { if (state.tutIdx < TUT.length - 1) { state.tutIdx++; renderTutorial(); } });
    $('btnResetTut').addEventListener('click', () => { state.tutDone.clear(); saveTutDone(); renderTutorial(); toast('Tutorial progress reset', 'warn'); });

    $('btnRef').addEventListener('click', () => {
      $('refModal').classList.remove('hidden');
      renderRef();
      $('refSearch').focus({ preventScroll: true });
    });
    $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
    $('refSearch').addEventListener('input', renderRef);

    $('btnPalette').addEventListener('click', () => {
      $('palModal').classList.remove('hidden');
      $('palInput').value = '';
      state.palIdx = 0;
      renderPalette();
      $('palInput').focus({ preventScroll: true });
    });
    $('palInput').addEventListener('input', () => { state.palIdx = 0; renderPalette(); });
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); state.palIdx = Math.min(state.palItems.length - 1, state.palIdx + 1); renderPalette(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); state.palIdx = Math.max(0, state.palIdx - 1); renderPalette(); }
      else if (e.key === 'Enter' && state.palItems[state.palIdx]) {
        $('palModal').classList.add('hidden');
        state.palItems[state.palIdx].run();
      }
    });

    // Backdrop clicks
    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => { if (e.target.id === id) $(id).classList.add('hidden'); });
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('palModal').classList.remove('hidden');
        $('palInput').value = '';
        state.palIdx = 0;
        renderPalette();
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (e.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
        return;
      }
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === '?') {
        e.preventDefault();
        $('refModal').classList.remove('hidden');
        renderRef();
        $('refSearch').focus({ preventScroll: true });
      } else if (e.key >= '1' && e.key <= '8') {
        switchView(VIEWS[parseInt(e.key, 10) - 1]);
      }
    });
  }

  // Init
  buildLinInputs();
  bindEvents();
  renderRoots();
})();
