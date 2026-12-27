/* ============================================================================
   Reverse Engineering & Binary Studio — 18-Lesson Beginner-to-Expert Academy
   NO leading numbers in titles. NO quizzes. Defensively educational & accurate.
   ============================================================================ */
window.BINARY_TUTORIAL = [
  {
    id: 1,
    level: "Beginner",
    title: "Bits, Bytes, Hex & Two's Complement",
    lab: "hex",
    summary: "Why engineers read hexadecimal instead of raw binary, and how signed integers store negatives.",
    html: `
      <h3>Bits, Bytes, Hex &amp; Two's Complement</h3>
      <p>Every program, image, and network packet is ultimately a flat array of <strong>bytes</strong> (8 bits each, values <code>0x00</code>–<code>0xFF</code>). Hexadecimal (base 16) maps <strong>exact 4-bit nibbles</strong> to a single character (<code>0–9, A–F</code>), so every byte is always two hex digits.</p>
      <pre>Binary:  1101 1110  1010 1101  1011 1110  1110 1111
Hex:       D    E     A    D     B    E     E    F   → 0xDEADBEEF</pre>
      <h4>Unsigned vs Signed (Two's Complement)</h4>
      <p>The exact same 8 bits <code>0xFF</code> (<code>11111111₂</code>) mean <strong>255</strong> when interpreted as <code>uint8_t</code>, or <strong>-1</strong> when interpreted as <code>int8_t</code>! To negate any value in two's complement: invert all bits and add 1 (<code>~x + 1</code>).</p>
      <div class="callout"><strong>Key Insight:</strong> Memory has <em>no inherent types</em>. The CPU only knows how to interpret bytes based on the instruction executed (signed vs unsigned compare, float vs int add).</div>`
  },
  {
    id: 2,
    level: "Beginner",
    title: "Little-Endian vs Big-Endian Byte Order",
    lab: "hex",
    summary: "Why 0x04030201 is stored backwards on x86-64 CPUs and forwards in network packets.",
    html: `
      <h3>Little-Endian vs Big-Endian</h3>
      <p>Multi-byte integers must pick an order in memory:</p>
      <ul>
        <li><strong>Little-Endian (LE):</strong> Least-significant byte at the <em>lowest</em> address. Used by <strong>x86-64</strong>, ARM64 (default), RISC-V, WASM.</li>
        <li><strong>Big-Endian (BE):</strong> Most-significant byte at the <em>lowest</em> address. Used by <strong>TCP/IP network byte order</strong>, PNG headers, Java classfiles.</li>
      </ul>
      <pre>Value: 0x04030201
Little-Endian: [01] [02] [03] [04]   (offset +0 to +3)
Big-Endian:    [04] [03] [02] [01]   (offset +0 to +3)</pre>
      <p>Open the <strong>Hex Dump &amp; Inspector</strong> lab and click any offset in the <em>IEEE 754 Floats &amp; Endian Test</em> preset to compare both decodings side-by-side.</p>`
  },
  {
    id: 3,
    level: "Beginner",
    title: "File Magic Signatures & Hex Dumps",
    lab: "hex",
    summary: "Why file extensions lie and how `file` identifies ELF, PE, PNG, PDF, ZIP, SQLite & WASM.",
    html: `
      <h3>File Magic Signatures</h3>
      <p>Operating systems and forensic tools do not trust file extensions — renaming <code>malware.exe</code> to <code>notes.txt</code> changes nothing inside the file. Instead, parsers inspect the <strong>magic bytes</strong> at offset <code>0x00</code>:</p>
      <ul>
        <li><strong>ELF:</strong> <code>7F 45 4C 46</code> (<code>\\x7fELF</code>)</li>
        <li><strong>PE/MZ:</strong> <code>4D 5A</code> (<code>MZ</code>)</li>
        <li><strong>PNG:</strong> <code>89 50 4E 47 0D 0A 1A 0A</code> (designed to detect line-ending corruption!)</li>
        <li><strong>WASM:</strong> <code>00 61 73 6D</code> (<code>\\0asm</code>)</li>
        <li><strong>ZIP/JAR/DOCX:</strong> <code>50 4B 03 04</code> (<code>PK\\x03\\x04</code>)</li>
      </ul>
      <div class="callout warn"><strong>Security Note:</strong> Always validate uploaded file formats using magic bytes AND strict server-side parsers — never rely on client extensions or MIME headers alone.</div>`
  },
  {
    id: 4,
    level: "Beginner",
    title: "ASCII, C Strings & IEEE 754 Floats",
    lab: "hex",
    summary: "Null-terminated strings, non-printable control bytes, and why 1.0f is 0x3F800000.",
    html: `
      <h3>ASCII, C Strings &amp; IEEE 754</h3>
      <p>Printable ASCII spans <code>0x20</code> (space) to <code>0x7E</code> (<code>~</code>). In C, strings have no length field — functions like <code>strlen()</code> keep scanning until they hit a <strong>null byte (<code>0x00</code>)</strong>. Forgetting that terminator leads straight to out-of-bounds reads.</p>
      <h4>IEEE 754 Single-Precision Float (32-bit)</h4>
      <pre>[1-bit sign] [8-bit exponent (bias 127)] [23-bit mantissa]
1.0f  = 0 01111111 00000000000000000000000 = 0x3F800000
-42.5f = 0xC22A0000 (LE bytes: 00 00 2A C2)</pre>
      <p>Try decoding <code>DB 0F 49 40</code> in the Hex Inspector lab to see <strong>3.1415927</strong> pop right out in Little-Endian <code>float32</code>!</p>`
  },
  {
    id: 5,
    level: "Beginner",
    title: "From C Source to ELF64 Binary",
    lab: "elf",
    summary: "Preprocessing, compiling, assembling, and linking — how text becomes executable sections.",
    html: `
      <h3>The Compilation Pipeline</h3>
      <p>Running <code>gcc main.c -o app</code> executes four distinct stages:</p>
      <ol>
        <li><strong>Preprocessor (<code>cpp</code>):</strong> Expands <code>#include</code> and <code>#define</code> macros.</li>
        <li><strong>Compiler (<code>cc1</code>):</strong> Parses C, optimizes IR, emits x86-64 assembly (<code>.s</code>).</li>
        <li><strong>Assembler (<code>as</code>):</strong> Encodes instructions into a relocatable ELF object (<code>.o</code>).</li>
        <li><strong>Linker (<code>ld</code>):</strong> Resolves symbols across objects &amp; libs, assigns virtual addresses, writes the final ELF64 executable.</li>
      </ol>
      <p>Note that <strong><code>_start</code></strong> (in crt1.o), not <code>main()</code>, is the true entry point stored in <code>e_entry</code>. <code>_start</code> initializes glibc and then calls <code>main(argc, argv, envp)</code>.</p>`
  },
  {
    id: 6,
    level: "Beginner",
    title: "ELF64 Header & Sections vs Segments",
    lab: "elf",
    summary: "Why ELF files have two views: Program Headers for the OS kernel and Section Headers for linkers.",
    html: `
      <h3>Two Views of an ELF Binary</h3>
      <p>Every ELF executable serves two masters:</p>
      <ul>
        <li><strong>Program Headers (Segments — Execution View):</strong> Read by the Linux kernel's <code>execve()</code> loader. Groups sections with identical permissions into page-aligned <code>PT_LOAD</code> segments.</li>
        <li><strong>Section Headers (Linking View):</strong> Used by compilers, linkers, <code>gdb</code>, and <code>objdump</code>. Sections like <code>.symtab</code> and <code>.strtab</code> are not even mapped into RAM at runtime!</li>
      </ul>
      <div class="callout"><strong>Remember W^X (Write XOR Execute):</strong> Modern ELF binaries map <code>.text</code> as <code>R-X</code>, <code>.rodata</code> as <code>R--</code>, and <code>.data/.bss/stack</code> as <code>RW-</code>. No page should ever be both Writable and Executable.</div>`
  },
  {
    id: 7,
    level: "Intermediate",
    title: "C Struct Alignment, Padding & Cache Lines",
    lab: "struct",
    summary: "Why {char; double; char;} wastes 14 bytes and how reordering fields saves 33% RAM.",
    html: `
      <h3>Struct Alignment &amp; Padding</h3>
      <p>On x86-64 (System V AMD64 ABI), primitive types align to multiples of their own size (<code>char=1</code>, <code>short=2</code>, <code>int=4</code>, <code>double/ptr=8</code>). A struct's total size must also be a multiple of its largest member's alignment so arrays of structs stay aligned.</p>
      <pre>// Bad order: 24 bytes (14 bytes wasted!)
struct Bad  { char a; /* 7B pad */ double b; char c; /* 7B tail */ };

// Good order: 16 bytes (6 bytes tail only — saves 8 bytes!)
struct Good { double b; char a; char c; /* 6B tail */ };</pre>
      <p>Open the <strong>Struct Alignment Lab</strong> and click <strong>Optimize Field Order</strong> to watch the byte grid shrink live. In hot loops over millions of objects, smaller structs also mean fewer CPU cache misses!</p>`
  },
  {
    id: 8,
    level: "Intermediate",
    title: "x86-64 Registers & Calling Conventions",
    lab: "stack",
    summary: "Comparing System V AMD64 register passing vs 32-bit x86 cdecl stack passing.",
    html: `
      <h3>Calling Conventions (ABIs)</h3>
      <p>How does a caller hand arguments to a callee when assembly has no function signatures? Through an agreed <strong>Calling Convention</strong>:</p>
      <ul>
        <li><strong>System V AMD64 (Linux/macOS):</strong> First 6 int/ptr args in <code>RDI, RSI, RDX, RCX, R8, R9</code>. Stack holds 7th+ arg. Return value in <code>RAX</code>. Stack aligned to <strong>16 bytes</strong> before <code>call</code>.</li>
        <li><strong>x86 <code>cdecl</code> (32-bit):</strong> ALL args pushed onto the stack right-to-left. Return value in <code>EAX</code>. <strong>Caller</strong> cleans up the stack with <code>add esp, N</code>.</li>
        <li><strong>Windows x64 (for context):</strong> First 4 args in <code>RCX, RDX, R8, R9</code> + 32-byte shadow space.</li>
      </ul>
      <p>Knowing which registers are <strong>caller-saved</strong> vs <strong>callee-saved</strong> (<code>RBX, RBP, R12–R15</code>) lets you immediately spot preserved state in any disassembly.</p>`
  },
  {
    id: 9,
    level: "Intermediate",
    title: "Stack Frames, Prologue & Epilogue",
    lab: "stack",
    summary: "Tracing push rbp; mov rbp, rsp; sub rsp, N and leave; ret through nested calls.",
    html: `
      <h3>Anatomy of a Stack Frame</h3>
      <p>On x86-64, the stack grows <strong>downward</strong> (toward lower addresses). A typical function builds its frame in three instructions:</p>
      <pre>push rbp        ; save caller's frame pointer
mov  rbp, rsp   ; anchor current frame base
sub  rsp, 32    ; allocate local variables</pre>
      <p>Positive offsets (<code>[rbp+16]</code>) refer to stack arguments; negative offsets (<code>[rbp-8]</code>) refer to local variables. At exit, <code>leave; ret</code> reverses it (<code>mov rsp, rbp; pop rbp; pop rip</code>).</p>
      <p>Step through the <strong>Stack Frame Visualizer</strong> to see how nested calls chain saved frame pointers into a linked list used by debuggers for stack backtraces.</p>`
  },
  {
    id: 10,
    level: "Intermediate",
    title: "Bitwise Ops, Shifts & Masks",
    lab: "bitwise",
    summary: "Logical vs arithmetic right shifts (SHR vs SAR), rotates, popcount, and alignment masks.",
    html: `
      <h3>Bitwise Tricks in Compiled Code</h3>
      <p>Compilers heavily favor single-cycle bitwise ops over division or branches:</p>
      <ul>
        <li><code>x &amp; 15</code> replaces <code>x % 16</code> (unsigned)</li>
        <li><code>x &gt;&gt; 3</code> (<code>SHR</code>) divides unsigned by 8 (fills top bits with <code>0</code>)</li>
        <li><code>SAR x, 3</code> divides <em>signed</em> by 8 (replicates the sign bit!)</li>
        <li><code>(x + 15) &amp; ~15</code> rounds up to a 16-byte boundary</li>
        <li><code>x &amp; (x - 1)</code> clears the lowest set bit</li>
      </ul>
      <p>Use the <strong>Bitwise Workbench</strong> to toggle individual bits and compare <code>SHR</code> vs <code>SAR</code> on negative numbers like <code>0xFFFFFFF0</code>.</p>`
  },
  {
    id: 11,
    level: "Intermediate",
    title: "Reading Compiler Output & Decompiler Idioms",
    lab: "bitwise",
    summary: "Recognizing strength reduction (LEA), xor zeroing, and branchless setcc instructions.",
    html: `
      <h3>Common x86-64 Compiler Idioms</h3>
      <p>At <code>-O2</code>, GCC and Clang emit clever patterns that look strange until you recognize them:</p>
      <ul>
        <li><strong><code>xor eax, eax</code>:</strong> Clears all 64 bits of <code>RAX</code> in 2 bytes (faster than <code>mov eax, 0</code>).</li>
        <li><strong><code>lea rax, [rdi + rdi*4]</code>:</strong> Computes <code>x * 5</code> using address-generation hardware (strength reduction).</li>
        <li><strong><code>test edi, edi</code> + <code>sete al</code>:</strong> Branchless <code>x == 0</code> without risking a branch misprediction.</li>
      </ul>
      <p>Try all 4 interactive <strong>Decompiler Reading Puzzles</strong> in Lab 6 to sharpen your disassembly reading speed!</p>`
  },
  {
    id: 12,
    level: "Intermediate",
    title: "Stack Buffer Overflows (Defensive View)",
    lab: "overflow",
    summary: "Why unbounded C functions like strcpy/gets corrupt adjacent locals, saved RBP, and return addresses.",
    html: `
      <h3>How Stack Buffer Overflows Work</h3>
      <p>Because the stack places local buffers <strong>below</strong> (at lower addresses than) control data like saved RBP and the return address, writing past <code>buf[8]</code> marches upward right through adjacent variables and control pointers.</p>
      <div class="callout err"><strong>Root Cause:</strong> Functions like <code>gets()</code>, <code>strcpy()</code>, and unbounded <code>scanf("%s", buf)</code> do not know the destination buffer's capacity.</div>
      <h4>Defensive Fixes</h4>
      <ul>
        <li>Use bounded APIs: <code>fgets()</code>, <code>snprintf()</code>, or carefully null-terminated <code>strncpy()</code>.</li>
        <li>Compile with <code>-fstack-protector-strong -D_FORTIFY_SOURCE=3</code>.</li>
        <li>Prefer memory-safe languages (Rust, Go, Swift, Java) for untrusted input parsers.</li>
      </ul>`
  },
  {
    id: 13,
    level: "Advanced",
    title: "Stack Canaries, NX/DEP & ASLR",
    lab: "overflow",
    summary: "Defense-in-depth binary mitigations that turn silent exploits into safe aborts or crashes.",
    html: `
      <h3>Modern Binary Mitigations</h3>
      <p>No single defense is perfect — modern operating systems layer multiple mitigations together:</p>
      <ul>
        <li><strong>Stack Canary (<code>-fstack-protector</code>):</strong> Places a secret random value between locals and saved RBP/return addr. If modified before <code>ret</code>, the process aborts with <code>*** stack smashing detected ***</code>.</li>
        <li><strong>NX / DEP (No-eXecute):</strong> Marks stack and heap pages <code>RW-</code> so injected bytes cannot execute as CPU instructions.</li>
        <li><strong>ASLR + PIE:</strong> Randomizes base addresses of stack, heap, libc, and executable on every launch, breaking hardcoded jump targets.</li>
      </ul>
      <p>Experiment with toggling each mitigation in the <strong>Buffer Overflow &amp; Mitigations Lab</strong> to see their exact effect on memory layout and outcomes.</p>`
  },
  {
    id: 14,
    level: "Advanced",
    title: "Integer Overflow & Signedness Bugs",
    lab: "vulns",
    summary: "Fixed-width wraparound, signed vs unsigned comparisons, and the classic calloc/malloc size bug.",
    html: `
      <h3>Integer Wraparound &amp; Allocation Bugs</h3>
      <p>CPU registers are finite. Adding 1 to <code>uint8_t 255</code> wraps silently to <code>0</code>; adding 1 to <code>int8_t 127</code> wraps to <code>-128</code>. In C, signed integer overflow is actually <strong>Undefined Behavior</strong> (compilers may optimize away naive checks like <code>if (x + 1 &lt; x)</code>!).</p>
      <pre>// CLASSIC BUG: count * elem_size wraps around SIZE_MAX!
void *buf = malloc(count * sizeof(Item)); // tiny buffer!

// SAFE FIX: check overflow BEFORE multiplying (or use calloc)
if (count &gt; SIZE_MAX / sizeof(Item)) return NULL;
void *buf = malloc(count * sizeof(Item));</pre>
      <p>Test exact bit-level wraparound inside the <strong>Vulns Lab</strong>.</p>`
  },
  {
    id: 15,
    level: "Advanced",
    title: "Use-After-Free & Heap Metadata Safety",
    lab: "vulns",
    summary: "How dangling pointers trigger type confusion when an allocator reuses freed chunks.",
    html: `
      <h3>Use-After-Free (UAF)</h3>
      <p>Memory allocators like glibc's <code>ptmalloc2</code> (tcache) recycle freed chunks aggressively for speed. If code frees a 32-byte object <code>User *p</code> without clearing <code>p</code>, and a later <code>malloc(32)</code> returns the <em>same address</em> for a new object <code>Session *s</code>, the stale pointer <code>p</code> now silently accesses <code>s</code>'s bytes!</p>
      <h4>Defenses</h4>
      <ul>
        <li>Set pointers to <code>NULL</code> immediately after <code>free()</code>.</li>
        <li>Test builds with <strong>AddressSanitizer</strong> (<code>-fsanitize=address</code>) which quarantines freed chunks and traps stale reads.</li>
        <li>Enforce single ownership (Rust borrow checker, C++ <code>unique_ptr</code>).</li>
      </ul>`
  },
  {
    id: 16,
    level: "Advanced",
    title: "Format String Vulnerabilities",
    lab: "vulns",
    summary: "Why printf(user_input) leaks stack pointers and how -Wformat-security prevents it.",
    html: `
      <h3>Format String Safety</h3>
      <p>Passing untrusted input directly as the format string argument — <code>printf(user_input)</code> — lets attackers supply specifiers like <code>%p %p %x %s</code>. Because <code>printf()</code> is variadic, it blindly pops registers (<code>RSI, RDX, RCX, R8, R9</code>) and stack words that the caller never pushed!</p>
      <div class="callout ok"><strong>Exact Fix:</strong> Always pass a constant literal format string: <code>printf("%s", user_input);</code> (or <code>fputs()</code>), and compile with <code>-Werror=format-security</code>.</div>`
  },
  {
    id: 17,
    level: "Expert",
    title: "Dynamic Linking: PLT, GOT & Lazy Binding",
    lab: "pltgot",
    summary: "How ELF binaries call libc functions whose addresses change on every run under ASLR.",
    html: `
      <h3>PLT &amp; GOT Indirection</h3>
      <p>When your binary calls <code>puts()</code> in <code>libc.so</code>, the compiler doesn't know where ASLR will map <code>libc</code> at runtime. Instead, it emits <code>call puts@plt</code>:</p>
      <ol>
        <li><strong>First Call (Cold):</strong> <code>puts@plt</code> jumps through <code>GOT[puts]</code>, which initially loops back to <code>PLT[0]</code> → invokes <strong><code>ld.so</code></strong> (<code>_dl_runtime_resolve</code>) → looks up <code>puts</code> → <em>patches</em> <code>GOT[puts]</code>.</li>
        <li><strong>Second Call (Warm):</strong> <code>puts@plt</code> jumps straight through the patched <code>GOT[puts]</code> directly into <code>libc.so</code>!</li>
      </ol>
      <p>Trace both cold and warm calls step-by-step in the <strong>PLT / GOT &amp; RELRO Lab</strong>.</p>`
  },
  {
    id: 18,
    level: "Expert",
    title: "RELRO Hardening & Static vs Dynamic Trade-offs",
    lab: "pltgot",
    summary: "Why Full RELRO (BIND_NOW) locks down .got.plt and when static binaries make sense.",
    html: `
      <h3>No RELRO vs Partial vs Full RELRO</h3>
      <p>Lazy binding requires <code>.got.plt</code> to stay <strong>writable (<code>RW-</code>)</strong> during execution — making it a high-value target for memory corruption bugs:</p>
      <ul>
        <li><strong>No RELRO:</strong> Both <code>.got</code> and <code>.got.plt</code> are <code>RW-</code>.</li>
        <li><strong>Partial RELRO (<code>-Wl,-z,relro</code>):</strong> <code>.got</code> is <code>R--</code>, but <code>.got.plt</code> stays <code>RW-</code>.</li>
        <li><strong>Full RELRO (<code>-Wl,-z,relro,-z,now</code>):</strong> Linker eagerly resolves all symbols at startup and marks ALL GOT entries <strong><code>R--</code></strong>.</li>
      </ul>
      <h4>Static vs Dynamic Linking</h4>
      <p><strong>Dynamic</strong> binaries are tiny, share libc pages in RAM, and receive OS security patches automatically. <strong>Static</strong> binaries are larger and require rebuilding to patch CVEs, but deploy cleanly as a single zero-dependency artifact (e.g., Go services in <code>scratch</code> containers).</p>`
  }
];
