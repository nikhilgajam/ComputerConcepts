# 8086 Studio — Complete Intel 8086 Microprocessor Emulator & IDE

A professional, dark-themed, zero-dependency **Intel 8086 emulator, two-pass assembler, disassembler, debugger, virtual hardware lab, and interactive learning academy** built with pure HTML, CSS, and vanilla JavaScript.

Open [`index.html`](index.html) directly in any modern browser — no server, build step, or internet connection required.

---

## Key Features

### 1. Authentic Intel 8086 CPU Core (`js/cpu.js`)
- **Full 1 MB physical RAM** (`0x00000`–`0xFFFFF`) with 20-bit segmented addressing `(Segment × 16) + Offset`.
- **Full 64 KB I/O port space** (`0x0000`–`0xFFFF`) with live read/write hooks.
- **All 14 16-bit registers** (`AX`, `BX`, `CX`, `DX`, `SP`, `BP`, `SI`, `DI`, `CS`, `DS`, `ES`, `SS`, `IP`, `FLAGS`) plus 8-bit aliases (`AH`/`AL`, `BH`/`BL`, `CH`/`CL`, `DH`/`DL`).
- **Accurate 8086 FLAGS**: `OF`, `DF`, `IF`, `TF`, `SF`, `ZF`, `AF`, `PF`, `CF`.
- **Complete 8086 instruction set**: Data Transfer, Arithmetic & BCD adjust (`DAA`, `DAS`, `AAA`, `AAS`, `AAM`, `AAD`), Logic, Shifts & Rotates, String ops (`MOVSB/W`, `CMPSB/W`, `SCASB/W`, `LODSB/W`, `STOSB/W` with `REP`/`REPE`/`REPNE`), all 16 conditional jumps, `LOOP`/`LOOPE`/`LOOPNE`/`JCXZ`, `JMP`, `CALL`, `RET`/`RETF`, `INT`/`INT 3`/`INTO`/`IRET`, and processor control (`NOP`, `HLT`, `WAIT`, `LOCK`, `CLC/STC/CMC`, `CLD/STD`, `CLI/STI`).
- **Built-in BIOS/DOS interrupts** (`INT 10h`, `INT 16h`, `INT 20h`, `INT 21h`) with an inspectable **Interrupt Vector Table (IVT)** at `0000:0000` that supports custom user ISRs.
- **Built-in Disassembler** powering both the Listing and live Memory Disassembly views.

### 2. Two-Pass 8086 Assembler (`js/assembler.js`)
- Emits real 8086 machine code bytes directly into RAM (no AST faking).
- Supports `ORG`, `DB`, `DW`, `DD`, `RESB`, `RESW`, `EQU`, `DUP(...)`, `OFFSET`, `SEG`, `BYTE PTR`/`WORD PTR`, labels, string literals, hex/binary/octal/decimal constants, and `+`, `-`, `*`, `/` constant expressions.
- Generates live **address ↔ source-line maps**, **hex listing**, **symbol table**, and clickable line-numbered error diagnostics.

### 3. Virtual Hardware Peripherals & Displays (`js/peripherals.js`)
| Component | Address / Port | Description |
| --- | --- | --- |
| **VGA Text Console** | `B800:0000` | HiDPI 80×25 color text screen with **Zoom: 80×25 / 40×14** toggle & keyboard input queue |
| **VGA Graphics Canvas** | `A000:0000` | Mode 13h (`320×200`, 256 colors) framebuffer |
| **8-Bit LED Bar** | `OUT 0x04` | 8 glowing virtual LEDs (`D7..D0`) |
| **8-Bit DIP Switches** | `IN 0x05` | Interactive toggle switches readable by `IN AL, 05h` |
| **Traffic Light Controller** | `OUT 0x06` | N/S (bits `0–2`: R/Y/G) & E/W (bits `3–5`: R/Y/G) |
| **4-Phase Stepper Motor** | `OUT 0x07` | Animated rotor & energized coil indicators (bits `0–3`) |
| **16×2 Character LCD** | `OUT 0x08 / 0x09` | `08h` command (`01h` clear, `80h` row 0, `C0h` row 1), `09h` ASCII data |
| **4-Digit 7-Segment Display** | `OUT 0x10–0x15` | `10h–13h` raw segment bits, `14h` auto-hex byte, `15h` auto-decimal byte |

