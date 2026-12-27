/* ============================================================================
   COA Studio — UI Controller & Live SVG Renderers
   Zero dependencies, offline-first. Requires engines.js, reference.js, tutorial.js
   ============================================================================ */
(function () {
  'use strict';

  const E = window.COAEngines;
  const REF = window.COAReference || [];
  const TUT = window.COATutorial || [];

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const VIEWS = ['pipeline', 'rv32i', 'perf', 'cache', 'vmem', 'mesi', 'gates', 'ieee', 'bases'];
  const VIEW_LABELS = {
    pipeline: 'RISC Pipeline & Branch Predictor',
    rv32i: 'RV32I Decoder & Endianness',
    perf: "Performance, Amdahl's Law & Power",
    cache: 'Cache Simulator & AMAT',
    vmem: 'Virtual Memory & TLB',
    mesi: 'MESI Cache Coherence',
    gates: 'Logic Gates, 4-Bit Adder & K-Map',
    ieee: 'IEEE 754 Float32 / Float64',
    bases: 'Number Systems & Binary Arithmetic'
  };

  function toast(msg, kind = '') {
    const w = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = msg;
    w.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, 2400);
  }

  function kpi(label, val, sub = '', cls = '') {
    return `<div class="kpi-card"><span class="kpi-label">${esc(label)}</span><span class="kpi-value ${cls}">${esc(val)}</span>${sub ? `<span class="kpi-sub">${esc(sub)}</span>` : ''}</div>`;
  }

  function switchView(viewId) {
    if (!VIEWS.includes(viewId)) return;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === viewId));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + viewId));
    const st = document.querySelector('.stage');
    if (st) st.scrollTop = 0;
  }

  /* ==========================================================================
     NAV & SIDEBAR
     ========================================================================== */
  document.querySelectorAll('.nav-item').forEach(b => {
    b.addEventListener('click', () => switchView(b.dataset.view));
  });
  $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

  /* ==========================================================================
     LAB 1: 5-STAGE PIPELINE & 2-BIT BRANCH PREDICTOR
     ========================================================================== */
  let pipeFwd = true;
  let pipeBranchTaken = true;
  const bp = E.createBranchPredictor();

  function renderPipeline() {
    const res = E.simulatePipeline($('pipeCode').value, { forwarding: pipeFwd, branchTaken: pipeBranchTaken });
    $('pipeKpis').innerHTML = [
      kpi('Total Cycles', res.maxCycle, `${res.executed} executed`),
      kpi('Actual CPI', res.cpi.toFixed(2), res.cpi <= 1.4 ? 'Near ideal' : 'Stall heavy', res.cpi <= 1.4 ? 'ok' : (res.cpi <= 2.2 ? 'warn' : 'err')),
      kpi('Speedup vs Non-Pipe', res.speedup.toFixed(2) + '×', `vs ${res.executed * 5} cycles`, 'accent'),
      kpi('Stall Bubbles', res.stalledTotal, res.forwarding ? 'Forwarding ON' : 'Forwarding OFF', res.stalledTotal === 0 ? 'ok' : 'warn'),
      kpi('Flushed Insts', res.flushedCount, res.branchTaken ? 'BEQ Taken' : 'BEQ Not Taken', res.flushedCount ? 'err' : '')
    ].join('');

    $('pipeHazCount').textContent = `${res.hazards.length}`;
    if (!res.hazards.length) {
      $('pipeHazards').innerHTML = '<span class="text-ok">No hazards detected — smooth pipeline execution!</span>';
    } else {
      $('pipeHazards').innerHTML = res.hazards.map(h => {
        const cls = h.type === 'Control' ? 'text-err' : (h.stalls > 0 ? 'text-warn' : 'text-ok');
        return `<div><strong class="${cls}">[${esc(h.type)}]</strong> I${h.from}&rarr;I${h.to} (<code>${esc(h.reg)}</code>): ${esc(h.note)}</div>`;
      }).join('');
    }

    const cols = Math.max(res.maxCycle, 5);
    let head = '<tr><th style="min-width:155px">Instruction</th>';
    for (let c = 1; c <= cols; c++) head += `<th style="text-align:center">C${c}</th>`;
    head += '</tr>';

    const body = res.rows.map((r, i) => {
      const map = {};
      r.stages.forEach(s => { map[s.cyc] = s.stg; });
      let tr = `<tr><td class="pipe-inst-col"><span class="muted">I${i + 1}:</span> ${esc(r.raw)}</td>`;
      for (let c = 1; c <= cols; c++) {
        const stg = map[c];
        if (stg) tr += `<td class="pipe-cell stg-${stg}">${stg}</td>`;
        else tr += '<td></td>';
      }
      tr += '</tr>';
      return tr;
    }).join('');
    $('pipeBody').innerHTML = `<table class="mono-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
  }

  function renderBP() {
    const st = bp.getState();
    $('bpStats').textContent = `State: ${st.code} | Acc: ${st.total ? st.acc.toFixed(1) + '%' : '–'} (${st.correct}/${st.total})`;

    const nodes = [
      { id: 0, x: 80, code: 'SNT', lbl: 'Strongly NT', pred: 'Predict: NT' },
      { id: 1, x: 240, code: 'WNT', lbl: 'Weakly NT', pred: 'Predict: NT' },
      { id: 2, x: 400, code: 'WT', lbl: 'Weakly T', pred: 'Predict: T' },
      { id: 3, x: 560, code: 'ST', lbl: 'Strongly T', pred: 'Predict: T' }
    ];
    let svg = `<defs>
      <marker id="arG" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#34d399"/></marker>
      <marker id="arR" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#fb7185"/></marker>
    </defs>`;
    // Taken arrows (top, green)
    for (let i = 0; i < 3; i++) {
      const x1 = nodes[i].x + 36, x2 = nodes[i + 1].x - 36;
      svg += `<path d="M${x1},60 Q${(x1 + x2) / 2},28 ${x2},60" fill="none" stroke="#34d399" stroke-width="2" marker-end="url(#arG)"/>`;
      svg += `<text x="${(x1 + x2) / 2}" y="35" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10">T</text>`;
    }
    // Not taken arrows (bottom, rose)
    for (let i = 3; i > 0; i--) {
      const x1 = nodes[i].x - 36, x2 = nodes[i - 1].x + 36;
      svg += `<path d="M${x1},100 Q${(x1 + x2) / 2},132 ${x2},100" fill="none" stroke="#fb7185" stroke-width="2" marker-end="url(#arR)"/>`;
      svg += `<text x="${(x1 + x2) / 2}" y="131" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="10">NT</text>`;
    }
    // Nodes
    nodes.forEach(n => {
      const active = st.state === n.id;
      const stroke = active ? '#38bdf8' : (n.id >= 2 ? '#34d399' : '#64748b');
      const fill = active ? 'rgba(56,189,248,0.22)' : '#111827';
      svg += `<rect x="${n.x - 46}" y="52" width="92" height="56" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${active ? 3 : 1.5}"/>`;
      svg += `<text x="${n.x}" y="76" text-anchor="middle" fill="${active ? '#f8fafc' : '#cbd5e1'}" font-family="monospace" font-size="14" font-weight="800">${n.code}</text>`;
      svg += `<text x="${n.x}" y="94" text-anchor="middle" fill="${n.id >= 2 ? '#6ee7b7' : '#94a3b8'}" font-family="monospace" font-size="10">${n.pred}</text>`;
    });
    $('bpSvg').innerHTML = svg;

    if (!st.history.length) {
      $('bpOut').textContent = 'Click "Actual: TAKEN" or "Actual: NOT TAKEN" to step the 2-bit saturating counter.';
    } else {
      $('bpOut').innerHTML = st.history.map(h => {
        const mark = h.ok ? '<span class="text-ok">HIT</span>' : '<span class="text-err">MISS</span>';
        return `#${h.n}: ${h.prev}→${h.next} | Pred:${h.pred ? 'T' : 'NT'} Actual:${h.actual ? 'T' : 'NT'} ${mark}`;
      }).join('<br>');
    }
  }

  $('btnPipeFwd').addEventListener('click', () => {
    pipeFwd = !pipeFwd;
    $('btnPipeFwd').textContent = `Forwarding: ${pipeFwd ? 'ON' : 'OFF'}`;
    $('btnPipeFwd').className = `btn btn-sm ${pipeFwd ? 'btn-run' : 'btn-danger'}`;
    renderPipeline();
  });
  $('btnPipeBranchTaken').addEventListener('click', () => {
    pipeBranchTaken = !pipeBranchTaken;
    $('btnPipeBranchTaken').textContent = `BEQ: ${pipeBranchTaken ? 'Taken' : 'Not Taken'}`;
    $('btnPipeBranchTaken').className = `btn btn-sm ${pipeBranchTaken ? 'btn-warn' : 'btn-ghost'}`;
    renderPipeline();
  });
  $('pipePreset').addEventListener('change', e => {
    $('pipeCode').value = E.PIPE_PRESETS[e.target.value] || E.PIPE_PRESETS.loaduse;
    renderPipeline();
  });
  $('btnPipeRun').addEventListener('click', () => { renderPipeline(); toast('Pipeline simulated', 'ok'); });
  $('btnBpTaken').addEventListener('click', () => { bp.step(true); renderBP(); });
  $('btnBpNot').addEventListener('click', () => { bp.step(false); renderBP(); });
  $('btnBpLoop').addEventListener('click', () => {
    [true, true, true, false, true, true, true, true, false, true].forEach(t => bp.step(t));
    renderBP();
    toast('Ran loop branch pattern', 'ok');
  });
  $('btnBpReset').addEventListener('click', () => { bp.reset(); renderBP(); });

  /* ==========================================================================
     LAB 2: RV32I DECODER & ENDIANNESS
     ========================================================================== */
  function renderRV32I() {
    const d = E.decodeRV32I($('rvHexInput').value);
    if (d.error) { toast(d.error, 'err'); return; }
    $('rvAsmTag').textContent = d.asm;
    $('rvKpis').innerHTML = [
      kpi('Format', d.format + '-Type', d.desc, 'accent'),
      kpi('Opcode', d.opcodeHex, d.mnemonic.toUpperCase()),
      kpi('rd', d.format === 'S' || d.format === 'B' ? '—' : `x${d.rd} (${d.abiRd})`, 'Dest reg'),
      kpi('rs1 / rs2', d.format === 'U' || d.format === 'J' ? '—' : `x${d.rs1} / x${d.rs2}`, `${d.abiRs1} / ${d.abiRs2}`),
      kpi('Immediate', String(d.imm), `0x${(d.imm >>> 0).toString(16).toUpperCase()}`, 'warn')
    ].join('');

    $('rvFieldVisual').innerHTML = d.fields.map(f =>
      `<div class="rv-field ${f.cls}" style="flex:${Math.max(1, f.bits.length)}"><span class="rv-fname">${esc(f.name)}</span><span class="rv-fbits">${esc(f.bits)}</span><span class="rv-frange">[${esc(f.range)}]</span></div>`
    ).join('');

    // Crisp 32-bit ruler SVG
    let svg = '';
    const w = 780 / 32;
    for (let i = 0; i < 32; i++) {
      const bitPos = 31 - i;
      const x = 10 + i * w;
      const bit = d.bin[i];
      svg += `<rect x="${x}" y="22" width="${w - 1}" height="32" rx="3" fill="${bit === '1' ? 'rgba(56,189,248,0.22)' : '#0d1320'}" stroke="${bit === '1' ? '#38bdf8' : '#243044'}"/>`;
      svg += `<text x="${x + w / 2 - 0.5}" y="42" text-anchor="middle" font-family="monospace" font-size="12" font-weight="700" fill="${bit === '1' ? '#f8fafc' : '#64748b'}">${bit}</text>`;
      if (bitPos % 4 === 0 || bitPos === 31 || bitPos === 6 || bitPos === 11 || bitPos === 14 || bitPos === 19 || bitPos === 24) {
        svg += `<text x="${x + w / 2}" y="15" text-anchor="middle" font-family="monospace" font-size="8.5" fill="#94a3b8">${bitPos}</text>`;
      }
    }
    svg += `<text x="400" y="72" text-anchor="middle" font-family="monospace" font-size="11" fill="#cbd5e1">${esc(d.hex)} &rarr; ${esc(d.asm)}</text>`;
    $('rvSvg').innerHTML = svg;

    $('rvDetails').innerHTML = `
      <div class="box"><div class="kv-list">
        <div><span>Hexadecimal</span><code>${esc(d.hex)}</code></div>
        <div><span>Disassembly</span><code class="text-ok">${esc(d.asm)}</code></div>
        <div><span>Description</span><code>${esc(d.desc)}</code></div>
      </div></div>
      <div class="box"><div class="kv-list">
        <div><span>funct3</span><code>0b${d.funct3.toString(2).padStart(3, '0')} (${d.funct3})</code></div>
        <div><span>funct7</span><code>0b${d.funct7.toString(2).padStart(7, '0')} (0x${d.funct7.toString(16)})</code></div>
        <div><span>Binary (grouped)</span><code>${d.bin.match(/.{4}/g).join(' ')}</code></div>
      </div></div>`;
  }

  function renderEndian() {
    const bytes = Number($('endWidth').value) || 4;
    const lay = E.endianLayout($('endHexInput').value, bytes);
    const boxHtml = b => `<div class="byte-box ${b.role.toLowerCase()}"><div class="byte-addr">${b.addr}</div><div class="byte-val">${b.hex}</div><div class="byte-sub">${b.role || 'byte'} ${b.ascii}</div></div>`;
    $('endLittle').innerHTML = lay.little.map(boxHtml).join('');
    $('endBig').innerHTML = lay.big.map(boxHtml).join('');
  }

  $('rvPreset').addEventListener('change', e => { $('rvHexInput').value = e.target.value; renderRV32I(); });
  $('btnRvDecode').addEventListener('click', renderRV32I);
  $('endWidth').addEventListener('change', () => {
    if ($('endWidth').value === '8' && $('endHexInput').value.length <= 10) $('endHexInput').value = '0x0123456789ABCDEF';
    else if ($('endWidth').value === '4' && $('endHexInput').value.length > 10) $('endHexInput').value = '0x12345678';
    renderEndian();
  });
  $('btnEndUpdate').addEventListener('click', renderEndian);

  /* ==========================================================================
     LAB 3: PERFORMANCE, AMDAHL'S LAW & POWER
     ========================================================================== */
  function renderPerf() {
    const iron = E.computePerformance({
      icM: $('perfIC').value, freqGHz: $('perfFreq').value,
      alu: $('perfAluPct').value, mem: $('perfMemPct').value,
      br: $('perfBrPct').value, fp: $('perfFpPct').value
    });
    $('perfIronOut').innerHTML = [
      kpi('Effective CPI', iron.cpi.toFixed(2), `Mix sum: ${iron.totalPct}%`, iron.totalPct === 100 ? 'ok' : 'warn'),
      kpi('Cycle Time', iron.cycleNs.toFixed(3) + ' ns', `${$('perfFreq').value} GHz`),
      kpi('CPU Time', iron.timeMs.toFixed(1) + ' ms', `${$('perfIC').value}M insts`, 'accent'),
      kpi('Throughput', Math.round(iron.mips) + ' MIPS', 'Million inst/s')
    ].join('');

    const pw = E.computePower($('pwrAlpha').value, $('pwrCap').value, $('pwrVolt').value, $('pwrFreq').value);
    $('pwrOut').innerHTML = [
      kpi('Dynamic Power', pw.watts.toFixed(1) + ' W', `Baseline: ${pw.baseWatts.toFixed(1)} W`, pw.deltaPct <= 0 ? 'ok' : 'err'),
      kpi('vs Baseline', (pw.deltaPct >= 0 ? '+' : '') + pw.deltaPct.toFixed(1) + '%', '1.20V @ 3.5GHz', pw.deltaPct <= 0 ? 'ok' : 'warn')
    ].join('');

    const pPct = Number($('amdahlP').value);
    const nC = Number($('amdahlN').value);
    $('amdahlPLbl').textContent = pPct + '%';
    $('amdahlNLbl').textContent = nC;
    const am = E.computeAmdahl(pPct, nC);

    $('amdahlKpis').innerHTML = [
      kpi("Amdahl Speedup", am.amdahl.toFixed(2) + '×', `At ${nC} cores`, 'accent'),
      kpi('Hard Limit (N→∞)', am.maxSpeedup.toFixed(2) + '×', `${(am.s * 100).toFixed(0)}% serial`, 'warn'),
      kpi('Parallel Efficiency', am.eff.toFixed(1) + '%', 'Speedup / Cores', am.eff >= 50 ? 'ok' : 'err'),
      kpi("Gustafson Scaled", am.gustafson.toFixed(2) + '×', 'Growing workload', 'ok')
    ].join('');

    // Draw Speedup Curves SVG
    const W = 820, H = 260, padL = 54, padR = 26, padT = 24, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxY = Math.max(16, Math.ceil(Math.max(am.gustafson, am.maxSpeedup, 12) / 4) * 4, 32);
    const maxYClamp = Math.min(130, maxY);
    const xOf = idx => padL + (idx / (am.points.length - 1)) * plotW;
    const yOf = val => padT + plotH - (Math.min(val, maxYClamp) / maxYClamp) * plotH;

    let svg = '';
    for (let g = 0; g <= 4; g++) {
      const y = padT + (g / 4) * plotH;
      const v = Math.round(maxYClamp * (1 - g / 4));
      svg += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1e293b" stroke-dasharray="3,4"/>`;
      svg += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-family="monospace" font-size="10" fill="#94a3b8">${v}×</text>`;
    }
    am.points.forEach((pt, i) => {
      const x = xOf(i);
      svg += `<text x="${x}" y="${H - 14}" text-anchor="middle" font-family="monospace" font-size="10" fill="#94a3b8">${pt.n}c</text>`;
    });

    // Limit dashed line
    const limY = yOf(am.maxSpeedup);
    if (am.maxSpeedup <= maxYClamp) {
      svg += `<line x1="${padL}" y1="${limY}" x2="${W - padR}" y2="${limY}" stroke="#fbbf24" stroke-dasharray="6,4" stroke-width="1.5"/>`;
      svg += `<text x="${W - padR - 4}" y="${Math.max(padT + 12, limY - 5)}" text-anchor="end" font-family="monospace" font-size="10" fill="#fde68a">Amdahl Max = ${am.maxSpeedup.toFixed(1)}×</text>`;
    }

    const gustPath = am.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(i)},${yOf(pt.gustafson)}`).join(' ');
    const amdPath = am.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(i)},${yOf(pt.amdahl)}`).join(' ');
    svg += `<path d="${gustPath}" fill="none" stroke="#34d399" stroke-width="2.5"/>`;
    svg += `<path d="${amdPath}" fill="none" stroke="#38bdf8" stroke-width="3"/>`;
    am.points.forEach((pt, i) => {
      svg += `<circle cx="${xOf(i)}" cy="${yOf(pt.gustafson)}" r="3.5" fill="#34d399"/>`;
      svg += `<circle cx="${xOf(i)}" cy="${yOf(pt.amdahl)}" r="4" fill="#38bdf8"/>`;
    });

    // Legend
    svg += `<rect x="${padL + 10}" y="${padT + 4}" width="12" height="3" fill="#38bdf8"/><text x="${padL + 28}" y="${padT + 9}" font-family="monospace" font-size="10.5" fill="#cbd5e1">Amdahl (Fixed workload)</text>`;
    svg += `<rect x="${padL + 195}" y="${padT + 4}" width="12" height="3" fill="#34d399"/><text x="${padL + 213}" y="${padT + 9}" font-family="monospace" font-size="10.5" fill="#cbd5e1">Gustafson (Scaled workload)</text>`;
    $('amdahlSvg').innerHTML = svg;
  }

  ['perfIC', 'perfFreq', 'perfAluPct', 'perfMemPct', 'perfBrPct', 'perfFpPct', 'pwrAlpha', 'pwrCap', 'pwrVolt', 'pwrFreq', 'amdahlP', 'amdahlN'].forEach(id => {
    $(id).addEventListener('input', renderPerf);
  });

  /* ==========================================================================
     LAB 4: CACHE & AMAT
     ========================================================================== */
  function renderCache() {
    const res = E.simulateCache($('cacheInput').value, {
      assoc: $('cacheAssoc').value,
      lines: $('cacheLines').value,
      blockSize: $('cacheBlockSize').value,
      repl: $('cacheRepl').value,
      addrBits: $('cacheAddrBits').value
    });

    $('cacheGeomTag').textContent = `Tag: ${res.tagBits}b | Index: ${res.indexBits}b | Offset: ${res.offsetBits}b (${res.sets} sets × ${res.assoc}-way)`;
    $('cacheStats').textContent = `Hits: ${res.hits} | Misses: ${res.misses}`;

    $('cacheKpis').innerHTML = [
      kpi('Hit Ratio', res.hitRate.toFixed(1) + '%', `${res.hits} / ${res.hits + res.misses}`, res.hitRate >= 60 ? 'ok' : (res.hitRate >= 35 ? 'warn' : 'err')),
      kpi('Compulsory', res.compMiss, 'Cold misses', 'warn'),
      kpi('Conflict', res.confMiss, 'Set collisions', res.confMiss ? 'err' : 'ok'),
      kpi('Capacity', res.capMiss, 'Working set > cache', res.capMiss ? 'accent' : ''),
      kpi('Policy', `${res.repl}`, `${res.assoc}-way / ${res.sets} sets`)
    ].join('');

    const rows = res.trace.map(t => {
      const mCls = t.result === 'HIT' ? 'cache-hit' : (t.missType === 'Compulsory' ? 'cache-miss-comp' : (t.missType === 'Conflict' ? 'cache-miss-conf' : 'cache-miss-cap'));
      const split = `<span class="addr-split"><span class="addr-tag">${t.tagBin}</span>${t.idxBin ? `<span class="addr-idx">${t.idxBin}</span>` : ''}${t.offBin ? `<span class="addr-off">${t.offBin}</span>` : ''}</span>`;
      return `<tr><td>${t.step}</td><td>0x${t.addr.toString(16).toUpperCase()} (${t.addr})</td><td>${split}</td><td>${t.setIdx}</td><td>0x${t.tag.toString(16).toUpperCase()}</td><td class="${mCls}">${t.result}${t.missType ? ' · ' + t.missType : ''}</td><td class="muted">${t.evicted !== null ? 'Evict 0x' + t.evicted.toString(16).toUpperCase() : '—'}</td></tr>`;
    }).join('');
    $('cacheOut').innerHTML = `<table class="mono-table"><thead><tr><th>#</th><th>Addr</th><th>Tag | Idx | Off</th><th>Set</th><th>Tag</th><th>Status</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table>`;

    const stRows = res.cache.map((set, sIdx) => {
      const cells = set.map(e => `<span class="chip ok">Tag 0x${e.tag.toString(16).toUpperCase()}</span>`).join(' ') || '<span class="muted">empty</span>';
      return `<tr><th>Set ${sIdx}</th><td>${cells}</td></tr>`;
    }).join('');
    $('cacheStateOut').innerHTML = `<table class="mono-table"><thead><tr><th>Set</th><th>Resident Blocks</th></tr></thead><tbody>${stRows}</tbody></table>`;
  }

  function renderAMAT() {
    const a = E.computeAMAT({
      l1T: $('amL1T').value, l1H: $('amL1H').value,
      l2T: $('amL2T').value, l2H: $('amL2H').value,
      l3T: $('amL3T').value, l3H: $('amL3H').value,
      ramT: $('amRamT').value
    });
    $('amatBadge').textContent = `AMAT: ${a.amat.toFixed(2)} cycles`;
    $('amatOut').innerHTML = `
      <div><strong>AMAT</strong> = T<sub>L1</sub> + MR<sub>L1</sub> × (T<sub>L2</sub> + MR<sub>L2</sub> × (T<sub>L3</sub> + MR<sub>L3</sub> × T<sub>RAM</sub>))</div>
      <div class="mt-8">L3 sub-AMAT: <code class="text-accent">${a.amatL3.toFixed(2)} cyc</code> &nbsp;|&nbsp; L2 sub-AMAT: <code class="text-accent">${a.amatL2.toFixed(2)} cyc</code> &nbsp;|&nbsp; Global DRAM Miss Rate: <code class="text-warn">${(a.globalRamMiss * 100).toFixed(3)}%</code></div>
      <div class="bar-row mt-8"><span class="bar-label">No Cache (RAM)</span><div class="bar-track"><div class="bar-fill err" style="width:100%"></div></div><span class="bar-val">${$('amRamT').value} cyc</span></div>
      <div class="bar-row"><span class="bar-label">Hierarchy AMAT</span><div class="bar-track"><div class="bar-fill ok" style="width:${Math.min(100, (a.amat / Math.max(1, Number($('amRamT').value))) * 100)}%"></div></div><span class="bar-val">${a.amat.toFixed(2)} cyc</span></div>`;
  }

  $('cachePreset').addEventListener('change', e => { $('cacheInput').value = e.target.value; renderCache(); });
  $('btnRunCache').addEventListener('click', () => { renderCache(); toast('Cache simulation complete', 'ok'); });
  ['cacheAssoc', 'cacheLines', 'cacheBlockSize', 'cacheRepl', 'cacheAddrBits'].forEach(id => $(id).addEventListener('change', renderCache));
  ['amL1T', 'amL1H', 'amL2T', 'amL2H', 'amL3T', 'amL3H', 'amRamT'].forEach(id => $(id).addEventListener('input', renderAMAT));

  /* ==========================================================================
     LAB 5: VIRTUAL MEMORY & TLB
     ========================================================================== */
  const vmem = E.createVMemSim(16, 4096, 4);

  function renderVMem(lastOut) {
    vmem.config($('vmVaBits').value, $('vmPageSize').value, $('vmTlbSize').value);
    const out = lastOut || vmem.translate($('vmAddrInput').value);
    const r = out.rec;
    $('vmSplitTag').textContent = `VPN: ${r.vpnBits}b | Offset: ${r.offBits}b`;

    const evCol = r.event === 'TLB_HIT' ? '#34d399' : (r.event === 'TLB_MISS_PT_HIT' ? '#fbbf24' : '#fb7185');
    $('vmSvg').innerHTML = `
      <defs><marker id="vmAr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#38bdf8"/></marker></defs>
      <rect x="20" y="38" width="145" height="68" rx="7" fill="#101827" stroke="#38bdf8" stroke-width="2"/>
      <text x="92" y="60" text-anchor="middle" font-family="monospace" font-size="11" fill="#94a3b8">Virtual Address</text>
      <text x="92" y="80" text-anchor="middle" font-family="monospace" font-size="14" font-weight="800" fill="#f8fafc">${r.vaHex}</text>
      <text x="92" y="96" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#7dd3fc">VPN ${r.vpnHex} | Off ${r.offHex}</text>

      <line x1="165" y1="72" x2="215" y2="72" stroke="#38bdf8" stroke-width="2" marker-end="url(#vmAr)"/>
      <rect x="218" y="25" width="145" height="46" rx="7" fill="${r.event === 'TLB_HIT' ? 'rgba(52,211,153,0.18)' : '#101827'}" stroke="${r.event === 'TLB_HIT' ? '#34d399' : '#475569'}" stroke-width="2"/>
      <text x="290" y="45" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#f8fafc">TLB Lookup</text>
      <text x="290" y="61" text-anchor="middle" font-family="monospace" font-size="9.5" fill="${evCol}">${r.event === 'TLB_HIT' ? 'HIT!' : 'MISS'}</text>

      <rect x="218" y="88" width="145" height="46" rx="7" fill="${r.event !== 'TLB_HIT' ? 'rgba(251,191,36,0.15)' : '#0c111a'}" stroke="${r.event === 'PAGE_FAULT' ? '#fb7185' : (r.event === 'TLB_MISS_PT_HIT' ? '#fbbf24' : '#334155')}" stroke-width="2"/>
      <text x="290" y="108" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#e2e8f0">Page Table</text>
      <text x="290" y="124" text-anchor="middle" font-family="monospace" font-size="9.5" fill="${evCol}">${r.event === 'PAGE_FAULT' ? 'PAGE FAULT → Alloc' : (r.event === 'TLB_MISS_PT_HIT' ? 'HIT → Fill TLB' : 'Skipped')}</text>

      <line x1="363" y1="48" x2="430" y2="70" stroke="#38bdf8" stroke-width="1.8" marker-end="url(#vmAr)"/>
      <line x1="363" y1="111" x2="430" y2="78" stroke="#64748b" stroke-width="1.8" marker-end="url(#vmAr)"/>

      <rect x="434" y="38" width="145" height="68" rx="7" fill="#101827" stroke="#34d399" stroke-width="2"/>
      <text x="506" y="60" text-anchor="middle" font-family="monospace" font-size="11" fill="#94a3b8">Resolved PFN</text>
      <text x="506" y="82" text-anchor="middle" font-family="monospace" font-size="16" font-weight="800" fill="#6ee7b7">${r.pfnHex}</text>
      <text x="506" y="96" text-anchor="middle" font-family="monospace" font-size="9.5" fill="#94a3b8">+ Offset ${r.offHex}</text>

      <line x1="579" y1="72" x2="612" y2="72" stroke="#38bdf8" stroke-width="2" marker-end="url(#vmAr)"/>
      <rect x="615" y="38" width="130" height="68" rx="7" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-width="2"/>
      <text x="680" y="60" text-anchor="middle" font-family="monospace" font-size="11" fill="#cbd5e1">Physical Addr</text>
      <text x="680" y="82" text-anchor="middle" font-family="monospace" font-size="14" font-weight="800" fill="#f8fafc">${r.paHex}</text>
      <text x="680" y="96" text-anchor="middle" font-family="monospace" font-size="9.5" fill="${evCol}">${r.event.replace(/_/g, ' ')}</text>`;

    $('vmResult').innerHTML = `VA <code>${r.vaHex}</code> &rarr; VPN <code>${r.vpnHex}</code> + Offset <code>${r.offHex}</code> &rarr; PFN <code>${r.pfnHex}</code> &rarr; PA <code class="text-ok">${r.paHex}</code> (<strong style="color:${evCol}">${r.event.replace(/_/g, ' ')}</strong>) &nbsp;|&nbsp; Hits: ${out.stats.hits}, Misses: ${out.stats.misses}, Faults: ${out.stats.faults}`;

    $('vmTlbTable').innerHTML = `<table class="mono-table"><thead><tr><th>Slot (MRU&rarr;LRU)</th><th>VPN</th><th>PFN</th></tr></thead><tbody>${
      out.tlb.map((t, idx) => `<tr><td>${idx}</td><td>0x${t.vpn.toString(16).toUpperCase()}</td><td class="text-ok">0x${t.pfn.toString(16).toUpperCase()}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Empty</td></tr>'
    }</tbody></table>`;

    $('vmLog').innerHTML = out.log.map(l => {
      const c = l.event === 'TLB_HIT' ? 'text-ok' : (l.event === 'PAGE_FAULT' ? 'text-err' : 'text-warn');
      return `${l.vaHex} &rarr; ${l.paHex} <span class="${c}">${l.event}</span>`;
    }).join('<br>');
  }

  function renderEAT() {
    const e = E.computeEAT({
      tlbT: $('eatTlbT').value, tlbH: $('eatTlbH').value,
      memT: $('eatMemT').value, levels: $('eatLevels').value,
      pfRate: $('eatPfRate').value, diskMs: $('eatDiskMs').value
    });
    $('eatTag').textContent = `EAT: ${e.eat.toFixed(1)} ns`;
    $('eatOut').innerHTML = `
      <div>TLB Hit Path: <code>${e.hitPath.toFixed(1)} ns</code> &nbsp;|&nbsp; TLB Miss Path (${$('eatLevels').value}-level walk): <code class="text-warn">${e.missPath.toFixed(1)} ns</code></div>
      <div class="mt-8">No-fault EAT: <code class="text-accent">${e.baseEat.toFixed(2)} ns</code> &nbsp;|&nbsp; With Page Faults: <strong class="text-ok">${e.eat.toFixed(2)} ns</strong> (${e.slowdown.toFixed(2)}× vs raw RAM)</div>`;
  }

  function renderPTCompare() {
    const rows = E.comparePageTableSizes().map(r =>
      `<tr><td>${esc(r.scheme)}</td><td>${esc(r.va)}</td><td class="text-warn">${esc(r.max)}</td><td class="text-ok">${esc(r.sparse)}</td><td class="num">${r.walks}</td></tr>`
    ).join('');
    $('ptCompareOut').innerHTML = `<table class="mono-table"><thead><tr><th>Scheme</th><th>VA</th><th>Worst Case</th><th>Sparse (64MB)</th><th class="num">Mem Reads</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  $('btnVmemRun').addEventListener('click', () => renderVMem(vmem.translate($('vmAddrInput').value)));
  document.querySelectorAll('.vm-pre').forEach(b => b.addEventListener('click', () => {
    $('vmAddrInput').value = b.dataset.a;
    renderVMem(vmem.translate(b.dataset.a));
  }));
  $('btnVmemReset').addEventListener('click', () => { vmem.reset(); renderVMem(vmem.translate($('vmAddrInput').value)); toast('TLB cleared'); });
  ['vmVaBits', 'vmPageSize', 'vmTlbSize'].forEach(id => $(id).addEventListener('change', () => renderVMem(vmem.translate($('vmAddrInput').value))));
  ['eatTlbT', 'eatTlbH', 'eatMemT', 'eatLevels', 'eatPfRate', 'eatDiskMs'].forEach(id => $(id).addEventListener('input', renderEAT));

  /* ==========================================================================
     LAB 6: MESI CACHE COHERENCE
     ========================================================================== */
  const mesi = E.createMESISim();
  const mesiCol = s => ({ M: '#fb7185', E: '#38bdf8', S: '#34d399', I: '#64748b' }[s] || '#94a3b8');

  function renderMESI() {
    const st = mesi.getState();
    const s0 = st.state[0], s1 = st.state[1];

    $('mesiSvg').innerHTML = `
      <!-- Core 0 -->
      <rect x="40" y="20" width="290" height="106" rx="9" fill="#101827" stroke="#38bdf8" stroke-width="2"/>
      <text x="185" y="42" text-anchor="middle" font-family="monospace" font-size="13" font-weight="800" fill="#f8fafc">CORE 0 — Private L1 Cache</text>
      <rect x="58" y="56" width="${st.sameLine ? 254 : 120}" height="52" rx="6" fill="#0b0f17" stroke="${mesiCol(s0.line0)}" stroke-width="2"/>
      <text x="${st.sameLine ? 185 : 118}" y="76" text-anchor="middle" font-family="monospace" font-size="11" fill="#cbd5e1">${st.sameLine ? 'Line A [ X | Y ]' : 'Line A [ X ]'}</text>
      <text x="${st.sameLine ? 185 : 118}" y="98" text-anchor="middle" font-family="monospace" font-size="16" font-weight="800" fill="${mesiCol(s0.line0)}">${s0.line0}</text>
      ${st.sameLine ? '' : `<rect x="192" y="56" width="120" height="52" rx="6" fill="#0b0f17" stroke="${mesiCol(s0.line1)}" stroke-width="2"/>
      <text x="252" y="76" text-anchor="middle" font-family="monospace" font-size="11" fill="#cbd5e1">Line B [ Y ]</text>
      <text x="252" y="98" text-anchor="middle" font-family="monospace" font-size="16" font-weight="800" fill="${mesiCol(s0.line1)}">${s0.line1}</text>`}

      <!-- Core 1 -->
      <rect x="470" y="20" width="290" height="106" rx="9" fill="#101827" stroke="#818cf8" stroke-width="2"/>
      <text x="615" y="42" text-anchor="middle" font-family="monospace" font-size="13" font-weight="800" fill="#f8fafc">CORE 1 — Private L1 Cache</text>
      <rect x="488" y="56" width="${st.sameLine ? 254 : 120}" height="52" rx="6" fill="#0b0f17" stroke="${mesiCol(s1.line0)}" stroke-width="2"/>
      <text x="${st.sameLine ? 615 : 548}" y="76" text-anchor="middle" font-family="monospace" font-size="11" fill="#cbd5e1">${st.sameLine ? 'Line A [ X | Y ]' : 'Line A [ X ]'}</text>
      <text x="${st.sameLine ? 615 : 548}" y="98" text-anchor="middle" font-family="monospace" font-size="16" font-weight="800" fill="${mesiCol(s1.line0)}">${s1.line0}</text>
      ${st.sameLine ? '' : `<rect x="622" y="56" width="120" height="52" rx="6" fill="#0b0f17" stroke="${mesiCol(s1.line1)}" stroke-width="2"/>
      <text x="682" y="76" text-anchor="middle" font-family="monospace" font-size="11" fill="#cbd5e1">Line B [ Y ]</text>
      <text x="682" y="98" text-anchor="middle" font-family="monospace" font-size="16" font-weight="800" fill="${mesiCol(s1.line1)}">${s1.line1}</text>`}

      <!-- Bus links -->
      <line x1="185" y1="126" x2="185" y2="158" stroke="#38bdf8" stroke-width="3"/>
      <line x1="615" y1="126" x2="615" y2="158" stroke="#818cf8" stroke-width="3"/>
      <line x1="400" y1="158" x2="400" y2="176" stroke="#fbbf24" stroke-width="3"/>
      <rect x="60" y="154" width="680" height="24" rx="6" fill="#172033" stroke="#fbbf24" stroke-width="1.5"/>
      <text x="400" y="170" text-anchor="middle" font-family="monospace" font-size="11.5" font-weight="700" fill="#fde68a">SHARED SNOOPY BUS — Last Signal: ${esc(st.lastBus)}</text>
      <text x="400" y="196" text-anchor="middle" font-family="monospace" font-size="10.5" fill="#94a3b8">Shared L3 / Main DRAM Backing Memory</text>`;

    $('mesiKpis').innerHTML = [
      kpi('L1 Hits', st.stats.hits, `${st.stats.ops} total ops`, 'ok'),
      kpi('Cache Misses', st.stats.misses, 'Coherence + cold', st.stats.misses ? 'err' : ''),
      kpi('Bus Messages', st.stats.busMsgs, 'Snoopy broadcasts', 'warn'),
      kpi('Invalidations', st.stats.invalidations, 'Ping-pong count', st.stats.invalidations ? 'err' : 'ok')
    ].join('');
    $('mesiCount').textContent = `${st.stats.ops} ops`;

    const rows = st.log.map(l => `<tr>
      <td>${l.step}</td>
      <td>Core ${l.core} ${l.op === 'R' ? 'Read' : 'Write'} <strong>${l.variable}</strong></td>
      <td>${esc(l.line)}</td>
      <td><span class="mesi-badge mesi-${l.beforeMe}">${l.beforeMe}</span> &rarr; <span class="mesi-badge mesi-${l.afterMe}">${l.afterMe}</span></td>
      <td><span class="mesi-badge mesi-${l.beforeOther}">${l.beforeOther}</span> &rarr; <span class="mesi-badge mesi-${l.afterOther}">${l.afterOther}</span></td>
      <td class="text-warn">${esc(l.bus)}</td>
      <td>${esc(l.action)}</td>
    </tr>`).join('');
    $('mesiLog').innerHTML = rows
      ? `<table class="mono-table"><thead><tr><th>#</th><th>Operation</th><th>Cache Line</th><th>Local</th><th>Remote</th><th>Bus Snoop</th><th>Explanation</th></tr></thead><tbody>${rows}</tbody></table>`
      : '<span class="muted">Click any Core 0 / Core 1 Read/Write button or run the False Sharing Demo!</span>';
  }

  document.querySelectorAll('.mesi-act').forEach(b => b.addEventListener('click', () => {
    mesi.access(Number(b.dataset.c), b.dataset.op, b.dataset.v);
    renderMESI();
  }));
  $('mesiSameLine').addEventListener('change', e => {
    mesi.setSameLine(e.target.checked);
    mesi.reset();
    renderMESI();
    toast(e.target.checked ? 'False Sharing ON: X & Y share Line A' : 'Padded: X & Y on separate lines', 'ok');
  });
  $('btnMesiReset').addEventListener('click', () => { mesi.reset(); renderMESI(); });
  $('btnMesiFalseShare').addEventListener('click', () => {
    $('mesiSameLine').checked = true;
    mesi.setSameLine(true);
    mesi.reset();
    [[0, 'W', 'X'], [1, 'W', 'Y'], [0, 'W', 'X'], [1, 'W', 'Y'], [0, 'W', 'X'], [1, 'W', 'Y']].forEach(op => mesi.access(op[0], op[1], op[2]));
    renderMESI();
    toast('False sharing ping-pong: 6 writes, 6 misses, 5 invalidations!', 'warn');
  });

  /* ==========================================================================
     LAB 7: LOGIC GATES, 4-BIT ADDER & K-MAP
     ========================================================================== */
  let gA = 1, gB = 0, gC = 0, aluSub = false;
  let kmVars = 2;
  let kmVals = [0, 0, 1, 1, 0, 0, 0, 0];

  function renderGates() {
    $('btnGateA').textContent = `A = ${gA}`; $('btnGateA').className = `btn ${gA ? 'btn-run' : 'btn-ghost'}`;
    $('btnGateB').textContent = `B = ${gB}`; $('btnGateB').className = `btn ${gB ? 'btn-run' : 'btn-ghost'}`;
    $('btnGateC').textContent = `Cin = ${gC}`; $('btnGateC').className = `btn ${gC ? 'btn-run' : 'btn-ghost'}`;
    const g = E.evalGates(gA, gB, gC);
    const chip = (k, v) => `<span class="chip ${v ? 'ok' : 'muted'}">${k} = ${v}</span>`;
    $('gateOut').innerHTML = [
      chip('AND', g.AND), chip('OR', g.OR), chip('NOT A', g.NOT_A),
      chip('NAND', g.NAND), chip('NOR', g.NOR), chip('XOR', g.XOR), chip('XNOR', g.XNOR),
      chip('Sum', g.Sum), chip('Cout', g.Cout)
    ].join('');

    const wCol = v => v ? '#34d399' : '#475569';
    const x1 = g.XOR;
    const and1 = g.AND;
    const and2 = g.Cin & x1;
    $('gateSvg').innerHTML = `
      <line x1="50" y1="36" x2="180" y2="36" stroke="${wCol(g.A)}" stroke-width="3"/>
      <line x1="50" y1="68" x2="180" y2="68" stroke="${wCol(g.B)}" stroke-width="3"/>
      <line x1="50" y1="126" x2="310" y2="126" stroke="${wCol(g.Cin)}" stroke-width="3"/>
      <text x="16" y="40" font-family="monospace" font-size="12" fill="#f8fafc">A=${g.A}</text>
      <text x="16" y="72" font-family="monospace" font-size="12" fill="#f8fafc">B=${g.B}</text>
      <text x="12" y="130" font-family="monospace" font-size="12" fill="#f8fafc">Cin=${g.Cin}</text>
      <rect x="180" y="22" width="90" height="60" rx="8" fill="#101827" stroke="${wCol(x1)}" stroke-width="2"/>
      <text x="225" y="56" text-anchor="middle" font-family="monospace" font-size="12" font-weight="700" fill="#f8fafc">XOR1</text>
      <line x1="270" y1="52" x2="340" y2="52" stroke="${wCol(x1)}" stroke-width="3"/>
      <line x1="310" y1="126" x2="310" y2="74" stroke="${wCol(g.Cin)}" stroke-width="2.5"/>
      <line x1="310" y1="74" x2="340" y2="74" stroke="${wCol(g.Cin)}" stroke-width="2.5"/>
      <rect x="340" y="34" width="95" height="54" rx="8" fill="#101827" stroke="${wCol(g.Sum)}" stroke-width="2"/>
      <text x="387" y="65" text-anchor="middle" font-family="monospace" font-size="12" font-weight="700" fill="#f8fafc">XOR2</text>
      <line x1="435" y1="61" x2="555" y2="61" stroke="${wCol(g.Sum)}" stroke-width="3"/>
      <text x="564" y="65" font-family="monospace" font-size="13" font-weight="800" fill="${wCol(g.Sum)}">Sum=${g.Sum}</text>
      <rect x="340" y="102" width="95" height="44" rx="8" fill="#101827" stroke="${wCol(g.Cout)}" stroke-width="2"/>
      <text x="387" y="128" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#f8fafc">Cout OR</text>
      <line x1="120" y1="36" x2="120" y2="112" stroke="${wCol(and1)}" stroke-width="2" stroke-dasharray="3,3"/>
      <line x1="120" y1="112" x2="340" y2="112" stroke="${wCol(and1)}" stroke-width="2" stroke-dasharray="3,3"/>
      <line x1="310" y1="136" x2="340" y2="136" stroke="${wCol(and2)}" stroke-width="2"/>
      <line x1="435" y1="124" x2="555" y2="124" stroke="${wCol(g.Cout)}" stroke-width="3"/>
      <text x="564" y="128" font-family="monospace" font-size="13" font-weight="800" fill="${wCol(g.Cout)}">Cout=${g.Cout}</text>`;
  }

  function renderALU4() {
    const r = E.rippleAdder4(Number($('aluA').value) || 0, Number($('aluB').value) || 0, aluSub);
    const f = r.flags;
    $('aluFlags').innerHTML = [
      `<span class="chip">Unsigned: ${r.res} (0x${r.res.toString(16).toUpperCase()})</span>`,
      `<span class="chip accent">Signed 4-bit: ${r.signedRes}</span>`,
      `<span class="flag-pill ${f.C ? 'on' : ''}">C = ${f.C}</span>`,
      `<span class="flag-pill ${f.V ? 'warn-on' : ''}">V = ${f.V}</span>`,
      `<span class="flag-pill ${f.Z ? 'on' : ''}">Z = ${f.Z}</span>`,
      `<span class="flag-pill ${f.N ? 'warn-on' : ''}">N = ${f.N}</span>`
    ].join('');
    const rows = r.stages.map(s => `<tr><td>Bit ${s.bit}</td><td>${s.a}</td><td>${s.bRaw} ${aluSub ? `&rarr; ${s.bEff}` : ''}</td><td>${s.cin}</td><td class="text-ok"><strong>${s.sum}</strong></td><td>${s.cout}</td></tr>`).join('');
    $('aluTable').innerHTML = `<table class="mono-table"><thead><tr><th>Full Adder</th><th>A<sub>i</sub></th><th>B<sub>i</sub>${aluSub ? ' (⊕1)' : ''}</th><th>C<sub>in</sub></th><th>Sum<sub>i</sub></th><th>C<sub>out</sub></th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function renderKMap() {
    const btn = (idx, lbl) => `<button class="btn ${kmVals[idx] ? 'btn-accent' : 'btn-ghost'} kmap-btn" data-k="${idx}" title="${lbl}">${kmVals[idx]}</button>`;
    if (kmVars === 2) {
      $('kmGrid').innerHTML = `<table class="mono-table" style="max-width:340px">
        <thead><tr><th>A \\ B</th><th style="text-align:center">B = 0</th><th style="text-align:center">B = 1</th></tr></thead>
        <tbody>
          <tr><th>A = 0</th><td style="text-align:center">${btn(0, 'm0')}</td><td style="text-align:center">${btn(1, 'm1')}</td></tr>
          <tr><th>A = 1</th><td style="text-align:center">${btn(2, 'm2')}</td><td style="text-align:center">${btn(3, 'm3')}</td></tr>
        </tbody></table>`;
    } else {
      // Gray code columns: BC = 00, 01, 11, 10
      $('kmGrid').innerHTML = `<table class="mono-table" style="max-width:480px">
        <thead><tr><th>A \\ BC</th><th style="text-align:center">00</th><th style="text-align:center">01</th><th style="text-align:center">11</th><th style="text-align:center">10</th></tr></thead>
        <tbody>
          <tr><th>A = 0</th><td style="text-align:center">${btn(0, 'm0')}</td><td style="text-align:center">${btn(1, 'm1')}</td><td style="text-align:center">${btn(3, 'm3')}</td><td style="text-align:center">${btn(2, 'm2')}</td></tr>
          <tr><th>A = 1</th><td style="text-align:center">${btn(4, 'm4')}</td><td style="text-align:center">${btn(5, 'm5')}</td><td style="text-align:center">${btn(7, 'm7')}</td><td style="text-align:center">${btn(6, 'm6')}</td></tr>
        </tbody></table>`;
    }
    const res = E.simplifyKMap(kmVars, kmVals.slice(0, 1 << kmVars));
    $('kmExpr').textContent = 'F = ' + res.expr;
    $('kmMinterms').textContent = `Minterms: Σm(${res.minterms.join(', ') || '∅'})`;
    document.querySelectorAll('.kmap-btn').forEach(el => el.addEventListener('click', () => {
      const i = Number(el.dataset.k);
      kmVals[i] = kmVals[i] ? 0 : 1;
      renderKMap();
    }));
  }

  $('btnGateA').addEventListener('click', () => { gA ^= 1; renderGates(); });
  $('btnGateB').addEventListener('click', () => { gB ^= 1; renderGates(); });
  $('btnGateC').addEventListener('click', () => { gC ^= 1; renderGates(); });
  $('aluA').addEventListener('input', renderALU4);
  $('aluB').addEventListener('input', renderALU4);
  $('btnAluMode').addEventListener('click', () => {
    aluSub = !aluSub;
    $('btnAluMode').textContent = aluSub ? 'Op: SUB (A − B)' : 'Op: ADD (A + B)';
    renderALU4();
  });
  $('btnKm2').addEventListener('click', () => { kmVars = 2; $('btnKm2').className = 'btn btn-accent btn-xs'; $('btnKm3').className = 'btn btn-ghost btn-xs'; renderKMap(); });
  $('btnKm3').addEventListener('click', () => { kmVars = 3; $('btnKm3').className = 'btn btn-accent btn-xs'; $('btnKm2').className = 'btn btn-ghost btn-xs'; renderKMap(); });
  $('btnKmClear').addEventListener('click', () => { kmVals = [0, 0, 0, 0, 0, 0, 0, 0]; renderKMap(); });

  /* ==========================================================================
     LAB 8: IEEE 754 FLOAT32 / FLOAT64
     ========================================================================== */
  let fpPrec = 32;

  function renderFP() {
    const f = E.inspectIEEE754($('fpInput').value, fpPrec);
    const clsMap = { Normal: 'ok', Subnormal: 'warn', NaN: 'err', '+Infinity': 'purple', '-Infinity': 'purple', '+Zero': 'indigo', '-Zero': 'indigo' };
    $('fpClassTag').textContent = f.cls;
    $('fpClassTag').className = 'tag ' + (clsMap[f.cls] || '');

    let strip = `<span class="bit-cell sign" title="Sign bit">${f.signBit}</span>`;
    for (const b of f.expBits) strip += `<span class="bit-cell exp" title="Exponent">${b}</span>`;
    for (const b of f.mantBits) strip += `<span class="bit-cell mant" title="Mantissa">${b}</span>`;
    $('fpBitStrip').innerHTML = strip;

    $('fpKpis').innerHTML = [
      kpi('Hex Encoding', f.hex, `${f.precision}-bit IEEE 754`, 'accent'),
      kpi('Sign Bit', f.signBit, f.signBit === '1' ? 'Negative' : 'Positive'),
      kpi('Exponent', `${f.expRaw} (bias ${f.bias})`, `Unbiased: 2^${f.unbiased}`),
      kpi('Rounding Error', f.err === 0 ? '0 (exact)' : f.err.toExponential(3), 'Decoded − Input', f.err === 0 ? 'ok' : 'warn')
    ].join('');

    $('fpOut').innerHTML = `
      <div><strong>Formula:</strong> <code>${esc(f.formula)}</code></div>
      <div class="mt-8"><strong>Exact Stored Value:</strong> <code class="text-ok">${esc(f.exactFull)}</code></div>
      <div class="mt-8"><strong>Sign (1):</strong> <code class="text-err">${f.signBit}</code> &nbsp;|&nbsp; <strong>Exp (${f.expBitsLen}):</strong> <code class="text-accent">${f.expBits}</code> &nbsp;|&nbsp; <strong>Mantissa (${f.mantBitsLen}):</strong> <code class="text-ok">${f.mantBits}</code></div>`;
  }

  $('btnFp32').addEventListener('click', () => { fpPrec = 32; $('btnFp32').className = 'btn btn-accent btn-sm'; $('btnFp64').className = 'btn btn-ghost btn-sm'; renderFP(); });
  $('btnFp64').addEventListener('click', () => { fpPrec = 64; $('btnFp64').className = 'btn btn-accent btn-sm'; $('btnFp32').className = 'btn btn-ghost btn-sm'; renderFP(); });
  $('btnFpCalc').addEventListener('click', renderFP);
  document.querySelectorAll('.fp-pre').forEach(b => b.addEventListener('click', () => { $('fpInput').value = b.dataset.v; renderFP(); }));

  /* ==========================================================================
     LAB 9: NUMBER SYSTEMS & BINARY ARITHMETIC
     ========================================================================== */
  function renderBases() {
    const r = E.convertBases($('baseInput').value, Number($('baseRadix').value), Number($('baseBits').value));
    if (r.error) { $('baseOut').innerHTML = `<div class="callout err">${esc(r.error)}</div>`; return; }
    $('baseKpis').innerHTML = [
      kpi('Decimal (Signed)', r.dec, `Range ${r.rangeStr}`, r.inSignedRange ? 'ok' : 'warn'),
      kpi('Unsigned View', r.unsignedDec, `${r.bits}-bit wrap`),
      kpi('Hexadecimal', r.hex, `${r.bits / 4} hex digits`, 'accent'),
      kpi('Octal', r.oct, 'Base 8')
    ].join('');
    const grp = s => s.includes('Out') ? `<span class="text-err">${s}</span>` : s.match(/.{1,4}/g).join(' ');
    $('baseOut').innerHTML = `<table class="mono-table"><thead><tr><th>Representation (${r.bits}-bit)</th><th>Bit Pattern</th></tr></thead><tbody>
      <tr><th>Two's Complement</th><td class="text-ok">${grp(r.twosBin)}</td></tr>
      <tr><th>One's Complement</th><td>${grp(r.onesComp)}</td></tr>
      <tr><th>Sign-Magnitude</th><td>${grp(r.signMag)}</td></tr>
    </tbody></table>`;
  }

  function renderBinArith() {
    const r = E.binaryArith8($('binA').value, $('binB').value, $('binOp').value);
    $('binFlags').innerHTML = [
      `<span class="chip">True Result: ${r.trueRes}</span>`,
      `<span class="chip ${r.signedOverflow ? 'err' : 'ok'}">8-bit Signed: ${r.signedRes}</span>`,
      `<span class="flag-pill ${r.cOut ? 'on' : ''}">Carry Out = ${r.cOut}</span>`,
      `<span class="flag-pill ${r.signedOverflow ? 'warn-on' : ''}">Overflow (V) = ${r.signedOverflow}</span>`
    ].join('');
    const hdr = r.cols.map(c => `<th style="text-align:center">b${c.bit}</th>`).join('');
    const cIn = r.cols.map(c => `<td style="text-align:center" class="text-warn">${c.cin}</td>`).join('');
    const aRow = r.cols.map(c => `<td style="text-align:center">${c.a}</td>`).join('');
    const bRow = r.cols.map(c => `<td style="text-align:center">${c.b}</td>`).join('');
    const sRow = r.cols.map(c => `<td style="text-align:center" class="text-ok"><strong>${c.s}</strong></td>`).join('');
    $('binTable').innerHTML = `<table class="mono-table"><thead><tr><th>Row</th>${hdr}</tr></thead><tbody>
      <tr><th>Carry In</th>${cIn}</tr>
      <tr><th>A (${r.a})</th>${aRow}</tr>
      <tr><th>${r.isSub ? `~B (for −${r.b})` : `B (${r.b})`}</th>${bRow}</tr>
      <tr><th>Sum (${r.signedRes})</th>${sRow}</tr>
    </tbody></table>`;
  }

  $('btnBaseCalc').addEventListener('click', renderBases);
  ['baseBits', 'baseRadix'].forEach(id => $(id).addEventListener('change', renderBases));
  $('btnBinCalc').addEventListener('click', renderBinArith);
  ['binA', 'binB', 'binOp'].forEach(id => $(id).addEventListener('change', renderBinArith));

  /* ==========================================================================
     TUTORIAL MODAL (18 Lessons, localStorage persisted)
     ========================================================================== */
  const TUT_KEY = 'coa_tut_v2';
  let tutIdx = 0;
  let tutDone = new Set();
  try { tutDone = new Set(JSON.parse(localStorage.getItem(TUT_KEY) || '[]')); } catch (_) {}

  function saveTut() { try { localStorage.setItem(TUT_KEY, JSON.stringify([...tutDone])); } catch (_) {} }

  function renderTut() {
    const lesson = TUT[tutIdx] || TUT[0];
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUT.length}`;
    const pct = Math.round((tutDone.size / TUT.length) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${tutDone.size}/${TUT.length} (${pct}%)`;

    $('tutSidebar').innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${l.id}. ${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)} · ${esc(l.readTime)}</span>
      </button>`).join('');
    document.querySelectorAll('.tut-nav-item').forEach(b => b.addEventListener('click', () => {
      tutIdx = Number(b.dataset.ti);
      renderTut();
    }));

    const isDone = tutDone.has(lesson.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8"><span class="tag">${esc(lesson.level)}</span><span class="tag indigo">${esc(lesson.readTime)}</span></div>
      ${lesson.html}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer"><input type="checkbox" id="chkTutDone" ${isDone ? 'checked' : ''} /> <span>Mark lesson ${lesson.id} complete</span></label>
        <span class="small muted">Progress saved locally</span>
      </div>`;
    $('chkTutDone').addEventListener('change', e => {
      if (e.target.checked) tutDone.add(lesson.id); else tutDone.delete(lesson.id);
      saveTut();
      renderTut();
    });
    $('tutContent').scrollTop = 0;
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
  }

  function openTut(idx) {
    if (typeof idx === 'number') tutIdx = idx;
    $('tutModal').classList.remove('hidden');
    renderTut();
  }
  $('btnTutorial').addEventListener('click', () => openTut());
  $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
  $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTut(); } });
  $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTut(); } });
  $('btnTutOpenLab').addEventListener('click', () => {
    const l = TUT[tutIdx];
    $('tutModal').classList.add('hidden');
    if (l && l.labView) switchView(l.labView);
  });
  $('btnResetTut').addEventListener('click', () => { tutDone.clear(); saveTut(); renderTut(); toast('Tutorial progress reset'); });

  /* ==========================================================================
     REFERENCE MODAL (Searchable + Category Filters)
     ========================================================================== */
  let refCat = 'ALL';
  function renderRef() {
    const cats = ['ALL', ...new Set(REF.map(r => r.cat))];
    $('refCatBtns').innerHTML = cats.map(c => `<button class="btn btn-xs ${refCat === c ? 'btn-accent' : 'btn-ghost'}" data-rc="${c}">${c}</button>`).join('');
    document.querySelectorAll('[data-rc]').forEach(b => b.addEventListener('click', () => { refCat = b.dataset.rc; renderRef(); }));

    const q = $('refSearch').value.trim().toLowerCase();
    const filtered = REF.filter(sec => {
      if (refCat !== 'ALL' && sec.cat !== refCat) return false;
      if (!q) return true;
      return (sec.title + ' ' + sec.cat + ' ' + sec.rows.flat().join(' ')).toLowerCase().includes(q);
    });
    $('refBody').innerHTML = filtered.map(sec => `
      <div>
        <div class="ref-section-title">${esc(sec.cat)} &mdash; ${esc(sec.title)}</div>
        <div class="table-wrap"><table class="mono-table">
          <thead><tr>${sec.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${sec.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>
      </div>`).join('') || '<div class="muted">No matching reference entries.</div>';
  }
  function openRef() { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus(); }
  $('btnRef').addEventListener('click', openRef);
  $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
  $('refSearch').addEventListener('input', renderRef);

  /* ==========================================================================
     COMMAND PALETTE (Ctrl+K)
     ========================================================================== */
  const palItems = [
    ...VIEWS.map((v, i) => ({ label: `[${i + 1}] ${VIEW_LABELS[v]}`, cat: 'LAB', run: () => switchView(v) })),
    ...TUT.map((t, i) => ({ label: `Lesson ${t.id}: ${t.title}`, cat: t.level.toUpperCase(), run: () => openTut(i) })),
    { label: 'Open Reference Sheet', cat: 'REF', run: openRef },
    { label: 'Run False Sharing Demo', cat: 'ACTION', run: () => { switchView('mesi'); $('btnMesiFalseShare').click(); } }
  ];
  let palActive = 0;

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const list = palItems.filter(it => !q || (it.label + ' ' + it.cat).toLowerCase().includes(q));
    palActive = Math.min(palActive, Math.max(0, list.length - 1));
    $('palList').innerHTML = list.slice(0, 18).map((it, i) =>
      `<button class="pal-item ${i === palActive ? 'active' : ''}" data-pi="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`
    ).join('') || '<div class="muted small" style="padding:10px">No matches</div>';
    document.querySelectorAll('.pal-item').forEach(b => b.addEventListener('click', () => {
      const it = list[Number(b.dataset.pi)];
      $('palModal').classList.add('hidden');
      if (it) it.run();
    }));
  }
  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    palActive = 0;
    renderPalette();
    $('palInput').focus();
  }
  $('btnPalette').addEventListener('click', openPalette);
  $('palInput').addEventListener('input', () => { palActive = 0; renderPalette(); });
  $('palInput').addEventListener('keydown', e => {
    const items = $('palList').querySelectorAll('.pal-item');
    if (e.key === 'ArrowDown') { e.preventDefault(); palActive = Math.min(items.length - 1, palActive + 1); renderPalette(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palActive = Math.max(0, palActive - 1); renderPalette(); }
    else if (e.key === 'Enter' && items[palActive]) { e.preventDefault(); items[palActive].click(); }
  });

  /* ==========================================================================
     GLOBAL SHORTCUTS & BACKDROP CLOSE
     ========================================================================== */
  ['tutModal', 'refModal', 'palModal'].forEach(id => {
    $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).classList.add('hidden'); });
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if (e.key === 'Escape') {
      ['tutModal', 'refModal', 'palModal'].forEach(id => $(id).classList.add('hidden'));
      return;
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === '?') { e.preventDefault(); openRef(); return; }
    if (e.key >= '1' && e.key <= '9') { switchView(VIEWS[Number(e.key) - 1]); }
  });

  /* ==========================================================================
     INITIAL RENDER
     ========================================================================== */
  renderPipeline();
  renderBP();
  renderRV32I();
  renderEndian();
  renderPerf();
  renderCache();
  renderAMAT();
  renderVMem(vmem.translate('0x2A3F'));
  renderEAT();
  renderPTCompare();
  renderMESI();
  renderGates();
  renderALU4();
  renderKMap();
  renderFP();
  renderBases();
  renderBinArith();
})();
