/* ============================================================================
   Regex, Text & Unicode Studio — Pure Computation Engines
   Exposes window.RegexEngines (also Node/CommonJS-friendly via globalThis)
   Zero dependencies, 100% offline, spec-accurate implementations:
     1. Regex Tester & Replacer
     2. Thompson Regex → NFA Compiler + Lock-step & Backtracking Simulators
     3. ReDoS Safe Bounded Backtracking Analyzer & Static Vulnerability Linter
     4. Unicode, UTF-8 (RFC 3629), UTF-16 (Surrogates), UTF-32 & Graphemes
     5. Myers O((N+M)D) Diff, LCS Diff, Inline Char Diff & Unified Patch
     6. Glob, Wildcard & .gitignore Matcher (with regex compilation)
     7. JSONPath Subset Parser & Evaluator
     8. Normalization (NFC/NFD/NFKC/NFKD), Escaping, Line Endings & Security
   ============================================================================ */
(function (root) {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. REGEX TESTER & REPLACER
  // --------------------------------------------------------------------------
  function runRegexTest(pattern, flags, text, replacement) {
    const cleanFlags = [...new Set((flags || "").replace(/[^gimsuy]/g, ""))].join("");
    let rx;
    try {
      rx = new RegExp(pattern, cleanFlags);
    } catch (e) {
      return { ok: false, error: e.message, flags: cleanFlags, matches: [], replaced: text };
    }

    const matches = [];
    const maxMatches = 500;
    let truncated = false;

    if (rx.global || rx.sticky) {
      let m;
      while ((m = rx.exec(text)) !== null) {
        matches.push({
          index: m.index,
          end: m.index + m[0].length,
          match: m[0],
          groups: m.slice(1).map((g) => (g === undefined ? null : g)),
          named: m.groups ? Object.assign({}, m.groups) : null
        });
        if (m[0].length === 0) {
          if (rx.lastIndex >= text.length) break;
          rx.lastIndex += rx.unicode ? codePointStep(text, rx.lastIndex) : 1;
        }
        if (matches.length >= maxMatches) {
          truncated = true;
          break;
        }
      }
    } else {
      const m = rx.exec(text);
      if (m) {
        matches.push({
          index: m.index,
          end: m.index + m[0].length,
          match: m[0],
          groups: m.slice(1).map((g) => (g === undefined ? null : g)),
          named: m.groups ? Object.assign({}, m.groups) : null
        });
      }
    }

    let replaced = text;
    if (typeof replacement === "string" && replacement.length > 0) {
      try {
        replaced = text.replace(new RegExp(pattern, cleanFlags), replacement);
      } catch (e) {
        replaced = "[Replacement error: " + e.message + "]";
      }
    } else if (replacement === "") {
      try {
        replaced = text.replace(new RegExp(pattern, cleanFlags), "");
      } catch (_) {}
    }

    return { ok: true, flags: cleanFlags, matches, truncated, replaced };
  }

  function codePointStep(str, idx) {
    const cp = str.codePointAt(idx);
    return cp !== undefined && cp > 0xffff ? 2 : 1;
  }

  // --------------------------------------------------------------------------
  // 2. REGEX PARSER (AST) + THOMPSON NFA COMPILER + SIMULATORS
  //    Supports: literals, escapes (\d,\w,\s,\D,\W,\S,\n,\t,\r,\x..),
  //    '.', '|', '*', '+', '?', '(...)', '(?:...)', '[...]', '[^...]',
  //    '^' and '$' anchors (in backtracking engine)
  // --------------------------------------------------------------------------
  const WS_RE = /\s/;
  const DIGIT_RE = /[0-9]/;
  const WORD_RE = /[A-Za-z0-9_]/;

  function parseRegexAST(pattern) {
    let pos = 0;

    function peek() { return pos < pattern.length ? pattern[pos] : null; }
    function next() { return pos < pattern.length ? pattern[pos++] : null; }

    function parseAlt() {
      const branches = [parseSeq()];
      while (peek() === "|") {
        next();
        branches.push(parseSeq());
      }
      return branches.length === 1 ? branches[0] : { type: "alt", branches };
    }

    function parseSeq() {
      const items = [];
      while (pos < pattern.length) {
        const ch = peek();
        if (ch === ")" || ch === "|") break;
        items.push(parseQuant());
      }
      if (items.length === 0) return { type: "empty" };
      return items.length === 1 ? items[0] : { type: "seq", items };
    }

    function parseQuant() {
      let node = parseAtom();
      while (pos < pattern.length) {
        const ch = peek();
        if (ch === "*" || ch === "+" || ch === "?") {
          next();
          let lazy = false;
          if (peek() === "?") { next(); lazy = true; }
          if (node.type === "empty" || node.type === "anchor") {
            throw new Error("Nothing to repeat before '" + ch + "' at index " + (pos - 1));
          }
          const min = ch === "+" ? 1 : 0;
          const max = ch === "?" ? 1 : Infinity;
          node = { type: "quant", min, max, greedy: !lazy, body: node, op: ch + (lazy ? "?" : "") };
        } else if (ch === "{") {
          const saved = pos;
          const q = tryParseBraces();
          if (q) {
            if (node.type === "empty" || node.type === "anchor") {
              throw new Error("Nothing to repeat before '{' at index " + saved);
            }
            node = { type: "quant", min: q.min, max: q.max, greedy: !q.lazy, body: node, op: q.op };
          } else {
            break;
          }
        } else {
          break;
        }
      }
      return node;
    }

    function tryParseBraces() {
      const m = pattern.slice(pos).match(/^\{(\d+)(?:,(\d*))?\}(\?)?/);
      if (!m) return null;
      pos += m[0].length;
      const min = parseInt(m[1], 10);
      let max = min;
      if (m[0].includes(",")) {
        max = m[2] === "" ? Infinity : parseInt(m[2], 10);
      }
      if (max < min) throw new Error("Quantifier range out of order: " + m[0]);
      return { min, max, lazy: !!m[3], op: m[0] };
    }

    function parseEscape() {
      if (pos >= pattern.length) throw new Error("Trailing backslash");
      const ch = next();
      switch (ch) {
        case "n": return { kind: "lit", ch: "\n", label: "\\n" };
        case "r": return { kind: "lit", ch: "\r", label: "\\r" };
        case "t": return { kind: "lit", ch: "\t", label: "\\t" };
        case "d": return { kind: "builtin", code: "d", label: "\\d" };
        case "D": return { kind: "builtin", code: "D", label: "\\D" };
        case "w": return { kind: "builtin", code: "w", label: "\\w" };
        case "W": return { kind: "builtin", code: "W", label: "\\W" };
        case "s": return { kind: "builtin", code: "s", label: "\\s" };
        case "S": return { kind: "builtin", code: "S", label: "\\S" };
        default: return { kind: "lit", ch, label: /[.*+?^${}()|[\]\\]/.test(ch) ? "\\" + ch : ch };
      }
    }

    function parseClass() {
      const startPos = pos - 1;
      let neg = false;
      if (peek() === "^") { neg = true; next(); }
      const parts = [];
      let raw = neg ? "^" : "";
      while (pos < pattern.length) {
        if (peek() === "]" && (parts.length > 0 || neg ? pos > startPos + 2 : pos > startPos + 1)) {
          next();
          return {
            type: "class",
            neg,
            parts,
            label: "[" + raw + "]"
          };
        }
        let first;
        if (peek() === "\\") {
          next();
          const esc = parseEscape();
          raw += esc.label;
          if (esc.kind === "builtin") {
            parts.push({ kind: "builtin", code: esc.code });
            continue;
          }
          first = esc.ch;
        } else {
          first = next();
          raw += first;
        }
        if (peek() === "-" && pos + 1 < pattern.length && pattern[pos + 1] !== "]") {
          next(); // '-'
          raw += "-";
          let second;
          if (peek() === "\\") {
            next();
            const esc2 = parseEscape();
            raw += esc2.label;
            second = esc2.ch || "-";
          } else {
            second = next();
            raw += second;
          }
          if (second.charCodeAt(0) < first.charCodeAt(0)) {
            throw new Error("Range out of order in character class: [" + first + "-" + second + "]");
          }
          parts.push({ kind: "range", from: first.charCodeAt(0), to: second.charCodeAt(0) });
        } else {
          parts.push({ kind: "char", ch: first });
        }
      }
      throw new Error("Unterminated character class starting at index " + startPos);
    }

    function parseAtom() {
      const ch = next();
      if (ch === "(") {
        let capturing = true;
        if (peek() === "?" && pattern[pos + 1] === ":") {
          pos += 2;
          capturing = false;
        }
        const inner = parseAlt();
        if (next() !== ")") throw new Error("Missing closing ')'");
        return { type: "group", capturing, body: inner };
      }
      if (ch === ")") throw new Error("Unmatched ')' at index " + (pos - 1));
      if (ch === "[") return parseClass();
      if (ch === ".") return { type: "dot", label: "." };
      if (ch === "^") return { type: "anchor", kind: "start", label: "^" };
      if (ch === "$") return { type: "anchor", kind: "end", label: "$" };
      if (ch === "\\") {
        const esc = parseEscape();
        if (esc.kind === "builtin") return { type: "builtin", code: esc.code, label: esc.label };
        return { type: "lit", ch: esc.ch, label: esc.label };
      }
      if (ch === "*" || ch === "+" || ch === "?") {
        throw new Error("Unexpected quantifier '" + ch + "' at index " + (pos - 1));
      }
      return { type: "lit", ch, label: ch };
    }

    const ast = parseAlt();
    if (pos < pattern.length) {
      throw new Error("Unexpected '" + pattern[pos] + "' at index " + pos);
    }
    return ast;
  }

  function matchBuiltin(code, ch) {
    switch (code) {
      case "d": return DIGIT_RE.test(ch);
      case "D": return !DIGIT_RE.test(ch);
      case "w": return WORD_RE.test(ch);
      case "W": return !WORD_RE.test(ch);
      case "s": return WS_RE.test(ch);
      case "S": return !WS_RE.test(ch);
      default: return false;
    }
  }

  function matchClass(node, ch) {
    const code = ch.charCodeAt(0);
    let hit = false;
    for (const p of node.parts) {
      if (p.kind === "char" && ch === p.ch) { hit = true; break; }
      if (p.kind === "range" && code >= p.from && code <= p.to) { hit = true; break; }
      if (p.kind === "builtin" && matchBuiltin(p.code, ch)) { hit = true; break; }
    }
    return node.neg ? !hit : hit;
  }

  function matchNodeChar(node, ch) {
    if (node.type === "lit") return ch === node.ch;
    if (node.type === "dot") return ch !== "\n" && ch !== "\r";
    if (node.type === "builtin") return matchBuiltin(node.code, ch);
    if (node.type === "class") return matchClass(node, ch);
    return false;
  }

  function compileThompsonNFA(pattern) {
    const ast = parseRegexAST(pattern);
    const states = [];

    function newState() {
      const s = { id: states.length, trans: [] };
      states.push(s);
      return s;
    }

    function addTrans(from, to, kind, label, matcher) {
      from.trans.push({ to: to.id, kind, label, matcher: matcher || null });
    }

    function build(node) {
      if (node.type === "empty" || node.type === "anchor") {
        const s = newState();
        const e = newState();
        addTrans(s, e, "eps", node.type === "anchor" ? node.label : "ε");
        return { start: s, end: e };
      }
      if (node.type === "lit" || node.type === "dot" || node.type === "builtin" || node.type === "class") {
        const s = newState();
        const e = newState();
        addTrans(s, e, node.type, node.label, (ch) => matchNodeChar(node, ch));
        return { start: s, end: e };
      }
      if (node.type === "group") {
        return build(node.body);
      }
      if (node.type === "seq") {
        const frags = node.items.map(build);
        for (let i = 0; i < frags.length - 1; i++) {
          addTrans(frags[i].end, frags[i + 1].start, "eps", "ε");
        }
        return { start: frags[0].start, end: frags[frags.length - 1].end };
      }
      if (node.type === "alt") {
        const s = newState();
        const e = newState();
        for (const b of node.branches) {
          const f = build(b);
          addTrans(s, f.start, "eps", "ε");
          addTrans(f.end, e, "eps", "ε");
        }
        return { start: s, end: e };
      }
      if (node.type === "quant") {
        // Handle exact small bounds cleanly (for {m,n})
        if (node.min === 0 && node.max === 1) {
          const s = newState();
          const e = newState();
          const f = build(node.body);
          addTrans(s, f.start, "eps", "ε");
          addTrans(s, e, "eps", "ε");
          addTrans(f.end, e, "eps", "ε");
          return { start: s, end: e };
        }
        if (node.min === 0 && node.max === Infinity) {
          const s = newState();
          const e = newState();
          const f = build(node.body);
          addTrans(s, f.start, "eps", "ε");
          addTrans(s, e, "eps", "ε");
          addTrans(f.end, f.start, "eps", "ε");
          addTrans(f.end, e, "eps", "ε");
          return { start: s, end: e };
        }
        if (node.min === 1 && node.max === Infinity) {
          const s = newState();
          const e = newState();
          const f = build(node.body);
          addTrans(s, f.start, "eps", "ε");
          addTrans(f.end, f.start, "eps", "ε");
          addTrans(f.end, e, "eps", "ε");
          return { start: s, end: e };
        }
        // General bounded repetition (capped at 12 copies for diagram clarity)
        const minC = Math.min(node.min, 12);
        const maxC = node.max === Infinity ? Infinity : Math.min(node.max, 12);
        const seqFrags = [];
        for (let i = 0; i < minC; i++) seqFrags.push(build(node.body));
        if (maxC === Infinity) {
          const s = newState(), e = newState(), f = build(node.body);
          addTrans(s, f.start, "eps", "ε");
          addTrans(s, e, "eps", "ε");
          addTrans(f.end, f.start, "eps", "ε");
          addTrans(f.end, e, "eps", "ε");
          seqFrags.push({ start: s, end: e });
        } else {
          for (let i = minC; i < maxC; i++) {
            const s = newState(), e = newState(), f = build(node.body);
            addTrans(s, f.start, "eps", "ε");
            addTrans(s, e, "eps", "ε");
            addTrans(f.end, e, "eps", "ε");
            seqFrags.push({ start: s, end: e });
          }
        }
        if (seqFrags.length === 0) {
          const s = newState(), e = newState();
          addTrans(s, e, "eps", "ε");
          return { start: s, end: e };
        }
        for (let i = 0; i < seqFrags.length - 1; i++) {
          addTrans(seqFrags[i].end, seqFrags[i + 1].start, "eps", "ε");
        }
        return { start: seqFrags[0].start, end: seqFrags[seqFrags.length - 1].end };
      }
      throw new Error("Unsupported AST node: " + node.type);
    }

    const frag = build(ast);
    const transitions = [];
    for (const s of states) {
      for (const t of s.trans) {
        transitions.push({ from: s.id, to: t.to, kind: t.kind, label: t.label });
      }
    }
    return {
      pattern,
      ast,
      states,
      start: frag.start.id,
      accept: frag.end.id,
      transitions
    };
  }

  function epsilonClosure(nfa, stateIds) {
    const visited = new Set(stateIds);
    const stack = [...stateIds];
    while (stack.length > 0) {
      const id = stack.pop();
      for (const t of nfa.states[id].trans) {
        if (t.kind === "eps" && !visited.has(t.to)) {
          visited.add(t.to);
          stack.push(t.to);
        }
      }
    }
    return [...visited].sort((a, b) => a - b);
  }

  function simulateNFASteps(nfa, input) {
    const steps = [];
    let current = epsilonClosure(nfa, [nfa.start]);
    steps.push({
      index: 0,
      ch: null,
      active: current,
      accepted: current.includes(nfa.accept),
      note: "Initial ε-closure from q" + nfa.start + " → {" + current.map((s) => "q" + s).join(", ") + "}"
    });

    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      const nextRaw = [];
      const fired = [];
      for (const sid of current) {
        for (const t of nfa.states[sid].trans) {
          if (t.kind !== "eps" && t.matcher && t.matcher(ch)) {
            nextRaw.push(t.to);
            fired.push("q" + sid + "—" + t.label + "→q" + t.to);
          }
        }
      }
      current = nextRaw.length ? epsilonClosure(nfa, nextRaw) : [];
      steps.push({
        index: i + 1,
        ch,
        active: current,
        fired,
        accepted: current.includes(nfa.accept),
        note: fired.length
          ? "Read '" + ch + "': " + fired.join(", ") + " → ε-closure {" + current.map((s) => "q" + s).join(", ") + "}"
          : "Read '" + ch + "': no valid transitions (dead state ∅)"
      });
    }

    return {
      accepted: current.includes(nfa.accept),
      steps,
      totalStates: nfa.states.length
    };
  }

  // Safe bounded DFS backtracking simulator (for Lab 2 trace AND Lab 3 ReDoS!)
  function runBacktrackAST(ast, input, opts) {
    const options = opts || {};
    const maxSteps = options.maxSteps || 100000;
    const recordTrace = !!options.recordTrace;
    const maxTrace = options.maxTrace || 250;
    const anchoredStart = !!options.anchoredStart;

    let steps = 0;
    let backtracks = 0;
    let capped = false;
    const trace = [];

    function pushTrace(pos, label, status) {
      if (!recordTrace || trace.length >= maxTrace) return;
      trace.push({ pos, label, status, step: steps, backtracks });
    }

    // Continuation-passing style matcher (exact backtracking semantics!)
    function execNode(node, pos, cont) {
      if (capped) return false;
      steps++;
      if (steps > maxSteps) {
        capped = true;
        return false;
      }

      switch (node.type) {
        case "empty":
          return cont(pos);

        case "anchor":
          if (node.kind === "start") return pos === 0 ? cont(pos) : false;
          if (node.kind === "end") return pos === input.length ? cont(pos) : false;
          return false;

        case "lit":
        case "dot":
        case "builtin":
        case "class":
          if (pos < input.length && matchNodeChar(node, input[pos])) {
            pushTrace(pos, "match '" + input[pos] + "' vs " + node.label, "ok");
            return cont(pos + 1);
          }
          pushTrace(pos, "fail '" + (input[pos] || "EOF") + "' vs " + node.label, "fail");
          return false;

        case "group":
          return execNode(node.body, pos, cont);

        case "seq": {
          const items = node.items;
          function runIdx(i, p) {
            if (i >= items.length) return cont(p);
            return execNode(items[i], p, (np) => runIdx(i + 1, np));
          }
          return runIdx(0, pos);
        }

        case "alt": {
          for (let i = 0; i < node.branches.length; i++) {
            if (i > 0) {
              backtracks++;
              pushTrace(pos, "backtrack → alt branch #" + (i + 1), "bt");
            }
            if (execNode(node.branches[i], pos, cont)) return true;
            if (capped) return false;
          }
          return false;
        }

        case "quant": {
          const min = node.min;
          const max = node.max;
          const body = node.body;

          function repeatGreedy(count, p) {
            if (capped) return false;
            if (count < min) {
              return execNode(body, p, (np) => {
                // Guard against infinite zero-width loops on * / +
                if (np === p && count >= min) return cont(p);
                return repeatGreedy(count + 1, np);
              });
            }
            if (count < max) {
              const tryMore = execNode(body, p, (np) => {
                if (np === p) return false;
                return repeatGreedy(count + 1, np);
              });
              if (tryMore) return true;
              if (capped) return false;
              backtracks++;
              pushTrace(p, "backtrack from " + node.op + " (count=" + count + ")", "bt");
            }
            return cont(p);
          }

          function repeatLazy(count, p) {
            if (capped) return false;
            if (count < min) {
              return execNode(body, p, (np) => repeatLazy(count + 1, np));
            }
            if (cont(p)) return true;
            if (capped) return false;
            if (count < max) {
              backtracks++;
              pushTrace(p, "expand lazy " + node.op + " (count=" + count + ")", "bt");
              return execNode(body, p, (np) => {
                if (np === p) return false;
                return repeatLazy(count + 1, np);
              });
            }
            return false;
          }

          return node.greedy ? repeatGreedy(0, pos) : repeatLazy(0, pos);
        }

        default:
          return false;
      }
    }

    const startLimit = anchoredStart ? 0 : input.length;
    let matched = false;
    let matchSpan = null;
    for (let s = 0; s <= startLimit; s++) {
      if (s > 0) {
        backtracks++;
        pushTrace(s, "advance start index → " + s, "bt");
      }
      const ok = execNode(ast, s, (endPos) => {
        if (options.fullMatch && endPos !== input.length) return false;
        matchSpan = [s, endPos];
        return true;
      });
      if (ok) { matched = true; break; }
      if (capped) break;
    }

    return {
      matched,
      matchSpan,
      steps: Math.min(steps, maxSteps),
      backtracks,
      capped,
      maxSteps,
      trace
    };
  }

  // --------------------------------------------------------------------------
  // 3. ReDoS ANALYZER & STATIC VULNERABILITY LINTER
  // --------------------------------------------------------------------------
  function analyzeReDoS(evilPattern, safePattern, repeatChar, suffix, maxN, stepCap) {
    const cap = stepCap || 80000;
    const ch = (repeatChar || "a")[0] || "a";
    const sfx = suffix === undefined ? "!" : suffix;
    const evilAst = parseRegexAST(evilPattern);
    const safeAst = safePattern ? parseRegexAST(safePattern) : null;
    const rows = [];

    for (let n = 1; n <= maxN; n++) {
      const input = ch.repeat(n) + sfx;
      const eRes = runBacktrackAST(evilAst, input, { maxSteps: cap, anchoredStart: evilPattern.startsWith("^") });
      const sRes = safeAst ? runBacktrackAST(safeAst, input, { maxSteps: cap, anchoredStart: safePattern.startsWith("^") }) : null;
      rows.push({
        n,
        inputLen: input.length,
        evilSteps: eRes.steps,
        evilBacktracks: eRes.backtracks,
        evilCapped: eRes.capped,
        evilMatched: eRes.matched,
        safeSteps: sRes ? sRes.steps : null,
        safeBacktracks: sRes ? sRes.backtracks : null,
        safeCapped: sRes ? sRes.capped : false
      });
    }

    const warnings = lintReDoS(evilPattern, evilAst);
    return { evilPattern, safePattern, cap, rows, warnings };
  }

  function hasUnboundedQuant(node) {
    if (!node) return false;
    if (node.type === "quant" && node.max === Infinity) return true;
    if (node.type === "group") return hasUnboundedQuant(node.body);
    if (node.type === "seq") return node.items.some(hasUnboundedQuant);
    if (node.type === "alt") return node.branches.some(hasUnboundedQuant);
    return false;
  }

  function lintReDoS(pattern, preAst) {
    const warnings = [];
    let ast = preAst;
    if (!ast) {
      try { ast = parseRegexAST(pattern); } catch (e) {
        return [{ severity: "high", rule: "Syntax Error", detail: e.message, fix: "Fix regex syntax before analysis." }];
      }
    }

    function walk(node) {
      if (!node) return;
      if (node.type === "quant") {
        if (node.max === Infinity && hasUnboundedQuant(node.body)) {
          warnings.push({
            severity: "high",
            rule: "Nested Unbounded Quantifier",
            detail: "A repeating group contains another unbounded quantifier (e.g. (a+)+). Causes exponential O(2ⁿ) backtracking on non-matching input.",
            fix: "Flatten to a single quantifier (e.g. a+) or use an atomic group / possessive quantifier / RE2 linear engine."
          });
        }
        if (node.max === Infinity && node.body && (node.body.type === "alt" || (node.body.type === "group" && node.body.body.type === "alt"))) {
          const alt = node.body.type === "alt" ? node.body : node.body.body;
          const labels = alt.branches.map((b) => serializeNode(b));
          const overlap = hasAltOverlap(alt.branches);
          if (overlap) {
            warnings.push({
              severity: "high",
              rule: "Overlapping Alternation in Quantifier",
              detail: "Repeated alternation (" + labels.join("|") + ")" + node.op + " has overlapping branches that match the same characters in multiple ways.",
              fix: "Make branches mutually disjoint (e.g. start with distinct literals) or simplify to a single character class."
            });
          }
        }
        walk(node.body);
      } else if (node.type === "seq") {
        for (let i = 0; i < node.items.length - 1; i++) {
          const a = node.items[i], b = node.items[i + 1];
          if (a.type === "quant" && a.max === Infinity && b.type === "quant" && b.max === Infinity) {
            if (isWildcardBody(a.body) && isWildcardBody(b.body)) {
              warnings.push({
                severity: "medium",
                rule: "Adjacent Overlapping Quantifiers",
                detail: "Two consecutive unbounded wildcards (e.g. .*.*) trigger polynomial O(n²) or worse backtracking.",
                fix: "Use a negated character class like [^=]* instead of .* before the delimiter."
              });
            }
          }
        }
        node.items.forEach(walk);
      } else if (node.type === "group") {
        walk(node.body);
      } else if (node.type === "alt") {
        node.branches.forEach(walk);
      }
    }

    walk(ast);

    if (warnings.length === 0) {
      warnings.push({
        severity: "ok",
        rule: "No Classic ReDoS Pattern Detected",
        detail: "AST scan found no nested unbounded quantifiers, overlapping repeated alternations, or adjacent .*.* wildcards.",
        fix: "Still bound user input lengths in production services."
      });
    }
    return warnings;
  }

  function isWildcardBody(n) {
    if (!n) return false;
    return n.type === "dot" || n.type === "builtin" || n.type === "class";
  }

  function firstCharSetSample(node) {
    if (node.type === "lit") return new Set([node.ch]);
    if (node.type === "seq" && node.items.length) return firstCharSetSample(node.items[0]);
    if (node.type === "group") return firstCharSetSample(node.body);
    if (node.type === "quant") return firstCharSetSample(node.body);
    if (node.type === "dot") return new Set(["a", "0", "_"]);
    if (node.type === "builtin") {
      if (node.code === "d") return new Set(["0", "1", "9"]);
      if (node.code === "w") return new Set(["a", "0", "_"]);
      if (node.code === "s") return new Set([" ", "\t"]);
    }
    if (node.type === "class") {
      const s = new Set();
      for (const ch of "abc012 _-@.") { if (matchClass(node, ch)) s.add(ch); }
      return s;
    }
    return new Set();
  }

  function hasAltOverlap(branches) {
    for (let i = 0; i < branches.length; i++) {
      const a = firstCharSetSample(branches[i]);
      for (let j = i + 1; j < branches.length; j++) {
        const b = firstCharSetSample(branches[j]);
        for (const ch of a) {
          if (b.has(ch)) return true;
        }
      }
    }
    return false;
  }

  function serializeNode(node) {
    if (!node) return "";
    if (node.type === "lit" || node.type === "dot" || node.type === "builtin" || node.type === "class" || node.type === "anchor") return node.label;
    if (node.type === "group") return "(" + serializeNode(node.body) + ")";
    if (node.type === "seq") return node.items.map(serializeNode).join("");
    if (node.type === "alt") return node.branches.map(serializeNode).join("|");
    if (node.type === "quant") return serializeNode(node.body) + node.op;
    return "";
  }

  // --------------------------------------------------------------------------
  // 4. UNICODE, UTF-8 (RFC 3629), UTF-16 (SURROGATES), UTF-32 & GRAPHEMES
  // --------------------------------------------------------------------------
  function encodeCodePointUTF8(cp) {
    if (cp <= 0x7f) {
      return [cp];
    } else if (cp <= 0x7ff) {
      return [
        0xc0 | (cp >> 6),
        0x80 | (cp & 0x3f)
      ];
    } else if (cp <= 0xffff) {
      return [
        0xe0 | (cp >> 12),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      ];
    } else {
      return [
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      ];
    }
  }

  function encodeCodePointUTF16(cp) {
    if (cp <= 0xffff) {
      return { units: [cp], surrogate: false };
    }
    const v = cp - 0x10000;
    const high = 0xd800 + (v >> 10);
    const low = 0xdc00 + (v & 0x3ff);
    return { units: [high, low], surrogate: true };
  }

  function toHex(num, pad) {
    return num.toString(16).toUpperCase().padStart(pad, "0");
  }

  function toBin8(b) {
    return b.toString(2).padStart(8, "0");
  }

  function formatUTF8Bits(bytes) {
    return bytes.map((b, i) => {
      const bin = toBin8(b);
      if (bytes.length === 1) return { prefix: bin.slice(0, 1), payload: bin.slice(1), hex: toHex(b, 2), byte: b };
      if (i === 0) {
        const pLen = bytes.length + 1;
        return { prefix: bin.slice(0, pLen), payload: bin.slice(pLen), hex: toHex(b, 2), byte: b };
      }
      return { prefix: bin.slice(0, 2), payload: bin.slice(2), hex: toHex(b, 2), byte: b };
    });
  }

  function unicodeBlock(cp) {
    if (cp <= 0x7f) return "Basic Latin (ASCII)";
    if (cp <= 0xff) return "Latin-1 Supplement";
    if (cp <= 0x24f) return "Latin Extended";
    if (cp >= 0x300 && cp <= 0x36f) return "Combining Diacritical Marks";
    if (cp >= 0x370 && cp <= 0x3ff) return "Greek and Coptic";
    if (cp >= 0x400 && cp <= 0x4ff) return "Cyrillic";
    if (cp >= 0x590 && cp <= 0x5ff) return "Hebrew";
    if (cp >= 0x600 && cp <= 0x6ff) return "Arabic";
    if (cp >= 0x2000 && cp <= 0x206f) return "General Punctuation";
    if (cp >= 0x20a0 && cp <= 0x20cf) return "Currency Symbols";
    if (cp >= 0x4e00 && cp <= 0x9fff) return "CJK Unified Ideographs";
    if (cp >= 0x3040 && cp <= 0x30ff) return "Japanese Kana";
    if (cp >= 0xac00 && cp <= 0xd7af) return "Hangul Syllables";
    if (cp >= 0xfe00 && cp <= 0xfe0f) return "Variation Selectors";
    if (cp >= 0xfeff && cp <= 0xfeff) return "BOM / Specials";
    if (cp >= 0xff00 && cp <= 0xffef) return "Halfwidth / Fullwidth";
    if (cp >= 0x1f1e6 && cp <= 0x1f1ff) return "Regional Indicator (Flags)";
    if (cp >= 0x1f300 && cp <= 0x1faff) return "Emoji / Pictographs";
    return cp > 0xffff ? "Supplementary Plane" : "BMP";
  }

  function splitGraphemes(str) {
    if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
      const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
      return [...seg.segment(str)].map((s) => s.segment);
    }
    return Array.from(str);
  }

  function inspectUnicode(str) {
    const codePoints = [];
    const utf8All = [];
    const utf16All = [];

    for (const ch of str) {
      const cp = ch.codePointAt(0);
      const u8 = encodeCodePointUTF8(cp);
      const u16 = encodeCodePointUTF16(cp);
      const u32 = toHex(cp, 8);
      utf8All.push(...u8);
      utf16All.push(...u16.units);
      codePoints.push({
        char: ch,
        cp,
        codePointHex: "U+" + toHex(cp, 4),
        decimal: cp,
        block: unicodeBlock(cp),
        utf8Bytes: u8,
        utf8Bits: formatUTF8Bits(u8),
        utf8Hex: u8.map((b) => toHex(b, 2)),
        utf16Units: u16.units,
        utf16Hex: u16.units.map((u) => toHex(u, 4)),
        isSurrogatePair: u16.surrogate,
        utf32Hex: u32,
        plane: cp <= 0xffff ? "BMP (Plane 0)" : "Plane " + (cp >> 16)
      });
    }

    const graphemes = splitGraphemes(str);
    return {
      text: str,
      jsLength: str.length,
      codePointCount: codePoints.length,
      graphemeCount: graphemes.length,
      graphemes,
      utf8ByteCount: utf8All.length,
      utf16ByteCount: utf16All.length * 2,
      utf32ByteCount: codePoints.length * 4,
      utf8AllBytes: utf8All,
      utf16AllUnits: utf16All,
      codePoints
    };
  }

  // --------------------------------------------------------------------------
  // 5. MYERS DIFF + LCS DIFF + INLINE CHAR DIFF + UNIFIED PATCH
  // --------------------------------------------------------------------------
  function diffMyers(a, b) {
    const n = a.length;
    const m = b.length;
    const max = n + m;
    if (max === 0) return { ops: [], distance: 0 };

    const offset = max;
    const v = new Int32Array(2 * max + 1);
    const trace = [];
    let foundD = max;

    for (let d = 0; d <= max; d++) {
      trace.push(v.slice());
      for (let k = -d; k <= d; k += 2) {
        let x;
        if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
          x = v[offset + k + 1];
        } else {
          x = v[offset + k - 1] + 1;
        }
        let y = x - k;
        while (x < n && y < m && a[x] === b[y]) {
          x++;
          y++;
        }
        v[offset + k] = x;
        if (x >= n && y >= m) {
          foundD = d;
          return { ops: backtrackMyers(trace, a, b, d, offset), distance: foundD };
        }
      }
    }
    return { ops: [], distance: foundD };
  }

  function backtrackMyers(trace, a, b, dFound, offset) {
    let x = a.length;
    let y = b.length;
    const rev = [];
    for (let d = dFound; d >= 0; d--) {
      const v = trace[d];
      const k = x - y;
      let prevK;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
        prevK = k + 1;
      } else {
        prevK = k - 1;
      }
      const prevX = v[offset + prevK];
      const prevY = prevX - prevK;

      while (x > prevX && y > prevY) {
        rev.push({ type: "eq", value: a[x - 1], aIdx: x - 1, bIdx: y - 1 });
        x--;
        y--;
      }
      if (d > 0) {
        if (x === prevX) {
          rev.push({ type: "add", value: b[y - 1], bIdx: y - 1 });
          y--;
        } else {
          rev.push({ type: "del", value: a[x - 1], aIdx: x - 1 });
          x--;
        }
      }
    }
    return rev.reverse();
  }

  function diffLCS(a, b) {
    const n = a.length;
    const m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
    const ops = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        ops.push({ type: "eq", value: a[i], aIdx: i, bIdx: j });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: "del", value: a[i], aIdx: i });
        i++;
      } else {
        ops.push({ type: "add", value: b[j], bIdx: j });
        j++;
      }
    }
    while (i < n) { ops.push({ type: "del", value: a[i], aIdx: i }); i++; }
    while (j < m) { ops.push({ type: "add", value: b[j], bIdx: j }); j++; }
    return { ops, distance: n + m - 2 * dp[0][0], lcsLength: dp[0][0] };
  }

  function splitLines(text) {
    if (text === "") return [];
    return text.replace(/\r\n/g, "\n").split("\n");
  }

  function computeDiff(leftText, rightText, algo) {
    const a = splitLines(leftText);
    const b = splitLines(rightText);
    const res = algo === "lcs" ? diffLCS(a, b) : diffMyers(a, b);
    const ops = res.ops;

    let adds = 0, dels = 0, eqs = 0;
    for (const o of ops) {
      if (o.type === "add") adds++;
      else if (o.type === "del") dels++;
      else eqs++;
    }
    const total = Math.max(a.length, b.length, 1);
    const similarity = Math.round((eqs / (eqs + Math.max(adds, dels) || 1)) * 100);

    // Pair adjacent del/add blocks for inline char diffs
    const enriched = ops.map((o) => Object.assign({}, o));
    let idx = 0;
    while (idx < enriched.length) {
      if (enriched[idx].type === "del") {
        let dStart = idx;
        while (idx < enriched.length && enriched[idx].type === "del") idx++;
        let aStart = idx;
        while (idx < enriched.length && enriched[idx].type === "add") idx++;
        const pairs = Math.min(aStart - dStart, idx - aStart);
        for (let p = 0; p < pairs; p++) {
          const dOp = enriched[dStart + p];
          const aOp = enriched[aStart + p];
          const cDiff = diffMyers(Array.from(dOp.value), Array.from(aOp.value)).ops;
          dOp.inline = cDiff.filter((c) => c.type !== "add");
          aOp.inline = cDiff.filter((c) => c.type !== "del");
        }
      } else {
        idx++;
      }
    }

    const patch = buildUnifiedPatch(ops, 3);
    return { ops: enriched, adds, dels, eqs, distance: res.distance, similarity, patch, totalLeft: a.length, totalRight: b.length, total };
  }

  function buildUnifiedPatch(ops, ctx) {
    const context = ctx === undefined ? 3 : ctx;
    const changeIndices = [];
    ops.forEach((o, i) => { if (o.type !== "eq") changeIndices.push(i); });
    if (changeIndices.length === 0) return "--- a/left.txt\n+++ b/right.txt\n(no differences)";

    // Group hunks
    const hunks = [];
    let cur = [Math.max(0, changeIndices[0] - context), Math.min(ops.length - 1, changeIndices[0] + context)];
    for (let i = 1; i < changeIndices.length; i++) {
      const lo = Math.max(0, changeIndices[i] - context);
      const hi = Math.min(ops.length - 1, changeIndices[i] + context);
      if (lo <= cur[1] + 1) {
        cur[1] = Math.max(cur[1], hi);
      } else {
        hunks.push(cur);
        cur = [lo, hi];
      }
    }
    hunks.push(cur);

    const out = ["--- a/left.txt", "+++ b/right.txt"];
    for (const [lo, hi] of hunks) {
      let aStart = null, bStart = null, aCount = 0, bCount = 0;
      let aSeen = 0, bSeen = 0;
      for (let i = 0; i < lo; i++) {
        if (ops[i].type !== "add") aSeen++;
        if (ops[i].type !== "del") bSeen++;
      }
      aStart = aSeen + 1;
      bStart = bSeen + 1;
      const body = [];
      for (let i = lo; i <= hi; i++) {
        const o = ops[i];
        if (o.type === "eq") { body.push(" " + o.value); aCount++; bCount++; }
        else if (o.type === "del") { body.push("-" + o.value); aCount++; }
        else { body.push("+" + o.value); bCount++; }
      }
      if (aCount === 0) aStart = aSeen;
      if (bCount === 0) bStart = bSeen;
      out.push("@@ -" + aStart + "," + aCount + " +" + bStart + "," + bCount + " @@");
      out.push(...body);
    }
    return out.join("\n");
  }

  // --------------------------------------------------------------------------
  // 6. GLOB, WILDCARD & .gitignore MATCHER
  // --------------------------------------------------------------------------
  function compileGlob(rawPattern) {
    let p = rawPattern.trim();
    if (!p || p.startsWith("#")) return null;

    let negated = false;
    if (p.startsWith("!")) {
      negated = true;
      p = p.slice(1);
    }
    const dirOnly = p.endsWith("/");
    if (dirOnly) p = p.slice(0, -1);

    const anchored = p.startsWith("/") || p.includes("/");
    if (p.startsWith("/")) p = p.slice(1);

    let re = "";
    let i = 0;
    while (i < p.length) {
      const ch = p[i];
      if (ch === "*") {
        if (p[i + 1] === "*") {
          if (p[i + 2] === "/") {
            re += "(?:.*/)?";
            i += 3;
          } else {
            re += ".*";
            i += 2;
          }
        } else {
          re += "[^/]*";
          i++;
        }
      } else if (ch === "?") {
        re += "[^/]";
        i++;
      } else if (ch === "[") {
        const close = p.indexOf("]", i + 1);
        if (close === -1) {
          re += "\\[";
          i++;
        } else {
          let cls = p.slice(i + 1, close);
          if (cls.startsWith("!")) cls = "^" + cls.slice(1);
          re += "[" + cls + "]";
          i = close + 1;
        }
      } else if (ch === "{") {
        const close = p.indexOf("}", i + 1);
        if (close === -1) {
          re += "\\{";
          i++;
        } else {
          const alts = p.slice(i + 1, close).split(",").map((s) => escapeRegex(s));
          re += "(?:" + alts.join("|") + ")";
          i = close + 1;
        }
      } else {
        re += escapeRegex(ch);
        i++;
      }
    }

    const prefix = anchored ? "^" : "^(?:.*/)?";
    const suffix = dirOnly ? "(?:/.*)?$" : "(?:/.*)?$";
    const regexStr = prefix + re + suffix;
    return {
      raw: rawPattern.trim(),
      negated,
      dirOnly,
      anchored,
      regexStr,
      regex: new RegExp(regexStr)
    };
  }

  function matchGitignore(rulesText, paths) {
    const rules = rulesText
      .split(/\r?\n/)
      .map((line) => compileGlob(line))
      .filter(Boolean);

    const results = paths.map((entry) => {
      const path = typeof entry === "string" ? entry : entry.path;
      const isDir = typeof entry === "object" && !!entry.dir;
      let ignored = false;
      let matchedRule = null;
      let status = "unmatched";

      for (const r of rules) {
        if (r.dirOnly && !isDir && !path.includes("/")) continue;
        if (r.regex.test(path)) {
          ignored = !r.negated;
          matchedRule = r.raw;
          status = r.negated ? "negated" : "matched";
        }
      }
      return { path, isDir, ignored, matchedRule, status };
    });

    return { rules, results };
  }

  // --------------------------------------------------------------------------
  // 7. JSONPATH SUBSET PARSER & EVALUATOR
  //    Supports: $, .key, ['key'], [0], [-1], .*, [*], ..key, ..[*],
  //    [start:end:step], [?(@.price < 20 && @.inStock)]
  // --------------------------------------------------------------------------
  function parseJSONPath(expr) {
    const src = (expr || "").trim();
    if (!src.startsWith("$")) throw new Error("JSONPath must start with '$'");
    const tokens = [];
    let i = 1;

    while (i < src.length) {
      if (src[i] === "." && src[i + 1] === ".") {
        i += 2;
        if (src[i] === "*") {
          tokens.push({ type: "descWild" });
          i++;
        } else if (src[i] === "[") {
          const bracket = readBracket(src, i);
          tokens.push({ type: "descBracket", content: bracket.content });
          i = bracket.next;
        } else {
          const m = src.slice(i).match(/^[A-Za-z_$][A-Za-z0-9_$-]*/);
          if (!m) throw new Error("Expected property name after '..' at index " + i);
          tokens.push({ type: "descProp", name: m[0] });
          i += m[0].length;
        }
      } else if (src[i] === ".") {
        i++;
        if (src[i] === "*") {
          tokens.push({ type: "wildcard" });
          i++;
        } else {
          const m = src.slice(i).match(/^[A-Za-z_$][A-Za-z0-9_$-]*/);
          if (!m) throw new Error("Expected property name after '.' at index " + i);
          tokens.push({ type: "prop", name: m[0] });
          i += m[0].length;
        }
      } else if (src[i] === "[") {
        const bracket = readBracket(src, i);
        tokens.push(parseBracketContent(bracket.content));
        i = bracket.next;
      } else {
        throw new Error("Unexpected token '" + src[i] + "' at index " + i);
      }
    }
    return tokens;
  }

  function readBracket(src, start) {
    let i = start + 1;
    let depth = 1;
    let quote = null;
    while (i < src.length && depth > 0) {
      const ch = src[i];
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = null;
      } else {
        if (ch === "'" || ch === "\"") quote = ch;
        else if (ch === "[") depth++;
        else if (ch === "]") depth--;
      }
      i++;
    }
    if (depth !== 0) throw new Error("Unclosed '[' at index " + start);
    return { content: src.slice(start + 1, i - 1).trim(), next: i };
  }

  function parseBracketContent(c) {
    if (c === "*") return { type: "wildcard" };
    if (c.startsWith("?(") && c.endsWith(")")) return { type: "filter", expr: c.slice(2, -1).trim() };
    if ((c.startsWith("'") && c.endsWith("'")) || (c.startsWith("\"") && c.endsWith("\""))) {
      return { type: "prop", name: c.slice(1, -1) };
    }
    if (/^-?\d+$/.test(c)) return { type: "index", index: parseInt(c, 10) };
    const sliceM = c.match(/^(-?\d*):(-?\d*)(?::(-?\d*))?$/);
    if (sliceM) {
      return {
        type: "slice",
        start: sliceM[1] === "" ? null : parseInt(sliceM[1], 10),
        end: sliceM[2] === "" ? null : parseInt(sliceM[2], 10),
        step: !sliceM[3] ? 1 : parseInt(sliceM[3], 10)
      };
    }
    throw new Error("Unsupported bracket expression: [" + c + "]");
  }

  function evalFilter(expr, item) {
    // Support && / || splitting at top level (outside quotes)
    const orParts = splitLogical(expr, "||");
    if (orParts.length > 1) return orParts.some((p) => evalFilter(p, item));
    const andParts = splitLogical(expr, "&&");
    if (andParts.length > 1) return andParts.every((p) => evalFilter(p, item));

    const trimmed = expr.trim();
    if (trimmed.startsWith("(") && trimmed.endsWith(")")) return evalFilter(trimmed.slice(1, -1), item);
    if (trimmed.startsWith("!")) return !evalFilter(trimmed.slice(1), item);

    const cmpM = trimmed.match(/^(.+?)\s*(===|!==|==|!=|<=|>=|<|>)\s*(.+)$/);
    if (cmpM) {
      const left = resolveOperand(cmpM[1].trim(), item);
      const op = cmpM[2];
      const right = resolveOperand(cmpM[3].trim(), item);
      switch (op) {
        case "==": case "===": return left === right;
        case "!=": case "!==": return left !== right;
        case "<": return left < right;
        case "<=": return left <= right;
        case ">": return left > right;
        case ">=": return left >= right;
      }
    }
    const val = resolveOperand(trimmed, item);
    return val !== undefined && val !== null && val !== false && val !== 0 && val !== "";
  }

  function splitLogical(str, op) {
    const out = [];
    let quote = null, depth = 0, start = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = null;
      } else {
        if (ch === "'" || ch === "\"") quote = ch;
        else if (ch === "(") depth++;
        else if (ch === ")") depth--;
        else if (depth === 0 && str.slice(i, i + op.length) === op) {
          out.push(str.slice(start, i));
          i += op.length - 1;
          start = i + 1;
        }
      }
    }
    out.push(str.slice(start));
    return out;
  }

  function resolveOperand(raw, item) {
    if (raw === "@") return item;
    if (raw.startsWith("@.")) {
      const parts = raw.slice(2).split(".");
      let cur = item;
      for (const p of parts) {
        if (cur === null || cur === undefined || typeof cur !== "object") return undefined;
        cur = cur[p];
      }
      return cur;
    }
    if ((raw.startsWith("'") && raw.endsWith("'")) || (raw.startsWith("\"") && raw.endsWith("\""))) {
      return raw.slice(1, -1);
    }
    if (raw === "true") return true;
    if (raw === "false") return false;
    if (raw === "null") return null;
    if (/^-?\d+(\.\d+)?$/.test(raw)) return parseFloat(raw);
    return raw;
  }

  function formatPath(base, key) {
    return typeof key === "number"
      ? base + "[" + key + "]"
      : base + "['" + String(key).replace(/'/g, "\\'") + "']";
  }

  function collectDescendants(node, path, out) {
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        const p = formatPath(path, i);
        out.push({ value: node[i], path: p });
        collectDescendants(node[i], p, out);
      }
    } else if (node && typeof node === "object") {
      for (const k of Object.keys(node)) {
        const p = formatPath(path, k);
        out.push({ value: node[k], path: p });
        collectDescendants(node[k], p, out);
      }
    }
  }

  function evalJSONPath(data, expr) {
    const tokens = parseJSONPath(expr);
    let current = [{ value: data, path: "$" }];

    for (const tok of tokens) {
      const next = [];
      for (const node of current) {
        const val = node.value;
        if (tok.type === "prop") {
          if (val !== null && typeof val === "object" && Object.prototype.hasOwnProperty.call(val, tok.name)) {
            next.push({ value: val[tok.name], path: formatPath(node.path, tok.name) });
          }
        } else if (tok.type === "index") {
          if (Array.isArray(val)) {
            const idx = tok.index < 0 ? val.length + tok.index : tok.index;
            if (idx >= 0 && idx < val.length) {
              next.push({ value: val[idx], path: formatPath(node.path, idx) });
            }
          }
        } else if (tok.type === "wildcard") {
          if (Array.isArray(val)) {
            for (let i = 0; i < val.length; i++) next.push({ value: val[i], path: formatPath(node.path, i) });
          } else if (val && typeof val === "object") {
            for (const k of Object.keys(val)) next.push({ value: val[k], path: formatPath(node.path, k) });
          }
        } else if (tok.type === "slice") {
          if (Array.isArray(val)) {
            const len = val.length;
            const step = tok.step || 1;
            let start = tok.start === null ? (step > 0 ? 0 : len - 1) : (tok.start < 0 ? Math.max(0, len + tok.start) : tok.start);
            let end = tok.end === null ? (step > 0 ? len : -1) : (tok.end < 0 ? Math.max(0, len + tok.end) : Math.min(len, tok.end));
            if (step > 0) {
              for (let i = start; i < end && i < len; i += step) next.push({ value: val[i], path: formatPath(node.path, i) });
            } else {
              for (let i = Math.min(start, len - 1); i > end && i >= 0; i += step) next.push({ value: val[i], path: formatPath(node.path, i) });
            }
          }
        } else if (tok.type === "filter") {
          if (Array.isArray(val)) {
            for (let i = 0; i < val.length; i++) {
              if (evalFilter(tok.expr, val[i])) next.push({ value: val[i], path: formatPath(node.path, i) });
            }
          } else if (val && typeof val === "object") {
            for (const k of Object.keys(val)) {
              if (evalFilter(tok.expr, val[k])) next.push({ value: val[k], path: formatPath(node.path, k) });
            }
          }
        } else if (tok.type === "descProp") {
          const all = [];
          collectDescendants(val, node.path, all);
          // Match keys ending in ['name']
          const needle = "['" + tok.name.replace(/'/g, "\\'") + "']";
          for (const d of all) {
            if (d.path.endsWith(needle)) next.push(d);
          }
        } else if (tok.type === "descWild") {
          collectDescendants(val, node.path, next);
        }
      }
      current = next;
    }

    return {
      ok: true,
      count: current.length,
      values: current.map((c) => c.value),
      paths: current.map((c) => c.path),
      entries: current
    };
  }

  // --------------------------------------------------------------------------
  // 8. NORMALIZATION, ESCAPING, LINE ENDINGS & HOMOGLYPH DETECTOR
  // --------------------------------------------------------------------------
  function escapeRegex(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function escapeHTML(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function unescapeHTML(s) {
    return String(s)
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, "\"")
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
  }

  function toBase64UTF8(s) {
    const bytes = [];
    for (const ch of s) bytes.push(...encodeCodePointUTF8(ch.codePointAt(0)));
    if (typeof btoa === "function") {
      return btoa(String.fromCharCode(...bytes));
    }
    return Buffer.from(bytes).toString("base64");
  }

  function fromBase64UTF8(b64) {
    let bin;
    if (typeof atob === "function") bin = atob(b64.trim());
    else bin = Buffer.from(b64.trim(), "base64").toString("binary");
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }

  const INVISIBLES = {
    0x200b: "ZERO WIDTH SPACE (ZWSP)",
    0x200c: "ZERO WIDTH NON-JOINER (ZWNJ)",
    0x200d: "ZERO WIDTH JOINER (ZWJ)",
    0x200e: "LEFT-TO-RIGHT MARK",
    0x200f: "RIGHT-TO-LEFT MARK",
    0x202a: "LEFT-TO-RIGHT EMBEDDING",
    0x202e: "RIGHT-TO-LEFT OVERRIDE (BIDI ATTACK)",
    0xfeff: "BYTE ORDER MARK / ZWNBSP",
    0x00a0: "NO-BREAK SPACE (NBSP)",
    0x00ad: "SOFT HYPHEN",
    0x2060: "WORD JOINER"
  };

  const CONFUSABLES = {
    0x0430: { latin: "a", name: "Cyrillic Small Letter A" },
    0x0435: { latin: "e", name: "Cyrillic Small Letter Ie" },
    0x043e: { latin: "o", name: "Cyrillic Small Letter O" },
    0x0440: { latin: "p", name: "Cyrillic Small Letter Er" },
    0x0441: { latin: "c", name: "Cyrillic Small Letter Es" },
    0x0443: { latin: "y", name: "Cyrillic Small Letter U" },
    0x0445: { latin: "x", name: "Cyrillic Small Letter Ha" },
    0x0456: { latin: "i", name: "Cyrillic Small Letter Byelorussian-Ukrainian I" },
    0x0410: { latin: "A", name: "Cyrillic Capital Letter A" },
    0x0412: { latin: "B", name: "Cyrillic Capital Letter Ve" },
    0x0415: { latin: "E", name: "Cyrillic Capital Letter Ie" },
    0x041e: { latin: "O", name: "Cyrillic Capital Letter O" },
    0x0420: { latin: "P", name: "Cyrillic Capital Letter Er" },
    0x0421: { latin: "C", name: "Cyrillic Capital Letter Es" },
    0x03b1: { latin: "a", name: "Greek Small Letter Alpha" },
    0x03bf: { latin: "o", name: "Greek Small Letter Omicron" },
    0x0391: { latin: "A", name: "Greek Capital Letter Alpha" }
  };

  function inspectNormalization(str) {
    const forms = ["NFC", "NFD", "NFKC", "NFKD"].map((form) => {
      const val = str.normalize(form);
      const cps = Array.from(val).map((c) => "U+" + toHex(c.codePointAt(0), 4));
      let u8Len = 0;
      for (const ch of val) u8Len += encodeCodePointUTF8(ch.codePointAt(0)).length;
      return {
        form,
        value: val,
        jsLength: val.length,
        codePointCount: cps.length,
        utf8Bytes: u8Len,
        codePoints: cps,
        sameAsInput: val === str
      };
    });

    const invisibles = [];
    const homoglyphs = [];
    let idx = 0;
    for (const ch of str) {
      const cp = ch.codePointAt(0);
      if (INVISIBLES[cp]) {
        invisibles.push({ index: idx, cpHex: "U+" + toHex(cp, 4), name: INVISIBLES[cp] });
      }
      if (CONFUSABLES[cp]) {
        homoglyphs.push({
          index: idx,
          char: ch,
          cpHex: "U+" + toHex(cp, 4),
          looksLike: CONFUSABLES[cp].latin,
          name: CONFUSABLES[cp].name
        });
      }
      idx++;
    }

    const crlfCount = (str.match(/\r\n/g) || []).length;
    const stripped = str.replace(/\r\n/g, "");
    const lfCount = (stripped.match(/\n/g) || []).length;
    const crCount = (stripped.match(/\r/g) || []).length;
    let eolType = "None";
    if (crlfCount && !lfCount && !crCount) eolType = "CRLF (Windows)";
    else if (lfCount && !crlfCount && !crCount) eolType = "LF (Unix/macOS)";
    else if (crCount && !crlfCount && !lfCount) eolType = "CR (Classic Mac)";
    else if (crlfCount + lfCount + crCount > 0) eolType = "Mixed";

    return {
      input: str,
      forms,
      invisibles,
      homoglyphs,
      eol: { type: eolType, crlf: crlfCount, lf: lfCount, cr: crCount }
    };
  }

  root.RegexEngines = {
    runRegexTest,
    parseRegexAST,
    compileThompsonNFA,
    epsilonClosure,
    simulateNFASteps,
    runBacktrackAST,
    analyzeReDoS,
    lintReDoS,
    encodeCodePointUTF8,
    encodeCodePointUTF16,
    inspectUnicode,
    splitGraphemes,
    diffMyers,
    diffLCS,
    computeDiff,
    buildUnifiedPatch,
    compileGlob,
    matchGitignore,
    parseJSONPath,
    evalJSONPath,
    escapeRegex,
    escapeHTML,
    unescapeHTML,
    toBase64UTF8,
    fromBase64UTF8,
    inspectNormalization
  };
})(typeof window !== "undefined" ? window : globalThis);
