/* ============================================================================
   Quantum Computing Studio — Searchable Quick Reference Cheat Sheet
   ============================================================================ */
(function (global) {
  'use strict';

  global.QUANTUM_REFERENCE = [
    {
      cat: 'Dirac & Math',
      title: 'Qubit Statevector & Normalization',
      code: '|ψ⟩ = α|0⟩ + β|1⟩ = [ α, β ]ᵀ\n|α|² + |β|² = 1\nBloch form: |ψ⟩ = cos(θ/2)|0⟩ + e^(iφ) sin(θ/2)|1⟩',
      notes: 'α, β ∈ ℂ are probability amplitudes. Global phase e^(iγ)|ψ⟩ is unobservable; relative phase φ determines interference.'
    },
    {
      cat: 'Dirac & Math',
      title: 'Bloch Sphere Coordinates',
      code: 'x = sin(θ) cos(φ) = 2 Re(α*β)\ny = sin(θ) sin(φ) = 2 Im(α*β)\nz = cos(θ)        = |α|² - |β|²',
      notes: 'North pole |0⟩ = (0,0,1), South pole |1⟩ = (0,0,-1), |+⟩ = (1,0,0), |−⟩ = (-1,0,0), |+i⟩ = (0,1,0), |−i⟩ = (0,-1,0).'
    },
    {
      cat: 'Dirac & Math',
      title: 'Born Rule & Measurement Collapse',
      code: 'P(k) = |⟨k|ψ⟩|² = |c_k|²\n|ψ′⟩ = (Π_k |ψ⟩) / √P(k)',
      notes: 'Measuring a qubit projects the statevector onto the observed eigenstate and renormalizes the remaining amplitudes.'
    },
    {
      cat: 'Dirac & Math',
      title: 'Tensor Product (Multi-Qubit Basis)',
      code: '|0⟩ ⊗ |1⟩ = |01⟩ = [0, 1, 0, 0]ᵀ\ndim(n qubits) = 2ⁿ  (4 qubits → 16, 50 qubits → 1.1×10¹⁵)',
      notes: 'This studio uses big-endian ordering: |q0 q1 … q_{n-1}⟩ with q0 as the most significant bit.'
    },
    {
      cat: 'Single-Qubit Gates',
      title: 'Pauli Gates (X, Y, Z)',
      code: 'X = [[0, 1], [1, 0]]    // Bit flip (π around X)\nY = [[0,-i], [i, 0]]    // Bit + phase flip (π around Y)\nZ = [[1, 0], [0,-1]]    // Phase flip (π around Z)',
      notes: 'All Pauli gates are Hermitian and unitary: X² = Y² = Z² = I. Note XYZ = iI, H·X·H = Z, and H·Z·H = X.'
    },
    {
      cat: 'Single-Qubit Gates',
      title: 'Hadamard Gate (H)',
      code: 'H = (1/√2) [[1,  1], [1, -1]]\nH|0⟩ = |+⟩ = (|0⟩+|1⟩)/√2\nH|1⟩ = |−⟩ = (|0⟩-|1⟩)/√2',
      notes: 'Self-inverse (H·H = I). Switches between computational (Z) and superposition (X) bases: H·X·H = Z, H·Z·H = X.'
    },
    {
      cat: 'Single-Qubit Gates',
      title: 'Phase Gates (S, S†, T, T†)',
      code: 'S = diag(1, i)          // π/2 Z-rotation (S² = Z)\nT = diag(1, e^(iπ/4))   // π/4 Z-rotation (T² = S)\nS† = diag(1,-i),  T† = diag(1, e^(-iπ/4))',
      notes: 'Clifford gates (H, S, CNOT) can be simulated efficiently on classical PCs. Adding T yields universal quantum computing.'
    },
    {
      cat: 'Single-Qubit Gates',
      title: 'Rotation Gates (Rx, Ry, Rz)',
      code: 'Rx(θ) = exp(-iθX/2) = [[cos θ/2, -i sin θ/2], [-i sin θ/2, cos θ/2]]\nRy(θ) = exp(-iθY/2) = [[cos θ/2, -sin θ/2],   [sin θ/2,    cos θ/2]]\nRz(θ) = exp(-iθZ/2) = [[e^(-iθ/2), 0], [0, e^(iθ/2)]]',
      notes: 'Factor of θ/2 reflects the SU(2) double cover of SO(3): rotating by 2π introduces a global phase of -1.'
    },
    {
      cat: 'Multi-Qubit Gates',
      title: 'CNOT, CZ & SWAP',
      code: 'CNOT |c, t⟩ = |c, t ⊕ c⟩\nCZ   |c, t⟩ = (-1)^(c·t) |c, t⟩\nSWAP |a, b⟩ = |b, a⟩ = CNOT₀₁·CNOT₁₀·CNOT₀₁',
      notes: 'CZ is symmetric between control and target. Conjugating CNOT target with H converts CNOT into CZ.'
    },
    {
      cat: 'Multi-Qubit Gates',
      title: 'Toffoli (CCX) Gate',
      code: 'CCX |c1, c2, t⟩ = |c1, c2, t ⊕ (c1 ∧ c2)⟩',
      notes: 'Universal for classical reversible computing (implements NAND with ancilla |1⟩). Decomposes into 6 CNOTs + 7 T/T† gates.'
    },
    {
      cat: 'Entanglement',
      title: 'Four Bell States (Maximally Entangled)',
      code: '|Φ⁺⟩ = (|00⟩ + |11⟩)/√2   |Φ⁻⟩ = (|00⟩ - |11⟩)/√2\n|Ψ⁺⟩ = (|01⟩ + |10⟩)/√2   |Ψ⁻⟩ = (|01⟩ - |10⟩)/√2',
      notes: 'Form an orthonormal basis for 2 qubits. Every Bell state has single-qubit reduced purity Tr(ρ²) = 0.5 and concurrence C = 1.'
    },
    {
      cat: 'Entanglement',
      title: 'Partial Trace, Purity & Concurrence',
      code: 'ρ_A = Tr_B(|ψ⟩⟨ψ|)\nPurity: P = Tr(ρ_A²)  ∈ [0.5, 1.0]\nEntropy: S(ρ_A) = -Σ λᵢ log₂(λᵢ)  ∈ [0, 1] bit\nConcurrence (2Q): C = 2 |c00·c11 - c01·c10|',
      notes: 'Pure product state → P = 1, S = 0, C = 0. Maximally entangled Bell pair → P = 0.5, S = 1, C = 1.'
    },
    {
      cat: 'Entanglement',
      title: 'GHZ vs W Three-Qubit States',
      code: '|GHZ₃⟩ = (|000⟩ + |111⟩)/√2\n|W₃⟩   = (|001⟩ + |010⟩ + |100⟩)/√3',
      notes: 'GHZ loses all entanglement if one qubit is traced out. W retains bipartite entanglement between the remaining pair.'
    },
    {
      cat: 'Algorithms',
      title: 'Grover’s Search & Amplitude Amplification',
      code: 'Oracle:    O|x⟩ = (-1)^[x=w] |x⟩\nDiffusion: D = 2|s⟩⟨s| - I  (inversion about mean)\nOptimal steps: k ≈ ⌊(π/4) √N⌋',
      notes: 'Each Grover iteration rotates the state by 2·arcsin(1/√N) toward the marked item. Stepping past k* over-rotates and lowers probability!'
    },
    {
      cat: 'Algorithms',
      title: 'Deutsch–Jozsa Algorithm',
      code: 'Init: |0⟩⊗n |1⟩ → H⊗(n+1) → U_f → H⊗n (input)\nP(|0…0⟩) = 1.0  ⇔ f is Constant\nP(|0…0⟩) = 0.0  ⇔ f is Balanced',
      notes: 'Uses phase kickback from |−⟩ ancilla to decide global function property in 1 quantum query (vs 2^(n-1)+1 classical worst-case).'
    },
    {
      cat: 'Algorithms',
      title: 'Quantum Teleportation Protocol',
      code: '1. Bell pair on (q1, q2)\n2. Alice: CNOT(q0, q1), H(q0), measure m0, m1\n3. Bob: if m1=1 apply X; if m0=1 apply Z',
      notes: 'Moves an unknown state |ψ⟩ without cloning it. Requires 2 classical bits, so no faster-than-light communication is possible.'
    },
    {
      cat: 'Error Correction',
      title: 'Three-Qubit Bit-Flip Code',
      code: 'Encode: |0⟩→|000⟩, |1⟩→|111⟩\nStabilizers: Z₀Z₁, Z₁Z₂\nSyndromes: 00→I, 10→X₀, 11→X₁, 01→X₂',
      notes: 'Distance d=3 corrects any single X error (t = ⌊(d-1)/2⌋ = 1). Two X errors fool the syndrome and cause a logical error!'
    },
    {
      cat: 'Error Correction',
      title: 'No-Cloning Theorem & Decoherence (T1/T2)',
      code: 'No unitary U satisfies U|ψ⟩|0⟩ = |ψ⟩|ψ⟩ for all |ψ⟩.\nT1: Energy relaxation |1⟩ → |0⟩  (e^(-t/T1))\nT2: Dephasing / coherence decay  (T2 ≤ 2·T1)',
      notes: 'Quantum error correction encodes into entangled subspaces instead of copying states, projecting errors via stabilizer parity checks.'
    },
    {
      cat: 'Hardware & QFT',
      title: 'Quantum Fourier Transform (QFT)',
      code: 'QFT|j⟩ = (1/√N) Σ_{k=0}^{N-1} e^(2πi j k / N) |k⟩\nGates: O(n²)  vs Classical FFT: O(n·2ⁿ)',
      notes: 'Maps periodicity in computational basis amplitudes into sharp constructive interference peaks in frequency space.'
    },
    {
      cat: 'Hardware & QFT',
      title: 'Shor’s Factoring Reduction',
      code: '1. Pick 1 < a < N with gcd(a, N) = 1\n2. Find period r where a^r ≡ 1 (mod N) via QFT\n3. If r even & a^(r/2) ≢ -1 (mod N):\n   factors = gcd(a^(r/2) ± 1, N)',
      notes: 'Breaks RSA by converting integer factoring into period finding, giving an exponential speedup over known classical algorithms.'
    }
  ];
})(window);
