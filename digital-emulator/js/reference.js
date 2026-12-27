/* ============================================================================
   Digital Electronics & HDL Studio — Searchable Quick Reference Cheat Sheet
   ============================================================================ */
(function (global) {
  'use strict';

  global.DIGITAL_REFERENCE = [
    // Flip-Flops & Latches
    {
      cat: 'Flip-Flops',
      title: 'Characteristic Equations (SR, JK, D, T)',
      code: 'SR FF : Q(n+1) = S + R′·Q       (constraint: S·R = 0; 11 invalid!)\nJK FF : Q(n+1) = J·Q′ + K′·Q    (11 toggles Q → Q′)\nD  FF : Q(n+1) = D              (captures D on clock edge)\nT  FF : Q(n+1) = T ⊕ Q          (T=1 toggles, T=0 holds)',
      notes: 'All four flip-flops are edge-triggered (sample only on posedge or negedge CLK), unlike level-sensitive latches which are transparent while EN=1.'
    },
    {
      cat: 'Flip-Flops',
      title: 'Excitation Tables (For Designing Counters & FSMs)',
      code: 'Q → Q⁺ |  S R  |  J K  |  D  |  T\n-------+-------+-------+-----+----\n0 → 0  |  0 X  |  0 X  |  0  |  0\n0 → 1  |  1 0  |  1 X  |  1  |  1\n1 → 0  |  0 1  |  X 1  |  0  |  1\n1 → 1  |  X 0  |  X 0  |  1  |  0',
      notes: 'X = don’t care. Notice how JK offers maximum X entries, yielding the smallest combinational next-state logic.'
    },
    {
      cat: 'Flip-Flops',
      title: 'Latch vs Flip-Flop & Setup/Hold Window',
      code: 'Latch     : Level-sensitive (transparent when CLK=1 or CLK=0)\nFlip-Flop : Edge-triggered  (samples at rising ↑ or falling ↓ edge)\nt_setup   : Minimum time D must be stable BEFORE clock edge\nt_hold    : Minimum time D must stay stable AFTER clock edge\nt_clk_to_q: Propagation delay from clock edge to valid Q output',
      notes: 'Violating setup or hold time risks metastability: Q lingers between 0 and 1 before resolving unpredictably.'
    },

    // Counters & Registers
    {
      cat: 'Counters',
      title: 'Asynchronous (Ripple) vs Synchronous Counters',
      code: 'Ripple (Async) : Q_i drives CLK of FF_(i+1) → delay = N · t_pd (glitches!)\nSynchronous    : Shared CLK to all FFs    → delay = 1 · t_pd (+ gate delay)\nMOD-N counter  : Counts 0 .. N-1, needs ⌈log₂(N)⌉ flip-flops',
      notes: 'During 0111 → 1000 in a 4-bit ripple counter, Q briefly visits transient wrong states (0110 → 0100 → 0000 → 1000) before settling.'
    },
    {
      cat: 'Counters',
      title: 'Ring vs Johnson (Twisted Ring) Counters',
      code: 'Ring Counter    (N FFs): N states    (one-hot: 1000 → 0100 → 0010 → 0001)\nJohnson Counter (N FFs): 2N states   (Q₀′ fed back to D₃: 0000→1000→1100→...)',
      notes: 'Both are glitch-free and trivially decoded. Johnson counters halve the flip-flop count vs ring counters for the same modulus.'
    },
    {
      cat: 'Counters',
      title: 'Shift Register Modes (SISO, SIPO, PISO, PIPO)',
      code: 'SISO : Serial-In  Serial-Out   (delay line, N clock cycles latency)\nSIPO : Serial-In  Parallel-Out (deserializer, SPI/UART RX)\nPISO : Parallel-In Serial-Out  (serializer, SPI/UART TX)\nPIPO : Parallel-In Parallel-Out(simple N-bit register)',
      notes: 'A universal shift register combines hold, shift-left, shift-right, and parallel-load using a 4:1 MUX in front of each D flip-flop.'
    },

    // Finite State Machines
    {
      cat: 'FSMs',
      title: 'Moore vs Mealy Finite State Machines',
      code: 'Moore : Output = f(current_state)          → glitches filtered, +1 cycle latency\nMealy : Output = f(current_state, inputs)  → faster response, fewer states\nState encoding: Binary ⌈log₂S⌉ FFs | Gray (low power) | One-Hot (S FFs, fast FPGA)',
      notes: 'In Mealy machines, asynchronous input glitches can propagate directly to outputs unless registered.'
    },

    // K-Maps & Boolean Algebra
    {
      cat: 'K-Maps',
      title: 'Gray Code Ordering & Group Sizing Rules',
      code: '2-var Gray order: 00 → 01 → 11 → 10  (only 1 bit flips between neighbors!)\nValid K-Map groups: 1, 2, 4, 8, or 16 cells (must be powers of 2!)\nToroidal wrap-around: top↔bottom rows & left↔right columns are adjacent.\nCorners m0, m2, m8, m10 form a valid 4-cell group → B′·D′',
      notes: 'Each doubling of group size eliminates exactly 1 variable from the product term.'
    },
    {
      cat: 'K-Maps',
      title: 'Quine–McCluskey Exact Minimization Steps',
      code: '1. List all minterms (1s) AND don’t-cares (X) in binary.\n2. Repeatedly merge pairs differing in exactly 1 bit → Prime Implicants (PIs).\n3. Build cover chart for 1s only (ignore Xs during coverage!).\n4. Select Essential PIs (sole cover of any minterm).\n5. Solve remaining cyclic cover via Petrick’s method for minimum SOP.',
      notes: 'Unlike visual K-maps (impractical above 4–5 variables), Quine–McCluskey scales algorithmically to arbitrary widths.'
    },
    {
      cat: 'K-Maps',
      title: 'Boolean Algebra Core Laws',
      code: 'De Morgan   : (A·B)′ = A′ + B′      |  (A + B)′ = A′·B′\nConsensus   : A·B + A′·C + B·C = A·B + A′·C\nAbsorption  : A + A·B = A           |  A·(A + B) = A\nDistributive: A + B·C = (A + B)·(A + C)\nXOR identity: A ⊕ B = A′·B + A·B′   |  (A ⊕ B)′ = A·B + A′·B′',
      notes: 'A NAND gate or NOR gate alone is functionally complete (universal): any Boolean function can be built exclusively from NANDs or NORs.'
    },

    // Combinational Blocks
    {
      cat: 'Combinational',
      title: 'MUX, Decoder, Priority Encoder & Comparator',
      code: '2ⁿ:1 MUX        : n select lines route 1 of 2ⁿ inputs to Y\nn:2ⁿ Decoder    : Activates one-hot output Y[sel] when EN=1\n2ⁿ:n Pri Encoder: Outputs index of highest-active input + Valid (V) bit\n4-bit Comparator: A>B, A=B, A<B cascading MSB → LSB',
      notes: 'Any n-variable Boolean function can be implemented using a single 2ⁿ⁻¹:1 MUX (Shannon expansion) with zero extra gates.'
    },

    // Arithmetic & 7-Segment
    {
      cat: 'Arithmetic',
      title: 'Full Adder, Ripple-Carry & Carry-Lookahead (CLA)',
      code: 'Propagate : P_i = A_i ⊕ B_i        Generate : G_i = A_i · B_i\nSum       : S_i = P_i ⊕ C_i        Carry    : C_(i+1) = G_i + P_i · C_i\nExpanded  : C₁ = G₀ + P₀C₀\n            C₂ = G₁ + P₁G₀ + P₁P₀C₀\n            C₃ = G₂ + P₂G₁ + P₂P₁G₀ + P₂P₁P₀C₀',
      notes: 'Ripple-carry delay scales O(n); hierarchical Carry-Lookahead scales O(log n) at the cost of extra fan-in and gate area.'
    },
    {
      cat: 'Arithmetic',
      title: '7-Segment Display (Common Cathode vs Anode)',
      code: 'Segments clockwise: a(top), b(UR), c(LR), d(bot), e(LL), f(UL), g(mid)\nCommon Cathode (CC): Active-HIGH (1 = LED ON, common pin → GND)\nCommon Anode   (CA): Active-LOW  (0 = LED ON, common pin → VCC)',
      notes: 'For BCD decoders (0–9), input codes 10–15 are don’t-cares, enabling simpler minimal SOP expressions for a..g.'
    },

    // Timing & CDC
    {
      cat: 'Timing & CDC',
      title: 'Setup Time, Max Frequency & Hold Check',
      code: 'Setup : T_clk ≥ t_clk_to_q + t_comb_max + t_setup − t_skew\nf_max : 1 / (t_clk_to_q + t_comb_max + t_setup − t_skew)\nHold  : t_clk_to_q_min + t_comb_min ≥ t_hold + t_skew',
      notes: 'Notice: Hold time does NOT depend on clock frequency! You can slow the clock to fix setup violations, NEVER hold violations.'
    },
    {
      cat: 'Timing & CDC',
      title: 'Metastability & 2-FF Synchronizer MTBF',
      code: 'MTBF = exp(t_res / τ) / (T₀ · f_clk · f_data)\n2-FF Sync: FF1 absorbs metastability for 1 full cycle → FF2 sees clean logic.\nMulti-bit CDC: NEVER use parallel 2-FF syncs! Use Gray-coded Async FIFO or handshake.',
      notes: 'Because MTBF grows exponentially with t_res/τ, even 1 extra clock cycle increases MTBF from milliseconds to millennia.'
    },

    // Verilog / SystemVerilog RTL
    {
      cat: 'Verilog RTL',
      title: 'Blocking (=) vs Non-Blocking (<=) Rules',
      code: 'always_ff @(posedge clk)   → USE <= (non-blocking) for flip-flops/registers\nalways_comb / always @(*)  → USE =  (blocking) for combinational logic\nNEVER mix = and <= on the same signal, and NEVER drive one reg from two always blocks.',
      notes: 'Non-blocking <= evaluates all RHS expressions concurrently before scheduling LHS updates, matching physical edge-triggered hardware.'
    },
    {
      cat: 'Verilog RTL',
      title: 'Preventing Inferred Latches in RTL',
      code: '// Safe combinational pattern:\nalways_comb begin\n  y = 1\'b0;          // default assignment FIRST\n  if (sel) y = a;    // no latch even without else!\nend\n// Always include `default:` in case statements.',
      notes: 'An unintended latch holds state asynchronously, breaks static timing analysis, and causes hard-to-find silicon bugs.'
    },
    {
      cat: 'Verilog RTL',
      title: 'Verilog Sensitivity Lists & Reset Styles',
      code: 'Async reset : always @(posedge clk or negedge rst_n) if (!rst_n) q <= 0;\nSync  reset : always @(posedge clk)                  if (rst)    q <= 0;\nComb logic  : always @(*)  or  SystemVerilog always_comb',
      notes: 'Prefer active-low async reset (assert async, deassert sync) or clean synchronous reset depending on target FPGA/ASIC methodology.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
