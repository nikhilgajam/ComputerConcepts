/* ============================================================================
   i18n, Localization & Design Systems Studio — 18 Structured Lessons
   Beginner -> Expert · NO leading numbers in title · NO quizzes
   window.I18N_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.I18N_TUTORIAL = [
    {
      id: 'i18n-vs-l10n',
      level: 'Beginner',
      lab: 'tz',
      title: 'Internationalization (i18n) vs Localization (l10n)',
      html: `
        <p><strong>Internationalization (i18n)</strong> is the engineering architecture that makes software adaptable to any language, script, region, or culture without rewriting code. <strong>Localization (l10n)</strong> is the adaptation itself: translating copy, formatting currencies, choosing local imagery, and complying with regional rules.</p>
        <h4>Key Distinctions</h4>
        <ul>
          <li><strong>i18n happens once in code:</strong> Externalize strings, use Unicode (UTF-8), adopt CSS logical properties, and rely on built-in <code>Intl</code> APIs.</li>
          <li><strong>l10n repeats per market:</strong> German copy, INR grouping, Arabic RTL layout, and local legal notices plug into the i18n foundation.</li>
          <li><strong>Avoid assumptions:</strong> Never concatenate sentence fragments, never assume 12/24-hour clocks, and never hardcode button widths for English.</li>
        </ul>
        <div class="callout ok"><strong>Rule of thumb:</strong> If adding a new language requires changing layout logic or regex parsers, you have an i18n bug, not a translation problem.</div>
      `
    },
    {
      id: 'bcp47-locale-tags',
      level: 'Beginner',
      lab: 'num',
      title: 'BCP 47 Locale Tags & Script Subtags',
      html: `
        <p>A locale identifier follows <strong>BCP 47</strong>: <code>language[-Script][-REGION][-u-extensions]</code>. It tells software both <em>how to speak</em> and <em>which regional conventions apply</em>.</p>
        <ul>
          <li><code>en-US</code> vs <code>en-GB</code> vs <code>en-IN</code>: Same language, different date orders, spelling, and number grouping (<code>12,34,567.89</code> in India!).</li>
          <li><code>zh-Hans-CN</code> vs <code>zh-Hant-TW</code>: Script subtag distinguishes Simplified vs Traditional Chinese more reliably than country alone.</li>
          <li><code>ar-EG-u-nu-latn</code>: Unicode extension overrides Arabic-Indic digits with Latin digits (<code>0–9</code>).</li>
        </ul>
        <p>Always normalize and pass BCP 47 tags directly to <code>Intl.*</code> APIs instead of writing fragile <code>locale.split('-')[0]</code> hacks.</p>
      `
    },
    {
      id: 'utc-vs-iana',
      level: 'Beginner',
      lab: 'tz',
      title: 'UTC Instants vs IANA Timezones',
      html: `
        <p>Fixed numeric offsets like <code>-05:00</code> describe a single moment, <em>not</em> a timezone. A real timezone is an <strong>IANA identifier</strong> such as <code>America/New_York</code> or <code>Asia/Kolkata</code> carrying historical and future Daylight Saving Time (DST) rules.</p>
        <h4>What to Store in Databases</h4>
        <ul>
          <li><strong>Past events &amp; logs:</strong> Store exact UTC instant (<code>2026-03-08T07:30:00Z</code>).</li>
          <li><strong>Future human meetings:</strong> Store local wall time (<code>2026-11-01 09:00</code>) <em>plus</em> the IANA timezone ID (<code>America/New_York</code>). If a government cancels DST next year, your meeting stays at 9 AM local!</li>
          <li><strong>Birthdays &amp; holidays:</strong> Store calendar date strings (<code>YYYY-MM-DD</code>) with <em>no</em> time or timezone attached.</li>
        </ul>
      `
    },
    {
      id: 'dst-traps',
      level: 'Intermediate',
      lab: 'tz',
      title: 'DST Spring-Forward Gaps & Fall-Back Ambiguity',
      html: `
        <p>Twice a year in DST-observing zones, local wall-clock time stops being a bijection with UTC:</p>
        <ul>
          <li><strong>Spring-Forward Gap (Non-Existent Hour):</strong> In <code>America/New_York</code> on <code>2026-03-08</code>, clocks jump from <code>01:59:59 EST</code> directly to <code>03:00:00 EDT</code>. <code>02:30</code> never existed!</li>
          <li><strong>Fall-Back Fold (Ambiguous Hour):</strong> On <code>2026-11-01</code>, clocks rewind from <code>01:59:59 EDT</code> back to <code>01:00:00 EST</code>. <code>01:30</code> happens twice, one hour apart.</li>
        </ul>
        <div class="callout warn"><strong>Production bug:</strong> Naive cron jobs scheduled at <code>02:30</code> skip an entire day in spring, and jobs at <code>01:30</code> double-bill users in fall unless they track UTC instants.</div>
        <p>Test both traps live in the <strong>Timezone &amp; DST Lab</strong>.</p>
      `
    },
    {
      id: 'iso8601-year-trap',
      level: 'Intermediate',
      lab: 'tz',
      title: 'ISO-8601 Week-Years (YYYY vs yyyy) & Fractional Offsets',
      html: `
        <p>Every December, thousands of apps display the wrong year because developers accidentally use uppercase <code>YYYY</code> (ISO week-numbering year) instead of lowercase <code>yyyy</code> (calendar year).</p>
        <ul>
          <li>On <code>2025-12-29</code> (Monday of ISO week <code>2026-W01</code>), <code>YYYY-MM-dd</code> formats as <strong><code>2026-12-29</code></strong> — jumping a full year into the future!</li>
          <li><strong>Fractional offsets:</strong> India (<code>+05:30</code>), Nepal (<code>+05:45</code>), and Chatham Islands (<code>+12:45</code>) break any code storing UTC offsets as integer hours. Always store offsets in <strong>minutes</strong>.</li>
        </ul>
      `
    },
    {
      id: 'cldr-plurals',
      level: 'Beginner',
      lab: 'plural',
      title: 'Why n === 1 Breaks Global Pluralization',
      html: `
        <p>English only distinguishes singular (<code>1</code>) from plural (everything else, including <code>0</code>). Writing <code>count === 1 ? 'item' : 'items'</code> fails across most of the world.</p>
        <ul>
          <li><strong>French:</strong> Both <code>0</code> and <code>1</code> use singular (<code>0 élément</code>, <code>1 élément</code>).</li>
          <li><strong>Russian &amp; Polish:</strong> Depend on both <code>n % 10</code> and <code>n % 100</code> — so <code>21 file</code> is singular, <code>22 files</code> is <code>few</code>, and <code>11 files</code> is <code>many</code>!</li>
          <li><strong>Arabic:</strong> Uses all <strong>6 CLDR categories</strong>: <code>zero</code>, <code>one</code>, <code>two</code>, <code>few</code>, <code>many</code>, and <code>other</code>.</li>
          <li><strong>Japanese / Chinese:</strong> Only use <code>other</code>.</li>
        </ul>
        <p>Use <code>Intl.PluralRules(locale).select(n)</code> directly instead of writing language-specific modulo logic.</p>
      `
    },
    {
      id: 'ordinals-and-decimals',
      level: 'Intermediate',
      lab: 'plural',
      title: 'Ordinal Plurals & Decimal Category Rules',
      html: `
        <p>Beyond counts (cardinals), UIs need rankings (ordinals): <code>1st</code>, <code>2nd</code>, <code>3rd</code>, <code>4th</code>. Passing <code>{ type: 'ordinal' }</code> to <code>Intl.PluralRules</code> maps <code>1 → one</code>, <code>2 → two</code>, <code>3 → few</code>, and <code>11 → other</code> (<code>11th</code>, not <code>11st</code>!).</p>
        <p>Fractional numbers also trigger special plural categories: in English, <code>1.5</code> selects <code>other</code> (<code>1.5 items</code>), whereas in French <code>1.5</code> selects <code>one</code> (<code>1,5 élément</code>). Always pass the actual numeric value to <code>Intl.PluralRules</code>.</p>
      `
    },
    {
      id: 'number-grouping',
      level: 'Beginner',
      lab: 'num',
      title: 'Number Grouping, Separators & Minor Currency Units',
      html: `
        <p>Numbers look drastically different across locales:</p>
        <ul>
          <li><code>en-US</code>: <code>$1,234,567.89</code> (3-digit groups, dot decimal)</li>
          <li><code>de-DE</code>: <code>1.234.567,89 €</code> (dot groups, comma decimal)</li>
          <li><code>en-IN</code>: <code>₹12,34,567.89</code> (lakh/crore 2-2-3 grouping!)</li>
          <li><code>ja-JP</code>: <code>¥1,234,568</code> (0 minor units — Yen has no cents)</li>
          <li><code>fr-FR</code>: <code>1 234 567,89 €</code> (narrow non-breaking space grouping!)</li>
        </ul>
        <div class="callout warn"><strong>Parsing trap:</strong> Feeding German <code>"1.234,56"</code> into JS <code>parseFloat()</code> silently returns <code>1.234</code> — off by a factor of 1,000!</div>
      `
    },
    {
      id: 'float-money-rounding',
      level: 'Intermediate',
      lab: 'num',
      title: 'Floating-Point Money Traps & Banker’s Rounding',
      html: `
        <p>Binary IEEE-754 floating-point numbers cannot represent base-10 fractions like <code>0.1</code> or <code>0.2</code> exactly. That is why <code>0.1 + 0.2 === 0.30000000000000004</code> in JavaScript, Python, and C.</p>
        <h4>Safe Money Patterns</h4>
        <ul>
          <li><strong>Store integer minor units:</strong> Store <code>1999</code> cents (or currency-aware exponent table: JPY 0, USD 2, BHD 3) alongside the ISO 4217 currency code.</li>
          <li><strong>Banker’s Rounding (Half-Even):</strong> Ties round to the nearest <em>even</em> digit (<code>2.5 → 2</code>, <code>3.5 → 4</code>). Unlike Half-Up, it avoids systematic upward drift across millions of ledger settlements.</li>
        </ul>
      `
    },
    {
      id: 'bidi-logical-vs-visual',
      level: 'Intermediate',
      lab: 'bidi',
      title: 'Bidirectional Text: Logical Memory vs Visual Order',
      html: `
        <p>Arabic and Hebrew are written <strong>right-to-left (RTL)</strong>, yet embedded English words and European digits (<code>0–9</code>) still flow <strong>left-to-right (LTR)</strong> inside the same sentence.</p>
        <p>Unicode stores characters in <strong>logical (reading) order</strong> in memory. The browser applies the <strong>Unicode Bidirectional Algorithm (UAX #9)</strong> at render time to reorder directional runs into visual order on screen.</p>
        <div class="callout ok"><strong>Isolation rule:</strong> Always wrap dynamic user-generated strings, brands, or counts in <code>&lt;bdi&gt;…&lt;/bdi&gt;</code> so punctuation and numbers do not jump into the wrong run.</div>
      `
    },
    {
      id: 'css-logical-properties',
      level: 'Intermediate',
      lab: 'bidi',
      title: 'CSS Logical Properties for Instant RTL Mirroring',
      html: `
        <p>Physical CSS properties (<code>margin-left</code>, <code>padding-right</code>, <code>text-align: left</code>, <code>border-left</code>) hardcode screen coordinates and collapse when <code>dir="rtl"</code> is applied.</p>
        <ul>
          <li><code>margin-inline-start</code> replaces <code>margin-left</code>.</li>
          <li><code>padding-inline</code> replaces left/right padding.</li>
          <li><code>text-align: start</code> aligns to the reading edge in both LTR and RTL.</li>
          <li><code>inset-inline-end</code> positions badges &amp; close icons properly.</li>
        </ul>
        <p>Mirror directional navigation icons (back arrows, steppers), but <strong>never mirror</strong> clocks, media play buttons, checkmarks, or brand logos.</p>
      `
    },
    {
      id: 'icu-messageformat',
      level: 'Intermediate',
      lab: 'icu',
      title: 'ICU MessageFormat: Plurals, Select & Nested Syntax',
      html: `
        <p><strong>ICU MessageFormat</strong> lets translators reorder words, decline plurals, and adapt gender inside a <em>single</em> translatable string instead of forcing engineers to stitch fragments together.</p>
        <pre>{gender, select,
  female {{name} shared her}
  male   {{name} shared his}
  other  {{name} shared their}
} {count, plural,
  =0    {empty folder}
  one   {# file}
  other {# files}
}.</pre>
        <p>Use exact matches like <code>=0</code> when you want natural phrasing ("no messages") instead of awkwardly injecting a digit ("0 messages").</p>
      `
    },
    {
      id: 'pseudo-localization',
      level: 'Beginner',
      lab: 'icu',
      title: 'Pseudo-Localization & Catching Truncation Early',
      html: `
        <p>Before paying for professional translation across 15 languages, run <strong>pseudo-localization</strong> on your English source strings. It automatically:</p>
        <ol>
          <li>Replaces ASCII letters with accented lookalikes (<code>Save → Šáṽé</code>) to expose font or encoding bugs.</li>
          <li>Expands prose length by <strong>+30% to +40%</strong> to simulate German or Finnish expansion.</li>
          <li>Wraps strings in <code>[brackets]</code> so clipped text or unlocalized hardcoded strings jump out visually.</li>
          <li><strong>Preserves <code>{placeholders}</code> and <code>&lt;tags&gt;</code></strong> untouched!</li>
        </ol>
        <p>Test how hardcoded button widths clip pseudo-localized labels in the <strong>ICU &amp; Pseudo-Loc Lab</strong>.</p>
      `
    },
    {
      id: 'fluid-type-clamp',
      level: 'Intermediate',
      lab: 'type',
      title: 'Modular Type Scales & Fluid CSS clamp()',
      html: `
        <p>A <strong>modular type scale</strong> multiplies a base font size by a harmonic ratio (e.g., <code>1.200</code> Minor Third, <code>1.250</code> Major Third, or <code>1.618</code> Golden Ratio) to produce consistent visual hierarchy without guesswork.</p>
        <p>Combine scales with CSS <code>clamp(min, preferred, max)</code> to eliminate clunky media-query jumps:</p>
        <pre>slope = (maxPx - minPx) / (maxVw - minVw)
intercept = minPx - slope * minVw
font-size: clamp(minRem, interceptRem + slopeVw, maxRem);</pre>
        <p>Always include a <code>rem</code> component alongside <code>vw</code> in the preferred expression so browser zoom and user font-size accessibility preferences continue working!</p>
      `
    },
    {
      id: 'design-tokens-3tier',
      level: 'Advanced',
      lab: 'tokens',
      title: 'Three-Tier Design Token Architecture',
      html: `
        <p>Scalable design systems never sprinkle raw hex values like <code>#38bdf8</code> directly inside components. Instead, they separate decisions into three tiers:</p>
        <ol>
          <li><strong>Primitive Tokens:</strong> Raw context-free values (<code>slate-900: #111827</code>, <code>sky-400: #38bdf8</code>).</li>
          <li><strong>Semantic Tokens:</strong> Intent aliases that swap per theme (<code>bg-surface</code>, <code>text-muted</code>, <code>accent</code>).</li>
          <li><strong>Component Tokens:</strong> Scoped bindings (<code>btn-primary-bg → semantic.accent</code>).</li>
        </ol>
        <div class="callout ok"><strong>Multi-brand payoff:</strong> Adding Light, Dark, or High-Contrast themes only requires remapping Tier 2 semantic pointers — zero component CSS edits!</div>
      `
    },
    {
      id: 'wcag-contrast',
      level: 'Intermediate',
      lab: 'tokens',
      title: 'WCAG 2.2 Luminance & Contrast Validation',
      html: `
        <p>Color accessibility relies on <strong>relative luminance</strong> (linearized sRGB weighted by human eye sensitivity: <code>0.2126 R + 0.7152 G + 0.0722 B</code>), not naive brightness averages.</p>
        <ul>
          <li><strong>AA Normal Text:</strong> Contrast ratio <code>≥ 4.5:1</code></li>
          <li><strong>AA Large Text (≥24px or ≥18.67px bold) &amp; UI Controls:</strong> <code>≥ 3.0:1</code></li>
          <li><strong>AAA Normal Text:</strong> <code>≥ 7.0:1</code></li>
        </ul>
        <p>Test custom Dark, Light, and High-Contrast pairs live inside the <strong>Design Tokens Lab</strong>.</p>
      `
    },
    {
      id: 'locale-collation',
      level: 'Advanced',
      lab: 'collate',
      title: 'Locale Collation, Sorting & Natural Numbers',
      html: `
        <p>JavaScript’s default <code>Array.prototype.sort()</code> compares UTF-16 code units, causing two major bugs:</p>
        <ul>
          <li><strong>Numeric chaos:</strong> <code>['file10', 'file2', 'file1']</code> sorts as <code>file1, file10, file2</code>! Fix with <code>new Intl.Collator(loc, { numeric: true })</code>.</li>
          <li><strong>Alphabetical bias:</strong> In <code>de-DE</code>, <code>ä</code> sorts near <code>a</code>; in <code>sv-SE</code> (Swedish), <code>ä</code> and <code>ö</code> are distinct letters sorted <strong>at the very end after <code>z</code></strong>!</li>
        </ul>
        <p>Tuning <code>sensitivity</code> (<code>base</code>, <code>accent</code>, <code>case</code>, <code>variant</code>) lets search boxes match <code>cafe</code> to <code>café</code> cleanly.</p>
      `
    },
    {
      id: 'text-expansion-planning',
      level: 'Expert',
      lab: 'collate',
      title: 'Planning UI Layouts for Global Text Expansion',
      html: `
        <p>English is unusually compact for UI labels. When translated into other scripts, length changes dramatically:</p>
        <ul>
          <li><strong>Short strings (1–10 chars):</strong> Buttons like <code>Edit</code> or <code>OK</code> can expand by <strong>+100% to +250%</strong> in German or Finnish.</li>
          <li><strong>Medium labels &amp; prose:</strong> German averages <code>+30%</code>, Finnish <code>+40%</code>, French/Spanish <code>+20–22%</code>.</li>
          <li><strong>CJK scripts:</strong> Japanese and Chinese shrink horizontally by <code>15–20%</code>, but require taller line-heights for dense ideographs.</li>
        </ul>
        <div class="callout ok"><strong>Layout checklist:</strong> Let buttons hug content with <code>padding-inline</code> instead of fixed pixel widths, prefer vertical stacking over cramped multi-column headers, and run pseudo-loc on every PR.</div>
      `
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
