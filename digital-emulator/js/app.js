/* ============================================================================
   Digital Electronics & HDL Studio — Interactive UI & SVG Rendering Controller
   ============================================================================ */
(function () {
  'use strict';

  const E = window.DigitalEngines;
  const REF = window.DIGITAL_REFERENCE || [];
  const TUT = window.DIGITAL_TUTORIAL || [];
  const TUT_STORE_KEY = 'digital_studio_tut_done_v1';

  const VIEWS = ['ff', 'counter', 'fsm', 'kmap', 'combo', 'arith', 'timing', 'verilog'];
  const $ = (id) => document.getElementById(id);

  const state = {
    view: 'ff',
    // Lab 1: Flip-Flops
    ffType: 'JK',
    ffEdge: 'rising',
    ffInitQ: 0,
    ffInputs: {
      SR: Array.from({ length: 12 }, (_, i) => ({ S: [1,0,0,1,0,0,1,1,0,0,1,0][i], R: [0,0,1,0,0,0,0,1,0,1,0,0][i] })),
      JK: Array.from({ length: 12 }, (_, i) => ({ J: [1,0,1,0,1,1,0,1,0,0,1,1][i], K: [0,1,1,0,1,0,1,1,0,1,1,0][i] })),
      D:  Array.from({ length: 12 }, (_, i) => ({ D: [1,1,0,1,0,0,1,1,1,0,1,0][i] })),
      T:  Array.from({ length: 12 }, (_, i) => ({ T: [1,1,0,1,1,1,0,0,1,1,1,1][i] })),
      DLATCH: Array.from({ length: 12 }, (_, i) => ({ D: [1,0,1,1,0,0,1,0,1,1,0,1][i] }))
    },
    // Lab 2: Counters & Shift Register
    cnt: E.createCounterState('sync', 0),
    cntTimer: null,
    cntLastStep: null,
    srBits: [0, 0, 0, 0],
    srParallel: [1, 0, 1, 1],
    srSerialIn: 1,
    srLastAction: 'Ready',
    // Lab 3: FSM
    fsmPreset: 'seq1011',
    fsmStepIdx: 0,
    fsmRunData: null,
    // Lab 4: K-Map
    kmapCells: Array(16).fill(0),
    kmapSwapOrder: false, // false: ABCD (A=MSB), true: DCBA (D=MSB)
    // Lab 5: Combinational
    comboBlock: 'mux4',
    muxSel: 2,
    muxInputs: [1, 0, 1, 0, 0, 1, 1, 0],
    decEn: 1,
    decSel: 2,
    pencInputs: [0, 1, 0, 0],
    compA: 9,
    compB: 6,
    // Lab 6: 7-Seg & Adders
    segVal: 8,
    segCA: false,
    // Lab 8: Verilog
    rtlPreset: 'dff',
    // Tutorial & Ref
    tutIdx: 0,
    tutDone: loadTutDone(),
    refCat: 'All',
    palIdx: 0,
    palItems: []
  };

  // Seed initial K-Map preset: Σm(0,1,4,5,8,9,12,13)
  [0, 1, 4, 5, 8, 9, 12, 13].forEach(m => { state.kmapCells[m] = 1; });

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(msg, kind) {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'ok');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2500);
  }

  function loadTutDone() {
    try {
      const raw = localStorage.getItem(TUT_STORE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) { return new Set(); }
  }

  function saveTutDone() {
    try { localStorage.setItem(TUT_STORE_KEY, JSON.stringify(Array.from(state.tutDone))); } catch (_) {}
  }

  /* --------------------------------------------------------------------------
     NAVIGATION
     -------------------------------------------------------------------------- */
  function switchView(viewId) {
    if (!VIEWS.includes(viewId)) return;
    state.view = viewId;
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });
    document.querySelectorAll('.view').forEach(el => {
      el.classList.toggle('active', el.id === 'view-' + viewId);
    });
    // Render on switch for fresh SVG sizing
    if (viewId === 'ff') renderFF();
    else if (viewId === 'counter') renderCounterLab();
    else if (viewId === 'fsm') renderFSM();
    else if (viewId === 'kmap') renderKMap();
    else if (viewId === 'combo') renderCombo();
    else if (viewId === 'arith') renderArith();
    else if (viewId === 'timing') renderTiming();
    else if (viewId === 'verilog') renderVerilog(false);
  }

  /* --------------------------------------------------------------------------
     GENERIC DIGITAL WAVEFORM SVG HELPER
     -------------------------------------------------------------------------- */
  function buildWaveformSvg(signals, opts) {
    const o = opts || {};
    const nSamples = signals[0] ? signals[0].bits.length : 12;
    const leftPad = 78;
    const rightPad = 16;
    const topPad = 24;
    const rowH = o.rowH || 40;
    const cellW = o.cellW || 38;
    const W = leftPad + nSamples * cellW + rightPad;
    const H = topPad + signals.length * rowH + 14;

    let svg = `<svg class="svg-box" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

    // Vertical grid & cycle headers
    const edgeLines = o.edgeIndices || [];
    for (let i = 0; i <= nSamples; i++) {
      const x = leftPad + i * cellW;
      svg += `<line x1="${x}" y1="${topPad - 4}" x2="${x}" y2="${H - 8}" stroke="#1e293b" stroke-width="${i % (o.cycleSamples || 2) === 0 ? 1.2 : 0.7}" stroke-dasharray="${i % (o.cycleSamples || 2) === 0 ? 'none' : '3,3'}"/>`;
      if (o.showCycleNums && i < nSamples && i % 2 === 0) {
        svg += `<text x="${x + cellW}" y="15" fill="#94a3b8" font-family="monospace" font-size="10.5" text-anchor="middle">C${Math.floor(i / 2) + 1}</text>`;
      }
    }

    // Highlight active trigger edges
    edgeLines.forEach(ei => {
      const x = leftPad + ei * cellW;
      svg += `<line x1="${x}" y1="${topPad - 2}" x2="${x}" y2="${H - 10}" stroke="#fbbf24" stroke-opacity="0.45" stroke-width="1.3" stroke-dasharray="4,3"/>`;
    });

    // Transparent latch shading
    (o.transparentRanges || []).forEach(idx => {
      const x = leftPad + idx * cellW;
      svg += `<rect x="${x}" y="${topPad}" width="${cellW}" height="${signals.length * rowH}" fill="#fbbf24" fill-opacity="0.06"/>`;
    });

    // Invalid SR=11 shading
    (o.invalidIndices || []).forEach(idx => {
      const x = leftPad + idx * cellW;
      svg += `<rect x="${x}" y="${topPad}" width="${cellW}" height="${signals.length * rowH}" fill="#fb7185" fill-opacity="0.14"/>`;
    });

    signals.forEach((sig, r) => {
      const yTop = topPad + r * rowH + 8;
      const yBot = yTop + rowH - 18;
      const yMid = (yTop + yBot) / 2;
      const col = sig.color || '#38bdf8';

      svg += `<text x="${leftPad - 10}" y="${yMid + 4}" fill="${col}" font-family="monospace" font-size="12" font-weight="700" text-anchor="end">${escapeHtml(sig.name)}</text>`;

      let d = '';
      let prev = null;
      for (let i = 0; i < sig.bits.length; i++) {
        const b = sig.bits[i];
        const x0 = leftPad + i * cellW;
        const x1 = x0 + cellW;
        if (b === 'X') {
          // Forbidden / indeterminate hatched bar
          svg += `<rect x="${x0}" y="${yTop}" width="${cellW}" height="${yBot - yTop}" fill="rgba(251,113,133,0.32)" stroke="#fb7185" stroke-width="1.4"/>`;
          svg += `<text x="${(x0 + x1) / 2}" y="${yMid + 4}" fill="#fecdd3" font-family="monospace" font-size="11" font-weight="800" text-anchor="middle">X</text>`;
          prev = 'X';
          continue;
        }
        const y = b ? yTop : yBot;
        if (prev === null || prev === 'X') {
          d += `M ${x0} ${y} L ${x1} ${y}`;
        } else {
          if (b !== prev) d += ` L ${x0} ${y}`;
          d += ` L ${x1} ${y}`;
        }
        prev = b;
      }
      if (d) {
        svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
      if (sig.isClock) {
        edgeLines.forEach(ei => {
          const x = leftPad + ei * cellW;
          const up = o.edge === 'rising';
          const ay = up ? yMid - 1 : yMid + 1;
          svg += up
            ? `<polygon points="${x},${ay - 6} ${x - 4.5},${ay + 2} ${x + 4.5},${ay + 2}" fill="#fbbf24"/>`
            : `<polygon points="${x},${ay + 6} ${x - 4.5},${ay - 2} ${x + 4.5},${ay - 2}" fill="#fbbf24"/>`;
        });
      }
    });

    svg += '</svg>';
    return svg;
  }

  /* --------------------------------------------------------------------------
     LAB 1: FLIP-FLOPS & TIMING DIAGRAM
     -------------------------------------------------------------------------- */
  function renderFF() {
    const type = state.ffType;
    const spec = E.FF_SPECS[type];
    const inputsArr = state.ffInputs[type];
    const sim = E.simulateWaveform(type, inputsArr, { edge: state.ffEdge, initQ: state.ffInitQ });

    $('ffKpiState').textContent = type === 'DLATCH' ? 'D Latch' : type + ' FF';
    $('ffKpiEdge').textContent = type === 'DLATCH' ? (state.ffEdge === 'rising' ? 'EN High' : 'EN Low') : (state.ffEdge === 'rising' ? 'Rising ↑' : 'Falling ↓');
    const lastQ = sim.cycleResults[sim.cycleResults.length - 1].q;
    $('ffKpiQ').textContent = lastQ;
    $('ffKpiQ').className = 'kpi-value ' + (lastQ === 'X' ? 'err' : (lastQ === 1 ? 'ok' : ''));
    $('ffKpiInvalid').textContent = sim.invalidCount;
    $('ffKpiInvalid').className = 'kpi-value ' + (sim.invalidCount > 0 ? 'err' : 'ok');

    // Preset buttons
    const pWrap = $('ffPresetBtns');
    pWrap.innerHTML = '';
    const presets = type === 'T'
      ? [{ label: 'Toggle ÷2', fn: () => inputsArr.forEach(c => c.T = 1) }, { label: 'All Hold', fn: () => inputsArr.forEach(c => c.T = 0) }]
      : type === 'JK'
      ? [{ label: 'All Toggle', fn: () => inputsArr.forEach(c => { c.J = 1; c.K = 1; }) }, { label: 'Mixed Demo', fn: () => inputsArr.forEach((c, i) => { c.J = [1,0,1,0,1,1,0,1,0,0,1,1][i]; c.K = [0,1,1,0,1,0,1,1,0,1,1,0][i]; }) }]
      : type === 'SR'
      ? [{ label: 'Trigger SR=11', fn: () => { inputsArr[3].S = 1; inputsArr[3].R = 1; } }, { label: 'Safe Clear', fn: () => inputsArr.forEach(c => { c.S = 0; c.R = 0; }) }]
      : [{ label: 'Alternating', fn: () => inputsArr.forEach((c, i) => c.D = i % 2 ? 0 : 1) }, { label: 'Pulse', fn: () => inputsArr.forEach((c, i) => c.D = (i >= 2 && i <= 5) ? 1 : 0) }];
    presets.forEach(p => {
      const b = document.createElement('button');
      b.className = 'btn btn-xs btn-ghost';
      b.textContent = p.label;
      b.addEventListener('click', () => { p.fn(); renderFF(); });
      pWrap.appendChild(b);
    });

    // Build waveform tracks
    const clkBits = sim.halfSamples.map(s => s.clk);
    const signals = [{ name: 'CLK', bits: clkBits, color: '#38bdf8', isClock: true }];
    spec.inputs.forEach((inpName, idx) => {
      const bits = [];
      inputsArr.forEach(c => { const v = c[inpName] ? 1 : 0; bits.push(v, v); });
      signals.push({ name: inpName, bits, color: idx === 0 ? '#34d399' : '#c084fc' });
    });
    signals.push({ name: 'Q', bits: sim.halfSamples.map(s => s.q), color: '#fbbf24' });
    signals.push({ name: 'Q̄', bits: sim.halfSamples.map(s => s.qBar), color: '#fb7185' });

    const edgeIndices = type === 'DLATCH' ? [] : Array.from({ length: 12 }, (_, i) => i * 2 + 1);
    const transparentRanges = [];
    const invalidIndices = [];
    sim.halfSamples.forEach((s, i) => {
      if (s.transparent) transparentRanges.push(i);
      if (s.invalid) invalidIndices.push(i);
    });

    $('ffWaveSvg').innerHTML = buildWaveformSvg(signals, {
      cellW: 36, rowH: 40, showCycleNums: true, edgeIndices, edge: state.ffEdge,
      transparentRanges, invalidIndices
    });

    // Clickable input toggle grid
    const ctrl = $('ffCycleControls');
    let html = '<div class="wave-ctrl-grid"><span></span>';
    for (let c = 0; c < 12; c++) html += `<span class="muted" style="text-align:center">C${c + 1}</span>`;
    spec.inputs.forEach(inpName => {
      html += `<span class="mono" style="color:${inpName === 'K' || inpName === 'R' ? '#c084fc' : '#34d399'};font-weight:700">${inpName}</span>`;
      for (let c = 0; c < 12; c++) {
        const val = inputsArr[c][inpName] ? 1 : 0;
        const isInv = type === 'SR' && inputsArr[c].S && inputsArr[c].R;
        html += `<button class="wave-bit-btn ${isInv ? 'inv' : (val ? 'hi' : '')}" data-inp="${inpName}" data-cyc="${c}">${val}</button>`;
      }
    });
    html += '</div>';
    ctrl.innerHTML = html;
    ctrl.querySelectorAll('button.wave-bit-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const inp = btn.dataset.inp;
        const cyc = Number(btn.dataset.cyc);
        inputsArr[cyc][inp] = inputsArr[cyc][inp] ? 0 : 1;
        renderFF();
      });
    });

    // Warning callout
    const warnBox = $('ffWarnBox');
    if (sim.invalidCount > 0) {
      warnBox.classList.remove('hidden');
      warnBox.className = 'callout err mt-12';
      warnBox.innerHTML = `<strong>Forbidden State Detected (SR = 11):</strong> Occurred on ${sim.invalidCount} clock edge(s). Both <code>Q</code> and <code>Q̄</code> are driven low simultaneously; releasing both to <code>00</code> causes an unpredictable race condition! Use a <strong>JK</strong> or <strong>D</strong> flip-flop to eliminate this hazard.`;
    } else if (type === 'DLATCH') {
      warnBox.classList.remove('hidden');
      warnBox.className = 'callout warn mt-12';
      warnBox.innerHTML = `<strong>Level-Sensitive Transparency:</strong> Amber shading shows when <code>CLK</code> enables the latch. Unlike edge-triggered flip-flops, any glitch on <code>D</code> during the active level passes straight through to <code>Q</code>.`;
    } else {
      warnBox.classList.add('hidden');
    }

    // Characteristic Table
    $('ffCharEq').textContent = spec.charEq;
    $('ffTableBody').innerHTML = spec.table.map(row => {
      const lbl = spec.inputs.map((nm, i) => `${nm}=${row.in[i]}`).join(', ');
      return `<tr><td class="mono">${lbl}</td><td class="${row.invalid ? 'text-err' : 'text-ok'}" style="font-weight:700">${row.next}</td><td>${row.desc}</td></tr>`;
    }).join('');

    // Setup & Hold Timing Window SVG
    $('ffTimingSvg').innerHTML = `
      <svg class="svg-box" viewBox="0 0 460 175" xmlns="http://www.w3.org/2000/svg">
        <text x="16" y="38" fill="#38bdf8" font-family="monospace" font-size="11.5" font-weight="700">CLK</text>
        <path d="M55 46 H220 V18 H430" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
        <line x1="220" y1="12" x2="220" y2="152" stroke="#fbbf24" stroke-dasharray="4,3" stroke-width="1.4"/>
        <rect x="145" y="64" width="75" height="36" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-dasharray="3,2"/>
        <rect x="220" y="64" width="55" height="36" fill="rgba(251,113,133,0.16)" stroke="#fb7185" stroke-dasharray="3,2"/>
        <text x="16" y="86" fill="#34d399" font-family="monospace" font-size="11.5" font-weight="700">D</text>
        <path d="M55 96 H125 L145 70 H275 L295 96 H430" fill="none" stroke="#34d399" stroke-width="2.4"/>
        <text x="182" y="114" fill="#fde68a" font-family="monospace" font-size="10.5" text-anchor="middle">t_setup</text>
        <text x="247" y="114" fill="#fecdd3" font-family="monospace" font-size="10.5" text-anchor="middle">t_hold</text>
        <text x="16" y="142" fill="#c084fc" font-family="monospace" font-size="11.5" font-weight="700">Q</text>
        <path d="M55 148 H265 L280 128 H430" fill="none" stroke="#c084fc" stroke-width="2.4"/>
        <line x1="220" y1="158" x2="273" y2="158" stroke="#94a3b8" stroke-width="1.4"/>
        <text x="246" y="170" fill="#cbd5e1" font-family="monospace" font-size="10" text-anchor="middle">t_clk_to_q</text>
      </svg>`;
  }

  /* --------------------------------------------------------------------------
     LAB 2: COUNTERS & SHIFT REGISTERS
     -------------------------------------------------------------------------- */
  function renderCounterLab() {
    const c = state.cnt;
    const tpd = Number($('cntTpd').value) || 10;
    const binStr = c.bits.join('');
    $('cntKpiDec').textContent = c.value;
    $('cntKpiBin').textContent = binStr;
    $('cntKpiHex').textContent = '0x' + c.value.toString(16).toUpperCase();
    const worst = c.mode === 'ripple' ? 4 * tpd : tpd;
    $('cntKpiDelay').textContent = worst + ' ns';
    $('cntKpiDelay').className = 'kpi-value ' + (c.mode === 'ripple' ? 'err' : 'ok');

    // Draw 4-FF schematic SVG
    const labels = ['Q3', 'Q2', 'Q1', 'Q0'];
    let svg = `<svg class="svg-box" viewBox="0 0 700 185" xmlns="http://www.w3.org/2000/svg">`;
    // Shared CLK rail for non-ripple modes
    if (c.mode !== 'ripple') {
      svg += `<path d="M25 148 H615" stroke="#38bdf8" stroke-width="2.2"/>`;
      svg += `<text x="24" y="166" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">SYS CLK</text>`;
    } else {
      svg += `<path d="M580 148 H635" stroke="#38bdf8" stroke-width="2.2"/>`;
      svg += `<text x="640" y="152" fill="#38bdf8" font-family="monospace" font-size="10.5" font-weight="700">CLK</text>`;
    }

    for (let i = 0; i < 4; i++) {
      // Arrange Q3 on left (MSB) to Q0 on right (LSB)
      const x = 60 + i * 160;
      const bit = c.bits[i];
      const changed = state.cntLastStep && state.cntLastStep.changedBits.includes(3 - i);
      const stroke = bit ? '#34d399' : '#334155';
      const fill = bit ? 'rgba(52,211,153,0.12)' : '#0f1623';
      svg += `<rect x="${x}" y="38" width="96" height="86" rx="7" fill="${fill}" stroke="${changed ? '#fbbf24' : stroke}" stroke-width="${changed ? 2.8 : 2}"/>`;
      svg += `<text x="${x + 48}" y="60" fill="#94a3b8" font-family="monospace" font-size="11" font-weight="700" text-anchor="middle">${labels[i]}</text>`;
      svg += `<text x="${x + 48}" y="96" fill="${bit ? '#6ee7b7' : '#cbd5e1'}" font-family="monospace" font-size="30" font-weight="800" text-anchor="middle">${bit}</text>`;
      // Clock triangle
      svg += `<polygon points="${x + 12},124 ${x + 18},114 ${x + 24},124" fill="none" stroke="#38bdf8" stroke-width="1.6"/>`;
      if (c.mode !== 'ripple') {
        svg += `<line x1="${x + 18}" y1="124" x2="${x + 18}" y2="148" stroke="#38bdf8" stroke-width="2"/>`;
      } else if (i < 3) {
        // Ripple: Q_i drives CLK of Q_(i+1) (from right to left: Q0 -> Q1 -> Q2 -> Q3)
        svg += `<path d="M${x + 156} 80 H${x + 126} V138 H${x + 18} V124" fill="none" stroke="#fb7185" stroke-width="1.9" stroke-dasharray="4,2"/>`;
        svg += `<text x="${x + 115}" y="150" fill="#fda4af" font-family="monospace" font-size="9.5" text-anchor="middle">Q→CLK</text>`;
      }
      if (c.mode === 'ring' || c.mode === 'johnson') {
        if (i < 3) svg += `<line x1="${x + 96}" y1="80" x2="${x + 160}" y2="80" stroke="#818cf8" stroke-width="2.2"/>`;
      }
    }
    if (c.mode === 'ripple') {
      svg += `<line x1="558" y1="124" x2="558" y2="148" stroke="#38bdf8" stroke-width="2"/>`;
      svg += `<line x1="558" y1="148" x2="635" y2="148" stroke="#38bdf8" stroke-width="2"/>`;
    }
    if (c.mode === 'ring' || c.mode === 'johnson') {
      const fbLabel = c.mode === 'johnson' ? 'Q0′ (Inverted Feedback)' : 'Q0 (Ring Feedback)';
      svg += `<path d="M636 80 H668 V18 H34 V80 H60" fill="none" stroke="#c084fc" stroke-width="2.2" stroke-dasharray="${c.mode === 'johnson' ? '6,3' : 'none'}"/>`;
      svg += `<text x="350" y="14" fill="#d8b4fe" font-family="monospace" font-size="11" font-weight="700" text-anchor="middle">${fbLabel}</text>`;
    }
    svg += '</svg>';
    $('cntSvg').innerHTML = svg;

    // Glitch note
    const gBox = $('cntGlitchBox');
    if (c.mode === 'ripple' && state.cntLastStep && state.cntLastStep.hasGlitch) {
      gBox.className = 'callout err mt-12';
      const seq = state.cntLastStep.rippleStages.map(st =>
        `${st.delayNs}ns: ${st.value.toString(2).padStart(4, '0')}`
      ).join(' → ');
      gBox.innerHTML = `<strong>Propagation Delay Glitch!</strong> Transitioning ${state.cntLastStep.prevValue.toString(2).padStart(4, '0')} &rarr; ${binStr} cascaded through ${state.cntLastStep.rippleStages.length} ripple stages: <code>${seq}</code>. Total settle: <strong>${state.cntLastStep.totalDelayNs} ns</strong>.`;
    } else if (c.mode === 'ripple') {
      gBox.className = 'callout warn mt-12';
      gBox.innerHTML = `<strong>Ripple Mode:</strong> Each FF clocks the next. Step past <code>0111 &rarr; 1000</code> or <code>1111 &rarr; 0000</code> to watch transient glitch states cascade over <strong>${4 * tpd} ns</strong>.`;
    } else if (c.mode === 'johnson') {
      gBox.className = 'callout ok mt-12';
      gBox.innerHTML = `<strong>Johnson (Twisted Ring) Counter:</strong> Only 1 bit flips per clock edge (Gray-like, glitch-free!) giving <strong>8 unique states</strong> with 4 flip-flops.`;
    } else if (c.mode === 'ring') {
      gBox.className = 'callout ok mt-12';
      gBox.innerHTML = `<strong>Ring Counter:</strong> Circulates a single one-hot <code>1</code> across 4 flip-flops (4 states). Zero decoding logic needed.`;
    } else {
      gBox.className = 'callout ok mt-12';
      gBox.innerHTML = `<strong>Synchronous Counter:</strong> All 4 flip-flops share <code>SYS CLK</code> and switch simultaneously in <strong>1 &times; t_pd (${tpd} ns)</strong> — zero ripple glitches!`;
    }

    $('cntHistory').innerHTML = c.history.map(v =>
      `<span class="chip ${v === c.value ? 'ok' : 'muted'}">${v.toString(2).padStart(4, '0')}</span>`
    ).join('');

    // Shift Register controls & SVG
    $('srSerialIn').textContent = 'SI = ' + state.srSerialIn;
    $('srSerialIn').className = 'wave-bit-btn ' + (state.srSerialIn ? 'hi' : '');
    const pBtns = $('srParallelBtns');
    pBtns.innerHTML = '';
    state.srParallel.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.className = 'wave-bit-btn ' + (b ? 'hi' : '');
      btn.style.width = '34px';
      btn.textContent = b;
      btn.title = 'Toggle D' + (3 - i);
      btn.addEventListener('click', () => { state.srParallel[i] = b ? 0 : 1; renderCounterLab(); });
      pBtns.appendChild(btn);
    });
    $('srStatus').textContent = state.srLastAction;

    let srSvg = `<svg class="svg-box" viewBox="0 0 700 105" xmlns="http://www.w3.org/2000/svg">`;
    srSvg += `<text x="14" y="54" fill="#34d399" font-family="monospace" font-size="11.5" font-weight="700">SI=${state.srSerialIn}</text>`;
    srSvg += `<line x1="50" y1="50" x2="88" y2="50" stroke="#34d399" stroke-width="2.4"/>`;
    for (let i = 0; i < 4; i++) {
      const x = 88 + i * 140;
      const b = state.srBits[i];
      srSvg += `<rect x="${x}" y="18" width="88" height="64" rx="6" fill="${b ? 'rgba(56,189,248,0.14)' : '#0f1623'}" stroke="${b ? '#38bdf8' : '#334155'}" stroke-width="2"/>`;
      srSvg += `<text x="${x + 44}" y="36" fill="#94a3b8" font-family="monospace" font-size="10.5" text-anchor="middle">FF Q${3 - i}</text>`;
      srSvg += `<text x="${x + 44}" y="68" fill="${b ? '#7dd3fc' : '#cbd5e1'}" font-family="monospace" font-size="25" font-weight="800" text-anchor="middle">${b}</text>`;
      if (i < 3) srSvg += `<line x1="${x + 88}" y1="50" x2="${x + 140}" y2="50" stroke="#818cf8" stroke-width="2.2"/>`;
    }
    srSvg += `<line x1="596" y1="50" x2="634" y2="50" stroke="#fbbf24" stroke-width="2.4"/>`;
    srSvg += `<text x="640" y="54" fill="#fde68a" font-family="monospace" font-size="11.5" font-weight="700">SO=${state.srBits[3]}</text>`;
    srSvg += '</svg>';
    $('srSvg').innerHTML = srSvg;
  }

  /* --------------------------------------------------------------------------
     LAB 3: MEALY vs MOORE FSM DESIGNER
     -------------------------------------------------------------------------- */
  function buildFsmSvg(machine, kind, activeState, activeEdge) {
    const W = 600, H = 290, R = 32;
    let svg = `<svg class="svg-box" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
    svg += `<defs><marker id="arr-${kind}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="#64748b"/></marker>`;
    svg += `<marker id="arr-act-${kind}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="#fbbf24"/></marker></defs>`;

    // Draw transitions
    const edgePairs = {};
    Object.keys(machine.transitions).forEach(from => {
      Object.keys(machine.transitions[from]).forEach(inp => {
        const tgtObj = machine.transitions[from][inp];
        const to = kind === 'moore' ? tgtObj : tgtObj.next;
        const lbl = kind === 'moore' ? inp : `${inp}/${tgtObj.out}`;
        const key = `${from}->${to}`;
        if (!edgePairs[key]) edgePairs[key] = { from, to, labels: [], inputs: [] };
        edgePairs[key].labels.push(lbl);
        edgePairs[key].inputs.push(inp);
      });
    });

    Object.values(edgePairs).forEach(ep => {
      const a = machine.states[ep.from];
      const b = machine.states[ep.to];
      const isAct = activeEdge && activeEdge.from === ep.from && activeEdge.to === ep.to && ep.inputs.includes(activeEdge.input);
      const col = isAct ? '#fbbf24' : '#475569';
      const mk = isAct ? `url(#arr-act-${kind})` : `url(#arr-${kind})`;
      const label = ep.labels.join(', ');

      if (ep.from === ep.to) {
        // Self-loop above circle
        svg += `<path d="M${a.x - 14} ${a.y - R + 4} C${a.x - 36} ${a.y - R - 44}, ${a.x + 36} ${a.y - R - 44}, ${a.x + 14} ${a.y - R + 4}" fill="none" stroke="${col}" stroke-width="${isAct ? 2.6 : 1.5}" marker-end="${mk}"/>`;
        svg += `<text x="${a.x}" y="${a.y - R - 32}" fill="${isAct ? '#fde68a' : '#94a3b8'}" font-family="monospace" font-size="10.5" font-weight="700" text-anchor="middle">${escapeHtml(label)}</text>`;
      } else {
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        const nx = -uy, ny = ux;
        const curve = 24;
        const sx = a.x + ux * R + nx * 5, sy = a.y + uy * R + ny * 5;
        const ex = b.x - ux * R + nx * 5, ey = b.y - uy * R + ny * 5;
        const cx = (sx + ex) / 2 + nx * curve, cy = (sy + ey) / 2 + ny * curve;
        svg += `<path d="M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}" fill="none" stroke="${col}" stroke-width="${isAct ? 2.6 : 1.5}" marker-end="${mk}"/>`;
        svg += `<text x="${cx}" y="${cy}" fill="${isAct ? '#fde68a' : '#cbd5e1'}" font-family="monospace" font-size="10" font-weight="700" text-anchor="middle">${escapeHtml(label)}</text>`;
      }
    });

    // Draw state circles
    Object.keys(machine.states).forEach(stId => {
      const s = machine.states[stId];
      const isActive = stId === activeState;
      const isStart = stId === machine.start;
      const outPos = kind === 'moore' && (s.out === 1 || String(s.out).includes('DISP') || String(s.out).includes('D+'));
      const fill = isActive ? (outPos ? 'rgba(52,211,153,0.28)' : 'rgba(56,189,248,0.25)') : '#0f1623';
      const stroke = isActive ? (outPos ? '#34d399' : '#38bdf8') : '#334155';

      if (isStart) {
        svg += `<line x1="${s.x - R - 26}" y1="${s.y}" x2="${s.x - R - 2}" y2="${s.y}" stroke="#34d399" stroke-width="2" marker-end="url(#arr-${kind})"/>`;
      }
      svg += `<circle cx="${s.x}" cy="${s.y}" r="${R}" fill="${fill}" stroke="${stroke}" stroke-width="${isActive ? 3 : 2}"/>`;
      if (outPos) svg += `<circle cx="${s.x}" cy="${s.y}" r="${R - 5}" fill="none" stroke="#34d399" stroke-width="1.2"/>`;
      svg += `<text x="${s.x}" y="${kind === 'moore' ? s.y - 3 : s.y + 4}" fill="#f8fafc" font-family="monospace" font-size="10.5" font-weight="700" text-anchor="middle">${escapeHtml(s.label)}</text>`;
      if (kind === 'moore') {
        svg += `<text x="${s.x}" y="${s.y + 12}" fill="${outPos ? '#6ee7b7' : '#94a3b8'}" font-family="monospace" font-size="9.5" text-anchor="middle">out:${escapeHtml(s.out)}</text>`;
      }
    });
    svg += '</svg>';
    return svg;
  }

  function renderFSM() {
    const preset = E.FSM_PRESETS[state.fsmPreset];
    const stream = $('fsmStream').value;
    const data = E.runFSM(state.fsmPreset, stream);
    state.fsmRunData = data;
    if (state.fsmStepIdx > data.trace.length) state.fsmStepIdx = data.trace.length;

    $('fsmDesc').textContent = preset.description;
    $('fsmKpiMooreStates').textContent = data.mooreStates;
    $('fsmKpiMealyStates').textContent = data.mealyStates;
    $('fsmKpiStep').textContent = `${state.fsmStepIdx} / ${data.trace.length}`;
    $('fsmKpiMatch').textContent = data.mooreStates > data.mealyStates ? `Mealy saves ${data.mooreStates - data.mealyStates} state(s)` : 'Same state count';

    const curRow = state.fsmStepIdx > 0 ? data.trace[state.fsmStepIdx - 1] : null;
    const mActive = curRow ? curRow.mooreTo : preset.moore.start;
    const yActive = curRow ? curRow.mealyTo : preset.mealy.start;
    const mEdge = curRow ? { from: curRow.mooreFrom, to: curRow.mooreTo, input: curRow.input } : null;
    const yEdge = curRow ? { from: curRow.mealyFrom, to: curRow.mealyTo, input: curRow.input } : null;

    $('fsmMooreSvg').innerHTML = buildFsmSvg(preset.moore, 'moore', mActive, mEdge);
    $('fsmMealySvg').innerHTML = buildFsmSvg(preset.mealy, 'mealy', yActive, yEdge);

    $('fsmTraceBody').innerHTML = data.trace.map((row, idx) => {
      const active = idx === state.fsmStepIdx - 1;
      const hitM = row.mooreOut === 1 || String(row.mooreOut).includes('DISP') || String(row.mooreOut).includes('D+');
      const hitY = row.mealyOut === 1 || String(row.mealyOut).includes('DISP') || String(row.mealyOut).includes('D+');
      return `<tr style="${active ? 'background:rgba(56,189,248,0.14)' : ''}">
        <td>${row.step}</td>
        <td style="font-weight:700;color:#f8fafc">${row.input}</td>
        <td>${row.mooreFrom} &rarr; ${row.mooreTo}</td>
        <td class="${hitM ? 'text-ok' : 'muted'}" style="font-weight:${hitM ? 800 : 400}">${row.mooreOut}</td>
        <td>${row.mealyFrom} &rarr; ${row.mealyTo}</td>
        <td class="${hitY ? 'text-ok' : 'muted'}" style="font-weight:${hitY ? 800 : 400}">${row.mealyOut}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="6" class="muted">Enter valid input tokens above.</td></tr>';
  }

  /* --------------------------------------------------------------------------
     LAB 4: 4-VARIABLE K-MAP & QUINE-MCCLUSKEY
     -------------------------------------------------------------------------- */
  function renderKMap() {
    const vars = state.kmapSwapOrder ? ['D', 'C', 'B', 'A'] : ['A', 'B', 'C', 'D'];
    $('btnKmapToggleVars').textContent = 'Order: ' + vars.join('');
    const res = E.simplifyKMap4(state.kmapCells, vars);

    $('kmapKpiTerms').textContent = res.terms.length;
    $('kmapKpiLits').textContent = res.totalLiterals;
    $('kmapKpiPIs').textContent = res.primeImplicants.length;
    $('kmapKpiEPIs').textContent = res.essentialPIs.length;
    $('kmapSopOut').textContent = 'F = ' + res.sop;
    $('kmapMintermList').textContent = `Σm(${res.minterms.join(', ') || '∅'})` + (res.dontCares.length ? `  +  d(${res.dontCares.join(', ')})` : '');

    $('kmapGroupsList').innerHTML = res.groups.map(g =>
      `<span class="pi-chip" style="border-color:${g.color};color:${g.color}"><span class="pi-dot" style="background:${g.color}"></span>${g.term} ${g.isEssential ? '(EPI)' : ''}</span>`
    ).join('') || '<span class="muted small">Constant ' + res.sop + ' (no groups)</span>';

    // Build 4×4 Gray-code SVG with colored wrap-around group overlays
    const CW = 86, CH = 64, OX = 84, OY = 56;
    const W = OX + 4 * CW + 24, H = OY + 4 * CH + 24;
    const grayLbl = ['00', '01', '11', '10'];
    let svg = `<svg class="svg-box" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="max-width:520px;margin:0 auto">`;
    // Diagonal corner label
    svg += `<line x1="18" y1="16" x2="${OX - 6}" y2="${OY - 6}" stroke="#334155" stroke-width="1.3"/>`;
    svg += `<text x="26" y="${OY - 14}" fill="#94a3b8" font-family="monospace" font-size="11.5" font-weight="700">${vars[0]}${vars[1]}</text>`;
    svg += `<text x="${OX - 34}" y="28" fill="#94a3b8" font-family="monospace" font-size="11.5" font-weight="700">${vars[2]}${vars[3]}</text>`;

    for (let i = 0; i < 4; i++) {
      svg += `<text x="${OX + i * CW + CW / 2}" y="${OY - 16}" fill="#7dd3fc" font-family="monospace" font-size="13" font-weight="700" text-anchor="middle">${grayLbl[i]}</text>`;
      svg += `<text x="${OX - 18}" y="${OY + i * CH + CH / 2 + 5}" fill="#7dd3fc" font-family="monospace" font-size="13" font-weight="700" text-anchor="end">${grayLbl[i]}</text>`;
    }

    // Cells
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const m = (E.GRAY2[r] << 2) | E.GRAY2[c];
        const v = res.cellStates[m];
        const x = OX + c * CW, y = OY + r * CH;
        const fill = v === 1 ? 'rgba(52,211,153,0.11)' : (v === 'X' ? 'rgba(251,191,36,0.1)' : '#0b0f17');
        const col = v === 1 ? '#6ee7b7' : (v === 'X' ? '#fde68a' : '#475569');
        svg += `<g class="kmap-cell-lbl" data-m="${m}">`;
        svg += `<rect class="kmap-bg" x="${x}" y="${y}" width="${CW}" height="${CH}" fill="${fill}" stroke="#1e293b" stroke-width="1.3"/>`;
        svg += `<text x="${x + 7}" y="${y + 15}" fill="#64748b" font-family="monospace" font-size="9.5">m${m}</text>`;
        svg += `<text x="${x + CW / 2}" y="${y + CH / 2 + 9}" fill="${col}" font-family="monospace" font-size="24" font-weight="800" text-anchor="middle">${v}</text>`;
        svg += '</g>';
      }
    }

    // Group overlay rectangles (staggered inset so overlapping groups are clearly visible)
    res.groups.forEach((g, gi) => {
      const inset = 4 + (gi % 4) * 3.5;
      g.rects.forEach(rc => {
        const x = OX + rc.c0 * CW + inset;
        const y = OY + rc.r0 * CH + inset;
        const w = (rc.c1 - rc.c0 + 1) * CW - 2 * inset;
        const h = (rc.r1 - rc.r0 + 1) * CH - 2 * inset;
        svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${g.color}" fill-opacity="0.11" stroke="${g.color}" stroke-width="2.4" pointer-events="none"/>`;
      });
    });

    svg += '</svg>';
    $('kmapSvgWrap').innerHTML = svg;
    $('kmapSvgWrap').querySelectorAll('g.kmap-cell-lbl').forEach(g => {
      g.addEventListener('click', () => {
        const m = Number(g.dataset.m);
        state.kmapCells[m] = state.kmapCells[m] === 0 ? 1 : (state.kmapCells[m] === 1 ? 'X' : 0);
        renderKMap();
      });
    });

    // Truth table
    $('kmapTruthBody').innerHTML = Array.from({ length: 16 }, (_, m) => {
      const v = res.cellStates[m];
      const cls = v === 1 ? 'tt-hi' : (v === 'X' ? 'tt-x' : 'tt-lo');
      return `<tr><td>m${m}</td><td>${(m >> 3) & 1}</td><td>${(m >> 2) & 1}</td><td>${(m >> 1) & 1}</td><td>${m & 1}</td><td class="${cls}" style="cursor:pointer" data-tm="${m}">${v}</td></tr>`;
    }).join('');
    $('kmapTruthBody').querySelectorAll('td[data-tm]').forEach(td => {
      td.addEventListener('click', () => {
        const m = Number(td.dataset.tm);
        state.kmapCells[m] = state.kmapCells[m] === 0 ? 1 : (state.kmapCells[m] === 1 ? 'X' : 0);
        renderKMap();
      });
    });
  }

  /* --------------------------------------------------------------------------
     LAB 5: COMBINATIONAL BLOCKS
     -------------------------------------------------------------------------- */
  function renderCombo() {
    document.querySelectorAll('#comboTabs .subtab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.block === state.comboBlock);
    });
    const blk = state.comboBlock;
    const ctrl = $('comboControls');
    const info = $('comboInfo');
    const tbl = $('comboTableWrap');
    let svg = '';

    if (blk === 'mux4' || blk === 'mux8') {
      const w = blk === 'mux8' ? 8 : 4;
      const selMax = w - 1;
      state.muxSel = state.muxSel & selMax;
      const r = E.evalMux(state.muxSel, state.muxInputs, w);
      ctrl.innerHTML = `<div class="row-gap">
        <span class="small muted">Select (S):</span>
        <select id="tmpMuxSel">${Array.from({ length: w }, (_, i) => `<option value="${i}" ${i === r.sel ? 'selected' : ''}>${i} (${i.toString(2).padStart(w === 8 ? 3 : 2, '0')})</option>`).join('')}</select>
        <span class="small muted">Inputs:</span>
        ${r.inputs.map((b, i) => `<button class="wave-bit-btn ${b ? 'hi' : ''}" style="width:42px" data-mi="${i}">D${i}:${b}</button>`).join('')}
      </div>`;
      $('tmpMuxSel').addEventListener('change', e => { state.muxSel = Number(e.target.value); renderCombo(); });
      ctrl.querySelectorAll('button[data-mi]').forEach(btn => {
        btn.addEventListener('click', () => { const i = Number(btn.dataset.mi); state.muxInputs[i] = state.muxInputs[i] ? 0 : 1; renderCombo(); });
      });

      const H = w === 8 ? 290 : 195;
      svg = `<svg class="svg-box" viewBox="0 0 540 ${H}" xmlns="http://www.w3.org/2000/svg">`;
      svg += `<polygon points="180,20 330,52 330,${H - 52} 180,${H - 20}" fill="#0f1623" stroke="#38bdf8" stroke-width="2.2"/>`;
      svg += `<text x="255" y="${H / 2 + 5}" fill="#f8fafc" font-family="monospace" font-size="18" font-weight="800" text-anchor="middle">${w}:1 MUX</text>`;
      for (let i = 0; i < w; i++) {
        const y = 38 + i * ((H - 76) / Math.max(1, w - 1));
        const act = i === r.sel;
        svg += `<line x1="85" y1="${y}" x2="180" y2="${y}" stroke="${act ? '#34d399' : '#334155'}" stroke-width="${act ? 3.2 : 1.6}"/>`;
        svg += `<text x="76" y="${y + 4}" fill="${act ? '#6ee7b7' : '#94a3b8'}" font-family="monospace" font-size="12" font-weight="${act ? 800 : 400}" text-anchor="end">D${i}=${r.inputs[i]}</text>`;
        if (act) svg += `<line x1="180" y1="${y}" x2="330" y2="${H / 2}" stroke="#34d399" stroke-width="2" stroke-dasharray="5,3"/>`;
      }
      svg += `<line x1="330" y1="${H / 2}" x2="435" y2="${H / 2}" stroke="${r.y ? '#34d399' : '#94a3b8'}" stroke-width="3.2"/>`;
      svg += `<text x="444" y="${H / 2 + 5}" fill="${r.y ? '#6ee7b7' : '#cbd5e1'}" font-family="monospace" font-size="15" font-weight="800">Y = ${r.y}</text>`;
      svg += `<line x1="255" y1="${H - 36}" x2="255" y2="${H - 8}" stroke="#fbbf24" stroke-width="2.2"/>`;
      svg += `<text x="255" y="${H - 2}" fill="#fde68a" font-family="monospace" font-size="11" text-anchor="middle">SEL=${r.sel.toString(2).padStart(w === 8 ? 3 : 2, '0')}</text>`;
      svg += '</svg>';

      info.innerHTML = `<strong>${w}:1 Multiplexer:</strong> Routes input <code>D${r.sel}</code> (${r.inputs[r.sel]}) directly to output <code>Y</code>.`;
      tbl.innerHTML = `<table class="mono-table"><thead><tr><th>SEL</th><th>Selected Line</th><th>Output Y</th></tr></thead><tbody>` +
        r.inputs.map((v, i) => `<tr style="${i === r.sel ? 'background:rgba(52,211,153,0.14)' : ''}"><td>${i.toString(2).padStart(w === 8 ? 3 : 2, '0')}</td><td>D${i}</td><td class="${v ? 'tt-hi' : 'tt-lo'}">${v}</td></tr>`).join('') + '</tbody></table>';
    } else if (blk === 'dec2' || blk === 'dec3') {
      const sz = blk === 'dec3' ? 3 : 2;
      const nOut = 1 << sz;
      state.decSel = state.decSel & (nOut - 1);
      const r = E.evalDecoder(state.decEn, state.decSel, sz);
      ctrl.innerHTML = `<div class="row-gap">
        <button id="tmpDecEn" class="wave-bit-btn ${r.en ? 'hi' : ''}" style="width:74px">EN = ${r.en}</button>
        <span class="small muted">Address (A):</span>
        <select id="tmpDecSel">${Array.from({ length: nOut }, (_, i) => `<option value="${i}" ${i === r.sel ? 'selected' : ''}>${i} (${i.toString(2).padStart(sz, '0')})</option>`).join('')}</select>
      </div>`;
      $('tmpDecEn').addEventListener('click', () => { state.decEn = state.decEn ? 0 : 1; renderCombo(); });
      $('tmpDecSel').addEventListener('change', e => { state.decSel = Number(e.target.value); renderCombo(); });

      const H = sz === 3 ? 280 : 190;
      svg = `<svg class="svg-box" viewBox="0 0 540 ${H}" xmlns="http://www.w3.org/2000/svg">`;
      svg += `<rect x="175" y="20" width="150" height="${H - 40}" rx="6" fill="#0f1623" stroke="#818cf8" stroke-width="2.2"/>`;
      svg += `<text x="250" y="${H / 2 + 5}" fill="#f8fafc" font-family="monospace" font-size="16" font-weight="800" text-anchor="middle">${sz}:${nOut} DEC</text>`;
      svg += `<line x1="80" y1="${H / 2 - 20}" x2="175" y2="${H / 2 - 20}" stroke="#38bdf8" stroke-width="2.4"/>`;
      svg += `<text x="72" y="${H / 2 - 16}" fill="#7dd3fc" font-family="monospace" font-size="12" text-anchor="end">A=${r.sel.toString(2).padStart(sz, '0')}</text>`;
      svg += `<line x1="80" y1="${H / 2 + 24}" x2="175" y2="${H / 2 + 24}" stroke="${r.en ? '#34d399' : '#fb7185'}" stroke-width="2.4"/>`;
      svg += `<text x="72" y="${H / 2 + 28}" fill="${r.en ? '#6ee7b7' : '#fda4af'}" font-family="monospace" font-size="12" text-anchor="end">EN=${r.en}</text>`;
      r.outputs.forEach((v, i) => {
        const y = 38 + i * ((H - 76) / (nOut - 1));
        svg += `<line x1="325" y1="${y}" x2="430" y2="${y}" stroke="${v ? '#34d399' : '#334155'}" stroke-width="${v ? 3.2 : 1.5}"/>`;
        svg += `<text x="438" y="${y + 4}" fill="${v ? '#6ee7b7' : '#64748b'}" font-family="monospace" font-size="12" font-weight="${v ? 800 : 400}">Y${i} = ${v}</text>`;
      });
      svg += '</svg>';

      info.innerHTML = `<strong>${sz}:${nOut} One-Hot Decoder:</strong> ${r.en ? `Activates <code>Y${r.sel}</code> exclusively.` : 'Disabled (<code>EN=0</code>): all outputs forced low.'}`;
      tbl.innerHTML = `<table class="mono-table"><thead><tr><th>Output</th><th>Value</th><th>Active Condition</th></tr></thead><tbody>` +
        r.outputs.map((v, i) => `<tr style="${v ? 'background:rgba(52,211,153,0.14)' : ''}"><td>Y${i}</td><td class="${v ? 'tt-hi' : 'tt-lo'}">${v}</td><td>EN=1 &amp; A=${i.toString(2).padStart(sz, '0')}</td></tr>`).join('') + '</tbody></table>';
    } else if (blk === 'penc') {
      const r = E.evalPriorityEncoder4(state.pencInputs);
      ctrl.innerHTML = `<div class="row-gap"><span class="small muted">Toggle Inputs (D3 highest priority):</span>` +
        [3, 2, 1, 0].map(i => `<button class="wave-bit-btn ${r.inputs[i] ? 'hi' : ''}" style="width:58px" data-pi="${i}">D${i}=${r.inputs[i]}</button>`).join('') + '</div>';
      ctrl.querySelectorAll('button[data-pi]').forEach(btn => {
        btn.addEventListener('click', () => { const i = Number(btn.dataset.pi); state.pencInputs[i] = state.pencInputs[i] ? 0 : 1; renderCombo(); });
      });

      svg = `<svg class="svg-box" viewBox="0 0 540 195" xmlns="http://www.w3.org/2000/svg">`;
      svg += `<rect x="175" y="22" width="160" height="150" rx="6" fill="#0f1623" stroke="#fbbf24" stroke-width="2.2"/>`;
      svg += `<text x="255" y="92" fill="#f8fafc" font-family="monospace" font-size="14" font-weight="800" text-anchor="middle">4:2 PRIORITY</text>`;
      svg += `<text x="255" y="112" fill="#fde68a" font-family="monospace" font-size="12" text-anchor="middle">ENCODER</text>`;
      [3, 2, 1, 0].forEach((bitIdx, row) => {
        const y = 44 + row * 34;
        const win = r.winner === bitIdx;
        const act = r.inputs[bitIdx];
        const col = win ? '#34d399' : (act ? '#fbbf24' : '#334155');
        svg += `<line x1="85" y1="${y}" x2="175" y2="${y}" stroke="${col}" stroke-width="${win ? 3.2 : 1.7}" stroke-dasharray="${!win && act ? '4,3' : 'none'}"/>`;
        svg += `<text x="76" y="${y + 4}" fill="${col}" font-family="monospace" font-size="12" font-weight="${win ? 800 : 400}" text-anchor="end">D${bitIdx}=${act}${win ? ' ★' : ''}</text>`;
      });
      [['Y1', r.y1, 58], ['Y0', r.y0, 98], ['V', r.v, 138]].forEach(([nm, v, y]) => {
        svg += `<line x1="335" y1="${y}" x2="430" y2="${y}" stroke="${v ? '#34d399' : '#475569'}" stroke-width="${v ? 3 : 1.6}"/>`;
        svg += `<text x="438" y="${y + 4}" fill="${v ? '#6ee7b7' : '#94a3b8'}" font-family="monospace" font-size="13" font-weight="800">${nm} = ${v}</text>`;
      });
      svg += '</svg>';

      info.innerHTML = r.v ? `<strong>Winner: <code>D${r.winner}</code></strong> &rarr; Output <code>Y1Y0 = ${r.y1}${r.y0}</code>, Valid <code>V = 1</code>.` : `<strong>No active input!</strong> Valid flag <code>V = 0</code> distinguishes idle state from <code>D0=1</code>.`;
      tbl.innerHTML = `<table class="mono-table"><thead><tr><th>D3</th><th>D2</th><th>D1</th><th>D0</th><th>Y1</th><th>Y0</th><th>V</th></tr></thead><tbody>
        <tr><td>1</td><td>X</td><td>X</td><td>X</td><td>1</td><td>1</td><td class="tt-hi">1</td></tr>
        <tr><td>0</td><td>1</td><td>X</td><td>X</td><td>1</td><td>0</td><td class="tt-hi">1</td></tr>
        <tr><td>0</td><td>0</td><td>1</td><td>X</td><td>0</td><td>1</td><td class="tt-hi">1</td></tr>
        <tr><td>0</td><td>0</td><td>0</td><td>1</td><td>0</td><td>0</td><td class="tt-hi">1</td></tr>
        <tr><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td class="tt-lo">0</td></tr>
      </tbody></table>`;
    } else {
      const r = E.evalComparator4(state.compA, state.compB);
      ctrl.innerHTML = `<div class="row-gap">
        <label class="inline-lbl">A (0–15): <input id="tmpCompA" type="number" min="0" max="15" value="${r.a}" class="num-input"/></label>
        <label class="inline-lbl">B (0–15): <input id="tmpCompB" type="number" min="0" max="15" value="${r.b}" class="num-input"/></label>
      </div>`;
      $('tmpCompA').addEventListener('input', e => { state.compA = Math.max(0, Math.min(15, Number(e.target.value) || 0)); renderCombo(); });
      $('tmpCompB').addEventListener('input', e => { state.compB = Math.max(0, Math.min(15, Number(e.target.value) || 0)); renderCombo(); });

      svg = `<svg class="svg-box" viewBox="0 0 540 175" xmlns="http://www.w3.org/2000/svg">`;
      svg += `<rect x="180" y="22" width="160" height="130" rx="7" fill="#0f1623" stroke="#38bdf8" stroke-width="2.2"/>`;
      svg += `<text x="260" y="84" fill="#f8fafc" font-family="monospace" font-size="14" font-weight="800" text-anchor="middle">4-BIT MAG</text>`;
      svg += `<text x="260" y="104" fill="#7dd3fc" font-family="monospace" font-size="12" text-anchor="middle">COMPARATOR</text>`;
      svg += `<line x1="75" y1="60" x2="180" y2="60" stroke="#38bdf8" stroke-width="3"/><text x="70" y="64" fill="#7dd3fc" font-family="monospace" font-size="12" text-anchor="end">A=${r.a} (${r.a.toString(2).padStart(4, '0')})</text>`;
      svg += `<line x1="75" y1="115" x2="180" y2="115" stroke="#c084fc" stroke-width="3"/><text x="70" y="119" fill="#d8b4fe" font-family="monospace" font-size="12" text-anchor="end">B=${r.b} (${r.b.toString(2).padStart(4, '0')})</text>`;
      [['A > B', r.gt, 50], ['A = B', r.eq, 87], ['A < B', r.lt, 124]].forEach(([lbl, v, y]) => {
        svg += `<line x1="340" y1="${y}" x2="430" y2="${y}" stroke="${v ? '#34d399' : '#334155'}" stroke-width="${v ? 3.2 : 1.6}"/>`;
        svg += `<circle cx="442" cy="${y}" r="7" fill="${v ? '#34d399' : '#1e293b'}"/>`;
        svg += `<text x="458" y="${y + 4}" fill="${v ? '#6ee7b7' : '#64748b'}" font-family="monospace" font-size="12.5" font-weight="${v ? 800 : 400}">${lbl} (${v})</text>`;
      });
      svg += '</svg>';

      info.innerHTML = `<strong>Result: <code>${r.relation}</code></strong> — Comparing <code>${r.a.toString(2).padStart(4, '0')}</code> vs <code>${r.b.toString(2).padStart(4, '0')}</code>.`;
      tbl.innerHTML = `<table class="mono-table"><thead><tr><th>Bit</th><th>A_i</th><th>B_i</th><th>A_i = B_i (XNOR)</th></tr></thead><tbody>` +
        [3, 2, 1, 0].map(i => {
          const ai = (r.a >> i) & 1, bi = (r.b >> i) & 1;
          return `<tr><td>${i}</td><td>${ai}</td><td>${bi}</td><td class="${ai === bi ? 'tt-hi' : 'tt-lo'}">${ai === bi ? 1 : 0}</td></tr>`;
        }).join('') + '</tbody></table>';
    }
    $('comboSvg').innerHTML = svg;
  }

  /* --------------------------------------------------------------------------
     LAB 6: 7-SEGMENT BCD DECODER & CLA vs RCA ADDERS
     -------------------------------------------------------------------------- */
  function renderArith() {
    // 7-Segment
    const seg = E.evalSevenSeg(state.segVal, state.segCA);
    $('segValue').value = state.segVal;
    $('segKpiHex').textContent = seg.hex;
    $('segKpiBin').textContent = seg.bits.join('');
    $('segKpiMode').textContent = state.segCA ? 'CA (0=ON)' : 'CC (1=ON)';

    const hexWrap = $('segHexBtns');
    hexWrap.innerHTML = '';
    for (let i = 0; i < 16; i++) {
      const b = document.createElement('button');
      b.className = 'btn btn-xs ' + (i === state.segVal ? 'btn-accent' : 'btn-ghost');
      b.textContent = i.toString(16).toUpperCase();
      b.addEventListener('click', () => { state.segVal = i; renderArith(); });
      hexWrap.appendChild(b);
    }

    const onCol = '#fb7185';
    const offCol = '#192231';
    const s = seg.map;
    $('segSvg').innerHTML = `
      <svg class="svg-box" viewBox="0 0 150 220" xmlns="http://www.w3.org/2000/svg" style="background:#05070b">
        <defs><filter id="segGlow"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
        <polygon points="34,20 116,20 106,32 44,32" fill="${s.a ? onCol : offCol}" ${s.a ? 'filter="url(#segGlow)"' : ''}/>
        <polygon points="122,26 122,102 110,94 110,36" fill="${s.b ? onCol : offCol}" ${s.b ? 'filter="url(#segGlow)"' : ''}/>
        <polygon points="122,118 122,194 110,184 110,126" fill="${s.c ? onCol : offCol}" ${s.c ? 'filter="url(#segGlow)"' : ''}/>
        <polygon points="34,200 116,200 106,188 44,188" fill="${s.d ? onCol : offCol}" ${s.d ? 'filter="url(#segGlow)"' : ''}/>
        <polygon points="28,118 28,194 40,184 40,126" fill="${s.e ? onCol : offCol}" ${s.e ? 'filter="url(#segGlow)"' : ''}/>
        <polygon points="28,26 28,102 40,94 40,36" fill="${s.f ? onCol : offCol}" ${s.f ? 'filter="url(#segGlow)"' : ''}/>
        <polygon points="34,110 44,102 106,102 116,110 106,118 44,118" fill="${s.g ? onCol : offCol}" ${s.g ? 'filter="url(#segGlow)"' : ''}/>
        <text x="75" y="17" fill="#64748b" font-family="monospace" font-size="9" text-anchor="middle">a</text>
        <text x="75" y="213" fill="#64748b" font-family="monospace" font-size="9" text-anchor="middle">d</text>
        <text x="132" y="68" fill="#64748b" font-family="monospace" font-size="9">b</text>
        <text x="132" y="160" fill="#64748b" font-family="monospace" font-size="9">c</text>
        <text x="14" y="68" fill="#64748b" font-family="monospace" font-size="9">f</text>
        <text x="14" y="160" fill="#64748b" font-family="monospace" font-size="9">e</text>
        <text x="75" y="113" fill="${s.g ? '#0b0f17' : '#64748b'}" font-family="monospace" font-size="9" font-weight="700" text-anchor="middle">g</text>
      </svg>`;

    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    $('segEqList').innerHTML = names.map((nm, i) => {
      const lit = seg.segments[i];
      const pinVal = seg.driven[i];
      return `<div class="seg-eq-row ${lit ? 'lit' : ''}"><span><strong>${nm}</strong> = ${seg.equations[nm]}</span><span style="color:${lit ? '#fda4af' : '#64748b'};font-weight:700">pin=${pinVal}</span></div>`;
    }).join('');

    // 4-Bit Adder CLA vs RCA
    const a = Math.max(0, Math.min(15, Number($('addA').value) || 0));
    const b = Math.max(0, Math.min(15, Number($('addB').value) || 0));
    const cin = Number($('addCin').value) || 0;
    const gd = Math.max(10, Number($('addGatePs').value) || 100);
    const ad = E.evalAdder4(a, b, cin, gd);

    $('addKpiSum').textContent = `${ad.total} (${ad.cout}:${ad.sum.toString(2).padStart(4, '0')})`;
    $('addKpiRca').textContent = `${ad.rcaDelayPs} ps`;
    $('addKpiCla').textContent = `${ad.claDelayPs} ps`;
    $('addKpiSpeedup').textContent = `${ad.speedup}×`;

    $('addSvg').innerHTML = `
      <svg class="svg-box" viewBox="0 0 460 112" xmlns="http://www.w3.org/2000/svg">
        <text x="12" y="22" fill="#94a3b8" font-family="monospace" font-size="11" font-weight="700">Ripple-Carry (O(n)) — ${ad.rcaLevels} levels</text>
        <rect x="12" y="30" width="420" height="18" rx="4" fill="#0b0f17" stroke="#334155"/>
        <rect x="12" y="30" width="420" height="18" rx="4" fill="rgba(251,113,133,0.45)"/>
        <text x="222" y="43" fill="#fff" font-family="monospace" font-size="10.5" font-weight="700" text-anchor="middle">${ad.rcaDelayPs} ps (C0→C1→C2→C3→C4)</text>
        <text x="12" y="72" fill="#94a3b8" font-family="monospace" font-size="11" font-weight="700">Carry-Lookahead (O(log n)) — ${ad.claLevels} levels</text>
        <rect x="12" y="80" width="420" height="18" rx="4" fill="#0b0f17" stroke="#334155"/>
        <rect x="12" y="80" width="${Math.max(40, (ad.claLevels / ad.rcaLevels) * 420)}" height="18" rx="4" fill="rgba(56,189,248,0.58)"/>
        <text x="104" y="93" fill="#fff" font-family="monospace" font-size="10.5" font-weight="700" text-anchor="middle">${ad.claDelayPs} ps (parallel P/G tree)</text>
      </svg>`;

    $('addScaleBody').innerHTML = ad.scaleTable.map(row =>
      `<tr><td>${row.bits}-bit</td><td class="num">${row.rcaLevels}</td><td class="num text-err">${row.rcaPs} ps</td><td class="num">${row.claLevels}</td><td class="num text-ok">${row.claPs} ps</td></tr>`
    ).join('');
  }

  /* --------------------------------------------------------------------------
     LAB 7: TIMING ANALYSIS & METASTABILITY
     -------------------------------------------------------------------------- */
  function fmtMtbf(sec) {
    if (!isFinite(sec) || sec > 3.15e16) return '> 10⁹ yrs';
    const yrs = sec / 3.1536e7;
    if (yrs >= 1e6) return (yrs / 1e6).toFixed(1) + 'M yrs';
    if (yrs >= 1) return yrs.toFixed(1) + ' yrs';
    if (sec >= 86400) return (sec / 86400).toFixed(1) + ' days';
    if (sec >= 3600) return (sec / 3600).toFixed(1) + ' hrs';
    if (sec >= 1) return sec.toFixed(2) + ' s';
    return (sec * 1e3).toFixed(2) + ' ms';
  }

  function renderTiming() {
    const tClkToQ = Number($('staClkQ').value);
    const tComb = Number($('staComb').value);
    const tCombMin = Number($('staCombMin').value);
    const tSetup = Number($('staSetup').value);
    const tHold = Number($('staHold').value);
    const tSkew = Number($('staSkew').value);
    const targetPeriod = Number($('staPeriod').value);
    const fDataMHz = Number($('staDataMhz').value);
    const tauPs = Number($('staTau').value);

    $('staClkQVal').textContent = tClkToQ + ' ps';
    $('staCombVal').textContent = tComb + ' ps';
    $('staCombMinVal').textContent = tCombMin + ' ps';
    $('staSetupVal').textContent = tSetup + ' ps';
    $('staHoldVal').textContent = tHold + ' ps';
    $('staSkewVal').textContent = (tSkew >= 0 ? '+' : '') + tSkew + ' ps';
    $('staPeriodVal').textContent = targetPeriod + ' ps';
    $('staDataMhzVal').textContent = fDataMHz + ' MHz';
    $('staTauVal').textContent = tauPs + ' ps';

    const r = E.analyzeTiming({ tClkToQ, tComb, tCombMin, tSetup, tHold, tSkew, targetPeriod, fDataMHz, tauPs });

    $('staKpiFmax').textContent = r.fMaxGHz >= 1 ? `${r.fMaxGHz.toFixed(2)} GHz` : `${r.fMaxMHz.toFixed(0)} MHz`;
    $('staKpiSetup').textContent = `${r.setupSlack >= 0 ? '+' : ''}${Math.round(r.setupSlack)} ps`;
    $('staKpiSetup').className = 'kpi-value ' + (r.setupPass ? 'ok' : 'err');
    $('staKpiHold').textContent = `${r.holdSlack >= 0 ? '+' : ''}${Math.round(r.holdSlack)} ps`;
    $('staKpiHold').className = 'kpi-value ' + (r.holdPass ? 'ok' : 'err');
    $('staKpiMtbf').textContent = fmtMtbf(r.mtbfSec);
    $('staKpiMtbf').className = 'kpi-value ' + (r.mtbfSec > 3.15e8 ? 'ok' : (r.mtbfSec > 86400 ? 'warn' : 'err'));

    // Timing Budget Bar SVG
    const maxPs = Math.max(targetPeriod, r.tMinPeriod, 1) * 1.15;
    const W = 560, barX = 24, barW = 510;
    const sx = (ps) => barX + Math.max(0, Math.min(barW, (ps / maxPs) * barW));
    const wCq = (tClkToQ / maxPs) * barW;
    const wCb = (tComb / maxPs) * barW;
    const wSt = (tSetup / maxPs) * barW;
    const xDead = sx(targetPeriod + tSkew);

    $('staBudgetSvg').innerHTML = `
      <svg class="svg-box" viewBox="0 0 ${W} 135" xmlns="http://www.w3.org/2000/svg">
        <text x="${barX}" y="26" fill="#94a3b8" font-family="monospace" font-size="11">Data Arrival Path vs Capture Deadline (T_clk + t_skew = ${targetPeriod + tSkew} ps)</text>
        <rect x="${barX}" y="42" width="${barW}" height="34" rx="4" fill="#0b0f17" stroke="#1e293b"/>
        <rect x="${barX}" y="42" width="${wCq}" height="34" fill="#38bdf8"/>
        <rect x="${barX + wCq}" y="42" width="${wCb}" height="34" fill="#818cf8"/>
        <rect x="${barX + wCq + wCb}" y="42" width="${wSt}" height="34" fill="#fbbf24"/>
        <line x1="${xDead}" y1="32" x2="${xDead}" y2="92" stroke="${r.setupPass ? '#34d399' : '#fb7185'}" stroke-width="2.8"/>
        <text x="${xDead}" y="106" fill="${r.setupPass ? '#6ee7b7' : '#fda4af'}" font-family="monospace" font-size="10.5" font-weight="700" text-anchor="middle">Capture Edge</text>
        <text x="${barX}" y="124" fill="#38bdf8" font-family="monospace" font-size="10.5">■ t_clk_q (${tClkToQ})</text>
        <text x="${barX + 145}" y="124" fill="#818cf8" font-family="monospace" font-size="10.5">■ t_comb (${tComb})</text>
        <text x="${barX + 290}" y="124" fill="#fbbf24" font-family="monospace" font-size="10.5">■ t_setup (${tSetup})</text>
        <text x="${barX + 430}" y="124" fill="${r.setupPass ? '#34d399' : '#fb7185'}" font-family="monospace" font-size="10.5">T_min=${Math.round(r.tMinPeriod)}</text>
      </svg>`;

    const box = $('staStatusBox');
    if (r.setupPass && r.holdPass) {
      box.className = 'callout ok mt-12';
      box.innerHTML = `<strong>TIMING MET!</strong> Setup slack <code>+${Math.round(r.setupSlack)} ps</code>, Hold slack <code>+${Math.round(r.holdSlack)} ps</code>. Critical path supports up to <strong>${r.fMaxGHz.toFixed(2)} GHz</strong>.`;
    } else {
      box.className = 'callout err mt-12';
      const msgs = [];
      if (!r.setupPass) msgs.push(`<strong>Setup Violation (${Math.round(r.setupSlack)} ps):</strong> Lower clock frequency below ${r.fMaxMHz.toFixed(0)} MHz or pipeline <code>t_comb</code>.`);
      if (!r.holdPass) msgs.push(`<strong>Hold Violation (${Math.round(r.holdSlack)} ps):</strong> Slowing the clock does NOT fix hold! Insert delay buffers to increase <code>t_comb_min</code>.`);
      box.innerHTML = msgs.join('<br/>');
    }

    // 2-FF CDC Synchronizer SVG
    $('staCdcSvg').innerHTML = `
      <svg viewBox="0 0 560 112" style="width:100%;height:auto;display:block" xmlns="http://www.w3.org/2000/svg">
        <line x1="205" y1="8" x2="205" y2="104" stroke="#fb7185" stroke-width="1.6" stroke-dasharray="5,4"/>
        <text x="115" y="18" fill="#38bdf8" font-family="monospace" font-size="10.5" font-weight="700" text-anchor="middle">Clock Domain A (Launch)</text>
        <text x="382" y="18" fill="#34d399" font-family="monospace" font-size="10.5" font-weight="700" text-anchor="middle">Clock Domain B (2-FF Synchronizer)</text>
        <rect x="65" y="34" width="84" height="54" rx="5" fill="#141b27" stroke="#38bdf8" stroke-width="2"/>
        <text x="107" y="60" fill="#f8fafc" font-family="monospace" font-size="11.5" font-weight="700" text-anchor="middle">FF0</text>
        <text x="107" y="76" fill="#7dd3fc" font-family="monospace" font-size="9.5" text-anchor="middle">CLK_A</text>
        <line x1="149" y1="54" x2="255" y2="54" stroke="#fbbf24" stroke-width="2.4" stroke-dasharray="4,2"/>
        <text x="205" y="47" fill="#fde68a" font-family="monospace" font-size="9.5" text-anchor="middle">ASYNC</text>
        <rect x="255" y="34" width="96" height="54" rx="5" fill="#141b27" stroke="#fbbf24" stroke-width="2"/>
        <text x="303" y="58" fill="#f8fafc" font-family="monospace" font-size="11.5" font-weight="700" text-anchor="middle">FF1 (Meta)</text>
        <text x="303" y="74" fill="#fde68a" font-family="monospace" font-size="9.5" text-anchor="middle">t_res=${Math.round(r.tResPs)}ps</text>
        <line x1="351" y1="54" x2="405" y2="54" stroke="#34d399" stroke-width="2.4"/>
        <rect x="405" y="34" width="96" height="54" rx="5" fill="#141b27" stroke="#34d399" stroke-width="2"/>
        <text x="453" y="58" fill="#f8fafc" font-family="monospace" font-size="11.5" font-weight="700" text-anchor="middle">FF2 (Sync)</text>
        <text x="453" y="74" fill="#6ee7b7" font-family="monospace" font-size="9.5" text-anchor="middle">CLK_B</text>
        <line x1="501" y1="54" x2="545" y2="54" stroke="#34d399" stroke-width="2.4"/>
      </svg>`;
  }

  /* --------------------------------------------------------------------------
     LAB 8: VERILOG / SYSTEMVERILOG RTL EXPLORER & LINTER
     -------------------------------------------------------------------------- */
  function renderVerilog(reloadCode) {
    const p = E.VERILOG_PRESETS[state.rtlPreset];
    $('rtlSpec').innerHTML = `<strong>${escapeHtml(p.name)}:</strong> ${escapeHtml(p.spec)}`;
    if (reloadCode || !$('rtlEditor').value.trim()) {
      $('rtlEditor').value = p.goodCode;
    }
    runRtlLint();
    const sigs = p.waveform.signals.map((s, i) => ({
      name: s.name, bits: s.bits,
      color: ['#38bdf8', '#34d399', '#fbbf24', '#c084fc', '#fb7185'][i % 5],
      isClock: s.name === 'clk'
    }));
    $('rtlWaveSvg').innerHTML = buildWaveformSvg(sigs, { cellW: 48, rowH: 36 });
  }

  function runRtlLint() {
    const res = E.lintVerilog($('rtlEditor').value);
    const badge = $('rtlLintSummary');
    if (res.errors > 0) {
      badge.className = 'tag err';
      badge.textContent = `${res.errors} Error(s), ${res.warnings} Warn`;
    } else if (res.warnings > 0) {
      badge.className = 'tag warn';
      badge.textContent = `0 Errors, ${res.warnings} Warn`;
    } else {
      badge.className = 'tag ok';
      badge.textContent = 'Clean RTL ✓';
    }
    const list = $('rtlLintList');
    if (res.findings.length === 0) {
      list.innerHTML = `<div class="lint-item ok"><strong>✓ Pass:</strong> No blocking-in-sequential bugs, non-blocking-in-comb bugs, inferred latches, or incomplete sensitivity lists found.</div>`;
    } else {
      list.innerHTML = res.findings.map(f =>
        `<div class="lint-item ${f.severity}"><div><strong class="mono">[${f.rule}] Line ${f.line}:</strong> ${escapeHtml(f.message)}</div></div>`
      ).join('');
    }
  }

  /* --------------------------------------------------------------------------
     TUTORIAL MODAL (18 LESSONS, localStorage progress)
     -------------------------------------------------------------------------- */
  function openTut(idx) {
    if (idx !== undefined) state.tutIdx = Math.max(0, Math.min(TUT.length - 1, idx));
    $('tutModal').classList.remove('hidden');
    renderTut();
  }

  function renderTut() {
    const lesson = TUT[state.tutIdx];
    const doneCnt = state.tutDone.size;
    const pct = Math.round((doneCnt / TUT.length) * 100);
    $('tutProgress').textContent = `${state.tutIdx + 1} / ${TUT.length}`;
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${pct}% (${doneCnt}/${TUT.length})`;

    $('tutSidebar').innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === state.tutIdx ? 'active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${l.id}. ${escapeHtml(l.title)}${state.tutDone.has(l.id) ? '<span class="tut-done-dot">●</span>' : ''}</span>
        <span class="tut-nav-badge">${l.level} · ${l.est}</span>
      </button>`).join('');
    $('tutSidebar').querySelectorAll('button.tut-nav-item').forEach(b => {
      b.addEventListener('click', () => { state.tutIdx = Number(b.dataset.ti); renderTut(); });
    });

    const isDone = state.tutDone.has(lesson.id);
    $('tutContent').innerHTML = `
      <div class="row-gap"><span class="tag">${lesson.level}</span><span class="tag purple">${lesson.est}</span></div>
      <h3>${escapeHtml(lesson.title)}</h3>
      ${lesson.body}
      <div class="tut-done-bar">
        <label class="tut-check-lbl"><input type="checkbox" id="tutDoneChk" ${isDone ? 'checked' : ''}/> Mark lesson complete</label>
        <button id="btnTutOpenLab" class="btn btn-run btn-sm">&rarr; ${escapeHtml(lesson.labLabel || 'Open Live Lab')}</button>
      </div>`;
    $('tutDoneChk').addEventListener('change', (e) => {
      if (e.target.checked) state.tutDone.add(lesson.id);
      else state.tutDone.delete(lesson.id);
      saveTutDone();
      renderTut();
    });
    $('btnTutOpenLab').addEventListener('click', () => {
      $('tutModal').classList.add('hidden');
      switchView(lesson.labView);
      toast('Opened ' + lesson.labLabel, 'ok');
    });
    $('btnTutPrev').disabled = state.tutIdx === 0;
    $('btnTutNext').disabled = state.tutIdx === TUT.length - 1;
  }

  /* --------------------------------------------------------------------------
     REFERENCE MODAL (? Ref)
     -------------------------------------------------------------------------- */
  function openRef() {
    $('refModal').classList.remove('hidden');
    renderRef();
    $('refSearch').focus({ preventScroll: true });
  }

  function renderRef() {
    const cats = ['All'].concat(Array.from(new Set(REF.map(r => r.cat))));
    $('refCats').innerHTML = cats.map(c =>
      `<button class="btn btn-xs ${state.refCat === c ? 'btn-accent' : 'btn-ghost'}" data-rc="${escapeHtml(c)}">${escapeHtml(c)}</button>`
    ).join('');
    $('refCats').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { state.refCat = b.dataset.rc; renderRef(); });
    });
    const q = ($('refSearch').value || '').toLowerCase().trim();
    const list = REF.filter(r => {
      if (state.refCat !== 'All' && r.cat !== state.refCat) return false;
      if (!q) return true;
      return (r.title + ' ' + r.cat + ' ' + r.code + ' ' + r.notes).toLowerCase().includes(q);
    });
    $('refBody').innerHTML = list.map(r => `
      <div>
        <div class="ref-section-title">${escapeHtml(r.cat)} — ${escapeHtml(r.title)}</div>
        <pre class="code-block">${escapeHtml(r.code)}</pre>
        <p class="small muted" style="margin:4px 0 0">${escapeHtml(r.notes)}</p>
      </div>`).join('') || '<p class="muted">No matching reference entries.</p>';
  }

  /* --------------------------------------------------------------------------
     COMMAND PALETTE (Ctrl+K)
     -------------------------------------------------------------------------- */
  function buildPaletteCatalog() {
    const items = [];
    document.querySelectorAll('.nav-item').forEach(btn => {
      items.push({ cat: 'Lab', title: btn.querySelector('.nav-label').textContent, action: () => switchView(btn.dataset.view) });
    });
    TUT.forEach((l, i) => items.push({ cat: 'Tutorial', title: l.title, action: () => openTut(i) }));
    REF.forEach(r => items.push({ cat: 'Ref', title: r.title, action: () => { $('refSearch').value = r.title; state.refCat = 'All'; openRef(); } }));
    return items;
  }

  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    state.palIdx = 0;
    renderPalette();
    $('palInput').focus({ preventScroll: true });
  }

  function renderPalette() {
    const q = ($('palInput').value || '').toLowerCase().trim();
    const catalog = buildPaletteCatalog();
    state.palItems = catalog.filter(it => !q || (it.title + ' ' + it.cat).toLowerCase().includes(q)).slice(0, 20);
    if (state.palIdx >= state.palItems.length) state.palIdx = 0;
    $('palList').innerHTML = state.palItems.map((it, i) => `
      <button class="pal-item ${i === state.palIdx ? 'active' : ''}" data-pi="${i}">
        <span>${escapeHtml(it.title)}</span><span class="pal-cat">${it.cat}</span>
      </button>`).join('') || '<div class="muted small" style="padding:12px">No matches found.</div>';
    $('palList').querySelectorAll('button.pal-item').forEach(b => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.pi);
        $('palModal').classList.add('hidden');
        state.palItems[idx].action();
      });
    });
  }

  /* --------------------------------------------------------------------------
     EVENT WIRING & INITIALIZATION
     -------------------------------------------------------------------------- */
  function init() {
    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnTutorial').addEventListener('click', () => openTut());
    $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
    $('btnTutPrev').addEventListener('click', () => { if (state.tutIdx > 0) { state.tutIdx--; renderTut(); } });
    $('btnTutNext').addEventListener('click', () => { if (state.tutIdx < TUT.length - 1) { state.tutIdx++; renderTut(); } });
    $('btnResetTut').addEventListener('click', () => { state.tutDone.clear(); saveTutDone(); renderTut(); toast('Tutorial progress reset', 'warn'); });

    $('btnRef').addEventListener('click', openRef);
    $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
    $('refSearch').addEventListener('input', renderRef);

    $('btnPalette').addEventListener('click', openPalette);
    $('palInput').addEventListener('input', () => { state.palIdx = 0; renderPalette(); });
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); state.palIdx = (state.palIdx + 1) % Math.max(1, state.palItems.length); renderPalette(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); state.palIdx = (state.palIdx - 1 + Math.max(1, state.palItems.length)) % Math.max(1, state.palItems.length); renderPalette(); }
      else if (e.key === 'Enter' && state.palItems[state.palIdx]) { e.preventDefault(); $('palModal').classList.add('hidden'); state.palItems[state.palIdx].action(); }
    });

    // Backdrop close
    ['tutModal', 'refModal', 'palModal'].forEach(id => {
      $(id).addEventListener('click', (e) => { if (e.target.id === id) $(id).classList.add('hidden'); });
    });

    // Lab 1 events
    $('ffType').addEventListener('change', e => { state.ffType = e.target.value; renderFF(); });
    $('ffEdge').addEventListener('change', e => { state.ffEdge = e.target.value; renderFF(); });
    $('ffInitQ').addEventListener('change', e => { state.ffInitQ = Number(e.target.value); renderFF(); });

    // Lab 2 events
    $('cntMode').addEventListener('change', e => { state.cnt = E.createCounterState(e.target.value); state.cnt.direction = $('cntDir').value; state.cntLastStep = null; renderCounterLab(); });
    $('cntDir').addEventListener('change', e => { state.cnt.direction = e.target.value; });
    $('cntTpd').addEventListener('change', renderCounterLab);
    $('btnCntStep').addEventListener('click', () => {
      state.cntLastStep = E.stepCounter(state.cnt, Number($('cntTpd').value));
      state.cnt = state.cntLastStep;
      renderCounterLab();
    });
    $('btnCntRun').addEventListener('click', () => {
      if (state.cntTimer) {
        clearInterval(state.cntTimer);
        state.cntTimer = null;
        $('btnCntRun').textContent = '⏵ Auto-Run';
      } else {
        $('btnCntRun').textContent = '⏸ Pause';
        state.cntTimer = setInterval(() => {
          state.cntLastStep = E.stepCounter(state.cnt, Number($('cntTpd').value));
          state.cnt = state.cntLastStep;
          renderCounterLab();
        }, 650);
      }
    });
    $('btnCntReset').addEventListener('click', () => {
      if (state.cntTimer) { clearInterval(state.cntTimer); state.cntTimer = null; $('btnCntRun').textContent = '⏵ Auto-Run'; }
      state.cnt = E.createCounterState($('cntMode').value);
      state.cnt.direction = $('cntDir').value;
      state.cntLastStep = null;
      renderCounterLab();
    });
    $('srSerialIn').addEventListener('click', () => { state.srSerialIn = state.srSerialIn ? 0 : 1; renderCounterLab(); });
    $('btnSrStep').addEventListener('click', () => {
      const m = $('srMode').value;
      const res = E.stepShiftRegister(state.srBits, m, state.srSerialIn, state.srParallel);
      state.srBits = res.bits;
      state.srLastAction = res.action;
      renderCounterLab();
    });
    $('btnSrReset').addEventListener('click', () => { state.srBits = [0, 0, 0, 0]; state.srLastAction = 'Cleared'; renderCounterLab(); });

    // Lab 3 events
    $('fsmStream').value = E.FSM_PRESETS.seq1011.defaultStream;
    $('fsmPreset').addEventListener('change', e => {
      state.fsmPreset = e.target.value;
      $('fsmStream').value = E.FSM_PRESETS[state.fsmPreset].defaultStream;
      state.fsmStepIdx = 0;
      renderFSM();
    });
    $('fsmStream').addEventListener('input', () => { state.fsmStepIdx = 0; renderFSM(); });
    $('btnFsmStep').addEventListener('click', () => {
      const max = (state.fsmRunData ? state.fsmRunData.trace.length : 0);
      if (state.fsmStepIdx < max) state.fsmStepIdx++;
      renderFSM();
    });
    $('btnFsmRun').addEventListener('click', () => { state.fsmStepIdx = (state.fsmRunData ? state.fsmRunData.trace.length : 0); renderFSM(); });
    $('btnFsmReset').addEventListener('click', () => { state.fsmStepIdx = 0; renderFSM(); });

    // Lab 4 events
    $('kmapPreset').addEventListener('change', e => {
      const p = e.target.value;
      state.kmapCells = Array(16).fill(0);
      if (p === 'demo') [0,1,4,5,8,9,12,13].forEach(m => state.kmapCells[m] = 1);
      else if (p === 'bprime') [0,1,2,3,8,9,10,11].forEach(m => state.kmapCells[m] = 1);
      else if (p === 'corners') [0,2,8,10].forEach(m => state.kmapCells[m] = 1);
      else if (p === 'dontcare') { [5,6,7,8,9].forEach(m => state.kmapCells[m] = 1); [10,11,12,13,14,15].forEach(m => state.kmapCells[m] = 'X'); }
      else if (p === 'cyclic') [0,1,5,7,15,14,10,8].forEach(m => state.kmapCells[m] = 1);
      else if (p === 'checker') { for (let m = 0; m < 16; m++) if (((m >> 3) ^ (m >> 2) ^ (m >> 1) ^ m) & 1) state.kmapCells[m] = 1; }
      renderKMap();
    });
    $('btnKmapToggleVars').addEventListener('click', () => { state.kmapSwapOrder = !state.kmapSwapOrder; renderKMap(); });
    $('btnKmapFill1').addEventListener('click', () => { state.kmapCells = Array(16).fill(1); renderKMap(); });
    $('btnKmapClear').addEventListener('click', () => { state.kmapCells = Array(16).fill(0); renderKMap(); });

    // Lab 5 events
    document.querySelectorAll('#comboTabs .subtab-btn').forEach(b => {
      b.addEventListener('click', () => { state.comboBlock = b.dataset.block; renderCombo(); });
    });

    // Lab 6 events
    $('segValue').addEventListener('input', e => { state.segVal = Number(e.target.value); renderArith(); });
    $('segPolarity').addEventListener('change', e => { state.segCA = e.target.value === 'ca'; renderArith(); });
    ['addA', 'addB', 'addCin', 'addGatePs'].forEach(id => $(id).addEventListener('input', renderArith));

    // Lab 7 events
    ['staClkQ', 'staComb', 'staCombMin', 'staSetup', 'staHold', 'staSkew', 'staPeriod', 'staDataMhz', 'staTau']
      .forEach(id => $(id).addEventListener('input', renderTiming));

    // Lab 8 events
    $('rtlPreset').addEventListener('change', e => { state.rtlPreset = e.target.value; renderVerilog(true); });
    $('btnRtlGood').addEventListener('click', () => { $('rtlEditor').value = E.VERILOG_PRESETS[state.rtlPreset].goodCode; runRtlLint(); toast('Loaded clean synthesizable RTL', 'ok'); });
    $('btnRtlBuggy').addEventListener('click', () => { $('rtlEditor').value = E.VERILOG_PRESETS[state.rtlPreset].buggyCode; runRtlLint(); toast('Injected buggy RTL — inspect linter!', 'warn'); });
    $('btnRtlLint').addEventListener('click', () => { runRtlLint(); toast('RTL lint scan complete', 'ok'); });
    $('rtlEditor').addEventListener('input', runRtlLint);

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      const inField = tag === 'input' || tag === 'textarea' || tag === 'select';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
      if (e.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach(id => $(id).classList.add('hidden'));
        return;
      }
      if (inField) return;
      if (e.key === '?') { e.preventDefault(); openRef(); return; }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= VIEWS.length) { switchView(VIEWS[num - 1]); }
    });

    // Initial render
    renderFF();
    renderCounterLab();
    renderFSM();
    renderKMap();
    renderCombo();
    renderArith();
    renderTiming();
    renderVerilog(true);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
