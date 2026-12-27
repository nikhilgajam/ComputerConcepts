# Reverse Engineering & Binary Studio

Interactive, zero-dependency, 100% offline (`file://` & GitHub Pages ready) studio covering binary formats, ELF64 internals, C ABI memory layout, x86-64 calling conventions, defensive memory hardening, and dynamic linking.

## 8 Interactive Labs

1. **Hex Dump, ASCII & Primitive Type Inspector** — Synchronized Hex/ASCII viewer, Little-Endian & Big-Endian decoding (`uint8/int8`, `uint16/int16`, `uint32/int32`, `float32`, `ASCII`, `Binary`), presets (ELF64, PNG, IEEE 754 Floats, C String, IPv4/TCP, PDF), and File Magic Signature Detector (ELF, PE/MZ, Mach-O, PNG, PDF, ZIP, JPEG, SQLite, WASM).
2. **ELF64 Binary Header & Section Explorer** — Clickable ELF64 layout map (`Ehdr → Phdr → .text → .rodata → .data → .bss → .symtab → .strtab → Shdr`), real 64-byte header field inspector (`ET_EXEC` vs `ET_DYN`/PIE), and `R/W/X` memory permission map (`W^X`).
3. **C Struct Alignment & Padding Optimizer** — Exact System V AMD64 ABI offset/padding calculator, byte-slot memory grid SVG, live C code preview, and one-click **Optimize Field Order**.
4. **Stack Frame & Calling Convention Visualizer** — Step-by-step SVG comparing **System V AMD64** (`RDI, RSI, RDX, RCX, R8, R9` + stack) vs **x86 `cdecl`**, tracing prologue, locals, nested calls, and epilogue.
5. **Buffer Overflow & Memory Mitigations Lab (Defensive)** — Interactive stack layout (`buf[8]`, `local_flag`, `canary`, `saved RBP`, `return addr`) with toggles for **Stack Canary**, **NX/DEP**, **ASLR**, and **Safe `strncpy`**.
6. **x86-64 Bitwise, Shifts, Masks & Decompiler Puzzles** — Exact BigInt 32/64-bit workbench (`AND`, `OR`, `XOR`, `NOT`, `SHL`, `SHR`, `SAR`, `ROL`, `ROR`, popcount, CLZ/CTZ, power-of-2) plus 4 beginner-to-expert x86-64 → C reading puzzles.
7. **Format Strings, Integer Overflow & UAF Simulator** — Safe educational demos of fixed-width wraparound, Use-After-Free heap chunk reuse SVG, and `printf(user_input)` leak risks with safe fixes.
8. **Dynamic Linking: PLT, GOT & RELRO Tracer** — Step-through lazy binding SVG (`call puts@plt → GOT → ld.so → libc`) comparing **No RELRO**, **Partial RELRO**, and **Full RELRO (`BIND_NOW`)**, plus static vs dynamic linking trade-offs.

## Built-in Academy & Tooling

- **18-Lesson Tutorial (`Tutorial (18)`)** with `localStorage` progress tracking and one-click **Open Live Lab** buttons.
- **Searchable Reference (`? Ref`)** covering magic bytes, x86-64 ABI registers, ELF sections, hardening flags, CLI commands, and glossary.
- **Quick Jump Palette (`Ctrl+K`)** and numeric shortcuts (`1`–`8`).

## Files

- `favicon.svg` — Custom SVG icon
- `index.html` — Layout & UI shell (reuses `../dbms-emulator/css/styles.css`)
- `js/engines.js` — Pure, DOM-free calculation & simulation engines (`window.BinaryEngines`)
- `js/reference.js` — Searchable reference tables (`window.BINARY_REFERENCE`)
- `js/tutorial.js` — 18 beginner-to-expert lessons (`window.BINARY_TUTORIAL`)
- `js/app.js` — Interactive UI controller and SVG renderers

## Offline Usage

Open `binary-emulator/index.html` directly in any modern browser. Zero build step and zero external network requests.
