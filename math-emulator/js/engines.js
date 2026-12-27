/* ============================================================================
   Discrete Math & Linear Algebra Studio — Exact Mathematical Engines
   Zero-dependency, pure ES2020 (runs cleanly in browser file:// & Node VM)
   ============================================================================ */
(function (global) {
  'use strict';

  /* ==========================================================================
     Shared Formatting & Helpers
     ========================================================================== */
  function fmtNum(n, dec = 4) {
    if (!Number.isFinite(n)) return String(n);
    if (Math.abs(n) < 1e-10) return '0';
    const rounded = Number(n.toFixed(dec));
    return Object.is(rounded, -0) ? '0' : String(rounded);
  }

  function gcdBig(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b !== 0n) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  function makeRat(n, d = 1n) {
    if (d === 0n) throw new Error('Division by zero in rational arithmetic');
    if (n === 0n) return { n: 0n, d: 1n };
    if (d < 0n) { n = -n; d = -d; }
    const g = gcdBig(n, d);
    return { n: n / g, d: d / g };
  }

  function numToRat(val) {
    if (typeof val === 'string') {
      const s = val.trim();
      if (s.includes('/')) {
        const [a, b] = s.split('/').map(p => Number(p.trim()));
        if (Number.isFinite(a) && Number.isFinite(b) && b !== 0) {
          return ratDiv(numToRat(a), numToRat(b));
        }
      }
      val = Number(s);
    }
    if (!Number.isFinite(val)) return makeRat(0n, 1n);
    if (Number.isInteger(val)) return makeRat(BigInt(val), 1n);
    const s = val.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
    if (!s.includes('.')) return makeRat(BigInt(s), 1n);
    const fracLen = s.length - s.indexOf('.') - 1;
    const scale = 10n ** BigInt(fracLen);
    return makeRat(BigInt(s.replace('.', '')), scale);
  }

  const ratAdd = (a, b) => makeRat(a.n * b.d + b.n * a.d, a.d * b.d);
  const ratSub = (a, b) => makeRat(a.n * b.d - b.n * a.d, a.d * b.d);
  const ratMul = (a, b) => makeRat(a.n * b.n, a.d * b.d);
  const ratDiv = (a, b) => makeRat(a.n * b.d, a.d * b.n);
  const ratIsZero = a => a.n === 0n;
  const ratIsOne = a => a.n === 1n && a.d === 1n;
  const ratToNum = a => Number(a.n) / Number(a.d);
  const ratFmt = a => {
    if (a.n === 0n) return '0';
    if (a.d === 1n) return a.n.toString();
    if (a.n.toString().length > 10 || a.d.toString().length > 10) return fmtNum(ratToNum(a), 4);
    return `${a.n}/${a.d}`;
  };

  /* ==========================================================================
     1. PROPOSITIONAL LOGIC & TRUTH TABLE ENGINE
     ========================================================================== */
  const LOGIC_RULES = [
    { name: 'Modus Ponens', premises: ['P → Q', 'P'], conclusion: 'Q', expr: '((P -> Q) & P) -> Q', desc: 'If P implies Q and P holds, then Q must hold.' },
    { name: 'Modus Tollens', premises: ['P → Q', '¬Q'], conclusion: '¬P', expr: '((P -> Q) & !Q) -> !P', desc: 'If P implies Q and Q is false, then P cannot be true.' },
    { name: "De Morgan's Law (AND)", premises: ['¬(P ∧ Q)'], conclusion: '¬P ∨ ¬Q', expr: '!(P & Q) <-> (!P | !Q)', desc: 'Negating a conjunction flips it to a disjunction of negations.' },
    { name: "De Morgan's Law (OR)", premises: ['¬(P ∨ Q)'], conclusion: '¬P ∧ ¬Q', expr: '!(P | Q) <-> (!P & !Q)', desc: 'Negating a disjunction flips it to a conjunction of negations.' },
    { name: 'Contrapositive', premises: ['P → Q'], conclusion: '¬Q → ¬P', expr: '(P -> Q) <-> (!Q -> !P)', desc: 'An implication is always logically equivalent to its contrapositive.' },
    { name: 'Hypothetical Syllogism', premises: ['P → Q', 'Q → R'], conclusion: 'P → R', expr: '((P -> Q) & (Q -> R)) -> (P -> R)', desc: 'Chain rule for logical implication (transitivity).' },
    { name: 'Disjunctive Syllogism', premises: ['P ∨ Q', '¬P'], conclusion: 'Q', expr: '((P | Q) & !P) -> Q', desc: 'Eliminate one false branch of a disjunction to infer the other.' },
    { name: 'Double Negation', premises: ['¬¬P'], conclusion: 'P', expr: '!!P <-> P', desc: 'Two negations cancel out in classical logic.' }
  ];

  function tokenizeLogic(src) {
    const tokens = [];
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '(' || ch === '[' || ch === '{') { tokens.push({ type: 'LP', val: '(' }); i++; continue; }
      if (ch === ')' || ch === ']' || ch === '}') { tokens.push({ type: 'RP', val: ')' }); i++; continue; }
      if (src.startsWith('<->', i) || src.startsWith('<=>', i) || ch === '↔' || ch === '≡') {
        tokens.push({ type: 'IFF', val: '↔' });
        i += (ch === '↔' || ch === '≡') ? 1 : 3;
        continue;
      }
      if (src.startsWith('->', i) || src.startsWith('=>', i) || ch === '→' || ch === '⇒') {
        tokens.push({ type: 'IMP', val: '→' });
        i += (ch === '→' || ch === '⇒') ? 1 : 2;
        continue;
      }
      if (src.startsWith('&&', i) || ch === '&' || ch === '∧' || ch === '·') {
        tokens.push({ type: 'AND', val: '∧' });
        i += src.startsWith('&&', i) ? 2 : 1;
        continue;
      }
      if (src.startsWith('||', i) || ch === '|' || ch === '∨' || ch === '+') {
        tokens.push({ type: 'OR', val: '∨' });
        i += src.startsWith('||', i) ? 2 : 1;
        continue;
      }
      if (ch === '⊕' || ch === '^') {
        tokens.push({ type: 'XOR', val: '⊕' });
        i++;
        continue;
      }
      if (ch === '¬' || ch === '!' || ch === '~') {
        tokens.push({ type: 'NOT', val: '¬' });
        i++;
        continue;
      }
      if (ch === '1' || ch === '⊤') { tokens.push({ type: 'CONST', val: true }); i++; continue; }
      if (ch === '0' || ch === '⊥') { tokens.push({ type: 'CONST', val: false }); i++; continue; }
      if (/[A-Za-z]/.test(ch)) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        const word = src.slice(i, j);
        const up = word.toUpperCase();
        if (up === 'NOT') tokens.push({ type: 'NOT', val: '¬' });
        else if (up === 'AND') tokens.push({ type: 'AND', val: '∧' });
        else if (up === 'OR') tokens.push({ type: 'OR', val: '∨' });
        else if (up === 'XOR') tokens.push({ type: 'XOR', val: '⊕' });
        else if (up === 'IMP' || up === 'IMPLIES') tokens.push({ type: 'IMP', val: '→' });
        else if (up === 'IFF') tokens.push({ type: 'IFF', val: '↔' });
        else if (up === 'TRUE' || up === 'T') tokens.push({ type: 'CONST', val: true });
        else if (up === 'FALSE' || up === 'F') tokens.push({ type: 'CONST', val: false });
        else tokens.push({ type: 'VAR', val: word });
        i = j;
        continue;
      }
      throw new Error(`Unexpected symbol "${ch}" at position ${i + 1}`);
    }
    return tokens;
  }

  function parseLogic(src) {
    const tokens = tokenizeLogic(src);
    if (tokens.length === 0) throw new Error('Enter a propositional formula (e.g. (P → Q) ↔ (¬Q → ¬P)).');
    let pos = 0;
    const vars = new Set();
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++];

    function parseIff() {
      let left = parseImp();
      while (peek() && peek().type === 'IFF') {
        consume();
        left = { op: 'IFF', left, right: parseImp() };
      }
      return left;
    }
    function parseImp() {
      let left = parseOr();
      if (peek() && peek().type === 'IMP') {
        consume();
        left = { op: 'IMP', left, right: parseImp() }; // right-associative
      }
      return left;
    }
    function parseOr() {
      let left = parseXor();
      while (peek() && peek().type === 'OR') {
        consume();
        left = { op: 'OR', left, right: parseXor() };
      }
      return left;
    }
    function parseXor() {
      let left = parseAnd();
      while (peek() && peek().type === 'XOR') {
        consume();
        left = { op: 'XOR', left, right: parseAnd() };
      }
      return left;
    }
    function parseAnd() {
      let left = parseNot();
      while (peek() && peek().type === 'AND') {
        consume();
        left = { op: 'AND', left, right: parseNot() };
      }
      return left;
    }
    function parseNot() {
      if (peek() && peek().type === 'NOT') {
        consume();
        return { op: 'NOT', operand: parseNot() };
      }
      return parseAtom();
    }
    function parseAtom() {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of formula.');
      if (tok.type === 'LP') {
        consume();
        const inner = parseIff();
        if (!peek() || peek().type !== 'RP') throw new Error('Missing closing parenthesis ")".');
        consume();
        return inner;
      }
      if (tok.type === 'CONST') { consume(); return { op: 'CONST', val: tok.val }; }
      if (tok.type === 'VAR') { consume(); vars.add(tok.val); return { op: 'VAR', name: tok.val }; }
      throw new Error(`Unexpected token "${tok.val}".`);
    }

    const ast = parseIff();
    if (pos < tokens.length) throw new Error(`Unexpected trailing token "${tokens[pos].val}".`);
    return { ast, vars: Array.from(vars).sort() };
  }

  function evalAst(node, env) {
    switch (node.op) {
      case 'CONST': return node.val;
      case 'VAR': return Boolean(env[node.name]);
      case 'NOT': return !evalAst(node.operand, env);
      case 'AND': return evalAst(node.left, env) && evalAst(node.right, env);
      case 'OR': return evalAst(node.left, env) || evalAst(node.right, env);
      case 'XOR': return evalAst(node.left, env) !== evalAst(node.right, env);
      case 'IMP': return !evalAst(node.left, env) || evalAst(node.right, env);
      case 'IFF': return evalAst(node.left, env) === evalAst(node.right, env);
      default: throw new Error(`Unknown operator ${node.op}`);
    }
  }

  const OP_SYM = { NOT: '¬', AND: '∧', OR: '∨', XOR: '⊕', IMP: '→', IFF: '↔' };
  const OP_PREC = { IFF: 1, IMP: 2, OR: 3, XOR: 4, AND: 5, NOT: 6, VAR: 7, CONST: 7 };

  function formatAst(node, parentPrec = 0) {
    if (node.op === 'CONST') return node.val ? 'T' : 'F';
    if (node.op === 'VAR') return node.name;
    if (node.op === 'NOT') {
      const inner = formatAst(node.operand, OP_PREC.NOT);
      return `¬${inner}`;
    }
    const p = OP_PREC[node.op];
    const s = `${formatAst(node.left, p)} ${OP_SYM[node.op]} ${formatAst(node.right, p + (node.op === 'IMP' ? 0 : 1))}`;
    return p < parentPrec ? `(${s})` : s;
  }

  function analyzeLogic(expr) {
    const { ast, vars } = parseLogic(expr);
    if (vars.length > 6) throw new Error(`Too many variables (${vars.length}). Max 6 variables (64 rows) supported in the interactive table.`);
    const rowCount = 1 << vars.length;
    const rows = [];
    let trueCount = 0;
    const minterms = [];
    const maxterms = [];

    for (let mask = 0; mask < rowCount; mask++) {
      const env = {};
      const assign = [];
      for (let i = 0; i < vars.length; i++) {
        const bit = Boolean((mask >> (vars.length - 1 - i)) & 1);
        env[vars[i]] = bit;
        assign.push(bit);
      }
      const result = evalAst(ast, env);
      if (result) {
        trueCount++;
        minterms.push(vars.length ? '(' + vars.map((v, idx) => assign[idx] ? v : `¬${v}`).join(' ∧ ') + ')' : 'T');
      } else {
        maxterms.push(vars.length ? '(' + vars.map((v, idx) => assign[idx] ? `¬${v}` : v).join(' ∨ ') + ')' : 'F');
      }
      rows.push({ env, result });
    }

    const classification = trueCount === rowCount ? 'Tautology' : trueCount === 0 ? 'Contradiction' : 'Contingency';
    const dnf = minterms.length === 0 ? 'F (⊥)' : minterms.join(' ∨ ');
    const cnf = maxterms.length === 0 ? 'T (⊤)' : maxterms.join(' ∧ ');

    return {
      expr,
      pretty: formatAst(ast),
      vars,
      rows,
      trueCount,
      falseCount: rowCount - trueCount,
      classification,
      isTautology: classification === 'Tautology',
      isContradiction: classification === 'Contradiction',
      dnf,
      cnf
    };
  }

  function checkEquivalence(exprA, exprB) {
    const a = parseLogic(exprA);
    const b = parseLogic(exprB);
    const vars = Array.from(new Set([...a.vars, ...b.vars])).sort();
    if (vars.length > 6) throw new Error(`Combined formula has ${vars.length} variables (max 6).`);
    const rowCount = 1 << vars.length;
    let counterexample = null;
    const rows = [];
    for (let mask = 0; mask < rowCount; mask++) {
      const env = {};
      for (let i = 0; i < vars.length; i++) {
        env[vars[i]] = Boolean((mask >> (vars.length - 1 - i)) & 1);
      }
      const va = evalAst(a.ast, env);
      const vb = evalAst(b.ast, env);
      if (va !== vb && !counterexample) counterexample = { ...env, A: va, B: vb };
      rows.push({ env, va, vb, match: va === vb });
    }
    return {
      vars,
      prettyA: formatAst(a.ast),
      prettyB: formatAst(b.ast),
      equivalent: counterexample === null,
      counterexample,
      rows
    };
  }

  /* ==========================================================================
     2. SET THEORY, VENN & BINARY RELATIONS ENGINE
     ========================================================================== */
  function parseSet(str) {
    if (!str || !String(str).trim()) return [];
    const tokens = String(str).split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
    const seen = new Set();
    const out = [];
    for (const t of tokens) {
      if (!seen.has(t)) { seen.add(t); out.push(t); }
    }
    return out;
  }

  function sortSet(arr) {
    return [...arr].sort((a, b) => {
      const na = Number(a), nb = Number(b);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return String(a).localeCompare(String(b));
    });
  }

  function analyzeSets(uStr, aStr, bStr, cStr) {
    const A = sortSet(parseSet(aStr));
    const B = sortSet(parseSet(bStr));
    const C = sortSet(parseSet(cStr));
    const rawU = parseSet(uStr);
    const U = sortSet(Array.from(new Set([...rawU, ...A, ...B, ...C])));

    const sA = new Set(A), sB = new Set(B), sC = new Set(C);
    const union = (...sets) => sortSet(Array.from(new Set(sets.flat())));
    const intersect = (x, y) => sortSet(x.filter(el => new Set(y).has(el)));
    const diff = (x, y) => sortSet(x.filter(el => !new Set(y).has(el)));
    const symDiff = (x, y) => union(diff(x, y), diff(y, x));
    const comp = x => diff(U, x);

    const AuB = union(A, B);
    const AnB = intersect(A, B);
    const AnC = intersect(A, C);
    const BnC = intersect(B, C);
    const AnBnC = intersect(AnB, C);
    const AuBuC = union(A, B, C);

    // 7 disjoint regions for 3-set Venn
    const regions3 = {
      A: sortSet(A.filter(x => !sB.has(x) && !sC.has(x))),
      B: sortSet(B.filter(x => !sA.has(x) && !sC.has(x))),
      C: sortSet(C.filter(x => !sA.has(x) && !sB.has(x))),
      AB: sortSet(A.filter(x => sB.has(x) && !sC.has(x))),
      AC: sortSet(A.filter(x => sC.has(x) && !sB.has(x))),
      BC: sortSet(B.filter(x => sC.has(x) && !sA.has(x))),
      ABC: sortSet(A.filter(x => sB.has(x) && sC.has(x))),
      OUT: sortSet(U.filter(x => !sA.has(x) && !sB.has(x) && !sC.has(x)))
    };

    const regions2 = {
      A: sortSet(A.filter(x => !sB.has(x))),
      B: sortSet(B.filter(x => !sA.has(x))),
      AB: AnB,
      OUT: sortSet(U.filter(x => !sA.has(x) && !sB.has(x)))
    };

    const powerSetCount = Math.pow(2, A.length);
    let powerSetPreview = [];
    if (A.length <= 5) {
      for (let m = 0; m < (1 << A.length); m++) {
        const sub = [];
        for (let i = 0; i < A.length; i++) if ((m >> i) & 1) sub.push(A[i]);
        powerSetPreview.push(sub);
      }
    }

    return {
      U, A, B, C,
      AuB, AnB, AminusB: diff(A, B), BminusA: diff(B, A), AxorB: symDiff(A, B),
      Ac: comp(A), Bc: comp(B), Cc: comp(C), AuBc: comp(AuB),
      AnC, BnC, AnBnC, AuBuC,
      regions2, regions3,
      incExc2: { lhs: AuB.length, rhs: A.length + B.length - AnB.length, holds: AuB.length === A.length + B.length - AnB.length },
      incExc3: { lhs: AuBuC.length, rhs: A.length + B.length + C.length - AnB.length - AnC.length - BnC.length + AnBnC.length },
      powerSetCount,
      powerSetPreview
    };
  }

  function parseRelationPairs(str) {
    const pairs = [];
    const seen = new Set();
    const re = /\(\s*([^,()\s]+)\s*,\s*([^,()\s]+)\s*\)/g;
    let m;
    while ((m = re.exec(String(str || ''))) !== null) {
      const a = m[1].trim(), b = m[2].trim();
      const key = `${a}\0${b}`;
      if (!seen.has(key)) { seen.add(key); pairs.push([a, b]); }
    }
    return pairs;
  }

  function checkRelation(sStr, rStr) {
    const S = sortSet(parseSet(sStr));
    const sSet = new Set(S);
    const pairs = parseRelationPairs(rStr).filter(([a, b]) => sSet.has(a) && sSet.has(b));
    const has = (a, b) => pairs.some(([x, y]) => x === a && y === b);

    const reflexFails = S.filter(a => !has(a, a));
    const irreflexFails = S.filter(a => has(a, a));
    const symFails = [];
    const antiSymFails = [];
    const transFails = [];

    for (const [a, b] of pairs) {
      if (!has(b, a)) symFails.push(`(${a},${b}) ∈ R but (${b},${a}) ∉ R`);
      if (a !== b && has(b, a)) antiSymFails.push(`(${a},${b}) & (${b},${a}) ∈ R with ${a}≠${b}`);
      for (const [c, d] of pairs) {
        if (b === c && !has(a, d)) {
          transFails.push(`(${a},${b}), (${b},${d}) ∈ R but (${a},${d}) ∉ R`);
        }
      }
    }

    const reflexive = reflexFails.length === 0;
    const irreflexive = irreflexFails.length === 0;
    const symmetric = symFails.length === 0;
    const antisymmetric = antiSymFails.length === 0;
    const transitive = transFails.length === 0;
    const asymmetric = irreflexive && antisymmetric;
    const equivalence = reflexive && symmetric && transitive;
    const partialOrder = reflexive && antisymmetric && transitive;

    // Equivalence classes if equivalence relation
    let eqClasses = [];
    if (equivalence) {
      const visited = new Set();
      for (const a of S) {
        if (visited.has(a)) continue;
        const cls = S.filter(b => has(a, b));
        cls.forEach(x => visited.add(x));
        eqClasses.push(cls);
      }
    }

    // Minimal / maximal elements if partial order
    let minimal = [], maximal = [];
    if (partialOrder) {
      minimal = S.filter(x => !S.some(y => y !== x && has(y, x)));
      maximal = S.filter(x => !S.some(y => y !== x && has(x, y)));
    }

    // Adjacency matrix
    const matrix = S.map(r => S.map(c => has(r, c) ? 1 : 0));

    return {
      S, pairs, matrix,
      reflexive, reflexFails,
      irreflexive, irreflexFails,
      symmetric, symFails: Array.from(new Set(symFails)),
      antisymmetric, antiSymFails: Array.from(new Set(antiSymFails)),
      asymmetric,
      transitive, transFails: Array.from(new Set(transFails)),
      equivalence, eqClasses,
      partialOrder, minimal, maximal
    };
  }

  /* ==========================================================================
     3. COMBINATORICS, PIGEONHOLE & RECURRENCES ENGINE (BigInt exact)
     ========================================================================== */
  function factorialBig(n) {
    n = Math.floor(Number(n));
    if (n < 0) throw new Error('n must be ≥ 0');
    if (n > 200) throw new Error('n capped at 200 for display');
    let res = 1n;
    for (let i = 2n; i <= BigInt(n); i++) res *= i;
    return res;
  }

  function permBig(n, r) {
    n = Math.floor(Number(n)); r = Math.floor(Number(r));
    if (n < 0 || r < 0) throw new Error('n and r must be ≥ 0');
    if (r > n) return 0n;
    let res = 1n;
    for (let i = 0; i < r; i++) res *= BigInt(n - i);
    return res;
  }

  function combBig(n, r) {
    n = Math.floor(Number(n)); r = Math.floor(Number(r));
    if (n < 0 || r < 0) throw new Error('n and r must be ≥ 0');
    if (r > n) return 0n;
    r = Math.min(r, n - r);
    let num = 1n, den = 1n;
    for (let i = 1; i <= r; i++) {
      num *= BigInt(n - r + i);
      den *= BigInt(i);
    }
    return num / den;
  }

  function starsAndBars(n, k, allowEmpty = true) {
    n = Math.floor(Number(n)); k = Math.floor(Number(k));
    if (k < 1) throw new Error('Number of bins k must be ≥ 1');
    if (n < 0) throw new Error('Number of items n must be ≥ 0');
    if (!allowEmpty) {
      if (n < k) return 0n;
      return combBig(n - 1, k - 1);
    }
    return combBig(n + k - 1, k - 1);
  }

  function derangementBig(n) {
    n = Math.floor(Number(n));
    if (n < 0) throw new Error('n must be ≥ 0');
    if (n === 0) return 1n;
    if (n === 1) return 0n;
    let a = 1n, b = 0n;
    for (let i = 2; i <= n; i++) {
      const c = BigInt(i - 1) * (a + b);
      a = b; b = c;
    }
    return b;
  }

  function pascalsTriangle(rows = 8) {
    const out = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c <= r; c++) row.push(combBig(r, c));
      out.push(row);
    }
    return out;
  }

  function birthdayProb(n, days = 365) {
    n = Math.max(0, Math.floor(Number(n)));
    if (n <= 1) return 0;
    if (n > days) return 1;
    let noMatch = 1;
    for (let i = 0; i < n; i++) noMatch *= (days - i) / days;
    return 1 - noMatch;
  }

  function birthdayCurve(maxN = 80, days = 365) {
    const pts = [];
    for (let n = 1; n <= maxN; n++) pts.push({ n, p: birthdayProb(n, days) });
    return pts;
  }

  function pigeonhole(items, bins) {
    items = Math.max(0, Math.floor(Number(items)));
    bins = Math.max(1, Math.floor(Number(bins)));
    const minInOne = Math.ceil(items / bins);
    const guaranteedCollision = items > bins;
    return { items, bins, minInOne, guaranteedCollision };
  }

  function fmtBig(b, maxDigits = 28) {
    const s = b.toString();
    if (s.length <= maxDigits) return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${s[0]}.${s.slice(1, 7)} × 10^${s.length - 1} (${s.length} digits)`;
  }

  /* ==========================================================================
     4. NUMBER THEORY & MODULAR ARITHMETIC ENGINE
     ========================================================================== */
  function primeFactors(n) {
    n = Math.floor(Math.abs(Number(n)));
    if (n < 2) return { n, isPrime: false, factors: [], expr: n === 1 ? '1 (unit)' : '0' };
    const factors = [];
    let rem = n;
    for (let d = 2; d * d <= rem; d++) {
      if (rem % d === 0) {
        let exp = 0;
        while (rem % d === 0) { rem /= d; exp++; }
        factors.push({ p: d, exp });
      }
    }
    if (rem > 1) factors.push({ p: rem, exp: 1 });
    const isPrime = factors.length === 1 && factors[0].exp === 1;
    const expr = factors.map(f => f.exp > 1 ? `${f.p}^${f.exp}` : `${f.p}`).join(' × ');
    return { n, isPrime, factors, expr };
  }

  function sieve(limit = 100) {
    limit = Math.max(2, Math.min(500, Math.floor(Number(limit))));
    const isPrime = new Array(limit + 1).fill(true);
    isPrime[0] = false; isPrime[1] = false;
    const markedBy = new Array(limit + 1).fill(null);
    for (let p = 2; p * p <= limit; p++) {
      if (isPrime[p]) {
        for (let m = p * p; m <= limit; m += p) {
          if (isPrime[m]) { isPrime[m] = false; markedBy[m] = p; }
        }
      }
    }
    const primes = [];
    for (let i = 2; i <= limit; i++) if (isPrime[i]) primes.push(i);
    return { limit, isPrime, markedBy, primes };
  }

  function egcd(a, b) {
    a = Math.floor(Number(a)); b = Math.floor(Number(b));
    let oldR = a, r = b;
    let oldS = 1, s = 0;
    let oldT = 0, t = 1;
    const steps = [];
    while (r !== 0) {
      const q = Math.trunc(oldR / r);
      steps.push({ oldR, r, q, rem: oldR - q * r, oldS, oldT });
      [oldR, r] = [r, oldR - q * r];
      [oldS, s] = [s, oldS - q * s];
      [oldT, t] = [t, oldT - q * t];
    }
    if (oldR < 0) { oldR = -oldR; oldS = -oldS; oldT = -oldT; }
    const lcm = (a === 0 || b === 0) ? 0 : Math.abs((a / oldR) * b);
    return { a, b, gcd: oldR, lcm, x: oldS, y: oldT, check: a * oldS + b * oldT, steps };
  }

  function mod(a, m) {
    return ((a % m) + m) % m;
  }

  function modInverse(a, m) {
    const g = egcd(mod(a, m), m);
    if (g.gcd !== 1) return null;
    return mod(g.x, m);
  }

  function modPowBig(base, exp, modulus) {
    let b = ((BigInt(base) % BigInt(modulus)) + BigInt(modulus)) % BigInt(modulus);
    let e = BigInt(exp);
    const m = BigInt(modulus);
    if (m === 1n) return 0n;
    let res = 1n;
    while (e > 0n) {
      if (e & 1n) res = (res * b) % m;
      e >>= 1n;
      b = (b * b) % m;
    }
    return res;
  }

  function eulerTotient(n) {
    n = Math.floor(Math.abs(Number(n)));
    if (n < 1) throw new Error('n must be ≥ 1');
    if (n === 1) return { n: 1, phi: 1, factors: [], coprimes: [1] };
    const pf = primeFactors(n);
    let phi = n;
    for (const { p } of pf.factors) phi = Math.floor(phi / p) * (p - 1);
    const coprimes = [];
    if (n <= 80) {
      for (let i = 1; i <= n; i++) if (egcd(i, n).gcd === 1) coprimes.push(i);
    }
    return { n, phi, factors: pf.factors, expr: pf.expr, coprimes };
  }

  function solveCRT(congruences) {
    // congruences: [{a, m}, ...]
    const items = congruences.map(c => ({ a: Math.floor(Number(c.a)), m: Math.floor(Number(c.m)) })).filter(c => c.m >= 2);
    if (items.length === 0) throw new Error('Provide at least one congruence with modulus m ≥ 2.');
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const g = egcd(items[i].m, items[j].m).gcd;
        if (g !== 1) throw new Error(`Moduli ${items[i].m} and ${items[j].m} are not coprime (gcd = ${g}). Standard CRT requires pairwise coprime moduli.`);
      }
    }
    const M = items.reduce((acc, c) => acc * c.m, 1);
    let sum = 0n;
    const steps = items.map((c, idx) => {
      const aNorm = mod(c.a, c.m);
      const Mi = M / c.m;
      const yi = modInverse(Mi, c.m);
      const term = BigInt(aNorm) * BigInt(Mi) * BigInt(yi);
      sum += term;
      return { idx: idx + 1, a: c.a, aNorm, m: c.m, Mi, yi, term: term.toString() };
    });
    const x = Number(((sum % BigInt(M)) + BigInt(M)) % BigInt(M));
    const verified = items.every(c => mod(x, c.m) === mod(c.a, c.m));
    return { x, M, steps, verified };
  }

  /* ==========================================================================
     5. PROBABILITY, BAYES' THEOREM & DISTRIBUTIONS ENGINE
     ========================================================================== */
  function bayes(prior, sens, fpr) {
    prior = Math.min(0.999999, Math.max(0.000001, Number(prior)));
    sens = Math.min(1, Math.max(0, Number(sens)));
    fpr = Math.min(1, Math.max(0, Number(fpr)));

    const pH = prior;
    const pNotH = 1 - prior;
    const pEGivenH = sens;
    const pEGivenNotH = fpr;

    const pE = pEGivenH * pH + pEGivenNotH * pNotH;
    const posterior = pE > 0 ? (pEGivenH * pH) / pE : 0;
    const pNotEGivenH = 1 - sens;
    const pNotEGivenNotH = 1 - fpr;
    const pNotE = 1 - pE;
    const negPost = pNotE > 0 ? (pNotEGivenH * pH) / pNotE : 0;
    const lrPlus = fpr > 0 ? sens / fpr : Infinity;

    // 1,000-person natural frequency grid (rounded cleanly to sum to 1000)
    const rawTP = 1000 * pH * pEGivenH;
    const rawFN = 1000 * pH * pNotEGivenH;
    const rawFP = 1000 * pNotH * pEGivenNotH;
    const rawTN = 1000 * pNotH * pNotEGivenNotH;

    let tp = Math.round(rawTP);
    let fn = Math.round(rawFN);
    let fp = Math.round(rawFP);
    let tn = 1000 - tp - fn - fp;
    if (tn < 0) { fp += tn; tn = 0; }

    return {
      prior: pH, sens, fpr, pE, posterior, negPost, lrPlus,
      raw: { tp: rawTP, fn: rawFN, fp: rawFP, tn: rawTN },
      grid: { tp, fn, fp, tn, totalPos: tp + fp }
    };
  }

  function logGamma(z) {
    // Lanczos approximation (good to ~1e-12)
    const p = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
      12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1;
    let x = 0.99999999999980993;
    for (let i = 0; i < p.length; i++) x += p[i] / (z + i + 1);
    const t = z + p.length - 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  const logFact = n => logGamma(n + 1);

  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return sign * y;
  }

  const normalCdf = (x, mu = 0, sigma = 1) => 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2)));
  const normalPdf = (x, mu = 0, sigma = 1) => (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * ((x - mu) / sigma) ** 2);

  function binomialDist(n, p, kMin, kMax) {
    n = Math.max(1, Math.min(80, Math.floor(Number(n))));
    p = Math.min(0.9999, Math.max(0.0001, Number(p)));
    kMin = Math.max(0, Math.floor(Number(kMin)));
    kMax = Math.min(n, Math.floor(Number(kMax)));
    const points = [];
    let rangeProb = 0;
    for (let k = 0; k <= n; k++) {
      const logP = logFact(n) - logFact(k) - logFact(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p);
      const prob = Math.exp(logP);
      const inRange = k >= kMin && k <= kMax;
      if (inRange) rangeProb += prob;
      points.push({ x: k, y: prob, inRange });
    }
    const mean = n * p;
    const variance = n * p * (1 - p);
    return { type: 'binomial', points, mean, variance, std: Math.sqrt(variance), rangeProb, kMin, kMax };
  }

  function poissonDist(lambda, kMin, kMax) {
    lambda = Math.max(0.1, Math.min(40, Number(lambda)));
    const maxX = Math.max(15, Math.ceil(lambda + 4 * Math.sqrt(lambda) + 2));
    kMin = Math.max(0, Math.floor(Number(kMin)));
    kMax = Math.min(maxX, Math.floor(Number(kMax)));
    const points = [];
    let rangeProb = 0;
    for (let k = 0; k <= maxX; k++) {
      const prob = Math.exp(k * Math.log(lambda) - lambda - logFact(k));
      const inRange = k >= kMin && k <= kMax;
      if (inRange) rangeProb += prob;
      points.push({ x: k, y: prob, inRange });
    }
    return { type: 'poisson', points, mean: lambda, variance: lambda, std: Math.sqrt(lambda), rangeProb, kMin, kMax };
  }

  function normalDist(mu, sigma, xMin, xMax) {
    mu = Number(mu);
    sigma = Math.max(0.1, Number(sigma));
    xMin = Number(xMin); xMax = Number(xMax);
    const lo = mu - 4 * sigma, hi = mu + 4 * sigma;
    const steps = 120;
    const points = [];
    for (let i = 0; i <= steps; i++) {
      const x = lo + (hi - lo) * (i / steps);
      points.push({ x, y: normalPdf(x, mu, sigma), inRange: x >= xMin && x <= xMax });
    }
    const rangeProb = Math.max(0, normalCdf(xMax, mu, sigma) - normalCdf(xMin, mu, sigma));
    return { type: 'normal', points, lo, hi, mean: mu, variance: sigma * sigma, std: sigma, rangeProb, xMin, xMax };
  }

  /* ==========================================================================
     6. 2D VECTORS & LINEAR TRANSFORMATION ENGINE
     ========================================================================== */
  function analyze2D(mat, u, v) {
    const [[a, b], [c, d]] = mat;
    const det = a * d - b * c;
    const trace = a + d;
    const isSingular = Math.abs(det) < 1e-9;
    const isZero = Math.abs(a) < 1e-9 && Math.abs(b) < 1e-9 && Math.abs(c) < 1e-9 && Math.abs(d) < 1e-9;
    const rank = isZero ? 0 : isSingular ? 1 : 2;
    const inv = isSingular ? null : [[d / det, -b / det], [-c / det, a / det]];

    const apply = ([x, y]) => [a * x + b * y, c * x + d * y];
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1];
    const cross2 = (p, q) => p[0] * q[1] - p[1] * q[0];
    const norm = p => Math.hypot(p[0], p[1]);

    const uNorm = norm(u), vNorm = norm(v);
    const uvDot = dot(u, v);
    const uvCross = cross2(u, v);
    const cosTheta = (uNorm > 1e-9 && vNorm > 1e-9) ? Math.max(-1, Math.min(1, uvDot / (uNorm * vNorm))) : null;
    const angleDeg = cosTheta === null ? null : (Math.acos(cosTheta) * 180) / Math.PI;
    const projScalar = vNorm > 1e-9 ? uvDot / (vNorm * vNorm) : 0;
    const projUonV = [projScalar * v[0], projScalar * v[1]];

    const isOrthogonal = Math.abs(a * b + c * d) < 1e-6 &&
      Math.abs(a * a + c * c - 1) < 1e-6 && Math.abs(b * b + d * d - 1) < 1e-6;

    let geometry = 'General Linear Transform';
    if (isZero) geometry = 'Zero Map (collapses plane to origin)';
    else if (isSingular) geometry = 'Singular (collapses 2D area → 1D line)';
    else if (Math.abs(a - 1) < 1e-6 && Math.abs(d - 1) < 1e-6 && Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6) geometry = 'Identity (no change)';
    else if (isOrthogonal && det > 0) geometry = 'Pure Rotation (preserves lengths & orientation)';
    else if (isOrthogonal && det < 0) geometry = 'Reflection (preserves lengths, flips orientation)';
    else if (Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6) geometry = 'Axis Scaling' + (det < 0 ? ' + Reflection' : '');
    else if (Math.abs(a - 1) < 1e-6 && Math.abs(d - 1) < 1e-6 && (Math.abs(b) > 1e-6 || Math.abs(c) > 1e-6)) geometry = 'Shear (preserves area = 1)';
    else if (det < 0) geometry = 'Orientation-Reversing Transform (det < 0)';

    return {
      mat, det, trace, rank, isSingular, isOrthogonal, inv, geometry,
      iHat: apply([1, 0]), jHat: apply([0, 1]),
      u, v, uTrans: apply(u), vTrans: apply(v),
      uNorm, vNorm, uvDot, uvCross, angleDeg, projUonV,
      eigen: eigen2x2(mat)
    };
  }

  /* ==========================================================================
     7. MATRIX LAB: EXACT RREF, DETERMINANT, INVERSE, MULTIPLY & EIGENVALUES
     ========================================================================== */
  function rrefExact(inputMat) {
    const m = inputMat.length;
    const n = inputMat[0].length;
    const M = inputMat.map(row => row.map(numToRat));
    const steps = [];
    let lead = 0;
    let swapCount = 0;
    let detFactor = makeRat(1n, 1n);
    const pivots = [];

    for (let r = 0; r < m; r++) {
      if (lead >= n) break;
      let i = r;
      while (ratIsZero(M[i][lead])) {
        i++;
        if (i === m) {
          i = r;
          lead++;
          if (lead === n) break;
        }
      }
      if (lead === n) break;
      if (i !== r) {
        [M[i], M[r]] = [M[r], M[i]];
        swapCount++;
        detFactor = makeRat(-detFactor.n, detFactor.d);
        steps.push(`Swap R${r + 1} ↔ R${i + 1}`);
      }
      const piv = M[r][lead];
      if (!ratIsOne(piv)) {
        for (let j = 0; j < n; j++) M[r][j] = ratDiv(M[r][j], piv);
        detFactor = ratMul(detFactor, piv);
        steps.push(`Scale R${r + 1} ← (${ratFmt(ratDiv(makeRat(1n), piv))}) · R${r + 1}`);
      }
      for (let i2 = 0; i2 < m; i2++) {
        if (i2 !== r && !ratIsZero(M[i2][lead])) {
          const factor = M[i2][lead];
          for (let j = 0; j < n; j++) M[i2][j] = ratSub(M[i2][j], ratMul(factor, M[r][j]));
          steps.push(`R${i2 + 1} ← R${i2 + 1} − (${ratFmt(factor)}) · R${r + 1}`);
        }
      }
      pivots.push([r, lead]);
      lead++;
    }

    const rank = pivots.length;
    const nullity = n - rank;
    const det = m === n ? (rank === n ? ratToNum(detFactor) : 0) : null;
    const detRat = m === n ? (rank === n ? detFactor : makeRat(0n)) : null;

    return {
      rref: M.map(row => row.map(ratToNum)),
      rrefStr: M.map(row => row.map(ratFmt)),
      rank,
      nullity,
      pivots,
      swapCount,
      det,
      detStr: detRat ? ratFmt(detRat) : 'N/A',
      steps
    };
  }

  function transpose(mat) {
    return mat[0].map((_, c) => mat.map(row => row[c]));
  }

  function matMul(A, B) {
    const m = A.length, k = A[0].length, n = B[0].length;
    if (B.length !== k) throw new Error('Incompatible dimensions for A · B.');
    const C = Array.from({ length: m }, () => new Array(n).fill(0));
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        let s = 0;
        for (let t = 0; t < k; t++) s += A[i][t] * B[t][j];
        C[i][j] = Math.abs(s) < 1e-11 ? 0 : s;
      }
    }
    return C;
  }

  function invertExact(A) {
    const n = A.length;
    const aug = A.map((row, r) => [
      ...row.map(Number),
      ...Array.from({ length: n }, (_, c) => (r === c ? 1 : 0))
    ]);
    const res = rrefExact(aug);
    // Check if left block is identity
    let isIdentity = true;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const expect = r === c ? 1 : 0;
        if (Math.abs(res.rref[r][c] - expect) > 1e-8) { isIdentity = false; break; }
      }
    }
    if (!isIdentity) return { invertible: false, inverse: null, inverseStr: null, steps: res.steps, maxErr: null };
    const inv = res.rref.map(row => row.slice(n));
    const invStr = res.rrefStr.map(row => row.slice(n));
    const prod = matMul(A, inv);
    let maxErr = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        maxErr = Math.max(maxErr, Math.abs(prod[r][c] - (r === c ? 1 : 0)));
      }
    }
    return { invertible: true, inverse: inv, inverseStr: invStr, product: prod, maxErr, steps: res.steps };
  }

  function eigen2x2(mat) {
    const [[a, b], [c, d]] = mat;
    const tr = a + d;
    const det = a * d - b * c;
    const disc = tr * tr - 4 * det;

    const findVec = lam => {
      // Solve (A - lam I) v = 0
      const r1x = a - lam, r1y = b;
      const r2x = c, r2y = d - lam;
      let vx, vy;
      if (Math.hypot(r1x, r1y) >= Math.hypot(r2x, r2y) && Math.hypot(r1x, r1y) > 1e-9) {
        vx = -r1y; vy = r1x;
      } else if (Math.hypot(r2x, r2y) > 1e-9) {
        vx = -r2y; vy = r2x;
      } else {
        return null; // zero matrix -> every vector is eigenvector
      }
      const nrm = Math.hypot(vx, vy);
      vx /= nrm; vy /= nrm;
      if (vx < -1e-9 || (Math.abs(vx) < 1e-9 && vy < 0)) { vx = -vx; vy = -vy; }
      return [Math.abs(vx) < 1e-10 ? 0 : vx, Math.abs(vy) < 1e-10 ? 0 : vy];
    };

    if (disc < -1e-9) {
      const real = tr / 2;
      const imag = Math.sqrt(-disc) / 2;
      return {
        type: 'complex',
        tr, det, disc,
        values: [`${fmtNum(real, 3)} + ${fmtNum(imag, 3)}i`, `${fmtNum(real, 3)} − ${fmtNum(imag, 3)}i`],
        real, imag,
        pairs: []
      };
    }

    const sDisc = disc <= 1e-9 ? 0 : Math.sqrt(disc);
    const l1 = (tr + sDisc) / 2;
    const l2 = (tr - sDisc) / 2;

    if (Math.abs(l1 - l2) < 1e-8) {
      const scalar = Math.abs(b) < 1e-8 && Math.abs(c) < 1e-8 && Math.abs(a - d) < 1e-8;
      return {
        type: 'repeated',
        tr, det, disc: 0,
        scalar,
        pairs: scalar
          ? [{ lambda: l1, vector: [1, 0] }, { lambda: l1, vector: [0, 1] }]
          : [{ lambda: l1, vector: findVec(l1) }]
      };
    }

    return {
      type: 'real-distinct',
      tr, det, disc,
      pairs: [
        { lambda: l1, vector: findVec(l1) },
        { lambda: l2, vector: findVec(l2) }
      ]
    };
  }

  /* ==========================================================================
     8. GRAPH THEORY EXPLORER ENGINE
     ========================================================================== */
  const GRAPH_PRESETS = {
    k5: {
      name: 'Complete Graph K₅',
      desc: '5 vertices, every pair connected (10 edges). Non-planar, Eulerian circuit (all deg = 4)!',
      nodes: ['A', 'B', 'C', 'D', 'E'],
      edges: 'A-B, A-C, A-D, A-E, B-C, B-D, B-E, C-D, C-E, D-E'
    },
    k33: {
      name: 'Complete Bipartite K₃,₃',
      desc: 'Classic non-planar utility graph. Bipartite (2-colorable!), all degrees = 3.',
      nodes: ['A', 'B', 'C', 'X', 'Y', 'Z'],
      edges: 'A-X, A-Y, A-Z, B-X, B-Y, B-Z, C-X, C-Y, C-Z',
      layout: 'bipartite'
    },
    c5: {
      name: 'Cycle Graph C₅',
      desc: 'Odd cycle of length 5. Eulerian circuit, NOT bipartite (fails 2-coloring!).',
      nodes: ['1', '2', '3', '4', '5'],
      edges: '1-2, 2-3, 3-4, 4-5, 5-1'
    },
    petersen: {
      name: 'Petersen Graph (3-regular)',
      desc: 'Famous 10-vertex, 15-edge counterexample graph. Non-bipartite, non-Hamiltonian, 3-regular.',
      nodes: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
      edges: '0-1, 1-2, 2-3, 3-4, 4-0, 5-7, 7-9, 9-6, 6-8, 8-5, 0-5, 1-6, 2-7, 3-8, 4-9',
      layout: 'petersen'
    },
    tree: {
      name: 'Rooted Tree (7 vertices)',
      desc: 'Connected, acyclic, |E| = |V| - 1 = 6. Always bipartite, never Eulerian.',
      nodes: ['R', 'A', 'B', 'C', 'D', 'E', 'F'],
      edges: 'R-A, R-B, A-C, A-D, B-E, B-F',
      layout: 'tree'
    },
    eulerPath: {
      name: 'Eulerian Path (House Graph)',
      desc: 'Exactly 2 odd-degree vertices (D, E) — traceable without lifting pen, no closed circuit!',
      nodes: ['A', 'B', 'C', 'D', 'E'],
      edges: 'A-B, B-C, A-C, B-D, C-E, D-E, B-E, C-D'
    },
    disconnected: {
      name: 'Disconnected (2 Components)',
      desc: 'Two separate subgraphs: triangle {A,B,C} and edge {D,E} plus isolated node F.',
      nodes: ['A', 'B', 'C', 'D', 'E', 'F'],
      edges: 'A-B, B-C, C-A, D-E'
    }
  };

  function analyzeGraph(edgeStr, extraNodes = []) {
    const nodeSet = new Set(extraNodes.map(x => String(x).trim()).filter(Boolean));
    const rawTokens = String(edgeStr || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
    const edges = [];
    const seen = new Set();

    for (const tok of rawTokens) {
      const parts = tok.split(/\s*(?:--|-|↔|->|:|\s)\s*/).filter(Boolean);
      if (parts.length === 1) {
        nodeSet.add(parts[0]);
        continue;
      }
      if (parts.length >= 2) {
        const u = parts[0], v = parts[1];
        nodeSet.add(u); nodeSet.add(v);
        if (u === v) continue; // ignore self-loops for simple graph metrics
        const key = u < v ? `${u}\0${v}` : `${v}\0${u}`;
        if (!seen.has(key)) { seen.add(key); edges.push([u, v]); }
      }
    }

    const nodes = Array.from(nodeSet);
    const idxMap = new Map(nodes.map((v, i) => [v, i]));
    const adj = {};
    nodes.forEach(v => adj[v] = []);
    for (const [u, v] of edges) { adj[u].push(v); adj[v].push(u); }

    const degrees = {};
    let degreeSum = 0;
    nodes.forEach(v => { degrees[v] = adj[v].length; degreeSum += adj[v].length; });

    const adjMatrix = nodes.map(u => nodes.map(v => adj[u].includes(v) ? 1 : 0));

    // Connected components via BFS
    const visited = new Set();
    const components = [];
    for (const start of nodes) {
      if (visited.has(start)) continue;
      const comp = [];
      const q = [start];
      visited.add(start);
      while (q.length) {
        const cur = q.shift();
        comp.push(cur);
        for (const nb of adj[cur]) {
          if (!visited.has(nb)) { visited.add(nb); q.push(nb); }
        }
      }
      components.push(comp);
    }

    // Bipartite 2-coloring via BFS
    const color = {};
    let bipartite = true;
    let oddCycleConflict = null;
    for (const start of nodes) {
      if (color[start] !== undefined) continue;
      color[start] = 0;
      const q = [start];
      while (q.length) {
        const cur = q.shift();
        for (const nb of adj[cur]) {
          if (color[nb] === undefined) {
            color[nb] = 1 - color[cur];
            q.push(nb);
          } else if (color[nb] === color[cur]) {
            bipartite = false;
            oddCycleConflict = `${cur}–${nb} (both color ${color[cur]})`;
          }
        }
      }
    }

    // Eulerian classification (ignores isolated degree-0 vertices)
    const nonIso = nodes.filter(v => degrees[v] > 0);
    let eulerConnected = true;
    if (nonIso.length > 0) {
      const seenE = new Set([nonIso[0]]);
      const q = [nonIso[0]];
      while (q.length) {
        const cur = q.shift();
        for (const nb of adj[cur]) if (!seenE.has(nb)) { seenE.add(nb); q.push(nb); }
      }
      eulerConnected = nonIso.every(v => seenE.has(v));
    }
    const oddVertices = nonIso.filter(v => degrees[v] % 2 === 1);
    let eulerian = 'None';
    if (edges.length === 0) eulerian = 'Trivial (no edges)';
    else if (eulerConnected && oddVertices.length === 0) eulerian = 'Eulerian Circuit';
    else if (eulerConnected && oddVertices.length === 2) eulerian = 'Eulerian Path';

    const connected = components.length <= 1;
    const isTree = nodes.length > 0 && connected && edges.length === nodes.length - 1;
    const isComplete = nodes.length >= 2 && edges.length === (nodes.length * (nodes.length - 1)) / 2;

    return {
      nodes, edges, idxMap, adj, adjMatrix, degrees,
      degreeSum,
      handshakingHolds: degreeSum === 2 * edges.length,
      components,
      connected,
      bipartite,
      color,
      oddCycleConflict,
      oddVertices,
      eulerian,
      isTree,
      isComplete
    };
  }

  /* ==========================================================================
     Export Public API
     ========================================================================== */
  global.MathEngines = {
    fmtNum, fmtBig,
    // Logic
    LOGIC_RULES, parseLogic, analyzeLogic, checkEquivalence,
    // Sets & Relations
    parseSet, analyzeSets, checkRelation,
    // Combinatorics
    factorialBig, permBig, combBig, starsAndBars, derangementBig,
    pascalsTriangle, birthdayProb, birthdayCurve, pigeonhole,
    // Number Theory
    primeFactors, sieve, egcd, modInverse, modPowBig, eulerTotient, solveCRT,
    // Probability
    bayes, erf, normalCdf, normalPdf, binomialDist, poissonDist, normalDist,
    // Linear Algebra 2D & Matrix
    analyze2D, rrefExact, transpose, matMul, invertExact, eigen2x2,
    // Graph Theory
    GRAPH_PRESETS, analyzeGraph
  };
})(window);
