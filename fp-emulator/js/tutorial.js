/* ============================================================================
   Functional Programming & Monads Studio — 18-Lesson Curriculum
   Exposes window.FP_TUTORIAL (NO leading numbers in titles, NO quizzes)
   ============================================================================ */
(function (global) {
  'use strict';

  global.FP_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'purity', labLabel: 'Open Purity Lab',
      title: 'What Is Functional Programming?',
      body: `
        <p><strong>Functional Programming (FP)</strong> structures software by composing <strong>pure functions</strong>, avoiding shared mutable state, and treating computations as algebraic values.</p>
        <h4>Core Pillars</h4>
        <ul>
          <li><strong>Purity:</strong> Same input always produces the same output with zero side effects.</li>
          <li><strong>Immutability:</strong> Transform data into new values instead of overwriting in place.</li>
          <li><strong>Composition:</strong> Build complex pipelines by snapping together tiny, testable stages.</li>
          <li><strong>Explicit Effects:</strong> Model absence (<code>Maybe</code>), errors (<code>Either</code>), and I/O (<code>IO</code>) as ordinary data.</li>
        </ul>`
    },
    {
      id: 2, level: 'Beginner', est: '7 min', labView: 'purity', labLabel: 'Test Referential Transparency',
      title: 'Pure Functions & Referential Transparency',
      body: `
        <p>A function is <strong>referentially transparent</strong> if any call <code>f(x)</code> can be replaced with its result without altering program meaning.</p>
        <pre>f(x) + f(x) === 2 * f(x)   // holds iff f is pure!</pre>
        <p>When a function touches a mutable counter, <code>Math.random()</code>, <code>Date.now()</code>, or <code>console.log()</code>, that equation breaks. Open the <strong>Purity Lab</strong> to watch each failure live.</p>`
    },
    {
      id: 3, level: 'Beginner', est: '7 min', labView: 'pipe', labLabel: 'Open Pipe Composer',
      title: 'First-Class & Higher-Order Functions',
      body: `
        <p>In FP, functions are values: you can store them in variables, pass them as arguments, and return them from other functions.</p>
        <h4>Higher-Order Functions (HOFs)</h4>
        <p>A function that accepts or returns another function (like <code>map</code>, <code>filter</code>, <code>reduce</code>, or <code>pipe</code>) decouples <em>how</em> you iterate from <em>what</em> transformation happens per element.</p>`
    },
    {
      id: 4, level: 'Beginner', est: '8 min', labView: 'pipe', labLabel: 'Trace Currying Live',
      title: 'Currying & Partial Application',
      body: `
        <p><strong>Currying</strong> turns a multi-argument function into nested unary functions:</p>
        <pre>const add3 = a => b => c => a + b + c;
const add10 = add3(10);        // partial application
const add15 = add10(5);        // captures { a: 10, b: 5 }
add15(7);                      // 22</pre>
        <p>Partial application lets you specialize generic helpers directly inside a pipeline without boilerplate arrow wrappers.</p>`
    },
    {
      id: 5, level: 'Beginner', est: '7 min', labView: 'pipe', labLabel: 'Reorder Pipeline Stages',
      title: 'Function Composition & Pipelines',
      body: `
        <p>Mathematical composition <code>compose(g, f)(x) = g(f(x))</code> flows right-to-left. Data pipelines <code>pipe(f, g)(x) = g(f(x))</code> flow left-to-right like Unix shells.</p>
        <p>Because each stage has a clear input/output type signature (<code>String → String[] → Number</code>), reordering stages immediately reveals type mismatches in the <strong>Pipe Composer</strong>.</p>`
    },
    {
      id: 6, level: 'Beginner', est: '7 min', labView: 'transducer', labLabel: 'Run Map/Filter/Reduce',
      title: 'Map, Filter & Reduce Foundations',
      body: `
        <p>Almost every loop can be expressed with three pure primitives:</p>
        <ul>
          <li><code>map(f)</code>: Transform every element 1-to-1 while preserving length.</li>
          <li><code>filter(p)</code>: Keep elements matching predicate <code>p</code>.</li>
          <li><code>reduce(rf, init)</code>: Fold a collection into a single summary value.</li>
        </ul>`
    },
    {
      id: 7, level: 'Intermediate', est: '9 min', labView: 'transducer', labLabel: 'Compare Allocations',
      title: 'Transducers & Single-Pass Fusion',
      body: `
        <p>Chaining <code>arr.map(f).filter(p).reduce(rf)</code> creates a brand-new intermediate array at <em>every</em> step.</p>
        <h4>How Transducers Fix This</h4>
        <p>A <strong>transducer</strong> transforms a reducer into another reducer: <code>(acc, x) → acc</code>. Composing transducers fuses every stage into <strong>one single pass</strong> with <strong>zero intermediate arrays</strong>—and supports early termination via <code>reduced()</code> on infinite streams.</p>`
    },
    {
      id: 8, level: 'Intermediate', est: '8 min', labView: 'persistent', labLabel: 'Inspect Sharing Graph',
      title: 'Immutability & Persistent Data Structures',
      body: `
        <p>Immutability does <em>not</em> mean cloning an entire array or tree on every update. <strong>Persistent data structures</strong> preserve older versions via <strong>structural sharing</strong>.</p>
        <p>When inserting into a balanced tree or updating a radix trie vector, only the <code>O(log n)</code> nodes along the path from root to target are newly allocated—every unchanged sibling subtree stays the exact same object reference (<code>===</code>) in memory.</p>`
    },
    {
      id: 9, level: 'Intermediate', est: '8 min', labView: 'recursion', labLabel: 'Step Stack Frames',
      title: 'Recursion & Call Stack Growth',
      body: `
        <p>Naive recursion like <code>n * fact(n - 1)</code> cannot finish multiplying until the inner call returns. Every call leaves a pending stack frame in memory, costing <code>O(n)</code> stack space—or <code>O(2ⁿ)</code> calls for naive Fibonacci.</p>`
    },
    {
      id: 10, level: 'Intermediate', est: '9 min', labView: 'recursion', labLabel: 'Test Trampoline n=10000',
      title: 'Tail-Call Optimization & Trampolines',
      body: `
        <p>Moving work into an <strong>accumulator</strong> puts the recursive call in <em>tail position</em>, allowing TCO runtimes to reuse a single stack frame.</p>
        <p>Because most JavaScript engines do not guarantee native TCO, a <strong>trampoline</strong> wraps recursive steps in lazy thunks (<code>more(() => ...)</code>) and runs them inside a flat <code>while</code> loop—computing <code>sum(10000)</code> with <code>O(1)</code> stack depth.</p>`
    },
    {
      id: 11, level: 'Intermediate', est: '8 min', labView: 'recursion', labLabel: 'Compare foldl vs foldr',
      title: 'Folds: Associativity of foldl vs foldr',
      body: `
        <p><code>foldl</code> associates left-to-right: <code>(((z ⊕ a) ⊕ b) ⊕ c)</code>. <code>foldr</code> associates right-to-left: <code>(a ⊕ (b ⊕ (c ⊕ z)))</code>.</p>
        <p>For associative operators like <code>+</code> they agree, but for subtraction (<code>−</code>), division (<code>÷</code>), or list construction, the parenthesization order yields completely different results.</p>`
    },
    {
      id: 12, level: 'Intermediate', est: '9 min', labView: 'functor', labLabel: 'Open Functor Box Lab',
      title: 'Functors: Mapping Inside a Context',
      body: `
        <p>A <strong>Functor</strong> is any context/container <code>F&lt;A&gt;</code> that implements <code>map(f)</code>:</p>
        <ul>
          <li><code>Maybe</code>: applies <code>f</code> inside <code>Just(v)</code>; skips cleanly on <code>Nothing</code>.</li>
          <li><code>Either</code>: applies <code>f</code> inside <code>Right(v)</code>; preserves <code>Left(err)</code>.</li>
          <li><code>List</code>: applies <code>f</code> to every element in the list.</li>
        </ul>`
    },
    {
      id: 13, level: 'Intermediate', est: '8 min', labView: 'functor', labLabel: 'Verify Functor Laws',
      title: 'The Two Functor Laws',
      body: `
        <p>A valid Functor must preserve structure without hidden surprises:</p>
        <pre>1. Identity:    map(id)(F)     ≡ id(F)
2. Composition: map(g ∘ f)(F)  ≡ map(g)(map(f)(F))</pre>
        <p>Law 2 guarantees loop fusion: mapping <code>f</code> then <code>g</code> produces the exact same result as mapping their composition <code>g ∘ f</code> once.</p>`
    },
    {
      id: 14, level: 'Advanced', est: '10 min', labView: 'monad', labLabel: 'Trace Railway SVG',
      title: 'Monads & flatMap (Chaining Contexts)',
      body: `
        <p>When <code>f</code> itself returns a boxed value (like <code>a → Either&lt;Err, b&gt;</code>), plain <code>map(f)</code> produces awkward nesting: <code>Either&lt;Err, Either&lt;Err, b&gt;&gt;</code>.</p>
        <p><strong>Monad</strong> solves this with <code>flatMap</code> (also called <code>chain</code> or <code>bind</code> / <code>&gt;&gt;=</code>), applying <code>f</code> and flattening one layer in a single step.</p>`
    },
    {
      id: 15, level: 'Advanced', est: '10 min', labView: 'monad', labLabel: 'Toggle Track Failures',
      title: 'Railway-Oriented Programming',
      body: `
        <p>Imagine two parallel tracks: a green <strong>Success</strong> track (<code>Right</code>) and a red <strong>Failure</strong> track (<code>Left</code>).</p>
        <p>Chaining <code>parseJSON → validateEmail → checkAge → saveUser → sendWelcome</code> via <code>flatMap</code> switches automatically onto the Failure track at the first error and safely bypasses every downstream step—replacing deeply nested <code>try/catch</code> blocks.</p>`
    },
    {
      id: 16, level: 'Advanced', est: '10 min', labView: 'monad', labLabel: 'Run Monad Law Checker',
      title: 'The Three Monad Laws',
      body: `
        <pre>1. Left Identity:   of(x).flatMap(f)            ≡ f(x)
2. Right Identity:  m.flatMap(of)               ≡ m
3. Associativity:   m.flatMap(f).flatMap(g)     ≡ m.flatMap(x => f(x).flatMap(g))</pre>
        <p>Together, these laws ensure monadic pipelines behave predictably regardless of how you wrap, unwrap, or regroup steps.</p>`
    },
    {
      id: 17, level: 'Advanced', est: '9 min', labView: 'applicative', labLabel: 'Compare Either vs Validation',
      title: 'Applicative Functors & Error Accumulation',
      body: `
        <p>Monads express <em>dependent</em> steps where step 2 needs step 1's output—so <code>Either</code> must stop at the first failure.</p>
        <p><strong>Applicative Functors</strong> (<code>ap</code> / <code>liftA3</code>) combine <em>independent</em> computations. Using <code>Validation&lt;Err[], A&gt;</code>, you validate email, password, and age independently and report <strong>every error at once</strong>.</p>`
    },
    {
      id: 18, level: 'Advanced', est: '10 min', labView: 'purity', labLabel: 'Explore IO & State',
      title: 'Managing Side Effects with IO & State',
      body: `
        <p>Real programs still read files, roll dice, and write databases. Functional architectures push effects to the <em>imperative shell</em>:</p>
        <ul>
          <li><strong><code>IO&lt;A&gt;</code>:</strong> Returns a pure, lazy description of an effect. Constructing it runs nothing; only <code>unsafeRunIO()</code> executes at program startup.</li>
          <li><strong><code>State&lt;S, A&gt;</code>:</strong> Represents a pure transition <code>S → [A, S]</code>, threading updated state forward immutably with zero global variables.</li>
        </ul>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
