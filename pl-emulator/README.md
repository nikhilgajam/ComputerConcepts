# Programming Languages & Type Theory Studio

Zero-dependency, 100% offline (`file://` and GitHub Pages ready) interactive studio for learning Garbage Collection, Closures & Scoping, Evaluation Strategies, Hindley–Milner Type Inference, Variance, ADTs, Lambda Calculus, and Language Runtimes.

## 8 Interactive Labs

1. **Garbage Collection (GC) Live Heap Visualizer** — Mark-and-Sweep (tri-color), Reference Counting (live cycle leak demo), Cheney Semi-Space Copying, and Generational (`Eden → Survivor → Old` with remembered set).
2. **Closures, Environment Frames & Scoping** — Step-through environment chain SVG comparing Lexical (static) vs Dynamic scoping on shadowing, counters, `var` vs `let` loops, and currying.
3. **Evaluation Strategies & Parameter Passing** — Side-by-side comparison of Call-by-Value, Call-by-Name, Call-by-Need, and Call-by-Reference (termination, step counts, side effects, aliasing).
4. **Hindley–Milner Type Inference (Algorithm W)** — Working Robinson Unification, Occurs Check, and Let-Polymorphism engine with live equation/substitution traces.
5. **Subtyping, Variance & Generics Explorer** — Interactive `Any → Animal → Dog → Puppy` / `Cat` SVG demonstrating covariance (`+T`), contravariance (`-T`), invariance (`T`), and the Java/TS covariant array pitfall.
6. **Algebraic Data Types (ADTs) & Exhaustiveness** — Exact `BigInt` cardinality calculator (`|A×B|`, `|A+B|`, `|B|^|A|`) plus pattern-match exhaustiveness & unreachable arm checker.
7. **Lambda Calculus Reducer (`α`, `β`, `η`)** — Full untyped λ-calculus parser and normal-order step-by-step reducer with α-renaming, Church booleans/numerals, and `Y`-combinator demos.
8. **Language Paradigms & Runtime Matrix** — Filterable comparison across C, Rust, Go, Java, Python, JS/TS, Haskell, OCaml, Elixir, and Zig.

## Features

- 18-lesson beginner-to-expert tutorial modal with `localStorage` progress checkboxes and **Open Live Lab** buttons.
- Searchable `? Ref` cheat sheet modal.
- `Ctrl+K` Quick Jump palette.
- Keyboard shortcuts: `1`–`8` switch labs, `?` opens reference, `Esc` closes modals.
- Reuses `../dbms-emulator/css/styles.css` with zero external URLs or dependencies.

## Quick Verification

```powershell
node --check js/engines.js
node --check js/reference.js
node --check js/tutorial.js
node --check js/app.js
```
