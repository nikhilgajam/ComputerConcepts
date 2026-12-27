/* ============================================================================
   PL & Type Theory Studio — 18-Lesson Beginner-to-Expert Curriculum
   Exposes window.PL_TUTORIAL (NO leading numbers in titles, NO quizzes)
   ============================================================================ */
(function (global) {
  'use strict';

  global.PL_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'paradigms', labLabel: 'Open Language Matrix',
      title: 'Syntax, Semantics & Language Design',
      body: `
        <p>Every programming language separates <strong>syntax</strong> (how valid programs look as text/ASTs) from <strong>semantics</strong> (what programs actually mean when executed).</p>
        <h4>Three Classic Ways to Specify Semantics</h4>
        <ul>
          <li><strong>Operational Semantics:</strong> Defines meaning as step-by-step abstract machine transitions (small-step <code>e → e'</code> or big-step <code>e ⇓ v</code>).</li>
          <li><strong>Denotational Semantics:</strong> Maps syntax into mathematical objects such as functions or domains.</li>
          <li><strong>Axiomatic Semantics:</strong> Specifies behavior via logical pre/post-conditions (Hoare triples <code>{P} C {Q}</code>).</li>
        </ul>
        <p>Compare how 10 real-world languages balance safety, speed, ergonomics, and memory models in the <strong>Paradigms &amp; Runtime Matrix</strong>.</p>`
    },
    {
      id: 2, level: 'Beginner', est: '7 min', labView: 'scoping', labLabel: 'Open Scoping Lab',
      title: 'Binding, Scope & Name Resolution',
      body: `
        <p>A <strong>binding</strong> associates an identifier name with a value or memory location. The <strong>scope</strong> determines which regions of code can see that binding.</p>
        <h4>Lexical (Static) vs Dynamic Scope</h4>
        <ul>
          <li><strong>Lexical Scope:</strong> Free variables resolve by looking outward through <em>enclosing source-code blocks</em> where the function was <strong>defined</strong>. Used by virtually all modern languages (JS, Python, Rust, Haskell, Java).</li>
          <li><strong>Dynamic Scope:</strong> Free variables resolve by walking the runtime <em>call stack</em> where the function was <strong>called</strong>. Used historically in early Lisp, and in limited forms like Bash variables or React context.</li>
        </ul>
        <p>Step through the <strong>Classic Shadowing</strong> scenario in the Scoping Lab to watch <code>f()</code> read <code>10</code> lexically vs <code>99</code> dynamically.</p>`
    },
    {
      id: 3, level: 'Beginner', est: '8 min', labView: 'scoping', labLabel: 'Trace Closures Live',
      title: 'Closures & First-Class Functions',
      body: `
        <p>When a function can be passed as an argument, stored in a variable, or returned from another function, it is <strong>first-class</strong>. A <strong>closure</strong> is a function value paired with a pointer to its captured lexical environment:</p>
        <pre>Closure = ⟨ code_ptr, defining_env_ptr ⟩</pre>
        <h4>Why Captured Frames Move to the Heap</h4>
        <p>Normally, local variables live on the call stack and vanish on return. When an inner function escapes and references an outer variable (like <code>count</code> in <code>makeCounter()</code>), the compiler/runtime allocates that frame on the heap (<em>escape analysis</em>).</p>
        <p>Also inspect the famous <code>var</code> vs <code>let</code> loop closure bug in the Scoping Lab: shared mutable cell (<code>[3,3,3]</code>) vs fresh per-iteration frame (<code>[0,1,2]</code>).</p>`
    },
    {
      id: 4, level: 'Beginner', est: '7 min', labView: 'eval', labLabel: 'Compare Eval Strategies',
      title: 'Evaluation Strategies: Strict vs Lazy',
      body: `
        <p>When calling <code>f(arg)</code>, <em>when</em> does <code>arg</code> get evaluated?</p>
        <ul>
          <li><strong>Call-by-Value (Strict):</strong> Evaluate every argument <em>before</em> entering the function body. Simple, predictable, used by C, Java, JS, Python, and Rust.</li>
          <li><strong>Call-by-Name (Non-strict):</strong> Substitute the unevaluated expression directly; evaluate each time the parameter is used (can repeat work and side effects!).</li>
          <li><strong>Call-by-Need (Lazy):</strong> Wrap the argument in a <strong>memoized thunk</strong>. Never evaluated if unused; evaluated <em>at most once</em> if used multiple times (Haskell).</li>
        </ul>
        <p>Test <code>const(42, loop())</code> in the Evaluation Lab to see strict evaluation diverge while lazy evaluation safely returns <code>42</code>.</p>`
    },
    {
      id: 5, level: 'Intermediate', est: '8 min', labView: 'eval', labLabel: 'Test Aliasing Demo',
      title: 'Parameter Passing & Aliasing',
      body: `
        <p>Beyond <em>when</em> arguments evaluate, languages differ on <em>what</em> is bound to a parameter slot:</p>
        <ul>
          <li><strong>Pass-by-Value:</strong> Caller copies the value (or copies a reference pointer, sometimes called <em>call-by-sharing</em> in Python/Java/JS).</li>
          <li><strong>Pass-by-Reference:</strong> Parameter directly aliases the caller's variable address (C++ <code>T&amp;</code>, C# <code>ref</code>).</li>
        </ul>
        <h4>The Aliasing Trap</h4>
        <p>If someone calls <code>bumpBoth(a, a)</code> under call-by-reference, <code>x</code> and <code>y</code> refer to the exact same memory address. Updating <code>x</code> silently changes <code>y</code>! Run the <strong>Aliasing &amp; Caller Mutation</strong> preset in the Evaluation Lab to observe this step by step.</p>`
    },
    {
      id: 6, level: 'Beginner', est: '7 min', labView: 'gc', labLabel: 'Inspect Live Heap',
      title: 'Stack, Heap & Manual Memory',
      body: `
        <p>Programs split runtime memory into two primary regions:</p>
        <ul>
          <li><strong>Call Stack:</strong> Fast, LIFO frames with fixed sizes known at compile time. Automatically reclaimed when a function returns.</li>
          <li><strong>Heap:</strong> Dynamically sized objects whose lifetimes escape a single function call. Must be freed manually (C/Zig), via ownership rules (Rust), or via Garbage Collection (JVM/Go/V8/Python/GHC).</li>
        </ul>
        <p>Every automatic garbage collector starts from a <strong>Root Set</strong>: local variables on active stacks, CPU registers, and global/static references. An object is <em>reachable</em> (live) iff a directed pointer path exists from any root.</p>`
    },
    {
      id: 7, level: 'Intermediate', est: '9 min', labView: 'gc', labLabel: 'Run Cycle Leak Demo',
      title: 'Mark-and-Sweep & Reference Counting',
      body: `
        <p>Two foundational GC algorithms sit at opposite ends of the design spectrum:</p>
        <h4>Mark-and-Sweep (Tracing)</h4>
        <p>Phase 1 traverses from roots marking live objects (tri-color: <em>White</em> unvisited → <em>Grey</em> queued → <em>Black</em> scanned). Phase 2 sweeps all White objects. <strong>Handles cycles perfectly</strong>, but may pause execution and leave free holes (fragmentation).</p>
        <h4>Reference Counting (RC)</h4>
        <p>Tracks incoming pointer count on every object. Frees immediately when RC hits zero (great latency, no full heap walk). <strong>Classic flaw:</strong> unreachable cycles (<code>X ↔ Y</code>) keep <code>RC ≥ 1</code> forever and leak!</p>
        <p>Open the <strong>GC Heap Visualizer</strong>, select the <strong>Reference Cycle</strong> preset, and run both algorithms to watch RefCount leak <code>Cycle X</code> and <code>Cycle Y</code> while Mark-and-Sweep reclaims them.</p>`
    },
    {
      id: 8, level: 'Advanced', est: '10 min', labView: 'gc', labLabel: 'Try Cheney & Generational',
      title: 'Copying & Generational Garbage Collectors',
      body: `
        <h4>Cheney Semi-Space Copying Collector</h4>
        <p>Splits the heap into <strong>FromSpace</strong> and <strong>ToSpace</strong>. Live objects are breadth-first copied into contiguous ToSpace slots using <code>scanPtr</code> and <code>freePtr</code>, leaving forwarding pointers behind. Flip spaces and you get <strong>0% fragmentation</strong> and O(1) bump-pointer allocation—at the cost of 2× reserved memory.</p>
        <h4>Generational Hypothesis</h4>
        <p>Empirically, most objects die young. Generational GCs (JVM G1/ZGC, V8, .NET, GHC) split the heap into <strong>Eden → Survivor → Old</strong>. Fast <em>Minor GCs</em> collect only young spaces, relying on a <strong>Write Barrier</strong> and <strong>Remembered Set</strong> to remember any Old → Young pointers.</p>`
    },
    {
      id: 9, level: 'Intermediate', est: '9 min', labView: 'lambda', labLabel: 'Open Lambda Reducer',
      title: 'Untyped Lambda Calculus & Reductions',
      body: `
        <p>Invented by Alonzo Church in the 1930s, the untyped lambda calculus has just three grammar rules—yet it is Turing-complete:</p>
        <pre>e ::= x          (variable)
    | λx. e      (abstraction / function)
    | e₁ e₂      (application)</pre>
        <h4>The Three Reduction Rules</h4>
        <ul>
          <li><strong>α-Conversion (alpha):</strong> Rename bound variable to prevent capture: <code>λx. x ≡ λy. y</code>.</li>
          <li><strong>β-Reduction (beta):</strong> Function application via capture-avoiding substitution: <code>(λx. M) N → M[x := N]</code>.</li>
          <li><strong>η-Reduction (eta):</strong> Strip redundant wrapper lambdas: <code>λx. f x → f</code> (when <code>x ∉ FV(f)</code>).</li>
        </ul>
        <p>Try <code>(λx. λy. x) y</code> in the Lambda Reducer to watch automatic <strong>α-renaming</strong> prevent variable capture!</p>`
    },
    {
      id: 10, level: 'Advanced', est: '10 min', labView: 'lambda', labLabel: 'Reduce ADD 2 3',
      title: 'Church Encodings & Fixed-Point Combinators',
      body: `
        <p>Even without built-in integers, booleans, or <code>if</code> statements, pure functions encode all data structures:</p>
        <pre>TRUE  = λt. λf. t          FALSE = λt. λf. f
ZERO  = λf. λx. x          ONE   = λf. λx. f x
TWO   = λf. λx. f (f x)    ADD   = λm. λn. λf. λx. m f (n f x)</pre>
        <h4>Recursion Without Names: The Y-Combinator</h4>
        <p>Since lambdas are anonymous, recursion uses a fixed-point combinator:</p>
        <pre>Y = λf. (λx. f (x x)) (λx. f (x x))
Y g → g (Y g)</pre>
        <p>Under <strong>normal-order</strong> reduction (leftmost-outermost), <code>Y</code> unfolds lazily and stops when a base case ignores the recursive call. Under eager applicative order, <code>Y</code> loops forever (use the Z-combinator instead).</p>`
    },
    {
      id: 11, level: 'Intermediate', est: '8 min', labView: 'adt', labLabel: 'Compute Cardinalities',
      title: 'Algebraic Data Types & Type Cardinality',
      body: `
        <p>Types obey elementary algebra when you count their distinct possible values (<strong>cardinality</strong>):</p>
        <ul>
          <li><strong>Unit / Void:</strong> <code>|Unit| = 1</code>, <code>|Never| = 0</code>.</li>
          <li><strong>Product Type (struct / tuple):</strong> <code>|A × B| = |A| · |B|</code>.</li>
          <li><strong>Sum Type (enum / tagged union):</strong> <code>|A + B| = |A| + |B|</code>.</li>
          <li><strong>Function Type:</strong> <code>|A → B| = |B|^|A|</code>.</li>
        </ul>
        <p><strong>Design Principle — Make Illegal States Unrepresentable:</strong> Instead of two booleans <code>(loading, error)</code> with <code>2×2 = 4</code> states (where both true is invalid!), use a Sum type <code>Idle | Loading | Ok | Err</code> with only valid states.</p>`
    },
    {
      id: 12, level: 'Intermediate', est: '8 min', labView: 'adt', labLabel: 'Check Exhaustiveness',
      title: 'Pattern Matching & Exhaustiveness Checking',
      body: `
        <p>Sum types shine when paired with compiler-checked <strong>pattern matching</strong> (Rust <code>match</code>, OCaml/Haskell <code>case</code>, Swift <code>switch</code>, Scala, Kotlin <code>when</code>).</p>
        <h4>Two Static Guarantees</h4>
        <ul>
          <li><strong>Exhaustiveness:</strong> Every inhabitant of the scrutinee ADT is covered by at least one arm. Adding a new variant immediately surfaces every incomplete match at compile time!</li>
          <li><strong>Redundancy / Unreachability:</strong> Flags arms shadowed by earlier patterns or wildcards (<code>_</code>), preventing silent dead code bugs.</li>
        </ul>
        <p>Experiment with nested <code>Option&lt;Option&lt;Bool&gt;&gt;</code> and <code>Result&lt;Bool, Err&gt;</code> patterns in the ADT Lab.</p>`
    },
    {
      id: 13, level: 'Beginner', est: '7 min', labView: 'paradigms', labLabel: 'Compare Type Systems',
      title: 'Type Systems: Static, Dynamic, Strong & Weak',
      body: `
        <p>Two frequently confused axes are completely independent:</p>
        <ul>
          <li><strong>Static vs Dynamic (WHEN):</strong> Static types are verified at compile time (Rust, Haskell, Java, Go). Dynamic types are checked at runtime on values (Python, Ruby, Elixir, JS).</li>
          <li><strong>Strong vs Weak (HOW STRICT):</strong> Strong typing forbids nonsensical implicit coercions and unchecked memory reinterpretation (Python, Haskell, Rust). Weak typing allows silent coercions (<code>"5" + 1</code> in JS) or raw pointer casts (C).</li>
        </ul>
        <p>Notice Python is <em>dynamic + strong</em>, whereas C is <em>static + weak</em>! Gradual typing (TypeScript, Python type hints) bridges both worlds.</p>`
    },
    {
      id: 14, level: 'Advanced', est: '10 min', labView: 'variance', labLabel: 'Explore Variance Lab',
      title: 'Subtyping, Liskov & Variance Rules',
      body: `
        <p>If <code>Dog &lt;: Animal</code> (every Dog IS-A Animal), how does a generic type <code>F&lt;T&gt;</code> relate <code>F&lt;Dog&gt;</code> to <code>F&lt;Animal&gt;</code>?</p>
        <ul>
          <li><strong>Covariant (+T):</strong> Preserves direction (<code>F&lt;Dog&gt; &lt;: F&lt;Animal&gt;</code>). Safe for <em>read-only producers</em> and function return types.</li>
          <li><strong>Contravariant (−T):</strong> Reverses direction (<code>G&lt;Animal&gt; &lt;: G&lt;Dog&gt;</code>). Safe for <em>write-only consumers</em> and function parameters!</li>
          <li><strong>Invariant (T):</strong> Neither direction allowed. <strong>Required for mutable read+write containers.</strong></li>
        </ul>
        <p>Open the <strong>Variance Explorer</strong> to see the exact <code>ArrayStoreException</code> proof showing why covariant mutable arrays in Java/TypeScript are unsound.</p>`
    },
    {
      id: 15, level: 'Intermediate', est: '8 min', labView: 'variance', labLabel: 'Inspect Generics',
      title: 'Parametric Polymorphism & Generics',
      body: `
        <p>Programming languages support three distinct kinds of polymorphism (Cardelli &amp; Wegner):</p>
        <ul>
          <li><strong>Parametric (Generics):</strong> One algorithm works uniformly over any type <code>∀a. List a → Int</code> (Rust, Haskell, Java/TS generics).</li>
          <li><strong>Subtype Polymorphism:</strong> Dispatch over an inheritance/interface hierarchy (<code>Animal.speak()</code>).</li>
          <li><strong>Ad-hoc Polymorphism:</strong> Different implementations per type via overloading, Rust <em>traits</em>, or Haskell <em>type classes</em> (<code>Eq</code>, <code>Ord</code>, <code>Show</code>).</li>
        </ul>
        <p>Parametric polymorphism enables <em>free theorems</em>: a function of type <code>∀a. a → a</code> with no side effects or divergence can only ever be the identity function!</p>`
    },
    {
      id: 16, level: 'Expert', est: '11 min', labView: 'hm', labLabel: 'Run Algorithm W',
      title: 'Hindley–Milner & Algorithm W Inference',
      body: `
        <p>The Hindley–Milner (HM) type system (used by OCaml, Haskell, F#, Elm, Gleam) achieves a remarkable sweet spot: <strong>complete global type inference with zero type annotations required</strong>, and every well-typed program has a unique most-general <strong>principal type</strong>.</p>
        <h4>How Algorithm W Works</h4>
        <ol>
          <li>Assign fresh type variables (<code>t0, t1, …</code>) to lambda parameters and unknown calls.</li>
          <li>Walk the AST generating type equality constraints (<code>t1 ~ t2</code>).</li>
          <li>Solve constraints via <strong>Robinson Unification</strong>, composing substitutions.</li>
          <li>Quantify remaining unconstrained variables to form <code>∀a b. τ</code>.</li>
        </ol>
        <p>Paste expressions like <code>fn f =&gt; fn x =&gt; f (f x)</code> into the <strong>Hindley–Milner Lab</strong> and watch every equation and substitution appear live.</p>`
    },
    {
      id: 17, level: 'Expert', est: '10 min', labView: 'hm', labLabel: 'Test Occurs Check',
      title: 'Unification, Occurs Check & Let-Polymorphism',
      body: `
        <h4>The Occurs Check</h4>
        <p>Unifying <code>t0</code> with <code>t0 → t1</code> (triggered by self-application <code>fn x =&gt; x x</code>) would create an infinite type <code>(((… → t1) → t1) → t1)</code>. The <strong>occurs check</strong> rejects <code>unify(α, τ)</code> whenever <code>α ∈ FV(τ)</code> so inference always terminates cleanly.</p>
        <h4>Why let-Polymorphism Matters</h4>
        <p>Without <code>let</code> generalization, <code>(fn id =&gt; (id 42, id true)) (fn x =&gt; x)</code> fails because a lambda parameter <code>id</code> is monomorphic! By generalizing at <code>let id = fn x =&gt; x</code> into <code>∀a. a → a</code>, each call site instantiates a <em>fresh</em> type variable—one gets <code>Int → Int</code>, the other gets <code>Bool → Bool</code>.</p>`
    },
    {
      id: 18, level: 'Advanced', est: '9 min', labView: 'paradigms', labLabel: 'Compare Runtimes',
      title: 'Runtimes, Compilers, VMs & Ownership Models',
      body: `
        <p>A language's semantics only come alive through its execution engine and memory model:</p>
        <ul>
          <li><strong>AOT Compiled (C, Rust, Go, Zig, OCaml, GHC):</strong> Direct native machine code, fast startup, predictable latency.</li>
          <li><strong>Bytecode VM + JIT (Java JVM, JS V8):</strong> Portable bytecode warmed up with profile-guided native JIT compilation for hot paths.</li>
          <li><strong>Per-Process Actor GC (Elixir/BEAM):</strong> Millions of tiny isolated heaps so GC pauses stay microscopic and failures stay isolated.</li>
          <li><strong>Ownership &amp; Borrow Checker (Rust):</strong> Statically enforces <em>either one <code>&amp;mut T</code> or any number of <code>&amp;T</code></em>—achieving memory safety and data-race freedom with zero GC!</li>
        </ul>
        <p>Use the filters in the <strong>Paradigms &amp; Runtime Matrix</strong> to compare every trade-off side by side.</p>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
