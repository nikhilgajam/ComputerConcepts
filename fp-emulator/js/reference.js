/* ============================================================================
   Functional Programming & Monads Studio — Searchable Quick Reference
   Exposes window.FP_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.FP_REFERENCE = [
    {
      cat: 'Core FP',
      title: 'Pure Function',
      sig: 'A → B',
      body: 'Always returns the same output for the same input and causes zero observable side effects (no mutation, I/O, clock, or randomness).'
    },
    {
      cat: 'Core FP',
      title: 'Referential Transparency',
      sig: 'e₁ ≡ e₂ ⇒ C[e₁] ≡ C[e₂]',
      body: 'Any expression can be replaced with its evaluated value without changing program behavior. Enables equational reasoning and memoization.'
    },
    {
      cat: 'Core FP',
      title: 'Currying',
      sig: '((a, b, c) → r) → a → b → c → r',
      body: 'Transforms an n-argument function into a chain of single-argument functions so you can specialize arguments one at a time.'
    },
    {
      cat: 'Core FP',
      title: 'Partial Application',
      sig: 'fix(f, a) : b → r',
      body: 'Fixes some arguments of a function up front and returns a new function expecting the remaining arguments.'
    },
    {
      cat: 'Core FP',
      title: 'Composition vs Pipe',
      sig: '(g ∘ f)(x) = g(f(x))  |  pipe(f, g)(x) = g(f(x))',
      body: 'Composition reads right-to-left (math order). Pipe reads left-to-right (data-flow order). Both are associative: (h∘g)∘f ≡ h∘(g∘f).'
    },
    {
      cat: 'Algebraic Laws',
      title: 'Functor (map)',
      sig: 'map : (a → b) → F<a> → F<b>',
      body: 'A structure-preserving mapping over a container/context. Laws: (1) Identity: map(id) ≡ id. (2) Composition: map(g ∘ f) ≡ map(g) ∘ map(f).'
    },
    {
      cat: 'Algebraic Laws',
      title: 'Applicative (of, ap)',
      sig: 'ap : F<a → b> → F<a> → F<b>',
      body: 'Applies a wrapped function to a wrapped value across independent contexts. Ideal for parallel validation error accumulation (Validation).'
    },
    {
      cat: 'Algebraic Laws',
      title: 'Monad (of, flatMap)',
      sig: 'flatMap : (a → M<b>) → M<a> → M<b>',
      body: 'Sequences dependent computations that return wrapped values, flattening nested M<M<b>> into M<b>. Short-circuits on Nothing / Left.'
    },
    {
      cat: 'Algebraic Laws',
      title: 'Monad Laws (All 3)',
      sig: 'Left Id · Right Id · Associativity',
      body: 'Left Identity: of(x).flatMap(f) ≡ f(x). Right Identity: m.flatMap(of) ≡ m. Associativity: m.flatMap(f).flatMap(g) ≡ m.flatMap(x ⇒ f(x).flatMap(g)).'
    },
    {
      cat: 'Data Types',
      title: 'Maybe (Option)',
      sig: 'Maybe<a> = Just(a) | Nothing',
      body: 'Represents presence or absence without null/undefined crashes. map/flatMap execute on Just and skip cleanly on Nothing.'
    },
    {
      cat: 'Data Types',
      title: 'Either',
      sig: 'Either<E, A> = Right(A) | Left(E)',
      body: 'Right-biased error handling: Right carries success; Left carries failure. Powers Railway-Oriented Programming without nested try/catch.'
    },
    {
      cat: 'Data Types',
      title: 'Validation (Applicative)',
      sig: 'Validation<E[], A> = Valid(A) | Invalid(E[])',
      body: 'Unlike Monad Either (which stops at the first error), Applicative Validation combines independent checks and collects ALL errors.'
    },
    {
      cat: 'Data Types',
      title: 'Persistent Data Structure',
      sig: 'O(log n) path copy',
      body: 'Preserves previous versions immutably by copying only the nodes along the modified root-to-leaf path while sharing unchanged subtrees by reference.'
    },
    {
      cat: 'Performance',
      title: 'Transducer',
      sig: '(Reducer<B, R> → Reducer<A, R>)',
      body: 'Composable, representation-independent algorithmic transformation. Fuses map/filter/take into a single pass with 0 intermediate arrays.'
    },
    {
      cat: 'Performance',
      title: 'Tail-Call Optimization (TCO)',
      sig: 'O(1) stack space',
      body: 'When a recursive call is the very last operation (tail position), the runtime can reuse the current stack frame instead of allocating a new one.'
    },
    {
      cat: 'Performance',
      title: 'Trampoline',
      sig: 'while (step._tramp === "more") step = step.thunk()',
      body: 'Converts deep recursion into a flat loop returning thunk objects, achieving O(1) JS call stack even in engines without native TCO.'
    },
    {
      cat: 'Recursion & Folds',
      title: 'foldl vs foldr',
      sig: '(((z ⊕ x₁) ⊕ x₂) ⊕ x₃) vs (x₁ ⊕ (x₂ ⊕ (x₃ ⊕ z)))',
      body: 'Left fold associates from the start; right fold associates from the end. Equal for associative ops (+, *), different for (-, ÷, cons).'
    },
    {
      cat: 'Effects',
      title: 'IO & State<S, A>',
      sig: 'IO<A> = () → A  |  State<S, A> = S → [A, S]',
      body: 'IO isolates side effects as pure lazy descriptions executed at the program edge. State threads immutable state explicitly without globals.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
