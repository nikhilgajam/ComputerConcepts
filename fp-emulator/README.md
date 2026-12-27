# Functional Programming & Monads Studio

Interactive, offline, zero-dependency laboratory for exploring pure functional programming concepts, algebraic laws, immutable data structures, single-pass transducers, and safe effect management.

Open `index.html` directly in any browser (or via the parent ComputerConcepts Hub).

## 8 Interactive Labs

1. **Currying, Partial Application & Pipe Composer** — Drag-free stage reordering, live type-signature data-flow SVG with mismatch warnings, and closure capture tracer for `curry((a, b, c) => a + b + c)`.
2. **Functor Boxes & Laws** — Visual box transformation SVG for `Maybe`, `Either`, and `List` (both populated and empty/error variants) plus Identity & Composition law verifier across all 6 cases.
3. **Monads & Railway-Oriented Programming** — Two-track Success/Failure railway SVG (`parseJSON >>= validateEmail >>= checkAge >>= saveUser >>= sendWelcome`) with forced failure toggles and all 3 Monad laws (`Left Identity`, `Right Identity`, `Associativity`).
4. **Applicative Validation vs `Either`** — Side-by-side comparison proving Monad `Either` short-circuits at the first error while Applicative `Validation` accumulates all errors simultaneously.
5. **Persistent Data Structures** — Structural sharing graph SVG for Persistent BST, Radix Trie Vector, and Cons List showing exact object reference reuse (`===`) across versions `v1`, `v2`, and `v3`.
6. **Map/Filter/Reduce vs Transducers** — Compare multi-pass chained array allocations against a single-pass fused transducer (`0` intermediate arrays) plus lazy infinite stream termination via `reduced()`.
7. **Recursion, TCO, Trampoline & Folds** — Call stack visualization, trampoline stress test (`sum(10000)` at `O(1)` JS stack depth), and `foldl` vs `foldr` associativity comparator.
8. **Purity, `IO`, `State` & Memoization** — Live referential transparency tester (`f(x) + f(x) ≡ 2 * f(x)`), memoization safety check, lazy `IO<A>` effect shell, and deterministic `State<S, A>` LCG dice roller.

## Included Resources

- **18-Lesson Tutorial** (progress saved locally in `localStorage`)
- **Searchable Quick Reference** (`?`)
- **Command Palette** (`Ctrl+K`)

## Keyboard Shortcuts

- `1`–`8`: Switch between labs
- `Ctrl+K` / `Cmd+K`: Open Quick Jump palette
- `?`: Open Quick Reference
- `Esc`: Close any open modal

## Files

- `index.html` — Layout, labs, modals (reuses `../dbms-emulator/css/styles.css` unmodified)
- `js/engines.js` — Pure engines, ADTs, law verifiers, persistent structures, transducers, trampoline (`window.FPEngines`)
- `js/app.js` — UI wiring, SVG renderers, modals, and keyboard shortcuts
- `js/reference.js` — 18 searchable reference entries (`window.FP_REFERENCE`)
- `js/tutorial.js` — 18-lesson guided curriculum (`window.FP_TUTORIAL`)
- `favicon.svg` — Studio icon
