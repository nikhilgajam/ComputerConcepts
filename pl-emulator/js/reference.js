/* ============================================================================
   PL & Type Theory Studio — Searchable Quick Reference Cheat Sheet
   Exposes window.PL_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.PL_REFERENCE = [
    {
      cat: 'GC & Memory',
      title: 'Mark-and-Sweep (Tri-Color)',
      syntax: 'White = unvisited | Grey = queued | Black = scanned',
      summary: 'Traces live graph from stack/global roots; sweeps all unmarked objects. Handles reference cycles automatically, but leaves fragmentation unless paired with compaction.'
    },
    {
      cat: 'GC & Memory',
      title: 'Reference Counting',
      syntax: 'rc(obj) = |roots→obj| + |heap_edges→obj|',
      summary: 'Frees objects immediately when RC hits 0 (predictable latency). Classic weakness: unreachable reference cycles keep RC ≥ 1 and leak unless paired with a cycle detector (like Python).'
    },
    {
      cat: 'GC & Memory',
      title: 'Copying / Cheney Semi-Space',
      syntax: 'FromSpace → ToSpace (BFS scanPtr / freePtr)',
      summary: 'Copies only live objects into ToSpace and flips roles. Zero fragmentation & bump-pointer O(1) allocation, at the cost of 2× reserved heap space.'
    },
    {
      cat: 'GC & Memory',
      title: 'Generational Hypothesis',
      syntax: 'Eden → Survivor → Old (+ Remembered Set)',
      summary: 'Most objects die young. Minor GCs collect only Eden/Survivor quickly, using a Write Barrier + Remembered Set to track Old→Young pointers.'
    },
    {
      cat: 'Scoping & Eval',
      title: 'Lexical (Static) vs Dynamic Scoping',
      syntax: 'Closure = ⟨code, defining_env⟩',
      summary: 'Lexical scope resolves free variables where a function is DEFINED (modern standard). Dynamic scope walks the runtime call stack (fragile under shadowing & higher-order functions).'
    },
    {
      cat: 'Scoping & Eval',
      title: 'Call-by-Value (Strict / Applicative)',
      syntax: 'eval(arg) before entering body',
      summary: 'Used by C, Java, Python, JS, Rust. Predictable side-effect order; diverges on unused infinite arguments like const(42, loop()).'
    },
    {
      cat: 'Scoping & Eval',
      title: 'Call-by-Name vs Call-by-Need',
      syntax: 'Thunk = ⟨expr, env⟩  (+ memo flag in CBNeed)',
      summary: 'CBN substitutes unevaluated expressions (may re-evaluate side effects!). Call-by-Need (Haskell) memoizes each thunk so it runs at most once.'
    },
    {
      cat: 'Scoping & Eval',
      title: 'Call-by-Reference & Aliasing',
      syntax: 'param binds directly to caller l-value address',
      summary: 'Writes inside callee mutate the caller variable directly. Passing the same variable twice (f(a, a)) creates aliasing bugs.'
    },
    {
      cat: 'Types & HM',
      title: 'Algorithm W (Hindley–Milner)',
      syntax: 'Γ ⊢ e : τ | principal type ∀α. τ',
      summary: 'Computes the most general (principal) type without annotations using fresh type variables, Robinson unification, and let-generalization.'
    },
    {
      cat: 'Types & HM',
      title: 'Occurs Check',
      syntax: 'unify(α, τ) fails if α ∈ FV(τ)',
      summary: 'Prevents infinite cyclic types like α = α → β (e.g., self-application fn x => x x). Ensures unification terminates.'
    },
    {
      cat: 'Types & HM',
      title: 'Let-Polymorphism',
      syntax: 'let id = fn x => x in (id 42, id true)',
      summary: 'Quantifies free type variables at let-bindings (not lambda params!), allowing id to be instantiated at both Int → Int and Bool → Bool.'
    },
    {
      cat: 'Types & HM',
      title: 'Curry–Howard Correspondence',
      syntax: 'Types ↔ Propositions | Programs ↔ Proofs',
      summary: 'Function types A → B correspond to implication, Products A × B to conjunction (AND), Sums A + B to disjunction (OR), Never/Void to falsehood.'
    },
    {
      cat: 'Variance & ADTs',
      title: 'Covariance (+T), Contravariance (−T), Invariance (T)',
      syntax: 'A <: B ⇒ F<+A> <: F<+B> | G<-B> <: G<-A>',
      summary: 'Read-only producers are covariant. Write-only consumers & function params are contravariant. Mutable read/write containers must be invariant.'
    },
    {
      cat: 'Variance & ADTs',
      title: 'Java / TS Array Covariance Pitfall',
      syntax: 'Dog[] <: Animal[]  ⇒  ArrayStoreException',
      summary: 'Allowing mutable arrays to be covariant lets a Cat be written through an Animal[] alias to a Dog[]. Java catches this at runtime; TS leaves it unsound.'
    },
    {
      cat: 'Variance & ADTs',
      title: 'ADT Type Cardinality Algebra',
      syntax: '|A × B| = |A|·|B|  |  |A + B| = |A| + |B|  |  |A → B| = |B|^|A|',
      summary: 'Product types (structs/tuples) multiply inhabitants; Sum types (enums/Result/Option) add them. Make illegal states unrepresentable by shrinking cardinality.'
    },
    {
      cat: 'Variance & ADTs',
      title: 'Exhaustiveness & Redundancy',
      syntax: 'match x { Ok(v) => ..., Err(e) => ... }',
      summary: 'Compilers verify that pattern arms cover 100% of ADT inhabitants (no missing cases) and flag unreachable arms shadowed by earlier patterns or wildcards.'
    },
    {
      cat: 'Lambda Calculus',
      title: 'α-Conversion, β-Reduction & η-Reduction',
      syntax: 'α: λx.M ≡ λy.M[x:=y] | β: (λx.M)N → M[x:=N] | η: λx.Mx → M',
      summary: 'α renames bound variables to avoid capture. β performs function application. η removes redundant wrapper lambdas when x ∉ FV(M).'
    },
    {
      cat: 'Lambda Calculus',
      title: 'Normal Order vs Applicative Order',
      syntax: 'Leftmost-outermost (Normal) vs Leftmost-innermost (Applicative)',
      summary: 'By the Church–Rosser & Standardization Theorems, normal-order β-reduction always finds a normal form if one exists.'
    },
    {
      cat: 'Lambda Calculus',
      title: 'Church Encodings & Y-Combinator',
      syntax: 'ADD = λm n f x. m f (n f x) | Y = λf. (λx. f (x x))(λx. f (x x))',
      summary: 'Encodes booleans, pairs, and natural numbers purely as higher-order functions. Y enables recursion in untyped lambda calculus (Y g → g (Y g)).'
    },
    {
      cat: 'Paradigms',
      title: 'Static/Dynamic vs Strong/Weak Typing',
      syntax: 'Two orthogonal axes! Python = Dynamic+Strong | C = Static+Weak',
      summary: 'Static/Dynamic decides WHEN types are checked (compile vs runtime). Strong/Weak describes how strictly implicit coercions & memory unsafety are prevented.'
    },
    {
      cat: 'Paradigms',
      title: 'Execution Models: AOT, Bytecode VM, JIT',
      syntax: 'Source → Machine Code (AOT) | Bytecode → Interpreter/JIT',
      summary: 'AOT (C/Rust/Go) gives instant startup & peak predictability. Bytecode+JIT (JVM/V8) trades warmup & RAM for runtime profile-guided optimizations.'
    },
    {
      cat: 'Paradigms',
      title: 'Ownership & Borrow Checker (Rust)',
      syntax: 'Either one &mut T OR any number of &T (never both)',
      summary: 'Enforces memory safety and data-race freedom statically at compile time with zero garbage collection pauses.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
