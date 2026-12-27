/* ============================================================================
   Intel 8086 CPU Core, Interrupt Controller (BIOS/DOS) & Disassembler
   Full 1 MB address space, 64 KB I/O ports, ModR/M decoder, all 8086 flags
   ============================================================================ */
(function (global) {
  "use strict";

  const FLAG_CF = 0x0001;
  const FLAG_PF = 0x0004;
  const FLAG_AF = 0x0010;
  const FLAG_ZF = 0x0040;
  const FLAG_SF = 0x0080;
  const FLAG_TF = 0x0100;
  const FLAG_IF = 0x0200;
  const FLAG_DF = 0x0400;
  const FLAG_OF = 0x0800;

  const REG16 = ["AX", "CX", "DX", "BX", "SP", "BP", "SI", "DI"];
  const REG8  = ["AL", "CL", "DL", "BL", "AH", "CH", "DH", "BH"];
  const SREG  = ["ES", "CS", "SS", "DS"];

  // Even parity lookup table (0..255)
  const PARITY = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let bits = 0, v = i;
    while (v) { bits += v & 1; v >>>= 1; }
    PARITY[i] = (bits & 1) === 0 ? 1 : 0;
  }

  function sign8(v) { return (v << 24) >> 24; }
  function sign16(v) { return (v << 16) >> 16; }
  function hex(v, w) { return (v >>> 0).toString(16).toUpperCase().padStart(w, "0"); }

  class CPU8086 {
    constructor() {
      this.mem = new Uint8Array(0x100000); // 1 MB physical RAM
      this.ports = new Uint8Array(0x10000); // 64 KB I/O port space
      this.regs = {
        AX: 0, BX: 0, CX: 0, DX: 0,
        SP: 0xFFFE, BP: 0, SI: 0, DI: 0,
        CS: 0x0100, DS: 0x0100, ES: 0x0100, SS: 0x0100,
        IP: 0x0000,
        FLAGS: 0x0002 // bit 1 always 1 on 8086
      };

      this.halted = false;
      this.waitingForKey = false;
      this.waitKeyMode = null; // "int16_00" | "int21_01" | "int21_08" | "int21_0a"
      this.lineBufAddr = 0;
      this.lineBufMax = 0;
      this.lineBufCur = "";

      this.instrCount = 0;
      this.cycleCount = 0;
      this.exitCode = null;
      this.error = null;

      this.keyboardQueue = [];
      this.videoMode = 0x03; // 80x25 color text
      this.cursorRow = 0;
      this.cursorCol = 0;

      this.onPortWrite = null;
      this.onPortRead = null;
      this.onMemWrite = null;
      this.onVideoUpdate = null;
      this.onGfxUpdate = null;
      this.onLog = null;

      this.lastChanges = { regs: new Set(), flags: false, ports: new Set() };
      this._initIVT();
      this.clearTextScreen();
    }

    reset(keepMemory = false) {
      if (!keepMemory) {
        this.mem.fill(0);
        this.ports.fill(0);
        this._initIVT();
        this.clearTextScreen();
      }
      this.regs.AX = 0; this.regs.BX = 0; this.regs.CX = 0; this.regs.DX = 0;
      this.regs.SP = 0xFFFE; this.regs.BP = 0; this.regs.SI = 0; this.regs.DI = 0;
      this.regs.CS = 0x0100; this.regs.DS = 0x0100; this.regs.ES = 0x0100; this.regs.SS = 0x0100;
      this.regs.IP = 0x0000;
      this.regs.FLAGS = 0x0202; // IF=1, bit1=1
      this.halted = false;
      this.waitingForKey = false;
      this.waitKeyMode = null;
      this.lineBufCur = "";
      this.instrCount = 0;
      this.cycleCount = 0;
      this.exitCode = null;
      this.error = null;
      this.videoMode = 0x03;
      this.cursorRow = 0;
      this.cursorCol = 0;
      this.keyboardQueue = [];
      this.lastChanges = { regs: new Set(), flags: false, ports: new Set() };
    }

    _initIVT() {
      // Populate IVT entries (0x0000:0000 - 0x0000:03FF) pointing to stub ROM handlers at F000:xx00
      for (let i = 0; i < 256; i++) {
        this.writePhys16(i * 4, i & 0xFF);
        this.writePhys16(i * 4 + 2, 0xF000);
        this.mem[0xF0000 + i] = 0xCF; // IRET
      }
    }

    // ---- Physical & Segmented Memory ----
    phys(seg, off) {
      return (((seg & 0xFFFF) << 4) + (off & 0xFFFF)) & 0xFFFFF;
    }

    readPhys8(addr) {
      return this.mem[addr & 0xFFFFF];
    }

    readPhys16(addr) {
      const a = addr & 0xFFFFF;
      return this.mem[a] | (this.mem[(a + 1) & 0xFFFFF] << 8);
    }

    writePhys8(addr, val) {
      const a = addr & 0xFFFFF;
      const b = val & 0xFF;
      this.mem[a] = b;
      if (a >= 0xB8000 && a < 0xB8FA0) {
        if (this.onVideoUpdate) this.onVideoUpdate();
      } else if (a >= 0xA0000 && a < 0xAFA00) {
        if (this.onGfxUpdate) this.onGfxUpdate();
      }
      if (this.onMemWrite) this.onMemWrite(a, b);
    }

    writePhys16(addr, val) {
      this.writePhys8(addr, val & 0xFF);
      this.writePhys8((addr + 1) & 0xFFFFF, (val >> 8) & 0xFF);
    }

    readSeg8(seg, off) { return this.readPhys8(this.phys(seg, off)); }
    readSeg16(seg, off) {
      const lo = this.readPhys8(this.phys(seg, off));
      const hi = this.readPhys8(this.phys(seg, (off + 1) & 0xFFFF));
      return lo | (hi << 8);
    }
    writeSeg8(seg, off, val) { this.writePhys8(this.phys(seg, off), val); }
    writeSeg16(seg, off, val) {
      this.writePhys8(this.phys(seg, off), val & 0xFF);
      this.writePhys8(this.phys(seg, (off + 1) & 0xFFFF), (val >> 8) & 0xFF);
    }

    // ---- I/O Ports ----
    in8(port) {
      const p = port & 0xFFFF;
      if (this.onPortRead) {
        const v = this.onPortRead(p);
        if (v !== undefined && v !== null) return v & 0xFF;
      }
      return this.ports[p];
    }

    in16(port) {
      const p = port & 0xFFFF;
      return this.in8(p) | (this.in8((p + 1) & 0xFFFF) << 8);
    }

    out8(port, val) {
      const p = port & 0xFFFF;
      const b = val & 0xFF;
      this.ports[p] = b;
      this.lastChanges.ports.add(p);
      if (this.onPortWrite) this.onPortWrite(p, b);
    }

    out16(port, val) {
      const p = port & 0xFFFF;
      this.out8(p, val & 0xFF);
      this.out8((p + 1) & 0xFFFF, (val >> 8) & 0xFF);
    }

    // ---- Register Accessors ----
    getReg16(idx) { return this.regs[REG16[idx]] & 0xFFFF; }
    setReg16(idx, val) {
      const name = REG16[idx];
      const v = val & 0xFFFF;
      if (this.regs[name] !== v) this.lastChanges.regs.add(name);
      this.regs[name] = v;
    }

    getReg8(idx) {
      const name = REG8[idx];
      const base = name[0] + "X";
      return name[1] === "L" ? (this.regs[base] & 0xFF) : ((this.regs[base] >> 8) & 0xFF);
    }

    setReg8(idx, val) {
      const name = REG8[idx];
      const base = name[0] + "X";
      const old = this.regs[base];
      const b = val & 0xFF;
      const nv = name[1] === "L" ? ((old & 0xFF00) | b) : ((old & 0x00FF) | (b << 8));
      if (old !== nv) this.lastChanges.regs.add(base);
      this.regs[base] = nv;
    }

    getSReg(idx) { return this.regs[SREG[idx & 3]] & 0xFFFF; }
    setSReg(idx, val) {
      const name = SREG[idx & 3];
      const v = val & 0xFFFF;
      if (this.regs[name] !== v) this.lastChanges.regs.add(name);
      this.regs[name] = v;
    }

    setFlag(mask, on) {
      const old = this.regs.FLAGS;
      if (on) this.regs.FLAGS |= mask;
      else this.regs.FLAGS &= ~mask;
      this.regs.FLAGS = (this.regs.FLAGS | 0x0002) & 0x0FD7;
      if (this.regs.FLAGS !== old) this.lastChanges.flags = true;
    }

    getFlag(mask) { return (this.regs.FLAGS & mask) !== 0; }

    updateSZP8(res) {
      const r = res & 0xFF;
      this.setFlag(FLAG_ZF, r === 0);
      this.setFlag(FLAG_SF, (r & 0x80) !== 0);
      this.setFlag(FLAG_PF, PARITY[r] === 1);
    }

    updateSZP16(res) {
      const r = res & 0xFFFF;
      this.setFlag(FLAG_ZF, r === 0);
      this.setFlag(FLAG_SF, (r & 0x8000) !== 0);
      this.setFlag(FLAG_PF, PARITY[r & 0xFF] === 1);
    }

    // ---- Stack Helpers ----
    push16(val) {
      const sp = (this.regs.SP - 2) & 0xFFFF;
      this.regs.SP = sp;
      this.lastChanges.regs.add("SP");
      this.writeSeg16(this.regs.SS, sp, val & 0xFFFF);
    }

    pop16() {
      const sp = this.regs.SP;
      const v = this.readSeg16(this.regs.SS, sp);
      this.regs.SP = (sp + 2) & 0xFFFF;
      this.lastChanges.regs.add("SP");
      return v;
    }

    // ---- Video Text Helpers ----
    clearTextScreen(attr = 0x07) {
      for (let i = 0; i < 80 * 25; i++) {
        this.mem[0xB8000 + i * 2] = 0x20;
        this.mem[0xB8000 + i * 2 + 1] = attr;
      }
      this.cursorRow = 0;
      this.cursorCol = 0;
      if (this.onVideoUpdate) this.onVideoUpdate();
    }

    scrollTextUp(lines = 1, attr = 0x07) {
      const n = Math.min(25, Math.max(1, lines));
      for (let r = 0; r < 25 - n; r++) {
        for (let c = 0; c < 80 * 2; c++) {
          this.mem[0xB8000 + r * 160 + c] = this.mem[0xB8000 + (r + n) * 160 + c];
        }
      }
      for (let r = 25 - n; r < 25; r++) {
        for (let c = 0; c < 80; c++) {
          const off = 0xB8000 + r * 160 + c * 2;
          this.mem[off] = 0x20;
          this.mem[off + 1] = attr;
        }
      }
    }

    putTeletypeChar(ch, attr = 0x07) {
      const code = ch & 0xFF;
      if (code === 0x0D) {
        this.cursorCol = 0;
      } else if (code === 0x0A) {
        this.cursorRow++;
      } else if (code === 0x08) {
        if (this.cursorCol > 0) this.cursorCol--;
        const off = 0xB8000 + (this.cursorRow * 80 + this.cursorCol) * 2;
        this.mem[off] = 0x20;
      } else if (code === 0x09) {
        this.cursorCol = Math.min(79, (this.cursorCol + 4) & ~3);
      } else {
        const off = 0xB8000 + (this.cursorRow * 80 + this.cursorCol) * 2;
        this.mem[off] = code;
        this.mem[off + 1] = attr;
        this.cursorCol++;
        if (this.cursorCol >= 80) {
          this.cursorCol = 0;
          this.cursorRow++;
        }
      }
      if (this.cursorRow >= 25) {
        this.scrollTextUp(1, 0x07);
        this.cursorRow = 24;
      }
      if (this.onVideoUpdate) this.onVideoUpdate();
    }

    clearGfxScreen(color = 0) {
      this.mem.fill(color & 0xFF, 0xA0000, 0xA0000 + 320 * 200);
      if (this.onGfxUpdate) this.onGfxUpdate();
    }

    // ---- Keyboard Input Queue ----
    pushKey(charCode, scanCode = 0) {
      this.keyboardQueue.push({ ascii: charCode & 0xFF, scan: scanCode & 0xFF });
      if (this.waitingForKey) {
        this._servicePendingKey();
      }
    }

    _servicePendingKey() {
      if (!this.waitingForKey || this.keyboardQueue.length === 0) return;
      const mode = this.waitKeyMode;

      if (mode === "int16_00") {
        const k = this.keyboardQueue.shift();
        this.setReg8(0, k.ascii);
        this.setReg8(4, k.scan);
        this.waitingForKey = false;
        this.waitKeyMode = null;
      } else if (mode === "int21_01" || mode === "int21_08") {
        const k = this.keyboardQueue.shift();
        this.setReg8(0, k.ascii);
        if (mode === "int21_01") {
          this.putTeletypeChar(k.ascii);
          if (k.ascii === 0x0D) this.putTeletypeChar(0x0A);
        }
        this.waitingForKey = false;
        this.waitKeyMode = null;
      } else if (mode === "int21_0a") {
        while (this.keyboardQueue.length > 0 && this.waitingForKey) {
          const k = this.keyboardQueue.shift();
          if (k.ascii === 0x0D || k.ascii === 0x0A) {
            // Finalize buffered input
            const len = this.lineBufCur.length;
            this.writePhys8(this.lineBufAddr + 1, len);
            for (let i = 0; i < len; i++) {
              this.writePhys8(this.lineBufAddr + 2 + i, this.lineBufCur.charCodeAt(i));
            }
            this.writePhys8(this.lineBufAddr + 2 + len, 0x0D);
            this.putTeletypeChar(0x0D);
            this.putTeletypeChar(0x0A);
            this.lineBufCur = "";
            this.waitingForKey = false;
            this.waitKeyMode = null;
            break;
          } else if (k.ascii === 0x08) {
            if (this.lineBufCur.length > 0) {
              this.lineBufCur = this.lineBufCur.slice(0, -1);
              this.putTeletypeChar(0x08);
            }
          } else if (k.ascii >= 0x20 && k.ascii <= 0x7E) {
            if (this.lineBufCur.length < this.lineBufMax - 1) {
              this.lineBufCur += String.fromCharCode(k.ascii);
              this.putTeletypeChar(k.ascii);
            }
          }
        }
      }
    }

    // ---- Fetch Helpers ----
    fetch8() {
      const b = this.readSeg8(this.regs.CS, this.regs.IP);
      this.regs.IP = (this.regs.IP + 1) & 0xFFFF;
      return b;
    }

    fetch16() {
      const lo = this.fetch8();
      const hi = this.fetch8();
      return lo | (hi << 8);
    }

    // ---- ALU Core ----
    alu8(op, a, b) {
      let res = 0, cf = false, of = false, af = false;
      const ua = a & 0xFF, ub = b & 0xFF;
      const cIn = this.getFlag(FLAG_CF) ? 1 : 0;
      switch (op) {
        case 0: // ADD
          res = ua + ub;
          cf = res > 0xFF;
          of = ((ua ^ res) & (ub ^ res) & 0x80) !== 0;
          af = ((ua ^ ub ^ res) & 0x10) !== 0;
          break;
        case 1: // OR
          res = ua | ub;
          break;
        case 2: // ADC
          res = ua + ub + cIn;
          cf = res > 0xFF;
          of = ((ua ^ res) & (ub ^ res) & 0x80) !== 0;
          af = ((ua ^ ub ^ res) & 0x10) !== 0;
          break;
        case 3: // SBB
          res = ua - ub - cIn;
          cf = res < 0;
          of = ((ua ^ ub) & (ua ^ res) & 0x80) !== 0;
          af = ((ua ^ ub ^ res) & 0x10) !== 0;
          break;
        case 4: // AND
          res = ua & ub;
          break;
        case 5: // SUB
        case 7: // CMP
          res = ua - ub;
          cf = res < 0;
          of = ((ua ^ ub) & (ua ^ res) & 0x80) !== 0;
          af = ((ua ^ ub ^ res) & 0x10) !== 0;
          break;
        case 6: // XOR
          res = ua ^ ub;
          break;
      }
      this.setFlag(FLAG_CF, cf);
      this.setFlag(FLAG_OF, of);
      this.setFlag(FLAG_AF, af);
      this.updateSZP8(res);
      return res & 0xFF;
    }

    alu16(op, a, b) {
      let res = 0, cf = false, of = false, af = false;
      const ua = a & 0xFFFF, ub = b & 0xFFFF;
      const cIn = this.getFlag(FLAG_CF) ? 1 : 0;
      switch (op) {
        case 0: // ADD
          res = ua + ub;
          cf = res > 0xFFFF;
          of = ((ua ^ res) & (ub ^ res) & 0x8000) !== 0;
          af = ((ua ^ ub ^ res) & 0x10) !== 0;
          break;
        case 1: // OR
          res = ua | ub;
          break;
        case 2: // ADC
          res = ua + ub + cIn;
          cf = res > 0xFFFF;
          of = ((ua ^ res) & (ub ^ res) & 0x8000) !== 0;
          af = ((ua ^ ub ^ res) & 0x10) !== 0;
          break;
        case 3: // SBB
          res = ua - ub - cIn;
          cf = res < 0;
          of = ((ua ^ ub) & (ua ^ res) & 0x8000) !== 0;
          af = ((ua ^ ub ^ res) & 0x10) !== 0;
          break;
        case 4: // AND
          res = ua & ub;
          break;
        case 5: // SUB
        case 7: // CMP
          res = ua - ub;
          cf = res < 0;
          of = ((ua ^ ub) & (ua ^ res) & 0x8000) !== 0;
          af = ((ua ^ ub ^ res) & 0x10) !== 0;
          break;
        case 6: // XOR
          res = ua ^ ub;
          break;
      }
      this.setFlag(FLAG_CF, cf);
      this.setFlag(FLAG_OF, of);
      this.setFlag(FLAG_AF, af);
      this.updateSZP16(res);
      return res & 0xFFFF;
    }

    // ---- Shift / Rotate Core ----
    shift8(op, val, count) {
      let v = val & 0xFF;
      const cnt = count & 0x1F;
      if (cnt === 0) return v;
      let cf = this.getFlag(FLAG_CF);
      let of = this.getFlag(FLAG_OF);
      for (let i = 0; i < cnt; i++) {
        switch (op) {
          case 0: // ROL
            cf = (v & 0x80) !== 0;
            v = ((v << 1) | (cf ? 1 : 0)) & 0xFF;
            of = ((v >> 7) & 1) !== (cf ? 1 : 0);
            break;
          case 1: // ROR
            cf = (v & 1) !== 0;
            v = ((v >>> 1) | (cf ? 0x80 : 0)) & 0xFF;
            of = (((v >> 7) ^ (v >> 6)) & 1) !== 0;
            break;
          case 2: { // RCL
            const oldC = cf ? 1 : 0;
            cf = (v & 0x80) !== 0;
            v = ((v << 1) | oldC) & 0xFF;
            of = ((v >> 7) & 1) !== (cf ? 1 : 0);
            break;
          }
          case 3: { // RCR
            const oldC = cf ? 0x80 : 0;
            cf = (v & 1) !== 0;
            v = ((v >>> 1) | oldC) & 0xFF;
            of = (((v >> 7) ^ (v >> 6)) & 1) !== 0;
            break;
          }
          case 4: // SHL / SAL
          case 6:
            cf = (v & 0x80) !== 0;
            v = (v << 1) & 0xFF;
            of = ((v >> 7) & 1) !== (cf ? 1 : 0);
            break;
          case 5: // SHR
            cf = (v & 1) !== 0;
            of = (v & 0x80) !== 0;
            v = (v >>> 1) & 0xFF;
            break;
          case 7: // SAR
            cf = (v & 1) !== 0;
            of = false;
            v = ((v & 0x80) | (v >>> 1)) & 0xFF;
            break;
        }
      }
      this.setFlag(FLAG_CF, cf);
      if (cnt === 1) this.setFlag(FLAG_OF, of);
      if (op >= 4) this.updateSZP8(v);
      return v;
    }

    shift16(op, val, count) {
      let v = val & 0xFFFF;
      const cnt = count & 0x1F;
      if (cnt === 0) return v;
      let cf = this.getFlag(FLAG_CF);
      let of = this.getFlag(FLAG_OF);
      for (let i = 0; i < cnt; i++) {
        switch (op) {
          case 0: // ROL
            cf = (v & 0x8000) !== 0;
            v = ((v << 1) | (cf ? 1 : 0)) & 0xFFFF;
            of = ((v >> 15) & 1) !== (cf ? 1 : 0);
            break;
          case 1: // ROR
            cf = (v & 1) !== 0;
            v = ((v >>> 1) | (cf ? 0x8000 : 0)) & 0xFFFF;
            of = (((v >> 15) ^ (v >> 14)) & 1) !== 0;
            break;
          case 2: { // RCL
            const oldC = cf ? 1 : 0;
            cf = (v & 0x8000) !== 0;
            v = ((v << 1) | oldC) & 0xFFFF;
            of = ((v >> 15) & 1) !== (cf ? 1 : 0);
            break;
          }
          case 3: { // RCR
            const oldC = cf ? 0x8000 : 0;
            cf = (v & 1) !== 0;
            v = ((v >>> 1) | oldC) & 0xFFFF;
            of = (((v >> 15) ^ (v >> 14)) & 1) !== 0;
            break;
          }
          case 4: // SHL / SAL
          case 6:
            cf = (v & 0x8000) !== 0;
            v = (v << 1) & 0xFFFF;
            of = ((v >> 15) & 1) !== (cf ? 1 : 0);
            break;
          case 5: // SHR
            cf = (v & 1) !== 0;
            of = (v & 0x8000) !== 0;
            v = (v >>> 1) & 0xFFFF;
            break;
          case 7: // SAR
            cf = (v & 1) !== 0;
            of = false;
            v = ((v & 0x8000) | (v >>> 1)) & 0xFFFF;
            break;
        }
      }
      this.setFlag(FLAG_CF, cf);
      if (cnt === 1) this.setFlag(FLAG_OF, of);
      if (op >= 4) this.updateSZP16(v);
      return v;
    }

    // ---- ModR/M Address Decoding ----
    decodeModRM(segOverride) {
      const modrm = this.fetch8();
      const mod = (modrm >> 6) & 3;
      const reg = (modrm >> 3) & 7;
      const rm = modrm & 7;
      if (mod === 3) {
        return { mod, reg, rm, isReg: true, seg: 0, off: 0 };
      }
      let seg = this.regs.DS;
      let off = 0;
      if (mod === 0 && rm === 6) {
        off = this.fetch16();
      } else {
        switch (rm) {
          case 0: off = (this.regs.BX + this.regs.SI) & 0xFFFF; break;
          case 1: off = (this.regs.BX + this.regs.DI) & 0xFFFF; break;
          case 2: off = (this.regs.BP + this.regs.SI) & 0xFFFF; seg = this.regs.SS; break;
          case 3: off = (this.regs.BP + this.regs.DI) & 0xFFFF; seg = this.regs.SS; break;
          case 4: off = this.regs.SI; break;
          case 5: off = this.regs.DI; break;
          case 6: off = this.regs.BP; seg = this.regs.SS; break;
          case 7: off = this.regs.BX; break;
        }
        if (mod === 1) {
          off = (off + sign8(this.fetch8())) & 0xFFFF;
        } else if (mod === 2) {
          off = (off + this.fetch16()) & 0xFFFF;
        }
      }
      if (segOverride !== null) seg = segOverride;
      return { mod, reg, rm, isReg: false, seg, off };
    }

    readRM8(m) { return m.isReg ? this.getReg8(m.rm) : this.readSeg8(m.seg, m.off); }
    writeRM8(m, v) { if (m.isReg) this.setReg8(m.rm, v); else this.writeSeg8(m.seg, m.off, v); }
    readRM16(m) { return m.isReg ? this.getReg16(m.rm) : this.readSeg16(m.seg, m.off); }
    writeRM16(m, v) { if (m.isReg) this.setReg16(m.rm, v); else this.writeSeg16(m.seg, m.off, v); }

    // ---- Condition Check for Jcc ----
    checkCond(cc) {
      const cf = this.getFlag(FLAG_CF);
      const zf = this.getFlag(FLAG_ZF);
      const sf = this.getFlag(FLAG_SF);
      const of = this.getFlag(FLAG_OF);
      const pf = this.getFlag(FLAG_PF);
      switch (cc & 0xF) {
        case 0x0: return of;
        case 0x1: return !of;
        case 0x2: return cf;
        case 0x3: return !cf;
        case 0x4: return zf;
        case 0x5: return !zf;
        case 0x6: return cf || zf;
        case 0x7: return !cf && !zf;
        case 0x8: return sf;
        case 0x9: return !sf;
        case 0xA: return pf;
        case 0xB: return !pf;
        case 0xC: return sf !== of;
        case 0xD: return sf === of;
        case 0xE: return zf || (sf !== of);
        case 0xF: return !zf && (sf === of);
      }
      return false;
    }

    // ---- Software / BIOS / DOS Interrupts ----
    handleInt(num) {
      const n = num & 0xFF;
      // Check if user installed a custom IVT handler (not F000:xx)
      const ivtOff = this.readPhys16(n * 4);
      const ivtSeg = this.readPhys16(n * 4 + 2);
      if (ivtSeg !== 0xF000) {
        this.push16(this.regs.FLAGS);
        this.push16(this.regs.CS);
        this.push16(this.regs.IP);
        this.setFlag(FLAG_IF, false);
        this.setFlag(FLAG_TF, false);
        this.regs.CS = ivtSeg;
        this.regs.IP = ivtOff;
        return;
      }

      const ah = (this.regs.AX >> 8) & 0xFF;
      const al = this.regs.AX & 0xFF;

      if (n === 0x20) {
        this.halted = true;
        this.exitCode = 0;
        if (this.onLog) this.onLog("info", "Program terminated (INT 20h).");
        return;
      }

      if (n === 0x10) {
        // Video BIOS
        switch (ah) {
          case 0x00: // Set video mode
            this.videoMode = al;
            if (al === 0x13) this.clearGfxScreen(0);
            else this.clearTextScreen(0x07);
            break;
          case 0x02: // Set cursor position (DH=row, DL=col)
            this.cursorRow = Math.min(24, (this.regs.DX >> 8) & 0xFF);
            this.cursorCol = Math.min(79, this.regs.DX & 0xFF);
            if (this.onVideoUpdate) this.onVideoUpdate();
            break;
          case 0x03: // Get cursor position
            this.setReg8(6, this.cursorRow);
            this.setReg8(2, this.cursorCol);
            this.setReg16(1, 0x0607);
            break;
          case 0x06: { // Scroll up window
            const lines = al || 25;
            const attr = (this.regs.BX >> 8) & 0xFF;
            if (al === 0) this.clearTextScreen(attr);
            else this.scrollTextUp(lines, attr);
            if (this.onVideoUpdate) this.onVideoUpdate();
            break;
          }
          case 0x09:
          case 0x0A: { // Write char (and attr) at cursor CX times
            const count = this.regs.CX || 1;
            const attr = ah === 0x09 ? (this.regs.BX & 0xFF) : 0x07;
            for (let i = 0; i < count; i++) {
              const idx = this.cursorRow * 80 + this.cursorCol + i;
              if (idx < 80 * 25) {
                this.mem[0xB8000 + idx * 2] = al;
                if (ah === 0x09) this.mem[0xB8000 + idx * 2 + 1] = attr;
              }
            }
            if (this.onVideoUpdate) this.onVideoUpdate();
            break;
          }
          case 0x0C: { // Write pixel (Mode 13h): CX=x, DX=y, AL=color
            const x = this.regs.CX & 0xFFFF;
            const y = this.regs.DX & 0xFFFF;
            if (x < 320 && y < 200) {
              this.mem[0xA0000 + y * 320 + x] = al;
              if (this.onGfxUpdate) this.onGfxUpdate();
            }
            break;
          }
          case 0x0D: { // Read pixel
            const x = this.regs.CX & 0xFFFF;
            const y = this.regs.DX & 0xFFFF;
            if (x < 320 && y < 200) {
              this.setReg8(0, this.mem[0xA0000 + y * 320 + x]);
            }
            break;
          }
          case 0x0E: // Teletype output
            this.putTeletypeChar(al, this.regs.BX & 0xFF || 0x07);
            break;
        }
        return;
      }

      if (n === 0x16) {
        // Keyboard BIOS
        if (ah === 0x00) {
          if (this.keyboardQueue.length > 0) {
            const k = this.keyboardQueue.shift();
            this.setReg8(0, k.ascii);
            this.setReg8(4, k.scan);
          } else {
            this.waitingForKey = true;
            this.waitKeyMode = "int16_00";
          }
        } else if (ah === 0x01) {
          if (this.keyboardQueue.length > 0) {
            const k = this.keyboardQueue[0];
            this.setReg8(0, k.ascii);
            this.setReg8(4, k.scan);
            this.setFlag(FLAG_ZF, false);
          } else {
            this.setFlag(FLAG_ZF, true);
          }
        }
        return;
      }

      if (n === 0x21) {
        // DOS Services
        switch (ah) {
          case 0x00:
            this.halted = true;
            this.exitCode = 0;
            if (this.onLog) this.onLog("info", "Program terminated (INT 21h / AH=00h).");
            break;
          case 0x01: // Read char w/ echo
            if (this.keyboardQueue.length > 0) {
              const k = this.keyboardQueue.shift();
              this.setReg8(0, k.ascii);
              this.putTeletypeChar(k.ascii);
              if (k.ascii === 0x0D) this.putTeletypeChar(0x0A);
            } else {
              this.waitingForKey = true;
              this.waitKeyMode = "int21_01";
            }
            break;
          case 0x02: // Write char DL
            this.putTeletypeChar(this.regs.DX & 0xFF);
            this.setReg8(0, this.regs.DX & 0xFF);
            break;
          case 0x08: // Read char no echo
            if (this.keyboardQueue.length > 0) {
              const k = this.keyboardQueue.shift();
              this.setReg8(0, k.ascii);
            } else {
              this.waitingForKey = true;
              this.waitKeyMode = "int21_08";
            }
            break;
          case 0x09: { // Print '$'-terminated string at DS:DX
            let off = this.regs.DX;
            let guard = 0;
            while (guard++ < 4096) {
              const c = this.readSeg8(this.regs.DS, off);
              if (c === 0x24) break; // '$'
              this.putTeletypeChar(c);
              off = (off + 1) & 0xFFFF;
            }
            break;
          }
          case 0x0A: { // Buffered line input DS:DX
            const addr = this.phys(this.regs.DS, this.regs.DX);
            const maxLen = this.readPhys8(addr) || 1;
            this.lineBufAddr = addr;
            this.lineBufMax = maxLen;
            this.lineBufCur = "";
            this.waitingForKey = true;
            this.waitKeyMode = "int21_0a";
            if (this.keyboardQueue.length > 0) this._servicePendingKey();
            break;
          }
          case 0x2A: { // Get date
            const now = new Date();
            this.setReg16(1, now.getFullYear());
            this.setReg8(6, now.getMonth() + 1);
            this.setReg8(2, now.getDate());
            this.setReg8(0, now.getDay());
            break;
          }
          case 0x2C: { // Get time
            const now = new Date();
            this.setReg8(5, now.getHours());
            this.setReg8(1, now.getMinutes());
            this.setReg8(6, now.getSeconds());
            this.setReg8(2, Math.floor(now.getMilliseconds() / 10));
            break;
          }
          case 0x4C: // Terminate with exit code AL
            this.halted = true;
            this.exitCode = al;
            if (this.onLog) this.onLog("ok", `Program exited normally (code ${al}).`);
            break;
          default:
            if (this.onLog) this.onLog("warn", `Unhandled INT 21h function AH=0x${hex(ah, 2)}.`);
        }
        return;
      }

      if (n === 0x00) {
        this.error = "Division by zero (INT 00h)";
        this.halted = true;
        if (this.onLog) this.onLog("err", this.error);
      } else if (n === 0x03) {
        if (this.onLog) this.onLog("warn", `Breakpoint (INT 3) at ${hex(this.regs.CS, 4)}:${hex(this.regs.IP, 4)}`);
      }
    }

    // ---- Execute Single Instruction ----
    step() {
      if (this.halted || this.waitingForKey) return false;

      this.lastChanges = { regs: new Set(), flags: false, ports: new Set() };
      const startCS = this.regs.CS;
      const startIP = this.regs.IP;

      let segOverride = null;
      let repMode = 0; // 0=none, 1=REPNE/REPNZ, 2=REP/REPE/REPZ
      let op;

      // Consume prefixes
      for (let p = 0; p < 4; p++) {
        op = this.fetch8();
        if (op === 0x26) segOverride = this.regs.ES;
        else if (op === 0x2E) segOverride = this.regs.CS;
        else if (op === 0x36) segOverride = this.regs.SS;
        else if (op === 0x3E) segOverride = this.regs.DS;
        else if (op === 0xF0) { /* LOCK */ }
        else if (op === 0xF2) repMode = 1;
        else if (op === 0xF3) repMode = 2;
        else break;
      }

      const defaultSeg = segOverride !== null ? segOverride : this.regs.DS;
      let cycles = 4;

      switch (op) {
        // ---- ALU rm, r / r, rm / al, imm / ax, imm ----
        case 0x00: case 0x08: case 0x10: case 0x18: case 0x20: case 0x28: case 0x30: case 0x38: {
          const aluOp = (op >> 3) & 7;
          const m = this.decodeModRM(segOverride);
          const res = this.alu8(aluOp, this.readRM8(m), this.getReg8(m.reg));
          if (aluOp !== 7) this.writeRM8(m, res);
          cycles = m.isReg ? 3 : 16;
          break;
        }
        case 0x01: case 0x09: case 0x11: case 0x19: case 0x21: case 0x29: case 0x31: case 0x39: {
          const aluOp = (op >> 3) & 7;
          const m = this.decodeModRM(segOverride);
          const res = this.alu16(aluOp, this.readRM16(m), this.getReg16(m.reg));
          if (aluOp !== 7) this.writeRM16(m, res);
          cycles = m.isReg ? 3 : 16;
          break;
        }
        case 0x02: case 0x0A: case 0x12: case 0x1A: case 0x22: case 0x2A: case 0x32: case 0x3A: {
          const aluOp = (op >> 3) & 7;
          const m = this.decodeModRM(segOverride);
          const res = this.alu8(aluOp, this.getReg8(m.reg), this.readRM8(m));
          if (aluOp !== 7) this.setReg8(m.reg, res);
          cycles = m.isReg ? 3 : 12;
          break;
        }
        case 0x03: case 0x0B: case 0x13: case 0x1B: case 0x23: case 0x2B: case 0x33: case 0x3B: {
          const aluOp = (op >> 3) & 7;
          const m = this.decodeModRM(segOverride);
          const res = this.alu16(aluOp, this.getReg16(m.reg), this.readRM16(m));
          if (aluOp !== 7) this.setReg16(m.reg, res);
          cycles = m.isReg ? 3 : 12;
          break;
        }
        case 0x04: case 0x0C: case 0x14: case 0x1C: case 0x24: case 0x2C: case 0x34: case 0x3C: {
          const aluOp = (op >> 3) & 7;
          const imm = this.fetch8();
          const res = this.alu8(aluOp, this.getReg8(0), imm);
          if (aluOp !== 7) this.setReg8(0, res);
          cycles = 4;
          break;
        }
        case 0x05: case 0x0D: case 0x15: case 0x1D: case 0x25: case 0x2D: case 0x35: case 0x3D: {
          const aluOp = (op >> 3) & 7;
          const imm = this.fetch16();
          const res = this.alu16(aluOp, this.getReg16(0), imm);
          if (aluOp !== 7) this.setReg16(0, res);
          cycles = 4;
          break;
        }

        // ---- Segment PUSH/POP ----
        case 0x06: case 0x0E: case 0x16: case 0x1E:
          this.push16(this.getSReg((op >> 3) & 3));
          cycles = 10;
          break;
        case 0x07: case 0x17: case 0x1F:
          this.setSReg((op >> 3) & 3, this.pop16());
          cycles = 8;
          break;

        // ---- BCD / ASCII Adjust ----
        case 0x27: { // DAA
          let al = this.getReg8(0);
          const oldAL = al, oldCF = this.getFlag(FLAG_CF);
          if ((al & 0x0F) > 9 || this.getFlag(FLAG_AF)) {
            al = (al + 6) & 0xFF;
            this.setFlag(FLAG_CF, oldCF || al < oldAL);
            this.setFlag(FLAG_AF, true);
          } else this.setFlag(FLAG_AF, false);
          if (oldAL > 0x99 || oldCF) {
            al = (al + 0x60) & 0xFF;
            this.setFlag(FLAG_CF, true);
          } else this.setFlag(FLAG_CF, false);
          this.setReg8(0, al);
          this.updateSZP8(al);
          break;
        }
        case 0x2F: { // DAS
          let al = this.getReg8(0);
          const oldAL = al, oldCF = this.getFlag(FLAG_CF);
          if ((al & 0x0F) > 9 || this.getFlag(FLAG_AF)) {
            al = (al - 6) & 0xFF;
            this.setFlag(FLAG_CF, oldCF || oldAL < 6);
            this.setFlag(FLAG_AF, true);
          } else this.setFlag(FLAG_AF, false);
          if (oldAL > 0x99 || oldCF) {
            al = (al - 0x60) & 0xFF;
            this.setFlag(FLAG_CF, true);
          } else this.setFlag(FLAG_CF, false);
          this.setReg8(0, al);
          this.updateSZP8(al);
          break;
        }
        case 0x37: { // AAA
          let al = this.getReg8(0), ah = this.getReg8(4);
          if ((al & 0x0F) > 9 || this.getFlag(FLAG_AF)) {
            al = (al + 6) & 0xFF; ah = (ah + 1) & 0xFF;
            this.setFlag(FLAG_AF, true); this.setFlag(FLAG_CF, true);
          } else { this.setFlag(FLAG_AF, false); this.setFlag(FLAG_CF, false); }
          this.setReg8(0, al & 0x0F); this.setReg8(4, ah);
          break;
        }
        case 0x3F: { // AAS
          let al = this.getReg8(0), ah = this.getReg8(4);
          if ((al & 0x0F) > 9 || this.getFlag(FLAG_AF)) {
            al = (al - 6) & 0xFF; ah = (ah - 1) & 0xFF;
            this.setFlag(FLAG_AF, true); this.setFlag(FLAG_CF, true);
          } else { this.setFlag(FLAG_AF, false); this.setFlag(FLAG_CF, false); }
          this.setReg8(0, al & 0x0F); this.setReg8(4, ah);
          break;
        }

        // ---- INC / DEC r16 ----
        case 0x40: case 0x41: case 0x42: case 0x43: case 0x44: case 0x45: case 0x46: case 0x47: {
          const r = op & 7;
          const oldCF = this.getFlag(FLAG_CF);
          this.setReg16(r, this.alu16(0, this.getReg16(r), 1));
          this.setFlag(FLAG_CF, oldCF);
          cycles = 3;
          break;
        }
        case 0x48: case 0x49: case 0x4A: case 0x4B: case 0x4C: case 0x4D: case 0x4E: case 0x4F: {
          const r = op & 7;
          const oldCF = this.getFlag(FLAG_CF);
          this.setReg16(r, this.alu16(5, this.getReg16(r), 1));
          this.setFlag(FLAG_CF, oldCF);
          cycles = 3;
          break;
        }

        // ---- PUSH / POP r16 ----
        case 0x50: case 0x51: case 0x52: case 0x53: case 0x54: case 0x55: case 0x56: case 0x57:
          this.push16(this.getReg16(op & 7));
          cycles = 11;
          break;
        case 0x58: case 0x59: case 0x5A: case 0x5B: case 0x5C: case 0x5D: case 0x5E: case 0x5F:
          this.setReg16(op & 7, this.pop16());
          cycles = 8;
          break;

        // ---- Jcc rel8 ----
        case 0x70: case 0x71: case 0x72: case 0x73: case 0x74: case 0x75: case 0x76: case 0x77:
        case 0x78: case 0x79: case 0x7A: case 0x7B: case 0x7C: case 0x7D: case 0x7E: case 0x7F: {
          const rel = sign8(this.fetch8());
          if (this.checkCond(op & 0xF)) {
            this.regs.IP = (this.regs.IP + rel) & 0xFFFF;
            cycles = 16;
          } else cycles = 4;
          break;
        }

        // ---- Immediate ALU Group (80h–83h) ----
        case 0x80: case 0x82: {
          const m = this.decodeModRM(segOverride);
          const imm = this.fetch8();
          const res = this.alu8(m.reg, this.readRM8(m), imm);
          if (m.reg !== 7) this.writeRM8(m, res);
          cycles = m.isReg ? 4 : 17;
          break;
        }
        case 0x81: {
          const m = this.decodeModRM(segOverride);
          const imm = this.fetch16();
          const res = this.alu16(m.reg, this.readRM16(m), imm);
          if (m.reg !== 7) this.writeRM16(m, res);
          cycles = m.isReg ? 4 : 17;
          break;
        }
        case 0x83: {
          const m = this.decodeModRM(segOverride);
          const imm = sign8(this.fetch8()) & 0xFFFF;
          const res = this.alu16(m.reg, this.readRM16(m), imm);
          if (m.reg !== 7) this.writeRM16(m, res);
          cycles = m.isReg ? 4 : 17;
          break;
        }

        // ---- TEST ----
        case 0x84: {
          const m = this.decodeModRM(segOverride);
          this.alu8(4, this.readRM8(m), this.getReg8(m.reg));
          break;
        }
        case 0x85: {
          const m = this.decodeModRM(segOverride);
          this.alu16(4, this.readRM16(m), this.getReg16(m.reg));
          break;
        }
        case 0xA8:
          this.alu8(4, this.getReg8(0), this.fetch8());
          break;
        case 0xA9:
          this.alu16(4, this.getReg16(0), this.fetch16());
          break;

        // ---- XCHG ----
        case 0x86: {
          const m = this.decodeModRM(segOverride);
          const a = this.readRM8(m), b = this.getReg8(m.reg);
          this.writeRM8(m, b); this.setReg8(m.reg, a);
          break;
        }
        case 0x87: {
          const m = this.decodeModRM(segOverride);
          const a = this.readRM16(m), b = this.getReg16(m.reg);
          this.writeRM16(m, b); this.setReg16(m.reg, a);
          break;
        }
        case 0x91: case 0x92: case 0x93: case 0x94: case 0x95: case 0x96: case 0x97: {
          const r = op & 7;
          const t = this.regs.AX;
          this.setReg16(0, this.getReg16(r));
          this.setReg16(r, t);
          cycles = 3;
          break;
        }

        // ---- MOV ----
        case 0x88: { const m = this.decodeModRM(segOverride); this.writeRM8(m, this.getReg8(m.reg)); break; }
        case 0x89: { const m = this.decodeModRM(segOverride); this.writeRM16(m, this.getReg16(m.reg)); break; }
        case 0x8A: { const m = this.decodeModRM(segOverride); this.setReg8(m.reg, this.readRM8(m)); break; }
        case 0x8B: { const m = this.decodeModRM(segOverride); this.setReg16(m.reg, this.readRM16(m)); break; }
        case 0x8C: { const m = this.decodeModRM(segOverride); this.writeRM16(m, this.getSReg(m.reg & 3)); break; }
        case 0x8E: { const m = this.decodeModRM(segOverride); this.setSReg(m.reg & 3, this.readRM16(m)); break; }
        case 0x8D: { const m = this.decodeModRM(segOverride); this.setReg16(m.reg, m.off); break; } // LEA
        case 0x8F: { const m = this.decodeModRM(segOverride); this.writeRM16(m, this.pop16()); break; } // POP rm16

        case 0x90: break; // NOP

        case 0x98: // CBW
          this.setReg16(0, sign8(this.getReg8(0)) & 0xFFFF);
          break;
        case 0x99: // CWD
          this.setReg16(2, (this.regs.AX & 0x8000) ? 0xFFFF : 0x0000);
          break;
        case 0x9A: { // CALL far ptr16:16
          const newIP = this.fetch16();
          const newCS = this.fetch16();
          this.push16(this.regs.CS);
          this.push16(this.regs.IP);
          this.regs.CS = newCS;
          this.regs.IP = newIP;
          break;
        }
        case 0x9B: break; // WAIT
        case 0x9C: this.push16(this.regs.FLAGS); break; // PUSHF
        case 0x9D: { // POPF
          this.regs.FLAGS = (this.pop16() | 0x0002) & 0x0FD7;
          this.lastChanges.flags = true;
          break;
        }
        case 0x9E: { // SAHF
          const ah = this.getReg8(4);
          this.regs.FLAGS = (this.regs.FLAGS & 0xFF00) | (ah & 0xD5) | 0x02;
          this.lastChanges.flags = true;
          break;
        }
        case 0x9F: // LAHF
          this.setReg8(4, this.regs.FLAGS & 0xFF);
          break;

        // ---- MOV moffs ----
        case 0xA0: this.setReg8(0, this.readSeg8(defaultSeg, this.fetch16())); break;
        case 0xA1: this.setReg16(0, this.readSeg16(defaultSeg, this.fetch16())); break;
        case 0xA2: this.writeSeg8(defaultSeg, this.fetch16(), this.getReg8(0)); break;
        case 0xA3: this.writeSeg16(defaultSeg, this.fetch16(), this.getReg16(0)); break;

        // ---- String Ops (with REP/REPE/REPNE) ----
        case 0xA4: case 0xA5: case 0xA6: case 0xA7: case 0xAA: case 0xAB: case 0xAC: case 0xAD: case 0xAE: case 0xAF: {
          const isWord = (op & 1) === 1;
          const step = this.getFlag(FLAG_DF) ? (isWord ? -2 : -1) : (isWord ? 2 : 1);
          const count = repMode ? this.regs.CX : 1;
          for (let i = 0; i < count; i++) {
            if (repMode && this.regs.CX === 0) break;
            if (op === 0xA4) { // MOVSB
              this.writeSeg8(this.regs.ES, this.regs.DI, this.readSeg8(defaultSeg, this.regs.SI));
              this.regs.SI = (this.regs.SI + step) & 0xFFFF;
              this.regs.DI = (this.regs.DI + step) & 0xFFFF;
            } else if (op === 0xA5) { // MOVSW
              this.writeSeg16(this.regs.ES, this.regs.DI, this.readSeg16(defaultSeg, this.regs.SI));
              this.regs.SI = (this.regs.SI + step) & 0xFFFF;
              this.regs.DI = (this.regs.DI + step) & 0xFFFF;
            } else if (op === 0xA6) { // CMPSB
              this.alu8(7, this.readSeg8(defaultSeg, this.regs.SI), this.readSeg8(this.regs.ES, this.regs.DI));
              this.regs.SI = (this.regs.SI + step) & 0xFFFF;
              this.regs.DI = (this.regs.DI + step) & 0xFFFF;
            } else if (op === 0xA7) { // CMPSW
              this.alu16(7, this.readSeg16(defaultSeg, this.regs.SI), this.readSeg16(this.regs.ES, this.regs.DI));
              this.regs.SI = (this.regs.SI + step) & 0xFFFF;
              this.regs.DI = (this.regs.DI + step) & 0xFFFF;
            } else if (op === 0xAA) { // STOSB
              this.writeSeg8(this.regs.ES, this.regs.DI, this.getReg8(0));
              this.regs.DI = (this.regs.DI + step) & 0xFFFF;
            } else if (op === 0xAB) { // STOSW
              this.writeSeg16(this.regs.ES, this.regs.DI, this.getReg16(0));
              this.regs.DI = (this.regs.DI + step) & 0xFFFF;
            } else if (op === 0xAC) { // LODSB
              this.setReg8(0, this.readSeg8(defaultSeg, this.regs.SI));
              this.regs.SI = (this.regs.SI + step) & 0xFFFF;
            } else if (op === 0xAD) { // LODSW
              this.setReg16(0, this.readSeg16(defaultSeg, this.regs.SI));
              this.regs.SI = (this.regs.SI + step) & 0xFFFF;
            } else if (op === 0xAE) { // SCASB
              this.alu8(7, this.getReg8(0), this.readSeg8(this.regs.ES, this.regs.DI));
              this.regs.DI = (this.regs.DI + step) & 0xFFFF;
            } else if (op === 0xAF) { // SCASW
              this.alu16(7, this.getReg16(0), this.readSeg16(this.regs.ES, this.regs.DI));
              this.regs.DI = (this.regs.DI + step) & 0xFFFF;
            }
            if (repMode) {
              this.regs.CX = (this.regs.CX - 1) & 0xFFFF;
              this.lastChanges.regs.add("CX");
              const isCmp = op === 0xA6 || op === 0xA7 || op === 0xAE || op === 0xAF;
              if (isCmp) {
                if (repMode === 2 && !this.getFlag(FLAG_ZF)) break;
                if (repMode === 1 && this.getFlag(FLAG_ZF)) break;
              }
            }
            cycles += 12;
          }
          break;
        }

        // ---- MOV r8/r16, imm ----
        case 0xB0: case 0xB1: case 0xB2: case 0xB3: case 0xB4: case 0xB5: case 0xB6: case 0xB7:
          this.setReg8(op & 7, this.fetch8());
          cycles = 4;
          break;
        case 0xB8: case 0xB9: case 0xBA: case 0xBB: case 0xBC: case 0xBD: case 0xBE: case 0xBF:
          this.setReg16(op & 7, this.fetch16());
          cycles = 4;
          break;

        // ---- RET ----
        case 0xC2: { const imm = this.fetch16(); this.regs.IP = this.pop16(); this.regs.SP = (this.regs.SP + imm) & 0xFFFF; break; }
        case 0xC3: this.regs.IP = this.pop16(); break;
        case 0xCA: { const imm = this.fetch16(); this.regs.IP = this.pop16(); this.regs.CS = this.pop16(); this.regs.SP = (this.regs.SP + imm) & 0xFFFF; break; }
        case 0xCB: this.regs.IP = this.pop16(); this.regs.CS = this.pop16(); break;

        // ---- LES / LDS ----
        case 0xC4: { const m = this.decodeModRM(segOverride); this.setReg16(m.reg, this.readSeg16(m.seg, m.off)); this.setSReg(0, this.readSeg16(m.seg, m.off + 2)); break; }
        case 0xC5: { const m = this.decodeModRM(segOverride); this.setReg16(m.reg, this.readSeg16(m.seg, m.off)); this.setSReg(3, this.readSeg16(m.seg, m.off + 2)); break; }

        // ---- MOV rm, imm ----
        case 0xC6: { const m = this.decodeModRM(segOverride); this.writeRM8(m, this.fetch8()); break; }
        case 0xC7: { const m = this.decodeModRM(segOverride); this.writeRM16(m, this.fetch16()); break; }

        // ---- INT / IRET ----
        case 0xCC: this.handleInt(3); break;
        case 0xCD: this.handleInt(this.fetch8()); break;
        case 0xCE: if (this.getFlag(FLAG_OF)) this.handleInt(4); break;
        case 0xCF:
          this.regs.IP = this.pop16();
          this.regs.CS = this.pop16();
          this.regs.FLAGS = (this.pop16() | 0x0002) & 0x0FD7;
          this.lastChanges.flags = true;
          break;

        // ---- Shifts / Rotates ----
        case 0xD0: { const m = this.decodeModRM(segOverride); this.writeRM8(m, this.shift8(m.reg, this.readRM8(m), 1)); break; }
        case 0xD1: { const m = this.decodeModRM(segOverride); this.writeRM16(m, this.shift16(m.reg, this.readRM16(m), 1)); break; }
        case 0xD2: { const m = this.decodeModRM(segOverride); this.writeRM8(m, this.shift8(m.reg, this.readRM8(m), this.getReg8(1))); break; }
        case 0xD3: { const m = this.decodeModRM(segOverride); this.writeRM16(m, this.shift16(m.reg, this.readRM16(m), this.getReg8(1))); break; }

        // ---- AAM / AAD / XLAT ----
        case 0xD4: {
          const base = this.fetch8();
          if (base === 0) { this.handleInt(0); break; }
          const al = this.getReg8(0);
          this.setReg8(4, Math.floor(al / base));
          this.setReg8(0, al % base);
          this.updateSZP8(this.getReg8(0));
          break;
        }
        case 0xD5: {
          const base = this.fetch8();
          const res = (this.getReg8(4) * base + this.getReg8(0)) & 0xFF;
          this.setReg8(0, res);
          this.setReg8(4, 0);
          this.updateSZP8(res);
          break;
        }
        case 0xD7: { // XLAT
          this.setReg8(0, this.readSeg8(defaultSeg, (this.regs.BX + this.getReg8(0)) & 0xFFFF));
          break;
        }

        // ---- LOOP / JCXZ ----
        case 0xE0: { // LOOPNE
          const rel = sign8(this.fetch8());
          const cx = (this.regs.CX - 1) & 0xFFFF;
          this.setReg16(1, cx);
          if (cx !== 0 && !this.getFlag(FLAG_ZF)) this.regs.IP = (this.regs.IP + rel) & 0xFFFF;
          break;
        }
        case 0xE1: { // LOOPE
          const rel = sign8(this.fetch8());
          const cx = (this.regs.CX - 1) & 0xFFFF;
          this.setReg16(1, cx);
          if (cx !== 0 && this.getFlag(FLAG_ZF)) this.regs.IP = (this.regs.IP + rel) & 0xFFFF;
          break;
        }
        case 0xE2: { // LOOP
          const rel = sign8(this.fetch8());
          const cx = (this.regs.CX - 1) & 0xFFFF;
          this.setReg16(1, cx);
          if (cx !== 0) this.regs.IP = (this.regs.IP + rel) & 0xFFFF;
          break;
        }
        case 0xE3: { // JCXZ
          const rel = sign8(this.fetch8());
          if (this.regs.CX === 0) this.regs.IP = (this.regs.IP + rel) & 0xFFFF;
          break;
        }

        // ---- IN / OUT ----
        case 0xE4: this.setReg8(0, this.in8(this.fetch8())); break;
        case 0xE5: this.setReg16(0, this.in16(this.fetch8())); break;
        case 0xE6: this.out8(this.fetch8(), this.getReg8(0)); break;
        case 0xE7: this.out16(this.fetch8(), this.getReg16(0)); break;
        case 0xEC: this.setReg8(0, this.in8(this.regs.DX)); break;
        case 0xED: this.setReg16(0, this.in16(this.regs.DX)); break;
        case 0xEE: this.out8(this.regs.DX, this.getReg8(0)); break;
        case 0xEF: this.out16(this.regs.DX, this.getReg16(0)); break;

        // ---- CALL / JMP ----
        case 0xE8: { const rel = sign16(this.fetch16()); this.push16(this.regs.IP); this.regs.IP = (this.regs.IP + rel) & 0xFFFF; break; }
        case 0xE9: { const rel = sign16(this.fetch16()); this.regs.IP = (this.regs.IP + rel) & 0xFFFF; break; }
        case 0xEA: { const nip = this.fetch16(), ncs = this.fetch16(); this.regs.CS = ncs; this.regs.IP = nip; break; }
        case 0xEB: { const rel = sign8(this.fetch8()); this.regs.IP = (this.regs.IP + rel) & 0xFFFF; break; }

        // ---- HLT & Flag Ops ----
        case 0xF4:
          this.halted = true;
          if (this.onLog) this.onLog("ok", `CPU halted (HLT) at ${hex(startCS, 4)}:${hex(startIP, 4)}.`);
          break;
        case 0xF5: this.setFlag(FLAG_CF, !this.getFlag(FLAG_CF)); break; // CMC
        case 0xF8: this.setFlag(FLAG_CF, false); break; // CLC
        case 0xF9: this.setFlag(FLAG_CF, true); break;  // STC
        case 0xFA: this.setFlag(FLAG_IF, false); break; // CLI
        case 0xFB: this.setFlag(FLAG_IF, true); break;  // STI
        case 0xFC: this.setFlag(FLAG_DF, false); break; // CLD
        case 0xFD: this.setFlag(FLAG_DF, true); break;  // STD

        // ---- Unary Group 3 (F6h / F7h) ----
        case 0xF6: {
          const m = this.decodeModRM(segOverride);
          const v = this.readRM8(m);
          switch (m.reg) {
            case 0: case 1: this.alu8(4, v, this.fetch8()); break; // TEST
            case 2: this.writeRM8(m, (~v) & 0xFF); break; // NOT
            case 3: { // NEG
              const r = this.alu8(5, 0, v);
              this.writeRM8(m, r);
              this.setFlag(FLAG_CF, v !== 0);
              break;
            }
            case 4: { // MUL r/m8 -> AX
              const prod = this.getReg8(0) * v;
              this.setReg16(0, prod);
              const hi = (prod >> 8) !== 0;
              this.setFlag(FLAG_CF, hi); this.setFlag(FLAG_OF, hi);
              cycles = 70;
              break;
            }
            case 5: { // IMUL r/m8 -> AX
              const prod = sign8(this.getReg8(0)) * sign8(v);
              this.setReg16(0, prod & 0xFFFF);
              const ov = prod < -128 || prod > 127;
              this.setFlag(FLAG_CF, ov); this.setFlag(FLAG_OF, ov);
              cycles = 80;
              break;
            }
            case 6: { // DIV r/m8
              if (v === 0) { this.handleInt(0); break; }
              const q = Math.floor(this.regs.AX / v);
              const r = this.regs.AX % v;
              if (q > 0xFF) { this.handleInt(0); break; }
              this.setReg8(0, q); this.setReg8(4, r);
              cycles = 80;
              break;
            }
            case 7: { // IDIV r/m8
              const sv = sign8(v);
              if (sv === 0) { this.handleInt(0); break; }
              const sa = sign16(this.regs.AX);
              const q = Math.trunc(sa / sv);
              const r = sa % sv;
              if (q < -128 || q > 127) { this.handleInt(0); break; }
              this.setReg8(0, q & 0xFF); this.setReg8(4, r & 0xFF);
              cycles = 100;
              break;
            }
          }
          break;
        }
        case 0xF7: {
          const m = this.decodeModRM(segOverride);
          const v = this.readRM16(m);
          switch (m.reg) {
            case 0: case 1: this.alu16(4, v, this.fetch16()); break; // TEST
            case 2: this.writeRM16(m, (~v) & 0xFFFF); break; // NOT
            case 3: { // NEG
              const r = this.alu16(5, 0, v);
              this.writeRM16(m, r);
              this.setFlag(FLAG_CF, v !== 0);
              break;
            }
            case 4: { // MUL r/m16 -> DX:AX
              const prod = this.regs.AX * v;
              this.setReg16(0, prod & 0xFFFF);
              this.setReg16(2, Math.floor(prod / 65536) & 0xFFFF);
              const hi = this.regs.DX !== 0;
              this.setFlag(FLAG_CF, hi); this.setFlag(FLAG_OF, hi);
              cycles = 118;
              break;
            }
            case 5: { // IMUL r/m16 -> DX:AX
              const prod = BigInt(sign16(this.regs.AX)) * BigInt(sign16(v));
              this.setReg16(0, Number(prod & 0xFFFFn));
              this.setReg16(2, Number((prod >> 16n) & 0xFFFFn));
              const ov = prod < -32768n || prod > 32767n;
              this.setFlag(FLAG_CF, ov); this.setFlag(FLAG_OF, ov);
              cycles = 128;
              break;
            }
            case 6: { // DIV r/m16
              if (v === 0) { this.handleInt(0); break; }
              const num = (BigInt(this.regs.DX) << 16n) | BigInt(this.regs.AX);
              const q = num / BigInt(v);
              const r = num % BigInt(v);
              if (q > 0xFFFFn) { this.handleInt(0); break; }
              this.setReg16(0, Number(q)); this.setReg16(2, Number(r));
              cycles = 144;
              break;
            }
            case 7: { // IDIV r/m16
              const sv = sign16(v);
              if (sv === 0) { this.handleInt(0); break; }
              const raw = (BigInt(this.regs.DX) << 16n) | BigInt(this.regs.AX);
              const num = raw >= 0x80000000n ? raw - 0x100000000n : raw;
              const q = num / BigInt(sv);
              const r = num % BigInt(sv);
              if (q < -32768n || q > 32767n) { this.handleInt(0); break; }
              this.setReg16(0, Number(q & 0xFFFFn)); this.setReg16(2, Number(r & 0xFFFFn));
              cycles = 165;
              break;
            }
          }
          break;
        }

        // ---- Group 4 / Group 5 (FEh / FFh) ----
        case 0xFE: {
          const m = this.decodeModRM(segOverride);
          const oldCF = this.getFlag(FLAG_CF);
          if (m.reg === 0) { this.writeRM8(m, this.alu8(0, this.readRM8(m), 1)); this.setFlag(FLAG_CF, oldCF); }
          else if (m.reg === 1) { this.writeRM8(m, this.alu8(5, this.readRM8(m), 1)); this.setFlag(FLAG_CF, oldCF); }
          break;
        }
        case 0xFF: {
          const m = this.decodeModRM(segOverride);
          const oldCF = this.getFlag(FLAG_CF);
          switch (m.reg) {
            case 0: this.writeRM16(m, this.alu16(0, this.readRM16(m), 1)); this.setFlag(FLAG_CF, oldCF); break;
            case 1: this.writeRM16(m, this.alu16(5, this.readRM16(m), 1)); this.setFlag(FLAG_CF, oldCF); break;
            case 2: { const t = this.readRM16(m); this.push16(this.regs.IP); this.regs.IP = t; break; } // CALL near
            case 3: { // CALL far
              const nip = this.readSeg16(m.seg, m.off);
              const ncs = this.readSeg16(m.seg, m.off + 2);
              this.push16(this.regs.CS); this.push16(this.regs.IP);
              this.regs.CS = ncs; this.regs.IP = nip;
              break;
            }
            case 4: this.regs.IP = this.readRM16(m); break; // JMP near
            case 5: { // JMP far
              this.regs.IP = this.readSeg16(m.seg, m.off);
              this.regs.CS = this.readSeg16(m.seg, m.off + 2);
              break;
            }
            case 6: this.push16(this.readRM16(m)); break; // PUSH rm16
          }
          break;
        }

        default:
          this.error = `Invalid/unsupported opcode 0x${hex(op, 2)} at ${hex(startCS, 4)}:${hex(startIP, 4)}`;
          this.halted = true;
          if (this.onLog) this.onLog("err", this.error);
          return false;
      }

      this.instrCount++;
      this.cycleCount += cycles;
      return true;
    }

    // ---- Built-in Disassembler (for Listing / Memory Disasm view) ----
    disassemble(physAddr) {
      let a = physAddr & 0xFFFFF;
      const start = a;
      const r8 = () => { const v = this.mem[a & 0xFFFFF]; a++; return v; };
      const r16 = () => { const lo = r8(), hi = r8(); return lo | (hi << 8); };
      const fmtRM = (isWord, segPfx) => {
        const b = r8();
        const mod = (b >> 6) & 3, reg = (b >> 3) & 7, rm = b & 7;
        if (mod === 3) return { reg, text: isWord ? REG16[rm] : REG8[rm] };
        const names = ["BX+SI", "BX+DI", "BP+SI", "BP+DI", "SI", "DI", "BP", "BX"];
        let ea = "";
        if (mod === 0 && rm === 6) {
          ea = hex(r16(), 4) + "h";
        } else {
          ea = names[rm];
          if (mod === 1) {
            const d = sign8(r8());
            ea += d >= 0 ? `+${hex(d, 2)}h` : `-${hex(-d, 2)}h`;
          } else if (mod === 2) {
            ea += `+${hex(r16(), 4)}h`;
          }
        }
        return { reg, text: `${segPfx || ""}[${ea}]` };
      };

      const aluNames = ["ADD", "OR", "ADC", "SBB", "AND", "SUB", "XOR", "CMP"];
      const shNames  = ["ROL", "ROR", "RCL", "RCR", "SHL", "SHR", "SAL", "SAR"];
      const jccNames = ["JO","JNO","JC","JNC","JZ","JNZ","JBE","JA","JS","JNS","JP","JNP","JL","JGE","JLE","JG"];

      let segPfx = "";
      let repPfx = "";
      let op = r8();
      for (let i = 0; i < 3; i++) {
        if (op === 0x26) { segPfx = "ES:"; op = r8(); }
        else if (op === 0x2E) { segPfx = "CS:"; op = r8(); }
        else if (op === 0x36) { segPfx = "SS:"; op = r8(); }
        else if (op === 0x3E) { segPfx = "DS:"; op = r8(); }
        else if (op === 0xF2) { repPfx = "REPNE "; op = r8(); }
        else if (op === 0xF3) { repPfx = "REP "; op = r8(); }
        else break;
      }

      let mnem = `DB ${hex(op, 2)}h`;
      if (op <= 0x3D && (op & 7) <= 5) {
        const name = aluNames[(op >> 3) & 7];
        const kind = op & 7;
        if (kind === 0) { const m = fmtRM(false, segPfx); mnem = `${name} ${m.text}, ${REG8[m.reg]}`; }
        else if (kind === 1) { const m = fmtRM(true, segPfx); mnem = `${name} ${m.text}, ${REG16[m.reg]}`; }
        else if (kind === 2) { const m = fmtRM(false, segPfx); mnem = `${name} ${REG8[m.reg]}, ${m.text}`; }
        else if (kind === 3) { const m = fmtRM(true, segPfx); mnem = `${name} ${REG16[m.reg]}, ${m.text}`; }
        else if (kind === 4) mnem = `${name} AL, ${hex(r8(), 2)}h`;
        else if (kind === 5) mnem = `${name} AX, ${hex(r16(), 4)}h`;
      } else if (op >= 0x40 && op <= 0x47) mnem = `INC ${REG16[op & 7]}`;
      else if (op >= 0x48 && op <= 0x4F) mnem = `DEC ${REG16[op & 7]}`;
      else if (op >= 0x50 && op <= 0x57) mnem = `PUSH ${REG16[op & 7]}`;
      else if (op >= 0x58 && op <= 0x5F) mnem = `POP ${REG16[op & 7]}`;
      else if (op === 0x06 || op === 0x0E || op === 0x16 || op === 0x1E) mnem = `PUSH ${SREG[(op >> 3) & 3]}`;
      else if (op === 0x07 || op === 0x17 || op === 0x1F) mnem = `POP ${SREG[(op >> 3) & 3]}`;
      else if (op >= 0x70 && op <= 0x7F) {
        const rel = sign8(r8());
        const target = (a - (start & ~0xFFFF) + rel) & 0xFFFF;
        mnem = `${jccNames[op & 15]} ${hex(target, 4)}h`;
      } else if (op === 0x80 || op === 0x82) { const m = fmtRM(false, segPfx); mnem = `${aluNames[m.reg]} ${m.text}, ${hex(r8(), 2)}h`; }
      else if (op === 0x81) { const m = fmtRM(true, segPfx); mnem = `${aluNames[m.reg]} ${m.text}, ${hex(r16(), 4)}h`; }
      else if (op === 0x83) { const m = fmtRM(true, segPfx); mnem = `${aluNames[m.reg]} ${m.text}, ${hex(r8(), 2)}h`; }
      else if (op === 0x84) { const m = fmtRM(false, segPfx); mnem = `TEST ${m.text}, ${REG8[m.reg]}`; }
      else if (op === 0x85) { const m = fmtRM(true, segPfx); mnem = `TEST ${m.text}, ${REG16[m.reg]}`; }
      else if (op === 0x86) { const m = fmtRM(false, segPfx); mnem = `XCHG ${m.text}, ${REG8[m.reg]}`; }
      else if (op === 0x87) { const m = fmtRM(true, segPfx); mnem = `XCHG ${m.text}, ${REG16[m.reg]}`; }
      else if (op === 0x88) { const m = fmtRM(false, segPfx); mnem = `MOV ${m.text}, ${REG8[m.reg]}`; }
      else if (op === 0x89) { const m = fmtRM(true, segPfx); mnem = `MOV ${m.text}, ${REG16[m.reg]}`; }
      else if (op === 0x8A) { const m = fmtRM(false, segPfx); mnem = `MOV ${REG8[m.reg]}, ${m.text}`; }
      else if (op === 0x8B) { const m = fmtRM(true, segPfx); mnem = `MOV ${REG16[m.reg]}, ${m.text}`; }
      else if (op === 0x8C) { const m = fmtRM(true, segPfx); mnem = `MOV ${m.text}, ${SREG[m.reg & 3]}`; }
      else if (op === 0x8D) { const m = fmtRM(true, segPfx); mnem = `LEA ${REG16[m.reg]}, ${m.text}`; }
      else if (op === 0x8E) { const m = fmtRM(true, segPfx); mnem = `MOV ${SREG[m.reg & 3]}, ${m.text}`; }
      else if (op === 0x90) mnem = "NOP";
      else if (op >= 0x91 && op <= 0x97) mnem = `XCHG AX, ${REG16[op & 7]}`;
      else if (op === 0x98) mnem = "CBW";
      else if (op === 0x99) mnem = "CWD";
      else if (op === 0x9C) mnem = "PUSHF";
      else if (op === 0x9D) mnem = "POPF";
      else if (op === 0x9E) mnem = "SAHF";
      else if (op === 0x9F) mnem = "LAHF";
      else if (op === 0xA0) mnem = `MOV AL, ${segPfx}[${hex(r16(), 4)}h]`;
      else if (op === 0xA1) mnem = `MOV AX, ${segPfx}[${hex(r16(), 4)}h]`;
      else if (op === 0xA2) mnem = `MOV ${segPfx}[${hex(r16(), 4)}h], AL`;
      else if (op === 0xA3) mnem = `MOV ${segPfx}[${hex(r16(), 4)}h], AX`;
      else if (op === 0xA4) mnem = `${repPfx}MOVSB`;
      else if (op === 0xA5) mnem = `${repPfx}MOVSW`;
      else if (op === 0xA6) mnem = `${repPfx}CMPSB`;
      else if (op === 0xA7) mnem = `${repPfx}CMPSW`;
      else if (op === 0xA8) mnem = `TEST AL, ${hex(r8(), 2)}h`;
      else if (op === 0xA9) mnem = `TEST AX, ${hex(r16(), 4)}h`;
      else if (op === 0xAA) mnem = `${repPfx}STOSB`;
      else if (op === 0xAB) mnem = `${repPfx}STOSW`;
      else if (op === 0xAC) mnem = `${repPfx}LODSB`;
      else if (op === 0xAD) mnem = `${repPfx}LODSW`;
      else if (op === 0xAE) mnem = `${repPfx}SCASB`;
      else if (op === 0xAF) mnem = `${repPfx}SCASW`;
      else if (op >= 0xB0 && op <= 0xB7) mnem = `MOV ${REG8[op & 7]}, ${hex(r8(), 2)}h`;
      else if (op >= 0xB8 && op <= 0xBF) mnem = `MOV ${REG16[op & 7]}, ${hex(r16(), 4)}h`;
      else if (op === 0xC2) mnem = `RET ${hex(r16(), 4)}h`;
      else if (op === 0xC3) mnem = "RET";
      else if (op === 0xC6) { const m = fmtRM(false, segPfx); mnem = `MOV ${m.text}, ${hex(r8(), 2)}h`; }
      else if (op === 0xC7) { const m = fmtRM(true, segPfx); mnem = `MOV ${m.text}, ${hex(r16(), 4)}h`; }
      else if (op === 0xCB) mnem = "RETF";
      else if (op === 0xCC) mnem = "INT 3";
      else if (op === 0xCD) mnem = `INT ${hex(r8(), 2)}h`;
      else if (op === 0xCF) mnem = "IRET";
      else if (op === 0xD0) { const m = fmtRM(false, segPfx); mnem = `${shNames[m.reg]} ${m.text}, 1`; }
      else if (op === 0xD1) { const m = fmtRM(true, segPfx); mnem = `${shNames[m.reg]} ${m.text}, 1`; }
      else if (op === 0xD2) { const m = fmtRM(false, segPfx); mnem = `${shNames[m.reg]} ${m.text}, CL`; }
      else if (op === 0xD3) { const m = fmtRM(true, segPfx); mnem = `${shNames[m.reg]} ${m.text}, CL`; }
      else if (op === 0xD7) mnem = "XLAT";
      else if (op === 0xE0) mnem = `LOOPNE ${hex((a - (start & ~0xFFFF) + sign8(r8())) & 0xFFFF, 4)}h`;
      else if (op === 0xE1) mnem = `LOOPE ${hex((a - (start & ~0xFFFF) + sign8(r8())) & 0xFFFF, 4)}h`;
      else if (op === 0xE2) mnem = `LOOP ${hex((a - (start & ~0xFFFF) + sign8(r8())) & 0xFFFF, 4)}h`;
      else if (op === 0xE3) mnem = `JCXZ ${hex((a - (start & ~0xFFFF) + sign8(r8())) & 0xFFFF, 4)}h`;
      else if (op === 0xE4) mnem = `IN AL, ${hex(r8(), 2)}h`;
      else if (op === 0xE5) mnem = `IN AX, ${hex(r8(), 2)}h`;
      else if (op === 0xE6) mnem = `OUT ${hex(r8(), 2)}h, AL`;
      else if (op === 0xE7) mnem = `OUT ${hex(r8(), 2)}h, AX`;
      else if (op === 0xE8) mnem = `CALL ${hex((a - (start & ~0xFFFF) + sign16(r16())) & 0xFFFF, 4)}h`;
      else if (op === 0xE9) mnem = `JMP ${hex((a - (start & ~0xFFFF) + sign16(r16())) & 0xFFFF, 4)}h`;
      else if (op === 0xEB) mnem = `JMP ${hex((a - (start & ~0xFFFF) + sign8(r8())) & 0xFFFF, 4)}h`;
      else if (op === 0xEC) mnem = "IN AL, DX";
      else if (op === 0xED) mnem = "IN AX, DX";
      else if (op === 0xEE) mnem = "OUT DX, AL";
      else if (op === 0xEF) mnem = "OUT DX, AX";
      else if (op === 0xF4) mnem = "HLT";
      else if (op === 0xF5) mnem = "CMC";
      else if (op === 0xF6) {
        const m = fmtRM(false, segPfx);
        const names = ["TEST", "TEST", "NOT", "NEG", "MUL", "IMUL", "DIV", "IDIV"];
        mnem = m.reg < 2 ? `${names[m.reg]} ${m.text}, ${hex(r8(), 2)}h` : `${names[m.reg]} ${m.text}`;
      } else if (op === 0xF7) {
        const m = fmtRM(true, segPfx);
        const names = ["TEST", "TEST", "NOT", "NEG", "MUL", "IMUL", "DIV", "IDIV"];
        mnem = m.reg < 2 ? `${names[m.reg]} ${m.text}, ${hex(r16(), 4)}h` : `${names[m.reg]} ${m.text}`;
      }
      else if (op === 0xF8) mnem = "CLC";
      else if (op === 0xF9) mnem = "STC";
      else if (op === 0xFA) mnem = "CLI";
      else if (op === 0xFB) mnem = "STI";
      else if (op === 0xFC) mnem = "CLD";
      else if (op === 0xFD) mnem = "STD";
      else if (op === 0xFE) { const m = fmtRM(false, segPfx); mnem = `${m.reg === 0 ? "INC" : "DEC"} ${m.text}`; }
      else if (op === 0xFF) {
        const m = fmtRM(true, segPfx);
        const names = ["INC", "DEC", "CALL", "CALL FAR", "JMP", "JMP FAR", "PUSH", "???"];
        mnem = `${names[m.reg]} ${m.text}`;
      }

      const bytes = [];
      for (let i = start; i < a; i++) bytes.push(this.mem[i & 0xFFFFF]);
      return { length: a - start, bytes, mnemonic: mnem };
    }
  }

  CPU8086.FLAG_CF = FLAG_CF;
  CPU8086.FLAG_PF = FLAG_PF;
  CPU8086.FLAG_AF = FLAG_AF;
  CPU8086.FLAG_ZF = FLAG_ZF;
  CPU8086.FLAG_SF = FLAG_SF;
  CPU8086.FLAG_TF = FLAG_TF;
  CPU8086.FLAG_IF = FLAG_IF;
  CPU8086.FLAG_DF = FLAG_DF;
  CPU8086.FLAG_OF = FLAG_OF;

  global.CPU8086 = CPU8086;
})(window);
