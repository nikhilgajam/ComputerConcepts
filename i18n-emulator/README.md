# i18n, Localization & Design Systems Studio

Zero-dependency, 100% offline (`file://` and GitHub Pages ready) interactive learning studio for internationalization (`Intl.*`), localization engineering, BiDi/RTL layout, fluid typography, accessibility contrast, and design-token architecture.

## 8 Interactive Labs

1. **Timezone, DST & ISO-8601 Trap Simulator** — Compare UTC instants across 8 global IANA zones (`UTC`, `America/New_York`, `Europe/London`, `Asia/Kolkata`, `Asia/Tokyo`, `Australia/Sydney`, `America/Sao_Paulo`, `Pacific/Auckland`), detect Spring-Forward non-existent hours (`02:30`) and Fall-Back ambiguous hours (`01:30`), and explore `YYYY` vs `yyyy` ISO week-year bugs plus half/quarter-hour offsets.
2. **CLDR Plural Rules (`Intl.PluralRules`) Explorer** — Live cardinal and ordinal rules across `en`, `fr`, `ru`, `pl`, `ar` (all 6 CLDR categories: `zero, one, two, few, many, other`), and `ja` with an integer band visualizer.
3. **Numbers, Currencies, Float Traps & Rounding Lab** — Side-by-side formatting across `en-US`, `de-DE`, `en-IN` (lakh/crore grouping), `fr-FR`, `ja-JP` (0 decimals), `ar-EG`, and `zh-CN`, `formatToParts()` breakdown, IEEE-754 money bugs vs integer minor units, and Banker's Rounding (Half-Even) vs Half-Up.
4. **BiDi & RTL Layout Simulator** — Live `dir="ltr"` vs `dir="rtl"` comparison of CSS Logical Properties vs broken physical properties, plus Unicode logical-vs-visual run visualization and `<bdi>` isolation.
5. **ICU MessageFormat & Pseudo-Localization Tester** — Self-contained parser/evaluator for `plural`, `select`, and `{name}` interpolation alongside `+35%` accented pseudo-localization that preserves `{placeholders}` and `<tags>`, paired with a live hardcoded-width truncation checker.
6. **Fluid Typography (`clamp()`) & Spacing Scale Builder** — Modular type scale ratios (`1.125` to `1.618`), exact CSS `clamp(min, preferred, max)` calculator, interactive `320px → 1440px` viewport curve SVG, spacing grid, and copy-ready CSS Custom Properties.
7. **Design Tokens & Multi-Theme Architecture Lab** — Editable 3-tier token pipeline (`Primitive → Semantic → Component`) across Dark, Light, and High-Contrast themes with live WCAG 2.2 luminance/contrast checks and W3C JSON / CSS export.
8. **Locale Collation, Sorting & Text Expansion Inspector** — `Intl.Collator` side-by-side comparison (`en-US`, `de-DE`, `sv-SE`, natural numeric order, accent/case sensitivity) vs naive UTF-16 `.sort()`, plus a UI language expansion chart.

## Files

- `favicon.svg` — Custom studio SVG icon.
- `index.html` — Shell, 8 lab views, tutorial/reference/palette modals (reuses `../dbms-emulator/css/styles.css`).
- `js/engines.js` — Pure calculation & `Intl` engine layer (`window.I18nEngines`).
- `js/reference.js` — Searchable quick reference cheat sheet (`window.I18N_REFERENCE`).
- `js/tutorial.js` — 18 beginner-to-expert lessons (`window.I18N_TUTORIAL`).
- `js/app.js` — DOM bindings, SVG rendering, modals, keyboard shortcuts, and `localStorage` progress.
