/* ============================================================================
   Quantum Computing Studio — 18-Lesson Beginner-to-Expert Curriculum
   (No leading numbers in titles, no quizzes, direct Live Lab links.)
   ============================================================================ */
(function (global) {
  'use strict';

  global.QUANTUM_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'bloch', labLabel: 'Open Bloch Sphere Lab',
      title: 'Qubits, Superposition & Dirac Notation',
      body: `
        <p>A classical bit is strictly <code>0</code> or <code>1</code>. A <strong>qubit</strong> lives in a two-dimensional complex vector space, so it can occupy a linear combination (superposition) of both basis states simultaneously:</p>
        <pre>|ψ⟩ = α|0⟩ + β|1⟩    where α, β ∈ ℂ  and  |α|² + |β|² = 1</pre>
        <h4>Reading Ket Notation</h4>
        <ul>
          <li><code>|0⟩ = [1, 0]ᵀ</code> and <code>|1⟩ = [0, 1]ᵀ</code> are the computational (Z-basis) eigenstates.</li>
          <li>The squares <code>|α|²</code> and <code>|β|²</code> give the Born-rule probabilities of measuring 0 or 1.</li>
          <li>Because amplitudes are <em>complex</em>, waves can cancel (destructive interference) as well as reinforce (constructive interference).</li>
        </ul>
        <p>Try applying <code>H</code> on <code>|0⟩</code> in the <strong>Bloch Sphere Lab</strong> to create the equal superposition <code>|+⟩ = (|0⟩ + |1⟩)/√2</code>.</p>`
    },
    {
      id: 2, level: 'Beginner', est: '7 min', labView: 'bloch', labLabel: 'Explore Bloch Geometry',
      title: 'The Bloch Sphere & Relative Phase',
      body: `
        <p>Any pure single-qubit state can be mapped onto the surface of a unit sphere using two angles <code>θ ∈ [0, π]</code> (polar latitude) and <code>φ ∈ [0, 2π)</code> (azimuthal longitude):</p>
        <pre>|ψ⟩ = cos(θ/2)|0⟩ + e^(iφ) sin(θ/2)|1⟩
x = sin θ cos φ,   y = sin θ sin φ,   z = cos θ</pre>
        <h4>Global vs Relative Phase</h4>
        <ul>
          <li><strong>Global phase</strong> multiplies the whole state (<code>e^(iγ)|ψ⟩</code>) and leaves every measurement probability identical.</li>
          <li><strong>Relative phase</strong> <code>φ</code> rotates the Bloch vector around the equator. It does not change Z-basis probabilities, but it completely flips X- and Y-basis interference!</li>
        </ul>
        <p>Drag the <code>θ</code> and <code>φ</code> sliders in the Bloch Sphere Lab, then apply <code>H</code> to see how relative phase converts into a measurable bit flip.</p>`
    },
    {
      id: 3, level: 'Beginner', est: '7 min', labView: 'bloch', labLabel: 'Test Single-Qubit Gates',
      title: 'Pauli Gates, Hadamard & Rotations',
      body: `
        <p>Every noise-free quantum gate is a <strong>unitary matrix</strong> (<code>U†U = I</code>), meaning it preserves vector length and is always reversible.</p>
        <h4>Essential Single-Qubit Gates</h4>
        <ul>
          <li><code>X</code> (bit flip): 180° rotation around the X-axis, swapping <code>|0⟩ ↔ |1⟩</code>.</li>
          <li><code>Y</code> (bit + phase flip): 180° rotation around Y.</li>
          <li><code>Z</code> (phase flip): 180° rotation around Z, mapping <code>|1⟩ → -|1⟩</code>.</li>
          <li><code>H</code> (Hadamard): 180° rotation around <code>(X+Z)/√2</code>; swaps Z- and X-bases (<code>H·H = I</code>, <code>H·X·H = Z</code>).</li>
          <li><code>S</code> and <code>T</code>: π/2 and π/4 phase rotations around Z (<code>T² = S</code>, <code>S² = Z</code>).</li>
        </ul>
        <pre>H = (1/√2) [ 1   1 ]      Z = [ 1   0 ]      X = [ 0   1 ]
           [ 1  -1 ]          [ 0  -1 ]          [ 1   0 ]</pre>`
    },
    {
      id: 4, level: 'Beginner', est: '6 min', labView: 'bloch', labLabel: 'Inspect Phase & Angles',
      title: 'Born Rule Measurement & Collapse',
      body: `
        <p>Measurement is the only irreversible step in a standard quantum circuit. Observing a qubit in the computational basis yields outcome <code>k ∈ {0, 1}</code> with probability <code>P(k) = |c_k|²</code>.</p>
        <h4>State Collapse</h4>
        <p>Immediately after reading <code>0</code>, the superposition is gone—the qubit is strictly in <code>|0⟩</code>. Measuring it a second time in the same basis gives <code>0</code> with 100% certainty.</p>
        <p>In the <strong>Circuit Composer</strong>, click <em>Sample 1000 Shots</em> to watch empirical histogram counts converge toward exact Born-rule probabilities.</p>`
    },
    {
      id: 5, level: 'Beginner', est: '7 min', labView: 'circuit', labLabel: 'Open Circuit Composer',
      title: 'Tensor Products & Multi-Qubit Spaces',
      body: `
        <p>Adding just one qubit <em>doubles</em> the statevector dimension. Two qubits live in a 4-dimensional space spanned by <code>|00⟩, |01⟩, |10⟩, |11⟩</code>; <code>n</code> qubits require <code>2ⁿ</code> complex amplitudes.</p>
        <pre>|a⟩ ⊗ |b⟩ = [ a0·b0, a0·b1, a1·b0, a1·b1 ]ᵀ</pre>
        <h4>Big-Endian Ordering</h4>
        <p>In this studio, <code>|q0 q1 … q_{n-1}⟩</code> places <code>q0</code> on the left as the most significant bit. So basis index <code>|10⟩</code> means <code>q0 = 1</code> and <code>q1 = 0</code>.</p>
        <p>At just 53 qubits, a full statevector holds over 9 quadrillion complex numbers—beyond the RAM of a single workstation.</p>`
    },
    {
      id: 6, level: 'Beginner', est: '7 min', labView: 'circuit', labLabel: 'Place CNOT & Toffoli',
      title: 'Controlled Gates, SWAP & Reversibility',
      body: `
        <p>Single-qubit gates alone can never entangle qubits. You need at least one two-qubit entangling gate such as <code>CNOT</code> or <code>CZ</code>.</p>
        <ul>
          <li><code>CNOT(c, t)</code>: flips target <code>t</code> if and only if control <code>c = 1</code>.</li>
          <li><code>CZ(a, b)</code>: adds a <code>-1</code> phase only to the <code>|11⟩</code> amplitude (symmetric!).</li>
          <li><code>SWAP(a, b)</code>: exchanges the quantum states of wires <code>a</code> and <code>b</code>.</li>
          <li><code>Toffoli (CCX)</code>: flips target when <em>both</em> controls equal <code>1</code>; universal for classical reversible logic.</li>
        </ul>
        <p>Open the Circuit Composer and build a 3-qubit circuit using <code>H</code>, <code>CNOT</code>, and <code>CCX</code> while stepping column by column.</p>`
    },
    {
      id: 7, level: 'Intermediate', est: '8 min', labView: 'entangle', labLabel: 'Open Bell States Lab',
      title: 'Quantum Entanglement & the Four Bell States',
      body: `
        <p>A multi-qubit state is <strong>entangled</strong> if it cannot be factored as a tensor product <code>|ψ_A⟩ ⊗ |ψ_B⟩</code>. The canonical maximally entangled 2-qubit basis consists of the four Bell states:</p>
        <pre>|Φ⁺⟩ = (|00⟩ + |11⟩)/√2      |Φ⁻⟩ = (|00⟩ − |11⟩)/√2
|Ψ⁺⟩ = (|01⟩ + |10⟩)/√2      |Ψ⁻⟩ = (|01⟩ − |10⟩)/√2</pre>
        <h4>Why They Matter</h4>
        <p>In <code>|Φ⁺⟩</code>, neither qubit has a definite individual state, yet measuring qubit 0 instantly determines qubit 1—with 100% correlation even if separated by kilometers.</p>
        <p>Note that entanglement alone cannot transmit messages faster than light because each marginal outcome is still a completely random 50/50 coin flip.</p>`
    },
    {
      id: 8, level: 'Intermediate', est: '8 min', labView: 'entangle', labLabel: 'Inspect Density Matrix',
      title: 'Reduced Density Matrices, Purity & Concurrence',
      body: `
        <p>To examine one qubit inside an entangled pair, we mathematically trace out its partner to obtain the <strong>reduced density matrix</strong> <code>ρ_A = Tr_B(|ψ⟩⟨ψ|)</code>.</p>
        <h4>Quantifying Entanglement</h4>
        <ul>
          <li><strong>Purity <code>Tr(ρ_A²)</code>:</strong> Equals <code>1.0</code> for a pure separable qubit and drops to <code>0.5</code> for a maximally entangled qubit (a completely mixed coin!).</li>
          <li><strong>Von Neumann Entropy <code>S(ρ_A)</code>:</strong> <code>0</code> bits when separable; <code>1.0</code> bit when maximally entangled.</li>
          <li><strong>Concurrence <code>C = 2|c00·c11 − c01·c10|</code>:</strong> Exact 2-qubit entanglement measure from <code>0</code> (product) to <code>1</code> (Bell state).</li>
        </ul>
        <p>Compare <code>|++⟩</code> against <code>|Φ⁺⟩</code> and <code>|W₃⟩</code> in the Entanglement Lab to see the matrix off-diagonals vanish.</p>`
    },
    {
      id: 9, level: 'Intermediate', est: '7 min', labView: 'entangle', labLabel: 'Compare GHZ & W States',
      title: 'Multipartite Entanglement: GHZ vs W States',
      body: `
        <p>With three or more qubits, entanglement splits into distinct inequivalent classes. The two most famous families are:</p>
        <pre>|GHZ₃⟩ = (|000⟩ + |111⟩)/√2
|W₃⟩   = (|001⟩ + |010⟩ + |100⟩)/√3</pre>
        <h4>Fragility Under Qubit Loss</h4>
        <ul>
          <li>If one qubit of <code>|GHZ₃⟩</code> is lost or measured in Z, the remaining pair collapses into a classical mixture (zero entanglement left).</li>
          <li>If one qubit of <code>|W₃⟩</code> is measured as <code>0</code>, the remaining two qubits remain in a maximally entangled <code>|Ψ⁺⟩</code> Bell pair!</li>
        </ul>`
    },
    {
      id: 10, level: 'Intermediate', est: '8 min', labView: 'dj', labLabel: 'Open Deutsch–Jozsa Lab',
      title: 'Phase Kickback & the Deutsch–Jozsa Algorithm',
      body: `
        <p><strong>Phase kickback</strong> is the workhorse trick behind most quantum algorithms: when an ancilla sits in <code>|−⟩ = (|0⟩ − |1⟩)/√2</code>, flipping it via <code>|y ⊕ f(x)⟩</code> leaves the ancilla unchanged and kicks a <code>(-1)^(f(x))</code> phase straight onto the input register!</p>
        <pre>H⊗(n+1) |0…0⟩|1⟩  →  U_f  →  H⊗n (input register)</pre>
        <h4>Exponential Separation (Oracle Model)</h4>
        <ul>
          <li>If <code>f(x)</code> is <strong>constant</strong>, all amplitudes interfere constructively at <code>|0…0⟩</code> → <code>P(|0…0⟩) = 1.0000</code>.</li>
          <li>If <code>f(x)</code> is <strong>balanced</strong>, every pair cancels destructively at <code>|0…0⟩</code> → <code>P(|0…0⟩) = 0.0000</code>.</li>
        </ul>
        <p>Test both oracle families in the Deutsch–Jozsa Lab and watch destructive interference erase <code>|0…0⟩</code> in a single query.</p>`
    },
    {
      id: 11, level: 'Intermediate', est: '9 min', labView: 'grover', labLabel: 'Run Grover’s Search',
      title: 'Grover’s Search & Amplitude Amplification',
      body: `
        <p>Finding one marked item in an unstructured list of <code>N = 2ⁿ</code> elements requires <code>O(N)</code> classical queries. Grover’s algorithm solves it in <code>O(√N)</code> queries by combining two reflections:</p>
        <ol>
          <li><strong>Phase Oracle <code>O</code>:</strong> Negates the amplitude of the marked state <code>|w⟩ → -|w⟩</code>.</li>
          <li><strong>Diffusion Operator <code>D = 2|s⟩⟨s| - I</code>:</strong> Inverts every amplitude around the mean, amplifying <code>|w⟩</code> while shrinking unmarked items.</li>
        </ol>
        <pre>Optimal iterations:  k* ≈ ⌊(π / 4) √N⌋</pre>
        <p>For <code>n = 3</code> (<code>N = 8</code>), <code>k* = 2</code> yields <strong>94.5%</strong> probability. Step to iteration 3 in the Grover Lab to see over-rotation drop the probability!</p>`
    },
    {
      id: 12, level: 'Intermediate', est: '8 min', labView: 'teleport', labLabel: 'Step Through Teleportation',
      title: 'Quantum Teleportation & No-Cloning',
      body: `
        <p>Because the <strong>No-Cloning Theorem</strong> forbids copying an unknown quantum state <code>α|0⟩ + β|1⟩</code>, moving it across a room requires destroying the original while recreating it elsewhere—using one shared Bell pair and two classical bits.</p>
        <pre>1. Share |Φ⁺⟩ between Alice (q1) and Bob (q2)
2. Alice applies CNOT(q0, q1), H(q0) and measures (m0, m1)
3. Bob applies X^(m1) then Z^(m0) to recover |ψ⟩ exactly</pre>
        <p>Verify in the Teleportation Lab that <code>|⟨ψ_in|ψ_bob⟩|² = 1.0000</code> for every single one of the four random measurement outcomes.</p>`
    },
    {
      id: 13, level: 'Expert', est: '8 min', labView: 'circuit', labLabel: 'Build Clifford+T Circuit',
      title: 'Universal Gate Sets & Clifford+T',
      body: `
        <p>You do not need continuous arbitrary-angle rotations to build a universal quantum computer. By the <strong>Solovay–Kitaev theorem</strong>, any unitary can be approximated to precision <code>ε</code> using only <code>O(log^c(1/ε))</code> gates from a finite discrete set.</p>
        <h4>Clifford vs Non-Clifford</h4>
        <ul>
          <li>The <strong>Clifford group</strong> (<code>H, S, CNOT</code>) generates entanglement and Bell states, yet any Clifford-only circuit can be simulated efficiently in polynomial time on a classical computer (Gottesman–Knill theorem).</li>
          <li>Adding the single non-Clifford <code>T</code> gate (<code>π/4</code> phase) unlocks full universal quantum computation—and explains why fault-tolerant hardware spends most of its overhead distilling magic <code>T</code> states.</li>
        </ul>`
    },
    {
      id: 14, level: 'Expert', est: '8 min', labView: 'qec', labLabel: 'Explore T1/T2 Noise Curves',
      title: 'Decoherence, T1/T2 Times & Quantum Noise',
      body: `
        <p>Real superconducting, trapped-ion, and neutral-atom qubits continuously interact with their environment, causing two fundamental relaxation processes:</p>
        <ul>
          <li><strong><code>T1</code> (Amplitude Damping / Energy Relaxation):</strong> Excited state <code>|1⟩</code> decays to <code>|0⟩</code> like <code>e^(-t/T1)</code>.</li>
          <li><strong><code>T2</code> (Dephasing / Coherence Time):</strong> Off-diagonal superposition phase randomizes like <code>e^(-t/T2)</code>.</li>
        </ul>
        <pre>Fundamental physical bound:   T2 ≤ 2 · T1</pre>
        <p>Every quantum circuit must finish well before <code>T2</code>—or rely on active quantum error correction to reset entropy faster than noise injects it.</p>`
    },
    {
      id: 15, level: 'Expert', est: '9 min', labView: 'qec', labLabel: 'Inject Errors in Bit-Flip Code',
      title: 'Three-Qubit Bit-Flip Code & Stabilizer Syndromes',
      body: `
        <p>If you cannot copy a qubit, how do you protect it? By encoding one logical qubit into an entangled subspace of multiple physical qubits:</p>
        <pre>|0_L⟩ = |000⟩,   |1_L⟩ = |111⟩   ⇒   α|000⟩ + β|111⟩</pre>
        <h4>Measuring Parity Without Collapsing α, β</h4>
        <p>Two stabilizer checks—<code>Z₀Z₁</code> and <code>Z₁Z₂</code>—ask whether neighboring qubits <em>agree</em>, without ever revealing if they are 0 or 1. The syndrome uniquely identifies any single-qubit <code>X</code> flip:</p>
        <pre>00 → no error    10 → q0    11 → q1    01 → q2</pre>
        <p>Try injecting <strong>two</strong> errors in the Error Correction Lab to observe the distance-3 failure threshold (<code>t = ⌊(d−1)/2⌋ = 1</code>).</p>`
    },
    {
      id: 16, level: 'Expert', est: '9 min', labView: 'qft', labLabel: 'Visualize 3-Qubit QFT',
      title: 'The Quantum Fourier Transform (QFT)',
      body: `
        <p>The QFT is the exact quantum analogue of the Discrete Fourier Transform, mapping computational amplitudes into winding phase frequencies:</p>
        <pre>QFT|j⟩ = (1/√N) Σ_{k=0}^{N-1} e^(2πi j k / N) |k⟩</pre>
        <h4>Exponential Gate Savings</h4>
        <ul>
          <li>Classical FFT computes all <code>2ⁿ</code> outputs in <code>O(n·2ⁿ)</code> operations.</li>
          <li>The QFT circuit performs the exact same matrix using only <code>O(n²)</code> Hadamard and controlled-phase gates!</li>
        </ul>
        <p>The catch: you cannot read out all <code>2ⁿ</code> amplitudes—you sample one outcome. So QFT shines whenever the answer is concentrated in a few sharp interference peaks, like periodicity.</p>`
    },
    {
      id: 17, level: 'Expert', est: '9 min', labView: 'qft', labLabel: 'Run Period-Finding Demo',
      title: 'Shor’s Algorithm & Modular Period Finding',
      body: `
        <p>Factoring a large composite integer <code>N = p·q</code> reduces cleanly to finding the multiplicative order (period) <code>r</code> of a random base <code>a</code> modulo <code>N</code>:</p>
        <pre>a^r ≡ 1 (mod N)   ⇒   (a^(r/2) − 1)(a^(r/2) + 1) ≡ 0 (mod N)</pre>
        <h4>Classical + Quantum Partnership</h4>
        <ul>
          <li>The quantum computer prepares <code>|x⟩|a^x mod N⟩</code>, measures the second register to isolate a periodic comb of stride <code>r</code>, and runs <strong>QFT</strong> to peak at multiples of <code>M/r</code>.</li>
          <li>Classical continued fractions extract <code>r</code>, and Euclid’s algorithm computes <code>gcd(a^(r/2) ± 1, N)</code> to reveal the prime factors!</li>
        </ul>
        <p>Test <code>N = 15</code> and <code>N = 21</code> with different bases <code>a</code> in the QFT &amp; Shor’s Lab.</p>`
    },
    {
      id: 18, level: 'Expert', est: '8 min', labView: 'qec', labLabel: 'Review Fault-Tolerance Lab',
      title: 'Fault Tolerance, Surface Codes & NISQ Reality',
      body: `
        <p>Practical large-scale quantum computers require error rates far below physical hardware noise (~10⁻³ per two-qubit gate). The leading blueprint today is the <strong>2D Surface Code</strong>, achieving a high fault-tolerance threshold (~1%) using only nearest-neighbor parity checks.</p>
        <h4>Where the Field Stands</h4>
        <ul>
          <li><strong>Logical qubits</strong> combine hundreds to thousands of physical qubits to suppress errors exponentially as code distance grows.</li>
          <li><strong>Quantum advantage targets</strong> focus on quantum chemistry, materials simulation, combinatorial optimization, and post-quantum cryptography transitions (lattice-based ML-KEM / ML-DSA).</li>
        </ul>
        <p>You now have an end-to-end working mental model—from complex amplitudes on the Bloch sphere to entanglement entropy, amplitude amplification, teleportation, stabilizers, and Shor’s factoring pipeline.</p>`
    }
  ];
})(window);
