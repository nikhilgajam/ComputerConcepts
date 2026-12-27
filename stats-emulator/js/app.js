/* ============================================================================
   Queueing Theory, Experimentation & Metrics Studio — Application & SVG Wiring
   Zero-dependency, 100% offline. Consumes window.StatsEngines, STATS_REFERENCE,
   and STATS_TUTORIAL.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.StatsEngines;
  const REF = window.STATS_REFERENCE || [];
  const TUT = window.STATS_TUTORIAL || [];
  const VIEWS = ['queue', 'sim', 'ab', 'size', 'peek', 'funnel', 'mc', 'paradox'];
  const LS_KEY = 'stats_studio_tut_done_v1';

  /* ----------------------------- DOM Helpers ------------------------------ */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
  const fmt = (n, d = 2) => Number.isFinite(n) ? Number(n).toFixed(d) : '∞';
  const fmtPct = (n, d = 1) => Number.isFinite(n) ? (n * 100).toFixed(d) + '%' : '—';
  const fmtInt = (n) => Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '∞';
  const fmtMoney = (n) => '$' + Math.round(n).toLocaleString('en-US');

  function toast(msg, kind = '') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2400);
  }

  function kpiHtml(items) {
    return items.map((k) => `
      <div class="kpi-card">
        <div class="kpi-label">${esc(k.label)}</div>
        <div class="kpi-value${k.cls ? ' ' + k.cls : ''}">${esc(k.value)}</div>
        <div class="kpi-sub">${esc(k.sub || '')}</div>
      </div>`).join('');
  }

  function kvHtml(rows) {
    return rows.map((r) => `<div><span>${esc(r[0])}</span><code>${esc(r[1])}</code></div>`).join('');
  }

  function svgAxes({ w, h, pad, xMin, xMax, yMin, yMax, xLabel, yLabel, xFmt, yFmt, xTicks = 5, yTicks = 5 }) {
    const iw = w - pad.l - pad.r;
    const ih = h - pad.t - pad.b;
    const sx = (x) => pad.l + ((x - xMin) / Math.max(1e-12, xMax - xMin)) * iw;
    const sy = (y) => pad.t + ih - ((y - yMin) / Math.max(1e-12, yMax - yMin)) * ih;
    let g = '';
    for (let i = 0; i <= yTicks; i++) {
      const yv = yMin + ((yMax - yMin) * i) / yTicks;
      const py = sy(yv);
      g += `<line x1="${pad.l}" y1="${py.toFixed(1)}" x2="${w - pad.r}" y2="${py.toFixed(1)}" stroke="#1e293b" stroke-width="1"/>`;
      g += `<text x="${pad.l - 8}" y="${(py + 4).toFixed(1)}" text-anchor="end" font-family="monospace" font-size="10.5" fill="#94a3b8">${esc(yFmt ? yFmt(yv) : yv.toFixed(1))}</text>`;
    }
    for (let i = 0; i <= xTicks; i++) {
      const xv = xMin + ((xMax - xMin) * i) / xTicks;
      const px = sx(xv);
      g += `<line x1="${px.toFixed(1)}" y1="${pad.t}" x2="${px.toFixed(1)}" y2="${h - pad.b}" stroke="#162032" stroke-width="1"/>`;
      g += `<text x="${px.toFixed(1)}" y="${h - pad.b + 16}" text-anchor="middle" font-family="monospace" font-size="10.5" fill="#94a3b8">${esc(xFmt ? xFmt(xv) : xv.toFixed(1))}</text>`;
    }
    g += `<line x1="${pad.l}" y1="${h - pad.b}" x2="${w - pad.r}" y2="${h - pad.b}" stroke="#334155" stroke-width="1.2"/>`;
    g += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${h - pad.b}" stroke="#334155" stroke-width="1.2"/>`;
    if (xLabel) g += `<text x="${pad.l + iw / 2}" y="${h - 8}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#cbd5e1">${esc(xLabel)}</text>`;
    if (yLabel) g += `<text x="14" y="${pad.t + ih / 2}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#cbd5e1" transform="rotate(-90 14 ${pad.t + ih / 2})">${esc(yLabel)}</text>`;
    return { g, sx, sy, iw, ih };
  }

  function renderHistogramSvg(svgId, hist, opts) {
    const svg = $(svgId);
    const w = opts.w || 640;
    const h = opts.h || 280;
    const pad = { l: 52, r: 20, t: 22, b: 40 };
    if (!hist || !hist.length) {
      svg.innerHTML = `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" fill="#94a3b8" font-size="13">No samples</text>`;
      return;
    }
    const xMin = hist[0].x0;
    const xMax = hist[hist.length - 1].x1;
    const maxCount = Math.max(1, ...hist.map((b) => b.count));
    const ax = svgAxes({
      w, h, pad, xMin, xMax, yMin: 0, yMax: maxCount * 1.12,
      xLabel: opts.xLabel || 'Value',
      yLabel: opts.yLabel || 'Count',
      xFmt: opts.xFmt || ((v) => v.toFixed(0)),
      yFmt: (v) => Math.round(v)
    });
    let body = ax.g;
    const bw = Math.max(2, ax.iw / hist.length - 2);
    hist.forEach((b) => {
      const px = ax.sx(b.x0) + 1;
      const py = ax.sy(b.count);
      const bh = Math.max(0, h - pad.b - py);
      body += `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${opts.color || '#38bdf8'}" opacity="0.72"/>`;
    });
    (opts.markers || []).forEach((m) => {
      if (!Number.isFinite(m.x) || m.x < xMin || m.x > xMax) return;
      const mx = ax.sx(m.x);
      body += `<line x1="${mx.toFixed(1)}" y1="${pad.t}" x2="${mx.toFixed(1)}" y2="${h - pad.b}" stroke="${m.color}" stroke-width="2" stroke-dasharray="${m.dash || '4,3'}"/>`;
      body += `<text x="${(mx + (m.dx || 4)).toFixed(1)}" y="${pad.t + (m.dy || 13)}" text-anchor="${m.anchor || 'start'}" font-family="monospace" font-size="10.5" font-weight="700" fill="${m.color}">${esc(m.label)}</text>`;
    });
    svg.innerHTML = body;
  }

  /* ----------------------------- Navigation ------------------------------- */
  let currentView = 'queue';
  function switchView(view) {
    if (!VIEWS.includes(view)) return;
    currentView = view;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.view').forEach((el) => {
      el.classList.toggle('active', el.id === 'view-' + view);
    });
  }

  /* ========================== LAB 1: QUEUEING ============================= */
  function renderQueueLab() {
    const lambda = parseFloat($('qLambda').value);
    const mu = parseFloat($('qMu').value);
    const c = parseInt($('qServers').value, 10);
    $('qLamVal').textContent = lambda.toFixed(1);
    $('qMuVal').textContent = mu.toFixed(1);
    $('qCVal').textContent = String(c);
    $('qModelTag').textContent = c === 1 ? 'M/M/1' : `M/M/${c} (Erlang-C)`;

    const res = c === 1 ? E.mm1(lambda, mu) : E.mmc(lambda, mu, c);
    const md = c === 1 ? E.md1(lambda, mu) : null;

    const banner = $('qStatusBanner');
    if (!res.stable) {
      banner.className = 'status-banner err';
      $('qStatusText').textContent = `UNSTABLE (ρ = ${res.rho.toFixed(2)} ≥ 1.00) — QUEUE GROWS WITHOUT BOUND`;
      $('qLittleSummary').textContent = `Need λ < ${(c * mu).toFixed(1)} req/s or at least c = ${Math.floor(lambda / mu) + 1} servers.`;
      $('qLittleBadge').textContent = 'UNSTABLE';
      $('qLittleBadge').className = 'tag err';
    } else if (res.rho >= 0.8) {
      banner.className = 'status-banner warn';
      $('qStatusText').textContent = `HIGH UTILIZATION (ρ = ${fmtPct(res.rho)}) — HOCKEY-STICK ZONE`;
      $('qLittleSummary').textContent = `|L − λ·W| = ${res.littleDiffL.toExponential(1)}`;
      $('qLittleBadge').textContent = 'EXACT';
      $('qLittleBadge').className = 'tag ok';
    } else {
      banner.className = 'status-banner ok';
      $('qStatusText').textContent = `STABLE HEADROOM (ρ = ${fmtPct(res.rho)})`;
      $('qLittleSummary').textContent = `|L − λ·W| = ${res.littleDiffL.toExponential(1)}`;
      $('qLittleBadge').textContent = 'EXACT';
      $('qLittleBadge').className = 'tag ok';
    }

    $('qKpis').innerHTML = kpiHtml([
      { label: 'Utilization ρ', value: fmtPct(res.rho), sub: `λ / (c·μ) = ${lambda}/${c * mu}`, cls: !res.stable ? 'err' : res.rho >= 0.8 ? 'warn' : 'ok' },
      { label: 'Prob. Wait C(c,a)', value: fmtPct(res.erlangC), sub: res.stable ? `Idle P₀ = ${fmtPct(res.p0)}` : 'Always queues', cls: res.erlangC > 0.5 ? 'warn' : 'accent' },
      { label: 'System Size L', value: fmt(res.L, 2), sub: `Queue Lq = ${fmt(res.Lq, 2)}`, cls: !res.stable ? 'err' : '' },
      { label: 'Mean Latency W', value: res.stable ? `${fmt(res.W, 3)} s` : '∞', sub: `Wait Wq = ${res.stable ? fmt(res.Wq, 3) + ' s' : '∞'}`, cls: !res.stable ? 'err' : '' },
      { label: 'Service Time 1/μ', value: `${fmt(1 / mu, 3)} s`, sub: res.stable ? `Latency / Service = ${fmt(res.W * mu, 2)}×` : 'Saturated' }
    ]);

    $('qBreakdown').innerHTML = kvHtml([
      ['Offered Load (a = λ/μ)', `${fmt(res.offeredLoad, 2)} Erlangs`],
      ['Capacity (c·μ)', `${fmt(c * mu, 1)} req/s`],
      ['P(all servers idle) P₀', fmtPct(res.p0, 2)],
      ['Erlang-C P(wait > 0)', fmtPct(res.erlangC, 2)],
      ['Little L vs λ·W', res.stable ? `${fmt(res.L, 4)} vs ${fmt(res.littleCheckL, 4)}` : '∞'],
      ['Little Lq vs λ·Wq', res.stable ? `${fmt(res.Lq, 4)} vs ${fmt(res.littleCheckLq, 4)}` : '∞'],
      ['M/D/1 W (const. svc)', md ? (md.stable ? `${fmt(md.W, 3)} s (Wq half!)` : '∞') : 'Applies when c = 1']
    ]);

    if (!res.stable) {
      $('qInsight').className = 'callout err mt-12';
      $('qInsight').innerHTML = `<strong>Overloaded:</strong> Arrivals exceed total service capacity. Add servers to at least <strong>c = ${Math.floor(lambda / mu) + 1}</strong> or shed load below <strong>${(c * mu).toFixed(1)} req/s</strong>.`;
    } else if (c === 1 && md) {
      $('qInsight').className = 'callout mt-12';
      $('qInsight').innerHTML = `<strong>Variance Check:</strong> Replacing exponential service with constant service (<code>M/D/1</code>) cuts queue wait from <strong>${fmt(res.Wq * 1000, 1)} ms</strong> to <strong>${fmt(md.Wq * 1000, 1)} ms</strong> (exactly 50%).`;
    } else {
      const sharded = E.mm1(lambda / c, mu);
      $('qInsight').className = 'callout ok mt-12';
      $('qInsight').innerHTML = `<strong>Pooling Win:</strong> One shared queue (<code>M/M/${c}</code>) gives <strong>Wq = ${fmt(res.Wq * 1000, 1)} ms</strong> vs <strong>${fmt(sharded.Wq * 1000, 1)} ms</strong> for ${c} isolated <code>M/M/1</code> shards.`;
    }

    // Hockey-stick curve SVG
    const curve = E.queueHockeyCurve(mu, c, 0.96, 90);
    const maxW = Math.min(2.5 / mu * 10, Math.max(...curve.map((p) => p.W)) * 1.05);
    const yCap = Math.max(curve[curve.length - 1].W * 1.05, 1.5 / mu);
    const w = 820, h = 320, pad = { l: 58, r: 22, t: 22, b: 42 };
    const ax = svgAxes({
      w, h, pad, xMin: 0, xMax: 1, yMin: 0, yMax: yCap,
      xLabel: 'System Utilization (ρ = λ / c·μ)',
      yLabel: 'Mean Total Time W (s)',
      xFmt: (v) => Math.round(v * 100) + '%',
      yFmt: (v) => v.toFixed(2)
    });
    let body = ax.g;
    // Highlight 80% danger zone
    const x80 = ax.sx(0.8);
    body += `<rect x="${x80.toFixed(1)}" y="${pad.t}" width="${(w - pad.r - x80).toFixed(1)}" height="${ax.ih.toFixed(1)}" fill="#fb7185" opacity="0.08"/>`;
    body += `<line x1="${x80.toFixed(1)}" y1="${pad.t}" x2="${x80.toFixed(1)}" y2="${h - pad.b}" stroke="#fb7185" stroke-width="1" stroke-dasharray="4,4"/>`;
    body += `<text x="${(x80 + 5).toFixed(1)}" y="${pad.t + 13}" font-family="monospace" font-size="10" fill="#fb7185">80% knee</text>`;

    const mmPath = curve.map((p, i) => `${i ? 'L' : 'M'}${ax.sx(p.rho).toFixed(1)},${ax.sy(Math.min(yCap, p.W)).toFixed(1)}`).join(' ');
    body += `<path d="${mmPath}" fill="none" stroke="#38bdf8" stroke-width="2.6"/>`;

    if (c === 1) {
      const mdPath = curve.map((p, i) => `${i ? 'L' : 'M'}${ax.sx(p.rho).toFixed(1)},${ax.sy(Math.min(yCap, p.md1W)).toFixed(1)}`).join(' ');
      body += `<path d="${mdPath}" fill="none" stroke="#34d399" stroke-width="2" stroke-dasharray="6,3"/>`;
    }

    if (res.stable && res.rho <= 0.99) {
      const cx = ax.sx(res.rho);
      const cy = ax.sy(Math.min(yCap, res.W));
      body += `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${h - pad.b}" stroke="#fb7185" stroke-width="1.2" stroke-dasharray="3,3"/>`;
      body += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="#fb7185" stroke="#f8fafc" stroke-width="1.5"/>`;
      body += `<text x="${Math.min(w - 115, cx + 9).toFixed(1)}" y="${Math.max(pad.t + 16, cy - 8).toFixed(1)}" font-family="monospace" font-size="11" font-weight="700" fill="#fda4af">ρ=${fmtPct(res.rho, 0)}, W=${fmt(res.W, 2)}s</text>`;
    }
    void maxW;
    $('qHockeySvg').innerHTML = body;
  }

  /* ========================== LAB 2: SIMULATOR ============================ */
  function runSimLab() {
    const opts = {
      lambda: parseFloat($('simLambda').value) || 8,
      mu: parseFloat($('simMu').value) || 10,
      c: parseInt($('simC').value, 10) || 1,
      numRequests: parseInt($('simN').value, 10) || 1500,
      maxQueue: parseInt($('simMaxQ').value, 10) || 0,
      arrivalType: $('simArrival').value,
      serviceType: $('simService').value,
      seed: parseInt($('simSeed').value, 10) || 42
    };
    const r = E.simulateQueue(opts);
    $('simTag').textContent = `Seed ${opts.seed} · ${opts.arrivalType}/${opts.serviceType}`;
    $('simDropMeta').textContent = `${r.dropped} drops (${fmtPct(r.dropRate)})`;
    $('simHistMeta').textContent = `p50=${fmt(r.latStats.p50, 0)} · p95=${fmt(r.latStats.p95, 0)} · p99=${fmt(r.latStats.p99, 0)} ms`;

    $('simKpis').innerHTML = kpiHtml([
      { label: 'Mean Latency', value: `${fmt(r.latStats.mean, 1)} ms`, sub: `M/M/c theory: ${r.theoreticalMMc.stable ? fmt(r.theoreticalMMc.Wms, 1) + ' ms' : '∞'}`, cls: 'accent' },
      { label: 'p50 / p95 / p99', value: `${fmt(r.latStats.p50, 0)} / ${fmt(r.latStats.p95, 0)} / ${fmt(r.latStats.p99, 0)}`, sub: 'Milliseconds' },
      { label: 'Est. Utilization', value: fmtPct(r.utilEst), sub: `Avg depth: ${fmt(r.avgQueueDepth, 2)}`, cls: r.utilEst > 0.85 ? 'warn' : 'ok' },
      { label: 'Max Queue Depth', value: fmtInt(r.maxQueueDepth), sub: `Completed: ${fmtInt(r.completed)}` },
      { label: 'Dropped Requests', value: fmtInt(r.dropped), sub: fmtPct(r.dropRate, 2), cls: r.dropped > 0 ? 'err' : 'ok' }
    ]);

    renderHistogramSvg('simHistSvg', r.histogram, {
      xLabel: 'Total Latency (ms)', yLabel: 'Requests', color: '#38bdf8',
      markers: [
        { x: r.latStats.p50, color: '#34d399', label: `p50 ${fmt(r.latStats.p50, 0)}`, dy: 12 },
        { x: r.latStats.p95, color: '#fbbf24', label: `p95 ${fmt(r.latStats.p95, 0)}`, dy: 26 },
        { x: r.latStats.p99, color: '#fb7185', label: `p99 ${fmt(r.latStats.p99, 0)}`, dy: 40, anchor: 'end', dx: -4 }
      ]
    });

    // Queue depth timeline SVG
    const svg = $('simTimeSvg');
    const w = 640, h = 280, pad = { l: 50, r: 18, t: 22, b: 40 };
    const tl = r.timeline;
    const maxT = Math.max(1, tl[tl.length - 1]?.t || 1);
    const maxD = Math.max(4, ...tl.map((p) => p.depth));
    const ax = svgAxes({
      w, h, pad, xMin: 0, xMax: maxT, yMin: 0, yMax: maxD * 1.15,
      xLabel: 'Simulation Time (s)', yLabel: 'Waiting Queue Depth',
      xFmt: (v) => v.toFixed(0), yFmt: (v) => Math.round(v)
    });
    let body = ax.g;
    if (opts.maxQueue > 0 && opts.maxQueue <= maxD * 1.15) {
      const capY = ax.sy(opts.maxQueue);
      body += `<line x1="${pad.l}" y1="${capY.toFixed(1)}" x2="${w - pad.r}" y2="${capY.toFixed(1)}" stroke="#fb7185" stroke-width="1.5" stroke-dasharray="5,3"/>`;
      body += `<text x="${w - pad.r - 4}" y="${(capY - 5).toFixed(1)}" text-anchor="end" font-family="monospace" font-size="10" fill="#fb7185">Drop cap = ${opts.maxQueue}</text>`;
    }
    const linePath = tl.map((p, i) => `${i ? 'L' : 'M'}${ax.sx(p.t).toFixed(1)},${ax.sy(p.depth).toFixed(1)}`).join(' ');
    body += `<path d="${linePath}" fill="none" stroke="#818cf8" stroke-width="2"/>`;
    tl.filter((p) => p.dropped).forEach((p) => {
      body += `<circle cx="${ax.sx(p.t).toFixed(1)}" cy="${ax.sy(p.depth).toFixed(1)}" r="3.2" fill="#fb7185"/>`;
    });
    svg.innerHTML = body;

    const mdText = r.theoreticalMD1 && r.theoreticalMD1.stable
      ? ` · Theoretical <code>M/D/1</code> W = <strong>${fmt(r.theoreticalMD1.Wms, 1)} ms</strong>` : '';
    const mmText = r.theoreticalMMc.stable
      ? `Theoretical <code>M/M/${opts.c}</code> W = <strong>${fmt(r.theoreticalMMc.Wms, 1)} ms</strong>` : 'Unstable regime (ρ ≥ 1)';
    $('simCompare').innerHTML = `<strong>Theory vs Simulation:</strong> Observed mean latency = <strong>${fmt(r.latStats.mean, 1)} ms</strong> · ${mmText}${mdText}.`;
  }

  /* ========================== LAB 3: A/B TEST ============================= */
  function renderAbLab() {
    const res = E.abTest({
      n1: parseInt($('abN1').value, 10) || 1,
      c1: parseInt($('abC1').value, 10) || 0,
      n2: parseInt($('abN2').value, 10) || 1,
      c2: parseInt($('abC2').value, 10) || 0,
      alpha: parseFloat($('abAlpha').value) || 0.05,
      expectedSplit: parseFloat($('abSplit').value) || 0.5
    });

    const banner = $('abSrmBanner');
    if (res.srmAlert) {
      banner.className = 'status-banner err';
      $('abSrmVerdict').textContent = `SRM ALERT! χ² = ${res.srmChi2.toFixed(2)}, p = ${res.srmPValue.toExponential(2)}`;
      $('abSrmDetail').textContent = `Observed ${fmtPct(res.observedSplit, 2)} vs expected ${fmtPct(res.expectedSplit, 1)} — DO NOT TRUST LIFT!`;
    } else if (res.srmWarn) {
      banner.className = 'status-banner warn';
      $('abSrmVerdict').textContent = `SRM WARNING · χ² = ${res.srmChi2.toFixed(2)}, p = ${res.srmPValue.toFixed(4)}`;
      $('abSrmDetail').textContent = `Observed ${res.n1.toLocaleString()} / ${res.n2.toLocaleString()} — inspect logging.`;
    } else {
      banner.className = 'status-banner ok';
      $('abSrmVerdict').textContent = `SRM PASS · χ² = ${res.srmChi2.toFixed(2)}, p = ${res.srmPValue.toFixed(3)}`;
      $('abSrmDetail').textContent = `Traffic split ${fmtPct(res.observedSplit, 2)} matches expected ${fmtPct(res.expectedSplit, 1)}.`;
    }

    $('abSigTag').textContent = `p = ${res.pValueTwoSided < 0.0001 ? res.pValueTwoSided.toExponential(2) : res.pValueTwoSided.toFixed(4)}`;
    $('abSigTag').className = 'tag ' + (res.significant ? 'ok' : 'warn');
    $('abProbTag').textContent = `P(T>C) = ${fmtPct(res.probBeatControl, 1)}`;

    $('abKpis').innerHTML = kpiHtml([
      { label: 'Control Rate p₁', value: fmtPct(res.p1, 2), sub: `${fmtInt(res.c1)} / ${fmtInt(res.n1)}` },
      { label: 'Treatment Rate p₂', value: fmtPct(res.p2, 2), sub: `${fmtInt(res.c2)} / ${fmtInt(res.n2)}` },
      { label: 'Relative Lift', value: `${res.relLift >= 0 ? '+' : ''}${fmtPct(res.relLift, 2)}`, sub: `Abs: ${res.absDiff >= 0 ? '+' : ''}${(res.absDiff * 100).toFixed(2)}pp`, cls: res.significant ? (res.absDiff > 0 ? 'ok' : 'err') : '' },
      { label: 'Z-Score / p (2s)', value: fmt(res.z, 2), sub: `p = ${res.pValueTwoSided < 0.001 ? res.pValueTwoSided.toExponential(2) : res.pValueTwoSided.toFixed(4)}`, cls: res.significant ? 'ok' : 'warn' },
      { label: 'Observed Power', value: fmtPct(res.power, 1), sub: `α = ${res.alpha}`, cls: res.power >= 0.8 ? 'ok' : 'warn' }
    ]);

    $('abBreakdown').innerHTML = kvHtml([
      [`${Math.round((1 - res.alpha) * 100)}% CI (abs)`, `[${(res.ciLow * 100).toFixed(2)}pp, ${(res.ciHigh * 100).toFixed(2)}pp]`],
      [`${Math.round((1 - res.alpha) * 100)}% CI (rel)`, `[${fmtPct(res.ciRelLow, 1)}, ${fmtPct(res.ciRelHigh, 1)}]`],
      ['Pooled SE (Z-test)', (res.sePool * 100).toFixed(3) + 'pp'],
      ['Unpooled SE (CI)', (res.seUnpooled * 100).toFixed(3) + 'pp'],
      ['Critical |z|', res.zCrit.toFixed(3)],
      ['One-sided p-value', res.pValueOneSided.toExponential(2)],
      ['SRM χ² (df=1)', `${res.srmChi2.toFixed(3)} (p=${res.srmPValue < 0.001 ? res.srmPValue.toExponential(2) : res.srmPValue.toFixed(4)})`]
    ]);

    $('abInsight').className = 'callout mt-12 ' + (res.srmAlert ? 'err' : res.significant ? 'ok' : 'warn');
    $('abInsight').innerHTML = res.srmAlert
      ? `<strong>Blocked by SRM:</strong> The split deviation is far too extreme for chance. Fix assignment/telemetry before reading the conversion lift.`
      : res.significant
        ? `<strong>Statistically Significant:</strong> Observed lift exceeds the ±${res.zCrit.toFixed(2)}σ rejection threshold. Check that the CI lower bound meets business ROI.`
        : `<strong>Not Significant:</strong> Difference could plausibly be sampling noise (power = ${fmtPct(res.power, 1)}). Run longer or test a bolder change.`;

    // Null vs Effect Distribution SVG
    const svg = $('abDistSvg');
    const w = 820, h = 300, pad = { l: 50, r: 24, t: 24, b: 42 };
    const se = res.sePool;
    const xSpread = Math.max(4 * se, Math.abs(res.absDiff) + 3.5 * res.seUnpooled);
    const xMin = Math.min(-4 * se, res.absDiff - 3.5 * res.seUnpooled);
    const xMax = Math.max(4 * se, res.absDiff + 3.5 * res.seUnpooled);
    const peak = Math.max(E.normPdf(0) / se, E.normPdf(0) / res.seUnpooled);
    const ax = svgAxes({
      w, h, pad, xMin, xMax, yMin: 0, yMax: peak * 1.15,
      xLabel: 'Conversion Difference (p₂ − p₁, percentage points)',
      yLabel: 'Density',
      xFmt: (v) => (v * 100).toFixed(2) + 'pp',
      yFmt: (v) => v.toFixed(0), yTicks: 4
    });
    let body = ax.g;
    const steps = 120;
    const crit = res.zCrit * se;

    // Shade rejection tails under H0
    const buildCurve = (mean, sigma, lo, hi) => {
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const x = lo + ((hi - lo) * i) / steps;
        const y = E.normPdf((x - mean) / sigma) / sigma;
        d += `${i ? 'L' : 'M'}${ax.sx(x).toFixed(1)},${ax.sy(y).toFixed(1)}`;
      }
      return d;
    };
    const rLeft = buildCurve(0, se, xMin, Math.max(xMin, -crit));
    const rRight = buildCurve(0, se, Math.min(xMax, crit), xMax);
    body += `<path d="${rLeft} L${ax.sx(-crit).toFixed(1)},${ax.sy(0).toFixed(1)} L${ax.sx(xMin).toFixed(1)},${ax.sy(0).toFixed(1)} Z" fill="#fb7185" opacity="0.28"/>`;
    body += `<path d="${rRight} L${ax.sx(xMax).toFixed(1)},${ax.sy(0).toFixed(1)} L${ax.sx(crit).toFixed(1)},${ax.sy(0).toFixed(1)} Z" fill="#fb7185" opacity="0.28"/>`;

    body += `<path d="${buildCurve(0, se, xMin, xMax)}" fill="none" stroke="#94a3b8" stroke-width="2.2"/>`;
    body += `<path d="${buildCurve(res.absDiff, res.seUnpooled, xMin, xMax)}" fill="none" stroke="#38bdf8" stroke-width="2.6"/>`;
    const ox = ax.sx(res.absDiff);
    body += `<line x1="${ox.toFixed(1)}" y1="${pad.t}" x2="${ox.toFixed(1)}" y2="${h - pad.b}" stroke="#34d399" stroke-width="2" stroke-dasharray="5,3"/>`;
    body += `<text x="${(ox + 6).toFixed(1)}" y="${pad.t + 14}" font-family="monospace" font-size="11" font-weight="700" fill="#6ee7b7">Obs ${(res.absDiff * 100).toFixed(2)}pp</text>`;
    void xSpread;
    svg.innerHTML = body;
  }

  /* ========================== LAB 4: SAMPLE SIZE ========================== */
  function renderSizeLab() {
    const opts = {
      baseline: (parseFloat($('szBase').value) || 5) / 100,
      relMde: (parseFloat($('szMde').value) || 10) / 100,
      alpha: parseFloat($('szAlpha').value) || 0.05,
      power: parseFloat($('szPower').value) || 0.8,
      dailyTraffic: parseInt($('szTraffic').value, 10) || 10000,
      variants: parseInt($('szVariants').value, 10) || 2,
      twoSided: $('szTwoSided').checked
    };
    const r = E.sampleSize(opts);
    $('szSideTag').textContent = opts.twoSided ? 'Two-Sided' : 'One-Sided';
    $('szKpis').innerHTML = kpiHtml([
      { label: 'Sample / Variant', value: fmtInt(r.nPerVariant), sub: `zα=${r.zAlpha.toFixed(2)}, zβ=${r.zBeta.toFixed(2)}`, cls: 'accent' },
      { label: 'Total Sample', value: fmtInt(r.totalSample), sub: `${r.variants} variants` },
      { label: 'Estimated Runtime', value: `${r.days} days`, sub: `Exact: ${r.exactDays.toFixed(1)} d`, cls: r.days > 45 ? 'warn' : 'ok' },
      { label: 'Target Rate p₂', value: fmtPct(r.targetRate, 2), sub: `+${(r.absMde * 100).toFixed(2)}pp abs lift` }
    ]);

    const budgetN = Math.max(200, parseInt($('szBudgetN').value, 10) || 25000);
    const invMde = E.inverseMde(opts.baseline, budgetN, opts.alpha, opts.power);
    $('szInverseOut').innerHTML = kvHtml([
      ['Detectable Rel. MDE', fmtPct(invMde, 2)],
      ['Detectable Abs. Lift', `${(opts.baseline * invMde * 100).toFixed(2)}pp`],
      ['Runtime at traffic', `${Math.ceil((budgetN * opts.variants) / opts.dailyTraffic)} days`]
    ]);

    const curve = E.mdeCurve(opts);
    $('szTableWrap').innerHTML = `<table class="mono-table"><thead><tr><th>Rel MDE</th><th class="num">n / Var</th><th class="num">Days</th></tr></thead><tbody>` +
      curve.filter((c) => [0.03, 0.05, 0.1, 0.15, 0.2, 0.3].includes(c.relMde))
        .map((c) => `<tr><td>${Math.round(c.relMde * 100)}%</td><td class="num">${fmtInt(c.nPerVariant)}</td><td class="num">${c.days}</td></tr>`).join('') +
      `</tbody></table>`;

    // MDE curve SVG
    const w = 820, h = 300, pad = { l: 68, r: 24, t: 24, b: 42 };
    const xMin = 0, xMax = 0.52;
    const maxY = Math.min(curve[0].nPerVariant, Math.max(r.nPerVariant * 1.4, curve[2].nPerVariant * 1.1));
    const ax = svgAxes({
      w, h, pad, xMin, xMax, yMin: 0, yMax: maxY,
      xLabel: 'Relative Minimum Detectable Effect (MDE)',
      yLabel: 'Users per Variant',
      xFmt: (v) => Math.round(v * 100) + '%',
      yFmt: (v) => v >= 1000 ? Math.round(v / 1000) + 'k' : Math.round(v)
    });
    let body = ax.g;
    const pts = curve.map((c) => ({ x: c.relMde, y: Math.min(maxY, c.nPerVariant) }));
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${ax.sx(p.x).toFixed(1)},${ax.sy(p.y).toFixed(1)}`).join(' ');
    body += `<path d="${d}" fill="none" stroke="#818cf8" stroke-width="2.6"/>`;
    pts.forEach((p) => {
      body += `<circle cx="${ax.sx(p.x).toFixed(1)}" cy="${ax.sy(p.y).toFixed(1)}" r="3.4" fill="#38bdf8"/>`;
    });
    if (opts.relMde <= xMax) {
      const cx = ax.sx(opts.relMde);
      const cy = ax.sy(Math.min(maxY, r.nPerVariant));
      body += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6" fill="#fbbf24" stroke="#f8fafc" stroke-width="1.5"/>`;
      body += `<text x="${Math.min(w - 130, cx + 10).toFixed(1)}" y="${Math.max(pad.t + 16, cy - 8).toFixed(1)}" font-family="monospace" font-size="11" font-weight="700" fill="#fde68a">n=${fmtInt(r.nPerVariant)} (${r.days}d)</text>`;
    }
    $('szCurveSvg').innerHTML = body;
  }

  /* ========================== LAB 5: PEEKING ============================== */
  function runPeekLab() {
    const opts = {
      numExperiments: parseInt($('pkRuns').value, 10) || 200,
      days: parseInt($('pkDays').value, 10) || 21,
      usersPerDay: parseInt($('pkUsers').value, 10) || 500,
      baseRate: (parseFloat($('pkBase').value) || 8) / 100,
      alpha: parseFloat($('pkAlpha').value) || 0.05,
      seed: parseInt($('pkSeed').value, 10) || 2026
    };
    const r = E.peekingSim(opts);
    $('pkSeedTag').textContent = `Seed ${opts.seed} · Bonf α=${r.params.bonfAlpha.toFixed(4)}`;

    $('pkKpis').innerHTML = kpiHtml([
      { label: 'Fixed-Horizon FPR', value: fmtPct(r.fixedFPR, 1), sub: `${r.fixedFP}/${opts.numExperiments} (target ${fmtPct(opts.alpha, 0)})`, cls: 'ok' },
      { label: 'Daily Peeking FPR', value: fmtPct(r.peekFPR, 1), sub: `${r.peekFP}/${opts.numExperiments} false wins!`, cls: r.peekFPR > opts.alpha * 1.8 ? 'err' : 'warn' },
      { label: 'Bonferroni FPR', value: fmtPct(r.bonfFPR, 1), sub: `α/M = ${r.params.bonfAlpha.toFixed(4)}`, cls: 'accent' },
      { label: 'BH FDR Hits', value: fmtPct(r.bhFPR, 1), sub: `${r.bhFP} runs w/ ≥1 reject`, cls: 'warn' },
      { label: 'Indep. Theory FWER', value: fmtPct(r.theoryFWER, 1), sub: `1 − (1−α)^${opts.days}` }
    ]);

    // Sample p-value paths SVG
    const w = 640, h = 280, pad = { l: 48, r: 18, t: 20, b: 40 };
    const ax1 = svgAxes({
      w, h, pad, xMin: 1, xMax: opts.days, yMin: 0, yMax: 1,
      xLabel: 'Experiment Day (Peek #)', yLabel: 'Two-Sided p-value',
      xFmt: (v) => Math.round(v), yFmt: (v) => v.toFixed(2)
    });
    let b1 = ax1.g;
    r.samplePaths.forEach((sp) => {
      const color = sp.peekHit ? '#fb7185' : '#38bdf8';
      const op = sp.peekHit ? '0.82' : '0.35';
      const d = sp.pPath.map((p, i) => `${i ? 'L' : 'M'}${ax1.sx(i + 1).toFixed(1)},${ax1.sy(p).toFixed(1)}`).join(' ');
      b1 += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sp.peekHit ? 1.8 : 1.1}" opacity="${op}"/>`;
    });
    const ay = ax1.sy(opts.alpha);
    b1 += `<line x1="${pad.l}" y1="${ay.toFixed(1)}" x2="${w - pad.r}" y2="${ay.toFixed(1)}" stroke="#fbbf24" stroke-width="2" stroke-dasharray="5,3"/>`;
    b1 += `<text x="${w - pad.r - 4}" y="${(ay - 5).toFixed(1)}" text-anchor="end" font-family="monospace" font-size="10.5" fill="#fde68a">α = ${opts.alpha}</text>`;
    $('pkPathsSvg').innerHTML = b1;

    // Cumulative peeking FPR SVG
    const yTop = Math.min(1, Math.max(r.theoryFWER, r.peekFPR, 0.25) * 1.12);
    const ax2 = svgAxes({
      w, h, pad, xMin: 1, xMax: opts.days, yMin: 0, yMax: yTop,
      xLabel: 'Number of Daily Peeks (M)', yLabel: 'False Positive Rate',
      xFmt: (v) => Math.round(v), yFmt: (v) => Math.round(v * 100) + '%'
    });
    let b2 = ax2.g;
    const mt = E.multipleTestingCurve(opts.days, opts.alpha);
    const thD = mt.map((p, i) => `${i ? 'L' : 'M'}${ax2.sx(p.m).toFixed(1)},${ax2.sy(Math.min(yTop, p.fwer)).toFixed(1)}`).join(' ');
    b2 += `<path d="${thD}" fill="none" stroke="#818cf8" stroke-width="1.8" stroke-dasharray="5,3"/>`;
    const pkD = r.cumPeekRate.map((v, i) => `${i ? 'L' : 'M'}${ax2.sx(i + 1).toFixed(1)},${ax2.sy(Math.min(yTop, v)).toFixed(1)}`).join(' ');
    b2 += `<path d="${pkD}" fill="none" stroke="#fb7185" stroke-width="2.6"/>`;
    const fxY = ax2.sy(r.fixedFPR);
    b2 += `<line x1="${pad.l}" y1="${fxY.toFixed(1)}" x2="${w - pad.r}" y2="${fxY.toFixed(1)}" stroke="#34d399" stroke-width="1.8" stroke-dasharray="4,3"/>`;
    b2 += `<text x="${w - pad.r - 4}" y="${(fxY - 5).toFixed(1)}" text-anchor="end" font-family="monospace" font-size="10" fill="#6ee7b7">Fixed ${fmtPct(r.fixedFPR, 1)}</text>`;
    const bnY = ax2.sy(r.bonfFPR);
    b2 += `<line x1="${pad.l}" y1="${bnY.toFixed(1)}" x2="${w - pad.r}" y2="${bnY.toFixed(1)}" stroke="#38bdf8" stroke-width="1.6"/>`;
    b2 += `<text x="${pad.l + 6}" y="${Math.max(pad.t + 12, bnY - 4).toFixed(1)}" font-family="monospace" font-size="10" fill="#7dd3fc">Bonferroni ${fmtPct(r.bonfFPR, 1)}</text>`;
    $('pkFprSvg').innerHTML = b2;

    $('pkInsight').innerHTML = `<strong>Takeaway:</strong> With zero true effect, peeking daily for ${opts.days} days turned a ${fmtPct(opts.alpha, 0)} test into a <strong>${fmtPct(r.peekFPR, 1)}</strong> false-positive machine (${(r.peekFPR / Math.max(0.001, r.fixedFPR)).toFixed(1)}× inflation vs fixed-horizon)!`;
  }

  /* ========================== LAB 6: FUNNEL & COHORTS ===================== */
  const DEFAULT_FUNNEL = [
    { name: 'Landing Visit', users: 100000 },
    { name: 'Product View', users: 62000 },
    { name: 'Sign Up Start', users: 21000 },
    { name: 'Activated (Aha!)', users: 8400 },
    { name: 'Pricing / Checkout', users: 3600 },
    { name: 'Paid Customer', users: 1620 }
  ];
  let funnelSteps = DEFAULT_FUNNEL.map((s) => ({ ...s }));
  let activeCohort = 'saas';

  function buildFunnelInputs() {
    $('fnInputs').innerHTML = funnelSteps.map((s, i) => `
      <div class="funnel-step-row">
        <input type="text" data-fi="${i}" data-fk="name" value="${esc(s.name)}" />
        <input type="number" min="0" data-fi="${i}" data-fk="users" value="${s.users}" class="mono" />
        <span class="small muted mono" id="fnStepPct-${i}"></span>
      </div>`).join('');
    $('fnInputs').querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const idx = parseInt(inp.dataset.fi, 10);
        const key = inp.dataset.fk;
        funnelSteps[idx][key] = key === 'users' ? Math.max(0, parseInt(inp.value, 10) || 0) : inp.value;
        renderFunnel();
      });
    });
  }

  function renderFunnel() {
    const arpu = parseFloat($('fnArpu').value) || 120;
    const f = E.funnelAnalysis(funnelSteps, arpu);
    const best = f.bestLeverageIdx >= 0 ? f.rows[f.bestLeverageIdx] : null;
    $('fnLevTag').textContent = best ? `Fix: ${best.name} (+${best.gainPct5pp.toFixed(1)}%)` : '—';

    f.rows.forEach((row, i) => {
      const el = $('fnStepPct-' + i);
      if (el) el.textContent = i === 0 ? '100%' : fmtPct(row.stepConv, 1);
    });

    $('fnKpis').innerHTML = kpiHtml([
      { label: 'Top-of-Funnel', value: fmtInt(f.topUsers), sub: funnelSteps[0].name },
      { label: 'Final Converted', value: fmtInt(f.finalUsers), sub: funnelSteps[funnelSteps.length - 1].name, cls: 'accent' },
      { label: 'Overall Conv.', value: fmtPct(f.overallConv, 2), sub: 'End-to-end' },
      { label: 'Est. Revenue', value: fmtMoney(f.totalRevenue), sub: `ARPU $${arpu}`, cls: 'ok' },
      { label: 'Best +5pp Lift', value: best ? `+${best.gainPct5pp.toFixed(1)}%` : '—', sub: best ? `+${fmtMoney(best.gainRev5pp)}` : '', cls: 'warn' }
    ]);

    const colors = ['#38bdf8', '#60a5fa', '#818cf8', '#a78bfa', '#c084fc', '#34d399'];
    const w = 760, h = 270;
    const rowH = 38, gap = 5, startY = 12, barLeft = 175, maxBarW = 460;
    let body = '';
    f.rows.forEach((row, i) => {
      const y = startY + i * (rowH + gap);
      const bw = Math.max(8, (row.users / Math.max(1, f.topUsers)) * maxBarW);
      const isBest = i === f.bestLeverageIdx;
      body += `<text x="${barLeft - 10}" y="${y + 23}" text-anchor="end" font-family="sans-serif" font-size="12" fill="${isBest ? '#fde68a' : '#e2e8f0'}" font-weight="${isBest ? 700 : 500}">${esc(row.name)}</text>`;
      body += `<rect x="${barLeft}" y="${y + 4}" width="${bw.toFixed(1)}" height="${rowH - 8}" rx="4" fill="${colors[i % colors.length]}" opacity="${isBest ? 0.95 : 0.78}" stroke="${isBest ? '#fbbf24' : 'none'}" stroke-width="1.5"/>`;
      body += `<text x="${(barLeft + bw + 8).toFixed(1)}" y="${y + 23}" font-family="monospace" font-size="11.5" fill="#f8fafc">${fmtInt(row.users)} (${fmtPct(row.cumConv, 1)})</text>`;
    });
    $('fnSvg').innerHTML = body;

    $('fnTableWrap').innerHTML = `<table class="mono-table"><thead><tr><th>Step</th><th class="num">Users</th><th class="num">Step %</th><th class="num">Drop</th><th class="num">+5pp Rev</th></tr></thead><tbody>` +
      f.rows.map((r) => `<tr${r.index === f.bestLeverageIdx ? ' style="background:rgba(251,191,36,0.08)"' : ''}>
        <td>${esc(r.name)}</td><td class="num">${fmtInt(r.users)}</td>
        <td class="num">${r.index === 0 ? '—' : fmtPct(r.stepConv, 1)}</td>
        <td class="num">${r.index === 0 ? '—' : fmtInt(r.dropUsers)}</td>
        <td class="num">${r.index === 0 ? '—' : '+' + fmtMoney(r.gainRev5pp)}</td>
      </tr>`).join('') + `</tbody></table>`;

    $('fnInsight').innerHTML = best
      ? `<strong>Leverage Rule:</strong> Raising <em>${esc(best.name)}</em> from ${fmtPct(best.stepConv, 1)} to ${fmtPct(Math.min(1, best.stepConv + 0.05), 1)} adds <strong>+${fmtInt(best.gainUsers5pp)} customers</strong> (+${best.gainPct5pp.toFixed(1)}% revenue).`
      : 'Edit funnel users above to inspect step leverage.';
  }

  function renderCohort() {
    const cs = E.cohortSummary(activeCohort);
    $('cohPresetTag').textContent = cs.name;
    $('cohDesc').textContent = cs.desc;
    const cellBg = (v) => {
      if (v === null || v === undefined) return '';
      const t = Math.max(0, Math.min(1, v / 100));
      const alpha = (0.12 + t * 0.68).toFixed(2);
      return `background: rgba(56, 189, 248, ${alpha});`;
    };
    let html = `<table class="heatmap-table"><thead><tr><th class="lbl">Cohort</th><th>Size</th>`;
    for (let w = 0; w <= 8; w++) html += `<th>W${w}</th>`;
    html += `</tr></thead><tbody>`;
    cs.cohorts.forEach((row) => {
      html += `<tr><td class="lbl">${esc(row.label)}</td><td class="lbl">${fmtInt(row.size)}</td>`;
      row.ret.forEach((v) => {
        if (v === null || v === undefined) html += `<td class="empty">·</td>`;
        else html += `<td style="${cellBg(v)}">${v}%</td>`;
      });
      html += `</tr>`;
    });
    html += `<tr class="avg-row"><td class="lbl">Average</td><td class="lbl">—</td>`;
    cs.avgByWeek.forEach((v) => {
      if (v === null) html += `<td class="empty">·</td>`;
      else html += `<td style="${cellBg(v)}">${v.toFixed(1)}%</td>`;
    });
    html += `</tr></tbody></table>`;
    $('cohHeatmap').innerHTML = html;

    // Avg retention curve SVG
    const w = 920, h = 200, pad = { l: 50, r: 24, t: 18, b: 36 };
    const ax = svgAxes({
      w, h, pad, xMin: 0, xMax: 8, yMin: 0, yMax: 100,
      xLabel: 'Weeks Since Signup', yLabel: 'Retained %',
      xFmt: (v) => 'W' + Math.round(v), yFmt: (v) => Math.round(v) + '%', xTicks: 8, yTicks: 4
    });
    let body = ax.g;
    const pts = cs.avgByWeek.map((v, i) => ({ x: i, y: v })).filter((p) => p.y !== null);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${ax.sx(p.x).toFixed(1)},${ax.sy(p.y).toFixed(1)}`).join(' ');
    body += `<path d="${d}" fill="none" stroke="#34d399" stroke-width="2.6"/>`;
    pts.forEach((p) => {
      body += `<circle cx="${ax.sx(p.x).toFixed(1)}" cy="${ax.sy(p.y).toFixed(1)}" r="4" fill="#34d399" stroke="#070a0f" stroke-width="1.5"/>`;
      body += `<text x="${ax.sx(p.x).toFixed(1)}" y="${(ax.sy(p.y) - 9).toFixed(1)}" text-anchor="middle" font-family="monospace" font-size="10" fill="#a7f3d0">${p.y.toFixed(0)}%</text>`;
    });
    $('cohCurveSvg').innerHTML = body;
  }

  /* ========================== LAB 7: MONTE CARLO ========================== */
  let projTasks = [
    { name: 'API Schema & Auth', min: 2, mode: 4, max: 9 },
    { name: 'Core Engine', min: 4, mode: 7, max: 16 },
    { name: 'UI & Charts', min: 3, mode: 5, max: 11 },
    { name: 'Load Test & Fixes', min: 2, mode: 4, max: 12 },
    { name: 'Rollout & Docs', min: 1, mode: 2, max: 5 }
  ];

  function renderMcPi() {
    const r = E.monteCarloPi({
      samples: parseInt($('mcPiN').value, 10) || 2500,
      seed: parseInt($('mcPiSeed').value, 10) || 31415
    });
    $('mcPiKpis').innerHTML = kpiHtml([
      { label: 'Estimated π', value: r.piEst.toFixed(5), sub: `Exact: ${Math.PI.toFixed(5)}`, cls: 'accent' },
      { label: 'Absolute Error', value: r.absError.toFixed(5), sub: `SE ≈ ${r.se.toFixed(5)}` },
      { label: 'Inside Circle', value: fmtInt(r.inside), sub: `of ${fmtInt(r.samples)} darts`, cls: 'ok' }
    ]);

    const cSvg = $('mcPiCircleSvg');
    const size = 300, ox = 40, oy = 20;
    let cb = `<rect x="${ox}" y="${oy}" width="${size}" height="${size}" fill="#0b0f17" stroke="#334155" stroke-width="1.5"/>`;
    cb += `<circle cx="${ox + size / 2}" cy="${oy + size / 2}" r="${size / 2}" fill="none" stroke="#38bdf8" stroke-width="1.8"/>`;
    r.points.forEach((p) => {
      const px = ox + ((p.x + 1) / 2) * size;
      const py = oy + ((p.y + 1) / 2) * size;
      cb += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="1.8" fill="${p.hit ? '#34d399' : '#fb7185'}" opacity="0.72"/>`;
    });
    cSvg.innerHTML = cb;

    const w = 600, h = 340, pad = { l: 54, r: 18, t: 22, b: 40 };
    const ax = svgAxes({
      w, h, pad, xMin: 0, xMax: r.samples, yMin: 2.6, yMax: 3.7,
      xLabel: 'Samples (N)', yLabel: 'Estimated π',
      xFmt: (v) => v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v), yFmt: (v) => v.toFixed(2)
    });
    let tb = ax.g;
    const pyPi = ax.sy(Math.PI);
    tb += `<line x1="${pad.l}" y1="${pyPi.toFixed(1)}" x2="${w - pad.r}" y2="${pyPi.toFixed(1)}" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="5,3"/>`;
    const td = r.trace.map((p, i) => `${i ? 'L' : 'M'}${ax.sx(p.n).toFixed(1)},${ax.sy(Math.max(2.6, Math.min(3.7, p.pi))).toFixed(1)}`).join(' ');
    tb += `<path d="${td}" fill="none" stroke="#38bdf8" stroke-width="2.2"/>`;
    $('mcPiTraceSvg').innerHTML = tb;
  }

  function buildProjTasks() {
    $('mcTaskRows').innerHTML = projTasks.map((t, i) => `
      <div class="task-row">
        <input type="text" data-ti="${i}" data-tk="name" value="${esc(t.name)}" />
        <input type="number" min="0" step="0.5" data-ti="${i}" data-tk="min" value="${t.min}" />
        <input type="number" min="0" step="0.5" data-ti="${i}" data-tk="mode" value="${t.mode}" />
        <input type="number" min="0" step="0.5" data-ti="${i}" data-tk="max" value="${t.max}" />
        <button class="btn btn-ghost btn-xs" data-del-task="${i}">&times;</button>
      </div>`).join('');
    $('mcTaskRows').querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('change', () => {
        const i = parseInt(inp.dataset.ti, 10);
        const k = inp.dataset.tk;
        projTasks[i][k] = k === 'name' ? inp.value : Math.max(0, parseFloat(inp.value) || 0);
        renderMcProject();
      });
    });
    $('mcTaskRows').querySelectorAll('[data-del-task]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (projTasks.length <= 1) return;
        projTasks.splice(parseInt(btn.dataset.delTask, 10), 1);
        buildProjTasks();
        renderMcProject();
      });
    });
  }

  function renderMcProject() {
    const r = E.monteCarloProject({
      tasks: projTasks,
      trials: parseInt($('mcProjTrials').value, 10) || 3000,
      seed: parseInt($('mcProjSeed').value, 10) || 101
    });
    $('mcProjKpis').innerHTML = kpiHtml([
      { label: 'Naive Mode Sum', value: `${fmt(r.detModeSum, 1)} d`, sub: 'Often misses!' },
      { label: 'P50 (Median)', value: `${fmt(r.stats.p50, 1)} d`, sub: `Mean ${fmt(r.stats.mean, 1)} d` },
      { label: 'P85 Forecast', value: `${fmt(r.stats.p85, 1)} d`, sub: 'Recommended commit', cls: 'warn' },
      { label: 'P95 Worst-Case', value: `${fmt(r.stats.p95, 1)} d`, sub: `σ = ${fmt(r.stats.std, 1)} d`, cls: 'err' }
    ]);
    const sorted = r.taskDrivers.slice().sort((a, b) => b.varPct - a.varPct);
    $('mcProjDrivers').innerHTML = sorted.map((d) => `
      <div class="bar-row">
        <span class="bar-label" title="${esc(d.name)}">${esc(d.name)}</span>
        <div class="bar-track"><div class="bar-fill warn" style="width:${Math.min(100, d.varPct).toFixed(1)}%"></div></div>
        <span class="bar-val">${d.varPct.toFixed(1)}%</span>
      </div>`).join('');
    renderHistogramSvg('mcProjSvg', r.histogram, {
      w: 920, h: 260, xLabel: 'Total Project Days', yLabel: 'Trials', color: '#818cf8',
      markers: [
        { x: r.detModeSum, color: '#94a3b8', label: `Mode ${r.detModeSum.toFixed(1)}`, dy: 14 },
        { x: r.stats.p50, color: '#34d399', label: `P50 ${r.stats.p50.toFixed(1)}`, dy: 28 },
        { x: r.stats.p85, color: '#fbbf24', label: `P85 ${r.stats.p85.toFixed(1)}`, dy: 42 },
        { x: r.stats.p95, color: '#fb7185', label: `P95 ${r.stats.p95.toFixed(1)}`, dy: 56, anchor: 'end', dx: -4 }
      ]
    });
  }

  function renderMcRuin() {
    const r = E.monteCarloRuin({
      startBankroll: parseInt($('mcRuinStart').value, 10) || 20,
      targetBankroll: parseInt($('mcRuinTarget').value, 10) || 50,
      winProb: parseFloat($('mcRuinP').value) || 0.48,
      betSize: 1,
      trials: parseInt($('mcRuinTrials').value, 10) || 600,
      maxSteps: parseInt($('mcRuinSteps').value, 10) || 2000,
      seed: parseInt($('mcRuinSeed').value, 10) || 777
    });
    $('mcRuinKpis').innerHTML = kpiHtml([
      { label: 'Empirical Ruin', value: fmtPct(r.ruinProb, 1), sub: `${r.ruined} / ${r.params.trials}`, cls: 'err' },
      { label: 'Exact Ruin Formula', value: fmtPct(r.exactRuinProb, 1), sub: 'Closed-form', cls: 'accent' },
      { label: 'Reached Target', value: fmtPct(r.winProbEmp, 1), sub: `${r.reached} wins`, cls: 'ok' },
      { label: 'Avg / p95 Steps', value: `${fmt(r.avgSteps, 0)} / ${fmt(r.p95Steps, 0)}`, sub: `Undecided: ${r.undecided}` }
    ]);

    const w = 640, h = 280, pad = { l: 48, r: 18, t: 20, b: 40 };
    const maxLen = Math.max(2, ...r.samplePaths.map((sp) => sp.path.length));
    const ax = svgAxes({
      w, h, pad, xMin: 0, xMax: maxLen - 1, yMin: 0, yMax: r.params.targetBankroll,
      xLabel: 'Sampled Step Index', yLabel: 'Bankroll',
      xFmt: (v) => Math.round(v), yFmt: (v) => Math.round(v)
    });
    let b = ax.g;
    r.samplePaths.forEach((sp) => {
      const col = sp.outcome === 'win' ? '#34d399' : sp.outcome === 'ruin' ? '#fb7185' : '#94a3b8';
      const d = sp.path.map((val, i) => `${i ? 'L' : 'M'}${ax.sx(i).toFixed(1)},${ax.sy(val).toFixed(1)}`).join(' ');
      b += `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.6" opacity="0.72"/>`;
    });
    $('mcRuinPathsSvg').innerHTML = b;
    renderHistogramSvg('mcRuinHistSvg', r.histogram, { xLabel: 'Steps to Resolution', yLabel: 'Trials', color: '#fbbf24' });
  }

  /* ========================== LAB 8: PERCENTILES & PARADOX ================ */
  const PX_PRESETS = {
    api: '18, 22, 24, 19, 25, 28, 21, 23, 30, 26, 20, 27, 22, 29, 31, 24, 23, 35, 42, 38, 25, 21, 27, 48, 92, 118, 210, 340, 26, 23, 29, 22, 410, 520, 24, 28',
    normal: '48, 51, 50, 47, 53, 52, 49, 50, 54, 46, 51, 49, 50, 52, 48, 53, 47, 51, 50, 49, 52, 48, 55, 45, 50, 51, 49, 50',
    outliers: '12, 14, 13, 15, 11, 14, 13, 12, 16, 15, 13, 14, 12, 15, 13, 14, 12, 13, 180, 220, 450, 14, 13, 15'
  };

  function renderPercentiles() {
    const vals = E.parseDataset($('pxData').value);
    const r = E.latencyAnalysis(vals);
    $('pxCountTag').textContent = `n=${r.stats.n}`;
    $('pxRatioTag').textContent = `p99/p50 = ${r.p99MedianRatio.toFixed(1)}×`;
    $('pxKpis').innerHTML = kpiHtml([
      { label: 'Mean vs Median', value: `${fmt(r.stats.mean, 1)} / ${fmt(r.stats.median, 1)}`, sub: `Ratio ${r.meanMedianRatio.toFixed(2)}×`, cls: r.meanMedianRatio > 1.4 ? 'warn' : 'ok' },
      { label: 'p95 / p99', value: `${fmt(r.stats.p95, 1)} / ${fmt(r.stats.p99, 1)}`, sub: `Max ${fmt(r.stats.max, 1)}`, cls: 'err' },
      { label: 'IQR (Q3−Q1)', value: fmt(r.stats.iqr, 1), sub: `Upper fence ${fmt(r.stats.hiFence, 1)}` },
      { label: 'Tukey Outliers', value: fmtInt(r.stats.outliers), sub: `Skew ${r.stats.skew.toFixed(2)}`, cls: r.stats.outliers > 0 ? 'warn' : 'ok' }
    ]);
    renderHistogramSvg('pxHistSvg', r.histogram, {
      w: 760, h: 260, xLabel: 'Value', yLabel: 'Frequency', color: '#38bdf8',
      markers: [
        { x: r.stats.median, color: '#34d399', label: `p50 ${fmt(r.stats.median, 1)}`, dy: 14 },
        { x: r.stats.mean, color: '#fbbf24', label: `mean ${fmt(r.stats.mean, 1)}`, dy: 28 },
        { x: r.stats.p95, color: '#fb7185', label: `p95 ${fmt(r.stats.p95, 1)}`, dy: 42, anchor: 'end', dx: -4 }
      ]
    });
    $('pxInsight').innerHTML = r.p99MedianRatio > 3
      ? `<strong>Heavy Tail Alert:</strong> p99 is <strong>${r.p99MedianRatio.toFixed(1)}×</strong> median. Reporting only the mean (${fmt(r.stats.mean, 1)}) hides ${r.stats.outliers} extreme outliers.`
      : `<strong>Well-Behaved:</strong> Mean and median align closely (ratio ${r.meanMedianRatio.toFixed(2)}×) with low skew (${r.stats.skew.toFixed(2)}).`;
  }

  function renderSimpson() {
    const r = E.simpsonsParadox({
      g1Name: 'Mobile', g2Name: 'Desktop',
      g1cC: parseInt($('spG1CC').value, 10) || 0,
      g1cN: parseInt($('spG1CN').value, 10) || 1,
      g1tC: parseInt($('spG1TC').value, 10) || 0,
      g1tN: parseInt($('spG1TN').value, 10) || 1,
      g2cC: parseInt($('spG2CC').value, 10) || 0,
      g2cN: parseInt($('spG2CN').value, 10) || 1,
      g2tC: parseInt($('spG2TC').value, 10) || 0,
      g2tN: parseInt($('spG2TN').value, 10) || 1
    });

    const banner = $('spBanner');
    if (r.paradox) {
      banner.className = 'status-banner err mb-12';
      $('spVerdict').textContent = r.direction === 'wins-both-loses-overall'
        ? "SIMPSON'S PARADOX: Treatment WINS both segments yet LOSES overall!"
        : "SIMPSON'S PARADOX: Treatment LOSES both segments yet WINS overall!";
      $('spDetail').textContent = `Mobile mix: Control ${fmtPct(r.cWeightG1, 0)} vs Treatment ${fmtPct(r.tWeightG1, 0)}`;
    } else {
      banner.className = 'status-banner ok mb-12';
      $('spVerdict').textContent = 'CONSISTENT — No Simpson’s Paradox reversal';
      $('spDetail').textContent = `Stratified diff: ${r.balancedDiff >= 0 ? '+' : ''}${(r.balancedDiff * 100).toFixed(2)}pp`;
    }

    $('spTable').innerHTML = `<table class="mono-table"><thead><tr><th>Slice</th><th class="num">Control</th><th class="num">Treat</th><th class="num">Diff</th></tr></thead><tbody>
      <tr><td>Mobile</td><td class="num">${fmtPct(r.g1.cRate, 1)}</td><td class="num">${fmtPct(r.g1.tRate, 1)}</td><td class="num ${r.g1.diff >= 0 ? 'text-ok' : 'text-err'}">${r.g1.diff >= 0 ? '+' : ''}${(r.g1.diff * 100).toFixed(1)}pp</td></tr>
      <tr><td>Desktop</td><td class="num">${fmtPct(r.g2.cRate, 1)}</td><td class="num">${fmtPct(r.g2.tRate, 1)}</td><td class="num ${r.g2.diff >= 0 ? 'text-ok' : 'text-err'}">${r.g2.diff >= 0 ? '+' : ''}${(r.g2.diff * 100).toFixed(1)}pp</td></tr>
      <tr><td><strong>Naive Total</strong></td><td class="num">${fmtPct(r.agg.cRate, 1)}</td><td class="num">${fmtPct(r.agg.tRate, 1)}</td><td class="num ${r.agg.diff >= 0 ? 'text-ok' : 'text-err'}">${r.agg.diff >= 0 ? '+' : ''}${(r.agg.diff * 100).toFixed(1)}pp</td></tr>
      <tr><td><strong>Stratified Fix</strong></td><td class="num">${fmtPct(r.agg.cRate, 1)}</td><td class="num">${fmtPct(r.balancedTRate, 1)}</td><td class="num ${r.balancedDiff >= 0 ? 'text-ok' : 'text-err'}">${r.balancedDiff >= 0 ? '+' : ''}${(r.balancedDiff * 100).toFixed(1)}pp</td></tr>
    </tbody></table>`;

    // Grouped bar chart SVG
    const groups = [
      { label: 'Mobile', c: r.g1.cRate, t: r.g1.tRate },
      { label: 'Desktop', c: r.g2.cRate, t: r.g2.tRate },
      { label: 'Naive Aggregate', c: r.agg.cRate, t: r.agg.tRate },
      { label: 'Post-Stratified', c: r.agg.cRate, t: r.balancedTRate }
    ];
    const w = 760, h = 260, pad = { l: 52, r: 22, t: 26, b: 42 };
    const maxR = Math.min(1, Math.max(0.25, ...groups.flatMap((g) => [g.c, g.t])) * 1.25);
    const ax = svgAxes({
      w, h, pad, xMin: 0, xMax: 4, yMin: 0, yMax: maxR,
      xLabel: '', yLabel: 'Conversion Rate', xTicks: 0,
      yFmt: (v) => Math.round(v * 100) + '%'
    });
    let b = ax.g;
    const slotW = ax.iw / groups.length;
    groups.forEach((g, i) => {
      const cx = pad.l + i * slotW + slotW / 2;
      const bw = Math.min(44, slotW * 0.3);
      const ch = h - pad.b - ax.sy(g.c);
      const th = h - pad.b - ax.sy(g.t);
      b += `<rect x="${(cx - bw - 3).toFixed(1)}" y="${ax.sy(g.c).toFixed(1)}" width="${bw}" height="${ch.toFixed(1)}" rx="3" fill="#94a3b8" opacity="0.85"/>`;
      b += `<text x="${(cx - bw / 2 - 3).toFixed(1)}" y="${(ax.sy(g.c) - 5).toFixed(1)}" text-anchor="middle" font-family="monospace" font-size="10" fill="#cbd5e1">${fmtPct(g.c, 1)}</text>`;
      b += `<rect x="${(cx + 3).toFixed(1)}" y="${ax.sy(g.t).toFixed(1)}" width="${bw}" height="${th.toFixed(1)}" rx="3" fill="#38bdf8" opacity="0.9"/>`;
      b += `<text x="${(cx + bw / 2 + 3).toFixed(1)}" y="${(ax.sy(g.t) - 5).toFixed(1)}" text-anchor="middle" font-family="monospace" font-size="10" fill="#7dd3fc">${fmtPct(g.t, 1)}</text>`;
      b += `<text x="${cx.toFixed(1)}" y="${h - pad.b + 18}" text-anchor="middle" font-family="sans-serif" font-size="11.5" fill="#e2e8f0">${esc(g.label)}</text>`;
    });
    b += `<rect x="${w - 170}" y="8" width="10" height="10" fill="#94a3b8"/><text x="${w - 155}" y="17" font-size="11" fill="#cbd5e1">Control</text>`;
    b += `<rect x="${w - 100}" y="8" width="10" height="10" fill="#38bdf8"/><text x="${w - 85}" y="17" font-size="11" fill="#7dd3fc">Treatment</text>`;
    $('spSvg').innerHTML = b;
  }

  /* ========================== TUTORIAL MODAL ============================== */
  let tutIdx = 0;
  let tutDone = new Set();
  try { tutDone = new Set(JSON.parse(localStorage.getItem(LS_KEY) || '[]')); } catch { tutDone = new Set(); }
  const saveTut = () => { try { localStorage.setItem(LS_KEY, JSON.stringify([...tutDone])); } catch {} };

  function renderTutorial() {
    if (!TUT.length) return;
    const lesson = TUT[tutIdx];
    const pct = Math.round((tutDone.size / TUT.length) * 100);
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUT.length}`;
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${pct}% (${tutDone.size}/${TUT.length})`;
    $('tutSidebar').innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item${i === tutIdx ? ' active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">●</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)} · ${esc(l.est)}</span>
      </button>`).join('');
    $('tutSidebar').querySelectorAll('.tut-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => { tutIdx = parseInt(btn.dataset.ti, 10); renderTutorial(); });
    });
    const isDone = tutDone.has(lesson.id);
    $('tutContent').innerHTML = `
      <div class="row-gap"><span class="tag">${esc(lesson.level)}</span><span class="tag indigo">${esc(lesson.est)}</span></div>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.body}
      <div class="tut-done-bar">
        <button id="btnTutToggleDone" class="btn ${isDone ? 'btn-run' : 'btn-ghost'} btn-sm">${isDone ? '✓ Completed' : 'Mark Complete'}</button>
        <button id="btnTutJumpLab" class="btn btn-accent btn-sm">${esc(lesson.labLabel)} &rarr;</button>
      </div>`;
    $('btnTutToggleDone').addEventListener('click', () => {
      if (tutDone.has(lesson.id)) tutDone.delete(lesson.id); else tutDone.add(lesson.id);
      saveTut();
      renderTutorial();
    });
    $('btnTutJumpLab').addEventListener('click', () => {
      switchView(lesson.labView);
      closeAllModals();
    });
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
  }

  /* ========================== REFERENCE MODAL ============================= */
  let refCat = 'All';
  function renderRef() {
    const q = ($('refSearch').value || '').trim().toLowerCase();
    const cats = ['All', ...new Set(REF.map((r) => r.cat))];
    $('refCats').innerHTML = cats.map((c) => `<button class="btn btn-xs btn-seg${c === refCat ? ' active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    $('refCats').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { refCat = b.dataset.cat; renderRef(); });
    });
    const filtered = REF.filter((r) => {
      if (refCat !== 'All' && r.cat !== refCat) return false;
      if (!q) return true;
      return (r.cat + ' ' + r.title + ' ' + r.code + ' ' + r.notes).toLowerCase().includes(q);
    });
    const grouped = {};
    filtered.forEach((r) => { (grouped[r.cat] = grouped[r.cat] || []).push(r); });
    $('refBody').innerHTML = Object.keys(grouped).length
      ? Object.entries(grouped).map(([cat, list]) => `
          <div>
            <div class="ref-section-title">${esc(cat)}</div>
            ${list.map((r) => `<div class="card mb-8"><div class="card-head"><span>${esc(r.title)}</span></div><div class="card-body"><pre class="code-block mt-0">${esc(r.code)}</pre><p class="small muted mb-8">${esc(r.notes)}</p></div></div>`).join('')}
          </div>`).join('')
      : `<div class="muted small">No matching reference items.</div>`;
  }

  /* ========================== COMMAND PALETTE ============================= */
  function buildPaletteItems() {
    const labNames = [
      ['queue', 'Queueing Theory Lab (M/M/1, M/M/c, Erlang-C)'],
      ['sim', 'Discrete-Event Simulator (M/M/1 vs M/D/1)'],
      ['ab', 'A/B Test Z-Test, Power & SRM Detector'],
      ['size', 'Sample Size & MDE Planner'],
      ['peek', 'Peeking & Multiple Testing Simulator'],
      ['funnel', 'Funnel & Cohort Retention Heatmap'],
      ['mc', 'Monte Carlo Studio (π, Delivery, Ruin)'],
      ['paradox', "Percentiles, Outliers & Simpson's Paradox"]
    ];
    return [
      ...labNames.map(([v, label]) => ({ cat: 'LAB', label, run: () => switchView(v) })),
      ...TUT.map((l, i) => ({ cat: 'LESSON', label: l.title, run: () => { tutIdx = i; openModal('tutModal'); renderTutorial(); } })),
      ...REF.map((r) => ({ cat: 'REF', label: r.title, run: () => { refCat = 'All'; $('refSearch').value = r.title; openModal('refModal'); renderRef(); } }))
    ];
  }
  let palItems = [];
  function renderPalette() {
    const q = ($('palInput').value || '').trim().toLowerCase();
    const list = palItems.filter((it) => !q || (it.cat + ' ' + it.label).toLowerCase().includes(q)).slice(0, 24);
    $('palList').innerHTML = list.map((it, i) => `<button class="pal-item${i === 0 ? ' active' : ''}" data-pi="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`).join('');
    $('palList').querySelectorAll('.pal-item').forEach((btn, i) => {
      btn.addEventListener('click', () => { closeAllModals(); list[i].run(); });
    });
  }

  function openModal(id) {
    closeAllModals();
    $(id).classList.remove('hidden');
  }
  function closeAllModals() {
    ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
  }

  /* ========================== WIRE EVENTS ================================= */
  function init() {
    // Sidebar nav & toggle
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

    // Topbar modals
    $('btnTutorial').addEventListener('click', () => { openModal('tutModal'); renderTutorial(); });
    $('btnCloseTut').addEventListener('click', closeAllModals);
    $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
    $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTutorial(); } });
    $('btnResetTut').addEventListener('click', () => { tutDone.clear(); saveTut(); renderTutorial(); toast('Progress reset'); });

    $('btnRef').addEventListener('click', () => { openModal('refModal'); renderRef(); $('refSearch').focus({ preventScroll: true }); });
    $('btnCloseRef').addEventListener('click', closeAllModals);
    $('refSearch').addEventListener('input', renderRef);

    palItems = buildPaletteItems();
    $('btnPalette').addEventListener('click', () => { openModal('palModal'); $('palInput').value = ''; renderPalette(); $('palInput').focus({ preventScroll: true }); });
    $('palInput').addEventListener('input', renderPalette);
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = $('palList').querySelector('.pal-item');
        if (first) first.click();
      }
    });

    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => { if (e.target.id === id) closeAllModals(); });
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === 'Escape') { closeAllModals(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openModal('palModal');
        $('palInput').value = '';
        renderPalette();
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (typing) return;
      if (e.key === '?') { openModal('refModal'); renderRef(); $('refSearch').focus({ preventScroll: true }); return; }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 8 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        switchView(VIEWS[num - 1]);
      }
    });

    // Lab 1: Queueing
    ['qLambda', 'qMu', 'qServers'].forEach((id) => $(id).addEventListener('input', renderQueueLab));
    const qPresets = {
      classic: [8, 10, 1], hot: [9.5, 10, 1], pool4: [32, 10, 4], unstable: [12, 10, 1]
    };
    document.querySelectorAll('.q-preset').forEach((b) => b.addEventListener('click', () => {
      const p = qPresets[b.dataset.preset];
      $('qLambda').value = p[0]; $('qMu').value = p[1]; $('qServers').value = p[2];
      renderQueueLab();
    }));

    // Lab 2: Sim
    $('btnRunSim').addEventListener('click', runSimLab);
    const simPresets = {
      mm1: { l: 8, m: 10, c: 1, q: 0, a: 'poisson', s: 'exponential' },
      md1: { l: 8, m: 10, c: 1, q: 0, a: 'poisson', s: 'constant' },
      bursty: { l: 8, m: 10, c: 1, q: 12, a: 'bursty', s: 'exponential' },
      heavy: { l: 8, m: 10, c: 1, q: 0, a: 'poisson', s: 'heavy' }
    };
    document.querySelectorAll('.sim-preset').forEach((b) => b.addEventListener('click', () => {
      const p = simPresets[b.dataset.preset];
      $('simLambda').value = p.l; $('simMu').value = p.m; $('simC').value = p.c;
      $('simMaxQ').value = p.q; $('simArrival').value = p.a; $('simService').value = p.s;
      runSimLab();
    }));

    // Lab 3: A/B
    ['abN1', 'abC1', 'abN2', 'abC2', 'abAlpha', 'abSplit'].forEach((id) => $(id).addEventListener('input', renderAbLab));
    const abPresets = {
      winner: [10000, 800, 10000, 895, 0.5],
      null: [5000, 400, 5000, 412, 0.5],
      srm: [5200, 416, 4800, 432, 0.5],
      underpowered: [600, 48, 600, 62, 0.5]
    };
    document.querySelectorAll('.ab-preset').forEach((b) => b.addEventListener('click', () => {
      const p = abPresets[b.dataset.preset];
      $('abN1').value = p[0]; $('abC1').value = p[1]; $('abN2').value = p[2]; $('abC2').value = p[3]; $('abSplit').value = p[4];
      renderAbLab();
    }));

    // Lab 4: Sample Size
    ['szBase', 'szMde', 'szAlpha', 'szPower', 'szTraffic', 'szVariants', 'szTwoSided', 'szBudgetN'].forEach((id) => {
      $(id).addEventListener('input', renderSizeLab);
      $(id).addEventListener('change', renderSizeLab);
    });
    const szPresets = { checkout: [5, 10, 10000], subtle: [12, 3, 50000], onboarding: [20, 20, 5000] };
    document.querySelectorAll('.sz-preset').forEach((b) => b.addEventListener('click', () => {
      const p = szPresets[b.dataset.preset];
      $('szBase').value = p[0]; $('szMde').value = p[1]; $('szTraffic').value = p[2];
      renderSizeLab();
    }));

    // Lab 5: Peeking
    $('btnRunPeek').addEventListener('click', runPeekLab);
    const pkPresets = { classic: [200, 21, 500], aggressive: [200, 45, 500], short: [200, 7, 500] };
    document.querySelectorAll('.pk-preset').forEach((b) => b.addEventListener('click', () => {
      const p = pkPresets[b.dataset.preset];
      $('pkRuns').value = p[0]; $('pkDays').value = p[1]; $('pkUsers').value = p[2];
      runPeekLab();
    }));

    // Lab 6: Funnel & Cohorts
    buildFunnelInputs();
    $('fnArpu').addEventListener('input', renderFunnel);
    $('btnResetFunnel').addEventListener('click', () => {
      funnelSteps = DEFAULT_FUNNEL.map((s) => ({ ...s }));
      buildFunnelInputs();
      renderFunnel();
    });
    document.querySelectorAll('.coh-preset').forEach((b) => b.addEventListener('click', () => {
      activeCohort = b.dataset.preset;
      document.querySelectorAll('.coh-preset').forEach((x) => x.classList.toggle('active', x === b));
      renderCohort();
    }));

    // Lab 7: Monte Carlo tabs
    document.querySelectorAll('.mc-tab').forEach((b) => b.addEventListener('click', () => {
      const tab = b.dataset.mc;
      document.querySelectorAll('.mc-tab').forEach((x) => x.classList.toggle('active', x === b));
      document.querySelectorAll('.mc-panel').forEach((p) => p.classList.toggle('active', p.id === 'mc-panel-' + tab));
    }));
    $('btnRunPi').addEventListener('click', renderMcPi);
    $('btnRunProj').addEventListener('click', renderMcProject);
    $('btnAddTask').addEventListener('click', () => {
      projTasks.push({ name: 'New Task', min: 1, mode: 3, max: 6 });
      buildProjTasks();
      renderMcProject();
    });
    $('btnRunRuin').addEventListener('click', renderMcRuin);

    // Lab 8: Percentiles & Simpson's Paradox
    $('pxData').value = PX_PRESETS.api;
    $('pxData').addEventListener('input', renderPercentiles);
    document.querySelectorAll('.px-preset').forEach((b) => b.addEventListener('click', () => {
      $('pxData').value = PX_PRESETS[b.dataset.preset];
      renderPercentiles();
    }));
    ['spG1CC', 'spG1CN', 'spG1TC', 'spG1TN', 'spG2CC', 'spG2CN', 'spG2TC', 'spG2TN'].forEach((id) => {
      $(id).addEventListener('input', renderSimpson);
    });
    const spPresets = {
      mobileFlip: [180, 1000, 1000, 5000, 1600, 5000, 350, 1000],
      reverseFlip: [1000, 5000, 180, 1000, 350, 1000, 1600, 5000],
      balanced: [540, 3000, 600, 3000, 960, 3000, 1050, 3000]
    };
    document.querySelectorAll('.sp-preset').forEach((b) => b.addEventListener('click', () => {
      const p = spPresets[b.dataset.preset];
      ['spG1CC', 'spG1CN', 'spG1TC', 'spG1TN', 'spG2CC', 'spG2CN', 'spG2TC', 'spG2TN'].forEach((id, i) => { $(id).value = p[i]; });
      renderSimpson();
    }));

    // Initial render of all 8 labs
    renderQueueLab();
    runSimLab();
    renderAbLab();
    renderSizeLab();
    runPeekLab();
    renderFunnel();
    renderCohort();
    renderMcPi();
    buildProjTasks();
    renderMcProject();
    renderMcRuin();
    renderPercentiles();
    renderSimpson();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
