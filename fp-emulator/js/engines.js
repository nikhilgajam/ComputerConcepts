/* ============================================================================
   Functional Programming & Monads Studio — Pure Engines & Law Verifiers
   Exposes window.FPEngines (also CommonJS-friendly for Node VM testing)
   Zero external dependencies, 100% deterministic & offline.
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     0. Core Helpers: deepEqual, id, compose, pipe, curry
     -------------------------------------------------------------------------- */
  function id(x) { return x; }

  function deepEqual(a, b) {
    if (Object.is(a, b)) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
      for (var i = 0; i < a.length; i++) {
        if (!deepEqual(a[i], b[i])) return false;
      }
      return true;
    }
    var ka = Object.keys(a);
    var kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (var j = 0; j < ka.length; j++) {
      var k = ka[j];
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }

  function compose(g, f) {
    return function (x) { return g(f(x)); };
  }

  function pipe() {
    var fns = Array.prototype.slice.call(arguments);
    return function (x) {
      var acc = x;
      for (var i = 0; i < fns.length; i++) acc = fns[i](acc);
      return acc;
    };
  }

  function curry(fn) {
    return function curried() {
      var args = Array.prototype.slice.call(arguments);
      if (args.length >= fn.length) return fn.apply(null, args);
      return function () {
        var more = Array.prototype.slice.call(arguments);
        return curried.apply(null, args.concat(more));
      };
    };
  }

  function fmtVal(v) {
    if (typeof v === 'string') return JSON.stringify(v);
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return String(v);
      return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4)));
    }
    if (typeof v === 'bigint') return v.toString() + 'n';
    if (Array.isArray(v)) {
      if (v.length > 10) return '[' + v.slice(0, 10).map(fmtVal).join(', ') + ', ... (' + v.length + ')]';
      return '[' + v.map(fmtVal).join(', ') + ']';
    }
    if (v && typeof v === 'object') {
      if (v._tag) return showADT(v);
      try { return JSON.stringify(v); } catch (_) { return String(v); }
    }
    return String(v);
  }

  /* --------------------------------------------------------------------------
     1. LAB 1: Currying, Partial Application & Pipe Composer
     -------------------------------------------------------------------------- */
  var PIPELINE_STAGES = [
    {
      id: 'trim', label: 'trim', sig: 'String → String', inType: 'String', outType: 'String',
      desc: 'Removes leading and trailing whitespace without mutating input.',
      fn: function (s) { return String(s).trim(); }
    },
    {
      id: 'lowercase', label: 'lowercase', sig: 'String → String', inType: 'String', outType: 'String',
      desc: 'Normalizes all characters to lowercase.',
      fn: function (s) { return String(s).toLowerCase(); }
    },
    {
      id: 'splitWords', label: 'splitWords', sig: 'String → String[]', inType: 'String', outType: 'String[]',
      desc: 'Splits text on whitespace/punctuation into clean word tokens.',
      fn: function (s) {
        var arr = String(s).split(/[^a-zA-Z0-9]+/).filter(Boolean);
        return arr;
      }
    },
    {
      id: 'filterLong', label: 'filterLong(≥4)', sig: 'String[] → String[]', inType: 'String[]', outType: 'String[]',
      desc: 'Keeps only words with length ≥ minLen (default 4).',
      fn: function (xs, opts) {
        var minLen = (opts && Number.isFinite(opts.minLen)) ? opts.minLen : 4;
        var list = Array.isArray(xs) ? xs : [String(xs)];
        return list.filter(function (w) { return String(w).length >= minLen; });
      }
    },
    {
      id: 'unique', label: 'unique', sig: 'String[] → String[]', inType: 'String[]', outType: 'String[]',
      desc: 'Deduplicates items preserving first occurrence order.',
      fn: function (xs) {
        var list = Array.isArray(xs) ? xs : [xs];
        var seen = Object.create(null);
        return list.filter(function (item) {
          var key = typeof item + ':' + String(item);
          if (seen[key]) return false;
          seen[key] = true;
          return true;
        });
      }
    },
    {
      id: 'sortAlpha', label: 'sortAlpha', sig: 'String[] → String[]', inType: 'String[]', outType: 'String[]',
      desc: 'Returns a new sorted array (never mutates in-place).',
      fn: function (xs) {
        var list = Array.isArray(xs) ? xs.slice() : [String(xs)];
        return list.sort(function (a, b) { return String(a).localeCompare(String(b)); });
      }
    },
    {
      id: 'count', label: 'count', sig: 'T[] → Number', inType: 'String[]', outType: 'Number',
      desc: 'Folds an array (or string length) down to its element count.',
      fn: function (xs) {
        if (Array.isArray(xs)) return xs.length;
        return String(xs).length;
      }
    },
    {
      id: 'join', label: 'join(" · ")', sig: 'String[] → String', inType: 'String[]', outType: 'String',
      desc: 'Concatenates an array back into a single formatted string.',
      fn: function (xs, opts) {
        var sep = (opts && typeof opts.sep === 'string') ? opts.sep : ' · ';
        return Array.isArray(xs) ? xs.join(sep) : String(xs);
      }
    }
  ];

  var STAGE_MAP = Object.create(null);
  PIPELINE_STAGES.forEach(function (st) { STAGE_MAP[st.id] = st; });

  function inferType(v) {
    if (Array.isArray(v)) return 'String[]';
    if (typeof v === 'number') return 'Number';
    return 'String';
  }

  function runPipeline(input, stageIds, opts) {
    var current = typeof input === 'string' ? input : String(input);
    var curType = inferType(current);
    var steps = [{
      id: 'input',
      label: 'input',
      sig: 'Source',
      inType: curType,
      outType: curType,
      outValue: current,
      displayValue: fmtVal(current),
      ok: true,
      warning: null,
      desc: 'Original immutable input value.'
    }];
    var valid = true;

    for (var i = 0; i < stageIds.length; i++) {
      var st = STAGE_MAP[stageIds[i]];
      if (!st) continue;
      var warning = null;
      if (st.inType !== curType) {
        warning = 'Expected ' + st.inType + ', received ' + curType + ' (adapted automatically)';
        valid = false;
      }
      var nextVal = st.fn(current, opts);
      var nextType = inferType(nextVal);
      steps.push({
        id: st.id,
        label: st.label,
        sig: st.sig,
        inType: curType,
        outType: nextType,
        outValue: nextVal,
        displayValue: fmtVal(nextVal),
        ok: !warning,
        warning: warning,
        desc: st.desc
      });
      current = nextVal;
      curType = nextType;
    }

    return {
      input: input,
      steps: steps,
      finalValue: current,
      finalType: curType,
      finalDisplay: fmtVal(current),
      valid: valid,
      expr: 'pipe(' + stageIds.join(', ') + ')(' + fmtVal(input) + ')'
    };
  }

  function traceCurry(a, b, c) {
    var na = Number(a) || 0;
    var nb = Number(b) || 0;
    var nc = Number(c) || 0;
    var add3 = curry(function (x, y, z) { return x + y + z; });
    var step1 = add3(na);
    var step2 = step1(nb);
    var result = step2(nc);
    return {
      a: na, b: nb, c: nc, result: result,
      stages: [
        {
          call: 'add3',
          sig: 'a → (b → (c → Number))',
          arityLeft: 3,
          captured: '∅',
          returns: 'λa. λb. λc. a + b + c',
          isFinal: false
        },
        {
          call: 'add3(' + na + ')',
          sig: 'b → (c → Number)',
          arityLeft: 2,
          captured: '{ a: ' + na + ' }',
          returns: 'λb. λc. ' + na + ' + b + c',
          isFinal: false
        },
        {
          call: 'add3(' + na + ')(' + nb + ')',
          sig: 'c → Number',
          arityLeft: 1,
          captured: '{ a: ' + na + ', b: ' + nb + ' }',
          returns: 'λc. ' + (na + nb) + ' + c',
          isFinal: false
        },
        {
          call: 'add3(' + na + ')(' + nb + ')(' + nc + ')',
          sig: 'Number',
          arityLeft: 0,
          captured: '{ a: ' + na + ', b: ' + nb + ', c: ' + nc + ' }',
          returns: String(result),
          isFinal: true
        }
      ],
      partialExamples: [
        { name: 'addTo' + na, expr: 'const addTo' + na + ' = add3(' + na + ')', sample: 'addTo' + na + '(' + nb + ')(' + nc + ') = ' + result },
        { name: 'add' + na + 'And' + nb, expr: 'const add' + na + 'And' + nb + ' = add3(' + na + ')(' + nb + ')', sample: 'add' + na + 'And' + nb + '(' + nc + ') = ' + result }
      ]
    };
  }

  /* --------------------------------------------------------------------------
     2. ADTs: Maybe, Either, List (Functors & Monads)
     -------------------------------------------------------------------------- */
  function Just(value) { return { _tag: 'Just', value: value }; }
  var NOTHING_SINGLETON = Object.freeze({ _tag: 'Nothing' });
  function Nothing() { return NOTHING_SINGLETON; }

  function Right(value) { return { _tag: 'Right', value: value }; }
  function Left(error) { return { _tag: 'Left', error: error }; }

  function List(values) { return { _tag: 'List', values: Array.isArray(values) ? values.slice() : [values] }; }

  function showADT(m) {
    if (!m || !m._tag) return fmtVal(m);
    if (m._tag === 'Just') return 'Just(' + fmtVal(m.value) + ')';
    if (m._tag === 'Nothing') return 'Nothing';
    if (m._tag === 'Right') return 'Right(' + fmtVal(m.value) + ')';
    if (m._tag === 'Left') return 'Left(' + fmtVal(m.error) + ')';
    if (m._tag === 'List') return 'List(' + fmtVal(m.values) + ')';
    if (m._tag === 'Valid') return 'Valid(' + fmtVal(m.value) + ')';
    if (m._tag === 'Invalid') return 'Invalid(' + fmtVal(m.errors) + ')';
    return String(m);
  }

  var Maybe = {
    of: Just,
    Just: Just,
    Nothing: Nothing,
    map: function (f, m) {
      return m._tag === 'Just' ? Just(f(m.value)) : NOTHING_SINGLETON;
    },
    flatMap: function (f, m) {
      return m._tag === 'Just' ? f(m.value) : NOTHING_SINGLETON;
    },
    eq: deepEqual
  };

  var Either = {
    of: Right,
    Right: Right,
    Left: Left,
    map: function (f, e) {
      return e._tag === 'Right' ? Right(f(e.value)) : e;
    },
    flatMap: function (f, e) {
      return e._tag === 'Right' ? f(e.value) : e;
    },
    eq: deepEqual
  };

  var ListM = {
    of: function (x) { return List([x]); },
    List: List,
    map: function (f, lst) {
      return List(lst.values.map(f));
    },
    flatMap: function (f, lst) {
      var out = [];
      for (var i = 0; i < lst.values.length; i++) {
        var r = f(lst.values[i]);
        for (var j = 0; j < r.values.length; j++) out.push(r.values[j]);
      }
      return List(out);
    },
    eq: deepEqual
  };

  var MONADS = {
    Maybe: Maybe,
    Either: Either,
    List: ListM
  };

  var FUNCTOR_OPS = {
    inc: {
      id: 'inc', label: '+ 1', sig: 'Number → Number',
      fn: function (x) { return typeof x === 'number' ? x + 1 : String(x) + '1'; },
      desc: 'Adds 1 to the wrapped number.'
    },
    dbl: {
      id: 'dbl', label: '× 2', sig: 'Number → Number',
      fn: function (x) { return typeof x === 'number' ? x * 2 : String(x) + String(x); },
      desc: 'Doubles the wrapped value.'
    },
    sq: {
      id: 'sq', label: 'x²', sig: 'Number → Number',
      fn: function (x) { return typeof x === 'number' ? x * x : String(x).length; },
      desc: 'Squares a number (or measures string length).'
    },
    upper: {
      id: 'upper', label: 'toUpper', sig: 'String → String',
      fn: function (x) { return String(x).toUpperCase(); },
      desc: 'Converts text inside the box to uppercase.'
    },
    recip: {
      id: 'recip', label: '1 / x', sig: 'Number → Number',
      fn: function (x) {
        var n = Number(x);
        if (!Number.isFinite(n) || n === 0) return Infinity;
        return Number((1 / n).toFixed(4));
      },
      desc: 'Computes the reciprocal 1 / x (note: safeMaybeRecip avoids Infinity!).'
    }
  };

  function makeFunctorValue(kind, variant, rawVal) {
    if (kind === 'Maybe') {
      return variant === 'empty' ? Nothing() : Just(rawVal);
    }
    if (kind === 'Either') {
      return variant === 'empty' ? Left('ERR_MISSING_VALUE') : Right(rawVal);
    }
    if (kind === 'List') {
      if (variant === 'empty') return List([]);
      return List(Array.isArray(rawVal) ? rawVal : [rawVal]);
    }
    return Just(rawVal);
  }

  function applyFunctorBox(kind, variant, rawVal, opId) {
    var M = MONADS[kind] || Maybe;
    var op = FUNCTOR_OPS[opId] || FUNCTOR_OPS.inc;
    var box = makeFunctorValue(kind, variant, rawVal);
    var skipped = (kind === 'Maybe' && box._tag === 'Nothing') ||
                  (kind === 'Either' && box._tag === 'Left') ||
                  (kind === 'List' && box.values.length === 0);
    var out = M.map(op.fn, box);
    var note;
    if (kind === 'Maybe' && box._tag === 'Nothing') note = 'Nothing is empty — map(' + op.label + ') skips f completely and returns Nothing.';
    else if (kind === 'Either' && box._tag === 'Left') note = 'Left holds an error — map(' + op.label + ') preserves the error untouched.';
    else if (kind === 'List' && box.values.length === 0) note = 'Empty List — map(' + op.label + ') executes 0 times and returns List([]).';
    else if (kind === 'List') note = 'map(' + op.label + ') opens the List box, transforms every element in order, and re-wraps.';
    else note = 'map(' + op.label + ') unboxes the inner value, applies f, and re-wraps inside ' + box._tag + '.';

    return {
      kind: kind,
      before: box,
      after: out,
      beforeStr: showADT(box),
      afterStr: showADT(out),
      skipped: skipped,
      op: op,
      note: note
    };
  }

  function checkFunctorLaws(kind, variant, rawVal, fId, gId) {
    var M = MONADS[kind] || Maybe;
    var fOp = FUNCTOR_OPS[fId] || FUNCTOR_OPS.inc;
    var gOp = FUNCTOR_OPS[gId] || FUNCTOR_OPS.dbl;
    var box = makeFunctorValue(kind, variant, rawVal);

    // Law 1: Identity — map(id)(F) === id(F)
    var idLhs = M.map(id, box);
    var idRhs = id(box);
    var idPass = M.eq(idLhs, idRhs);

    // Law 2: Composition — map(g ∘ f)(F) === map(g)(map(f)(F))
    var compLhs = M.map(compose(gOp.fn, fOp.fn), box);
    var compMid = M.map(fOp.fn, box);
    var compRhs = M.map(gOp.fn, compMid);
    var compPass = M.eq(compLhs, compRhs);

    return {
      kind: kind,
      input: showADT(box),
      allPassed: idPass && compPass,
      identity: {
        name: 'Functor Identity',
        formula: 'map(id)(F) ≡ id(F)',
        lhs: showADT(idLhs),
        rhs: showADT(idRhs),
        pass: idPass
      },
      composition: {
        name: 'Functor Composition',
        formula: 'map(g ∘ f)(F) ≡ map(g)(map(f)(F))',
        lhs: showADT(compLhs),
        mid: showADT(compMid),
        rhs: showADT(compRhs),
        fLabel: fOp.label,
        gLabel: gOp.label,
        pass: compPass
      }
    };
  }

  function checkAllFunctorLaws() {
    var cases = [
      { kind: 'Maybe', variant: 'val', val: 7 },
      { kind: 'Maybe', variant: 'empty', val: 7 },
      { kind: 'Either', variant: 'val', val: 7 },
      { kind: 'Either', variant: 'empty', val: 7 },
      { kind: 'List', variant: 'val', val: [1, 2, 3] },
      { kind: 'List', variant: 'empty', val: [] }
    ];
    var results = cases.map(function (c) {
      return checkFunctorLaws(c.kind, c.variant, c.val, 'inc', 'dbl');
    });
    return {
      allPassed: results.every(function (r) { return r.allPassed; }),
      results: results
    };
  }

  /* --------------------------------------------------------------------------
     3. LAB 3: Monad (flatMap / chain) & Railway-Oriented Programming
     -------------------------------------------------------------------------- */
  var RAILWAY_STAGES = [
    { id: 'parseJSON', label: 'parseJSON', sig: 'String → Either<Err, Obj>' },
    { id: 'validateEmail', label: 'validateEmail', sig: 'Obj → Either<Err, Obj>' },
    { id: 'checkAge', label: 'checkAge', sig: 'Obj → Either<Err, Obj>' },
    { id: 'saveUser', label: 'saveUser', sig: 'Obj → Either<Err, Record>' },
    { id: 'sendWelcome', label: 'sendWelcome', sig: 'Record → Either<Err, Receipt>' }
  ];

  function runRailway(rawJson, failFlags) {
    var flags = failFlags || {};
    var steps = [];
    var current = Either.Right(rawJson);
    var failedAt = null;
    var skippedCount = 0;

    function execStage(id, label, sig, fn) {
      var prevTrack = current._tag === 'Right' ? 'ok' : 'err';
      var inDisplay = showADT(current);
      if (current._tag === 'Left') {
        skippedCount++;
        steps.push({
          id: id,
          label: label,
          sig: sig,
          track: 'skipped',
          prevTrack: prevTrack,
          inVal: inDisplay,
          outVal: inDisplay,
          note: 'Bypassed on Failure track (flatMap skips function body).'
        });
        return;
      }
      var next = fn(current.value);
      current = next;
      if (next._tag === 'Left') {
        failedAt = id;
        steps.push({
          id: id,
          label: label,
          sig: sig,
          track: 'switch',
          prevTrack: prevTrack,
          inVal: inDisplay,
          outVal: showADT(next),
          note: 'Switched to Failure track: ' + next.error
        });
      } else {
        steps.push({
          id: id,
          label: label,
          sig: sig,
          track: 'ok',
          prevTrack: prevTrack,
          inVal: inDisplay,
          outVal: showADT(next),
          note: 'Stayed on Success track.'
        });
      }
    }

    execStage('parseJSON', 'parseJSON', RAILWAY_STAGES[0].sig, function (txt) {
      if (flags.parseJSON) return Either.Left('SyntaxError: forced malformed JSON');
      try {
        var obj = JSON.parse(txt);
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
          return Either.Left('ParseError: expected JSON object');
        }
        return Either.Right(obj);
      } catch (e) {
        return Either.Left('SyntaxError: ' + e.message);
      }
    });

    execStage('validateEmail', 'validateEmail', RAILWAY_STAGES[1].sig, function (u) {
      if (flags.validateEmail) return Either.Left('ValidationError: forced invalid email');
      var email = String(u.email || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return Either.Left('ValidationError: bad email "' + email + '"');
      }
      return Either.Right(Object.assign({}, u, { email: email.toLowerCase() }));
    });

    execStage('checkAge', 'checkAge', RAILWAY_STAGES[2].sig, function (u) {
      if (flags.checkAge) return Either.Left('PolicyError: forced under-18 check failure');
      var age = Number(u.age);
      if (!Number.isFinite(age) || age < 18) {
        return Either.Left('PolicyError: age ' + String(u.age) + ' < 18');
      }
      return Either.Right(Object.assign({}, u, { age: age }));
    });

    execStage('saveUser', 'saveUser', RAILWAY_STAGES[3].sig, function (u) {
      if (flags.saveUser) return Either.Left('DBError: connection refused (forced)');
      return Either.Right(Object.assign({}, u, { id: 'usr_42', saved: true }));
    });

    execStage('sendWelcome', 'sendWelcome', RAILWAY_STAGES[4].sig, function (u) {
      if (flags.sendWelcome) return Either.Left('SMTPError: relay timeout (forced)');
      return Either.Right({ userId: u.id, email: u.email, status: 'sent' });
    });

    return {
      steps: steps,
      finalResult: current,
      finalStr: showADT(current),
      ok: current._tag === 'Right',
      failedAt: failedAt,
      skippedCount: skippedCount
    };
  }

  function getMonadLawFixtures(kind) {
    if (kind === 'Maybe') {
      return {
        x: 6,
        m: Maybe.Just(6),
        f: function (n) { return n > 0 ? Maybe.Just(n * 2) : Maybe.Nothing(); },
        g: function (n) { return n !== 0 ? Maybe.Just(Number((120 / n).toFixed(2))) : Maybe.Nothing(); },
        fDesc: 'n => n > 0 ? Just(n×2) : Nothing',
        gDesc: 'n => n ≠ 0 ? Just(120/n) : Nothing'
      };
    }
    if (kind === 'Either') {
      return {
        x: 6,
        m: Either.Right(6),
        f: function (n) { return n > 0 ? Either.Right(n + 4) : Either.Left('must be > 0'); },
        g: function (n) { return n % 2 === 0 ? Either.Right(n / 2) : Either.Left('must be even'); },
        fDesc: 'n => n > 0 ? Right(n+4) : Left(...)',
        gDesc: 'n => even(n) ? Right(n/2) : Left(...)'
      };
    }
    return {
      x: 3,
      m: List([2, 3]),
      f: function (n) { return List([n, n * 10]); },
      g: function (n) { return List([n - 1, n + 1]); },
      fDesc: 'n => List([n, n×10])',
      gDesc: 'n => List([n-1, n+1])'
    };
  }

  function checkMonadLaws(kind, customM) {
    var M = MONADS[kind] || Maybe;
    var fx = getMonadLawFixtures(kind);
    var m = customM || fx.m;

    // 1. Left Identity: of(x).flatMap(f) === f(x)
    var liLhs = M.flatMap(fx.f, M.of(fx.x));
    var liRhs = fx.f(fx.x);
    var liPass = M.eq(liLhs, liRhs);

    // 2. Right Identity: m.flatMap(of) === m
    var riLhs = M.flatMap(M.of, m);
    var riRhs = m;
    var riPass = M.eq(riLhs, riRhs);

    // 3. Associativity: m.flatMap(f).flatMap(g) === m.flatMap(x => f(x).flatMap(g))
    var asLhs = M.flatMap(fx.g, M.flatMap(fx.f, m));
    var asRhs = M.flatMap(function (v) { return M.flatMap(fx.g, fx.f(v)); }, m);
    var asPass = M.eq(asLhs, asRhs);

    return {
      kind: kind,
      x: fx.x,
      m: showADT(m),
      fDesc: fx.fDesc,
      gDesc: fx.gDesc,
      allPassed: liPass && riPass && asPass,
      leftIdentity: {
        name: 'Left Identity',
        formula: 'of(x).flatMap(f) ≡ f(x)',
        lhs: showADT(liLhs),
        rhs: showADT(liRhs),
        pass: liPass
      },
      rightIdentity: {
        name: 'Right Identity',
        formula: 'm.flatMap(of) ≡ m',
        lhs: showADT(riLhs),
        rhs: showADT(riRhs),
        pass: riPass
      },
      associativity: {
        name: 'Associativity',
        formula: 'm.flatMap(f).flatMap(g) ≡ m.flatMap(x ⇒ f(x).flatMap(g))',
        lhs: showADT(asLhs),
        rhs: showADT(asRhs),
        pass: asPass
      }
    };
  }

  function checkAllMonadLaws() {
    var list = [
      checkMonadLaws('Maybe', Maybe.Just(6)),
      checkMonadLaws('Maybe', Maybe.Nothing()),
      checkMonadLaws('Either', Either.Right(6)),
      checkMonadLaws('Either', Either.Left('ERR')),
      checkMonadLaws('List', List([2, 3])),
      checkMonadLaws('List', List([]))
    ];
    return {
      allPassed: list.every(function (r) { return r.allPassed; }),
      results: list
    };
  }

  /* --------------------------------------------------------------------------
     4. LAB 4: Applicative Functors & Validation Error Accumulation
     -------------------------------------------------------------------------- */
  function Valid(value) { return { _tag: 'Valid', value: value }; }
  function Invalid(errors) { return { _tag: 'Invalid', errors: errors.slice() }; }

  var Validation = {
    of: Valid,
    Valid: Valid,
    Invalid: Invalid,
    map: function (f, v) {
      return v._tag === 'Valid' ? Valid(f(v.value)) : v;
    },
    ap: function (vf, vx) {
      if (vf._tag === 'Valid' && vx._tag === 'Valid') return Valid(vf.value(vx.value));
      var errs = [];
      if (vf._tag === 'Invalid') errs = errs.concat(vf.errors);
      if (vx._tag === 'Invalid') errs = errs.concat(vx.errors);
      return Invalid(errs);
    }
  };

  function ruleEmail(email) {
    var s = String(email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
      return 'Email must be a valid address (e.g. ada@lambda.dev)';
    }
    return null;
  }

  function rulePassword(pw) {
    var s = String(pw || '');
    if (s.length < 8 || !/[0-9]/.test(s) || !/[A-Z]/.test(s)) {
      return 'Password needs ≥8 chars, 1 uppercase letter, and 1 digit';
    }
    return null;
  }

  function ruleAge(age) {
    var n = Number(age);
    if (!Number.isFinite(n) || age === '' || n < 18) {
      return 'Age must be a number ≥ 18';
    }
    return null;
  }

  function validateFormMonad(form) {
    var f = form || {};
    var checks = [];
    var stoppedAt = null;

    var eEmail = ruleEmail(f.email);
    var step1 = eEmail ? Either.Left(eEmail) : Either.Right(String(f.email).trim().toLowerCase());
    checks.push({ field: 'email', ran: true, ok: !eEmail, error: eEmail });
    if (eEmail && !stoppedAt) stoppedAt = 'email';

    var step2 = Either.flatMap(function (emailVal) {
      var ePw = rulePassword(f.password);
      checks.push({ field: 'password', ran: true, ok: !ePw, error: ePw });
      if (ePw) { stoppedAt = 'password'; return Either.Left(ePw); }
      return Either.Right({ email: emailVal, password: '•'.repeat(String(f.password).length) });
    }, step1);
    if (step1._tag === 'Left') checks.push({ field: 'password', ran: false, ok: false, error: 'Skipped (short-circuited)' });

    var step3 = Either.flatMap(function (acc) {
      var eAge = ruleAge(f.age);
      checks.push({ field: 'age', ran: true, ok: !eAge, error: eAge });
      if (eAge) { stoppedAt = 'age'; return Either.Left(eAge); }
      return Either.Right(Object.assign({}, acc, { age: Number(f.age) }));
    }, step2);
    if (step2._tag === 'Left') checks.push({ field: 'age', ran: false, ok: false, error: 'Skipped (short-circuited)' });

    return {
      mode: 'Monad Either (flatMap)',
      ok: step3._tag === 'Right',
      value: step3._tag === 'Right' ? step3.value : null,
      errors: step3._tag === 'Left' ? [step3.error] : [],
      checks: checks,
      stoppedAt: stoppedAt,
      resultStr: showADT(step3)
    };
  }

  function validateFormApplicative(form) {
    var f = form || {};
    var eEmail = ruleEmail(f.email);
    var ePw = rulePassword(f.password);
    var eAge = ruleAge(f.age);

    var vEmail = eEmail ? Invalid([eEmail]) : Valid(String(f.email).trim().toLowerCase());
    var vPw = ePw ? Invalid([ePw]) : Valid('•'.repeat(String(f.password).length));
    var vAge = eAge ? Invalid([eAge]) : Valid(Number(f.age));

    var makeUser = curry(function (email, password, age) {
      return { email: email, password: password, age: age };
    });

    var res = Validation.ap(
      Validation.ap(
        Validation.ap(Validation.of(makeUser), vEmail),
        vPw
      ),
      vAge
    );

    return {
      mode: 'Applicative Validation (ap)',
      ok: res._tag === 'Valid',
      value: res._tag === 'Valid' ? res.value : null,
      errors: res._tag === 'Invalid' ? res.errors : [],
      checks: [
        { field: 'email', ran: true, ok: !eEmail, error: eEmail },
        { field: 'password', ran: true, ok: !ePw, error: ePw },
        { field: 'age', ran: true, ok: !eAge, error: eAge }
      ],
      stoppedAt: null,
      resultStr: showADT(res)
    };
  }

  function compareValidation(form) {
    return {
      form: form,
      monad: validateFormMonad(form),
      applicative: validateFormApplicative(form)
    };
  }

  /* --------------------------------------------------------------------------
     5. LAB 5: Immutable Data & Persistent Structural Sharing Tree
     -------------------------------------------------------------------------- */
  function createNodeFactory() {
    var nextId = 1;
    return function makeNode(props) {
      var node = Object.assign({ id: nextId++ }, props);
      return Object.freeze(node);
    };
  }

  function collectNodes(root, out) {
    if (!root) return out;
    out[root.id] = root;
    if (root.left) collectNodes(root.left, out);
    if (root.right) collectNodes(root.right, out);
    if (root.next) collectNodes(root.next, out);
    return out;
  }

  function pbstInsert(node, key, ver, makeNode) {
    if (!node) return makeNode({ kind: 'bst', key: key, ver: ver, left: null, right: null });
    if (key === node.key) return node;
    if (key < node.key) {
      var newLeft = pbstInsert(node.left, key, ver, makeNode);
      if (newLeft === node.left) return node;
      return makeNode({ kind: 'bst', key: node.key, ver: ver, left: newLeft, right: node.right });
    }
    var newRight = pbstInsert(node.right, key, ver, makeNode);
    if (newRight === node.right) return node;
    return makeNode({ kind: 'bst', key: node.key, ver: ver, left: node.left, right: newRight });
  }

  function pbstInOrder(node, acc) {
    var out = acc || [];
    if (!node) return out;
    pbstInOrder(node.left, out);
    out.push(node.key);
    pbstInOrder(node.right, out);
    return out;
  }

  function pvecBuild(arr, ver, makeNode) {
    // Balanced binary radix trie over 8 leaf slots (depth 3 = O(log n) path copying)
    var padded = arr.slice(0, 8);
    while (padded.length < 8) padded.push(0);
    function buildRange(lo, hi, depth) {
      if (hi - lo === 1) {
        return makeNode({ kind: 'leaf', idx: lo, value: padded[lo], ver: ver, left: null, right: null });
      }
      var mid = (lo + hi) >> 1;
      return makeNode({
        kind: 'branch',
        label: '[' + lo + '–' + (hi - 1) + ']',
        ver: ver,
        depth: depth,
        left: buildRange(lo, mid, depth + 1),
        right: buildRange(mid, hi, depth + 1)
      });
    }
    return buildRange(0, 8, 0);
  }

  function pvecSet(node, idx, newVal, lo, hi, ver, makeNode) {
    if (hi - lo === 1) {
      if (node.value === newVal) return node;
      return makeNode({ kind: 'leaf', idx: idx, value: newVal, ver: ver, left: null, right: null });
    }
    var mid = (lo + hi) >> 1;
    if (idx < mid) {
      var nl = pvecSet(node.left, idx, newVal, lo, mid, ver, makeNode);
      if (nl === node.left) return node;
      return makeNode({ kind: 'branch', label: node.label, ver: ver, depth: node.depth, left: nl, right: node.right });
    }
    var nr = pvecSet(node.right, idx, newVal, mid, hi, ver, makeNode);
    if (nr === node.right) return node;
    return makeNode({ kind: 'branch', label: node.label, ver: ver, depth: node.depth, left: node.left, right: nr });
  }

  function pvecToArray(node, acc) {
    var out = acc || [];
    if (!node) return out;
    if (node.kind === 'leaf') out.push(node.value);
    else { pvecToArray(node.left, out); pvecToArray(node.right, out); }
    return out;
  }

  function plistCons(headVal, tail, ver, makeNode) {
    return makeNode({ kind: 'cons', value: headVal, ver: ver, next: tail || null });
  }

  function plistUpdate(node, idx, newVal, ver, makeNode) {
    if (!node) return null;
    if (idx === 0) {
      if (node.value === newVal) return node;
      return makeNode({ kind: 'cons', value: newVal, ver: ver, next: node.next });
    }
    var newNext = plistUpdate(node.next, idx - 1, newVal, ver, makeNode);
    if (newNext === node.next) return node;
    return makeNode({ kind: 'cons', value: node.value, ver: ver, next: newNext });
  }

  function plistToArray(node) {
    var out = [];
    var cur = node;
    while (cur) { out.push(cur.value); cur = cur.next; }
    return out;
  }

  function buildPersistentDemo(mode, ops) {
    var makeNode = createNodeFactory();
    var versions = [];
    var allNodes = Object.create(null);

    if (mode === 'bst') {
      var baseKeys = (ops && ops.base) || [50, 25, 75, 12, 37, 62, 88];
      var ins2 = (ops && Number.isFinite(ops.v2Val)) ? ops.v2Val : 30;
      var ins3 = (ops && Number.isFinite(ops.v3Val)) ? ops.v3Val : 68;

      var r1 = null;
      baseKeys.forEach(function (k) { r1 = pbstInsert(r1, k, 1, makeNode); });
      var r2 = pbstInsert(r1, ins2, 2, makeNode);
      var r3 = pbstInsert(r2, ins3, 3, makeNode);
      versions = [
        { ver: 1, label: 'v1 (base)', root: r1, values: pbstInOrder(r1) },
        { ver: 2, label: 'v2 (+' + ins2 + ')', root: r2, values: pbstInOrder(r2) },
        { ver: 3, label: 'v3 (+' + ins3 + ')', root: r3, values: pbstInOrder(r3) }
      ];
    } else if (mode === 'list') {
      var baseList = (ops && ops.base) || [40, 30, 20, 10];
      var l1 = null;
      for (var i = baseList.length - 1; i >= 0; i--) l1 = plistCons(baseList[i], l1, 1, makeNode);
      var op2Val = (ops && Number.isFinite(ops.v2Val)) ? ops.v2Val : 99;
      var op3Idx = (ops && Number.isFinite(ops.v3Idx)) ? Math.max(0, Math.min(4, ops.v3Idx)) : 1;
      var op3Val = (ops && Number.isFinite(ops.v3Val)) ? ops.v3Val : 77;
      var l2 = plistCons(op2Val, l1, 2, makeNode);
      var l3 = plistUpdate(l2, op3Idx, op3Val, 3, makeNode);
      versions = [
        { ver: 1, label: 'v1 (base)', root: l1, values: plistToArray(l1) },
        { ver: 2, label: 'v2 (cons ' + op2Val + ')', root: l2, values: plistToArray(l2) },
        { ver: 3, label: 'v3 (set[' + op3Idx + ']=' + op3Val + ')', root: l3, values: plistToArray(l3) }
      ];
    } else {
      // Persistent Vector (radix trie, 8 elements)
      var baseArr = (ops && ops.base) || [10, 20, 30, 40, 50, 60, 70, 80];
      var idx2 = (ops && Number.isFinite(ops.v2Idx)) ? Math.max(0, Math.min(7, ops.v2Idx)) : 2;
      var val2 = (ops && Number.isFinite(ops.v2Val)) ? ops.v2Val : 99;
      var idx3 = (ops && Number.isFinite(ops.v3Idx)) ? Math.max(0, Math.min(7, ops.v3Idx)) : 6;
      var val3 = (ops && Number.isFinite(ops.v3Val)) ? ops.v3Val : 42;
      var p1 = pvecBuild(baseArr, 1, makeNode);
      var p2 = pvecSet(p1, idx2, val2, 0, 8, 2, makeNode);
      var p3 = pvecSet(p2, idx3, val3, 0, 8, 3, makeNode);
      versions = [
        { ver: 1, label: 'v1 (base)', root: p1, values: pvecToArray(p1) },
        { ver: 2, label: 'v2 ([' + idx2 + ']=' + val2 + ')', root: p2, values: pvecToArray(p2) },
        { ver: 3, label: 'v3 ([' + idx3 + ']=' + val3 + ')', root: p3, values: pvecToArray(p3) }
      ];
    }

    var mapV1 = collectNodes(versions[0].root, Object.create(null));
    var mapV2 = collectNodes(versions[1].root, Object.create(null));
    var mapV3 = collectNodes(versions[2].root, Object.create(null));
    [mapV1, mapV2, mapV3].forEach(function (mp) {
      Object.keys(mp).forEach(function (k) { allNodes[k] = mp[k]; });
    });

    var sharedV1V2 = [];
    var newInV2 = [];
    Object.keys(mapV2).forEach(function (k) {
      if (mapV1[k] && mapV1[k] === mapV2[k]) sharedV1V2.push(Number(k));
      else newInV2.push(Number(k));
    });

    var sharedV1V3 = [];
    var sharedV2V3 = [];
    var newInV3 = [];
    Object.keys(mapV3).forEach(function (k) {
      if (mapV1[k] && mapV1[k] === mapV3[k]) sharedV1V3.push(Number(k));
      if (mapV2[k] && mapV2[k] === mapV3[k]) sharedV2V3.push(Number(k));
      else newInV3.push(Number(k));
    });

    var naiveTotal = Object.keys(mapV1).length + Object.keys(mapV2).length + Object.keys(mapV3).length;
    var actualTotal = Object.keys(allNodes).length;

    return {
      mode: mode,
      versions: versions,
      allNodes: allNodes,
      stats: {
        nodesV1: Object.keys(mapV1).length,
        nodesV2: Object.keys(mapV2).length,
        nodesV3: Object.keys(mapV3).length,
        sharedV1V2: sharedV1V2,
        newInV2: newInV2,
        sharedV1V3: sharedV1V3,
        sharedV2V3: sharedV2V3,
        newInV3: newInV3,
        actualAllocated: actualTotal,
        naiveFullCopy: naiveTotal,
        savedNodes: naiveTotal - actualTotal,
        savedPct: naiveTotal > 0 ? Math.round(((naiveTotal - actualTotal) / naiveTotal) * 100) : 0,
        exactRefCheck: sharedV1V2.every(function (nid) { return mapV1[nid] === mapV2[nid]; }) &&
                       sharedV2V3.every(function (nid) { return mapV2[nid] === mapV3[nid]; })
      }
    };
  }

  /* --------------------------------------------------------------------------
     6. LAB 6: Map / Filter / Reduce & Transducers Lab
     -------------------------------------------------------------------------- */
  var REDUCED_TAG = '@@fp/reduced';
  function reduced(v) { var o = {}; o[REDUCED_TAG] = true; o.value = v; return o; }
  function isReduced(v) { return Boolean(v && typeof v === 'object' && v[REDUCED_TAG]); }

  function tMap(f) {
    return function (rf) {
      return function (acc, x) { return rf(acc, f(x)); };
    };
  }
  function tFilter(pred) {
    return function (rf) {
      return function (acc, x) { return pred(x) ? rf(acc, x) : acc; };
    };
  }
  function tTake(limit) {
    return function (rf) {
      var seen = 0;
      return function (acc, x) {
        if (seen >= limit) return reduced(acc);
        seen++;
        var next = rf(acc, x);
        return seen >= limit ? reduced(next) : next;
      };
    };
  }

  var TRANSDUCER_STAGES = {
    mul2: { id: 'mul2', kind: 'map', label: 'map(x × 2)', fn: function (x) { return x * 2; } },
    add3: { id: 'add3', kind: 'map', label: 'map(x + 3)', fn: function (x) { return x + 3; } },
    even: { id: 'even', kind: 'filter', label: 'filter(even)', pred: function (x) { return x % 2 === 0; } },
    gt5: { id: 'gt5', kind: 'filter', label: 'filter(> 5)', pred: function (x) { return x > 5; } },
    sq: { id: 'sq', kind: 'map', label: 'map(x²)', fn: function (x) { return x * x; } }
  };

  function buildTransducer(stageIds, takeN) {
    var xforms = [];
    for (var i = 0; i < stageIds.length; i++) {
      var st = TRANSDUCER_STAGES[stageIds[i]];
      if (!st) continue;
      if (st.kind === 'map') xforms.push(tMap(st.fn));
      else xforms.push(tFilter(st.pred));
    }
    if (takeN && takeN > 0) xforms.push(tTake(takeN));
    return function (rf) {
      var out = rf;
      for (var i = xforms.length - 1; i >= 0; i--) out = xforms[i](out);
      return out;
    };
  }

  function compareChainedVsTransducer(nums, stageIds, takeN) {
    var input = Array.isArray(nums) ? nums.slice() : [];
    var activeIds = (stageIds || []).filter(function (k) { return !!TRANSDUCER_STAGES[k]; });
    var useTake = Number(takeN) > 0 ? Math.floor(Number(takeN)) : 0;

    // 1. Chained array methods (allocates intermediate arrays!)
    var intermediateArrays = 0;
    var intermediateElements = 0;
    var chainedVisits = 0;
    var passTrace = [{ label: 'input', count: input.length, sample: input.slice(0, 8) }];
    var cur = input;

    for (var i = 0; i < activeIds.length; i++) {
      var st = TRANSDUCER_STAGES[activeIds[i]];
      chainedVisits += cur.length;
      if (st.kind === 'map') cur = cur.map(st.fn);
      else cur = cur.filter(st.pred);
      intermediateArrays++;
      intermediateElements += cur.length;
      passTrace.push({ label: st.label, count: cur.length, sample: cur.slice(0, 8) });
    }
    if (useTake > 0) {
      chainedVisits += Math.min(cur.length, useTake);
      cur = cur.slice(0, useTake);
      intermediateArrays++;
      intermediateElements += cur.length;
      passTrace.push({ label: 'slice(0,' + useTake + ')', count: cur.length, sample: cur.slice(0, 8) });
    }
    chainedVisits += cur.length;
    var chainedSum = cur.reduce(function (a, b) { return a + b; }, 0);

    // 2. Single-pass composed transducer (0 intermediate arrays!)
    var xform = buildTransducer(activeIds, useTake);
    var tdVisits = 0;
    var tdSteps = [];
    var tdEmitted = 0;
    var tdHalted = false;
    var reducer = xform(function (acc, x) {
      tdEmitted++;
      if (tdSteps.length < 10) tdSteps.push(x);
      return acc + x;
    });
    var tdSum = 0;
    for (var j = 0; j < input.length; j++) {
      tdVisits++;
      var res = reducer(tdSum, input[j]);
      if (isReduced(res)) {
        tdSum = res.value;
        tdHalted = true;
        break;
      }
      tdSum = res;
    }

    // 3. Infinite stream proof (lazy naturals 1, 2, 3, ... halted by take)
    var infLimit = useTake > 0 ? useTake : 5;
    var infXform = buildTransducer(activeIds, infLimit);
    var infItems = [];
    var infPulled = 0;
    var infSum = 0;
    var infReducer = infXform(function (acc, x) {
      infItems.push(x);
      return acc + x;
    });
    var n = 1;
    var guard = 0;
    while (guard < 5000) {
      guard++;
      infPulled++;
      var r = infReducer(infSum, n++);
      if (isReduced(r)) {
        infSum = r.value;
        break;
      }
      infSum = r;
    }

    return {
      resultEqual: chainedSum === tdSum,
      chained: {
        sum: chainedSum,
        outputSample: cur.slice(0, 10),
        intermediateArrays: intermediateArrays,
        intermediateElements: intermediateElements,
        elementVisits: chainedVisits,
        passes: activeIds.length + (useTake > 0 ? 1 : 0) + 1,
        passTrace: passTrace
      },
      transducer: {
        sum: tdSum,
        outputSample: tdSteps,
        emittedCount: tdEmitted,
        intermediateArrays: 0,
        intermediateElements: 0,
        elementVisits: tdVisits,
        haltedEarly: tdHalted,
        passes: 1
      },
      infiniteStream: {
        take: infLimit,
        pulled: infPulled,
        items: infItems,
        sum: infSum,
        terminated: infItems.length === infLimit || guard < 5000
      }
    };
  }

  /* --------------------------------------------------------------------------
     7. LAB 7: Recursion, TCO, Trampoline & Fold (foldl vs foldr)
     -------------------------------------------------------------------------- */
  function done(v) { return { _tramp: 'done', value: v }; }
  function more(thunk) { return { _tramp: 'more', thunk: thunk }; }

  function trampoline(initial) {
    var step = initial;
    var bounces = 0;
    while (step && step._tramp === 'more') {
      bounces++;
      step = step.thunk();
    }
    return {
      value: step && step._tramp === 'done' ? step.value : step,
      bounces: bounces,
      jsMaxStack: 1
    };
  }

  function trampolineSum(n) {
    function loop(k, acc) {
      if (k <= 0) return done(acc);
      return more(function () { return loop(k - 1, acc + k); });
    }
    return trampoline(loop(n, 0));
  }

  function trampolineFact(n) {
    function loop(k, acc) {
      if (k <= 1) return done(acc);
      return more(function () { return loop(k - 1, acc * BigInt(k)); });
    }
    return trampoline(loop(n, 1n));
  }

  function trampolineFib(n) {
    function loop(k, a, b) {
      if (k <= 0) return done(a);
      return more(function () { return loop(k - 1, b, a + b); });
    }
    return trampoline(loop(n, 0n, 1n));
  }

  function traceRecursion(fnName, rawN) {
    var n = Math.max(0, Math.min(fnName === 'fib' ? 9 : 14, Math.floor(Number(rawN) || 0)));
    var naiveFrames = [];
    var naiveMaxDepth = 0;
    var naiveCalls = 0;
    var naiveResult;

    if (fnName === 'sum') {
      (function rec(k, depth) {
        naiveCalls++;
        if (depth > naiveMaxDepth) naiveMaxDepth = depth;
        naiveFrames.push({ depth: depth, call: 'sum(' + k + ')', pending: k > 0 ? k + ' + sum(' + (k - 1) + ')' : '0' });
        if (k <= 0) return 0;
        var v = rec(k - 1, depth + 1);
        return k + v;
      })(n, 1);
      naiveResult = (n * (n + 1)) / 2;
    } else if (fnName === 'fact') {
      (function rec(k, depth) {
        naiveCalls++;
        if (depth > naiveMaxDepth) naiveMaxDepth = depth;
        naiveFrames.push({ depth: depth, call: 'fact(' + k + ')', pending: k > 1 ? k + ' × fact(' + (k - 1) + ')' : '1' });
        if (k <= 1) return 1;
        return k * rec(k - 1, depth + 1);
      })(n, 1);
      naiveResult = trampolineFact(n).value.toString();
    } else {
      naiveResult = (function rec(k, depth) {
        naiveCalls++;
        if (depth > naiveMaxDepth) naiveMaxDepth = depth;
        if (naiveFrames.length < 28) {
          naiveFrames.push({ depth: depth, call: 'fib(' + k + ')', pending: k > 1 ? 'fib(' + (k - 1) + ') + fib(' + (k - 2) + ')' : String(k) });
        }
        if (k <= 1) return k;
        return rec(k - 1, depth + 1) + rec(k - 2, depth + 1);
      })(n, 1);
    }

    var tailFrames = [];
    var tailResult;
    if (fnName === 'sum') {
      var acc = 0;
      for (var k = n; k >= 0; k--) {
        tailFrames.push({ step: n - k + 1, call: 'sumTCO(' + k + ', ' + acc + ')', depth: 1 });
        acc += k;
      }
      tailResult = acc;
    } else if (fnName === 'fact') {
      var fac = 1n;
      var start = Math.max(1, n);
      for (var f = start; f >= 1; f--) {
        tailFrames.push({ step: start - f + 1, call: 'factTCO(' + f + ', ' + fac.toString() + ')', depth: 1 });
        fac *= BigInt(f);
      }
      tailResult = fac.toString();
    } else {
      var a = 0n, b = 1n;
      for (var fi = 0; fi <= n; fi++) {
        tailFrames.push({ step: fi + 1, call: 'fibTCO(' + (n - fi) + ', ' + a.toString() + ', ' + b.toString() + ')', depth: 1 });
        var tmp = a + b;
        a = b;
        b = tmp;
      }
      tailResult = (n === 0 ? 0n : tailFrames[n] ? trampolineFib(n).value : 0n).toString();
    }

    var tramp = fnName === 'sum' ? trampolineSum(n)
      : fnName === 'fact' ? trampolineFact(n)
      : trampolineFib(n);

    return {
      fnName: fnName,
      n: n,
      naive: {
        result: String(naiveResult),
        calls: naiveCalls,
        maxStack: naiveMaxDepth,
        frames: naiveFrames
      },
      tail: {
        result: String(tailResult),
        calls: tailFrames.length,
        maxStack: 1,
        frames: tailFrames
      },
      trampoline: {
        result: typeof tramp.value === 'bigint' ? tramp.value.toString() : String(tramp.value),
        bounces: tramp.bounces,
        jsMaxStack: tramp.jsMaxStack
      }
    };
  }

  function runTrampolineStress(fnName, n) {
    var count = Math.max(1, Math.min(25000, Math.floor(Number(n) || 10000)));
    var res = fnName === 'fact' ? trampolineFact(Math.min(count, 200))
      : fnName === 'fib' ? trampolineFib(Math.min(count, 1000))
      : trampolineSum(count);
    var actualN = fnName === 'fact' ? Math.min(count, 200) : fnName === 'fib' ? Math.min(count, 1000) : count;
    var valStr = typeof res.value === 'bigint' ? res.value.toString() : String(res.value);
    return {
      ok: true,
      fnName: fnName,
      n: actualN,
      bounces: res.bounces,
      jsMaxStack: res.jsMaxStack,
      result: valStr.length > 48 ? valStr.slice(0, 24) + '…' + valStr.slice(-12) + ' (' + valStr.length + ' digits)' : valStr
    };
  }

  function compareFolds(arr, opId) {
    var xs = Array.isArray(arr) && arr.length ? arr.slice() : [10, 4, 2, 1];
    var op = opId || 'sub';
    var sym = op === 'sub' ? '−' : op === 'add' ? '+' : op === 'div' ? '÷' : ':';
    var initVal = op === 'add' ? 0 : op === 'sub' ? 0 : op === 'div' ? 1 : '[]';

    // foldl
    var lAcc = initVal;
    var lExpr = String(initVal);
    var lSteps = [];
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i];
      if (op === 'sub') lAcc = lAcc - x;
      else if (op === 'add') lAcc = lAcc + x;
      else if (op === 'div') lAcc = x !== 0 ? Number((lAcc / x).toFixed(4)) : Infinity;
      else lAcc = lAcc === '[]' ? '[' + x + ']' : '[' + x + ', ' + lAcc.slice(1);
      lExpr = '(' + lExpr + ' ' + sym + ' ' + x + ')';
      lSteps.push({ step: i + 1, x: x, acc: String(lAcc), expr: lExpr });
    }

    // foldr
    var rAcc = initVal;
    var rExpr = String(initVal);
    var rSteps = [];
    for (var j = xs.length - 1; j >= 0; j--) {
      var y = xs[j];
      if (op === 'sub') rAcc = y - rAcc;
      else if (op === 'add') rAcc = y + rAcc;
      else if (op === 'div') rAcc = rAcc !== 0 ? Number((y / rAcc).toFixed(4)) : Infinity;
      else rAcc = rAcc === '[]' ? '[' + y + ']' : '[' + y + ', ' + rAcc.slice(1);
      rExpr = '(' + y + ' ' + sym + ' ' + rExpr + ')';
      rSteps.push({ step: xs.length - j, x: y, acc: String(rAcc), expr: rExpr });
    }

    return {
      input: xs,
      op: op,
      sym: sym,
      init: String(initVal),
      leftResult: String(lAcc),
      rightResult: String(rAcc),
      leftExpr: lExpr,
      rightExpr: rExpr,
      sameResult: String(lAcc) === String(rAcc),
      associative: op === 'add',
      stepsLeft: lSteps,
      stepsRight: rSteps
    };
  }

  /* --------------------------------------------------------------------------
     8. LAB 8: Pure Functions, Referential Transparency & Side Effects (IO/State)
     -------------------------------------------------------------------------- */
  function IO(thunk, desc) {
    return {
      _tag: 'IO',
      desc: desc || 'IO effect',
      unsafeRunIO: function () { return thunk(); },
      map: function (f) {
        return IO(function () { return f(thunk()); }, desc + ' → map(f)');
      },
      flatMap: function (f) {
        return IO(function () { return f(thunk()).unsafeRunIO(); }, desc + ' → flatMap(f)');
      }
    };
  }

  function State(runFn) {
    return {
      _tag: 'State',
      runState: runFn,
      map: function (f) {
        return State(function (s) {
          var pair = runFn(s);
          return [f(pair[0]), pair[1]];
        });
      },
      flatMap: function (f) {
        return State(function (s) {
          var pair = runFn(s);
          return f(pair[0]).runState(pair[1]);
        });
      }
    };
  }

  function checkReferentialTransparency(kind, rawX) {
    var x = Number.isFinite(Number(rawX)) ? Number(rawX) : 5;
    var sharedCounter = 0;
    var logs = [];
    var calls = 0;
    var fn;
    var reason;
    var isPure = false;

    if (kind === 'pure') {
      isPure = true;
      fn = function (n) { calls++; return n * n + 1; };
      reason = 'Output depends solely on input x; no external reads or writes.';
    } else if (kind === 'counter') {
      fn = function (n) { calls++; sharedCounter++; return n + sharedCounter; };
      reason = 'Mutates shared external variable counter++ on every call.';
    } else if (kind === 'random') {
      var seq = [0.17, 0.83, 0.42];
      var idx = 0;
      fn = function (n) { calls++; var r = seq[idx++ % seq.length]; return Math.round((n + r * 10) * 100) / 100; };
      reason = 'Reads nondeterministic entropy (Math.random()) — same input yields different outputs.';
    } else if (kind === 'clock') {
      var ticks = [1700000001, 1700000005, 1700000009];
      var ti = 0;
      fn = function (n) { calls++; return n + (ticks[ti++ % ticks.length] % 100); };
      reason = 'Reads wall clock (Date.now()) — hidden time dependency breaks substitutability.';
    } else {
      fn = function (n) { calls++; logs.push('console.log("called with ' + n + '")'); return n * n + 1; };
      reason = 'Value matches, BUT hidden side effect console.log runs twice vs once!';
    }

    var a1 = fn(x);
    var a2 = fn(x);
    var lhs = Number((a1 + a2).toFixed(4));

    // Reset simulated counter/clock index only? No — evaluate substitution `2 * f(x)` directly.
    if (kind === 'counter') sharedCounter = 0;
    var b1 = fn(x);
    var rhs = Number((2 * b1).toFixed(4));

    var holds = isPure && lhs === rhs && logs.length === 0;
    var valueEq = lhs === rhs;

    // Memoization test (pure only is safe)
    var memoCache = Object.create(null);
    var memoHits = 0;
    var memoMisses = 0;
    function memoFn(n) {
      if (Object.prototype.hasOwnProperty.call(memoCache, n)) {
        memoHits++;
        return memoCache[n];
      }
      memoMisses++;
      var v = fn(n);
      memoCache[n] = v;
      return v;
    }
    var m1 = memoFn(x);
    var m2 = memoFn(x);
    var m3 = memoFn(x + 1);

    return {
      kind: kind,
      x: x,
      isPure: isPure,
      holds: holds,
      valueEq: valueEq,
      lhsCall1: a1,
      lhsCall2: a2,
      lhs: lhs,
      rhsCall: b1,
      rhs: rhs,
      logs: logs,
      calls: calls,
      reason: reason,
      memo: {
        calls: [m1, m2, m3],
        hits: memoHits,
        misses: memoMisses,
        safe: isPure
      }
    };
  }

  function runStateProgram(initialSeed, count) {
    var seed0 = Math.max(1, Math.floor(Number(initialSeed) || 42));
    var n = Math.max(1, Math.min(8, Math.floor(Number(count) || 4)));

    function nextRand() {
      return State(function (s) {
        var nextS = (s * 1103515245 + 12345) & 0x7fffffff;
        var roll = (nextS % 6) + 1;
        return [roll, nextS];
      });
    }

    var state = seed0;
    var steps = [];
    for (var i = 0; i < n; i++) {
      var pair = nextRand().runState(state);
      steps.push({ step: i + 1, seedIn: state, value: pair[0], seedOut: pair[1] });
      state = pair[1];
    }

    return {
      initialSeed: seed0,
      finalSeed: state,
      rolls: steps.map(function (st) { return st.value; }),
      steps: steps
    };
  }

  /* --------------------------------------------------------------------------
     Export
     -------------------------------------------------------------------------- */
  var FPEngines = {
    id: id,
    deepEqual: deepEqual,
    compose: compose,
    pipe: pipe,
    curry: curry,
    fmtVal: fmtVal,
    showADT: showADT,

    // Lab 1
    PIPELINE_STAGES: PIPELINE_STAGES,
    runPipeline: runPipeline,
    traceCurry: traceCurry,

    // Lab 2 & 3 ADTs
    Maybe: Maybe,
    Either: Either,
    ListM: ListM,
    Just: Just,
    Nothing: Nothing,
    Right: Right,
    Left: Left,
    List: List,
    FUNCTOR_OPS: FUNCTOR_OPS,
    applyFunctorBox: applyFunctorBox,
    checkFunctorLaws: checkFunctorLaws,
    checkAllFunctorLaws: checkAllFunctorLaws,

    RAILWAY_STAGES: RAILWAY_STAGES,
    runRailway: runRailway,
    checkMonadLaws: checkMonadLaws,
    checkAllMonadLaws: checkAllMonadLaws,

    // Lab 4
    Validation: Validation,
    Valid: Valid,
    Invalid: Invalid,
    validateFormMonad: validateFormMonad,
    validateFormApplicative: validateFormApplicative,
    compareValidation: compareValidation,

    // Lab 5
    buildPersistentDemo: buildPersistentDemo,

    // Lab 6
    reduced: reduced,
    isReduced: isReduced,
    tMap: tMap,
    tFilter: tFilter,
    tTake: tTake,
    TRANSDUCER_STAGES: TRANSDUCER_STAGES,
    buildTransducer: buildTransducer,
    compareChainedVsTransducer: compareChainedVsTransducer,

    // Lab 7
    done: done,
    more: more,
    trampoline: trampoline,
    trampolineSum: trampolineSum,
    trampolineFact: trampolineFact,
    trampolineFib: trampolineFib,
    traceRecursion: traceRecursion,
    runTrampolineStress: runTrampolineStress,
    compareFolds: compareFolds,

    // Lab 8
    IO: IO,
    State: State,
    checkReferentialTransparency: checkReferentialTransparency,
    runStateProgram: runStateProgram
  };

  global.FPEngines = FPEngines;
  if (typeof module !== 'undefined' && module.exports) module.exports = FPEngines;
})(typeof window !== 'undefined' ? window : globalThis);
