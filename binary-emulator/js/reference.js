/* ============================================================================
   Reverse Engineering & Binary Studio — Searchable Reference Data
   ============================================================================ */
window.BINARY_REFERENCE = [
  {
    id: "magic",
    title: "Common File Magic Signatures",
    columns: ["Format", "Offset 0 Bytes (Hex)", "ASCII Hint", "Notes"],
    rows: [
      ["ELF", "7F 45 4C 46", "\\x7fELF", "Linux/Unix executables, shared libs (.so), core dumps"],
      ["PE / MZ", "4D 5A", "MZ", "DOS/Windows .exe, .dll, .sys (PE header at e_lfanew)"],
      ["Mach-O (64 LE)", "CF FA ED FE", "—", "macOS / iOS 64-bit executables & dylibs"],
      ["Mach-O (Fat)", "CA FE BA BE", "—", "Universal binary (also Java .class — check next uint32)"],
      ["PNG", "89 50 4E 47 0D 0A 1A 0A", ".PNG....", "8-byte signature catches 7-bit/CRLF corruption"],
      ["JPEG", "FF D8 FF", "—", "SOI marker followed by APP0 (E0) or APP1 (E1/EXIF)"],
      ["PDF", "25 50 44 46", "%PDF", "Usually followed by -1.7 or -2.0"],
      ["ZIP / DOCX / JAR", "50 4B 03 04", "PK..", "Local file header; EOCD signature is 50 4B 05 06"],
      ["SQLite 3", "53 51 4C 69 74 65 20 66 6F 72 6D 61 74 20 33 00", "SQLite format 3\\0", "16-byte header at offset 0"],
      ["WebAssembly", "00 61 73 6D", "\\0asm", "Followed by 4-byte LE version (01 00 00 00)"]
    ]
  },
  {
    id: "regs",
    title: "x86-64 General-Purpose Registers & System V AMD64 ABI",
    columns: ["64-bit", "32-bit", "16 / 8-bit", "ABI Role", "Saved By"],
    rows: [
      ["RAX", "EAX", "AX / AL", "Return value (syscall number)", "Caller"],
      ["RDI", "EDI", "DI / DIL", "1st integer/pointer argument", "Caller"],
      ["RSI", "ESI", "SI / SIL", "2nd integer/pointer argument", "Caller"],
      ["RDX", "EDX", "DX / DL", "3rd arg / 2nd return value", "Caller"],
      ["RCX", "ECX", "CX / CL", "4th arg (shift count CL)", "Caller"],
      ["R8", "R8D", "R8W / R8B", "5th integer/pointer argument", "Caller"],
      ["R9", "R9D", "R9W / R9B", "6th integer/pointer argument", "Caller"],
      ["R10–R11", "R10D–R11D", "—", "Scratch / temp (syscall R10)", "Caller"],
      ["RBX", "EBX", "BX / BL", "General callee-saved", "Callee"],
      ["RBP", "EBP", "BP / BPL", "Frame pointer (optional w/ -fomit-frame-pointer)", "Callee"],
      ["RSP", "ESP", "SP / SPL", "Stack pointer (16B aligned before call)", "Callee"],
      ["R12–R15", "R12D–R15D", "—", "General callee-saved registers", "Callee"]
    ]
  },
  {
    id: "elf_sections",
    title: "Key ELF64 Sections & Permissions",
    columns: ["Section", "Flags", "In Memory?", "Purpose"],
    rows: [
      [".text", "AX (R-X)", "Yes", "Executable machine code"],
      [".rodata", "A (R--)", "Yes", "String literals, const globals, jump tables"],
      [".data", "WA (RW-)", "Yes", "Initialized global/static variables"],
      [".bss", "WA (RW-)", "Yes (zeroed)", "Uninitialized globals (SHT_NOBITS — 0B on disk)"],
      [".plt", "AX (R-X)", "Yes", "Procedure Linkage Table trampolines"],
      [".got", "WA / R--", "Yes", "Global Offset Table (data & resolved refs)"],
      [".got.plt", "WA / R--", "Yes", "GOT slots for PLT function calls (R-- with Full RELRO)"],
      [".symtab", "—", "No", "Full symbol table (removed by `strip`)"],
      [".dynsym", "A (R--)", "Yes", "Dynamic symbols needed by ld.so at runtime"],
      [".strtab", "—", "No", "Symbol name strings for .symtab"]
    ]
  },
  {
    id: "mitigations",
    title: "Binary Hardening & Compiler Mitigation Flags",
    columns: ["Mitigation", "GCC/Clang Flag", "Defends Against"],
    rows: [
      ["Stack Canary", "-fstack-protector-strong", "Stack buffer overflows overwriting saved RBP/return addr"],
      ["NX / DEP", "-Wl,-z,noexecstack (default)", "Executing injected shellcode on stack/heap pages (W^X)"],
      ["ASLR + PIE", "-fPIE -pie", "Hardcoded address reuse / fixed-base ROP gadgets"],
      ["Partial RELRO", "-Wl,-z,relro", "Overwriting .got / .init_array / .fini_array"],
      ["Full RELRO", "-Wl,-z,relro,-z,now", "Overwriting .got.plt via lazy binding hijack"],
      ["FORTIFY_SOURCE", "-O2 -D_FORTIFY_SOURCE=3", "Compile/runtime bounds checks on memcpy/strcpy/sprintf"],
      ["AddressSanitizer", "-fsanitize=address,undefined", "Testing-time detection of UAF, OOB, UB, and int overflow"],
      ["CFI / Shadow Stack", "-fcf-protection=full", "Return-oriented programming (ROP) and indirect call hijacks"]
    ]
  },
  {
    id: "cli",
    title: "Essential Reverse Engineering CLI Commands",
    columns: ["Command", "Tool", "Purpose"],
    rows: [
      ["file ./bin", "file", "Detect architecture, ELF/PE/Mach-O, PIE, stripped status"],
      ["readelf -h -l -S ./bin", "binutils", "Inspect ELF header, program headers, and sections"],
      ["objdump -d -M intel ./bin", "binutils", "Disassemble .text using clean Intel syntax"],
      ["nm -C ./bin", "binutils", "List symbols (demangle C++ names with -C)"],
      ["strings -n 6 ./bin", "binutils", "Extract printable ASCII strings ≥ 6 chars"],
      ["ldd ./bin", "glibc", "List shared library dependencies (.so)"],
      ["checksec --file=./bin", "checksec", "Audit RELRO, Canary, NX, PIE, FORTIFY flags"],
      ["xxd -l 64 ./bin", "xxd", "Hex + ASCII dump of the first 64 bytes"]
    ]
  },
  {
    id: "glossary",
    title: "Binary & Reverse Engineering Glossary",
    columns: ["Term", "Definition"],
    rows: [
      ["ABI", "Application Binary Interface — exact rules for register usage, stack alignment, struct layout, and syscalls."],
      ["ASLR", "Address Space Layout Randomization — OS randomizes stack, heap, libc, and PIE base addresses per run."],
      ["Dangling Pointer", "Pointer still referencing freed heap memory; dereferencing it causes Use-After-Free (UAF)."],
      ["Endianness", "Byte order in memory: Little-Endian (LSB first, x86-64) vs Big-Endian (MSB first, network/PNG)."],
      ["GOT / PLT", "Global Offset Table & Procedure Linkage Table — indirection mechanism for dynamic shared library calls."],
      ["Lazy Binding", "Resolving shared library function addresses on first call via ld.so rather than at startup."],
      ["Magic Bytes", "Short identifying byte sequence at offset 0x00 of a file format (e.g., 7F 45 4C 46 for ELF)."],
      ["Padding", "Unused bytes inserted by a compiler inside or at the end of a struct to satisfy CPU alignment."],
      ["PIE", "Position-Independent Executable — ELF ET_DYN binary that can be loaded at any randomized address."],
      ["RELRO", "Relocation Read-Only — linker/loader hardening marking GOT sections read-only (R--)."],
      ["Strength Reduction", "Compiler optimization replacing expensive ops (MUL/DIV) with cheaper LEA, shifts, or adds."],
      ["W^X", "Write XOR Execute — security invariant ensuring no memory page is simultaneously writable and executable."]
    ]
  }
];
