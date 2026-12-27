/* ============================================================================
   Compiler Studio — Client-Side Engines
   1. Lexer & Regex Tester
   2. Recursive-Descent Parser, AST & LL(1) Grammar Analyzer
   3. 3-Address Code (TAC) Lowering & Optimization Passes
   4. CFG Builder, Liveness Analysis & Graph-Coloring Register Allocator
   5. DFA Simulator & NFA -> DFA Subset Construction
   6. Pushdown Automaton (PDA) Simulator
   7. Turing Machine Studio (4 programs)
   8. Target Codegen (Pseudo-x86 & Stack-VM Bytecode), Stack VM & Theory Data
   Zero dependencies — runs 100% offline via file://
   ============================================================================ */
(function (global) {
  "use strict";

  /* --------------------------------------------------------------------------
     1. LEXER / TOKENIZER & REGEX TESTER
     -------------------------------------------------------------------------- */
  const KEYWORDS = new Set([
    "let", "const", "var", "int", "float", "double", "char", "bool", "void",
    "if", "else", "while", "for", "do", "switch", "case", "break", "continue",
    "return", "function", "fn", "def", "struct", "class", "true", "false", "null", "print"
  ]);

  const MULTI_OPS = [
    "===", "!==", "==", "!=", "<=", ">=", "&&", "||", "++", "--",
    "+=", "-=", "*=", "/=", "%=", "->", "=>", "<<", ">>"
  ];
  const SINGLE_OPS = new Set(["+", "-", "*", "/", "%", "=", "<", ">", "!", "&", "|", "^", "~", "?"]);
  const PUNCTS = new Set(["(", ")", "{", "}", "[", "]", ";", ",", ":", "."]);

  function tokenize(src) {
    const tokens = [];
    const errors = [];
    let i = 0, line = 1, col = 1;
    const n = src.length;

    const advance = (count = 1) => {
      for (let k = 0; k < count && i < n; k++) {
        if (src[i] === "\n") { line++; col = 1; }
        else col++;
        i++;
      }
    };

    while (i < n) {
      const ch = src[i];
      if (/\s/.test(ch)) { advance(); continue; }

      const startLine = line, startCol = col, startIdx = i;

      // Single-line comment
      if (ch === "/" && src[i + 1] === "/") {
        let j = i + 2;
        while (j < n && src[j] !== "\n") j++;
        const lexeme = src.slice(i, j);
        tokens.push({ type: "COMMENT", value: lexeme, line: startLine, col: startCol, start: startIdx, end: j });
        advance(j - i);
        continue;
      }

      // Block comment
      if (ch === "/" && src[i + 1] === "*") {
        let j = i + 2;
        let closed = false;
        while (j < n - 1) {
          if (src[j] === "*" && src[j + 1] === "/") { j += 2; closed = true; break; }
          j++;
        }
        if (!closed) {
          const lexeme = src.slice(i);
          tokens.push({ type: "ERROR", value: lexeme, msg: "Unterminated block comment", line: startLine, col: startCol, start: startIdx, end: n });
          errors.push({ msg: "Unterminated block comment", line: startLine, col: startCol, value: lexeme.slice(0, 24) });
          advance(n - i);
        } else {
          const lexeme = src.slice(i, j);
          tokens.push({ type: "COMMENT", value: lexeme, line: startLine, col: startCol, start: startIdx, end: j });
          advance(j - i);
        }
        continue;
      }

      // String literal ("..." or '...')
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let j = i + 1;
        let closed = false;
        while (j < n) {
          if (src[j] === "\\" && j + 1 < n) { j += 2; continue; }
          if (src[j] === quote) { j++; closed = true; break; }
          if (src[j] === "\n") break;
          j++;
        }
        const lexeme = src.slice(i, j);
        if (!closed) {
          tokens.push({ type: "ERROR", value: lexeme, msg: "Unterminated string literal", line: startLine, col: startCol, start: startIdx, end: j });
          errors.push({ msg: "Unterminated string literal", line: startLine, col: startCol, value: lexeme });
        } else {
          tokens.push({ type: "STRING", value: lexeme, line: startLine, col: startCol, start: startIdx, end: j });
        }
        advance(j - i);
        continue;
      }

      // Hex literal 0x...
      if (ch === "0" && (src[i + 1] === "x" || src[i + 1] === "X")) {
        let j = i + 2;
        while (j < n && /[0-9A-Fa-f]/.test(src[j])) j++;
        if (j === i + 2 || (j < n && /[A-Za-z_]/.test(src[j]))) {
          while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
          const lexeme = src.slice(i, j);
          tokens.push({ type: "ERROR", value: lexeme, msg: "Malformed hex literal", line: startLine, col: startCol, start: startIdx, end: j });
          errors.push({ msg: "Malformed hex literal", line: startLine, col: startCol, value: lexeme });
        } else {
          const lexeme = src.slice(i, j);
          tokens.push({ type: "HEX", value: lexeme, line: startLine, col: startCol, start: startIdx, end: j });
        }
        advance(j - i);
        continue;
      }

      // Number / Float
      if (/[0-9]/.test(ch)) {
        let j = i;
        let isFloat = false;
        while (j < n && /[0-9]/.test(src[j])) j++;
        if (src[j] === "." && /[0-9]/.test(src[j + 1] || "")) {
          isFloat = true;
          j++;
          while (j < n && /[0-9]/.test(src[j])) j++;
        }
        if (src[j] === "e" || src[j] === "E") {
          const k = j + 1;
          let m = k;
          if (src[m] === "+" || src[m] === "-") m++;
          if (/[0-9]/.test(src[m] || "")) {
            isFloat = true;
            j = m;
            while (j < n && /[0-9]/.test(src[j])) j++;
          }
        }
        // Check invalid trailing identifier like 12abc
        if (j < n && /[A-Za-z_]/.test(src[j])) {
          while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
          const lexeme = src.slice(i, j);
          tokens.push({ type: "ERROR", value: lexeme, msg: "Invalid numeric literal", line: startLine, col: startCol, start: startIdx, end: j });
          errors.push({ msg: "Invalid numeric literal", line: startLine, col: startCol, value: lexeme });
        } else {
          const lexeme = src.slice(i, j);
          tokens.push({ type: isFloat ? "FLOAT" : "NUMBER", value: lexeme, line: startLine, col: startCol, start: startIdx, end: j });
        }
        advance(j - i);
        continue;
      }

      // Identifier / Keyword
      if (/[A-Za-z_]/.test(ch)) {
        let j = i;
        while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
        const lexeme = src.slice(i, j);
        const type = KEYWORDS.has(lexeme) ? "KEYWORD" : "IDENT";
        tokens.push({ type, value: lexeme, line: startLine, col: startCol, start: startIdx, end: j });
        advance(j - i);
        continue;
      }

      // Multi-char operators (maximal munch)
      const matchedOp = MULTI_OPS.find((op) => src.startsWith(op, i));
      if (matchedOp) {
        tokens.push({ type: "OPERATOR", value: matchedOp, line: startLine, col: startCol, start: startIdx, end: i + matchedOp.length });
        advance(matchedOp.length);
        continue;
      }

      // Single-char operator
      if (SINGLE_OPS.has(ch)) {
        tokens.push({ type: "OPERATOR", value: ch, line: startLine, col: startCol, start: startIdx, end: i + 1 });
        advance(1);
        continue;
      }

      // Punctuation
      if (PUNCTS.has(ch)) {
        tokens.push({ type: "PUNCT", value: ch, line: startLine, col: startCol, start: startIdx, end: i + 1 });
        advance(1);
        continue;
      }

      // Unknown character -> ERROR token
      tokens.push({ type: "ERROR", value: ch, msg: `Unexpected character '${ch}'`, line: startLine, col: startCol, start: startIdx, end: i + 1 });
      errors.push({ msg: `Unexpected character '${ch}'`, line: startLine, col: startCol, value: ch });
      advance(1);
    }

    // Build symbol table from non-comment tokens
    const symMap = new Map();
    const meaningful = tokens.filter((t) => t.type !== "COMMENT");
    const declKws = new Set(["let", "const", "var", "int", "float", "double", "char", "bool", "void", "fn", "function", "def"]);
    for (let k = 0; k < meaningful.length; k++) {
      const tk = meaningful[k];
      if (tk.type !== "IDENT") continue;
      const prev = meaningful[k - 1];
      const next = meaningful[k + 1];
      let kind = "variable";
      let dtype = "inferred";
      if (prev && prev.type === "KEYWORD" && (prev.value === "function" || prev.value === "fn" || prev.value === "def")) {
        kind = "function"; dtype = "callable";
      } else if (next && next.type === "PUNCT" && next.value === "(") {
        kind = "function"; dtype = "callable";
      } else if (prev && prev.type === "KEYWORD" && declKws.has(prev.value)) {
        kind = "declaration";
        dtype = ["int", "float", "double", "char", "bool", "void"].includes(prev.value) ? prev.value : "dynamic";
      }
      if (!symMap.has(tk.value)) {
        symMap.set(tk.value, {
          name: tk.value,
          kind,
          type: dtype,
          firstLine: tk.line,
          firstCol: tk.col,
          count: 1
        });
      } else {
        const rec = symMap.get(tk.value);
        rec.count++;
        if (rec.kind === "variable" && kind !== "variable") { rec.kind = kind; rec.type = dtype; }
      }
    }

    return { tokens, errors, symbols: [...symMap.values()] };
  }

  function runRegexTest(pattern, flags, text) {
    if (!pattern) return { ok: true, matches: [], error: null };
    const cleanFlags = [...new Set((flags || "").replace(/[^gimsuy]/g, ""))].join("");
    let re;
    try {
      re = new RegExp(pattern, cleanFlags);
    } catch (e) {
      return { ok: false, matches: [], error: e.message };
    }
    const matches = [];
    if (cleanFlags.includes("g")) {
      let m, guard = 0;
      while ((m = re.exec(text)) !== null && guard++ < 500) {
        matches.push({ match: m[0], index: m.index, end: m.index + m[0].length, groups: m.slice(1) });
        if (m[0].length === 0) re.lastIndex++;
      }
    } else {
      const m = re.exec(text);
      if (m) matches.push({ match: m[0], index: m.index, end: m.index + m[0].length, groups: m.slice(1) });
    }
    return { ok: true, matches, error: null };
  }

  /* --------------------------------------------------------------------------
     2. RECURSIVE-DESCENT PARSER, AST & LL(1) GRAMMAR ANALYZER
     -------------------------------------------------------------------------- */
  function lexExpr(src) {
    const out = [];
    let i = 0;
    const n = src.length;
    while (i < n) {
      if (/\s/.test(src[i])) { i++; continue; }
      const col = i + 1;
      if (/[0-9]/.test(src[i])) {
        let j = i;
        while (j < n && /[0-9]/.test(src[j])) j++;
        if (src[j] === "." && /[0-9]/.test(src[j + 1] || "")) {
          j++;
          while (j < n && /[0-9]/.test(src[j])) j++;
        }
        out.push({ type: "NUM", value: src.slice(i, j), col });
        i = j;
        continue;
      }
      if (/[A-Za-z_]/.test(src[i])) {
        let j = i;
        while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
        out.push({ type: "ID", value: src.slice(i, j), col });
        i = j;
        continue;
      }
      const two = src.slice(i, i + 2);
      if (["==", "!=", "<=", ">=", "&&", "||"].includes(two)) {
        out.push({ type: "OP", value: two, col });
        i += 2;
        continue;
      }
      if ("+-*/%^=<>!(),".includes(src[i])) {
        const ch = src[i];
        out.push({ type: (ch === "(" || ch === ")" || ch === ",") ? "PUNCT" : "OP", value: ch, col });
        i++;
        continue;
      }
      return { ok: false, error: { message: `Unexpected character '${src[i]}'`, col } };
    }
    out.push({ type: "EOF", value: "", col: n + 1 });
    return { ok: true, tokens: out };
  }

  function parseExpression(src) {
    const trimmed = src.replace(/;\s*$/, "");
    if (!trimmed.trim()) return { ok: false, error: { message: "Empty expression", col: 1 } };
    const lx = lexExpr(trimmed);
    if (!lx.ok) return { ok: false, error: lx.error, source: trimmed };
    const toks = lx.tokens;
    let p = 0;

    const peek = (offset = 0) => toks[p + offset] || toks[toks.length - 1];
    const consume = () => toks[p++];
    const fail = (msg, tk = peek()) => {
      const err = new Error(msg);
      err.col = tk.col;
      throw err;
    };

    function parseAssign() {
      const left = parseOr();
      if (peek().type === "OP" && peek().value === "=") {
        const eq = consume();
        if (left.kind !== "ident") fail("Left-hand side of '=' must be an identifier", eq);
        const right = parseAssign();
        return { kind: "binop", op: "=", left, right };
      }
      return left;
    }

    function parseOr() {
      let node = parseAnd();
      while (peek().type === "OP" && peek().value === "||") {
        const op = consume().value;
        node = { kind: "binop", op, left: node, right: parseAnd() };
      }
      return node;
    }

    function parseAnd() {
      let node = parseEq();
      while (peek().type === "OP" && peek().value === "&&") {
        const op = consume().value;
        node = { kind: "binop", op, left: node, right: parseEq() };
      }
      return node;
    }

    function parseEq() {
      let node = parseRel();
      while (peek().type === "OP" && (peek().value === "==" || peek().value === "!=")) {
        const op = consume().value;
        node = { kind: "binop", op, left: node, right: parseRel() };
      }
      return node;
    }

    function parseRel() {
      let node = parseAdd();
      while (peek().type === "OP" && ["<", "<=", ">", ">="].includes(peek().value)) {
        const op = consume().value;
        node = { kind: "binop", op, left: node, right: parseAdd() };
      }
      return node;
    }

    function parseAdd() {
      let node = parseMul();
      while (peek().type === "OP" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        node = { kind: "binop", op, left: node, right: parseMul() };
      }
      return node;
    }

    function parseMul() {
      let node = parseUnary();
      while (peek().type === "OP" && (peek().value === "*" || peek().value === "/" || peek().value === "%")) {
        const op = consume().value;
        node = { kind: "binop", op, left: node, right: parseUnary() };
      }
      return node;
    }

    function parseUnary() {
      if (peek().type === "OP" && (peek().value === "-" || peek().value === "+" || peek().value === "!")) {
        const op = consume().value;
        return { kind: "unary", op, arg: parseUnary() };
      }
      return parsePow();
    }

    function parsePow() {
      let node = parsePrimary();
      if (peek().type === "OP" && peek().value === "^") {
        consume();
        return { kind: "binop", op: "^", left: node, right: parseUnary() };
      }
      return node;
    }

    function parsePrimary() {
      const tk = peek();
      if (tk.type === "NUM") {
        consume();
        return { kind: "num", value: Number(tk.value), raw: tk.value };
      }
      if (tk.type === "ID") {
        consume();
        if (peek().type === "PUNCT" && peek().value === "(") {
          consume();
          const args = [];
          if (!(peek().type === "PUNCT" && peek().value === ")")) {
            args.push(parseAssign());
            while (peek().type === "PUNCT" && peek().value === ",") {
              consume();
              args.push(parseAssign());
            }
          }
          if (!(peek().type === "PUNCT" && peek().value === ")")) {
            fail("Expected ')' after function arguments");
          }
          consume();
          return { kind: "call", name: tk.value, args };
        }
        return { kind: "ident", name: tk.value };
      }
      if (tk.type === "PUNCT" && tk.value === "(") {
        consume();
        const inner = parseAssign();
        if (!(peek().type === "PUNCT" && peek().value === ")")) {
          fail("Expected closing ')'");
        }
        consume();
        return inner;
      }
      if (tk.type === "EOF") fail("Unexpected end of expression", tk);
      fail(`Unexpected token '${tk.value}'`, tk);
    }

    try {
      const ast = parseAssign();
      if (peek().type !== "EOF") {
        fail(`Unexpected trailing token '${peek().value}'`);
      }
      return {
        ok: true,
        source: trimmed,
        ast,
        rpn: astToRpn(ast),
        prefix: astToPrefix(ast)
      };
    } catch (err) {
      const col = err.col || 1;
      const pointer = " ".repeat(Math.max(0, col - 1)) + "^";
      return {
        ok: false,
        source: trimmed,
        error: { message: err.message, col, pointer }
      };
    }
  }

  function astToRpn(node) {
    if (!node) return "";
    if (node.kind === "num") return node.raw;
    if (node.kind === "ident") return node.name;
    if (node.kind === "unary") return `${astToRpn(node.arg)} u${node.op}`;
    if (node.kind === "call") return `${node.args.map(astToRpn).join(" ")} ${node.name}(${node.args.length})`;
    return `${astToRpn(node.left)} ${astToRpn(node.right)} ${node.op}`;
  }

  function astToPrefix(node) {
    if (!node) return "";
    if (node.kind === "num") return node.raw;
    if (node.kind === "ident") return node.name;
    if (node.kind === "unary") return `(${node.op} ${astToPrefix(node.arg)})`;
    if (node.kind === "call") return `(${node.name}${node.args.length ? " " + node.args.map(astToPrefix).join(" ") : ""})`;
    return `(${node.op} ${astToPrefix(node.left)} ${astToPrefix(node.right)})`;
  }

  function parseEnvString(envStr) {
    const env = {};
    if (!envStr || !envStr.trim()) return env;
    envStr.split(/[,;\n]+/).forEach((part) => {
      const m = part.trim().match(/^([A-Za-z_]\w*)\s*=\s*(-?\d+(?:\.\d+)?)$/);
      if (m) env[m[1]] = Number(m[2]);
    });
    return env;
  }

  function evalAst(node, env = {}) {
    if (!node) throw new Error("Empty AST");
    if (node.kind === "num") return node.value;
    if (node.kind === "ident") {
      if (Object.prototype.hasOwnProperty.call(env, node.name)) return env[node.name];
      throw new Error(`Unbound variable '${node.name}'`);
    }
    if (node.kind === "unary") {
      const v = evalAst(node.arg, env);
      if (node.op === "-") return -v;
      if (node.op === "+") return +v;
      if (node.op === "!") return v ? 0 : 1;
    }
    if (node.kind === "call") {
      const vals = node.args.map((a) => evalAst(a, env));
      const fns = { abs: Math.abs, min: Math.min, max: Math.max, sqrt: Math.sqrt, floor: Math.floor, ceil: Math.ceil, pow: Math.pow };
      if (!fns[node.name]) throw new Error(`Unknown function '${node.name}'`);
      return fns[node.name](...vals);
    }
    if (node.kind === "binop") {
      if (node.op === "=") {
        const rhs = evalAst(node.right, env);
        env[node.left.name] = rhs;
        return rhs;
      }
      const l = evalAst(node.left, env);
      const r = evalAst(node.right, env);
      switch (node.op) {
        case "+": return l + r;
        case "-": return l - r;
        case "*": return l * r;
        case "/": if (r === 0) throw new Error("Division by zero"); return l / r;
        case "%": if (r === 0) throw new Error("Modulo by zero"); return l % r;
        case "^": return Math.pow(l, r);
        case "<": return l < r ? 1 : 0;
        case "<=": return l <= r ? 1 : 0;
        case ">": return l > r ? 1 : 0;
        case ">=": return l >= r ? 1 : 0;
        case "==": return l === r ? 1 : 0;
        case "!=": return l !== r ? 1 : 0;
        case "&&": return (l && r) ? 1 : 0;
        case "||": return (l || r) ? 1 : 0;
      }
    }
    throw new Error(`Cannot evaluate node kind '${node.kind}'`);
  }

  /* LL(1) Grammar Analyzer */
  const EPS = "ε";
  const LL1_PRESETS = {
    expr: {
      name: "Arithmetic Expression (Left-Recursion Eliminated)",
      grammar: [
        "E  -> T E'",
        "E' -> + T E' | ε",
        "T  -> F T'",
        "T' -> * F T' | ε",
        "F  -> ( E ) | id"
      ].join("\n"),
      sample: "id + id * id"
    },
    parens: {
      name: "Balanced Parentheses",
      grammar: [
        "S -> ( S ) S | ε"
      ].join("\n"),
      sample: "( ( ) ) ( )"
    },
    list: {
      name: "Typed Declaration List",
      grammar: [
        "S -> T L ;",
        "T -> int | float",
        "L -> id L'",
        "L' -> , id L' | ε"
      ].join("\n"),
      sample: "int id , id , id ;"
    },
    ambig: {
      name: "Left-Factored If/Stmt (Conflict Demo)",
      grammar: [
        "S -> i E t S S' | a",
        "S' -> e S | ε",
        "E -> b"
      ].join("\n"),
      sample: "i b t i b t a e a"
    }
  };

  function parseGrammar(text) {
    const prods = [];
    const nonTerminals = new Set();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    for (const line of lines) {
      const m = line.match(/^([A-Za-z_][A-Za-z0-9_']*)\s*(?:->|::=|→)\s*(.+)$/);
      if (!m) return { ok: false, error: `Invalid production syntax: "${line}"` };
      const lhs = m[1];
      nonTerminals.add(lhs);
      const alts = m[2].split("|").map((a) => a.trim());
      for (const alt of alts) {
        const syms = (alt === "ε" || alt === "eps" || alt === "epsilon" || alt === "")
          ? [EPS]
          : alt.split(/\s+/).map((s) => (s === "eps" || s === "epsilon") ? EPS : s);
        prods.push({ lhs, rhs: syms });
      }
    }
    if (!prods.length) return { ok: false, error: "No productions found." };
    const start = prods[0].lhs;
    const terminals = new Set();
    for (const p of prods) {
      for (const s of p.rhs) {
        if (s !== EPS && !nonTerminals.has(s)) terminals.add(s);
      }
    }
    return { ok: true, start, prods, nonTerminals: [...nonTerminals], terminals: [...terminals] };
  }

  function analyzeLL1(grammarText) {
    const g = parseGrammar(grammarText);
    if (!g.ok) return g;
    const ntSet = new Set(g.nonTerminals);
    const first = {};
    const follow = {};
    for (const nt of g.nonTerminals) { first[nt] = new Set(); follow[nt] = new Set(); }
    follow[g.start].add("$");

    const firstOfSeq = (seq) => {
      const res = new Set();
      let allNullable = true;
      for (const sym of seq) {
        if (sym === EPS) continue;
        if (!ntSet.has(sym)) { res.add(sym); allNullable = false; break; }
        for (const f of first[sym]) if (f !== EPS) res.add(f);
        if (!first[sym].has(EPS)) { allNullable = false; break; }
      }
      if (allNullable) res.add(EPS);
      return res;
    };

    // Compute FIRST fixed point
    let changed = true, guard = 0;
    while (changed && guard++ < 100) {
      changed = false;
      for (const p of g.prods) {
        const f = firstOfSeq(p.rhs);
        for (const s of f) {
          if (!first[p.lhs].has(s)) { first[p.lhs].add(s); changed = true; }
        }
      }
    }

    // Compute FOLLOW fixed point
    changed = true; guard = 0;
    while (changed && guard++ < 100) {
      changed = false;
      for (const p of g.prods) {
        for (let i = 0; i < p.rhs.length; i++) {
          const B = p.rhs[i];
          if (!ntSet.has(B)) continue;
          const beta = p.rhs.slice(i + 1);
          const fBeta = beta.length ? firstOfSeq(beta) : new Set([EPS]);
          for (const s of fBeta) {
            if (s !== EPS && !follow[B].has(s)) { follow[B].add(s); changed = true; }
          }
          if (fBeta.has(EPS)) {
            for (const s of follow[p.lhs]) {
              if (!follow[B].has(s)) { follow[B].add(s); changed = true; }
            }
          }
        }
      }
    }

    // Build LL(1) parse table
    const cols = [...g.terminals, "$"];
    const table = {};
    const conflicts = [];
    for (const nt of g.nonTerminals) {
      table[nt] = {};
      for (const t of cols) table[nt][t] = [];
    }
    for (const p of g.prods) {
      const f = firstOfSeq(p.rhs);
      for (const t of f) {
        if (t !== EPS) table[p.lhs][t].push(p);
      }
      if (f.has(EPS)) {
        for (const t of follow[p.lhs]) table[p.lhs][t].push(p);
      }
    }
    for (const nt of g.nonTerminals) {
      for (const t of cols) {
        if (table[nt][t].length > 1) {
          conflicts.push({ nt, t, prods: table[nt][t].map((p) => `${p.lhs} → ${p.rhs.join(" ")}`) });
        }
      }
    }

    return {
      ok: true,
      start: g.start,
      nonTerminals: g.nonTerminals,
      terminals: g.terminals,
      cols,
      prods: g.prods,
      first,
      follow,
      table,
      conflicts,
      isLL1: conflicts.length === 0
    };
  }

  function traceLL1Parse(analysis, inputStr) {
    if (!analysis || !analysis.ok) return { ok: false, accepted: false, steps: [], error: "Invalid grammar" };
    const tokens = inputStr.trim() ? inputStr.trim().split(/\s+/) : [];
    tokens.push("$");
    const stack = ["$", analysis.start];
    const ntSet = new Set(analysis.nonTerminals);
    let ip = 0, stepNo = 0;
    const steps = [];
    let accepted = false;
    let error = null;

    while (stepNo++ < 120) {
      const top = stack[stack.length - 1];
      const look = tokens[ip];
      const stackStr = stack.join(" ");
      const remStr = tokens.slice(ip).join(" ");
      if (top === "$" && look === "$") {
        steps.push({ step: stepNo, stack: stackStr, input: remStr, action: "ACCEPT ✓", status: "ok" });
        accepted = true;
        break;
      }
      if (!ntSet.has(top)) {
        if (top === look) {
          steps.push({ step: stepNo, stack: stackStr, input: remStr, action: `match '${look}'`, status: "match" });
          stack.pop();
          ip++;
        } else {
          steps.push({ step: stepNo, stack: stackStr, input: remStr, action: `ERROR: expected '${top}', got '${look}'`, status: "err" });
          error = `Syntax error: expected '${top}', found '${look}'`;
          break;
        }
      } else {
        const cell = (analysis.table[top] && analysis.table[top][look]) || [];
        if (!cell.length) {
          steps.push({ step: stepNo, stack: stackStr, input: remStr, action: `ERROR: M[${top}, ${look}] is empty`, status: "err" });
          error = `No rule for [${top}, ${look}]`;
          break;
        }
        const prod = cell[0]; // deterministic or first rule on conflict
        const rhsText = prod.rhs.join(" ");
        steps.push({
          step: stepNo,
          stack: stackStr,
          input: remStr,
          action: `${prod.lhs} → ${rhsText}${cell.length > 1 ? " (conflict!)" : ""}`,
          status: cell.length > 1 ? "warn" : "expand"
        });
        stack.pop();
        if (!(prod.rhs.length === 1 && prod.rhs[0] === EPS)) {
          for (let k = prod.rhs.length - 1; k >= 0; k--) stack.push(prod.rhs[k]);
        }
      }
    }
    if (!accepted && !error) error = "Step limit reached";
    return { ok: true, accepted, steps, error };
  }

  /* --------------------------------------------------------------------------
     3. 3-ADDRESS CODE (TAC) & OPTIMIZATION PASSES
     -------------------------------------------------------------------------- */
  function generateTAC(source) {
    const rawLines = source.split(/[\r\n;]+/).map((l) => l.trim()).filter((l) => l && !l.startsWith("//"));
    const instrs = [];
    const errors = [];
    let tCount = 1;
    const newTmp = () => `t${tCount++}`;

    function emitAst(node) {
      if (node.kind === "num") return node.raw;
      if (node.kind === "ident") return node.name;
      if (node.kind === "unary") {
        const a = emitAst(node.arg);
        const t = newTmp();
        instrs.push({ dest: t, op: "unary:" + node.op, a, b: null, kind: "unary" });
        return t;
      }
      if (node.kind === "call") {
        const args = node.args.map(emitAst);
        const t = newTmp();
        instrs.push({ dest: t, op: "call", fn: node.name, args, kind: "call" });
        return t;
      }
      if (node.kind === "binop") {
        if (node.op === "=") {
          const r = emitAst(node.right);
          instrs.push({ dest: node.left.name, op: "copy", a: r, b: null, kind: "copy" });
          return node.left.name;
        }
        const l = emitAst(node.left);
        const r = emitAst(node.right);
        const t = newTmp();
        instrs.push({ dest: t, op: node.op, a: l, b: r, kind: "binop" });
        return t;
      }
      return "";
    }

    for (const line of rawLines) {
      const retMatch = line.match(/^return\s+(.+)$/);
      if (retMatch) {
        const parsed = parseExpression(retMatch[1]);
        if (!parsed.ok) { errors.push(`${line} → ${parsed.error.message}`); continue; }
        const val = emitAst(parsed.ast);
        instrs.push({ dest: null, op: "return", a: val, b: null, kind: "return" });
        continue;
      }
      const cleanLine = line.replace(/^(let|const|var|int|float)\s+/, "");
      const parsed = parseExpression(cleanLine);
      if (!parsed.ok) { errors.push(`${line} → ${parsed.error.message}`); continue; }
      const res = emitAst(parsed.ast);
      if (parsed.ast.kind !== "binop" || parsed.ast.op !== "=") {
        if (rawLines.length === 1) {
          instrs.push({ dest: "result", op: "copy", a: res, b: null, kind: "copy" });
        }
      }
    }

    return { ok: errors.length === 0, instrs, errors };
  }

  function formatTacInstr(ins) {
    if (ins.kind === "return") return `return ${ins.a}`;
    if (ins.kind === "copy") return `${ins.dest} = ${ins.a}`;
    if (ins.kind === "unary") return `${ins.dest} = ${ins.op.slice(6)}${ins.a}`;
    if (ins.kind === "call") return `${ins.dest} = call ${ins.fn}(${ins.args.join(", ")})`;
    return `${ins.dest} = ${ins.a} ${ins.op} ${ins.b}`;
  }

  function isConstNum(s) {
    return typeof s === "string" && /^-?\d+(?:\.\d+)?$/.test(s);
  }

  function foldBinop(op, a, b) {
    const x = Number(a), y = Number(b);
    switch (op) {
      case "+": return String(Number((x + y).toPrecision(12)));
      case "-": return String(Number((x - y).toPrecision(12)));
      case "*": return String(Number((x * y).toPrecision(12)));
      case "/": return y === 0 ? null : String(Number((x / y).toPrecision(12)));
      case "%": return y === 0 ? null : String(x % y);
      case "^": return String(Math.pow(x, y));
      case "<": return x < y ? "1" : "0";
      case "<=": return x <= y ? "1" : "0";
      case ">": return x > y ? "1" : "0";
      case ">=": return x >= y ? "1" : "0";
      case "==": return x === y ? "1" : "0";
      case "!=": return x !== y ? "1" : "0";
      default: return null;
    }
  }

  function optimizeTAC(initialInstrs, opts = {}) {
    const useFold = !!opts.fold;
    const useProp = !!opts.prop;
    const useAlg = !!opts.algebra;
    const useCSE = !!opts.cse;
    const useDCE = !!opts.dce;

    let curr = initialInstrs.map((i) => ({ ...i, args: i.args ? [...i.args] : undefined, note: "" }));
    const log = [];

    for (let iter = 0; iter < 5; iter++) {
      let changed = false;

      // Constant & Copy Propagation
      if (useProp) {
        const vals = new Map(); // var -> constant or safe copy source
        const invalidateDeps = (name) => {
          vals.delete(name);
          for (const [k, v] of [...vals.entries()]) {
            if (v === name) vals.delete(k);
          }
        };
        curr = curr.map((ins) => {
          const next = { ...ins, args: ins.args ? [...ins.args] : undefined };
          const rep = (v) => (v && vals.has(v)) ? vals.get(v) : v;
          const tagNote = (oldVal, newVal) => {
            if (!next.note) next.note = isConstNum(newVal) ? "const-prop" : "copy-prop";
          };
          if (next.kind === "copy" || next.kind === "unary" || next.kind === "return") {
            const na = rep(next.a);
            if (na !== next.a) { tagNote(next.a, na); next.a = na; changed = true; }
          } else if (next.kind === "binop") {
            const na = rep(next.a), nb = rep(next.b);
            if (na !== next.a) { tagNote(next.a, na); next.a = na; changed = true; }
            if (nb !== next.b) { tagNote(next.b, nb); next.b = nb; changed = true; }
          } else if (next.kind === "call") {
            next.args = next.args.map((arg) => {
              const na = rep(arg);
              if (na !== arg) { tagNote(arg, na); changed = true; }
              return na;
            });
          }
          if (next.dest) {
            invalidateDeps(next.dest);
            if (next.kind === "copy" && next.a !== next.dest && (isConstNum(next.a) || /^[A-Za-z_]\w*$/.test(next.a))) {
              vals.set(next.dest, next.a);
            }
          }
          return next;
        });
      }

      // Constant Folding
      if (useFold) {
        curr = curr.map((ins) => {
          if (ins.kind === "binop" && isConstNum(ins.a) && isConstNum(ins.b)) {
            const val = foldBinop(ins.op, ins.a, ins.b);
            if (val !== null) {
              changed = true;
              log.push(`[Fold] ${formatTacInstr(ins)}  ⇒  ${ins.dest} = ${val}`);
              return { dest: ins.dest, op: "copy", a: val, b: null, kind: "copy", note: "const-fold" };
            }
          }
          if (ins.kind === "unary" && isConstNum(ins.a)) {
            const uop = ins.op.slice(6);
            const v = Number(ins.a);
            const res = uop === "-" ? String(-v) : uop === "+" ? String(v) : (v ? "0" : "1");
            changed = true;
            log.push(`[Fold] ${formatTacInstr(ins)}  ⇒  ${ins.dest} = ${res}`);
            return { dest: ins.dest, op: "copy", a: res, b: null, kind: "copy", note: "const-fold" };
          }
          return ins;
        });
      }

      // Algebraic Identities
      if (useAlg) {
        curr = curr.map((ins) => {
          if (ins.kind !== "binop") return ins;
          const { dest, op, a, b } = ins;
          let repl = null, rule = "";
          if (op === "+" && b === "0") { repl = a; rule = "x + 0 = x"; }
          else if (op === "+" && a === "0") { repl = b; rule = "0 + x = x"; }
          else if (op === "-" && b === "0") { repl = a; rule = "x - 0 = x"; }
          else if (op === "-" && a === b) { repl = "0"; rule = "x - x = 0"; }
          else if (op === "*" && b === "1") { repl = a; rule = "x * 1 = x"; }
          else if (op === "*" && a === "1") { repl = b; rule = "1 * x = x"; }
          else if (op === "*" && (a === "0" || b === "0")) { repl = "0"; rule = "x * 0 = 0"; }
          else if (op === "/" && b === "1") { repl = a; rule = "x / 1 = x"; }
          else if (op === "^" && b === "1") { repl = a; rule = "x ^ 1 = x"; }
          else if (op === "^" && b === "0") { repl = "1"; rule = "x ^ 0 = 1"; }
          if (repl !== null) {
            changed = true;
            log.push(`[Algebra] ${formatTacInstr(ins)}  ⇒  ${dest} = ${repl} (${rule})`);
            return { dest, op: "copy", a: repl, b: null, kind: "copy", note: `alg: ${rule}` };
          }
          return ins;
        });
      }

      // Common Subexpression Elimination (CSE)
      if (useCSE) {
        const exprMap = new Map(); // key -> temp/var holding it
        const comm = new Set(["+", "*", "==", "!="]);
        const keyOf = (op, a, b) => comm.has(op) && a > b ? `${op}|${b}|${a}` : `${op}|${a}|${b}`;
        curr = curr.map((ins) => {
          let next = ins;
          if (ins.kind === "binop") {
            const k = keyOf(ins.op, ins.a, ins.b);
            if (exprMap.has(k)) {
              const prev = exprMap.get(k);
              changed = true;
              log.push(`[CSE] ${formatTacInstr(ins)}  ⇒  ${ins.dest} = ${prev}`);
              next = { dest: ins.dest, op: "copy", a: prev, b: null, kind: "copy", note: `cse → ${prev}` };
            }
          }
          // Invalidate expressions depending on overwritten dest
          if (next.dest) {
            for (const [k, v] of [...exprMap.entries()]) {
              const parts = k.split("|");
              if (v === next.dest || parts[1] === next.dest || parts[2] === next.dest) {
                exprMap.delete(k);
              }
            }
            if (next.kind === "binop") {
              exprMap.set(keyOf(next.op, next.a, next.b), next.dest);
            }
          }
          return next;
        });
      }

      // Dead Code Elimination (DCE)
      if (useDCE) {
        const hasReturn = curr.some((i) => i.kind === "return");
        const live = new Set();
        if (!hasReturn && curr.length) {
          // Keep final defined variable live if no explicit return
          for (let k = curr.length - 1; k >= 0; k--) {
            if (curr[k].dest && !/^t\d+$/.test(curr[k].dest)) { live.add(curr[k].dest); break; }
            if (curr[k].dest) { live.add(curr[k].dest); break; }
          }
        }
        const keep = new Array(curr.length).fill(false);
        for (let k = curr.length - 1; k >= 0; k--) {
          const ins = curr[k];
          if (ins.kind === "return") {
            keep[k] = true;
            if (ins.a && !isConstNum(ins.a)) live.add(ins.a);
          } else if (ins.kind === "call") {
            keep[k] = true;
            if (ins.dest) live.delete(ins.dest);
            ins.args.forEach((arg) => { if (!isConstNum(arg)) live.add(arg); });
          } else if (ins.dest && live.has(ins.dest)) {
            keep[k] = true;
            live.delete(ins.dest);
            if (ins.a && !isConstNum(ins.a)) live.add(ins.a);
            if (ins.b && !isConstNum(ins.b)) live.add(ins.b);
          }
        }
        const nextCurr = [];
        for (let k = 0; k < curr.length; k++) {
          if (keep[k]) nextCurr.push(curr[k]);
          else {
            changed = true;
            log.push(`[DCE] Eliminated dead: ${formatTacInstr(curr[k])}`);
          }
        }
        curr = nextCurr;
      }

      if (!changed) break;
    }

    const beforeLines = initialInstrs.map(formatTacInstr);
    const afterLines = curr.map(formatTacInstr);
    const diff = computeLineDiff(beforeLines, afterLines);
    return {
      before: initialInstrs,
      after: curr,
      beforeLines,
      afterLines,
      diff,
      log,
      reduction: beforeLines.length - afterLines.length
    };
  }

  function computeLineDiff(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const out = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) { out.push({ kind: "ctx", text: a[i] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ kind: "del", text: a[i++] }); }
      else { out.push({ kind: "add", text: b[j++] }); }
    }
    while (i < m) out.push({ kind: "del", text: a[i++] });
    while (j < n) out.push({ kind: "add", text: b[j++] });
    return out;
  }

  /* --------------------------------------------------------------------------
     4. CFG BUILDER, LIVENESS ANALYSIS & GRAPH-COLORING REGISTER ALLOCATION
     -------------------------------------------------------------------------- */
  const CFG_PRESETS = {
    loop: [
      "a = 0",
      "b = 1",
      "L1:",
      "c = a + b",
      "d = c * 2",
      "a = b",
      "b = d",
      "if a < 10 goto L1",
      "return b"
    ].join("\n"),
    diamond: [
      "x = input",
      "y = x + 1",
      "if x < 5 goto L_else",
      "z = y * 2",
      "goto L_end",
      "L_else:",
      "z = y + 10",
      "L_end:",
      "w = z + x",
      "return w"
    ].join("\n"),
    spill: [
      "a = 1",
      "b = 2",
      "c = 3",
      "d = 4",
      "e = a + b",
      "f = c + d",
      "g = e + a",
      "h = f + b",
      "i = g + c",
      "j = h + d",
      "res = i + j",
      "return res"
    ].join("\n")
  };

  function extractVars(expr) {
    if (!expr) return [];
    const ms = expr.match(/\b[A-Za-z_]\w*\b/g) || [];
    const skip = new Set(["if", "goto", "return", "call", "and", "or"]);
    return ms.filter((v) => !skip.has(v));
  }

  function parseCfgStmt(raw) {
    const line = raw.replace(/\/\/.*$/, "").trim();
    if (!line) return null;
    const lblOnly = line.match(/^([A-Za-z_]\w*):$/);
    if (lblOnly) return { kind: "label", label: lblOnly[1], raw: line, def: [], use: [] };

    let label = null, rest = line;
    const lblPref = line.match(/^([A-Za-z_]\w*):\s*(.+)$/);
    if (lblPref) { label = lblPref[1]; rest = lblPref[2]; }

    const ifGoto = rest.match(/^if\s+(.+?)\s+goto\s+([A-Za-z_]\w*)$/i);
    if (ifGoto) {
      return { kind: "branch", label, cond: ifGoto[1], target: ifGoto[2], raw: rest, def: [], use: extractVars(ifGoto[1]) };
    }
    const gotoM = rest.match(/^goto\s+([A-Za-z_]\w*)$/i);
    if (gotoM) {
      return { kind: "goto", label, target: gotoM[1], raw: rest, def: [], use: [] };
    }
    const retM = rest.match(/^return(?:\s+(.+))?$/i);
    if (retM) {
      return { kind: "return", label, raw: rest, def: [], use: extractVars(retM[1] || "") };
    }
    const asgnM = rest.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
    if (asgnM) {
      const rhs = asgnM[2].trim();
      const isCopy = /^[A-Za-z_]\w*$/.test(rhs);
      return { kind: "assign", label, dest: asgnM[1], rhs, isCopy, raw: rest, def: [asgnM[1]], use: extractVars(rhs) };
    }
    return { kind: "other", label, raw: rest, def: [], use: extractVars(rest) };
  }

  function analyzeCFG(code, kRegs = 3) {
    const stmts = code.split(/\r?\n/).map(parseCfgStmt).filter(Boolean);
    if (!stmts.length) return { ok: false, error: "No statements found." };

    // Map labels -> statement index (label-only points to next real stmt)
    const clean = [];
    const pendingLabels = [];
    const labelToIdx = new Map();
    for (const s of stmts) {
      if (s.kind === "label") { pendingLabels.push(s.label); continue; }
      if (s.label) pendingLabels.push(s.label);
      const idx = clean.length;
      while (pendingLabels.length) labelToIdx.set(pendingLabels.pop(), idx);
      clean.push({ ...s, labels: [] });
    }
    for (const [lbl, idx] of labelToIdx.entries()) {
      if (clean[idx]) clean[idx].labels.push(lbl);
    }
    if (!clean.length) return { ok: false, error: "Only labels found; add instructions." };

    // Identify leaders
    const leaders = new Set([0]);
    for (let i = 0; i < clean.length; i++) {
      const s = clean[i];
      if (s.kind === "branch" || s.kind === "goto") {
        if (labelToIdx.has(s.target)) leaders.add(labelToIdx.get(s.target));
        if (i + 1 < clean.length) leaders.add(i + 1);
      } else if (s.kind === "return" && i + 1 < clean.length) {
        leaders.add(i + 1);
      }
    }

    const sortedLeaders = [...leaders].sort((a, b) => a - b);
    const stmtToBlock = new Map();
    const blocks = sortedLeaders.map((start, bi) => {
      const end = bi + 1 < sortedLeaders.length ? sortedLeaders[bi + 1] : clean.length;
      const bStmts = clean.slice(start, end);
      for (let k = start; k < end; k++) stmtToBlock.set(k, bi);
      const firstLbl = bStmts[0].labels[0];
      return {
        id: `B${bi}`,
        index: bi,
        label: firstLbl || "",
        stmts: bStmts,
        succ: [],
        pred: [],
        use: new Set(),
        def: new Set(),
        in: new Set(),
        out: new Set()
      };
    });

    // Connect CFG edges
    blocks.forEach((blk, bi) => {
      const last = blk.stmts[blk.stmts.length - 1];
      const addEdge = (toIdx) => {
        if (toIdx == null || toIdx < 0 || toIdx >= blocks.length) return;
        if (!blk.succ.includes(toIdx)) blk.succ.push(toIdx);
        if (!blocks[toIdx].pred.includes(bi)) blocks[toIdx].pred.push(bi);
      };
      if (last.kind === "goto") {
        if (labelToIdx.has(last.target)) addEdge(stmtToBlock.get(labelToIdx.get(last.target)));
      } else if (last.kind === "branch") {
        if (labelToIdx.has(last.target)) addEdge(stmtToBlock.get(labelToIdx.get(last.target)));
        if (bi + 1 < blocks.length) addEdge(bi + 1);
      } else if (last.kind !== "return") {
        if (bi + 1 < blocks.length) addEdge(bi + 1);
      }
    });

    // Compute per-block USE and DEF
    blocks.forEach((blk) => {
      for (const s of blk.stmts) {
        for (const u of s.use) {
          if (!blk.def.has(u)) blk.use.add(u);
        }
        for (const d of s.def) {
          blk.def.add(d);
        }
      }
    });

    // Iterative backward liveness analysis
    let iterations = 0, changed = true;
    while (changed && iterations++ < 60) {
      changed = false;
      for (let bi = blocks.length - 1; bi >= 0; bi--) {
        const blk = blocks[bi];
        const newOut = new Set();
        for (const si of blk.succ) {
          for (const v of blocks[si].in) newOut.add(v);
        }
        const newIn = new Set(blk.use);
        for (const v of newOut) {
          if (!blk.def.has(v)) newIn.add(v);
        }
        const eq = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
        if (!eq(newOut, blk.out) || !eq(newIn, blk.in)) {
          blk.out = newOut;
          blk.in = newIn;
          changed = true;
        }
      }
    }

    // Build Interference Graph from statement-level backward liveness
    const vars = new Set();
    blocks.forEach((b) => {
      b.stmts.forEach((s) => {
        s.def.forEach((v) => vars.add(v));
        s.use.forEach((v) => vars.add(v));
      });
    });
    const adj = {};
    for (const v of vars) adj[v] = new Set();

    blocks.forEach((blk) => {
      let live = new Set(blk.out);
      for (let k = blk.stmts.length - 1; k >= 0; k--) {
        const s = blk.stmts[k];
        for (const d of s.def) {
          for (const lv of live) {
            if (lv === d) continue;
            if (s.isCopy && lv === s.rhs) continue; // coalesce-friendly: copy src doesn't interfere
            adj[d].add(lv);
            adj[lv].add(d);
          }
        }
        s.def.forEach((d) => live.delete(d));
        s.use.forEach((u) => live.add(u));
      }
    });

    // Graph-Coloring Register Allocation (Kempe simplify + select)
    const K = Math.max(2, Math.min(8, parseInt(kRegs, 10) || 3));
    const remaining = new Set(vars);
    const stack = [];
    while (remaining.size > 0) {
      let chosen = null, optimistic = false;
      for (const v of remaining) {
        const deg = [...adj[v]].filter((u) => remaining.has(u)).length;
        if (deg < K) { chosen = v; break; }
      }
      if (!chosen) {
        // Optimistic spill candidate: highest degree
        let maxDeg = -1;
        for (const v of remaining) {
          const deg = [...adj[v]].filter((u) => remaining.has(u)).length;
          if (deg > maxDeg) { maxDeg = deg; chosen = v; }
        }
        optimistic = true;
      }
      remaining.delete(chosen);
      stack.push({ v: chosen, optimistic });
    }

    const assignment = {}; // var -> color index (0..K-1) or -1 (SPILL)
    const spills = [];
    const selectOrder = [];
    while (stack.length > 0) {
      const { v, optimistic } = stack.pop();
      const usedColors = new Set();
      for (const u of adj[v]) {
        if (assignment[u] !== undefined && assignment[u] >= 0) usedColors.add(assignment[u]);
      }
      let color = -1;
      for (let c = 0; c < K; c++) {
        if (!usedColors.has(c)) { color = c; break; }
      }
      assignment[v] = color;
      if (color === -1) spills.push(v);
      selectOrder.push({ v, reg: color >= 0 ? `R${color}` : "SPILL", optimistic });
    }

    const edges = [];
    const seen = new Set();
    for (const v of vars) {
      for (const u of adj[v]) {
        const key = v < u ? `${v}--${u}` : `${u}--${v}`;
        if (!seen.has(key)) { seen.add(key); edges.push([v, u]); }
      }
    }

    return {
      ok: true,
      blocks,
      iterations,
      K,
      vars: [...vars],
      edges,
      adj,
      assignment,
      spills,
      selectOrder
    };
  }

  /* --------------------------------------------------------------------------
     5. DFA SIMULATOR & NFA -> DFA SUBSET CONSTRUCTION
     -------------------------------------------------------------------------- */
  const DFA_PRESETS = {
    end01: {
      name: "Ends in '01'",
      desc: "Accepts all binary strings whose last two symbols are 01.",
      start: "q0",
      accept: ["q2"],
      alphabet: ["0", "1"],
      defaultInput: "11001",
      trans: {
        q0: { "0": "q1", "1": "q0" },
        q1: { "0": "q1", "1": "q2" },
        q2: { "0": "q1", "1": "q0" }
      },
      pos: { q0: [95, 115], q1: [240, 115], q2: [385, 115] }
    },
    even1: {
      name: "Even number of '1's",
      desc: "Parity automaton: accepts strings containing 0, 2, 4, ... ones.",
      start: "EVEN",
      accept: ["EVEN"],
      alphabet: ["0", "1"],
      defaultInput: "101101",
      trans: {
        EVEN: { "0": "EVEN", "1": "ODD" },
        ODD: { "0": "ODD", "1": "EVEN" }
      },
      pos: { EVEN: [145, 115], ODD: [340, 115] }
    },
    mod3: {
      name: "Binary divisible by 3",
      desc: "Tracks value modulo 3 as bits stream in MSB-first.",
      start: "R0",
      accept: ["R0"],
      alphabet: ["0", "1"],
      defaultInput: "110",
      trans: {
        R0: { "0": "R0", "1": "R1" },
        R1: { "0": "R2", "1": "R0" },
        R2: { "0": "R1", "1": "R2" }
      },
      pos: { R0: [95, 115], R1: [240, 115], R2: [385, 115] }
    },
    s1e0: {
      name: "Starts with '1', ends with '0'",
      desc: "Rejects anything starting with 0; accepts if first bit is 1 and last bit is 0.",
      start: "q0",
      accept: ["q2"],
      alphabet: ["0", "1"],
      defaultInput: "10110",
      trans: {
        q0: { "0": "dead", "1": "q1" },
        q1: { "0": "q2", "1": "q1" },
        q2: { "0": "q2", "1": "q1" },
        dead: { "0": "dead", "1": "dead" }
      },
      pos: { q0: [85, 80], q1: [235, 68], q2: [390, 68], dead: [235, 178] }
    },
    no11: {
      name: "No consecutive '11'",
      desc: "Accepts all binary strings that never contain '11' as a substring.",
      start: "q0",
      accept: ["q0", "q1"],
      alphabet: ["0", "1"],
      defaultInput: "1010010",
      trans: {
        q0: { "0": "q0", "1": "q1" },
        q1: { "0": "q0", "1": "dead" },
        dead: { "0": "dead", "1": "dead" }
      },
      pos: { q0: [95, 115], q1: [240, 115], dead: [385, 115] }
    }
  };

  function runDfaSimulation(presetKey, rawInput) {
    const dfa = DFA_PRESETS[presetKey] || DFA_PRESETS.end01;
    const input = (rawInput || "").replace(/[^01]/g, "");
    let state = dfa.start;
    const steps = [{ step: 0, index: -1, char: null, from: null, to: state, remaining: input }];
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      const next = dfa.trans[state][ch];
      steps.push({ step: i + 1, index: i, char: ch, from: state, to: next, remaining: input.slice(i + 1) });
      state = next;
    }
    const accepted = dfa.accept.includes(state);
    return { dfa, input, steps, finalState: state, accepted };
  }

  const NFA_PRESETS = {
    end01: {
      name: "Ends in '01' (classic NFA)",
      alphabet: ["0", "1"],
      start: "q0",
      accept: ["q2"],
      trans: {
        q0: { "0": ["q0", "q1"], "1": ["q0"] },
        q1: { "0": [], "1": ["q2"] },
        q2: { "0": [], "1": [] }
      }
    },
    second1: {
      name: "2nd-to-last symbol is '1'",
      alphabet: ["0", "1"],
      start: "q0",
      accept: ["q2"],
      trans: {
        q0: { "0": ["q0"], "1": ["q0", "q1"] },
        q1: { "0": ["q2"], "1": ["q2"] },
        q2: { "0": [], "1": [] }
      }
    }
  };

  function subsetConstruction(nfaKey) {
    const nfa = NFA_PRESETS[nfaKey] || NFA_PRESETS.end01;
    const fmt = (set) => set.length ? `{${set.join(",")}}` : "∅";
    const keyOf = (arr) => [...new Set(arr)].sort().join(",");
    const startSet = [nfa.start];
    const startKey = keyOf(startSet);
    const queue = [startSet];
    const visited = new Map(); // key -> { id, set, accept, trans }
    let idx = 0;
    const steps = [];

    visited.set(startKey, { id: `D${idx++}`, set: startSet, label: fmt(startSet), accept: startSet.some((s) => nfa.accept.includes(s)), trans: {} });

    while (queue.length > 0 && idx < 20) {
      const curSet = queue.shift();
      const curKey = keyOf(curSet);
      const curNode = visited.get(curKey);
      for (const sym of nfa.alphabet) {
        const move = new Set();
        for (const s of curSet) {
          const targets = (nfa.trans[s] && nfa.trans[s][sym]) || [];
          targets.forEach((t) => move.add(t));
        }
        const sorted = [...move].sort();
        const nxtKey = keyOf(sorted);
        if (!visited.has(nxtKey)) {
          visited.set(nxtKey, {
            id: `D${idx++}`,
            set: sorted,
            label: fmt(sorted),
            accept: sorted.some((s) => nfa.accept.includes(s)),
            trans: {}
          });
          queue.push(sorted);
        }
        const tgtNode = visited.get(nxtKey);
        curNode.trans[sym] = tgtNode.id;
        steps.push(`δ(${curNode.id} ${curNode.label}, '${sym}') = ${tgtNode.label} → ${tgtNode.id}${tgtNode.accept ? " [ACCEPT]" : ""}`);
      }
    }

    return { nfa, states: [...visited.values()], steps };
  }

  /* --------------------------------------------------------------------------
     6. PUSHDOWN AUTOMATON (PDA) LAB
     -------------------------------------------------------------------------- */
  const PDA_PRESETS = {
    anbn: {
      name: "aⁿ bⁿ (n ≥ 1)",
      desc: "Push A on each 'a', switch state on first 'b', pop A on each 'b', accept on empty stack (Z₀).",
      defaultInput: "aaabbb",
      alphabetHint: "Use 'a' and 'b' (e.g., aaabbb, aabb, aab)"
    },
    parens: {
      name: "Balanced Parentheses () / []",
      desc: "Push opening brackets onto the stack; pop matching opener on closing bracket.",
      defaultInput: "(()[()])",
      alphabetHint: "Use (), [] (e.g., (()()), ([)] , (()))"
    },
    pal: {
      name: "Center-marked Palindrome w c wᴿ",
      desc: "Push w ∈ {a,b}* until marker 'c', switch to POP mode, match symbols in reverse order.",
      defaultInput: "abbc bba".replace(/\s+/g, ""),
      alphabetHint: "Use a, b, and single center 'c' (e.g., abacaba, abcba)"
    }
  };

  function runPdaSimulation(presetKey, rawInput) {
    const input = (rawInput || "").replace(/\s+/g, "");
    const steps = [];
    let state = "q0";
    let stack = ["Z0"];
    let accepted = false;
    let reason = "";

    const snap = (idx, ch, rule, status = "ok") => {
      steps.push({
        step: steps.length,
        index: idx,
        char: ch,
        remaining: idx < 0 ? input : input.slice(idx + 1),
        state,
        stack: [...stack],
        rule,
        status
      });
    };

    if (presetKey === "anbn") {
      snap(-1, "start", "Initial configuration (push Z₀)", "info");
      if (!input.length) {
        reason = "Rejected: empty string (this PDA requires n ≥ 1)";
        snap(0, "ε", "No transition for empty input in aⁿbⁿ (n≥1)", "err");
        return { accepted: false, reason, steps, input };
      }
      let rejected = false;
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        const top = stack[stack.length - 1];
        if (state === "q0" && ch === "a") {
          stack.push("A");
          snap(i, ch, `δ(q0, a, ${top}) → (q0, ${top}A) [PUSH A]`);
        } else if (state === "q0" && ch === "b" && top === "A") {
          state = "q1";
          stack.pop();
          snap(i, ch, "δ(q0, b, A) → (q1, ε) [POP A, switch to q1]");
        } else if (state === "q1" && ch === "b" && top === "A") {
          stack.pop();
          snap(i, ch, "δ(q1, b, A) → (q1, ε) [POP A]");
        } else {
          rejected = true;
          reason = `Rejected at index ${i} ('${ch}'): no transition from (${state}, '${ch}', ${top})`;
          snap(i, ch, `NO TRANSITION from (${state}, '${ch}', ${top}) → REJECT`, "err");
          break;
        }
      }
      if (!rejected) {
        if (state === "q1" && stack.length === 1 && stack[0] === "Z0") {
          state = "q_acc";
          accepted = true;
          reason = `Accepted! Equal a's and b's (${input.length / 2} each).`;
          snap(input.length, "ε", "δ(q1, ε, Z0) → (q_acc, Z0) [ACCEPT]", "ok");
        } else {
          reason = stack.length > 1 ? "Rejected: unmatched 'a' symbols remain on stack." : "Rejected: ended in non-accepting state.";
          snap(input.length, "ε", `End of input in ${state} with stack [${stack.join(",")}] → REJECT`, "err");
        }
      }
    } else if (presetKey === "parens") {
      const pairs = { ")": "(", "]": "[" };
      snap(-1, "start", "Initial configuration (push Z₀)", "info");
      let rejected = false;
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        const top = stack[stack.length - 1];
        if (ch === "(" || ch === "[") {
          stack.push(ch);
          snap(i, ch, `δ(q0, '${ch}', ${top}) → (q0, ${top}${ch}) [PUSH '${ch}']`);
        } else if (ch === ")" || ch === "]") {
          if (top === pairs[ch]) {
            stack.pop();
            snap(i, ch, `δ(q0, '${ch}', '${top}') → (q0, ε) [MATCH & POP]`);
          } else {
            rejected = true;
            reason = `Rejected at index ${i}: '${ch}' does not match stack top '${top}'.`;
            snap(i, ch, `MISMATCH '${ch}' vs stack top '${top}' → REJECT`, "err");
            break;
          }
        } else {
          rejected = true;
          reason = `Invalid symbol '${ch}'. Use only (), [].`;
          snap(i, ch, `INVALID SYMBOL '${ch}' → REJECT`, "err");
          break;
        }
      }
      if (!rejected) {
        if (stack.length === 1 && stack[0] === "Z0") {
          state = "q_acc";
          accepted = true;
          reason = "Accepted! All brackets are properly balanced and nested.";
          snap(input.length, "ε", "δ(q0, ε, Z0) → (q_acc, Z0) [ACCEPT]", "ok");
        } else {
          reason = `Rejected: unclosed bracket(s) left on stack: ${stack.slice(1).join(" ")}`;
          snap(input.length, "ε", `Stack non-empty [${stack.join(",")}] → REJECT`, "err");
        }
      }
    } else if (presetKey === "pal") {
      snap(-1, "start", "Initial configuration (push Z₀, state q_push)", "info");
      state = "q_push";
      let rejected = false;
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        const top = stack[stack.length - 1];
        if (state === "q_push" && (ch === "a" || ch === "b")) {
          stack.push(ch);
          snap(i, ch, `δ(q_push, ${ch}, ${top}) → (q_push, ${top}${ch}) [PUSH]`);
        } else if (state === "q_push" && ch === "c") {
          state = "q_pop";
          snap(i, ch, "δ(q_push, c, top) → (q_pop, top) [CENTER MARKER]");
        } else if (state === "q_pop" && (ch === "a" || ch === "b")) {
          if (top === ch) {
            stack.pop();
            snap(i, ch, `δ(q_pop, ${ch}, ${top}) → (q_pop, ε) [MATCH & POP]`);
          } else {
            rejected = true;
            reason = `Rejected at index ${i}: expected '${top}' from stack, got '${ch}'.`;
            snap(i, ch, `MISMATCH '${ch}' vs '${top}' → REJECT`, "err");
            break;
          }
        } else {
          rejected = true;
          reason = `Rejected at index ${i}: unexpected '${ch}' in state ${state}.`;
          snap(i, ch, `NO TRANSITION (${state}, '${ch}', ${top}) → REJECT`, "err");
          break;
        }
      }
      if (!rejected) {
        if (state === "q_pop" && stack.length === 1 && stack[0] === "Z0") {
          state = "q_acc";
          accepted = true;
          reason = "Accepted! Input is of the form w c wᴿ.";
          snap(input.length, "ε", "δ(q_pop, ε, Z0) → (q_acc, Z0) [ACCEPT]", "ok");
        } else {
          reason = state === "q_push" ? "Rejected: missing center marker 'c'." : "Rejected: remaining symbols on stack do not match.";
          snap(input.length, "ε", `End in ${state}, stack [${stack.join(",")}] → REJECT`, "err");
        }
      }
    }

    return { accepted, reason, steps, input };
  }

  /* --------------------------------------------------------------------------
     7. TURING MACHINE STUDIO (4 Real Programs)
     -------------------------------------------------------------------------- */
  const TM_BLANK = "_";

  const TM_PROGRAMS = {
    inc: {
      name: "Binary Increment (+1)",
      desc: "Walks right to the end of the binary number, then adds 1 propagating carries left.",
      defaultInput: "1011",
      startState: "SCAN",
      acceptStates: ["HALT"],
      rejectStates: [],
      rules: [
        { state: "SCAN", read: "0", write: "0", move: "R", next: "SCAN" },
        { state: "SCAN", read: "1", write: "1", move: "R", next: "SCAN" },
        { state: "SCAN", read: "_", write: "_", move: "L", next: "ADD" },
        { state: "ADD",  read: "0", write: "1", move: "S", next: "HALT" },
        { state: "ADD",  read: "1", write: "0", move: "L", next: "ADD" },
        { state: "ADD",  read: "_", write: "1", move: "S", next: "HALT" }
      ]
    },
    uadd: {
      name: "Unary Addition (1ᵃ + 1ᵇ)",
      desc: "Replaces '+' with '1', moves to the rightmost '1', and erases one '1' so total is 1^(a+b).",
      defaultInput: "111+11",
      startState: "FIND_PLUS",
      acceptStates: ["HALT"],
      rejectStates: [],
      rules: [
        { state: "FIND_PLUS", read: "1", write: "1", move: "R", next: "FIND_PLUS" },
        { state: "FIND_PLUS", read: "+", write: "1", move: "R", next: "SEEK_END" },
        { state: "SEEK_END",  read: "1", write: "1", move: "R", next: "SEEK_END" },
        { state: "SEEK_END",  read: "_", write: "_", move: "L", next: "ERASE_ONE" },
        { state: "ERASE_ONE", read: "1", write: "_", move: "S", next: "HALT" }
      ]
    },
    "0n1n": {
      name: "0ⁿ 1ⁿ Recognizer",
      desc: "Matches each leftmost '0' (marks X) with a rightmost unmarked '1' (marks Y) until all matched.",
      defaultInput: "000111",
      startState: "Q0",
      acceptStates: ["ACCEPT"],
      rejectStates: ["REJECT"],
      rules: [
        { state: "Q0", read: "0", write: "X", move: "R", next: "Q1" },
        { state: "Q0", read: "Y", write: "Y", move: "R", next: "Q3" },
        { state: "Q0", read: "_", write: "_", move: "S", next: "ACCEPT" },
        { state: "Q1", read: "0", write: "0", move: "R", next: "Q1" },
        { state: "Q1", read: "Y", write: "Y", move: "R", next: "Q1" },
        { state: "Q1", read: "1", write: "Y", move: "L", next: "Q2" },
        { state: "Q2", read: "0", write: "0", move: "L", next: "Q2" },
        { state: "Q2", read: "Y", write: "Y", move: "L", next: "Q2" },
        { state: "Q2", read: "X", write: "X", move: "R", next: "Q0" },
        { state: "Q3", read: "Y", write: "Y", move: "R", next: "Q3" },
        { state: "Q3", read: "_", write: "_", move: "S", next: "ACCEPT" }
      ]
    },
    pal: {
      name: "Binary Palindrome Checker",
      desc: "Erases the leftmost bit, carries it in finite state to the right end, checks match, and repeats.",
      defaultInput: "1001001",
      startState: "START",
      acceptStates: ["ACCEPT"],
      rejectStates: ["REJECT"],
      rules: [
        { state: "START",   read: "_", write: "_", move: "S", next: "ACCEPT" },
        { state: "START",   read: "0", write: "_", move: "R", next: "SEEK_R0" },
        { state: "START",   read: "1", write: "_", move: "R", next: "SEEK_R1" },
        { state: "SEEK_R0", read: "0", write: "0", move: "R", next: "SEEK_R0" },
        { state: "SEEK_R0", read: "1", write: "1", move: "R", next: "SEEK_R0" },
        { state: "SEEK_R0", read: "_", write: "_", move: "L", next: "MATCH0" },
        { state: "SEEK_R1", read: "0", write: "0", move: "R", next: "SEEK_R1" },
        { state: "SEEK_R1", read: "1", write: "1", move: "R", next: "SEEK_R1" },
        { state: "SEEK_R1", read: "_", write: "_", move: "L", next: "MATCH1" },
        { state: "MATCH0",  read: "0", write: "_", move: "L", next: "RETURN" },
        { state: "MATCH0",  read: "_", write: "_", move: "S", next: "ACCEPT" },
        { state: "MATCH1",  read: "1", write: "_", move: "L", next: "RETURN" },
        { state: "MATCH1",  read: "_", write: "_", move: "S", next: "ACCEPT" },
        { state: "RETURN",  read: "0", write: "0", move: "L", next: "RETURN" },
        { state: "RETURN",  read: "1", write: "1", move: "L", next: "RETURN" },
        { state: "RETURN",  read: "_", write: "_", move: "R", next: "START" }
      ]
    }
  };

  function createTmMachine(programKey, rawInput) {
    const prog = TM_PROGRAMS[programKey] || TM_PROGRAMS.inc;
    const cleaned = (rawInput || "").trim();
    const tape = cleaned.length ? cleaned.split("") : [TM_BLANK];
    return {
      programKey,
      prog,
      tape,
      head: 0,
      state: prog.startState,
      steps: 0,
      halted: false,
      status: "READY",
      lastRuleIdx: -1,
      log: [`Init: state=${prog.startState}, tape="${tape.join("")}", head=0`]
    };
  }

  function stepTm(m) {
    if (m.halted) return m;
    if (m.steps >= 500) {
      m.halted = true;
      m.status = "LIMIT";
      m.log.push("Step limit (500) reached — halted to prevent infinite loop.");
      return m;
    }
    const sym = m.tape[m.head] !== undefined ? m.tape[m.head] : TM_BLANK;
    const rIdx = m.prog.rules.findIndex((r) => r.state === m.state && r.read === sym);
    if (rIdx === -1) {
      m.halted = true;
      m.status = m.prog.acceptStates.includes(m.state) ? "ACCEPT" : "REJECT";
      m.lastRuleIdx = -1;
      m.log.push(`No rule for (${m.state}, '${sym}') → HALT [${m.status}]`);
      return m;
    }
    const rule = m.prog.rules[rIdx];
    m.lastRuleIdx = rIdx;
    m.tape[m.head] = rule.write;
    m.steps++;
    const oldHead = m.head;
    if (rule.move === "R") {
      m.head++;
      if (m.head >= m.tape.length) m.tape.push(TM_BLANK);
    } else if (rule.move === "L") {
      if (m.head === 0) m.tape.unshift(TM_BLANK);
      else m.head--;
    }
    const oldState = m.state;
    m.state = rule.next;
    m.log.push(`#${m.steps}: (${oldState}, '${sym}') → write '${rule.write}', move ${rule.move}, next ${m.state} [pos ${oldHead}→${m.head}]`);

    if (m.prog.acceptStates.includes(m.state)) {
      m.halted = true;
      m.status = m.state === "HALT" ? "HALT" : "ACCEPT";
    } else if (m.prog.rejectStates.includes(m.state)) {
      m.halted = true;
      m.status = "REJECT";
    }
    return m;
  }

  /* --------------------------------------------------------------------------
     8. TARGET CODEGEN (Pseudo-x86 & Stack-VM Bytecode), STACK VM & THEORY DATA
     -------------------------------------------------------------------------- */
  function lowerTacToTargets(instrs) {
    const asm = [];
    const bytecode = [];
    const opAsm = { "+": "ADD", "-": "SUB", "*": "IMUL", "/": "IDIV", "%": "MOD" };
    const opVm = {
      "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV", "%": "MOD", "^": "POW",
      "<": "LT", "<=": "LE", ">": "GT", ">=": "GE", "==": "EQ", "!=": "NE",
      "&&": "AND", "||": "OR"
    };

    const emitPush = (v) => isConstNum(v) ? `PUSH ${v}` : `LOAD ${v}`;

    for (const ins of instrs) {
      if (ins.kind === "copy") {
        asm.push(`  MOV AX, ${ins.a}`);
        asm.push(`  MOV [${ins.dest}], AX`);
        bytecode.push(emitPush(ins.a));
        bytecode.push(`STORE ${ins.dest}`);
      } else if (ins.kind === "unary") {
        const uop = ins.op.slice(6);
        asm.push(`  MOV AX, ${ins.a}`);
        if (uop === "-") asm.push("  NEG AX");
        else if (uop === "!") asm.push("  TEST AX, AX\n  SETZ AL");
        asm.push(`  MOV [${ins.dest}], AX`);
        bytecode.push(emitPush(ins.a));
        bytecode.push(uop === "-" ? "NEG" : uop === "!" ? "NOT" : "NOP");
        bytecode.push(`STORE ${ins.dest}`);
      } else if (ins.kind === "binop") {
        asm.push(`  MOV AX, ${ins.a}`);
        if (opAsm[ins.op]) {
          if (ins.op === "/" || ins.op === "%") {
            asm.push("  CWD");
            asm.push(`  MOV BX, ${ins.b}`);
            asm.push("  IDIV BX");
            asm.push(`  MOV [${ins.dest}], ${ins.op === "%" ? "DX" : "AX"}`);
          } else {
            asm.push(`  ${opAsm[ins.op]} AX, ${ins.b}`);
            asm.push(`  MOV [${ins.dest}], AX`);
          }
        } else {
          asm.push(`  CMP AX, ${ins.b}`);
          asm.push(`  SET_${ins.op} AX`);
          asm.push(`  MOV [${ins.dest}], AX`);
        }
        bytecode.push(emitPush(ins.a));
        bytecode.push(emitPush(ins.b));
        bytecode.push(opVm[ins.op] || "NOP");
        bytecode.push(`STORE ${ins.dest}`);
      } else if (ins.kind === "return") {
        asm.push(`  MOV AX, ${ins.a}`);
        asm.push("  RET");
        bytecode.push(emitPush(ins.a));
        bytecode.push("RET");
      }
    }
    if (!bytecode.length || bytecode[bytecode.length - 1] !== "RET") {
      bytecode.push("HALT");
    }
    return { asm, bytecode };
  }

  function runStackVM(bytecode, envInput = {}) {
    const stack = [];
    const mem = { ...envInput };
    const trace = [];
    let pc = 0, returnVal = null, error = null;

    while (pc < bytecode.length && trace.length < 200) {
      const line = bytecode[pc].trim();
      const parts = line.split(/\s+/);
      const op = parts[0].toUpperCase();
      const arg = parts[1];
      let note = "";

      try {
        if (op === "PUSH") {
          stack.push(Number(arg));
          note = `push ${arg}`;
        } else if (op === "LOAD") {
          const val = Object.prototype.hasOwnProperty.call(mem, arg) ? mem[arg] : 0;
          stack.push(val);
          note = `load ${arg} (${val})`;
        } else if (op === "STORE") {
          const val = stack.pop();
          mem[arg] = val;
          note = `${arg} ← ${val}`;
        } else if (op === "NEG") {
          stack.push(-stack.pop());
        } else if (op === "NOT") {
          stack.push(stack.pop() ? 0 : 1);
        } else if (["ADD", "SUB", "MUL", "DIV", "MOD", "POW", "LT", "LE", "GT", "GE", "EQ", "NE", "AND", "OR"].includes(op)) {
          const b = stack.pop(), a = stack.pop();
          let res = 0;
          switch (op) {
            case "ADD": res = a + b; break;
            case "SUB": res = a - b; break;
            case "MUL": res = a * b; break;
            case "DIV": if (b === 0) throw new Error("Division by zero"); res = a / b; break;
            case "MOD": if (b === 0) throw new Error("Modulo by zero"); res = a % b; break;
            case "POW": res = Math.pow(a, b); break;
            case "LT": res = a < b ? 1 : 0; break;
            case "LE": res = a <= b ? 1 : 0; break;
            case "GT": res = a > b ? 1 : 0; break;
            case "GE": res = a >= b ? 1 : 0; break;
            case "EQ": res = a === b ? 1 : 0; break;
            case "NE": res = a !== b ? 1 : 0; break;
            case "AND": res = (a && b) ? 1 : 0; break;
            case "OR": res = (a || b) ? 1 : 0; break;
          }
          stack.push(Number(res.toPrecision(12)));
          note = `${a} ${op} ${b} = ${stack[stack.length - 1]}`;
        } else if (op === "RET") {
          returnVal = stack.length ? stack.pop() : null;
          trace.push({ pc, instr: line, stack: [...stack], note: `return ${returnVal}` });
          break;
        } else if (op === "HALT") {
          returnVal = stack.length ? stack[stack.length - 1] : (mem.result !== undefined ? mem.result : null);
          trace.push({ pc, instr: line, stack: [...stack], note: "halt" });
          break;
        }
      } catch (e) {
        error = `PC ${pc} (${line}): ${e.message}`;
        trace.push({ pc, instr: line, stack: [...stack], note: `ERR: ${e.message}` });
        break;
      }

      trace.push({ pc, instr: line, stack: [...stack], note });
      pc++;
    }

    if (returnVal === null && !error && mem.result !== undefined) returnVal = mem.result;
    return { trace, mem, returnVal, error };
  }

  const CHOMSKY_LEVELS = [
    {
      type: "Type 3",
      name: "Regular Languages",
      color: "#34d399",
      automaton: "Finite Automaton (DFA / NFA)",
      grammar: "A → aB | a  (right-linear) or A → Ba | a",
      memory: "Finite states only (O(1) memory)",
      examples: "Regex, tokens, identifiers, numbers, binary mod 3, ends in '01'",
      closed: "Union, Concatenation, Kleene*, Intersection, Complement",
      decidable: "Membership, Emptiness, Equivalence, Finiteness — all DECIDABLE"
    },
    {
      type: "Type 2",
      name: "Context-Free Languages (CFL)",
      color: "#38bdf8",
      automaton: "Pushdown Automaton (PDA)",
      grammar: "A → γ  (single non-terminal on LHS)",
      memory: "Unbounded LIFO stack",
      examples: "Balanced parens, arithmetic expressions, JSON, HTML, programming syntax",
      closed: "Union, Concatenation, Kleene* (NOT intersection or complement!)",
      decidable: "Membership & Emptiness DECIDABLE; Ambiguity & Equivalence UNDECIDABLE"
    },
    {
      type: "Type 1",
      name: "Context-Sensitive Languages (CSL)",
      color: "#fbbf24",
      automaton: "Linear Bounded Automaton (LBA)",
      grammar: "αAβ → αγβ  (|LHS| ≤ |RHS|, non-contracting)",
      memory: "Tape bounded by input length O(n)",
      examples: "aⁿbⁿcⁿ, w w (copy language), variable declared-before-use",
      closed: "Union, Concat, Kleene*, Intersection, Complement (Immerman–Szelepcsényi)",
      decidable: "Membership DECIDABLE (PSPACE-complete); Emptiness UNDECIDABLE"
    },
    {
      type: "Type 0",
      name: "Recursively Enumerable (RE)",
      color: "#fb7185",
      automaton: "Turing Machine (TM)",
      grammar: "α → β  (unrestricted rewrite rules, α contains ≥1 non-terminal)",
      memory: "Unbounded infinite read/write tape",
      examples: "All computable/recognizable languages, Halting language L_H",
      closed: "Union, Concat, Kleene*, Intersection (NOT complement!)",
      decidable: "Membership semi-decidable (may loop forever!); most semantic properties UNDECIDABLE (Rice's Theorem)"
    }
  ];

  const COMPLEXITY_CLASSES = [
    {
      id: "P",
      title: "P — Polynomial Time",
      color: "#34d399",
      summary: "Decision problems solvable by a deterministic TM in O(nᵏ) time. Practically considered 'tractable' / efficiently solvable.",
      examples: "Sorting, shortest path (Dijkstra/BFS), MST, 2-SAT, primality testing (AKS), linear programming."
    },
    {
      id: "NP",
      title: "NP — Nondeterministic Polynomial",
      color: "#38bdf8",
      summary: "Decision problems whose 'yes' solutions can be verified in O(nᵏ) time given a certificate (or solved by a nondeterministic TM in poly-time). P ⊆ NP.",
      examples: "All of P, plus Graph Coloring, Hamiltonian Cycle, Subset Sum, Sudoku, Boolean SAT, Factoring."
    },
    {
      id: "NPC",
      title: "NP-Complete (Hardest in NP)",
      color: "#fbbf24",
      summary: "Problems in NP such that EVERY problem in NP reduces to them in polynomial time. Solving any one in P implies P = NP!",
      examples: "3-SAT (Cook–Levin), CLIQUE, Vertex Cover, TSP (decision), Register Allocation (k ≥ 3 graph coloring)."
    },
    {
      id: "DEC",
      title: "Decidable (Recursive)",
      color: "#818cf8",
      summary: "Languages where a TM ALWAYS halts and outputs ACCEPT or REJECT on every input. Includes P, NP, EXPTIME, and beyond.",
      examples: "CFG membership (CYK), DFA equivalence, Presburger arithmetic, finite program termination."
    },
    {
      id: "RE",
      title: "Semi-Decidable (RE)",
      color: "#c084fc",
      summary: "A TM accepts all strings in the language, but may loop forever on strings NOT in the language.",
      examples: "Halting Problem A_TM = {⟨M, w⟩ | M accepts w}, Post Correspondence Problem (PCP)."
    },
    {
      id: "UNDEC",
      title: "Undecidable",
      color: "#fb7185",
      summary: "NO algorithm / Turing Machine can decide every instance correctly in finite time. Proven via diagonalization or reductions from A_TM.",
      examples: "Halting Problem, Rice's Theorem (any nontrivial semantic property of programs), CFG ambiguity, CFG equivalence."
    }
  ];

  global.CMP_ENGINES = {
    tokenize,
    runRegexTest,
    parseExpression,
    astToRpn,
    astToPrefix,
    parseEnvString,
    evalAst,
    LL1_PRESETS,
    analyzeLL1,
    traceLL1Parse,
    generateTAC,
    formatTacInstr,
    optimizeTAC,
    CFG_PRESETS,
    analyzeCFG,
    DFA_PRESETS,
    runDfaSimulation,
    NFA_PRESETS,
    subsetConstruction,
    PDA_PRESETS,
    runPdaSimulation,
    TM_BLANK,
    TM_PROGRAMS,
    createTmMachine,
    stepTm,
    lowerTacToTargets,
    runStackVM,
    CHOMSKY_LEVELS,
    COMPLEXITY_CLASSES
  };
})(window);
