/* ============================================================================
   Reverse Engineering & Binary Studio — Pure Deterministic Engines
   Exposes window.BinaryEngines (DOM-free, Node VM testable)
   Accurate to x86-64, ELF64, IEEE 754, and System V AMD64 ABI specs.
   ============================================================================ */
(function (root) {
  "use strict";

  // ── 1. Hex Parsing, Presets, Endianness & Magic Signatures ──────────────────

  const HEX_PRESETS = {
    elf: {
      label: "ELF64 Header (x86-64 Exec)",
      desc: "Authentic 64-byte ELF64 executable header (ET_EXEC, EM_X86_64, entry 0x401000).",
      hex: [
        "7F 45 4C 46 02 01 01 00 00 00 00 00 00 00 00 00",
        "02 00 3E 00 01 00 00 00 00 10 40 00 00 00 00 00",
        "40 00 00 00 00 00 00 00 00 20 00 00 00 00 00 00",
        "00 00 00 00 40 00 38 00 04 00 40 00 09 00 08 00"
      ].join("\n")
    },
    png: {
      label: "PNG Magic + IHDR",
      desc: "PNG 8-byte signature followed by Big-Endian IHDR chunk (800×600 RGBA).",
      hex: [
        "89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52",
        "00 00 03 20 00 00 02 58 08 06 00 00 00 12 34 56",
        "78 00 00 00 00 49 45 4E 44 AE 42 60 82 00 00 00"
      ].join("\n")
    },
    floats: {
      label: "IEEE 754 Floats & Endian Test",
      desc: "Little-Endian 3.1415927f, -42.5f, 1.0f, and 0x04030201 byte-order probe.",
      hex: [
        "DB 0F 49 40 00 00 2A C2 00 00 80 3F 01 02 03 04",
        "04 03 02 01 00 00 00 00 00 00 F0 3F 00 00 C0 7F"
      ].join("\n")
    },
    cstring: {
      label: "C String & Struct Memory",
      desc: "Null-terminated ASCII string followed by LE uint32 magic 0xDEADBEEF.",
      hex: [
        "48 65 6C 6C 6F 2C 20 42 69 6E 61 72 79 21 00 00",
        "EF BE AD DE 2A 00 00 00 01 00 00 00 41 42 43 44"
      ].join("\n")
    },
    net: {
      label: "Network Header (IPv4 / TCP)",
      desc: "Big-Endian network byte order: src 192.168.1.10, dst 93.184.216.34, port 443.",
      hex: [
        "45 00 00 3C 1C 46 40 00 40 06 B1 E6 C0 A8 01 0A",
        "5D B8 D8 22 D4 31 01 BB 00 1A 2B 3C 00 00 00 00"
      ].join("\n")
    },
    pdf: {
      label: "PDF Document Magic",
      desc: "Standard %PDF-1.7 document header with binary comment line.",
      hex: [
        "25 50 44 46 2D 31 2E 37 0A 25 E2 E3 CF D3 0A 31",
        "20 30 20 6F 62 6A 0A 3C 3C 2F 54 79 70 65 20 2F"
      ].join("\n")
    }
  };

  function parseHexBytes(input) {
    if (typeof input !== "string") return { bytes: [], error: "Input must be a string." };
    // Strip 0x prefixes and split/clean separators
    const cleaned = input.replace(/0x/gi, " ").replace(/[,;:\-_\[\]\r\n\t]+/g, " ");
    const tokens = cleaned.trim().split(/\s+/).filter(Boolean);
    const bytes = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (!/^[0-9a-fA-F]+$/.test(tok)) {
        return { bytes: [], error: `Invalid hex token "${tok}" at position ${i + 1}.` };
      }
      if (tok.length === 1) {
        bytes.push(parseInt(tok, 16));
      } else if (tok.length % 2 === 0) {
        for (let j = 0; j < tok.length; j += 2) {
          bytes.push(parseInt(tok.slice(j, j + 2), 16));
        }
      } else {
        return { bytes: [], error: `Odd-length hex token "${tok}" — pad with a leading 0.` };
      }
    }
    return { bytes, error: null };
  }

  function toHex(val, width) {
    const w = width || 2;
    return (val >>> 0).toString(16).toUpperCase().padStart(w, "0");
  }

  function formatAsciiChar(b) {
    return b >= 0x20 && b <= 0x7E ? String.fromCharCode(b) : ".";
  }

  function decodeAtOffset(bytes, offset) {
    if (!Array.isArray(bytes) || offset < 0 || offset >= bytes.length) {
      return null;
    }
    const b0 = bytes[offset];
    const has2 = offset + 1 < bytes.length;
    const has4 = offset + 3 < bytes.length;
    const buf = new ArrayBuffer(4);
    const dv = new DataView(buf);
    for (let i = 0; i < 4; i++) {
      dv.setUint8(i, offset + i < bytes.length ? bytes[offset + i] : 0);
    }

    const u8 = dv.getUint8(0);
    const i8 = dv.getInt8(0);
    const ascii = b0 >= 0x20 && b0 <= 0x7E
      ? `'${String.fromCharCode(b0)}'`
      : (b0 === 0x00 ? "\\0 (NUL)" : b0 === 0x0A ? "\\n (LF)" : b0 === 0x0D ? "\\r (CR)" : b0 === 0x09 ? "\\t (TAB)" : "non-printable");
    const binary = u8.toString(2).padStart(8, "0");

    return {
      offset,
      byteHex: "0x" + toHex(u8, 2),
      rawWindow4: bytes.slice(offset, offset + 4).map((x) => toHex(x, 2)).join(" "),
      ascii,
      binary,
      uint8: u8,
      int8: i8,
      has2,
      has4,
      le: {
        uint16: has2 ? dv.getUint16(0, true) : null,
        int16: has2 ? dv.getInt16(0, true) : null,
        uint32: has4 ? dv.getUint32(0, true) : null,
        int32: has4 ? dv.getInt32(0, true) : null,
        hex32: has4 ? "0x" + toHex(dv.getUint32(0, true), 8) : null,
        float32: has4 ? dv.getFloat32(0, true) : null
      },
      be: {
        uint16: has2 ? dv.getUint16(0, false) : null,
        int16: has2 ? dv.getInt16(0, false) : null,
        uint32: has4 ? dv.getUint32(0, false) : null,
        int32: has4 ? dv.getInt32(0, false) : null,
        hex32: has4 ? "0x" + toHex(dv.getUint32(0, false), 8) : null,
        float32: has4 ? dv.getFloat32(0, false) : null
      }
    };
  }

  const MAGIC_SIGNATURES = [
    { name: "ELF", ext: ".elf / (none)", desc: "Executable and Linkable Format (Linux/BSD/Unix)", bytes: [0x7F, 0x45, 0x4C, 0x46] },
    { name: "PNG", ext: ".png", desc: "Portable Network Graphics image", bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] },
    { name: "WASM", ext: ".wasm", desc: "WebAssembly binary module (\\0asm)", bytes: [0x00, 0x61, 0x73, 0x6D] },
    { name: "PDF", ext: ".pdf", desc: "Portable Document Format (%PDF)", bytes: [0x25, 0x50, 0x44, 0x46] },
    { name: "ZIP", ext: ".zip / .jar / .docx", desc: "ZIP archive (Local File Header PK\\x03\\x04)", bytes: [0x50, 0x4B, 0x03, 0x04] },
    { name: "ZIP", ext: ".zip", desc: "ZIP archive (Empty Archive)", bytes: [0x50, 0x4B, 0x05, 0x06] },
    { name: "ZIP", ext: ".zip", desc: "ZIP archive (Spanned)", bytes: [0x50, 0x4B, 0x07, 0x08] },
    { name: "JPEG", ext: ".jpg / .jpeg", desc: "JPEG image (SOI marker FF D8 FF)", bytes: [0xFF, 0xD8, 0xFF] },
    { name: "SQLite", ext: ".sqlite / .db", desc: "SQLite 3 database file", bytes: [0x53, 0x51, 0x4C, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6F, 0x72, 0x6D, 0x61, 0x74, 0x20, 0x33, 0x00] },
    { name: "PE/MZ", ext: ".exe / .dll", desc: "DOS MZ / Windows Portable Executable header", bytes: [0x4D, 0x5A] },
    { name: "Mach-O", ext: ".macho / .dylib", desc: "Mach-O 64-bit (Little-Endian, macOS/iOS)", bytes: [0xCF, 0xFA, 0xED, 0xFE] },
    { name: "Mach-O", ext: ".macho / .dylib", desc: "Mach-O 32-bit (Little-Endian)", bytes: [0xCE, 0xFA, 0xED, 0xFE] },
    { name: "Mach-O", ext: ".macho", desc: "Mach-O 64-bit (Big-Endian)", bytes: [0xFE, 0xED, 0xFA, 0xCF] },
    { name: "Mach-O", ext: ".macho", desc: "Mach-O 32-bit (Big-Endian)", bytes: [0xFE, 0xED, 0xFA, 0xCE] },
    { name: "Mach-O", ext: ".app (fat)", desc: "Mach-O Universal/Fat Binary (or Java .class)", bytes: [0xCA, 0xFE, 0xBA, 0xBE] }
  ];

  function detectMagic(bytes) {
    if (!Array.isArray(bytes) || bytes.length === 0) {
      return { matched: false, name: "Empty", ext: "—", desc: "No bytes provided.", sigHex: "" };
    }
    // Check longest signatures first for highest specificity
    const sorted = MAGIC_SIGNATURES.slice().sort((a, b) => b.bytes.length - a.bytes.length);
    for (let i = 0; i < sorted.length; i++) {
      const sig = sorted[i];
      if (bytes.length < sig.bytes.length) continue;
      let ok = true;
      for (let j = 0; j < sig.bytes.length; j++) {
        if (bytes[j] !== sig.bytes[j]) { ok = false; break; }
      }
      if (ok) {
        return {
          matched: true,
          name: sig.name,
          ext: sig.ext,
          desc: sig.desc,
          sigHex: sig.bytes.map((b) => toHex(b, 2)).join(" "),
          length: sig.bytes.length
        };
      }
    }
    // Check partial SQLite prefix ("SQLite format 3")
    const prefixAscii = bytes.slice(0, Math.min(bytes.length, 16)).map(formatAsciiChar).join("");
    if (prefixAscii.startsWith("SQLite")) {
      return { matched: true, name: "SQLite", ext: ".sqlite / .db", desc: "SQLite database header prefix detected", sigHex: bytes.slice(0, 6).map((b) => toHex(b, 2)).join(" "), length: 6 };
    }
    return {
      matched: false,
      name: "Unknown / Raw Data",
      ext: ".bin",
      desc: "No known file magic signature matched at offset 0x00.",
      sigHex: bytes.slice(0, Math.min(4, bytes.length)).map((b) => toHex(b, 2)).join(" "),
      length: 0
    };
  }

  // ── 2. ELF64 Binary Header & Section Explorer ───────────────────────────────

  function getElfModel(mode) {
    const isPie = mode === "pie";
    const base = isPie ? 0x00000000 : 0x00400000;
    const hexAddr = (off) => "0x" + (base + off).toString(16).padStart(isPie ? 8 : 8, "0");

    const sections = [
      {
        id: "ehdr", label: "ELF Header", short: "Ehdr", fileOff: 0x0000, size: 64,
        vaddr: hexAddr(0x0000), perms: "R--", color: "#38bdf8",
        summary: "64-byte Elf64_Ehdr describing binary class, endianness, CPU ISA, entry point, and table offsets.",
        details: [
          "Contains magic bytes 7F 45 4C 46 ('\\x7fELF').",
          "e_phoff points to Program Headers (used by OS loader at runtime).",
          "e_shoff points to Section Headers (used by linker/debugger/readelf)."
        ]
      },
      {
        id: "phdr", label: "Program Headers", short: "Phdr", fileOff: 0x0040, size: 224,
        vaddr: hexAddr(0x0040), perms: "R--", color: "#818cf8",
        summary: "4 × 56-byte Elf64_Phdr entries telling the OS kernel which segments to mmap() and with what R/W/X flags.",
        details: [
          "PT_LOAD segments map code (R-X), read-only data (R--), and writable data (RW-).",
          "PT_GNU_STACK marks the stack non-executable (RW-, NX/DEP enabled).",
          "PT_GNU_RELRO marks GOT/metadata read-only after dynamic relocation."
        ]
      },
      {
        id: "text", label: ".text", short: ".text", fileOff: 0x1000, size: 0x0640,
        vaddr: hexAddr(0x1000), perms: "R-X", color: "#34d399",
        summary: "Compiled executable x86-64 machine instructions (_start, main, helper functions).",
        details: [
          "Mapped Readable + Executable (R-X), NEVER Writable (enforces W^X).",
          "Starts at e_entry (_start) which initializes libc and calls main().",
          "Attempted writes trigger SIGSEGV immediately."
        ]
      },
      {
        id: "rodata", label: ".rodata", short: ".rodata", fileOff: 0x2000, size: 0x0180,
        vaddr: hexAddr(0x2000), perms: "R--", color: "#38bdf8",
        summary: "Read-only data: string literals, const lookup tables, jump tables, floating-point constants.",
        details: [
          "Mapped Read-Only (R--) so bugs cannot overwrite string literals or vtables.",
          "Shared across all running processes of the same binary via copy-on-write."
        ]
      },
      {
        id: "data", label: ".data", short: ".data", fileOff: 0x3000, size: 0x00C0,
        vaddr: hexAddr(0x3000), perms: "RW-", color: "#fbbf24",
        summary: "Initialized global and static variables (e.g., int count = 42;).",
        details: [
          "Occupies real bytes inside the ELF file on disk.",
          "Mapped Readable + Writable (RW-), NOT Executable (NX)."
        ]
      },
      {
        id: "bss", label: ".bss", short: ".bss", fileOff: 0x30C0, size: 0x0400,
        vaddr: hexAddr(0x30C0), perms: "RW-", color: "#fb923c",
        summary: "Zero-initialized globals/statics (SHT_NOBITS). Uses 0 bytes on disk — kernel zero-fills pages at load.",
        details: [
          "Type SHT_NOBITS means p_filesz = 0, p_memsz = 0x400.",
          "Saves disk space for large static arrays like char buf[1048576];."
        ]
      },
      {
        id: "symtab", label: ".symtab", short: ".symtab", fileOff: 0x3100, size: 0x0300,
        vaddr: "— (not loaded)", perms: "---", color: "#c084fc",
        summary: "Static symbol table mapping function/variable names to addresses and sizes (removed by `strip`).",
        details: [
          "Used by gdb, objdump, nm, and static linkers.",
          "NOT mapped into virtual memory at runtime."
        ]
      },
      {
        id: "strtab", label: ".strtab", short: ".strtab", fileOff: 0x3400, size: 0x0140,
        vaddr: "— (not loaded)", perms: "---", color: "#a78bfa",
        summary: "Null-terminated ASCII strings referenced by byte offset from .symtab entries.",
        details: [
          "Separate from .shstrtab (which stores section names like '.text').",
          "Stripped in release builds unless debug info is preserved."
        ]
      },
      {
        id: "shdr", label: "Section Headers", short: "Shdr", fileOff: 0x3600, size: 0x0240,
        vaddr: "— (not loaded)", perms: "---", color: "#94a3b8",
        summary: "Array of 9 × 64-byte Elf64_Shdr descriptors (used by linkers, readelf -S, and disassemblers).",
        details: [
          "Optional for pure runtime execution; the Linux kernel only reads Program Headers.",
          "Entry 0 is always SHT_NULL (all zeros)."
        ]
      }
    ];

    const headerFields = [
      { field: "e_ident[0..3]", offset: "0x00", size: 4, raw: "7F 45 4C 46", value: "\\x7fELF", desc: "ELF Magic Signature" },
      { field: "e_ident[EI_CLASS]", offset: "0x04", size: 1, raw: "02", value: "ELFCLASS64", desc: "64-bit binary format" },
      { field: "e_ident[EI_DATA]", offset: "0x05", size: 1, raw: "01", value: "ELFDATA2LSB", desc: "2's complement, Little-Endian" },
      { field: "e_ident[EI_VERSION]", offset: "0x06", size: 1, raw: "01", value: "EV_CURRENT (1)", desc: "Current ELF version" },
      { field: "e_ident[EI_OSABI]", offset: "0x07", size: 1, raw: "00", value: "ELFOSABI_NONE (SysV)", desc: "UNIX System V ABI" },
      { field: "e_type", offset: "0x10", size: 2, raw: isPie ? "03 00" : "02 00", value: isPie ? "ET_DYN (3 · PIE)" : "ET_EXEC (2 · Exec)", desc: isPie ? "Position-Independent Executable (ASLR friendly)" : "Fixed-address executable" },
      { field: "e_machine", offset: "0x12", size: 2, raw: "3E 00", value: "EM_X86_64 (62)", desc: "AMD x86-64 architecture" },
      { field: "e_version", offset: "0x14", size: 4, raw: "01 00 00 00", value: "1 (EV_CURRENT)", desc: "Object file version" },
      { field: "e_entry", offset: "0x18", size: 8, raw: isPie ? "00 10 00 00 00 00 00 00" : "00 10 40 00 00 00 00 00", value: hexAddr(0x1000), desc: "Virtual address of _start entry point" },
      { field: "e_phoff", offset: "0x20", size: 8, raw: "40 00 00 00 00 00 00 00", value: "0x40 (64)", desc: "File offset to Program Header Table" },
      { field: "e_shoff", offset: "0x28", size: 8, raw: "00 36 00 00 00 00 00 00", value: "0x3600 (13824)", desc: "File offset to Section Header Table" },
      { field: "e_flags", offset: "0x30", size: 4, raw: "00 00 00 00", value: "0x0", desc: "Processor-specific flags (unused on x86-64)" },
      { field: "e_ehsize", offset: "0x34", size: 2, raw: "40 00", value: "64 bytes", desc: "Size of this ELF64 header" },
      { field: "e_phentsize", offset: "0x36", size: 2, raw: "38 00", value: "56 bytes", desc: "Size of one Program Header entry" },
      { field: "e_phnum", offset: "0x38", size: 2, raw: "04 00", value: "4 entries", desc: "Number of Program Header entries" },
      { field: "e_shentsize", offset: "0x3A", size: 2, raw: "40 00", value: "64 bytes", desc: "Size of one Section Header entry" },
      { field: "e_shnum", offset: "0x3C", size: 2, raw: "09 00", value: "9 entries", desc: "Number of Section Header entries" },
      { field: "e_shstrndx", offset: "0x3E", size: 2, raw: "08 00", value: "8", desc: "Index of section-name string table" }
    ];

    const segments = [
      { type: "PT_LOAD (Headers)", vaddr: hexAddr(0x0000), filesz: "0x0120", memsz: "0x0120", r: true, w: false, x: false, flags: "R--", note: "ELF + Program Headers" },
      { type: "PT_LOAD (Code)", vaddr: hexAddr(0x1000), filesz: "0x0640", memsz: "0x0640", r: true, w: false, x: true, flags: "R-X", note: ".text (W^X enforced)" },
      { type: "PT_LOAD (RO Data)", vaddr: hexAddr(0x2000), filesz: "0x0180", memsz: "0x0180", r: true, w: false, x: false, flags: "R--", note: ".rodata constants/strings" },
      { type: "PT_LOAD (Data+BSS)", vaddr: hexAddr(0x3000), filesz: "0x00C0", memsz: "0x04C0", r: true, w: true, x: false, flags: "RW-", note: ".data + zeroed .bss (NX)" },
      { type: "PT_GNU_STACK", vaddr: "0x00000000", filesz: "0x0000", memsz: "0x0000", r: true, w: true, x: false, flags: "RW-", note: "Non-executable stack (NX/DEP)" },
      { type: "PT_GNU_RELRO", vaddr: hexAddr(0x2F00), filesz: "0x0100", memsz: "0x0100", r: true, w: false, x: false, flags: "R--", note: "Read-only after ld.so reloc" }
    ];

    return { mode: isPie ? "pie" : "exec", sections, headerFields, segments };
  }

  // ── 3. C Struct Alignment & Padding Optimizer (System V AMD64 ABI) ──────────

  const C_TYPES = {
    char:   { label: "char",    size: 1, align: 1, color: "#38bdf8" },
    short:  { label: "short",   size: 2, align: 2, color: "#34d399" },
    int:    { label: "int",     size: 4, align: 4, color: "#818cf8" },
    float:  { label: "float",   size: 4, align: 4, color: "#c084fc" },
    long:   { label: "long",    size: 8, align: 8, color: "#fb923c" },
    ptr:    { label: "void*",   size: 8, align: 8, color: "#fb7185" },
    double: { label: "double",  size: 8, align: 8, color: "#fbbf24" }
  };

  const STRUCT_PRESETS = {
    classic: [
      { name: "a", type: "char", count: 1 },
      { name: "b", type: "double", count: 1 },
      { name: "c", type: "char", count: 1 }
    ],
    node: [
      { name: "tag", type: "char", count: 1 },
      { name: "next", type: "ptr", count: 1 },
      { name: "id", type: "int", count: 1 },
      { name: "flags", type: "char", count: 1 },
      { name: "value", type: "double", count: 1 },
      { name: "kind", type: "short", count: 1 }
    ],
    header: [
      { name: "version", type: "char", count: 1 },
      { name: "length", type: "int", count: 1 },
      { name: "checksum", type: "short", count: 1 },
      { name: "timestamp", type: "long", count: 1 },
      { name: "status", type: "char", count: 1 }
    ]
  };

  function alignUp(offset, align) {
    if (align <= 1) return offset;
    const rem = offset % align;
    return rem === 0 ? offset : offset + (align - rem);
  }

  function computeStructLayout(fields) {
    const safeFields = Array.isArray(fields) ? fields : [];
    let cursor = 0;
    let maxAlign = 1;
    let dataBytes = 0;
    const placed = [];
    const slots = []; // per-byte slots for SVG visualization

    for (let i = 0; i < safeFields.length; i++) {
      const f = safeFields[i];
      const spec = C_TYPES[f.type] || C_TYPES.int;
      const count = Math.max(1, Math.min(16, Math.floor(Number(f.count) || 1)));
      const size = spec.size * count;
      const align = spec.align;
      if (align > maxAlign) maxAlign = align;

      const alignedOffset = alignUp(cursor, align);
      const padBefore = alignedOffset - cursor;

      for (let p = 0; p < padBefore; p++) {
        slots.push({ offset: cursor + p, kind: "pad", label: "PAD", fieldName: "(padding)", color: "#fbbf24" });
      }
      for (let b = 0; b < size; b++) {
        slots.push({ offset: alignedOffset + b, kind: "data", label: f.name, fieldName: f.name, type: f.type, byteIdx: b, size, color: spec.color });
      }

      placed.push({
        index: i,
        name: f.name || `f${i}`,
        type: f.type,
        typeLabel: count > 1 ? `${spec.label}[${count}]` : spec.label,
        count,
        align,
        size,
        padBefore,
        offset: alignedOffset,
        endOffset: alignedOffset + size,
        color: spec.color
      });

      dataBytes += size;
      cursor = alignedOffset + size;
    }

    const totalSize = safeFields.length === 0 ? 0 : alignUp(cursor, maxAlign);
    const tailPadding = totalSize - cursor;
    for (let p = 0; p < tailPadding; p++) {
      slots.push({ offset: cursor + p, kind: "tail", label: "TAIL", fieldName: "(tail padding)", color: "#fb923c" });
    }
    const paddingBytes = totalSize - dataBytes;
    const wastedPct = totalSize > 0 ? (paddingBytes / totalSize) * 100 : 0;

    return {
      fields: placed,
      slots,
      structAlign: safeFields.length === 0 ? 1 : maxAlign,
      dataBytes,
      paddingBytes,
      tailPadding,
      totalSize,
      wastedPct
    };
  }

  function optimizeStructFields(fields) {
    const safeFields = Array.isArray(fields) ? fields.slice() : [];
    return safeFields
      .map((f, idx) => ({ f, idx, spec: C_TYPES[f.type] || C_TYPES.int }))
      .sort((a, b) => {
        if (b.spec.align !== a.spec.align) return b.spec.align - a.spec.align;
        const sizeA = a.spec.size * (Math.max(1, Number(a.f.count) || 1));
        const sizeB = b.spec.size * (Math.max(1, Number(b.f.count) || 1));
        if (sizeB !== sizeA) return sizeB - sizeA;
        return a.idx - b.idx;
      })
      .map((item) => ({ name: item.f.name, type: item.f.type, count: item.f.count || 1 }));
  }

  // ── 4. Stack Frame & Calling Convention Visualizer ──────────────────────────

  function getStackSteps(abi) {
    if (abi === "cdecl") {
      return [
        {
          id: "setup", title: "1. Caller Pushes Args (R→L)",
          asm: "push 4          ; arg4\npush 3          ; arg3\npush 2          ; arg2\npush 1          ; arg1",
          desc: "In 32-bit x86 cdecl, ALL arguments are passed on the stack right-to-left. No integer register arguments!",
          regs: { EIP: "0x08049160", ESP: "0xFFFFD000", EBP: "0xFFFFD030", EAX: "0x00000000", ECX: "0x00000000", EDX: "0x00000000" },
          changed: ["ESP", "EIP"],
          frames: [
            { addr: "0xFFFFD010", label: "caller local", val: "0x0000000A", kind: "caller" },
            { addr: "0xFFFFD00C", label: "arg4 (d)", val: "4", kind: "arg" },
            { addr: "0xFFFFD008", label: "arg3 (c)", val: "3", kind: "arg" },
            { addr: "0xFFFFD004", label: "arg2 (b)", val: "2", kind: "arg" },
            { addr: "0xFFFFD000", label: "arg1 (a)", val: "1", kind: "arg", sp: true }
          ]
        },
        {
          id: "call", title: "2. CALL sum4",
          asm: "call sum4       ; pushes ret addr 0x08049175",
          desc: "CALL decrements ESP by 4, pushes the return address onto the stack, and jumps to sum4.",
          regs: { EIP: "0x08049120", ESP: "0xFFFFCFFC", EBP: "0xFFFFD030", EAX: "0x00000000", ECX: "0x00000000", EDX: "0x00000000" },
          changed: ["ESP", "EIP"],
          frames: [
            { addr: "0xFFFFD00C", label: "arg4 (d)", val: "4", kind: "arg" },
            { addr: "0xFFFFD008", label: "arg3 (c)", val: "3", kind: "arg" },
            { addr: "0xFFFFD004", label: "arg2 (b)", val: "2", kind: "arg" },
            { addr: "0xFFFFD000", label: "arg1 (a)", val: "1", kind: "arg" },
            { addr: "0xFFFFCFFC", label: "return addr", val: "0x08049175", kind: "ret", sp: true }
          ]
        },
        {
          id: "prologue", title: "3. Prologue",
          asm: "push ebp\nmov  ebp, esp\nsub  esp, 16    ; local vars",
          desc: "Saves caller's EBP, anchors EBP as the frame pointer ([ebp+8] = arg1), and allocates 16 bytes for locals.",
          regs: { EIP: "0x08049126", ESP: "0xFFFFCFE8", EBP: "0xFFFFCFF8", EAX: "0x00000000", ECX: "0x00000000", EDX: "0x00000000" },
          changed: ["ESP", "EBP", "EIP"],
          frames: [
            { addr: "0xFFFFD000", label: "arg1..arg4", val: "1, 2, 3, 4", kind: "arg" },
            { addr: "0xFFFFCFFC", label: "return addr", val: "0x08049175", kind: "ret" },
            { addr: "0xFFFFCFF8", label: "saved EBP", val: "0xFFFFD030", kind: "saved", bp: true },
            { addr: "0xFFFFCFF4", label: "local temp", val: "uninit", kind: "local" },
            { addr: "0xFFFFCFE8", label: "local pad", val: "uninit", kind: "local", sp: true }
          ]
        },
        {
          id: "locals", title: "4. Compute Locals",
          asm: "mov eax, [ebp+8]\nadd eax, [ebp+12]\nmov [ebp-4], eax",
          desc: "Positive offsets from EBP read arguments; negative offsets access local variables.",
          regs: { EIP: "0x08049132", ESP: "0xFFFFCFE8", EBP: "0xFFFFCFF8", EAX: "0x00000003", ECX: "0x00000000", EDX: "0x00000000" },
          changed: ["EAX", "EIP"],
          frames: [
            { addr: "0xFFFFD000", label: "arg1..arg4", val: "1, 2, 3, 4", kind: "arg" },
            { addr: "0xFFFFCFFC", label: "return addr", val: "0x08049175", kind: "ret" },
            { addr: "0xFFFFCFF8", label: "saved EBP", val: "0xFFFFD030", kind: "saved", bp: true },
            { addr: "0xFFFFCFF4", label: "local temp", val: "0x00000003", kind: "local" },
            { addr: "0xFFFFCFE8", label: "local pad", val: "0x00000000", kind: "local", sp: true }
          ]
        },
        {
          id: "nested", title: "5. Nested Call (helper)",
          asm: "push eax\ncall helper     ; pushes ret + new EBP",
          desc: "Nested call stacks a fresh frame below sum4's frame; EBP forms a linked list of frames for backtraces.",
          regs: { EIP: "0x080490A0", ESP: "0xFFFFCFDC", EBP: "0xFFFFCFDC", EAX: "0x0000000A", ECX: "0x00000000", EDX: "0x00000000" },
          changed: ["ESP", "EBP", "EAX", "EIP"],
          frames: [
            { addr: "0xFFFFCFFC", label: "sum4 ret addr", val: "0x08049175", kind: "ret" },
            { addr: "0xFFFFCFF8", label: "sum4 saved EBP", val: "0xFFFFD030", kind: "saved" },
            { addr: "0xFFFFCFE8", label: "sum4 locals", val: "temp=3", kind: "local" },
            { addr: "0xFFFFCFE4", label: "helper arg", val: "3", kind: "arg" },
            { addr: "0xFFFFCFE0", label: "helper ret addr", val: "0x0804913B", kind: "ret" },
            { addr: "0xFFFFCFDC", label: "helper saved EBP", val: "0xFFFFCFF8", kind: "saved", bp: true, sp: true }
          ]
        },
        {
          id: "epilogue", title: "6. Epilogue & Caller Cleanup",
          asm: "leave           ; mov esp,ebp; pop ebp\nret             ; pop eip\n; caller: add esp, 16",
          desc: "cdecl requires the CALLER to pop arguments (`add esp, 16`) — enabling variadic functions like printf()!",
          regs: { EIP: "0x08049178", ESP: "0xFFFFD010", EBP: "0xFFFFD030", EAX: "0x0000000A", ECX: "0x00000000", EDX: "0x00000000" },
          changed: ["ESP", "EBP", "EIP"],
          frames: [
            { addr: "0xFFFFD010", label: "caller local", val: "0x0000000A", kind: "caller", sp: true },
            { addr: "0xFFFFD000", label: "(reclaimed)", val: "args popped", kind: "freed" }
          ]
        }
      ];
    }

    // Default: System V AMD64 ABI
    return [
      {
        id: "setup", title: "1. Caller Loads Registers",
        asm: "mov edi, 1      ; arg1 → RDI\nmov esi, 2      ; arg2 → RSI\nmov edx, 3      ; arg3 → RDX\nmov ecx, 4      ; arg4 → RCX\nmov r8d, 5      ; arg5 → R8\nmov r9d, 6      ; arg6 → R9\npush 7          ; arg7 → stack",
        desc: "System V AMD64 passes the first 6 integer/pointer args in RDI, RSI, RDX, RCX, R8, R9. Only the 7th+ arg uses the stack!",
        regs: { RIP: "0x401190", RSP: "0x7FFFFFFFD000", RBP: "0x7FFFFFFFD040", RDI: "1", RSI: "2", RDX: "3", RCX: "4", R8: "5", R9: "6", RAX: "0" },
        changed: ["RDI", "RSI", "RDX", "RCX", "R8", "R9", "RSP"],
        frames: [
          { addr: "0x7FFFFFFFD010", label: "main() local", val: "0x0000002A", kind: "caller" },
          { addr: "0x7FFFFFFFD008", label: "align pad", val: "0x00000000", kind: "pad" },
          { addr: "0x7FFFFFFFD000", label: "arg7 (stack)", val: "7", kind: "arg", sp: true }
        ]
      },
      {
        id: "call", title: "2. CALL sum7",
        asm: "call sum7       ; pushes RIP=0x4011B0",
        desc: "CALL pushes the 8-byte return address. At function entry, RSP ≡ 8 (mod 16) — required before any SSE call!",
        regs: { RIP: "0x401120", RSP: "0x7FFFFFFFCFF8", RBP: "0x7FFFFFFFD040", RDI: "1", RSI: "2", RDX: "3", RCX: "4", R8: "5", R9: "6", RAX: "0" },
        changed: ["RIP", "RSP"],
        frames: [
          { addr: "0x7FFFFFFFD010", label: "main() local", val: "0x0000002A", kind: "caller" },
          { addr: "0x7FFFFFFFD000", label: "arg7 (stack)", val: "7", kind: "arg" },
          { addr: "0x7FFFFFFFCFF8", label: "return addr", val: "0x004011B0", kind: "ret", sp: true }
        ]
      },
      {
        id: "prologue", title: "3. Prologue",
        asm: "push rbp        ; save caller RBP\nmov  rbp, rsp   ; anchor frame ptr\nsub  rsp, 32    ; 16B-aligned locals",
        desc: "Pushing RBP restores 16-byte stack alignment (RSP ≡ 0 mod 16). Then `sub rsp, 32` reserves local stack space.",
        regs: { RIP: "0x401128", RSP: "0x7FFFFFFFCFD0", RBP: "0x7FFFFFFFCFF0", RDI: "1", RSI: "2", RDX: "3", RCX: "4", R8: "5", R9: "6", RAX: "0" },
        changed: ["RIP", "RSP", "RBP"],
        frames: [
          { addr: "0x7FFFFFFFD000", label: "arg7 (stack)", val: "7", kind: "arg" },
          { addr: "0x7FFFFFFFCFF8", label: "return addr", val: "0x004011B0", kind: "ret" },
          { addr: "0x7FFFFFFFCFF0", label: "saved RBP", val: "0x7FFFFFFFD040", kind: "saved", bp: true },
          { addr: "0x7FFFFFFFCFE8", label: "local int x", val: "uninit", kind: "local" },
          { addr: "0x7FFFFFFFCFE0", label: "saved RBX", val: "callee-saved", kind: "saved" },
          { addr: "0x7FFFFFFFCFD0", label: "buf[16]", val: "uninit", kind: "local", sp: true }
        ]
      },
      {
        id: "locals", title: "4. Local Variables",
        asm: "lea eax, [rdi+rsi]\nadd eax, edx\nmov [rbp-8], eax ; store partial sum",
        desc: "Locals live at negative offsets from RBP; stack args (arg7) live at [rbp+16] (skipping saved RBP + return addr).",
        regs: { RIP: "0x401134", RSP: "0x7FFFFFFFCFD0", RBP: "0x7FFFFFFFCFF0", RDI: "1", RSI: "2", RDX: "3", RCX: "4", R8: "5", R9: "6", RAX: "6" },
        changed: ["RIP", "RAX"],
        frames: [
          { addr: "0x7FFFFFFFD000", label: "arg7 ([rbp+16])", val: "7", kind: "arg" },
          { addr: "0x7FFFFFFFCFF8", label: "return addr", val: "0x004011B0", kind: "ret" },
          { addr: "0x7FFFFFFFCFF0", label: "saved RBP", val: "0x7FFFFFFFD040", kind: "saved", bp: true },
          { addr: "0x7FFFFFFFCFE8", label: "local int x", val: "6", kind: "local" },
          { addr: "0x7FFFFFFFCFE0", label: "saved RBX", val: "0x00000000", kind: "saved" },
          { addr: "0x7FFFFFFFCFD0", label: "buf[16]", val: "'Hi\\0...'", kind: "local", sp: true }
        ]
      },
      {
        id: "nested", title: "5. Nested Call (helper)",
        asm: "mov edi, [rbp-8]\ncall helper     ; note: RBX preserved!",
        desc: "Before calling helper(), caller-saved regs (RAX/RCX/RDX/RSI/RDI/R8-R11) may be clobbered. Callee-saved regs (RBX, RBP, R12-R15) MUST be preserved.",
        regs: { RIP: "0x4010A0", RSP: "0x7FFFFFFFCFC0", RBP: "0x7FFFFFFFCFC0", RDI: "6", RSI: "2", RDX: "3", RCX: "4", R8: "5", R9: "6", RAX: "28" },
        changed: ["RIP", "RSP", "RBP", "RDI", "RAX"],
        frames: [
          { addr: "0x7FFFFFFFCFF8", label: "sum7 ret addr", val: "0x004011B0", kind: "ret" },
          { addr: "0x7FFFFFFFCFF0", label: "sum7 saved RBP", val: "0x7FFFFFFFD040", kind: "saved" },
          { addr: "0x7FFFFFFFCFE8", label: "sum7 locals", val: "x=6", kind: "local" },
          { addr: "0x7FFFFFFFCFC8", label: "helper ret addr", val: "0x0040113E", kind: "ret" },
          { addr: "0x7FFFFFFFCFC0", label: "helper saved RBP", val: "0x7FFFFFFFCFF0", kind: "saved", bp: true, sp: true }
        ]
      },
      {
        id: "epilogue", title: "6. Epilogue (leave; ret)",
        asm: "leave           ; mov rsp,rbp; pop rbp\nret             ; pop rip (→ 0x4011B0)",
        desc: "`leave` collapses locals and restores caller RBP; `ret` pops the return address into RIP. Return value sits in RAX (28).",
        regs: { RIP: "0x4011B0", RSP: "0x7FFFFFFFD000", RBP: "0x7FFFFFFFD040", RDI: "6", RSI: "2", RDX: "3", RCX: "4", R8: "5", R9: "6", RAX: "28" },
        changed: ["RIP", "RSP", "RBP"],
        frames: [
          { addr: "0x7FFFFFFFD010", label: "main() local", val: "0x0000002A", kind: "caller", sp: true },
          { addr: "0x7FFFFFFFCFD0", label: "(reclaimed)", val: "frame popped", kind: "freed" }
        ]
      }
    ];
  }

  // ── 5. Buffer Overflow & Memory Mitigations Lab (Defensive) ─────────────────

  function simulateOverflow(opts) {
    const rawLen = Math.max(0, Math.min(40, Math.floor(Number(opts.inputLen) || 0)));
    const canaryEnabled = Boolean(opts.canary);
    const nxEnabled = Boolean(opts.nx);
    const aslrEnabled = Boolean(opts.aslr);
    const safeStrncpy = Boolean(opts.safeStrncpy);
    const aslrSeed = Number.isFinite(opts.aslrSeed) ? opts.aslrSeed : 0;

    // Memory layout (low → high addresses):
    // [0..7]   buf[8]        (8B)
    // [8..11]  local_flag    (4B)  initially 0x00000000
    // [12..19] stack_canary  (8B)  if enabled: 00 4F A9 1C 7E 2B D0 88
    // [20..27] saved_rbp     (8B)
    // [28..35] return_addr   (8B)
    const effectiveLen = safeStrncpy ? Math.min(rawLen, 7) : rawLen;
    const writeBytes = safeStrncpy ? effectiveLen + 1 : effectiveLen; // includes null terminator

    const bufHit = writeBytes > 0;
    const flagCorrupted = effectiveLen > 8;
    const canaryCorrupted = canaryEnabled && effectiveLen > 12;
    const rbpCorrupted = effectiveLen > (canaryEnabled ? 20 : 12);
    const retCorrupted = effectiveLen > (canaryEnabled ? 28 : 20);

    // Build slot status
    const regions = [
      { id: "buf", label: "buf[8]", size: 8, start: 0, bytesWritten: Math.min(8, writeBytes), corrupted: false },
      { id: "flag", label: "local_flag (4B)", size: 4, start: 8, bytesWritten: Math.max(0, Math.min(4, effectiveLen - 8)), corrupted: flagCorrupted }
    ];
    let cur = 12;
    if (canaryEnabled) {
      regions.push({ id: "canary", label: "stack canary (8B)", size: 8, start: cur, bytesWritten: Math.max(0, Math.min(8, effectiveLen - cur)), corrupted: canaryCorrupted });
      cur += 8;
    }
    regions.push({ id: "rbp", label: "saved RBP (8B)", size: 8, start: cur, bytesWritten: Math.max(0, Math.min(8, effectiveLen - cur)), corrupted: rbpCorrupted });
    cur += 8;
    regions.push({ id: "ret", label: "return addr (8B)", size: 8, start: cur, bytesWritten: Math.max(0, Math.min(8, effectiveLen - cur)), corrupted: retCorrupted });

    let status = "SAFE";
    let statusClass = "ok";
    let message = safeStrncpy && rawLen >= 8
      ? `Safe strncpy() truncated ${rawLen} bytes to 7 bytes + '\\0'. Adjacent stack fields untouched.`
      : `Input (${effectiveLen} bytes) fits inside buf[8]. No memory corruption occurred.`;

    if (canaryCorrupted) {
      status = "CANARY_ABORT";
      statusClass = "warn";
      message = "*** stack smashing detected ***: terminated (SIGABRT). The canary check before `ret` caught the overflow and aborted before jumping to any corrupted return address!";
    } else if (retCorrupted) {
      status = "RET_CORRUPTED";
      statusClass = "err";
      message = nxEnabled
        ? "Return address overwritten! NX/DEP prevents executing code placed on the stack (SIGSEGV on stack jump), though control-flow integrity is still broken without a canary."
        : "CRITICAL: Return address overwritten AND NX/DEP is OFF — the stack is writable & executable (W+X), allowing arbitrary code execution!";
    } else if (rbpCorrupted) {
      status = "RBP_CORRUPTED";
      statusClass = "err";
      message = "Saved frame pointer (RBP) corrupted! Returning to caller will misalign the caller's stack frame and crash (SIGSEGV).";
    } else if (flagCorrupted) {
      status = "FLAG_CORRUPTED";
      statusClass = "warn";
      message = "Adjacent local variable `local_flag` overwritten (e.g., flipped from 0 to non-zero). Logic bypass possible even without crashing!";
    }

    const baseOffset = aslrEnabled ? ((aslrSeed * 0x13370 + 0x2A400) & 0xFFFF0) : 0;
    const stackAddr = "0x7FFF" + ((0xE0000000 - baseOffset) >>> 0).toString(16).toUpperCase().padStart(8, "0");
    const libcAddr = aslrEnabled ? "0x7F" + ((0x2000000000 + baseOffset * 16) >>> 0).toString(16).toUpperCase().slice(0, 8) : "0x7FFFF7D9A000";

    return {
      rawLen,
      effectiveLen,
      canaryEnabled,
      nxEnabled,
      aslrEnabled,
      safeStrncpy,
      bufHit,
      flagCorrupted,
      canaryCorrupted,
      rbpCorrupted,
      retCorrupted,
      canaryTriggered: canaryCorrupted,
      status,
      statusClass,
      message,
      regions,
      stackAddr,
      libcAddr
    };
  }

  // ── 6. x86-64 Bitwise, Shifts, Masks & Decompiler Puzzles ───────────────────

  function parseBigIntInput(str) {
    const s = String(str || "0").trim().replace(/[_\s]/g, "");
    if (!s) return 0n;
    try {
      if (/^-?0x[0-9a-f]+$/i.test(s)) return BigInt(s);
      if (/^-?0b[01]+$/i.test(s)) return BigInt(s);
      if (/^-?[0-9]+$/.test(s)) return BigInt(s);
    } catch (_) { /* fall through */ }
    return 0n;
  }

  function computeBitwise(op, aInput, bInput, shiftInput, width) {
    const w = width === 64 ? 64 : 32;
    const mask = (1n << BigInt(w)) - 1n;
    const signBit = 1n << BigInt(w - 1);
    const a = (typeof aInput === "bigint" ? aInput : parseBigIntInput(aInput)) & mask;
    const b = (typeof bInput === "bigint" ? bInput : parseBigIntInput(bInput)) & mask;
    const sh = Math.max(0, Math.min(w - 1, Number(shiftInput) || 0));
    const shB = BigInt(sh);

    const toSigned = (x) => (x & signBit) ? x - (1n << BigInt(w)) : x;

    let res = 0n;
    let formula = "";
    switch (String(op).toUpperCase()) {
      case "AND": res = a & b; formula = "A & B"; break;
      case "OR":  res = a | b; formula = "A | B"; break;
      case "XOR": res = a ^ b; formula = "A ^ B"; break;
      case "NOT": res = (~a) & mask; formula = "~A"; break;
      case "SHL": res = (a << shB) & mask; formula = `A << ${sh}`; break;
      case "SHR": res = a >> shB; formula = `(uint${w})A >> ${sh} (logical)`; break;
      case "SAR": {
        const sVal = toSigned(a);
        res = (sVal >> shB) & mask;
        formula = `(int${w})A >> ${sh} (arithmetic)`;
        break;
      }
      case "ROL": res = sh === 0 ? a : ((a << shB) | (a >> BigInt(w - sh))) & mask; formula = `ROL(A, ${sh})`; break;
      case "ROR": res = sh === 0 ? a : ((a >> shB) | (a << BigInt(w - sh))) & mask; formula = `ROR(A, ${sh})`; break;
      default:    res = a & b; formula = "A & B"; break;
    }

    // Popcount, CLZ, CTZ
    let pop = 0;
    let tmp = res;
    while (tmp > 0n) { pop += Number(tmp & 1n); tmp >>= 1n; }
    let clz = 0;
    for (let i = w - 1; i >= 0; i--) { if ((res >> BigInt(i)) & 1n) break; clz++; }
    let ctz = 0;
    for (let i = 0; i < w; i++) { if ((res >> BigInt(i)) & 1n) break; ctz++; }

    return {
      width: w,
      op: String(op).toUpperCase(),
      formula,
      aHex: "0x" + a.toString(16).toUpperCase().padStart(w / 4, "0"),
      bHex: "0x" + b.toString(16).toUpperCase().padStart(w / 4, "0"),
      resHex: "0x" + res.toString(16).toUpperCase().padStart(w / 4, "0"),
      resBin: res.toString(2).padStart(w, "0"),
      aBin: a.toString(2).padStart(w, "0"),
      resUnsigned: res.toString(10),
      resSigned: toSigned(res).toString(10),
      resBig: res,
      popcount: pop,
      clz,
      ctz,
      isPowerOf2: res > 0n && (res & (res - 1n)) === 0n
    };
  }

  const DECOMPILER_PUZZLES = [
    {
      id: "lea5",
      level: "Beginner",
      title: "Strength Reduction with LEA",
      asm: "func:\n  lea rax, [rdi + rdi*4]\n  ret",
      options: [
        { id: "a", code: "return x + 4;" },
        { id: "b", code: "return x * 5;" },
        { id: "c", code: "return x * 4 + 1;" },
        { id: "d", code: "return *(int*)(x + 4);" }
      ],
      answer: "b",
      explanation: "LEA (Load Effective Address) computes the address expression without touching memory. [rdi + rdi*4] evaluates to rdi + 4·rdi = 5·rdi. Compilers use LEA instead of IMUL because it executes in 1 cycle with lower latency."
    },
    {
      id: "zero",
      level: "Beginner",
      title: "Idiomatic Zeroing",
      asm: "func:\n  xor eax, eax\n  ret",
      options: [
        { id: "a", code: "return -1;" },
        { id: "b", code: "return x ^ x; // undefined" },
        { id: "c", code: "return 0;" },
        { id: "d", code: "return !eax;" }
      ],
      answer: "c",
      explanation: "Any value XORed with itself is 0. On x86-64, writing a 32-bit register (`eax`) also zero-extends the upper 32 bits of `rax`! It takes only 2 bytes (`31 C0`) vs 5 bytes for `mov eax, 0`, and breaks false CPU dependency chains."
    },
    {
      id: "iszero",
      level: "Intermediate",
      title: "Branchless Predicate",
      asm: "func:\n  xor  eax, eax\n  test edi, edi\n  sete al\n  ret",
      options: [
        { id: "a", code: "return x == 0;" },
        { id: "b", code: "return x > 0;" },
        { id: "c", code: "return (x & 1) == 0;" },
        { id: "d", code: "return x != 0;" }
      ],
      answer: "a",
      explanation: "`xor eax, eax` clears all 64 bits. `test edi, edi` computes `edi & edi` and sets ZF=1 iff `edi == 0`. `sete al` writes 1 into the low byte if ZF=1 (0 otherwise). No jump or branch misprediction!"
    },
    {
      id: "pow2",
      level: "Expert",
      title: "Bit-Hack Check",
      asm: "func:\n  mov  eax, edi\n  dec  eax\n  test edi, eax\n  sete al\n  test edi, edi\n  setne dl\n  and  al, dl\n  movzx eax, al\n  ret",
      options: [
        { id: "a", code: "return (x % 2) == 0 && x != 0;" },
        { id: "b", code: "return x != 0 && (x & (x - 1)) == 0;" },
        { id: "c", code: "return x > 1;" },
        { id: "d", code: "return (x & 1) == 1;" }
      ],
      answer: "b",
      explanation: "Subtracting 1 flips the lowest set bit to 0 and all lower bits to 1. So `x & (x - 1)` clears the lowest set bit — yielding 0 iff `x` has at most one bit set. Checking `x != 0` excludes zero, making this the classic branchless isPowerOf2(uint32_t x)!"
    }
  ];

  // ── 7. Integer Overflow, UAF & Format String Simulators ─────────────────────

  function simulateIntOverflow(type, op, aNum, bNum) {
    const specs = {
      uint8:  { bits: 8,  signed: false, min: 0n,           max: 255n },
      int8:   { bits: 8,  signed: true,  min: -128n,        max: 127n },
      uint16: { bits: 16, signed: false, min: 0n,           max: 65535n },
      int16:  { bits: 16, signed: true,  min: -32768n,      max: 32767n },
      uint32: { bits: 32, signed: false, min: 0n,           max: 4294967295n },
      int32:  { bits: 32, signed: true,  min: -2147483648n, max: 2147483647n }
    };
    const spec = specs[type] || specs.uint8;
    const mod = 1n << BigInt(spec.bits);
    const mask = mod - 1n;
    const signBit = 1n << BigInt(spec.bits - 1);

    const wrap = (v) => {
      const u = v & mask;
      if (spec.signed && (u & signBit)) return u - mod;
      return u;
    };

    const a = wrap(parseBigIntInput(aNum));
    const b = wrap(parseBigIntInput(bNum));

    let exact = 0n;
    if (op === "-") exact = a - b;
    else if (op === "*") exact = a * b;
    else exact = a + b;

    const wrapped = wrap(exact);
    const overflowed = exact !== wrapped;
    const uBits = (wrapped & mask);

    return {
      type,
      op,
      bits: spec.bits,
      signed: spec.signed,
      min: spec.min.toString(),
      max: spec.max.toString(),
      a: a.toString(),
      b: b.toString(),
      exact: exact.toString(),
      wrapped: wrapped.toString(),
      wrappedNum: Number(wrapped),
      overflowed,
      hex: "0x" + uBits.toString(16).toUpperCase().padStart(spec.bits / 4, "0"),
      bin: uBits.toString(2).padStart(spec.bits, "0"),
      flagLabel: overflowed ? (spec.signed ? "OF=1 (Signed Overflow)" : "CF=1 (Unsigned Wrap)") : "No Overflow"
    };
  }

  function getUafSteps(mitigated) {
    return [
      {
        step: 1, title: "1. Allocate User Object", code: "User *p = malloc(32);\np->role = \"USER\";",
        chunkState: "allocated_a", dangling: false, status: "ok",
        desc: "Heap allocator hands back chunk 0x5555555592A0. Pointer `p` owns it cleanly."
      },
      {
        step: 2, title: "2. Normal Use", code: "check_access(p); // → USER",
        chunkState: "allocated_a", dangling: false, status: "ok",
        desc: "Reading `p->role` safely returns \"USER\"."
      },
      {
        step: 3, title: mitigated ? "3. Free + Null Pointer" : "3. Free (Dangling Pointer!)",
        code: mitigated ? "free(p);\np = NULL; // Safe fix!" : "free(p);\n// BUG: p still holds 0x5555555592A0",
        chunkState: mitigated ? "quarantined" : "freed", dangling: !mitigated, status: mitigated ? "ok" : "warn",
        desc: mitigated
          ? "Chunk is returned to freelist / ASan quarantine AND `p` is set to NULL so it cannot dangle."
          : "Allocator puts chunk 0x5555555592A0 onto the tcache freelist, but `p` STILL points to it!"
      },
      {
        step: 4, title: "4. New Allocation Reuses Chunk", code: "Session *s = malloc(32);\ns->role = \"ADMIN\";",
        chunkState: mitigated ? "allocated_b_safe" : "reused_b", dangling: !mitigated, status: mitigated ? "ok" : "warn",
        desc: mitigated
          ? "New object `s` gets a safe fresh chunk (or ASan keeps old chunk quarantined). `p` is NULL."
          : "Because `s` requests the same 32-byte size, glibc tcache hands back the EXACT SAME address 0x5555555592A0!"
      },
      {
        step: 5, title: mitigated ? "5. Safe Dereference Prevented" : "5. Use-After-Free Triggered!",
        code: mitigated ? "if (p != NULL) check_access(p); // skipped" : "check_access(p); // reads s->role = ADMIN!",
        chunkState: mitigated ? "allocated_b_safe" : "uaf_hit", dangling: !mitigated, status: mitigated ? "ok" : "err",
        desc: mitigated
          ? "Bug prevented! The NULL check (and/or AddressSanitizer heap-use-after-free trap) stops stale memory access."
          : "TYPE CONFUSION / UAF: `p` now silently reads `s`'s data (\"ADMIN\")! Always nullify freed pointers or use memory-safe languages."
      }
    ];
  }

  function simulateFormatString(userInput, safeMode) {
    const input = String(userInput || "");
    const mockStack = [
      { slot: "arg1 (RSI)", val: "0x7FFFFFFFD410", desc: "stack pointer" },
      { slot: "arg2 (RDX)", val: "0x00000000002A", desc: "local int (42)" },
      { slot: "arg3 (RCX)", val: "0xDEADBEEFCAFE", desc: "secret token" },
      { slot: "arg4 (R8)",  val: "0x004011960000", desc: "return addr" },
      { slot: "arg5 (R9)",  val: "0x000000000000", desc: "saved flag" }
    ];
    if (safeMode) {
      return {
        safe: true,
        output: input,
        leaked: [],
        risk: "NONE",
        riskClass: "ok",
        code: 'printf("%s", user_input);'
      };
    }
    const specRegex = /%(?:[0-9]+\$)?([pxsdnu])/gi;
    let match;
    let idx = 0;
    const leaked = [];
    let hasWrite = false;
    let out = input.replace(specRegex, (full, spec) => {
      const s = spec.toLowerCase();
      const item = mockStack[idx % mockStack.length];
      idx++;
      if (s === "n") {
        hasWrite = true;
        leaked.push({ spec: full, value: "[MEMORY WRITE BLOCKED IN SIM]" });
        return "[WRITE!]";
      }
      if (s === "s") {
        leaked.push({ spec: full, value: "DEREF(" + item.val + ") → risk of SIGSEGV / leak" });
        return "<str@" + item.val + ">";
      }
      if (s === "p") {
        leaked.push({ spec: full, value: item.val + " (" + item.desc + ")" });
        return item.val;
      }
      if (s === "x") {
        const shortVal = item.val.slice(2).replace(/^0+/, "") || "0";
        leaked.push({ spec: full, value: shortVal + " (" + item.desc + ")" });
        return shortVal;
      }
      const dVal = parseInt(item.val.slice(-8), 16) || 0;
      leaked.push({ spec: full, value: String(dVal) + " (" + item.desc + ")" });
      return String(dVal);
    });
    void match;
    return {
      safe: false,
      output: out,
      leaked,
      risk: hasWrite ? "CRITICAL (%n arbitrary write)" : leaked.length > 0 ? "HIGH (stack memory leak)" : "LOW (no format specifiers in input)",
      riskClass: hasWrite || leaked.length > 0 ? "err" : "ok",
      code: "printf(user_input); // UNSAFE!"
    };
  }

  // ── 8. Dynamic Linking: PLT, GOT & RELRO Tracer ─────────────────────────────

  function getPltGotSteps(relro, warmCall) {
    const mode = relro || "partial"; // "none" | "partial" | "full"
    const isFull = mode === "full";
    const gotPerm = isFull ? "R--" : (mode === "partial" ? "R--" : "RW-");
    const gotPltPerm = isFull ? "R--" : "RW-";

    if (isFull) {
      return [
        {
          id: "startup", activeNode: "ldso", title: "1. Startup Eager Binding (BIND_NOW)",
          desc: "Before main() runs, ld.so resolves EVERY symbol (including puts) and writes libc addresses into GOT.",
          detail: "With Full RELRO (`-Wl,-z,relro,-z,now`), the linker then calls mprotect() to flip ALL of .got and .got.plt to R-- (read-only)!",
          gotVal: "0x7FFFF7E1B420 (libc puts)", gotPerm, gotPltPerm
        },
        {
          id: "main", activeNode: "main", title: "2. main(): call puts@plt",
          desc: "main() calls the fixed PLT stub for puts because libc's runtime address is randomized by ASLR.",
          detail: "PLT lives in .text (R-X) and never changes.",
          gotVal: "0x7FFFF7E1B420 (libc puts)", gotPerm, gotPltPerm
        },
        {
          id: "plt", activeNode: "plt", title: "3. puts@plt: jmp [GOT]",
          desc: "The PLT stub performs one indirect jump reading the read-only GOT entry.",
          detail: "Attackers cannot overwrite GOT[puts] because its memory page is R-- (write → SIGSEGV).",
          gotVal: "0x7FFFF7E1B420 (libc puts)", gotPerm, gotPltPerm
        },
        {
          id: "libc", activeNode: "libc", title: "4. libc.so: puts() Executes",
          desc: "Control lands directly inside libc's puts(). Zero resolver overhead during runtime calls!",
          detail: "Trade-off: slightly slower process startup when a binary imports thousands of symbols.",
          gotVal: "0x7FFFF7E1B420 (libc puts)", gotPerm, gotPltPerm
        }
      ];
    }

    if (warmCall) {
      return [
        {
          id: "main", activeNode: "main", title: "1. main(): call puts@plt (2nd call)",
          desc: "main() calls puts@plt again, just like the first call.",
          detail: "Code in .text stays identical on every call.",
          gotVal: "0x7FFFF7E1B420 (resolved!)", gotPerm, gotPltPerm
        },
        {
          id: "plt", activeNode: "plt", title: "2. puts@plt: jmp [GOT]",
          desc: "The stub reads GOT[puts], which now holds the real libc address instead of the resolver stub!",
          detail: "Only 1 extra indirect jump compared to a direct call.",
          gotVal: "0x7FFFF7E1B420 (resolved!)", gotPerm, gotPltPerm
        },
        {
          id: "got", activeNode: "got", title: "3. GOT[puts] → Direct to libc",
          desc: "ld.so is completely bypassed! Fast path active for the rest of the process lifetime.",
          detail: `Security note: .got.plt is still ${gotPltPerm} under ${mode === "none" ? "No RELRO" : "Partial RELRO"}.`,
          gotVal: "0x7FFFF7E1B420 (resolved!)", gotPerm, gotPltPerm
        },
        {
          id: "libc", activeNode: "libc", title: "4. libc.so: puts() Executes",
          desc: "puts() prints the string and returns directly to main().",
          detail: "All future calls take this fast path.",
          gotVal: "0x7FFFF7E1B420 (resolved!)", gotPerm, gotPltPerm
        }
      ];
    }

    return [
      {
        id: "main", activeNode: "main", title: "1. main(): call puts@plt (1st call)",
        desc: "main() jumps into the PLT trampoline for puts.",
        detail: "At startup, GOT[puts] has NOT been resolved yet (Lazy Binding).",
        gotVal: "0x00401036 (→ PLT resolver)", gotPerm, gotPltPerm
      },
      {
        id: "plt", activeNode: "plt", title: "2. puts@plt: jmp [GOT[puts]]",
        desc: "PLT stub reads GOT[puts] — initially pointing right back to the next instruction inside puts@plt!",
        detail: "It pushes relocation index (0) and jumps to PLT[0].",
        gotVal: "0x00401036 (→ PLT resolver)", gotPerm, gotPltPerm
      },
      {
        id: "got", activeNode: "got", title: "3. GOT[puts] Bounce → PLT[0]",
        desc: "Because GOT[puts] isn't resolved yet, execution enters the dynamic linker stub at PLT[0].",
        detail: "PLT[0] pushes link_map and invokes _dl_runtime_resolve in ld.so.",
        gotVal: "0x00401036 (unresolved)", gotPerm, gotPltPerm
      },
      {
        id: "ldso", activeNode: "ldso", title: "4. ld.so Resolves Symbol & Patches GOT",
        desc: "Dynamic linker looks up 'puts' in libc.so symbol tables and WRITES the real address into GOT[puts].",
        detail: `This requires .got.plt to be writable (${gotPltPerm}) — why Partial RELRO cannot protect .got.plt!`,
        gotVal: "0x7FFFF7E1B420 (PATCHED!)", gotPerm, gotPltPerm
      },
      {
        id: "libc", activeNode: "libc", title: "5. libc.so: puts() Executes",
        desc: "ld.so forwards execution to puts(). Every subsequent call skips ld.so completely!",
        detail: "Switch to '2nd Call (Warm)' or 'Full RELRO' to compare.",
        gotVal: "0x7FFFF7E1B420 (cached)", gotPerm, gotPltPerm
      }
    ];
  }

  root.BinaryEngines = {
    HEX_PRESETS,
    parseHexBytes,
    toHex,
    formatAsciiChar,
    decodeAtOffset,
    detectMagic,
    getElfModel,
    C_TYPES,
    STRUCT_PRESETS,
    alignUp,
    computeStructLayout,
    optimizeStructFields,
    getStackSteps,
    simulateOverflow,
    computeBitwise,
    DECOMPILER_PUZZLES,
    simulateIntOverflow,
    getUafSteps,
    simulateFormatString,
    getPltGotSteps
  };
})(typeof window !== "undefined" ? window : globalThis);
