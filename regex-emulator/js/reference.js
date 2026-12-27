/* ============================================================================
   Regex, Text & Unicode Studio — Searchable Quick Reference
   Exposes window.REGEX_REFERENCE
   ============================================================================ */
(function (global) {
  "use strict";

  global.REGEX_REFERENCE = [
    // Regex Syntax & Tokens
    { cat: "regex", group: "Regex Character Classes & Escapes", syntax: ". (dot)", desc: "Matches any single char except line terminators (\\n, \\r). With /s flag (dotAll), matches newlines too.", tag: "Class" },
    { cat: "regex", group: "Regex Character Classes & Escapes", syntax: "\\d  /  \\D", desc: "ASCII digit [0-9] vs non-digit [^0-9]. Note: does NOT match Arabic-Indic or Devanagari digits.", tag: "Class" },
    { cat: "regex", group: "Regex Character Classes & Escapes", syntax: "\\w  /  \\W", desc: "Word character [A-Za-z0-9_] vs non-word character.", tag: "Class" },
    { cat: "regex", group: "Regex Character Classes & Escapes", syntax: "\\s  /  \\S", desc: "Whitespace (space, tab, newline, NBSP, etc.) vs non-whitespace.", tag: "Class" },
    { cat: "regex", group: "Regex Character Classes & Escapes", syntax: "[a-z0-9]  /  [^0-9]", desc: "Custom character set / negated set. Inside [...], most metacharacters lose special meaning.", tag: "Class" },
    { cat: "regex", group: "Regex Character Classes & Escapes", syntax: "\\p{Letter}  (\\p{Emoji})", desc: "Unicode property escape (requires /u flag). Matches letters across all scripts accurately.", tag: "Unicode" },

    // Anchors & Lookaround
    { cat: "regex", group: "Anchors, Groups & Lookaround", syntax: "^  /  $", desc: "Start / end of string (or line when /m multiline flag is enabled).", tag: "Anchor" },
    { cat: "regex", group: "Anchors, Groups & Lookaround", syntax: "\\b  /  \\B", desc: "Word boundary (between \\w and \\W or edge of string) vs non-boundary.", tag: "Anchor" },
    { cat: "regex", group: "Anchors, Groups & Lookaround", syntax: "(...)  /  (?:...)", desc: "Capturing group (creates $1) vs non-capturing group (grouping only, slightly faster).", tag: "Group" },
    { cat: "regex", group: "Anchors, Groups & Lookaround", syntax: "(?<name>...)", desc: "Named capturing group. Accessible via match.groups.name and replacement $<name>.", tag: "Group" },
    { cat: "regex", group: "Anchors, Groups & Lookaround", syntax: "(?=...)  /  (?!...)", desc: "Positive / negative lookahead — zero-width assertion checking what follows.", tag: "Lookaround" },
    { cat: "regex", group: "Anchors, Groups & Lookaround", syntax: "(?<=...)  /  (?<!...)", desc: "Positive / negative lookbehind — zero-width assertion checking what precedes.", tag: "Lookaround" },

    // Quantifiers & Flags
    { cat: "quant", group: "Quantifiers & Engine Flags", syntax: "*   +   ?", desc: "0 or more, 1 or more, 0 or 1. Greedy by default (consumes as much as possible).", tag: "Greedy" },
    { cat: "quant", group: "Quantifiers & Engine Flags", syntax: "*?   +?   ??", desc: "Lazy (reluctant) quantifiers: match as few characters as possible first.", tag: "Lazy" },
    { cat: "quant", group: "Quantifiers & Engine Flags", syntax: "{n}  {n,}  {n,m}", desc: "Exact count n, at least n, or between n and m repetitions inclusive.", tag: "Range" },
    { cat: "quant", group: "Quantifiers & Engine Flags", syntax: "g  i  m  s  u", desc: "Global (all matches), Ignore-case, Multiline (^/$ per line), dotAll (. matches \\n), Unicode mode.", tag: "Flags" },
    { cat: "quant", group: "Quantifiers & Engine Flags", syntax: "Thompson NFA", desc: "Lock-step simulation tracking all active states in parallel. Guaranteed O(n·m) time, zero ReDoS.", tag: "Engine" },
    { cat: "quant", group: "Quantifiers & Engine Flags", syntax: "Backtracking DFS", desc: "Tries one path deeply and rewinds on failure. Supports backreferences & lookaround, risks O(2ⁿ) ReDoS.", tag: "Engine" },

    // ReDoS Patterns
    { cat: "redos", group: "ReDoS Patterns & Defenses", syntax: "(a+)+$", desc: "Classic nested unbounded quantifier — 2ⁿ ways to partition 'aaa...!' before failing at '$'.", tag: "Evil" },
    { cat: "redos", group: "ReDoS Patterns & Defenses", syntax: "(a|aa)+$", desc: "Overlapping alternation inside a loop — exponential paths even without nested quantifiers.", tag: "Evil" },
    { cat: "redos", group: "ReDoS Patterns & Defenses", syntax: ".*.*=$", desc: "Adjacent unbounded wildcards — quadratic O(n²) backtracking on strings missing '='.", tag: "Risk" },
    { cat: "redos", group: "ReDoS Patterns & Defenses", syntax: "[^=]*=$", desc: "Negated character class eliminates overlap — strictly linear O(n) execution.", tag: "Safe" },
    { cat: "redos", group: "ReDoS Patterns & Defenses", syntax: "RE2 / Rust regex", desc: "Automata-based engines guaranteeing linear time by omitting backreferences and lookaround.", tag: "Defense" },

    // Unicode & Encodings
    { cat: "unicode", group: "Unicode & UTF Encodings (RFC 3629)", syntax: "0xxxxxxx", desc: "UTF-8 1-byte sequence (U+0000..U+007F). Identical to 7-bit ASCII.", tag: "UTF-8" },
    { cat: "unicode", group: "Unicode & UTF Encodings (RFC 3629)", syntax: "110xxxxx 10xxxxxx", desc: "UTF-8 2-byte sequence (U+0080..U+07FF). Covers Latin accents (é), Greek, Cyrillic, Arabic.", tag: "UTF-8" },
    { cat: "unicode", group: "Unicode & UTF Encodings (RFC 3629)", syntax: "1110xxxx 10xxxxxx 10xxxxxx", desc: "UTF-8 3-byte sequence (U+0800..U+FFFF). Covers CJK (中), Devanagari, most symbols.", tag: "UTF-8" },
    { cat: "unicode", group: "Unicode & UTF Encodings (RFC 3629)", syntax: "11110xxx 10xxxxxx ×3", desc: "UTF-8 4-byte sequence (U+10000..U+10FFFF). Covers emoji (🚀), historic scripts, math symbols.", tag: "UTF-8" },
    { cat: "unicode", group: "Unicode & UTF Encodings (RFC 3629)", syntax: "Surrogate Pair (UTF-16)", desc: "Non-BMP code point (≥ U+10000): subtract 0x10000, high = 0xD800 + (v>>10), low = 0xDC00 + (v&0x3FF).", tag: "UTF-16" },
    { cat: "unicode", group: "Unicode & UTF Encodings (RFC 3629)", syntax: "Grapheme Cluster", desc: "User-perceived character (e.g. 👨‍👩‍👧‍👦 = 7 code points, 11 UTF-16 units, 1 grapheme via Intl.Segmenter).", tag: "Unicode" },

    // Diff, Glob & JSONPath
    { cat: "tools", group: "Diff, Glob & JSONPath Syntax", syntax: "@@ -a,b +c,d @@", desc: "Unified diff hunk header: starts at line a (b lines old) and line c (d lines new).", tag: "Diff" },
    { cat: "tools", group: "Diff, Glob & JSONPath Syntax", syntax: "Myers O((N+M)D)", desc: "Finds the Shortest Edit Script (SES) greedily by edit distance D. Powers git diff.", tag: "Diff" },
    { cat: "tools", group: "Diff, Glob & JSONPath Syntax", syntax: "**/  *  ?  [a-z]  !pat", desc: "Glob / .gitignore: ** matches across /, * within segment, ? 1 char, ! negates previous ignore.", tag: "Glob" },
    { cat: "tools", group: "Diff, Glob & JSONPath Syntax", syntax: "$.store.book[0].title", desc: "JSONPath root ($), dot property, array index. Use [-1] for last item.", tag: "JSONPath" },
    { cat: "tools", group: "Diff, Glob & JSONPath Syntax", syntax: "$..price  /  [0:2]", desc: "Recursive descent (all matching keys at any depth) and array slice [start:end:step].", tag: "JSONPath" },
    { cat: "tools", group: "Diff, Glob & JSONPath Syntax", syntax: "$..book[?(@.price < 20)]", desc: "JSONPath filter predicate using current element '@' and comparison/logical operators.", tag: "JSONPath" },

    // Normalization & Escaping
    { cat: "norm", group: "Unicode Normalization & Security", syntax: "NFC", desc: "Canonical Composition (default web/macOS-safe target): combines 'e' + U+0301 → 'é' (U+00E9).", tag: "Form" },
    { cat: "norm", group: "Unicode Normalization & Security", syntax: "NFD", desc: "Canonical Decomposition: splits 'é' → 'e' + U+0301. Common source of macOS vs Linux filename mismatch.", tag: "Form" },
    { cat: "norm", group: "Unicode Normalization & Security", syntax: "NFKC / NFKD", desc: "Compatibility forms: also fold ligatures ('ﬁ'→'fi'), superscripts ('²'→'2'), fullwidth ('Ａ'→'A').", tag: "Form" },
    { cat: "norm", group: "Unicode Normalization & Security", syntax: "U+200B / U+202E", desc: "Zero-Width Space and Right-to-Left Override — invisible chars used in spoofing / Trojan Source.", tag: "Security" },
    { cat: "norm", group: "Unicode Normalization & Security", syntax: "Homoglyph (Confusable)", desc: "Cross-script lookalikes like Cyrillic 'а' (U+0430) mimicking Latin 'a' (U+0061) in phishing URLs.", tag: "Security" }
  ];
})(window);
