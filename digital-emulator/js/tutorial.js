/* ============================================================================
   Digital Electronics & HDL Studio — 18-Lesson Curriculum
   Beginner → Expert (NO leading numbers in titles, NO quizzes)
   ============================================================================ */
(function (global) {
  'use strict';

  global.DIGITAL_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'ff', labLabel: 'Open Flip-Flop Lab',
      title: 'Combinational vs Sequential Logic',
      body: `
        <p>Every digital circuit belongs to one of two families. <strong>Combinational logic</strong> reacts purely to its <em>current inputs</em> — like a light switch or adder, it has no memory. <strong>Sequential logic</strong> adds feedback and storage elements (latches and flip-flops) so outputs depend on both current inputs <em>and</em> past history.</p>
        <h4>Why We Need a Clock</h4>
        <p>Signals traverse wires and gates at slightly different speeds. A global <strong>clock (<code>CLK</code>)</strong> acts like a conductor’s baton, ensuring every register captures stable values together before launching the next wave of computation.</p>
        <ul>
          <li><strong>Level-sensitive (Latch):</strong> transparent while <code>EN = 1</code>; changes pass straight through.</li>
          <li><strong>Edge-triggered (Flip-Flop):</strong> captures input only on a rising (<code>↑</code>) or falling (<code>↓</code>) clock edge.</li>
        </ul>`
    },
    {
      id: 2, level: 'Beginner', est: '7 min', labView: 'ff', labLabel: 'Try SR & D Flip-Flops',
      title: 'SR Latches & The Forbidden State',
      body: `
        <p>The cross-coupled NOR (or NAND) <strong>SR latch</strong> is the atom of static memory. Two feedback gates hold either <code>Q = 0</code> or <code>Q = 1</code> indefinitely when both inputs rest at zero.</p>
        <h4>Truth Table Highlights</h4>
        <pre>S=0, R=0 → Hold Q        (memory!)
S=0, R=1 → Reset Q = 0
S=1, R=0 → Set   Q = 1
S=1, R=1 → INVALID!      (both Q and Q̄ forced to 0; race condition on release)</pre>
        <p>The <strong>D (Data) Flip-Flop</strong> eliminates the forbidden state completely by guaranteeing <code>S</code> and <code>R</code> are complements (<code>S=D, R=D′</code>), making it the workhorse register in every modern CPU and FPGA.</p>`
    },
    {
      id: 3, level: 'Beginner', est: '7 min', labView: 'ff', labLabel: 'Test JK & T Waveforms',
      title: 'JK & T Flip-Flops and Frequency Division',
      body: `
        <p>The <strong>JK flip-flop</strong> upgrades SR by turning the invalid <code>11</code> input into a clean, predictable <strong>Toggle</strong> (<code>Q → Q′</code>). Its characteristic equation is:</p>
        <pre>Q(n+1) = J·Q′ + K′·Q</pre>
        <p>Tie <code>J</code> and <code>K</code> together and you get a <strong>T (Toggle) flip-flop</strong> (<code>Q(n+1) = T ⊕ Q</code>). With <code>T = 1</code>, <code>Q</code> flips every clock edge — dividing the clock frequency cleanly by <strong>2</strong>!</p>
        <p><strong>Try it:</strong> Switch the Flip-Flop Lab to <strong>T Flip-Flop</strong>, set all <code>T</code> waveform cells high, and inspect how <code>Q</code> runs at half the frequency of <code>CLK</code>.</p>`
    },
    {
      id: 4, level: 'Beginner', est: '7 min', labView: 'kmap', labLabel: 'Open K-Map Simplifier',
      title: 'Boolean Algebra & Canonical Forms',
      body: `
        <p>Any truth table can be written directly as a <strong>Sum of Products (SOP)</strong> by OR-ing every row where output <code>F = 1</code> (its <strong>minterms</strong> <code>Σm</code>), or as a <strong>Product of Sums (POS)</strong> by AND-ing every row where <code>F = 0</code> (its <strong>maxterms</strong> <code>ΠM</code>).</p>
        <h4>Laws That Shrink Hardware</h4>
        <ul>
          <li><strong>De Morgan:</strong> <code>(A·B)′ = A′ + B′</code> and <code>(A + B)′ = A′·B′</code>.</li>
          <li><strong>Absorption:</strong> <code>A + A·B = A</code> — eliminates redundant AND gates.</li>
          <li><strong>Complementarity:</strong> <code>A·B + A·B′ = A</code> — the algebraic core behind K-Map grouping!</li>
        </ul>
        <p>Fewer literals mean fewer transistors, less silicon area, lower power, and faster propagation delay.</p>`
    },
    {
      id: 5, level: 'Beginner', est: '8 min', labView: 'kmap', labLabel: 'Explore 4×4 K-Map',
      title: 'Karnaugh Maps & Gray-Code Adjacency',
      body: `
        <p>A <strong>Karnaugh Map (K-Map)</strong> rearranges a truth table into a 2D grid ordered by <strong>Gray code</strong>: <code>00, 01, 11, 10</code>. Why? Because every adjacent cell — including opposite edges and corners on the torus — differs in <strong>exactly 1 bit</strong>.</p>
        <h4>Grouping Rules</h4>
        <ul>
          <li>Only form rectangles of size <strong>1, 2, 4, 8, or 16</strong> (powers of 2).</li>
          <li>Make every group as <strong>large</strong> as possible (doubling eliminates 1 variable).</li>
          <li>Cover every <code>1</code> at least once; overlapping groups are allowed and helpful.</li>
          <li><strong>Don’t-cares (<code>X</code>)</strong> may join a group if they make it larger, or be ignored otherwise.</li>
        </ul>`
    },
    {
      id: 6, level: 'Intermediate', est: '8 min', labView: 'combo', labLabel: 'Open Combinational Lab',
      title: 'Multiplexers & Shannon Expansion',
      body: `
        <p>A <strong>Multiplexer (MUX)</strong> acts as a digital rotary switch: <code>n</code> select bits choose 1 of <code>2ⁿ</code> data inputs to route to output <code>Y</code>. Because multiplexers are universal logic blocks, a single <code>4:1</code> MUX can implement <em>any</em> 3-variable Boolean function using <strong>Shannon expansion</strong>:</p>
        <pre>F(A, B, C) = A′B′·F(0,0,C) + A′B·F(0,1,C) + AB′·F(1,0,C) + AB·F(1,1,C)</pre>
        <p>Look closely inside modern FPGAs: every LUT (Look-Up Table) is fundamentally a tiny SRAM coupled to a tree of multiplexers!</p>`
    },
    {
      id: 7, level: 'Intermediate', est: '7 min', labView: 'combo', labLabel: 'Test Decoder & Encoder',
      title: 'Decoders, Priority Encoders & Comparators',
      body: `
        <p><strong>Decoders</strong> convert an <code>n</code>-bit binary code into a <strong>one-hot</strong> signal (exactly one of <code>2ⁿ</code> lines high when <code>EN=1</code>) — essential for CPU memory chip-select logic and instruction decoding.</p>
        <p><strong>Priority Encoders</strong> invert the mapping, returning the binary index of the <em>highest-priority</em> active input alongside a <code>Valid (V)</code> flag so you can distinguish “no input active” from “<code>D0</code> active.”</p>
        <p><strong>Magnitude Comparators</strong> compare <code>A</code> and <code>B</code> bit-by-bit from MSB to LSB, emitting <code>A&gt;B</code>, <code>A=B</code>, and <code>A&lt;B</code>.</p>`
    },
    {
      id: 8, level: 'Intermediate', est: '8 min', labView: 'arith', labLabel: 'Try 7-Segment Decoder',
      title: 'BCD 7-Segment Display Decoding',
      body: `
        <p>Classic numeric LED displays arrange seven bars labeled clockwise <code>a</code> through <code>f</code> with center bar <code>g</code>. A <strong>BCD-to-7-Segment decoder</strong> converts 4-bit inputs (<code>0000</code>–<code>1001</code>) into the exact drive pattern for digits <code>0–9</code>.</p>
        <h4>Common Cathode vs Common Anode</h4>
        <ul>
          <li><strong>Common Cathode (CC):</strong> LEDs share GND → <strong>Active-HIGH</strong> (<code>1</code> lights segment).</li>
          <li><strong>Common Anode (CA):</strong> LEDs share VCC → <strong>Active-LOW</strong> (<code>0</code> lights segment).</li>
        </ul>
        <p>When designing hardware for decimal-only digits, codes <code>10–15</code> are <strong>don’t-cares</strong>, dramatically simplifying the seven Boolean equations <code>a..g</code>.</p>`
    },
    {
      id: 9, level: 'Intermediate', est: '9 min', labView: 'arith', labLabel: 'Compare CLA vs RCA',
      title: 'Ripple-Carry vs Carry-Lookahead Adders',
      body: `
        <p>Chaining 1-bit full adders end-to-end builds a <strong>Ripple-Carry Adder (RCA)</strong>. It is tiny and simple, but bit <code>n−1</code> must wait for carries to ripple through every prior stage — giving <strong><code>O(n)</code></strong> delay.</p>
        <p><strong>Carry-Lookahead Adders (CLA)</strong> break this dependency by defining two local signals per bit:</p>
        <pre>Generate  G_i = A_i · B_i     (creates a carry regardless of C_i)
Propagate P_i = A_i ⊕ B_i     (passes C_i forward to C_(i+1))
C_(i+1) = G_i + P_i · C_i</pre>
        <p>Expanding <code>C₁..C₄</code> computes all carries in parallel with <strong><code>O(log n)</code></strong> depth across hierarchical blocks — critical for gigahertz ALUs.</p>`
    },
    {
      id: 10, level: 'Intermediate', est: '8 min', labView: 'counter', labLabel: 'Open Counters Lab',
      title: 'Asynchronous Ripple Counters & Glitches',
      body: `
        <p>In an <strong>asynchronous (ripple) counter</strong>, only the LSB flip-flop receives the system clock; every subsequent flip-flop is clocked by the previous stage’s output (<code>Q</code> or <code>Q′</code>).</p>
        <h4>The Hidden Cost: Cumulative Delay</h4>
        <p>When a 4-bit ripple counter rolls from <code>0111 → 1000</code>, each stage toggles after its predecessor’s propagation delay <code>t_pd</code>. For brief nanoseconds, downstream decoders can witness <em>ghost states</em> like <code>0110</code> or <code>0000</code>, causing spurious glitches on control lines!</p>
        <p><strong>Try it:</strong> Step the Counters Lab in <strong>Ripple</strong> mode through <code>7 → 8</code> or <code>15 → 0</code> to watch the staggered delay stages.</p>`
    },
    {
      id: 11, level: 'Intermediate', est: '8 min', labView: 'counter', labLabel: 'Compare Sync Counter',
      title: 'Synchronous, Ring & Johnson Counters',
      body: `
        <p><strong>Synchronous counters</strong> distribute the system clock to every flip-flop simultaneously and use small AND/XOR gating to decide which bits toggle. All outputs transition together after a single <code>t_pd</code> — eliminating ripple glitches.</p>
        <h4>Specialized Shift Counters</h4>
        <ul>
          <li><strong>Ring Counter:</strong> circulates a single <code>1</code> across <code>N</code> flip-flops (<code>N</code> one-hot states, zero decoding gates!).</li>
          <li><strong>Johnson (Twisted Ring) Counter:</strong> feeds <code>Q₀′</code> back to the input, doubling capacity to <strong><code>2N</code> states</strong> while keeping every transition Gray-coded (only 1 bit flips at a time).</li>
        </ul>`
    },
    {
      id: 12, level: 'Intermediate', est: '7 min', labView: 'counter', labLabel: 'Try Shift Register',
      title: 'Shift Registers & Serial Interfaces',
      body: `
        <p>Chaining D flip-flops <code>D → Q₃ → Q₂ → Q₁ → Q₀</code> produces a <strong>shift register</strong>. Every clock edge moves the entire bit vector right (or left) by one position — forming the physical backbone of SPI, UART, JTAG, and CRC engines.</p>
        <ul>
          <li><strong>SISO:</strong> fixed delay pipeline.</li>
          <li><strong>SIPO:</strong> converts arriving serial wire streams into parallel bytes.</li>
          <li><strong>PISO:</strong> loads a parallel byte in 1 cycle and clocks it out bit-by-bit.</li>
        </ul>`
    },
    {
      id: 13, level: 'Intermediate', est: '9 min', labView: 'fsm', labLabel: 'Open FSM Designer',
      title: 'Mealy vs Moore Finite State Machines',
      body: `
        <p>Almost every digital controller — from traffic lights and vending machines to memory arbiters and network parsers — is a <strong>Finite State Machine (FSM)</strong> built from a state register, next-state combinational logic, and output logic.</p>
        <ul>
          <li><strong>Moore Machine:</strong> outputs depend <em>only</em> on the current state. Safer against input glitches, slightly more states, output arrives <strong>1 cycle later</strong>.</li>
          <li><strong>Mealy Machine:</strong> outputs depend on current state <em>and</em> current inputs. Responds <strong>immediately</strong> on the transition edge and often saves 1+ states.</li>
        </ul>
        <p><strong>Try it:</strong> Load the <code>1011</code> Sequence Detector preset in the FSM Lab and compare Moore (5 states) vs Mealy (4 states) side by side.</p>`
    },
    {
      id: 14, level: 'Expert', est: '9 min', labView: 'kmap', labLabel: 'Run Quine–McCluskey',
      title: 'Quine–McCluskey & Petrick’s Method',
      body: `
        <p>Visual K-Maps shine up to 4 variables, become cramped at 5–6, and break down beyond that. Electronic Design Automation (EDA) tools use tabular minimization algorithms starting with <strong>Quine–McCluskey</strong>:</p>
        <ol>
          <li>Recursively pair implicants (including don’t-cares <code>X</code>) differing in 1 bit until no more merges exist — these are the <strong>Prime Implicants (PIs)</strong>.</li>
          <li>Build the coverage table using <strong>only <code>1</code> minterms</strong>.</li>
          <li>Lock in all <strong>Essential PIs</strong> (PIs that are the sole cover of at least one minterm).</li>
          <li>Resolve any remaining cyclic chart via <strong>Petrick’s Method</strong> (multiply-out minimal POS cover into SOP, picking fewest terms then fewest literals).</li>
        </ol>`
    },
    {
      id: 15, level: 'Expert', est: '10 min', labView: 'timing', labLabel: 'Open Timing Analyzer',
      title: 'Static Timing Analysis, f_max & Slack',
      body: `
        <p>Between any launch flip-flop and capture flip-flop, a signal must leave <code>Q</code>, cross the worst-case combinational path, and settle <strong>before</strong> the next clock edge arrives:</p>
        <pre>T_clk ≥ t_clk_to_q + t_comb_max + t_setup − t_skew
f_max = 1 / (t_clk_to_q + t_comb_max + t_setup − t_skew)</pre>
        <p><strong>Setup slack</strong> (<code>T_clk − T_min</code>) tells you how much timing margin remains. Negative slack means timing fails — fix it by pipelining (shrinking <code>t_comb_max</code>), faster cells, or lowering clock frequency.</p>
        <h4>Hold Time Check (Independent of Frequency!)</h4>
        <pre>t_clk_to_q_min + t_comb_min ≥ t_hold + t_skew</pre>
        <p>Because a fast short path races into the <em>same</em> clock edge, slowing the clock <strong>never</strong> fixes a hold violation — you must insert delay buffers or fix clock skew.</p>`
    },
    {
      id: 16, level: 'Expert', est: '9 min', labView: 'timing', labLabel: 'Inspect 2-FF Sync',
      title: 'Metastability & Clock Domain Crossing',
      body: `
        <p>When an asynchronous button press or signal from another clock domain violates a flip-flop’s setup/hold window, the internal transistor feedback node can balance precariously near <code>Vdd/2</code> — a state called <strong>metastability</strong>.</p>
        <h4>The 2-FF Synchronizer</h4>
        <p>For a <strong>single-bit</strong> CDC signal, chaining two flip-flops in the destination domain gives the first FF a full clock period (<code>t_res</code>) to resolve before FF2 samples it. <strong>MTBF</strong> grows <em>exponentially</em> with <code>t_res / τ</code>.</p>
        <p><strong>Warning:</strong> Never synchronize a multi-bit bus with parallel 2-FF synchronizers — individual bits may resolve on different cycles (skew). Use a <strong>Gray-coded Async FIFO</strong> or request/acknowledge handshake instead.</p>`
    },
    {
      id: 17, level: 'Expert', est: '9 min', labView: 'verilog', labLabel: 'Open Verilog Explorer',
      title: 'Synthesizable Verilog: Blocking vs Non-Blocking',
      body: `
        <p>Unlike software executing line-by-line, Verilog models massive hardware running <em>concurrently</em>. Choosing the right assignment operator prevents notoriously sneaky mismatch bugs between simulation and silicon:</p>
        <ul>
          <li><strong>Sequential (<code>always @(posedge clk)</code> / <code>always_ff</code>):</strong> always use <strong>non-blocking (<code>&lt;=</code>)</strong>. All right-hand sides evaluate together before any register updates.</li>
          <li><strong>Combinational (<code>always @(*)</code> / <code>always_comb</code>):</strong> always use <strong>blocking (<code>=</code>)</strong> so intermediate logic evaluates immediately top-to-bottom.</li>
        </ul>
        <p><strong>Try it:</strong> Switch the Verilog Explorer to <em>Buggy RTL</em> mode and run the linter to catch blocking assignments inside sequential blocks automatically.</p>`
    },
    {
      id: 18, level: 'Expert', est: '9 min', labView: 'verilog', labLabel: 'Run RTL Bug Linter',
      title: 'Inferred Latches, Sensitivity Lists & Verification',
      body: `
        <p>When a combinational <code>always @(*)</code> block fails to assign an output on <em>every</em> path (missing <code>else</code> or missing <code>default</code> in a <code>case</code>), synthesis tools are forced to retain its old value — inserting an accidental <strong>inferred latch</strong> that wreaks havoc on static timing.</p>
        <h4>Golden RTL Checklist</h4>
        <ul>
          <li>Always assign default values at the top of <code>always_comb</code> / <code>always @(*)</code> blocks and include <code>default:</code> in every <code>case</code>.</li>
          <li>Never list partial signals manually in combinational sensitivity lists — use <code>always @(*)</code> or <code>always_comb</code>.</li>
          <li>Verify every RTL block with a <strong>self-checking testbench</strong> inspecting corner cases: reset assertion, wrap-around overflow, full/empty boundaries, and back-to-back enables.</li>
        </ul>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
