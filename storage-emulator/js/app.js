/* ============================================================================
   Distributed Storage & File Systems Studio — Interactive UI Controller
   Wires all 8 labs, SVG diagrams, Tutorial (18), Ref Cheat Sheet & Ctrl+K
   ============================================================================ */
(function () {
  'use strict';

  const E = window.StorageEngines;
  const REF = window.STORAGE_REFERENCE || [];
  const TUT = window.STORAGE_TUTORIAL || [];

  const $ = (id) => document.getElementById(id);
  const VIEWS = ['ec', 'cow', 'ftl', 's3', 'dynamo', 'fs', 'backup', 'media'];
  const LAB_LABELS = {
    ec: 'EC vs Replication',
    cow: 'CoW & Snapshots',
    ftl: 'NVMe FTL & TRIM',
    s3: 'Object Storage (S3)',
    dynamo: 'Dynamo Quorum',
    fs: 'Ext4 & Journaling',
    backup: '3-2-1-1-0 & GFS',
    media: 'Media & RAID'
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg, kind = 'ok') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  function fmtMttf(yrs) {
    if (!Number.isFinite(yrs)) return '∞';
    if (yrs >= 1e12) return `${(yrs / 1e12).toFixed(2)}T yr`;
    if (yrs >= 1e9) return `${(yrs / 1e9).toFixed(2)}B yr`;
    if (yrs >= 1e6) return `${(yrs / 1e6).toFixed(2)}M yr`;
    if (yrs >= 1e3) return `${(yrs / 1e3).toFixed(1)}k yr`;
    return `${yrs.toFixed(1)} yr`;
  }

  function fmtNines(n) {
    if (n >= 29.9) return '>29 nines';
    return `${n.toFixed(2)} nines`;
  }

  function fmtLatNs(ns) {
    if (ns >= 1e9) return `${(ns / 1e9).toFixed(ns >= 1e10 ? 0 : 1)} s`;
    if (ns >= 1e6) return `${(ns / 1e6).toFixed(ns >= 1e7 ? 0 : 1)} ms`;
    if (ns >= 1e3) return `${(ns / 1e3).toFixed(ns >= 1e4 ? 0 : 1)} µs`;
    return `${ns} ns`;
  }

  function fmtMoney(v) {
    return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function fmtBytes(b) {
    if (b >= 1048576) return `${(b / 1048576).toFixed(2)} MB`;
    if (b >= 1024) return `${(b / 1024).toFixed(2)} KB`;
    return `${Math.round(b)} B`;
  }

  function kpiHtml(label, value, sub, cls = '') {
    return `<div class="kpi-card"><span class="kpi-label">${esc(label)}</span><span class="kpi-value ${cls}">${esc(value)}</span>${sub ? `<span class="kpi-sub">${esc(sub)}</span>` : ''}</div>`;
  }

  function switchView(viewId) {
    if (!VIEWS.includes(viewId)) return;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });
    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.id === `view-${viewId}`);
    });
    const stage = document.querySelector('.stage');
    if (stage) stage.scrollTop = 0;
  }

  /* ========================================================================
     LAB 1: Erasure Coding (k+m) vs Replication
     ======================================================================== */
  const ecFailed = new Set();

  function renderEC() {
    const k = Math.max(1, Math.min(12, parseInt($('ecK').value, 10) || 4));
    const m = Math.max(1, Math.min(6, parseInt($('ecM').value, 10) || 2));
    const n = k + m;
    for (const idx of Array.from(ecFailed)) if (idx >= n) ecFailed.delete(idx);

    const afrPct = Math.max(0.1, parseFloat($('ecAfr').value) || 2.0);
    const rebuildHours = Math.max(0.5, parseFloat($('ecRebuild').value) || 12);
    const clusterDisks = Math.max(n, parseInt($('ecCluster').value, 10) || 1000);
    const parallelRebuild = $('ecParallel').checked;
    const msg = $('ecMsg').value || 'STORAGE_STUDIO_OK!';

    const cmp = E.compareErasureVsReplication({ k, m, afrPct, rebuildHours, clusterDisks, parallelRebuild });
    const chunkLen = Math.max(2, Math.ceil(msg.length / k));
    const dataChunks = E.stringToStripeChunks(msg, k, chunkLen);
    const shards = E.encodeRSStripe(k, m, dataChunks);
    const failedArr = Array.from(ecFailed).sort((a, b) => a - b);
    const rec = E.reconstructRSStripe(k, m, shards, failedArr);

    $('ecFailTag').textContent = `${failedArr.length} / ${m} tol`;
    $('ecFailTag').className = `tag ${failedArr.length === 0 ? '' : (failedArr.length <= m ? 'warn' : 'err')}`;
    $('ecStatusTag').textContent = rec.ok ? (failedArr.length ? 'Degraded — Recoverable' : 'Healthy') : 'DATA LOSS';
    $('ecStatusTag').className = `tag ${rec.ok ? (failedArr.length ? 'warn' : 'ok') : 'err'}`;

    $('ecKpis').innerHTML = [
      kpiHtml(`EC (${k}+${m}) Overhead`, `${cmp.ec.overheadFactor.toFixed(2)}×`, `${cmp.ec.efficiencyPct.toFixed(1)}% usable efficiency`, 'accent'),
      kpiHtml('3× Rep Overhead', `${cmp.rep3.overheadFactor.toFixed(2)}×`, `${((1 - cmp.ec.overheadFactor / cmp.rep3.overheadFactor) * 100).toFixed(0)}% less raw disk w/ EC`, 'warn'),
      kpiHtml('EC Stripe Nines', fmtNines(cmp.ec.ninesStripe), `P(loss/yr) = ${cmp.ec.pLossYearStripe.toExponential(2)}`, 'ok'),
      kpiHtml('EC Stripe MTTF', fmtMttf(cmp.ec.mttfYears), `Tolerates ${m} failed disk(s)`),
      kpiHtml('3× Rep MTTF', fmtMttf(cmp.rep3.mttfYears), fmtNines(cmp.rep3.ninesStripe))
    ].join('');

    // Draw interactive SVG stripe
    const svgW = 920;
    const padX = 24;
    const gap = 10;
    const boxW = Math.min(118, Math.floor((svgW - padX * 2 - gap * (n - 1)) / n));
    const totalW = n * boxW + (n - 1) * gap;
    const startX = (svgW - totalW) / 2;
    let svg = `<rect x="0" y="0" width="${svgW}" height="190" fill="#070a0f"/>`;
    svg += `<text x="${svgW / 2}" y="22" fill="#94a3b8" font-size="11" font-family="monospace" text-anchor="middle">Systematic Cauchy RS(${k}+${m}) Stripe — ${chunkLen} bytes/shard over GF(2⁸) — Click shard to fail/restore</text>`;

    for (let i = 0; i < n; i++) {
      const isParity = i >= k;
      const isFailed = ecFailed.has(i);
      const x = startX + i * (boxW + gap);
      const stroke = isFailed ? '#fb7185' : (isParity ? '#818cf8' : '#38bdf8');
      const fill = isFailed ? '#2a121a' : (isParity ? '#171730' : '#0d1f30');
      const label = isParity ? `P${i - k}` : `D${i}`;
      const hex = E.bytesToHex(shards[i]).slice(0, 8);
      const ascii = isParity ? 'PARITY' : Array.from(shards[i]).map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('').slice(0, 6);
      svg += `<g class="shard-hit" data-shard="${i}">`;
      svg += `<rect x="${x}" y="42" width="${boxW}" height="114" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${isFailed ? 2.4 : 1.6}" ${isFailed ? 'stroke-dasharray="5,3"' : ''}/>`;
      svg += `<text x="${x + boxW / 2}" y="66" fill="${isFailed ? '#fda4af' : '#f8fafc'}" font-size="14" font-weight="700" font-family="monospace" text-anchor="middle">${label}</text>`;
      svg += `<text x="${x + boxW / 2}" y="86" fill="${isFailed ? '#fb7185' : '#94a3b8'}" font-size="10" font-family="monospace" text-anchor="middle">${isFailed ? 'OFFLINE' : (isParity ? 'GF PARITY' : 'DATA')}</text>`;
      svg += `<text x="${x + boxW / 2}" y="114" fill="${isFailed ? '#64748b' : '#cbd5e1'}" font-size="10" font-family="monospace" text-anchor="middle">${isFailed ? 'XXXX' : hex}</text>`;
      svg += `<text x="${x + boxW / 2}" y="138" fill="${isFailed ? '#fb7185' : (isParity ? '#c7d2fe' : '#7dd3fc')}" font-size="10" font-family="monospace" text-anchor="middle">${isFailed ? 'CLICK FIX' : esc(ascii)}</text>`;
      svg += `</g>`;
    }
    svg += `<text x="${svgW / 2}" y="176" fill="${rec.ok ? '#34d399' : '#fb7185'}" font-size="11.5" font-weight="700" font-family="monospace" text-anchor="middle">${rec.ok ? `Reconstructable from any ${k} surviving shards (using [${rec.usedIndices.map((i) => (i >= k ? 'P' + (i - k) : 'D' + i)).join(', ')}])` : `UNRECOVERABLE: ${failedArr.length} failures exceed m=${m} parity tolerance`}</text>`;
    $('ecSvg').innerHTML = svg;

    $('ecSvg').querySelectorAll('.shard-hit').forEach((g) => {
      g.addEventListener('click', () => {
        const idx = parseInt(g.dataset.shard, 10);
        if (ecFailed.has(idx)) ecFailed.delete(idx);
        else ecFailed.add(idx);
        renderEC();
      });
    });

    const box = $('ecReconstructBox');
    if (rec.ok) {
      const text = rec.recoveredData.map((ch) => Array.from(ch).map((b) => String.fromCharCode(b)).join('')).join('').trimEnd();
      box.className = `callout mt-12 ${failedArr.length ? 'warn' : 'ok'}`;
      box.innerHTML = failedArr.length
        ? `<strong>RS Matrix Inversion Succeeded!</strong> Failed [${failedArr.map((i) => (i >= k ? 'P' + (i - k) : 'D' + i)).join(', ')}] &rarr; Recovered exact payload: <code>${esc(text)}</code>`
        : `<strong>All ${n} Shards Healthy.</strong> Click up to <strong>${m}</strong> shards above to simulate disk failures and test live <code>GF(2⁸)</code> reconstruction. Current payload: <code>${esc(text)}</code>`;
    } else {
      box.className = 'callout err mt-12';
      box.innerHTML = `<strong>Stripe Data Loss:</strong> ${esc(rec.error)} Restore at least ${failedArr.length - m} shard(s) to recover.`;
    }

    const rows = [
      { label: `EC (${k}+${m})`, d: cmp.ec },
      { label: '2× Mirror (1+1)', d: cmp.rep2 },
      { label: '3× Replication (1+2)', d: cmp.rep3 }
    ];
    $('ecTableWrap').innerHTML = `<table class="mono-table"><thead><tr><th>Scheme</th><th class="num">Overhead</th><th class="num">Efficiency</th><th class="num">Max Loss</th><th class="num">Stripe MTTF</th><th class="num">Stripe Nines</th><th class="num">Cluster Nines</th><th class="num">Binom Rebuild Loss</th></tr></thead><tbody>${
      rows.map(({ label, d }) => `<tr><td><strong>${esc(label)}</strong></td><td class="num">${d.overheadFactor.toFixed(2)}×</td><td class="num">${d.efficiencyPct.toFixed(1)}%</td><td class="num">${d.faultTolerance}</td><td class="num">${fmtMttf(d.mttfYears)}</td><td class="num">${fmtNines(d.ninesStripe)}</td><td class="num">${fmtNines(d.ninesCluster)}</td><td class="num">${d.binomLossDuringRebuild.toExponential(2)}</td></tr>`).join('')
    }</tbody></table>`;
  }

  /* ========================================================================
     LAB 2: CoW Snapshots & Merkle Scrub
     ======================================================================== */
  const cow = new E.CowFileSystem(6, 4);

  function renderCow() {
    const st = cow.getStats();
    const refs = cow.getRefCounts();
    $('cowRootTag').textContent = st.rootHealthy ? `Root ${st.liveRootHash} OK` : `CORRUPT (${st.corruptedCount})`;
    $('cowRootTag').className = `tag ${st.rootHealthy ? 'ok' : 'err'}`;
    $('cowSnapTag').textContent = `${st.snapshotCount} snap${st.snapshotCount === 1 ? '' : 's'}`;

    $('cowKpis').innerHTML = [
      kpiHtml('Active TXG', `#${st.txg}`, `Root ${st.liveRootHash}`, 'accent'),
      kpiHtml('Unique Physical', `${st.uniquePhysicalBlocks} blks`, `${st.uniquePhysicalKB} KB allocated`),
      kpiHtml('Shared Blocks', `${st.sharedBlocks}`, `${st.snapOnlyBlocks} snap-only (${st.snapExclusiveKB} KB)`, 'ok'),
      kpiHtml('Saved vs Naive', `${st.savedByCowKB} KB`, `Naive copy = ${st.naiveCopyKB} KB`, 'warn'),
      kpiHtml('Bit-Rot Errors', `${st.corruptedCount}`, st.corruptedCount ? 'Run Scrub & Heal!' : 'All checksums valid', st.corruptedCount ? 'err' : 'ok')
    ].join('');

    // Populate bit-rot physical block selector
    const rotSel = $('cowRotSel');
    const prevVal = rotSel.value;
    const pids = Array.from(cow.blocks.keys()).sort((a, b) => a - b);
    rotSel.innerHTML = pids.map((pid) => {
      const b = cow.blocks.get(pid);
      return `<option value="${pid}">P${pid} (${esc(b.data)})</option>`;
    }).join('');
    if (pids.includes(Number(prevVal))) rotSel.value = prevVal;

    // SVG CoW graph
    const svgW = 780;
    const svgH = 300;
    let svg = `<rect width="${svgW}" height="${svgH}" fill="#070a0f"/>`;
    // Live root node
    svg += `<rect x="26" y="20" width="145" height="34" rx="5" fill="#0d1f30" stroke="#38bdf8" stroke-width="1.6"/>`;
    svg += `<text x="98" y="41" fill="#7dd3fc" font-size="11.5" font-weight="700" font-family="monospace" text-anchor="middle">LIVE ROOT (${st.liveRootHash})</text>`;

    // Logical pointer boxes
    const lx0 = 200;
    const lGap = 92;
    const pList = Array.from(cow.blocks.keys()).sort((a, b) => a - b);
    const pPos = {};
    const cols = Math.min(8, Math.max(6, pList.length));
    const pW = Math.min(84, Math.floor((svgW - 44 - (cols - 1) * 10) / cols));
    pList.forEach((pid, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      pPos[pid] = { x: 22 + col * (pW + 10) + pW / 2, y: 175 + row * 58, rx: 22 + col * (pW + 10), ry: 175 + row * 58 };
    });

    // Draw snapshot roots + lines (up to 3 shown visually)
    const shownSnaps = cow.snapshots.slice(-3);
    shownSnaps.forEach((s, si) => {
      const sy = 88 + si * 24;
      s.ptrs.forEach((pid) => {
        const pt = pPos[pid];
        if (!pt) return;
        if (!cow.livePtrs.includes(pid)) {
          svg += `<line x1="98" y1="${sy}" x2="${pt.x}" y2="${pt.ry}" stroke="#c084fc" stroke-width="1.1" stroke-dasharray="4,3" opacity="0.72"/>`;
        }
      });
      svg += `<rect x="26" y="${sy - 10}" width="145" height="20" rx="4" fill="#1e1530" stroke="#c084fc" stroke-width="1.1"/>`;
      svg += `<text x="98" y="${sy + 4}" fill="#e9d5ff" font-size="10" font-family="monospace" text-anchor="middle">${esc(s.name.slice(0, 14))} (T${s.txg})</text>`;
    });

    // Draw live logical blocks and pointers
    cow.livePtrs.forEach((pid, i) => {
      const x = lx0 + i * lGap;
      const pt = pPos[pid];
      svg += `<line x1="171" y1="37" x2="${x + 36}" y2="20" stroke="#38bdf8" stroke-width="1.1" opacity="0.5"/>`;
      if (pt) {
        svg += `<line x1="${x + 36}" y1="54" x2="${pt.x}" y2="${pt.ry}" stroke="#38bdf8" stroke-width="1.4" opacity="0.8"/>`;
      }
      svg += `<rect x="${x}" y="20" width="72" height="34" rx="5" fill="#101a28" stroke="#38bdf8" stroke-width="1.2"/>`;
      svg += `<text x="${x + 36}" y="35" fill="#f8fafc" font-size="11" font-weight="700" font-family="monospace" text-anchor="middle">L${i}</text>`;
      svg += `<text x="${x + 36}" y="48" fill="#7dd3fc" font-size="9.5" font-family="monospace" text-anchor="middle">&rarr; P${pid}</text>`;
    });

    // Physical pool label
    svg += `<text x="22" y="164" fill="#94a3b8" font-size="10.5" font-family="monospace">PHYSICAL BLOCK POOL (${pList.length} blocks × 4 KB) — badge shows refcount</text>`;
    pList.forEach((pid) => {
      const b = cow.blocks.get(pid);
      const pos = pPos[pid];
      const inLive = cow.livePtrs.includes(pid);
      const rc = refs[pid] || 0;
      const bad = E.hex8(E.fnv1a32(`${b.originLogical}:${b.data}`)) !== b.checksum;
      const stroke = bad ? '#fb7185' : (inLive && rc > 1 ? '#34d399' : (inLive ? '#38bdf8' : '#c084fc'));
      const fill = bad ? '#2c121b' : (inLive && rc > 1 ? '#0e241f' : (inLive ? '#0e1a28' : '#1b142b'));
      svg += `<rect x="${pos.rx}" y="${pos.ry}" width="${pW}" height="48" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${bad ? 2 : 1.3}"/>`;
      svg += `<text x="${pos.rx + 7}" y="${pos.ry + 15}" fill="#f8fafc" font-size="10.5" font-weight="700" font-family="monospace">P${pid}</text>`;
      svg += `<text x="${pos.rx + pW - 6}" y="${pos.ry + 15}" fill="${bad ? '#fda4af' : '#94a3b8'}" font-size="9.5" font-family="monospace" text-anchor="end">r=${rc}</text>`;
      svg += `<text x="${pos.rx + pW / 2}" y="${pos.ry + 31}" fill="${bad ? '#fecdd3' : '#e2e8f0'}" font-size="9.5" font-family="monospace" text-anchor="middle">${esc(b.data.slice(0, 9))}</text>`;
      svg += `<text x="${pos.rx + pW / 2}" y="${pos.ry + 43}" fill="${bad ? '#fb7185' : '#64748b'}" font-size="8.5" font-family="monospace" text-anchor="middle">${bad ? 'CHK FAIL!' : b.checksum}</text>`;
    });
    $('cowSvg').innerHTML = svg;

    $('cowSnapList').innerHTML = cow.snapshots.length
      ? cow.snapshots.map((s) => `<div class="snap-item"><span><strong>${esc(s.name)}</strong> <span class="muted">TXG ${s.txg} · ${s.rootHash}</span></span><button class="btn btn-danger btn-xs cow-del-snap" data-id="${esc(s.id)}">Delete</button></div>`).join('')
      : '<div class="muted small">No snapshots yet. Click <strong>Take Snapshot</strong> to freeze current root at 0 KB cost.</div>';

    $('cowSnapList').querySelectorAll('.cow-del-snap').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = cow.deleteSnapshot(btn.dataset.id);
        toast(res.freed.length ? `Freed unshared block(s): P${res.freed.join(', P')}` : '0 blocks freed (all still shared).', res.freed.length ? 'ok' : 'warn');
        renderCow();
      });
    });

    $('cowEvents').innerHTML = cow.events.slice(0, 20).map((e) => `<div class="event-line">${esc(e)}</div>`).join('');
  }

  /* ========================================================================
     LAB 3: SSD / NVMe FTL, Wear Leveling & TRIM
     ======================================================================== */
  const ftl = new E.FTLEngine(6, 4, 12);

  function initFtlControls() {
    $('ftlLba').innerHTML = Array.from({ length: ftl.numLbas }, (_, i) => `<option value="${i}">LBA ${i}</option>`).join('');
  }

  function renderFtl() {
    const st = ftl.getStats();
    $('ftlKpis').innerHTML = [
      kpiHtml('WAF', st.waf.toFixed(2) + '×', `${st.flashWrites} flash / ${st.hostWrites} host`, st.waf > 1.5 ? 'err' : (st.waf > 1.1 ? 'warn' : 'ok')),
      kpiHtml('Host Writes', `${st.hostWrites}`, `${st.gcCopies} GC copies`, 'accent'),
      kpiHtml('Free / Valid / Inv', `${st.free} / ${st.valid} / ${st.invalid}`, `${st.osDeadButValid} OS-dead valid`),
      kpiHtml('GC Runs / Erases', `${st.gcRuns} / ${st.erasesTotal}`, `Wear Δ = ${st.wearDelta} P/E`, st.wearDelta > 2 ? 'warn' : 'ok'),
      kpiHtml('Over-Provision', `${st.overProvisionPct.toFixed(0)}%`, `${st.trimOps} TRIM ops`)
    ].join('');

    $('ftlDieTag').textContent = `${st.totalPages} pages · Active B${ftl.activeBlock}`;
    $('ftlGrid').innerHTML = ftl.blocks.map((blk) => `
      <div class="ftl-block ${blk.id === ftl.activeBlock ? 'active-blk' : ''}">
        <div class="ftl-blk-head"><span><strong>B${blk.id}</strong>${blk.id === ftl.activeBlock ? ' ★' : ''}</span><span class="tag ${blk.eraseCount > 2 ? 'warn' : ''}">P/E ${blk.eraseCount}</span></div>
        <div class="ftl-pages">
          ${blk.pages.map((pg) => {
            const cls = pg.state === 'valid' ? (pg.osDeleted ? 'dead-valid' : 'valid') : (pg.state === 'invalid' ? 'invalid' : '');
            const tag = pg.state === 'free' ? 'FREE' : (pg.state === 'invalid' ? 'INV' : (pg.osDeleted ? 'DEAD*' : `LBA ${pg.lba}`));
            const sub = pg.state === 'free' ? `P${pg.page}` : `${esc(pg.val || '')}`;
            return `<div class="ftl-page ${cls}"><span>${tag}</span><span class="muted">${sub}</span></div>`;
          }).join('')}
        </div>
      </div>`).join('');

    const mapped = Object.keys(ftl.l2p).map(Number).sort((a, b) => a - b);
    $('ftlL2p').innerHTML = mapped.length
      ? mapped.map((lba) => `<span class="chip ok">L${lba}&rarr;B${ftl.l2p[lba].block}:P${ftl.l2p[lba].page}</span>`).join('')
      : '<span class="muted small">L2P table empty. Write an LBA above.</span>';

    $('ftlEvents').innerHTML = ftl.events.slice(0, 20).map((e) => `<div class="event-line">${esc(e)}</div>`).join('');
  }

  /* ========================================================================
     LAB 4: S3 Object Storage, Multipart & Lifecycle
     ======================================================================== */
  let s3Keys = [
    'logs/2026-06-01/a.log',
    'logs/2026-06-01/b.log',
    'logs/2026-06-01/c.log',
    'logs/2026-06-01/d.log',
    'media/avatar/u1.png',
    'backups/db/snap.zst'
  ];

  function renderS3() {
    const numParts = Math.max(4, Math.min(16, parseInt($('s3NumParts').value, 10) || 8));
    const prefCounts = new Array(numParts).fill(0);
    const hashCounts = new Array(numParts).fill(0);
    const rows = s3Keys.map((k) => {
      const p = E.objectPartition(k, numParts);
      prefCounts[p.prefixPartition]++;
      hashCounts[p.hashedPartition]++;
      return p;
    });
    const maxPref = Math.max(1, ...prefCounts);
    const maxHash = Math.max(1, ...hashCounts);
    $('s3PartBars').innerHTML = `
      <div class="bar-row"><span class="bar-label">Prefix Hotspot Max</span><div class="bar-track"><div class="bar-fill err" style="width:${(maxPref / Math.max(1, s3Keys.length)) * 100}%"></div></div><span class="bar-val">${maxPref}/${s3Keys.length} keys</span></div>
      <div class="bar-row"><span class="bar-label">Hashed Key Max</span><div class="bar-track"><div class="bar-fill ok" style="width:${(maxHash / Math.max(1, s3Keys.length)) * 100}%"></div></div><span class="bar-val">${maxHash}/${s3Keys.length} keys</span></div>`;

    $('s3KeyTable').innerHTML = `<table class="mono-table"><thead><tr><th>Object Key</th><th>Prefix</th><th class="num">Prefix Part</th><th class="num">FNV-1a Part</th><th>Hash</th></tr></thead><tbody>${
      rows.map((r) => `<tr><td>${esc(r.key)}</td><td><code>${esc(r.prefix)}</code></td><td class="num text-warn">P${r.prefixPartition}</td><td class="num text-ok">P${r.hashedPartition}</td><td>${r.hashHex}</td></tr>`).join('')
    }</tbody></table>`;

    // Multipart upload planner
    const fileMB = Math.max(5, Number($('s3FileMB').value) || 512);
    const partMB = Math.max(5, Number($('s3PartMB').value) || 32);
    const conc = Math.max(1, Number($('s3Conc').value) || 4);
    const failParts = $('s3FailParts').value.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => Number.isFinite(n) && n > 0);
    const mp = E.planMultipartUpload(fileMB, partMB, conc, failParts);
    $('s3MpTag').textContent = mp.validS3 ? `Valid S3 (${mp.totalParts} parts)` : 'EXCEEDS 10,000 LIMIT';
    $('s3MpTag').className = `tag ${mp.validS3 ? 'ok' : 'err'}`;
    $('s3MpKpis').innerHTML = [
      kpiHtml('Total Parts', `${mp.totalParts}`, `${mp.partSizeMB} MB each`, 'accent'),
      kpiHtml('Parallel Rounds', `${mp.uploadRounds}`, `${mp.concurrency} streams`),
      kpiHtml('Retry Sent', `${mp.retriedMB.toFixed(0)} MB`, mp.monolithicRetryWasteMB ? `vs ${mp.monolithicRetryWasteMB} MB mono` : '0 failures', mp.retriedMB ? 'warn' : 'ok'),
      kpiHtml('Bandwidth Saved', `${mp.bytesSavedOnRetryMB.toFixed(0)} MB`, 'on transient error', 'ok')
    ].join('');
    $('s3MpGrid').innerHTML = mp.previewParts.map((p) => `<div class="part-cell ${p.failedOnce ? 'retry' : ''}"><strong>#${p.partNumber}</strong><div>${p.sizeMB} MB</div><div class="muted">${p.failedOnce ? 'RETRY' : p.etag.slice(0, 6)}</div></div>`).join('') + (mp.truncatedPreview ? `<div class="part-cell"><span class="muted">+${mp.totalParts - 48} more</span></div>` : '');

    // Lifecycle cost calculator
    const cost = E.calcLifecycleCost({
      totalTB: Number($('s3TotalTB').value) || 100,
      hotPct: Number($('s3HotPct').value) || 0,
      warmPct: Number($('s3WarmPct').value) || 0,
      coldPct: Number($('s3ColdPct').value) || 0,
      monthlyRetrievalGB: Number($('s3RetrGB').value) || 0
    });
    $('s3SaveTag').textContent = `${cost.savingsPct.toFixed(1)}% saved`;
    $('s3SaveTag').className = `tag ${cost.savingsPct > 0 ? 'ok' : 'warn'}`;
    $('s3CostKpis').innerHTML = [
      kpiHtml('All Standard / mo', fmtMoney(cost.allStandardMonthly), `${(cost.totalGB / 1000).toFixed(0)} TB total`),
      kpiHtml('Tiered Bill / mo', fmtMoney(cost.tieredMonthly), 'incl. retrieval fees', 'accent'),
      kpiHtml('Monthly Savings', fmtMoney(cost.savingsMonthly), `${cost.savingsPct.toFixed(1)}% reduction`, cost.savingsMonthly >= 0 ? 'ok' : 'err'),
      kpiHtml('Annual Savings', fmtMoney(cost.savingsAnnual), '12-month delta', cost.savingsAnnual >= 0 ? 'ok' : 'err')
    ].join('');

    const maxCost = Math.max(1, cost.allStandardMonthly);
    $('s3CostBars').innerHTML = cost.breakdown.map((b) => `<div class="bar-row"><span class="bar-label">${esc(b.tier)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, (b.cost / maxCost) * 100)}%;background:${b.color};"></div></div><span class="bar-val">${fmtMoney(b.cost)}</span></div>`).join('');

    $('s3TierTable').innerHTML = `<table class="mono-table"><thead><tr><th>S3 Tier</th><th class="num">$/GB-mo</th><th class="num">Retr $/GB</th><th class="num">Min Days</th></tr></thead><tbody>${
      E.S3_TIERS.map((t) => `<tr><td style="color:${t.color};font-weight:600;">${esc(t.name)}</td><td class="num">$${t.perGBMonth}</td><td class="num">$${t.retrievalPerGB}</td><td class="num">${t.minDays}</td></tr>`).join('')
    }</tbody></table>`;
  }

  /* ========================================================================
     LAB 5: Dynamo Sloppy Quorum, Hinted Handoff & Merkle Anti-Entropy
     ======================================================================== */
  const dynamo = new E.DynamoRing(5, 3, 2, 2);
  let lastMerkleDiff = null;

  function initDynamoControls() {
    const opts = dynamo.nodes.map((n) => `<option value="${n.id}">${n.name}</option>`).join('');
    $('dynDivNode').innerHTML = opts;
    $('dynPeerA').innerHTML = opts;
    $('dynPeerB').innerHTML = opts;
    $('dynDivNode').value = '1';
    $('dynPeerA').value = '0';
    $('dynPeerB').value = '1';
  }

  function renderDynamo() {
    const key = $('dynKey').value || 'order:99';
    const { angle, primary } = dynamo.getPrimaryList(key);
    $('dynAngleTag').textContent = `"${key}" @ ${angle}° → [${primary.map((i) => 'N' + i).join(',')}]`;

    // Toggle buttons
    $('dynToggleBar').innerHTML = dynamo.nodes.map((n) => `<button class="btn btn-xs ${n.up ? 'btn-run' : 'btn-danger'} dyn-toggle" data-nid="${n.id}">${n.name}: ${n.up ? 'UP' : 'DOWN'}</button>`).join('');
    $('dynToggleBar').querySelectorAll('.dyn-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = parseInt(btn.dataset.nid, 10);
        dynamo.setNodeUp(nid, !dynamo.nodes[nid].up);
        renderDynamo();
      });
    });

    // Ring SVG
    const cx = 210, cy = 148, r = 98;
    let svg = `<rect width="420" height="290" fill="#070a0f"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1e293b" stroke-width="3"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4,5" opacity="0.45"/>`;
    // Key marker
    const kRad = ((angle - 90) * Math.PI) / 180;
    const kx = cx + r * Math.cos(kRad);
    const ky = cy + r * Math.sin(kRad);
    svg += `<line x1="${cx}" y1="${cy}" x2="${kx}" y2="${ky}" stroke="#fbbf24" stroke-width="1.3" stroke-dasharray="3,3"/>`;
    svg += `<circle cx="${kx}" cy="${ky}" r="6" fill="#fbbf24"/>`;
    svg += `<text x="${kx + (kx > cx ? 9 : -9)}" y="${ky + 4}" fill="#fde68a" font-size="10" font-family="monospace" text-anchor="${kx > cx ? 'start' : 'end'}">${angle}°</text>`;

    // Nodes
    dynamo.nodes.forEach((n) => {
      const rad = ((n.angle - 90) * Math.PI) / 180;
      const nx = cx + r * Math.cos(rad);
      const ny = cy + r * Math.sin(rad);
      const isPrim = primary.includes(n.id);
      const fill = !n.up ? '#2d121a' : (isPrim ? '#0e2538' : '#111827');
      const stroke = !n.up ? '#fb7185' : (isPrim ? '#38bdf8' : '#475569');
      svg += `<circle cx="${nx}" cy="${ny}" r="24" fill="${fill}" stroke="${stroke}" stroke-width="${isPrim ? 2.5 : 1.6}"/>`;
      svg += `<text x="${nx}" y="${ny - 2}" fill="${n.up ? '#f8fafc' : '#fda4af'}" font-size="12" font-weight="700" font-family="monospace" text-anchor="middle">${n.name}</text>`;
      svg += `<text x="${nx}" y="${ny + 11}" fill="${n.up ? '#94a3b8' : '#fb7185'}" font-size="8.5" font-family="monospace" text-anchor="middle">${n.up ? `${Object.keys(n.store).length}k${n.hints.length ? `·${n.hints.length}h` : ''}` : 'DOWN'}</text>`;
    });
    svg += `<text x="${cx}" y="${cy + 4}" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">N=${dynamo.N} W=${dynamo.W} R=${dynamo.R}</text>`;
    $('dynRingSvg').innerHTML = svg;

    // Node cards
    $('dynNodesGrid').innerHTML = dynamo.nodes.map((n) => {
      const kvs = Object.keys(n.store).sort().map((k) => `${esc(k)}=${esc(n.store[k].val)} (v${n.store[k].ver})`).join('<br>');
      const hints = n.hints.map((h) => `<span class="tag warn">hint&rarr;N${h.targetId}: ${esc(h.key)}</span>`).join(' ');
      return `<div class="dyn-node ${!n.up ? 'down' : (primary.includes(n.id) ? 'primary' : '')}">
        <div class="dyn-node-head"><span>${n.name} (${n.angle}°)</span><span class="tag ${n.up ? 'ok' : 'err'}">${n.up ? 'UP' : 'DOWN'}</span></div>
        <div class="dyn-kv">${kvs || '<span class="muted">(empty)</span>'}</div>
        ${hints ? `<div class="chip-row">${hints}</div>` : ''}
      </div>`;
    }).join('');

    // Merkle diff SVG
    const pA = parseInt($('dynPeerA').value, 10) || 0;
    const pB = parseInt($('dynPeerB').value, 10) || 1;
    const diff = lastMerkleDiff && lastMerkleDiff.nodeA === pA && lastMerkleDiff.nodeB === pB
      ? lastMerkleDiff
      : dynamo.diffMerkleTrees(pA, pB);

    $('dynMerkleTag').textContent = diff.inSync ? `N${pA}↔N${pB} IN SYNC` : `${diff.divergentLeaves.length} leaf diff`;
    $('dynMerkleTag').className = `tag ${diff.inSync ? 'ok' : 'err'}`;

    function drawTree(tree, offsetX, label) {
      const rootBad = !diff.inSync;
      let s = `<text x="${offsetX + 108}" y="18" fill="#cbd5e1" font-size="11" font-weight="700" font-family="monospace" text-anchor="middle">${label} (N${tree.nodeId})</text>`;
      const rX = offsetX + 108, rY = 44;
      const iCoords = [{ x: offsetX + 54, y: 108 }, { x: offsetX + 162, y: 108 }];
      const lCoords = [0, 1, 2, 3].map((i) => ({ x: offsetX + 27 + i * 54, y: 178 }));

      iCoords.forEach((ic, idx) => {
        s += `<line x1="${rX}" y1="${rY + 12}" x2="${ic.x}" y2="${ic.y - 12}" stroke="#334155" stroke-width="1.3"/>`;
        const left = idx * 2, right = idx * 2 + 1;
        s += `<line x1="${ic.x}" y1="${ic.y + 12}" x2="${lCoords[left].x}" y2="${lCoords[left].y - 12}" stroke="#334155" stroke-width="1.2"/>`;
        s += `<line x1="${ic.x}" y1="${ic.y + 12}" x2="${lCoords[right].x}" y2="${lCoords[right].y - 12}" stroke="#334155" stroke-width="1.2"/>`;
      });

      s += `<rect x="${rX - 38}" y="${rY - 12}" width="76" height="24" rx="4" fill="${rootBad ? '#2d121a' : '#0f241f'}" stroke="${rootBad ? '#fb7185' : '#34d399'}" stroke-width="1.5"/>`;
      s += `<text x="${rX}" y="${rY + 4}" fill="#f8fafc" font-size="9.5" font-family="monospace" text-anchor="middle">${tree.rootHash}</text>`;

      tree.internal.forEach((inNode, idx) => {
        const bad = diff.divergentInternal.includes(idx);
        const c = iCoords[idx];
        s += `<rect x="${c.x - 34}" y="${c.y - 12}" width="68" height="24" rx="4" fill="${bad ? '#2b1e0a' : '#0f241f'}" stroke="${bad ? '#fbbf24' : '#34d399'}" stroke-width="1.3"/>`;
        s += `<text x="${c.x}" y="${c.y + 4}" fill="#f8fafc" font-size="9" font-family="monospace" text-anchor="middle">${inNode.hash}</text>`;
      });

      tree.leaves.forEach((lf, idx) => {
        const bad = diff.divergentLeaves.includes(idx);
        const c = lCoords[idx];
        s += `<rect x="${c.x - 24}" y="${c.y - 14}" width="48" height="28" rx="4" fill="${bad ? '#2d121a' : '#0f241f'}" stroke="${bad ? '#fb7185' : '#34d399'}" stroke-width="${bad ? 1.8 : 1.1}"/>`;
        s += `<text x="${c.x}" y="${c.y - 2}" fill="#e2e8f0" font-size="8.5" font-family="monospace" text-anchor="middle">B${idx}</text>`;
        s += `<text x="${c.x}" y="${c.y + 9}" fill="${bad ? '#fda4af' : '#94a3b8'}" font-size="7.5" font-family="monospace" text-anchor="middle">${lf.hash.slice(0, 6)}</text>`;
      });
      return s;
    }

    $('dynMerkleSvg').innerHTML = `<rect width="480" height="215" fill="#070a0f"/>${drawTree(diff.treeA, 12, 'Peer A')}<line x1="240" y1="16" x2="240" y2="202" stroke="#1e293b" stroke-dasharray="4,4"/>${drawTree(diff.treeB, 252, 'Peer B')}`;

    const ms = $('dynMerkleSummary');
    if (diff.inSync) {
      ms.className = 'callout ok mt-8';
      ms.innerHTML = `<strong>In Sync!</strong> Root hashes match in <strong>1 comparison</strong> (${diff.treeA.rootHash}). Zero keys transferred.`;
    } else {
      ms.className = 'callout warn mt-8';
      ms.innerHTML = `<strong>Divergence Found</strong> in <strong>${diff.comparisons} comparisons</strong>. Leaf bucket(s): <code>[${diff.divergentLeaves.join(', ')}]</code>. Keys: ${diff.divergentKeys.map((dk) => `<code>${esc(dk.key)}</code>`).join(', ')}.`;
    }

    $('dynEvents').innerHTML = dynamo.events.slice(0, 20).map((e) => `<div class="event-line">${esc(e)}</div>`).join('');
  }

  /* ========================================================================
     LAB 6: Ext4 / XFS Extents & Journaling Crash Lab
     ======================================================================== */
  let fsCrashStep = 2;

  function renderFs() {
    const fileSizeKB = Math.max(4, Number($('fsSizeKB').value) || 65536);
    const blockSizeKB = parseInt($('fsBlockKB').value, 10) || 4;
    const fragments = Math.max(1, parseInt($('fsFrags').value, 10) || 3);
    const res = E.compareInodeVsExtents(fileSizeKB, blockSizeKB, fragments);

    $('fsDepthTag').textContent = res.extents.depth === 0 ? 'Inline Extent (Depth 0)' : `Extent Tree Depth ${res.extents.depth}`;
    $('fsDepthTag').className = `tag ${res.extents.depth === 0 ? 'ok' : 'warn'}`;
    $('fsKpis').innerHTML = [
      kpiHtml('Total Blocks', res.totalBlocks.toLocaleString(), `${blockSizeKB} KB blocks`, 'accent'),
      kpiHtml('Classic Meta', fmtBytes(res.classic.totalMetaBytes), `Depth ${res.classic.depth} (${res.classic.lookupReads} reads)`, 'warn'),
      kpiHtml('Ext4 Extent Meta', fmtBytes(res.extents.extentBytes), `${res.extents.extentsNeeded} extent(s)`, 'ok'),
      kpiHtml('Meta Savings', `${res.savingsRatio.toFixed(1)}×`, `Ext4 reads: ${res.extents.lookupReads}`, 'ok')
    ].join('');

    // SVG Comparison
    let svg = `<rect width="880" height="185" fill="#070a0f"/>`;
    // Classic side
    svg += `<rect x="20" y="18" width="405" height="148" rx="7" fill="#101522" stroke="#2d3d57"/>`;
    svg += `<text x="36" y="40" fill="#fbbf24" font-size="12" font-weight="700" font-family="monospace">Classic Ext2/3 Inode (4B block pointers)</text>`;
    svg += `<text x="36" y="64" fill="#cbd5e1" font-size="11" font-family="monospace">Direct (12)      : ${res.classic.direct} blk(s)</text>`;
    svg += `<text x="36" y="84" fill="#cbd5e1" font-size="11" font-family="monospace">Single Indirect  : ${res.classic.singlePtrs.toLocaleString()} ptr(s)</text>`;
    svg += `<text x="36" y="104" fill="#cbd5e1" font-size="11" font-family="monospace">Double Indirect  : ${res.classic.doublePtrs.toLocaleString()} ptr(s)</text>`;
    svg += `<text x="36" y="124" fill="#cbd5e1" font-size="11" font-family="monospace">Triple Indirect  : ${res.classic.triplePtrs.toLocaleString()} ptr(s)</text>`;
    svg += `<text x="36" y="148" fill="#fb7185" font-size="11" font-weight="700" font-family="monospace">Meta Blocks: ${res.classic.indirectMetaBlocks} · Lookup: ${res.classic.lookupReads} disk reads</text>`;

    // Ext4 side
    svg += `<rect x="455" y="18" width="405" height="148" rx="7" fill="#0c1d1f" stroke="#34d399"/>`;
    svg += `<text x="471" y="40" fill="#34d399" font-size="12" font-weight="700" font-family="monospace">Ext4 / XFS Extents (12B range descriptors)</text>`;
    res.extents.sampleExtents.slice(0, 4).forEach((ex, i) => {
      svg += `<rect x="471" y="${54 + i * 21}" width="372" height="17" rx="3" fill="#071318" stroke="#38bdf8" stroke-width="0.9"/>`;
      svg += `<text x="480" y="${66 + i * 21}" fill="#e2e8f0" font-size="10" font-family="monospace">ext[${i}]: L${ex.logical}..${ex.logical + ex.length - 1} (${ex.length} blks) &rarr; phys @ ${ex.physical}</text>`;
    });
    svg += `<text x="471" y="148" fill="#34d399" font-size="11" font-weight="700" font-family="monospace">Meta Blocks: ${res.extents.extentMetaBlocks} · Lookup: ${res.extents.lookupReads} disk read(s)</text>`;
    $('fsSvg').innerHTML = svg;

    $('fsExtTable').innerHTML = `<table class="mono-table"><thead><tr><th>Extent #</th><th class="num">Logical Start</th><th class="num">Length (blocks)</th><th class="num">Physical Start</th><th class="num">Size</th></tr></thead><tbody>${
      res.extents.sampleExtents.map((ex, i) => `<tr><td>ext[${i}]</td><td class="num">${ex.logical}</td><td class="num">${ex.length.toLocaleString()}</td><td class="num">${ex.physical}</td><td class="num">${(ex.length * blockSizeKB / 1024).toFixed(2)} MB</td></tr>`).join('')
    }</tbody></table>`;

    // Journaling Crash Sim
    const jMode = $('fsJMode').value;
    const sim = E.simulateJournalCrash(jMode, fsCrashStep);
    $('fsJSteps').innerHTML = sim.steps.map((st, idx) => `
      <div class="journal-step ${idx === fsCrashStep ? 'crashed' : (idx < fsCrashStep ? 'active' : '')}" data-step="${idx}">
        <span class="tag ${idx === fsCrashStep ? 'err' : ''}">${idx === fsCrashStep ? '⚡' : idx + 1}</span>
        <div><strong style="color:#f8fafc;font-size:12.5px;">${esc(st.title)}</strong>${idx === fsCrashStep ? ' <span class="tag err">POWER LOSS HERE</span>' : ''}<div class="muted small">${esc(st.desc)}</div></div>
      </div>`).join('');

    $('fsJSteps').querySelectorAll('.journal-step').forEach((el) => {
      el.addEventListener('click', () => {
        fsCrashStep = parseInt(el.dataset.step, 10);
        renderFs();
      });
    });

    const out = $('fsJOutcome');
    out.className = `callout mt-12 ${sim.outcome.status}`;
    out.innerHTML = `<strong>${esc(sim.name)}</strong> &middot; Write Amp: <code>${esc(sim.writeAmp)}</code><br>${esc(sim.outcome.verdict)}`;
  }

  /* ========================================================================
     LAB 7: 3-2-1-1-0 Backup Strategy & GFS Retention
     ======================================================================== */
  function renderBackup() {
    const plan = E.calculateBackupPlan({
      sourceTB: Number($('bkpSource').value) || 20,
      dailyChangePct: Number($('bkpChange').value) || 5,
      dedupRatio: Number($('bkpDedup').value) || 3,
      compRatio: Number($('bkpComp').value) || 1.5,
      scheme: $('bkpScheme').value,
      daily: parseInt($('bkpD').value, 10) || 0,
      weekly: parseInt($('bkpW').value, 10) || 0,
      monthly: parseInt($('bkpM').value, 10) || 0,
      yearly: parseInt($('bkpY').value, 10) || 0,
      restoreMBs: Number($('bkpRate').value) || 800,
      rtoMin: Number($('bkpRto').value) || 480,
      rpoMin: Number($('bkpRpo').value) || 60,
      copies: parseInt($('bkpCopies').value, 10) || 1,
      mediaTypes: parseInt($('bkpMedia').value, 10) || 1,
      offsite: $('bkpOffsite').checked,
      immutable: $('bkpImmutable').checked,
      verifiedZeroErr: $('bkpZeroErr').checked
    });

    $('bkpKpis').innerHTML = [
      kpiHtml('Stored Backup', `${plan.storedTB.toFixed(2)} TB`, `${plan.totalPoints} restore points`, 'accent'),
      kpiHtml('Effective Ratio', `${plan.effectiveRatio.toFixed(1)}×`, `Full=${plan.fullTB.toFixed(2)} TB`),
      kpiHtml('Restore Chain', `${plan.restoreChain} file(s)`, `Full=${plan.fulls} Inc=${plan.incs} Diff=${plan.diffs}`),
      kpiHtml('Est. Restore', `${plan.restoreMinutes.toFixed(0)} min`, `Target RTO: ${plan.rtoMin} min`, plan.meetsRto ? 'ok' : 'err'),
      kpiHtml('3-2-1-1-0', `${plan.score} / 5`, plan.compliant32110 ? 'Compliant' : 'Gaps Detected!', plan.compliant32110 ? 'ok' : 'warn')
    ].join('');

    $('bkpScoreTag').textContent = `${plan.score} / 5 ${plan.compliant32110 ? 'OK' : 'WARN'}`;
    $('bkpScoreTag').className = `tag ${plan.compliant32110 ? 'ok' : 'err'}`;
    $('bkpChecks').innerHTML = plan.checks.map((c) => `<div class="check-row ${c.ok ? 'ok' : 'err'}"><span><strong>${esc(c.rule)}</strong> <span class="muted small">${esc(c.detail)}</span></span><span class="tag ${c.ok ? 'ok' : 'err'}">${c.ok ? 'PASS' : 'FAIL'}</span></div>`).join('');

    const maxPts = Math.max(1, plan.fulls + plan.incs + plan.diffs);
    $('bkpBars').innerHTML = `
      <div class="bar-row"><span class="bar-label">Full Backups</span><div class="bar-track"><div class="bar-fill" style="width:${(plan.fulls / maxPts) * 100}%"></div></div><span class="bar-val">${plan.fulls} pts</span></div>
      <div class="bar-row"><span class="bar-label">Incrementals</span><div class="bar-track"><div class="bar-fill ok" style="width:${(plan.incs / maxPts) * 100}%"></div></div><span class="bar-val">${plan.incs} pts</span></div>
      <div class="bar-row"><span class="bar-label">Differentials</span><div class="bar-track"><div class="bar-fill warn" style="width:${(plan.diffs / maxPts) * 100}%"></div></div><span class="bar-val">${plan.diffs} pts</span></div>
      <div class="bar-row"><span class="bar-label">RTO Utilization</span><div class="bar-track"><div class="bar-fill ${plan.meetsRto ? 'ok' : 'err'}" style="width:${Math.min(100, (plan.restoreMinutes / Math.max(1, plan.rtoMin)) * 100)}%"></div></div><span class="bar-val">${plan.restoreMinutes.toFixed(0)} / ${plan.rtoMin}m</span></div>`;
  }

  /* ========================================================================
     LAB 8: Storage Media Hierarchy, Workload Matcher & RAID
     ======================================================================== */
  function renderMedia() {
    // Log-scale SVG latency chart (0..11 = log10(ns))
    const maxLog = 11.2;
    const barMaxW = 620;
    let svg = `<rect width="900" height="235" fill="#070a0f"/>`;
    [0, 3, 6, 9].forEach((g) => {
      const gx = 155 + (g / maxLog) * barMaxW;
      const lbl = g === 0 ? '1 ns' : (g === 3 ? '1 µs' : (g === 6 ? '1 ms' : '1 s'));
      svg += `<line x1="${gx}" y1="18" x2="${gx}" y2="210" stroke="#1e293b" stroke-dasharray="3,4"/>`;
      svg += `<text x="${gx}" y="226" fill="#64748b" font-size="10" font-family="monospace" text-anchor="middle">${lbl}</text>`;
    });

    E.MEDIA_SPECS.forEach((m, i) => {
      const y = 22 + i * 26;
      const lg = Math.max(0.15, Math.log10(m.latencyNs));
      const w = (lg / maxLog) * barMaxW;
      svg += `<text x="145" y="${y + 13}" fill="#cbd5e1" font-size="11" font-family="monospace" text-anchor="end">${esc(m.name)}</text>`;
      svg += `<rect x="155" y="${y}" width="${w}" height="17" rx="3" fill="${m.color}" opacity="0.88"/>`;
      svg += `<text x="${163 + w}" y="${y + 13}" fill="#f8fafc" font-size="10.5" font-family="monospace">${fmtLatNs(m.latencyNs)}</text>`;
    });
    $('mediaSvg').innerHTML = svg;

    // Workload matcher
    const wLat = parseInt($('wLat').value, 10);
    const wIops = parseInt($('wIops').value, 10);
    const wCost = parseInt($('wCost').value, 10);
    const wSeq = parseInt($('wSeq').value, 10);
    $('wLatVal').textContent = wLat;
    $('wIopsVal').textContent = wIops;
    $('wCostVal').textContent = wCost;
    $('wSeqVal').textContent = wSeq;
    const ranked = E.scoreMediaForWorkload({ latency: wLat, iops: wIops, cost: wCost, throughput: wSeq, persistent: $('wPersist').checked });
    $('mediaTopTag').textContent = ranked[0] ? `Best: ${ranked[0].name}` : 'None';
    $('mediaMatchOut').innerHTML = ranked.map((r, i) => `
      <div class="bar-row">
        <span class="bar-label" style="width:140px;color:${i === 0 ? '#34d399' : '#cbd5e1'};">${i + 1}. ${esc(r.name)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${r.score.toFixed(1)}%;background:${r.color};"></div></div>
        <span class="bar-val">${r.score.toFixed(1)}</span>
      </div>`).join('');

    // RAID calc
    const level = $('raidLevel').value;
    const disks = parseInt($('raidDisks').value, 10) || 6;
    const diskTB = Number($('raidSizeTB').value) || 8;
    const raid = E.calcRaidSpec(level, disks, diskTB);
    $('raidTag').textContent = raid.level;
    $('raidKpis').innerHTML = [
      kpiHtml('Usable TB', `${raid.usableTB.toFixed(1)} TB`, `${raid.efficiencyPct.toFixed(1)}% eff`, 'accent'),
      kpiHtml('Fault Tol.', raid.faultTolerance, `Write Pen: ${raid.writePenalty}×`, raid.faultTolerance === '0 disks' ? 'err' : 'ok'),
      kpiHtml('Read Gain', raid.readGain, `Raw: ${(disks * diskTB).toFixed(0)} TB`)
    ].join('');
    $('raidNote').innerHTML = `<strong>${esc(raid.level)}:</strong> ${esc(raid.note)}`;

    $('mediaSpecTable').innerHTML = `<table class="mono-table"><thead><tr><th>Tier</th><th class="num">Latency</th><th class="num">IOPS</th><th class="num">Seq MB/s</th><th class="num">$/TB</th><th class="num">DWPD</th><th>Note</th></tr></thead><tbody>${
      E.MEDIA_SPECS.map((m) => `<tr><td style="color:${m.color};font-weight:600;">${esc(m.name)}</td><td class="num">${fmtLatNs(m.latencyNs)}</td><td class="num">${m.iops.toLocaleString()}</td><td class="num">${m.seqMBs.toLocaleString()}</td><td class="num">$${m.costPerTB.toLocaleString()}</td><td class="num">${Number.isFinite(m.dwpd) ? m.dwpd : '∞'}</td><td class="muted">${esc(m.note)}</td></tr>`).join('')
    }</tbody></table>`;
  }

  /* ========================================================================
     MODALS: Tutorial (18), Reference Cheat Sheet, Command Palette (Ctrl+K)
     ======================================================================== */
  const TUT_STORE = 'storageStudio.doneLessons.v1';
  let tutIdx = 0;
  let doneLessons = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(TUT_STORE) || '[]');
    if (Array.isArray(saved)) doneLessons = new Set(saved);
  } catch (_) {}

  function saveTut() {
    try { localStorage.setItem(TUT_STORE, JSON.stringify(Array.from(doneLessons))); } catch (_) {}
  }

  function renderTut() {
    const pct = TUT.length ? Math.round((doneLessons.size / TUT.length) * 100) : 0;
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgPct').textContent = `${doneLessons.size}/${TUT.length} (${pct}%)`;
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUT.length}`;

    $('tutSidebar').innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-idx="${i}">
        <span class="tut-nav-title">${esc(l.title)}${doneLessons.has(l.id) ? '<span class="tut-done-dot">●</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)} · ${esc(l.est)}</span>
      </button>`).join('');
    $('tutSidebar').querySelectorAll('.tut-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        tutIdx = parseInt(btn.dataset.idx, 10);
        renderTut();
      });
    });

    const cur = TUT[tutIdx];
    const isDone = doneLessons.has(cur.id);
    $('tutContent').innerHTML = `
      <div class="row-gap"><span class="tag">${esc(cur.level)}</span><span class="tag indigo">${esc(cur.est)}</span></div>
      <h3>${esc(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <button id="tutJumpLab" class="btn btn-accent btn-sm">${esc(cur.labLabel)} &rarr;</button>
        <button id="tutMarkDone" class="btn ${isDone ? 'btn-run' : 'btn-ghost'} btn-sm">${isDone ? 'Completed ✓' : 'Mark Complete'}</button>
      </div>`;
    $('tutContent').scrollTop = 0;

    $('tutJumpLab').addEventListener('click', () => {
      closeModals();
      switchView(cur.labView);
    });
    $('tutMarkDone').addEventListener('click', () => {
      if (doneLessons.has(cur.id)) doneLessons.delete(cur.id);
      else doneLessons.add(cur.id);
      saveTut();
      renderTut();
    });

    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
  }

  let activeRefCat = 'All';
  function renderRef() {
    const cats = ['All', ...Array.from(new Set(REF.map((r) => r.cat)))];
    $('refCats').innerHTML = cats.map((c) => `<button class="btn btn-xs ${c === activeRefCat ? 'btn-accent' : 'btn-ghost'} ref-cat" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    $('refCats').querySelectorAll('.ref-cat').forEach((b) => {
      b.addEventListener('click', () => { activeRefCat = b.dataset.cat; renderRef(); });
    });

    const q = ($('refSearch').value || '').trim().toLowerCase();
    const filtered = REF.filter((r) => (activeRefCat === 'All' || r.cat === activeRefCat) && (!q || `${r.cat} ${r.title} ${r.code} ${r.notes}`.toLowerCase().includes(q)));
    $('refBody').innerHTML = filtered.length
      ? filtered.map((r) => `<div class="card"><div class="card-head"><span>${esc(r.title)}</span><span class="tag">${esc(r.cat)}</span></div><div class="card-body"><pre class="code-block mt-0">${esc(r.code)}</pre><p class="muted small mb-0">${esc(r.notes)}</p></div></div>`).join('')
      : '<div class="muted">No matching cheat-sheet cards.</div>';
  }

  let palItems = [];
  let palActive = 0;
  function buildPalItems(query) {
    const q = (query || '').trim().toLowerCase();
    const all = [
      ...VIEWS.map((v, i) => ({ cat: `Lab ${i + 1}`, title: LAB_LABELS[v], act: () => switchView(v) })),
      ...TUT.map((l, i) => ({ cat: `Lesson ${i + 1}`, title: l.title, act: () => { tutIdx = i; openModal('tutModal'); renderTut(); } })),
      ...REF.map((r) => ({ cat: `Ref · ${r.cat}`, title: r.title, act: () => { activeRefCat = r.cat; $('refSearch').value = ''; openModal('refModal'); renderRef(); } }))
    ];
    palItems = q ? all.filter((it) => `${it.cat} ${it.title}`.toLowerCase().includes(q)) : all.slice(0, 18);
    palActive = 0;
    renderPalList();
  }

  function renderPalList() {
    $('palList').innerHTML = palItems.length
      ? palItems.map((it, i) => `<button class="pal-item ${i === palActive ? 'active' : ''}" data-i="${i}"><span>${esc(it.title)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`).join('')
      : '<div class="muted small" style="padding:10px;">No matches found.</div>';
    $('palList').querySelectorAll('.pal-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = palItems[parseInt(btn.dataset.i, 10)];
        closeModals();
        if (it) it.act();
      });
    });
  }

  function openModal(id) {
    closeModals();
    $(id).classList.remove('hidden');
  }

  function closeModals() {
    ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
  }

  /* ========================================================================
     WIRE EVENTS & BOOT
     ======================================================================== */
  function bindEvents() {
    // Nav & topbar
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnTutorial').addEventListener('click', () => { openModal('tutModal'); renderTut(); });
    $('btnCloseTut').addEventListener('click', closeModals);
    $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTut(); } });
    $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTut(); } });
    $('btnResetTut').addEventListener('click', () => { doneLessons.clear(); saveTut(); renderTut(); toast('Tutorial progress reset.', 'warn'); });

    $('btnRef').addEventListener('click', () => { openModal('refModal'); renderRef(); $('refSearch').focus({ preventScroll: true }); });
    $('btnCloseRef').addEventListener('click', closeModals);
    $('refSearch').addEventListener('input', renderRef);

    $('btnPalette').addEventListener('click', () => { openModal('palModal'); $('palInput').value = ''; buildPalItems(''); $('palInput').focus({ preventScroll: true }); });
    $('palInput').addEventListener('input', (e) => buildPalItems(e.target.value));
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); palActive = Math.min(palItems.length - 1, palActive + 1); renderPalList(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palActive = Math.max(0, palActive - 1); renderPalList(); }
      else if (e.key === 'Enter' && palItems[palActive]) { e.preventDefault(); const act = palItems[palActive].act; closeModals(); act(); }
    });

    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeModals(); });
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openModal('palModal');
        $('palInput').value = '';
        buildPalItems('');
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (e.key === 'Escape') { closeModals(); return; }
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === '?') { openModal('refModal'); renderRef(); $('refSearch').focus({ preventScroll: true }); return; }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= VIEWS.length) switchView(VIEWS[num - 1]);
    });

    // Lab 1: EC
    ['ecK', 'ecM', 'ecAfr', 'ecRebuild', 'ecCluster', 'ecMsg', 'ecParallel'].forEach((id) => {
      $(id).addEventListener('input', renderEC);
      $(id).addEventListener('change', renderEC);
    });
    document.querySelectorAll('.ec-pre').forEach((b) => {
      b.addEventListener('click', () => {
        $('ecK').value = b.dataset.k;
        $('ecM').value = b.dataset.m;
        ecFailed.clear();
        renderEC();
      });
    });
    $('ecClearFails').addEventListener('click', () => { ecFailed.clear(); renderEC(); toast('All shards restored.'); });

    // Lab 2: CoW
    $('cowWriteBtn').addEventListener('click', () => {
      const idx = parseInt($('cowBlockSel').value, 10);
      const val = $('cowWriteVal').value.trim() || `BLK:v${cow.txg + 1}`;
      cow.writeBlock(idx, val);
      renderCow();
      toast(`CoW overwrite on L${idx}.`);
    });
    $('cowSnapBtn').addEventListener('click', () => {
      const snap = cow.takeSnapshot($('cowSnapName').value);
      $('cowSnapName').value = '';
      renderCow();
      toast(`Snapshot ${snap.name} created (0 KB copied).`);
    });
    $('cowRotBtn').addEventListener('click', () => {
      const pid = parseInt($('cowRotSel').value, 10);
      if (cow.injectBitRot(pid)) { renderCow(); toast(`Bit-rot injected on P${pid}!`, 'err'); }
    });
    $('cowScrub').addEventListener('click', () => {
      const res = cow.scrubAndHeal();
      renderCow();
      toast(res.healed.length ? `Healed P${res.healed.join(', P')}!` : 'Scrub clean: 0 errors.', 'ok');
    });
    $('cowReset').addEventListener('click', () => { cow.reset(); renderCow(); toast('CoW file system reset.', 'warn'); });

    // Lab 3: FTL
    $('ftlTrim').addEventListener('change', () => {
      ftl.trimEnabled = $('ftlTrim').checked;
      toast(`TRIM ${ftl.trimEnabled ? 'ENABLED' : 'DISABLED'}.`, ftl.trimEnabled ? 'ok' : 'warn');
    });
    $('ftlStrategy').addEventListener('change', () => { ftl.gcStrategy = $('ftlStrategy').value; });
    $('ftlWriteBtn').addEventListener('click', () => {
      const lba = parseInt($('ftlLba').value, 10);
      const val = $('ftlVal').value.trim() || undefined;
      const res = ftl.write(lba, val);
      if (!res.ok) toast(res.reason, 'err');
      renderFtl();
    });
    $('ftlDelBtn').addEventListener('click', () => {
      const lba = parseInt($('ftlLba').value, 10);
      const res = ftl.deleteLba(lba);
      toast(res.ok ? (res.trimmed ? `TRIMmed LBA ${lba}.` : `Deleted LBA ${lba} (TRIM OFF — dead valid page!).`) : res.reason, res.ok ? (res.trimmed ? 'ok' : 'warn') : 'err');
      renderFtl();
    });
    $('ftlBurst').addEventListener('click', () => {
      for (let i = 0; i < 6; i++) ftl.write(i % ftl.numLbas);
      renderFtl();
      toast('Burst wrote 6 LBAs.');
    });
    $('ftlRunGc').addEventListener('click', () => {
      const res = ftl.runGC($('ftlStrategy').value);
      toast(res.ok ? `GC erased B${res.victimBlock}: copied ${res.copied} valid, reclaimed ${res.reclaimed}.` : res.reason, res.ok ? 'ok' : 'warn');
      renderFtl();
    });
    $('ftlReset').addEventListener('click', () => { ftl.reset(); renderFtl(); toast('NVMe die reset.', 'warn'); });

    // Lab 4: S3
    $('s3AddKey').addEventListener('click', () => {
      const k = $('s3KeyInput').value.trim();
      if (k && !s3Keys.includes(k)) { s3Keys.push(k); renderS3(); toast(`Added key "${k}".`); }
    });
    document.querySelectorAll('.s3-pre').forEach((b) => {
      b.addEventListener('click', () => { if (!s3Keys.includes(b.dataset.key)) s3Keys.push(b.dataset.key); renderS3(); });
    });
    $('s3ResetKeys').addEventListener('click', () => {
      s3Keys = ['logs/2026-06-01/a.log', 'logs/2026-06-01/b.log', 'logs/2026-06-01/c.log', 'logs/2026-06-01/d.log', 'media/avatar/u1.png', 'backups/db/snap.zst'];
      renderS3();
    });
    ['s3NumParts', 's3FileMB', 's3PartMB', 's3Conc', 's3FailParts', 's3TotalTB', 's3HotPct', 's3WarmPct', 's3ColdPct', 's3RetrGB'].forEach((id) => {
      $(id).addEventListener('input', renderS3);
    });

    // Lab 5: Dynamo
    $('dynKey').addEventListener('input', renderDynamo);
    $('dynPutBtn').addEventListener('click', () => {
      const k = $('dynKey').value.trim() || 'k1';
      const v = $('dynVal').value.trim() || 'v1';
      const res = dynamo.put(k, v);
      lastMerkleDiff = null;
      renderDynamo();
      toast(res.ok ? `PUT OK (${res.totalAcks}/${dynamo.W} acks${res.hintedTo.length ? ', hinted!' : ''})` : 'PUT Quorum Failed!', res.ok ? 'ok' : 'err');
    });
    $('dynGetBtn').addEventListener('click', () => {
      const res = dynamo.get($('dynKey').value.trim() || 'k1');
      renderDynamo();
      toast(res.ok ? `GET → ${res.winner ? res.winner.val : 'NOT FOUND'}` : 'GET Quorum Failed!', res.ok ? 'ok' : 'err');
    });
    $('dynReplay').addEventListener('click', () => {
      const rep = dynamo.replayHints();
      lastMerkleDiff = null;
      renderDynamo();
      toast(rep.length ? `Replayed ${rep.length} hint(s).` : 'No pending hints for UP nodes.', rep.length ? 'ok' : 'warn');
    });
    $('dynDivBtn').addEventListener('click', () => {
      const nid = parseInt($('dynDivNode').value, 10);
      dynamo.injectDivergence(nid, $('dynDivKey').value.trim() || 'user:alice', $('dynDivVal').value.trim() || 'stale');
      lastMerkleDiff = null;
      renderDynamo();
      toast(`Injected stale key on N${nid}.`, 'warn');
    });
    $('dynPeerA').addEventListener('change', () => { lastMerkleDiff = null; renderDynamo(); });
    $('dynPeerB').addEventListener('change', () => { lastMerkleDiff = null; renderDynamo(); });
    $('dynDiffBtn').addEventListener('click', () => {
      lastMerkleDiff = dynamo.diffMerkleTrees(parseInt($('dynPeerA').value, 10), parseInt($('dynPeerB').value, 10));
      renderDynamo();
      toast(lastMerkleDiff.inSync ? 'Peers already in sync!' : `Found ${lastMerkleDiff.divergentLeaves.length} divergent leaf bucket(s).`, lastMerkleDiff.inSync ? 'ok' : 'warn');
    });
    $('dynSyncBtn').addEventListener('click', () => {
      const res = dynamo.syncAntiEntropy(parseInt($('dynPeerA').value, 10), parseInt($('dynPeerB').value, 10));
      lastMerkleDiff = null;
      renderDynamo();
      toast(`Anti-entropy repaired ${res.repaired} key(s).`, 'ok');
    });
    $('dynReset').addEventListener('click', () => { dynamo.reset(); lastMerkleDiff = null; renderDynamo(); toast('Dynamo ring reset.', 'warn'); });

    // Lab 6: Ext4 / Journaling
    ['fsSizeKB', 'fsBlockKB', 'fsFrags', 'fsJMode'].forEach((id) => {
      $(id).addEventListener('input', renderFs);
      $(id).addEventListener('change', renderFs);
    });

    // Lab 7: Backup
    ['bkpSource', 'bkpChange', 'bkpDedup', 'bkpComp', 'bkpScheme', 'bkpRate', 'bkpRto', 'bkpRpo', 'bkpD', 'bkpW', 'bkpM', 'bkpY', 'bkpCopies', 'bkpMedia', 'bkpOffsite', 'bkpImmutable', 'bkpZeroErr'].forEach((id) => {
      $(id).addEventListener('input', renderBackup);
      $(id).addEventListener('change', renderBackup);
    });

    // Lab 8: Media & RAID
    ['wLat', 'wIops', 'wCost', 'wSeq', 'wPersist', 'raidLevel', 'raidDisks', 'raidSizeTB'].forEach((id) => {
      $(id).addEventListener('input', renderMedia);
      $(id).addEventListener('change', renderMedia);
    });
  }

  function boot() {
    initFtlControls();
    initDynamoControls();
    bindEvents();
    renderEC();
    renderCow();
    renderFtl();
    renderS3();
    renderDynamo();
    renderFs();
    renderBackup();
    renderMedia();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
