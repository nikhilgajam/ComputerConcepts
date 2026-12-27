# Testing & Software Engineering Studio

A zero-dependency, 100% offline (`file://`) interactive workbench for mastering software craft, design patterns, SOLID principles, automated testing, refactoring, architecture, and staff-level technical decisions.

## Open
Double-click `index.html` or launch it from the main ComputerConcepts hub (`../index.html`). No build step, server, or internet connection required.

## Interactive Labs (`1`–`8`)
1. **Design Patterns Explorer** — 10 essential GoF + modern patterns (**Factory Method, Builder, Singleton, Adapter, Decorator, Facade, Proxy, Observer, Strategy, Command**) with UML SVGs, Problem → Solution, Before/After diffs, live runnable mini-demos, and trade-offs.
2. **SOLID Principles Refactor Lab** — Side-by-side violation vs clean diffs for **SRP, OCP, LSP, ISP, DIP** with coupling/testability bars and an interactive Dependency Injection Container tracer.
3. **Test Pyramid & Mutation Testing Lab** — Tune Unit / Integration / E2E counts & flake % to calculate CI runtime, flake risk, confidence score, and Ice-Cream Cone warnings; run real code mutants against toggleable test assertions to compare **Line Coverage %** vs **Mutation Score %**.
4. **Property-Based Testing & Fuzzing Playground** — Run 200 seeded randomized edge-case inputs against invariants (`length`, `sorted`, `elements`, `idempotent`, `roundtrip`, `ordered`) and automatically shrink counterexamples to minimal reproducers.
5. **TDD Red–Green–Refactor Simulator** — Step through real **FizzBuzz** and **Password Validator** katas with the live assertion suite executing at every cycle.
6. **Code Smells & Cyclomatic Complexity Analyzer** — Paste any JavaScript function or pick presets to compute McCabe Cyclomatic Complexity (`M = 1 + decision points`), nesting depth, LOC, params, detected smells, and grade (`A`–`F`).
7. **Architecture Styles & Dependency Rule Lab** — Compare **Layered, Hexagonal, Clean/Onion, Modular Monolith, Event-Driven, and Microservices** SVGs plus a Microservices Readiness Scorer.
8. **ADR Generator & PR Review Studio** — Export clean Markdown Architecture Decision Records (`.md`) and practice spotting real bugs, security risks, and clean code across 4 mini PR diffs.

## Shortcuts & Extras
- `1`–`8` switch labs | `Ctrl+K` Quick Jump palette | `?` Searchable Reference | `Esc` closes modals
- **Tutorial (18 lessons)**: Beginner-to-expert guide with `localStorage` progress, completion checkboxes, and direct "Open Live Lab" buttons.

## Files
- `favicon.svg` — Blueprint/layers/checkmark SVG icon
- `index.html` — 8-lab workspace + Tutorial, Reference & Command Palette modals
- `js/engines.js` — Core simulators & analyzers (`window.SWEEngines`)
- `js/reference.js` — Searchable cheat sheet (`window.SWE_REFERENCE`)
- `js/tutorial.js` — 18-lesson curriculum (`window.SWE_TUTORIAL`)
- `js/app.js` — UI wiring, live demos, SVGs, modals & shortcuts
- `README.md` — Documentation

Reuses shared dark engineering theme from `../dbms-emulator/css/styles.css` without modifying it.
