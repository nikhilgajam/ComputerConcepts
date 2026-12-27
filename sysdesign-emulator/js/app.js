/* ============================================================================
   System Design Studio — Interactive UI & SVG Renderer
   Wires 9 distributed systems labs, Tutorial (18), Reference & Ctrl+K Palette
   ============================================================================ */
(function () {
  'use strict';

  const E = window.SysEngines;
  const REF = window.SYS_REFERENCE;
  const TUT = window.SYS_TUTORIAL;

  const VIEW_ORDER = ['capacity', 'hashring', 'ratelimit', 'lb', 'caching', 'kafka', 'quorum', 'resilience', 'blueprints'];
  const VIEW_LABELS = {
    capacity: 'Capacity Estimator',
    hashring: 'Consistent Hashing Ring',
    ratelimit: 'Rate Limiter (5 Algos)',
    lb: 'Load Balancer & Health Checks',
    caching: 'Caching Strategies & Eviction',
    kafka: 'Kafka Event Streaming',
    quorum: 'CAP, PACELC & Raft Quorum',
    resilience: 'Circuit Breaker & Backoff',
    blueprints: 'Architecture Blueprints'
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* ---------- Toast ---------- */
  function toast(msg, kind = 'info') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : kind === 'warn' ? 'warn' : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  /* ---------- Navigation ---------- */
  let currentView = 'capacity';
  function switchView(viewId) {
    if (!VIEW_ORDER.includes(viewId)) return;
    currentView = viewId;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });
    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.id === 'view-' + viewId);
    });
    const stage = document.querySelector('.stage');
    if (stage) stage.scrollTop = 0;
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('btnToggleNav').addEventListener('click', () => {
    $('sidebar').classList.toggle('is-collapsed');
  });

  /* ---------- Instantiate Pure Engines ---------- */
  const ring = new E.ConsistentHashRing();
  const rl = new E.RateLimiterLab();
  const lb = new E.LoadBalancerLab();
  const cache = new E.CachingLab();
  const kafka = new E.KafkaLab();
  const raft = new E.RaftQuorumLab();
  const res = new E.ResilienceLab();

  /* ==========================================================================
     1. CAPACITY ESTIMATOR
     ========================================================================== */
  let activePresetId = 'url';
  function renderCapPresets() {
    $('capPresets').innerHTML = E.CAPACITY_PRESETS.map((p) =>
      `<button class="btn btn-sm ${p.id === activePresetId ? 'btn-accent' : 'btn-ghost'}" data-preset="${p.id}" title="${esc(p.tagline)}">${esc(p.name)}</button>`
    ).join('');
    $('capPresets').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => loadCapPreset(b.dataset.preset));
    });
  }

  function loadCapPreset(id) {
    const p = E.CAPACITY_PRESETS.find((x) => x.id === id);
    if (!p) return;
    activePresetId = id;
    $('capDau').value = p.dau;
    $('capReads').value = p.readsPerUser;
    $('capWrites').value = p.writesPerUser;
    $('capReadKB').value = p.readPayloadKB;
    $('capWriteKB').value = p.writePayloadKB;
    $('capPeak').value = p.peakMultiplier;
    $('capRep').value = p.replicationFactor;
    $('capYears').value = p.retentionYears;
    $('capCacheHit').value = p.cacheHitPct;
    $('capRps').value = p.serverRps;
    $('capPresetNote').textContent = p.name + ' preset';
    renderCapPresets();
    renderCapacity();
    toast(`Loaded preset: ${p.name}`, 'ok');
  }

  function renderCapacity() {
    const params = {
      dau: $('capDau').value,
      readsPerUser: $('capReads').value,
      writesPerUser: $('capWrites').value,
      readPayloadKB: $('capReadKB').value,
      writePayloadKB: $('capWriteKB').value,
      peakMultiplier: $('capPeak').value,
      replicationFactor: $('capRep').value,
      retentionYears: $('capYears').value,
      cacheHitPct: $('capCacheHit').value,
      serverRps: $('capRps').value
    };
    const r = E.computeCapacity(params);
    const fmtQps = (q) => q >= 1000 ? E.fmtNum(q) : q.toFixed(q < 10 ? 1 : 0);

    $('capKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Avg / Peak Read QPS</span><span class="kpi-value accent">${fmtQps(r.avgReadQps)} / ${fmtQps(r.peakReadQps)}</span><span class="kpi-sub">Origin peak (after cache): ${fmtQps(r.originReadQpsPeak)}</span></div>
      <div class="kpi-card"><span class="kpi-label">Avg / Peak Write QPS</span><span class="kpi-value warn">${fmtQps(r.avgWriteQps)} / ${fmtQps(r.peakWriteQps)}</span><span class="kpi-sub">${E.fmtNum(r.dailyWrites)} writes/day</span></div>
      <div class="kpi-card"><span class="kpi-label">Peak Bandwidth</span><span class="kpi-value">${r.peakTotalGbps >= 1 ? r.peakTotalGbps.toFixed(2) + ' Gbps' : r.peakTotalMBps.toFixed(1) + ' MB/s'}</span><span class="kpi-sub">Avg: ${r.avgTotalMBps.toFixed(1)} MB/s</span></div>
      <div class="kpi-card"><span class="kpi-label">Retention Storage (Rep)</span><span class="kpi-value ok">${E.fmtBytes(r.retentionRepBytes)}</span><span class="kpi-sub">Raw: ${E.fmtBytes(r.retentionRawBytes)} (${params.retentionYears}y)</span></div>
      <div class="kpi-card"><span class="kpi-label">Cache RAM (80/20)</span><span class="kpi-value">${E.fmtBytes(r.hotCacheBytes)}</span><span class="kpi-sub">20% of daily read set</span></div>
      <div class="kpi-card"><span class="kpi-label">App Servers (Peak)</span><span class="kpi-value accent">${r.appServersWithPeak}</span><span class="kpi-sub">DB w/ cache: ${r.dbReadServersWithCache} vs ${r.dbReadServersNoCache} no cache</span></div>
    `;

    $('capTable').innerHTML = `
      <table class="mono-table">
        <thead><tr><th>Metric</th><th class="num">Average / Raw</th><th class="num">Peak / Replicated</th></tr></thead>
        <tbody>
          <tr><td>Read QPS</td><td class="num">${fmtQps(r.avgReadQps)} req/s</td><td class="num">${fmtQps(r.peakReadQps)} req/s</td></tr>
          <tr><td>Write QPS</td><td class="num">${fmtQps(r.avgWriteQps)} req/s</td><td class="num">${fmtQps(r.peakWriteQps)} req/s</td></tr>
          <tr><td>Total QPS</td><td class="num">${fmtQps(r.avgTotalQps)} req/s</td><td class="num">${fmtQps(r.peakTotalQps)} req/s</td></tr>
          <tr><td>Read Bandwidth</td><td class="num">${r.avgReadMBps.toFixed(2)} MB/s</td><td class="num">${r.peakReadMBps.toFixed(2)} MB/s</td></tr>
          <tr><td>Write Bandwidth</td><td class="num">${r.avgWriteMBps.toFixed(2)} MB/s</td><td class="num">${r.peakWriteMBps.toFixed(2)} MB/s</td></tr>
          <tr><td>Total Bandwidth (Gbps)</td><td class="num">${r.avgTotalGbps.toFixed(3)} Gbps</td><td class="num">${r.peakTotalGbps.toFixed(3)} Gbps</td></tr>
          <tr><td>Daily Storage</td><td class="num">${E.fmtBytes(r.dailyRawBytes)}</td><td class="num">${E.fmtBytes(r.dailyRepBytes)}</td></tr>
          <tr><td>Annual Storage</td><td class="num">${E.fmtBytes(r.annualRawBytes)}</td><td class="num">${E.fmtBytes(r.annualRepBytes)}</td></tr>
          <tr><td>${esc(params.retentionYears)}Y Retention Storage</td><td class="num">${E.fmtBytes(r.retentionRawBytes)}</td><td class="num">${E.fmtBytes(r.retentionRepBytes)}</td></tr>
        </tbody>
      </table>`;

    const rPct = r.avgTotalQps > 0 ? Math.min(100, (r.avgReadQps / r.avgTotalQps) * 100) : 0;
    const wPct = 100 - rPct;
    const cacheSavedPct = Number(params.cacheHitPct) || 0;
    $('capRatioTag').textContent = Number.isFinite(r.rwRatio) ? (r.rwRatio >= 1 ? `${r.rwRatio.toFixed(r.rwRatio >= 10 ? 0 : 1)}:1 R:W` : `1:${(1 / r.rwRatio).toFixed(1)} R:W`) : 'Read-Only';
    $('capBars').innerHTML = `
      <div class="bar-row"><span class="bar-label">Read QPS Share</span><div class="bar-track"><div class="bar-fill" style="width:${rPct.toFixed(1)}%"></div></div><span class="bar-val">${rPct.toFixed(1)}%</span></div>
      <div class="bar-row"><span class="bar-label">Write QPS Share</span><div class="bar-track"><div class="bar-fill warn" style="width:${wPct.toFixed(1)}%"></div></div><span class="bar-val">${wPct.toFixed(1)}%</span></div>
      <div class="bar-row"><span class="bar-label">Cache DB Offload</span><div class="bar-track"><div class="bar-fill ok" style="width:${cacheSavedPct}%"></div></div><span class="bar-val">${cacheSavedPct}% offloaded</span></div>
    `;
    const presetObj = E.CAPACITY_PRESETS.find((p) => p.id === activePresetId);
    $('capHints').innerHTML = `<strong>Architecture Notes:</strong><ul style="margin:6px 0 0 18px;padding:0">${r.hints.map((h) => `<li>${esc(h)}</li>`).join('')}${presetObj ? `<li class="muted">${esc(presetObj.note)}</li>` : ''}</ul>`;
  }

  ['capDau', 'capReads', 'capWrites', 'capReadKB', 'capWriteKB', 'capPeak', 'capRep', 'capYears', 'capCacheHit', 'capRps'].forEach((id) => {
    $(id).addEventListener('input', () => {
      activePresetId = 'custom';
      $('capPresetNote').textContent = 'Custom';
      renderCapPresets();
      renderCapacity();
    });
  });

  /* ==========================================================================
     2. CONSISTENT HASHING RING
     ========================================================================== */
  function renderHashRing() {
    const st = ring.getState();
    $('hrVnodesVal').textContent = st.vnodes;
    $('hrVnodes').value = st.vnodes;
    $('hrTag').textContent = `${st.nodes.length} nodes × ${st.vnodes} vnodes = ${st.metrics.totalVnodes} slots`;
    $('hrKeyCount').textContent = `${st.metrics.totalKeys} keys`;

    const lm = st.lastMove;
    const savedPct = Math.max(0, lm.naivePct - lm.pct);
    $('hrKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Keys Moved (Ring)</span><span class="kpi-value ok">${lm.pct.toFixed(1)}%</span><span class="kpi-sub">${lm.moved} / ${lm.total} keys</span></div>
      <div class="kpi-card"><span class="kpi-label">Naive hash % N Moved</span><span class="kpi-value err">${lm.naivePct.toFixed(1)}%</span><span class="kpi-sub">${lm.naiveMoved} / ${lm.total} (saved ${savedPct.toFixed(1)}%)</span></div>
      <div class="kpi-card"><span class="kpi-label">Min / Max / Ideal</span><span class="kpi-value accent">${st.metrics.min} / ${st.metrics.max} / ${st.metrics.ideal.toFixed(1)}</span><span class="kpi-sub">keys per physical node</span></div>
      <div class="kpi-card"><span class="kpi-label">Load Skew (Max vs Ideal)</span><span class="kpi-value ${st.metrics.skewPct <= 30 ? 'ok' : st.metrics.skewPct <= 60 ? 'warn' : 'err'}">+${st.metrics.skewPct.toFixed(0)}%</span><span class="kpi-sub">Std dev: ${st.metrics.stdDev.toFixed(2)}</span></div>
    `;

    // Render SVG ring
    const cx = 230, cy = 180, R = 128;
    const pt = (deg, rad) => {
      const a = ((deg - 90) * Math.PI) / 180;
      return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
    };

    let svg = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#243044" stroke-width="4" />`;
    // Degree markers
    [0, 90, 180, 270].forEach((d) => {
      const [lx, ly] = pt(d, R + 32);
      svg += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">${d}&deg;</text>`;
    });
    // Ownership arcs between consecutive vnodes
    const pts = st.ringPoints;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const next = pts[(i + 1) % pts.length];
      let span = next.deg - a.deg;
      if (span <= 0) span += 360;
      const [x1, y1] = pt(a.deg, R);
      const [x2, y2] = pt(next.deg, R);
      const large = span > 180 ? 1 : 0;
      svg += `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${R} ${R} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${next.color}" stroke-width="5" stroke-opacity="0.45" />`;
    }
    // Keys inside ring
    st.keyMap.forEach((k) => {
      const [kx, ky] = pt(k.deg, R - 20);
      const [rx, ry] = pt(k.deg, R - 4);
      svg += `<line x1="${kx.toFixed(1)}" y1="${ky.toFixed(1)}" x2="${rx.toFixed(1)}" y2="${ry.toFixed(1)}" stroke="${k.color}" stroke-width="1" stroke-dasharray="2,2" opacity="0.6" />`;
      svg += `<circle cx="${kx.toFixed(1)}" cy="${ky.toFixed(1)}" r="4.5" fill="${k.color}" stroke="#070a0f" stroke-width="1.2"><title>${esc(k.key)} (${k.deg.toFixed(1)}°) → ${k.nodeId}</title></circle>`;
    });
    // Vnodes on ring
    pts.forEach((p) => {
      const [vx, vy] = pt(p.deg, R);
      const isPrimary = p.vnode === 0;
      svg += `<circle cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="${isPrimary ? 8 : 5}" fill="${p.color}" stroke="#070a0f" stroke-width="1.8"><title>${esc(p.label)} @ ${p.deg.toFixed(1)}°</title></circle>`;
      if (isPrimary) {
        const [tx, ty] = pt(p.deg, R + 17);
        svg += `<text x="${tx.toFixed(1)}" y="${(ty + 3.5).toFixed(1)}" text-anchor="middle" fill="${p.color}" font-family="monospace" font-size="10.5" font-weight="700">${esc(p.nodeId)}</text>`;
      }
    });
    // Center info
    svg += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="12" font-weight="700">FNV-1a RING</text>`;
    svg += `<text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">↻ clockwise owner</text>`;
    svg += `<text x="${cx}" y="${cy + 26}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="9.5">large dot = v0, small = v1+</text>`;
    $('hrSvg').innerHTML = svg;

    $('hrMoveCallout').innerHTML = `<strong>Last Operation:</strong> ${esc(lm.reason)}. Ring remapped <strong>${lm.moved}/${lm.total} (${lm.pct.toFixed(1)}%)</strong> vs naive modulo <strong>${lm.naiveMoved}/${lm.total} (${lm.naivePct.toFixed(1)}%)</strong>.`;

    // Bars
    const maxCount = Math.max(1, ...st.nodes.map((n) => n.count));
    $('hrBars').innerHTML = st.nodes.map((n) => {
      const pct = (n.count / maxCount) * 100;
      return `<div class="bar-row"><span class="bar-label"><span style="color:${n.color}">&#9679;</span> ${esc(n.id)}</span><div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%;background:${n.color}"></div></div><span class="bar-val">${n.count} keys</span></div>`;
    }).join('');

    // Table
    $('hrOut').innerHTML = `<table class="mono-table"><thead><tr><th>Key</th><th class="num">Deg</th><th>Owner</th><th>Vnode</th></tr></thead><tbody>${st.keyMap.map((k) =>
      `<tr><td>${esc(k.key)}</td><td class="num">${k.deg.toFixed(1)}&deg;</td><td style="color:${k.color};font-weight:700">${esc(k.nodeId)}</td><td class="muted">${esc(k.via)}</td></tr>`
    ).join('')}</tbody></table>`;
  }

  $('hrVnodes').addEventListener('input', (e) => {
    ring.setVnodes(e.target.value);
    renderHashRing();
  });
  $('btnHrAdd').addEventListener('click', () => {
    const r = ring.addNode();
    if (!r.ok) return toast(r.msg, 'warn');
    renderHashRing();
    toast(`Added ${r.node.id} — check % keys moved!`, 'ok');
  });
  $('btnHrRem').addEventListener('click', () => {
    const r = ring.removeNode();
    if (!r.ok) return toast(r.msg, 'warn');
    renderHashRing();
    toast(`Removed ${r.node.id}`, 'warn');
  });
  $('btnHrReset').addEventListener('click', () => { ring.reset(); renderHashRing(); });
  $('btnHrAddKey').addEventListener('click', () => {
    const inp = $('hrKeyInput');
    const r = ring.addKey(inp.value);
    if (!r.ok) return toast(r.msg, 'warn');
    inp.value = '';
    renderHashRing();
    toast(`Key "${r.key}" routed to ${r.owner}`, 'ok');
  });
  $('hrKeyInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btnHrAddKey').click(); });

  /* ==========================================================================
     3. RATE LIMITER LAB (5 ALGORITHMS)
     ========================================================================== */
  function renderRateLimiter() {
    const st = rl.getState();
    $('rlStateTag').textContent = `t=${st.time}s · ${st.algo}`;
    document.querySelectorAll('#rlAlgoTabs .subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.algo === st.algo));

    const total = st.allowed + st.blocked;
    const allowRate = total ? (st.allowed / total) * 100 : 100;
    let stateLabel = '';
    let stateVal = '';
    if (st.algo === 'token') { stateLabel = 'Tokens Available'; stateVal = `${st.tokens.toFixed(1)} / ${st.limit}`; }
    else if (st.algo === 'leaky') { stateLabel = 'Queue Occupancy'; stateVal = `${st.queue.toFixed(1)} / ${st.limit}`; }
    else if (st.algo === 'fixed') { stateLabel = 'Current Window'; stateVal = `${st.fixedCount} / ${st.limit}`; }
    else if (st.algo === 'slidingLog') { stateLabel = 'Rolling Log Count'; stateVal = `${st.logTimestamps.length} / ${st.limit}`; }
    else { stateLabel = 'Weighted Estimate'; stateVal = `${st.swEstimated} / ${st.limit}`; }

    $('rlKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">${stateLabel}</span><span class="kpi-value accent">${stateVal}</span><span class="kpi-sub">Clock: t=${st.time}s</span></div>
      <div class="kpi-card"><span class="kpi-label">200 OK Allowed</span><span class="kpi-value ok">${st.allowed}</span><span class="kpi-sub">${allowRate.toFixed(0)}% pass rate</span></div>
      <div class="kpi-card"><span class="kpi-label">429 Rate Limited</span><span class="kpi-value err">${st.blocked}</span><span class="kpi-sub">Dropped / throttled</span></div>
      <div class="kpi-card"><span class="kpi-label">Total Requests</span><span class="kpi-value">${total}</span><span class="kpi-sub">Limit=${st.limit}, Win=${st.windowSec}s</span></div>
    `;

    // Algorithm-specific visual chips
    let vis = '';
    if (st.algo === 'token') {
      const full = Math.floor(st.tokens);
      const chips = Array.from({ length: st.limit }, (_, i) =>
        `<span class="chip ${i < full ? 'ok' : 'muted'}">${i < full ? '● TOK' : '○ empty'}</span>`
      ).join('');
      vis = `<div class="chip-row">${chips}</div><div class="muted small mt-8">Refills +${st.refillRate} token/s (cap ${st.limit}). Bursts pass while tokens &ge; 1.</div>`;
    } else if (st.algo === 'leaky') {
      const filled = Math.ceil(st.queue);
      const chips = Array.from({ length: st.limit }, (_, i) =>
        `<span class="chip ${i < filled ? 'warn' : 'muted'}">${i < filled ? '■ REQ' : '□ free'}</span>`
      ).join('');
      vis = `<div class="chip-row">${chips}</div><div class="muted small mt-8">Queue drains steadily at ${st.refillRate} req/s. Overflow immediately returns 429.</div>`;
    } else if (st.algo === 'fixed') {
      const pct = Math.min(100, (st.fixedCount / st.limit) * 100);
      vis = `<div class="bar-row"><span class="bar-label">[${st.fixedWindowStart}–${st.fixedWindowStart + st.windowSec}s]</span><div class="bar-track"><div class="bar-fill ${pct >= 100 ? 'err' : 'ok'}" style="width:${pct}%"></div></div><span class="bar-val">${st.fixedCount}/${st.limit}</span></div><div class="muted small mt-8">Try filling right before rollover, advancing +${st.windowSec}s, and bursting again — boundary spike!</div>`;
    } else if (st.algo === 'slidingLog') {
      const chips = st.logTimestamps.length
        ? st.logTimestamps.map((ts) => `<span class="chip ok">t=${ts}s</span>`).join('')
        : `<span class="muted small">Log is empty — send requests to record exact timestamps.</span>`;
      vis = `<div class="chip-row">${chips}</div><div class="muted small mt-8">Keeps timestamps inside (${Math.max(0, st.time - st.windowSec).toFixed(1)}s, ${st.time}s]. Exact, zero edge spikes.</div>`;
    } else {
      const pct = Math.min(100, (st.swEstimated / st.limit) * 100);
      vis = `<div class="bar-row"><span class="bar-label">Weighted Est</span><div class="bar-track"><div class="bar-fill ${pct >= 100 ? 'err' : 'ok'}" style="width:${pct}%"></div></div><span class="bar-val">${st.swEstimated}/${st.limit}</span></div><div class="muted small mt-8">prev(${st.swPrevCount}) &times; ${(st.swPrevWeight * 100).toFixed(0)}% + curr(${st.swCurrCount}) = <strong>${st.swEstimated}</strong> (window ${st.swWindowStart}–${st.swWindowStart + st.windowSec}s)</div>`;
    }
    $('rlVisual').innerHTML = vis;

    // 200 vs 429 stacked bar SVG chart
    const bins = st.buckets;
    const W = 520, H = 175, padL = 36, padB = 26, padT = 16;
    const maxY = Math.max(4, ...bins.map((b) => b.ok + b.err));
    let svg = `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#2d3d57" />`;
    svg += `<line x1="${padL}" y1="${H - padB}" x2="${W - 14}" y2="${H - padB}" stroke="#2d3d57" />`;
    svg += `<text x="6" y="${padT + 8}" fill="#64748b" font-family="monospace" font-size="9.5">${maxY}</text>`;
    svg += `<text x="14" y="${H - padB}" fill="#64748b" font-family="monospace" font-size="9.5">0</text>`;
    if (!bins.length) {
      svg += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="11">Send requests or Burst 5 to plot 200 OK vs 429</text>`;
    } else {
      const slotW = Math.min(34, (W - padL - 24) / Math.max(bins.length, 6));
      const scaleH = (H - padB - padT) / maxY;
      bins.forEach((b, idx) => {
        const x = padL + 10 + idx * (slotW + 4);
        const okH = b.ok * scaleH;
        const errH = b.err * scaleH;
        svg += `<rect x="${x}" y="${H - padB - okH}" width="${slotW - 4}" height="${okH}" rx="2" fill="#34d399"><title>t=${b.sec}s: ${b.ok} OK</title></rect>`;
        if (errH > 0) svg += `<rect x="${x}" y="${H - padB - okH - errH}" width="${slotW - 4}" height="${errH}" rx="2" fill="#fb7185"><title>t=${b.sec}s: ${b.err} blocked (429)</title></rect>`;
        svg += `<text x="${x + (slotW - 4) / 2}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">${b.sec}s</text>`;
      });
    }
    svg += `<rect x="${W - 140}" y="8" width="9" height="9" fill="#34d399" rx="2"/><text x="${W - 126}" y="16" fill="#94a3b8" font-family="monospace" font-size="9.5">200 OK</text>`;
    svg += `<rect x="${W - 76}" y="8" width="9" height="9" fill="#fb7185" rx="2"/><text x="${W - 62}" y="16" fill="#94a3b8" font-family="monospace" font-size="9.5">429 Drop</text>`;
    $('rlSvg').innerHTML = svg;

    $('rlLog').innerHTML = st.events.length
      ? st.events.map((ev) => `<div class="log-item ${ev.ok === true ? 'ok' : ev.ok === false ? 'err' : 'info'}">[t=${ev.t}s] <strong>${ev.code}</strong> ${esc(ev.detail)}</div>`).join('')
      : `<div class="muted small">No requests yet.</div>`;

    $('rlTradeoffs').innerHTML = `<table class="mono-table"><thead><tr><th>Algorithm</th><th>Memory</th><th>Burst Behavior</th><th>Accuracy</th><th>Pros</th><th>Cons</th></tr></thead><tbody>${E.RATE_LIMIT_TRADEOFFS.map((r) =>
      `<tr style="${r.id === st.algo ? 'background:rgba(56,189,248,0.08)' : ''}"><td style="color:${r.id === st.algo ? '#7dd3fc' : '#f1f5f9'};font-weight:700">${esc(r.name)}</td><td>${esc(r.memory)}</td><td>${esc(r.burst)}</td><td>${esc(r.accuracy)}</td><td>${esc(r.pros)}</td><td>${esc(r.cons)}</td></tr>`
    ).join('')}</tbody></table>`;
  }

  document.querySelectorAll('#rlAlgoTabs .subtab-btn').forEach((b) => {
    b.addEventListener('click', () => { rl.configure({ algo: b.dataset.algo }); renderRateLimiter(); });
  });
  ['rlLimit', 'rlWindow', 'rlRate'].forEach((id) => {
    $(id).addEventListener('change', () => {
      rl.configure({ limit: $('rlLimit').value, windowSec: $('rlWindow').value, refillRate: $('rlRate').value });
      renderRateLimiter();
    });
  });
  $('btnRlSend1').addEventListener('click', () => { rl.send(1); renderRateLimiter(); });
  $('btnRlBurst5').addEventListener('click', () => { rl.send(5); renderRateLimiter(); });
  $('btnRlAdv1').addEventListener('click', () => { rl.advance(1); renderRateLimiter(); });
  $('btnRlAdv5').addEventListener('click', () => { rl.advance(5); renderRateLimiter(); });
  $('btnRlReset').addEventListener('click', () => { rl.reset(); renderRateLimiter(); });

  /* ==========================================================================
     4. LOAD BALANCER & HEALTH CHECK LAB
     ========================================================================== */
  function renderLb() {
    const st = lb.getState();
    $('lbHealthTag').textContent = `${st.healthyCount} / ${st.servers.length} Healthy`;
    $('lbHealthTag').className = 'tag ' + (st.healthyCount === 0 ? 'err' : st.healthyCount < st.servers.length ? 'warn' : 'ok');

    $('lbKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Total Served</span><span class="kpi-value ok">${st.total}</span><span class="kpi-sub">Algo: ${st.algo}</span></div>
      <div class="kpi-card"><span class="kpi-label">Active Connections</span><span class="kpi-value accent">${st.active}</span><span class="kpi-sub">In-flight across pool</span></div>
      <div class="kpi-card"><span class="kpi-label">Healthy Backends</span><span class="kpi-value ${st.healthyCount >= 2 ? 'ok' : 'err'}">${st.healthyCount}/${st.servers.length}</span><span class="kpi-sub">Auto-failover enabled</span></div>
      <div class="kpi-card"><span class="kpi-label">503 Dropped</span><span class="kpi-value ${st.dropped > 0 ? 'err' : ''}">${st.dropped}</span><span class="kpi-sub">All nodes down</span></div>
    `;

    $('lbPool').innerHTML = st.servers.map((s) => `
      <div class="srv-card ${s.healthy ? '' : 'down'}">
        <div class="srv-top">
          <div><strong class="mono">${esc(s.id)}</strong> <span class="muted small">${esc(s.region)}</span></div>
          <button class="btn btn-xs ${s.healthy ? 'btn-run' : 'btn-danger'} lb-toggle" data-id="${s.id}">${s.healthy ? 'HEALTHY' : 'UNHEALTHY'}</button>
        </div>
        <div class="kv-list">
          <div><span>Active Conns</span><code>${s.active}</code></div>
          <div><span>Total Served</span><code>${s.total}</code></div>
          <div><span>Weight (WRR)</span><input type="number" min="1" max="10" value="${s.weight}" class="num-input lb-w" data-id="${s.id}" style="width:54px;padding:2px 6px" /></div>
        </div>
      </div>`).join('');

    $('lbPool').querySelectorAll('.lb-toggle').forEach((b) => {
      b.addEventListener('click', () => { lb.toggleHealth(b.dataset.id); renderLb(); });
    });
    $('lbPool').querySelectorAll('.lb-w').forEach((inp) => {
      inp.addEventListener('change', () => { lb.setWeight(inp.dataset.id, inp.value); renderLb(); });
    });

    // Bar chart SVG
    const maxVal = Math.max(4, ...st.servers.map((s) => s.total));
    let svg = '';
    st.servers.forEach((s, idx) => {
      const y = 24 + idx * 40;
      const bw = (s.total / maxVal) * 210;
      const color = !s.healthy ? '#fb7185' : idx === 0 ? '#38bdf8' : idx === 1 ? '#34d399' : idx === 2 ? '#fbbf24' : '#c084fc';
      svg += `<text x="12" y="${y + 15}" fill="${s.healthy ? '#e2e8f0' : '#fb7185'}" font-family="monospace" font-size="11.5" font-weight="700">${esc(s.id)}</text>`;
      svg += `<rect x="74" y="${y + 2}" width="210" height="18" rx="4" fill="#0b0f17" stroke="#1e293b" />`;
      svg += `<rect x="74" y="${y + 2}" width="${bw.toFixed(1)}" height="18" rx="4" fill="${color}" />`;
      svg += `<text x="294" y="${y + 15}" fill="#cbd5e1" font-family="monospace" font-size="11">${s.total} (${s.active}↑)</text>`;
    });
    $('lbSvg').innerHTML = svg;

    $('lbLog').innerHTML = st.log.length
      ? st.log.map((l) => `<div class="log-item ${l.kind}">${esc(l.msg)}</div>`).join('')
      : `<div class="muted small">Click Send 1 or Send 5 to route traffic.</div>`;
  }

  $('lbAlgo').addEventListener('change', (e) => { lb.algo = e.target.value; renderLb(); });
  $('lbClientIp').addEventListener('input', (e) => { lb.clientIp = e.target.value.trim() || '10.0.0.1'; });
  $('btnLbSend1').addEventListener('click', () => { lb.send(1, $('lbClientIp').value); renderLb(); });
  $('btnLbSend5').addEventListener('click', () => { lb.send(5, $('lbClientIp').value); renderLb(); });
  $('btnLbDrain').addEventListener('click', () => { lb.drain(2); renderLb(); });
  $('btnLbReset').addEventListener('click', () => { lb.reset(); renderLb(); });

  /* ==========================================================================
     5. CACHING STRATEGIES & EVICTION LAB
     ========================================================================== */
  function renderCaching() {
    const st = cache.getState();
    $('cachePolicy').value = st.policy;
    $('cacheCap').value = st.capacity;
    $('cacheStatsTag').textContent = `Hits: ${st.hits} · Miss: ${st.misses} (${st.hitRate.toFixed(0)}%)`;

    const slots = st.items.map((it) => {
      const isVictim = it.key === st.nextVictimKey;
      return `<div class="cache-slot ${isVictim ? 'victim' : ''}"><span class="cache-slot-key">${esc(it.key)}</span><span class="cache-slot-meta">${st.policy === 'LFU' ? `freq: ${it.freq}` : (isVictim ? 'NEXT EVICT' : 'cached')}</span></div>`;
    });
    while (slots.length < st.capacity) {
      slots.push(`<div class="cache-slot empty"><span class="cache-slot-key">&mdash;</span><span class="cache-slot-meta">empty</span></div>`);
    }
    $('cacheSlots').innerHTML = slots.join('');
    $('cacheOrderHint').innerHTML = st.policy === 'LRU'
      ? 'MRU (most recently used) on left &rarr; LRU (evicted next, red) on right.'
      : 'LFU evicts lowest frequency key (ties broken by oldest access, highlighted red).';
    $('cacheLog').innerHTML = st.log.length
      ? st.log.map((l) => `<div class="log-item ${l.kind}">${esc(l.msg)}</div>`).join('')
      : `<div class="muted small">Tap A, B, C, D, E or click Run Scan Demo to see eviction in action.</div>`;

    // Pattern stepper
    const pat = E.CACHE_PATTERNS.find((p) => p.id === st.patternId) || E.CACHE_PATTERNS[0];
    $('patTag').textContent = pat.name;
    document.querySelectorAll('#patTabs .subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.pat === pat.id));
    const step = pat.steps[st.patternStep] || pat.steps[0];
    const isAct = (id) => step.active.includes(id);

    $('patSvg').innerHTML = `
      <defs><marker id="cArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#38bdf8"/></marker></defs>
      <rect x="20" y="38" width="106" height="58" rx="8" fill="${isAct('app') ? 'rgba(56,189,248,0.18)' : '#101622'}" stroke="${isAct('app') ? '#38bdf8' : '#2d3d57'}" stroke-width="2"/>
      <text x="73" y="64" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">APP</text>
      <text x="73" y="80" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">API Service</text>

      <rect x="177" y="38" width="106" height="58" rx="8" fill="${isAct('cache') ? 'rgba(52,211,153,0.18)' : '#101622'}" stroke="${isAct('cache') ? '#34d399' : '#2d3d57'}" stroke-width="2"/>
      <text x="230" y="64" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">CACHE</text>
      <text x="230" y="80" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">Redis (~0.5ms)</text>

      <rect x="334" y="38" width="106" height="58" rx="8" fill="${isAct('db') ? 'rgba(251,191,36,0.18)' : '#101622'}" stroke="${isAct('db') ? '#fbbf24' : '#2d3d57'}" stroke-width="2"/>
      <text x="387" y="64" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">DB</text>
      <text x="387" y="80" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">Postgres (~10ms)</text>

      <line x1="126" y1="67" x2="175" y2="67" stroke="#38bdf8" stroke-width="2" marker-end="url(#cArr)"/>
      <line x1="283" y1="67" x2="332" y2="67" stroke="#38bdf8" stroke-width="2" marker-end="url(#cArr)"/>
      <path d="M 73 96 Q 230 132 387 96" fill="none" stroke="#94a3b8" stroke-dasharray="4,3" stroke-width="1.5" opacity="${pat.id === 'cache-aside' ? '1' : '0.2'}"/>
      <text x="230" y="20" text-anchor="middle" fill="#7dd3fc" font-family="monospace" font-size="11" font-weight="700">Step ${st.patternStep + 1}: ${esc(step.label)}</text>
    `;

    $('patSteps').innerHTML = pat.steps.map((s, i) =>
      `<button class="step-pill ${i === st.patternStep ? 'active' : ''}" data-step="${i}"><strong>${i + 1}. ${esc(s.label)}</strong><div class="muted" style="font-size:10.5px;margin-top:2px">${esc(s.desc)}</div></button>`
    ).join('');
    $('patSteps').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { cache.patternStep = Number(b.dataset.step); renderCaching(); });
    });

    $('patMeta').innerHTML = `
      <div><strong>Write Cost:</strong> ${esc(pat.writeCost)}</div>
      <div><strong>Read Miss:</strong> ${esc(pat.readMissCost)}</div>
      <div><strong>Consistency:</strong> ${esc(pat.consistency)}</div>
      <div><strong>Failure Risk:</strong> ${esc(pat.failure)}</div>
      <div class="muted mt-8"><em>Best for:</em> ${esc(pat.useCase)}</div>`;
  }

  $('cachePolicy').addEventListener('change', (e) => { cache.setPolicy(e.target.value); renderCaching(); });
  $('cacheCap').addEventListener('change', (e) => { cache.setCapacity(e.target.value); renderCaching(); });
  $('btnCacheReset').addEventListener('click', () => { cache.reset(); renderCaching(); });
  $('btnCacheAccess').addEventListener('click', () => { cache.access($('cacheKeyInput').value); renderCaching(); });
  $('cacheKeyInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btnCacheAccess').click(); });
  document.querySelectorAll('.cache-quick').forEach((b) => {
    b.addEventListener('click', () => { $('cacheKeyInput').value = b.dataset.k; cache.access(b.dataset.k); renderCaching(); });
  });
  $('btnCacheSeq').addEventListener('click', () => {
    cache.reset();
    ['A', 'A', 'A', 'B', 'C', 'D', 'E', 'A'].forEach((k) => cache.access(k));
    renderCaching();
    toast(`Ran A,A,A,B,C,D,E,A — compare LRU vs LFU!`, 'ok');
  });
  document.querySelectorAll('#patTabs .subtab-btn').forEach((b) => {
    b.addEventListener('click', () => { cache.patternId = b.dataset.pat; cache.patternStep = 0; renderCaching(); });
  });

  /* ==========================================================================
     6. KAFKA EVENT STREAMING LAB
     ========================================================================== */
  function renderKafka() {
    const st = kafka.getState();
    $('kfPartCount').value = st.partitionCount;
    $('kfGroupTag').textContent = `Group: ${st.consumers.length} consumer${st.consumers.length === 1 ? '' : 's'}${st.idleConsumers.length ? ` (${st.idleConsumers.join(',')} idle!)` : ''}`;
    $('kfDlqTag').textContent = `${st.dlq.length} msg${st.dlq.length === 1 ? '' : 's'}`;

    $('kfKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Partitions</span><span class="kpi-value accent">${st.partitionCount}</span><span class="kpi-sub">Ordered within partition</span></div>
      <div class="kpi-card"><span class="kpi-label">Active Consumers</span><span class="kpi-value ok">${st.consumers.length}</span><span class="kpi-sub">${st.idleConsumers.length ? `${st.idleConsumers.length} idle (&gt; partitions)` : 'All assigned'}</span></div>
      <div class="kpi-card"><span class="kpi-label">Total Consumer Lag</span><span class="kpi-value ${st.totalLag === 0 ? 'ok' : st.totalLag < 5 ? 'warn' : 'err'}">${st.totalLag}</span><span class="kpi-sub">LEO &minus; Committed Offset</span></div>
      <div class="kpi-card"><span class="kpi-label">Dead Letter Queue</span><span class="kpi-value ${st.dlq.length ? 'err' : ''}">${st.dlq.length}</span><span class="kpi-sub">Poison messages isolated</span></div>
    `;

    $('kfPartitions').innerHTML = st.partitions.map((p) => {
      const cells = p.messages.map((m) => {
        const committed = m.offset < p.committedOffset;
        const cls = m.poison ? 'poison' : committed ? 'committed' : 'uncommitted';
        return `<span class="offset-cell ${cls}" title="offset ${m.offset} | key=${esc(m.key)} | ${esc(m.value)}">#${m.offset} ${esc(m.key === '(null)' ? 'rr' : m.key)}</span>`;
      }).join('');
      return `
        <div class="part-card">
          <div class="part-head">
            <div><strong class="mono text-accent">Partition ${p.id}</strong> <span class="tag ${p.assignedConsumer ? 'ok' : 'err'}">${p.assignedConsumer ? `→ ${p.assignedConsumer}` : 'UNASSIGNED'}</span></div>
            <div class="mono small muted">LEO: <strong style="color:#f8fafc">${p.leo}</strong> &middot; Committed: <strong style="color:#34d399">${p.committedOffset}</strong> &middot; Lag: <strong style="color:${p.lag ? '#fbbf24' : '#34d399'}">${p.lag}</strong></div>
          </div>
          <div class="offset-strip">${cells || '<span class="muted small">Empty partition</span>'}</div>
        </div>`;
    }).join('');

    $('kfDlq').innerHTML = st.dlq.length
      ? st.dlq.map((d) => `<div class="log-item err"><strong>P${d.partition}@${d.offset}</strong> ${esc(d.value)}<div class="muted" style="font-size:10px">${esc(d.reason)} (${d.consumer})</div></div>`).join('')
      : `<div class="muted small">No poison messages. Click "Publish Poison" then "Consume Batch".</div>`;

    $('kfLog').innerHTML = st.log.map((l) => `<div class="log-item ${l.kind}">${esc(l.msg)}</div>`).join('');
  }

  $('kfPartCount').addEventListener('change', (e) => { kafka.setPartitions(Number(e.target.value)); renderKafka(); });
  $('btnKfAddC').addEventListener('click', () => { const r = kafka.addConsumer(); if (!r.ok) toast(r.msg, 'warn'); renderKafka(); });
  $('btnKfRemC').addEventListener('click', () => { const r = kafka.removeConsumer(); if (!r.ok) toast(r.msg, 'warn'); renderKafka(); });
  $('btnKfConsume').addEventListener('click', () => { kafka.consumeBatch(1); renderKafka(); });
  $('btnKfReset').addEventListener('click', () => { kafka.reset(kafka.partitionCount); renderKafka(); });
  $('btnKfPub').addEventListener('click', () => { kafka.publish($('kfKey').value, $('kfVal').value, false); renderKafka(); });
  $('btnKfPoison').addEventListener('click', () => { kafka.publish($('kfKey').value || 'bad:99', 'CorruptJSON', true); renderKafka(); toast('Poison event queued — consume to watch DLQ!', 'warn'); });

  /* ==========================================================================
     7. CAP, PACELC & RAFT QUORUM LAB
     ========================================================================== */
  function renderQuorumCalc() {
    const q = E.computeQuorum($('qN').value, $('qW').value, $('qR').value);
    $('qBadge').textContent = q.strong ? `Strong (W+R=${q.W + q.R} > ${q.N})` : `Eventual (W+R=${q.W + q.R} ≤ ${q.N})`;
    $('qBadge').className = 'tag ' + (q.strong ? 'ok' : 'warn');
    $('qOut').textContent =
      `N=${q.N} replicas, W=${q.W} write ACKs, R=${q.R} read ACKs\n` +
      `Overlap: ${q.overlap} node(s) | Check: ${q.W} + ${q.R} ${q.strong ? '>' : '≤'} ${q.N}\n` +
      `Profile: ${q.profile}\n` +
      `Write fault tolerance: ${q.writeFaultTol} dead node(s)\n` +
      `Read fault tolerance:  ${q.readFaultTol} dead node(s)`;
  }

  function renderRaft() {
    const st = raft.getState();
    $('raftTag').textContent = st.hasQuorum ? `QUORUM OK (${st.upCount}/5 UP)` : `NO QUORUM (${st.upCount}/5 UP)`;
    $('raftTag').className = 'tag ' + (st.hasQuorum ? 'ok' : 'err');
    $('btnRaftWriteMin').classList.toggle('hidden', !st.partitioned);
    $('btnRaftPart').textContent = st.partitioned ? 'Heal Network Partition' : 'Toggle Partition (2 vs 3)';

    $('raftKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Current Term</span><span class="kpi-value accent">${st.term}</span><span class="kpi-sub">Monotonic Raft epoch</span></div>
      <div class="kpi-card"><span class="kpi-label">Healthy Nodes</span><span class="kpi-value ${st.upCount >= 3 ? 'ok' : 'err'}">${st.upCount} / 5</span><span class="kpi-sub">Majority quorum = 3</span></div>
      <div class="kpi-card"><span class="kpi-label">Network Status</span><span class="kpi-value ${st.partitioned ? 'warn' : 'ok'}">${st.partitioned ? 'SPLIT (2|3)' : 'CONNECTED'}</span><span class="kpi-sub">${st.partitioned ? `A:${st.zoneAUp}/2 · B:${st.zoneBUp}/3` : 'Full mesh'}</span></div>
      <div class="kpi-card"><span class="kpi-label">Safety Mode</span><span class="kpi-value ok">CP (Raft)</span><span class="kpi-sub">Minority rejects writes</span></div>
    `;

    // Topology SVG
    const pos = { N1: [85, 58], N2: [85, 122], N3: [300, 48], N4: [445, 84], N5: [300, 128] };
    let svg = '';
    if (st.partitioned) {
      svg += `<line x1="196" y1="12" x2="196" y2="154" stroke="#fb7185" stroke-width="2.5" stroke-dasharray="6,5" />`;
      svg += `<text x="196" y="15" text-anchor="middle" fill="#fb7185" font-family="monospace" font-size="9.5" font-weight="700">PARTITION</text>`;
      svg += `<text x="85" y="20" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="9.5">MINORITY (${st.zoneAUp}/2)</text>`;
      svg += `<text x="372" y="20" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="9.5">MAJORITY (${st.zoneBUp}/3)</text>`;
    }
    const ids = st.nodes.map((n) => n.id);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = st.nodes[i], b = st.nodes[j];
        if (!a.up || !b.up) continue;
        if (st.partitioned && a.zone !== b.zone) continue;
        const [x1, y1] = pos[a.id], [x2, y2] = pos[b.id];
        svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2d3d57" stroke-width="1.4" />`;
      }
    }
    st.nodes.forEach((n) => {
      const [x, y] = pos[n.id];
      const fill = !n.up ? '#1f1218' : n.role === 'LEADER' ? 'rgba(251,191,36,0.22)' : n.role === 'CANDIDATE' ? 'rgba(192,132,252,0.22)' : 'rgba(52,211,153,0.16)';
      const stroke = !n.up ? '#fb7185' : n.role === 'LEADER' ? '#fbbf24' : n.role === 'CANDIDATE' ? '#c084fc' : '#34d399';
      svg += `<circle cx="${x}" cy="${y}" r="22" fill="${fill}" stroke="${stroke}" stroke-width="2.2" />`;
      svg += `<text x="${x}" y="${y - 2}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11.5" font-weight="700">${n.id}</text>`;
      svg += `<text x="${x}" y="${y + 11}" text-anchor="middle" fill="${stroke}" font-family="monospace" font-size="7.8">${n.up ? n.role.slice(0, 6) : 'DOWN'}</text>`;
    });
    $('raftSvg').innerHTML = svg;

    // Interactive zone buttons
    const zoneBtn = (n) => `
      <button class="raft-node-btn ${!n.up ? 'is-down' : n.role === 'LEADER' ? 'is-leader' : n.role === 'CANDIDATE' ? 'is-cand' : ''}" data-nid="${n.id}">
        <div style="display:flex;justify-content:space-between;width:100%"><strong>${n.id}</strong><span class="tag ${!n.up ? 'err' : n.role === 'LEADER' ? 'warn' : 'ok'}" style="font-size:9px;padding:0 5px">${n.role}</span></div>
        <span class="muted" style="font-size:10px">Log len: ${n.log.length} · Commit: #${n.commitIdx}</span>
      </button>`;

    const zA = st.nodes.filter((n) => n.zone === 'A');
    const zB = st.nodes.filter((n) => n.zone === 'B');
    $('raftZones').innerHTML = `
      <div class="raft-zone ${st.partitioned ? 'partitioned-a' : ''}">
        <div class="small mono muted mb-8">ZONE A (${st.zoneAUp}/2 UP)${st.partitioned ? ' — <strong class="text-err">MINORITY</strong>' : ''}</div>
        <div class="chip-row">${zA.map(zoneBtn).join('')}</div>
      </div>
      <div class="raft-zone ${st.partitioned ? 'partitioned-b' : ''}">
        <div class="small mono muted mb-8">ZONE B (${st.zoneBUp}/3 UP)${st.partitioned ? ' — <strong class="text-ok">MAJORITY</strong>' : ''}</div>
        <div class="chip-row">${zB.map(zoneBtn).join('')}</div>
      </div>`;

    $('raftZones').querySelectorAll('[data-nid]').forEach((b) => {
      b.addEventListener('click', () => { raft.toggleNode(b.dataset.nid); renderRaft(); });
    });

    $('raftTrace').innerHTML = st.trace.map((t) =>
      `<div class="log-item ${/COMMITTED|won election|HEALED/i.test(t) ? 'ok' : /BLOCKED|REJECTED|crashed|PARTITION/i.test(t) ? 'err' : 'info'}">${esc(t)}</div>`
    ).join('');
    renderQuorumCalc();
  }

  $('btnRaftElect').addEventListener('click', () => { raft.triggerElection(raft.partitioned ? 'B' : 'A'); renderRaft(); });
  $('btnRaftPart').addEventListener('click', () => { raft.togglePartition(); renderRaft(); });
  $('btnRaftReset').addEventListener('click', () => { raft.reset(); renderRaft(); });
  $('btnRaftWriteMaj').addEventListener('click', () => { raft.appendEntry($('raftCmd').value, 'B'); renderRaft(); });
  $('btnRaftWriteMin').addEventListener('click', () => { raft.appendEntry($('raftCmd').value, 'A'); renderRaft(); });
  ['qN', 'qW', 'qR'].forEach((id) => $(id).addEventListener('input', renderQuorumCalc));

  /* ==========================================================================
     8. RESILIENCE: CIRCUIT BREAKER & BACKOFF
     ========================================================================== */
  function renderResilience() {
    const st = res.getState();
    $('cbStateTag').textContent = st.state + (st.state === 'OPEN' ? ` (${st.cooldownLeft}s left)` : '');
    $('cbStateTag').className = 'tag ' + (st.state === 'CLOSED' ? 'ok' : st.state === 'OPEN' ? 'err' : 'warn');

    const col = (name) => name === 'CLOSED' ? '#34d399' : name === 'OPEN' ? '#fb7185' : '#fbbf24';
    const act = (name) => st.state === name;
    $('cbSvg').innerHTML = `
      <defs><marker id="cbArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#64748b"/></marker></defs>
      <rect x="28" y="64" width="132" height="62" rx="10" fill="${act('CLOSED') ? 'rgba(52,211,153,0.22)' : '#101622'}" stroke="${act('CLOSED') ? '#34d399' : '#2d3d57'}" stroke-width="${act('CLOSED') ? 3 : 1.5}"/>
      <text x="94" y="92" text-anchor="middle" fill="${act('CLOSED') ? '#6ee7b7' : '#cbd5e1'}" font-family="monospace" font-size="13" font-weight="700">CLOSED</text>
      <text x="94" y="110" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">fail: ${st.failures}/${st.failureThreshold}</text>

      <rect x="204" y="64" width="132" height="62" rx="10" fill="${act('OPEN') ? 'rgba(251,113,133,0.22)' : '#101622'}" stroke="${act('OPEN') ? '#fb7185' : '#2d3d57'}" stroke-width="${act('OPEN') ? 3 : 1.5}"/>
      <text x="270" y="92" text-anchor="middle" fill="${act('OPEN') ? '#fda4af' : '#cbd5e1'}" font-family="monospace" font-size="13" font-weight="700">OPEN</text>
      <text x="270" y="110" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">wait: ${st.cooldownLeft}s</text>

      <rect x="380" y="64" width="132" height="62" rx="10" fill="${act('HALF-OPEN') ? 'rgba(251,191,36,0.22)' : '#101622'}" stroke="${act('HALF-OPEN') ? '#fbbf24' : '#2d3d57'}" stroke-width="${act('HALF-OPEN') ? 3 : 1.5}"/>
      <text x="446" y="92" text-anchor="middle" fill="${act('HALF-OPEN') ? '#fde68a' : '#cbd5e1'}" font-family="monospace" font-size="12.5" font-weight="700">HALF-OPEN</text>
      <text x="446" y="110" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">ok: ${st.halfOpenSuccesses}/${st.successThreshold}</text>

      <line x1="160" y1="88" x2="202" y2="88" stroke="#fb7185" stroke-width="1.8" marker-end="url(#cbArr)"/>
      <text x="181" y="79" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="8.5">≥${st.failureThreshold} fail</text>

      <line x1="336" y1="88" x2="378" y2="88" stroke="#fbbf24" stroke-width="1.8" marker-end="url(#cbArr)"/>
      <text x="357" y="79" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="8.5">timer=0</text>

      <path d="M 446 64 Q 270 10 94 64" fill="none" stroke="#34d399" stroke-width="1.6" marker-end="url(#cbArr)"/>
      <text x="270" y="25" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="9">probe success (${st.successThreshold}×)</text>

      <path d="M 446 126 Q 358 175 270 126" fill="none" stroke="#fb7185" stroke-width="1.6" stroke-dasharray="4,3" marker-end="url(#cbArr)"/>
      <text x="358" y="168" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="9">any probe fails → re-open</text>
    `;

    $('cbStats').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">State</span><span class="kpi-value" style="color:${col(st.state)}">${st.state}</span></div>
      <div class="kpi-card"><span class="kpi-label">200 OK</span><span class="kpi-value ok">${st.stats.ok}</span></div>
      <div class="kpi-card"><span class="kpi-label">500 Errors</span><span class="kpi-value err">${st.stats.fail}</span></div>
      <div class="kpi-card"><span class="kpi-label">Fast-Failed</span><span class="kpi-value warn">${st.stats.rejected}</span></div>
    `;

    $('cbLog').innerHTML = st.log.map((l) =>
      `<div class="log-item ${/OK|RECOVERED/i.test(l) ? 'ok' : /TRIPPED|FAILED|RE-OPENED|FAST-FAIL/i.test(l) ? 'err' : 'warn'}">${esc(l)}</div>`
    ).join('');

    renderBackoff();
  }

  function renderBackoff() {
    const base = Math.max(50, Number($('boBase').value) || 200);
    const cap = Math.max(base, Number($('boCap').value) || 6400);
    const rows = res.computeBackoff(base, cap, 6);
    const W = 760, H = 215, padL = 56, padB = 30, padT = 28;
    const maxMs = Math.max(cap, ...rows.map((r) => r.exp));
    const scaleY = (v) => (H - padB) - (v / maxMs) * (H - padB - padT);

    let svg = `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#2d3d57"/>`;
    svg += `<line x1="${padL}" y1="${H - padB}" x2="${W - 20}" y2="${H - padB}" stroke="#2d3d57"/>`;
    [0, 0.5, 1].forEach((f) => {
      const val = Math.round(maxMs * f);
      const y = scaleY(val);
      svg += `<line x1="${padL}" y1="${y}" x2="${W - 20}" y2="${y}" stroke="#1e293b" stroke-dasharray="3,3"/>`;
      svg += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" font-family="monospace" font-size="9.5">${val}ms</text>`;
    });

    const grpW = (W - padL - 36) / rows.length;
    rows.forEach((r, i) => {
      const gx = padL + 16 + i * grpW;
      // Fixed bar
      const fy = scaleY(r.fixed);
      svg += `<rect x="${gx}" y="${fy}" width="18" height="${(H - padB) - fy}" fill="#94a3b8" opacity="0.55" rx="2"><title>Fixed: ${r.fixed}ms</title></rect>`;
      // Exp bar
      const ey = scaleY(r.exp);
      svg += `<rect x="${gx + 22}" y="${ey}" width="18" height="${(H - padB) - ey}" fill="#fb7185" opacity="0.72" rx="2"><title>Exponential: ${r.exp}ms</title></rect>`;
      // Jitter window bar + 5 client scatter dots!
      svg += `<rect x="${gx + 44}" y="${ey}" width="24" height="${(H - padB) - ey}" fill="rgba(52,211,153,0.18)" stroke="#34d399" stroke-dasharray="2,2" rx="2"/>`;
      r.jitterSamples.forEach((ms, si) => {
        const dx = gx + 48 + si * 4;
        const dy = scaleY(ms);
        svg += `<circle cx="${dx}" cy="${dy}" r="3.4" fill="#34d399" stroke="#070a0f" stroke-width="0.9"><title>Client ${si + 1} Full Jitter: ${ms}ms</title></circle>`;
      });
      svg += `<text x="${gx + 32}" y="${H - 12}" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="10">Attempt ${r.attempt}</text>`;
    });

    // Legend
    svg += `<rect x="${padL + 10}" y="8" width="10" height="10" fill="#94a3b8" opacity="0.65" rx="2"/><text x="${padL + 24}" y="17" fill="#cbd5e1" font-family="monospace" font-size="10">Fixed (${base * 2}ms)</text>`;
    svg += `<rect x="${padL + 140}" y="8" width="10" height="10" fill="#fb7185" rx="2"/><text x="${padL + 154}" y="17" fill="#cbd5e1" font-family="monospace" font-size="10">Exponential (no jitter spike)</text>`;
    svg += `<circle cx="${padL + 356}" cy="13" r="4.5" fill="#34d399"/><text x="${padL + 366}" y="17" fill="#cbd5e1" font-family="monospace" font-size="10">Exp + Full Jitter (5 clients spread)</text>`;
    svg += `<text x="${padL + 595}" y="17" fill="#64748b" font-family="monospace" font-size="9.5">No Retry = 0ms (drops)</text>`;
    $('boSvg').innerHTML = svg;
  }

  ['cbFailThresh', 'cbSuccThresh', 'cbCooldown'].forEach((id) => {
    $(id).addEventListener('change', () => {
      res.configure({ failureThreshold: $('cbFailThresh').value, successThreshold: $('cbSuccThresh').value, cooldownSec: $('cbCooldown').value });
      renderResilience();
    });
  });
  $('btnCbOk').addEventListener('click', () => { res.send(true); renderResilience(); });
  $('btnCbFail').addEventListener('click', () => { res.send(false); renderResilience(); });
  $('btnCbTick').addEventListener('click', () => { res.advance(5); renderResilience(); });
  $('btnCbReset').addEventListener('click', () => { res.reset(); renderResilience(); });
  $('boBase').addEventListener('input', renderBackoff);
  $('boCap').addEventListener('input', renderBackoff);
  $('btnBoReroll').addEventListener('click', () => { res.rerollJitter(); renderBackoff(); });

  /* ==========================================================================
     9. ARCHITECTURE BLUEPRINTS (6 CUSTOM SVGs)
     ========================================================================== */
  function drawNode(x, y, w, h, title, sub, color) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#101622" stroke="${color}" stroke-width="1.8"/>` +
           `<text x="${x + w / 2}" y="${y + h / 2 - 4}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11.2" font-weight="700">${esc(title)}</text>` +
           `<text x="${x + w / 2}" y="${y + h / 2 + 12}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.2">${esc(sub)}</text>`;
  }
  function drawArrow(x1, y1, x2, y2, label, color = '#38bdf8') {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 6;
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="1.6" marker-end="url(#bpArr)"/>` +
           (label ? `<text x="${mx}" y="${my}" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="8.6">${esc(label)}</text>` : '');
  }

  function blueprintSvg(id) {
    const defs = `<defs><marker id="bpArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#38bdf8"/></marker></defs>`;
    if (id === 'url-shortener') {
      return defs +
        drawNode(18, 88, 100, 56, 'Clients', 'Web / Mobile', '#94a3b8') +
        drawNode(160, 88, 112, 56, 'CDN / LB', 'Edge 301 + TLS', '#38bdf8') +
        drawNode(316, 88, 128, 56, 'URL Service', 'Stateless API', '#818cf8') +
        drawNode(494, 24, 132, 54, 'Redis Cache', 'Hot 20% LRU', '#34d399') +
        drawNode(494, 92, 132, 54, 'Sharded DB', 'short_code PK', '#fbbf24') +
        drawNode(494, 160, 132, 54, 'ID Allocator', 'Snowflake/ZK', '#c084fc') +
        drawNode(670, 92, 130, 54, 'Kafka → Click', 'Async Analytics', '#fb923c') +
        drawArrow(118, 116, 158, 116, 'HTTPS') + drawArrow(272, 116, 314, 116, 'GET /:id') +
        drawArrow(444, 102, 492, 52, 'read', '#34d399') + drawArrow(444, 116, 492, 118, 'miss', '#fbbf24') +
        drawArrow(444, 132, 492, 184, 'Base62', '#c084fc') + drawArrow(626, 118, 668, 118, 'event', '#fb923c');
    }
    if (id === 'rate-limiter') {
      return defs +
        drawNode(20, 88, 102, 56, 'Clients', 'API Traffic', '#94a3b8') +
        drawNode(164, 88, 134, 56, 'API Gateway', 'RL Middleware', '#38bdf8') +
        drawNode(352, 26, 146, 56, 'Redis Cluster', 'Atomic Lua Script', '#34d399') +
        drawNode(352, 148, 146, 56, 'Rules Config', 'Tier Quotas DB', '#fbbf24') +
        drawNode(556, 48, 128, 54, 'Backend Pool', '200 OK Path', '#818cf8') +
        drawNode(556, 132, 128, 54, 'HTTP 429', 'Retry-After Hdr', '#fb7185') +
        drawArrow(122, 116, 162, 116, 'req') + drawArrow(298, 102, 350, 56, 'INCR/EVAL', '#34d399') +
        drawArrow(298, 132, 350, 174, 'pull rules', '#fbbf24') + drawArrow(498, 64, 554, 72, 'allow', '#34d399') +
        drawArrow(298, 118, 554, 156, 'exceeded', '#fb7185');
    }
    if (id === 'chat') {
      return defs +
        drawNode(18, 86, 98, 56, 'Sender', 'Mobile/Web', '#94a3b8') +
        drawNode(156, 86, 126, 56, 'WS Gateway 1', 'Stateful TCP', '#38bdf8') +
        drawNode(330, 22, 138, 54, 'Chat Service', 'Ordering & Seq', '#818cf8') +
        drawNode(330, 92, 138, 54, 'Session Map', 'Redis user→pod', '#34d399') +
        drawNode(330, 162, 138, 54, 'Cassandra', 'conv_id, seq', '#fbbf24') +
        drawNode(518, 86, 126, 56, 'WS Gateway 2', 'Recipient Pod', '#38bdf8') +
        drawNode(688, 42, 114, 52, 'Recipient', 'Online WSS', '#34d399') +
        drawNode(688, 134, 114, 52, 'FCM / APNs', 'Offline Push', '#fb923c') +
        drawArrow(116, 114, 154, 114, 'WSS') + drawArrow(282, 102, 328, 50, 'msg') +
        drawArrow(468, 48, 516, 102, 'route') + drawArrow(399, 76, 399, 90, '', '#34d399') +
        drawArrow(399, 146, 399, 160, '', '#fbbf24') + drawArrow(644, 100, 686, 70, 'push', '#34d399') +
        drawArrow(644, 128, 686, 158, 'offline', '#fb923c');
    }
    if (id === 'news-feed') {
      return defs +
        drawNode(18, 42, 104, 52, 'Author Post', 'POST /posts', '#94a3b8') +
        drawNode(162, 42, 128, 52, 'Post Service', 'Validate + ID', '#818cf8') +
        drawNode(334, 42, 138, 52, 'Fan-out Worker', 'Push <10K fol.', '#fbbf24') +
        drawNode(518, 42, 138, 52, 'Feed Cache', 'Redis ZSET/user', '#34d399') +
        drawNode(18, 142, 104, 52, 'Reader App', 'GET /feed', '#94a3b8') +
        drawNode(162, 142, 128, 52, 'Feed Mixer', 'Merge Push+Pull', '#38bdf8') +
        drawNode(334, 142, 138, 52, 'Celeb Store', 'Pull at read!', '#fb7185') +
        drawNode(518, 142, 138, 52, 'Post/User DB', 'Hydrate mget', '#c084fc') +
        drawArrow(122, 68, 160, 68, '') + drawArrow(290, 68, 332, 68, 'Kafka') +
        drawArrow(472, 68, 516, 68, 'ZADD', '#34d399') + drawArrow(122, 168, 160, 168, '') +
        drawArrow(290, 168, 332, 168, 'VIPs', '#fb7185') + drawArrow(290, 152, 516, 84, 'read', '#34d399') +
        drawArrow(472, 168, 516, 168, 'hydrate', '#c084fc');
    }
    if (id === 'payments') {
      return defs +
        drawNode(18, 88, 106, 56, 'Checkout', 'Idemp-Key', '#94a3b8') +
        drawNode(162, 88, 134, 56, 'Payment Svc', 'Saga Orchestr.', '#38bdf8') +
        drawNode(344, 24, 142, 54, 'Ledger DB (ACID)', 'Double-entry', '#34d399') +
        drawNode(344, 92, 142, 54, 'Outbox Table', 'Same local TX', '#fbbf24') +
        drawNode(344, 160, 142, 54, 'External PSP', 'Stripe / Bank', '#c084fc') +
        drawNode(536, 92, 128, 54, 'Kafka Relay', 'Async Events', '#fb923c') +
        drawNode(698, 92, 106, 54, 'Reconcile', 'Daily Audit', '#818cf8') +
        drawArrow(124, 116, 160, 116, 'POST') + drawArrow(296, 102, 342, 52, 'debit/cr', '#34d399') +
        drawArrow(296, 116, 342, 118, 'atomic', '#fbbf24') + drawArrow(296, 130, 342, 184, 'charge', '#c084fc') +
        drawArrow(486, 118, 534, 118, 'CDC', '#fb923c') + drawArrow(664, 118, 696, 118, 'audit');
    }
    // typeahead
    return defs +
      drawNode(18, 46, 108, 54, 'Keystroke', 'Debounce 150ms', '#94a3b8') +
      drawNode(168, 46, 132, 54, 'CDN / Edge', '1-2 char prefix', '#34d399') +
      drawNode(344, 46, 148, 54, 'Trie Service', 'Sharded a-g,h-p', '#38bdf8') +
      drawNode(536, 46, 140, 54, 'In-Memory Trie', 'Precomp top-K', '#818cf8') +
      drawNode(168, 146, 132, 54, 'Search Logs', 'Kafka Stream', '#fb923c') +
      drawNode(344, 146, 148, 54, 'Aggregator', 'Flink / Spark', '#fbbf24') +
      drawNode(536, 146, 140, 54, 'S3 Snapshots', 'Blue-Green Swap', '#c084fc') +
      drawArrow(126, 73, 166, 73, 'GET') + drawArrow(300, 73, 342, 73, 'miss') +
      drawArrow(492, 73, 534, 73, 'O(len)', '#34d399') + drawArrow(300, 173, 342, 173, 'count') +
      drawArrow(492, 173, 534, 173, 'hourly') + drawArrow(606, 146, 606, 102, 'swap', '#c084fc');
  }

  let activeBpId = E.BLUEPRINTS[0].id;
  function renderBlueprints() {
    $('bpTabs').innerHTML = E.BLUEPRINTS.map((b) =>
      `<button class="subtab-btn ${b.id === activeBpId ? 'active' : ''}" data-bp="${b.id}">${esc(b.title.split(' (')[0])}</button>`
    ).join('');
    $('bpTabs').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { activeBpId = b.dataset.bp; renderBlueprints(); });
    });

    const bp = E.BLUEPRINTS.find((x) => x.id === activeBpId) || E.BLUEPRINTS[0];
    $('bpTitle').textContent = bp.title;
    $('bpScale').textContent = bp.scale;
    $('bpSummary').textContent = bp.summary;
    $('bpSvg').innerHTML = blueprintSvg(bp.id);

    $('bpApi').innerHTML = `<div class="code-block" style="margin-top:0">${bp.apis.map(esc).join('\n')}</div><div class="small muted mt-8"><strong style="color:#f8fafc">Data Model:</strong> ${esc(bp.dataModel)}</div>`;
    $('bpBottlenecks').innerHTML = `<ul style="margin:0;padding-left:18px;font-size:12.8px">${bp.bottlenecks.map((x) => `<li style="margin:4px 0">${esc(x)}</li>`).join('')}</ul>`;
    $('bpScaling').innerHTML = `<ul style="margin:0 0 8px;padding-left:18px;font-size:12.8px">${bp.scaling.map((x) => `<li style="margin:4px 0">${esc(x)}</li>`).join('')}</ul><div class="callout warn" style="font-size:12px"><strong>Trade-offs:</strong> ${bp.tradeoffs.map(esc).join(' ')}</div>`;
  }

  /* ==========================================================================
     TUTORIAL MODAL (18 Lessons, localStorage Persistence, No Quizzes)
     ========================================================================== */
  const TUT_KEY = 'sysdesign_tut_done_v1';
  let tutDone = new Set();
  try { tutDone = new Set(JSON.parse(localStorage.getItem(TUT_KEY) || '[]')); } catch (_) { tutDone = new Set(); }
  let tutIdx = 0;

  function saveTut() {
    try { localStorage.setItem(TUT_KEY, JSON.stringify([...tutDone])); } catch (_) {}
  }

  function renderTut() {
    const lesson = TUT[tutIdx];
    const pct = Math.round((tutDone.size / TUT.length) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${tutDone.size}/${TUT.length} (${pct}%)`;
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUT.length}`;

    $('tutSidebar').innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-i="${i}">
        <span class="tut-nav-title">${l.id}. ${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)}</span>
      </button>`).join('');
    $('tutSidebar').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { tutIdx = Number(b.dataset.i); renderTut(); });
    });

    const isDone = tutDone.has(lesson.id);
    $('tutContent').innerHTML = `
      <div class="row-gap"><span class="tag">${esc(lesson.level)}</span><span class="tag indigo">Lesson ${lesson.id} of ${TUT.length}</span></div>
      <h3>${esc(lesson.title)}</h3>
      <p class="muted">${esc(lesson.summary)}</p>
      ${lesson.body}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer"><input type="checkbox" id="tutCheckDone" ${isDone ? 'checked' : ''} /> Mark lesson complete</label>
        <span class="small muted">Hands-on lab: <code>${esc(VIEW_LABELS[lesson.lab] || lesson.lab)}</code></span>
      </div>`;
    $('tutCheckDone').addEventListener('change', (e) => {
      if (e.target.checked) tutDone.add(lesson.id); else tutDone.delete(lesson.id);
      saveTut();
      renderTut();
    });
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
    $('btnTutOpenLab').textContent = `Open ${VIEW_LABELS[lesson.lab].split(' ')[0]} Lab →`;
    $('tutContent').scrollTop = 0;
  }

  $('btnTutorial').addEventListener('click', () => { $('tutModal').classList.remove('hidden'); renderTut(); });
  $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
  $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTut(); } });
  $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTut(); } });
  $('btnTutOpenLab').addEventListener('click', () => {
    const lab = TUT[tutIdx].lab;
    $('tutModal').classList.add('hidden');
    switchView(lab);
    toast(`Opened ${VIEW_LABELS[lab]}`, 'ok');
  });
  $('btnResetTut').addEventListener('click', () => {
    tutDone.clear();
    saveTut();
    renderTut();
    toast('Tutorial progress reset', 'info');
  });

  /* ==========================================================================
     REFERENCE MODAL (Searchable)
     ========================================================================== */
  let refTab = 'all';
  function renderRef() {
    const q = $('refSearch').value.trim().toLowerCase();
    const match = (obj) => !q || Object.values(obj).some((v) => String(v).toLowerCase().includes(q));
    const sections = [];

    if (refTab === 'all' || refTab === 'latency') {
      const rows = REF.LATENCY.filter(match);
      if (rows.length) sections.push(`<div><h4 class="ref-section-title">Latency Numbers Every Programmer Should Know</h4><div class="table-wrap"><table class="mono-table"><thead><tr><th>Operation</th><th>Actual</th><th>Human Scale (1s = 1ns)</th><th>Cat</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.op)}</td><td class="text-accent">${esc(r.time)}</td><td class="muted">${esc(r.human)}</td><td><span class="tag">${esc(r.cat)}</span></td></tr>`).join('')}</tbody></table></div></div>`);
    }
    if (refTab === 'all' || refTab === 'sla') {
      const rows = REF.SLA.filter(match);
      if (rows.length) sections.push(`<div><h4 class="ref-section-title">SLA Availability &amp; Downtime Budget</h4><div class="table-wrap"><table class="mono-table"><thead><tr><th>Availability</th><th>/ Day</th><th>/ Month</th><th>/ Year</th><th>Typical Tier</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="text-ok">${esc(r.nines)}</td><td>${esc(r.perDay)}</td><td>${esc(r.perMonth)}</td><td>${esc(r.perYear)}</td><td class="muted">${esc(r.typical)}</td></tr>`).join('')}</tbody></table></div></div>`);
    }
    if (refTab === 'all' || refTab === 'storage') {
      const rows = REF.STORAGE.filter(match);
      if (rows.length) sections.push(`<div><h4 class="ref-section-title">Storage &amp; Database Decision Matrix</h4><div class="table-wrap"><table class="mono-table"><thead><tr><th>Family</th><th>Examples</th><th>Best For</th><th>Avoid When</th></tr></thead><tbody>${rows.map((r) => `<tr><td style="color:#f8fafc;font-weight:700">${esc(r.family)}</td><td>${esc(r.examples)}</td><td>${esc(r.bestFor)}</td><td class="muted">${esc(r.avoid)}</td></tr>`).join('')}</tbody></table></div></div>`);
    }
    if (refTab === 'all' || refTab === 'protocols') {
      const rows = REF.PROTOCOLS.filter(match);
      if (rows.length) sections.push(`<div><h4 class="ref-section-title">API Protocols Comparison</h4><div class="table-wrap"><table class="mono-table"><thead><tr><th>Protocol</th><th>Format</th><th>Direction</th><th>Best For</th><th>Trade-offs</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="text-accent">${esc(r.name)}</td><td>${esc(r.format)}</td><td>${esc(r.direction)}</td><td>${esc(r.bestFor)}</td><td class="muted">${esc(r.tradeoffs)}</td></tr>`).join('')}</tbody></table></div></div>`);
    }
    if (refTab === 'all' || refTab === 'glossary') {
      const rows = REF.GLOSSARY.filter(match);
      if (rows.length) sections.push(`<div><h4 class="ref-section-title">Distributed Systems Patterns Glossary</h4><div class="grid-2" style="gap:8px">${rows.map((r) => `<div class="callout" style="padding:8px 10px"><strong>${esc(r.term)}:</strong> ${esc(r.def)}</div>`).join('')}</div></div>`);
    }

    $('refBody').innerHTML = sections.length ? sections.join('') : `<div class="muted small">No matches for "${esc(q)}".</div>`;
  }

  $('btnRef').addEventListener('click', () => { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus(); });
  $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
  $('refSearch').addEventListener('input', renderRef);
  document.querySelectorAll('#refTabs .subtab-btn').forEach((b) => {
    b.addEventListener('click', () => {
      refTab = b.dataset.tab;
      document.querySelectorAll('#refTabs .subtab-btn').forEach((x) => x.classList.toggle('active', x === b));
      renderRef();
    });
  });

  /* ==========================================================================
     COMMAND PALETTE (Ctrl+K) & GLOBAL SHORTCUTS (1–9, Esc)
     ========================================================================== */
  const PAL_ITEMS = [
    ...VIEW_ORDER.map((id, i) => ({ cat: `LAB ${i + 1}`, title: VIEW_LABELS[id], act: () => switchView(id) })),
    ...E.BLUEPRINTS.map((bp) => ({ cat: 'BLUEPRINT', title: bp.title, act: () => { activeBpId = bp.id; switchView('blueprints'); renderBlueprints(); } })),
    { cat: 'MODAL', title: 'Open Reference Cheat Sheet (? Ref)', act: () => { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus(); } },
    ...TUT.map((l, i) => ({ cat: `TUT ${l.level.slice(0, 3).toUpperCase()}`, title: `Lesson ${l.id}: ${l.title}`, act: () => { tutIdx = i; $('tutModal').classList.remove('hidden'); renderTut(); } }))
  ];
  let palActive = 0;
  let palFiltered = PAL_ITEMS;

  function renderPal() {
    const q = $('palInput').value.trim().toLowerCase();
    palFiltered = q ? PAL_ITEMS.filter((it) => it.title.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q)) : PAL_ITEMS;
    if (palActive >= palFiltered.length) palActive = 0;
    $('palList').innerHTML = palFiltered.slice(0, 24).map((it, i) =>
      `<button class="pal-item ${i === palActive ? 'active' : ''}" data-i="${i}"><span>${esc(it.title)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`
    ).join('') || `<div class="muted small" style="padding:12px">No matches</div>`;
    $('palList').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        const item = palFiltered[Number(b.dataset.i)];
        $('palModal').classList.add('hidden');
        if (item) item.act();
      });
    });
  }

  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    palActive = 0;
    renderPal();
    $('palInput').focus();
  }

  $('btnPalette').addEventListener('click', openPalette);
  $('palInput').addEventListener('input', () => { palActive = 0; renderPal(); });
  $('palInput').addEventListener('keydown', (e) => {
    const max = Math.min(24, palFiltered.length);
    if (e.key === 'ArrowDown') { e.preventDefault(); palActive = (palActive + 1) % Math.max(1, max); renderPal(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palActive = (palActive - 1 + Math.max(1, max)) % Math.max(1, max); renderPal(); }
    else if (e.key === 'Enter' && palFiltered[palActive]) {
      e.preventDefault();
      $('palModal').classList.add('hidden');
      palFiltered[palActive].act();
    }
  });

  // Backdrop click closes modals
  ['tutModal', 'refModal', 'palModal'].forEach((id) => {
    $(id).addEventListener('click', (e) => { if (e.target.id === id) $(id).classList.add('hidden'); });
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === 'Escape') {
      ['palModal', 'refModal', 'tutModal'].forEach((id) => $(id).classList.add('hidden'));
      return;
    }
    const tag = (e.target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key >= '1' && e.key <= '9') {
      const idx = Number(e.key) - 1;
      if (VIEW_ORDER[idx]) switchView(VIEW_ORDER[idx]);
    }
  });

  /* ---------- Initial Render of All 9 Labs ---------- */
  renderCapPresets();
  renderCapacity();
  renderHashRing();
  renderRateLimiter();
  renderLb();
  renderCaching();
  renderKafka();
  renderRaft();
  renderResilience();
  renderBlueprints();
})();
