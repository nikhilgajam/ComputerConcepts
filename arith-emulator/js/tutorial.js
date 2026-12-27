/* ============================================================================
   Computer Arithmetic, ECC & OoO Studio — 18-Lesson Academy
   NO leading numbers in titles. NO quizzes. Each lesson links to a live lab.
   Exports: window.ARITH_TUTORIAL
   ============================================================================ */
window.ARITH_TUTORIAL = [
  {
    id: 1,
    level: "Beginner",
    title: "Why Two's Complement Makes Addition Universal",
    lab: "booth",
    summary: "One hardware adder handles both unsigned and signed integers—and why -2^(n-1) needs care.",
    html: `
      <h3>Why Two's Complement Makes Addition Universal</h3>
      <p>In <em>n</em>-bit two's complement, the MSB carries weight <code>-2^(n-1)</code> while all other bits carry positive weights. That single design choice yields a unique zero and allows the exact same adder to operate on signed and unsigned values.</p>
      <pre>4-bit range: -8 (1000) ... -1 (1111), 0 (0000) ... +7 (0111)
Negate x:    -x = ~x + 1</pre>
      <div class="callout warn"><strong>Edge Case Alert:</strong> Negating <code>-8</code> in 4 bits wraps back to <code>-8</code>! That is why our Booth engine widens accumulator <code>A</code> and multiplicand <code>M</code> to <code>n + 1</code> bits before computing <code>A - M</code>.</div>`
  },
  {
    id: 2,
    level: "Beginner",
    title: "Booth's Recoding Intuition: Collapsing Runs of Ones",
    lab: "booth",
    summary: "Replacing strings of 1s like 01110 with 2^4 - 2^1 cuts add/sub operations dramatically.",
    html: `
      <h3>Booth's Recoding Intuition</h3>
      <p>Standard shift-and-add multiplication performs an addition for every <code>1</code> bit in the multiplier. Booth's algorithm observes that any contiguous run of 1s equals a single subtraction at its start and a single addition just past its end:</p>
      <pre>01110₂ = 14 = 16 - 2 = 2⁴ - 2¹
Instead of 3 additions (+8 +4 +2), Booth does 1 sub (-2) and 1 add (+16)!</pre>
      <ul>
        <li><code>(Q0, Q-1) = 10</code>: entering a run of 1s &rarr; <strong>A = A - M</strong></li>
        <li><code>(Q0, Q-1) = 01</code>: leaving a run of 1s &rarr; <strong>A = A + M</strong></li>
        <li><code>00</code> or <code>11</code>: inside a constant run &rarr; <strong>NOP</strong></li>
      </ul>
      <p>Load the <strong>Booth's Multiplier</strong> lab and try <code>M = 5, Q = 14</code> (in 6-bit or 8-bit mode) to watch the run of 1s collapse.</p>`
  },
  {
    id: 3,
    level: "Intermediate",
    title: "Arithmetic Right Shift & Signed Booth Extremes",
    lab: "booth",
    summary: "Why Booth preserves the sign bit during shifts and how (-8) × (-8) = +64 stays exact.",
    html: `
      <h3>Arithmetic Right Shift &amp; Extremes</h3>
      <p>After each add, subtract, or NOP, Booth shifts the combined register <code>[A | Q | Q-1]</code> right by 1 bit using an <strong>Arithmetic Right Shift (ARS)</strong>: the sign bit of <code>A</code> is copied back into itself, while <code>A[0]</code> shifts into <code>Q[n-1]</code> and <code>Q[0]</code> shifts into <code>Q-1</code>.</p>
      <p>Multiplying <code>(-8) × (-8)</code> in 4-bit two's complement is a classic trap for naive implementations because <code>-M = +8</code> does not fit in 4 signed bits. With a <strong>5-bit accumulator A</strong>, <code>+8 = 01000₂</code> fits cleanly and the lower 8 bits of <code>[A | Q]</code> produce <code>01000000₂ = +64</code>.</p>`
  },
  {
    id: 4,
    level: "Beginner",
    title: "Restoring Binary Division Step by Step",
    lab: "div",
    summary: "Hardware long division via shift-left, trial subtract, and rolling back when A goes negative.",
    html: `
      <h3>Restoring Binary Division</h3>
      <p>Unsigned restoring division mimics paper long division using registers <code>[A | Q]</code> (remainder | dividend/quotient) and divisor <code>M</code>:</p>
      <ol>
        <li>Shift <code>[A | Q]</code> left by 1 bit.</li>
        <li>Compute trial difference: <code>A = A - M</code>.</li>
        <li>If <code>A &ge; 0</code>, set <code>Q0 = 1</code> and keep <code>A</code>.</li>
        <li>If <code>A &lt; 0</code>, set <code>Q0 = 0</code> and <strong>restore</strong> <code>A = A + M</code>.</li>
      </ol>
      <p>After <em>n</em> steps, <code>Q</code> holds the exact quotient and <code>A</code> holds the exact remainder satisfying <code>dividend = divisor × Q + R</code>.</p>`
  },
  {
    id: 5,
    level: "Intermediate",
    title: "Eliminating Rollbacks with Non-Restoring Division",
    lab: "div",
    summary: "Algebraically merging restore + next shift into a single A + M saves up to 50% of adder ops.",
    html: `
      <h3>Non-Restoring Division</h3>
      <p>Notice what restoring division does after a negative trial <code>A - M &lt; 0</code>: it restores <code>A</code> (adds <code>M</code>), shifts left (<code>×2</code>), then subtracts <code>M</code>:</p>
      <pre>2(A + M) - M = 2A + M</pre>
      <p>Non-restoring division skips the rollback completely! If <code>A</code> is negative at the start of a step, it simply shifts left and <strong>adds M</strong>. Only if the very final remainder after step <em>n</em> is negative does it run one single fix-up <code>A = A + M</code>.</p>
      <div class="callout"><strong>Compare Live:</strong> Toggle between Restoring and Non-Restoring in the <strong>Division Lab</strong> with <code>13 ÷ 5</code> or <code>200 ÷ 13</code> and compare total add/sub operations.</div>`
  },
  {
    id: 6,
    level: "Beginner",
    title: "Breaking the Ripple-Carry Wall with Generate & Propagate",
    lab: "csa",
    summary: "Why carry propagation makes naive adders O(n) and how CLA computes carries in parallel.",
    html: `
      <h3>Generate (G) and Propagate (P)</h3>
      <p>A ripple-carry adder (RCA) must wait for each bit's carry to ripple through every prior stage (<code>2n + 1</code> gate delays). Carry-Lookahead Adders (CLA) express every carry from two local signals computable in parallel:</p>
      <pre>g_i = a_i · b_i    (bit i GENERATES a carry regardless of c_i)
p_i = a_i ⊕ b_i    (bit i PROPAGATES c_i straight through)
c_{i+1} = g_i + p_i · c_i</pre>
      <p>Expanding this recurrence lets 4-bit blocks compute carries simultaneously, turning 64-bit carry delay from <strong>129 Δ</strong> down to <strong>12 Δ</strong>.</p>`
  },
  {
    id: 7,
    level: "Intermediate",
    title: "Carry-Save Adders: Adding Three Numbers in O(1) Time",
    lab: "csa",
    summary: "Deferring carry propagation until the very end keeps each 3:2 compressor layer at 2 gate delays.",
    html: `
      <h3>Carry-Save Adders (3:2 Compressors)</h3>
      <p>When adding <em>k</em> numbers (such as partial products inside a multiplier), waiting for a full carry-propagate add at every row is painfully slow. A <strong>Carry-Save Adder (CSA)</strong> is simply <em>n</em> independent full adders running in parallel with zero horizontal carry wire:</p>
      <pre>S = x ⊕ y ⊕ z                  (sum vector, no carry!)
C = ((x·y) | (y·z) | (x·z)) << 1   (shifted carry vector)
Exact invariant:  x + y + z  ≡  S + C</pre>
      <p>Each CSA stage reduces <strong>3 rows into 2</strong> in constant <strong>O(1) = 2 Δ</strong> time regardless of whether the operands are 8 bits or 64 bits wide.</p>`
  },
  {
    id: 8,
    level: "Advanced",
    title: "Wallace Tree Reduction & Logarithmic Multipliers",
    lab: "csa",
    summary: "Stacking parallel 3:2 CSA layers compresses N partial products to 2 rows in O(log N) depth.",
    html: `
      <h3>Wallace Trees</h3>
      <p>A Wallace tree applies 3:2 CSA layers in parallel until only <strong>two rows</strong> remain (a sum vector and a carry vector), then merges them once with a fast final CLA adder:</p>
      <pre>8 rows → 6 → 4 → 3 → 2 rows   (only 4 CSA stages = 8 Δ!)
16 rows → 11 → 8 → 6 → 4 → 3 → 2 rows   (6 CSA stages = 12 Δ!)</pre>
      <p>Open the <strong>CSA &amp; Wallace Tree Lab</strong> and inspect the column-dot reduction SVG to see how 8 partial products collapse with bit-exact sum preservation.</p>`
  },
  {
    id: 9,
    level: "Beginner",
    title: "Modulo-2 Polynomial Arithmetic for CRC",
    lab: "crc",
    summary: "In GF(2), both addition and subtraction are plain XOR—making error-detection hardware blazingly fast.",
    html: `
      <h3>GF(2) Polynomial Arithmetic</h3>
      <p>Cyclic Redundancy Checks treat bit strings as polynomials over <strong>GF(2)</strong>, where coefficients are 0 or 1 and there are <em>no carries or borrows</em>:</p>
      <pre>101101  ↔  x⁵ + x³ + x² + 1
Addition == Subtraction == bitwise XOR (⊕)</pre>
      <p>To transmit a message <code>M(x)</code> with a degree-<em>r</em> generator <code>G(x)</code>, append <em>r</em> zeros, divide by <code>G(x)</code>, and append the remainder <code>R(x)</code>. The resulting frame is an <strong>exact multiple</strong> of <code>G(x)</code>.</p>`
  },
  {
    id: 10,
    level: "Intermediate",
    title: "How CRC Catches Single, Double & Burst Errors",
    lab: "crc",
    summary: "Why any error polynomial E(x) not divisible by G(x) guarantees a non-zero syndrome on receive.",
    html: `
      <h3>CRC Error-Detection Guarantees</h3>
      <p>On the wire, the receiver gets <code>T'(x) = T(x) ⊕ E(x)</code>. Dividing by <code>G(x)</code> leaves only the remainder of <code>E(x) / G(x)</code>:</p>
      <ul>
        <li><strong>Intact frame (E = 0):</strong> remainder is always <code>0x0</code>.</li>
        <li><strong>Single-bit errors:</strong> always detected if <code>G(x)</code> has at least two terms.</li>
        <li><strong>Burst errors up to degree <em>r</em>:</strong> 100% detected (e.g., CRC-32 catches every burst up to 32 bits long!).</li>
      </ul>
      <div class="callout"><strong>Note on Standards:</strong> Our lab runs direct non-reflected polynomial division (init=0) so every XOR matches textbook math. Wire formats like Ethernet CRC-32 add bit-reflection and init/final XOR <code>0xFFFFFFFF</code>.</div>`
  },
  {
    id: 11,
    level: "Intermediate",
    title: "Hamming Parity Positions & Binary Syndromes",
    lab: "hamming",
    summary: "Placing parity bits at powers of two turns the parity-check failure vector into the exact bad bit index.",
    html: `
      <h3>Why Parity Bits Live at Powers of Two</h3>
      <p>In Hamming (7,4), parity bits sit at positions <code>1 (001)</code>, <code>2 (010)</code>, and <code>4 (100)</code>. Every bit index is covered by exactly the parity bits that appear in its binary representation:</p>
      <pre>d3 sits at index 6 = 110₂ → covered by p4 (4) and p2 (2).
If d3 flips, s4=1, s2=1, s1=0 → syndrome = 110₂ = 6!</pre>
      <p>Reading <code>(s4 s2 s1)</code> as a binary integer points straight at the flipped bit with zero lookup tables.</p>`
  },
  {
    id: 12,
    level: "Advanced",
    title: "SECDED (8,4): Why Servers Add One Overall Parity Bit",
    lab: "hamming",
    summary: "How bit p0 distinguishes correctable 1-bit upsets from dangerous silent 2-bit aliasing.",
    html: `
      <h3>From SEC to SECDED</h3>
      <p>Plain Hamming (7,4) has minimum Hamming distance <code>d_min = 3</code>: it corrects 1-bit errors, but a <strong>2-bit error aliases</strong> to a valid-looking 1-bit syndrome and silently flips a <em>third</em> bit! Adding one overall even-parity bit <code>p0</code> raises distance to <code>d_min = 4</code>:</p>
      <ul>
        <li><code>syndrome ≠ 0, p_all = 1</code> &rarr; Single-bit error, safe to correct (<strong>SEC</strong>).</li>
        <li><code>syndrome = 0, p_all = 1</code> &rarr; Error in <code>p0</code> itself; data intact.</li>
        <li><code>syndrome ≠ 0, p_all = 0</code> &rarr; <strong>Double-bit error detected!</strong> Halt/alert instead of corrupting data (<strong>DED</strong>).</li>
      </ul>
      <p>Click <em>two</em> bits inside the <strong>Hamming &amp; SECDED Lab</strong> and toggle SECDED off vs on to witness aliasing firsthand.</p>`
  },
  {
    id: 13,
    level: "Intermediate",
    title: "True vs False Data Hazards: RAW, WAR & WAW",
    lab: "tomasulo",
    summary: "Why only RAW is a real dataflow dependency while WAR and WAW are naming collisions.",
    html: `
      <h3>Three Data Hazards</h3>
      <ul>
        <li><strong>RAW (Read-After-Write):</strong> True dependency. Instruction B genuinely needs A's computed value.</li>
        <li><strong>WAR (Write-After-Read):</strong> Anti-dependency. B overwrites a register A hasn't finished reading yet.</li>
        <li><strong>WAW (Write-After-Write):</strong> Output dependency. Both A and B write the same register name.</li>
      </ul>
      <p>WAR and WAW exist only because the ISA has a small fixed set of register names. <strong>Register renaming</strong> via the RAT removes both false hazards completely.</p>`
  },
  {
    id: 14,
    level: "Expert",
    title: "Tomasulo Algorithm: RAT, RS & CDB Broadcast",
    lab: "tomasulo",
    summary: "How dynamic scheduling lets fast instructions overtake slow DIVs while waking dependents via tags.",
    html: `
      <h3>Dynamic Scheduling with Tomasulo</h3>
      <p>Instead of stalling in-order pipelines on a long <code>DIV</code>, Tomasulo dispatches instructions into <strong>Reservation Stations (RS)</strong>:</p>
      <ul>
        <li>Ready operands copy directly into <code>Vj / Vk</code>.</li>
        <li>Pending operands store the producer's ROB tag in <code>Qj / Qk</code>.</li>
        <li>When any unit completes, it broadcasts <code>(tag, value)</code> on the <strong>Common Data Bus (CDB)</strong>; every waiting RS snoops and wakes immediately!</li>
      </ul>
      <p>Step through the <em>Classic WAR/WAW/RAW</em> preset in the <strong>Tomasulo Lab</strong> to watch <code>SUB</code> overtake <code>DIV</code>.</p>`
  },
  {
    id: 15,
    level: "Expert",
    title: "Reorder Buffers & Precise Exceptions",
    lab: "tomasulo",
    summary: "Execute out of order, commit strictly in order: how CPUs hide latency without breaking semantics.",
    html: `
      <h3>Out-of-Order Execution, In-Order Commit</h3>
      <p>Modern CPUs pair Tomasulo with a circular FIFO <strong>Reorder Buffer (ROB)</strong>. Results land in the ROB when broadcast on the CDB, <em>never</em> directly into the Architectural Register File (ARF).</p>
      <p>Only when the instruction at <strong>ROB head</strong> is ready does it commit into the ARF (and clear <code>RAT[dst]</code> if it is still the newest writer). If an exception or branch misprediction happens, simply flush younger ROB entries and architectural state stays spotless!</p>`
  },
  {
    id: 16,
    level: "Beginner",
    title: "Fixed-Point Q-Formats & Saturating Arithmetic",
    lab: "fixed",
    summary: "Representing fractional DSP/audio numbers with plain integer ALUs—and why clipping beats wraparound.",
    html: `
      <h3>Q-Format Fixed-Point Math</h3>
      <p>In <code>Qm.f</code> notation, a signed integer stores a value scaled by <code>2^f</code>. In <code>Q8.8</code>, the LSB step is <code>1/256 ≈ 0.00390625</code> and range spans <code>[-128, +127.996]</code>.</p>
      <div class="callout warn"><strong>Wrap vs Saturate:</strong> If audio sample <code>+100</code> adds <code>+60</code> in <code>Q8.8</code>, wraparound flips it to <strong>-96</strong> (a harsh pop/click!). Saturating arithmetic clamps cleanly to <strong>+127.996</strong>.</div>`
  },
  {
    id: 17,
    level: "Advanced",
    title: "IEEE FP32, FP16, BFloat16 & FP8 for AI Hardware",
    lab: "fixed",
    summary: "Trading mantissa precision for exponent range explains why BFloat16 dominates LLM training.",
    html: `
      <h3>Low-Precision AI Floating-Point Formats</h3>
      <p>All IEEE-style floats encode <code>(-1)^s × 1.mantissa × 2^(exp - bias)</code>, yet make radically different range-vs-precision bets:</p>
      <ul>
        <li><strong>BFloat16 (1|8|7):</strong> Truncated FP32—keeps the full <strong>10³⁸ exponent range</strong> so gradients never underflow.</li>
        <li><strong>FP16 (1|5|10):</strong> More mantissa precision, but max value is only <strong>65,504</strong> (requires loss scaling).</li>
        <li><strong>FP8 E4M3 / E5M2:</strong> Doubles throughput again—E4M3 for forward weights (max 448), E5M2 for gradients (max 57,344).</li>
      </ul>
      <p>Test tiny numbers like <code>1e-6</code> or large values like <code>100000</code> in the <strong>Fixed-Point &amp; Float Lab</strong> to see FP16 overflow while BF16 stays accurate.</p>`
  },
  {
    id: 18,
    level: "Expert",
    title: "BTB, gshare & Tournament Branch Predictors",
    lab: "branch",
    summary: "Why 2-bit hysteresis beats 1-bit on loops and how meta-predictors select local vs global history.",
    html: `
      <h3>Modern Dynamic Branch Prediction</h3>
      <p>Every branch misprediction flushes a deep pipeline (often 10–20 cycles). Hardware combines four building blocks:</p>
      <ul>
        <li><strong>BTB (Branch Target Buffer):</strong> Caches target addresses so taken branches don't wait for decode.</li>
        <li><strong>2-Bit Saturating Counter:</strong> Strong/Weak states absorb one loop-exit anomaly instead of mispredicting twice.</li>
        <li><strong>gshare:</strong> XORs the Global History Register (GHR) with PC bits to learn cross-branch correlations and alternating patterns.</li>
        <li><strong>Tournament Predictor:</strong> Uses a 2-bit meta-counter per PC to dynamically choose between local 2-bit and gshare!</li>
      </ul>
      <p>Try the <em>Alternating Branch</em> and <em>Mixed Loop + Data Branch</em> presets in the <strong>Branch Predictor Lab</strong> to compare accuracy and flush-penalty cycles.</p>`
  }
];
