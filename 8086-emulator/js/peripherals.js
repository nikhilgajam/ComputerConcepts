/* ============================================================================
   8086 Virtual Peripherals — Video (Text/Graphics) & Port-Mapped I/O Devices
   ============================================================================ */
(function (global) {
  "use strict";

  // Modern high-contrast CGA/VGA palette for sharp dark-theme readability
  const CGA_PALETTE = [
    "#04070d", "#3b82f6", "#22c55e", "#06b6d4",
    "#ef4444", "#c084fc", "#f59e0b", "#f1f5f9",
    "#64748b", "#60a5fa", "#4ade80", "#22d3ee",
    "#f87171", "#e879f9", "#fde047", "#ffffff"
  ];

  // Build 256-color VGA palette approximation for Mode 13h
  const VGA_PALETTE = new Array(256);
  for (let i = 0; i < 16; i++) VGA_PALETTE[i] = hexToRgb(CGA_PALETTE[i]);
  for (let i = 16; i < 256; i++) {
    const v = i - 16;
    if (i < 32) {
      const g = Math.round(((i - 16) / 15) * 255);
      VGA_PALETTE[i] = [g, g, g];
    } else {
      // Smooth HSV-ish rainbow gradient for demo visuals
      const hue = ((v * 5.2) % 360) / 60;
      const c = 220;
      const x = Math.round(c * (1 - Math.abs((hue % 2) - 1)));
      let r = 0, g = 0, b = 0;
      if (hue < 1) { r = c; g = x; }
      else if (hue < 2) { r = x; g = c; }
      else if (hue < 3) { g = c; b = x; }
      else if (hue < 4) { g = x; b = c; }
      else if (hue < 5) { r = x; b = c; }
      else { r = c; b = x; }
      VGA_PALETTE[i] = [r, g, b];
    }
  }

  function hexToRgb(h) {
    return [
      parseInt(h.slice(1, 3), 16),
      parseInt(h.slice(3, 5), 16),
      parseInt(h.slice(5, 7), 16)
    ];
  }

  // Standard 7-segment font (bits: 0=a,1=b,2=c,3=d,4=e,5=f,6=g)
  const HEX_7SEG = [
    0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07,
    0x7F, 0x6F, 0x77, 0x7C, 0x39, 0x5E, 0x79, 0x71
  ];

  const PORT_META = [
    { port: 0x04, device: "8-Bit LED Bar (OUT)" },
    { port: 0x05, device: "8-Bit DIP Switches (IN)" },
    { port: 0x06, device: "Traffic Light Controller (OUT)" },
    { port: 0x07, device: "4-Phase Stepper Motor (OUT)" },
    { port: 0x08, device: "16x2 LCD Command (OUT)" },
    { port: 0x09, device: "16x2 LCD Data (OUT)" },
    { port: 0x10, device: "7-Segment Digit 3 (MSB raw)" },
    { port: 0x11, device: "7-Segment Digit 2 (raw)" },
    { port: 0x12, device: "7-Segment Digit 1 (raw)" },
    { port: 0x13, device: "7-Segment Digit 0 (LSB raw)" },
    { port: 0x14, device: "7-Segment Auto-Hex Value (OUT)" },
    { port: 0x15, device: "7-Segment Auto-Dec Byte (OUT)" }
  ];

  class Peripherals8086 {
    constructor(cpu) {
      this.cpu = cpu;
      this.switches = 0x00;
      this.leds = 0x00;
      this.traffic = 0x00;
      this.stepperCoils = 0x00;
      this.stepperAngle = 0;
      this.stepperSteps = 0;
      this.lastCoil = 0;

      this.sevenSeg = [0, 0, 0, 0];
      this.lcd = [new Array(16).fill(" "), new Array(16).fill(" ")];
      this.lcdRow = 0;
      this.lcdCol = 0;

      this.textDirty = true;
      this.gfxDirty = true;
      this.hwDirty = true;
      this.cursorBlink = true;
      this.compactTextView = false; // false = 80x25, true = 40x14 large zoom

      this.textCanvas = document.getElementById("vgaTextCanvas");
      this.textCtx = this.textCanvas.getContext("2d");
      this.gfxCanvas = document.getElementById("vgaGfxCanvas");
      this.gfxCtx = this.gfxCanvas.getContext("2d");
      this.gfxImg = this.gfxCtx.createImageData(320, 200);
      this._setupHiDpiTextCanvas();

      this._buildHardwareDOM();
      this._wireCPU();
    }

    _setupHiDpiTextCanvas() {
      const dpr = Math.max(2, window.devicePixelRatio || 1);
      const cols = this.compactTextView ? 40 : 80;
      const rows = this.compactTextView ? 14 : 25;
      this.cellW = this.compactTextView ? 16 : 11;
      this.cellH = this.compactTextView ? 32 : 22;
      const logicalW = cols * this.cellW;
      const logicalH = rows * this.cellH;
      this.textCanvas.width = logicalW * dpr;
      this.textCanvas.height = logicalH * dpr;
      this.textCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.textCtx.imageSmoothingEnabled = true;
      this.textCtx.imageSmoothingQuality = "high";
    }

    setCompactTextView(enabled) {
      this.compactTextView = !!enabled;
      this._setupHiDpiTextCanvas();
      this.textDirty = true;
      this.renderTextScreen();
    }

    reset() {
      this.leds = 0;
      this.traffic = 0;
      this.stepperCoils = 0;
      this.stepperAngle = 0;
      this.stepperSteps = 0;
      this.lastCoil = 0;
      this.sevenSeg = [0, 0, 0, 0];
      this.lcd = [new Array(16).fill(" "), new Array(16).fill(" ")];
      this.lcdRow = 0;
      this.lcdCol = 0;
      this.textDirty = true;
      this.gfxDirty = true;
      this.hwDirty = true;
      this.renderAll();
    }

    _wireCPU() {
      this.cpu.onVideoUpdate = () => { this.textDirty = true; };
      this.cpu.onGfxUpdate = () => { this.gfxDirty = true; };

      this.cpu.onPortRead = (port) => {
        if (port === 0x05) return this.switches;
        return undefined;
      };

      this.cpu.onPortWrite = (port, val) => {
        switch (port) {
          case 0x04: this.leds = val; this.hwDirty = true; break;
          case 0x06: this.traffic = val; this.hwDirty = true; break;
          case 0x07: this._updateStepper(val); this.hwDirty = true; break;
          case 0x08: this._lcdCommand(val); this.hwDirty = true; break;
          case 0x09: this._lcdWriteChar(val); this.hwDirty = true; break;
          case 0x10: this.sevenSeg[0] = val; this.hwDirty = true; break;
          case 0x11: this.sevenSeg[1] = val; this.hwDirty = true; break;
          case 0x12: this.sevenSeg[2] = val; this.hwDirty = true; break;
          case 0x13: this.sevenSeg[3] = val; this.hwDirty = true; break;
          case 0x14: { // Display 8-bit hex value across digits 2..3
            this.sevenSeg[2] = HEX_7SEG[(val >> 4) & 0x0F];
            this.sevenSeg[3] = HEX_7SEG[val & 0x0F];
            this.hwDirty = true;
            break;
          }
          case 0x15: { // Display 0..255 decimal across digits 1..3
            const d0 = val % 10;
            const d1 = Math.floor(val / 10) % 10;
            const d2 = Math.floor(val / 100) % 10;
            this.sevenSeg[0] = 0;
            this.sevenSeg[1] = d2 > 0 ? HEX_7SEG[d2] : 0;
            this.sevenSeg[2] = (d2 > 0 || d1 > 0) ? HEX_7SEG[d1] : 0;
            this.sevenSeg[3] = HEX_7SEG[d0];
            this.hwDirty = true;
            break;
          }
        }
      };
    }

    _updateStepper(val) {
      const c = val & 0x0F;
      this.stepperCoils = c;
      // Map coil bitmask to angle in degrees
      const map = {
        0x01: 0, 0x03: 45, 0x02: 90, 0x06: 135,
        0x04: 180, 0x0C: 225, 0x08: 270, 0x09: 315
      };
      if (Object.prototype.hasOwnProperty.call(map, c)) {
        const target = map[c];
        if (target !== this.stepperAngle) {
          this.stepperSteps++;
          this.stepperAngle = target;
        }
      }
    }

    _lcdCommand(cmd) {
      if (cmd === 0x01) {
        this.lcd = [new Array(16).fill(" "), new Array(16).fill(" ")];
        this.lcdRow = 0; this.lcdCol = 0;
      } else if (cmd === 0x02) {
        this.lcdRow = 0; this.lcdCol = 0;
      } else if (cmd >= 0x80 && cmd < 0x90) {
        this.lcdRow = 0; this.lcdCol = cmd - 0x80;
      } else if (cmd >= 0xC0 && cmd < 0xD0) {
        this.lcdRow = 1; this.lcdCol = cmd - 0xC0;
      }
    }

    _lcdWriteChar(ch) {
      if (ch >= 0x20 && ch <= 0x7E) {
        this.lcd[this.lcdRow][this.lcdCol] = String.fromCharCode(ch);
        this.lcdCol++;
        if (this.lcdCol >= 16) {
          this.lcdCol = 0;
          this.lcdRow = (this.lcdRow + 1) % 2;
        }
      }
    }

    _buildHardwareDOM() {
      // 7-Segment SVGs
      const segRow = document.getElementById("sevenSegRow");
      segRow.innerHTML = "";
      for (let d = 0; d < 4; d++) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 40 68");
        svg.classList.add("seg-digit");
        svg.id = `segDigit${d}`;
        const paths = [
          "M8 6 H32 L28 10 H12 Z",     // a (0)
          "M33 7 L36 10 V31 L33 33 L30 30 V11 Z", // b (1)
          "M33 35 L36 37 V58 L33 61 L30 57 V38 Z", // c (2)
          "M8 62 H32 L28 58 H12 Z",    // d (3)
          "M7 35 L10 38 V57 L7 61 L4 58 V37 Z",    // e (4)
          "M7 7 L10 11 V30 L7 33 L4 31 V10 Z",     // f (5)
          "M8 34 L11 31 H29 L32 34 L29 37 H11 Z"   // g (6)
        ];
        paths.forEach((pd, bit) => {
          const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
          p.setAttribute("d", pd);
          p.classList.add("seg-off");
          p.dataset.bit = bit;
          svg.appendChild(p);
        });
        segRow.appendChild(svg);
      }

      // LED Bar
      const ledRow = document.getElementById("ledRow");
      ledRow.innerHTML = "";
      for (let b = 7; b >= 0; b--) {
        const wrap = document.createElement("div");
        wrap.className = "led-bit";
        wrap.innerHTML = `<div class="led-bulb" id="ledBit${b}"></div><span>D${b}</span>`;
        ledRow.appendChild(wrap);
      }

      // DIP Switches
      const swRow = document.getElementById("swRow");
      swRow.innerHTML = "";
      for (let b = 7; b >= 0; b--) {
        const btn = document.createElement("button");
        btn.className = "sw-btn";
        btn.id = `swBit${b}`;
        btn.title = `Toggle Switch D${b} (Port 0x05)`;
        btn.innerHTML = `<span>${b}</span><span class="sw-knob"></span>`;
        btn.addEventListener("click", () => {
          this.switches ^= (1 << b);
          this.cpu.ports[0x05] = this.switches;
          this.hwDirty = true;
          this.renderHardware();
        });
        swRow.appendChild(btn);
      }
    }

    renderAll() {
      if (this.textDirty) this.renderTextScreen();
      if (this.gfxDirty) this.renderGfxScreen();
      if (this.hwDirty) this.renderHardware();
    }

    renderTextScreen() {
      this.textDirty = false;
      const ctx = this.textCtx;
      const cols = this.compactTextView ? 40 : 80;
      const rows = this.compactTextView ? 14 : 25;
      const cw = this.cellW || 11;
      const ch = this.cellH || 22;
      const fontSize = this.compactTextView ? 25 : 18;
      ctx.font = `700 ${fontSize}px 'Cascadia Code', 'JetBrains Mono', Consolas, 'Liberation Mono', monospace`;
      ctx.textBaseline = "middle";

      const mem = this.cpu.mem;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const off = 0xB8000 + (r * 80 + c) * 2;
          const code = mem[off];
          const attr = mem[off + 1];
          const fg = attr & 0x0F;
          const bg = (attr >> 4) & 0x07;

          ctx.fillStyle = bg === 0 ? "#04070d" : CGA_PALETTE[bg];
          ctx.fillRect(c * cw, r * ch, cw, ch);

          if (code !== 0 && code !== 0x20) {
            ctx.fillStyle = fg === 7 ? "#f8fafc" : CGA_PALETTE[fg];
            const chStr = code >= 32 && code <= 126 ? String.fromCharCode(code) : "\u00B7";
            ctx.fillText(chStr, c * cw + 0.5, r * ch + ch / 2 + 0.5);
          }
        }
      }

      if (this.cursorBlink && this.cpu.cursorRow < rows && this.cpu.cursorCol < cols) {
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(this.cpu.cursorCol * cw, this.cpu.cursorRow * ch + ch - 4, cw, 3.5);
      }

      const cc = document.getElementById("cursorCoords");
      if (cc) cc.textContent = `Row ${this.cpu.cursorRow}, Col ${this.cpu.cursorCol}`;
    }

    renderGfxScreen() {
      this.gfxDirty = false;
      const data = this.gfxImg.data;
      const mem = this.cpu.mem;
      for (let i = 0; i < 320 * 200; i++) {
        const rgb = VGA_PALETTE[mem[0xA0000 + i]] || [0, 0, 0];
        const j = i * 4;
        data[j] = rgb[0];
        data[j + 1] = rgb[1];
        data[j + 2] = rgb[2];
        data[j + 3] = 255;
      }
      this.gfxCtx.putImageData(this.gfxImg, 0, 0);
    }

    renderHardware() {
      this.hwDirty = false;

      // 7-Segment
      for (let d = 0; d < 4; d++) {
        const svg = document.getElementById(`segDigit${d}`);
        if (!svg) continue;
        const mask = this.sevenSeg[d];
        const paths = svg.querySelectorAll("path");
        paths.forEach((p, bit) => {
          p.setAttribute("class", (mask & (1 << bit)) ? "seg-on" : "seg-off");
        });
      }

      // 16x2 LCD
      const lr0 = document.getElementById("lcdRow0");
      const lr1 = document.getElementById("lcdRow1");
      if (lr0) lr0.textContent = this.lcd[0].join("");
      if (lr1) lr1.textContent = this.lcd[1].join("");

      // Traffic Lights (Bits 0-2: NS R/Y/G, Bits 3-5: EW R/Y/G)
      const toggle = (id, on) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle("on", !!on);
      };
      toggle("tlNsRed",    this.traffic & 0x01);
      toggle("tlNsYellow", this.traffic & 0x02);
      toggle("tlNsGreen",  this.traffic & 0x04);
      toggle("tlEwRed",    this.traffic & 0x08);
      toggle("tlEwYellow", this.traffic & 0x10);
      toggle("tlEwGreen",  this.traffic & 0x20);

      // Stepper Motor
      for (let i = 0; i < 4; i++) toggle(`coil${i}`, this.stepperCoils & (1 << i));
      const rotor = document.getElementById("stepperRotor");
      if (rotor) rotor.setAttribute("transform", `rotate(${this.stepperAngle} 60 60)`);
      const angEl = document.getElementById("stepperAngle");
      const coilEl = document.getElementById("stepperCoils");
      const stepEl = document.getElementById("stepperSteps");
      if (angEl) angEl.innerHTML = `${this.stepperAngle}&deg;`;
      if (coilEl) coilEl.textContent = this.stepperCoils.toString(2).padStart(4, "0");
      if (stepEl) stepEl.textContent = String(this.stepperSteps);

      // LEDs
      for (let b = 0; b < 8; b++) toggle(`ledBit${b}`, this.leds & (1 << b));
      const lh = document.getElementById("ledHex");
      if (lh) lh.textContent = "0x" + this.leds.toString(16).toUpperCase().padStart(2, "0");

      // Switches
      for (let b = 0; b < 8; b++) toggle(`swBit${b}`, this.switches & (1 << b));
      const sh = document.getElementById("swHex");
      if (sh) sh.textContent = "0x" + this.switches.toString(16).toUpperCase().padStart(2, "0");
    }

    getPortMeta() {
      return PORT_META;
    }
  }

  global.Peripherals8086 = Peripherals8086;
})(window);
