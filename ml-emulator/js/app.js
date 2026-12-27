/* ============================================================================
   AI & ML Studio — Interactive UI & Visualization Controller
   Depends only on window.MLEngines, window.ML_REFERENCE, window.ML_TUTORIAL.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.MLEngines;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, d = 3) => Number.isFinite(v) ? v.toFixed(d) : 'NaN';

  const LAB_IDS = ['gd', 'reg', 'nn', 'cls', 'metrics', 'poly', 'emb', 'attn', 'scale'];
  const LAB_META = {
    gd: 'Gradient Descent & Loss Landscapes',
    reg: 'Linear & Logistic Regression',
    nn: 'Neural Network Backprop Playground',
    cls: 'KNN, K-Means & Decision Tree',
    metrics: 'Evaluation Metrics & ROC/AUC',
    poly: 'Bias–Variance & Regularization',
    emb: 'Tokenization, Embeddings & Cosine',
    attn: 'Transformer Self-Attention Explorer',
    scale: 'LLM Scaling & Algorithm Advisor'
  };

  let activeView = 'gd';

  function toast(msg, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    $('toastWrap').appendChild(el);
    setTimeout(() => { el.remove(); }, 2400);
  }

  function canvasCoords(canvas, ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / Math.max(1, rect.width)),
      y: (ev.clientY - rect.top) * (canvas.height / Math.max(1, rect.height))
    };
  }

  /* ==========================================================================
     NAVIGATION & GLOBAL SHORTCUTS
     ========================================================================== */
  function stopAllAnimations() {
    gdStop();
    regStop();
    nnStop();
  }

  function switchView(view) {
    if (!LAB_IDS.includes(view)) return;
    stopAllAnimations();
    activeView = view;
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.view').forEach(v => {
      v.classList.toggle('active', v.id === `view-${view}`);
    });
    if (view === 'gd') renderGD();
    if (view === 'reg') renderReg();
    if (view === 'nn') renderNN();
    if (view === 'cls') renderCls();
    if (view === 'metrics') renderMetrics();
    if (view === 'poly') renderPoly();
    if (view === 'emb') renderEmb();
    if (view === 'attn') renderAttn();
    if (view === 'scale') renderScale();
  }

  /* ==========================================================================
     LAB 1: GRADIENT DESCENT & LOSS LANDSCAPES
     ========================================================================== */
  const GD_COLORS = { sgd: '#fb7185', momentum: '#fbbf24', rmsprop: '#c084fc', adam: '#34d399' };
  let gdRunner = null;
  let gdTimer = null;
  let gdBgCache = { fnId: null, img: null };

  function gdInit(fnId, keepLr) {
    gdStop();
    const fn = E.GD_FUNCTIONS[fnId || $('gdFunc').value] || E.GD_FUNCTIONS.bowl2d;
    if (!keepLr) {
      $('gdLr').value = fn.defaultLr;
    }
    const lr = Number($('gdLr').value);
    $('gdLrVal').textContent = lr.toFixed(3);
    gdRunner = E.createGDRunner(fn.id, lr);
    renderGD();
  }

  function gdStop() {
    if (gdTimer) { clearInterval(gdTimer); gdTimer = null; }
    $('gdPlay').innerHTML = '&#9654; Play';
  }

  function gdTogglePlay() {
    if (gdTimer) { gdStop(); return; }
    $('gdPlay').innerHTML = '&#10074;&#10074; Pause';
    gdTimer = setInterval(() => {
      gdRunner.step();
      renderGD();
      if (gdRunner.runners.adam.t >= 200) gdStop();
    }, 65);
  }

  function gdRenderContourBg(ctx, fn, w, h) {
    if (gdBgCache.fnId === fn.id && gdBgCache.img) {
      ctx.putImageData(gdBgCache.img, 0, 0);
      return;
    }
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const [x0, x1] = fn.xRange;
    const [y0, y1] = fn.yRange;
    let maxL = 0;
    const vals = new Float32Array(w * h);
    for (let py = 0; py < h; py++) {
      const y = y1 - (py / (h - 1)) * (y1 - y0);
      for (let px = 0; px < w; px++) {
        const x = x0 + (px / (w - 1)) * (x1 - x0);
        const lv = Math.log1p(Math.max(0, fn.f(x, y)));
        vals[py * w + px] = lv;
        if (lv > maxL) maxL = lv;
      }
    }
    for (let i = 0; i < w * h; i++) {
      const t = E.clamp(vals[i] / (maxL || 1), 0, 1);
      // Crisp contour lines + dark indigo/cyan heatmap
      const ring = Math.abs((vals[i] * 3.2) % 1 - 0.5) < 0.035 ? 24 : 0;
      data[i * 4] = E.clamp(8 + t * 44 + ring, 0, 255);
      data[i * 4 + 1] = E.clamp(14 + (1 - t) * 58 + t * 18 + ring, 0, 255);
      data[i * 4 + 2] = E.clamp(28 + (1 - t) * 92 + t * 30 + ring, 0, 255);
      data[i * 4 + 3] = 255;
    }
    gdBgCache = { fnId: fn.id, img };
    ctx.putImageData(img, 0, 0);
  }

  function renderGD() {
    if (!gdRunner) return;
    const fn = gdRunner.fn;
    const r = gdRunner.runners;
    $('gdTitle').textContent = fn.name;
    $('gdFormulaTag').textContent = fn.gradFormula;
    $('gdNote').textContent = fn.note;
    $('gdStepBadge').textContent = `Step ${r.adam.t}`;

    const canvas = $('gdCanvas');
    const svg1d = $('gdSvg1d');
    if (fn.dim === 2) {
      canvas.parentElement.classList.remove('hidden');
      svg1d.classList.add('hidden');
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      gdRenderContourBg(ctx, fn, w, h);
      const [x0, x1] = fn.xRange, [y0, y1] = fn.yRange;
      const toX = (x) => ((x - x0) / (x1 - x0)) * w;
      const toY = (y) => ((y1 - y) / (y1 - y0)) * h;

      // Grid axes
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1;
      if (x0 < 0 && x1 > 0) { ctx.beginPath(); ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), h); ctx.stroke(); }
      if (y0 < 0 && y1 > 0) { ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(w, toY(0)); ctx.stroke(); }

      // Optimum star
      const ox = toX(fn.optimal[0]), oy = toY(fn.optimal[1]);
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ox, oy, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 11px monospace';
      ctx.fillText(`min (${fn.optimal[0]},${fn.optimal[1]})`, ox + 10, oy - 6);

      // Trajectories
      Object.keys(GD_COLORS).forEach(k => {
        const opt = r[k];
        ctx.strokeStyle = GD_COLORS[k];
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        opt.history.forEach((pt, idx) => {
          const px = toX(pt.pos[0]), py = toY(pt.pos[1]);
          if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();
        const cur = opt.pos;
        ctx.fillStyle = GD_COLORS[k];
        ctx.beginPath(); ctx.arc(toX(cur[0]), toY(cur[1]), 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#070a0f'; ctx.lineWidth = 1.5; ctx.stroke();
      });
    } else {
      canvas.parentElement.classList.add('hidden');
      svg1d.classList.remove('hidden');
      const W = 600, H = 390, pad = 42;
      const [x0, x1] = fn.xRange;
      const samples = [];
      let yMin = Infinity, yMax = -Infinity;
      for (let i = 0; i <= 160; i++) {
        const x = x0 + (i / 160) * (x1 - x0);
        const y = fn.f(x);
        samples.push([x, y]);
        if (y < yMin) yMin = y;
        if (y > yMax) yMax = y;
      }
      yMax = Math.min(yMax, 30);
      const yPad = (yMax - yMin) * 0.12 || 1;
      yMin -= yPad; yMax += yPad;
      const sx = (x) => pad + ((x - x0) / (x1 - x0)) * (W - pad * 2);
      const sy = (y) => H - pad - ((E.clamp(y, yMin, yMax) - yMin) / (yMax - yMin)) * (H - pad * 2);
      const path = samples.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(' ');
      let out = `<line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="#334155"/>`;
      out += `<line x1="${sx(0)}" y1="${pad}" x2="${sx(0)}" y2="${H - pad}" stroke="#1e293b" stroke-dasharray="4 4"/>`;
      out += `<path d="${path}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`;
      out += `<circle cx="${sx(fn.optimal[0])}" cy="${sy(fn.f(fn.optimal[0]))}" r="5" fill="#fde68a"/><text x="${sx(fn.optimal[0]) + 8}" y="${sy(fn.f(fn.optimal[0])) - 6}" fill="#fde68a" font-size="11" font-family="monospace">global min</text>`;
      Object.keys(GD_COLORS).forEach((k, idx) => {
        const opt = r[k];
        const pts = opt.history.slice(-20);
        const trail = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.pos[0]).toFixed(1)},${sy(p.loss).toFixed(1)}`).join(' ');
        out += `<path d="${trail}" fill="none" stroke="${GD_COLORS[k]}" stroke-width="1.6" stroke-opacity="0.7"/>`;
        const cx = sx(E.clamp(opt.pos[0], x0, x1));
        const cy = sy(opt.loss) - idx * 1.5;
        out += `<circle cx="${cx}" cy="${cy}" r="5.5" fill="${GD_COLORS[k]}" stroke="#070a0f" stroke-width="1.5"/>`;
      });
      out += `<text x="${W / 2}" y="${H - 12}" fill="#94a3b8" font-size="11" text-anchor="middle" font-family="monospace">x</text>`;
      svg1d.innerHTML = out;
    }

    // Telemetry Table
    let tbl = '<thead><tr><th>Optimizer</th><th class="num">Position</th><th class="num">Loss</th><th class="num">Status</th></tr></thead><tbody>';
    Object.keys(GD_COLORS).forEach(k => {
      const o = r[k];
      const posTxt = o.pos.map(v => fmt(v, 2)).join(', ');
      const status = o.diverged ? '<span class="text-err">DIVERGED!</span>' : o.loss < 0.01 ? '<span class="text-ok">converged</span>' : '<span class="muted">stepping</span>';
      tbl += `<tr><td><span class="leg-dot" style="background:${GD_COLORS[k]}"></span>${k.toUpperCase()}</td><td class="num">(${posTxt})</td><td class="num">${o.diverged ? '∞' : fmt(o.loss, 4)}</td><td class="num">${status}</td></tr>`;
    });
    $('gdTable').innerHTML = tbl + '</tbody>';

    // Log Loss SVG
    const svg = $('gdLossSvg');
    const W = 380, H = 185, pad = 32;
    let maxSteps = 2, minLog = Infinity, maxLog = -Infinity;
    Object.keys(GD_COLORS).forEach(k => {
      const h = r[k].history;
      if (h.length > maxSteps) maxSteps = h.length;
      h.forEach(p => {
        const lv = Math.log10(Math.max(1e-4, Math.min(1e5, Math.abs(p.loss - (fn.dim === 1 && fn.id === 'nonconvex1d' ? -3.52 : 0)) + 1e-4)));
        if (lv < minLog) minLog = lv;
        if (lv > maxLog) maxLog = lv;
      });
    });
    if (maxLog - minLog < 0.5) maxLog = minLog + 1;
    let out = `<line x1="${pad}" y1="${H - pad}" x2="${W - 12}" y2="${H - pad}" stroke="#334155"/><line x1="${pad}" y1="12" x2="${pad}" y2="${H - pad}" stroke="#334155"/>`;
    Object.keys(GD_COLORS).forEach(k => {
      const d = r[k].history.map((p, i) => {
        const x = pad + (i / Math.max(1, maxSteps - 1)) * (W - pad - 14);
        const val = Math.abs(p.loss - (fn.dim === 1 && fn.id === 'nonconvex1d' ? -3.52 : 0)) + 1e-4;
        const lv = E.clamp(Math.log10(Math.max(1e-4, Math.min(1e5, val))), minLog, maxLog);
        const y = H - pad - ((lv - minLog) / (maxLog - minLog)) * (H - pad - 16);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      out += `<path d="${d}" fill="none" stroke="${GD_COLORS[k]}" stroke-width="2"/>`;
    });
    out += `<text x="${W / 2}" y="${H - 8}" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace">step</text>`;
    svg.innerHTML = out;
  }

  /* ==========================================================================
     LAB 2: LINEAR & LOGISTIC REGRESSION
     ========================================================================== */
  let regMode = 'linear';
  let regClickCls = 0;
  let regLinPts = E.linearPresets('clean');
  let regLogPts = E.logisticPresets('separable');
  let regLinState = { w: 0, b: 0, step: 0, mse: 0, rmse: 0, r2: 0, hist: [] };
  let regLogState = { w1: 0.2, w2: -0.2, b: 0, step: 0, loss: 0.693, acc: 0.5, hist: [] };
  let regTimer = null;

  function regStop() {
    if (regTimer) { clearInterval(regTimer); regTimer = null; }
    $('regPlay').innerHTML = '&#9654; Train';
  }

  function regResetWeights() {
    regStop();
    if (regMode === 'linear') {
      const stats = E.evalLinear(regLinPts, 0, 0);
      regLinState = Object.assign({ w: 0, b: 0, step: 0, hist: [stats.mse] }, stats);
    } else {
      const stats = E.evalLogistic(regLogPts, 0.2, -0.2, 0);
      regLogState = Object.assign({ w1: 0.2, w2: -0.2, b: 0, step: 0, hist: [stats.loss] }, stats);
    }
    renderReg();
  }

  function regBuildPresets() {
    const wrap = $('regPresets');
    if (regMode === 'linear') {
      wrap.innerHTML = `
        <button class="btn btn-xs" data-rp="clean">Linear</button>
        <button class="btn btn-xs" data-rp="noisy">Noisy</button>
        <button class="btn btn-xs" data-rp="outlier">Outlier!</button>
        <button class="btn btn-xs btn-ghost" data-rp="clear">Clear</button>`;
    } else {
      wrap.innerHTML = `
        <button class="btn btn-xs" data-rp="separable">Separable</button>
        <button class="btn btn-xs" data-rp="overlap">Overlapping</button>
        <button class="btn btn-xs" data-rp="xor">XOR (Fails!)</button>
        <button class="btn btn-xs btn-ghost" data-rp="clear">Clear</button>`;
    }
    wrap.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        const p = b.dataset.rp;
        if (regMode === 'linear') {
          regLinPts = p === 'clear' ? [] : E.linearPresets(p);
        } else {
          regLogPts = p === 'clear' ? [] : E.logisticPresets(p);
        }
        regResetWeights();
      });
    });
  }

  function regDoStep(count = 1) {
    const lr = Number($('regLr').value);
    for (let i = 0; i < count; i++) {
      if (regMode === 'linear') {
        E.stepLinearGD(regLinPts, regLinState, lr * 0.25);
        regLinState.hist.push(regLinState.mse);
        if (regLinState.hist.length > 250) regLinState.hist.shift();
      } else {
        E.stepLogisticGD(regLogPts, regLogState, lr * 1.5);
        regLogState.hist.push(regLogState.loss);
        if (regLogState.hist.length > 250) regLogState.hist.shift();
      }
    }
    renderReg();
  }

  function renderReg() {
    const canvas = $('regCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const toX = (x) => ((x + 5) / 10) * W;
    const toY = (y) => ((5 - y) / 10) * H;

    $('regClassWrap').classList.toggle('hidden', regMode !== 'logistic');

    if (regMode === 'linear') {
      ctx.fillStyle = '#070a0f';
      ctx.fillRect(0, 0, W, H);
      // Grid
      ctx.strokeStyle = 'rgba(30,41,59,0.7)'; ctx.lineWidth = 1;
      for (let g = -4; g <= 4; g++) {
        ctx.beginPath(); ctx.moveTo(toX(g), 0); ctx.lineTo(toX(g), H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, toY(g)); ctx.lineTo(W, toY(g)); ctx.stroke();
      }
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, toY(0)); ctx.lineTo(W, toY(0)); ctx.stroke();

      const ols = E.fitOLS(regLinPts);
      // Residual lines to OLS
      if (ols.valid) {
        ctx.strokeStyle = 'rgba(52,211,153,0.32)'; ctx.lineWidth = 1.2;
        regLinPts.forEach(p => {
          ctx.beginPath(); ctx.moveTo(toX(p.x), toY(p.y)); ctx.lineTo(toX(p.x), toY(ols.w * p.x + ols.b)); ctx.stroke();
        });
        ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(toX(-5), toY(ols.w * -5 + ols.b)); ctx.lineTo(toX(5), toY(ols.w * 5 + ols.b)); ctx.stroke();
      }
      // GD Line
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(toX(-5), toY(regLinState.w * -5 + regLinState.b)); ctx.lineTo(toX(5), toY(regLinState.w * 5 + regLinState.b)); ctx.stroke();
      ctx.setLineDash([]);

      // Points
      regLinPts.forEach(p => {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(toX(p.x), toY(p.y), 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#070a0f'; ctx.lineWidth = 1.5; ctx.stroke();
      });

      $('regPlotTitle').textContent = 'Linear Regression — Click to add (x, y) points';
      $('regPtBadge').textContent = `${regLinPts.length} pts`;
      $('regFoot').textContent = 'Solid green = Closed-form OLS. Dashed amber = Live Gradient Descent. Faint green = residuals.';
      $('regKpis').innerHTML = `
        <div class="kpi-card"><span class="kpi-label">OLS R²</span><span class="kpi-value ok">${fmt(ols.r2, 3)}</span></div>
        <div class="kpi-card"><span class="kpi-label">OLS RMSE</span><span class="kpi-value accent">${fmt(ols.rmse, 3)}</span></div>
        <div class="kpi-card"><span class="kpi-label">GD MSE</span><span class="kpi-value warn">${fmt(regLinState.mse, 3)}</span></div>
        <div class="kpi-card"><span class="kpi-label">GD Step</span><span class="kpi-value">${regLinState.step}</span></div>`;
      $('regDetails').innerHTML = `
        <div><span>OLS equation</span><code>ŷ = ${fmt(ols.w, 3)}x + ${fmt(ols.b, 3)}</code></div>
        <div><span>GD equation</span><code>ŷ = ${fmt(regLinState.w, 3)}x + ${fmt(regLinState.b, 3)}</code></div>
        <div><span>OLS MSE</span><code>${fmt(ols.mse, 4)}</code></div>
        <div><span>Closed-form</span><code>w = Cov(x,y) / Var(x)</code></div>`;
      renderMiniLoss('regLossSvg', regLinState.hist, '#fbbf24', 'MSE');
    } else {
      // Probability heatmap
      const step = 6;
      for (let py = 0; py < H; py += step) {
        const y = 5 - (py / H) * 10;
        for (let px = 0; px < W; px += step) {
          const x = (px / W) * 10 - 5;
          const p = E.sigmoid(regLogState.w1 * x + regLogState.w2 * y + regLogState.b);
          const r = Math.round(251 * (1 - p) + 56 * p);
          const g = Math.round(113 * (1 - p) + 189 * p);
          const b = Math.round(133 * (1 - p) + 248 * p);
          ctx.fillStyle = `rgba(${r},${g},${b},0.34)`;
          ctx.fillRect(px, py, step, step);
        }
      }
      // Decision boundary line w1*x + w2*y + b = 0
      if (Math.abs(regLogState.w2) > 1e-4) {
        const yL = -(regLogState.w1 * -5 + regLogState.b) / regLogState.w2;
        const yR = -(regLogState.w1 * 5 + regLogState.b) / regLogState.w2;
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(toX(-5), toY(yL)); ctx.lineTo(toX(5), toY(yR)); ctx.stroke();
      } else if (Math.abs(regLogState.w1) > 1e-4) {
        const xV = -regLogState.b / regLogState.w1;
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(toX(xV), 0); ctx.lineTo(toX(xV), H); ctx.stroke();
      }
      // Points
      regLogPts.forEach(p => {
        ctx.fillStyle = p.c === 1 ? '#38bdf8' : '#fb7185';
        ctx.beginPath(); ctx.arc(toX(p.x), toY(p.y), 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#070a0f'; ctx.lineWidth = 1.6; ctx.stroke();
      });

      $('regPlotTitle').textContent = `Logistic Regression — Click to add Class ${regClickCls}`;
      $('regPtBadge').textContent = `${regLogPts.length} pts`;
      $('regFoot').textContent = 'White line = decision boundary (p = 0.5). Heatmap shades exact Sigmoid probability P(y=1 | x,y).';
      $('regKpis').innerHTML = `
        <div class="kpi-card"><span class="kpi-label">Accuracy</span><span class="kpi-value ok">${(regLogState.acc * 100).toFixed(1)}%</span></div>
        <div class="kpi-card"><span class="kpi-label">Log Loss (BCE)</span><span class="kpi-value accent">${fmt(regLogState.loss, 3)}</span></div>
        <div class="kpi-card"><span class="kpi-label">Step</span><span class="kpi-value">${regLogState.step}</span></div>`;
      $('regDetails').innerHTML = `
        <div><span>z(x,y)</span><code>${fmt(regLogState.w1, 2)}x + ${fmt(regLogState.w2, 2)}y + ${fmt(regLogState.b, 2)}</code></div>
        <div><span>Prediction</span><code>p = σ(z) = 1 / (1 + e⁻ᶻ)</code></div>
        <div><span>Gradient</span><code>∂L/∂z = p − y</code></div>`;
      renderMiniLoss('regLossSvg', regLogState.hist, '#38bdf8', 'BCE');
    }
  }

  function renderMiniLoss(svgId, hist, color, label) {
    const svg = $(svgId);
    const W = svg.viewBox.baseVal.width || 380;
    const H = svg.viewBox.baseVal.height || 150;
    const pad = 28;
    if (!hist || hist.length < 2) {
      svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" fill="#64748b" font-size="11" text-anchor="middle" font-family="monospace">Step or Train to plot ${label}</text>`;
      return;
    }
    const maxV = Math.max(...hist, 1e-4);
    const minV = Math.min(...hist, 0);
    const span = (maxV - minV) || 1;
    const d = hist.map((v, i) => {
      const x = pad + (i / (hist.length - 1)) * (W - pad - 12);
      const y = H - pad - ((v - minV) / span) * (H - pad - 14);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    svg.innerHTML = `
      <line x1="${pad}" y1="${H - pad}" x2="${W - 10}" y2="${H - pad}" stroke="#334155"/>
      <line x1="${pad}" y1="10" x2="${pad}" y2="${H - pad}" stroke="#334155"/>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="2.2"/>
      <text x="${pad + 4}" y="18" fill="#94a3b8" font-size="10" font-family="monospace">${label} max ${fmt(maxV, 3)}</text>
      <text x="${W - 14}" y="${H - 8}" fill="#94a3b8" font-size="10" text-anchor="end" font-family="monospace">now ${fmt(hist[hist.length - 1], 3)}</text>`;
  }

  /* ==========================================================================
     LAB 3: NEURAL NETWORK BACKPROP PLAYGROUND
     ========================================================================== */
  let nnData = E.nnDataset('xor');
  let nnNet = E.createMLP(4, 'tanh', 77);
  let nnTimer = null;

  function nnStop() {
    if (nnTimer) { clearInterval(nnTimer); nnTimer = null; }
    $('nnPlay').innerHTML = '&#9654; Train';
  }

  function nnReset() {
    nnStop();
    nnData = E.nnDataset($('nnDataset').value);
    const H = Number($('nnHidden').value);
    const act = $('nnAct').value;
    $('nnHiddenVal').textContent = H;
    nnNet = E.createMLP(H, act, 77 + Math.floor(Math.random() * 1000));
    renderNN();
  }

  function nnTrainStep(epochs = 2) {
    const lr = Number($('nnLr').value);
    const l2 = Number($('nnL2').value);
    for (let i = 0; i < epochs; i++) E.mlpTrainEpoch(nnNet, nnData, lr, l2);
    renderNN();
  }

  function renderNN() {
    const stats = E.mlpEvaluate(nnNet, nnData);
    $('nnEpoch').textContent = nnNet.epoch;
    $('nnLoss').textContent = fmt(stats.loss, 3);
    $('nnAcc').textContent = `${(stats.acc * 100).toFixed(1)}%`;
    $('nnAcc').className = `kpi-value ${stats.acc >= 0.9 ? 'ok' : stats.acc >= 0.7 ? 'warn' : 'err'}`;
    const H = nnNet.hiddenSize;
    $('nnParams').textContent = (2 * H + H) + (H + 1);

    // Decision boundary canvas
    const canvas = $('nnCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, CH = canvas.height;
    const cell = 6;
    for (let py = 0; py < CH; py += cell) {
      const y = 1.2 - (py / CH) * 2.4;
      for (let px = 0; px < W; px += cell) {
        const x = (px / W) * 2.4 - 1.2;
        const p = E.mlpForward(nnNet, x, y).out;
        const r = Math.round(251 * (1 - p) + 56 * p);
        const g = Math.round(113 * (1 - p) + 189 * p);
        const b = Math.round(133 * (1 - p) + 248 * p);
        ctx.fillStyle = `rgba(${r},${g},${b},${0.18 + Math.abs(p - 0.5) * 0.78})`;
        ctx.fillRect(px, py, cell, cell);
      }
    }
    const toX = (x) => ((x + 1.2) / 2.4) * W;
    const toY = (y) => ((1.2 - y) / 2.4) * CH;
    nnData.forEach(d => {
      ctx.fillStyle = d.label === 1 ? '#38bdf8' : '#fb7185';
      ctx.beginPath(); ctx.arc(toX(d.x), toY(d.y), 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#070a0f'; ctx.lineWidth = 1.4; ctx.stroke();
    });

    // Live network graph SVG
    const svg = $('nnGraphSvg');
    const inPos = [[66, 70], [66, 145]];
    const hidPos = Array.from({ length: H }, (_, j) => [220, 26 + ((j + 0.5) / H) * 162]);
    const outPos = [374, 107];
    let g = '';
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < 2; i++) {
        const w = nnNet.W1[j][i];
        const col = w >= 0 ? '#34d399' : '#fb7185';
        const sw = E.clamp(Math.abs(w) * 1.15, 0.7, 5.2);
        g += `<line x1="${inPos[i][0]}" y1="${inPos[i][1]}" x2="${hidPos[j][0]}" y2="${hidPos[j][1]}" stroke="${col}" stroke-width="${sw.toFixed(1)}" stroke-opacity="0.78"/>`;
      }
      const w2 = nnNet.W2[j];
      const col = w2 >= 0 ? '#34d399' : '#fb7185';
      const sw = E.clamp(Math.abs(w2) * 1.15, 0.7, 5.2);
      g += `<line x1="${hidPos[j][0]}" y1="${hidPos[j][1]}" x2="${outPos[0]}" y2="${outPos[1]}" stroke="${col}" stroke-width="${sw.toFixed(1)}" stroke-opacity="0.82"/>`;
    }
    inPos.forEach((p, i) => {
      g += `<circle cx="${p[0]}" cy="${p[1]}" r="16" fill="#0f172a" stroke="#38bdf8" stroke-width="2.2"/><text x="${p[0]}" y="${p[1] + 4}" fill="#e2e8f0" font-size="11" font-family="monospace" text-anchor="middle">${i === 0 ? 'x₁' : 'x₂'}</text>`;
    });
    hidPos.forEach((p, j) => {
      g += `<circle cx="${p[0]}" cy="${p[1]}" r="13" fill="#0f172a" stroke="#818cf8" stroke-width="2"/><text x="${p[0]}" y="${p[1] + 3.5}" fill="#c7d2fe" font-size="9.5" font-family="monospace" text-anchor="middle">h${j + 1}</text>`;
    });
    g += `<circle cx="${outPos[0]}" cy="${outPos[1]}" r="18" fill="#0f172a" stroke="#34d399" stroke-width="2.4"/><text x="${outPos[0]}" y="${outPos[1] + 4}" fill="#a7f3d0" font-size="11" font-family="monospace" text-anchor="middle">ŷ</text>`;
    g += `<text x="66" y="198" fill="#64748b" font-size="10" text-anchor="middle" font-family="monospace">Input (2)</text>`;
    g += `<text x="220" y="198" fill="#64748b" font-size="10" text-anchor="middle" font-family="monospace">${nnNet.activation.toUpperCase()} (${H})</text>`;
    g += `<text x="374" y="198" fill="#64748b" font-size="10" text-anchor="middle" font-family="monospace">Sigmoid (1)</text>`;
    svg.innerHTML = g;

    renderMiniLoss('nnLossSvg', nnNet.lossHistory, '#34d399', 'BCE');
  }

  /* ==========================================================================
     LAB 4: KNN, K-MEANS & DECISION TREE (CART)
     ========================================================================== */
  const CLS_COLORS = ['#38bdf8', '#fb7185', '#34d399', '#fbbf24', '#c084fc'];
  let clsMode = 'knn';
  let clsAddC = 0;
  let clsPts = E.clsPreset('blobs');
  let kmState = E.initKMeans(clsPts, 3, 101);

  function clsResetKm() {
    kmState = E.initKMeans(clsPts, Number($('clsKmK').value), 100 + Math.floor(Math.random() * 900));
    E.kMeansAssign(clsPts, kmState);
  }

  function formatTree(node, indent = '') {
    if (!node) return '(empty)';
    if (node.leaf) {
      return `${indent}→ Class ${node.prediction}  (n=${node.n}, imp=${fmt(node.impurity, 3)})`;
    }
    const line = `${indent}if ${node.feature} ≤ ${fmt(node.threshold, 2)}  [gain=${fmt(node.gain, 3)}, n=${node.n}]`;
    return `${line}\n${formatTree(node.left, indent + '  ├─ ')}\n${formatTree(node.right, indent + '  └─ ')}`;
  }

  function renderCls() {
    $('clsKnnCtrls').classList.toggle('hidden', clsMode !== 'knn');
    $('clsKmCtrls').classList.toggle('hidden', clsMode !== 'kmeans');
    $('clsTreeCtrls').classList.toggle('hidden', clsMode !== 'tree');
    $('clsAddClassWrap').classList.toggle('hidden', clsMode === 'kmeans');
    $('clsBadge').textContent = `${clsPts.length} pts`;

    const canvas = $('clsCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const toX = (x) => ((x + 2) / 4) * W;
    const toY = (y) => ((2 - y) / 4) * H;
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, 0, W, H);

    if (clsMode === 'knn') {
      const k = Number($('clsK').value);
      const metric = $('clsMetric').value;
      $('clsKVal').textContent = k;
      $('clsTitle').textContent = `KNN Decision Regions (K=${k}, ${metric})`;
      if (clsPts.length) {
        const step = 8;
        for (let py = 0; py < H; py += step) {
          const y = 2 - (py / H) * 4;
          for (let px = 0; px < W; px += step) {
            const x = (px / W) * 4 - 2;
            const pred = E.knnPredict(clsPts, x, y, k, metric).label;
            ctx.fillStyle = CLS_COLORS[pred % CLS_COLORS.length] + '33';
            ctx.fillRect(px, py, step, step);
          }
        }
      }
      clsPts.forEach(p => {
        ctx.fillStyle = CLS_COLORS[p.c % CLS_COLORS.length];
        ctx.beginPath(); ctx.arc(toX(p.x), toY(p.y), 5.6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#070a0f'; ctx.lineWidth = 1.5; ctx.stroke();
      });
      $('clsSideTitle').textContent = 'KNN Diagnostics';
      $('clsSideBody').innerHTML = `
        <div class="callout ok"><strong>Lazy learner:</strong> Zero training time! Every prediction scans all <code>${clsPts.length}</code> points and takes a majority vote of the <code>K=${k}</code> nearest neighbors.</div>
        <div class="kv-list mt-12">
          <div><span>Distance metric</span><code>${metric === 'euclidean' ? '√(Δx² + Δy²)' : '|Δx| + |Δy|'}</code></div>
          <div><span>Small K (e.g. 1)</span><code>Low bias, high variance</code></div>
          <div><span>Large K</span><code>Smoother, higher bias</code></div>
        </div>`;
    } else if (clsMode === 'kmeans') {
      const k = Number($('clsKmK').value);
      $('clsKmKVal').textContent = k;
      $('clsTitle').textContent = `K-Means Clustering (step ${kmState.step}, phase: ${kmState.phase})`;
      // Lines from points to centroids
      clsPts.forEach((p, i) => {
        const ci = kmState.assignments[i];
        const c = kmState.centroids[ci];
        if (c) {
          ctx.strokeStyle = CLS_COLORS[ci % CLS_COLORS.length] + '55';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(toX(p.x), toY(p.y)); ctx.lineTo(toX(c.x), toY(c.y)); ctx.stroke();
        }
        ctx.fillStyle = ci >= 0 ? CLS_COLORS[ci % CLS_COLORS.length] : '#94a3b8';
        ctx.beginPath(); ctx.arc(toX(p.x), toY(p.y), 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#070a0f'; ctx.lineWidth = 1.3; ctx.stroke();
      });
      kmState.centroids.forEach((c, ci) => {
        const cx = toX(c.x), cy = toY(c.y);
        ctx.fillStyle = CLS_COLORS[ci % CLS_COLORS.length];
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.rect(cx - 7, cy - 7, 14, 14); ctx.fill(); ctx.stroke();
      });

      const elbow = clsPts.length >= 3 ? E.kMeansElbow(clsPts, 6) : [];
      const maxI = Math.max(...elbow.map(e => e.inertia), 1);
      const eSvg = elbow.length ? elbow.map((e, idx) => {
        const x = 32 + (idx / Math.max(1, elbow.length - 1)) * 220;
        const y = 128 - (e.inertia / maxI) * 98;
        return { x, y, k: e.k, v: e.inertia };
      }) : [];
      const ePath = eSvg.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      $('clsSideTitle').textContent = 'K-Means & WCSS Elbow';
      $('clsSideBody').innerHTML = `
        <div class="kv-list">
          <div><span>Inertia (WCSS)</span><code>${fmt(kmState.inertia, 3)}</code></div>
          <div><span>Next click</span><code>${kmState.phase.toUpperCase()}</code></div>
          <div><span>Status</span><code>${kmState.converged ? 'Converged!' : 'Running'}</code></div>
        </div>
        <h4 class="small muted mt-12 mb-8">Elbow Curve (pick K where bend flattens)</h4>
        <svg class="svg-box" viewBox="0 0 270 150">
          <line x1="28" y1="128" x2="256" y2="128" stroke="#334155"/>
          <path d="${ePath}" fill="none" stroke="#38bdf8" stroke-width="2"/>
          ${eSvg.map(p => `<circle cx="${p.x}" cy="${p.y}" r="${p.k === k ? 5 : 3.5}" fill="${p.k === k ? '#fbbf24' : '#38bdf8'}"/><text x="${p.x}" y="142" fill="#94a3b8" font-size="9" text-anchor="middle" font-family="monospace">k=${p.k}</text>`).join('')}
        </svg>`;
    } else {
      const depth = Number($('clsDepth').value);
      const crit = $('clsCrit').value;
      $('clsDepthVal').textContent = depth;
      $('clsTitle').textContent = `Decision Tree CART (${crit}, depth≤${depth})`;
      const tree = clsPts.length ? E.buildDecisionTree(clsPts, depth, crit) : null;
      if (tree) {
        const step = 6;
        for (let py = 0; py < H; py += step) {
          const y = 2 - (py / H) * 4;
          for (let px = 0; px < W; px += step) {
            const x = (px / W) * 4 - 2;
            const pred = E.predictTree(tree, x, y);
            ctx.fillStyle = CLS_COLORS[pred % CLS_COLORS.length] + '33';
            ctx.fillRect(px, py, step, step);
          }
        }
      }
      clsPts.forEach(p => {
        ctx.fillStyle = CLS_COLORS[p.c % CLS_COLORS.length];
        ctx.beginPath(); ctx.arc(toX(p.x), toY(p.y), 5.6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#070a0f'; ctx.lineWidth = 1.5; ctx.stroke();
      });
      const rootImp = tree ? fmt(tree.impurity, 3) : '0.000';
      $('clsSideTitle').textContent = 'Tree Splits & Impurity';
      $('clsSideBody').innerHTML = `
        <div class="kv-list mb-8">
          <div><span>Criterion</span><code>${crit === 'gini' ? '1 − Σ pᵢ²' : '−Σ pᵢ log₂ pᵢ'}</code></div>
          <div><span>Root impurity</span><code>${rootImp}</code></div>
        </div>
        <div class="tree-box">${esc(formatTree(tree))}</div>`;
    }
  }

  /* ==========================================================================
     LAB 5: EVALUATION METRICS, CONFUSION MATRIX & ROC/AUC
     ========================================================================== */
  let metPreset = 'balanced';
  let metSamples = E.generateScoreDataset('balanced');
  let metManual = false;

  function loadMetPreset(name) {
    metPreset = name;
    metSamples = E.generateScoreDataset(name);
    metManual = false;
    document.querySelectorAll('[data-met-preset]').forEach(b => {
      b.classList.toggle('active', b.dataset.metPreset === name);
    });
    syncCmFromThreshold();
    renderMetrics();
  }

  function syncCmFromThreshold() {
    const thr = Number($('metThr').value);
    const m = E.confusionAtThreshold(metSamples, thr);
    $('cmTP').value = m.tp;
    $('cmFP').value = m.fp;
    $('cmFN').value = m.fn;
    $('cmTN').value = m.tn;
  }

  function renderMetrics() {
    const thr = Number($('metThr').value);
    $('metThrVal').textContent = thr.toFixed(2);
    const m = E.confusionMetrics($('cmTP').value, $('cmFP').value, $('cmFN').value, $('cmTN').value);
    const warnEl = $('metWarn');
    const posRate = m.total ? (m.tp + m.fn) / m.total : 0;
    if (posRate < 0.08) {
      warnEl.className = 'tag warn';
      warnEl.textContent = `Imbalanced (${(posRate * 100).toFixed(1)}% pos) — Accuracy misleads!`;
    } else {
      warnEl.className = 'tag ok';
      warnEl.textContent = metManual ? 'Manual matrix mode' : `Balanced (${(posRate * 100).toFixed(1)}% pos)`;
    }

    $('metKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Accuracy</span><span class="kpi-value ${posRate < 0.08 && m.recall < 0.5 ? 'warn' : ''}">${(m.accuracy * 100).toFixed(1)}%</span></div>
      <div class="kpi-card"><span class="kpi-label">Precision</span><span class="kpi-value accent">${(m.precision * 100).toFixed(1)}%</span></div>
      <div class="kpi-card"><span class="kpi-label">Recall (TPR)</span><span class="kpi-value ok">${(m.recall * 100).toFixed(1)}%</span></div>
      <div class="kpi-card"><span class="kpi-label">F1 Score</span><span class="kpi-value">${fmt(m.f1, 3)}</span></div>
      <div class="kpi-card"><span class="kpi-label">Specificity</span><span class="kpi-value">${(m.specificity * 100).toFixed(1)}%</span></div>
      <div class="kpi-card"><span class="kpi-label">FPR</span><span class="kpi-value err">${(m.fpr * 100).toFixed(1)}%</span></div>`;

    const curves = E.computeROCandPR(metSamples);
    $('metAucTag').textContent = `AUC = ${fmt(curves.auc, 3)}`;
    $('metPrTag').textContent = `PR-AUC = ${fmt(curves.prAuc, 3)}`;

    // Score Histogram SVG
    const bins = 20;
    const negH = new Array(bins).fill(0), posH = new Array(bins).fill(0);
    metSamples.forEach(s => {
      const bi = Math.min(bins - 1, Math.floor(s.score * bins));
      if (s.label === 1) posH[bi]++; else negH[bi]++;
    });
    const maxB = Math.max(...negH, ...posH, 1);
    const W = 540, H = 165, pad = 28;
    const bw = (W - pad * 2) / bins;
    let hOut = `<line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="#334155"/>`;
    for (let i = 0; i < bins; i++) {
      const x = pad + i * bw;
      const hn = (negH[i] / maxB) * (H - pad - 18);
      const hp = (posH[i] / maxB) * (H - pad - 18);
      hOut += `<rect x="${x + 1}" y="${H - pad - hn}" width="${bw - 2}" height="${hn}" fill="#fb7185" fill-opacity="0.48"/>`;
      hOut += `<rect x="${x + 1}" y="${H - pad - hp}" width="${bw - 2}" height="${hp}" fill="#38bdf8" fill-opacity="0.58"/>`;
    }
    const tx = pad + thr * (W - pad * 2);
    hOut += `<line x1="${tx}" y1="10" x2="${tx}" y2="${H - pad}" stroke="#fbbf24" stroke-width="2.2" stroke-dasharray="5 3"/>`;
    hOut += `<text x="${Math.min(W - 60, Math.max(32, tx + 5))}" y="22" fill="#fde68a" font-size="10" font-family="monospace">θ=${thr.toFixed(2)}</text>`;
    hOut += `<text x="${pad}" y="${H - 8}" fill="#94a3b8" font-size="10" font-family="monospace">0.0 (Neg)</text><text x="${W - pad}" y="${H - 8}" fill="#94a3b8" font-size="10" text-anchor="end" font-family="monospace">1.0 (Pos)</text>`;
    $('metHistSvg').innerHTML = hOut;

    // ROC SVG
    const rw = 340, rh = 210, rp = 34;
    const rocD = curves.roc.map((p, i) => `${i === 0 ? 'M' : 'L'}${(rp + p.fpr * (rw - rp - 16)).toFixed(1)},${(rh - rp - p.tpr * (rh - rp - 16)).toFixed(1)}`).join(' ');
    const curX = rp + m.fpr * (rw - rp - 16);
    const curY = rh - rp - m.recall * (rh - rp - 16);
    $('metRocSvg').innerHTML = `
      <line x1="${rp}" y1="${rh - rp}" x2="${rw - 16}" y2="${rh - rp}" stroke="#334155"/>
      <line x1="${rp}" y1="16" x2="${rp}" y2="${rh - rp}" stroke="#334155"/>
      <line x1="${rp}" y1="${rh - rp}" x2="${rw - 16}" y2="16" stroke="#475569" stroke-dasharray="4 4"/>
      <path d="${rocD}" fill="none" stroke="#34d399" stroke-width="2.4"/>
      <circle cx="${curX}" cy="${curY}" r="5.5" fill="#fbbf24" stroke="#070a0f" stroke-width="1.5"/>
      <text x="${rw / 2}" y="${rh - 8}" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace">False Positive Rate (FPR)</text>
      <text x="12" y="${rh / 2}" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace" transform="rotate(-90 12 ${rh / 2})">TPR</text>`;

    // PR SVG
    const pw = 340, ph = 190, pp = 34;
    const prD = curves.pr.map((p, i) => `${i === 0 ? 'M' : 'L'}${(pp + p.recall * (pw - pp - 16)).toFixed(1)},${(ph - pp - p.precision * (ph - pp - 16)).toFixed(1)}`).join(' ');
    const px = pp + m.recall * (pw - pp - 16);
    const py = ph - pp - m.precision * (ph - pp - 16);
    $('metPrSvg').innerHTML = `
      <line x1="${pp}" y1="${ph - pp}" x2="${pw - 16}" y2="${ph - pp}" stroke="#334155"/>
      <line x1="${pp}" y1="16" x2="${pp}" y2="${ph - pp}" stroke="#334155"/>
      <path d="${prD}" fill="none" stroke="#c084fc" stroke-width="2.4"/>
      <circle cx="${px}" cy="${py}" r="5.5" fill="#fbbf24" stroke="#070a0f" stroke-width="1.5"/>
      <text x="${pw / 2}" y="${ph - 8}" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace">Recall</text>
      <text x="12" y="${ph / 2}" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace" transform="rotate(-90 12 ${ph / 2})">Precision</text>`;
  }

  /* ==========================================================================
     LAB 6: BIAS–VARIANCE, POLYNOMIAL RIDGE & U-CURVE
     ========================================================================== */
  let polySeed = 123;
  let polyData = E.polyDataset(0.20, polySeed);

  function renderPoly() {
    const deg = Number($('polyDeg').value);
    const logLam = Number($('polyLam').value);
    const lam = Math.pow(10, logLam);
    const noise = Number($('polyNoise').value);
    $('polyDegVal').textContent = deg;
    $('polyLamVal').textContent = lam < 0.01 ? lam.toExponential(1) : lam.toFixed(3);
    $('polyNoiseVal').textContent = noise.toFixed(2);

    const w = E.fitPolyRidge(polyData.train, deg, lam);
    const trainMse = E.polyMSE(w, polyData.train);
    const valMse = E.polyMSE(w, polyData.val);
    const gap = valMse - trainMse;
    const norm = Math.sqrt(w.slice(1).reduce((a, b) => a + b * b, 0));

    $('polyTrainMse').textContent = fmt(trainMse, 4);
    $('polyValMse').textContent = fmt(valMse, 4);
    $('polyGap').textContent = fmt(gap, 4);
    $('polyNorm').textContent = fmt(norm, 2);

    const regTag = $('polyRegime');
    if (deg <= 2 && trainMse > 0.09) {
      regTag.className = 'tag warn'; regTag.textContent = 'Underfitting (High Bias)';
    } else if (gap > 0.08 && valMse > 0.1) {
      regTag.className = 'tag err'; regTag.textContent = 'Overfitting (High Variance)';
    } else {
      regTag.className = 'tag ok'; regTag.textContent = 'Sweet Spot (Balanced)';
    }

    // Fit curve SVG
    const W = 500, H = 320, pad = 34;
    const sx = (x) => pad + ((x + 1.05) / 2.1) * (W - pad * 2);
    const sy = (y) => H - pad - ((E.clamp(y, -1.6, 1.6) + 1.6) / 3.2) * (H - pad * 2);
    let trueD = '', fitD = '';
    for (let i = 0; i <= 120; i++) {
      const x = -1.0 + (2.0 * i) / 120;
      trueD += `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(1)},${sy(polyData.trueFn(x)).toFixed(1)} `;
      fitD += `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(1)},${sy(E.evalPoly(w, x)).toFixed(1)} `;
    }
    let fOut = `<line x1="${pad}" y1="${sy(0)}" x2="${W - pad}" y2="${sy(0)}" stroke="#1e293b"/>`;
    fOut += `<path d="${trueD}" fill="none" stroke="#34d399" stroke-width="2" stroke-dasharray="5 4"/>`;
    fOut += `<path d="${fitD}" fill="none" stroke="#38bdf8" stroke-width="2.6"/>`;
    polyData.val.forEach(p => { fOut += `<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="3.6" fill="#fbbf24" fill-opacity="0.72"/>`; });
    polyData.train.forEach(p => { fOut += `<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="4.8" fill="#38bdf8" stroke="#070a0f" stroke-width="1.3"/>`; });
    $('polyFitSvg').innerHTML = fOut;

    // U-curve SVG
    const curve = E.polyBiasVarianceCurve(polyData.train, polyData.val, lam);
    const maxM = Math.min(1.2, Math.max(...curve.map(c => Math.max(c.trainMse, c.valMse)), 0.25));
    const ux = (d) => pad + ((d - 1) / 10) * (W - pad * 2);
    const uy = (m) => H - pad - (E.clamp(m, 0, maxM) / maxM) * (H - pad - 20);
    const trP = curve.map((c, i) => `${i === 0 ? 'M' : 'L'}${ux(c.degree).toFixed(1)},${uy(c.trainMse).toFixed(1)}`).join(' ');
    const vaP = curve.map((c, i) => `${i === 0 ? 'M' : 'L'}${ux(c.degree).toFixed(1)},${uy(c.valMse).toFixed(1)}`).join(' ');
    let uOut = `<line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="#334155"/>`;
    uOut += `<line x1="${pad}" y1="18" x2="${pad}" y2="${H - pad}" stroke="#334155"/>`;
    uOut += `<line x1="${ux(deg)}" y1="18" x2="${ux(deg)}" y2="${H - pad}" stroke="#fbbf24" stroke-dasharray="4 4"/>`;
    uOut += `<path d="${trP}" fill="none" stroke="#38bdf8" stroke-width="2.4"/>`;
    uOut += `<path d="${vaP}" fill="none" stroke="#fb7185" stroke-width="2.4"/>`;
    curve.forEach(c => {
      uOut += `<circle cx="${ux(c.degree)}" cy="${uy(c.trainMse)}" r="3.2" fill="#38bdf8"/>`;
      uOut += `<circle cx="${ux(c.degree)}" cy="${uy(c.valMse)}" r="3.2" fill="#fb7185"/>`;
      uOut += `<text x="${ux(c.degree)}" y="${H - 12}" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace">${c.degree}</text>`;
    });
    uOut += `<text x="${W / 2}" y="16" fill="#94a3b8" font-size="10.5" text-anchor="middle" font-family="monospace">Polynomial Degree (λ=${lam < 0.01 ? lam.toExponential(0) : lam.toFixed(2)})</text>`;
    $('polyUCurveSvg').innerHTML = uOut;
  }

  /* ==========================================================================
     LAB 7: EMBEDDINGS VISUALIZER, SEMANTIC SEARCH & TOKENIZATION
     ========================================================================== */
  let embMixerVec = E.EMBED_MIXER_PRESETS.royal_youth.slice();

  function initEmbSelects() {
    const words = Object.keys(E.CONCEPT_VECTORS);
    const opts = words.map(w => `<option value="${w}">${w}</option>`).join('');
    ['embA', 'embB', 'anaA', 'anaB', 'anaC'].forEach(id => { $(id).innerHTML = opts; });
    $('embA').value = 'king';
    $('embB').value = 'queen';
    $('anaA').value = 'king';
    $('anaB').value = 'man';
    $('anaC').value = 'woman';

    const dimOpts = E.EMBED_DIMS.map((d, i) => `<option value="${i}">${d}</option>`).join('');
    $('embAxisX').innerHTML = dimOpts;
    $('embAxisY').innerHTML = dimOpts;
    $('embAxisX').value = '4'; // Tech
    $('embAxisY').value = '0'; // Royalty

    // Build custom 10D mixer sliders
    $('embMixerWrap').innerHTML = E.EMBED_DIMS.map((d, i) => `
      <div class="mixer-item">
        <label for="mixD${i}"><span>${d}</span><strong id="mixV${i}">${embMixerVec[i].toFixed(2)}</strong></label>
        <input id="mixD${i}" type="range" min="0" max="1" step="0.05" value="${embMixerVec[i]}" />
      </div>`).join('');
    E.EMBED_DIMS.forEach((_, i) => {
      $(`mixD${i}`).addEventListener('input', () => {
        embMixerVec[i] = Number($(`mixD${i}`).value);
        $(`mixV${i}`).textContent = embMixerVec[i].toFixed(2);
        $('embQuerySrc').value = 'mixer';
        renderEmb();
      });
    });
  }

  function applyMixerPreset(presetName) {
    const p = E.EMBED_MIXER_PRESETS[presetName];
    if (!p) return;
    embMixerVec = p.slice();
    E.EMBED_DIMS.forEach((_, i) => {
      $(`mixD${i}`).value = embMixerVec[i];
      $(`mixV${i}`).textContent = embMixerVec[i].toFixed(2);
    });
    $('embQuerySrc').value = 'mixer';
    renderEmb();
  }

  function renderEmb() {
    // Tokenizer
    const text = $('tokInput').value;
    const toks = E.tokenizeBPE(text);
    $('tokStats').textContent = `${toks.length} tokens`;
    $('tokOutput').innerHTML = toks.map((t, i) =>
      `<span class="tok-pill tok-c${i % 5}"><span>${esc(t.text.replace(/ /g, '·'))}</span><small>#${t.id}</small></span>`
    ).join('');
    const charsPerTok = toks.length ? (text.length / toks.length).toFixed(2) : '0';
    const cost1M = ((toks.length * 1000) / 1e6 * 2.5).toFixed(4);
    $('tokMeta').innerHTML = `<span>Chars: <strong>${text.length}</strong></span><span>Chars/token: <strong>${charsPerTok}</strong></span><span>Est. 1K calls @ $2.50/1M tok: <strong>$${cost1M}</strong></span>`;

    // Pairwise similarity
    const wa = $('embA').value, wb = $('embB').value;
    const va = E.CONCEPT_VECTORS[wa].v, vb = E.CONCEPT_VECTORS[wb].v;
    const cos = E.cosineSimilarity(va, vb);
    const dot = E.vecDot(va, vb);
    const euc = E.euclideanDistance(va, vb);
    const man = E.manhattanDistance(va, vb);
    $('embSimOut').innerHTML = `
      <div><span>Cosine Similarity</span><code class="${cos > 0.7 ? 'text-ok' : cos > 0.35 ? 'text-warn' : ''}">${fmt(cos, 4)}</code></div>
      <div><span>Dot Product (a·b)</span><code>${fmt(dot, 4)}</code></div>
      <div><span>Euclidean (L2)</span><code>${fmt(euc, 4)}</code></div>
      <div><span>Manhattan (L1)</span><code>${fmt(man, 4)}</code></div>
      <div><span>Angle θ</span><code>${(Math.acos(E.clamp(cos, -1, 1)) * 180 / Math.PI).toFixed(1)}°</code></div>`;

    // Analogy
    const aW = $('anaA').value, bW = $('anaB').value, cW = $('anaC').value;
    const ana = E.solveAnalogy(aW, bW, cW);
    const top3 = ana.ranked.slice(0, 3);
    $('anaResult').innerHTML = top3.map((item, i) => `
      <div class="bar-row">
        <span class="bar-label">${i === 0 ? '★ ' : ''}${item.word}</span>
        <div class="bar-track"><div class="bar-fill ${i === 0 ? 'ok' : ''}" style="width:${Math.max(0, item.sim * 100).toFixed(1)}%"></div></div>
        <span class="bar-val">${fmt(item.sim, 3)}</span>
      </div>`).join('');

    // Sentence mean-pooling
    const pool = E.poolSentenceEmbedding($('embSentence').value);
    $('embPoolTag').textContent = `${pool.matched.length} / ${pool.totalWords} matched`;
    $('embPoolTokens').innerHTML = pool.matched.length
      ? pool.matched.map(m => `<span class="chip ok">${esc(m.token)} → ${esc(m.via)}</span>`).join('')
      : '<span class="muted">No known concept words yet — try "young royal woman" or "neural matrix gpu".</span>';
    const poolTop = pool.matched.length ? E.findNearestNeighbors(pool.vector, 'cosine', 3) : [];
    $('embPoolTop').innerHTML = poolTop.map((r, i) => `
      <div class="bar-row">
        <span class="bar-label">${i === 0 ? '★ ' : ''}${r.word}</span>
        <div class="bar-track"><div class="bar-fill ${i === 0 ? 'ok' : ''}" style="width:${Math.max(0, r.cos * 100).toFixed(1)}%"></div></div>
        <span class="bar-val">${fmt(r.cos, 3)}</span>
      </div>`).join('');

    // Active query vector for k-NN & star marker
    const qSrc = $('embQuerySrc').value;
    const metric = $('embMetric').value;
    const topK = Number($('embK').value) || 5;
    let qVec = va, qLabel = wa, exclude = [wa];
    if (qSrc === 'mixer') { qVec = embMixerVec; qLabel = 'Custom Mixer'; exclude = []; }
    else if (qSrc === 'sentence') { qVec = pool.vector; qLabel = 'Sentence Pool'; exclude = []; }
    $('embQueryTag').textContent = `Query: ${qLabel}`;

    const knn = E.findNearestNeighbors(qVec, metric, topK, exclude);
    const higherBetter = metric === 'cosine' || metric === 'dot';
    const maxMag = Math.max(1e-6, ...knn.map(r => Math.abs(r.score)));
    $('embKnnOut').innerHTML = knn.map((r, i) => {
      const pct = higherBetter
        ? Math.max(0, Math.min(100, (metric === 'cosine' ? r.score : r.score / maxMag) * 100))
        : Math.max(6, Math.min(100, (1 - r.score / (maxMag * 1.15)) * 100));
      return `<div class="bar-row">
        <span class="bar-label">#${i + 1} ${r.word}</span>
        <div class="bar-track"><div class="bar-fill ${i === 0 ? 'ok' : i < 3 ? '' : 'warn'}" style="width:${pct.toFixed(1)}%"></div></div>
        <span class="bar-val">${fmt(r.score, 3)}</span>
      </div>`;
    }).join('');

    // 10D Dimension Inspector (Barcode comparing A, B, and active query/target)
    const grpCol = { Royalty: '#fbbf24', People: '#38bdf8', Animals: '#34d399', 'AI/Tech': '#c084fc', Emotion: '#fb7185', 'Food/Nature': '#fb923c' };
    const thirdVec = qSrc === 'vecA' ? ana.target : qVec;
    const thirdLbl = qSrc === 'vecA' ? 'A−B+C' : (qSrc === 'mixer' ? 'Mixer' : 'Pool');
    $('embBarcodeOut').innerHTML = `
      <div class="legend-row mb-8">
        <span><span class="leg-line" style="background:#38bdf8"></span>${wa}</span>
        <span><span class="leg-line" style="background:#fbbf24"></span>${wb}</span>
        <span><span class="leg-line" style="background:#34d399"></span>${thirdLbl}</span>
      </div>
      <div class="dim-bar-grid">
        ${E.EMBED_DIMS.map((d, i) => `
          <span class="muted">${d}</span>
          <div style="display:flex;flex-direction:column;gap:2px">
            <div class="dim-track"><div class="dim-fill" style="width:${Math.max(0, Math.min(100, va[i] * 100)).toFixed(0)}%;background:#38bdf8"></div></div>
            <div class="dim-track"><div class="dim-fill" style="width:${Math.max(0, Math.min(100, vb[i] * 100)).toFixed(0)}%;background:#fbbf24"></div></div>
            <div class="dim-track"><div class="dim-fill" style="width:${Math.max(0, Math.min(100, (thirdVec[i] || 0) * 100)).toFixed(0)}%;background:#34d399"></div></div>
          </div>
          <span style="text-align:right;color:var(--text-secondary)">${va[i].toFixed(1)}</span>
        `).join('')}
      </div>`;

    // Projection Mode
    const projMode = $('embProjMode').value;
    $('embAxisXWrap').classList.toggle('hidden', projMode !== 'axes');
    $('embAxisYWrap').classList.toggle('hidden', projMode !== 'axes');

    const keys = Object.keys(E.CONCEPT_VECTORS);
    let coords = {}, extraCoord = null, xLbl = '', yLbl = '';
    if (projMode === 'pca') {
      const pca = E.computePCA2D(qSrc !== 'vecA' ? qVec : null);
      coords = pca.coords;
      extraCoord = pca.extraCoord;
      xLbl = `PC1 (${(pca.explainedVar1 * 100).toFixed(1)}% var)`;
      yLbl = `PC2 (${(pca.explainedVar2 * 100).toFixed(1)}% var)`;
      $('embProjTag').className = 'tag ok';
      $('embProjTag').textContent = `PCA explains ${(pca.totalExplained * 100).toFixed(1)}% variance`;
    } else if (projMode === 'axes') {
      const xi = Number($('embAxisX').value) || 0, yi = Number($('embAxisY').value) || 0;
      keys.forEach(w => { coords[w] = { x: E.CONCEPT_VECTORS[w].v[xi], y: E.CONCEPT_VECTORS[w].v[yi] }; });
      if (qSrc !== 'vecA') extraCoord = { x: qVec[xi], y: qVec[yi] };
      xLbl = E.EMBED_DIMS[xi];
      yLbl = E.EMBED_DIMS[yi];
      $('embProjTag').className = 'tag indigo';
      $('embProjTag').textContent = `Slice: ${xLbl} × ${yLbl}`;
    } else {
      keys.forEach(w => { coords[w] = E.projectConcept2D(E.CONCEPT_VECTORS[w].v); });
      if (qSrc !== 'vecA') extraCoord = E.projectConcept2D(qVec);
      xLbl = 'Tech / Science  ↔  Royalty / Food';
      yLbl = 'Animals / Nature  ↔  Royalty / Emotion';
      $('embProjTag').className = 'tag indigo';
      $('embProjTag').textContent = `${keys.length} concepts · 10D → 2D`;
    }

    // Auto-scale bounds neatly
    const allPts = keys.map(w => coords[w]).concat(extraCoord ? [extraCoord] : []);
    let minX = Math.min(...allPts.map(p => p.x)), maxX = Math.max(...allPts.map(p => p.x));
    let minY = Math.min(...allPts.map(p => p.y)), maxY = Math.max(...allPts.map(p => p.y));
    const padX = Math.max(0.18, (maxX - minX) * 0.14);
    const padY = Math.max(0.18, (maxY - minY) * 0.14);
    minX -= padX; maxX += padX; minY -= padY; maxY += padY;

    const svg = $('embSpaceSvg');
    const W = 600, H = 370, padL = 46, padR = 28, padT = 24, padB = 34;
    const sx = (x) => padL + ((x - minX) / (maxX - minX || 1)) * (W - padL - padR);
    const sy = (y) => H - padB - ((y - minY) / (maxY - minY || 1)) * (H - padT - padB);

    let out = '';
    if (minY < 0 && maxY > 0) out += `<line x1="${padL}" y1="${sy(0)}" x2="${W - padR}" y2="${sy(0)}" stroke="#1e293b" stroke-dasharray="4 4"/>`;
    if (minX < 0 && maxX > 0) out += `<line x1="${sx(0)}" y1="${padT}" x2="${sx(0)}" y2="${H - padB}" stroke="#1e293b" stroke-dasharray="4 4"/>`;
    out += `<text x="${(padL + W - padR) / 2}" y="${H - 9}" text-anchor="middle" fill="#64748b" font-size="10.5" font-family="monospace">${esc(xLbl)}</text>`;
    out += `<text x="14" y="${(padT + H - padB) / 2}" text-anchor="middle" fill="#64748b" font-size="10.5" font-family="monospace" transform="rotate(-90 14 ${(padT + H - padB) / 2})">${esc(yLbl)}</text>`;

    // k-NN retrieval lines
    const qCoord = extraCoord || coords[wa];
    const knnSet = new Set(knn.map(r => r.word));
    if ($('embShowKnn').checked && qCoord) {
      knn.forEach((r, i) => {
        const tp = coords[r.word];
        out += `<line x1="${sx(qCoord.x)}" y1="${sy(qCoord.y)}" x2="${sx(tp.x)}" y2="${sy(tp.y)}" stroke="${i === 0 ? '#34d399' : '#38bdf8'}" stroke-width="${i === 0 ? 2 : 1.1}" stroke-dasharray="${i === 0 ? '4 2' : '2 3'}" stroke-opacity="${i === 0 ? 0.85 : 0.45}"/>`;
      });
    }

    // Analogy arrow (B -> A parallel to C -> top1)
    if ($('embShowAnalogy').checked && top3.length) {
      const pB = coords[bW], pA = coords[aW], pC = coords[cW], pTop = coords[top3[0].word];
      if (pA && pB && pC && pTop) {
        out += `<line x1="${sx(pB.x)}" y1="${sy(pB.y)}" x2="${sx(pA.x)}" y2="${sy(pA.y)}" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="5 3" stroke-opacity="0.8"/>`;
        out += `<line x1="${sx(pC.x)}" y1="${sy(pC.y)}" x2="${sx(pTop.x)}" y2="${sy(pTop.y)}" stroke="#34d399" stroke-width="2" stroke-dasharray="5 3"/>`;
      }
    }

    keys.forEach(w => {
      const p = coords[w];
      const col = grpCol[E.CONCEPT_VECTORS[w].group] || '#94a3b8';
      const active = w === wa || w === wb || (top3[0] && w === top3[0].word && $('embShowAnalogy').checked);
      const isNbr = $('embShowKnn').checked && knnSet.has(w);
      out += `<circle class="emb-dot" data-word="${w}" cx="${sx(p.x)}" cy="${sy(p.y)}" r="${active ? 7 : isNbr ? 6 : 4.8}" fill="${col}" stroke="${active ? '#f8fafc' : isNbr ? '#bae6fd' : '#070a0f'}" stroke-width="${active ? 2 : 1.2}"/>`;
      out += `<text class="emb-dot" data-word="${w}" x="${sx(p.x) + 7}" y="${sy(p.y) + 3.5}" fill="${active || isNbr ? '#f8fafc' : '#cbd5e1'}" font-size="${active ? 11.2 : 10}" font-family="monospace">${w}</text>`;
    });

    if (extraCoord) {
      const ex = sx(extraCoord.x), ey = sy(extraCoord.y);
      out += `<circle cx="${ex}" cy="${ey}" r="10" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="1.5"/>`;
      out += `<text x="${ex}" y="${ey + 4.5}" text-anchor="middle" fill="#fde047" font-size="14">★</text>`;
      out += `<text x="${ex + 12}" y="${ey + 4}" fill="#fde047" font-size="10.5" font-weight="700" font-family="monospace">${esc(qSrc === 'mixer' ? 'mixer' : 'query')}</text>`;
    }
    svg.innerHTML = out;
    svg.querySelectorAll('.emb-dot').forEach(el => {
      el.addEventListener('click', () => {
        $('embA').value = el.dataset.word;
        $('embQuerySrc').value = 'vecA';
        renderEmb();
      });
    });

    // Similarity matrix heatmap (12 representative concepts)
    const hmWords = ['king', 'queen', 'man', 'woman', 'cat', 'dog', 'lion', 'neural', 'gpu', 'joy', 'apple', 'forest'];
    const hw = 640, hh = 310, ml = 68, mt = 44, cw = (hw - ml - 16) / hmWords.length, ch = (hh - mt - 12) / hmWords.length;
    let hm = '';
    hmWords.forEach((w, j) => {
      hm += `<text x="${ml + j * cw + cw / 2}" y="${mt - 8}" text-anchor="middle" fill="#94a3b8" font-size="9.8" font-family="monospace" transform="rotate(-22 ${ml + j * cw + cw / 2} ${mt - 8})">${w}</text>`;
    });
    hmWords.forEach((wi, i) => {
      hm += `<text x="${ml - 7}" y="${mt + i * ch + ch / 2 + 3}" text-anchor="end" fill="#cbd5e1" font-size="10" font-family="monospace">${wi}</text>`;
      hmWords.forEach((wj, j) => {
        const s = E.cosineSimilarity(E.CONCEPT_VECTORS[wi].v, E.CONCEPT_VECTORS[wj].v);
        const alpha = 0.08 + Math.max(0, s) * 0.85;
        const fill = s > 0.72 ? `rgba(52,211,153,${alpha.toFixed(2)})` : `rgba(56,189,248,${(alpha * 0.82).toFixed(2)})`;
        hm += `<rect x="${ml + j * cw + 1}" y="${mt + i * ch + 1}" width="${cw - 2}" height="${ch - 2}" rx="2" fill="${fill}"><title>${wi} vs ${wj}: cos = ${s.toFixed(3)}</title></rect>`;
        hm += `<text x="${ml + j * cw + cw / 2}" y="${mt + i * ch + ch / 2 + 3}" text-anchor="middle" fill="${s > 0.55 ? '#06101b' : '#cbd5e1'}" font-size="8.7" font-family="monospace">${s.toFixed(2)}</text>`;
      });
    });
    $('embHeatSvg').innerHTML = hm;
  }

  /* ==========================================================================
     LAB 8: TRANSFORMER SCALED DOT-PRODUCT SELF-ATTENTION
     ========================================================================== */
  let attnSeed = 42;
  let attnFocusRow = -1;
  let attnActiveMat = 'weights';

  function initAttnPresets() {
    $('attnPresets').innerHTML = E.ATTN_PRESETS.map(p =>
      `<button class="btn btn-xs" data-ap="${esc(p.text)}">${esc(p.id)}</button>`
    ).join('');
    $('attnPresets').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        $('attnText').value = b.dataset.ap;
        attnFocusRow = -1;
        renderAttn();
      });
    });
  }

  function renderAttn() {
    const raw = $('attnText').value.trim();
    const tokens = raw ? raw.split(/\s+/).filter(Boolean).slice(0, 10) : ['Hello'];
    const causal = $('attnCausal').checked;
    const res = E.computeSelfAttention(tokens, { dModel: 4, dK: 4, causal, seed: attnSeed });
    $('attnModeTag').className = causal ? 'tag warn' : 'tag ok';
    $('attnModeTag').textContent = causal ? 'Decoder (Causal Mask)' : 'Encoder (Bidirectional)';
    if (attnFocusRow >= res.tokens.length) attnFocusRow = -1;
    $('attnFocusTag').textContent = attnFocusRow >= 0 ? `Row: "${res.tokens[attnFocusRow]}"` : 'Row: All';

    // Heatmap SVG
    const n = res.tokens.length;
    const W = 440, H = 340, left = 72, top = 56;
    const cw = Math.min(48, (W - left - 18) / n);
    const ch = Math.min(40, (H - top - 24) / n);
    let hOut = '';
    for (let j = 0; j < n; j++) {
      hOut += `<text x="${left + j * cw + cw / 2}" y="${top - 10}" fill="#94a3b8" font-size="10.5" text-anchor="middle" font-family="monospace">${esc(res.tokens[j].slice(0, 6))}</text>`;
    }
    for (let i = 0; i < n; i++) {
      const isFoc = attnFocusRow === i;
      hOut += `<text data-row="${i}" style="cursor:pointer" x="${left - 8}" y="${top + i * ch + ch / 2 + 4}" fill="${isFoc ? '#fde68a' : '#cbd5e1'}" font-weight="${isFoc ? '700' : '400'}" font-size="11" text-anchor="end" font-family="monospace">${esc(res.tokens[i].slice(0, 8))}</text>`;
      for (let j = 0; j < n; j++) {
        const w = res.weights[i][j];
        const masked = causal && j > i;
        const fill = masked ? '#0b0f17' : `rgba(56,189,248,${(0.08 + w * 0.9).toFixed(2)})`;
        const stroke = isFoc ? '#fde68a' : '#1e293b';
        hOut += `<rect data-row="${i}" style="cursor:pointer" x="${left + j * cw}" y="${top + i * ch}" width="${cw - 1}" height="${ch - 1}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="${isFoc ? 1.5 : 0.8}"/>`;
        hOut += `<text data-row="${i}" style="cursor:pointer" x="${left + j * cw + cw / 2}" y="${top + i * ch + ch / 2 + 3.5}" fill="${masked ? '#334155' : w > 0.45 ? '#06101b' : '#e2e8f0'}" font-size="${n > 7 ? 8.5 : 10}" font-family="monospace" text-anchor="middle">${masked ? '—' : w.toFixed(2)}</text>`;
      }
    }
    $('attnHeatSvg').innerHTML = hOut;
    $('attnHeatSvg').querySelectorAll('[data-row]').forEach(el => {
      el.addEventListener('click', () => {
        const rIdx = Number(el.dataset.row);
        attnFocusRow = attnFocusRow === rIdx ? -1 : rIdx;
        renderAttn();
      });
    });

    // Token-to-Token Flow SVG
    const lx = 88, rx = 352;
    const spanY = H - 56;
    const ty = (i) => 28 + ((i + 0.5) / n) * spanY;
    let aOut = '';
    for (let i = 0; i < n; i++) {
      if (attnFocusRow >= 0 && attnFocusRow !== i) continue;
      for (let j = 0; j < n; j++) {
        const w = res.weights[i][j];
        if (w < 0.03) continue;
        const op = E.clamp(w * 1.1, 0.08, 0.96);
        const sw = E.clamp(w * 6.5, 0.6, 5.5);
        aOut += `<line x1="${lx + 10}" y1="${ty(i)}" x2="${rx - 10}" y2="${ty(j)}" stroke="${attnFocusRow === i ? '#fde68a' : '#38bdf8'}" stroke-opacity="${op.toFixed(2)}" stroke-width="${sw.toFixed(1)}"/>`;
      }
    }
    for (let i = 0; i < n; i++) {
      aOut += `<text x="${lx}" y="${ty(i) + 4}" fill="${attnFocusRow === i ? '#fde68a' : '#e2e8f0'}" font-size="11.5" text-anchor="end" font-family="monospace">${esc(res.tokens[i])}</text>`;
      aOut += `<circle cx="${lx + 10}" cy="${ty(i)}" r="4" fill="#38bdf8"/>`;
      aOut += `<circle cx="${rx - 10}" cy="${ty(i)}" r="4" fill="#818cf8"/>`;
      aOut += `<text x="${rx}" y="${ty(i) + 4}" fill="#cbd5e1" font-size="11.5" font-family="monospace">${esc(res.tokens[i])}</text>`;
    }
    aOut += `<text x="${lx}" y="18" fill="#64748b" font-size="10" text-anchor="end" font-family="monospace">Query (Q)</text>`;
    aOut += `<text x="${rx}" y="18" fill="#64748b" font-size="10" font-family="monospace">Key/Value (K,V)</text>`;
    $('attnArcSvg').innerHTML = aOut;

    // Matrix readout
    const matMap = { weights: res.weights, scaled: res.scaledScores, raw: res.rawScores, output: res.output };
    const mat = matMap[attnActiveMat] || res.weights;
    const isOut = attnActiveMat === 'output';
    let t = '<table class="mat-tbl"><thead><tr><th>Token</th>';
    const cols = isOut ? ['d₀', 'd₁', 'd₂', 'd₃'] : res.tokens;
    cols.forEach(c => { t += `<th>${esc(c)}</th>`; });
    if (attnActiveMat === 'weights') t += '<th>Row Σ</th>';
    t += '</tr></thead><tbody>';
    mat.forEach((row, i) => {
      t += `<tr><td class="row-lbl">${esc(res.tokens[i])}</td>`;
      row.forEach((v, j) => {
        t += `<td>${(attnActiveMat !== 'output' && causal && j > i) ? '−∞' : fmt(v, 3)}</td>`;
      });
      if (attnActiveMat === 'weights') {
        const s = row.reduce((a, b) => a + b, 0);
        t += `<td style="color:#34d399;font-weight:700">${fmt(s, 3)}</td>`;
      }
      t += '</tr>';
    });
    $('attnMatWrap').innerHTML = t + '</tbody></table>';
  }

  /* ==========================================================================
     LAB 9: LLM SCALING, VRAM & ALGORITHM ADVISOR
     ========================================================================== */
  function renderScale() {
    const r = E.computeLLMScaling({
      paramsB: $('scParams').value,
      precision: $('scPrec').value,
      seqLen: $('scSeq').value,
      batchSize: $('scBatch').value,
      layers: $('scLayers').value,
      kvHeads: $('scKvHeads').value,
      headDim: $('scHeadDim').value,
      tokensB: $('scTokens').value
    });

    $('scKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Model Weights</span><span class="kpi-value accent">${r.weightsGB.toFixed(2)} GB</span><span class="kpi-sub">${r.weightsGiB.toFixed(2)} GiB</span></div>
      <div class="kpi-card"><span class="kpi-label">KV Cache</span><span class="kpi-value" style="color:#c084fc">${r.kvGB.toFixed(2)} GB</span><span class="kpi-sub">seq=${r.seqLen}, b=${r.batchSize}</span></div>
      <div class="kpi-card"><span class="kpi-label">Total Infer VRAM</span><span class="kpi-value ok">${r.totalInferGB.toFixed(2)} GB</span></div>
      <div class="kpi-card"><span class="kpi-label">Chinchilla Optimal</span><span class="kpi-value warn">${r.chinchillaTokensB.toFixed(0)} B</span><span class="kpi-sub">tokens (20×N)</span></div>`;

    const tot = Math.max(0.01, r.totalInferGB);
    $('scBarW').style.width = `${(r.weightsGB / tot) * 100}%`;
    $('scBarKV').style.width = `${(r.kvGB / tot) * 100}%`;
    $('scBarOH').style.width = `${(r.overheadGB / tot) * 100}%`;
    $('scGpuTag').textContent = r.fitsSingle;
    $('scLegend').innerHTML = `
      <span><span class="leg-dot" style="background:#38bdf8"></span>Weights ${r.weightsGB.toFixed(1)} GB</span>
      <span><span class="leg-dot" style="background:#c084fc"></span>KV Cache ${r.kvGB.toFixed(1)} GB</span>
      <span><span class="leg-dot" style="background:#fbbf24"></span>Activations/OH ${r.overheadGB.toFixed(1)} GB</span>`;
    $('scDetails').innerHTML = `
      <div><span>Training FLOPs (6·N·D)</span><code>${r.trainFlops.toExponential(2)} FLOPs</code></div>
      <div><span>Est. H100 BF16 hours (35% MFU)</span><code>${Math.round(r.h100Hours).toLocaleString()} GPU-hrs</code></div>
      <div><span>AdamW full-train memory (~16 B/p)</span><code>${r.trainStatesGB.toFixed(1)} GB</code></div>
      <div><span>Bytes / param (${r.precision})</span><code>${r.bpp} B</code></div>`;

    // Advisor
    const adv = E.adviseAlgorithm({
      task: $('advTask').value,
      dataType: $('advData').value,
      size: $('advSize').value,
      explain: $('advExplain').value
    });
    $('advOut').innerHTML = `
      <div class="tag ok mb-8">Recommended</div>
      <h3>${esc(adv.primary)}</h3>
      <p class="small" style="margin:6px 0;color:#cbd5e1">${esc(adv.why)}</p>
      <div class="small muted"><strong>Strong alternative:</strong> ${esc(adv.alt)}</div>`;
  }

  /* ==========================================================================
     MODALS: TUTORIAL (18), REFERENCE, COMMAND PALETTE
     ========================================================================== */
  const TUT_KEY = 'ml_studio_tut_done_v1';
  let tutIdx = 0;
  let tutDone = new Set();
  try { tutDone = new Set(JSON.parse(localStorage.getItem(TUT_KEY) || '[]')); } catch (e) {}

  function saveTut() {
    try { localStorage.setItem(TUT_KEY, JSON.stringify(Array.from(tutDone))); } catch (e) {}
  }

  function renderTutorial() {
    const list = window.ML_TUTORIAL || [];
    const lesson = list[tutIdx] || list[0];
    if (!lesson) return;
    const pct = list.length ? (tutDone.size / list.length) * 100 : 0;
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgText').textContent = `${tutDone.size} / ${list.length} done`;
    $('tutMeta').textContent = `${tutIdx + 1} / ${list.length}`;

    $('tutNavList').innerHTML = list.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${l.level} · ${l.lab.toUpperCase()}</span>
      </button>`).join('');
    $('tutNavList').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { tutIdx = Number(b.dataset.ti); renderTutorial(); });
    });

    const isDone = tutDone.has(lesson.id);
    $('tutContent').innerHTML = `
      <span class="tag ${lesson.level === 'Beginner' ? 'ok' : lesson.level === 'Intermediate' ? '' : lesson.level === 'Advanced' ? 'purple' : 'warn'}">${lesson.level}</span>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.html}
      <div class="tut-done-bar">
        <label class="check-row"><input type="checkbox" id="tutDoneChk" ${isDone ? 'checked' : ''} /> Mark lesson complete</label>
        <span class="small muted">Linked lab: <strong>${esc(LAB_META[lesson.lab] || lesson.lab)}</strong></span>
      </div>`;
    $('tutDoneChk').addEventListener('change', (ev) => {
      if (ev.target.checked) tutDone.add(lesson.id); else tutDone.delete(lesson.id);
      saveTut();
      renderTutorial();
    });
    $('tutPrev').disabled = tutIdx === 0;
    $('tutNext').disabled = tutIdx === list.length - 1;
    $('tutOpenLab').onclick = () => {
      closeModal('tutModal');
      switchView(lesson.lab);
      toast(`Opened ${LAB_META[lesson.lab]}`);
    };
  }

  function renderReference(query = '') {
    const q = query.trim().toLowerCase();
    const sections = window.ML_REFERENCE || [];
    let matches = 0;
    const html = sections.map(sec => {
      const rows = sec.rows.filter(r => !q || sec.section.toLowerCase().includes(q) || r.some(c => c.toLowerCase().includes(q)));
      if (!rows.length) return '';
      matches += rows.length;
      return `<div>
        <div class="ref-section-title">${esc(sec.section)}</div>
        <div class="table-wrap"><table class="mono-table">
          <thead><tr>${sec.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>
      </div>`;
    }).join('');
    $('refBody').innerHTML = html || '<div class="muted">No matching reference items.</div>';
    $('refCount').textContent = `${matches} items`;
  }

  function buildPaletteItems() {
    const items = LAB_IDS.map((id, i) => ({
      cat: `Lab ${i + 1}`,
      title: LAB_META[id],
      action: () => switchView(id)
    }));
    (window.ML_TUTORIAL || []).forEach((l, i) => {
      items.push({
        cat: `Lesson ${i + 1}`,
        title: l.title,
        action: () => { tutIdx = i; openModal('tutModal'); renderTutorial(); }
      });
    });
    items.push({ cat: 'Modal', title: 'Open Quick Reference Cheat Sheet', action: () => { openModal('refModal'); renderReference(); } });
    return items;
  }

  function renderPalette(query = '') {
    const q = query.trim().toLowerCase();
    const filtered = buildPaletteItems().filter(it => !q || it.title.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q));
    $('palList').innerHTML = filtered.slice(0, 18).map((it, i) =>
      `<button class="pal-item ${i === 0 ? 'active' : ''}" data-pi="${i}"><span>${esc(it.title)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`
    ).join('');
    $('palList').querySelectorAll('button').forEach((btn, i) => {
      btn.addEventListener('click', () => { closeModal('palModal'); filtered[i].action(); });
    });
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
    if (id === 'refModal') $('refSearch').focus({ preventScroll: true });
    if (id === 'palModal') { $('palInput').value = ''; renderPalette(''); $('palInput').focus({ preventScroll: true }); }
  }
  function closeModal(id) { $(id).classList.add('hidden'); }

  /* ==========================================================================
     BOOTSTRAP & EVENT WIRING
     ========================================================================== */
  function init() {
    // Sidebar & topbar
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnTutorial').addEventListener('click', () => { openModal('tutModal'); renderTutorial(); });
    $('btnRef').addEventListener('click', () => { openModal('refModal'); renderReference(''); });
    $('btnPalette').addEventListener('click', () => openModal('palModal'));

    document.querySelectorAll('[data-close]').forEach(b => {
      b.addEventListener('click', () => closeModal(b.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach(bd => {
      bd.addEventListener('click', (ev) => { if (ev.target === bd) bd.classList.add('hidden'); });
    });
    $('tutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
    $('tutNext').addEventListener('click', () => { if (tutIdx < window.ML_TUTORIAL.length - 1) { tutIdx++; renderTutorial(); } });
    $('tutResetProg').addEventListener('click', () => { tutDone.clear(); saveTut(); renderTutorial(); });
    $('refSearch').addEventListener('input', (ev) => renderReference(ev.target.value));
    $('palInput').addEventListener('input', (ev) => renderPalette(ev.target.value));

    // Lab 1: GD
    $('gdFunc').addEventListener('change', () => gdInit($('gdFunc').value, false));
    $('gdLr').addEventListener('input', () => {
      const lr = Number($('gdLr').value);
      $('gdLrVal').textContent = lr.toFixed(3);
      if (gdRunner) gdRunner.lr = lr;
      gdInit($('gdFunc').value, true);
    });
    $('gdStep').addEventListener('click', () => { gdStop(); gdRunner.step(); renderGD(); });
    $('gdPlay').addEventListener('click', gdTogglePlay);
    $('gdReset').addEventListener('click', () => gdInit($('gdFunc').value, true));
    gdInit('bowl2d', false);

    // Lab 2: Reg
    document.querySelectorAll('[data-reg-mode]').forEach(b => {
      b.addEventListener('click', () => {
        regMode = b.dataset.regMode;
        document.querySelectorAll('[data-reg-mode]').forEach(x => x.classList.toggle('active', x === b));
        regBuildPresets();
        regResetWeights();
      });
    });
    document.querySelectorAll('[data-reg-cls]').forEach(b => {
      b.addEventListener('click', () => {
        regClickCls = Number(b.dataset.regCls);
        document.querySelectorAll('[data-reg-cls]').forEach(x => x.classList.toggle('active', x === b));
        renderReg();
      });
    });
    $('regLr').addEventListener('input', () => { $('regLrVal').textContent = Number($('regLr').value).toFixed(2); });
    $('regStep').addEventListener('click', () => { regStop(); regDoStep(1); });
    $('regPlay').addEventListener('click', () => {
      if (regTimer) { regStop(); return; }
      $('regPlay').innerHTML = '&#10074;&#10074; Pause';
      regTimer = setInterval(() => regDoStep(3), 55);
    });
    $('regReset').addEventListener('click', regResetWeights);
    $('regCanvas').addEventListener('click', (ev) => {
      const p = canvasCoords($('regCanvas'), ev);
      const x = (p.x / $('regCanvas').width) * 10 - 5;
      const y = 5 - (p.y / $('regCanvas').height) * 10;
      if (regMode === 'linear') regLinPts.push({ x, y });
      else regLogPts.push({ x, y, c: regClickCls });
      renderReg();
    });
    regBuildPresets();
    regResetWeights();

    // Lab 3: NN
    ['nnDataset', 'nnAct', 'nnHidden'].forEach(id => $(id).addEventListener('change', nnReset));
    $('nnHidden').addEventListener('input', () => { $('nnHiddenVal').textContent = $('nnHidden').value; });
    $('nnLr').addEventListener('input', () => { $('nnLrVal').textContent = Number($('nnLr').value).toFixed(3); });
    $('nnL2').addEventListener('input', () => { $('nnL2Val').textContent = Number($('nnL2').value).toFixed(3); });
    $('nnStep').addEventListener('click', () => { nnStop(); nnTrainStep(1); });
    $('nnPlay').addEventListener('click', () => {
      if (nnTimer) { nnStop(); return; }
      $('nnPlay').innerHTML = '&#10074;&#10074; Pause';
      nnTimer = setInterval(() => nnTrainStep(4), 45);
    });
    $('nnReset').addEventListener('click', nnReset);

    // Lab 4: CLS
    document.querySelectorAll('[data-cls-mode]').forEach(b => {
      b.addEventListener('click', () => {
        clsMode = b.dataset.clsMode;
        document.querySelectorAll('[data-cls-mode]').forEach(x => x.classList.toggle('active', x === b));
        if (clsMode === 'kmeans') clsResetKm();
        renderCls();
      });
    });
    document.querySelectorAll('[data-cls-c]').forEach(b => {
      b.addEventListener('click', () => {
        clsAddC = Number(b.dataset.clsC);
        document.querySelectorAll('[data-cls-c]').forEach(x => x.classList.toggle('active', x === b));
      });
    });
    $('clsPresetBlobs').addEventListener('click', () => { clsPts = E.clsPreset('blobs'); clsResetKm(); renderCls(); });
    $('clsPresetMoons').addEventListener('click', () => { clsPts = E.clsPreset('moons'); clsResetKm(); renderCls(); });
    $('clsClearPts').addEventListener('click', () => { clsPts = []; kmState.centroids = []; kmState.assignments = []; renderCls(); });
    ['clsK', 'clsMetric', 'clsDepth', 'clsCrit'].forEach(id => $(id).addEventListener('input', renderCls));
    $('clsKmK').addEventListener('input', () => { clsResetKm(); renderCls(); });
    $('kmStepBtn').addEventListener('click', () => {
      if (!clsPts.length) return;
      if (kmState.phase === 'assign') E.kMeansAssign(clsPts, kmState);
      else E.kMeansUpdate(clsPts, kmState);
      renderCls();
    });
    $('kmResetBtn').addEventListener('click', () => { clsResetKm(); renderCls(); });
    $('clsCanvas').addEventListener('click', (ev) => {
      const p = canvasCoords($('clsCanvas'), ev);
      const x = (p.x / $('clsCanvas').width) * 4 - 2;
      const y = 2 - (p.y / $('clsCanvas').height) * 4;
      clsPts.push({ x, y, c: clsAddC });
      if (clsMode === 'kmeans') E.kMeansAssign(clsPts, kmState);
      renderCls();
    });

    // Lab 5: Metrics
    document.querySelectorAll('[data-met-preset]').forEach(b => {
      b.addEventListener('click', () => loadMetPreset(b.dataset.metPreset));
    });
    $('metThr').addEventListener('input', () => { metManual = false; syncCmFromThreshold(); renderMetrics(); });
    ['cmTP', 'cmFP', 'cmFN', 'cmTN'].forEach(id => $(id).addEventListener('input', () => { metManual = true; renderMetrics(); }));

    // Lab 6: Poly
    ['polyDeg', 'polyLam'].forEach(id => $(id).addEventListener('input', renderPoly));
    $('polyNoise').addEventListener('input', () => { polyData = E.polyDataset(Number($('polyNoise').value), polySeed); renderPoly(); });
    $('polyResample').addEventListener('click', () => { polySeed += 17; polyData = E.polyDataset(Number($('polyNoise').value), polySeed); renderPoly(); });

    // Lab 7: Embeddings Visualizer & Tokenizer
    initEmbSelects();
    $('tokInput').addEventListener('input', renderEmb);
    $('embSentence').addEventListener('input', () => { $('embQuerySrc').value = 'sentence'; renderEmb(); });
    ['embA', 'embB', 'anaA', 'anaB', 'anaC', 'embProjMode', 'embAxisX', 'embAxisY', 'embMetric', 'embK', 'embQuerySrc', 'embShowKnn', 'embShowAnalogy'].forEach(id => {
      $(id).addEventListener('change', renderEmb);
    });
    document.querySelectorAll('[data-mix-preset]').forEach(b => {
      b.addEventListener('click', () => applyMixerPreset(b.dataset.mixPreset));
    });

    // Lab 8: Attention
    initAttnPresets();
    $('attnText').addEventListener('input', () => { attnFocusRow = -1; renderAttn(); });
    $('attnCausal').addEventListener('change', renderAttn);
    $('attnSeedBtn').addEventListener('click', () => { attnSeed += 19; renderAttn(); });
    document.querySelectorAll('#attnMatTabs .subtab-btn').forEach(b => {
      b.addEventListener('click', () => {
        attnActiveMat = b.dataset.mat;
        document.querySelectorAll('#attnMatTabs .subtab-btn').forEach(x => x.classList.toggle('active', x === b));
        renderAttn();
      });
    });

    // Lab 9: Scaling & Advisor
    ['scParams', 'scPrec', 'scSeq', 'scBatch', 'scLayers', 'scKvHeads', 'scHeadDim', 'scTokens', 'advTask', 'advData', 'advSize', 'advExplain'].forEach(id => {
      $(id).addEventListener('input', renderScale);
      $(id).addEventListener('change', renderScale);
    });
    document.querySelectorAll('[data-llm-preset]').forEach(b => {
      b.addEventListener('click', () => {
        const p = b.dataset.llmPreset;
        if (p === '7b') { $('scParams').value = 7; $('scLayers').value = 32; $('scKvHeads').value = 32; $('scHeadDim').value = 128; $('scTokens').value = 140; $('scSeq').value = 4096; }
        if (p === '8b') { $('scParams').value = 8; $('scLayers').value = 32; $('scKvHeads').value = 8; $('scHeadDim').value = 128; $('scTokens').value = 15000; $('scSeq').value = 8192; }
        if (p === '70b') { $('scParams').value = 70; $('scLayers').value = 80; $('scKvHeads').value = 8; $('scHeadDim').value = 128; $('scTokens').value = 15000; $('scSeq').value = 8192; }
        renderScale();
      });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (ev) => {
      const tag = (ev.target && ev.target.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        openModal('palModal');
        return;
      }
      if (ev.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach(closeModal);
        return;
      }
      if (typing) return;
      if (ev.key === '?') { openModal('refModal'); renderReference(''); return; }
      const n = Number(ev.key);
      if (n >= 1 && n <= 9) switchView(LAB_IDS[n - 1]);
    });

    // Initial render
    loadMetPreset('balanced');
    renderGD();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
