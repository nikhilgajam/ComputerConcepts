/* ============================================================================
   Discrete Math & Linear Algebra Studio — Searchable Reference Cheat Sheet
   ============================================================================ */
(function (global) {
  'use strict';

  global.MATH_REFERENCE = [
    // Logic
    {
      cat: 'Logic',
      title: 'Core Connectives & Truth Conditions',
      code: '¬P     (NOT)  : true iff P is false\nP ∧ Q  (AND)  : true iff both P, Q true\nP ∨ Q  (OR)   : true iff at least one true\nP ⊕ Q  (XOR)  : true iff P ≠ Q\nP → Q  (IMP)  : false ONLY when P=T, Q=F  (≡ ¬P ∨ Q)\nP ↔ Q  (IFF)  : true iff P = Q',
      notes: 'Vacuous truth: when P is false, P → Q is always true! Precedence: ¬ > ∧ > ⊕ > ∨ > → > ↔.'
    },
    {
      cat: 'Logic',
      title: 'Essential Logical Equivalences',
      code: 'De Morgan       : ¬(P ∧ Q) ≡ ¬P ∨ ¬Q   |   ¬(P ∨ Q) ≡ ¬P ∧ ¬Q\nContrapositive  : P → Q ≡ ¬Q → ¬P      (NOT the converse Q → P!)\nImplication Law : P → Q ≡ ¬P ∨ Q\nDistributive    : P ∧ (Q ∨ R) ≡ (P ∧ Q) ∨ (P ∧ R)\nAbsorption      : P ∨ (P ∧ Q) ≡ P      |   P ∧ (P ∨ Q) ≡ P\nDouble Negation : ¬¬P ≡ P',
      notes: 'Always check equivalence by comparing truth tables or rewriting into CNF / DNF normal forms.'
    },
    {
      cat: 'Logic',
      title: 'Quantifiers & Negation Rules',
      code: '¬(∀x P(x)) ≡ ∃x ¬P(x)    ("not all" = "some not")\n¬(∃x P(x)) ≡ ∀x ¬P(x)    ("none" = "all not")\n∀x ∃y P(x,y)  ≠  ∃y ∀x P(x,y)  (order matters!)',
      notes: 'Think of ∀ as a giant AND over the domain, and ∃ as a giant OR. De Morgan explains the negation flips.'
    },
    // Sets & Relations
    {
      cat: 'Sets & Relations',
      title: 'Set Identities & Cardinality',
      code: 'A ∪ B = {x : x∈A or x∈B}     A ∩ B = {x : x∈A and x∈B}\nA \\ B = {x : x∈A and x∉B}    A △ B = (A \\ B) ∪ (B \\ A)\nAᶜ    = U \\ A                |P(A)| = 2^|A|\n|A ∪ B| = |A| + |B| − |A ∩ B|\n|A ∪ B ∪ C| = |A|+|B|+|C| − |A∩B|−|A∩C|−|B∩C| + |A∩B∩C|',
      notes: 'Power set P(A) contains all subsets including ∅ and A itself. Inclusion–Exclusion prevents double-counting overlaps.'
    },
    {
      cat: 'Sets & Relations',
      title: 'Binary Relation Properties',
      code: 'Reflexive     : ∀a, (a,a) ∈ R\nIrreflexive   : ∀a, (a,a) ∉ R\nSymmetric     : (a,b) ∈ R ⇒ (b,a) ∈ R\nAntisymmetric : (a,b) & (b,a) ∈ R ⇒ a = b\nTransitive    : (a,b) & (b,c) ∈ R ⇒ (a,c) ∈ R\nEquivalence   : Reflexive + Symmetric + Transitive  (partitions S!)\nPartial Order : Reflexive + Antisymmetric + Transitive (poset/DAG)',
      notes: 'Watch out: a relation can be BOTH symmetric AND antisymmetric (e.g., identity {(a,a)}) or NEITHER!'
    },
    // Combinatorics
    {
      cat: 'Combinatorics',
      title: 'Permutations, Combinations & Stars & Bars',
      code: 'Factorial         : n! = 1·2·…·n  (0! = 1)\nPermutations      : P(n,r) = n! / (n−r)!        (order matters)\nCombinations      : C(n,r) = n! / (r!(n−r)!)    (order ignored)\nStars & Bars (≥0) : C(n+k−1, k−1)               (empty bins OK)\nStars & Bars (≥1) : C(n−1, k−1)                 (each bin ≥ 1)\nDerangements (!n) : n! Σ (−1)^i / i! ≈ n! / e   (no fixed points)',
      notes: 'Pascal identity: C(n,k) = C(n−1,k−1) + C(n−1,k). Row sum: Σ C(n,k) = 2ⁿ.'
    },
    {
      cat: 'Combinatorics',
      title: 'Pigeonhole Principle & Birthday Paradox',
      code: 'Pigeonhole : n items in k bins ⇒ some bin holds ≥ ⌈n/k⌉ items\nBirthday   : P(match in n people) = 1 − Π_{i=0}^{n−1} (365−i)/365\n             n = 23 → 50.73%   |   n = 50 → 97.04%   |   n = 70 → 99.92%',
      notes: 'General collision rule (hash tables / crypto): expect a collision around √(π·M/2) ≈ 1.25·√M samples.'
    },
    {
      cat: 'Combinatorics',
      title: 'Master Theorem for Recurrences',
      code: 'T(n) = a·T(n/b) + f(n),  let c = log_b(a)\nCase 1: f(n) = O(n^{c−ε})       ⇒ T(n) = Θ(n^c)\nCase 2: f(n) = Θ(n^c log^k n)   ⇒ T(n) = Θ(n^c log^{k+1} n)\nCase 3: f(n) = Ω(n^{c+ε})       ⇒ T(n) = Θ(f(n))',
      notes: 'Binary Search: a=1,b=2,f=1 → O(log n). Merge Sort: a=2,b=2,f=n → O(n log n). Karatsuba: a=3,b=2,f=n → O(n^1.585).'
    },
    // Number Theory
    {
      cat: 'Number Theory',
      title: 'Euclidean GCD, Bézout & Modular Inverse',
      code: 'gcd(a,b) = gcd(b, a mod b)\nlcm(a,b) = |a·b| / gcd(a,b)\nBézout   : ∃ integers x,y such that a·x + b·y = gcd(a,b)\nInverse  : a⁻¹ mod m exists ⇔ gcd(a,m) = 1  (x mod m from Bézout)',
      notes: 'Extended Euclid runs in O(log min(a,b)) time and powers RSA key generation and modular division.'
    },
    {
      cat: 'Number Theory',
      title: 'Fermat, Euler & Chinese Remainder Theorem',
      code: "Euler Totient : φ(n) = n · Π_{p|n} (1 − 1/p)   (# of 1..n coprime to n)\nFermat Little : p prime, p∤a ⇒ a^{p−1} ≡ 1 (mod p)\nEuler Theorem : gcd(a,n)=1   ⇒ a^{φ(n)} ≡ 1 (mod n)\nCRT           : x ≡ a_i (mod m_i), pairwise coprime m_i\n                x = (Σ a_i · M_i · M_i⁻¹) mod M,   M = Π m_i, M_i = M/m_i",
      notes: 'CRT guarantees a unique solution modulo M. Used in RSA speedup, secret sharing, and fast big-int math.'
    },
    // Probability
    {
      cat: 'Probability',
      title: 'Axioms, Conditional Probability & Bayes',
      code: 'P(A ∪ B) = P(A) + P(B) − P(A ∩ B)\nP(A | B) = P(A ∩ B) / P(B)       (assuming P(B) > 0)\nIndep    : P(A ∩ B) = P(A)·P(B)\nBayes    : P(H | E) = P(E | H)·P(H) / P(E)\n           P(E) = P(E|H)P(H) + P(E|¬H)P(¬H)',
      notes: 'Base-rate fallacy: even a 99% accurate test produces mostly false positives if the condition is rare (e.g., 1% prior → 16.7% posterior!).'
    },
    {
      cat: 'Probability',
      title: 'Core Probability Distributions',
      code: 'Binomial B(n,p) : P(X=k) = C(n,k) p^k (1−p)^{n−k}  | E=np,  Var=np(1−p)\nPoisson Pois(λ) : P(X=k) = e^{−λ} λ^k / k!         | E=λ,   Var=λ\nNormal N(μ,σ²)  : f(x) = (1/(σ√2π)) e^{−(x−μ)²/2σ²} | E=μ,   Var=σ²\n68-95-99.7 Rule : ±1σ = 68.3%, ±2σ = 95.4%, ±3σ = 99.7%',
      notes: 'Poisson approximates Binomial when n is large and p is small (λ = np). Central Limit Theorem pulls sample means to Normal!'
    },
    // Linear Algebra
    {
      cat: 'Linear Algebra',
      title: 'Vectors, Dot Product, Norms & Projections',
      code: 'u·v = Σ u_i v_i = ||u||·||v||·cos(θ)\n||u||₂ = √(Σ u_i²)   |   ||u||₁ = Σ |u_i|   |   ||u||_∞ = max |u_i|\nproj_v(u) = ((u·v) / (v·v)) · v\n2D cross : u × v = u_x·v_y − u_y·v_x  (signed parallelogram area)',
      notes: 'Dot product = 0 ⇔ orthogonal (90°). Cosine similarity in ML/RAG is simply the normalized dot product!'
    },
    {
      cat: 'Linear Algebra',
      title: 'Rank-Nullity, Determinant & Matrix Inverse',
      code: 'Rank–Nullity : rank(A) + nullity(A) = # columns (n)\n2×2 det      : det([[a,b],[c,d]]) = ad − bc  (signed area scale!)\n2×2 inverse  : (1/(ad−bc)) · [[d, −b], [−c, a]]\nInvertible   : det(A) ≠ 0 ⇔ rank(A) = n ⇔ RREF(A) = I_n\nOrthogonal   : QᵀQ = I ⇒ Q⁻¹ = Qᵀ, |det(Q)| = 1',
      notes: 'Multiplying matrices composes linear transformations right-to-left: (AB)x = A(Bx). Transpose flips: (AB)ᵀ = BᵀAᵀ.'
    },
    {
      cat: 'Linear Algebra',
      title: 'Eigenvalues, Eigenvectors & SVD/PCA',
      code: 'Eigen eq   : A·v = λ·v   (v ≠ 0 stays on its own span!)\nChar poly  : det(A − λI) = 0   (2×2: λ² − tr(A)λ + det(A) = 0)\nShortcuts  : Σλ_i = trace(A)   |   Πλ_i = det(A)\nDiagonalize: A = P·Λ·P⁻¹   ⇒   A^k = P·Λ^k·P⁻¹\nSVD (any)  : A = U·Σ·Vᵀ   (rotate → scale along axes → rotate)',
      notes: 'Symmetric matrices always have real eigenvalues and orthogonal eigenvectors. PCA finds top eigenvectors of covariance matrix!'
    },
    // Graph Theory
    {
      cat: 'Graph Theory',
      title: 'Handshaking, Trees, Bipartite & Euler',
      code: 'Handshaking : Σ deg(v) = 2|E|  (# of odd-degree vertices is always even!)\nTree        : Connected + acyclic ⇔ |E| = |V| − 1 (any 2 imply the 3rd)\nBipartite   : 2-colorable ⇔ contains NO odd-length cycles\nEuler Circ  : Connected + 0 odd-degree vertices (visit every EDGE once)\nEuler Path  : Connected + exactly 2 odd-degree vertices\nPlanar      : V − E + F = 2  (K₅ and K₃,₃ are non-planar!)',
      notes: 'Don’t confuse Euler (every edge once — easy check!) with Hamilton (every vertex once — NP-complete!).'
    }
  ];
})(window);
