/* ============================================================================
   Regex, Text & Unicode Studio — 18-Lesson Academy (Beginner to Expert)
   Exposes window.REGEX_TUTORIAL
   NO leading numbers in titles, NO quizzes.
   ============================================================================ */
(function (global) {
  "use strict";

  global.REGEX_TUTORIAL = [
    {
      title: "Pattern Matching Foundations & Regex Flags",
      level: "Beginner",
      badge: "Regex",
      labView: "tester",
      labLabel: "Open Regex Tester",
      html: `
        <p>Regular expressions describe sets of strings declaratively. Instead of writing nested <code>if</code> loops to slice emails, dates, or log fields, you write a compact pattern and let the engine scan the text.</p>
        <h4>Essential Flags</h4>
        <ul>
          <li><code>g</code> (Global): find <em>all</em> matches instead of stopping at the first.</li>
          <li><code>i</code> (Ignore Case): treat <code>A</code> and <code>a</code> as equivalent.</li>
          <li><code>m</code> (Multiline): make <code>^</code> and <code>$</code> match the start and end of every line, not just the whole string.</li>
          <li><code>s</code> (dotAll): allow <code>.</code> to match newline characters (<code>\\n</code>, <code>\\r</code>).</li>
          <li><code>u</code> (Unicode): treat surrogate pairs (like 🚀) as single code points and unlock <code>\\p{...}</code> property escapes.</li>
        </ul>
        <pre>/\\d{4}-\\d{2}-\\d{2}/g   // finds every ISO date in text</pre>`
    },
    {
      title: "Character Classes, Ranges & Shorthands",
      level: "Beginner",
      badge: "Regex",
      labView: "tester",
      labLabel: "Try in Regex Tester",
      html: `
        <p>Square brackets <code>[...]</code> match <strong>exactly one</strong> character from the listed set or range. Prefixing with <code>^</code> inside brackets negates the set (<code>[^0-9]</code> matches anything except an ASCII digit).</p>
        <ul>
          <li><code>\\d</code> = <code>[0-9]</code>, <code>\\w</code> = <code>[A-Za-z0-9_]</code>, <code>\\s</code> = whitespace.</li>
          <li>Capitalized inverses <code>\\D</code>, <code>\\W</code>, <code>\\S</code> match the exact complement.</li>
          <li>Negated classes like <code>[^"]*</code> are faster and safer than <code>.*?</code> when scanning until a known delimiter.</li>
        </ul>
        <pre>Hex color:  #[0-9a-fA-F]{6}\\b
Quoted str: "[^"]*"</pre>`
    },
    {
      title: "Quantifiers: Greedy vs Lazy Matching",
      level: "Beginner",
      badge: "Regex",
      labView: "tester",
      labLabel: "Test Quantifiers",
      html: `
        <p>Quantifiers control how many times the preceding atom repeats: <code>*</code> (0+), <code>+</code> (1+), <code>?</code> (0 or 1), and <code>{m,n}</code> (bounded range).</p>
        <p>By default, quantifiers are <strong>greedy</strong>—they consume as much text as possible, then backtrack only if the rest of the pattern fails. Appending <code>?</code> makes them <strong>lazy</strong> (reluctant), matching as little as possible first.</p>
        <pre>Input:   &lt;b&gt;one&lt;/b&gt; and &lt;b&gt;two&lt;/b&gt;
Greedy:  &lt;b&gt;.*&lt;/b&gt;   → matches the entire string!
Lazy:    &lt;b&gt;.*?&lt;/b&gt;  → matches &lt;b&gt;one&lt;/b&gt;, then &lt;b&gt;two&lt;/b&gt;</pre>`
    },
    {
      title: "Capture Groups, Named Groups & Replacement",
      level: "Beginner",
      badge: "Regex",
      labView: "tester",
      labLabel: "Open Capture Table",
      html: `
        <p>Parentheses <code>(...)</code> serve two roles: grouping subpatterns and <strong>capturing</strong> matched substrings for later extraction or replacement.</p>
        <ul>
          <li><code>(?:...)</code> groups without capturing—cleaner when you don't need <code>$1</code>.</li>
          <li><code>(?&lt;year&gt;\\d{4})</code> assigns a readable name instead of a fragile numeric index.</li>
          <li>In replacements, use <code>$1</code>, <code>$&lt;year&gt;</code>, <code>$&amp;</code> (entire match), and <code>$$</code> (literal dollar sign).</li>
        </ul>
        <pre>Pattern:     (?&lt;y&gt;\\d{4})-(?&lt;m&gt;\\d{2})-(?&lt;d&gt;\\d{2})
Replacement: $&lt;d&gt;/$&lt;m&gt;/$&lt;y&gt;
"2026-12-27" → "27/12/2026"</pre>`
    },
    {
      title: "Anchors, Word Boundaries & Zero-Width Assertions",
      level: "Beginner",
      badge: "Regex",
      labView: "tester",
      labLabel: "Test Anchors",
      html: `
        <p>Anchors match <em>positions</em>, not characters—they consume zero width from the input string.</p>
        <ul>
          <li><code>^</code> and <code>$</code> anchor to start/end of input (or line under <code>/m</code>).</li>
          <li><code>\\b</code> sits between a word char (<code>\\w</code>) and a non-word char (<code>\\W</code>) or edge of string.</li>
          <li>Lookaheads <code>(?=...)</code> / <code>(?!...)</code> and lookbehinds <code>(?&lt;=...)</code> / <code>(?&lt;!...)</code> check surrounding context without including it in the match.</li>
        </ul>
        <pre>\\bcat\\b            // matches "cat", rejects "scatter"
\\d+(?=px\\b)       // matches "42" inside "42px"</pre>`
    },
    {
      title: "Zero-Length Matches & The Global Infinite-Loop Trap",
      level: "Intermediate",
      badge: "Regex",
      labView: "tester",
      labLabel: "Inspect Spans",
      html: `
        <p>Patterns like <code>a*</code> or <code>(?<=\\d)</code> can match the empty string <code>""</code> at index <code>i</code>. When looping manually with <code>rx.exec()</code> and the <code>/g</code> flag, JavaScript does <em>not</em> automatically advance <code>lastIndex</code> on a zero-length match!</p>
        <pre>// Safe loop in JS (also handles astral surrogate pairs!)
while ((m = rx.exec(str)) !== null) {
  if (m[0].length === 0) {
    rx.lastIndex += rx.unicode &amp;&amp; str.codePointAt(rx.lastIndex) > 0xFFFF ? 2 : 1;
  }
}</pre>
        <p>Lab 1 implements this exact guard so zero-length patterns never hang your browser.</p>`
    },
    {
      title: "Thompson's Construction: Compiling Regex to NFA",
      level: "Intermediate",
      badge: "Automata",
      labView: "nfa",
      labLabel: "Open NFA Visualizer",
      html: `
        <p>In 1968, Ken Thompson showed how to compile any pure regular expression (literals, concatenation, <code>|</code>, <code>*</code>, <code>+</code>, <code>?</code>) into a small <strong>Nondeterministic Finite Automaton (NFA)</strong> with at most <code>2 × |pattern|</code> states.</p>
        <ul>
          <li>Each sub-expression produces a fragment with exactly one <code>start</code> state and one <code>end</code> state.</li>
          <li>Fragments glue together using free <strong>ε-transitions</strong> (epsilon moves that consume no input).</li>
          <li><code>a*</code> adds a bypass ε-edge (skip) and a loop-back ε-edge (repeat).</li>
        </ul>
        <p>Open Lab 2 and watch the SVG diagram expand live as you type <code>(a|b)*abb</code> or <code>a(b|c)+d?</code>.</p>`
    },
    {
      title: "Lock-Step NFA Simulation vs Backtracking DFS",
      level: "Intermediate",
      badge: "Automata",
      labView: "nfa",
      labLabel: "Compare Both Modes",
      html: `
        <p>Two completely different algorithms can execute the same regex:</p>
        <ul>
          <li><strong>Thompson NFA Lock-Step:</strong> Tracks the <em>entire set</em> of active states simultaneously using ε-closure. Each input character is read exactly once → guaranteed <code>O(n · m)</code> worst-case time! Used by <strong>RE2, Go, and Rust regex</strong>.</li>
          <li><strong>Backtracking DFS:</strong> Explores one branch at a time with a call stack and rewinds whenever a choice fails. Supports backreferences (<code>\\1</code>) and lookaround, but can explode exponentially on pathological patterns.</li>
        </ul>
        <p>Step through <code>(a|aa)+b</code> on <code>aaaab</code> in Lab 2 to compare the tiny NFA step count with DFS backtracks.</p>`
    },
    {
      title: "ReDoS & Catastrophic Exponential Backtracking",
      level: "Advanced",
      badge: "Security",
      labView: "redos",
      labLabel: "Open ReDoS Analyzer",
      html: `
        <p><strong>Regular Expression Denial of Service (ReDoS)</strong> happens when a backtracking engine hits an ambiguous pattern plus a crafted non-matching input. Because there are <code>2ⁿ</code> ways to split <code>n</code> identical characters across nested quantifiers, the CPU stalls for seconds, minutes, or centuries.</p>
        <pre>Evil:  (a+)+$     on "aaaaaaaaaaaaaaaaaaaa!"  → &gt; 1,000,000 steps!
Safe:  a+$        on "aaaaaaaaaaaaaaaaaaaa!"  → ~25 steps (linear!)</pre>
        <p>Major outages at Cloudflare and Stack Overflow were triggered by single vulnerable regexes running on untrusted input.</p>`
    },
    {
      title: "Static ReDoS Linting & Safe Refactoring Techniques",
      level: "Expert",
      badge: "Security",
      labView: "redos",
      labLabel: "Run Vulnerability Linter",
      html: `
        <p>Learn to spot and eliminate the three classic backtracking anti-patterns:</p>
        <ul>
          <li><strong>Nested unbounded quantifiers:</strong> <code>([a-zA-Z]+)*</code> → flatten to <code>[a-zA-Z]+</code>.</li>
          <li><strong>Overlapping alternations in a loop:</strong> <code>(a|aa)+</code> or <code>(\\w|\\d)+</code> → make branches mutually disjoint or merge into one class.</li>
          <li><strong>Adjacent unbounded wildcards:</strong> <code>.*.*=</code> → replace the first wildcard with a negated delimiter class <code>[^=]*=</code>.</li>
        </ul>
        <p>Always combine safe patterns with input length caps—or run linear-time automata engines like RE2.</p>`
    },
    {
      title: "Unicode Code Points vs Planes & Blocks",
      level: "Beginner",
      badge: "Unicode",
      labView: "unicode",
      labLabel: "Open Unicode Inspector",
      html: `
        <p>ASCII maps only 128 characters (<code>0x00–0x7F</code>). Unicode assigns every character, script, symbol, and emoji a unique integer <strong>code point</strong> written <code>U+XXXX</code>, spanning <code>U+0000</code> to <code>U+10FFFF</code> (1,114,112 positions across 17 planes).</p>
        <ul>
          <li><strong>Plane 0 (BMP — Basic Multilingual Plane):</strong> <code>U+0000..U+FFFF</code> — ASCII, Latin, Greek, Cyrillic, Arabic, CJK.</li>
          <li><strong>Supplementary Planes (1–16):</strong> <code>U+10000..U+10FFFF</code> — Emoji (🚀 = <code>U+1F680</code>), historic scripts, math alphabets.</li>
        </ul>`
    },
    {
      title: "UTF-8 Byte Encoding & Self-Synchronizing Bit Prefixes",
      level: "Intermediate",
      badge: "Unicode",
      labView: "unicode",
      labLabel: "Inspect UTF-8 Bits",
      html: `
        <p><strong>UTF-8 (RFC 3629)</strong> encodes every Unicode code point using 1 to 4 bytes with unmistakable leading bit prefixes:</p>
        <pre>1 byte  (U+0000..007F):    0xxxxxxx
2 bytes (U+0080..07FF):    110xxxxx 10xxxxxx
3 bytes (U+0800..FFFF):    1110xxxx 10xxxxxx 10xxxxxx
4 bytes (U+10000..10FFFF): 11110xxx 10xxxxxx 10xxxxxx 10xxxxxx</pre>
        <p>Because continuation bytes always start with <code>10</code> and lead bytes never do, UTF-8 is <strong>self-synchronizing</strong>, ASCII-compatible, and completely free of endianness issues.</p>`
    },
    {
      title: "UTF-16 Surrogate Pairs & Why JS .length Lies",
      level: "Intermediate",
      badge: "Unicode",
      labView: "unicode",
      labLabel: "See Surrogate Pairs",
      html: `
        <p>JavaScript, Java, and Windows APIs store strings in <strong>UTF-16</strong> (16-bit code units). BMP characters fit in 1 unit, but supplementary code points (≥ <code>U+10000</code>) require a <strong>surrogate pair</strong>:</p>
        <pre>cp   = 0x1F680 ('🚀')
v    = cp - 0x10000           = 0x0F680
High = 0xD800 + (v &gt;&gt; 10)     = 0xD83D
Low  = 0xDC00 + (v &amp; 0x3FF)   = 0xDE80
"🚀".length === 2   // NOT 1!</pre>
        <p>Calling <code>.slice(0, 1)</code> on an emoji splits the surrogate pair in half and produces a broken replacement glyph.</p>`
    },
    {
      title: "Grapheme Clusters, ZWJ Emoji & Flag Sequences",
      level: "Advanced",
      badge: "Unicode",
      labView: "unicode",
      labLabel: "Test Family Emoji",
      html: `
        <p>Even counting code points isn't enough for human-perceived characters! A single <strong>grapheme cluster</strong> can combine multiple code points:</p>
        <ul>
          <li><code>e</code> + <code>U+0301</code> (combining acute accent) = <strong>2 code points</strong>, 1 visible letter <code>é</code>.</li>
          <li><code>🇺🇸</code> = 2 Regional Indicator letters (<code>U+1F1FA</code> + <code>U+1F1F8</code>).</li>
          <li><code>👨‍👩‍👧‍👦</code> = 4 person emojis joined by 3 <strong>Zero-Width Joiners (<code>U+200D</code>)</strong> = 7 code points, <strong>11 UTF-16 units</strong>, 25 UTF-8 bytes, 1 grapheme!</li>
        </ul>
        <p>In modern JavaScript, use <code>new Intl.Segmenter(locale, { granularity: "grapheme" })</code> for accurate character counts and truncation.</p>`
    },
    {
      title: "Myers Diff Algorithm & Shortest Edit Scripts",
      level: "Advanced",
      badge: "Algorithms",
      labView: "diff",
      labLabel: "Open Diff Visualizer",
      html: `
        <p>Comparing two files of lengths <code>N</code> and <code>M</code> with classic LCS dynamic programming takes <code>O(N·M)</code> time and memory—too slow when files mostly match.</p>
        <p>Eugene Myers' 1986 algorithm (used by <code>git diff</code>) searches along diagonals <code>k = x - y</code> ordered by total edit distance <code>D</code>. When two versions differ in only a handful of lines, Myers finishes in <code>O((N+M)·D)</code> while guaranteeing a <strong>Shortest Edit Script (SES)</strong>.</p>
        <p>Switch between Myers and LCS in Lab 5 and inspect the generated unified patch header <code>@@ -a,b +c,d @@</code>.</p>`
    },
    {
      title: "Glob Wildcards & .gitignore Evaluation Semantics",
      level: "Intermediate",
      badge: "Tooling",
      labView: "glob",
      labLabel: "Open Glob Matcher",
      html: `
        <p>Shell globs and <code>.gitignore</code> rules look simpler than regexes, but subtle rules trip engineers up constantly:</p>
        <ul>
          <li><code>*</code> matches anything <em>except</em> <code>/</code>; <code>**</code> spans across directories.</li>
          <li>A pattern containing a <code>/</code> (e.g. <code>/build</code> or <code>src/*.js</code>) is anchored to the repo root; otherwise (<code>*.log</code>) it matches at any depth.</li>
          <li>Negation (<code>!dist/keep.js</code>) un-ignores a path—<strong>last matching rule wins</strong>.</li>
        </ul>
        <p>Test complex multi-rule sets in Lab 6 and inspect each rule's compiled RegExp equivalent.</p>`
    },
    {
      title: "JSONPath Extraction, Slices & Filter Predicates",
      level: "Intermediate",
      badge: "Querying",
      labView: "jsonpath",
      labLabel: "Open JSONPath Lab",
      html: `
        <p><strong>JSONPath</strong> (standardized in RFC 9535) is to JSON what XPath is to XML—a concise query syntax for API testing, log pipelines, and observability tools.</p>
        <ul>
          <li><code>$</code> is the root object; <code>.key</code> and <code>['key']</code> descend into properties.</li>
          <li><code>..price</code> performs recursive descent to collect every <code>price</code> anywhere in the tree.</li>
          <li><code>[0:2]</code> slices arrays; <code>[-1]</code> grabs the last element.</li>
          <li><code>[?(@.price &lt; 20)]</code> filters elements using a predicate over the current node <code>@</code>.</li>
        </ul>`
    },
    {
      title: "Unicode Normalization, Escaping & Homoglyph Attacks",
      level: "Expert",
      badge: "Security",
      labView: "normalize",
      labLabel: "Open Normalization Lab",
      html: `
        <p>Two strings that look <em>identical</em> on screen can fail <code>a === b</code>! macOS filenames often store decomposed <strong>NFD</strong> (<code>e</code> + <code>U+0301</code>), while Linux/web forms send composed <strong>NFC</strong> (<code>U+00E9</code>).</p>
        <ul>
          <li>Normalize user identifiers and keys with <code>.normalize("NFC")</code> before comparing or hashing.</li>
          <li>Use <strong>NFKC</strong> cautiously for search indexing—it folds ligatures (<code>ﬁ → fi</code>), superscripts (<code>² → 2</code>), and fullwidth ASCII.</li>
          <li>Watch for <strong>invisible chars</strong> (<code>U+200B</code> ZWSP, <code>U+202E</code> bidi override) and <strong>cross-script homoglyphs</strong> like Cyrillic <code>а</code> (<code>U+0430</code>) spoofing Latin <code>a</code> in phishing domains.</li>
        </ul>`
    }
  ];
})(window);
