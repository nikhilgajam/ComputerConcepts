/* ============================================================================
   Intel 8086 Two-Pass Assembler (EMU8086 / NASM-friendly syntax)
   Emits authentic 8086 machine code bytes + source map + listing + symbols
   ============================================================================ */
(function (global) {
  "use strict";

  const REG16 = { AX: 0, CX: 1, DX: 2, BX: 3, SP: 4, BP: 5, SI: 6, DI: 7 };
  const REG8  = { AL: 0, CL: 1, DL: 2, BL: 3, AH: 4, CH: 5, DH: 6, BH: 7 };
  const SREG  = { ES: 0, CS: 1, SS: 2, DS: 3 };
  const SEG_PFX = { ES: 0x26, CS: 0x2E, SS: 0x36, DS: 0x3E };

  const ALU_OPS = { ADD: 0, OR: 1, ADC: 2, SBB: 3, AND: 4, SUB: 5, XOR: 6, CMP: 7 };
  const SHIFT_OPS = { ROL: 0, ROR: 1, RCL: 2, RCR: 3, SHL: 4, SAL: 4, SHR: 5, SAR: 7 };
  const UNARY_F6 = { NOT: 2, NEG: 3, MUL: 4, IMUL: 5, DIV: 6, IDIV: 7 };

  const JCC_OPS = {
    JO: 0x70, JNO: 0x71,
    JB: 0x72, JC: 0x72, JNAE: 0x72,
    JNB: 0x73, JNC: 0x73, JAE: 0x73,
    JE: 0x74, JZ: 0x74,
    JNE: 0x75, JNZ: 0x75,
    JBE: 0x76, JNA: 0x76,
    JA: 0x77, JNBE: 0x77,
    JS: 0x78, JNS: 0x79,
    JP: 0x7A, JPE: 0x7A,
    JNP: 0x7B, JPO: 0x7B,
    JL: 0x7C, JNGE: 0x7C,
    JGE: 0x7D, JNL: 0x7D,
    JLE: 0x7E, JNG: 0x7E,
    JG: 0x7F, JNLE: 0x7F
  };

  const SIMPLE_OPS = {
    NOP: [0x90], HLT: [0xF4], WAIT: [0x9B], LOCK: [0xF0],
    CLC: [0xF8], STC: [0xF9], CMC: [0xF5],
    CLD: [0xFC], STD: [0xFD],
    CLI: [0xFA], STI: [0xFB],
    CBW: [0x98], CWD: [0x99],
    LAHF: [0x9F], SAHF: [0x9E],
    PUSHF: [0x9C], POPF: [0x9D],
    XLAT: [0xD7], XLATB: [0xD7],
    DAA: [0x27], DAS: [0x2F], AAA: [0x37], AAS: [0x3F],
    IRET: [0xCF], RETF: [0xCB], INTO: [0xCE],
    MOVSB: [0xA4], MOVSW: [0xA5],
    CMPSB: [0xA6], CMPSW: [0xA7],
    STOSB: [0xAA], STOSW: [0xAB],
    LODSB: [0xAC], LODSW: [0xAD],
    SCASB: [0xAE], SCASW: [0xAF]
  };

  const REP_PFX = { REP: 0xF3, REPE: 0xF3, REPZ: 0xF3, REPNE: 0xF2, REPNZ: 0xF2 };

  function stripComment(line) {
    let inS = false, inD = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === "'" && !inD) inS = !inS;
      else if (ch === '"' && !inS) inD = !inD;
      else if (ch === ";" && !inS && !inD) return line.slice(0, i);
    }
    return line;
  }

  function splitArgs(str) {
    const out = [];
    let cur = "", inS = false, inD = false, depth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === "'" && !inD) { inS = !inS; cur += ch; }
      else if (ch === '"' && !inS) { inD = !inD; cur += ch; }
      else if (!inS && !inD && ch === "(") { depth++; cur += ch; }
      else if (!inS && !inD && ch === ")") { depth--; cur += ch; }
      else if (!inS && !inD && depth === 0 && ch === ",") {
        if (cur.trim() !== "") out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim() !== "") out.push(cur.trim());
    return out;
  }

  function parseNumberToken(raw) {
    const s = raw.trim();
    if (!s) return null;
    if ((s.startsWith("'") && s.endsWith("'") && s.length === 3) ||
        (s.startsWith('"') && s.endsWith('"') && s.length === 3)) {
      return s.charCodeAt(1);
    }
    if (/^[+-]?0x[0-9a-f]+$/i.test(s)) return parseInt(s, 16);
    if (/^[+-]?0b[01]+$/i.test(s)) return parseInt(s.replace(/0b/i, ""), 2);
    if (/^[+-]?[0-9][0-9a-f]*h$/i.test(s)) {
      const sign = s[0] === "-" ? -1 : 1;
      const body = s.replace(/^[+-]/, "").slice(0, -1);
      return sign * parseInt(body, 16);
    }
    if (/^[+-]?[01]+b$/i.test(s)) {
      const sign = s[0] === "-" ? -1 : 1;
      const body = s.replace(/^[+-]/, "").slice(0, -1);
      return sign * parseInt(body, 2);
    }
    if (/^[+-]?[0-7]+[oq]$/i.test(s)) {
      const sign = s[0] === "-" ? -1 : 1;
      const body = s.replace(/^[+-]/, "").slice(0, -1);
      return sign * parseInt(body, 8);
    }
    if (/^[+-]?[0-9]+d?$/i.test(s)) {
      return parseInt(s.replace(/d$/i, ""), 10);
    }
    return null;
  }

  function evalExpr(raw, symbols, allowUndefined = false) {
    let s = raw.trim();
    if (!s) return { ok: false, value: 0 };
    // Strip OFFSET / SEG keywords
    s = s.replace(/^OFFSET\s+/i, "");
    if (/^SEG\s+/i.test(s)) {
      return { ok: true, value: 0x0100, isSeg: true };
    }
    // Single literal shortcut
    const direct = parseNumberToken(s);
    if (direct !== null && !Number.isNaN(direct)) return { ok: true, value: direct };

    // Tokenize simple +, -, *, / expressions (with * and / precedence)
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) break;
      const ch = s[i];
      if (ch === "+" || ch === "-" || ch === "*" || ch === "/") { tokens.push(ch); i++; }
      else if (ch === "'" || ch === '"') {
        const q = ch;
        let lit = q; i++;
        while (i < s.length && s[i] !== q) lit += s[i++];
        if (i < s.length) lit += s[i++];
        tokens.push(lit);
      } else {
        let tok = "";
        while (i < s.length && !/[\s+\-*/]/.test(s[i])) tok += s[i++];
        tokens.push(tok);
      }
    }

    let hadUndefined = false;
    const resolveAtom = (tok) => {
      const num = parseNumberToken(tok);
      if (num !== null && !Number.isNaN(num)) return { ok: true, value: num };
      const key = tok.toUpperCase();
      if (symbols && Object.prototype.hasOwnProperty.call(symbols, key)) {
        return { ok: true, value: symbols[key].value };
      }
      if (allowUndefined) { hadUndefined = true; return { ok: true, value: 0 }; }
      return { ok: false, error: `Undefined symbol: ${tok}` };
    };

    // First fold * and /
    let pos = 0;
    const parseSignedTerm = () => {
      let sign = 1;
      while (pos < tokens.length && (tokens[pos] === "+" || tokens[pos] === "-")) {
        if (tokens[pos] === "-") sign = -sign;
        pos++;
      }
      if (pos >= tokens.length) return { ok: true, value: 0 };
      const a = resolveAtom(tokens[pos++]);
      if (!a.ok) return a;
      let val = sign * a.value;
      while (pos < tokens.length && (tokens[pos] === "*" || tokens[pos] === "/")) {
        const op = tokens[pos++];
        if (pos >= tokens.length) break;
        const b = resolveAtom(tokens[pos++]);
        if (!b.ok) return b;
        val = op === "*" ? (val * b.value) : (b.value === 0 ? 0 : Math.trunc(val / b.value));
      }
      return { ok: true, value: val };
    };

    let total = 0;
    while (pos < tokens.length) {
      const term = parseSignedTerm();
      if (!term.ok) return { ok: false, value: 0, error: term.error };
      total += term.value;
    }
    return { ok: true, value: total, hadUndefined };
  }

  function parseOperand(raw, symbols, allowUndefined) {
    let s = raw.trim();
    let size = 0; // 0=unknown, 8=byte, 16=word
    const sizeMatch = s.match(/^(BYTE|WORD)\s+(?:PTR\s+)?(.+)$/i);
    if (sizeMatch) {
      size = sizeMatch[1].toUpperCase() === "BYTE" ? 8 : 16;
      s = sizeMatch[2].trim();
    }

    const up = s.toUpperCase();
    if (Object.prototype.hasOwnProperty.call(REG16, up)) return { type: "reg16", reg: REG16[up], size: 16, name: up };
    if (Object.prototype.hasOwnProperty.call(REG8, up))  return { type: "reg8",  reg: REG8[up],  size: 8,  name: up };
    if (Object.prototype.hasOwnProperty.call(SREG, up))  return { type: "sreg",  reg: SREG[up],  size: 16, name: up };

    // Memory operand: [seg:]? [ ... ]
    const memMatch = s.match(/^(?:(ES|CS|SS|DS)\s*:\s*)?\[(.+)\]$/i);
    if (memMatch) {
      const seg = memMatch[1] ? memMatch[1].toUpperCase() : null;
      const inner = memMatch[2].trim();
      const regs = [];
      const dispParts = [];
      let sign = "+";
      const parts = inner.replace(/([+\-])/g, " $1 ").trim().split(/\s+/);
      for (const p of parts) {
        if (p === "+" || p === "-") { sign = p; continue; }
        const pu = p.toUpperCase();
        if (pu === "BX" || pu === "BP" || pu === "SI" || pu === "DI") {
          regs.push(pu);
        } else {
          dispParts.push(sign + p);
        }
        sign = "+";
      }
      const has = (r) => regs.includes(r);
      let rm = -1;
      if (has("BX") && has("SI")) rm = 0;
      else if (has("BX") && has("DI")) rm = 1;
      else if (has("BP") && has("SI")) rm = 2;
      else if (has("BP") && has("DI")) rm = 3;
      else if (has("SI") && regs.length === 1) rm = 4;
      else if (has("DI") && regs.length === 1) rm = 5;
      else if (has("BP") && regs.length === 1) rm = 6;
      else if (has("BX") && regs.length === 1) rm = 7;
      else if (regs.length === 0) rm = 6; // direct

      const dispExpr = dispParts.join(" ").replace(/^\+/, "");
      const dispRes = dispExpr ? evalExpr(dispExpr, symbols, allowUndefined) : { ok: true, value: 0 };
      if (!dispRes.ok) return { type: "error", error: dispRes.error };

      return {
        type: "mem",
        seg,
        direct: regs.length === 0,
        rm,
        disp: dispRes.value & 0xFFFF,
        sdisp: dispRes.hadUndefined ? 0x1000 : dispRes.value,
        hasDisp: dispParts.length > 0,
        size
      };
    }

    // Immediate or bare label (detect direct var only with OFFSET/brackets, otherwise imm)
    const isOffset = /^OFFSET\s+/i.test(s);
    const ev = evalExpr(s, symbols, allowUndefined);
    if (!ev.ok) return { type: "error", error: ev.error };
    const sym = symbols && symbols[s.toUpperCase()];
    if (sym && sym.type === "var" && !isOffset) {
      return {
        type: "mem",
        seg: null,
        direct: true,
        rm: 6,
        disp: sym.value & 0xFFFF,
        sdisp: sym.value,
        hasDisp: true,
        size: size || sym.size || 0
      };
    }
    return {
      type: "imm",
      value: ev.value,
      size: size || 0,
      hadUndefined: !!ev.hadUndefined,
      raw: s
    };
  }

  function encodeModRM(regField, op) {
    const bytes = [];
    if (op.type === "reg8" || op.type === "reg16") {
      bytes.push(0xC0 | ((regField & 7) << 3) | (op.reg & 7));
      return bytes;
    }
    if (op.seg && SEG_PFX[op.seg]) bytes.push(SEG_PFX[op.seg]);
    if (op.direct) {
      bytes.push(0x06 | ((regField & 7) << 3));
      bytes.push(op.disp & 0xFF, (op.disp >> 8) & 0xFF);
      return bytes;
    }
    const rm = op.rm;
    if (!op.hasDisp && rm !== 6) {
      bytes.push(0x00 | ((regField & 7) << 3) | rm);
    } else if (op.sdisp >= -128 && op.sdisp <= 127) {
      bytes.push(0x40 | ((regField & 7) << 3) | rm);
      bytes.push(op.sdisp & 0xFF);
    } else {
      bytes.push(0x80 | ((regField & 7) << 3) | rm);
      bytes.push(op.disp & 0xFF, (op.disp >> 8) & 0xFF);
    }
    return bytes;
  }

  function emitWithSegPfx(op, opcodeBytes, modrmBytes) {
    const pfx = [];
    let body = modrmBytes;
    if (op.type === "mem" && op.seg && SEG_PFX[op.seg] && modrmBytes[0] === SEG_PFX[op.seg]) {
      pfx.push(SEG_PFX[op.seg]);
      body = modrmBytes.slice(1);
    }
    return [...pfx, ...opcodeBytes, ...body];
  }

  function pushWord(arr, v) { arr.push(v & 0xFF, (v >> 8) & 0xFF); }

  function expandDataItems(args, unitSize, symbols, allowUndefined) {
    const out = [];
    for (const arg of args) {
      const a = arg.trim();
      if (!a) continue;
      const dupMatch = a.match(/^(.+?)\s+DUP\s*\((.+)\)$/i);
      if (dupMatch) {
        const cntEv = evalExpr(dupMatch[1], symbols, allowUndefined);
        const cnt = Math.max(0, cntEv.value | 0);
        const inner = dupMatch[2].trim();
        const innerBytes = inner === "?" ? (unitSize === 8 ? [0] : unitSize === 16 ? [0, 0] : [0, 0, 0, 0])
          : expandDataItems(splitArgs(inner), unitSize, symbols, allowUndefined);
        for (let i = 0; i < cnt; i++) out.push(...innerBytes);
        continue;
      }
      if (a === "?") {
        for (let k = 0; k < unitSize / 8; k++) out.push(0);
        continue;
      }
      if ((a.startsWith("'") && a.endsWith("'")) || (a.startsWith('"') && a.endsWith('"'))) {
        const text = a.slice(1, -1);
        for (let i = 0; i < text.length; i++) out.push(text.charCodeAt(i) & 0xFF);
        if (unitSize === 16 && text.length % 2 === 1) out.push(0);
        continue;
      }
      const ev = evalExpr(a, symbols, allowUndefined);
      if (unitSize === 8) out.push(ev.value & 0xFF);
      else if (unitSize === 16) { out.push(ev.value & 0xFF, (ev.value >> 8) & 0xFF); }
      else if (unitSize === 32) {
        out.push(ev.value & 0xFF, (ev.value >> 8) & 0xFF, (ev.value >> 16) & 0xFF, (ev.value >> 24) & 0xFF);
      }
    }
    return out;
  }

  function assemble(source, baseSeg = 0x0100) {
    const rawLines = source.replace(/\r\n/g, "\n").split("\n");
    const errors = [];
    const warnings = [];
    const symbols = {};
    let origin = 0;

    // Pre-parse lines
    const parsed = rawLines.map((raw, idx) => {
      const clean = stripComment(raw).trim();
      return { lineNo: idx + 1, raw, clean };
    });

    function runPass(passNum) {
      const allowUndef = passNum === 1;
      let loc = origin;
      const bytes = [];
      const sourceMap = {};
      const listing = [];
      let entryOff = null;
      let curSegStart = origin;
      const offsetToIdx = () => loc - curSegStart;

      for (const item of parsed) {
        if (!item.clean) continue;
        let line = item.clean;

        // Ignore high-level MASM/EMU boilerplate directives gracefully
        if (/^\.(MODEL|STACK|DATA|CODE|486|386|286|186|8086)\b/i.test(line)) continue;
        if (/^(ASSUME|SEGMENT|ENDS|ENDP|PROC|GROUP|PUBLIC|EXTERN)\b/i.test(line)) continue;
        if (/^END(\s+.*)?$/i.test(line)) {
          const m = line.match(/^END\s+(\S+)/i);
          if (m && symbols[m[1].toUpperCase()]) entryOff = symbols[m[1].toUpperCase()].value;
          continue;
        }
        if (/^\S+\s+(PROC|ENDP|SEGMENT|ENDS)\b/i.test(line)) {
          const m = line.match(/^(\S+)\s+PROC\b/i);
          if (m && passNum === 1) {
            symbols[m[1].toUpperCase()] = { name: m[1], type: "label", value: loc, seg: baseSeg, size: 0 };
          }
          continue;
        }

        // Check label with colon: "label: rest"
        const colonMatch = line.match(/^([A-Za-z_.$?][A-Za-z0-9_.$?]*)\s*:\s*(.*)$/);
        if (colonMatch) {
          const lbl = colonMatch[1];
          const up = lbl.toUpperCase();
          if (!SREG[up]) {
            if (passNum === 1) {
              symbols[up] = { name: lbl, type: "label", value: loc, seg: baseSeg, size: 0 };
            } else if (symbols[up] && symbols[up].type === "label") {
              symbols[up].value = loc;
            }
            line = colonMatch[2].trim();
            if (!line) {
              if (passNum === 2) listing.push({ lineNo: item.lineNo, addr: loc, bytes: [], source: item.raw.trim() });
              continue;
            }
          }
        }

        // Check EQU: "NAME EQU expr"
        const equMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s+EQU\s+(.+)$/i);
        if (equMatch) {
          const name = equMatch[1];
          const ev = evalExpr(equMatch[2], symbols, allowUndef);
          if (ev.ok) {
            symbols[name.toUpperCase()] = { name, type: "equ", value: ev.value, seg: 0, size: 0 };
          } else if (passNum === 2) {
            errors.push({ line: item.lineNo, msg: ev.error || `Invalid EQU value: ${equMatch[2]}` });
          }
          continue;
        }

        // Check named data definition: "varName DB/DW/DD/RESB/RESW ..."
        const dataNamed = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s+(DB|DW|DD|RESB|RESW)\s+(.+)$/i);
        if (dataNamed) {
          const name = dataNamed[1];
          const dir = dataNamed[2].toUpperCase();
          const unit = dir === "DW" || dir === "RESW" ? 16 : dir === "DD" ? 32 : 8;
          if (passNum === 1) {
            symbols[name.toUpperCase()] = { name, type: "var", value: loc, seg: baseSeg, size: unit };
          }
          line = `${dir} ${dataNamed[3]}`;
        }

        // ORG directive
        const orgMatch = line.match(/^ORG\s+(.+)$/i);
        if (orgMatch) {
          const ev = evalExpr(orgMatch[1], symbols, allowUndef);
          if (!ev.ok) {
            if (passNum === 2) errors.push({ line: item.lineNo, msg: `Invalid ORG: ${orgMatch[1]}` });
          } else {
            const newOrg = ev.value & 0xFFFF;
            if (bytes.length === 0) {
              origin = newOrg;
              curSegStart = newOrg;
              loc = newOrg;
            } else if (newOrg > loc) {
              const pad = newOrg - loc;
              for (let p = 0; p < pad; p++) bytes.push(0);
              loc = newOrg;
            } else {
              loc = newOrg;
            }
          }
          continue;
        }

        // Split mnemonic & operand string
        let repPrefix = null;
        let parts = line.match(/^(\S+)(?:\s+(.*))?$/);
        if (!parts) continue;
        let mnem = parts[1].toUpperCase();
        let rest = (parts[2] || "").trim();

        if (REP_PFX[mnem]) {
          repPrefix = REP_PFX[mnem];
          const p2 = rest.match(/^(\S+)(?:\s+(.*))?$/);
          if (!p2) {
            if (passNum === 2) errors.push({ line: item.lineNo, msg: `Missing string instruction after ${mnem}` });
            continue;
          }
          mnem = p2[1].toUpperCase();
          rest = (p2[2] || "").trim();
        }

        // Data directives
        if (mnem === "DB" || mnem === "DW" || mnem === "DD") {
          const unit = mnem === "DB" ? 8 : mnem === "DW" ? 16 : 32;
          const db = expandDataItems(splitArgs(rest), unit, symbols, allowUndef);
          if (passNum === 2) {
            listing.push({ lineNo: item.lineNo, addr: loc, bytes: db, source: item.raw.trim() });
            for (const b of db) bytes.push(b);
          }
          loc = (loc + db.length) & 0xFFFF;
          continue;
        }
        if (mnem === "RESB" || mnem === "RESW") {
          const ev = evalExpr(rest, symbols, allowUndef);
          const count = Math.max(0, ev.value | 0) * (mnem === "RESW" ? 2 : 1);
          if (passNum === 2) {
            const db = new Array(count).fill(0);
            listing.push({ lineNo: item.lineNo, addr: loc, bytes: db.slice(0, 8), source: item.raw.trim() });
            for (const b of db) bytes.push(b);
          }
          loc = (loc + count) & 0xFFFF;
          continue;
        }

        // Mark code entry if not set
        if (entryOff === null) entryOff = loc;

        const args = splitArgs(rest);
        const startLoc = loc;
        let emitted = null;

        try {
          if (Object.prototype.hasOwnProperty.call(SIMPLE_OPS, mnem)) {
            emitted = [...SIMPLE_OPS[mnem]];
          } else if (Object.prototype.hasOwnProperty.call(JCC_OPS, mnem)) {
            const target = evalExpr(args[0] || "", symbols, allowUndef);
            if (!target.ok) throw new Error(target.error || "Invalid jump target");
            const rel = (target.value - (loc + 2));
            if (passNum === 2 && (rel < -128 || rel > 127)) {
              throw new Error(`Jump out of short range (${rel} bytes). Use JMP or restructure branch.`);
            }
            emitted = [JCC_OPS[mnem], rel & 0xFF];
          } else if (mnem === "LOOP" || mnem === "LOOPE" || mnem === "LOOPZ" || mnem === "LOOPNE" || mnem === "LOOPNZ" || mnem === "JCXZ") {
            const code = mnem === "LOOP" ? 0xE2 : (mnem === "LOOPE" || mnem === "LOOPZ") ? 0xE1 : mnem === "JCXZ" ? 0xE3 : 0xE0;
            const target = evalExpr(args[0] || "", symbols, allowUndef);
            if (!target.ok) throw new Error(target.error || "Invalid target");
            const rel = target.value - (loc + 2);
            if (passNum === 2 && (rel < -128 || rel > 127)) throw new Error(`${mnem} target out of range (${rel}).`);
            emitted = [code, rel & 0xFF];
          } else if (mnem === "INT") {
            const ev = evalExpr(args[0] || "0", symbols, allowUndef);
            if (!ev.ok) throw new Error(ev.error || "Invalid INT number");
            emitted = (ev.value & 0xFF) === 3 ? [0xCC] : [0xCD, ev.value & 0xFF];
          } else if (mnem === "RET") {
            if (args.length === 0) emitted = [0xC3];
            else {
              const ev = evalExpr(args[0], symbols, allowUndef);
              emitted = [0xC2, ev.value & 0xFF, (ev.value >> 8) & 0xFF];
            }
          } else if (mnem === "JMP" || mnem === "CALL") {
            const isCall = mnem === "CALL";
            const a0 = args[0] || "";
            if (/^(SHORT\s+)?/i.test(a0)) {
              const cleaned = a0.replace(/^SHORT\s+/i, "").replace(/^NEAR\s+/i, "").trim();
              const op = parseOperand(cleaned, symbols, allowUndef);
              if (op.type === "reg16" || op.type === "mem") {
                emitted = emitWithSegPfx(op, [0xFF], encodeModRM(isCall ? 2 : 4, op));
              } else {
                const ev = evalExpr(cleaned, symbols, allowUndef);
                if (!ev.ok) throw new Error(ev.error || "Invalid target");
                const rel = ev.value - (loc + 3);
                emitted = [isCall ? 0xE8 : 0xE9, rel & 0xFF, (rel >> 8) & 0xFF];
              }
            }
          } else if (mnem === "PUSH" || mnem === "POP") {
            const isPush = mnem === "PUSH";
            const op = parseOperand(args[0] || "", symbols, allowUndef);
            if (op.type === "reg16") emitted = [(isPush ? 0x50 : 0x58) | op.reg];
            else if (op.type === "sreg") emitted = [(isPush ? 0x06 : 0x07) | (op.reg << 3)];
            else if (op.type === "mem") emitted = isPush ? emitWithSegPfx(op, [0xFF], encodeModRM(6, op)) : emitWithSegPfx(op, [0x8F], encodeModRM(0, op));
            else throw new Error(`Invalid operand for ${mnem}`);
          } else if (mnem === "INC" || mnem === "DEC") {
            const isDec = mnem === "DEC";
            const op = parseOperand(args[0] || "", symbols, allowUndef);
            if (op.type === "reg16") emitted = [(isDec ? 0x48 : 0x40) | op.reg];
            else if (op.type === "reg8") emitted = [0xFE, 0xC0 | ((isDec ? 1 : 0) << 3) | op.reg];
            else if (op.type === "mem") {
              const sz = op.size || 8;
              emitted = emitWithSegPfx(op, [sz === 16 ? 0xFF : 0xFE], encodeModRM(isDec ? 1 : 0, op));
            } else throw new Error(`Invalid operand for ${mnem}`);
          } else if (Object.prototype.hasOwnProperty.call(UNARY_F6, mnem)) {
            const ext = UNARY_F6[mnem];
            const op = parseOperand(args[0] || "", symbols, allowUndef);
            if (op.type === "reg8") emitted = [0xF6, 0xC0 | (ext << 3) | op.reg];
            else if (op.type === "reg16") emitted = [0xF7, 0xC0 | (ext << 3) | op.reg];
            else if (op.type === "mem") {
              const sz = op.size || 16;
              emitted = emitWithSegPfx(op, [sz === 16 ? 0xF7 : 0xF6], encodeModRM(ext, op));
            } else throw new Error(`Invalid operand for ${mnem}`);
          } else if (mnem === "MOV") {
            if (args.length !== 2) throw new Error("MOV requires 2 operands");
            const dst = parseOperand(args[0], symbols, allowUndef);
            const src = parseOperand(args[1], symbols, allowUndef);
            if (dst.type === "error") throw new Error(dst.error);
            if (src.type === "error") throw new Error(src.error);

            if (dst.type === "reg8" && src.type === "imm") emitted = [0xB0 | dst.reg, src.value & 0xFF];
            else if (dst.type === "reg16" && src.type === "imm") emitted = [0xB8 | dst.reg, src.value & 0xFF, (src.value >> 8) & 0xFF];
            else if (dst.type === "sreg" && (src.type === "reg16" || src.type === "mem")) emitted = emitWithSegPfx(src, [0x8E], encodeModRM(dst.reg, src));
            else if ((dst.type === "reg16" || dst.type === "mem") && src.type === "sreg") emitted = emitWithSegPfx(dst, [0x8C], encodeModRM(src.reg, dst));
            else if (dst.type === "reg8" && (src.type === "reg8" || src.type === "mem")) emitted = emitWithSegPfx(src, [0x8A], encodeModRM(dst.reg, src));
            else if (dst.type === "reg16" && (src.type === "reg16" || src.type === "mem")) emitted = emitWithSegPfx(src, [0x8B], encodeModRM(dst.reg, src));
            else if (dst.type === "mem" && src.type === "reg8") emitted = emitWithSegPfx(dst, [0x88], encodeModRM(src.reg, dst));
            else if (dst.type === "mem" && src.type === "reg16") emitted = emitWithSegPfx(dst, [0x89], encodeModRM(src.reg, dst));
            else if (dst.type === "mem" && src.type === "imm") {
              const sz = dst.size || (src.value > 255 || src.value < -128 ? 16 : 8);
              if (sz === 16) emitted = [...emitWithSegPfx(dst, [0xC7], encodeModRM(0, dst)), src.value & 0xFF, (src.value >> 8) & 0xFF];
              else emitted = [...emitWithSegPfx(dst, [0xC6], encodeModRM(0, dst)), src.value & 0xFF];
            } else {
              throw new Error(`Unsupported MOV operand combination: ${args[0]}, ${args[1]}`);
            }
          } else if (Object.prototype.hasOwnProperty.call(ALU_OPS, mnem)) {
            if (args.length !== 2) throw new Error(`${mnem} requires 2 operands`);
            const alu = ALU_OPS[mnem];
            const dst = parseOperand(args[0], symbols, allowUndef);
            const src = parseOperand(args[1], symbols, allowUndef);
            if (dst.type === "error") throw new Error(dst.error);
            if (src.type === "error") throw new Error(src.error);

            if (dst.type === "reg8" && src.type === "imm") {
              if (dst.reg === 0) emitted = [(alu << 3) | 0x04, src.value & 0xFF];
              else emitted = [0x80, 0xC0 | (alu << 3) | dst.reg, src.value & 0xFF];
            } else if (dst.type === "reg16" && src.type === "imm") {
              if (dst.reg === 0) {
                emitted = [(alu << 3) | 0x05, src.value & 0xFF, (src.value >> 8) & 0xFF];
              } else {
                emitted = [0x81, 0xC0 | (alu << 3) | dst.reg, src.value & 0xFF, (src.value >> 8) & 0xFF];
              }
            } else if (dst.type === "reg8" && (src.type === "reg8" || src.type === "mem")) {
              emitted = emitWithSegPfx(src, [(alu << 3) | 0x02], encodeModRM(dst.reg, src));
            } else if (dst.type === "reg16" && (src.type === "reg16" || src.type === "mem")) {
              emitted = emitWithSegPfx(src, [(alu << 3) | 0x03], encodeModRM(dst.reg, src));
            } else if (dst.type === "mem" && src.type === "reg8") {
              emitted = emitWithSegPfx(dst, [(alu << 3) | 0x00], encodeModRM(src.reg, dst));
            } else if (dst.type === "mem" && src.type === "reg16") {
              emitted = emitWithSegPfx(dst, [(alu << 3) | 0x01], encodeModRM(src.reg, dst));
            } else if (dst.type === "mem" && src.type === "imm") {
              const sz = dst.size || (src.value > 255 || src.value < -128 ? 16 : 8);
              if (sz === 16) emitted = [...emitWithSegPfx(dst, [0x81], encodeModRM(alu, dst)), src.value & 0xFF, (src.value >> 8) & 0xFF];
              else emitted = [...emitWithSegPfx(dst, [0x80], encodeModRM(alu, dst)), src.value & 0xFF];
            } else throw new Error(`Unsupported ${mnem} operands`);
          } else if (mnem === "TEST") {
            const dst = parseOperand(args[0], symbols, allowUndef);
            const src = parseOperand(args[1], symbols, allowUndef);
            if (dst.type === "reg8" && src.type === "imm") emitted = dst.reg === 0 ? [0xA8, src.value & 0xFF] : [0xF6, 0xC0 | dst.reg, src.value & 0xFF];
            else if (dst.type === "reg16" && src.type === "imm") emitted = dst.reg === 0 ? [0xA9, src.value & 0xFF, (src.value >> 8) & 0xFF] : [0xF7, 0xC0 | dst.reg, src.value & 0xFF, (src.value >> 8) & 0xFF];
            else if (dst.type === "reg8" && (src.type === "reg8" || src.type === "mem")) emitted = emitWithSegPfx(src, [0x84], encodeModRM(dst.reg, src));
            else if (dst.type === "reg16" && (src.type === "reg16" || src.type === "mem")) emitted = emitWithSegPfx(src, [0x85], encodeModRM(dst.reg, src));
            else if (dst.type === "mem" && src.type === "reg8") emitted = emitWithSegPfx(dst, [0x84], encodeModRM(src.reg, dst));
            else if (dst.type === "mem" && src.type === "reg16") emitted = emitWithSegPfx(dst, [0x85], encodeModRM(src.reg, dst));
            else throw new Error("Unsupported TEST operands");
          } else if (mnem === "XCHG") {
            const a = parseOperand(args[0], symbols, allowUndef);
            const b = parseOperand(args[1], symbols, allowUndef);
            if (a.type === "reg16" && b.type === "reg16" && (a.reg === 0 || b.reg === 0)) {
              emitted = [0x90 | (a.reg === 0 ? b.reg : a.reg)];
            } else if (a.type === "reg8" && (b.type === "reg8" || b.type === "mem")) {
              emitted = emitWithSegPfx(b, [0x86], encodeModRM(a.reg, b));
            } else if (a.type === "reg16" && (b.type === "reg16" || b.type === "mem")) {
              emitted = emitWithSegPfx(b, [0x87], encodeModRM(a.reg, b));
            } else if (a.type === "mem" && b.type === "reg8") emitted = emitWithSegPfx(a, [0x86], encodeModRM(b.reg, a));
            else if (a.type === "mem" && b.type === "reg16") emitted = emitWithSegPfx(a, [0x87], encodeModRM(b.reg, a));
            else throw new Error("Unsupported XCHG operands");
          } else if (mnem === "LEA" || mnem === "LDS" || mnem === "LES") {
            const dst = parseOperand(args[0], symbols, allowUndef);
            const src = parseOperand(args[1], symbols, allowUndef);
            const opcode = mnem === "LEA" ? 0x8D : mnem === "LDS" ? 0xC5 : 0xC4;
            if (dst.type !== "reg16" || src.type !== "mem") throw new Error(`${mnem} requires reg16, [mem]`);
            emitted = emitWithSegPfx(src, [opcode], encodeModRM(dst.reg, src));
          } else if (Object.prototype.hasOwnProperty.call(SHIFT_OPS, mnem)) {
            const sh = SHIFT_OPS[mnem];
            const dst = parseOperand(args[0], symbols, allowUndef);
            const cntOp = args[1] ? parseOperand(args[1], symbols, allowUndef) : { type: "imm", value: 1 };
            const isWord = dst.type === "reg16" || (dst.type === "mem" && dst.size === 16);
            if (cntOp.type === "reg8" && cntOp.reg === 1) { // CL
              emitted = emitWithSegPfx(dst, [isWord ? 0xD3 : 0xD2], encodeModRM(sh, dst));
            } else if (cntOp.type === "imm" && cntOp.value === 1) {
              emitted = emitWithSegPfx(dst, [isWord ? 0xD1 : 0xD0], encodeModRM(sh, dst));
            } else if (cntOp.type === "imm" && cntOp.value >= 1 && cntOp.value <= 8) {
              // On pure 8086, repeat single-bit shift imm times for compatibility
              const single = emitWithSegPfx(dst, [isWord ? 0xD1 : 0xD0], encodeModRM(sh, dst));
              emitted = [];
              for (let k = 0; k < cntOp.value; k++) emitted.push(...single);
            } else {
              throw new Error(`8086 ${mnem} count must be 1 or CL`);
            }
          } else if (mnem === "IN") {
            const dst = parseOperand(args[0], symbols, allowUndef);
            const src = parseOperand(args[1], symbols, allowUndef);
            const isWord = dst.type === "reg16";
            if (src.type === "reg16" && src.reg === 2) emitted = [isWord ? 0xED : 0xEC];
            else if (src.type === "imm") emitted = [isWord ? 0xE5 : 0xE4, src.value & 0xFF];
            else throw new Error("Invalid IN operands (use AL/AX, imm8/DX)");
          } else if (mnem === "OUT") {
            const dst = parseOperand(args[0], symbols, allowUndef);
            const src = parseOperand(args[1], symbols, allowUndef);
            const isWord = src.type === "reg16";
            if (dst.type === "reg16" && dst.reg === 2) emitted = [isWord ? 0xEF : 0xEE];
            else if (dst.type === "imm") emitted = [isWord ? 0xE7 : 0xE6, dst.value & 0xFF];
            else throw new Error("Invalid OUT operands (use imm8/DX, AL/AX)");
          } else if (mnem === "AAM") {
            const b = args[0] ? evalExpr(args[0], symbols, allowUndef).value : 10;
            emitted = [0xD4, b & 0xFF];
          } else if (mnem === "AAD") {
            const b = args[0] ? evalExpr(args[0], symbols, allowUndef).value : 10;
            emitted = [0xD5, b & 0xFF];
          } else {
            throw new Error(`Unknown instruction or directive: ${mnem}`);
          }
        } catch (err) {
          if (passNum === 2) errors.push({ line: item.lineNo, msg: err.message });
          emitted = [0x90];
        }

        if (repPrefix !== null) emitted = [repPrefix, ...emitted];

        if (passNum === 2) {
          const phys = ((baseSeg << 4) + startLoc) & 0xFFFFF;
          sourceMap[phys] = item.lineNo;
          listing.push({ lineNo: item.lineNo, addr: startLoc, bytes: emitted, source: item.raw.trim() });
          for (const b of emitted) bytes.push(b);
        }
        loc = (loc + emitted.length) & 0xFFFF;
      }

      return { bytes, sourceMap, listing, entryOff: entryOff === null ? origin : entryOff };
    }

    runPass(1);
    const result = runPass(2);

    return {
      ok: errors.length === 0,
      bytes: new Uint8Array(result.bytes),
      loadSeg: baseSeg,
      loadOff: origin,
      entryOff: result.entryOff,
      sourceMap: result.sourceMap,
      listing: result.listing,
      symbols,
      errors,
      warnings
    };
  }

  global.Assembler8086 = { assemble };
})(window);
