# COA Studio — Computer Organization & Architecture Lab

A professional, dark-themed, zero-dependency **Computer Organization & Architecture (COA) interactive lab suite** featuring 9 real-time simulation engines, live SVG schematics, a searchable quick-reference sheet, and an 18-lesson beginner-to-expert academy.

Open [`index.html`](index.html) directly in any modern browser — no server, build step, or internet connection required (`file://` compatible).

---

## The 9 Interactive Labs

| # | Lab | What You Can Simulate & Inspect |
| --- | --- | --- |
| **1** | **5-Stage RISC Pipeline & Branch Predictor** | Editable RISC program (`ADD SUB AND OR XOR SLT ADDI LW SW BEQ BNE NOP`), RAW & Load-Use hazard detection, Forwarding ON/OFF, Taken BEQ flush, Cycles/CPI/Speedup KPIs, plus interactive **2-bit Saturating Branch Predictor FSM SVG** (`SNT`, `WNT`, `WT`, `ST`). |
| **2** | **RV32I Decoder & Endianness** | Decodes 32-bit hex RISC-V instructions across `R`, `I`, `S`, `B`, `U`, `J` formats (opcode, `funct3`, `funct7`, `rs1`, `rs2`, `rd`, ABI names, sign-extended immediate, disassembly) + presets. Includes **32-/64-bit Little-Endian vs Big-Endian** byte layout visualizer. |
| **3** | **Performance, Amdahl's Law & Power** | **Iron Law** (`IC × CPI × Tclk`) from instruction mix, **Amdahl's Law vs Gustafson's Law** interactive SVG speedup curves, parallel efficiency, and **Dynamic CMOS Power** (`P = α·C·V²·f`) DVFS comparison. |
| **4** | **Cache Simulator & AMAT** | Direct-Mapped, 2-Way, 4-Way Set-Associative, and Fully Associative; configurable Lines, Block Size, Address Width, and `LRU`/`FIFO` replacement; exact `Tag | Index | Offset` bit splits; **3 C's miss classification** (`Compulsory`, `Conflict`, `Capacity`); plus multi-level **L1/L2/L3/RAM AMAT** calculator. |
| **5** | **Virtual Memory & TLB** | Configurable VA width & page size, `VPN | Offset` split, live **TLB + Page Table SVG flow**, LRU TLB cache, Page Fault allocation, **Effective Access Time (EAT)** calculator, and 1-level vs multi-level page table footprint comparison. |
| **6** | **MESI Cache Coherence** | 2-core private L1 caches + shared snoopy bus implementing authentic `M / E / S / I` transitions, `BusRd`, `BusRdX`, `BusUpgr`, `Flush`, and `Invalidate` signals. Includes a one-click **False Sharing Demo** toggle (shared vs padded 64B cache line). |
| **7** | **Logic Gates, 4-Bit Adder & K-Map** | All 7 fundamental gates (`AND`, `OR`, `NOT`, `NAND`, `NOR`, `XOR`, `XNOR`), live **Full-Adder schematic SVG**, **4-bit Ripple-Carry Adder/Subtractor** with `C`, `V`, `Z`, `N` flags, and exact **2-var & 3-var K-Map SOP simplifier**. |
| **8** | **IEEE 754 Float32 & Float64** | Exact `DataView` bit extraction for Single & Double precision: Sign, Exponent, Bias, Mantissa, classification (`Normal`, `Subnormal`, `Zero`, `Infinity`, `NaN`), hex, exact stored value, and rounding error (`0.1`, `0.2`, `0.1+0.2`, `-0`, `1e-40`). |
| **9** | **Number Systems & Binary Arithmetic** | Base 2/8/10/16 conversion, 8/16/32-bit Sign-Magnitude, One's Complement, and Two's Complement representations, plus step-by-step **8-bit binary add/sub carry table** with signed overflow detection. |

---

## Built-In Learning & Reference Tools
- **📖 Tutorial (18 Lessons)**: Structured Beginner → Intermediate → Advanced → Expert curriculum covering digital logic, K-Maps, two's complement, IEEE 754, ALUs, sequential circuits/FSMs, RV32I/CISC vs RISC, endianness, datapaths, pipelining, forwarding/branch prediction, memory hierarchy, cache mapping, virtual memory/TLB, Amdahl's Law/Power Wall, OoO/Tomasulo, SIMD/GPUs, and MESI/memory models. Includes `localStorage`-persisted progress tracking and **Open Live Lab** links.
- **? Ref**: Searchable quick-reference sheet with category filters (RV32I formats & ABI, Pipeline hazards & formulas, Cache/AMAT, Virtual Memory, IEEE 754, ALU flags & De Morgan, Powers of 2 / SI vs IEC, MESI transition matrix).
- **Quick Jump (`Ctrl+K`)**: Jump directly to any lab, lesson, or interactive demo.

---

## Keyboard Shortcuts
| Shortcut | Action |
| --- | --- |
| `1`–`9` | Switch directly to Lab 1–9 |
| `Ctrl + K` | Open Quick Jump palette |
| `?` | Open searchable Reference sheet |
| `Esc` | Close active modal |

---

## Project Structure
```text
coa-emulator/
├── index.html          # 9-lab workspace shell, modals, and COA-specific styles
├── favicon.svg         # COA chip SVG icon
├── README.md           # Project documentation
└── js/
    ├── engines.js      # Pure simulation engines (window.COAEngines)
    ├── reference.js    # Searchable architecture reference (window.COAReference)
    ├── tutorial.js     # 18 beginner-to-expert lessons (window.COATutorial)
    └── app.js          # UI wiring, live SVG renderers, modals, shortcuts
```

Reuses the shared dark stylesheet at `../dbms-emulator/css/styles.css`.

## License
MIT — feel free to learn, modify, and share.
