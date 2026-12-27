/* ============================================================================
   COA Studio — 18 Comprehensive Beginner-to-Expert Lessons
   Exposed as window.COATutorial
   ============================================================================ */
(function (root) {
  'use strict';

  root.COATutorial = [
    {
      id: 1, level: 'Beginner', readTime: '4 min', labView: 'gates',
      title: 'Digital Logic & Universal Gates',
      html: `<h3>1. Digital Logic &amp; Universal Gates</h3>
      <p>Every CPU—from an Arduino to an Apple M-series chip—is built from billions of MOS transistors arranged as <strong>logic gates</strong> operating on two voltage levels representing <code>0</code> and <code>1</code>.</p>
      <ul>
        <li><strong>AND</strong>: <code>1</code> only if all inputs are <code>1</code> (<code>A·B</code>).</li>
        <li><strong>OR</strong>: <code>1</code> if any input is <code>1</code> (<code>A+B</code>).</li>
        <li><strong>NOT</strong>: inverts the bit (<code>A'</code>).</li>
        <li><strong>XOR</strong>: <code>1</code> when inputs differ — the heart of binary addition and parity.</li>
        <li><strong>NAND &amp; NOR (Universal Gates)</strong>: ANY boolean function can be built solely from NAND gates (or solely from NOR gates). Real CMOS silicon favors NAND/NOR because they use fewer transistors than AND/OR.</li>
      </ul>
      <div class="callout ok"><strong>Try it live:</strong> Open the <strong>Logic, ALU &amp; K-Map</strong> lab and toggle A, B, and Cin to inspect all 7 gates simultaneously.</div>`
    },
    {
      id: 2, level: 'Beginner', readTime: '5 min', labView: 'gates',
      title: 'Boolean Algebra & K-Map Simplification',
      html: `<h3>2. Boolean Algebra &amp; K-Map Simplification</h3>
      <p>Fewer logic gates mean smaller chip area, lower power, and faster signal propagation delay. <strong>Karnaugh Maps (K-Maps)</strong> arrange truth table rows in <strong>Gray code</strong> order (<code>00, 01, 11, 10</code>) so adjacent cells differ by only one bit.</p>
      <h4>De Morgan's Laws</h4>
      <pre>(A · B)' = A' + B'    (NAND ≡ bubbled OR)
(A + B)' = A' · B'    (NOR  ≡ bubbled AND)</pre>
      <h4>Grouping Rules</h4>
      <ul>
        <li>Group only powers of two: <code>1, 2, 4, 8</code>.</li>
        <li>Groups wrap around edges (torus topology).</li>
        <li>Always form the <strong>largest</strong> possible groups to eliminate the most variables.</li>
      </ul>
      <div class="callout"><strong>Key Insight:</strong> A group of 2 eliminates 1 variable; a group of 4 eliminates 2 variables. Use the 2-var and 3-var K-Map in Lab 7 to verify exact minimal SOP expressions.</div>`
    },
    {
      id: 3, level: 'Beginner', readTime: '5 min', labView: 'bases',
      title: "Number Systems & Two's Complement",
      html: `<h3>3. Number Systems &amp; Two's Complement</h3>
      <p>Computers store everything in binary (base 2). Hexadecimal (base 16) maps <strong>exactly 4 bits per hex digit</strong>, making it the compact shorthand for addresses and machine code.</p>
      <h4>Signed Representations (8-bit)</h4>
      <ul>
        <li><strong>Sign-Magnitude</strong>: MSB is sign, rest is magnitude. Has <code>+0</code> and <code>-0</code>; awkward hardware adders.</li>
        <li><strong>One's Complement</strong>: Flip all bits to negate. Still has two zeros and needs end-around carry.</li>
        <li><strong>Two's Complement</strong> (universal standard): <code>-X = (~X) + 1</code>. Unique zero, range <code>[-2^(n-1), +2^(n-1)-1]</code>, and <strong>addition/subtraction share the exact same adder hardware</strong>.</li>
      </ul>
      <div class="callout warn"><strong>Signed Overflow Rule:</strong> Overflow occurs iff adding two positives yields negative, or two negatives yield positive — in hardware, <code>V = C_in(MSB) XOR C_out(MSB)</code>.</div>`
    },
    {
      id: 4, level: 'Beginner', readTime: '6 min', labView: 'ieee',
      title: 'IEEE 754 Floating-Point Representation',
      html: `<h3>4. IEEE 754 Floating-Point Representation</h3>
      <p>To represent tiny atomic radii and cosmic distances inside 32 or 64 bits, hardware uses scientific notation in binary: <code>(-1)^S × 1.M × 2^(E - Bias)</code>.</p>
      <ul>
        <li><strong>Float32 (Single)</strong>: 1 Sign · 8 Exponent (bias <code>127</code>) · 23 Mantissa (~7 decimal digits).</li>
        <li><strong>Float64 (Double)</strong>: 1 Sign · 11 Exponent (bias <code>1023</code>) · 52 Mantissa (~15–17 decimal digits).</li>
        <li><strong>Why <code>0.1 + 0.2 ≠ 0.3</code>?</strong> Because <code>1/10</code> is a repeating fraction in base 2 (<code>0.0001100110011…₂</code>), so rounding introduces a tiny error (~<code>5.5e-17</code> in Float64).</li>
        <li><strong>Special Encodings</strong>: <code>E=0, M=0</code> is ±Zero; <code>E=0, M≠0</code> is <em>Subnormal</em> (gradual underflow); <code>E=max, M=0</code> is ±Infinity; <code>E=max, M≠0</code> is <code>NaN</code>.</li>
      </ul>`
    },
    {
      id: 5, level: 'Beginner', readTime: '5 min', labView: 'gates',
      title: 'ALU, Full Adders & Carry Propagation',
      html: `<h3>5. ALU, Full Adders &amp; Carry Propagation</h3>
      <p>A <strong>Full Adder</strong> combines <code>A</code>, <code>B</code>, and <code>Cin</code> to produce:</p>
      <pre>Sum  = A ⊕ B ⊕ Cin
Cout = (A · B) + (Cin · (A ⊕ B))</pre>
      <p>Chaining <code>N</code> full adders creates a <strong>Ripple-Carry Adder (RCA)</strong>. Subtracting <code>A - B</code> simply XORs every bit of <code>B</code> with <code>Sub=1</code> and sets <code>C0=1</code> (two's complement).</p>
      <p>Because carry ripples linearly (<code>O(N)</code> gate delay), modern 64-bit CPUs use <strong>Carry-Lookahead (CLA)</strong> or <strong>Kogge-Stone parallel prefix adders</strong> to compute carries in <code>O(log N)</code> depth.</p>`
    },
    {
      id: 6, level: 'Intermediate', readTime: '5 min', labView: 'pipeline',
      title: 'Sequential Circuits, Flip-Flops & FSMs',
      html: `<h3>6. Sequential Circuits, Flip-Flops &amp; FSMs</h3>
      <p>Combinational logic forgets its inputs instantly. To hold state (registers, PC, counters, branch predictors), CPUs use edge-triggered <strong>D Flip-Flops</strong> driven by a global clock.</p>
      <ul>
        <li><strong>Setup time (t_su)</strong>: input must stabilize <em>before</em> the clock edge.</li>
        <li><strong>Hold time (t_h)</strong>: input must remain stable <em>after</em> the clock edge.</li>
        <li><strong>Critical path</strong> limits max clock frequency: <code>T_clk ≥ t_clk→q + t_comb + t_su</code>.</li>
        <li><strong>Finite State Machines (FSMs)</strong> combine state registers + next-state logic — e.g., CPU control units, cache coherence controllers, and the 2-bit saturating branch predictor in Lab 1.</li>
      </ul>`
    },
    {
      id: 7, level: 'Intermediate', readTime: '6 min', labView: 'rv32i',
      title: 'ISA Design: CISC vs RISC & RV32I',
      html: `<h3>7. ISA Design: CISC vs RISC &amp; RV32I</h3>
      <p>The <strong>Instruction Set Architecture (ISA)</strong> is the contract between software and hardware. Compare:</p>
      <ul>
        <li><strong>CISC (x86-64)</strong>: Variable-length instructions (1–15 bytes), memory-to-register ALU ops, dense code. Internally decoded into fixed RISC-like micro-ops (<em>µops</em>).</li>
        <li><strong>RISC (RISC-V, ARM)</strong>: Fixed-length 32-bit instructions, Load/Store architecture (only <code>LW/SW</code> touch RAM), 32 general registers, simpler decoding &amp; pipelining.</li>
      </ul>
      <p>Notice how <strong>RV32I</strong> keeps <code>opcode</code> in bits <code>6:0</code>, <code>rd</code> in <code>11:7</code>, <code>rs1</code> in <code>19:15</code>, and <code>rs2</code> in <code>24:20</code> across formats so the register file can begin reading <em>while</em> the opcode is still being decoded!</p>`
    },
    {
      id: 8, level: 'Intermediate', readTime: '4 min', labView: 'rv32i',
      title: 'Endianness & Calling Conventions',
      html: `<h3>8. Endianness &amp; Calling Conventions</h3>
      <p>How is the 32-bit word <code>0x12345678</code> stored across 4 consecutive byte addresses?</p>
      <ul>
        <li><strong>Little-Endian</strong> (x86-64, RISC-V, ARM): LSB <code>0x78</code> at lowest address (<code>78 56 34 12</code>). Casting <code>int*</code> to <code>char*</code> reads the low byte without adding an offset.</li>
        <li><strong>Big-Endian</strong> (Network byte order, TCP/IP headers): MSB <code>0x12</code> at lowest address (<code>12 34 56 78</code>). Human-readable in hex dumps.</li>
      </ul>
      <p><strong>Calling Conventions (ABI)</strong> split registers into <em>caller-saved</em> (temporaries <code>t0–t6</code>, args <code>a0–a7</code>) and <em>callee-saved</em> (<code>s0–s11</code>, <code>sp</code>) so nested functions cooperate safely without corrupting each other's state.</p>`
    },
    {
      id: 9, level: 'Intermediate', readTime: '5 min', labView: 'pipeline',
      title: 'Single-Cycle vs Multi-Cycle Datapath',
      html: `<h3>9. Single-Cycle vs Multi-Cycle Datapath</h3>
      <p>A <strong>Single-Cycle</strong> CPU executes every instruction in 1 clock cycle (<code>CPI = 1</code>). The fatal flaw? Clock period must accommodate the <em>slowest</em> instruction (<code>LW</code>: Fetch + Decode + ALU + RAM + Writeback), making simple <code>ADD</code> instructions crawl.</p>
      <p>A <strong>Multi-Cycle</strong> CPU splits execution into shorter steps and reuses one ALU/memory unit. Faster clock and less hardware, though <code>CPI</code> rises to ~3–5. <strong>Pipelining</strong> gets the best of both worlds: short clock period <em>and</em> throughput approaching <code>CPI ≈ 1</code>.</p>`
    },
    {
      id: 10, level: 'Intermediate', readTime: '6 min', labView: 'pipeline',
      title: '5-Stage Pipelining & Hazards',
      html: `<h3>10. 5-Stage Pipelining &amp; Hazards</h3>
      <p>Classic RISC splits instructions across 5 balanced stages: <strong>IF</strong> (Fetch) → <strong>ID</strong> (Decode/RegRead) → <strong>EX</strong> (ALU/Branch) → <strong>MEM</strong> (Data Cache) → <strong>WB</strong> (RegWrite). Five different instructions occupy the CPU simultaneously like a car assembly line.</p>
      <h4>The Three Hazards</h4>
      <ul>
        <li><strong>Structural</strong>: Hardware resource conflict (solved by separate I-Cache &amp; D-Cache).</li>
        <li><strong>Data (RAW)</strong>: Instruction reads a register still being computed by an earlier instruction.</li>
        <li><strong>Control</strong>: Branch changes the PC after subsequent instructions were already fetched.</li>
      </ul>
      <div class="callout ok"><strong>Lab 1:</strong> Try switching between <em>Forwarding: ON</em> and <em>OFF</em> on the Load-Use preset to see exact bubble insertion and CPI impact.</div>`
    },
    {
      id: 11, level: 'Advanced', readTime: '6 min', labView: 'pipeline',
      title: 'Data Forwarding & Branch Prediction',
      html: `<h3>11. Data Forwarding &amp; Branch Prediction</h3>
      <p><strong>Forwarding (Bypassing)</strong> routes ALU results directly from the <code>EX/MEM</code> or <code>MEM/WB</code> pipeline latches back into the ALU input MUX — eliminating stalls for back-to-back ALU instructions. Only a <strong>Load-Use</strong> hazard (<code>LW</code> immediately followed by a dependent op) still needs 1 bubble because RAM data isn't ready until after <code>MEM</code>.</p>
      <p><strong>2-Bit Saturating Branch Predictor</strong> avoids flipping prediction on a single anomalous loop exit. States <code>SNT(0) ↔ WNT(1) ↔ WT(2) ↔ ST(3)</code> predict Taken when ≥ 2. Real modern CPUs combine <strong>TAGE</strong> predictors + <strong>BTB</strong> + Return Address Stacks to achieve &gt;99% accuracy!</p>`
    },
    {
      id: 12, level: 'Intermediate', readTime: '5 min', labView: 'cache',
      title: 'Memory Hierarchy & Locality of Reference',
      html: `<h3>12. Memory Hierarchy &amp; Locality of Reference</h3>
      <p>SRAM (registers/caches) is fast but expensive and power-hungry; DRAM is dense but ~100–200 cycles away. The hierarchy bridges the "Memory Wall" by exploiting two principles:</p>
      <ul>
        <li><strong>Temporal Locality</strong>: Recently accessed data will likely be accessed again soon (loops, stack frames).</li>
        <li><strong>Spatial Locality</strong>: Nearby addresses will likely be accessed next (arrays, sequential instructions) — exploited by fetching whole 64-byte cache lines.</li>
      </ul>
      <pre>Typical Latencies: Regs ~0.3ns · L1 ~1ns · L2 ~4ns · L3 ~12ns · DRAM ~60-80ns · NVMe ~20µs</pre>`
    },
    {
      id: 13, level: 'Advanced', readTime: '6 min', labView: 'cache',
      title: 'Cache Mapping, 3 C’s & Write Policies',
      html: `<h3>13. Cache Mapping, 3 C's &amp; Write Policies</h3>
      <p>Caches partition an address into <code>[ Tag | Index | Offset ]</code>:</p>
      <ul>
        <li><strong>Direct-Mapped (1-way)</strong>: Fastest lookup, 1 slot per index — prone to thrashing/conflict misses.</li>
        <li><strong>N-Way Set-Associative</strong>: Sweet spot (modern L1 is often 8-way, L3 is 16-way). Uses <strong>LRU</strong> (or pseudo-LRU) replacement.</li>
        <li><strong>Fully Associative</strong>: Any block can live anywhere; zero conflict misses, expensive parallel tag comparators (used in small TLBs).</li>
      </ul>
      <p><strong>Write Policies</strong>: <em>Write-Through</em> updates RAM immediately (simple, high bandwidth). <em>Write-Back</em> sets a dirty bit and writes RAM only on eviction (fast, standard on L1/L2/L3).</p>`
    },
    {
      id: 14, level: 'Advanced', readTime: '6 min', labView: 'vmem',
      title: 'Virtual Memory, Page Tables & TLB',
      html: `<h3>14. Virtual Memory, Page Tables &amp; TLB</h3>
      <p>Virtual memory gives every process its own isolated, contiguous address space while multiplexing physical DRAM safely. The MMU translates <code>VPN → PFN</code> while keeping the page <code>Offset</code> unchanged.</p>
      <ul>
        <li><strong>TLB (Translation Lookaside Buffer)</strong>: Small, ultra-fast hardware cache of recent VPN→PFN translations (typically 98–99.9% hit rate).</li>
        <li><strong>Multi-Level Page Tables</strong>: Avoid allocating gigabytes of empty table entries for sparse 48-bit/64-bit address spaces (x86-64 uses a 4-level radix tree: <code>PML4 → PDPT → PD → PT</code>).</li>
        <li><strong>Page Fault</strong>: Trapped to the OS kernel when a page isn't in RAM; orders of magnitude slower than a TLB miss.</li>
      </ul>`
    },
    {
      id: 15, level: 'Advanced', readTime: '5 min', labView: 'perf',
      title: "Performance, Amdahl's Law & Power Wall",
      html: `<h3>15. Performance, Amdahl's Law &amp; Power Wall</h3>
      <p><strong>Iron Law</strong>: <code>CPU Time = IC × CPI × T_clk</code>. Comparing GHz alone is misleading without IC and CPI.</p>
      <p><strong>Amdahl's Law</strong> proves that optimizing a fraction <code>p</code> of a task by <code>N×</code> caps speedup at <code>1 / (1 - p)</code>. If 10% is serial, even 1,000,000 cores can never exceed <code>10×</code> speedup! <strong>Gustafson's Law</strong> offers the optimistic view: when problem size scales with core count, throughput can scale nearly linearly.</p>
      <p><strong>The Power Wall</strong>: Dynamic CMOS power <code>P = α · C · V² · f</code> caused single-core clock scaling to plateau around 4–5 GHz in the mid-2000s, sparking the multi-core &amp; specialization era.</p>`
    },
    {
      id: 16, level: 'Expert', readTime: '6 min', labView: 'pipeline',
      title: 'Superscalar & Out-of-Order (Tomasulo)',
      html: `<h3>16. Superscalar &amp; Out-of-Order Execution</h3>
      <p>To break past <code>CPI = 1.0</code> (achieve <strong>IPC &gt; 1</strong>), modern high-performance cores are both <strong>Superscalar</strong> (fetch/issue 4–8 instructions per cycle) and <strong>Out-of-Order (OoO)</strong>.</p>
      <ul>
        <li><strong>Register Renaming</strong> maps architectural registers (e.g. <code>RAX</code>) onto a large pool of physical registers (~180–300+), wiping out false <code>WAR</code> and <code>WAW</code> hazards.</li>
        <li><strong>Tomasulo's Algorithm</strong> uses <em>Reservation Stations</em> and a <em>Common Data Bus (CDB)</em> to dynamically wake up instructions the instant their operands become ready.</li>
        <li><strong>Reorder Buffer (ROB)</strong> commits results strictly <em>in program order</em> so exceptions and branch mispredict recoveries stay precise.</li>
      </ul>`
    },
    {
      id: 17, level: 'Expert', readTime: '5 min', labView: 'perf',
      title: 'SIMD, Vector Processing & GPU Architecture',
      html: `<h3>17. SIMD, Vector Processing &amp; GPUs</h3>
      <p>When performing the same operation across millions of pixels, audio samples, or neural-net weights, fetching separate instructions wastes energy.</p>
      <ul>
        <li><strong>SIMD (AVX-512, ARM NEON, RISC-V RVV)</strong>: One instruction operates on 4–16 packed lanes in parallel inside wide registers.</li>
        <li><strong>SIMT / GPUs</strong>: Trade large OoO control logic and deep caches for thousands of lightweight lanes grouped into <em>warps</em> (32 threads). GPUs hide DRAM latency by zero-overhead switching between dozens of resident warps instead of relying solely on giant caches.</li>
      </ul>`
    },
    {
      id: 18, level: 'Expert', readTime: '6 min', labView: 'mesi',
      title: 'Multi-Core Coherence (MESI) & Memory Models',
      html: `<h3>18. Multi-Core Coherence (MESI) &amp; Memory Models</h3>
      <p>When multiple CPU cores hold private L1/L2 caches, two cores must never silently read stale values for the same address. <strong>Snoopy MESI</strong> maintains coherence by tagging every cache line as <strong>M</strong>odified, <strong>E</strong>xclusive, <strong>S</strong>hared, or <strong>I</strong>nvalid and broadcasting <code>BusRd / BusRdX / BusUpgr</code> messages on a shared bus.</p>
      <div class="callout err"><strong>False Sharing Trap:</strong> If Core 0 continuously writes <code>x</code> and Core 1 continuously writes <code>y</code>, and both variables sit on the <em>same 64-byte cache line</em>, the line ping-pongs in <code>M ↔ I</code> state across cores — ruining performance! Fix by padding or aligning structs to <code>64</code> bytes. Try the <strong>False Sharing Demo</strong> in Lab 6!</div>
      <p><strong>Memory Models</strong> define allowed reorderings of loads/stores: x86 uses strong <em>TSO</em> (store buffer may reorder Store→Load), while ARM/RISC-V use weak/relaxed ordering requiring explicit memory barriers (<code>fence</code> / <code>dmb</code>) or atomics (<code>acquire/release</code>).</p>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
