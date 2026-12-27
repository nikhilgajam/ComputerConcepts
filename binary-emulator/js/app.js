/* ============================================================================
   Reverse Engineering & Binary Studio — UI Controller & SVG Renderers
   Zero external dependencies · 100% offline file:// & GitHub Pages ready
   ============================================================================ */
(function () {
  "use strict";

  const E = window.BinaryEngines;
  const REF = window.BINARY_REFERENCE || [];
  const TUT = window.BINARY_TUTORIAL || [];
  const STORAGE_KEY = "binary_studio_tut_done_v1";

  const LABS = [
    { id: "hex",      key: "1", label: "Hex Dump, ASCII & Magic Signature Inspector" },
    { id: "elf",      key: "2", label: "ELF64 Binary Header & Section Explorer" },
    { id: "struct",   key: "3", label: "C Struct Alignment & Padding Optimizer" },
    { id: "stack",    key: "4", label: "Stack Frame & Calling Convention Visualizer" },
    { id: "overflow", key: "5", label: "Buffer Overflow & Memory Mitigations Lab" },
    { id: "bitwise",  key: "6", label: "x86-64 Bitwise, Shifts & Decompiler Puzzles" },
    { id: "vulns",    key: "7", label: "Format Strings, Integer Overflow & UAF" },
    { id: "pltgot",   key: "8", label: "Dynamic Linking: PLT, GOT & RELRO Tracer" }
  ];

  // App State
  const state = {
    view: "hex",
    hexBytes: [],
    hexSel: 0,
    elfMode: "exec",
    elfSel: "ehdr",
    structFields: E.STRUCT_PRESETS.classic.map((f) => ({ ...f })),
    stackAbi: "sysv",
    stackStep: 0,
    stackTimer: null,
    ovAslrSeed: 1,
    bwWidth: 32,
    bwSolved: {},
    uafStep: 0,
    pltRelro: "partial",
    pltStep: 0,
    tutIndex: 0,
    tutDone: loadTutDone(),
    palIndex: 0
  };

  function $(id) { return document.getElementById(id); }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function toast(msg, kind) {
    const wrap = $("toastWrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast " + (kind || "ok");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2800);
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

  // ── Navigation ─────────────────────────────────────────────────────────────

  function switchView(viewId) {
    if (!LABS.some((l) => l.id === viewId)) return;
    state.view = viewId;
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + viewId));
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === viewId));
    if (viewId === "stack") renderStack();
    if (viewId === "elf") renderElf();
    if (viewId === "struct") renderStruct();
    if (viewId === "overflow") renderOverflow();
    if (viewId === "pltgot") renderPltGot();
    if (viewId === "vulns") { renderIntOverflow(); renderUaf(); renderFormatStr(); }
    if (viewId === "bitwise") renderBitwise();
  }

  // ── LAB 1: Hex Dump & Magic Signature Inspector ────────────────────────────

  function loadHexPreset(key) {
    const p = E.HEX_PRESETS[key] || E.HEX_PRESETS.elf;
    $("hexInput").value = p.hex;
    parseAndRenderHex(true);
  }

  function parseAndRenderHex(resetSel) {
    const res = E.parseHexBytes($("hexInput").value);
    const errBox = $("hexError");
    if (res.error) {
      errBox.textContent = res.error;
      errBox.classList.remove("hidden");
      return;
    }
    errBox.classList.add("hidden");
    state.hexBytes = res.bytes;
    if (resetSel || state.hexSel >= state.hexBytes.length) state.hexSel = 0;
    renderHexView();
  }

  function renderHexView() {
    const bytes = state.hexBytes;
    const grid = $("hexGrid");
    $("hexKpiLen").textContent = bytes.length + " B";

    const magic = E.detectMagic(bytes);
    $("hexKpiMagic").textContent = magic.name;
    $("hexKpiMagic").className = "kpi-value " + (magic.matched ? "ok" : "warn");
    $("hexKpiMagicSub").textContent = magic.matched ? magic.sigHex : "No known signature";
    $("magicBox").className = "callout mt-12 " + (magic.matched ? "ok" : "warn");
    $("magicBox").innerHTML = magic.matched
      ? `<strong>Detected: ${escHtml(magic.name)}</strong> (<code>${escHtml(magic.ext)}</code>) &mdash; ${escHtml(magic.desc)}. Magic bytes: <code>${escHtml(magic.sigHex)}</code>`
      : `<strong>${escHtml(magic.name)}:</strong> ${escHtml(magic.desc)}`;

    if (bytes.length === 0) {
      grid.innerHTML = `<div class="muted">Enter hex bytes above to inspect.</div>`;
      $("hexDecodeBody").innerHTML = "";
      $("hexSingleKv").innerHTML = "";
      return;
    }

    const sel = Math.max(0, Math.min(bytes.length - 1, state.hexSel));
    const rows = [];
    for (let i = 0; i < bytes.length; i += 16) {
      const slice = bytes.slice(i, i + 16);
      let hexHtml = "";
      let ascHtml = "";
      for (let j = 0; j < 16; j++) {
        if (j === 8) hexHtml += `<span class="hex-sep"></span>`;
        const idx = i + j;
        if (idx < bytes.length) {
          const b = slice[j];
          const cls = idx === sel ? "sel" : (idx > sel && idx < sel + 4 ? "win" : (b === 0 ? "zero" : ""));
          hexHtml += `<span class="hb ${cls}" data-off="${idx}">${E.toHex(b, 2)}</span>`;
          ascHtml += `<span class="ac ${cls}" data-off="${idx}">${escHtml(E.formatAsciiChar(b))}</span>`;
        } else {
          hexHtml += `<span class="hb" style="visibility:hidden">00</span>`;
        }
      }
      rows.push(`<div class="hex-row"><span class="hex-off">0x${E.toHex(i, 4)}</span><div class="hex-bytes">${hexHtml}</div><div class="hex-ascii">${ascHtml}</div></div>`);
    }
    grid.innerHTML = rows.join("");

    // Click handlers for byte/ASCII sync
    grid.querySelectorAll("[data-off]").forEach((el) => {
      el.addEventListener("click", () => {
        state.hexSel = Number(el.dataset.off);
        renderHexView();
      });
    });

    // Decode inspector
    const dec = E.decodeAtOffset(bytes, sel);
    $("hexKpiOff").textContent = "0x" + E.toHex(sel, 2);
    $("hexKpiByte").textContent = dec.byteHex;
    $("hexKpiBin").textContent = dec.binary;
    $("hexWinBadge").textContent = `0x${E.toHex(sel, 2)}..0x${E.toHex(Math.min(bytes.length - 1, sel + 3), 2)}`;

    $("hexSingleKv").innerHTML = `
      <div><span>Raw 4-Byte Window</span><code>${escHtml(dec.rawWindow4)}</code></div>
      <div><span>ASCII Char</span><code>${escHtml(dec.ascii)}</code></div>
      <div><span>Binary (8-bit)</span><code>${dec.binary}</code></div>
      <div><span>uint8 / int8</span><code>${dec.uint8} / ${dec.int8}</code></div>
    `;

    const fmt = (v) => (v === null ? "—" : String(v));
    const fmtF = (v) => {
      if (v === null) return "—";
      if (Number.isNaN(v)) return "NaN";
      if (!Number.isFinite(v)) return v > 0 ? "+Inf" : "-Inf";
      return Math.abs(v) < 1e-4 && v !== 0 ? v.toExponential(4) : Number(v.toPrecision(7)).toString();
    };

    $("hexDecodeBody").innerHTML = `
      <tr><td>uint8</td><td class="num">${dec.uint8}</td><td class="num">${dec.uint8}</td></tr>
      <tr><td>int8</td><td class="num">${dec.int8}</td><td class="num">${dec.int8}</td></tr>
      <tr><td>uint16</td><td class="num">${fmt(dec.le.uint16)}</td><td class="num">${fmt(dec.be.uint16)}</td></tr>
      <tr><td>int16</td><td class="num">${fmt(dec.le.int16)}</td><td class="num">${fmt(dec.be.int16)}</td></tr>
      <tr><td>uint32</td><td class="num">${fmt(dec.le.uint32)}</td><td class="num">${fmt(dec.be.uint32)}</td></tr>
      <tr><td>int32</td><td class="num">${fmt(dec.le.int32)}</td><td class="num">${fmt(dec.be.int32)}</td></tr>
      <tr><td>hex32</td><td class="num">${fmt(dec.le.hex32)}</td><td class="num">${fmt(dec.be.hex32)}</td></tr>
      <tr><td>float32</td><td class="num">${fmtF(dec.le.float32)}</td><td class="num">${fmtF(dec.be.float32)}</td></tr>
      <tr><td>ASCII</td><td class="num" colspan="2">${escHtml(dec.ascii)}</td></tr>
      <tr><td>Binary</td><td class="num" colspan="2">${dec.binary}</td></tr>
    `;
  }

  // ── LAB 2: ELF64 Explorer ──────────────────────────────────────────────────

  function renderElf() {
    const model = E.getElfModel(state.elfMode);
    $("btnElfExec").classList.toggle("active", state.elfMode === "exec");
    $("btnElfPie").classList.toggle("active", state.elfMode === "pie");

    const svg = $("elfSvg");
    const boxW = 92;
    const gap = 7;
    let x = 18;
    const parts = [
      `<text x="18" y="22" fill="#94a3b8" font-family="Consolas, monospace" font-size="11">OFFSET 0x0000 &rarr; END OF ELF64 BINARY (${model.mode === "pie" ? "ET_DYN / PIE" : "ET_EXEC / Fixed Base"})</text>`
    ];
    model.sections.forEach((sec) => {
      const active = sec.id === state.elfSel;
      const fill = active ? sec.color : "#141b27";
      const txt = active ? "#06101b" : "#f1f5f9";
      const sub = active ? "#0f172a" : "#94a3b8";
      parts.push(`
        <g class="elf-region" data-sec="${sec.id}">
          <rect x="${x}" y="36" width="${boxW}" height="74" rx="6" fill="${fill}" stroke="${sec.color}" stroke-width="${active ? 2.5 : 1.3}"/>
          <text x="${x + boxW / 2}" y="63" text-anchor="middle" fill="${txt}" font-family="Consolas, monospace" font-size="11.5" font-weight="700">${escHtml(sec.short)}</text>
          <text x="${x + boxW / 2}" y="81" text-anchor="middle" fill="${sub}" font-family="Consolas, monospace" font-size="9.5">0x${sec.fileOff.toString(16).toUpperCase()}</text>
          <text x="${x + boxW / 2}" y="97" text-anchor="middle" fill="${sub}" font-family="Consolas, monospace" font-size="10" font-weight="700">${sec.perms}</text>
        </g>
      `);
      if (sec.id !== "shdr") {
        parts.push(`<line x1="${x + boxW}" y1="73" x2="${x + boxW + gap}" y2="73" stroke="#475569" stroke-width="1.5"/>`);
      }
      x += boxW + gap;
    });
    parts.push(`<text x="18" y="128" fill="#64748b" font-family="Consolas, monospace" font-size="10">Click any block to inspect its role, offset, virtual address, and memory permissions.</text>`);
    svg.innerHTML = parts.join("");

    svg.querySelectorAll("[data-sec]").forEach((g) => {
      g.addEventListener("click", () => {
        state.elfSel = g.dataset.sec;
        renderElf();
      });
    });

    const cur = model.sections.find((s) => s.id === state.elfSel) || model.sections[0];
    $("elfDetailBox").innerHTML = `
      <strong>${escHtml(cur.label)}</strong> &middot;
      File Offset: <code>0x${cur.fileOff.toString(16).toUpperCase()}</code> &middot;
      Size: <code>${cur.size} B</code> &middot;
      VirtAddr: <code>${escHtml(cur.vaddr)}</code> &middot;
      Perms: <code>${cur.perms}</code><br>
      ${escHtml(cur.summary)}
      <ul style="margin:6px 0 0 18px">${cur.details.map((d) => `<li>${escHtml(d)}</li>`).join("")}</ul>
    `;

    $("elfHeaderBody").innerHTML = model.headerFields.map((f) => `
      <tr>
        <td><code>${escHtml(f.field)}</code></td>
        <td class="muted">${escHtml(f.offset)}</td>
        <td><strong>${escHtml(f.value)}</strong></td>
        <td class="small muted">${escHtml(f.desc)}</td>
      </tr>
    `).join("");

    $("elfPermBody").innerHTML = model.segments.map((seg) => {
      const cls = seg.flags === "R-X" ? "perm-rx" : seg.flags === "RW-" ? "perm-rw" : seg.flags === "R--" ? "perm-r" : "perm-none";
      return `
        <tr>
          <td><strong>${escHtml(seg.type)}</strong></td>
          <td><code>${escHtml(seg.vaddr)}</code></td>
          <td><span class="perm-badge ${cls}">${seg.flags}</span></td>
          <td class="small muted">${escHtml(seg.note)}</td>
        </tr>`;
    }).join("");
  }

  // ── LAB 3: C Struct Alignment & Padding Optimizer ──────────────────────────

  function renderStruct(savedMsg) {
    const layout = E.computeStructLayout(state.structFields);
    $("structKpiTotal").textContent = layout.totalSize + " B";
    $("structKpiAlign").textContent = `alignof = ${layout.structAlign}`;
    $("structKpiData").textContent = layout.dataBytes + " B";
    $("structKpiPad").textContent = layout.paddingBytes + " B";
    $("structKpiTail").textContent = `incl. ${layout.tailPadding} B tail`;
    $("structKpiWaste").textContent = layout.wastedPct.toFixed(1) + "%";
    $("structKpiWaste").className = "kpi-value " + (layout.wastedPct === 0 ? "ok" : layout.wastedPct < 30 ? "warn" : "err");
    if (savedMsg) {
      $("structKpiSaved").textContent = savedMsg;
    } else {
      const opt = E.computeStructLayout(E.optimizeStructFields(state.structFields));
      const diff = layout.totalSize - opt.totalSize;
      $("structKpiSaved").textContent = diff > 0 ? `Can save ${diff} B!` : "Already optimal!";
    }

    // SVG byte grid (8 bytes per row)
    const rows = Math.max(1, Math.ceil(layout.totalSize / 8));
    const cellW = 76;
    const cellH = 38;
    const padL = 56;
    const padT = 26;
    const svgH = padT + rows * (cellH + 8) + 12;
    const svg = $("structSvg");
    svg.setAttribute("viewBox", `0 0 720 ${svgH}`);

    const parts = [];
    for (let c = 0; c < 8; c++) {
      parts.push(`<text x="${padL + c * (cellW + 4) + cellW / 2}" y="16" text-anchor="middle" fill="#64748b" font-family="Consolas, monospace" font-size="10">+${c}</text>`);
    }
    for (let r = 0; r < rows; r++) {
      const y = padT + r * (cellH + 8);
      parts.push(`<text x="10" y="${y + 23}" fill="#94a3b8" font-family="Consolas, monospace" font-size="11">0x${E.toHex(r * 8, 2)}</text>`);
      for (let c = 0; c < 8; c++) {
        const off = r * 8 + c;
        const x = padL + c * (cellW + 4);
        const slot = layout.slots[off];
        if (!slot) {
          parts.push(`<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="4" fill="#0b0f17" stroke="#1e293b" stroke-dasharray="3 3"/>`);
        } else if (slot.kind === "pad" || slot.kind === "tail") {
          const stroke = slot.kind === "tail" ? "#fb923c" : "#fbbf24";
          const fill = slot.kind === "tail" ? "rgba(251,146,60,0.16)" : "rgba(251,191,36,0.14)";
          parts.push(`
            <rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="4" fill="${fill}" stroke="${stroke}" stroke-dasharray="4 2"/>
            <text x="${x + cellW / 2}" y="${y + 23}" text-anchor="middle" fill="${stroke}" font-family="Consolas, monospace" font-size="10" font-weight="700">${slot.label}</text>
          `);
        } else {
          parts.push(`
            <rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="4" fill="#141b27" stroke="${slot.color}" stroke-width="1.6"/>
            <rect x="${x}" y="${y}" width="${cellW}" height="5" rx="2" fill="${slot.color}"/>
            <text x="${x + cellW / 2}" y="${y + 22}" text-anchor="middle" fill="#f8fafc" font-family="Consolas, monospace" font-size="10.5" font-weight="700">${escHtml(slot.fieldName.slice(0, 8))}</text>
            <text x="${x + cellW / 2}" y="${y + 33}" text-anchor="middle" fill="#94a3b8" font-family="Consolas, monospace" font-size="8.5">[${slot.byteIdx}/${slot.size}]</text>
          `);
        }
      }
    }
    svg.innerHTML = parts.join("");

    // Generated C code
    const lines = ["struct Layout {"];
    layout.fields.forEach((f) => {
      if (f.padBefore > 0) lines.push(`  /* +${f.padBefore}B internal padding */`);
      const decl = f.count > 1 ? `${E.C_TYPES[f.type].label} ${f.name}[${f.count}];` : `${E.C_TYPES[f.type].label} ${f.name};`;
      lines.push(`  ${decl.padEnd(22)} // offset ${String(f.offset).padStart(2)} (size ${f.size}, align ${f.align})`);
    });
    if (layout.tailPadding > 0) lines.push(`  /* +${layout.tailPadding}B tail padding */`);
    lines.push(`}; // sizeof = ${layout.totalSize}, alignof = ${layout.structAlign}, wasted = ${layout.paddingBytes}B (${layout.wastedPct.toFixed(1)}%)`);
    $("structCode").textContent = lines.join("\n");

    // Field editor list
    $("structFieldList").innerHTML = state.structFields.map((f, idx) => {
      const spec = E.C_TYPES[f.type] || E.C_TYPES.int;
      const countLbl = (f.count || 1) > 1 ? `[${f.count}]` : "";
      return `
        <div class="struct-row-item">
          <div><span class="struct-dot" style="background:${spec.color}"></span><code>${escHtml(f.name)}</code></div>
          <span class="small muted mono">${spec.label}${countLbl}</span>
          <span class="small muted mono">${spec.size * (f.count || 1)}B</span>
          <div class="btn-group">
            <button class="btn btn-ghost btn-xs" data-smove="${idx}:-1" ${idx === 0 ? "disabled" : ""} title="Move up">&uarr;</button>
            <button class="btn btn-ghost btn-xs" data-smove="${idx}:1" ${idx === state.structFields.length - 1 ? "disabled" : ""} title="Move down">&darr;</button>
            <button class="btn btn-danger btn-xs" data-sdel="${idx}" title="Remove">&times;</button>
          </div>
        </div>`;
    }).join("");

    $("structFieldList").querySelectorAll("[data-smove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [iStr, dStr] = btn.dataset.smove.split(":");
        const i = Number(iStr);
        const j = i + Number(dStr);
        if (j < 0 || j >= state.structFields.length) return;
        const arr = state.structFields;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        renderStruct();
      });
    });
    $("structFieldList").querySelectorAll("[data-sdel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.structFields.splice(Number(btn.dataset.sdel), 1);
        renderStruct();
      });
    });
  }

  // ── LAB 4: Stack Frame & Calling Convention Visualizer ─────────────────────

  function stopStackPlay() {
    if (state.stackTimer) {
      clearInterval(state.stackTimer);
      state.stackTimer = null;
      $("btnStackPlay").innerHTML = "&#9654; Play";
    }
  }

  function renderStack() {
    const steps = E.getStackSteps(state.stackAbi);
    state.stackStep = Math.max(0, Math.min(steps.length - 1, state.stackStep));
    const cur = steps[state.stackStep];

    $("btnAbiSysv").classList.toggle("active", state.stackAbi === "sysv");
    $("btnAbiCdecl").classList.toggle("active", state.stackAbi === "cdecl");
    $("stackStepTitle").textContent = cur.title;
    $("stackDesc").innerHTML = `<strong>${escHtml(state.stackAbi === "sysv" ? "System V AMD64" : "x86 cdecl")}:</strong> ${escHtml(cur.desc)}`;
    $("stackAsm").textContent = cur.asm;

    $("stackPhasePills").innerHTML = steps.map((s, idx) =>
      `<button class="step-pill ${idx === state.stackStep ? "active" : ""}" data-sstep="${idx}">${escHtml(s.title)}</button>`
    ).join("");
    $("stackPhasePills").querySelectorAll("[data-sstep]").forEach((b) => {
      b.addEventListener("click", () => { stopStackPlay(); state.stackStep = Number(b.dataset.sstep); renderStack(); });
    });

    $("stackRegs").innerHTML = Object.entries(cur.regs).map(([k, v]) =>
      `<div class="reg-pill ${cur.changed.includes(k) ? "changed" : ""}"><span>${k}</span><strong>${escHtml(v)}</strong></div>`
    ).join("");

    // SVG stack diagram
    const kindColor = {
      caller: "#475569", arg: "#38bdf8", ret: "#fb7185", saved: "#c084fc",
      local: "#34d399", pad: "#fbbf24", freed: "#334155"
    };
    const svg = $("stackSvg");
    const rowH = 40;
    const startY = 36;
    const parts = [
      `<text x="16" y="22" fill="#94a3b8" font-family="Consolas, monospace" font-size="11">HIGH ADDRESS &uarr;   (Stack grows DOWNWARD toward lower addresses)</text>`
    ];
    cur.frames.forEach((f, idx) => {
      const y = startY + idx * (rowH + 6);
      const col = kindColor[f.kind] || "#38bdf8";
      const dash = f.kind === "freed" ? 'stroke-dasharray="4 3"' : "";
      parts.push(`
        <text x="16" y="${y + 24}" fill="#94a3b8" font-family="Consolas, monospace" font-size="10.5">${escHtml(f.addr)}</text>
        <rect x="138" y="${y}" width="320" height="${rowH}" rx="5" fill="#141b27" stroke="${col}" stroke-width="1.6" ${dash}/>
        <text x="150" y="${y + 17}" fill="${col}" font-family="Consolas, monospace" font-size="11" font-weight="700">${escHtml(f.label)}</text>
        <text x="150" y="${y + 32}" fill="#e2e8f0" font-family="Consolas, monospace" font-size="11">${escHtml(f.val)}</text>
      `);
      const ptrs = [];
      if (f.sp) ptrs.push(state.stackAbi === "cdecl" ? "ESP" : "RSP");
      if (f.bp) ptrs.push(state.stackAbi === "cdecl" ? "EBP" : "RBP");
      if (ptrs.length) {
        parts.push(`<text x="470" y="${y + 24}" fill="#fbbf24" font-family="Consolas, monospace" font-size="11.5" font-weight="700">&larr; ${ptrs.join(" / ")}</text>`);
      }
    });
    parts.push(`<text x="16" y="${startY + cur.frames.length * (rowH + 6) + 18}" fill="#64748b" font-family="Consolas, monospace" font-size="10.5">LOW ADDRESS &darr;</text>`);
    svg.innerHTML = parts.join("");
  }

  // ── LAB 5: Buffer Overflow & Mitigations (Defensive) ───────────────────────

  function renderOverflow() {
    const len = Number($("ovLenSlider").value) || 0;
    const res = E.simulateOverflow({
      inputLen: len,
      canary: $("ovCanary").checked,
      nx: $("ovNx").checked,
      aslr: $("ovAslr").checked,
      safeStrncpy: $("ovSafe").checked,
      aslrSeed: state.ovAslrSeed
    });

    $("ovLenVal").textContent = len;
    $("ovKpiLen").textContent = len + " B";
    $("ovKpiWritten").textContent = res.effectiveLen + " B";
    $("ovKpiMode").textContent = res.safeStrncpy ? "Safe strncpy(buf,src,7)" : "Unsafe strcpy()";
    $("ovKpiStack").textContent = res.stackAddr;
    $("ovKpiLibc").textContent = "libc: " + res.libcAddr;
    $("ovKpiOut").textContent = res.status;
    $("ovKpiOut").className = "kpi-value " + res.statusClass;
    $("ovStatusBadge").textContent = res.status;
    $("ovStatusBadge").className = "status-badge " + (res.statusClass === "ok" ? "" : res.statusClass);
    $("ovMessage").textContent = res.message;
    $("ovMessage").className = "callout mb-12 " + res.statusClass;

    // SVG memory strip
    const svg = $("ovSvg");
    const totalW = 640;
    const totalBytes = res.regions.reduce((s, r) => s + r.size, 0);
    let x = 20;
    const parts = [
      `<text x="20" y="22" fill="#94a3b8" font-family="Consolas, monospace" font-size="11">STACK FRAME @ ${res.stackAddr} &nbsp;|&nbsp; NX/DEP: ${res.nxEnabled ? "ON (RW-)" : "OFF (RWX!)"} &nbsp;|&nbsp; ASLR: ${res.aslrEnabled ? "ON" : "OFF (Fixed)"}</text>`
    ];
    res.regions.forEach((reg) => {
      const w = Math.max(82, Math.floor((reg.size / totalBytes) * totalW) - 4);
      const fillRatio = reg.size > 0 ? Math.min(1, reg.bytesWritten / reg.size) : 0;
      const borderCol = reg.corrupted ? "#fb7185" : (reg.id === "canary" ? "#34d399" : reg.id === "ret" ? "#c084fc" : "#38bdf8");
      const fillCol = reg.corrupted ? "rgba(251,113,133,0.38)" : "rgba(56,189,248,0.22)";
      parts.push(`
        <rect x="${x}" y="38" width="${w}" height="76" rx="5" fill="#141b27" stroke="${borderCol}" stroke-width="${reg.corrupted ? 2.4 : 1.4}"/>
        ${fillRatio > 0 ? `<rect x="${x + 2}" y="40" width="${Math.max(4, Math.floor((w - 4) * fillRatio))}" height="72" rx="4" fill="${fillCol}"/>` : ""}
        <text x="${x + w / 2}" y="68" text-anchor="middle" fill="#f8fafc" font-family="Consolas, monospace" font-size="11" font-weight="700">${escHtml(reg.label)}</text>
        <text x="${x + w / 2}" y="88" text-anchor="middle" fill="${reg.corrupted ? "#fecdd3" : "#94a3b8"}" font-family="Consolas, monospace" font-size="10">${reg.corrupted ? "OVERWRITTEN!" : reg.bytesWritten + "/" + reg.size + " B"}</text>
        <text x="${x + w / 2}" y="132" text-anchor="middle" fill="#64748b" font-family="Consolas, monospace" font-size="9.5">+${reg.start}</text>
      `);
      x += w + 6;
    });
    svg.innerHTML = parts.join("");
  }

  // ── LAB 6: Bitwise Workbench & Decompiler Puzzles ──────────────────────────

  function renderBitwise() {
    const r = E.computeBitwise($("bwOp").value, $("bwA").value, $("bwB").value, $("bwShift").value, state.bwWidth);
    $("btnBw32").classList.toggle("active", state.bwWidth === 32);
    $("btnBw64").classList.toggle("active", state.bwWidth === 64);

    $("bwKpiHex").textContent = r.resHex;
    $("bwKpiFormula").textContent = r.formula;
    $("bwKpiDec").textContent = r.resUnsigned;
    $("bwKpiSigned").textContent = "signed: " + r.resSigned;
    $("bwKpiPop").textContent = r.popcount;
    $("bwKpiZeros").textContent = `${r.clz} / ${r.ctz}`;
    $("bwKpiPow2").textContent = `isPowerOf2: ${r.isPowerOf2}`;

    const groupedRes = r.resBin.replace(/(.{8})/g, "$1 ").trim();
    $("bwResBin").textContent = `RESULT (${r.width}-bit): ${groupedRes}`;

    // Clickable bit buttons for Operand A (show nibbles grouped)
    const aBits = r.aBin;
    const html = [];
    for (let i = 0; i < aBits.length; i += 8) {
      const bitPos = aBits.length - 1 - i;
      let inner = "";
      for (let j = 0; j < 8; j++) {
        const idx = i + j;
        const pos = aBits.length - 1 - idx;
        const on = aBits[idx] === "1";
        inner += `<button class="bit-btn ${on ? "on" : ""}" data-bpos="${pos}" title="Toggle bit ${pos}">${on ? "1" : "0"}</button>`;
      }
      html.push(`<div class="bit-grp"><div style="display:flex;gap:2px">${inner}</div><span class="bit-grp-lbl">${bitPos}..${bitPos - 7}</span></div>`);
    }
    $("bwBitGrid").innerHTML = html.join("");
    $("bwBitGrid").querySelectorAll("[data-bpos]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pos = BigInt(btn.dataset.bpos);
        const curA = BigInt(r.aHex);
        const nextA = curA ^ (1n << pos);
        $("bwA").value = "0x" + nextA.toString(16).toUpperCase().padStart(state.bwWidth / 4, "0");
        renderBitwise();
      });
    });
  }

  function renderPuzzles() {
    const grid = $("puzzleGrid");
    const solvedCount = Object.values(state.bwSolved).filter((s) => s.correct).length;
    $("puzzleScore").textContent = `${solvedCount} / ${E.DECOMPILER_PUZZLES.length} solved`;

    grid.innerHTML = E.DECOMPILER_PUZZLES.map((p) => {
      const picked = state.bwSolved[p.id];
      const opts = p.options.map((o) => {
        let cls = "";
        if (picked) {
          if (o.id === p.answer) cls = "correct";
          else if (o.id === picked.choice && !picked.correct) cls = "wrong";
        }
        return `<button class="puzzle-opt ${cls}" data-pid="${p.id}" data-oid="${o.id}">${escHtml(o.code)}</button>`;
      }).join("");
      return `
        <div class="card">
          <div class="card-head">
            <span>${escHtml(p.title)}</span>
            <span class="tag">${escHtml(p.level)}</span>
          </div>
          <div class="card-body">
            <pre class="code-block mt-0">${escHtml(p.asm)}</pre>
            <div style="display:flex;flex-direction:column;gap:5px;margin-top:8px">${opts}</div>
            ${picked ? `<div class="callout ${picked.correct ? "ok" : "warn"} mt-8"><strong>${picked.correct ? "Exact Match!" : "Not quite — correct answer highlighted."}</strong> ${escHtml(p.explanation)}</div>` : ""}
          </div>
        </div>`;
    }).join("");

    grid.querySelectorAll("[data-pid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = E.DECOMPILER_PUZZLES.find((x) => x.id === btn.dataset.pid);
        if (!p) return;
        const ok = btn.dataset.oid === p.answer;
        state.bwSolved[p.id] = { choice: btn.dataset.oid, correct: ok };
        renderPuzzles();
        toast(ok ? "Correct decompilation!" : "Check the explanation below.", ok ? "ok" : "warn");
      });
    });
  }

  // ── LAB 7: Integer Overflow, UAF & Format String ───────────────────────────

  function renderIntOverflow() {
    const r = E.simulateIntOverflow($("intType").value, $("intOp").value, $("intA").value, $("intB").value);
    const out = $("intOut");
    out.className = "callout mb-8 " + (r.overflowed ? "err" : "ok");
    out.innerHTML = `
      <strong>${escHtml(r.type)}:</strong> <code>${r.a} ${r.op} ${r.b}</code> =
      mathematical <code>${r.exact}</code> &rarr; stored result <strong><code>${r.wrapped}</code></strong>
      (<code>${r.hex}</code>, <code>0b${r.bin}</code>) &middot;
      <span class="tag ${r.overflowed ? "err" : "ok"}">${escHtml(r.flagLabel)}</span>
      <div class="small muted mt-8">Valid range for ${r.type}: [${r.min}, ${r.max}].</div>
    `;
  }

  function renderUaf() {
    const steps = E.getUafSteps($("uafSafe").checked);
    state.uafStep = Math.max(0, Math.min(steps.length - 1, state.uafStep));
    const cur = steps[state.uafStep];
    $("uafStepLbl").textContent = `Step ${cur.step} / ${steps.length}`;
    $("uafDesc").className = "callout mb-8 " + cur.status;
    $("uafDesc").innerHTML = `<strong>${escHtml(cur.title)}:</strong> ${escHtml(cur.desc)}`;
    $("uafCode").textContent = cur.code;

    const svg = $("uafSvg");
    const chunkAState = {
      allocated_a: { label: "Obj A: role='USER'", border: "#34d399", bg: "rgba(52,211,153,0.16)" },
      freed:       { label: "FREED (tcache bin)", border: "#fbbf24", bg: "rgba(251,191,36,0.14)" },
      reused_b:    { label: "Obj B: role='ADMIN'", border: "#fb7185", bg: "rgba(251,113,133,0.22)" },
      uaf_hit:     { label: "UAF! p reads ADMIN", border: "#fb7185", bg: "rgba(251,113,133,0.34)" },
      quarantined: { label: "QUARANTINED (ASan)", border: "#38bdf8", bg: "rgba(56,189,248,0.14)" },
      allocated_b_safe: { label: "QUARANTINED", border: "#38bdf8", bg: "rgba(56,189,248,0.14)" }
    }[cur.chunkState];

    const pColor = cur.dangling ? "#fb7185" : ($("uafSafe").checked && state.uafStep >= 2 ? "#94a3b8" : "#34d399");
    const pTarget = ($("uafSafe").checked && state.uafStep >= 2) ? "NULL (0x0)" : "0x5555...92A0";
    const showSafeB = $("uafSafe").checked && state.uafStep >= 3;

    svg.innerHTML = `
      <rect x="20" y="34" width="145" height="44" rx="5" fill="#141b27" stroke="${pColor}" stroke-width="1.8"/>
      <text x="92" y="53" text-anchor="middle" fill="${pColor}" font-family="Consolas, monospace" font-size="11" font-weight="700">User *p</text>
      <text x="92" y="69" text-anchor="middle" fill="#e2e8f0" font-family="Consolas, monospace" font-size="10">${pTarget}</text>

      <rect x="255" y="28" width="250" height="58" rx="6" fill="${chunkAState.bg}" stroke="${chunkAState.border}" stroke-width="2"/>
      <text x="380" y="51" text-anchor="middle" fill="#f8fafc" font-family="Consolas, monospace" font-size="11.5" font-weight="700">0x5555...92A0 (32B chunk)</text>
      <text x="380" y="70" text-anchor="middle" fill="${chunkAState.border}" font-family="Consolas, monospace" font-size="11">${escHtml(chunkAState.label)}</text>

      ${(!($("uafSafe").checked && state.uafStep >= 2)) ? `<line x1="165" y1="56" x2="255" y2="56" stroke="${pColor}" stroke-width="2" marker-end="url(#uafArr)"/>` : ""}
      ${showSafeB ? `
        <rect x="255" y="102" width="250" height="46" rx="6" fill="rgba(52,211,153,0.14)" stroke="#34d399" stroke-width="1.8"/>
        <text x="380" y="122" text-anchor="middle" fill="#f8fafc" font-family="Consolas, monospace" font-size="11" font-weight="700">0x5555...9400 (Fresh Chunk)</text>
        <text x="380" y="138" text-anchor="middle" fill="#34d399" font-family="Consolas, monospace" font-size="10">Session *s: role='ADMIN'</text>
      ` : ""}
      <defs><marker id="uafArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${pColor}"/></marker></defs>
    `;
  }

  function renderFormatStr() {
    const r = E.simulateFormatString($("fmtInput").value, $("fmtSafe").checked);
    $("fmtRisk").className = "callout mb-8 " + r.riskClass;
    $("fmtRisk").innerHTML = `<strong>Risk: ${escHtml(r.risk)}</strong> &middot; Call: <code>${escHtml(r.code)}</code>` +
      (r.leaked.length ? `<div class="small mt-8">Exposed slots: ${r.leaked.map((l) => `<code>${escHtml(l.spec)}=${escHtml(l.value)}</code>`).join(", ")}</div>` : "");
    $("fmtOut").textContent = r.output;
  }

  // ── LAB 8: PLT, GOT & RELRO Tracer ─────────────────────────────────────────

  function renderPltGot() {
    const steps = E.getPltGotSteps(state.pltRelro, $("pltWarm").checked);
    state.pltStep = Math.max(0, Math.min(steps.length - 1, state.pltStep));
    const cur = steps[state.pltStep];

    document.querySelectorAll("[data-relro]").forEach((b) => b.classList.toggle("active", b.dataset.relro === state.pltRelro));
    $("pltTitle").textContent = cur.title;
    $("pltKpiGot").textContent = cur.gotVal;
    $("pltKpiPermGot").textContent = cur.gotPerm;
    $("pltKpiPermGot").className = "kpi-value " + (cur.gotPerm === "R--" ? "ok" : "err");
    $("pltKpiPermPlt").textContent = cur.gotPltPerm;
    $("pltKpiPermPlt").className = "kpi-value " + (cur.gotPltPerm === "R--" ? "ok" : "warn");
    $("pltKpiBind").textContent = state.pltRelro === "full" ? "Eager (BIND_NOW)" : ($("pltWarm").checked ? "Warm (Resolved)" : "Lazy Binding");
    $("pltKpiFlag").textContent = state.pltRelro === "full" ? "-Wl,-z,relro,-z,now" : (state.pltRelro === "partial" ? "-Wl,-z,relro" : "-Wl,-z,norelro");
    $("pltDesc").innerHTML = `<strong>${escHtml(cur.desc)}</strong><br><span class="small muted">${escHtml(cur.detail)}</span>`;

    const nodes = [
      { id: "main", x: 24,  y: 52, w: 145, h: 72, title: "main()", sub: "call puts@plt", tag: "R-X" },
      { id: "plt",  x: 200, y: 52, w: 150, h: 72, title: "puts@plt", sub: "jmp [GOT[puts]]", tag: "R-X" },
      { id: "got",  x: 382, y: 52, w: 155, h: 72, title: ".got.plt", sub: cur.gotVal.slice(0, 14), tag: cur.gotPltPerm },
      { id: "ldso", x: 568, y: 18, w: 140, h: 62, title: "ld.so", sub: "_dl_runtime_resolve", tag: "Linker" },
      { id: "libc", x: 720, y: 92, w: 138, h: 72, title: "libc.so", sub: "puts() body", tag: "R-X" }
    ];
    const parts = [
      `<defs><marker id="pltArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#38bdf8"/></marker></defs>`,
      `<line x1="169" y1="88" x2="200" y2="88" stroke="#38bdf8" stroke-width="2" marker-end="url(#pltArr)"/>`,
      `<line x1="350" y1="88" x2="382" y2="88" stroke="#38bdf8" stroke-width="2" marker-end="url(#pltArr)"/>`,
      state.pltRelro !== "full" && !$("pltWarm").checked
        ? `<path d="M 537 70 Q 552 50 568 50" fill="none" stroke="#fbbf24" stroke-width="2" marker-end="url(#pltArr)"/>`
        : "",
      state.pltRelro !== "full" && !$("pltWarm").checked
        ? `<path d="M 708 50 Q 765 50 785 92" fill="none" stroke="#fbbf24" stroke-width="2" marker-end="url(#pltArr)"/>`
        : `<path d="M 537 104 Q 628 134 720 128" fill="none" stroke="#34d399" stroke-width="2.2" marker-end="url(#pltArr)"/>`
    ];
    nodes.forEach((n) => {
      const act = n.id === cur.activeNode;
      const stroke = act ? "#38bdf8" : "#2d3d57";
      const fill = act ? "rgba(56,189,248,0.18)" : "#141b27";
      parts.push(`
        <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="${act ? 2.5 : 1.4}"/>
        <text x="${n.x + n.w / 2}" y="${n.y + 24}" text-anchor="middle" fill="#f8fafc" font-family="Consolas, monospace" font-size="12" font-weight="700">${escHtml(n.title)}</text>
        <text x="${n.x + n.w / 2}" y="${n.y + 42}" text-anchor="middle" fill="#94a3b8" font-family="Consolas, monospace" font-size="9.8">${escHtml(n.sub)}</text>
        <text x="${n.x + n.w / 2}" y="${n.y + 59}" text-anchor="middle" fill="${n.tag === "RW-" ? "#fbbf24" : "#34d399"}" font-family="Consolas, monospace" font-size="10" font-weight="700">${escHtml(n.tag)}</text>
      `);
    });
    $("pltSvg").innerHTML = parts.join("");
  }

  // ── Tutorial Modal (18 Lessons, localStorage, NO quizzes) ─────────────────

  function openTutorial(idx) {
    if (typeof idx === "number") state.tutIndex = idx;
    $("tutModal").classList.remove("hidden");
    renderTutorial();
  }

  function renderTutorial() {
    const total = TUT.length;
    state.tutIndex = Math.max(0, Math.min(total - 1, state.tutIndex));
    const lesson = TUT[state.tutIndex];
    const doneSet = new Set(state.tutDone);
    const pct = total ? Math.round((doneSet.size / total) * 100) : 0;

    $("tutProgress").textContent = `${state.tutIndex + 1} / ${total}`;
    $("tutProgFill").style.width = pct + "%";
    $("tutProgPct").textContent = `${pct}% complete (${doneSet.size}/${total})`;

    $("tutSidebar").innerHTML = TUT.map((l, idx) => `
      <button class="tut-nav-item ${idx === state.tutIndex ? "active" : ""}" data-tidx="${idx}">
        <span class="tut-nav-title">${escHtml(l.title)}${doneSet.has(l.id) ? '<span class="tut-done-dot">&#10003;</span>' : ""}</span>
        <span class="tut-nav-badge">${escHtml(l.level)}</span>
      </button>`).join("");
    $("tutSidebar").querySelectorAll("[data-tidx]").forEach((b) => {
      b.addEventListener("click", () => { state.tutIndex = Number(b.dataset.tidx); renderTutorial(); });
    });

    const isDone = doneSet.has(lesson.id);
    $("tutContent").innerHTML = `
      <span class="tag">${escHtml(lesson.level)}</span>
      ${lesson.html}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer">
          <input type="checkbox" class="check-done" id="tutDoneChk" ${isDone ? "checked" : ""} />
          <span>Mark lesson complete</span>
        </label>
        <span class="small muted">${escHtml(lesson.summary)}</span>
      </div>
    `;
    $("tutContent").scrollTop = 0;
    $("tutDoneChk").addEventListener("change", (ev) => {
      if (ev.target.checked) {
        if (!state.tutDone.includes(lesson.id)) state.tutDone.push(lesson.id);
      } else {
        state.tutDone = state.tutDone.filter((id) => id !== lesson.id);
      }
      saveTutDone();
      renderTutorial();
    });
    $("btnTutPrev").disabled = state.tutIndex === 0;
    $("btnTutNext").disabled = state.tutIndex === total - 1;
  }

  // ── Reference Modal ────────────────────────────────────────────────────────

  function openRef() {
    $("refModal").classList.remove("hidden");
    renderRef("");
    $("refSearch").value = "";
    $("refSearch").focus({ preventScroll: true });
  }

  function renderRef(query) {
    const q = String(query || "").trim().toLowerCase();
    let totalRows = 0;
    const html = REF.map((sec) => {
      const rows = sec.rows.filter((r) => !q || r.some((cell) => String(cell).toLowerCase().includes(q)));
      if (!rows.length) return "";
      totalRows += rows.length;
      return `
        <div>
          <h4 class="ref-section-title">${escHtml(sec.title)}</h4>
          <div class="table-wrap">
            <table class="mono-table">
              <thead><tr>${sec.columns.map((c) => `<th>${escHtml(c)}</th>`).join("")}</tr></thead>
              <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody>
            </table>
          </div>
        </div>`;
    }).join("");
    $("refBody").innerHTML = html || `<div class="muted">No reference entries matched "${escHtml(query)}".</div>`;
    $("refCount").textContent = `${totalRows} entries`;
  }

  // ── Command Palette (Ctrl+K) ───────────────────────────────────────────────

  function getPalItems(query) {
    const q = String(query || "").trim().toLowerCase();
    const items = [];
    LABS.forEach((l) => items.push({ cat: "LAB " + l.key, label: l.label, action: () => switchView(l.id) }));
    TUT.forEach((t, idx) => items.push({ cat: t.level, label: "Lesson: " + t.title, action: () => openTutorial(idx) }));
    items.push({ cat: "TOOL", label: "Open Reference Sheet (? Ref)", action: openRef });
    return items.filter((it) => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q));
  }

  function openPalette() {
    $("palModal").classList.remove("hidden");
    $("palInput").value = "";
    state.palIndex = 0;
    renderPalette();
    $("palInput").focus({ preventScroll: true });
  }

  function renderPalette() {
    const items = getPalItems($("palInput").value);
    state.palIndex = Math.max(0, Math.min(items.length - 1, state.palIndex));
    $("palList").innerHTML = items.map((it, idx) => `
      <button class="pal-item ${idx === state.palIndex ? "active" : ""}" data-pi="${idx}">
        <span>${escHtml(it.label)}</span><span class="pal-cat">${escHtml(it.cat)}</span>
      </button>`).join("");
    $("palList").querySelectorAll("[data-pi]").forEach((b) => {
      b.addEventListener("click", () => {
        const item = items[Number(b.dataset.pi)];
        $("palModal").classList.add("hidden");
        if (item) item.action();
      });
    });
  }

  function closeAllModals() {
    ["tutModal", "refModal", "palModal"].forEach((id) => $(id).classList.add("hidden"));
  }

  // ── Init & Event Binding ───────────────────────────────────────────────────

  function bindEvents() {
    // Sidebar nav & toggle
    $("btnToggleNav").addEventListener("click", () => $("sidebar").classList.toggle("is-collapsed"));
    document.querySelectorAll(".nav-item").forEach((b) => {
      b.addEventListener("click", () => switchView(b.dataset.view));
    });

    // Topbar modals
    $("btnTutorial").addEventListener("click", () => openTutorial());
    $("btnCloseTut").addEventListener("click", closeAllModals);
    $("btnTutPrev").addEventListener("click", () => { state.tutIndex--; renderTutorial(); });
    $("btnTutNext").addEventListener("click", () => { state.tutIndex++; renderTutorial(); });
    $("btnTutOpenLab").addEventListener("click", () => {
      const l = TUT[state.tutIndex];
      closeAllModals();
      if (l && l.lab) switchView(l.lab);
    });
    $("btnResetTut").addEventListener("click", () => {
      state.tutDone = [];
      saveTutDone();
      renderTutorial();
      toast("Tutorial progress reset.", "warn");
    });

    $("btnRef").addEventListener("click", openRef);
    $("btnCloseRef").addEventListener("click", closeAllModals);
    $("refSearch").addEventListener("input", (e) => renderRef(e.target.value));

    $("btnPalette").addEventListener("click", openPalette);
    $("palInput").addEventListener("input", () => { state.palIndex = 0; renderPalette(); });
    $("palInput").addEventListener("keydown", (e) => {
      const items = getPalItems($("palInput").value);
      if (e.key === "ArrowDown") { e.preventDefault(); state.palIndex = (state.palIndex + 1) % Math.max(1, items.length); renderPalette(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); state.palIndex = (state.palIndex - 1 + items.length) % Math.max(1, items.length); renderPalette(); }
      else if (e.key === "Enter" && items[state.palIndex]) {
        e.preventDefault();
        $("palModal").classList.add("hidden");
        items[state.palIndex].action();
      }
    });

    ["tutModal", "refModal", "palModal"].forEach((id) => {
      $(id).addEventListener("click", (e) => { if (e.target.id === id) closeAllModals(); });
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
        return;
      }
      if (e.key === "Escape") { closeAllModals(); return; }
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (!$("tutModal").classList.contains("hidden") || !$("refModal").classList.contains("hidden") || !$("palModal").classList.contains("hidden")) return;
      const found = LABS.find((l) => l.key === e.key);
      if (found) switchView(found.id);
    });

    // Lab 1: Hex
    $("hexPreset").addEventListener("change", (e) => loadHexPreset(e.target.value));
    $("btnHexApply").addEventListener("click", () => parseAndRenderHex(false));

    // Lab 2: ELF64
    $("btnElfExec").addEventListener("click", () => { state.elfMode = "exec"; renderElf(); });
    $("btnElfPie").addEventListener("click", () => { state.elfMode = "pie"; renderElf(); });

    // Lab 3: Structs
    document.querySelectorAll("[data-struct-preset]").forEach((b) => {
      b.addEventListener("click", () => {
        state.structFields = E.STRUCT_PRESETS[b.dataset.structPreset].map((f) => ({ ...f }));
        renderStruct();
      });
    });
    $("btnStructAdd").addEventListener("click", () => {
      const name = ($("sfName").value || "field").trim().replace(/\s+/g, "_");
      const type = $("sfType").value;
      const count = Math.max(1, Math.min(16, Number($("sfCount").value) || 1));
      state.structFields.push({ name, type, count });
      renderStruct();
    });
    $("btnStructClear").addEventListener("click", () => { state.structFields = []; renderStruct(); });
    $("btnStructOptimize").addEventListener("click", () => {
      const before = E.computeStructLayout(state.structFields).totalSize;
      state.structFields = E.optimizeStructFields(state.structFields);
      const after = E.computeStructLayout(state.structFields).totalSize;
      const saved = before - after;
      const msg = saved > 0 ? `Saved ${saved} byte${saved === 1 ? "" : "s"} (${before}B → ${after}B)!` : "Already optimal!";
      renderStruct(msg);
      toast(msg, saved > 0 ? "ok" : "warn");
    });

    // Lab 4: Stack
    $("btnAbiSysv").addEventListener("click", () => { stopStackPlay(); state.stackAbi = "sysv"; state.stackStep = 0; renderStack(); });
    $("btnAbiCdecl").addEventListener("click", () => { stopStackPlay(); state.stackAbi = "cdecl"; state.stackStep = 0; renderStack(); });
    $("btnStackPrev").addEventListener("click", () => { stopStackPlay(); state.stackStep--; renderStack(); });
    $("btnStackNext").addEventListener("click", () => { stopStackPlay(); state.stackStep++; renderStack(); });
    $("btnStackReset").addEventListener("click", () => { stopStackPlay(); state.stackStep = 0; renderStack(); });
    $("btnStackPlay").addEventListener("click", () => {
      if (state.stackTimer) { stopStackPlay(); return; }
      $("btnStackPlay").innerHTML = "&#10074;&#10074; Pause";
      state.stackTimer = setInterval(() => {
        const len = E.getStackSteps(state.stackAbi).length;
        state.stackStep = (state.stackStep + 1) % len;
        renderStack();
      }, 1500);
    });

    // Lab 5: Overflow
    $("ovLenSlider").addEventListener("input", (e) => {
      const n = Number(e.target.value);
      $("ovText").value = "A".repeat(n);
      renderOverflow();
    });
    $("ovText").addEventListener("input", (e) => {
      const n = Math.min(38, e.target.value.length);
      $("ovLenSlider").value = n;
      renderOverflow();
    });
    document.querySelectorAll("[data-ov-len]").forEach((b) => {
      b.addEventListener("click", () => {
        const n = Number(b.dataset.ovLen);
        $("ovLenSlider").value = n;
        $("ovText").value = "A".repeat(n);
        renderOverflow();
      });
    });
    ["ovCanary", "ovNx", "ovAslr", "ovSafe"].forEach((id) => $(id).addEventListener("change", renderOverflow));
    $("btnOvReroll").addEventListener("click", () => { state.ovAslrSeed = (state.ovAslrSeed + 7) & 0xFFFF; renderOverflow(); });

    // Lab 6: Bitwise
    $("btnBw32").addEventListener("click", () => { state.bwWidth = 32; renderBitwise(); });
    $("btnBw64").addEventListener("click", () => { state.bwWidth = 64; renderBitwise(); });
    ["bwOp", "bwA", "bwB", "bwShift"].forEach((id) => $(id).addEventListener("input", renderBitwise));
    document.querySelectorAll("[data-bw-preset]").forEach((b) => {
      b.addEventListener("click", () => {
        const k = b.dataset.bwPreset;
        if (k === "align") { $("bwOp").value = "AND"; $("bwA").value = "0x00001027"; $("bwB").value = "0xFFFFFFF0"; }
        else if (k === "clrlow") { $("bwOp").value = "AND"; $("bwA").value = "0x0000002C"; $("bwB").value = "0x0000002B"; }
        else if (k === "sar") { $("bwOp").value = "SAR"; $("bwA").value = "0xFFFFFFF0"; $("bwShift").value = "2"; }
        else if (k === "mask") { $("bwOp").value = "AND"; $("bwA").value = "0xDEADBEEF"; $("bwB").value = "0x000000FF"; }
        renderBitwise();
      });
    });

    // Lab 7: Vulns
    ["intType", "intA", "intOp", "intB"].forEach((id) => $(id).addEventListener("input", renderIntOverflow));
    document.querySelectorAll("[data-int-preset]").forEach((b) => {
      b.addEventListener("click", () => {
        const k = b.dataset.intPreset;
        if (k === "u8") { $("intType").value = "uint8"; $("intA").value = "255"; $("intOp").value = "+"; $("intB").value = "1"; }
        else if (k === "i8") { $("intType").value = "int8"; $("intA").value = "127"; $("intOp").value = "+"; $("intB").value = "1"; }
        else if (k === "u8sub") { $("intType").value = "uint8"; $("intA").value = "0"; $("intOp").value = "-"; $("intB").value = "1"; }
        else if (k === "alloc") { $("intType").value = "uint32"; $("intA").value = "1073741825"; $("intOp").value = "*"; $("intB").value = "4"; }
        renderIntOverflow();
      });
    });
    $("uafSafe").addEventListener("change", renderUaf);
    $("btnUafPrev").addEventListener("click", () => { state.uafStep--; renderUaf(); });
    $("btnUafNext").addEventListener("click", () => { state.uafStep++; renderUaf(); });
    $("fmtSafe").addEventListener("change", renderFormatStr);
    $("fmtInput").addEventListener("input", renderFormatStr);
    document.querySelectorAll("[data-fmt-preset]").forEach((b) => {
      b.addEventListener("click", () => { $("fmtInput").value = b.dataset.fmtPreset; renderFormatStr(); });
    });

    // Lab 8: PLT/GOT
    document.querySelectorAll("[data-relro]").forEach((b) => {
      b.addEventListener("click", () => { state.pltRelro = b.dataset.relro; state.pltStep = 0; renderPltGot(); });
    });
    $("pltWarm").addEventListener("change", () => { state.pltStep = 0; renderPltGot(); });
    $("btnPltPrev").addEventListener("click", () => { state.pltStep--; renderPltGot(); });
    $("btnPltNext").addEventListener("click", () => { state.pltStep++; renderPltGot(); });
    $("btnPltReset").addEventListener("click", () => { state.pltStep = 0; renderPltGot(); });
  }

  function init() {
    bindEvents();
    loadHexPreset("elf");
    renderElf();
    renderStruct();
    renderStack();
    renderOverflow();
    renderBitwise();
    renderPuzzles();
    renderIntOverflow();
    renderUaf();
    renderFormatStr();
    renderPltGot();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