### 4. Built-in 14-Lesson Interactive Tutorial (`js/tutorial.js`)
Click **📖 Tutorial** in the top bar for a structured **8086 Academy** covering architecture, registers, segmented memory (with a live `Segment:Offset → Physical` calculator), flags, syntax, arithmetic/logic, loops, stack/procedures, interrupts, hardware I/O, addressing modes, strings, signed/BCD math, and debugging/pitfalls — every lesson includes a **Load & Try in Editor** button.

### 5. 50 Verified Example Programs (`js/examples.js`)
Includes 50 ready-to-run assembly programs spanning:
- **Basics & DOS/BIOS I/O** (Hello World, VGA color banner, checkerboard, system clock, interactive uppercase echo, custom `INT 60h` ISR)
- **Math & Number Theory** (Factorial recursion, Fibonacci, Prime check, GCD, LCM, Power `2^10`, integer Sqrt, Sum/Reverse digits, Armstrong number, Leap year, Even/Odd, Collatz sequence, Multiplication table, Pascal pyramid, BCD `DAA` counter)
- **Arrays & Searching/Sorting** (Bubble sort, Min/Max/Sum, Linear search, Binary search)
- **Strings & Cryptography** (`REP MOVSB`, Palindrome, Reverse via Stack, Vowel count, String length/compare, Case conversion, Word count, Caesar cipher, XOR cipher)
- **Bitwise Manipulation** (Hex & Binary printer, Popcount set bits, XOR swap without temp)
- **Graphics (Mode 13h)** (XOR rainbow pattern, Sierpinski triangle fractal, Concentric rectangles)
- **Hardware I/O** (Traffic light controller, LED chaser & 7-seg/switches, Stepper motor driver, 16×2 LCD message, Knight Rider scanner, 8-bit binary counter)

### 6. Professional Dark-Theme IDE (`index.html`, `css/styles.css`, `js/app.js`)
- Syntax-highlighted assembly editor with line numbers, clickable breakpoints, full-width active-line highlight, and `Tab` indentation.
- **Resizable & collapsible panels** (drag vertical column splitters and horizontal Console / Memory splitters, collapse/expand Editor & CPU panels, and **⛶ Bigger** maximize mode for the output screen).
- **Live inline editing**: click any register to change its hex value, click any flag bit to toggle it, or double-click any memory byte to edit RAM live.
- File controls: **New**, **Open `.asm`**, **Save `.asm`**, and **Export `.BIN`** machine code.
- Searchable **? Ref** modal for instructions, flags, interrupts, ports, and addressing modes.

---

## Keyboard Shortcuts
| Shortcut | Action |
| --- | --- |
| `Ctrl + Enter` | Assemble source code |
| `F5` | Run / Pause execution |
| `F7` | Step Into (1 instruction) |
| `F8` | Step Over (`CALL` / `INT` / `REP`) |
| `Ctrl + R` | Reset CPU & re-assemble |
| `Esc` | Close Tutorial / Reference modal |
| Click line gutter | Toggle breakpoint |

---

## Project Structure
```text
8086-emulator/
├── index.html          # Main IDE shell, modals, and panel structure
├── favicon.svg         # Custom IC chip SVG favicon
├── README.md           # Project documentation
├── css/
│   └── styles.css      # Dark engineering theme, resizers, responsive layout
└── js/
    ├── cpu.js          # Intel 8086 CPU core, IVT, BIOS/DOS interrupts, disassembler
    ├── assembler.js    # Two-pass 8086 assembler
    ├── peripherals.js  # VGA text/graphics & port-mapped I/O hardware
    ├── examples.js     # 50 verified 8086 example programs
    ├── reference.js    # Searchable instruction/interrupt/port reference
    ├── tutorial.js     # 14-lesson interactive 8086 Academy
    └── app.js          # UI controller, execution loop, resizers, file I/O
```

## License
MIT — feel free to learn, modify, and share.
