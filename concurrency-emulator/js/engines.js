/* ============================================================================
   Concurrency & Distributed Theory Studio — Exact Simulation Engines
   1. Race Condition & Interleaving Explorer (DFS enumeration + stepper)
   2. Lock-Free Atomics, CAS Retry Loop & ABA Problem (tagged pointers)
   3. CPU Memory Models & Store-Buffer Reordering (SC / TSO / Weak litmus DFS)
   4. Concurrency Models Comparator & Discrete-Event Timeline
   5. Classic Sync Primitives (Barrier, RWLock, Semaphore, Lock Ordering)
   6. Lamport & Vector Clocks Simulator (space-time causality engine)
   7. Two-Phase Commit (2PC) vs Saga Pattern (blocking vs compensation)
   8. CRDTs Lab (G-Counter, PN-Counter, G-Set, OR-Set, LWW-Register + law proof)
   ============================================================================ */
(function (global) {
  'use strict';

  function deepClone(x) {
    return JSON.parse(JSON.stringify(x));
  }

  /* ==========================================================================
     1. RACE CONDITION & INTERLEAVING EXPLORER
     ========================================================================== */
  const RACE_PRESETS = {
    'lost-update': {
      id: 'lost-update',
      name: 'Lost Update (counter++)',
      varName: 'counter',
      initial: 0,
      expected: 2,
      unit: '',
      description: 'Two threads execute counter = counter + 1 compiled into READ → ADD → WRITE without synchronization.',
      t1: [
        { op: 'READ', label: 'r1 = counter', desc: 'Load shared counter into register r1' },
        { op: 'ADD', label: 'r1 = r1 + 1', desc: 'Increment private register r1' },
        { op: 'WRITE', label: 'counter = r1', desc: 'Store r1 back to shared counter' }
      ],
      t2: [
        { op: 'READ', label: 'r2 = counter', desc: 'Load shared counter into register r2' },
        { op: 'ADD', label: 'r2 = r2 + 1', desc: 'Increment private register r2' },
        { op: 'WRITE', label: 'counter = r2', desc: 'Store r2 back to shared counter' }
      ]
    },
    'check-then-act': {
      id: 'check-then-act',
      name: 'Check-Then-Act (Bank Withdraw)',
      varName: 'balance',
      initial: 100,
      expected: 20,
      unit: '$',
      description: 'Two threads each try to withdraw $80 from a $100 account. Non-atomic CHECK → DEDUCT allows double-spending.',
      t1: [
        { op: 'CHECK', amount: 80, label: 'if balance >= 80', desc: 'Check if sufficient funds exist for T1' },
        { op: 'DEDUCT', amount: 80, label: 'balance -= 80', desc: 'Withdraw $80 if check passed' }
      ],
      t2: [
        { op: 'CHECK', amount: 80, label: 'if balance >= 80', desc: 'Check if sufficient funds exist for T2' },
        { op: 'DEDUCT', amount: 80, label: 'balance -= 80', desc: 'Withdraw $80 if check passed' }
      ]
    },
    'mutex': {
      id: 'mutex',
      name: 'Mutex-Protected counter++',
      varName: 'counter',
      initial: 0,
      expected: 2,
      unit: '',
      description: 'Both threads acquire mutex M before entering the critical section. Interleavings still exist, but mutual exclusion eliminates lost updates.',
      t1: [
        { op: 'LOCK', label: 'lock(M)', desc: 'Acquire exclusive mutex M (blocks if held)' },
        { op: 'READ', label: 'r1 = counter', desc: 'Load counter inside critical section' },
        { op: 'ADD', label: 'r1 = r1 + 1', desc: 'Increment private register r1' },
        { op: 'WRITE', label: 'counter = r1', desc: 'Store r1 back to counter' },
        { op: 'UNLOCK', label: 'unlock(M)', desc: 'Release mutex M' }
      ],
      t2: [
        { op: 'LOCK', label: 'lock(M)', desc: 'Acquire exclusive mutex M (blocks if held)' },
        { op: 'READ', label: 'r2 = counter', desc: 'Load counter inside critical section' },
        { op: 'ADD', label: 'r2 = r2 + 1', desc: 'Increment private register r2' },
        { op: 'WRITE', label: 'counter = r2', desc: 'Store r2 back to counter' },
        { op: 'UNLOCK', label: 'unlock(M)', desc: 'Release mutex M' }
      ]
    },
    'atomic-cas': {
      id: 'atomic-cas',
      name: 'Atomic FAA / CAS counter++',
      varName: 'counter',
      initial: 0,
      expected: 2,
      unit: '',
      description: 'Hardware executes Fetch-And-Add (LOCK XADD) or indivisible CAS as a single atomic step. Zero lost updates, zero locks.',
      t1: [
        { op: 'ATOMIC_INC', label: 'atomic_faa(&counter, 1)', desc: 'Indivisible hardware read-modify-write +1' }
      ],
      t2: [
        { op: 'ATOMIC_INC', label: 'atomic_faa(&counter, 1)', desc: 'Indivisible hardware read-modify-write +1' }
      ]
    }
  };

  function createRaceState(presetId) {
    const preset = RACE_PRESETS[presetId] || RACE_PRESETS['lost-update'];
    return {
      presetId: preset.id,
      shared: preset.initial,
      lockOwner: null,
      pc: { t1: 0, t2: 0 },
      regs: { t1: null, t2: null },
      okFlag: { t1: false, t2: false },
      trace: [],
      done: false
    };
  }

  function canStepRace(state, tid) {
    const preset = RACE_PRESETS[state.presetId];
    const key = tid === 1 ? 't1' : 't2';
    const ops = preset[key];
    const pc = state.pc[key];
    if (pc >= ops.length) return { ok: false, reason: 'finished' };
    const inst = ops[pc];
    if (inst.op === 'LOCK' && state.lockOwner !== null && state.lockOwner !== key) {
      return { ok: false, reason: 'blocked-on-mutex' };
    }
    return { ok: true, inst };
  }

  function stepRace(state, tid) {
    const check = canStepRace(state, tid);
    if (!check.ok) return { state, moved: false, reason: check.reason };
    const preset = RACE_PRESETS[state.presetId];
    const key = tid === 1 ? 't1' : 't2';
    const next = deepClone(state);
    const inst = check.inst;
    let detail = '';

    switch (inst.op) {
      case 'LOCK':
        next.lockOwner = key;
        detail = `${key.toUpperCase()} acquired mutex M`;
        break;
      case 'UNLOCK':
        next.lockOwner = null;
        detail = `${key.toUpperCase()} released mutex M`;
        break;
      case 'READ':
        next.regs[key] = next.shared;
        detail = `${key.toUpperCase()} read ${preset.varName}=${next.shared}`;
        break;
      case 'ADD':
        next.regs[key] = (next.regs[key] || 0) + 1;
        detail = `${key.toUpperCase()} computed r${tid}=${next.regs[key]}`;
        break;
      case 'WRITE':
        next.shared = next.regs[key];
        detail = `${key.toUpperCase()} wrote ${preset.varName}=${next.shared}`;
        break;
      case 'CHECK':
        next.okFlag[key] = next.shared >= inst.amount;
        detail = `${key.toUpperCase()} saw ${preset.varName}=${next.shared} → ${next.okFlag[key] ? 'ALLOW' : 'DENY'}`;
        break;
      case 'DEDUCT':
        if (next.okFlag[key]) {
          next.shared -= inst.amount;
          detail = `${key.toUpperCase()} deducted $${inst.amount} → balance=$${next.shared}`;
        } else {
          detail = `${key.toUpperCase()} skipped withdrawal (insufficient funds)`;
        }
        break;
      case 'ATOMIC_INC':
        next.shared += 1;
        detail = `${key.toUpperCase()} atomically incremented ${preset.varName} → ${next.shared}`;
        break;
    }

    next.pc[key] += 1;
    next.trace.push({
      step: next.trace.length + 1,
      tid,
      thread: key.toUpperCase(),
      op: inst.op,
      label: inst.label,
      sharedAfter: next.shared,
      detail
    });
    next.done = next.pc.t1 >= preset.t1.length && next.pc.t2 >= preset.t2.length;
    return { state: next, moved: true, detail };
  }

  function enumerateInterleavings(presetId) {
    const preset = RACE_PRESETS[presetId] || RACE_PRESETS['lost-update'];
    const outcomes = {};
    const samplePaths = {};
    const allPaths = [];
    let total = 0;

    function dfs(st, seq) {
      if (st.done) {
        total += 1;
        const val = st.shared;
        outcomes[val] = (outcomes[val] || 0) + 1;
        if (!samplePaths[val]) samplePaths[val] = st.trace;
        if (allPaths.length < 40) {
          allPaths.push({ seq: seq.slice(), finalVal: val, trace: st.trace });
        }
        return;
      }
      for (const tid of [1, 2]) {
        const res = stepRace(st, tid);
        if (res.moved) {
          seq.push(tid);
          dfs(res.state, seq);
          seq.pop();
        }
      }
    }

    dfs(createRaceState(preset.id), []);
    const summary = Object.keys(outcomes)
      .map(Number)
      .sort((a, b) => a - b)
      .map((val) => ({
        value: val,
        count: outcomes[val],
        pct: total > 0 ? (outcomes[val] / total) * 100 : 0,
        isExpected: val === preset.expected,
        sampleTrace: samplePaths[val]
      }));

    return {
      presetId: preset.id,
      expected: preset.expected,
      total,
      hasRace: summary.some((s) => !s.isExpected),
      summary,
      samplePaths: allPaths
    };
  }

  /* ==========================================================================
     2. LOCK-FREE ATOMICS, CAS RETRY LOOP & ABA PROBLEM
     ========================================================================== */
  function createCasLabState(mode, threadCount) {
    const count = Math.max(2, Math.min(3, threadCount || 3));
    const names = ['T1', 'T2', 'T3'].slice(0, count);
    return {
      mode: mode || 'cas', // 'cas' | 'faa' | 'spinlock'
      shared: 0,
      version: 0,
      lockOwner: null,
      threads: names.map((id) => ({
        id,
        pc: 'IDLE', // IDLE -> READ -> COMPUTED -> DONE
        expected: null,
        desired: null,
        completed: 0,
        retries: 0,
        spins: 0
      })),
      totalOps: 0,
      totalRetries: 0,
      totalSuccesses: 0,
      log: [{ type: 'info', msg: `Initialized ${mode === 'faa' ? 'Atomic FAA' : mode === 'spinlock' ? 'Spinlock' : 'CAS Retry Loop'} with ${count} threads.` }]
    };
  }

  function stepCasThread(state, threadId) {
    const next = deepClone(state);
    const th = next.threads.find((t) => t.id === threadId);
    if (!th) return next;
    next.totalOps += 1;

    if (next.mode === 'faa') {
      const old = next.shared;
      next.shared += 1;
      next.version += 1;
      th.completed += 1;
      next.totalSuccesses += 1;
      next.log.unshift({ type: 'ok', msg: `${th.id}: FAA(&x, 1) returned ${old} → x=${next.shared} (0 retries, wait-free!)` });
      return trimCasLog(next);
    }

    if (next.mode === 'spinlock') {
      if (next.lockOwner === null) {
        next.lockOwner = th.id;
        th.pc = 'LOCKED';
        next.log.unshift({ type: 'info', msg: `${th.id}: acquired spinlock via TAS(&lock, 1)` });
      } else if (next.lockOwner === th.id) {
        next.shared += 1;
        next.version += 1;
        next.lockOwner = null;
        th.pc = 'IDLE';
        th.completed += 1;
        next.totalSuccesses += 1;
        next.log.unshift({ type: 'ok', msg: `${th.id}: incremented x=${next.shared} & released spinlock` });
      } else {
        th.spins += 1;
        next.totalRetries += 1;
        next.log.unshift({ type: 'warn', msg: `${th.id}: SPINNING — lock held by ${next.lockOwner} (wasted CPU cycle)` });
      }
      return trimCasLog(next);
    }

    // CAS retry loop
    if (th.pc === 'IDLE') {
      th.expected = next.shared;
      th.pc = 'READ';
      next.log.unshift({ type: 'info', msg: `${th.id}: loaded expected = ${th.expected}` });
    } else if (th.pc === 'READ') {
      th.desired = th.expected + 1;
      th.pc = 'COMPUTED';
      next.log.unshift({ type: 'info', msg: `${th.id}: prepared desired = ${th.desired} (expecting ${th.expected})` });
    } else {
      if (next.shared === th.expected) {
        next.shared = th.desired;
        next.version += 1;
        th.pc = 'IDLE';
        th.expected = null;
        th.desired = null;
        th.completed += 1;
        next.totalSuccesses += 1;
        next.log.unshift({ type: 'ok', msg: `${th.id}: CAS(&x, ${th.desired - 1}, ${next.shared}) SUCCEEDED! (v${next.version})` });
      } else {
        th.retries += 1;
        next.totalRetries += 1;
        next.log.unshift({ type: 'err', msg: `${th.id}: CAS(&x, ${th.expected}, ${th.desired}) FAILED (saw x=${next.shared}) → retry loop!` });
        th.expected = next.shared;
        th.desired = null;
        th.pc = 'READ';
      }
    }
    return trimCasLog(next);
  }

  function trimCasLog(st) {
    if (st.log.length > 24) st.log = st.log.slice(0, 24);
    return st;
  }

  function buildAbaTrace(versioned) {
    const v = Boolean(versioned);
    return [
      {
        step: 0,
        actor: 'INIT',
        title: 'Initial Treiber Stack',
        head: 'A',
        version: 0,
        stack: ['A', 'B', 'C'],
        freed: [],
        t1Obs: null,
        status: 'info',
        corrupted: false,
        desc: `Shared head points to A${v ? ' (tag v0)' : ''}. Stack chain is A → B → C.`
      },
      {
        step: 1,
        actor: 'T1',
        title: 'T1 Reads head & Preempted',
        head: 'A',
        version: 0,
        stack: ['A', 'B', 'C'],
        freed: [],
        t1Obs: { ptr: 'A', next: 'B', ver: 0 },
        status: 'info',
        corrupted: false,
        desc: `T1 wants to pop head: reads expected = A${v ? ' (v0)' : ''} and next = B. OS preempts T1 right before its CAS!`
      },
      {
        step: 2,
        actor: 'T2',
        title: 'T2 Pops A',
        head: 'B',
        version: 1,
        stack: ['B', 'C'],
        freed: ['A (pool)'],
        t1Obs: { ptr: 'A', next: 'B', ver: 0 },
        status: 'warn',
        corrupted: false,
        desc: `T2 runs uninterrupted: pops A, updates head → B${v ? ' (v1)' : ''}. Node A is returned to the allocator/freelist.`
      },
      {
        step: 3,
        actor: 'T2',
        title: 'T2 Pops B (Frees B!)',
        head: 'C',
        version: 2,
        stack: ['C'],
        freed: ['A (pool)', 'B (FREED!)'],
        t1Obs: { ptr: 'A', next: 'B', ver: 0 },
        status: 'warn',
        corrupted: false,
        desc: `T2 pops B, updates head → C${v ? ' (v2)' : ''}. Node B is FREED and no longer part of the live stack!`
      },
      {
        step: 4,
        actor: 'T2',
        title: 'T2 Pushes Recycled Node A',
        head: 'A',
        version: 3,
        stack: ['A', 'C'],
        freed: ['B (FREED!)'],
        t1Obs: { ptr: 'A', next: 'B', ver: 0 },
        status: 'warn',
        corrupted: false,
        desc: `Allocator reuses address A! T2 pushes A with A.next = C. Head is back to address A${v ? ', but version is now v3!' : ' — indistinguishable from before!'}`
      },
      {
        step: 5,
        actor: 'T1',
        title: v ? 'T1 Tagged CAS Detects ABA & Aborts!' : 'T1 Raw CAS SUCCEEDS — Stack Corrupted!',
        head: v ? 'A' : 'B',
        version: 3,
        stack: v ? ['A', 'C'] : ['B (DANGLING!)'],
        freed: v ? ['B (FREED!)'] : ['C (LEAKED!)'],
        t1Obs: { ptr: 'A', next: 'B', ver: 0 },
        status: v ? 'ok' : 'err',
        corrupted: !v,
        desc: v
          ? 'T1 tries CAS128(&head, (A, v0), (B, v1)). Version mismatch (v3 ≠ v0)! CAS FAILS cleanly — T1 retries and preserves A → C.'
          : 'T1 tries CAS(&head, A, B). Address A MATCHES! CAS sets head → B (FREED MEMORY!) and drops C forever. Classic ABA corruption!'
      }
    ];
  }

  /* ==========================================================================
     3. CPU MEMORY MODELS & STORE-BUFFER REORDERING
     ========================================================================== */
  const LITMUS_TESTS = {
    sb: {
      id: 'sb',
      name: 'Store Buffering (SB)',
      forbiddenUnderSC: '0,0',
      summary: 'Two cores each write their own flag then read the other core’s flag. Under SC both cannot see 0; under x86 TSO and ARM Weak, (0,0) IS observable without a full fence.',
      c0: ['x = 1', 'r1 = y'],
      c1: ['y = 1', 'r2 = x'],
      initial: { x: 0, y: 0 }
    },
    mp: {
      id: 'mp',
      name: 'Message Passing (MP)',
      forbiddenUnderSC: '1,0',
      summary: 'Core 0 writes data x=1 then publishes flag y=1. Core 1 reads flag y then reads data x. TSO forbids (1,0), but Weak/ARM ordering allows seeing flag=1 with stale data x=0!',
      c0: ['x = 1', 'y = 1'],
      c1: ['r1 = y', 'r2 = x'],
      initial: { x: 0, y: 0 }
    }
  };

  function getLitmusPrograms(testId, fence) {
    const f = Boolean(fence);
    if (testId === 'mp') {
      return {
        c0: f
          ? [{ op: 'W', var: 'x', val: 1 }, { op: 'FENCE' }, { op: 'W', var: 'y', val: 1 }]
          : [{ op: 'W', var: 'x', val: 1 }, { op: 'W', var: 'y', val: 1 }],
        c1: f
          ? [{ op: 'R', var: 'y', reg: 'r1' }, { op: 'FENCE' }, { op: 'R', var: 'x', reg: 'r2' }]
          : [{ op: 'R', var: 'y', reg: 'r1' }, { op: 'R', var: 'x', reg: 'r2' }]
      };
    }
    return {
      c0: f
        ? [{ op: 'W', var: 'x', val: 1 }, { op: 'FENCE' }, { op: 'R', var: 'y', reg: 'r1' }]
        : [{ op: 'W', var: 'x', val: 1 }, { op: 'R', var: 'y', reg: 'r1' }],
      c1: f
        ? [{ op: 'W', var: 'y', val: 1 }, { op: 'FENCE' }, { op: 'R', var: 'x', reg: 'r2' }]
        : [{ op: 'W', var: 'y', val: 1 }, { op: 'R', var: 'x', reg: 'r2' }]
    };
  }

  function exploreMemoryModel(testId, model, fence) {
    const meta = LITMUS_TESTS[testId] || LITMUS_TESTS.sb;
    const progs = getLitmusPrograms(meta.id, fence);
    const results = new Map(); // "r1,r2" -> sample trace
    const visited = new Set();

    function readVal(mem, buf, v, mode) {
      if (mode === 'TSO') {
        for (let i = buf.length - 1; i >= 0; i--) {
          if (buf[i].var === v) return buf[i].val;
        }
      }
      return mem[v];
    }

    function stateKey(st) {
      return [
        st.mem.x, st.mem.y,
        st.regs.r1 === null ? '_' : st.regs.r1,
        st.regs.r2 === null ? '_' : st.regs.r2,
        st.done0.join('.'),
        st.done1.join('.'),
        st.buf0.map((b) => b.var + '=' + b.val).join(','),
        st.buf1.map((b) => b.var + '=' + b.val).join(',')
      ].join('|');
    }

    function hasPrior(doneFlags, idx) {
      for (let i = 0; i < idx; i++) {
        if (!doneFlags[i]) return false;
      }
      return true;
    }

    function dfs(st, trace) {
      const allDone = st.done0.every(Boolean) && st.done1.every(Boolean) && st.buf0.length === 0 && st.buf1.length === 0;
      if (allDone) {
        const key = `${st.regs.r1},${st.regs.r2}`;
        if (!results.has(key)) results.set(key, trace.slice());
        return;
      }

      const sk = stateKey(st);
      if (visited.has(sk)) return;
      visited.add(sk);

      // Buffer flushes (TSO = FIFO head only; WEAK = any pending store)
      for (const c of [0, 1]) {
        const buf = c === 0 ? st.buf0 : st.buf1;
        if (buf.length === 0) continue;
        const indices = model === 'TSO' ? [0] : buf.map((_, idx) => idx);
        for (const bi of indices) {
          const next = deepClone(st);
          const nbuf = c === 0 ? next.buf0 : next.buf1;
          const entry = nbuf.splice(bi, 1)[0];
          next.mem[entry.var] = entry.val;
          trace.push(`Flush SB${c}: ${entry.var} ← ${entry.val} (mem now x=${next.mem.x}, y=${next.mem.y})`);
          dfs(next, trace);
          trace.pop();
        }
      }

      // Instruction execution on each core
      for (const c of [0, 1]) {
        const prog = c === 0 ? progs.c0 : progs.c1;
        const doneFlags = c === 0 ? st.done0 : st.done1;
        const buf = c === 0 ? st.buf0 : st.buf1;

        for (let i = 0; i < prog.length; i++) {
          if (doneFlags[i]) continue;
          const inst = prog[i];

          // Ordering constraints per model:
          // SC / TSO: strictly execute in program order (TSO relaxes only via store buffer!)
          if (model === 'SC' || model === 'TSO') {
            if (!hasPrior(doneFlags, i)) continue;
            if (inst.op === 'FENCE' && buf.length > 0) continue;
          } else {
            // WEAK: any non-fence instruction may execute out-of-order unless separated by a FENCE
            const fenceBefore = prog.slice(0, i).findIndex((p, k) => p.op === 'FENCE' && !doneFlags[k]);
            if (fenceBefore !== -1) continue;
            if (inst.op === 'FENCE') {
              if (!hasPrior(doneFlags, i) || buf.length > 0) continue;
            }
          }

          const next = deepClone(st);
          const nDone = c === 0 ? next.done0 : next.done1;
          const nBuf = c === 0 ? next.buf0 : next.buf1;
          nDone[i] = true;

          let note = '';
          if (inst.op === 'FENCE') {
            note = `C${c}: MFENCE/DMB completed (store buffer empty)`;
          } else if (inst.op === 'W') {
            if (model === 'SC') {
              next.mem[inst.var] = inst.val;
              note = `C${c}: Write ${inst.var} = ${inst.val} directly to shared RAM`;
            } else {
              nBuf.push({ var: inst.var, val: inst.val });
              note = `C${c}: Buffered write ${inst.var} = ${inst.val} into SB${c} (not yet globally visible!)`;
            }
          } else if (inst.op === 'R') {
            const val = readVal(next.mem, nBuf, inst.var, model);
            next.regs[inst.reg] = val;
            note = `C${c}: Read ${inst.reg} = ${inst.var} → ${val} (mem ${inst.var}=${next.mem[inst.var]})`;
          }

          trace.push(note);
          dfs(next, trace);
          trace.pop();
        }
      }
    }

    const init = {
      mem: { x: meta.initial.x, y: meta.initial.y },
      regs: { r1: null, r2: null },
      buf0: [],
      buf1: [],
      done0: progs.c0.map(() => false),
      done1: progs.c1.map(() => false)
    };
    dfs(init, []);

    const outcomes = [];
    for (const r1 of [0, 1]) {
      for (const r2 of [0, 1]) {
        const k = `${r1},${r2}`;
        const possible = results.has(k);
        outcomes.push({
          key: k,
          r1,
          r2,
          possible,
          isAnomaly: k === meta.forbiddenUnderSC,
          trace: possible ? results.get(k) : null
        });
      }
    }

    return {
      testId: meta.id,
      model,
      fence: Boolean(fence),
      forbiddenUnderSC: meta.forbiddenUnderSC,
      anomalyObserved: results.has(meta.forbiddenUnderSC),
      outcomes
    };
  }

  /* ==========================================================================
     4. CONCURRENCY MODELS COMPARATOR & TIMELINE
     ========================================================================== */
  const MODEL_META = {
    'single': {
      name: 'Single-Threaded Sync',
      memPer10k: '10 MB (1 stack)',
      cancel: 'Easy (between tasks)',
      backpressure: 'Natural (blocks caller)',
      pros: 'Zero race conditions, trivial debugging, deterministic execution.',
      cons: 'Blocks on every I/O wait; cannot exploit multiple CPU cores.'
    },
    'os-threads': {
      name: 'OS Threads (Preemptive)',
      memPer10k: '~10–80 GB (1–8 MB/stack!)',
      cancel: 'Hard (cooperative flag/interrupt)',
      backpressure: 'Bounded thread pool queue',
      pros: 'True multicore parallelism; simple synchronous code style.',
      cons: 'Heavy stack RAM & kernel context-switch overhead at high concurrency.'
    },
    'async': {
      name: 'Async/Await Event Loop',
      memPer10k: '~20–40 MB (state machines)',
      cancel: 'Good (AbortController / Drop)',
      backpressure: 'Explicit (streams/semaphores)',
      pros: 'Massive I/O concurrency on 1 thread with zero lock contention.',
      cons: 'CPU-heavy task blocks the entire loop; function coloring.'
    },
    'green': {
      name: 'Green Threads / Goroutines (M:N)',
      memPer10k: '~20–40 MB (2 KB growable stacks)',
      cancel: 'Good (context.Context)',
      backpressure: 'Bounded channels',
      pros: 'Combines async scalability with synchronous readability & multicore scheduling.',
      cons: 'Needs runtime scheduler + GC; CGo/FFI calls can pin OS threads.'
    },
    'actors': {
      name: 'Actor Model (Message Passing)',
      memPer10k: '~15–50 MB (mailboxes)',
      cancel: 'Supervision trees / stop msg',
      backpressure: 'Bounded mailboxes / ACK',
      pros: 'Share-nothing isolation eliminates mutexes; scales to clusters (Erlang/Akka).',
      cons: 'Higher message-copy latency; harder global invariants & debugging.'
    }
  };

  function simulateConcurrencyModel(modelId, opts) {
    const taskCount = Math.max(2, Math.min(12, opts.tasks || 6));
    const cores = Math.max(1, Math.min(8, opts.cores || 4));
    const workload = opts.workload || 'io-bound'; // io-bound | cpu-bound | mixed
    const ioMs = workload === 'cpu-bound' ? 10 : workload === 'mixed' ? 50 : (opts.ioMs || 90);
    const cpuMs = workload === 'cpu-bound' ? (opts.cpuMs || 60) : workload === 'mixed' ? 35 : 12;

    const tasks = [];
    for (let i = 0; i < taskCount; i++) {
      // Split into CPU slice 1 -> I/O wait -> CPU slice 2
      const c1 = Math.max(4, Math.round(cpuMs * 0.6));
      const c2 = Math.max(4, cpuMs - c1);
      tasks.push({ id: `T${i + 1}`, c1, io: ioMs, c2, segments: [], finish: 0 });
    }

    let laneCount = 1;
    let ctxSwitches = 0;

    if (modelId === 'single') {
      laneCount = 1;
      let t = 0;
      tasks.forEach((tk) => {
        tk.segments.push({ lane: 0, start: t, end: t + tk.c1, kind: 'cpu' });
        t += tk.c1;
        tk.segments.push({ lane: 0, start: t, end: t + tk.io, kind: 'io-block' });
        t += tk.io;
        tk.segments.push({ lane: 0, start: t, end: t + tk.c2, kind: 'cpu' });
        t += tk.c2;
        tk.finish = t;
      });
    } else if (modelId === 'async') {
      laneCount = 1;
      // Single event loop: non-blocking I/O runs concurrently in background
      let t = 0;
      const ready = tasks.map((tk) => ({ tk, phase: 0, wakeAt: 0 }));
      while (ready.some((r) => r.phase < 2)) {
        const avail = ready.filter((r) => r.phase < 2 && r.wakeAt <= t);
        if (avail.length === 0) {
          t = Math.min(...ready.filter((r) => r.phase < 2).map((r) => r.wakeAt));
          continue;
        }
        const cur = avail[0];
        if (cur.phase === 0) {
          cur.tk.segments.push({ lane: 0, start: t, end: t + cur.tk.c1, kind: 'cpu' });
          t += cur.tk.c1;
          cur.tk.segments.push({ lane: 0, start: t, end: t + cur.tk.io, kind: 'io-async' });
          cur.wakeAt = t + cur.tk.io;
          cur.phase = 1;
          ctxSwitches += 1;
        } else {
          cur.tk.segments.push({ lane: 0, start: t, end: t + cur.tk.c2, kind: 'cpu' });
          t += cur.tk.c2;
          cur.tk.finish = t;
          cur.phase = 2;
          ctxSwitches += 1;
        }
      }
    } else if (modelId === 'os-threads') {
      laneCount = Math.min(cores, taskCount);
      const laneFree = new Array(laneCount).fill(0);
      tasks.forEach((tk) => {
        let best = 0;
        for (let i = 1; i < laneCount; i++) if (laneFree[i] < laneFree[best]) best = i;
        const start = laneFree[best];
        const ctxCost = 3; // heavier kernel context switch
        tk.segments.push({ lane: best, start, end: start + tk.c1, kind: 'cpu' });
        tk.segments.push({ lane: best, start: start + tk.c1, end: start + tk.c1 + tk.io, kind: 'io-block' });
        const end = start + tk.c1 + tk.io + tk.c2 + ctxCost;
        tk.segments.push({ lane: best, start: start + tk.c1 + tk.io, end: end - ctxCost, kind: 'cpu' });
        tk.segments.push({ lane: best, start: end - ctxCost, end, kind: 'ctx' });
        laneFree[best] = end;
        tk.finish = end;
        ctxSwitches += 3;
      });
    } else {
      // M:N Green threads / Goroutines & Actors (multi-core + non-blocking park!)
      laneCount = Math.min(cores, taskCount);
      const laneFree = new Array(laneCount).fill(0);
      const ready = tasks.map((tk) => ({ tk, phase: 0, wakeAt: 0 }));
      const schedCost = modelId === 'actors' ? 2 : 1; // mailbox dispatch vs tiny runtime park
      while (ready.some((r) => r.phase < 2)) {
        // Pick earliest free lane
        let bestLane = 0;
        for (let i = 1; i < laneCount; i++) if (laneFree[i] < laneFree[bestLane]) bestLane = i;
        const now = laneFree[bestLane];
        const avail = ready.filter((r) => r.phase < 2 && r.wakeAt <= now);
        if (avail.length === 0) {
          const nextWake = Math.min(...ready.filter((r) => r.phase < 2).map((r) => r.wakeAt));
          laneFree[bestLane] = nextWake;
          continue;
        }
        const cur = avail[0];
        if (cur.phase === 0) {
          cur.tk.segments.push({ lane: bestLane, start: now, end: now + cur.tk.c1, kind: 'cpu' });
          const after = now + cur.tk.c1 + schedCost;
          cur.tk.segments.push({ lane: bestLane, start: now + cur.tk.c1, end: after, kind: 'ctx' });
          cur.tk.segments.push({ lane: bestLane, start: after, end: after + cur.tk.io, kind: 'io-async' });
          laneFree[bestLane] = after;
          cur.wakeAt = after + cur.tk.io;
          cur.phase = 1;
          ctxSwitches += 1;
        } else {
          cur.tk.segments.push({ lane: bestLane, start: now, end: now + cur.tk.c2, kind: 'cpu' });
          const after = now + cur.tk.c2;
          laneFree[bestLane] = after;
          cur.tk.finish = after;
          cur.phase = 2;
          ctxSwitches += 1;
        }
      }
    }

    const totalTime = Math.max(...tasks.map((tk) => tk.finish), 1);
    const throughput = (taskCount / (totalTime / 1000)).toFixed(1);
    return {
      modelId,
      meta: MODEL_META[modelId],
      laneCount,
      totalTime,
      throughput,
      ctxSwitches,
      tasks
    };
  }

  /* ==========================================================================
     5. CLASSIC SYNC PRIMITIVES & DEADLOCK AVOIDANCE
     ========================================================================== */
  function createSyncLabState() {
    return {
      barrier: { parties: 4, arrived: [], generation: 0, log: ['Barrier initialized for 4 threads (gen 0).'] },
      rwlock: {
        policy: 'reader-pref', // reader-pref | writer-pref
        activeReaders: [],
        activeWriter: null,
        waitReaders: [],
        waitWriters: [],
        nextId: 1,
        starvationTicks: 0,
        log: ['RWLock ready (Reader-Preference policy).']
      },
      semaphore: {
        permitsMax: 3,
        permitsFree: 3,
        holders: [],
        queue: [],
        nextId: 1,
        log: ['Semaphore pool ready with 3 permits.']
      },
      deadlock: {
        ordered: false,
        t1: { pc: 0, holds: [], waiting: null },
        t2: { pc: 0, holds: [], waiting: null },
        owners: { A: null, B: null },
        deadlocked: false,
        log: ['Unsafe mode: T1 locks A→B, T2 locks B→A.']
      }
    };
  }

  function barrierArrive(bState, threadName) {
    const next = deepClone(bState);
    if (next.arrived.includes(threadName)) return next;
    next.arrived.push(threadName);
    if (next.arrived.length >= next.parties) {
      const released = next.arrived.join(', ');
      next.generation += 1;
      next.arrived = [];
      next.log.unshift(`All ${next.parties} arrived (${released}) → RELEASED! Generation → ${next.generation}.`);
    } else {
      next.log.unshift(`${threadName} waiting at barrier (${next.arrived.length}/${next.parties}).`);
    }
    next.log = next.log.slice(0, 12);
    return next;
  }

  function rwRequest(rw, kind) {
    const next = deepClone(rw);
    const id = `${kind === 'R' ? 'R' : 'W'}${next.nextId++}`;
    if (kind === 'R') {
      const writerBlocks = next.activeWriter !== null || (next.policy === 'writer-pref' && next.waitWriters.length > 0);
      if (!writerBlocks) {
        next.activeReaders.push(id);
        if (next.waitWriters.length > 0) next.starvationTicks += 1;
        next.log.unshift(`${id} acquired READ lock (${next.activeReaders.length} concurrent readers${next.waitWriters.length > 0 ? ' — WRITER STARVING!' : ''}).`);
      } else {
        next.waitReaders.push(id);
        next.log.unshift(`${id} queued (blocked by ${next.activeWriter ? 'active writer ' + next.activeWriter : 'waiting writer policy'}).`);
      }
    } else {
      if (next.activeWriter === null && next.activeReaders.length === 0) {
        next.activeWriter = id;
        next.log.unshift(`${id} acquired exclusive WRITE lock.`);
      } else {
        next.waitWriters.push(id);
        next.log.unshift(`${id} queued waiting for ${next.activeWriter || next.activeReaders.length + ' reader(s)'}.`);
      }
    }
    next.log = next.log.slice(0, 14);
    return next;
  }

  function rwReleaseOne(rw, kind) {
    const next = deepClone(rw);
    if (kind === 'R' && next.activeReaders.length > 0) {
      const id = next.activeReaders.shift();
      next.log.unshift(`${id} released READ lock.`);
    } else if (kind === 'W' && next.activeWriter) {
      const id = next.activeWriter;
      next.activeWriter = null;
      next.starvationTicks = 0;
      next.log.unshift(`${id} released WRITE lock.`);
    } else {
      return next;
    }

    // Wake waiters based on policy
    if (next.activeWriter === null && next.activeReaders.length === 0) {
      if (next.waitWriters.length > 0 && (next.policy === 'writer-pref' || next.waitReaders.length === 0)) {
        next.activeWriter = next.waitWriters.shift();
        next.starvationTicks = 0;
        next.log.unshift(`${next.activeWriter} woken → acquired WRITE lock.`);
      } else if (next.waitReaders.length > 0) {
        next.activeReaders.push(...next.waitReaders);
        next.log.unshift(`Woke ${next.waitReaders.length} reader(s): ${next.waitReaders.join(', ')}.`);
        next.waitReaders = [];
      }
    }
    next.log = next.log.slice(0, 14);
    return next;
  }

  function semAcquire(sem) {
    const next = deepClone(sem);
    const id = `Worker-${next.nextId++}`;
    if (next.permitsFree > 0) {
      next.permitsFree -= 1;
      next.holders.push(id);
      next.log.unshift(`${id} acquired permit (${next.permitsFree}/${next.permitsMax} left).`);
    } else {
      next.queue.push(id);
      next.log.unshift(`${id} blocked in FIFO queue (0 permits left).`);
    }
    next.log = next.log.slice(0, 12);
    return next;
  }

  function semRelease(sem) {
    const next = deepClone(sem);
    if (next.holders.length === 0) return next;
    const done = next.holders.shift();
    if (next.queue.length > 0) {
      const woken = next.queue.shift();
      next.holders.push(woken);
      next.log.unshift(`${done} released → permit handed to queued ${woken}.`);
    } else {
      next.permitsFree = Math.min(next.permitsMax, next.permitsFree + 1);
      next.log.unshift(`${done} released permit (${next.permitsFree}/${next.permitsMax} free).`);
    }
    next.log = next.log.slice(0, 12);
    return next;
  }

  function stepDeadlock(dl, tid) {
    const next = deepClone(dl);
    const tKey = tid === 1 ? 't1' : 't2';
    const order = next.ordered ? ['A', 'B'] : (tid === 1 ? ['A', 'B'] : ['B', 'A']);
    const th = next[tKey];

    if (th.pc < 2) {
      const lock = order[th.pc];
      if (next.owners[lock] === null) {
        next.owners[lock] = tKey.toUpperCase();
        th.holds.push(lock);
        th.waiting = null;
        th.pc += 1;
        next.log.unshift(`${tKey.toUpperCase()} acquired lock ${lock}.`);
      } else {
        th.waiting = lock;
        next.log.unshift(`${tKey.toUpperCase()} BLOCKED waiting for lock ${lock} (held by ${next.owners[lock]}).`);
      }
    } else {
      // Finish & release both locks
      th.holds.forEach((lk) => { next.owners[lk] = null; });
      next.log.unshift(`${tKey.toUpperCase()} completed work & released locks [${th.holds.join(', ')}].`);
      th.holds = [];
      th.waiting = null;
      th.pc = 0;
      // Clear waiter flags if now unblocked
      ['t1', 't2'].forEach((k) => {
        if (next[k].waiting && next.owners[next[k].waiting] === null) next[k].waiting = null;
      });
    }

    // Cycle detection on Wait-For Graph
    next.deadlocked = Boolean(
      next.t1.waiting && next.t2.waiting &&
      next.owners[next.t1.waiting] === 'T2' &&
      next.owners[next.t2.waiting] === 'T1'
    );
    if (next.deadlocked) {
      next.log.unshift('DEADLOCK DETECTED! Cycle: T1 → ' + next.t1.waiting + ' → T2 → ' + next.t2.waiting + ' → T1.');
    }
    next.log = next.log.slice(0, 14);
    return next;
  }

  /* ==========================================================================
     6. LAMPORT & VECTOR CLOCKS SIMULATOR
     ========================================================================== */
  const CLOCK_PRESETS = {
    'causality-chain': {
      name: 'Causality Chain',
      events: [
        { id: 'e1', proc: 0, label: 'Start' },
        { id: 'e2', proc: 0, label: 'Send m1' },
        { id: 'e3', proc: 1, label: 'Recv m1' },
        { id: 'e4', proc: 1, label: 'Send m2' },
        { id: 'e5', proc: 2, label: 'Recv m2' },
        { id: 'e6', proc: 2, label: 'Commit' }
      ],
      messages: [
        { from: 'e2', to: 'e3', label: 'm1' },
        { from: 'e4', to: 'e5', label: 'm2' }
      ]
    },
    'concurrent-events': {
      name: 'Concurrent + Causal Mix',
      events: [
        { id: 'e1', proc: 0, label: 'Write X' },
        { id: 'e2', proc: 1, label: 'Write Y' },
        { id: 'e3', proc: 2, label: 'Local' },
        { id: 'e4', proc: 0, label: 'Send m1' },
        { id: 'e5', proc: 1, label: 'Recv m1' },
        { id: 'e6', proc: 2, label: 'Send m2' },
        { id: 'e7', proc: 1, label: 'Recv m2' }
      ],
      messages: [
        { from: 'e4', to: 'e5', label: 'm1' },
        { from: 'e6', to: 'e7', label: 'm2' }
      ]
    },
    'false-causality': {
      name: 'Lamport False Causality Demo',
      events: [
        { id: 'e1', proc: 0, label: 'A (local)' },
        { id: 'e2', proc: 1, label: 'Tick' },
        { id: 'e3', proc: 1, label: 'B (send)' },
        { id: 'e4', proc: 2, label: 'C (recv)' }
      ],
      messages: [
        { from: 'e3', to: 'e4', label: 'm1' }
      ]
    },
    'triangle': {
      name: 'Triangle Sync',
      events: [
        { id: 'e1', proc: 0, label: 'Req' },
        { id: 'e2', proc: 1, label: 'Handle' },
        { id: 'e3', proc: 1, label: 'Fwd' },
        { id: 'e4', proc: 2, label: 'Persist' },
        { id: 'e5', proc: 2, label: 'Ack' },
        { id: 'e6', proc: 0, label: 'Done' }
      ],
      messages: [
        { from: 'e1', to: 'e2', label: 'm1' },
        { from: 'e3', to: 'e4', label: 'm2' },
        { from: 'e5', to: 'e6', label: 'm3' }
      ]
    }
  };

  function computeClocks(rawEvents, messages, numProcs) {
    const n = numProcs || 3;
    const byId = new Map();
    const perProc = Array.from({ length: n }, () => []);
    const events = rawEvents.map((e, idx) => {
      const ev = { ...e, origIdx: idx, lamport: 0, vector: new Array(n).fill(0), procOrder: 0 };
      ev.procOrder = perProc[ev.proc].length;
      perProc[ev.proc].push(ev);
      byId.set(ev.id, ev);
      return ev;
    });

    const recvFrom = new Map();
    messages.forEach((m) => {
      if (byId.has(m.from) && byId.has(m.to)) recvFrom.set(m.to, m.from);
    });

    const computed = new Set();
    let changed = true;
    let guard = 0;
    while (changed && guard < events.length * 4 + 10) {
      guard += 1;
      changed = false;
      for (const ev of events) {
        if (computed.has(ev.id)) continue;
        const prevProc = ev.procOrder > 0 ? perProc[ev.proc][ev.procOrder - 1] : null;
        const sender = recvFrom.has(ev.id) ? byId.get(recvFrom.get(ev.id)) : null;
        if (prevProc && !computed.has(prevProc.id)) continue;
        if (sender && !computed.has(sender.id)) continue;

        const baseL = Math.max(prevProc ? prevProc.lamport : 0, sender ? sender.lamport : 0);
        ev.lamport = baseL + 1;

        const vec = new Array(n).fill(0);
        for (let k = 0; k < n; k++) {
          vec[k] = Math.max(prevProc ? prevProc.vector[k] : 0, sender ? sender.vector[k] : 0);
        }
        vec[ev.proc] += 1;
        ev.vector = vec;
        computed.add(ev.id);
        changed = true;
      }
    }

    return { events, messages, numProcs: n };
  }

  function compareVectorClocks(va, vb) {
    let aLeqB = true;
    let bLeqA = true;
    for (let i = 0; i < va.length; i++) {
      if (va[i] > vb[i]) aLeqB = false;
      if (vb[i] > va[i]) bLeqA = false;
    }
    if (aLeqB && bLeqA) return 'equal';
    if (aLeqB) return 'before';
    if (bLeqA) return 'after';
    return 'concurrent';
  }

  function compareClockEvents(computedEvents, idA, idB) {
    const a = computedEvents.find((e) => e.id === idA);
    const b = computedEvents.find((e) => e.id === idB);
    if (!a || !b) return null;
    if (a.id === b.id) {
      return { relation: 'same', symbol: '=', lamportNote: 'Same event', vectorNote: 'Identical vector' };
    }
    const vRel = compareVectorClocks(a.vector, b.vector);
    const falseLamport = vRel === 'concurrent' && a.lamport !== b.lamport;
    let symbol = '∥';
    let desc = `${a.id} and ${b.id} are CONCURRENT (neither caused the other).`;
    if (vRel === 'before') {
      symbol = '→';
      desc = `${a.id} HAPPENS-BEFORE ${b.id} (${a.id} → ${b.id}): causal path exists.`;
    } else if (vRel === 'after') {
      symbol = '←';
      desc = `${b.id} HAPPENS-BEFORE ${a.id} (${b.id} → ${a.id}): causal path exists.`;
    }
    return {
      relation: vRel,
      symbol,
      desc,
      a,
      b,
      falseLamport,
      lamportNote: `L(${a.id})=${a.lamport}, L(${b.id})=${b.lamport}` + (falseLamport ? ' — CAUTION: L differs even though events are concurrent!' : ''),
      vectorNote: `V(${a.id})=[${a.vector.join(',')}] vs V(${b.id})=[${b.vector.join(',')}]`
    };
  }

  /* ==========================================================================
     7. TWO-PHASE COMMIT (2PC) VS SAGA PATTERN
     ========================================================================== */
  function buildTxScenario(scenarioId) {
    const mkP = (name, state, lock, note) => ({ name, state, lock, note });
    switch (scenarioId) {
      case '2pc-happy':
        return {
          id: '2pc-happy', protocol: '2PC', name: '2PC: Happy Path',
          blocking: false,
          steps: [
            { title: 'Initial State', coord: 'IDLE', blocking: false, msg: 'Transaction TX-101 started across 3 services.', participants: [mkP('Inventory', 'IDLE', false, 'stock=10'), mkP('Payment', 'IDLE', false, 'bal=$200'), mkP('Shipping', 'IDLE', false, 'slot=open')] },
            { title: 'Phase 1: PREPARE Sent', coord: 'PREPARING', blocking: false, msg: 'Coordinator writes PREPARE to WAL and asks all 3 participants to vote.', participants: [mkP('Inventory', 'PREPARING', true, 'locking row'), mkP('Payment', 'PREPARING', true, 'locking row'), mkP('Shipping', 'PREPARING', true, 'locking row')] },
            { title: 'Phase 1: All Vote YES', coord: 'PREPARED', blocking: false, msg: 'All 3 participants durably wrote undo/redo logs and hold row locks.', participants: [mkP('Inventory', 'VOTED YES', true, 'lock held'), mkP('Payment', 'VOTED YES', true, 'lock held'), mkP('Shipping', 'VOTED YES', true, 'lock held')] },
            { title: 'Phase 2: Coordinator COMMIT', coord: 'COMMITTING', blocking: false, msg: 'Point of no return! Coordinator fsyncs COMMIT decision to WAL and broadcasts COMMIT.', participants: [mkP('Inventory', 'COMMITTING', true, 'applying'), mkP('Payment', 'COMMITTING', true, 'applying'), mkP('Shipping', 'COMMITTING', true, 'applying')] },
            { title: 'Transaction Committed', coord: 'COMMITTED', blocking: false, msg: 'All participants ACKed, released locks, and TX-101 is atomically durable!', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'COMMITTED', false, 'bal=$120'), mkP('Shipping', 'COMMITTED', false, 'booked')] }
          ]
        };
      case '2pc-abort':
        return {
          id: '2pc-abort', protocol: '2PC', name: '2PC: Participant Vote NO',
          blocking: false,
          steps: [
            { title: 'Initial State', coord: 'IDLE', blocking: false, msg: 'Transaction TX-102 started ($250 order, balance only $200).', participants: [mkP('Inventory', 'IDLE', false, 'stock=10'), mkP('Payment', 'IDLE', false, 'bal=$200'), mkP('Shipping', 'IDLE', false, 'slot=open')] },
            { title: 'Phase 1: PREPARE Sent', coord: 'PREPARING', blocking: false, msg: 'Coordinator broadcasts PREPARE to all participants.', participants: [mkP('Inventory', 'VOTED YES', true, 'lock held'), mkP('Payment', 'VOTED NO', false, 'insufficient funds'), mkP('Shipping', 'VOTED YES', true, 'lock held')] },
            { title: 'Phase 2: ABORT Broadcast', coord: 'ABORTING', blocking: false, msg: 'One NO vote forces global ABORT. Coordinator logs ABORT and notifies all.', participants: [mkP('Inventory', 'ROLLBACK', false, 'undoing lock'), mkP('Payment', 'ABORTED', false, 'unchanged'), mkP('Shipping', 'ROLLBACK', false, 'undoing lock')] },
            { title: 'Atomically Aborted', coord: 'ABORTED', blocking: false, msg: 'Zero partial state visible! All locks released.', participants: [mkP('Inventory', 'ABORTED', false, 'stock=10'), mkP('Payment', 'ABORTED', false, 'bal=$200'), mkP('Shipping', 'ABORTED', false, 'slot=open')] }
          ]
        };
      case '2pc-coord-crash':
        return {
          id: '2pc-coord-crash', protocol: '2PC', name: '2PC: Coordinator Crash (BLOCKING!)',
          blocking: true,
          steps: [
            { title: 'Initial State', coord: 'IDLE', blocking: false, msg: 'TX-103 starts with 3 participants.', participants: [mkP('Inventory', 'IDLE', false, 'stock=10'), mkP('Payment', 'IDLE', false, 'bal=$200'), mkP('Shipping', 'IDLE', false, 'slot=open')] },
            { title: 'Phase 1: All Vote YES (In-Doubt)', coord: 'PREPARED', blocking: false, msg: 'All 3 participants promised they can commit and are HOLDING exclusive row locks.', participants: [mkP('Inventory', 'VOTED YES', true, 'LOCK HELD'), mkP('Payment', 'VOTED YES', true, 'LOCK HELD'), mkP('Shipping', 'VOTED YES', true, 'LOCK HELD')] },
            { title: 'COORDINATOR CRASHES!', coord: 'CRASHED', blocking: true, msg: 'BLOCKING AMBIGUITY! Participants cannot safely COMMIT (maybe another crashed?) nor ABORT (maybe another already heard COMMIT!). Row locks stay frozen indefinitely!', participants: [mkP('Inventory', 'IN-DOUBT', true, 'BLOCKED!'), mkP('Payment', 'IN-DOUBT', true, 'BLOCKED!'), mkP('Shipping', 'IN-DOUBT', true, 'BLOCKED!')] },
            { title: 'Coordinator Recovers (WAL Replay)', coord: 'RECOVERED → COMMIT', blocking: false, msg: 'Coordinator restarts, reads COMMIT record from durable WAL, and re-sends COMMIT until all ACK.', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'COMMITTED', false, 'bal=$120'), mkP('Shipping', 'COMMITTED', false, 'booked')] }
          ]
        };
      case 'saga-happy':
        return {
          id: 'saga-happy', protocol: 'SAGA', name: 'Saga: Happy Path',
          blocking: false,
          steps: [
            { title: 'Start Saga', coord: 'ORCHESTRATOR', blocking: false, msg: 'No global locks! Each service commits its own local DB transaction.', participants: [mkP('Inventory', 'PENDING', false, 'stock=10'), mkP('Payment', 'PENDING', false, 'bal=$200'), mkP('Shipping', 'PENDING', false, 'slot=open')] },
            { title: 'Step 1: Reserve Inventory', coord: 'ORCHESTRATOR', blocking: false, msg: 'Local TX committed immediately! Lock released.', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'PENDING', false, 'bal=$200'), mkP('Shipping', 'PENDING', false, 'slot=open')] },
            { title: 'Step 2: Charge Payment', coord: 'ORCHESTRATOR', blocking: false, msg: 'Local TX committed immediately! (Eventual consistency window visible.)', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'COMMITTED', false, 'bal=$120'), mkP('Shipping', 'PENDING', false, 'slot=open')] },
            { title: 'Step 3: Book Shipping', coord: 'COMPLETE', blocking: false, msg: 'All 3 local transactions succeeded with zero cross-service blocking!', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'COMMITTED', false, 'bal=$120'), mkP('Shipping', 'COMMITTED', false, 'booked')] }
          ]
        };
      case 'saga-compensate':
      default:
        return {
          id: 'saga-compensate', protocol: 'SAGA', name: 'Saga: Failure + Compensation',
          blocking: false,
          steps: [
            { title: 'Start Saga', coord: 'ORCHESTRATOR', blocking: false, msg: 'TX-202 runs as sequential local transactions + compensating actions.', participants: [mkP('Inventory', 'PENDING', false, 'stock=10'), mkP('Payment', 'PENDING', false, 'bal=$200'), mkP('Shipping', 'PENDING', false, 'no carrier')] },
            { title: 'Step 1: Inventory Reserved', coord: 'ORCHESTRATOR', blocking: false, msg: 'Inventory committed locally (stock=9). No lock held.', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'PENDING', false, 'bal=$200'), mkP('Shipping', 'PENDING', false, 'no carrier')] },
            { title: 'Step 2: Payment Charged', coord: 'ORCHESTRATOR', blocking: false, msg: 'Payment committed locally (bal=$120).', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'COMMITTED', false, 'bal=$120'), mkP('Shipping', 'PENDING', false, 'no carrier')] },
            { title: 'Step 3: Shipping FAILED!', coord: 'COMPENSATING', blocking: false, msg: 'Shipping service returns ERROR. Orchestrator triggers compensating transactions in REVERSE order!', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'COMMITTED', false, 'bal=$120'), mkP('Shipping', 'FAILED', false, 'carrier full')] },
            { title: 'Compensate: Refund Payment', coord: 'COMPENSATING', blocking: false, msg: 'Idempotent compensating TX refunds $80 (bal=$200).', participants: [mkP('Inventory', 'COMMITTED', false, 'stock=9'), mkP('Payment', 'COMPENSATED', false, 'refunded $200'), mkP('Shipping', 'FAILED', false, 'carrier full')] },
            { title: 'Compensate: Restock Inventory', coord: 'ROLLED BACK', blocking: false, msg: 'Restock restores stock=10. Eventual semantic rollback complete — ZERO blocking locks!', participants: [mkP('Inventory', 'COMPENSATED', false, 'restocked 10'), mkP('Payment', 'COMPENSATED', false, 'refunded $200'), mkP('Shipping', 'FAILED', false, 'aborted')] }
          ]
        };
    }
  }

  /* ==========================================================================
     8. CRDTs LAB (G-Counter, PN-Counter, G-Set, OR-Set, LWW-Register)
     ========================================================================== */
  function createCrdtState(type, replicaCount) {
    const n = replicaCount === 3 ? 3 : 2;
    const ids = ['R1', 'R2', 'R3'].slice(0, n);
    const makeEmpty = () => {
      if (type === 'g-counter') {
        const m = {};
        ids.forEach((id) => { m[id] = 0; });
        return m;
      }
      if (type === 'pn-counter') {
        const p = {}, neg = {};
        ids.forEach((id) => { p[id] = 0; neg[id] = 0; });
        return { P: p, N: neg };
      }
      if (type === 'g-set') return { items: [] };
      if (type === 'or-set') return { entries: [], tombstones: [], seq: 0 };
      if (type === 'lww-reg') return { value: 'init', ts: 0, replica: 'R0' };
      return {};
    };
    const replicas = {};
    ids.forEach((id) => { replicas[id] = makeEmpty(); });
    return { type, ids, replicas, clock: 1, log: [`Initialized ${type.toUpperCase()} across ${ids.join(', ')}.`] };
  }

  function applyCrdtOp(crdt, replicaId, op, arg) {
    const next = deepClone(crdt);
    const st = next.replicas[replicaId];
    if (!st) return next;

    if (next.type === 'g-counter' && op === 'inc') {
      st[replicaId] = (st[replicaId] || 0) + (arg || 1);
      next.log.unshift(`${replicaId}: inc(+${arg || 1}) → local sum = ${crdtValue('g-counter', st)}`);
    } else if (next.type === 'pn-counter') {
      if (op === 'inc') {
        st.P[replicaId] = (st.P[replicaId] || 0) + 1;
        next.log.unshift(`${replicaId}: inc(+1) → local val = ${crdtValue('pn-counter', st)}`);
      } else if (op === 'dec') {
        st.N[replicaId] = (st.N[replicaId] || 0) + 1;
        next.log.unshift(`${replicaId}: dec(-1) → local val = ${crdtValue('pn-counter', st)}`);
      }
    } else if (next.type === 'g-set' && op === 'add') {
      const val = String(arg || '').trim();
      if (val && !st.items.includes(val)) {
        st.items.push(val);
        st.items.sort();
        next.log.unshift(`${replicaId}: add("${val}")`);
      }
    } else if (next.type === 'or-set') {
      const val = String(arg || '').trim();
      if (op === 'add' && val) {
        st.seq += 1;
        const tag = `${replicaId}:${st.seq}`;
        st.entries.push({ elem: val, tag });
        next.log.unshift(`${replicaId}: add("${val}", tag=${tag})`);
      } else if (op === 'remove' && val) {
        const obsTags = st.entries
          .filter((e) => e.elem === val && !st.tombstones.includes(e.tag))
          .map((e) => e.tag);
        obsTags.forEach((t) => { if (!st.tombstones.includes(t)) st.tombstones.push(t); });
        st.tombstones.sort();
        next.log.unshift(`${replicaId}: remove("${val}") → tombstoned [${obsTags.join(', ') || 'none observed'}]`);
      }
    } else if (next.type === 'lww-reg' && op === 'set') {
      const ts = next.clock++;
      st.value = String(arg || '');
      st.ts = ts;
      st.replica = replicaId;
      next.log.unshift(`${replicaId}: set("${st.value}") @ ts=${ts}`);
    }
    next.log = next.log.slice(0, 14);
    return next;
  }

  function mergeCrdtPair(type, a, b) {
    if (type === 'g-counter') {
      const out = {};
      new Set([...Object.keys(a), ...Object.keys(b)]).forEach((k) => {
        out[k] = Math.max(a[k] || 0, b[k] || 0);
      });
      return out;
    }
    if (type === 'pn-counter') {
      const P = {}, N = {};
      new Set([...Object.keys(a.P), ...Object.keys(b.P)]).forEach((k) => {
        P[k] = Math.max(a.P[k] || 0, b.P[k] || 0);
      });
      new Set([...Object.keys(a.N), ...Object.keys(b.N)]).forEach((k) => {
        N[k] = Math.max(a.N[k] || 0, b.N[k] || 0);
      });
      return { P, N };
    }
    if (type === 'g-set') {
      return { items: Array.from(new Set([...a.items, ...b.items])).sort() };
    }
    if (type === 'or-set') {
      const entMap = new Map();
      [...a.entries, ...b.entries].forEach((e) => entMap.set(e.tag, e));
      const entries = Array.from(entMap.values()).sort((x, y) => x.tag.localeCompare(y.tag));
      const tombstones = Array.from(new Set([...a.tombstones, ...b.tombstones])).sort();
      return { entries, tombstones, seq: Math.max(a.seq || 0, b.seq || 0) };
    }
    if (type === 'lww-reg') {
      if (a.ts > b.ts) return deepClone(a);
      if (b.ts > a.ts) return deepClone(b);
      return (a.replica >= b.replica) ? deepClone(a) : deepClone(b);
    }
    return deepClone(a);
  }

  function crdtValue(type, st) {
    if (type === 'g-counter') {
      return Object.values(st).reduce((s, v) => s + v, 0);
    }
    if (type === 'pn-counter') {
      const p = Object.values(st.P).reduce((s, v) => s + v, 0);
      const n = Object.values(st.N).reduce((s, v) => s + v, 0);
      return p - n;
    }
    if (type === 'g-set') return st.items.slice();
    if (type === 'or-set') {
      const tombs = new Set(st.tombstones);
      return Array.from(new Set(st.entries.filter((e) => !tombs.has(e.tag)).map((e) => e.elem))).sort();
    }
    if (type === 'lww-reg') return `${st.value} (ts=${st.ts}, ${st.replica})`;
    return null;
  }

  function canonicalJson(type, st) {
    if (type === 'or-set') {
      return JSON.stringify({ entries: st.entries, tombstones: st.tombstones });
    }
    if (type === 'g-counter') {
      const o = {};
      Object.keys(st).sort().forEach((k) => { o[k] = st[k]; });
      return JSON.stringify(o);
    }
    if (type === 'pn-counter') {
      const P = {}, N = {};
      Object.keys(st.P).sort().forEach((k) => { P[k] = st.P[k]; });
      Object.keys(st.N).sort().forEach((k) => { N[k] = st.N[k]; });
      return JSON.stringify({ P, N });
    }
    return JSON.stringify(st);
  }

  function verifyCrdtLaws(crdt) {
    const t = crdt.type;
    const A = crdt.replicas[crdt.ids[0]];
    const B = crdt.replicas[crdt.ids[1]];
    const C = crdt.ids[2] ? crdt.replicas[crdt.ids[2]] : B;
    const ab = canonicalJson(t, mergeCrdtPair(t, A, B));
    const ba = canonicalJson(t, mergeCrdtPair(t, B, A));
    const aa = canonicalJson(t, mergeCrdtPair(t, A, A));
    const aOrig = canonicalJson(t, A);
    const ab_c = canonicalJson(t, mergeCrdtPair(t, mergeCrdtPair(t, A, B), C));
    const a_bc = canonicalJson(t, mergeCrdtPair(t, A, mergeCrdtPair(t, B, C)));
    return {
      commutative: ab === ba,
      associative: ab_c === a_bc,
      idempotent: aa === aOrig
    };
  }

  function mergeAllReplicas(crdt) {
    const next = deepClone(crdt);
    let acc = next.replicas[next.ids[0]];
    for (let i = 1; i < next.ids.length; i++) {
      acc = mergeCrdtPair(next.type, acc, next.replicas[next.ids[i]]);
    }
    next.ids.forEach((id) => { next.replicas[id] = deepClone(acc); });
    next.log.unshift(`MERGED ${next.ids.join(' ⊔ ')} → all replicas converged to ${JSON.stringify(crdtValue(next.type, acc))}`);
    next.log = next.log.slice(0, 14);
    return next;
  }

  global.ConcEngines = {
    RACE_PRESETS,
    createRaceState,
    canStepRace,
    stepRace,
    enumerateInterleavings,

    createCasLabState,
    stepCasThread,
    buildAbaTrace,

    LITMUS_TESTS,
    getLitmusPrograms,
    exploreMemoryModel,

    MODEL_META,
    simulateConcurrencyModel,

    createSyncLabState,
    barrierArrive,
    rwRequest,
    rwReleaseOne,
    semAcquire,
    semRelease,
    stepDeadlock,

    CLOCK_PRESETS,
    computeClocks,
    compareVectorClocks,
    compareClockEvents,

    buildTxScenario,

    createCrdtState,
    applyCrdtOp,
    mergeCrdtPair,
    crdtValue,
    verifyCrdtLaws,
    mergeAllReplicas
  };
})(window);
