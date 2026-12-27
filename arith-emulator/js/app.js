/* ============================================================================
   Computer Arithmetic, ECC & OoO Studio — UI Controller & SVG Renderers
   Zero external dependencies · 100% offline file:// & GitHub Pages ready
   ============================================================================ */
(function () {
  "use strict";

  const E = window.ArithEngines;
  const REF = window.ARITH_REFERENCE || [];
  const TUT = window.ARITH_TUTORIAL || [];
  const STORAGE_KEY = "arith_studio_tut_done_v1";

  const LABS = [
    { id: "booth",    key: "1", label: "Booth's Signed Multiplier" },
    { id: "div",      key: "2", label: "Restoring vs Non-Restoring Division" },
    { id: "csa",      key: "3", label: "CSA, CLA & Wallace Tree" },
    { id: "crc",      key: "4", label: "CRC Polynomial Division & Flip Tester" },
    { id: "hamming",  key: "5", label: "Hamming (7,4) & SECDED (8,4)" },
    { id: "tomasulo", key: "6", label: "Tomasulo OoO Execution (RAT/RS/ROB/CDB)" },
    { id: "fixed",    key: "7", label: "Fixed-Point (Q8.8/Q16.16) & AI Floats" },
    { id: "branch",   key: "8", label: "BTB & Tournament Branch Predictor" }
  ];

  const state = {
    view: "booth",
    boothData: null,
    boothStep: 0,
    boothTimer: null,
    divMode: "restoring",
    divDataRest: null,
    divDataNR: null,
    divStep: 0,
    divTimer: null,
    crcTab: "tx",
    crcFlips: new Set(),
    crcTxData: null,
    hamSecded: true,
    hamFlips: new Set(),
    tomData: null,
    tomCycle: 0,
    tomTimer: null,
    fxMode: "saturate",
    tutIndex: 0,
    tutDone: loadTutDone(),
    palIndex: 0
  };

  function $(id) { return document.getElementById(id); }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function toast(msg, kind) {
    const wrap = $("toastWrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast " + (kind || "ok");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () { el.remove(); }, 2600);
  }

  function loadTutDone() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) { return []; }
  }

  function saveTutDone() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tutDone)); } catch (_) { /* ignore */ }
  }

  function stopTimers() {
    if (state.boothTimer) { clearInterval(state.boothTimer); state.boothTimer = null; $("boothPlay").innerHTML = "&#9654; Play"; }
    if (state.divTimer) { clearInterval(state.divTimer); state.divTimer = null; $("divPlay").innerHTML = "&#9654; Play"; }
    if (state.tomTimer) { clearInterval(state.tomTimer); state.tomTimer = null; $("tomPlay").innerHTML = "&#9654; Play"; }
  }

  function switchView(viewId) {
    if (!LABS.some(function (l) { return l.id === viewId; })) return;
    stopTimers();
    state.view = viewId;
    document.querySelectorAll(".view").forEach(function (v) { v.classList.toggle("active", v.id === "view-" + viewId); });
    document.querySelectorAll(".nav-item").forEach(function (b) { b.classList.toggle("active", b.dataset.view === viewId); });
    if (viewId === "booth") renderBooth();
    if (viewId === "div") renderDiv();
    if (viewId === "csa") { renderCsaDelays(); renderGpTable(); renderWallace(); }
    if (viewId === "crc") renderCrc();
    if (viewId === "hamming") renderHamming();
    if (viewId === "tomasulo") renderTomasulo();
    if (viewId === "fixed") { renderFixed(); renderFloatCompare(); }
    if (viewId === "branch") renderBranch();
  }

  /* ── LAB 1: Booth's Signed Multiplication ────────────────────────────────── */

  function computeBooth(resetStep) {
    const bits = Number($("boothBits").value) || 4;
    const m = Number($("boothM").value);
    const q = Number($("boothQ").value);
    state.boothData = E.boothTrace(m, q, bits);
    if (resetStep) state.boothStep = 0;
    else state.boothStep = Math.min(state.boothStep, state.boothData.steps.length - 1);
    renderBooth();
  }

  function renderBooth() {
    const d = state.boothData;
    if (!d) { computeBooth(true); return; }
    const s = d.steps[state.boothStep] || d.steps[0];
    $("boothVerifyTag").textContent = d.verified ? ("EXACT: " + d.m + "×" + d.q + " = " + d.actualProduct) : "MISMATCH";
    $("boothVerifyTag").className = "tag " + (d.verified ? "ok" : "err");
    $("boothKpiProd").textContent = d.actualProduct;
    $("boothKpiProdBin").textContent = d.productBin;
    $("boothKpiM").textContent = d.mExtBin;
    $("boothKpiNegM").textContent = "-M = " + d.negMBin;
    $("boothKpiOps").textContent = d.addCount + "A / " + d.subCount + "S";
    $("boothKpiNop").textContent = d.nopCount + " NOP shifts";
    $("boothKpiStep").textContent = s.cycle + " / " + d.bits;
    $("boothKpiPhase").textContent = s.phase;
    $("boothActionBanner").textContent = s.action;

    // SVG register box [A | Q | Q-1]
    const n = d.bits;
    const aW = d.aWidth;
    const cellW = Math.min(34, Math.floor(680 / (aW + n + 1)));
    const totalW = (aW + n + 1) * cellW + 40;
    const startX = Math.max(24, Math.floor((820 - totalW) / 2));
    let svg = "";
    function drawGroup(bitsStr, x, label, color, highlightLast) {
      svg += `<text x="${x + (bitsStr.length * cellW) / 2}" y="22" fill="${color}" font-family="monospace" font-size="11.5" font-weight="700" text-anchor="middle">${escHtml(label)}</text>`;
      for (let i = 0; i < bitsStr.length; i++) {
        const bx = x + i * cellW;
        const isHi = highlightLast && i === bitsStr.length - 1 && s.cycle > 0;
        svg += `<rect x="${bx + 1}" y="30" width="${cellW - 2}" height="38" rx="4" fill="${isHi ? "rgba(251,191,36,0.2)" : "#0f172a"}" stroke="${isHi ? "#fbbf24" : color}" stroke-width="${isHi ? 2 : 1.2}"/>`;
        svg += `<text x="${bx + cellW / 2}" y="54" fill="#f8fafc" font-family="monospace" font-size="14" font-weight="700" text-anchor="middle">${bitsStr[i]}</text>`;
      }
      return x + bitsStr.length * cellW;
    }
    let cx = drawGroup(s.aAfter, startX, "A (" + aW + "b accum)", "#38bdf8", false);
    cx += 18;
    cx = drawGroup(s.qAfter, cx, "Q (" + n + "b mult)", "#34d399", true);
    cx += 18;
    drawGroup(String(s.qm1After), cx, "Q-1", "#fbbf24", true);
    svg += `<text x="410" y="94" fill="#94a3b8" font-family="monospace" font-size="11.5" text-anchor="middle">Cycle ${s.cycle}: pair (Q0,Q-1) = ${escHtml(s.pair)} · ${escHtml(s.action)} · A(dec) = ${s.aDec}</text>`;
    $("boothSvg").innerHTML = svg;

    $("boothTraceBody").innerHTML = d.steps.map(function (st, idx) {
      const cls = idx === state.boothStep ? "clickable row-active" : "clickable";
      const badgeCls = st.opType === "add" ? "ok" : (st.opType === "sub" ? "warn" : "");
      return `<tr class="${cls}" data-booth-step="${idx}">
        <td>${escHtml(st.phase)}</td>
        <td><span class="tag ${badgeCls}">${escHtml(st.pair)}</span></td>
        <td>${escHtml(st.action)}</td>
        <td>${escHtml(st.aAfterOp)}</td>
        <td>${escHtml(st.aAfter)}</td>
        <td>${escHtml(st.qAfter)}</td>
        <td>${st.qm1After}</td>
      </tr>`;
    }).join("");
  }

  /* ── LAB 2: Restoring vs Non-Restoring Division ──────────────────────────── */

  function computeDiv(resetStep) {
    const bits = Number($("divBits").value) || 4;
    const dvd = Number($("divDividend").value);
    const dvs = Math.max(1, Number($("divDivisor").value) || 1);
    state.divDataRest = E.divisionTrace(dvd, dvs, bits, "restoring");
    state.divDataNR = E.divisionTrace(dvd, dvs, bits, "non-restoring");
    const active = state.divMode === "non-restoring" ? state.divDataNR : state.divDataRest;
    if (resetStep) state.divStep = 0;
    else state.divStep = Math.min(state.divStep, active.steps.length - 1);
    renderDiv();
  }

  function renderDiv() {
    if (!state.divDataRest) { computeDiv(true); return; }
    const r = state.divDataRest;
    const nr = state.divDataNR;
    const active = state.divMode === "non-restoring" ? nr : r;
    const st = active.steps[state.divStep] || active.steps[0];

    $("divModeRest").classList.toggle("active", state.divMode === "restoring");
    $("divModeNonRest").classList.toggle("active", state.divMode === "non-restoring");
    $("divTableTitle").textContent = (state.divMode === "non-restoring" ? "Non-Restoring" : "Restoring") + " Division Trace (" + active.dividend + " ÷ " + active.divisor + ")";
    $("divVerifyTag").textContent = active.verified ? (active.divisor + "×" + active.quotient + "+" + active.remainder + " = " + active.dividend) : "ERROR";
    $("divVerifyTag").className = "tag " + (active.verified ? "ok" : "err");

    $("divKpiQ").textContent = active.quotient;
    $("divKpiQBin").textContent = active.quotientBin;
    $("divKpiR").textContent = active.remainder;
    $("divKpiRBin").textContent = active.remainderBin;
    $("divKpiRestOps").textContent = (r.subCount + r.restoreCount);
    $("divKpiRestSub").textContent = r.subCount + " sub + " + r.restoreCount + " restore";
    $("divKpiNROps").textContent = (nr.subCount + nr.addCount);
    $("divKpiNRSub").textContent = nr.subCount + " sub + " + nr.addCount + " add" + (nr.finalCorrection ? " (incl. FIX)" : "");
    $("divStepInfo").textContent = "Step " + state.divStep + " / " + (active.steps.length - 1);
    $("divActiveAction").textContent = st.op;

    $("divTraceBody").innerHTML = active.steps.map(function (row, idx) {
      const cls = [
        "clickable",
        idx === state.divStep ? "row-active" : "",
        row.restored ? "row-restore" : ""
      ].join(" ").trim();
      return `<tr class="${cls}" data-div-step="${idx}">
        <td>${escHtml(row.phase)}</td>
        <td>${escHtml(row.aShifted)}</td>
        <td>${escHtml(row.op)}</td>
        <td>${escHtml(row.aAfterOp)}</td>
        <td><strong>${escHtml(row.qBit)}</strong></td>
        <td>${escHtml(row.aAfter)}</td>
        <td>${escHtml(row.qAfter)}</td>
      </tr>`;
    }).join("");
  }

  /* ── LAB 3: CSA, CLA & Wallace Tree ──────────────────────────────────────── */

  function renderCsaDelays() {
    const bits = Number($("csaBits").value) || 16;
    $("csaBitsLbl").textContent = bits;
    const a = E.adderAnalysis(bits);
    const rows = [
      { label: "Ripple-Carry", val: a.rcaDelay, cls: "err" },
      { label: "Kogge-Stone", val: a.ksDelay, cls: "" },
      { label: "4-bit Hier CLA", val: a.claDelay, cls: "ok" },
      { label: "Wallace (CSA+CLA)", val: a.wallaceTotalDelay, cls: "warn" },
      { label: "Array Mult (n²)", val: a.rippleArrayMultDelay, cls: "err" }
    ];
    const maxLog = Math.log10(Math.max(10, a.rippleArrayMultDelay));
    $("csaDelayBars").innerHTML = rows.map(function (r) {
      const pct = Math.max(4, Math.min(100, (Math.log10(Math.max(2, r.val)) / maxLog) * 100));
      return `<div class="bar-row">
        <span class="bar-label">${escHtml(r.label)}</span>
        <div class="bar-track"><div class="bar-fill ${r.cls}" style="width:${pct.toFixed(1)}%"></div></div>
        <span class="bar-val">${r.val} &Delta;</span>
      </div>`;
    }).join("") + `<div class="muted small mt-8">Log-scaled horizontal bars for ${bits}-bit operands (CLA levels = ${a.claLevels}).</div>`;

    $("csaKpiCla").textContent = a.speedupClaOverRca + "×";
    $("csaKpiWall").textContent = a.speedupWallaceOverArray + "×";
    $("csaKpiStages").textContent = a.csaStages;
  }

  function renderGpTable() {
    const a = Math.max(0, Math.min(255, Number($("gpA").value) || 0));
    const b = Math.max(0, Math.min(255, Number($("gpB").value) || 0));
    const res = E.computeGP(a, b, 8);
    $("gpTableBody").innerHTML = res.rows.slice().reverse().map(function (r) {
      return `<tr>
        <td>${r.bit}</td><td>${r.a}</td><td>${r.b}</td>
        <td class="${r.g ? "text-ok" : "muted"}"><strong>${r.g}</strong></td>
        <td class="${r.p ? "text-accent" : "muted"}"><strong>${r.p}</strong></td>
        <td>${r.cIn}</td><td><strong>${r.sum}</strong></td><td>${r.cOut}</td>
      </tr>`;
    }).join("");
    $("gpSummary").textContent = a + " + " + b + " = " + res.sum + " (Cout=" + res.carryOut + ")";
  }

  function renderWallace() {
    const raw = $("wallaceOps").value.split(/[\s,;]+/).filter(Boolean).map(Number).filter(function (n) { return Number.isFinite(n) && n >= 0; });
    const ops = raw.length >= 2 ? raw.slice(0, 12).map(Math.trunc) : [13, 27, 45, 19, 31, 8, 52, 17];
    const res = E.wallaceReduceOperands(ops, 8);
    $("wallaceVerifyTag").textContent = res.verified ? ("SUM EXACT = " + res.exactSum) : "MISMATCH";
    $("wallaceVerifyTag").className = "tag " + (res.verified ? "ok" : "err");

    const L = res.layers.length;
    const colW = Math.floor(830 / Math.max(1, L));
    let svg = "";
    res.layers.forEach(function (lay, idx) {
      const x = 25 + idx * colW;
      const boxW = Math.max(88, colW - 22);
      const maxH = 155;
      const barH = Math.max(20, Math.round((lay.rowCount / ops.length) * maxH));
      const y = 195 - barH;
      const color = idx === 0 ? "#818cf8" : (idx === L - 1 ? "#34d399" : "#38bdf8");
      svg += `<rect x="${x}" y="${y}" width="${boxW}" height="${barH}" rx="6" fill="rgba(15,23,42,0.9)" stroke="${color}" stroke-width="1.6"/>`;
      // Draw mini dot matrix showing column bit counts
      const cols = Math.min(lay.colCounts.length, 10);
      const dotGapX = (boxW - 16) / Math.max(1, cols);
      for (let c = 0; c < cols; c++) {
        const cnt = lay.colCounts[lay.colCounts.length - 1 - c] || 0;
        const dots = Math.min(cnt, 7);
        for (let d = 0; d < dots; d++) {
          svg += `<circle cx="${x + 10 + c * dotGapX}" cy="${186 - d * 14}" r="3.1" fill="${color}" opacity="0.9"/>`;
        }
      }
      svg += `<text x="${x + boxW / 2}" y="28" fill="#e2e8f0" font-family="monospace" font-size="11" font-weight="700" text-anchor="middle">${escHtml(idx === 0 ? "INPUT" : "CSA " + idx)}</text>`;
      svg += `<text x="${x + boxW / 2}" y="216" fill="${color}" font-family="monospace" font-size="11.5" font-weight="700" text-anchor="middle">${lay.rowCount} rows</text>`;
      svg += `<text x="${x + boxW / 2}" y="232" fill="#94a3b8" font-family="monospace" font-size="10" text-anchor="middle">${idx === 0 ? (ops.length + " operands") : (lay.csaGroups + "×(3:2)+" + lay.passthrough)}</text>`;
      if (idx < L - 1) {
        const ax = x + boxW + 2;
        const bx = x + colW - 3;
        svg += `<line x1="${ax}" y1="120" x2="${bx}" y2="120" stroke="#475569" stroke-width="1.6"/>`;
        svg += `<polygon points="${bx},120 ${bx - 6},116 ${bx - 6},124" fill="#38bdf8"/>`;
      }
    });
    $("wallaceSvg").innerHTML = svg;
    $("wallaceFooter").textContent = "Final 2 rows: S = " + res.finalRowA + " (" + res.finalRowABin + ")  +  C = " + res.finalRowB + " (" + res.finalRowBBin + ")  =  " + res.exactSum;
  }

  /* ── LAB 4: CRC Polynomial Division & Flip Tester ────────────────────────── */

  function renderCrc() {
    const presetId = $("crcPreset").value;
    const rawData = $("crcData").value.replace(/[^01]/g, "") || (E.CRC_PRESETS[presetId] || E.CRC_PRESETS.crc8).defaultData;
    const tx = E.crcCompute(rawData, presetId);
    state.crcTxData = tx;
    const flipArr = Array.from(state.crcFlips).filter(function (i) { return i < tx.frameBits.length; }).sort(function (a, b) { return a - b; });
    state.crcFlips = new Set(flipArr);
    const flipped = E.flipBitPositions(tx.frameBits, flipArr);
    const rx = E.crcVerify(flipped.bits, presetId);

    $("crcEqTag").textContent = tx.preset.equation;
    $("crcNote").textContent = tx.preset.note;
    $("crcKpiTxHex").textContent = tx.remainderHex;
    $("crcKpiTxBits").textContent = tx.remainderBits;
    $("crcKpiRxHex").textContent = rx.remainderHex;
    $("crcKpiRxHex").className = "kpi-value " + (rx.valid ? "ok" : "err");
    $("crcKpiStatus").textContent = rx.valid ? (flipArr.length ? "UNDETECTED ERROR!" : "VALID FRAME") : "ERROR DETECTED!";
    $("crcKpiFlips").textContent = flipArr.length;
    $("crcKpiFlipPos").textContent = flipArr.length ? ("pos " + flipArr.join(", ")) : "none";
    $("crcKpiLen").textContent = tx.frameBits.length + " b";

    const badge = $("crcRxBadge");
    if (rx.valid && flipArr.length === 0) {
      badge.className = "tag ok"; badge.textContent = "INTACT: REMAINDER = 0";
    } else if (!rx.valid) {
      badge.className = "tag err"; badge.textContent = "CORRUPT CAUGHT: REM " + rx.remainderHex;
    } else {
      badge.className = "tag warn"; badge.textContent = "COLLISION (E div by G)";
    }

    const dataLen = tx.dataBits.length;
    $("crcFrameBits").innerHTML = flipped.bits.split("").map(function (bit, idx) {
      const cls = ["bit-btn", idx >= dataLen ? "is-rem" : "", state.crcFlips.has(idx) ? "is-flipped" : ""].join(" ").trim();
      return `<button type="button" class="${cls}" data-crc-pos="${idx}" title="Bit ${idx} (${idx < dataLen ? "data" : "CRC"})">${bit}</button>`;
    }).join("");

    $("crcTabTx").classList.toggle("active", state.crcTab === "tx");
    $("crcTabRx").classList.toggle("active", state.crcTab === "rx");
    const steps = state.crcTab === "rx" ? rx.steps : tx.steps;
    $("crcTraceBody").innerHTML = steps.map(function (st) {
      return `<tr class="${st.triggered ? "" : "muted"}">
        <td>${st.pos}</td>
        <td>${st.triggered ? '<span class="tag warn">XOR</span>' : "0"}</td>
        <td>${escHtml(st.window)}</td>
        <td>${escHtml(st.poly)}</td>
        <td>${escHtml(st.xorOut)}</td>
      </tr>`;
    }).join("");
  }

  /* ── LAB 5: Hamming (7,4) & SECDED (8,4) ─────────────────────────────────── */

  function renderHamming() {
    const raw = ($("hamData").value || "1011").replace(/[^01]/g, "").slice(0, 4).padEnd(4, "0");
    const enc = E.hammingEncode(raw);
    const rxArr = enc.bits8.slice();
    state.hamFlips.forEach(function (pos) { if (pos >= 0 && pos < 8) rxArr[pos] ^= 1; });
    if (!state.hamSecded) {
      state.hamFlips.delete(0);
      rxArr[0] = enc.bits8[0];
    }
    const dec = E.hammingDecode(rxArr, state.hamSecded);

    $("hamModeSecded").classList.toggle("active", state.hamSecded);
    $("hamModePlain").classList.toggle("active", !state.hamSecded);
    $("hamCodeSummary").textContent = state.hamSecded ? ("Codeword (8b): " + enc.code8) : ("Codeword (7b): " + enc.code7);
    $("hamKpiSyn").textContent = dec.syndromeBin;
    $("hamKpiSynDec").textContent = "Index " + dec.syndrome + " (" + (E.HAMMING_LABELS[dec.syndrome] || "-") + ")";
    $("hamKpiPar").textContent = state.hamSecded ? String(dec.overallParity) : "N/A";
    $("hamKpiParSub").textContent = state.hamSecded ? (dec.overallParity === 0 ? "even parity OK" : "odd parity flagged") : "plain (7,4) mode";
    $("hamKpiRec").textContent = dec.recoveredData;
    $("hamKpiRec").className = "kpi-value " + (dec.recoveredData === enc.dataBits ? "ok" : "err");
    $("hamKpiOrig").textContent = "Original: " + enc.dataBits;
    const flipsSorted = Array.from(state.hamFlips).sort(function (a, b) { return a - b; });
    $("hamKpiFlips").textContent = flipsSorted.length;
    $("hamKpiFlipPos").textContent = flipsSorted.length ? flipsSorted.map(function (p) { return E.HAMMING_LABELS[p]; }).join(", ") : "none";

    const tag = $("hamStatusTag");
    const msg = $("hamMessage");
    if (dec.status === "NO_ERROR") {
      tag.className = "tag ok"; tag.textContent = "NO ERROR"; msg.className = "callout ok mt-12";
    } else if (dec.status === "SINGLE_CORRECTED" || dec.status === "OVERALL_PARITY_ERROR") {
      tag.className = dec.recoveredData === enc.dataBits ? "tag warn" : "tag err";
      tag.textContent = dec.recoveredData === enc.dataBits ? "AUTO-CORRECTED" : "ALIASED (WRONG FIX!)";
      msg.className = dec.recoveredData === enc.dataBits ? "callout warn mt-12" : "callout err mt-12";
    } else {
      tag.className = "tag err"; tag.textContent = "DOUBLE ERROR (DED)"; msg.className = "callout err mt-12";
    }
    msg.innerHTML = "<strong>Decoder Verdict:</strong> " + escHtml(dec.message);

    // Clickable 8-bit SVG
    let svg = "";
    const startIdx = state.hamSecded ? 0 : 1;
    const count = 8 - startIdx;
    const boxW = 82;
    const gap = 14;
    const totalW = count * boxW + (count - 1) * gap;
    const x0 = Math.floor((840 - totalW) / 2);

    for (let i = startIdx; i < 8; i++) {
      const k = i - startIdx;
      const x = x0 + k * (boxW + gap);
      const role = E.HAMMING_ROLES[i];
      const isFlipped = state.hamFlips.has(i);
      const isCorrected = dec.correctedPos === i;
      const stroke = isFlipped ? "#fb7185" : (role === "data" ? "#34d399" : (role === "overall" ? "#c084fc" : "#38bdf8"));
      const fill = isFlipped ? "rgba(251,113,133,0.2)" : (isCorrected ? "rgba(251,191,36,0.16)" : "#0f172a");
      const cov = i === 0 ? "all" : ((i & 1 ? "p1 " : "") + (i & 2 ? "p2 " : "") + (i & 4 ? "p4" : "")).trim();
      svg += `<g class="ham-node" data-ham-pos="${i}">
        <rect x="${x}" y="26" width="${boxW}" height="92" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${isFlipped || isCorrected ? 2.4 : 1.5}"/>
        <text x="${x + boxW / 2}" y="46" fill="${stroke}" font-family="monospace" font-size="11.5" font-weight="700" text-anchor="middle">${E.HAMMING_LABELS[i]} [${i}]</text>
        <text x="${x + boxW / 2}" y="86" fill="#f8fafc" font-family="monospace" font-size="30" font-weight="800" text-anchor="middle">${rxArr[i]}</text>
        <text x="${x + boxW / 2}" y="109" fill="#94a3b8" font-family="monospace" font-size="9.5" text-anchor="middle">${isFlipped ? "FLIPPED" : escHtml(cov)}</text>
      </g>`;
      if (isCorrected) {
        svg += `<text x="${x + boxW / 2}" y="140" fill="#fbbf24" font-family="monospace" font-size="10" font-weight="700" text-anchor="middle">SYNDROME</text>`;
      }
    }
    svg += `<text x="420" y="158" fill="#94a3b8" font-family="monospace" font-size="10.5" text-anchor="middle">Click any bit tile above to toggle a transmission bit flip</text>`;
    $("hamSvg").innerHTML = svg;
  }

  /* ── LAB 6: Tomasulo OoO Execution Simulator ─────────────────────────────── */

  function loadTomasulo(presetId) {
    stopTimers();
    state.tomData = E.tomasuloSimulate(presetId || $("tomPreset").value);
    state.tomCycle = 0;
    renderTomasulo();
  }

  function renderTomasulo() {
    if (!state.tomData) { loadTomasulo("classic"); return; }
    const d = state.tomData;
    const snap = d.snapshots[state.tomCycle] || d.snapshots[0];
    $("tomPresetTitle").textContent = d.preset.name;
    $("tomPresetDesc").textContent = d.preset.desc;
    $("tomVerifyTag").textContent = d.verified ? "IN-ORDER COMMIT VERIFIED" : "CHECK";
    $("tomVerifyTag").className = "tag " + (d.verified ? "ok" : "err");
    $("tomCycleBadge").textContent = "Cycle " + snap.cycle + " / " + d.totalCycles;
    $("tomHazardsBadge").textContent = "RAW: " + d.rawCount + " · WAR: " + d.warCount + " · WAW: " + d.wawCount;

    const cdbEl = $("tomCdbBanner");
    if (snap.cdb) {
      cdbEl.className = "callout ok mt-12";
      cdbEl.innerHTML = `<strong>CDB Broadcast:</strong> <code>${escHtml(snap.cdb.robId)} = ${snap.cdb.value}</code> from <code>${escHtml(snap.cdb.rsName)}</code> (${escHtml(snap.cdb.text)})`;
    } else {
      cdbEl.className = "callout mt-12";
      cdbEl.innerHTML = `<strong>CDB Idle</strong> — ${escHtml(snap.events[0] || "Stepping...")}`;
    }

    // Pipeline Gantt SVG
    const insts = snap.instructions;
    const maxC = Math.max(8, d.totalCycles);
    const labelW = 195;
    const chartW = 860 - labelW - 14;
    const colW = chartW / maxC;
    const rowH = Math.min(28, Math.floor(136 / Math.max(1, insts.length)));
    let svg = `<rect x="0" y="0" width="880" height="180" fill="#070a0f"/>`;
    for (let c = 1; c <= maxC; c++) {
      const gx = labelW + (c - 1) * colW;
      if (c === snap.cycle) svg += `<rect x="${gx}" y="22" width="${colW}" height="${insts.length * rowH + 6}" fill="rgba(56,189,248,0.12)"/>`;
      svg += `<line x1="${gx}" y1="22" x2="${gx}" y2="${26 + insts.length * rowH}" stroke="#1e293b" stroke-width="1"/>`;
      svg += `<text x="${gx + colW / 2}" y="16" fill="${c === snap.cycle ? "#38bdf8" : "#64748b"}" font-family="monospace" font-size="9.5" text-anchor="middle">${c}</text>`;
    }
    insts.forEach(function (ins, i) {
      const ry = 28 + i * rowH;
      svg += `<text x="10" y="${ry + rowH * 0.66}" fill="#e2e8f0" font-family="monospace" font-size="11">${"I" + ins.id + " " + escHtml(ins.text)}</text>`;
      if (ins.issue !== null) {
        const x = labelW + (ins.issue - 1) * colW + 1;
        svg += `<rect x="${x}" y="${ry + 3}" width="${Math.max(8, colW - 2)}" height="${rowH - 7}" rx="3" fill="#818cf8"/>`;
        svg += `<text x="${x + colW / 2 - 1}" y="${ry + rowH * 0.66}" fill="#06101b" font-family="monospace" font-size="9" font-weight="800" text-anchor="middle">I</text>`;
      }
      if (ins.execStart !== null) {
        const end = ins.execEnd !== null ? ins.execEnd : snap.cycle;
        for (let c = ins.execStart; c <= end; c++) {
          const x = labelW + (c - 1) * colW + 1;
          svg += `<rect x="${x}" y="${ry + 3}" width="${Math.max(8, colW - 2)}" height="${rowH - 7}" rx="3" fill="#fbbf24"/>`;
          svg += `<text x="${x + colW / 2 - 1}" y="${ry + rowH * 0.66}" fill="#06101b" font-family="monospace" font-size="9" font-weight="800" text-anchor="middle">E</text>`;
        }
      }
      if (ins.cdb !== null) {
        const x = labelW + (ins.cdb - 1) * colW + 1;
        svg += `<rect x="${x}" y="${ry + 3}" width="${Math.max(8, colW - 2)}" height="${rowH - 7}" rx="3" fill="#38bdf8"/>`;
        svg += `<text x="${x + colW / 2 - 1}" y="${ry + rowH * 0.66}" fill="#06101b" font-family="monospace" font-size="9" font-weight="800" text-anchor="middle">W</text>`;
      }
      if (ins.commit !== null) {
        const x = labelW + (ins.commit - 1) * colW + 1;
        svg += `<rect x="${x}" y="${ry + 3}" width="${Math.max(8, colW - 2)}" height="${rowH - 7}" rx="3" fill="#34d399"/>`;
        svg += `<text x="${x + colW / 2 - 1}" y="${ry + rowH * 0.66}" fill="#06101b" font-family="monospace" font-size="9" font-weight="800" text-anchor="middle">C</text>`;
      }
    });
    svg += `<text x="10" y="172" fill="#94a3b8" font-family="monospace" font-size="10">Legend:  I=Issue   E=Execute   W=CDB Broadcast   C=In-Order ROB Commit</text>`;
    $("tomGanttSvg").innerHTML = svg;

    $("tomRsBody").innerHTML = snap.rs.map(function (r) {
      return `<tr class="${r.busy ? "" : "muted"}">
        <td><strong>${r.name}</strong></td>
        <td>${r.busy ? escHtml(r.op) : "-"}</td>
        <td>${r.Vj !== null ? r.Vj : "-"}</td>
        <td>${r.Vk !== null ? r.Vk : "-"}</td>
        <td class="${r.Qj ? "text-warn" : ""}">${r.Qj || "-"}</td>
        <td class="${r.Qk ? "text-warn" : ""}">${r.Qk || "-"}</td>
        <td class="text-accent">${r.destRob || "-"}</td>
        <td>${r.busy ? (r.readyToBroadcast ? "CDB" : r.rem) : "-"}</td>
      </tr>`;
    }).join("");

    $("tomRobBody").innerHTML = snap.rob.map(function (entry, idx) {
      const headMark = idx === snap.robHead && entry.busy ? " ◀" : "";
      const cls = entry.busy ? (entry.ready ? "row-active" : "") : "muted";
      return `<tr class="${cls}">
        <td><strong>${entry.id}${headMark}</strong></td>
        <td>${entry.busy ? escHtml(entry.text) : (entry.committed ? '<span class="text-ok">committed</span>' : "-")}</td>
        <td>${entry.dest || "-"}</td>
        <td>${entry.value !== null ? entry.value : "-"}</td>
        <td>${entry.busy ? (entry.ready ? '<span class="tag ok">YES</span>' : '<span class="tag warn">NO</span>') : "-"}</td>
      </tr>`;
    }).join("");

    $("tomRegGrid").innerHTML = Object.keys(snap.arf).map(function (reg) {
      const alias = snap.rat[reg];
      const cls = alias ? "reg-pill aliased" : "reg-pill";
      return `<div class="${cls}"><span><strong>${reg}</strong></span><span>${snap.arf[reg]}${alias ? ` <span class="text-warn">→${alias}</span>` : ""}</span></div>`;
    }).join("");

    $("tomEventLog").textContent = snap.events.join("\n");
  }

  /* ── LAB 7: Fixed-Point & AI Floating-Point Formats ──────────────────────── */

  function renderFixed() {
    const parts = ($("fxFormat").value || "8,8").split(",").map(Number);
    const iBits = parts[0] || 8;
    const fBits = parts[1] || 8;
    const aVal = Number($("fxA").value);
    const bVal = Number($("fxB").value);
    const res = E.fixedPointAdd(aVal, bVal, iBits, fBits, state.fxMode);

    $("fxFormatTag").textContent = res.format;
    $("fxModeSat").classList.toggle("active", state.fxMode === "saturate");
    $("fxModeWrap").classList.toggle("active", state.fxMode === "wrap");
    $("fxKpiA").textContent = +res.a.actual.toFixed(5);
    $("fxKpiAHex").textContent = res.a.hex;
    $("fxKpiB").textContent = +res.b.actual.toFixed(5);
    $("fxKpiBHex").textContent = res.b.hex;
    $("fxKpiSum").textContent = +res.actualResult.toFixed(5);
    $("fxKpiSum").className = "kpi-value " + (res.overflow ? (state.fxMode === "saturate" ? "warn" : "err") : "ok");
    $("fxKpiSumHex").textContent = res.hex;
    $("fxKpiIdeal").textContent = +res.idealResult.toFixed(5);
    $("fxKpiOverflow").textContent = res.overflow ? (state.fxMode === "saturate" ? "OVERFLOW CLAMPED" : "WRAPPED AROUND!") : "Exact (no overflow)";
    $("fxBitLine").textContent = res.format + " Result Binary: " + res.bin.slice(0, iBits) + "." + res.bin.slice(iBits) + "   (raw=" + res.rawResult + ", LSB=" + res.a.lsb + ")";
  }

  function renderFloatCompare() {
    const v = Number($("fpVal").value);
    const val = Number.isFinite(v) ? v : 3.1415927;
    const list = E.compareFloatFormats(val);

    let svg = "";
    list.forEach(function (f, idx) {
      const y = 18 + idx * 48;
      svg += `<text x="12" y="${y + 20}" fill="${f.color}" font-family="monospace" font-size="11.5" font-weight="700">${escHtml(f.name.split(" (")[0])}</text>`;
      const startX = 126;
      const cellW = Math.min(22, Math.floor(720 / f.total));
      for (let i = 0; i < f.total; i++) {
        const bx = startX + i * cellW;
        const fill = i === 0 ? "rgba(251,113,133,0.28)" : (i <= f.expBits ? "rgba(56,189,248,0.25)" : "rgba(52,211,153,0.2)");
        const stroke = i === 0 ? "#fb7185" : (i <= f.expBits ? "#38bdf8" : "#34d399");
        svg += `<rect x="${bx + 0.5}" y="${y + 4}" width="${cellW - 1}" height="24" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="0.9"/>`;
        svg += `<text x="${bx + cellW / 2}" y="${y + 20}" fill="#f8fafc" font-family="monospace" font-size="${cellW < 18 ? 9 : 11}" font-weight="700" text-anchor="middle">${f.bin[i]}</text>`;
      }
      svg += `<text x="866" y="${y + 20}" fill="#cbd5e1" font-family="monospace" font-size="10.5" text-anchor="end">${escHtml(f.hex)}</text>`;
    });
    svg += `<text x="126" y="256" fill="#94a3b8" font-family="monospace" font-size="10">Colors: Sign (rose) · Exponent (cyan) · Mantissa (green)</text>`;
    $("fpSvg").innerHTML = svg;

    $("fpTableBody").innerHTML = list.map(function (f) {
      const decStr = Number.isNaN(f.decoded) ? "NaN" : (!Number.isFinite(f.decoded) ? String(f.decoded) : (+f.decoded.toPrecision(7)).toString());
      const errStr = Number.isFinite(f.error) ? f.error.toExponential(2) : "∞";
      return `<tr>
        <td><strong style="color:${f.color}">${escHtml(f.name)}</strong></td>
        <td>${escHtml(f.hex)}</td>
        <td>${escHtml(decStr)}</td>
        <td>${escHtml(errStr)}</td>
        <td>${escHtml(f.maxFinite)}</td>
        <td class="muted">${escHtml(f.use)}</td>
      </tr>`;
    }).join("");
  }

  /* ── LAB 8: BTB & Tournament Branch Predictor ────────────────────────────── */

  function renderBranch() {
    const presetId = $("brPreset").value;
    const penalty = Number($("brPenalty").value) || 5;
    $("brPenaltyVal").textContent = penalty;

    let branches;
    if (presetId === "custom") {
      branches = E.parseBranchSequence($("brCustom").value, 0x100);
      $("brPresetDesc").textContent = "Custom branch outcome string (T = Taken, N = Not Taken) at PC 0x100.";
    } else {
      const p = E.BRANCH_PRESETS[presetId] || E.BRANCH_PRESETS.loop;
      branches = p.branches;
      $("brPresetDesc").textContent = p.desc;
    }

    const res = E.branchSimulate(branches, penalty);
    const items = [
      { k: "oneBit", cls: "err" },
      { k: "twoBit", cls: "warn" },
      { k: "gshare", cls: "" },
      { k: "tournament", cls: "ok" }
    ];
    let best = items[0];
    items.forEach(function (it) { if (res.stats[it.k].accuracy >= res.stats[best.k].accuracy) best = it; });
    $("brBestTag").textContent = "BEST: " + res.stats[best.k].name.toUpperCase() + " (" + res.stats[best.k].accuracy + "%)";

    $("brBars").innerHTML = items.map(function (it) {
      const s = res.stats[it.k];
      return `<div class="bar-row">
        <span class="bar-label" style="width:165px">${escHtml(s.name)}</span>
        <div class="bar-track"><div class="bar-fill ${it.cls}" style="width:${s.accuracy}%"></div></div>
        <span class="bar-val" style="width:155px">${s.accuracy}% · ${s.penaltyCycles} cyc pen</span>
      </div>`;
    }).join("");

    $("brGhrFinal").textContent = "Final GHR: " + res.ghrFinal;
    $("brBtbStats").textContent = res.stats.btbHits + "H / " + res.stats.btbMisses + "M";

    $("brTraceBody").innerHTML = res.trace.map(function (r) {
      return `<tr>
        <td>${r.step}</td>
        <td>${r.pcHex}</td>
        <td><strong>${r.actual}</strong></td>
        <td class="${r.btbHit ? "text-ok" : "muted"}">${r.btbHit ? "HIT" : "MISS"}</td>
        <td class="${r.ok1 ? "text-ok" : "text-err"}">${r.p1}</td>
        <td class="${r.ok2 ? "text-ok" : "text-err"}">${r.p2} <span class="muted">(${r.p2State})</span></td>
        <td class="${r.okG ? "text-ok" : "text-err"}">${r.pG} <span class="muted">(${r.pGState})</span></td>
        <td class="${r.okT ? "text-ok" : "text-err"}">${r.pT} <span class="muted">(${r.tChoice === "GSHARE" ? "G" : "L"})</span></td>
      </tr>`;
    }).join("");

    $("brBtbGrid").innerHTML = res.btb.map(function (slot, i) {
      if (!slot) return `<div class="btb-slot muted">Idx ${i}: empty</div>`;
      return `<div class="btb-slot valid"><div><strong>Idx ${i}</strong> · ${escHtml(slot.label)}</div><div>0x${slot.pc.toString(16).toUpperCase()} &rarr; 0x${slot.target.toString(16).toUpperCase()}</div></div>`;
    }).join("");
  }

  /* ── Modals: Tutorial, Reference & Command Palette ───────────────────────── */

  function renderTut() {
    if (!TUT.length) return;
    const lesson = TUT[state.tutIndex] || TUT[0];
    const pct = Math.round((state.tutDone.length / TUT.length) * 100);
    $("tutProgress").textContent = (state.tutIndex + 1) + " / " + TUT.length;
    $("tutProgFill").style.width = pct + "%";
    $("tutProgPct").textContent = pct + "% complete";

    $("tutSidebar").innerHTML = TUT.map(function (l, idx) {
      const done = state.tutDone.indexOf(l.id) >= 0;
      return `<button class="tut-nav-item${idx === state.tutIndex ? " active" : ""}" data-tut-idx="${idx}">
        <span class="tut-nav-title">${escHtml(l.title)}${done ? '<span class="tut-done-dot">✓</span>' : ""}</span>
        <span class="tut-nav-badge">${escHtml(l.level)} · ${escHtml(l.lab)}</span>
      </button>`;
    }).join("");

    const isDone = state.tutDone.indexOf(lesson.id) >= 0;
    $("tutContent").innerHTML = `
      <div class="row-gap mb-8"><span class="tag">${escHtml(lesson.level)}</span><span class="tag indigo">Lab: ${escHtml(lesson.lab)}</span></div>
      ${lesson.html}
      <div class="tut-done-bar">
        <label class="inline-ctrl"><input type="checkbox" id="tutMarkDone" class="check-done"${isDone ? " checked" : ""}/> Mark lesson complete</label>
        <span class="muted small">${escHtml(lesson.summary)}</span>
      </div>`;
    $("btnTutPrev").disabled = state.tutIndex === 0;
    $("btnTutNext").disabled = state.tutIndex >= TUT.length - 1;
    const chk = $("tutMarkDone");
    if (chk) {
      chk.addEventListener("change", function () {
        if (chk.checked && state.tutDone.indexOf(lesson.id) < 0) state.tutDone.push(lesson.id);
        if (!chk.checked) state.tutDone = state.tutDone.filter(function (id) { return id !== lesson.id; });
        saveTutDone();
        renderTut();
      });
    }
  }

  function renderRef() {
    const q = ($("refSearch").value || "").trim().toLowerCase();
    let shown = 0;
    let html = "";
    REF.forEach(function (sec) {
      const rows = sec.rows.filter(function (r) {
        return !q || sec.title.toLowerCase().indexOf(q) >= 0 || r.join(" ").toLowerCase().indexOf(q) >= 0;
      });
      if (!rows.length) return;
      shown += rows.length;
      html += `<div><h3 class="ref-section-title">${escHtml(sec.title)}</h3>
        <div class="table-wrap"><table class="mono-table">
          <thead><tr>${sec.columns.map(function (c) { return "<th>" + escHtml(c) + "</th>"; }).join("")}</tr></thead>
          <tbody>${rows.map(function (r) { return "<tr>" + r.map(function (cell) { return "<td>" + escHtml(cell) + "</td>"; }).join("") + "</tr>"; }).join("")}</tbody>
        </table></div></div>`;
    });
    $("refCount").textContent = shown + " rows";
    $("refBody").innerHTML = html || '<p class="muted">No matching reference entries.</p>';
  }

  function getPaletteItems() {
    const items = LABS.map(function (l) { return { cat: "LAB " + l.key, label: l.label, action: function () { switchView(l.id); } }; });
    TUT.forEach(function (t, i) { items.push({ cat: "LESSON", label: t.title, action: function () { state.tutIndex = i; openModal("tutModal"); renderTut(); } }); });
    return items;
  }

  function renderPalette() {
    const q = ($("palInput").value || "").trim().toLowerCase();
    const filtered = getPaletteItems().filter(function (it) { return !q || it.label.toLowerCase().indexOf(q) >= 0 || it.cat.toLowerCase().indexOf(q) >= 0; });
    state.palIndex = Math.min(state.palIndex, Math.max(0, filtered.length - 1));
    $("palList").innerHTML = filtered.slice(0, 24).map(function (it, idx) {
      return `<button class="pal-item${idx === state.palIndex ? " active" : ""}" data-pal-idx="${idx}"><span>${escHtml(it.label)}</span><span class="pal-cat">${escHtml(it.cat)}</span></button>`;
    }).join("") || '<div class="muted small" style="padding:10px">No matches</div>';
    $("palList")._items = filtered.slice(0, 24);
  }

  function openModal(id) {
    $(id).classList.remove("hidden");
    if (id === "refModal") { renderRef(); $("refSearch").focus({ preventScroll: true }); }
    if (id === "tutModal") renderTut();
    if (id === "palModal") { $("palInput").value = ""; state.palIndex = 0; renderPalette(); $("palInput").focus({ preventScroll: true }); }
  }

  function closeAllModals() {
    ["tutModal", "refModal", "palModal"].forEach(function (id) { $(id).classList.add("hidden"); });
  }

  /* ── Wire Events ─────────────────────────────────────────────────────────── */

  function init() {
    // Sidebar nav
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () { switchView(btn.dataset.view); });
    });
    $("btnToggleNav").addEventListener("click", function () { $("sidebar").classList.toggle("is-collapsed"); });

    // Topbar modals
    $("btnTutorial").addEventListener("click", function () { openModal("tutModal"); });
    $("btnCloseTut").addEventListener("click", closeAllModals);
    $("btnRef").addEventListener("click", function () { openModal("refModal"); });
    $("btnCloseRef").addEventListener("click", closeAllModals);
    $("btnPalette").addEventListener("click", function () { openModal("palModal"); });
    ["tutModal", "refModal", "palModal"].forEach(function (id) {
      $(id).addEventListener("click", function (e) { if (e.target.id === id) closeAllModals(); });
    });

    // Tutorial nav
    $("tutSidebar").addEventListener("click", function (e) {
      const btn = e.target.closest("[data-tut-idx]");
      if (!btn) return;
      state.tutIndex = Number(btn.dataset.tutIdx);
      renderTut();
    });
    $("btnTutPrev").addEventListener("click", function () { if (state.tutIndex > 0) { state.tutIndex--; renderTut(); } });
    $("btnTutNext").addEventListener("click", function () { if (state.tutIndex < TUT.length - 1) { state.tutIndex++; renderTut(); } });
    $("btnTutOpenLab").addEventListener("click", function () {
      const l = TUT[state.tutIndex];
      closeAllModals();
      if (l) switchView(l.lab);
    });
    $("btnResetTut").addEventListener("click", function () { state.tutDone = []; saveTutDone(); renderTut(); toast("Tutorial progress reset", "warn"); });

    // Reference search
    $("refSearch").addEventListener("input", renderRef);

    // Palette
    $("palInput").addEventListener("input", function () { state.palIndex = 0; renderPalette(); });
    $("palInput").addEventListener("keydown", function (e) {
      const items = $("palList")._items || [];
      if (e.key === "ArrowDown") { e.preventDefault(); state.palIndex = Math.min(items.length - 1, state.palIndex + 1); renderPalette(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); state.palIndex = Math.max(0, state.palIndex - 1); renderPalette(); }
      else if (e.key === "Enter" && items[state.palIndex]) { closeAllModals(); items[state.palIndex].action(); }
    });
    $("palList").addEventListener("click", function (e) {
      const btn = e.target.closest("[data-pal-idx]");
      const items = $("palList")._items || [];
      if (btn && items[Number(btn.dataset.palIdx)]) { closeAllModals(); items[Number(btn.dataset.palIdx)].action(); }
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openModal("palModal"); return; }
      if (e.key === "Escape") { closeAllModals(); return; }
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (!$("palModal").classList.contains("hidden") || !$("tutModal").classList.contains("hidden") || !$("refModal").classList.contains("hidden")) return;
      const found = LABS.find(function (l) { return l.key === e.key; });
      if (found) switchView(found.id);
    });

    // Booth events
    ["boothBits", "boothM", "boothQ"].forEach(function (id) { $(id).addEventListener("change", function () { computeBooth(true); }); });
    $("boothExNeg").addEventListener("click", function () { $("boothBits").value = "4"; $("boothM").value = "-8"; $("boothQ").value = "-8"; computeBooth(true); });
    $("boothExRun").addEventListener("click", function () { $("boothBits").value = "6"; $("boothM").value = "5"; $("boothQ").value = "14"; computeBooth(true); });
    $("boothExMix").addEventListener("click", function () { $("boothBits").value = "4"; $("boothM").value = "-7"; $("boothQ").value = "6"; computeBooth(true); });
    $("boothPrev").addEventListener("click", function () { if (state.boothStep > 0) { state.boothStep--; renderBooth(); } });
    $("boothNext").addEventListener("click", function () { if (state.boothStep < state.boothData.steps.length - 1) { state.boothStep++; renderBooth(); } });
    $("boothEnd").addEventListener("click", function () { state.boothStep = state.boothData.steps.length - 1; renderBooth(); });
    $("boothPlay").addEventListener("click", function () {
      if (state.boothTimer) { stopTimers(); return; }
      if (state.boothStep >= state.boothData.steps.length - 1) state.boothStep = 0;
      $("boothPlay").textContent = "❚❚ Pause";
      state.boothTimer = setInterval(function () {
        if (state.boothStep < state.boothData.steps.length - 1) { state.boothStep++; renderBooth(); }
        else stopTimers();
      }, 650);
    });
    $("boothTraceBody").addEventListener("click", function (e) {
      const tr = e.target.closest("[data-booth-step]");
      if (tr) { state.boothStep = Number(tr.dataset.boothStep); renderBooth(); }
    });

    // Division events
    ["divBits", "divDividend", "divDivisor"].forEach(function (id) { $(id).addEventListener("change", function () { computeDiv(true); }); });
    $("divModeRest").addEventListener("click", function () { state.divMode = "restoring"; state.divStep = 0; renderDiv(); });
    $("divModeNonRest").addEventListener("click", function () { state.divMode = "non-restoring"; state.divStep = 0; renderDiv(); });
    $("divEx1").addEventListener("click", function () { $("divBits").value = "4"; $("divDividend").value = "13"; $("divDivisor").value = "5"; computeDiv(true); });
    $("divEx2").addEventListener("click", function () { $("divBits").value = "4"; $("divDividend").value = "11"; $("divDivisor").value = "3"; computeDiv(true); });
    $("divEx3").addEventListener("click", function () { $("divBits").value = "8"; $("divDividend").value = "200"; $("divDivisor").value = "13"; computeDiv(true); });
    $("divPrev").addEventListener("click", function () { if (state.divStep > 0) { state.divStep--; renderDiv(); } });
    $("divNext").addEventListener("click", function () {
      const maxS = (state.divMode === "non-restoring" ? state.divDataNR : state.divDataRest).steps.length - 1;
      if (state.divStep < maxS) { state.divStep++; renderDiv(); }
    });
    $("divEnd").addEventListener("click", function () {
      state.divStep = (state.divMode === "non-restoring" ? state.divDataNR : state.divDataRest).steps.length - 1;
      renderDiv();
    });
    $("divPlay").addEventListener("click", function () {
      if (state.divTimer) { stopTimers(); return; }
      const maxS = (state.divMode === "non-restoring" ? state.divDataNR : state.divDataRest).steps.length - 1;
      if (state.divStep >= maxS) state.divStep = 0;
      $("divPlay").textContent = "❚❚ Pause";
      state.divTimer = setInterval(function () {
        if (state.divStep < maxS) { state.divStep++; renderDiv(); }
        else stopTimers();
      }, 650);
    });
    $("divTraceBody").addEventListener("click", function (e) {
      const tr = e.target.closest("[data-div-step]");
      if (tr) { state.divStep = Number(tr.dataset.divStep); renderDiv(); }
    });

    // CSA / Wallace events
    $("csaBits").addEventListener("input", renderCsaDelays);
    $("gpA").addEventListener("input", renderGpTable);
    $("gpB").addEventListener("input", renderGpTable);
    $("btnWallaceRun").addEventListener("click", renderWallace);

    // CRC events
    $("crcPreset").addEventListener("change", function () {
      const p = E.CRC_PRESETS[$("crcPreset").value];
      if (p) $("crcData").value = p.defaultData;
      state.crcFlips.clear();
      renderCrc();
    });
    $("crcData").addEventListener("input", function () { state.crcFlips.clear(); renderCrc(); });
    $("crcBtnClear").addEventListener("click", function () { state.crcFlips.clear(); renderCrc(); });
    $("crcBtnFlip1").addEventListener("click", function () {
      state.crcFlips = new Set([2]);
      renderCrc();
    });
    $("crcBtnBurst").addEventListener("click", function () {
      state.crcFlips = new Set([1, 2, 3, 4]);
      renderCrc();
    });
    $("crcTabTx").addEventListener("click", function () { state.crcTab = "tx"; renderCrc(); });
    $("crcTabRx").addEventListener("click", function () { state.crcTab = "rx"; renderCrc(); });
    $("crcFrameBits").addEventListener("click", function (e) {
      const btn = e.target.closest("[data-crc-pos]");
      if (!btn) return;
      const pos = Number(btn.dataset.crcPos);
      if (state.crcFlips.has(pos)) state.crcFlips.delete(pos); else state.crcFlips.add(pos);
      renderCrc();
    });

    // Hamming events
    $("hamData").addEventListener("input", renderHamming);
    $("hamModeSecded").addEventListener("click", function () { state.hamSecded = true; renderHamming(); });
    $("hamModePlain").addEventListener("click", function () { state.hamSecded = false; renderHamming(); });
    $("hamBtnReset").addEventListener("click", function () { state.hamFlips.clear(); renderHamming(); });
    $("hamBtnFlip1").addEventListener("click", function () { state.hamFlips = new Set([5]); renderHamming(); });
    $("hamBtnFlip2").addEventListener("click", function () { state.hamFlips = new Set([3, 6]); renderHamming(); });
    $("hamSvg").addEventListener("click", function (e) {
      const g = e.target.closest("[data-ham-pos]");
      if (!g) return;
      const pos = Number(g.dataset.hamPos);
      if (state.hamFlips.has(pos)) state.hamFlips.delete(pos); else state.hamFlips.add(pos);
      renderHamming();
    });

    // Tomasulo events
    $("tomPreset").addEventListener("change", function () { loadTomasulo($("tomPreset").value); });
    $("tomReset").addEventListener("click", function () { stopTimers(); state.tomCycle = 0; renderTomasulo(); });
    $("tomPrev").addEventListener("click", function () { if (state.tomCycle > 0) { state.tomCycle--; renderTomasulo(); } });
    $("tomNext").addEventListener("click", function () { if (state.tomCycle < state.tomData.totalCycles) { state.tomCycle++; renderTomasulo(); } });
    $("tomEnd").addEventListener("click", function () { state.tomCycle = state.tomData.totalCycles; renderTomasulo(); });
    $("tomPlay").addEventListener("click", function () {
      if (state.tomTimer) { stopTimers(); return; }
      if (state.tomCycle >= state.tomData.totalCycles) state.tomCycle = 0;
      $("tomPlay").textContent = "❚❚ Pause";
      state.tomTimer = setInterval(function () {
        if (state.tomCycle < state.tomData.totalCycles) { state.tomCycle++; renderTomasulo(); }
        else stopTimers();
      }, 750);
    });

    // Fixed-point & float events
    ["fxFormat", "fxA", "fxB"].forEach(function (id) { $(id).addEventListener("input", renderFixed); });
    $("fxModeSat").addEventListener("click", function () { state.fxMode = "saturate"; renderFixed(); });
    $("fxModeWrap").addEventListener("click", function () { state.fxMode = "wrap"; renderFixed(); });
    $("fpVal").addEventListener("input", renderFloatCompare);
    $("fpExPi").addEventListener("click", function () { $("fpVal").value = "3.1415927"; renderFloatCompare(); });
    $("fpExBig").addEventListener("click", function () { $("fpVal").value = "100000"; renderFloatCompare(); });
    $("fpExTiny").addEventListener("click", function () { $("fpVal").value = "0.000001"; renderFloatCompare(); });
    $("fpExNeg").addEventListener("click", function () { $("fpVal").value = "-42.5"; renderFloatCompare(); });

    // Branch predictor events
    $("brPreset").addEventListener("change", renderBranch);
    $("brCustom").addEventListener("input", function () { $("brPreset").value = "custom"; renderBranch(); });
    $("brPenalty").addEventListener("input", renderBranch);

    // Initial renders
    computeBooth(true);
    computeDiv(true);
    renderCsaDelays();
    renderGpTable();
    renderWallace();
    renderCrc();
    renderHamming();
    loadTomasulo("classic");
    renderFixed();
    renderFloatCompare();
    renderBranch();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
