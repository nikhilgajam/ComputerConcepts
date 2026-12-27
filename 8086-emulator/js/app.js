/* ============================================================================
   8086 Studio — UI Controller & Execution Engine
   ============================================================================ */
(function () {
  "use strict";

  const cpu = new CPU8086();
  const peripherals = new Peripherals8086(cpu);

  const state = {
    running: false,
    rafId: null,
    lastFrameTime: 0,
    stepAccum: 0,
    breakpoints: new Set(), // line numbers (1-indexed)
    errorLines: new Set(),
    sourceMap: {},          // physAddr -> lineNo
    lastAsm: null,
    memViewAddr: 0x01000,   // physical address
    trace: [],
    diagCount: 0,
    refCategory: "all",
    tutIndex: 0
  };

  const hex = (v, w) => (v >>> 0).toString(16).toUpperCase().padStart(w, "0");

  // ---- Syntax Highlighter ----
  const INSTR_RE = /^(MOV|PUSH|POP|XCHG|XLAT|XLATB|LEA|LDS|LES|LAHF|SAHF|PUSHF|POPF|IN|OUT|CBW|CWD|ADD|ADC|SUB|SBB|CMP|INC|DEC|NEG|MUL|IMUL|DIV|IDIV|DAA|DAS|AAA|AAS|AAM|AAD|AND|OR|XOR|NOT|TEST|SHL|SAL|SHR|SAR|ROL|ROR|RCL|RCR|MOVSB|MOVSW|CMPSB|CMPSW|SCASB|SCASW|LODSB|LODSW|STOSB|STOSW|REP|REPE|REPZ|REPNE|REPNZ|JMP|JO|JNO|JB|JC|JNAE|JNB|JNC|JAE|JE|JZ|JNE|JNZ|JBE|JNA|JA|JNBE|JS|JNS|JP|JPE|JNP|JPO|JL|JNGE|JGE|JNL|JLE|JNG|JG|JNLE|LOOP|LOOPE|LOOPZ|LOOPNE|LOOPNZ|JCXZ|CALL|RET|RETF|INT|INTO|IRET|NOP|HLT|CLC|STC|CMC|CLD|STD|CLI|STI|WAIT)$/i;
  const DIR_RE = /^(ORG|DB|DW|DD|RESB|RESW|EQU|DUP|OFFSET|SEG|PROC|ENDP|SEGMENT|ENDS|END|\.MODEL|\.STACK|\.DATA|\.CODE)$/i;
  const REG_RE = /^(AX|BX|CX|DX|AH|AL|BH|BL|CH|CL|DH|DL|SP|BP|SI|DI|CS|DS|ES|SS|IP)$/i;
  const SIZE_RE = /^(BYTE|WORD|PTR|SHORT|NEAR|FAR)$/i;

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlightLine(line) {
    // Split comment outside quotes
    let code = line, comment = "";
    let inS = false, inD = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === "'" && !inD) inS = !inS;
      else if (ch === '"' && !inS) inD = !inD;
      else if (ch === ";" && !inS && !inD) {
        code = line.slice(0, i);
        comment = line.slice(i);
        break;
      }
    }

    // Tokenize code portion
    const tokenRe = /('(?:[^']*)'|"(?:[^"]*)"|[A-Za-z_.$][A-Za-z0-9_.$]*:?|0x[0-9A-Fa-f]+|0b[01]+|[0-9][0-9A-Fa-f]*[HhBbOoQqDd]?|[^A-Za-z0-9_.$'"\s]+|\s+)/g;
    let out = "";
    let m;
    while ((m = tokenRe.exec(code)) !== null) {
      const t = m[0];
      if (/^\s+$/.test(t)) {
        out += t;
      } else if (t.startsWith("'") || t.startsWith('"')) {
        out += `<span class="tok-str">${escapeHtml(t)}</span>`;
      } else if (t.endsWith(":") && t.length > 1 && !REG_RE.test(t.slice(0, -1))) {
        out += `<span class="tok-label">${escapeHtml(t)}</span>`;
      } else if (/^(?:0x[0-9A-Fa-f]+|0b[01]+|[0-9][0-9A-Fa-f]*[HhBbOoQqDd]?)$/.test(t)) {
        out += `<span class="tok-num">${escapeHtml(t)}</span>`;
      } else if (INSTR_RE.test(t)) {
        out += `<span class="tok-instr">${escapeHtml(t)}</span>`;
      } else if (DIR_RE.test(t)) {
        out += `<span class="tok-dir">${escapeHtml(t)}</span>`;
      } else if (REG_RE.test(t)) {
        out += `<span class="tok-reg">${escapeHtml(t)}</span>`;
      } else if (SIZE_RE.test(t)) {
        out += `<span class="tok-size">${escapeHtml(t)}</span>`;
      } else {
        out += escapeHtml(t);
      }
    }

    if (comment) out += `<span class="tok-comment">${escapeHtml(comment)}</span>`;
    return out;
  }

  // ---- DOM References ----
  const editor = document.getElementById("codeEditor");
  const highlight = document.getElementById("editorHighlight");
  const gutter = document.getElementById("editorGutter");
  const scrollWrap = document.getElementById("editorScrollWrap");
  const activeLineEl = document.getElementById("editorActiveLine");
  const exampleSelect = document.getElementById("exampleSelect");
  const statusBadge = document.getElementById("statusBadge");
  const btnRun = document.getElementById("btnRun");
  const runIcon = document.getElementById("runIcon");
  const runLabel = document.getElementById("runLabel");
  const speedSelect = document.getElementById("speedSelect");
  const logOutput = document.getElementById("logOutput");
  const traceOutput = document.getElementById("traceOutput");
  const diagCount = document.getElementById("diagCount");

  // ---- Logging ----
  function log(kind, msg, lineNo = null) {
    const div = document.createElement("div");
    div.className = `log-item ${kind}`;
    const tag = kind === "err" ? "ERR" : kind === "warn" ? "WRN" : kind === "ok" ? "OK " : "INF";
    div.innerHTML = `<span style="opacity:0.65">[${tag}]</span><span>${escapeHtml(msg)}</span>`;
    if (lineNo !== null) {
      div.addEventListener("click", () => jumpToLine(lineNo));
    }
    logOutput.appendChild(div);
    logOutput.scrollTop = logOutput.scrollHeight;
    if (kind === "err" || kind === "warn") {
      state.diagCount++;
      diagCount.textContent = String(state.diagCount);
      diagCount.classList.toggle("has-err", kind === "err" || diagCount.classList.contains("has-err"));
    }
  }

  function clearConsole() {
    logOutput.innerHTML = "";
    traceOutput.innerHTML = "";
    state.trace = [];
    state.diagCount = 0;
    diagCount.textContent = "0";
    diagCount.classList.remove("has-err");
  }

  cpu.onLog = (kind, msg) => log(kind, msg);

  function jumpToLine(lineNo) {
    switchTab("left", "editor");
    const lines = editor.value.split("\n");
    const idx = Math.max(0, Math.min(lines.length - 1, lineNo - 1));
    let pos = 0;
    for (let i = 0; i < idx; i++) pos += lines[i].length + 1;
    editor.focus();
    editor.setSelectionRange(pos, pos + lines[idx].length);
    scrollWrap.scrollTop = Math.max(0, idx * 24 - 80);
    updateCursorPos();
  }

  // ---- Editor Rendering ----
  function syncEditor() {
    const text = editor.value;
    const lines = text.split("\n");
    highlight.innerHTML = lines.map(highlightLine).join("\n") + "\n";

    // Sync textarea dimensions to highlight pre
    editor.style.height = Math.max(highlight.scrollHeight, scrollWrap.clientHeight) + "px";
    editor.style.width = Math.max(highlight.scrollWidth, scrollWrap.clientWidth) + "px";

    renderGutter(lines.length);
    updateActiveLine();
  }

  function renderGutter(lineCount) {
    const activePhys = cpu.phys(cpu.regs.CS, cpu.regs.IP);
    const activeLine = state.sourceMap[activePhys] || -1;

    let html = "";
    for (let i = 1; i <= lineCount; i++) {
      const cls = ["gutter-line"];
      if (state.breakpoints.has(i)) cls.push("has-bp");
      if (i === activeLine) cls.push("is-active");
      if (state.errorLines.has(i)) cls.push("is-error");
      html += `<div class="${cls.join(" ")}" data-ln="${i}">${i}</div>`;
    }
    gutter.innerHTML = html;
    gutter.scrollTop = scrollWrap.scrollTop;
  }

  function updateActiveLine() {
    const activePhys = cpu.phys(cpu.regs.CS, cpu.regs.IP);
    const activeLine = state.sourceMap[activePhys];
    if (activeLine && activeLine >= 1) {
      const fullW = Math.max(highlight.scrollWidth, scrollWrap.clientWidth, editor.scrollWidth);
      activeLineEl.style.display = "block";
      activeLineEl.style.top = (10 + (activeLine - 1) * 24) + "px";
      activeLineEl.style.width = fullW + "px";
    } else {
      activeLineEl.style.display = "none";
    }
  }

  function updateCursorPos() {
    const before = editor.value.slice(0, editor.selectionStart);
    const lines = before.split("\n");
    document.getElementById("cursorPos").textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].length + 1}`;
  }

  editor.addEventListener("input", () => {
    state.errorLines.clear();
    syncEditor();
  });
  editor.addEventListener("keyup", updateCursorPos);
  editor.addEventListener("click", updateCursorPos);
  editor.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const s = editor.selectionStart, end = editor.selectionEnd;
      editor.value = editor.value.slice(0, s) + "    " + editor.value.slice(end);
      editor.selectionStart = editor.selectionEnd = s + 4;
      syncEditor();
    }
  });

  scrollWrap.addEventListener("scroll", () => {
    gutter.scrollTop = scrollWrap.scrollTop;
  });

  gutter.addEventListener("click", (e) => {
    const el = e.target.closest(".gutter-line");
    if (!el) return;
    const ln = parseInt(el.dataset.ln, 10);
    if (state.breakpoints.has(ln)) state.breakpoints.delete(ln);
    else state.breakpoints.add(ln);
    renderGutter(editor.value.split("\n").length);
  });

  // ---- Tabs ----
  function switchTab(panel, tab) {
    document.querySelectorAll(`.tab-btn[data-panel="${panel}"]`).forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tab);
    });
    document.querySelectorAll(`[id^="${panel}-"]`).forEach((el) => {
      el.classList.toggle("active", el.id === `${panel}-${tab}`);
    });
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab(btn.dataset.panel, btn.dataset.tab);
      if (btn.dataset.panel === "center" && btn.dataset.tab === "ports") renderPorts();
      if (btn.dataset.panel === "center" && btn.dataset.tab === "ivt") renderIVT();
      if (btn.dataset.panel === "mem" && btn.dataset.tab === "disasm") renderDisasm();
    });
  });

  document.querySelectorAll(".ctab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".ctab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".console-body").forEach((el) => el.classList.toggle("active", el.id === `ctab-${btn.dataset.ctab}`));
    });
  });

  // ---- Assemble ----
  function doAssemble(autoSwitch = false) {
    stopRun();
    state.errorLines.clear();
    const res = Assembler8086.assemble(editor.value, 0x0100);
    state.lastAsm = res;

    if (!res.ok) {
      res.errors.forEach((err) => {
        state.errorLines.add(err.line);
        log("err", `Line ${err.line}: ${err.msg}`, err.line);
      });
      setStatus("ERROR");
      syncEditor();
      return false;
    }

    cpu.reset(false);
    peripherals.reset();

    // Load assembled binary into RAM at CS:loadOff
    const loadPhys = cpu.phys(res.loadSeg, res.loadOff);
    for (let i = 0; i < res.bytes.length; i++) {
      cpu.mem[(loadPhys + i) & 0xFFFFF] = res.bytes[i];
    }
    cpu.regs.CS = res.loadSeg;
    cpu.regs.DS = res.loadSeg;
    cpu.regs.ES = res.loadSeg;
    cpu.regs.SS = res.loadSeg;
    cpu.regs.IP = res.entryOff;
    cpu.regs.SP = 0xFFFE;

    state.sourceMap = res.sourceMap;
    state.memViewAddr = loadPhys;
    document.getElementById("memAddrInput").value = `${hex(res.loadSeg, 4)}:${hex(res.loadOff, 4)}`;

    renderListing(res.listing);
    renderSymbols(res.symbols);
    setStatus("READY");
    log("ok", `Assembled ${res.bytes.length} bytes cleanly (Entry ${hex(res.loadSeg, 4)}:${hex(res.entryOff, 4)}).`);
    updateAllUI();

    if (autoSwitch) syncEditor();
    return true;
  }

  function renderListing(listing) {
    const tbody = document.getElementById("listingBody");
    if (!listing || listing.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" class="empty-cell">No listing entries.</td></tr>`;
      return;
    }
    tbody.innerHTML = listing.map((row) => {
      const bStr = row.bytes.map((b) => hex(b, 2)).join(" ");
      return `<tr data-addr="${row.addr}">
        <td>${hex(0x0100, 4)}:${hex(row.addr, 4)}</td>
        <td style="color:#38bdf8">${bStr}</td>
        <td>${escapeHtml(row.source)}</td>
      </tr>`;
    }).join("");
  }

  function renderSymbols(symbols) {
    const tbody = document.getElementById("symbolsBody");
    const keys = Object.keys(symbols);
    if (keys.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="empty-cell">No symbols defined.</td></tr>`;
      return;
    }
    tbody.innerHTML = keys.map((k) => {
      const s = symbols[k];
      return `<tr>
        <td style="color:#fde68a">${escapeHtml(s.name)}</td>
        <td>${s.type.toUpperCase()}</td>
        <td>${s.type === "equ" ? "-" : `${hex(s.seg, 4)}:${hex(s.value, 4)}`}</td>
        <td>0x${hex(s.value, 4)} (${s.value})</td>
      </tr>`;
    }).join("");
  }

  // ---- Execution Engine ----
  function setStatus(s) {
    statusBadge.textContent = s;
    statusBadge.className = "status-badge status-" + s.toLowerCase();
  }

  function recordTrace(cs, ip, mnem) {
    state.trace.push({ cs, ip, mnem });
    if (state.trace.length > 60) state.trace.shift();
    const html = state.trace.map((t) =>
      `<div class="trace-item"><span class="tr-addr">${hex(t.cs, 4)}:${hex(t.ip, 4)}</span><span class="tr-mnem">${escapeHtml(t.mnem)}</span></div>`
    ).join("");
    traceOutput.innerHTML = html;
    traceOutput.scrollTop = traceOutput.scrollHeight;
  }

  function stepOnce(logTrace = true) {
    if (cpu.halted) {
      stopRun();
      setStatus(cpu.error ? "ERROR" : "HALTED");
      return false;
    }
    if (cpu.waitingForKey) {
      updateWaitingBanner();
      return false;
    }
    const cs = cpu.regs.CS, ip = cpu.regs.IP;
    const dis = logTrace ? cpu.disassemble(cpu.phys(cs, ip)) : null;
    const ok = cpu.step();
    if (logTrace && dis) recordTrace(cs, ip, dis.mnemonic);

    if (cpu.halted) {
      stopRun();
      setStatus(cpu.error ? "ERROR" : "HALTED");
    } else if (cpu.waitingForKey) {
      setStatus("PAUSED");
    }
    return ok;
  }

  function stepOver() {
    if (cpu.halted) return;
    const phys = cpu.phys(cpu.regs.CS, cpu.regs.IP);
    const op = cpu.mem[phys];
    const isCall = op === 0xE8 || op === 0x9A || op === 0xCD || op === 0xF2 || op === 0xF3;
    if (!isCall) {
      stepOnce(true);
      updateAllUI();
      return;
    }
    const dis = cpu.disassemble(phys);
    const targetIP = (cpu.regs.IP + dis.length) & 0xFFFF;
    const targetCS = cpu.regs.CS;
    let guard = 0;
    while (!cpu.halted && !cpu.waitingForKey && guard++ < 200000) {
      stepOnce(false);
      if (cpu.regs.CS === targetCS && cpu.regs.IP === targetIP) break;
    }
    updateAllUI();
  }

  function startRun() {
    if (cpu.halted) return;
    state.running = true;
    state.lastFrameTime = performance.now();
    state.stepAccum = 0;
    btnRun.classList.add("running");
    runIcon.innerHTML = "&#9208;";
    runLabel.textContent = "Pause";
    setStatus("RUNNING");

    const loop = (now) => {
      if (!state.running) return;
      const dt = Math.min(0.05, (now - state.lastFrameTime) / 1000);
      state.lastFrameTime = now;

      const sp = speedSelect.value;
      if (sp === "max") {
        // Turbo mode: up to ~40k instructions per frame with 12ms budget
        const budget = performance.now() + 12;
        let count = 0;
        while (!cpu.halted && !cpu.waitingForKey && count < 40000 && performance.now() < budget) {
          stepOnce(false);
          const ln = state.sourceMap[cpu.phys(cpu.regs.CS, cpu.regs.IP)];
          if (ln && state.breakpoints.has(ln)) {
            stopRun();
            setStatus("PAUSED");
            log("warn", `Hit breakpoint at line ${ln}.`);
            break;
          }
          count++;
        }
      } else {
        const hz = parseFloat(sp);
        state.stepAccum += hz * dt;
        const n = Math.min(2000, Math.floor(state.stepAccum));
        state.stepAccum -= n;
        for (let i = 0; i < n; i++) {
          if (cpu.halted || cpu.waitingForKey) break;
          stepOnce(hz <= 20);
          const ln = state.sourceMap[cpu.phys(cpu.regs.CS, cpu.regs.IP)];
          if (ln && state.breakpoints.has(ln)) {
            stopRun();
            setStatus("PAUSED");
            log("warn", `Hit breakpoint at line ${ln}.`);
            break;
          }
        }
      }

      updateAllUI();
      if (state.running) state.rafId = requestAnimationFrame(loop);
    };
    state.rafId = requestAnimationFrame(loop);
  }

  function stopRun() {
    state.running = false;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    btnRun.classList.remove("running");
    runIcon.innerHTML = "&#9654;";
    runLabel.textContent = "Run";
    if (!cpu.halted && statusBadge.textContent === "RUNNING") setStatus("PAUSED");
  }

  // ---- Registers, Flags, Memory, Stack, Disasm ----
  const FLAG_DEFS = [
    { name: "OF", mask: CPU8086.FLAG_OF },
    { name: "DF", mask: CPU8086.FLAG_DF },
    { name: "IF", mask: CPU8086.FLAG_IF },
    { name: "TF", mask: CPU8086.FLAG_TF },
    { name: "SF", mask: CPU8086.FLAG_SF },
    { name: "ZF", mask: CPU8086.FLAG_ZF },
    { name: "AF", mask: CPU8086.FLAG_AF },
    { name: "PF", mask: CPU8086.FLAG_PF },
    { name: "CF", mask: CPU8086.FLAG_CF }
  ];

  function renderRegisters() {
    const gen = ["AX", "BX", "CX", "DX"];
    const ptr = ["SI", "DI", "BP", "SP", "IP"];
    const seg = ["CS", "DS", "ES", "SS"];

    const mkCell = (r, showSplit) => {
      const v = cpu.regs[r];
      const changed = cpu.lastChanges.regs.has(r) ? " changed" : "";
      const split = showSplit ? `<span class="reg-split">${hex((v >> 8) & 0xFF, 2)}:${hex(v & 0xFF, 2)}</span>` : "";
      return `<div class="reg-cell${changed}" data-reg="${r}" title="Click to edit ${r} (dec: ${v})">
        <span class="reg-name">${r}</span>
        <span><span class="reg-val">${hex(v, 4)}</span>${split}</span>
      </div>`;
    };

    document.getElementById("regsGeneral").innerHTML = gen.map((r) => mkCell(r, true)).join("");
    document.getElementById("regsPointer").innerHTML = ptr.map((r) => mkCell(r, false)).join("");
    document.getElementById("regsSegment").innerHTML = seg.map((r) => mkCell(r, false)).join("");

    document.getElementById("physCsIp").textContent = hex(cpu.phys(cpu.regs.CS, cpu.regs.IP), 5);
    document.getElementById("physSsSp").textContent = hex(cpu.phys(cpu.regs.SS, cpu.regs.SP), 5);
    document.getElementById("physDsSi").textContent = hex(cpu.phys(cpu.regs.DS, cpu.regs.SI), 5);
  }

  document.addEventListener("click", (e) => {
    const cell = e.target.closest(".reg-cell");
    if (!cell) return;
    const r = cell.dataset.reg;
    const cur = hex(cpu.regs[r], 4);
    const val = prompt(`Set register ${r} (hex 0000–FFFF):`, cur);
    if (val !== null) {
      const n = parseInt(val.replace(/^0x/i, "").replace(/h$/i, ""), 16);
      if (!Number.isNaN(n)) {
        cpu.regs[r] = n & 0xFFFF;
        cpu.lastChanges.regs.add(r);
        updateAllUI();
      }
    }
  });

  function renderFlags() {
    document.getElementById("flagsHex").textContent = "0x" + hex(cpu.regs.FLAGS, 4);
    const grid = document.getElementById("flagsGrid");
    grid.innerHTML = FLAG_DEFS.map((f) => {
      const set = (cpu.regs.FLAGS & f.mask) !== 0;
      return `<button class="flag-btn${set ? " set" : ""}" data-mask="${f.mask}" title="Toggle ${f.name} flag">
        <span class="fl-name">${f.name}</span>
        <span class="fl-bit">${set ? "1" : "0"}</span>
      </button>`;
    }).join("");
  }

  document.getElementById("flagsGrid").addEventListener("click", (e) => {
    const btn = e.target.closest(".flag-btn");
    if (!btn) return;
    const mask = parseInt(btn.dataset.mask, 10);
    cpu.regs.FLAGS ^= mask;
    cpu.regs.FLAGS = (cpu.regs.FLAGS | 0x0002) & 0x0FD7;
    renderFlags();
  });

  function parseMemAddr(str) {
    const s = str.trim().toLowerCase();
    if (s === "cs:ip") return cpu.phys(cpu.regs.CS, cpu.regs.IP);
    if (s === "ds:0") return cpu.phys(cpu.regs.DS, 0);
    if (s === "ss:sp") return cpu.phys(cpu.regs.SS, cpu.regs.SP);
    if (s === "b800:0" || s === "b800") return 0xB8000;
    if (s.includes(":")) {
      const [seg, off] = s.split(":");
      return cpu.phys(parseInt(seg, 16) || 0, parseInt(off, 16) || 0);
    }
    return (parseInt(s.replace(/^0x/, ""), 16) || 0) & 0xFFFFF;
  }

  function renderMemory() {
    const base = state.memViewAddr & 0xFFFF0;
    const csIp = cpu.phys(cpu.regs.CS, cpu.regs.IP);
    const ssSp = cpu.phys(cpu.regs.SS, cpu.regs.SP);
    let html = "";
    for (let row = 0; row < 16; row++) {
      const rowAddr = (base + row * 16) & 0xFFFFF;
      let bytesHtml = "";
      let ascii = "";
      for (let col = 0; col < 16; col++) {
        const a = (rowAddr + col) & 0xFFFFF;
        const b = cpu.mem[a];
        const cls = ["mem-byte"];
        if (b === 0) cls.push("is-zero");
        if (a === csIp) cls.push("is-ip");
        if (a === ssSp || a === (ssSp + 1)) cls.push("is-sp");
        bytesHtml += `<span class="${cls.join(" ")}" data-addr="${a}">${hex(b, 2)}</span>`;
        ascii += b >= 32 && b <= 126 ? escapeHtml(String.fromCharCode(b)) : ".";
      }
      html += `<div class="mem-row">
        <span class="mem-addr">${hex(rowAddr, 5)}</span>
        <span class="mem-bytes">${bytesHtml}</span>
        <span class="mem-ascii">${ascii}</span>
      </div>`;
    }
    document.getElementById("memDumpView").innerHTML = html;
  }

  document.getElementById("memDumpView").addEventListener("dblclick", (e) => {
    const el = e.target.closest(".mem-byte");
    if (!el) return;
    const addr = parseInt(el.dataset.addr, 10);
    const val = prompt(`Edit byte at physical 0x${hex(addr, 5)} (hex 00–FF):`, hex(cpu.mem[addr], 2));
    if (val !== null) {
      const n = parseInt(val.replace(/^0x/i, ""), 16);
      if (!Number.isNaN(n)) {
        cpu.writePhys8(addr, n & 0xFF);
        renderMemory();
        peripherals.renderAll();
      }
    }
  });

  function renderStack() {
    const tbody = document.getElementById("stackBody");
    const sp = cpu.regs.SP;
    let html = "";
    for (let i = 0; i < 16; i++) {
      const off = (sp + i * 2) & 0xFFFF;
      if (off === 0 && i > 0) break;
      const val = cpu.readSeg16(cpu.regs.SS, off);
      html += `<tr class="${i === 0 ? "is-sp" : ""}">
        <td>${hex(cpu.regs.SS, 4)}:${hex(off, 4)}</td>
        <td>0x${hex(val, 4)}</td>
        <td>${val}</td>
        <td>${i === 0 ? "&larr; SP" : ""}</td>
      </tr>`;
    }
    tbody.innerHTML = html;
  }

  function renderDisasm() {
    const tbody = document.getElementById("disasmBody");
    let addr = cpu.phys(cpu.regs.CS, cpu.regs.IP);
    let html = "";
    for (let i = 0; i < 16; i++) {
      const d = cpu.disassemble(addr);
      const bStr = d.bytes.map((b) => hex(b, 2)).join(" ");
      html += `<tr class="${i === 0 ? "is-ip" : ""}">
        <td>${hex(addr, 5)}</td>
        <td style="color:#38bdf8">${bStr}</td>
        <td>${escapeHtml(d.mnemonic)}</td>
      </tr>`;
      addr = (addr + Math.max(1, d.length)) & 0xFFFFF;
    }
    tbody.innerHTML = html;
  }

  function renderPorts() {
    const tbody = document.getElementById("portsBody");
    tbody.innerHTML = peripherals.getPortMeta().map((p) => {
      const v = cpu.ports[p.port];
      return `<tr>
        <td style="color:#fde68a">0x${hex(p.port, 2)}</td>
        <td>0x${hex(v, 2)}</td>
        <td>${v.toString(2).padStart(8, "0")}</td>
        <td>${v}</td>
        <td>${escapeHtml(p.device)}</td>
      </tr>`;
    }).join("");
  }

  function renderIVT() {
    const known = {
      0x00: "Divide Error",
      0x01: "Single Step",
      0x03: "Breakpoint",
      0x04: "Overflow (INTO)",
      0x10: "Video BIOS Services",
      0x16: "Keyboard BIOS Services",
      0x20: "DOS Program Terminate",
      0x21: "DOS System Services"
    };
    const tbody = document.getElementById("ivtBody");
    let html = "";
    for (let i = 0; i < 0x24; i++) {
      const off = cpu.readPhys16(i * 4);
      const seg = cpu.readPhys16(i * 4 + 2);
      const desc = known[i] || "Reserved / ROM Stub";
      html += `<tr>
        <td style="color:#fde68a">INT ${hex(i, 2)}h</td>
        <td>0000:${hex(i * 4, 4)}</td>
        <td>${hex(seg, 4)}:${hex(off, 4)}</td>
        <td>${desc}</td>
      </tr>`;
    }
    tbody.innerHTML = html;
  }

  function updateWaitingBanner() {
    document.getElementById("waitingKeyBanner").classList.toggle("hidden", !cpu.waitingForKey);
    document.getElementById("kbdBufCount").textContent = String(cpu.keyboardQueue.length);
  }

  function updateAllUI() {
    renderRegisters();
    renderFlags();
    renderMemory();
    renderStack();
    if (document.getElementById("mem-disasm").classList.contains("active")) renderDisasm();
    if (document.getElementById("center-ports").classList.contains("active")) renderPorts();
    document.getElementById("instrCount").textContent = String(cpu.instrCount);
    document.getElementById("cycleCount").textContent = String(cpu.cycleCount);
    updateWaitingBanner();
    updateActiveLine();
    renderGutter(editor.value.split("\n").length);
    peripherals.renderAll();

    // Highlight active listing row
    const curOff = cpu.regs.IP;
    document.querySelectorAll("#listingBody tr").forEach((tr) => {
      tr.classList.toggle("is-ip", parseInt(tr.dataset.addr, 10) === curOff);
    });
  }

  // ---- Keyboard Input to Virtual CRT ----
  document.getElementById("crtFrame").addEventListener("keydown", (e) => {
    if (e.key.length === 1) {
      e.preventDefault();
      cpu.pushKey(e.key.charCodeAt(0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      cpu.pushKey(0x0D, 0x1C);
    } else if (e.key === "Backspace") {
      e.preventDefault();
      cpu.pushKey(0x08, 0x0E);
    }
    updateWaitingBanner();
    if (!cpu.waitingForKey && state.running) setStatus("RUNNING");
  });

  document.getElementById("btnSendText").addEventListener("click", () => {
    const inp = document.getElementById("kbdInput");
    for (const ch of inp.value) cpu.pushKey(ch.charCodeAt(0));
    inp.value = "";
    updateWaitingBanner();
  });

  document.getElementById("btnSendEnter").addEventListener("click", () => {
    cpu.pushKey(0x0D, 0x1C);
    updateWaitingBanner();
  });

  document.getElementById("kbdInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const inp = e.target;
      for (const ch of inp.value) cpu.pushKey(ch.charCodeAt(0));
      cpu.pushKey(0x0D, 0x1C);
      inp.value = "";
      updateWaitingBanner();
    }
  });

  // ---- Reference Modal ----
  function renderReference() {
    const q = document.getElementById("refSearch").value.trim().toLowerCase();
    const cat = state.refCategory;
    const filtered = REFERENCE_8086.filter((item) => {
      if (cat !== "all" && item.cat !== cat) return false;
      if (!q) return true;
      return item.syntax.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q) || item.group.toLowerCase().includes(q);
    });

    const groups = {};
    filtered.forEach((item) => {
      if (!groups[item.group]) groups[item.group] = [];
      groups[item.group].push(item);
    });

    const container = document.getElementById("refContent");
    const keys = Object.keys(groups);
    if (keys.length === 0) {
      container.innerHTML = `<div class="empty-cell">No matching reference entries found.</div>`;
      return;
    }
    container.innerHTML = keys.map((g) => {
      const rows = groups[g].map((it) => `
        <div class="ref-row">
          <code>${escapeHtml(it.syntax)}</code>
          <span>${escapeHtml(it.desc)}</span>
          <span class="ref-flags">${escapeHtml(it.flags)}</span>
        </div>`).join("");
      return `<div><div class="ref-group-title">${escapeHtml(g)}</div>${rows}</div>`;
    }).join("");
  }

  document.getElementById("btnReference").addEventListener("click", () => {
    document.getElementById("refModal").classList.remove("hidden");
    renderReference();
  });
  document.getElementById("btnCloseRef").addEventListener("click", () => {
    document.getElementById("refModal").classList.add("hidden");
  });
  document.getElementById("refModal").addEventListener("click", (e) => {
    if (e.target.id === "refModal") document.getElementById("refModal").classList.add("hidden");
  });
  document.getElementById("refSearch").addEventListener("input", renderReference);
  document.getElementById("refFilterTabs").addEventListener("click", (e) => {
    const b = e.target.closest(".ref-tab");
    if (!b) return;
    state.refCategory = b.dataset.cat;
    document.querySelectorAll(".ref-tab").forEach((t) => t.classList.toggle("active", t === b));
    renderReference();
  });

  // ---- Tutorial Modal ----
  function renderTutorial(index = state.tutIndex) {
    const lessons = window.TUTORIAL_8086 || [];
    if (!lessons.length) return;
    state.tutIndex = Math.max(0, Math.min(lessons.length - 1, index));
    const lesson = lessons[state.tutIndex];

    const sidebar = document.getElementById("tutSidebar");
    sidebar.innerHTML = lessons.map((l, i) => `
      <button class="tut-nav-item${i === state.tutIndex ? " active" : ""}" data-idx="${i}">
        <span class="tut-nav-title">${escapeHtml(l.title)}</span>
        <span class="tut-nav-badge">${escapeHtml(l.badge)}</span>
      </button>
    `).join("");

    document.getElementById("tutProgress").textContent = `Lesson ${state.tutIndex + 1} / ${lessons.length}`;
    document.getElementById("btnTutPrev").disabled = state.tutIndex === 0;
    document.getElementById("btnTutNext").disabled = state.tutIndex === lessons.length - 1;

    const sectionsHtml = lesson.sections.map((s) => `
      <div class="tut-section">
        <h4>${escapeHtml(s.heading)}</h4>
        ${s.html}
      </div>
    `).join("");

    const tryHtml = lesson.tryCode ? `
      <div class="tut-try-box">
        <div class="tut-try-head">
          <span>${escapeHtml(lesson.tryTitle || "Hands-On Example")}</span>
          <button class="btn btn-run btn-xs" id="btnTutTryInline">&#9654; Load in Editor</button>
        </div>
        <pre class="tut-code">${escapeHtml(lesson.tryCode.trim())}</pre>
      </div>
    ` : "";

    const content = document.getElementById("tutContent");
    content.innerHTML = `
      <span class="tut-lesson-badge">${escapeHtml(lesson.badge)}</span>
      <h3 class="tut-lesson-title">${escapeHtml(lesson.title)}</h3>
      <p class="tut-lesson-summary">${escapeHtml(lesson.summary)}</p>
      ${sectionsHtml}
      ${tryHtml}
    `;
    content.scrollTop = 0;

    // Wire inline Try button
    const inlineBtn = document.getElementById("btnTutTryInline");
    if (inlineBtn) inlineBtn.addEventListener("click", loadTutorialSnippet);

    // Wire interactive Seg:Offset calculator in Lesson 3
    const calcSeg = document.getElementById("calcSeg");
    const calcOff = document.getElementById("calcOff");
    if (calcSeg && calcOff) {
      const updateCalc = () => {
        const seg = parseInt(calcSeg.value.replace(/[^0-9a-f]/gi, "") || "0", 16) & 0xFFFF;
        const off = parseInt(calcOff.value.replace(/[^0-9a-f]/gi, "") || "0", 16) & 0xFFFF;
        const phys = ((seg << 4) + off) & 0xFFFFF;
        document.getElementById("calcPhys").textContent = "0x" + hex(phys, 5);
        document.getElementById("calcMath").textContent = `(0x${hex(seg << 4, 5)} + 0x${hex(off, 4)})`;
      };
      calcSeg.addEventListener("input", updateCalc);
      calcOff.addEventListener("input", updateCalc);
    }
  }

  function loadTutorialSnippet() {
    const lesson = (window.TUTORIAL_8086 || [])[state.tutIndex];
    if (!lesson || !lesson.tryCode) return;
    stopRun();
    editor.value = lesson.tryCode;
    state.breakpoints.clear();
    syncEditor();
    if (lesson.tryTab) switchTab("center", lesson.tryTab);
    document.getElementById("tutModal").classList.add("hidden");
    doAssemble();
    log("info", `Loaded ${lesson.title} — press Step (F7) or Run (F5)!`);
  }

  document.getElementById("btnTutorial").addEventListener("click", () => {
    document.getElementById("tutModal").classList.remove("hidden");
    renderTutorial(state.tutIndex);
  });
  document.getElementById("btnCloseTut").addEventListener("click", () => {
    document.getElementById("tutModal").classList.add("hidden");
  });
  document.getElementById("tutModal").addEventListener("click", (e) => {
    if (e.target.id === "tutModal") document.getElementById("tutModal").classList.add("hidden");
  });
  document.getElementById("tutSidebar").addEventListener("click", (e) => {
    const btn = e.target.closest(".tut-nav-item");
    if (btn) renderTutorial(parseInt(btn.dataset.idx, 10));
  });
  document.getElementById("btnTutPrev").addEventListener("click", () => renderTutorial(state.tutIndex - 1));
  document.getElementById("btnTutNext").addEventListener("click", () => renderTutorial(state.tutIndex + 1));
  document.getElementById("btnTutTry").addEventListener("click", loadTutorialSnippet);

  // ---- Resizable, Collapsible & Expandable Workspace Panels ----
  const workspaceEl = document.getElementById("workspace");
  const panelLeftEl = document.getElementById("panelLeft");
  const panelRightEl = document.getElementById("panelRight");
  const resizerLeftEl = document.getElementById("resizerLeft");
  const resizerRightEl = document.getElementById("resizerRight");
  const btnToggleLeft = document.getElementById("btnToggleLeft");
  const btnRestoreLeft = document.getElementById("btnRestoreLeft");
  const btnToggleRight = document.getElementById("btnToggleRight");
  const btnRestoreRight = document.getElementById("btnRestoreRight");
  const btnExpandScreen = document.getElementById("btnExpandScreen");

  function syncPanelButtons() {
    const expanded = workspaceEl.classList.contains("screen-expanded");
    const leftClosed = panelLeftEl.classList.contains("is-collapsed");
    const rightClosed = panelRightEl.classList.contains("is-collapsed");
    resizerLeftEl.classList.toggle("is-hidden", leftClosed || expanded);
    resizerRightEl.classList.toggle("is-hidden", rightClosed || expanded);
    btnRestoreLeft.classList.toggle("hidden", !leftClosed || expanded);
    btnRestoreRight.classList.toggle("hidden", !rightClosed || expanded);
    btnExpandScreen.classList.toggle("is-expanded", expanded);
    btnExpandScreen.innerHTML = expanded ? "&#x2715; Restore" : "&#x26F6; Bigger";
    syncEditor();
    peripherals.textDirty = true;
    peripherals.renderAll();
  }

  btnToggleLeft.addEventListener("click", () => {
    panelLeftEl.classList.add("is-collapsed");
    syncPanelButtons();
  });
  btnRestoreLeft.addEventListener("click", () => {
    panelLeftEl.classList.remove("is-collapsed");
    syncPanelButtons();
  });
  btnToggleRight.addEventListener("click", () => {
    panelRightEl.classList.add("is-collapsed");
    syncPanelButtons();
  });
  btnRestoreRight.addEventListener("click", () => {
    panelRightEl.classList.remove("is-collapsed");
    syncPanelButtons();
  });
  btnExpandScreen.addEventListener("click", () => {
    workspaceEl.classList.toggle("screen-expanded");
    syncPanelButtons();
  });

  function setupResizer(resizer, side) {
    resizer.addEventListener("mousedown", (e) => {
      e.preventDefault();
      resizer.classList.add("dragging");
      const startX = e.clientX;
      const totalW = workspaceEl.getBoundingClientRect().width;
      const startLeft = panelLeftEl.getBoundingClientRect().width;
      const startRight = panelRightEl.getBoundingClientRect().width;
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        if (side === "left") {
          const maxLeft = Math.max(260, totalW - (panelRightEl.classList.contains("is-collapsed") ? 0 : startRight) - 290);
          const next = Math.max(240, Math.min(maxLeft, startLeft + dx));
          workspaceEl.style.setProperty("--left-w", next + "px");
        } else {
          const maxRight = Math.max(260, totalW - (panelLeftEl.classList.contains("is-collapsed") ? 0 : startLeft) - 290);
          const next = Math.max(250, Math.min(maxRight, startRight - dx));
          workspaceEl.style.setProperty("--right-w", next + "px");
        }
        updateActiveLine();
      };

      const onUp = () => {
        resizer.classList.remove("dragging");
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        syncEditor();
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    });
  }

  setupResizer(resizerLeftEl, "left");
  setupResizer(resizerRightEl, "right");

  // ---- Horizontal Sub-Section Resizers (Console & Memory) ----
  function setupVerticalResizer(resizer, targetEl, minH, maxRatio) {
    if (!resizer || !targetEl) return;
    resizer.addEventListener("mousedown", (e) => {
      e.preventDefault();
      resizer.classList.add("dragging");
      const startY = e.clientY;
      const startH = targetEl.getBoundingClientRect().height;
      const parentH = targetEl.parentElement.getBoundingClientRect().height;
      document.body.style.cursor = "row-resize";
      document.body.style.userSelect = "none";

      const onMove = (ev) => {
        const dy = startY - ev.clientY;
        const maxH = Math.max(minH + 40, parentH * maxRatio);
        const next = Math.max(minH, Math.min(maxH, startH + dy));
        targetEl.style.height = next + "px";
        targetEl.style.flex = "0 0 " + next + "px";
      };

      const onUp = () => {
        resizer.classList.remove("dragging");
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        syncEditor();
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    });
  }

  setupVerticalResizer(
    document.getElementById("resizerConsole"),
    document.getElementById("consolePane"),
    80,
    0.7
  );
  setupVerticalResizer(
    document.getElementById("resizerMem"),
    document.getElementById("memSection"),
    100,
    0.85
  );

  window.addEventListener("resize", () => {
    syncEditor();
    updateActiveLine();
  });

  // ---- Wire Topbar & Utility Buttons ----
  document.getElementById("btnAssemble").addEventListener("click", () => doAssemble());
  btnRun.addEventListener("click", () => {
    if (state.running) stopRun();
    else {
      if (cpu.halted) doAssemble();
      startRun();
    }
  });
  document.getElementById("btnStep").addEventListener("click", () => { stopRun(); stepOnce(true); updateAllUI(); });
  document.getElementById("btnStepOver").addEventListener("click", () => { stopRun(); stepOver(); });
  document.getElementById("btnReset").addEventListener("click", () => { doAssemble(); });
  document.getElementById("btnClearConsole").addEventListener("click", clearConsole);
  document.getElementById("btnClearScreen").addEventListener("click", () => { cpu.clearTextScreen(); peripherals.renderTextScreen(); });
  document.getElementById("btnTextZoom").addEventListener("click", (e) => {
    const next = !peripherals.compactTextView;
    peripherals.setCompactTextView(next);
    e.currentTarget.innerHTML = next ? "Zoom: 40&times;14" : "Zoom: 80&times;25";
    e.currentTarget.classList.toggle("panel-expand-btn", next);
  });
  document.getElementById("btnClearGfx").addEventListener("click", () => { cpu.clearGfxScreen(); peripherals.renderGfxScreen(); });
  document.getElementById("btnIvtRefresh").addEventListener("click", renderIVT);

  document.getElementById("btnMemGo").addEventListener("click", () => {
    state.memViewAddr = parseMemAddr(document.getElementById("memAddrInput").value);
    renderMemory();
  });
  document.querySelectorAll(".preset-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.getElementById("memAddrInput").value = b.dataset.mem.toUpperCase();
      state.memViewAddr = parseMemAddr(b.dataset.mem);
      renderMemory();
    });
  });

  document.getElementById("btnPortWrite").addEventListener("click", () => {
    const p = parseInt(document.getElementById("portAddrInput").value.replace(/^0x/i, ""), 16);
    const v = parseInt(document.getElementById("portValInput").value.replace(/^0x/i, ""), 16);
    if (!Number.isNaN(p) && !Number.isNaN(v)) {
      cpu.out8(p, v);
      peripherals.renderHardware();
      renderPorts();
    }
  });

  // File actions
  document.getElementById("btnNew").addEventListener("click", () => {
    stopRun();
    editor.value = "; New 8086 Program\nORG 100h\n\nstart:\n    MOV AX, 1234h\n    HLT\n";
    syncEditor();
    doAssemble();
  });
  document.getElementById("btnOpen").addEventListener("click", () => document.getElementById("fileInput").click());
  document.getElementById("fileInput").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => { editor.value = reader.result; syncEditor(); doAssemble(); };
    reader.readAsText(f);
    e.target.value = "";
  });
  document.getElementById("btnSave").addEventListener("click", () => {
    const blob = new Blob([editor.value], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "program.asm";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  document.getElementById("btnExportBin").addEventListener("click", () => {
    if (!state.lastAsm || !state.lastAsm.ok) { log("warn", "Assemble cleanly before exporting .BIN."); return; }
    const blob = new Blob([state.lastAsm.bytes], { type: "application/octet-stream" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "program.bin";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // Global keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "F5") { e.preventDefault(); btnRun.click(); }
    else if (e.key === "F7") { e.preventDefault(); document.getElementById("btnStep").click(); }
    else if (e.key === "F8") { e.preventDefault(); document.getElementById("btnStepOver").click(); }
    else if (e.ctrlKey && e.key === "Enter") { e.preventDefault(); doAssemble(); }
    else if (e.ctrlKey && e.key.toLowerCase() === "r") { e.preventDefault(); doAssemble(); }
    else if (e.key === "Escape") {
      document.getElementById("refModal").classList.add("hidden");
      document.getElementById("tutModal").classList.add("hidden");
    }
  });

  // Populate Examples Dropdown
  EXAMPLES_8086.forEach((ex) => {
    const opt = document.createElement("option");
    opt.value = ex.id;
    opt.textContent = ex.title;
    exampleSelect.appendChild(opt);
  });

  function loadExample(id) {
    const ex = EXAMPLES_8086.find((x) => x.id === id);
    if (!ex) return;
    stopRun();
    editor.value = ex.code;
    state.breakpoints.clear();
    syncEditor();
    if (ex.tab) switchTab("center", ex.tab);
    doAssemble();
    exampleSelect.value = ex.id;
  }

  exampleSelect.addEventListener("change", () => {
    if (exampleSelect.value) loadExample(exampleSelect.value);
  });

  // Blinking CRT cursor
  setInterval(() => {
    peripherals.cursorBlink = !peripherals.cursorBlink;
    peripherals.textDirty = true;
    if (document.getElementById("center-terminal").classList.contains("active")) {
      peripherals.renderTextScreen();
    }
  }, 530);

  // ---- Boot ----
  speedSelect.value = "5";
  loadExample("hello");
  log("info", "8086 Studio initialized. Press Run (F5) or Step (F7) to execute.");
})();
