/* ============================================================================
   DBMS Studio — Real Interactive Database Engines (Zero-Dependency)
   SQL Parser/Executor/EXPLAIN, B+ Tree, LSM-Tree, FD/Normalization,
   2PL/Deadlock/MVCC/WAL, ER DDL Generator, Join Costs, Replication/Sharding,
   ARIES Crash Recovery.
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     1. ENHANCED SQL PLAYGROUND ENGINE
     -------------------------------------------------------------------------- */
  function seedTables() {
    return {
      departments: {
        columns: ['id', 'name', 'building', 'budget'],
        pk: 'id',
        rows: [
          { id: 1, name: 'Computer Science', building: 'Turing Hall', budget: 1850000 },
          { id: 2, name: 'Artificial Intelligence', building: 'Shannon Lab', budget: 2400000 },
          { id: 3, name: 'Data Science', building: 'Gauss Center', budget: 1420000 },
          { id: 4, name: 'Mathematics', building: 'Euler Wing', budget: 980000 },
          { id: 5, name: 'Cybersecurity', building: 'Diffie Tower', budget: 1650000 }
        ]
      },
      students: {
        columns: ['id', 'name', 'dept_id', 'dept', 'gpa', 'advisor_id', 'email', 'enrolled_year'],
        pk: 'id',
        rows: [
          { id: 1, name: 'Aarav Mehta', dept_id: 1, dept: 'CS', gpa: 3.88, advisor_id: 101, email: 'aarav@uni.edu', enrolled_year: 2023 },
          { id: 2, name: 'Maya Lin', dept_id: 2, dept: 'AI', gpa: 3.94, advisor_id: 102, email: 'maya@uni.edu', enrolled_year: 2023 },
          { id: 3, name: 'Liam OConnor', dept_id: 1, dept: 'CS', gpa: 3.42, advisor_id: 101, email: 'liam@uni.edu', enrolled_year: 2024 },
          { id: 4, name: 'Sofia Garcia', dept_id: 3, dept: 'DS', gpa: 3.76, advisor_id: 103, email: 'sofia@uni.edu', enrolled_year: 2022 },
          { id: 5, name: 'Noah Kim', dept_id: 2, dept: 'AI', gpa: 3.91, advisor_id: 102, email: null, enrolled_year: 2024 },
          { id: 6, name: 'Zara Hassan', dept_id: 5, dept: 'SEC', gpa: 3.67, advisor_id: 105, email: 'zara@uni.edu', enrolled_year: 2023 },
          { id: 7, name: 'Ethan Patel', dept_id: 1, dept: 'CS', gpa: 3.15, advisor_id: null, email: 'ethan@uni.edu', enrolled_year: 2025 },
          { id: 8, name: 'Chloe Dubois', dept_id: 4, dept: 'MATH', gpa: 3.84, advisor_id: 104, email: 'chloe@uni.edu', enrolled_year: 2022 },
          { id: 9, name: 'Rohan Iyer', dept_id: 3, dept: 'DS', gpa: 3.58, advisor_id: 103, email: 'rohan@uni.edu', enrolled_year: 2024 },
          { id: 10, name: 'Hannah Brooks', dept_id: 5, dept: 'SEC', gpa: 3.29, advisor_id: null, email: null, enrolled_year: 2025 },
          { id: 11, name: 'Lucas Silva', dept_id: 2, dept: 'AI', gpa: null, advisor_id: 102, email: 'lucas@uni.edu', enrolled_year: 2026 },
          { id: 12, name: 'Ananya Rao', dept_id: 1, dept: 'CS', gpa: 3.97, advisor_id: 101, email: 'ananya@uni.edu', enrolled_year: 2022 }
        ]
      },
      courses: {
        columns: ['id', 'code', 'title', 'dept_id', 'credits', 'level'],
        pk: 'id',
        rows: [
          { id: 1, code: 'CS301', title: 'Database Internals', dept_id: 1, credits: 4, level: 300 },
          { id: 2, code: 'CS210', title: 'Data Structures', dept_id: 1, credits: 4, level: 200 },
          { id: 3, code: 'AI401', title: 'Machine Learning', dept_id: 2, credits: 4, level: 400 },
          { id: 4, code: 'AI450', title: 'Deep Learning Systems', dept_id: 2, credits: 3, level: 400 },
          { id: 5, code: 'DS310', title: 'Statistical Modeling', dept_id: 3, credits: 3, level: 300 },
          { id: 6, code: 'MATH220', title: 'Linear Algebra', dept_id: 4, credits: 4, level: 200 },
          { id: 7, code: 'SEC350', title: 'Applied Cryptography', dept_id: 5, credits: 3, level: 300 },
          { id: 8, code: 'CS490', title: 'Distributed Systems', dept_id: 1, credits: 4, level: 400 }
        ]
      },
      enrollments: {
        columns: ['id', 'student_id', 'course_id', 'semester', 'grade', 'score'],
        pk: 'id',
        rows: [
          { id: 1, student_id: 1, course_id: 1, semester: '2025-Fall', grade: 'A', score: 94 },
          { id: 2, student_id: 1, course_id: 8, semester: '2026-Spring', grade: 'A', score: 92 },
          { id: 3, student_id: 2, course_id: 3, semester: '2025-Fall', grade: 'A', score: 96 },
          { id: 4, student_id: 2, course_id: 1, semester: '2025-Fall', grade: 'A', score: 91 },
          { id: 5, student_id: 3, course_id: 2, semester: '2025-Fall', grade: 'B', score: 83 },
          { id: 6, student_id: 3, course_id: 1, semester: '2026-Spring', grade: null, score: null },
          { id: 7, student_id: 4, course_id: 5, semester: '2025-Fall', grade: 'A', score: 90 },
          { id: 8, student_id: 4, course_id: 6, semester: '2025-Fall', grade: 'B', score: 86 },
          { id: 9, student_id: 5, course_id: 3, semester: '2025-Fall', grade: 'A', score: 95 },
          { id: 10, student_id: 5, course_id: 4, semester: '2026-Spring', grade: 'A', score: 93 },
          { id: 11, student_id: 6, course_id: 7, semester: '2025-Fall', grade: 'B', score: 88 },
          { id: 12, student_id: 7, course_id: 2, semester: '2025-Fall', grade: 'C', score: 74 },
          { id: 13, student_id: 8, course_id: 6, semester: '2025-Fall', grade: 'A', score: 97 },
          { id: 14, student_id: 9, course_id: 5, semester: '2026-Spring', grade: 'B', score: 84 },
          { id: 15, student_id: 10, course_id: 7, semester: '2026-Spring', grade: null, score: null },
          { id: 16, student_id: 12, course_id: 8, semester: '2025-Fall', grade: 'A', score: 98 }
        ]
      },
      payments: {
        columns: ['id', 'student_id', 'amount', 'method', 'paid_at', 'status'],
        pk: 'id',
        rows: [
          { id: 1, student_id: 1, amount: 4200, method: 'card', paid_at: '2026-01-10', status: 'paid' },
          { id: 2, student_id: 2, amount: 4500, method: 'wire', paid_at: '2026-01-09', status: 'paid' },
          { id: 3, student_id: 3, amount: 4200, method: 'ach', paid_at: '2026-01-14', status: 'paid' },
          { id: 4, student_id: 4, amount: 3900, method: 'card', paid_at: '2026-01-12', status: 'paid' },
          { id: 5, student_id: 5, amount: 4500, method: 'wire', paid_at: null, status: 'pending' },
          { id: 6, student_id: 6, amount: 4100, method: 'card', paid_at: '2026-01-15', status: 'paid' },
          { id: 7, student_id: 7, amount: 2100, method: 'ach', paid_at: null, status: 'partial' },
          { id: 8, student_id: 8, amount: 3800, method: 'wire', paid_at: '2026-01-08', status: 'paid' },
          { id: 9, student_id: 9, amount: 3900, method: 'card', paid_at: '2026-01-18', status: 'paid' },
          { id: 10, student_id: 10, amount: 4100, method: 'ach', paid_at: null, status: 'pending' },
          { id: 11, student_id: 11, amount: 4500, method: 'wire', paid_at: '2026-01-20', status: 'paid' },
          { id: 12, student_id: 12, amount: 4200, method: 'card', paid_at: '2026-01-07', status: 'paid' }
        ]
      }
    };
  }

  function createSqlDb() {
    return { tables: seedTables() };
  }

  function stripComments(sql) {
    return sql
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/--[^\n]*/g, ' ')
      .trim()
      .replace(/;+\s*$/, '')
      .trim();
  }

  function tokenizeSql(src) {
    const tokens = [];
    let i = 0;
    const n = src.length;
    while (i < n) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '\'' || ch === '"') {
        const quote = ch;
        let val = '';
        i++;
        while (i < n) {
          if (src[i] === quote && src[i + 1] === quote) { val += quote; i += 2; continue; }
          if (src[i] === quote) { i++; break; }
          val += src[i++];
        }
        tokens.push({ type: 'STR', value: val });
        continue;
      }
      if (/[0-9]/.test(ch) || (ch === '-' && /[0-9]/.test(src[i + 1] || '') && (!tokens.length || ['OP', 'PUNCT', 'KW'].includes(tokens[tokens.length - 1].type)))) {
        let num = ch;
        i++;
        while (i < n && /[0-9.]/.test(src[i])) num += src[i++];
        tokens.push({ type: 'NUM', value: Number(num) });
        continue;
      }
      const two = src.slice(i, i + 2);
      if (['!=', '<>', '<=', '>='].includes(two)) {
        tokens.push({ type: 'OP', value: two });
        i += 2;
        continue;
      }
      if (['=', '<', '>', '+', '-', '/', '*'].includes(ch)) {
        tokens.push({ type: ch === '*' ? 'STAR' : 'OP', value: ch });
        i++;
        continue;
      }
      if (['(', ')', ',', '.'].includes(ch)) {
        tokens.push({ type: 'PUNCT', value: ch });
        i++;
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        let id = '';
        while (i < n && /[A-Za-z0-9_]/.test(src[i])) id += src[i++];
        tokens.push({ type: 'ID', value: id, upper: id.toUpperCase() });
        continue;
      }
      throw new Error('Unexpected character in SQL: ' + ch);
    }
    return tokens;
  }

  function parseLiteral(tok) {
    if (!tok) throw new Error('Expected literal value');
    if (tok.type === 'NUM' || tok.type === 'STR') return tok.value;
    if (tok.type === 'ID' && tok.upper === 'NULL') return null;
    if (tok.type === 'ID' && tok.upper === 'TRUE') return true;
    if (tok.type === 'ID' && tok.upper === 'FALSE') return false;
    return tok.value;
  }

  function resolveField(row, ref) {
    if (!ref) return undefined;
    const key = ref.trim();
    if (Object.prototype.hasOwnProperty.call(row, key)) return row[key];
    const lower = key.toLowerCase();
    for (const k of Object.keys(row)) {
      if (k.toLowerCase() === lower) return row[k];
    }
    if (key.includes('.')) {
      const part = key.split('.').pop().toLowerCase();
      for (const k of Object.keys(row)) {
        if (k.toLowerCase() === part || k.toLowerCase().endsWith('.' + part)) return row[k];
      }
    } else {
      for (const k of Object.keys(row)) {
        if (k.toLowerCase().endsWith('.' + lower)) return row[k];
      }
    }
    return undefined;
  }

  function likeToRegex(pattern) {
    const escaped = String(pattern).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = '^' + escaped.replace(/%/g, '[\\s\\S]*').replace(/_/g, '.') + '$';
    return new RegExp(rx, 'i');
  }

  function compareVals(a, b) {
    if (a === null || a === undefined) return b === null || b === undefined ? 0 : -1;
    if (b === null || b === undefined) return 1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    const sa = String(a), sb = String(b);
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }

  function evalCondTokens(tokens, posObj, getVal) {
    return parseOr();
    function peek(offset) { return tokens[posObj.i + (offset || 0)]; }
    function next() { return tokens[posObj.i++]; }
    function matchId(word) {
      const t = peek();
      if (t && t.type === 'ID' && t.upper === word) { posObj.i++; return true; }
      return false;
    }
    function parseOr() {
      let left = parseAnd();
      while (matchId('OR')) {
        const right = parseAnd();
        left = left || right;
      }
      return left;
    }
    function parseAnd() {
      let left = parseNot();
      while (matchId('AND')) {
        const right = parseNot();
        left = left && right;
      }
      return left;
    }
    function parseNot() {
      if (matchId('NOT')) return !parseNot();
      return parsePrimary();
    }
    function readExprValue() {
      const t = peek();
      if (!t) throw new Error('Unexpected end of expression');
      if (t.type === 'NUM' || t.type === 'STR') { posObj.i++; return t.value; }
      if (t.type === 'ID' && t.upper === 'NULL') { posObj.i++; return null; }
      if (t.type === 'ID' && t.upper === 'TRUE') { posObj.i++; return true; }
      if (t.type === 'ID' && t.upper === 'FALSE') { posObj.i++; return false; }
      // Aggregate or function call in HAVING
      if (t.type === 'ID' && peek(1) && peek(1).value === '(') {
        const fn = next().upper;
        next(); // (
        let isDist = false;
        if (matchId('DISTINCT')) isDist = true;
        let arg = '';
        if (peek() && peek().type === 'STAR') { arg = '*'; next(); }
        else {
          const parts = [];
          while (peek() && peek().value !== ')') parts.push(next().value);
          arg = parts.join('');
        }
        if (peek() && peek().value === ')') next();
        const key = (isDist ? `${fn}(DISTINCT ${arg})` : `${fn}(${arg})`).toLowerCase();
        return getVal(key, { agg: true, fn, arg, distinct: isDist });
      }
      // Qualified column name or plain identifier
      if (t.type === 'ID') {
        let name = next().value;
        while (peek() && peek().value === '.') {
          next();
          const p = next();
          name += '.' + (p ? p.value : '');
        }
        return getVal(name, null);
      }
      throw new Error('Unexpected token in condition: ' + t.value);
    }
    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error('Unexpected end of WHERE/HAVING clause');
      if (t.value === '(') {
        next();
        const res = parseOr();
        if (peek() && peek().value === ')') next();
        return res;
      }
      const lhs = readExprValue();
      const negated = matchId('NOT');
      if (matchId('IS')) {
        const isNot = matchId('NOT');
        if (!matchId('NULL')) throw new Error('Expected NULL after IS');
        const isNull = lhs === null || lhs === undefined;
        return isNot ? !isNull : isNull;
      }
      if (matchId('IN')) {
        if (!peek() || peek().value !== '(') throw new Error('Expected ( after IN');
        next();
        const vals = [];
        while (peek() && peek().value !== ')') {
          vals.push(parseLiteral(next()));
          if (peek() && peek().value === ',') next();
        }
        if (peek() && peek().value === ')') next();
        const found = lhs !== null && lhs !== undefined && vals.some((v) => v !== null && compareVals(lhs, v) === 0);
        return negated ? !found : found;
      }
      if (matchId('BETWEEN')) {
        const lo = readExprValue();
        if (!matchId('AND')) throw new Error('Expected AND in BETWEEN clause');
        const hi = readExprValue();
        const ok = lhs !== null && lhs !== undefined && compareVals(lhs, lo) >= 0 && compareVals(lhs, hi) <= 0;
        return negated ? !ok : ok;
      }
      if (matchId('LIKE')) {
        const pat = readExprValue();
        if (lhs === null || lhs === undefined || pat === null || pat === undefined) return false;
        const ok = likeToRegex(pat).test(String(lhs));
        return negated ? !ok : ok;
      }
      if (negated) throw new Error('Unexpected NOT before operator');
      const op = peek();
      if (op && op.type === 'OP') {
        next();
        const rhs = readExprValue();
        if (lhs === null || lhs === undefined || rhs === null || rhs === undefined) return false;
        const cmp = compareVals(lhs, rhs);
        if (op.value === '=') return cmp === 0;
        if (op.value === '!=' || op.value === '<>') return cmp !== 0;
        if (op.value === '<') return cmp < 0;
        if (op.value === '<=') return cmp <= 0;
        if (op.value === '>') return cmp > 0;
        if (op.value === '>=') return cmp >= 0;
      }
      return Boolean(lhs);
    }
  }

  function splitTopLevelCommas(slice) {
    const groups = [];
    let cur = [];
    let depth = 0;
    for (const t of slice) {
      if (t.value === '(') depth++;
      else if (t.value === ')') depth = Math.max(0, depth - 1);
      if (t.value === ',' && depth === 0) {
        if (cur.length) groups.push(cur);
        cur = [];
      } else {
        cur.push(t);
      }
    }
    if (cur.length) groups.push(cur);
    return groups;
  }

  function findClauseIndices(tokens, keywords) {
    const found = [];
    let depth = 0;
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.value === '(') depth++;
      else if (t.value === ')') depth = Math.max(0, depth - 1);
      if (depth !== 0 || t.type !== 'ID') continue;
      if (keywords.includes(t.upper)) {
        // Skip AND / OR / multi-word handled by caller
        found.push({ kw: t.upper, idx: i });
      }
    }
    return found;
  }

  function computeAggregate(rows, fn, arg, distinct) {
    if (fn === 'COUNT') {
      if (arg === '*') return rows.length;
      const vals = rows.map((r) => resolveField(r, arg)).filter((v) => v !== null && v !== undefined);
      if (distinct) return new Set(vals.map((v) => String(v))).size;
      return vals.length;
    }
    const vals = rows.map((r) => resolveField(r, arg)).filter((v) => v !== null && v !== undefined);
    if (!vals.length) return null;
    if (fn === 'MIN') return vals.reduce((a, b) => (compareVals(a, b) <= 0 ? a : b));
    if (fn === 'MAX') return vals.reduce((a, b) => (compareVals(a, b) >= 0 ? a : b));
    const nums = vals.map(Number).filter((x) => !Number.isNaN(x));
    if (!nums.length) return null;
    if (fn === 'SUM') return Number(nums.reduce((a, b) => a + b, 0).toFixed(4));
    if (fn === 'AVG') return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
    throw new Error('Unsupported aggregate function: ' + fn);
  }

  function parseSelectProjection(toks) {
    const items = splitTopLevelCommas(toks);
    const AGG_FNS = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];
    return items.map((g) => {
      if (g.length === 1 && g[0].type === 'STAR') {
        return { kind: 'star', label: '*', alias: null };
      }
      if (g.length === 3 && g[0].type === 'ID' && g[1].value === '.' && g[2].type === 'STAR') {
        return { kind: 'tableStar', table: g[0].value, label: g[0].value + '.*', alias: null };
      }
      let alias = null;
      let expr = g.slice();
      if (expr.length >= 3 && expr[expr.length - 2].type === 'ID' && expr[expr.length - 2].upper === 'AS') {
        alias = expr[expr.length - 1].value;
        expr = expr.slice(0, -2);
      } else if (expr.length >= 2 && expr[expr.length - 1].type === 'ID' && !['.', '(', ')', 'OP'].includes(expr[expr.length - 2].type) && expr[expr.length - 2].value !== '.') {
        const prev = expr[expr.length - 2];
        if (prev.value === ')' || (prev.type === 'ID' && prev.upper !== 'AS')) {
          alias = expr[expr.length - 1].value;
          expr = expr.slice(0, -1);
        }
      }
      if (expr.length >= 3 && expr[0].type === 'ID' && AGG_FNS.includes(expr[0].upper) && expr[1].value === '(') {
        const fn = expr[0].upper;
        let idx = 2;
        let distinct = false;
        if (expr[idx] && expr[idx].type === 'ID' && expr[idx].upper === 'DISTINCT') { distinct = true; idx++; }
        const inner = [];
        while (idx < expr.length && expr[idx].value !== ')') inner.push(expr[idx++].value);
        const arg = inner.join('');
        const rawLabel = `${fn}(${distinct ? 'DISTINCT ' : ''}${arg})`;
        return { kind: 'agg', fn, arg, distinct, label: alias || rawLabel.toLowerCase(), rawKey: rawLabel.toLowerCase() };
      }
      const ref = expr.map((t) => t.value).join('');
      const fallback = ref.includes('.') ? ref.split('.').pop() : ref;
      return { kind: 'col', ref, label: alias || fallback };
    });
  }

  function buildExplainPlan(meta) {
    const lines = [];
    let indent = 0;
    const cost = meta.totalCost;
    const add = (node, startup, total, rows, detail) => {
      const pad = '  '.repeat(indent) + (indent ? '->  ' : '');
      lines.push({ text: `${pad}${node}  (cost=${startup.toFixed(2)}..${total.toFixed(2)} rows=${rows})`, detail, node, rows, cost: total });
      indent++;
    };
    if (meta.limit !== null && meta.limit !== undefined) {
      add('Limit', cost * 0.96, cost, Math.min(meta.finalRows, meta.limit), `Output up to ${meta.limit} row(s)${meta.offset ? ` offset ${meta.offset}` : ''}`);
    }
    if (meta.orderBy && meta.orderBy.length) {
      add(`Sort`, cost * 0.85, cost * 0.96, meta.preLimitRows, `Sort Key: ${meta.orderBy.map((o) => `${o.col} ${o.dir}`).join(', ')}`);
    }
    if (meta.distinct) {
      add('Unique (Hash)', cost * 0.8, cost * 0.85, meta.preLimitRows, 'Eliminate duplicate projected rows');
    }
    if (meta.groupBy.length || meta.hasAgg) {
      add('HashAggregate', cost * 0.62, cost * 0.8, meta.groupedRows, meta.groupBy.length ? `Group Key: ${meta.groupBy.join(', ')}` : 'Global aggregate' + (meta.hasHaving ? ' + HAVING Filter' : ''));
    }
    if (meta.joins.length) {
      for (let j = meta.joins.length - 1; j >= 0; j--) {
        const jn = meta.joins[j];
        add(`${jn.type} Hash Join`, cost * 0.3, cost * 0.6, meta.joinedRows, `Hash Cond: (${jn.onText})`);
      }
    }
    const usesPk = meta.whereText && /\bid\s*=\s*\d+/i.test(meta.whereText);
    const scanName = usesPk ? `Index Scan using ${meta.baseTable}_pkey` : `Seq Scan`;
    add(`${scanName} on ${meta.baseTable}`, 0, usesPk ? 4.2 : meta.baseRows * 1.15, meta.filteredRows, meta.whereText ? `Filter: (${meta.whereText})` : 'Full table scan');
    return {
      summary: usesPk ? 'Index Scan' : meta.joins.length ? 'Hash Join' : meta.hasAgg ? 'HashAggregate' : meta.orderBy.length ? 'Sort + Seq Scan' : 'Seq Scan',
      totalCost: Number(cost.toFixed(2)),
      lines
    };
  }

  function runSql(db, rawSql) {
    const start = performance.now();
    const sql = stripComments(rawSql || '');
    if (!sql) throw new Error('Enter a SQL query.');
    let explainOnly = false;
    let workSql = sql;
    if (/^EXPLAIN\s+/i.test(workSql)) {
      explainOnly = true;
      workSql = workSql.replace(/^EXPLAIN\s+(ANALYZE\s+)?/i, '').trim();
    }
    const tokens = tokenizeSql(workSql);
    if (!tokens.length) throw new Error('Empty SQL statement.');
    const cmd = tokens[0].type === 'ID' ? tokens[0].upper : '';

    if (cmd === 'DROP') {
      const m = workSql.match(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_]*)$/i);
      if (!m) throw new Error('Syntax: DROP TABLE [IF EXISTS] table_name');
      const tName = m[1].toLowerCase();
      if (!db.tables[tName]) {
        if (/IF\s+EXISTS/i.test(workSql)) return { message: `Table '${tName}' did not exist (skipped).`, columns: [], rows: [], elapsedMs: performance.now() - start, plan: null };
        throw new Error(`Table '${tName}' does not exist.`);
      }
      delete db.tables[tName];
      return { message: `DROP TABLE ${tName} succeeded.`, columns: ['status'], rows: [{ status: `Dropped ${tName}` }], elapsedMs: performance.now() - start, mutated: true, plan: { summary: 'DDL DROP', totalCost: 0.1, lines: [{ text: `DropTable on ${tName}`, detail: 'Removed table metadata & pages' }] } };
    }

    if (cmd === 'CREATE') {
      const m = workSql.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\(([\s\S]+)\)$/i);
      if (!m) throw new Error('Syntax: CREATE TABLE name (col1 TYPE, col2 TYPE, ...)');
      const tName = m[1].toLowerCase();
      if (db.tables[tName]) {
        if (/IF\s+NOT\s+EXISTS/i.test(workSql)) return { message: `Table '${tName}' already exists.`, columns: [], rows: [], elapsedMs: performance.now() - start, plan: null };
        throw new Error(`Table '${tName}' already exists.`);
      }
      const cols = m[2].split(',').map((s) => s.trim()).filter(Boolean).map((def) => def.split(/\s+/)[0].toLowerCase());
      if (!cols.length) throw new Error('Define at least one column.');
      db.tables[tName] = { columns: cols, pk: cols[0], rows: [] };
      return { message: `CREATE TABLE ${tName} (${cols.join(', ')}) succeeded.`, columns: ['status'], rows: [{ status: `Created ${tName}` }], elapsedMs: performance.now() - start, mutated: true, plan: { summary: 'DDL CREATE', totalCost: 0.2, lines: [{ text: `CreateTable ${tName}`, detail: `Columns: ${cols.join(', ')}` }] } };
    }

    if (cmd === 'INSERT') {
      const m = workSql.match(/^INSERT\s+INTO\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:\(([^)]+)\))?\s*VALUES\s*([\s\S]+)$/i);
      if (!m) throw new Error("Syntax: INSERT INTO table (c1, c2) VALUES ('a', 1)");
      const tName = m[1].toLowerCase();
      const tbl = db.tables[tName];
      if (!tbl) throw new Error(`Unknown table '${tName}'.`);
      const targetCols = m[2] ? m[2].split(',').map((s) => s.trim().toLowerCase()) : tbl.columns.slice();
      // Split tuples
      const tupleMatches = m[3].match(/\([^()]*\)/g);
      if (!tupleMatches || !tupleMatches.length) throw new Error('Expected VALUES (...).');
      let inserted = 0;
      tupleMatches.forEach((tup) => {
        const inner = tup.slice(1, -1);
        const valToks = splitTopLevelCommas(tokenizeSql(inner));
        const vals = valToks.map((g) => parseLiteral(g[0]));
        if (vals.length !== targetCols.length) throw new Error(`Column count (${targetCols.length}) != value count (${vals.length}).`);
        const row = {};
        tbl.columns.forEach((c) => { row[c] = null; });
        targetCols.forEach((c, idx) => { row[c] = vals[idx]; });
        if (tbl.pk && (row[tbl.pk] === null || row[tbl.pk] === undefined)) {
          const maxId = tbl.rows.reduce((mx, r) => Math.max(mx, Number(r[tbl.pk]) || 0), 0);
          row[tbl.pk] = maxId + 1;
        }
        tbl.rows.push(row);
        inserted++;
      });
      return { message: `INSERT 0 ${inserted} into ${tName}.`, columns: tbl.columns.slice(), rows: tbl.rows.slice(-inserted), elapsedMs: performance.now() - start, mutated: true, plan: { summary: 'Insert', totalCost: inserted * 1.2, lines: [{ text: `Insert on ${tName}  (rows=${inserted})`, detail: 'Append to heap page + update B+ Tree PK index' }] } };
    }

    if (cmd === 'UPDATE') {
      const m = workSql.match(/^UPDATE\s+([A-Za-z_][A-Za-z0-9_]*)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i);
      if (!m) throw new Error('Syntax: UPDATE table SET col = val [, ...] [WHERE cond]');
      const tName = m[1].toLowerCase();
      const tbl = db.tables[tName];
      if (!tbl) throw new Error(`Unknown table '${tName}'.`);
      const assignments = m[2].split(',').map((s) => {
        const eq = s.indexOf('=');
        if (eq === -1) throw new Error('Invalid SET assignment: ' + s);
        const col = s.slice(0, eq).trim().toLowerCase();
        const valToks = tokenizeSql(s.slice(eq + 1).trim());
        return { col, val: parseLiteral(valToks[0]) };
      });
      const whereToks = m[3] ? tokenizeSql(m[3]) : null;
      let count = 0;
      tbl.rows.forEach((row) => {
        const ok = !whereToks || evalCondTokens(whereToks, { i: 0 }, (ref) => resolveField(row, ref));
        if (ok) {
          assignments.forEach((a) => { row[a.col] = a.val; });
          count++;
        }
      });
      return { message: `UPDATE ${count} row(s) in ${tName}.`, columns: tbl.columns.slice(), rows: tbl.rows.slice(0, 15), elapsedMs: performance.now() - start, mutated: true, plan: { summary: 'Update', totalCost: count * 1.6 + tbl.rows.length * 0.4, lines: [{ text: `Update on ${tName}  (rows=${count})`, detail: 'MVCC: create new tuple version (xmax old, xmin new)' }] } };
    }

    if (cmd === 'DELETE') {
      const m = workSql.match(/^DELETE\s+FROM\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+WHERE\s+([\s\S]+))?$/i);
      if (!m) throw new Error('Syntax: DELETE FROM table [WHERE cond]');
      const tName = m[1].toLowerCase();
      const tbl = db.tables[tName];
      if (!tbl) throw new Error(`Unknown table '${tName}'.`);
      const before = tbl.rows.length;
      if (!m[2]) {
        tbl.rows = [];
      } else {
        const whereToks = tokenizeSql(m[2]);
        tbl.rows = tbl.rows.filter((row) => !evalCondTokens(whereToks, { i: 0 }, (ref) => resolveField(row, ref)));
      }
      const deleted = before - tbl.rows.length;
      return { message: `DELETE ${deleted} row(s) from ${tName}.`, columns: tbl.columns.slice(), rows: tbl.rows.slice(0, 15), elapsedMs: performance.now() - start, mutated: true, plan: { summary: 'Delete', totalCost: deleted * 1.4 + before * 0.4, lines: [{ text: `Delete on ${tName}  (rows=${deleted})`, detail: 'MVCC: mark tuple xmax = txid; VACUUM reclaims later' }] } };
    }

    if (cmd !== 'SELECT') {
      throw new Error(`Unsupported SQL statement '${cmd}'. Use SELECT, EXPLAIN, INSERT, UPDATE, DELETE, CREATE TABLE, or DROP TABLE.`);
    }

    // Parse SELECT
    const clauseHits = findClauseIndices(tokens, ['FROM', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET']);
    const getIdx = (kw, after = 0) => {
      const hit = clauseHits.find((h) => h.kw === kw && h.idx >= after);
      return hit ? hit.idx : -1;
    };
    const fromIdx = getIdx('FROM', 1);
    if (fromIdx === -1) throw new Error('SELECT requires a FROM clause.');

    let selStart = 1;
    let isDistinct = false;
    if (tokens[selStart] && tokens[selStart].type === 'ID' && tokens[selStart].upper === 'DISTINCT') {
      isDistinct = true;
      selStart++;
    }
    const selToks = tokens.slice(selStart, fromIdx);
    const proj = parseSelectProjection(selToks);

    const endOfFrom = clauseHits.find((h) => h.idx > fromIdx && ['WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET'].includes(h.kw));
    const fromSlice = tokens.slice(fromIdx + 1, endOfFrom ? endOfFrom.idx : tokens.length);

    // Parse FROM + JOINs
    let fi = 0;
    const baseTable = fromSlice[fi++].value.toLowerCase();
    if (!db.tables[baseTable]) throw new Error(`Unknown table '${baseTable}'.`);
    let baseAlias = baseTable;
    if (fromSlice[fi] && fromSlice[fi].type === 'ID' && !['JOIN', 'INNER', 'LEFT', 'OUTER', 'ON'].includes(fromSlice[fi].upper)) {
      if (fromSlice[fi].upper === 'AS') fi++;
      baseAlias = fromSlice[fi++].value.toLowerCase();
    }
    const joins = [];
    while (fi < fromSlice.length) {
      let jType = 'INNER';
      if (fromSlice[fi].type === 'ID' && fromSlice[fi].upper === 'INNER') { jType = 'INNER'; fi++; }
      else if (fromSlice[fi].type === 'ID' && fromSlice[fi].upper === 'LEFT') {
        jType = 'LEFT';
        fi++;
        if (fromSlice[fi] && fromSlice[fi].upper === 'OUTER') fi++;
      }
      if (!fromSlice[fi] || fromSlice[fi].upper !== 'JOIN') throw new Error('Expected JOIN in FROM clause.');
      fi++;
      const jTable = fromSlice[fi++].value.toLowerCase();
      if (!db.tables[jTable]) throw new Error(`Unknown joined table '${jTable}'.`);
      let jAlias = jTable;
      if (fromSlice[fi] && fromSlice[fi].type === 'ID' && fromSlice[fi].upper !== 'ON') {
        if (fromSlice[fi].upper === 'AS') fi++;
        jAlias = fromSlice[fi++].value.toLowerCase();
      }
      if (!fromSlice[fi] || fromSlice[fi].upper !== 'ON') throw new Error(`Expected ON after JOIN ${jTable}.`);
      fi++;
      const onToks = [];
      while (fi < fromSlice.length && !(fromSlice[fi].type === 'ID' && ['JOIN', 'INNER', 'LEFT'].includes(fromSlice[fi].upper))) {
        onToks.push(fromSlice[fi++]);
      }
      joins.push({ type: jType, table: jTable, alias: jAlias, onToks, onText: onToks.map((t) => t.value).join(' ') });
    }

    // Extract optional clauses
    const sliceClause = (kw, skipExtra = 0) => {
      const hIdx = clauseHits.findIndex((h) => h.kw === kw);
      if (hIdx === -1) return null;
      const startI = clauseHits[hIdx].idx + 1 + skipExtra;
      const endI = hIdx + 1 < clauseHits.length ? clauseHits[hIdx + 1].idx : tokens.length;
      return tokens.slice(startI, endI);
    };
    const whereToks = sliceClause('WHERE');
    const groupToks = sliceClause('GROUP', 1); // skip BY
    const havingToks = sliceClause('HAVING');
    const orderToks = sliceClause('ORDER', 1); // skip BY
    const limitToks = sliceClause('LIMIT');
    const offsetToks = sliceClause('OFFSET');

    // Step 1: Build rows with qualified keys
    const prefixRow = (alias, tableObj, rawRow) => {
      const out = {};
      tableObj.columns.forEach((c) => {
        out[`${alias}.${c}`] = rawRow ? rawRow[c] : null;
        if (out[c] === undefined) out[c] = rawRow ? rawRow[c] : null;
      });
      return out;
    };

    let working = db.tables[baseTable].rows.map((r) => prefixRow(baseAlias, db.tables[baseTable], r));
    const baseRowCount = working.length;

    // Step 2: Joins
    for (const jn of joins) {
      const rightTbl = db.tables[jn.table];
      const next = [];
      for (const lRow of working) {
        let matched = false;
        for (const rRaw of rightTbl.rows) {
          const combined = Object.assign({}, lRow);
          rightTbl.columns.forEach((c) => {
            combined[`${jn.alias}.${c}`] = rRaw[c];
            if (!(c in combined)) combined[c] = rRaw[c];
          });
          if (evalCondTokens(jn.onToks, { i: 0 }, (ref) => resolveField(combined, ref))) {
            next.push(combined);
            matched = true;
          }
        }
        if (jn.type === 'LEFT' && !matched) {
          const combined = Object.assign({}, lRow);
          rightTbl.columns.forEach((c) => {
            combined[`${jn.alias}.${c}`] = null;
            if (!(c in combined)) combined[c] = null;
          });
          next.push(combined);
        }
      }
      working = next;
    }
    const joinedRowCount = working.length;

    // Step 3: WHERE
    if (whereToks && whereToks.length) {
      working = working.filter((row) => evalCondTokens(whereToks, { i: 0 }, (ref) => resolveField(row, ref)));
    }
    const filteredRowCount = working.length;

    // Step 4: GROUP BY / Aggregates / HAVING
    const groupCols = groupToks && groupToks.length ? splitTopLevelCommas(groupToks).map((g) => g.map((t) => t.value).join('')) : [];
    const hasAgg = proj.some((p) => p.kind === 'agg') || Boolean(havingToks);

    let outCols = [];
    let outRows = [];
    if (groupCols.length || hasAgg) {
      const groups = new Map();
      if (groupCols.length) {
        working.forEach((row) => {
          const key = JSON.stringify(groupCols.map((c) => resolveField(row, c)));
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(row);
        });
      } else {
        groups.set('__all__', working);
      }

      const groupedList = [];
      groups.forEach((gRows) => {
        const sample = gRows[0] || {};
        if (havingToks && havingToks.length) {
          const pass = evalCondTokens(havingToks, { i: 0 }, (ref, metaAgg) => {
            if (metaAgg) return computeAggregate(gRows, metaAgg.fn, metaAgg.arg, metaAgg.distinct);
            return resolveField(sample, ref);
          });
          if (!pass) return;
        }
        const rec = {};
        const colNames = [];
        proj.forEach((p) => {
          if (p.kind === 'agg') {
            rec[p.label] = computeAggregate(gRows, p.fn, p.arg, p.distinct);
            colNames.push(p.label);
          } else if (p.kind === 'col') {
            rec[p.label] = resolveField(sample, p.ref);
            colNames.push(p.label);
          } else if (p.kind === 'star') {
            Object.keys(sample).filter((k) => !k.includes('.')).forEach((k) => { rec[k] = sample[k]; colNames.push(k); });
          }
        });
        outCols = colNames;
        groupedList.push(rec);
      });
      outRows = groupedList;
      if (!outCols.length) outCols = proj.map((p) => p.label);
    } else {
      outRows = working.map((row) => {
        const rec = {};
        const cols = [];
        proj.forEach((p) => {
          if (p.kind === 'star') {
            const seen = new Set();
            Object.keys(row).forEach((k) => {
              if (!k.includes('.') && !seen.has(k)) {
                rec[k] = row[k];
                cols.push(k);
                seen.add(k);
              }
            });
            if (!cols.length) {
              Object.keys(row).forEach((k) => { rec[k] = row[k]; cols.push(k); });
            }
          } else if (p.kind === 'tableStar') {
            const pref = p.table.toLowerCase() + '.';
            Object.keys(row).filter((k) => k.toLowerCase().startsWith(pref)).forEach((k) => {
              const short = k.slice(pref.length);
              rec[short] = row[k];
              cols.push(short);
            });
          } else {
            rec[p.label] = resolveField(row, p.ref);
            cols.push(p.label);
          }
        });
        outCols = cols;
        return rec;
      });
      if (!outCols.length && proj.length) outCols = proj.map((p) => p.label);
    }

    // Step 5: DISTINCT
    if (isDistinct) {
      const seen = new Set();
      outRows = outRows.filter((r) => {
        const sig = JSON.stringify(outCols.map((c) => r[c]));
        if (seen.has(sig)) return false;
        seen.add(sig);
        return true;
      });
    }

    // Step 6: ORDER BY
    const orderBy = [];
    if (orderToks && orderToks.length) {
      splitTopLevelCommas(orderToks).forEach((g) => {
        const last = g[g.length - 1];
        let dir = 'ASC';
        let colToks = g;
        if (last && last.type === 'ID' && (last.upper === 'ASC' || last.upper === 'DESC')) {
          dir = last.upper;
          colToks = g.slice(0, -1);
        }
        orderBy.push({ col: colToks.map((t) => t.value).join(''), dir });
      });
      outRows.sort((a, b) => {
        for (const o of orderBy) {
          const av = resolveField(a, o.col);
          const bv = resolveField(b, o.col);
          const cmp = compareVals(av, bv);
          if (cmp !== 0) return o.dir === 'DESC' ? -cmp : cmp;
        }
        return 0;
      });
    }

    const preLimitRows = outRows.length;
    const offset = offsetToks && offsetToks[0] ? Math.max(0, Number(parseLiteral(offsetToks[0])) || 0) : 0;
    const limit = limitToks && limitToks[0] ? Math.max(0, Number(parseLiteral(limitToks[0])) || 0) : null;
    if (offset) outRows = outRows.slice(offset);
    if (limit !== null) outRows = outRows.slice(0, limit);

    const whereText = whereToks ? whereToks.map((t) => t.value).join(' ') : '';
    const estCost = Number((baseRowCount * 1.1 + joins.length * 14 + (hasAgg ? filteredRowCount * 0.8 : 0) + (orderBy.length ? preLimitRows * 0.9 : 0)).toFixed(2));
    const plan = buildExplainPlan({
      baseTable, baseRows: baseRowCount, joinedRows: joinedRowCount, filteredRows: filteredRowCount,
      groupedRows: outRows.length, preLimitRows, finalRows: outRows.length,
      joins, whereText, groupBy: groupCols, hasAgg, hasHaving: Boolean(havingToks), orderBy, distinct: isDistinct, limit, offset, totalCost: estCost
    });

    if (explainOnly) {
      return {
        message: 'EXPLAIN generated (estimated plan, no rows emitted).',
        columns: ['QUERY PLAN'],
        rows: plan.lines.map((l) => ({ 'QUERY PLAN': l.text })),
        plan,
        elapsedMs: performance.now() - start
      };
    }

    return {
      message: `${outRows.length} row(s) returned in ${(performance.now() - start).toFixed(2)} ms`,
      columns: outCols,
      rows: outRows,
      plan,
      elapsedMs: performance.now() - start
    };
  }

  function estimateQueryCost(opts) {
    const rows = opts.rows || 1000000;
    const selectivityPct = Math.max(0.01, Math.min(100, Number(opts.selectivityPct) || 2));
    const rowsPerPage = Math.max(10, Number(opts.rowsPerPage) || 100);
    const cacheHitPct = Math.max(0, Math.min(95, Number(opts.cacheHitPct) || 0));
    const totalPages = Math.ceil(rows / rowsPerPage);
    const matchRows = Math.round(rows * (selectivityPct / 100));

    // Sequential scan: read all pages sequentially (weight 1.0)
    const seqIos = totalPages;
    const seqCost = seqIos * 1.0;

    // B+ Tree Index Scan (height ~3-4) + random heap page fetches (weight 3.2 per random I/O, Mackert-Lohman approximation)
    const btreeHeight = Math.max(2, Math.ceil(Math.log(rows) / Math.log(320)));
    const leafPages = Math.max(1, Math.ceil(matchRows / 350));
    const estHeapPages = Math.round(totalPages * (1 - Math.pow(1 - 1 / totalPages, matchRows)));
    const idxCost = btreeHeight * 2.5 + leafPages * 1.2 + estHeapPages * 3.0;

    // Covering Index-Only Scan: no random heap fetches!
    const covPages = Math.max(1, Math.ceil(matchRows / 220));
    const covCost = btreeHeight * 2.5 + covPages * 1.1;

    const effFactor = 1 - (cacheHitPct / 100) * 0.85;
    const results = [
      { strategy: 'Sequential Scan', pages: seqIos, cost: Math.round(seqCost * effFactor), note: 'Reads entire table sequentially (great for >15% selectivity)' },
      { strategy: 'B+ Tree Index Scan', pages: btreeHeight + leafPages + estHeapPages, cost: Math.round(idxCost * effFactor), note: `${btreeHeight} tree hops + ${leafPages} leaf + ~${estHeapPages.toLocaleString()} random heap reads` },
      { strategy: 'Covering Index-Only', pages: btreeHeight + covPages, cost: Math.round(covCost * effFactor), note: 'Zero heap lookups — all SELECT columns live in the index leaf' }
    ];
    const best = results.reduce((a, b) => (a.cost <= b.cost ? a : b));
    return { rows, selectivityPct, matchRows, totalPages, btreeHeight, results, best: best.strategy };
  }

  /* --------------------------------------------------------------------------
     2. B+ TREE INDEX ENGINE (Order 3 / 4 / 5) WITH LINKED LEAVES
     -------------------------------------------------------------------------- */
  class BPlusTree {
    constructor(order = 4) {
      this.order = order; // max children; max keys = order - 1
      this.maxKeys = order - 1;
      this.root = { id: 1, isLeaf: true, keys: [], children: [], next: null };
      this._nextId = 2;
      this.allKeys = [];
    }
    _newNode(isLeaf) {
      return { id: this._nextId++, isLeaf, keys: [], children: [], next: null };
    }
    insert(key) {
      const k = Number(key);
      if (Number.isNaN(k)) return { ok: false, msg: 'Enter a valid integer key.' };
      if (this.allKeys.includes(k)) return { ok: false, msg: `Key ${k} already exists in B+ Tree.` };
      this.allKeys.push(k);
      this.allKeys.sort((a, b) => a - b);
      const splits = [];
      const res = this._insertRec(this.root, k, splits);
      if (res) {
        const newRoot = this._newNode(false);
        newRoot.keys = [res.sep];
        newRoot.children = [this.root, res.right];
        this.root = newRoot;
        splits.push(`Root split → promoted separator ${res.sep} (height increased to ${this.height()})`);
      }
      return { ok: true, msg: `Inserted ${k}` + (splits.length ? ` (${splits.length} split${splits.length > 1 ? 's' : ''})` : ''), splits };
    }
    _insertRec(node, k, splits) {
      if (node.isLeaf) {
        let i = 0;
        while (i < node.keys.length && node.keys[i] < k) i++;
        node.keys.splice(i, 0, k);
        if (node.keys.length > this.maxKeys) {
          const mid = Math.ceil(node.keys.length / 2);
          const right = this._newNode(true);
          right.keys = node.keys.splice(mid);
          right.next = node.next;
          node.next = right;
          splits.push(`Leaf split → copied up ${right.keys[0]} and linked leaf #${node.id} → #${right.id}`);
          return { sep: right.keys[0], right };
        }
        return null;
      }
      let ci = 0;
      while (ci < node.keys.length && k >= node.keys[ci]) ci++;
      const childRes = this._insertRec(node.children[ci], k, splits);
      if (childRes) {
        node.keys.splice(ci, 0, childRes.sep);
        node.children.splice(ci + 1, 0, childRes.right);
        if (node.keys.length > this.maxKeys) {
          const mid = Math.floor(node.keys.length / 2);
          const sep = node.keys[mid];
          const right = this._newNode(false);
          right.keys = node.keys.splice(mid + 1);
          node.keys.pop(); // remove promoted separator from internal node
          right.children = node.children.splice(mid + 1);
          splits.push(`Internal split → pushed up separator ${sep}`);
          return { sep, right };
        }
      }
      return null;
    }
    delete(key) {
      const k = Number(key);
      const idx = this.allKeys.indexOf(k);
      if (idx === -1) return { ok: false, msg: `Key ${k} not found in index.` };
      const kept = this.allKeys.filter((x) => x !== k);
      this.root = { id: 1, isLeaf: true, keys: [], children: [], next: null };
      this._nextId = 2;
      this.allKeys = [];
      kept.forEach((x) => this.insert(x));
      return { ok: true, msg: `Deleted ${k} (index cleanly rebuilt to maintain balanced invariants).` };
    }
    search(key) {
      const k = Number(key);
      let node = this.root;
      const pathIds = [];
      const trace = [];
      let ios = 0;
      while (node) {
        ios++;
        pathIds.push(node.id);
        if (node.isLeaf) {
          const found = node.keys.includes(k);
          trace.push(`Leaf Page #${node.id} [${node.keys.join(', ')}] → ${found ? `HIT key ${k}!` : `MISS (${k} absent)`}`);
          return { found, pathIds, ios, trace, leafId: node.id };
        }
        let ci = 0;
        while (ci < node.keys.length && k >= node.keys[ci]) ci++;
        trace.push(`Internal Page #${node.id} [${node.keys.join(' | ')}] → follow ptr[${ci}] (${ci === 0 ? `< ${node.keys[0]}` : ci === node.keys.length ? `>= ${node.keys[ci - 1]}` : `${node.keys[ci - 1]}..${node.keys[ci] - 1}`})`);
        node = node.children[ci];
      }
      return { found: false, pathIds, ios, trace };
    }
    rangeScan(low, high) {
      const lo = Number(low), hi = Number(high);
      if (lo > hi) return { results: [], pathIds: [], leafHops: 0, ios: 0, trace: ['Invalid range: low > high'] };
      let node = this.root;
      const pathIds = [];
      const trace = [];
      let ios = 0;
      while (!node.isLeaf) {
        ios++;
        pathIds.push(node.id);
        let ci = 0;
        while (ci < node.keys.length && lo >= node.keys[ci]) ci++;
        trace.push(`Descend Page #${node.id} [${node.keys.join(' | ')}] → child[${ci}] for lo=${lo}`);
        node = node.children[ci];
      }
      const results = [];
      let leafHops = 0;
      while (node) {
        ios++;
        leafHops++;
        pathIds.push(node.id);
        const hits = node.keys.filter((x) => x >= lo && x <= hi);
        results.push(...hits);
        trace.push(`Leaf Page #${node.id} [${node.keys.join(', ')}] → emit [${hits.join(', ') || 'none'}]${node.keys[node.keys.length - 1] > hi ? ' (stop > hi)' : node.next ? ' → follow next leaf link' : ' (end)'}`);
        if (node.keys.length && node.keys[node.keys.length - 1] > hi) break;
        node = node.next;
      }
      return { results, pathIds, leafHops, ios, trace };
    }
    height() {
      let h = 1, n = this.root;
      while (n && !n.isLeaf) { h++; n = n.children[0]; }
      return h;
    }
    levels() {
      const out = [];
      let cur = [this.root];
      while (cur.length) {
        out.push(cur);
        if (cur[0].isLeaf) break;
        const next = [];
        cur.forEach((n) => n.children.forEach((c) => next.push(c)));
        cur = next;
      }
      return out;
    }
  }

  function calcBTreeCapacity({ rows = 10000000, pageSize = 8192, keySize = 8, ptrSize = 6, rowPtrSize = 8 }) {
    const header = 64;
    const usable = Math.max(256, pageSize - header);
    const fanout = Math.max(4, Math.floor(usable / (keySize + ptrSize)));
    const leafEntries = Math.max(4, Math.floor(usable / (keySize + rowPtrSize)));
    const leafPages = Math.ceil(rows / leafEntries);
    let height = 1;
    let levelNodes = leafPages;
    let totalPages = leafPages;
    while (levelNodes > 1) {
      levelNodes = Math.ceil(levelNodes / fanout);
      totalPages += levelNodes;
      height++;
    }
    const sizeMB = (totalPages * pageSize) / (1024 * 1024);
    const maxAtHeight = leafEntries * Math.pow(fanout, height - 1);
    return { fanout, leafEntries, leafPages, height, totalPages, sizeMB: Number(sizeMB.toFixed(2)), maxAtHeight };
  }

  /* --------------------------------------------------------------------------
     3. LSM-TREE & STORAGE ENGINE LAB
     -------------------------------------------------------------------------- */
  class LsmEngine {
    constructor(memLimit = 4) {
      this.memLimit = memLimit;
      this.reset();
    }
    reset() {
      this.wal = [];
      this.memtable = new Map();
      this.l0 = []; // array of SSTables { id, min, max, entries: [[k,v|'__TOMB__']], bloom: Set }
      this.l1 = [];
      this.l2 = [];
      this.nextSst = 1;
      this.seq = 1;
      this.stats = { writes: 0, reads: 0, walWrites: 0, memHits: 0, sstProbes: 0, bloomSkips: 0, compactions: 0, bytesWritten: 0, logicalBytes: 0 };
      this.lastTrace = ['LSM-Tree initialized. MemTable capacity = ' + this.memLimit + ' keys.'];
    }
    put(key, val) {
      const k = String(key).trim();
      const v = String(val).trim() || 'val';
      if (!k) return;
      this.wal.push({ seq: this.seq++, op: 'PUT', key: k, val: v });
      this.memtable.set(k, v);
      this.stats.writes++;
      this.stats.walWrites++;
      this.stats.bytesWritten += (k.length + v.length + 8);
      this.stats.logicalBytes += (k.length + v.length + 8);
      this.lastTrace = [`WAL append LSN#${this.seq - 1}: PUT(${k}, ${v})`, `MemTable insert (sorted Red-Black / SkipList): ${this.memtable.size}/${this.memLimit}`];
      if (this.memtable.size >= this.memLimit) this.flush();
    }
    del(key) {
      const k = String(key).trim();
      if (!k) return;
      this.wal.push({ seq: this.seq++, op: 'TOMBSTONE', key: k, val: '⟂' });
      this.memtable.set(k, '__TOMB__');
      this.stats.writes++;
      this.stats.walWrites++;
      this.stats.bytesWritten += (k.length + 12);
      this.lastTrace = [`WAL append LSN#${this.seq - 1}: DELETE(${k}) [tombstone ⟂]`, 'No in-place disk erase! Tombstone shadows older SSTable entries until compaction.'];
      if (this.memtable.size >= this.memLimit) this.flush();
    }
    _makeSst(entries) {
      const sorted = Array.from(entries).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      return {
        id: 'SST-' + this.nextSst++,
        min: sorted[0][0],
        max: sorted[sorted.length - 1][0],
        entries: sorted,
        bloom: new Set(sorted.map((e) => e[0]))
      };
    }
    flush() {
      if (!this.memtable.size) { this.lastTrace = ['MemTable is empty — nothing to flush.']; return; }
      const sst = this._makeSst(this.memtable.entries());
      this.l0.unshift(sst); // newest first
      this.stats.bytesWritten += sst.entries.reduce((s, [k, v]) => s + k.length + (v === '__TOMB__' ? 0 : v.length) + 8, 0);
      this.memtable.clear();
      this.wal = [];
      this.lastTrace.push(`FLUSH MemTable → Immutable ${sst.id} in L0 [${sst.min}..${sst.max}] (${sst.entries.length} keys), WAL truncated.`);
      if (this.l0.length >= 4) this.lastTrace.push('Hint: L0 has 4+ overlapping SSTables — run Compaction to merge & purge tombstones.');
    }
    compact() {
      if (this.l0.length > 0) {
        const merged = new Map();
        // Apply L1 first (oldest), then L0 oldest -> newest so newest wins
        this.l1.forEach((s) => s.entries.forEach(([k, v]) => merged.set(k, v)));
        this.l0.slice().reverse().forEach((s) => s.entries.forEach(([k, v]) => merged.set(k, v)));
        const keepToL2 = this.l2.length > 0;
        if (!keepToL2) {
          // Purging tombstones only safe at bottom-most level (or if L2 empty)
          for (const [k, v] of Array.from(merged.entries())) if (v === '__TOMB__') merged.delete(k);
        }
        const entries = Array.from(merged.entries()).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
        this.l0 = [];
        this.l1 = [];
        if (entries.length) {
          const chunkSize = 4;
          for (let i = 0; i < entries.length; i += chunkSize) {
            this.l1.push(this._makeSst(entries.slice(i, i + chunkSize)));
          }
        }
        this.stats.compactions++;
        this.stats.bytesWritten += entries.reduce((s, [k, v]) => s + k.length + (v === '__TOMB__' ? 0 : v.length) + 8, 0);
        this.lastTrace = [`COMPACTION L0 → L1 complete: merged into ${this.l1.length} non-overlapping sorted SSTable(s)${!keepToL2 ? ', purged tombstones.' : '.'}`];
        if (this.l1.length >= 3) this._compactL1ToL2();
      } else if (this.l1.length > 0) {
        this._compactL1ToL2();
      } else {
        this.lastTrace = ['Nothing to compact (L0 & L1 are empty). Insert keys and flush first!'];
      }
    }
    _compactL1ToL2() {
      const merged = new Map();
      this.l2.forEach((s) => s.entries.forEach(([k, v]) => merged.set(k, v)));
      this.l1.forEach((s) => s.entries.forEach(([k, v]) => merged.set(k, v)));
      for (const [k, v] of Array.from(merged.entries())) if (v === '__TOMB__') merged.delete(k);
      const entries = Array.from(merged.entries()).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
      this.l1 = [];
      this.l2 = [];
      for (let i = 0; i < entries.length; i += 6) {
        this.l2.push(this._makeSst(entries.slice(i, i + 6)));
      }
      this.stats.compactions++;
      this.stats.bytesWritten += entries.reduce((s, [k, v]) => s + k.length + (v === '__TOMB__' ? 0 : v.length) + 8, 0);
      this.lastTrace.push(`COMPACTION L1 → L2 complete: ${this.l2.length} bottom-level SSTable(s), all tombstones physically reclaimed.`);
    }
    get(key) {
      const k = String(key).trim();
      const trace = [`GET("${k}"):`];
      this.stats.reads++;
      if (this.memtable.has(k)) {
        const v = this.memtable.get(k);
        this.stats.memHits++;
        trace.push(v === '__TOMB__' ? `  1. MemTable HIT → Tombstone ⟂ (key deleted)` : `  1. MemTable HIT → "${v}" (0 disk I/Os!)`);
        this.lastTrace = trace;
        return v === '__TOMB__' ? null : v;
      }
      trace.push('  1. MemTable MISS');
      const levels = [['L0', this.l0], ['L1', this.l1], ['L2', this.l2]];
      for (const [lbl, list] of levels) {
        for (const sst of list) {
          if (k < sst.min || k > sst.max) {
            this.stats.bloomSkips++;
            trace.push(`  - ${lbl} ${sst.id} [${sst.min}..${sst.max}]: skipped (out of range)`);
            continue;
          }
          if (!sst.bloom.has(k)) {
            this.stats.bloomSkips++;
            trace.push(`  - ${lbl} ${sst.id}: Bloom filter says DEFINITELY NOT PRESENT (0 disk reads!)`);
            continue;
          }
          this.stats.sstProbes++;
          const found = sst.entries.find(([ek]) => ek === k);
          if (found) {
            trace.push(`  - ${lbl} ${sst.id}: DISK READ → ${found[1] === '__TOMB__' ? 'TOMBSTONE ⟂ (deleted)' : `FOUND "${found[1]}"`}`);
            this.lastTrace = trace;
            return found[1] === '__TOMB__' ? null : found[1];
          }
        }
      }
      trace.push('  → NOT FOUND across MemTable and all SSTable levels.');
      this.lastTrace = trace;
      return null;
    }
    getMetrics() {
      const totalKeysOnDisk = [...this.l0, ...this.l1, ...this.l2].reduce((s, t) => s + t.entries.length, 0);
      const unique = new Set();
      [...this.memtable.keys()].forEach((k) => unique.add(k));
      [...this.l0, ...this.l1, ...this.l2].forEach((t) => t.entries.forEach(([k, v]) => { if (v !== '__TOMB__') unique.add(k); }));
      const writeAmp = this.stats.logicalBytes ? (this.stats.bytesWritten / this.stats.logicalBytes).toFixed(2) : '1.00';
      const readAmp = Math.max(1, this.l0.length + (this.l1.length ? 1 : 0) + (this.l2.length ? 1 : 0));
      const spaceAmp = unique.size ? ((totalKeysOnDisk + this.memtable.size) / unique.size).toFixed(2) : '1.00';
      return { totalKeysOnDisk, liveKeys: unique.size, writeAmp, readAmp, spaceAmp };
    }
  }

  /* --------------------------------------------------------------------------
     4. NORMALIZATION STEPPER & FUNCTIONAL DEPENDENCY / CANDIDATE KEY ENGINE
     -------------------------------------------------------------------------- */
  const NORM_STEPS = [
    {
      title: 'UNF — Unnormalized Table',
      badge: 'Repeating Groups + Anomalies',
      badgeCls: 'err',
      fds: 'OrderID → Customer, City  |  ProductID → ProductName, Category  |  (OrderID, ProductID) → Qty',
      summary: 'Multi-valued cells (`P1, P2`) violate atomicity. You cannot efficiently index, JOIN, or aggregate individual products without string parsing.',
      anomalies: [
        'Insert Anomaly: Cannot record a new product until someone places an order containing it.',
        'Update Anomaly: Changing Alice’s City requires editing every historical order row.',
        'Delete Anomaly: Deleting the only order containing P4 erases all knowledge of that product.'
      ],
      tables: [
        { name: 'Orders_Raw', cols: ['OrderID', 'Customer', 'City', 'Products (Multi!)', 'DeptHead'], rows: [
          ['101', 'Alice', 'NYC', 'Laptop, Mouse', 'Dr. Rao'],
          ['102', 'Bob', 'LA', 'Laptop', 'Dr. Rao'],
          ['103', 'Alice', 'NYC', 'Keyboard', 'Dr. Lin']
        ]}
      ]
    },
    {
      title: '1NF — First Normal Form (Atomic Values)',
      badge: 'No Repeating Groups',
      badgeCls: 'warn',
      fds: 'Composite PK = (OrderID, ProductID). Partial Dep: OrderID → Customer, City  &  ProductID → ProductName',
      summary: 'Every cell holds a single atomic value and every row is uniquely identified by `(OrderID, ProductID)`. However, non-key attributes depend on only PART of the composite key.',
      anomalies: [
        'Partial Dependency: `Customer` and `City` depend ONLY on `OrderID`, not `ProductID`.',
        'Redundancy: Alice / NYC is repeated once per line item.'
      ],
      tables: [
        { name: 'Orders_1NF', cols: ['OrderID*', 'ProductID*', 'Customer', 'City', 'Price', 'Qty'], rows: [
          ['101', 'P1', 'Alice', 'NYC', '1200', '1'],
          ['101', 'P2', 'Alice', 'NYC', '40', '2'],
          ['102', 'P1', 'Bob', 'LA', '1200', '1'],
          ['103', 'P3', 'Alice', 'NYC', '95', '1']
        ]}
      ]
    },
    {
      title: '2NF — Second Normal Form (Eliminate Partial Dependencies)',
      badge: 'Full Key Dependency',
      badgeCls: 'warn',
      fds: 'Orders(OrderID → Customer, City)  |  Products(ProductID → Price)  |  OrderItems((OrderID, ProductID) → Qty)',
      summary: 'Split off attributes that depend on only part of the composite key. Notice `City` still depends transitively on `Customer`, not directly on `OrderID`!',
      anomalies: [
        'Transitive Dependency remains: `OrderID → Customer → City` creates update anomalies if Alice relocates.'
      ],
      tables: [
        { name: 'Orders', cols: ['OrderID*', 'Customer', 'City'], rows: [['101', 'Alice', 'NYC'], ['102', 'Bob', 'LA'], ['103', 'Alice', 'NYC']] },
        { name: 'Products', cols: ['ProductID*', 'Name', 'Price'], rows: [['P1', 'Laptop', '1200'], ['P2', 'Mouse', '40'], ['P3', 'Keyboard', '95']] },
        { name: 'OrderItems', cols: ['OrderID*', 'ProductID*', 'Qty'], rows: [['101', 'P1', '1'], ['101', 'P2', '2'], ['102', 'P1', '1'], ['103', 'P3', '1']] }
      ]
    },
    {
      title: '3NF — Third Normal Form (Eliminate Transitive Dependencies)',
      badge: 'Standard OLTP Design',
      badgeCls: 'ok',
      fds: 'Every non-prime attribute depends on the key, the whole key, and nothing but the key.',
      summary: 'Extract `Customers` so `City` is stored exactly once per customer. 3NF guarantees lossless-join AND dependency-preserving decomposition.',
      anomalies: [
        'Zero update/insert/delete anomalies for typical OLTP workloads. Only edge case: overlapping composite candidate keys where a non-key attribute determines part of a key.'
      ],
      tables: [
        { name: 'Customers', cols: ['CustID*', 'Customer', 'City'], rows: [['C1', 'Alice', 'NYC'], ['C2', 'Bob', 'LA']] },
        { name: 'Orders', cols: ['OrderID*', 'CustID (FK)'], rows: [['101', 'C1'], ['102', 'C2'], ['103', 'C1']] },
        { name: 'Products', cols: ['ProductID*', 'Name', 'Price'], rows: [['P1', 'Laptop', '1200'], ['P2', 'Mouse', '40'], ['P3', 'Keyboard', '95']] },
        { name: 'OrderItems', cols: ['OrderID*', 'ProductID*', 'Qty'], rows: [['101', 'P1', '1'], ['101', 'P2', '2'], ['102', 'P1', '1'], ['103', 'P3', '1']] }
      ]
    },
    {
      title: 'BCNF — Boyce-Codd Normal Form',
      badge: 'Strictest FD Form',
      badgeCls: 'ok',
      fds: 'For EVERY non-trivial FD X → Y, X must be a Superkey!',
      summary: 'Classic BCNF violation: in `(Student, Subject, Instructor)`, each Instructor teaches only ONE Subject (`Instructor → Subject`), yet `Instructor` is not a superkey! Split into `StudentInstructor` and `InstructorSubject`.',
      anomalies: [
        'Lossless-join is ALWAYS guaranteed, though rare cases trade off dependency preservation (requiring a JOIN to validate a multi-table FD).'
      ],
      tables: [
        { name: 'InstructorSubject', cols: ['Instructor*', 'Subject'], rows: [['Prof. Lee', 'Databases'], ['Prof. Patel', 'Algorithms'], ['Prof. Roy', 'Databases']] },
        { name: 'StudentEnrollment', cols: ['Student*', 'Instructor*'], rows: [['Alice', 'Prof. Lee'], ['Alice', 'Prof. Patel'], ['Bob', 'Prof. Roy']] }
      ]
    }
  ];

  function parseAttributes(str) {
    return Array.from(new Set(
      String(str || '').toUpperCase().replace(/[^A-Z0-9,\s]/g, '').split(/[\s,]+/).filter(Boolean)
    )).sort();
  }

  function parseFDs(str) {
    const fds = [];
    String(str || '').split(/[;\n,]+/).map((s) => s.trim()).filter(Boolean).forEach((part) => {
      const m = part.match(/^([A-Za-z0-9\s]+?)\s*(?:->|→)\s*([A-Za-z0-9\s]+)$/);
      if (!m) return;
      const lhs = Array.from(new Set(m[1].toUpperCase().replace(/\s+/g, '').split('').filter(Boolean))).sort();
      const rhs = Array.from(new Set(m[2].toUpperCase().replace(/\s+/g, '').split('').filter(Boolean))).sort();
      // If comma-less multi-char single attribute isn't used, split chars (standard textbook A,B,C,D)
      if (lhs.length && rhs.length) fds.push({ lhs, rhs });
    });
    return fds;
  }

  function computeClosure(attrsSet, fds) {
    const closure = new Set(attrsSet);
    const steps = [`Start: {${Array.from(closure).sort().join(', ')}}`];
    let changed = true;
    while (changed) {
      changed = false;
      for (const fd of fds) {
        if (fd.lhs.every((a) => closure.has(a))) {
          const added = fd.rhs.filter((b) => !closure.has(b));
          if (added.length) {
            added.forEach((b) => closure.add(b));
            steps.push(`Apply ${fd.lhs.join('')} → ${fd.rhs.join('')}  ⇒ add {${added.join(', ')}}  ⇒ {${Array.from(closure).sort().join(', ')}}`);
            changed = true;
          }
        }
      }
    }
    return { closure: Array.from(closure).sort(), steps };
  }

  function findCandidateKeys(allAttrs, fds) {
    const rhsAll = new Set();
    fds.forEach((f) => f.rhs.forEach((b) => rhsAll.add(b)));
    // Core attributes that never appear on RHS MUST be in every candidate key
    const core = allAttrs.filter((a) => !rhsAll.has(a));
    const optional = allAttrs.filter((a) => rhsAll.has(a));
    const isSuper = (arr) => computeClosure(arr, fds).closure.length === allAttrs.length;
    if (isSuper(core)) return [core.length ? core : allAttrs];

    const keys = [];
    const maxExtra = Math.min(optional.length, 8);
    // BFS by subset size for minimal candidate keys
    for (let k = 1; k <= maxExtra; k++) {
      const comb = [];
      const gen = (start, cur) => {
        if (cur.length === k) { comb.push(cur.slice()); return; }
        for (let i = start; i < optional.length; i++) {
          cur.push(optional[i]);
          gen(i + 1, cur);
          cur.pop();
        }
      };
      gen(0, []);
      for (const extra of comb) {
        const cand = core.concat(extra).sort();
        if (keys.some((existing) => existing.every((a) => cand.includes(a)))) continue;
        if (isSuper(cand)) keys.push(cand);
      }
    }
    return keys.length ? keys : [allAttrs];
  }

  function analyzeNormalForms(allAttrs, fds) {
    const cks = findCandidateKeys(allAttrs, fds);
    const primeAttrs = new Set();
    cks.forEach((k) => k.forEach((a) => primeAttrs.add(a)));
    const isSuper = (lhs) => computeClosure(lhs, fds).closure.length === allAttrs.length;

    const twoViol = [];
    const threeViol = [];
    const bcnfViol = [];

    fds.forEach((fd) => {
      const nontrivialRhs = fd.rhs.filter((b) => !fd.lhs.includes(b));
      if (!nontrivialRhs.length) return;
      const lhsSuper = isSuper(fd.lhs);
      nontrivialRhs.forEach((b) => {
        const bPrime = primeAttrs.has(b);
        const fdStr = `${fd.lhs.join('')} → ${b}`;
        if (!lhsSuper) bcnfViol.push(fdStr);
        if (!lhsSuper && !bPrime) threeViol.push(fdStr);
        // Partial dep: lhs is a proper subset of some candidate key and b is non-prime
        const isProperSub = cks.some((ck) => fd.lhs.length < ck.length && fd.lhs.every((a) => ck.includes(a)));
        if (isProperSub && !bPrime) twoViol.push(fdStr);
      });
    });

    const highest = bcnfViol.length === 0 ? 'BCNF' : threeViol.length === 0 ? '3NF' : twoViol.length === 0 ? '2NF' : '1NF';
    return { candidateKeys: cks, primeAttrs: Array.from(primeAttrs).sort(), highest, twoViol, threeViol, bcnfViol };
  }

  /* --------------------------------------------------------------------------
     5. ACID, 2PL DEADLOCK, MVCC & BANK TRANSFER ENGINES
     -------------------------------------------------------------------------- */
  class LockManager {
    constructor() { this.reset(); }
    reset() {
      this.holders = { A: [], B: [] }; // [{ tx, mode: 'S'|'X' }]
      this.waiters = []; // [{ tx, row, mode, waitingFor }]
      this.log = ['Lock Manager reset. Row A & Row B are unlocked.'];
      this.deadlockCycle = null;
    }
    request(tx, row, mode) {
      const rowH = this.holders[row];
      const existing = rowH.find((h) => h.tx === tx);
      if (existing && (existing.mode === 'X' || mode === 'S')) {
        this.log.unshift(`${tx} already holds ${existing.mode}-Lock on Row ${row}.`);
        return;
      }
      const others = rowH.filter((h) => h.tx !== tx);
      const conflict = mode === 'X' ? others.length > 0 : others.some((o) => o.mode === 'X');
      if (!conflict) {
        if (existing) existing.mode = 'X'; // lock upgrade
        else rowH.push({ tx, mode });
        this.waiters = this.waiters.filter((w) => !(w.tx === tx && w.row === row));
        this.log.unshift(`GRANT: ${tx} acquired ${mode}-Lock on Row ${row}.`);
      } else {
        const blockers = mode === 'X' ? others.map((o) => o.tx) : others.filter((o) => o.mode === 'X').map((o) => o.tx);
        this.waiters = this.waiters.filter((w) => w.tx !== tx);
        this.waiters.push({ tx, row, mode, waitingFor: Array.from(new Set(blockers)) });
        this.log.unshift(`BLOCK: ${tx} waits for ${mode}-Lock on Row ${row} (held by ${blockers.join(', ')}).`);
      }
      this._detectDeadlock();
    }
    abort(tx) {
      ['A', 'B'].forEach((r) => { this.holders[r] = this.holders[r].filter((h) => h.tx !== tx); });
      this.waiters = this.waiters.filter((w) => w.tx !== tx);
      // Try waking waiters
      const pending = this.waiters.slice();
      this.waiters = [];
      pending.forEach((w) => this.request(w.tx, w.row, w.mode));
      this.log.unshift(`ROLLBACK/ABORT ${tx}: all locks released & blocked transactions re-checked.`);
      this._detectDeadlock();
    }
    _detectDeadlock() {
      const edges = [];
      this.waiters.forEach((w) => w.waitingFor.forEach((b) => edges.push([w.tx, b])));
      const t1ToT2 = edges.some(([a, b]) => a === 'TX1' && b === 'TX2');
      const t2ToT1 = edges.some(([a, b]) => a === 'TX2' && b === 'TX1');
      if (t1ToT2 && t2ToT1) {
        this.deadlockCycle = ['TX1', 'TX2'];
        this.log.unshift('DEADLOCK DETECTED! Cycle TX1 → TX2 → TX1 in Wait-For Graph. Abort one victim to break deadlock.');
      } else {
        this.deadlockCycle = null;
      }
    }
    getEdges() {
      const out = [];
      this.waiters.forEach((w) => w.waitingFor.forEach((b) => out.push({ from: w.tx, to: b, row: w.row, mode: w.mode })));
      return out;
    }
  }

  const MVCC_SCENARIOS = [
    {
      name: 'Snapshot Isolation (Reader Never Blocks Writer)',
      isolation: 'Repeatable Read / Snapshot',
      explain: 'TX1 started at snapshot=100. When TX2 updates balance from $500 → $700 and commits at txid=102, PostgreSQL keeps the OLD tuple (xmin=90, xmax=102) so TX1 keeps reading $500 consistently without any read lock!',
      tuples: [
        { id: 'v1', val: '$500', xmin: 90, xmax: 102, state: 'superseded', note: 'Visible to TX1 (snap=100 < xmax=102)' },
        { id: 'v2', val: '$700', xmin: 102, xmax: '∞', state: 'current', note: 'Visible to TX3 (snap=105 >= xmin=102)' }
      ],
      timeline: [
        { tx: 'TX1 (Read)', snap: 100, start: 0, end: 88, reads: '$500 (v1)', color: '#38bdf8' },
        { tx: 'TX2 (Write)', snap: 102, start: 22, end: 56, reads: 'UPDATE → v2 ($700), COMMIT', color: '#34d399' },
        { tx: 'TX3 (Read)', snap: 105, start: 64, end: 96, reads: '$700 (v2)', color: '#c084fc' }
      ]
    },
    {
      name: 'Uncommitted Write Hidden (Zero Dirty Reads)',
      isolation: 'Read Committed',
      explain: 'TX2 wrote v2 ($250) at txid=110 but has NOT committed yet. TX1 sees xmax=110 is uncommitted, so it safely reads v1 ($900) with zero blocking.',
      tuples: [
        { id: 'v1', val: '$900', xmin: 80, xmax: '110 (active)', state: 'current', note: 'Visible to TX1 & everyone else' },
        { id: 'v2', val: '$250', xmin: '110 (active)', xmax: '∞', state: 'uncommitted', note: 'Hidden until TX2 COMMITs' }
      ],
      timeline: [
        { tx: 'TX2 (Write)', snap: 110, start: 8, end: 82, reads: 'UPDATE → v2 ($250) [IN FLIGHT]', color: '#fbbf24' },
        { tx: 'TX1 (Read)', snap: 111, start: 30, end: 68, reads: '$900 (v1) — no dirty read!', color: '#38bdf8' }
      ]
    },
    {
      name: 'Write-Write Conflict & First-Committer-Wins',
      isolation: 'Repeatable Read (SI)',
      explain: 'Both TX1 and TX2 read v1 ($500) and attempt to update the same row. TX1 commits first and stamps xmax=120. When TX2 tries to commit, PostgreSQL raises `ERROR: could not serialize access due to concurrent update`!',
      tuples: [
        { id: 'v1', val: '$500', xmin: 100, xmax: 120, state: 'superseded', note: 'Locked by TX1 first' },
        { id: 'v2', val: '$400', xmin: 120, xmax: '∞', state: 'current', note: 'TX1 committed winner' },
        { id: 'v3', val: '$300', xmin: '121 (aborted)', xmax: '∞', state: 'aborted', note: 'TX2 rolled back → retry!' }
      ],
      timeline: [
        { tx: 'TX1 (Write)', snap: 120, start: 10, end: 52, reads: 'UPDATE → $400 [COMMIT]', color: '#34d399' },
        { tx: 'TX2 (Write)', snap: 121, start: 22, end: 76, reads: 'UPDATE → CONFLICT [ABORT]', color: '#fb7185' }
      ]
    }
  ];

  /* --------------------------------------------------------------------------
     6. ER MODELING & DIALECT-AWARE DDL GENERATOR
     -------------------------------------------------------------------------- */
  const ER_SCHEMAS = {
    university: {
      name: 'University System (3NF / BCNF)',
      entities: [
        { id: 'departments', x: 30, y: 25, w: 170, h: 105, color: '#818cf8', desc: 'Academic departments owning budgets, courses, and students.', cols: [
          { name: 'id', type: 'INT', pk: true },
          { name: 'name', type: 'VARCHAR(80)', uq: true, notNull: true },
          { name: 'building', type: 'VARCHAR(60)' },
          { name: 'budget', type: 'DECIMAL(12,2)' }
        ]},
        { id: 'students', x: 260, y: 20, w: 185, h: 132, color: '#38bdf8', desc: 'Enrolled students referencing their major department (N:1).', cols: [
          { name: 'id', type: 'INT', pk: true },
          { name: 'name', type: 'VARCHAR(100)', notNull: true },
          { name: 'dept_id', type: 'INT', fk: 'departments(id)', notNull: true },
          { name: 'email', type: 'VARCHAR(120)', uq: true },
          { name: 'gpa', type: 'DECIMAL(3,2)' }
        ]},
        { id: 'courses', x: 540, y: 20, w: 185, h: 118, color: '#c084fc', desc: 'Courses offered by departments.', cols: [
          { name: 'id', type: 'INT', pk: true },
          { name: 'code', type: 'VARCHAR(16)', uq: true, notNull: true },
          { name: 'title', type: 'VARCHAR(120)', notNull: true },
          { name: 'dept_id', type: 'INT', fk: 'departments(id)', notNull: true },
          { name: 'credits', type: 'INT', notNull: true }
        ]},
        { id: 'enrollments', x: 395, y: 175, w: 200, h: 115, color: '#34d399', desc: 'Junction table resolving M:N between students & courses.', cols: [
          { name: 'student_id', type: 'INT', pk: true, fk: 'students(id)' },
          { name: 'course_id', type: 'INT', pk: true, fk: 'courses(id)' },
          { name: 'semester', type: 'VARCHAR(20)', pk: true },
          { name: 'grade', type: 'CHAR(2)' }
        ]},
        { id: 'payments', x: 30, y: 175, w: 185, h: 110, color: '#fbbf24', desc: 'Tuition payments (1:N from students).', cols: [
          { name: 'id', type: 'INT', pk: true },
          { name: 'student_id', type: 'INT', fk: 'students(id)', notNull: true },
          { name: 'amount', type: 'DECIMAL(10,2)', notNull: true },
          { name: 'status', type: 'VARCHAR(20)', notNull: true }
        ]}
      ],
      rels: [
        { from: 'departments', to: 'students', label: '1 : N' },
        { from: 'departments', to: 'courses', label: '1 : N' },
        { from: 'students', to: 'enrollments', label: '1 : N' },
        { from: 'courses', to: 'enrollments', label: '1 : N' },
        { from: 'students', to: 'payments', label: '1 : N' }
      ]
    },
    ecommerce: {
      name: 'E-Commerce Orders (3NF)',
      entities: [
        { id: 'customers', x: 30, y: 30, w: 180, h: 115, color: '#38bdf8', desc: 'Shoppers with unique email login.', cols: [
          { name: 'id', type: 'INT', pk: true },
          { name: 'email', type: 'VARCHAR(120)', uq: true, notNull: true },
          { name: 'full_name', type: 'VARCHAR(100)', notNull: true },
          { name: 'created_at', type: 'TIMESTAMP', notNull: true }
        ]},
        { id: 'orders', x: 280, y: 30, w: 180, h: 115, color: '#fbbf24', desc: 'Order header referencing customer (1:N).', cols: [
          { name: 'id', type: 'INT', pk: true },
          { name: 'customer_id', type: 'INT', fk: 'customers(id)', notNull: true },
          { name: 'status', type: 'VARCHAR(20)', notNull: true },
          { name: 'total_cents', type: 'INT', notNull: true }
        ]},
        { id: 'order_items', x: 525, y: 30, w: 200, h: 120, color: '#34d399', desc: 'M:N junction storing unit_price snapshot at purchase time.', cols: [
          { name: 'order_id', type: 'INT', pk: true, fk: 'orders(id)' },
          { name: 'product_id', type: 'INT', pk: true, fk: 'products(id)' },
          { name: 'qty', type: 'INT', notNull: true },
          { name: 'unit_price_cents', type: 'INT', notNull: true }
        ]},
        { id: 'products', x: 525, y: 185, w: 200, h: 112, color: '#c084fc', desc: 'Catalog items belonging to a category.', cols: [
          { name: 'id', type: 'INT', pk: true },
          { name: 'sku', type: 'VARCHAR(40)', uq: true, notNull: true },
          { name: 'title', type: 'VARCHAR(120)', notNull: true },
          { name: 'category_id', type: 'INT', fk: 'categories(id)', notNull: true }
        ]},
        { id: 'categories', x: 255, y: 195, w: 190, h: 95, color: '#818cf8', desc: 'Self-referencing category tree (parent_id → id).', cols: [
          { name: 'id', type: 'INT', pk: true },
          { name: 'name', type: 'VARCHAR(80)', uq: true, notNull: true },
          { name: 'parent_id', type: 'INT', fk: 'categories(id)' }
        ]}
      ],
      rels: [
        { from: 'customers', to: 'orders', label: '1 : N' },
        { from: 'orders', to: 'order_items', label: '1 : N' },
        { from: 'products', to: 'order_items', label: '1 : N' },
        { from: 'categories', to: 'products', label: '1 : N' }
      ]
    }
  };

  function generateDdl(schemaKey, dialect = 'postgres') {
    const schema = ER_SCHEMAS[schemaKey] || ER_SCHEMAS.university;
    const pkType = dialect === 'postgres' ? 'BIGINT GENERATED BY DEFAULT AS IDENTITY'
      : dialect === 'mysql' ? 'BIGINT AUTO_INCREMENT'
        : 'INTEGER';
    return schema.entities.map((ent) => {
      const pks = ent.cols.filter((c) => c.pk).map((c) => c.name);
      const isComposite = pks.length > 1;
      const lines = ent.cols.map((c) => {
        let typ = c.type;
        if (c.pk && !isComposite && c.name === 'id') typ = pkType;
        if (dialect === 'sqlite' && typ.startsWith('DECIMAL')) typ = 'REAL';
        const parts = [`  ${c.name.padEnd(16)} ${typ}`];
        if (c.notNull && !c.pk) parts.push('NOT NULL');
        if (c.uq) parts.push('UNIQUE');
        if (c.pk && !isComposite) parts.push('PRIMARY KEY');
        if (c.fk && dialect === 'sqlite') parts.push(`REFERENCES ${c.fk}`);
        return parts.join(' ');
      });
      if (isComposite) lines.push(`  PRIMARY KEY (${pks.join(', ')})`);
      if (dialect !== 'sqlite') {
        ent.cols.filter((c) => c.fk).forEach((c) => {
          lines.push(`  FOREIGN KEY (${c.name}) REFERENCES ${c.fk}`);
        });
      }
      const suffix = dialect === 'mysql' ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;' : ';';
      return `CREATE TABLE ${ent.id} (\n${lines.join(',\n')}\n)${suffix}`;
    }).join('\n\n');
  }

  /* --------------------------------------------------------------------------
     7. QUERY EXECUTION & JOIN ALGORITHMS COST ENGINE
     -------------------------------------------------------------------------- */
  function calcJoinCosts({ pagesR = 1000, rowsPerPageR = 50, pagesS = 5000, bufFrames = 52, hasIndexOnS = true }) {
    const M = Math.max(1000, pagesR);
    const N = Math.max(1000, pagesS);
    const pR = M / (M / pagesR); // exact pagesR
    const pS = pagesS;
    const B = Math.max(4, bufFrames);
    const rowsR = pagesR * rowsPerPageR;

    // 1. Tuple-Oriented NLJ: pagesR + (rowsR * pagesS)
    const nljCost = pagesR + rowsR * pagesS;
    // 2. Block Nested Loop Join: pagesR + ceil(pagesR / (B - 2)) * pagesS
    const bnlCost = pagesR + Math.ceil(pagesR / (B - 2)) * pagesS;
    // 3. Index NLJ (probe B+ Tree depth 3 per outer tuple): pagesR + rowsR * 3
    const inljCost = hasIndexOnS ? pagesR + rowsR * 3 : null;
    // 4. Sort-Merge Join (2-pass external merge sort ≈ 4*(M+N) + final merge (M+N) = 5*(M+N) if B^2 > max(M,N))
    const canTwoPassSmj = B * B >= Math.max(pagesR, pagesS);
    const smjPasses = canTwoPassSmj ? 2 : Math.ceil(Math.log(Math.max(pagesR, pagesS) / B) / Math.log(B - 1)) + 1;
    const smjCost = (2 * smjPasses + 1) * (pagesR + pagesS);
    // 5. Classic Grace Hash Join: 3 * (M + N) if B^2 >= min(M,N)
    const canTwoPassHash = B * (B - 1) >= Math.min(pagesR, pagesS);
    const hashCost = canTwoPassHash ? 3 * (pagesR + pagesS) : 5 * (pagesR + pagesS);

    const rows = [
      { algo: 'Nested Loop (Tuple)', ios: nljCost, formula: `R + |R| × S`, bestFor: 'Tiny outer table (< 50 rows)', ok: nljCost < 1e7 },
      { algo: 'Block Nested Loop', ios: bnlCost, formula: `R + ⌈R/(B-2)⌉ × S`, bestFor: 'No indexes, small outer fits in memory' },
      { algo: 'Index Nested Loop', ios: inljCost, formula: hasIndexOnS ? `R + |R| × (depth≈3)` : 'N/A (no index on S)', bestFor: 'Selective outer + B+ Tree index on inner key' },
      { algo: 'Sort-Merge Join', ios: smjCost, formula: `${2 * smjPasses + 1} × (R + S)`, bestFor: 'Pre-sorted inputs or range/inequality joins' },
      { algo: 'Grace Hash Join', ios: hashCost, formula: `${canTwoPassHash ? 3 : 5} × (R + S)`, bestFor: 'Large unsorted equi-joins (R = S)' }
    ];
    const valid = rows.filter((r) => r.ios !== null);
    const winner = valid.reduce((a, b) => (a.ios <= b.ios ? a : b));
    return { rows, winner: winner.algo, canTwoPassHash, canTwoPassSmj, rowsR, pR, pS, B };
  }

  const LOGICAL_ORDER_STEPS = [
    { step: 1, clause: 'FROM', rows: '12,000', desc: 'Load base table `enrollments` pages from buffer pool / disk.' },
    { step: 2, clause: 'ON / JOIN', rows: '12,000', desc: 'Combine matching rows from `students` and `courses`.' },
    { step: 3, clause: 'WHERE', rows: '4,200', desc: 'Filter individual rows BEFORE grouping (cannot use aliases or aggregates!).' },
    { step: 4, clause: 'GROUP BY', rows: '18', desc: 'Bucket surviving rows by `courses.title` (or hash key).' },
    { step: 5, clause: 'HAVING', rows: '9', desc: 'Filter aggregated buckets (e.g., `HAVING COUNT(*) >= 100`).' },
    { step: 6, clause: 'SELECT', rows: '9', desc: 'Evaluate expressions, window functions & assign `AS` aliases.' },
    { step: 7, clause: 'DISTINCT', rows: '9', desc: 'Eliminate duplicate output rows.' },
    { step: 8, clause: 'ORDER BY', rows: '9', desc: 'Sort final result set (aliases ARE visible here!).' },
    { step: 9, clause: 'LIMIT / OFFSET', rows: '5', desc: 'Trim output to requested top-N page slice.' }
  ];

  /* --------------------------------------------------------------------------
     8. REPLICATION, SHARDING & WORKLOAD ADVISOR
     -------------------------------------------------------------------------- */
  class ReplicationSim {
    constructor() { this.reset('async'); }
    reset(mode = 'async') {
      this.mode = mode; // 'sync' | 'semi' | 'async'
      this.lsn = 1;
      this.primaryVal = 'v1 ($100)';
      this.replicaA = { lsn: 1, val: 'v1 ($100)', lagTicks: 0 };
      this.replicaB = { lsn: 1, val: 'v1 ($100)', lagTicks: 0 };
      this.queue = [];
      this.log = [`Cluster started in ${mode.toUpperCase()} replication mode (all nodes at LSN #1).`];
    }
    write(label) {
      this.lsn++;
      this.primaryVal = `v${this.lsn} (${label})`;
      if (this.mode === 'sync') {
        this.replicaA = { lsn: this.lsn, val: this.primaryVal, lagTicks: 0 };
        this.replicaB = { lsn: this.lsn, val: this.primaryVal, lagTicks: 0 };
        this.log.unshift(`SYNC WRITE LSN #${this.lsn}: Committed ONLY after Primary + Replica A + Replica B acked (0 stale window, higher latency).`);
      } else if (this.mode === 'semi') {
        this.replicaA = { lsn: this.lsn, val: this.primaryVal, lagTicks: 0 };
        this.queue.push({ target: 'B', lsn: this.lsn, val: this.primaryVal, delay: 2 });
        this.log.unshift(`SEMI-SYNC WRITE LSN #${this.lsn}: Replica A acked immediately; Replica B queued (lagging 2 ticks).`);
      } else {
        this.queue.push({ target: 'A', lsn: this.lsn, val: this.primaryVal, delay: 1 });
        this.queue.push({ target: 'B', lsn: this.lsn, val: this.primaryVal, delay: 3 });
        this.log.unshift(`ASYNC WRITE LSN #${this.lsn}: Primary committed fast! Both replicas lagging (stale reads possible!).`);
      }
    }
    tick() {
      const next = [];
      let delivered = 0;
      for (const q of this.queue) {
        q.delay--;
        if (q.delay <= 0) {
          if (q.target === 'A' && q.lsn > this.replicaA.lsn) { this.replicaA = { lsn: q.lsn, val: q.val, lagTicks: 0 }; delivered++; }
          if (q.target === 'B' && q.lsn > this.replicaB.lsn) { this.replicaB = { lsn: q.lsn, val: q.val, lagTicks: 0 }; delivered++; }
        } else {
          next.push(q);
        }
      }
      this.queue = next;
      this.log.unshift(delivered ? `Replication tick: delivered ${delivered} WAL frame(s) to replicas.` : 'Replication tick: queue drained / all replicas caught up.');
    }
    readReplica(which) {
      const rep = which === 'A' ? this.replicaA : this.replicaB;
      const stale = rep.lsn < this.lsn;
      this.log.unshift(`READ Replica ${which}: got ${rep.val} (LSN #${rep.lsn}) — ${stale ? `STALE READ! Primary is at LSN #${this.lsn}` : 'FRESH ✓'}`);
      return { stale, rep };
    }
  }

  function simpleHash(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h >>> 0);
  }

  function routeShards(keys, shardCount, strategy) {
    const N = Math.max(2, Math.min(8, Number(shardCount) || 4));
    return keys.map((k) => {
      const h = simpleHash(k);
      let shard = 0;
      let nextShard = 0;
      if (strategy === 'range') {
        const ch = (k.toUpperCase().charCodeAt(0) || 65) - 65;
        shard = Math.min(N - 1, Math.floor((Math.max(0, ch) / 26) * N));
        nextShard = Math.min(N, Math.floor((Math.max(0, ch) / 26) * (N + 1)));
      } else if (strategy === 'hash') {
        shard = h % N;
        nextShard = h % (N + 1);
      } else if (strategy === 'consistent') {
        const ring = h % 360;
        const nodes = [];
        for (let i = 0; i < N; i++) nodes.push({ id: i, pos: Math.round((i * 360) / N) });
        const nodesPlus = [];
        for (let i = 0; i < N + 1; i++) nodesPlus.push({ id: i, pos: Math.round((i * 360) / (N + 1)) });
        const find = (arr) => (arr.find((n) => n.pos >= ring) || arr[0]).id;
        shard = find(nodes);
        nextShard = find(nodesPlus);
      } else {
        // Directory lookup simulates pinned hot tenant
        shard = (k.startsWith('vip') ? 0 : (h % (N - 1)) + 1);
        nextShard = shard;
      }
      return { key: k, shard, nextShard, moved: shard !== nextShard, hash: h % 360 };
    });
  }

  function adviseDatabase({ model, consistency, scale, vector }) {
    const candidates = [
      { name: 'PostgreSQL (+ pgvector)', family: 'Relational / Hybrid', score: 0, why: [] },
      { name: 'MySQL (InnoDB)', family: 'Relational', score: 0, why: [] },
      { name: 'MongoDB', family: 'Document', score: 0, why: [] },
      { name: 'Redis', family: 'Key-Value (In-Mem)', score: 0, why: [] },
      { name: 'Cassandra / ScyllaDB', family: 'Wide-Column (LSM)', score: 0, why: [] },
      { name: 'ClickHouse', family: 'Columnar OLAP', score: 0, why: [] },
      { name: 'Neo4j', family: 'Graph', score: 0, why: [] },
      { name: 'CockroachDB / Spanner', family: 'Distributed NewSQL', score: 0, why: [] },
      { name: 'Qdrant / Pinecone', family: 'Dedicated Vector DB', score: 0, why: [] }
    ];
    const bump = (name, pts, reason) => {
      const c = candidates.find((x) => x.name === name);
      if (c) { c.score += pts; if (reason) c.why.push(reason); }
    };
    if (model === 'relational') { bump('PostgreSQL (+ pgvector)', 4, 'Best SQL + ACID + JSONB'); bump('MySQL (InnoDB)', 3, 'Battle-tested OLTP'); bump('CockroachDB / Spanner', 2, 'Global SQL'); }
    if (model === 'document') { bump('MongoDB', 4, 'Native JSON/BSON documents'); bump('PostgreSQL (+ pgvector)', 2, 'Strong JSONB fallback'); }
    if (model === 'kv') { bump('Redis', 5, 'Sub-ms in-memory KV + TTL'); bump('Cassandra / ScyllaDB', 2, 'High-throughput persistent KV'); }
    if (model === 'graph') { bump('Neo4j', 5, 'Index-free adjacency traversals'); bump('PostgreSQL (+ pgvector)', 1, 'Recursive CTEs for shallow graphs'); }
    if (model === 'analytics') { bump('ClickHouse', 5, 'Columnar SIMD compression'); bump('PostgreSQL (+ pgvector)', 1, 'Fine up to ~50M rows'); }

    if (consistency === 'acid') { bump('PostgreSQL (+ pgvector)', 3, 'Strict Serializable/MVCC'); bump('CockroachDB / Spanner', 3, 'Raft/Paxos distributed ACID'); bump('MySQL (InnoDB)', 2, 'ACID transactions'); }
    if (consistency === 'eventual') { bump('Cassandra / ScyllaDB', 4, 'Leaderless tunable AP availability'); bump('Redis', 2, 'Async replicas'); bump('MongoDB', 1, 'Configurable write concern'); }

    if (scale === 'single') { bump('PostgreSQL (+ pgvector)', 2, 'Simpler ops & zero sharding cost'); bump('MySQL (InnoDB)', 2, 'Fast single-primary'); }
    if (scale === 'massive-write') { bump('Cassandra / ScyllaDB', 4, 'LSM-tree append-only write throughput'); bump('ClickHouse', 3, 'Batch analytical ingestion'); bump('Redis', 2, 'In-memory counters'); }
    if (scale === 'global') { bump('CockroachDB / Spanner', 4, 'Multi-region ACID sharding'); bump('Cassandra / ScyllaDB', 3, 'Active-active multi-DC'); }

    if (vector === 'yes') { bump('Qdrant / Pinecone', 5, 'Purpose-built HNSW ANN + filtering'); bump('PostgreSQL (+ pgvector)', 4, 'Keep vectors transactional with relational rows!'); }

    return candidates.sort((a, b) => b.score - a.score).slice(0, 4);
  }

  /* --------------------------------------------------------------------------
     9. WAL & ARIES CRASH RECOVERY ENGINE
     -------------------------------------------------------------------------- */
  const ARIES_SCENARIOS = {
    standard: {
      name: 'Standard Steal / No-Force Crash',
      desc: 'T1 committed before the crash (its dirty page P2 was NOT flushed yet → REDO needed!). T2 was still active (its dirty page P3 WAS stolen to disk → UNDO needed!).',
      diskPages: { P1: 10, P2: 20, P3: 40 }, // LSN currently on disk
      logs: [
        { lsn: 10, tx: 'T1', type: 'BEGIN', page: '-', desc: 'Start T1' },
        { lsn: 20, tx: 'T1', type: 'UPDATE', page: 'P1', before: '$500', after: '$400', prevLSN: 10, desc: 'Debit Alice $100 (flushed to disk)' },
        { lsn: 30, tx: 'T2', type: 'BEGIN', page: '-', desc: 'Start T2' },
        { lsn: 35, tx: '-', type: 'CHECKPOINT', page: '-', desc: 'Fuzzy checkpoint: ATT={T1,T2}, DPT={P1:20, P2:50}' },
        { lsn: 40, tx: 'T2', type: 'UPDATE', page: 'P3', before: '$900', after: '$200', prevLSN: 30, desc: 'Debit Carol $700 (STOLEN to disk!)' },
        { lsn: 50, tx: 'T1', type: 'UPDATE', page: 'P2', before: '$300', after: '$400', prevLSN: 20, desc: 'Credit Bob $100 (in RAM only!)' },
        { lsn: 60, tx: 'T1', type: 'COMMIT', page: '-', prevLSN: 50, desc: 'T1 WAL flushed (NO-FORCE: P2 still dirty!)' },
        { lsn: 70, tx: 'CRASH', type: 'CRASH', page: '-', desc: 'POWER LOSS! RAM Buffer Pool wiped.' }
      ],
      analysis: {
        att: [{ tx: 'T1', status: 'COMMITTED (Winner)', lastLSN: 60 }, { tx: 'T2', status: 'ACTIVE (Loser → UNDO!)', lastLSN: 40 }],
        dpt: [{ page: 'P2', recLSN: 50, diskLSN: 20 }, { page: 'P3', recLSN: 40, diskLSN: 40 }],
        note: 'Scan forward from CHECKPOINT (LSN 35). T1 reached COMMIT so it is a Winner; T2 never committed so it is a Loser. Smallest recLSN in DPT is 40.'
      },
      redo: [
        'LSN 40 (P3): disk pageLSN=40 >= 40 → SKIP (already durable on disk).',
        'LSN 50 (P2): disk pageLSN=20 < 50 → REDO! Apply $300 → $400 and set P2.pageLSN = 50.',
        'LSN 60 (T1 COMMIT): mark T1 complete.'
      ],
      undo: [
        'Pick highest loser lastLSN = 40 (T2).',
        'Undo LSN 40 on P3: restore Carol $200 → $900, write CLR(undoNextLSN=30, LSN=80).',
        'Follow prevLSN → 30 (T2 BEGIN): write END(T2). Recovery complete — database is 100% consistent!'
      ]
    },
    doubletx: {
      name: 'Multi-Loser Nested Crash',
      desc: 'Two concurrent uncommitted transactions (T2 & T3) touched P2 and P4 while T1 committed. Shows reverse-LSN interleaving undo with CLRs.',
      diskPages: { P1: 15, P2: 45, P4: 55 },
      logs: [
        { lsn: 15, tx: 'T1', type: 'UPDATE', page: 'P1', before: '10', after: '20', desc: 'T1 writes P1 (flushed)' },
        { lsn: 25, tx: 'T1', type: 'COMMIT', page: '-', desc: 'T1 commits durably' },
        { lsn: 30, tx: '-', type: 'CHECKPOINT', page: '-', desc: 'Checkpoint (empty ATT)' },
        { lsn: 40, tx: 'T2', type: 'BEGIN', page: '-', desc: 'Start T2' },
        { lsn: 45, tx: 'T2', type: 'UPDATE', page: 'P2', before: 'A', after: 'B', prevLSN: 40, desc: 'T2 updates P2 (flushed)' },
        { lsn: 50, tx: 'T3', type: 'BEGIN', page: '-', desc: 'Start T3' },
        { lsn: 55, tx: 'T3', type: 'UPDATE', page: 'P4', before: 'X', after: 'Y', prevLSN: 50, desc: 'T3 updates P4 (flushed)' },
        { lsn: 65, tx: 'CRASH', type: 'CRASH', page: '-', desc: 'Kernel panic before T2 or T3 commit!' }
      ],
      analysis: {
        att: [{ tx: 'T2', status: 'ACTIVE (Loser)', lastLSN: 45 }, { tx: 'T3', status: 'ACTIVE (Loser)', lastLSN: 55 }],
        dpt: [{ page: 'P2', recLSN: 45, diskLSN: 45 }, { page: 'P4', recLSN: 55, diskLSN: 55 }],
        note: 'Both T2 and T3 are active at crash. Redo starts from min(recLSN) = 45.'
      },
      redo: [
        'LSN 45 (P2): disk pageLSN=45 >= 45 → SKIP.',
        'LSN 55 (P4): disk pageLSN=55 >= 55 → SKIP.',
        'Database history matches exact crash instant.'
      ],
      undo: [
        'Pop max loser LSN = 55 (T3): restore P4 Y → X, write CLR(LSN=70, undoNext=50).',
        'Pop max loser LSN = 45 (T2): restore P2 B → A, write CLR(LSN=75, undoNext=40).',
        'Write END(T3) and END(T2). All losers cleanly rolled back!'
      ]
    }
  };

  global.DBEngines = {
    createSqlDb,
    runSql,
    estimateQueryCost,
    BPlusTree,
    calcBTreeCapacity,
    LsmEngine,
    NORM_STEPS,
    parseAttributes,
    parseFDs,
    computeClosure,
    findCandidateKeys,
    analyzeNormalForms,
    LockManager,
    MVCC_SCENARIOS,
    ER_SCHEMAS,
    generateDdl,
    calcJoinCosts,
    LOGICAL_ORDER_STEPS,
    ReplicationSim,
    routeShards,
    adviseDatabase,
    ARIES_SCENARIOS
  };
})(window);
