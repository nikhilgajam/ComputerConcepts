/* ============================================================================
   Discrete Math & Linear Algebra Studio — 18-Lesson Curriculum
   Beginner → Expert (NO leading numbers in titles; UI renders index badges)
   ============================================================================ */
(function (global) {
  'use strict';

  global.MATH_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'logic', labLabel: 'Open Logic Lab',
      title: 'Propositional Logic & Truth Tables',
      body: `
        <p>Every <code>if</code> statement, CPU logic gate, SQL <code>WHERE</code> clause, and formal proof rests on <strong>propositional logic</strong>: combining statements that are strictly <em>True (T)</em> or <em>False (F)</em>.</p>
        <h4>The Six Essential Connectives</h4>
        <ul>
          <li><code>¬P</code> (NOT): flips truth value.</li>
          <li><code>P ∧ Q</code> (AND): true only when <strong>both</strong> are true.</li>
          <li><code>P ∨ Q</code> (OR): true when <strong>at least one</strong> is true (inclusive OR).</li>
          <li><code>P ⊕ Q</code> (XOR): true when they <strong>differ</strong>.</li>
          <li><code>P → Q</code> (Implies): false <strong>only</strong> when <code>P=T, Q=F</code> (a broken promise!).</li>
          <li><code>P ↔ Q</code> (Iff): true when both share the same truth value.</li>
        </ul>
        <h4>Classifying Formulas</h4>
        <p>A <strong>tautology</strong> is true on every row (e.g., <code>P ∨ ¬P</code>). A <strong>contradiction</strong> is false on every row (<code>P ∧ ¬P</code>). Most real conditions are <strong>contingencies</strong>.</p>
        <p><strong>Try it:</strong> Open the <strong>Logic Lab</strong> and test <code>!(P &amp; Q) &lt;-&gt; (!P | !Q)</code> — watch every row light up <code>T</code> to prove De Morgan’s Law!</p>`
    },
    {
      id: 2, level: 'Beginner', est: '7 min', labView: 'logic', labLabel: 'Explore Logic Lab',
      title: 'Predicate Logic, Quantifiers & Proofs',
      body: `
        <p>Propositional logic can’t express “for every integer <code>n</code>” or “there exists a prime greater than 100.” <strong>Predicate logic</strong> adds variables and two quantifiers:</p>
        <ul>
          <li><strong>Universal (<code>∀x P(x)</code>):</strong> true if <code>P(x)</code> holds for <em>every</em> element in the domain (like a giant <code>AND</code>).</li>
          <li><strong>Existential (<code>∃x P(x)</code>):</strong> true if <code>P(x)</code> holds for <em>at least one</em> element (like a giant <code>OR</code>).</li>
        </ul>
        <h4>Quantifier Order Matters!</h4>
        <pre>∀x ∃y (x + y = 0)   → TRUE   (every number x has its own inverse y = −x)
∃y ∀x (x + y = 0)   → FALSE  (no single y cancels every x simultaneously)</pre>
        <h4>Negating Quantifiers (Generalized De Morgan)</h4>
        <ul>
          <li><code>¬(∀x P(x)) ≡ ∃x ¬P(x)</code> — to disprove “all birds fly,” find <strong>one</strong> penguin!</li>
          <li><code>¬(∃x P(x)) ≡ ∀x ¬P(x)</code> — to disprove “some bug exists,” prove <strong>every</strong> input passes.</li>
        </ul>`
    },
    {
      id: 3, level: 'Beginner', est: '8 min', labView: 'logic', labLabel: 'Verify Inference Rules',
      title: 'Proof Techniques (Direct, Contradiction, Induction)',
      body: `
        <p>Testing a million inputs doesn’t prove an algorithm always works. Mathematical proofs give 100% certainty across <em>infinite</em> inputs.</p>
        <h4>The Four Workhorse Proof Templates</h4>
        <ol>
          <li><strong>Direct Proof:</strong> Assume <code>P</code>, apply definitions/algebra, arrive at <code>Q</code>.</li>
          <li><strong>Contrapositive:</strong> Prove <code>¬Q → ¬P</code> instead (logically identical to <code>P → Q</code>!).</li>
          <li><strong>Contradiction:</strong> Assume <code>P ∧ ¬Q</code> and derive something impossible (e.g., proving <code>√2</code> is irrational or there are infinitely many primes).</li>
          <li><strong>Mathematical Induction:</strong> Prove a <em>Base Case</em> (<code>n=0</code> or <code>1</code>) and an <em>Inductive Step</em> (<code>P(k) ⇒ P(k+1)</code>) — like knocking down an infinite row of dominoes.</li>
        </ol>
        <pre>Example (Gauss Sum): 1 + 2 + … + n = n(n+1)/2
Base (n=1): 1 = 1(2)/2 ✓
Step: Assume true for k. Add (k+1):
      k(k+1)/2 + (k+1) = (k+1)(k+2)/2 ✓</pre>
        <p>Check the <strong>Classic Inference Rules</strong> in the Logic Lab (Modus Ponens, Modus Tollens, Contrapositive) to see each rule verified as a tautology.</p>`
    },
    {
      id: 4, level: 'Beginner', est: '7 min', labView: 'sets', labLabel: 'Open Sets & Venn Lab',
      title: 'Set Theory, Power Sets & Cardinality',
      body: `
        <p>A <strong>set</strong> is an unordered collection of distinct elements. Databases, type systems, permissions, and probability sample spaces are all sets under the hood.</p>
        <h4>Core Operations</h4>
        <ul>
          <li><code>A ∪ B</code> (Union): elements in A, B, or both.</li>
          <li><code>A ∩ B</code> (Intersection): elements in <em>both</em> A and B.</li>
          <li><code>A \\ B</code> (Difference): elements in A but <em>not</em> in B.</li>
          <li><code>A △ B</code> (Symmetric Difference): in A or B, <strong>not both</strong> (like XOR!).</li>
          <li><code>Aᶜ = U \\ A</code> (Complement): everything in universe <code>U</code> outside A.</li>
        </ul>
        <h4>Power Sets &amp; Cardinality</h4>
        <p>The <strong>power set</strong> <code>𝒫(A)</code> contains every subset of <code>A</code>. If <code>|A| = n</code>, then <code>|𝒫(A)| = 2ⁿ</code> (because each element makes a binary yes/no choice!). That’s why brute-forcing subsets takes exponential <code>O(2ⁿ)</code> time.</p>
        <p>Open the <strong>Sets &amp; Venn Lab</strong> to toggle between 2-set and 3-set interactive Venn diagrams and inspect exact computed regions.</p>`
    },
    {
      id: 5, level: 'Intermediate', est: '8 min', labView: 'sets', labLabel: 'Check Relation Properties',
      title: 'Relations, Equivalence & Partial Orders',
      body: `
        <p>A <strong>binary relation</strong> <code>R</code> on a set <code>S</code> is simply a subset of pairs <code>S × S</code>. Relational databases, git commit DAGs, and modular congruence are all relations.</p>
        <h4>The Five Structural Properties</h4>
        <ul>
          <li><strong>Reflexive:</strong> every element relates to itself: <code>(a,a) ∈ R</code>.</li>
          <li><strong>Irreflexive:</strong> no element relates to itself: <code>(a,a) ∉ R</code>.</li>
          <li><strong>Symmetric:</strong> arrows are always two-way: <code>(a,b) ∈ R ⇒ (b,a) ∈ R</code>.</li>
          <li><strong>Antisymmetric:</strong> no two-way arrows between distinct elements.</li>
          <li><strong>Transitive:</strong> shortcuts exist: <code>(a,b), (b,c) ∈ R ⇒ (a,c) ∈ R</code>.</li>
        </ul>
        <h4>Two Superstar Families</h4>
        <p><strong>Equivalence Relation</strong> (Reflexive + Symmetric + Transitive) partitions <code>S</code> into disjoint <em>equivalence classes</em> (e.g., equality <code>=</code>, or <code>mod m</code>).<br/>
        <strong>Partial Order</strong> (Reflexive + Antisymmetric + Transitive) models hierarchies and dependencies (e.g., <code>≤</code>, subset <code>⊆</code>, or topological sort on a DAG).</p>`
    },
    {
      id: 6, level: 'Intermediate', est: '7 min', labView: 'sets', labLabel: 'Open Sets Lab',
      title: 'Functions (Injective, Surjective, Bijective)',
      body: `
        <p>A <strong>function</strong> <code>f: A → B</code> assigns <em>every</em> input in domain <code>A</code> to <em>exactly one</em> output in codomain <code>B</code>. Understanding the three mapping types explains hashing, compression, and cryptography.</p>
        <ul>
          <li><strong>Injective (One-to-One):</strong> different inputs always yield different outputs (<code>f(x)=f(y) ⇒ x=y</code>). No collisions! Requires <code>|A| ≤ |B|</code>.</li>
          <li><strong>Surjective (Onto):</strong> every element of codomain <code>B</code> is hit at least once. Requires <code>|A| ≥ |B|</code>.</li>
          <li><strong>Bijective (Invertible):</strong> both injective <em>and</em> surjective! Creates a perfect 1-to-1 pairing with an exact inverse <code>f⁻¹: B → A</code>. Requires <code>|A| = |B|</code>.</li>
        </ul>
        <pre>Hash function  (2^256 inputs → 2^128 outputs): CANNOT be injective → collisions exist!
AES-128 block  (128-bit → 128-bit with key):  MUST be bijective → decryptable!</pre>
        <p>Bijections are also the secret weapon of counting: to count a hard set <code>A</code>, find a bijection to an easy set <code>B</code>.</p>`
    },
    {
      id: 7, level: 'Beginner', est: '8 min', labView: 'combo', labLabel: 'Open Combinatorics Lab',
      title: 'Counting Principles, Permutations & Combinations',
      body: `
        <p>Every counting problem boils down to two questions: <strong>Does order matter?</strong> and <strong>Is repetition allowed?</strong></p>
        <h4>Core Exact Formulas</h4>
        <ul>
          <li><strong>Product Rule:</strong> independent choices multiply (e.g., 26 letters × 10 digits = 260 codes).</li>
          <li><strong>Permutations <code>P(n,r) = n! / (n−r)!</code>:</strong> ordered arrangements without repetition (e.g., 1st/2nd/3rd place podium).</li>
          <li><strong>Combinations <code>C(n,r) = n! / (r!(n−r)!)</code>:</strong> unordered selections (e.g., poker hands, choosing 3 team members from 10: <code>C(10,3) = 120</code>).</li>
          <li><strong>Stars &amp; Bars:</strong> placing <code>n</code> identical items into <code>k</code> distinct bins gives <code>C(n+k−1, k−1)</code> (empty allowed) or <code>C(n−1, k−1)</code> (non-empty).</li>
        </ul>
        <p>Our <strong>Combinatorics Lab</strong> uses exact JavaScript <code>BigInt</code> arithmetic — zero floating-point rounding even for <code>50!</code> or <code>C(60, 20)</code>!</p>`
    },
    {
      id: 8, level: 'Intermediate', est: '7 min', labView: 'combo', labLabel: 'Try Pigeonhole & Birthday',
      title: 'Pigeonhole Principle & Inclusion-Exclusion',
      body: `
        <p>The <strong>Pigeonhole Principle</strong> sounds obvious yet proves astonishing theorems: if you place <code>n</code> items into <code>k</code> boxes, at least one box holds <strong>at least <code>⌈n/k⌉</code> items</strong>.</p>
        <ul>
          <li>Among 13 people, at least 2 share a birth month.</li>
          <li>No lossless compressor can shrink <em>every</em> file (fewer short bitstrings than long ones!).</li>
          <li>Any hash function mapping arbitrary keys into a fixed table must have collisions.</li>
        </ul>
        <h4>The Birthday Paradox</h4>
        <p>With just <strong>23 people</strong> in a room, there are <code>C(23,2) = 253</code> pairs! The probability that at least two share a birthday crosses <strong>50.73%</strong>. That’s why cryptographic hashes need <code>2n</code> bits to get <code>n</code>-bit collision resistance.</p>
        <h4>Inclusion–Exclusion Principle</h4>
        <p>Stop double-counting overlapping sets: <code>|A ∪ B| = |A| + |B| − |A ∩ B|</code>. It generalizes to counting <strong>derangements</strong> (<code>!n ≈ n!/e</code>): permutations where nobody gets their own hat back.</p>`
    },
    {
      id: 9, level: 'Intermediate', est: '9 min', labView: 'combo', labLabel: 'Open Recurrences View',
      title: 'Recurrences & Master Theorem Intuition',
      body: `
        <p>A <strong>recurrence relation</strong> defines a sequence or algorithm runtime in terms of smaller inputs. Divide-and-conquer algorithms naturally create recurrences of the form:</p>
        <pre>T(n) = a · T(n/b) + f(n)     (a subproblems of size n/b, combine cost f(n))</pre>
        <h4>The Master Theorem Tug-of-War</h4>
        <p>Compare the <em>branching growth at the leaves</em> (<code>n^(log_b a)</code>) against the <em>work done at the root</em> (<code>f(n)</code>):</p>
        <ul>
          <li><strong>Leaves win:</strong> <code>T(n) = Θ(n^(log_b a))</code> — e.g., Karatsuba multiplication.</li>
          <li><strong>Tie:</strong> <code>T(n) = Θ(n^(log_b a) log n)</code> — e.g., Merge Sort (<code>2T(n/2)+n → Θ(n log n)</code>), Binary Search (<code>T(n/2)+1 → Θ(log n)</code>).</li>
          <li><strong>Root wins:</strong> <code>T(n) = Θ(f(n))</code> — top level dominates total runtime.</li>
        </ul>
        <p>For linear recurrences like Fibonacci (<code>F(n)=F(n−1)+F(n−2)</code>), matrix exponentiation jumps to <code>F(n)</code> in <code>O(log n)</code> time instead of <code>O(φⁿ)</code>!</p>`
    },
    {
      id: 10, level: 'Intermediate', est: '10 min', labView: 'num', labLabel: 'Open Number Theory Lab',
      title: 'Modular Arithmetic, Primes & CRT',
      body: `
        <p>Modular arithmetic is “clock arithmetic”: <code>a ≡ b (mod m)</code> means <code>m</code> divides <code>(a − b)</code>. It powers hash tables, checksums, Diffie-Hellman, RSA, and elliptic curves.</p>
        <h4>Three Fundamental Tools</h4>
        <ul>
          <li><strong>Sieve of Eratosthenes:</strong> finds all primes up to <code>N</code> in <code>O(N log log N)</code> by crossing off multiples starting at <code>p²</code>.</li>
          <li><strong>Extended Euclidean Algorithm:</strong> computes <code>gcd(a,b)</code> and Bézout integers <code>x, y</code> such that <code>ax + by = gcd(a,b)</code>. When <code>gcd(a,m)=1</code>, <code>x mod m</code> is the <strong>modular inverse <code>a⁻¹</code></strong>!</li>
          <li><strong>Euler’s Totient <code>φ(n)</code>:</strong> counts integers in <code>1..n</code> coprime to <code>n</code>. For prime <code>p</code>, <code>φ(p)=p−1</code>; for RSA modulus <code>pq</code>, <code>φ(pq)=(p−1)(q−1)</code>.</li>
        </ul>
        <h4>Chinese Remainder Theorem (CRT)</h4>
        <p>For pairwise coprime moduli <code>m₁, …, mₖ</code>, any system <code>x ≡ aᵢ (mod mᵢ)</code> has a <strong>unique solution mod <code>M = Πmᵢ</code></strong>. Try <code>x≡2 mod 3, x≡3 mod 5, x≡2 mod 7</code> in the Number Theory Lab → <code>x = 23 (mod 105)</code>!</p>`
    },
    {
      id: 11, level: 'Beginner', est: '7 min', labView: 'prob', labLabel: 'Open Probability Lab',
      title: 'Probability Axioms & Conditional Probability',
      body: `
        <p>Probability assigns weights to outcomes obeying Kolmogorov’s three axioms: (1) <code>P(A) ≥ 0</code>, (2) <code>P(Ω) = 1</code>, and (3) disjoint events add: <code>P(A ∪ B) = P(A) + P(B)</code>.</p>
        <h4>Conditioning Shrinks the Universe</h4>
        <p>Knowing event <code>B</code> occurred throws away every outcome outside <code>B</code> and renormalizes:</p>
        <pre>P(A | B) = P(A ∩ B) / P(B)      ⇒      P(A ∩ B) = P(A | B) · P(B)</pre>
        <ul>
          <li><strong>Independence:</strong> knowing <code>B</code> teaches you nothing about <code>A</code>: <code>P(A | B) = P(A)</code>, equivalently <code>P(A ∩ B) = P(A)·P(B)</code>.</li>
          <li><strong>Law of Total Probability:</strong> split <code>P(E)</code> across mutually exclusive cases: <code>P(E) = P(E|H)P(H) + P(E|¬H)P(¬H)</code>.</li>
        </ul>
        <p><strong>Trap:</strong> <em>Mutually exclusive</em> events (nonzero probability) are <strong>never</strong> independent — if one happens, the other becomes impossible!</p>`
    },
    {
      id: 12, level: 'Intermediate', est: '9 min', labView: 'prob', labLabel: 'Explore 1,000-Dot Bayes Grid',
      title: "Bayes' Theorem & Base-Rate Fallacy",
      body: `
        <p>Bayes’ Theorem is the mathematically optimal rule for updating beliefs when new evidence arrives:</p>
        <pre>P(H | E) =  P(E | H) · P(H)  /  [ P(E | H)·P(H) + P(E | ¬H)·P(¬H) ]</pre>
        <h4>Why Intuition Fails: The Medical Test Paradox</h4>
        <p>Suppose a rare disease affects <strong>1%</strong> of people (<code>Prior = 0.01</code>). A test is <strong>99% sensitive</strong> and has a <strong>5% false positive rate</strong>. You test positive — what is your chance of having the disease?</p>
        <p>Most people guess ~95%. The real answer is <strong>16.67%</strong>! Why? Out of 1,000 people:</p>
        <ul>
          <li>10 are sick → ~10 test positive (<strong>True Positives</strong>).</li>
          <li>990 are healthy → ~50 test positive (<strong>False Positives</strong>)!</li>
          <li>So only <code>10 / (10 + 50) ≈ 16.7%</code> of positives are actually sick.</li>
        </ul>
        <p>Open the <strong>Probability &amp; Bayes Lab</strong> and inspect the <strong>1,000-dot Natural Frequency Grid</strong> to see this instantly with your own eyes!</p>`
    },
    {
      id: 13, level: 'Intermediate', est: '9 min', labView: 'prob', labLabel: 'Plot Distributions Live',
      title: 'Discrete & Continuous Distributions',
      body: `
        <p>A <strong>random variable</strong> maps outcomes to numbers. Three distributions show up everywhere in engineering, A/B testing, and machine learning:</p>
        <ul>
          <li><strong>Binomial <code>B(n, p)</code>:</strong> # of successes in <code>n</code> independent coin flips with success probability <code>p</code>. Mean <code>np</code>, Variance <code>np(1−p)</code>.</li>
          <li><strong>Poisson <code>Pois(λ)</code>:</strong> # of random arrivals in a fixed interval (requests/sec, bugs/page). Mean = Variance = <code>λ</code>.</li>
          <li><strong>Normal <code>𝒩(μ, σ²)</code>:</strong> the classic bell curve! 68% within <code>±1σ</code>, 95% within <code>±2σ</code>, 99.7% within <code>±3σ</code>. Continuous — probability is the <em>area under the curve</em>, not the height at a single point!</li>
        </ul>
        <p><strong>Central Limit Theorem (CLT):</strong> average almost <em>any</em> independent samples, and the distribution of the sample mean converges to a Normal bell curve as <code>n</code> grows.</p>`
    },
    {
      id: 14, level: 'Intermediate', est: '9 min', labView: 'graph', labLabel: 'Open Graph Explorer',
      title: 'Graph Theory Foundations & Euler/Hamilton',
      body: `
        <p>Graphs <code>G = (V, E)</code> model networks, compilers (CFGs), social connections, routing, and dependencies.</p>
        <h4>Core Structural Theorems</h4>
        <ul>
          <li><strong>Handshaking Lemma:</strong> <code>Σ deg(v) = 2|E|</code> — every edge adds 2 to the total degree sum, so odd-degree vertices always come in pairs!</li>
          <li><strong>Trees:</strong> a graph with <code>|V|</code> vertices is a tree iff it is connected and has <code>|E| = |V| − 1</code> (no cycles).</li>
          <li><strong>Bipartite Graphs:</strong> vertices split into 2 sets with edges only across sides ⇔ 2-colorable ⇔ <strong>no odd-length cycles</strong>!</li>
          <li><strong>Eulerian vs Hamiltonian:</strong> An <em>Eulerian</em> tour crosses every <strong>edge</strong> once (check odd degrees: 0 = circuit, 2 = path). A <em>Hamiltonian</em> tour visits every <strong>vertex</strong> once (famously NP-complete!).</li>
        </ul>
        <p>Test <code>K₅</code>, <code>K₃,₃</code>, <code>C₅</code>, the <code>Petersen Graph</code>, and <code>House Graph</code> in the <strong>Graph Theory Explorer</strong>.</p>`
    },
    {
      id: 15, level: 'Beginner', est: '8 min', labView: 'vec2d', labLabel: 'Open 2D Vectors Lab',
      title: 'Vectors, Norms, Dot Product & Projections',
      body: `
        <p>In CS and ML, a <strong>vector</strong> is both a geometric arrow in space and an ordered list of features/embeddings.</p>
        <h4>Length, Similarity &amp; Shadow</h4>
        <ul>
          <li><strong>Euclidean Norm (L₂):</strong> <code>||u|| = √(u₁² + u₂² + … + uₙ²)</code> — straight-line length.</li>
          <li><strong>Dot Product:</strong> <code>u · v = Σ uᵢvᵢ = ||u|| ||v|| cos(θ)</code>. Positive = same general direction, <code>0</code> = orthogonal (90°), negative = opposite.</li>
          <li><strong>Cosine Similarity:</strong> <code>(u·v) / (||u|| ||v||)</code> — powers modern semantic search &amp; LLM vector databases!</li>
          <li><strong>Projection:</strong> <code>proj_v(u) = ((u·v)/(v·v)) v</code> — the perpendicular shadow of <code>u</code> cast onto <code>v</code>.</li>
        </ul>
        <p>In 2D, the <strong>2D cross product</strong> <code>u_x v_y − u_y v_x</code> gives the <em>signed area</em> of the parallelogram spanned by <code>u</code> and <code>v</code>.</p>`
    },
    {
      id: 16, level: 'Intermediate', est: '9 min', labView: 'vec2d', labLabel: 'Transform the 2D Grid Live',
      title: 'Matrices as Linear Transformations',
      body: `
        <p>Stop thinking of a matrix as just a static box of numbers. A matrix is a <strong>geometric action</strong> that warps space while keeping grid lines parallel, evenly spaced, and the origin pinned at <code>(0,0)</code>!</p>
        <h4>The Secret to Reading Any 2×2 Matrix</h4>
        <pre>A = [ a  b ]    →   Column 1 [a, c]ᵀ is where î = (1,0) lands!
    [ c  d ]        Column 2 [b, d]ᵀ is where ĵ = (0,1) lands!</pre>
        <p>Once you know where basis vectors <code>î</code> and <code>ĵ</code> land, <em>every</em> vector follows: <code>A(xî + yĵ) = x(Aî) + y(Aĵ)</code>.</p>
        <ul>
          <li><strong>Matrix Multiplication <code>AB</code></strong> simply means “apply transformation <code>B</code> first, then <code>A</code>.” That’s why <code>AB ≠ BA</code> in general (rotate-then-shear ≠ shear-then-rotate!).</li>
          <li><strong>Open the 2D Transform Lab</strong> and click Rotation 45°, Shear, Reflection, and Singular Collapse to watch the grid morph in real time!</li>
        </ul>`
    },
    {
      id: 17, level: 'Advanced', est: '10 min', labView: 'matrix', labLabel: 'Run Exact RREF & Inverse',
      title: 'Determinants, RREF, Rank & Nullity',
      body: `
        <p>When a matrix transforms space, how much does it scale area/volume — and does it crush dimensions down to zero?</p>
        <ul>
          <li><strong>Determinant (<code>det(A)</code>):</strong> the signed area/volume scale factor! If <code>det(A) &lt; 0</code>, space was flipped inside-out. If <code>det(A) = 0</code>, space collapsed onto a lower dimension — <strong>no inverse exists</strong> because you can’t un-flatten a pancake!</li>
          <li><strong>Gaussian Elimination → RREF:</strong> three reversible row operations (Swap, Scale, Add multiple) simplify any system <code>Ax = b</code> into Reduced Row Echelon Form.</li>
          <li><strong>Rank &amp; Nullity:</strong> <code>rank(A)</code> counts pivot columns (dimension of the output space). <code>nullity(A)</code> counts free columns (dimension crushed to <code>0</code>).</li>
        </ul>
        <pre>Rank–Nullity Theorem:   rank(A) + nullity(A) = # of columns</pre>
        <p>Use the <strong>Matrix Lab</strong> to compute exact rational RREF with a full step-by-step row-operation log, determinant, rank, and verified inverse <code>A·A⁻¹ = I</code>!</p>`
    },
    {
      id: 18, level: 'Expert', est: '11 min', labView: 'matrix', labLabel: 'Plot Live Eigenvectors',
      title: 'Eigenvalues, Eigenvectors, SVD & Why CS Loves Them',
      body: `
        <p>Most vectors get knocked off their line when you apply a matrix <code>A</code>. An <strong>eigenvector</strong> is a special nonzero direction that only gets <em>stretched or flipped</em> — never rotated off its span:</p>
        <pre>A · v = λ · v      (v = eigenvector,  λ = stretch factor / eigenvalue)</pre>
        <h4>Finding Them</h4>
        <p>Rewrite as <code>(A − λI)v = 0</code>. For a nonzero <code>v</code> to exist, the matrix must squash space: <code>det(A − λI) = 0</code>. Notice two effortless sanity checks: <code>Σλᵢ = trace(A)</code> and <code>Πλᵢ = det(A)</code>!</p>
        <h4>Why CS &amp; AI Cannot Live Without Them</h4>
        <ul>
          <li><strong>PageRank:</strong> Google’s web importance score is literally the dominant eigenvector of the web link matrix!</li>
          <li><strong>PCA (Dimensionality Reduction):</strong> top eigenvectors of the covariance matrix capture the directions of maximum variance.</li>
          <li><strong>SVD (<code>A = UΣVᵀ</code>):</strong> works on <em>any rectangular matrix</em>! Powers recommender systems, image compression, LoRA fine-tuning, and latent semantic indexing.</li>
          <li><strong>Graph Spectral Clustering &amp; Physics:</strong> eigenvalues reveal graph cuts, vibration modes, and Markov chain convergence rates.</li>
        </ul>
        <p>Open the <strong>Matrix Lab</strong> with preset <code>[[2,1],[1,2]]</code> to see <code>λ₁ = 3</code> along <code>(1,1)</code> and <code>λ₂ = 1</code> along <code>(−1,1)</code> plotted right on the Cartesian plane!</p>`
    }
  ];
})(window);
