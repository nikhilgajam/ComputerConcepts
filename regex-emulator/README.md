# Regex, Text & Unicode Studio

A zero-dependency, 100% offline interactive studio (`file://` and GitHub Pages ready) covering regular expressions, finite automata, ReDoS analysis, Unicode encodings, diff algorithms, globs, JSONPath, and text normalization.

## Interactive Labs

1. **Regex Tester, Capture Groups & Highlighter** — Flags (`g, i, m, s, u`), named capture groups, zero-length match safety, live highlighter, replacement preview (`$1`, `$<name>`), and 6 presets.
2. **NFA Regex Engine & Backtracking Visualizer** — Real Thompson `Regex → NFA` compiler supporting literals, `.`, `|`, `*`, `+`, `?`, `(...)`, character classes, SVG state diagram, lock-step NFA simulation (`O(n·m)`), and DFS backtracking trace.
3. **ReDoS (Catastrophic Backtracking) Analyzer** — Safe bounded backtracking simulator comparing exponential `2ⁿ` patterns (e.g. `(a+)+$`, `(a|aa)+$`) against linear fixes with an SVG step curve and static AST vulnerability linter.
4. **Unicode, UTF-8 / UTF-16 / UTF-32 Byte Encoder** — Exact RFC 3629 UTF-8 bytes with binary bit prefixes, UTF-16 surrogate pairs, UTF-32 code units, and grapheme clusters vs JS `.length`.
5. **Myers / LCS Diff Visualizer** — Exact `Myers O((N+M)D)` shortest edit script and classic `LCS` DP diff with inline character highlights and unified patch (`@@ -a,b +c,d @@`) output.
6. **Glob, Wildcard & `.gitignore` Matcher** — Tests `*`, `**`, `?`, `[a-z]`, `{a,b}`, and negation (`!dist/...`) with last-rule-wins semantics and compiled JS `RegExp` equivalents.
7. **JSONPath & Query Extractor** — Subset evaluator supporting `$`, `.key`, `[0]`, `[-1]`, `[*]`, `..key`, slices `[0:2]`, and filter predicates `[?(@.price < 20)]`.
8. **Text Normalization, Escaping & Encoding Inspector** — Side-by-side `NFC / NFD / NFKC / NFKD` equality checks, HTML/JSON/URL/RegExp/Base64 escaping, `LF vs CRLF` converter, and invisible/homoglyph detector.

## Included Tools

- **18-Lesson Academy** (`📖 Tutorial (18)`) with `localStorage` progress tracking and direct lab links.
- **Searchable Reference** (`? Ref`) covering regex flags, UTF-8 prefixes, ReDoS patterns, JSONPath, and normalization.
- **Quick Jump Palette** (`Ctrl+K`) and numeric keyboard shortcuts (`1`–`8`).

## Files

- `index.html` — App shell, 8 lab views, and modals (reuses `../dbms-emulator/css/styles.css`)
- `js/engines.js` — Pure computation engines (`window.RegexEngines`)
- `js/reference.js` — Quick reference data (`window.REGEX_REFERENCE`)
- `js/tutorial.js` — 18-lesson curriculum (`window.REGEX_TUTORIAL`)
- `js/app.js` — Interactive UI controller
- `favicon.svg` — Custom vector icon
