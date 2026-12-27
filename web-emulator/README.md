# Web & Browser Studio

A standalone, zero-dependency, 100% offline interactive studio covering browser internals, modern HTML/CSS/JavaScript, HTTP/CORS/Caching, storage, Core Web Vitals, and WCAG 2.1/2.2 accessibility.

Open `index.html` directly in any browser — no server, bundler, or external CDN required.

## Interactive Labs (Shortcuts `1`–`8`)

1. **JavaScript Event Loop Visualizer** — Step through Call Stack, Web APIs, Microtask Queue, `rAF` / Render Queue, Macrotask Queue, and Console Output across 5 presets (Classic Promise vs `setTimeout`, Nested Microtasks, `async/await` Ordering, `rAF` + Microtask + Timer, Event Bubbling & Microtasks).
2. **Critical Rendering Path & Layout Thrashing** — Interactive `URL → DNS/TLS/HTTP → DOM → CSSOM → Render Tree → Layout → Paint → Composite` stepper, `<script>` / `async` / `defer` / `type="module"` waterfall comparison, and CSS property pipeline impact inspector.
3. **CSS Flexbox & Grid Playground** — Real-time visual preview for Flexbox and CSS Grid presets (`Auto-Fit Cards`, `Holy Grail`, `Bento Dashboard`, `12-Col Split`) with copy-ready CSS generation.
4. **DOM Events & CSS Specificity Calculator** — Nested `Grandparent → Parent → Child` propagation tracer (Capture, Target, Bubble, `stopPropagation()`, Event Delegation) plus a Selectors Level 4 specificity calculator `(a, b, c)` supporting `:where()`, `:is()`, `:not()`, `:has()`, `:nth-child(... of S)`, attributes, and pseudo-elements.
5. **HTTP, CORS, Cache-Control & Cookies Lab** — Preflight `OPTIONS` vs Simple Request evaluator, RFC 9111 `Cache-Control` + `ETag` timeline (`200 Cache HIT`, `304 Not Modified`, `200 Network`), and `Set-Cookie` security matrix (`HttpOnly`, `Secure`, `SameSite`).
6. **Browser Storage & Lifecycle Comparator** — Side-by-side matrix for `localStorage`, `sessionStorage`, `Cookies`, `IndexedDB`, `Cache API`, and Memory, plus a live read/write sandbox.
7. **Core Web Vitals & Performance Budget Lab** — Interactive `LCP`, `INP`, and `CLS` gauges using official Google thresholds (`LCP ≤ 2.5s`, `INP ≤ 200ms`, `CLS ≤ 0.1`), a CLS `impactFraction × distanceFraction` calculator, and actionable fix checklists.
8. **Accessibility (a11y) & WCAG 2.2 Contrast Checker** — Real relative luminance & contrast ratio calculator `(L1 + 0.05) / (L2 + 0.05)` with AA/AAA Normal & Large text badges, Semantic HTML vs Div-Soup comparison, and WAI-ARIA keyboard cheat sheet.

## Built-In Learning Tools

- **Tutorial (`18` lessons)** — Beginner-to-expert curriculum with `localStorage` completion tracking and "Open Live Lab" deep links.
- **Reference (`? Ref`)** — Searchable cheat sheet covering HTTP, CORS, Caching, HTML5, CSS, Web APIs, Core Web Vitals, WCAG, and JS quirks.
- **Quick Jump (`Ctrl+K`)** — Instant navigation across labs, lessons, presets, and actions.

## Files

- `favicon.svg` — Custom browser/code-window icon.
- `index.html` — Workspace shell, 8 labs, modals, and studio-specific styling (reuses `../dbms-emulator/css/styles.css`).
- `js/engines.js` — `window.WebEngines` pure simulation and calculation engines.
- `js/reference.js` — `window.WEB_REFERENCE` searchable cheat sheet data.
- `js/tutorial.js` — `window.WEB_TUTORIAL` 18-lesson curriculum.
- `js/app.js` — UI wiring, live previews, animations, shortcuts, and persistence.
