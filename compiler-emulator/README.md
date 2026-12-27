# Compiler Studio — Compilers, Automata & Theory of Computation Lab

Zero-dependency, offline-ready (`file://`) interactive studio covering the full compiler pipeline and automata/computability theory across **8 hands-on labs**, a **searchable reference**, a **Quick Jump palette (`Ctrl+K`)**, and an **18-lesson beginner-to-expert tutorial** with `localStorage` progress tracking.

## Interactive Labs

1. **Lexer & Regex Lab** — Real scanner with `line:col` positions, token classes (`KEYWORD`, `IDENT`, `NUMBER`, `FLOAT`, `HEX`, `STRING`, `OPERATOR`, `PUNCT`, `COMMENT`, `ERROR`), symbol table extraction, presets, and a live regex tester (`g`, `i`, `m`, positions, capture groups, highlighted preview).
2. **Parser, AST & LL(1) Grammar Lab** — Recursive-descent parser for arithmetic, comparison, assignment, and call expressions with SVG AST, RPN/Prefix output, optional env evaluation, and column error pointers. Includes an **LL(1) Grammar Analyzer** computing `FIRST`, `FOLLOW`, parse tables, conflicts, and predictive parse traces.
3. **3-Address Code (TAC) & Optimization Passes** — Lowers expressions or multi-statement snippets into TAC with toggleable passes: **Constant Folding**, **Constant Propagation**, **Algebraic Identities**, **CSE**, and **Dead Code Elimination (DCE)**, plus Before vs After IR diff and pass logs.
4. **CFG, Liveness & Register Allocation** — Builds Basic Blocks & CFG SVG from TAC with `if/goto/label`, runs iterative backward liveness (`USE`, `DEF`, `IN`, `OUT`), and performs **Chaitin–Briggs graph-coloring** register allocation for configurable `K` registers (showing interference graph SVG, assignments, and spills).
5. **DFA & NFA Simulator** — 5 classic DFAs (`ends in 01`, `even 1s`, `divisible by 3`, `starts 1 ends 0`, `no 11`) with animated SVG state diagrams, step/play controls, transition traces, and worked **NFA → DFA Subset Construction** examples.
6. **PDA (Pushdown Automaton) Lab** — Live LIFO stack simulator for `aⁿbⁿ`, balanced `() / []`, and center-marked palindromes `w c wᴿ` with step playback.
7. **Turing Machine Studio** — 4 deterministic single-tape programs (**Binary +1**, **Unary Addition**, **0ⁿ1ⁿ Recognizer**, **Binary Palindrome**) with dynamic tape head, speed control, active rule highlighting, and execution logs.
8. **Target Codegen, Stack VM & Theory Explorer** — Lowers TAC to **pseudo-x86 / 8086** assembly and **Stack-VM bytecode**, includes a live step-by-step **Stack Machine VM**, plus interactive **Chomsky Hierarchy** and **Decidability / Complexity (`P`, `NP`, `NP-C`, `RE`, Undecidable)** explorers.

## Structure

- `index.html` — Workspace shell, 8 labs, modals, shortcuts (`1`–`8`, `Ctrl+K`, `Esc`)
- `js/engines.js` — All pure client-side compiler & automata engines
- `js/reference.js` — Searchable reference data
- `js/tutorial.js` — 18-lesson academy curriculum
- `js/app.js` — UI bindings, SVG renderers, playback controls & modals
- Reuses shared theme `../dbms-emulator/css/styles.css` (unmodified)

## Running

Open [`index.html`](index.html) directly in any modern browser—no build step or server required.
