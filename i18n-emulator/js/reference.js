/* ============================================================================
   i18n, Localization & Design Systems Studio — Quick Reference Cheat Sheet
   window.I18N_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.I18N_REFERENCE = [
    {
      section: 'BCP 47 Locale Tags & Built-in Intl APIs',
      headers: ['API / Tag', 'Example', 'Purpose & Key Trap'],
      rows: [
        ['BCP 47 Structure', 'zh-Hant-TW-u-nu-latn', 'language-Script-REGION-u-extension. Always treat as opaque string.'],
        ['Intl.DateTimeFormat', "new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata' })", 'Zone-aware formatting. Always pass explicit IANA timeZone for backend/scheduled dates.'],
        ['Intl.PluralRules', "new Intl.PluralRules('ar').select(2)", 'Returns exact CLDR category (zero, one, two, few, many, other). Never assume n === 1!'],
        ['Intl.NumberFormat', "new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })", 'Handles grouping (12,34,567.89), decimals, and currency minor units (JPY=0).'],
        ['Intl.Collator', "new Intl.Collator('sv-SE', { numeric: true })", 'Locale-aware sorting (ö at end in Swedish) and natural numeric order (file2 < file10).'],
        ['Intl.RelativeTimeFormat', "new Intl.RelativeTimeFormat('fr').format(-2, 'day')", 'Produces localized "il y a 2 jours" cleanly.']
      ]
    },
    {
      section: 'Timezone, DST & ISO-8601 Traps',
      headers: ['Trap', 'Bad Example', 'Correct Rule'],
      rows: [
        ['Store UTC vs Local', '2026-03-08 02:30 (no zone)', 'Store UTC ISO-8601 (Z) for past/machine events; store wall time + IANA zone for future meetings.'],
        ['Spring-Forward Gap', '2026-03-08 02:30 America/New_York', 'Non-existent wall time! Clocks jump 02:00 → 03:00.'],
        ['Fall-Back Ambiguous Hour', '2026-11-01 01:30 America/New_York', 'Occurs TWICE (EDT -04:00 and EST -05:00). Requires explicit offset.'],
        ['YYYY vs yyyy', 'format(2025-12-29, "YYYY-MM-dd") → 2026-12-29', 'YYYY is ISO week-year; yyyy is calendar year.'],
        ['Half/Quarter-Hour Offsets', 'offsetHours = Math.floor(min / 60)', 'Breaks India (+05:30), Nepal (+05:45), Chatham (+12:45). Store minutes!'],
        ['Fixed 24h Day Assumption', 'timestamp + 86400_000', 'DST transition days are 23 hours or 25 hours long!']
      ]
    },
    {
      section: 'CLDR Cardinal Plural Categories',
      headers: ['Locale', 'Categories', 'Notable Rule'],
      rows: [
        ['en (English)', 'one, other', 'Only exact integer 1 is one; 0 and 1.5 are other.'],
        ['fr (French)', 'one, many, other', 'Both 0 and 1 are one; large exact millions take many.'],
        ['ru / pl (Slavic)', 'one, few, many, other', '21 → one, 22–24 → few, 11–14 → many (mod 100 exception!).'],
        ['ar (Arabic)', 'zero, one, two, few, many, other', 'All 6 CLDR categories active! 0=zero, 1=one, 2=two, 3–10=few, 11–99=many.'],
        ['ja / zh / ko', 'other', 'No grammatical plural inflection.']
      ]
    },
    {
      section: 'Money & Rounding Rules',
      headers: ['Concept', 'Rule / Formula', 'Why It Matters'],
      rows: [
        ['IEEE-754 Float Trap', '0.1 + 0.2 === 0.30000000000000004', 'Never store money in binary floats; use integer minor units or Decimal.'],
        ['Minor Unit Variations', 'USD/EUR: 2 · JPY/KRW: 0 · BHD/KWD: 3', 'Never hardcode ×100 across currencies!'],
        ['Banker’s Rounding (Half-Even)', '2.5 → 2, 3.5 → 4, 4.5 → 4', 'Eliminates upward bias over millions of financial ledger entries.'],
        ['Half-Up Rounding', '2.5 → 3, -2.5 → -3', 'Common in retail receipts, introduces positive cumulative bias.'],
        ['Separator Parsing', 'German "1.234,56" ≠ parseFloat() "1.234"', 'Always parse with locale metadata or send canonical JSON numbers.']
      ]
    },
    {
      section: 'CSS Logical Properties (BiDi / RTL)',
      headers: ['Avoid (Physical)', 'Use (Logical)', 'Behavior in dir="rtl"'],
      rows: [
        ['margin-left / margin-right', 'margin-inline-start / margin-inline-end', 'Automatically flips to right / left.'],
        ['padding-left / padding-right', 'padding-inline-start / padding-inline-end', 'Flips inline padding symmetrically.'],
        ['text-align: left / right', 'text-align: start / end', 'Aligns to reading start edge.'],
        ['border-left / border-right', 'border-inline-start / border-inline-end', 'Accent stripe jumps to reading start.'],
        ['left / right (positioned)', 'inset-inline-start / inset-inline-end', 'Badges & drawers anchor properly.'],
        ['String Concatenation', 'Wrap dynamic names in <bdi>…</bdi>', 'Prevents punctuation & numbers from jumping across mixed runs.']
      ]
    },
    {
      section: 'Fluid Typography, Tokens & WCAG 2.2',
      headers: ['Topic', 'Standard / Formula', 'Target'],
      rows: [
        ['CSS clamp()', 'clamp(minRem, interceptRem + slopeVw, maxRem)', 'Smooth linear scale between minVw and maxVw with zero breakpoints.'],
        ['WCAG 2.2 Contrast (AA)', '(L1 + 0.05) / (L2 + 0.05)', '≥ 4.5:1 normal text · ≥ 3.0:1 large text (≥24px or ≥18.67px bold) & UI icons.'],
        ['WCAG 2.2 Contrast (AAA)', '(L1 + 0.05) / (L2 + 0.05)', '≥ 7.0:1 normal text · ≥ 4.5:1 large text.'],
        ['3-Tier Token Pipeline', 'Primitive → Semantic → Component', 'Themes swap only Tier 2 mappings; components never hardcode hex values.'],
        ['Pseudo-Localization', '[Åççéñŧéð +35% {name}]', 'Catches hardcoded widths, missing translations & broken string concatenation early.']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
