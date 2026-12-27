/* ============================================================================
   PL & Type Theory Studio — Core Pure Computation Engines
   Exposes window.PLEngines (zero DOM dependencies, works in Browser & Node VM)
   ============================================================================ */
(function (global) {
  'use strict';

  /* ==========================================================================
     1. GARBAGE COLLECTION (GC) HEAP ENGINE
     Mark-and-Sweep | Reference Counting | Cheney Copying | Generational
     ========================================================================== */
  const SLOT_BYTES = 64;

  function makeObj(id, label, slot, opts) {
    opts = opts || {};
    return {
      id,
      label,
      slot,
      bytes: opts.bytes || SLOT_BYTES,
      refs: Array.isArray(opts.refs) ? opts.refs.slice() : [],
      gen: opts.gen || 'eden',
      age: opts.age || 0,
      color: 'white',
      mark: false,
      forwarding: null,
      alive: true,
      leaked: false
    };
  }

  function createGCHeap(algo, preset) {
    algo = algo || 'mark-sweep';
    preset = preset || 'cycle';
    const capacity = algo === 'cheney' ? 16 : 16;
    const half = 8;
    const heap = {
      algo,
      preset,
      capacity,
      half,
      fromSpace: 0, // 0 = slots 0..7, 1 = slots 8..15
      nextId: 1,
      roots: [], // { name, target }
      objects: [],
      stats: {
        lastFreed: 0,
        lastFreedBytes: 0,
        lastPromoted: 0,
        collections: 0,
        totalFreed: 0
      },
      lastTrace: [],
      leakedIds: []
    };

    function add(label, slot, opts) {
      const id = 'O' + heap.nextId++;
      const o = makeObj(id, label, slot, opts);
      heap.objects.push(o);
      return o;
    }

    if (preset === 'cycle') {
      const a = add('Node A', 0, { gen: 'old', age: 2 });
      const b = add('Node B', 2, { gen: 'eden', age: 0 });
      const c = add('Cycle X', 4, { gen: 'eden', age: 1 });
      const d = add('Cycle Y', 5, { gen: 'eden', age: 1 });
      const e = add('Leaf Z', 7, { gen: 'survivor', age: 1 });
      a.refs = [b.id];
      b.refs = [e.id];
      c.refs = [d.id];
      d.refs = [c.id]; // unreachable reference cycle!
      heap.roots = [
        { name: 'main', target: a.id },
        { name: 'tmp', target: b.id }
      ];
      if (algo === 'cheney') {
        [a, b, c, d, e].forEach((o, i) => { o.slot = i; });
      }
      if (algo === 'generational') {
        a.slot = 10; a.gen = 'old'; a.age = 3;
        b.slot = 0;  b.gen = 'eden'; b.age = 0;
        c.slot = 1;  c.gen = 'eden'; c.age = 0;
        d.slot = 2;  d.gen = 'eden'; d.age = 0;
        e.slot = 6;  e.gen = 'survivor'; e.age = 1;
      }
    } else if (preset === 'tree') {
      const r = add('Root', 0, { gen: 'old', age: 3 });
      const l = add('Left', 1, { gen: 'survivor', age: 1 });
      const ri = add('Right', 3, { gen: 'eden', age: 0 });
      const ll = add('Leaf L', 4, { gen: 'eden', age: 0 });
      const o1 = add('Orphan 1', 6, { gen: 'eden', age: 0 });
      const o2 = add('Orphan 2', 7, { gen: 'eden', age: 0 });
      r.refs = [l.id, ri.id];
      l.refs = [ll.id];
      o1.refs = [o2.id];
      heap.roots = [{ name: 'tree', target: r.id }];
      if (algo === 'cheney') {
        [r, l, ri, ll, o1, o2].forEach((o, i) => { o.slot = i; });
      }
      if (algo === 'generational') {
        r.slot = 10; l.slot = 6; ri.slot = 0; ll.slot = 1; o1.slot = 2; o2.slot = 3;
      }
    } else if (preset === 'fragmented') {
      const a = add('Hdr', 0, { gen: 'old', age: 2 });
      const b = add('Dead1', 1, { gen: 'eden', age: 0 });
      const c = add('Cfg', 3, { gen: 'old', age: 2 });
      const d = add('Dead2', 4, { gen: 'eden', age: 0 });
      const e = add('Buf', 6, { gen: 'survivor', age: 1 });
      const f = add('Dead3', 7, { gen: 'eden', age: 0 });
      const g = add('Log', 9, { gen: 'eden', age: 0 });
      a.refs = [c.id];
      c.refs = [e.id];
      e.refs = [g.id];
      b.refs = [d.id];
      d.refs = [f.id];
      f.refs = [b.id];
      heap.roots = [{ name: 'app', target: a.id }];
      if (algo === 'cheney') {
        [a, b, c, d, e, f, g].forEach((o, i) => { o.slot = i; });
      }
      if (algo === 'generational') {
        a.slot = 10; c.slot = 11; e.slot = 6; b.slot = 0; d.slot = 1; f.slot = 2; g.slot = 3;
      }
    } else {
      // gen-demo: classic generational scenario with Old->Young remembered-set pointer
      const cache = add('Cache', 10, { gen: 'old', age: 4 });
      const entry = add('Entry', 6, { gen: 'survivor', age: 1 });
      const req1 = add('Req A', 0, { gen: 'eden', age: 0 });
      const req2 = add('Req B', 1, { gen: 'eden', age: 0 });
      const dead = add('Temp1', 2, { gen: 'eden', age: 0 });
      const dead2 = add('Temp2', 3, { gen: 'eden', age: 0 });
      cache.refs = [req1.id]; // Old -> Young cross-gen edge (Remembered Set!)
      req1.refs = [entry.id];
      dead.refs = [dead2.id];
      dead2.refs = [dead.id];
      heap.roots = [
        { name: 'global', target: cache.id },
        { name: 'req', target: req2.id }
      ];
      if (algo === 'cheney') {
        [cache, entry, req1, req2, dead, dead2].forEach((o, i) => { o.slot = i; });
      }
      if (algo !== 'generational') {
        [cache, entry, req1, req2, dead, dead2].forEach((o, i) => { o.slot = i * 2 < 14 ? i * 2 : i; });
      }
    }

    recomputeRefCounts(heap);
    return heap;
  }

  function findObj(heap, id) {
    return heap.objects.find((o) => o.id === id && o.alive) || null;
  }

  function getUsedSlots(heap) {
    const s = new Set();
    heap.objects.forEach((o) => { if (o.alive) s.add(o.slot); });
    return s;
  }

  function getGenRange(gen) {
    if (gen === 'eden') return [0, 5];
    if (gen === 'survivor') return [6, 9];
    return [10, 15];
  }

  function findFreeSlot(heap, preferredGen) {
    const used = getUsedSlots(heap);
    if (heap.algo === 'cheney') {
      const start = heap.fromSpace === 0 ? 0 : heap.half;
      const end = start + heap.half - 1;
      for (let i = start; i <= end; i++) if (!used.has(i)) return i;
      return -1;
    }
    if (heap.algo === 'generational') {
      const [lo, hi] = getGenRange(preferredGen || 'eden');
      for (let i = lo; i <= hi; i++) if (!used.has(i)) return i;
      return -1;
    }
    for (let i = 0; i < heap.capacity; i++) if (!used.has(i)) return i;
    return -1;
  }

  function recomputeRefCounts(heap) {
    const map = new Map();
    heap.objects.forEach((o) => { if (o.alive) map.set(o.id, 0); });
    heap.roots.forEach((r) => {
      if (map.has(r.target)) map.set(r.target, map.get(r.target) + 1);
    });
    heap.objects.forEach((o) => {
      if (!o.alive) return;
      o.refs.forEach((tid) => {
        if (map.has(tid)) map.set(tid, map.get(tid) + 1);
      });
    });
    heap.objects.forEach((o) => {
      if (o.alive) o.refCount = map.get(o.id) || 0;
    });
  }

  function computeReachable(heap) {
    const visited = new Set();
    const queue = [];
    heap.roots.forEach((r) => {
      const o = findObj(heap, r.target);
      if (o && !visited.has(o.id)) {
        visited.add(o.id);
        queue.push(o);
      }
    });
    while (queue.length) {
      const cur = queue.shift();
      cur.refs.forEach((tid) => {
        const t = findObj(heap, tid);
        if (t && !visited.has(t.id)) {
          visited.add(t.id);
          queue.push(t);
        }
      });
    }
    return visited;
  }

  function computeFragmentation(heap) {
    const live = heap.objects.filter((o) => o.alive);
    if (live.length === 0) return 0;
    if (heap.algo === 'cheney') {
      const base = heap.fromSpace === 0 ? 0 : heap.half;
      const slots = live.map((o) => o.slot - base).sort((a, b) => a - b);
      const maxS = slots[slots.length - 1];
      const holes = (maxS + 1) - slots.length;
      return Math.round((holes / (maxS + 1)) * 100);
    }
    const slots = live.map((o) => o.slot).sort((a, b) => a - b);
    const span = slots[slots.length - 1] - slots[0] + 1;
    const holes = span - slots.length;
    return span > 0 ? Math.round((holes / span) * 100) : 0;
  }

  function gcAllocate(heap, label, rootName, gen) {
    const slot = findFreeSlot(heap, gen || 'eden');
    if (slot < 0) return { ok: false, error: 'Heap/space full! Run GC Collect first.' };
    const id = 'O' + heap.nextId++;
    const o = makeObj(id, label || ('Obj ' + id), slot, { gen: gen || 'eden', age: 0 });
    heap.objects.push(o);
    if (rootName) {
      heap.roots.push({ name: rootName, target: id });
    }
    recomputeRefCounts(heap);
    return { ok: true, object: o };
  }

  function gcAddEdge(heap, fromId, toId) {
    const a = findObj(heap, fromId);
    const b = findObj(heap, toId);
    if (!a || !b) return { ok: false, error: 'Invalid object ID.' };
    if (a.refs.includes(toId)) return { ok: false, error: 'Reference already exists.' };
    a.refs.push(toId);
    recomputeRefCounts(heap);
    return { ok: true };
  }

  function gcRemoveEdge(heap, fromId, toId) {
    const a = findObj(heap, fromId);
    if (!a) return { ok: false, error: 'Invalid object ID.' };
    a.refs = a.refs.filter((x) => x !== toId);
    recomputeRefCounts(heap);
    return { ok: true };
  }

  function gcDropRoot(heap, rootNameOrIdx) {
    const idx = typeof rootNameOrIdx === 'number'
      ? rootNameOrIdx
      : heap.roots.findIndex((r) => r.name === rootNameOrIdx);
    if (idx < 0 || idx >= heap.roots.length) return { ok: false, error: 'Root not found.' };
    heap.roots.splice(idx, 1);
    recomputeRefCounts(heap);
    return { ok: true };
  }

  function gcAddRoot(heap, name, targetId) {
    if (!findObj(heap, targetId)) return { ok: false, error: 'Target object not live.' };
    heap.roots.push({ name: name || ('r' + (heap.roots.length + 1)), target: targetId });
    recomputeRefCounts(heap);
    return { ok: true };
  }

  function gcCollect(heap, mode) {
    // mode optional; for generational: 'minor' or 'major'
    const trace = [];
    const aliveBefore = heap.objects.filter((o) => o.alive);
    const reachable = computeReachable(heap);
    let freed = [];
    let leaked = [];
    let promoted = 0;

    // Reset visual flags
    heap.objects.forEach((o) => { o.mark = false; o.forwarding = null; o.leaked = false; o.color = 'white'; });

    if (heap.algo === 'mark-sweep') {
      trace.push('Phase 1 — MARK (tri-color BFS from Stack Roots)');
      heap.roots.forEach((r) => {
        const o = findObj(heap, r.target);
        if (o && !o.mark) { o.mark = true; o.color = 'grey'; trace.push(`  Root ${r.name} → ${o.id} (${o.label}) [GREY]`); }
      });
      const q = heap.objects.filter((o) => o.alive && o.mark);
      while (q.length) {
        const cur = q.shift();
        cur.color = 'black';
        cur.refs.forEach((tid) => {
          const t = findObj(heap, tid);
          if (t && !t.mark) {
            t.mark = true; t.color = 'grey'; q.push(t);
            trace.push(`  Trace ${cur.id} → ${t.id} (${t.label}) [GREY]`);
          }
        });
        trace.push(`  Finished ${cur.id} [BLACK]`);
      }
      trace.push('Phase 2 — SWEEP (reclaim all unmarked objects, including cycles)');
      aliveBefore.forEach((o) => {
        if (!o.mark) {
          o.alive = false;
          freed.push(o);
          trace.push(`  Reclaimed ${o.id} (${o.label}) at slot #${o.slot} (+${o.bytes}B)`);
        }
      });
      if (!freed.length) trace.push('  No unreachable garbage found.');
    } else if (heap.algo === 'refcount') {
      trace.push('Reference Counting — cascading decrement of RC == 0 objects');
      recomputeRefCounts(heap);
      let changed = true;
      while (changed) {
        changed = false;
        heap.objects.forEach((o) => {
          if (o.alive && o.refCount === 0) {
            o.alive = false;
            freed.push(o);
            changed = true;
            trace.push(`  RC(${o.id})=0 → freed ${o.label} (+${o.bytes}B), decrementing refs [${o.refs.join(', ') || 'none'}]`);
            recomputeRefCounts(heap);
          }
        });
      }
      // Check unreachable objects still alive (leaked cycles!)
      heap.objects.forEach((o) => {
        if (o.alive && !reachable.has(o.id)) {
          o.leaked = true;
          leaked.push(o);
        }
      });
      if (leaked.length) {
        trace.push(`⚠ MEMORY LEAK: Unreachable cycle keeps RC ≥ 1 → [${leaked.map((o) => `${o.id}(RC=${o.refCount})`).join(', ')}]`);
      }
      if (!freed.length && !leaked.length) trace.push('  All live objects have valid root paths.');
    } else if (heap.algo === 'cheney') {
      const fromBase = heap.fromSpace === 0 ? 0 : heap.half;
      const toBase = heap.fromSpace === 0 ? heap.half : 0;
      let freePtr = toBase;
      let scanPtr = toBase;
      const copied = [];
      const oldToNew = new Map();

      trace.push(`Cheney Semi-Space Copy: FromSpace [${fromBase}..${fromBase + heap.half - 1}] → ToSpace [${toBase}..${toBase + heap.half - 1}]`);

      function copyObj(o) {
        if (oldToNew.has(o.id)) return oldToNew.get(o.id);
        const newSlot = freePtr++;
        oldToNew.set(o.id, newSlot);
        o.forwarding = newSlot;
        o.mark = true;
        o.color = 'black';
        copied.push(o);
        trace.push(`  Copy ${o.id} (${o.label}) slot #${o.slot} → ToSpace #${newSlot} (forward ptr installed)`);
        return newSlot;
      }

      heap.roots.forEach((r) => {
        const o = findObj(heap, r.target);
        if (o) copyObj(o);
      });
      while (scanPtr < freePtr) {
        const cur = copied[scanPtr - toBase];
        trace.push(`  Scan ToSpace #${scanPtr} (${cur.id})`);
        cur.refs.forEach((tid) => {
          const t = findObj(heap, tid);
          if (t) copyObj(t);
        });
        scanPtr++;
      }
      aliveBefore.forEach((o) => {
        if (oldToNew.has(o.id)) {
          o.slot = oldToNew.get(o.id);
        } else {
          o.alive = false;
          freed.push(o);
          trace.push(`  Discard dead ${o.id} (${o.label}) in old FromSpace`);
        }
      });
      heap.fromSpace = heap.fromSpace === 0 ? 1 : 0;
      trace.push(`Flip spaces! Active FromSpace is now [${toBase}..${toBase + heap.half - 1}]. Fragmentation = 0%.`);
    } else if (heap.algo === 'generational') {
      const major = mode === 'major';
      trace.push(major ? 'MAJOR (Full) GC — collecting Eden, Survivor, and Old' : 'MINOR (Young) GC — collecting Eden + Survivor (using Remembered Set)');
      const youngReachable = new Set();
      const q = [];
      heap.roots.forEach((r) => {
        const o = findObj(heap, r.target);
        if (o && (major || o.gen !== 'old')) {
          if (!youngReachable.has(o.id)) { youngReachable.add(o.id); q.push(o); trace.push(`  Root ${r.name} → ${o.id} (${o.gen})`); }
        }
      });
      if (!major) {
        // Remembered set: Old -> Young pointers act as extra roots for minor GC
        heap.objects.forEach((o) => {
          if (o.alive && o.gen === 'old') {
            o.refs.forEach((tid) => {
              const t = findObj(heap, tid);
              if (t && t.gen !== 'old' && !youngReachable.has(t.id)) {
                youngReachable.add(t.id); q.push(t);
                trace.push(`  Remembered Set: Old ${o.id} → ${t.gen} ${t.id}`);
              }
            });
          }
        });
      }
      while (q.length) {
        const cur = q.shift();
        cur.mark = true; cur.color = 'black';
        cur.refs.forEach((tid) => {
          const t = findObj(heap, tid);
          if (t && (major || t.gen !== 'old') && !youngReachable.has(t.id)) {
            youngReachable.add(t.id); q.push(t);
          }
        });
      }
      // Sweep dead objects in collected generations
      aliveBefore.forEach((o) => {
        const inScope = major || o.gen !== 'old';
        if (inScope && !youngReachable.has(o.id)) {
          o.alive = false;
          freed.push(o);
          trace.push(`  Reclaimed ${o.gen} ${o.id} (${o.label}) (+${o.bytes}B)`);
        }
      });
      // Promote surviving young objects
      heap.objects.forEach((o) => {
        if (o.alive && o.gen !== 'old' && youngReachable.has(o.id)) {
          o.age += 1;
          if (o.gen === 'eden') {
            const sSlot = findFreeSlot(heap, 'survivor');
            if (sSlot >= 0) {
              o.gen = 'survivor'; o.slot = sSlot; promoted++;
              trace.push(`  Promote ${o.id} Eden → Survivor #${sSlot} (age=${o.age})`);
            }
          } else if (o.gen === 'survivor' && o.age >= 2) {
            const oSlot = findFreeSlot(heap, 'old');
            if (oSlot >= 0) {
              o.gen = 'old'; o.slot = oSlot; promoted++;
              trace.push(`  Promote ${o.id} Survivor → Old #${oSlot} (age=${o.age})`);
            }
          }
        }
      });
      if (!major) {
        heap.objects.forEach((o) => {
          if (o.alive && o.gen === 'old' && !reachable.has(o.id)) {
            o.leaked = true;
            leaked.push(o);
            trace.push(`  Tenured garbage note: Old ${o.id} awaits Major GC`);
          }
        });
      }
    }

    // Prune dangling refs from surviving objects
    const aliveIds = new Set(heap.objects.filter((o) => o.alive).map((o) => o.id));
    heap.objects.forEach((o) => {
      if (o.alive) o.refs = o.refs.filter((tid) => aliveIds.has(tid));
    });
    heap.roots = heap.roots.filter((r) => aliveIds.has(r.target));
    recomputeRefCounts(heap);

    const freedBytes = freed.reduce((s, o) => s + o.bytes, 0);
    const liveObjs = heap.objects.filter((o) => o.alive);
    const liveBytes = liveObjs.reduce((s, o) => s + o.bytes, 0);
    const leakedBytes = leaked.reduce((s, o) => s + o.bytes, 0);

    heap.leakedIds = leaked.map((o) => o.id);
    heap.stats.collections += 1;
    heap.stats.lastFreed = freed.length;
    heap.stats.lastFreedBytes = freedBytes;
    heap.stats.lastPromoted = promoted;
    heap.stats.totalFreed += freed.length;
    heap.lastTrace = trace;

    return {
      freedCount: freed.length,
      freedIds: freed.map((o) => o.id),
      freedBytes,
      liveCount: liveObjs.length,
      liveBytes,
      leakedIds: heap.leakedIds.slice(),
      leakedBytes,
      promoted,
      fragmentationPct: computeFragmentation(heap),
      trace
    };
  }

  function gcSummary(heap) {
    const live = heap.objects.filter((o) => o.alive);
    const reachable = computeReachable(heap);
    const unreachable = live.filter((o) => !reachable.has(o.id));
    const liveBytes = live.reduce((s, o) => s + o.bytes, 0);
    const leakedBytes = heap.objects.filter((o) => o.alive && o.leaked).reduce((s, o) => s + o.bytes, 0);
    return {
      liveCount: live.length,
      liveBytes,
      totalBytes: heap.capacity * SLOT_BYTES,
      unreachableCount: unreachable.length,
      leakedCount: heap.leakedIds.length,
      leakedBytes,
      fragmentationPct: computeFragmentation(heap),
      collections: heap.stats.collections
    };
  }

  /* ==========================================================================
     2. CLOSURES, ENVIRONMENT FRAMES & SCOPING ENGINE
     Lexical (Static) Scoping vs Dynamic Scoping
     ========================================================================== */
  const scopeScenarios = [
    {
      id: 'shadowing',
      name: 'Classic Shadowing (f called inside g)',
      summary: 'Shows the textbook difference between Lexical and Dynamic scope when g shadows x.',
      code: [
        'let x = 10;                 // Global',
        'function f() { return x; }  // Defined where x = 10',
        'function g() {',
        '  let x = 99;               // Shadows x in g',
        '  return f();               // Calls f from inside g!',
        '}',
        'g();'
      ],
      lexicalResult: '10',
      dynamicResult: '99',
      why: 'Under Lexical (static) scope, f captured Global where x = 10 at DEFINITION time. Under Dynamic scope, f walks the CALL stack and hits g\'s x = 99.',
      steps: [
        {
          line: 1, action: 'Declare global x = 10', activeEnv: 'E0', callStack: ['Global'],
          envs: [{ id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { x: '10' }, note: 'Top-level frame' }],
          note: 'Global frame E0 stores x = 10.'
        },
        {
          line: 2, action: 'Create closure f (captures E0)', activeEnv: 'E0', callStack: ['Global'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { x: '10', f: '⟨fn, env:E0⟩' }, note: 'Closure f stores pointer to E0!' }
          ],
          note: 'A closure is a pair: (code, defining environment E0).'
        },
        {
          line: 4, action: 'Call g() → allocate frame E1 with local x = 99', activeEnv: 'E1', callStack: ['Global', 'g()'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { x: '10', f: '⟨fn, env:E0⟩' } },
            { id: 'E1', name: 'g()', lexParent: 'E0', dynParent: 'E0', bindings: { x: '99' }, note: 'Local x shadows Global x' }
          ],
          note: 'g pushes frame E1 onto the call stack with its own x = 99.'
        },
        {
          line: 5, action: 'Call f() from inside g() → allocate frame E2', activeEnv: 'E2', callStack: ['Global', 'g()', 'f()'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { x: '10', f: '⟨fn, env:E0⟩' }, captured: true },
            { id: 'E1', name: 'g()', lexParent: 'E0', dynParent: 'E0', bindings: { x: '99' } },
            { id: 'E2', name: 'f()', lexParent: 'E0', dynParent: 'E1', bindings: {}, note: 'lex→E0 (def site) | dyn→E1 (call site)' }
          ],
          note: 'Lexical lookup follows E2 → E0 ⇒ x = 10. Dynamic lookup follows E2 → E1 ⇒ x = 99!'
        }
      ]
    },
    {
      id: 'counter',
      name: 'Counter Closure (Persistent Heap Frame)',
      summary: 'makeCounter returns an inner function whose lexical frame outlives the outer call.',
      code: [
        'function makeCounter() {',
        '  let count = 0;',
        '  return () => ++count;     // Captures E1!',
        '}',
        'const c = makeCounter();',
        'c(); // → 1',
        'c(); // → 2'
      ],
      lexicalResult: '1, then 2',
      dynamicResult: 'Error (count popped when makeCounter returned!)',
      why: 'Lexical closures keep E1 alive on the heap after makeCounter returns. Dynamic scope lacks captured frames, so count vanishes on return.',
      steps: [
        {
          line: 5, action: 'Call makeCounter() → create frame E1 (count = 0)', activeEnv: 'E1', callStack: ['Global', 'makeCounter()'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { makeCounter: '⟨fn, E0⟩' } },
            { id: 'E1', name: 'makeCounter()', lexParent: 'E0', dynParent: 'E0', bindings: { count: '0' }, note: 'Allocated for invocation' }
          ],
          note: 'count = 0 is allocated in E1.'
        },
        {
          line: 3, action: 'Return inner arrow capturing E1', activeEnv: 'E0', callStack: ['Global'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { c: '⟨fn, env:E1⟩' } },
            { id: 'E1', name: 'makeCounter() [Heap]', lexParent: 'E0', dynParent: null, bindings: { count: '0' }, captured: true, note: 'Escapes stack → kept on heap!' }
          ],
          note: 'makeCounter returned, yet E1 survives because c holds a reference to it.'
        },
        {
          line: 6, action: 'First c() call → ++count in E1 → 1', activeEnv: 'E2', callStack: ['Global', 'c()'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { c: '⟨fn, env:E1⟩' } },
            { id: 'E1', name: 'makeCounter() [Heap]', lexParent: 'E0', dynParent: null, bindings: { count: '1' }, captured: true },
            { id: 'E2', name: 'c()', lexParent: 'E1', dynParent: 'E0', bindings: {}, note: 'Mutates E1.count → 1' }
          ],
          note: 'c() reads & mutates count in captured frame E1. Returns 1.'
        },
        {
          line: 7, action: 'Second c() call → ++count in E1 → 2', activeEnv: 'E3', callStack: ['Global', 'c()'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { c: '⟨fn, env:E1⟩' } },
            { id: 'E1', name: 'makeCounter() [Heap]', lexParent: 'E0', dynParent: null, bindings: { count: '2' }, captured: true },
            { id: 'E3', name: 'c()', lexParent: 'E1', dynParent: 'E0', bindings: {}, note: 'Mutates E1.count → 2' }
          ],
          note: 'Same E1 frame persists across calls. Calling makeCounter() again creates a fresh E1\'.'
        }
      ]
    },
    {
      id: 'loop-var',
      name: 'Loop Closure Bug: var vs let',
      summary: 'Why var prints [3, 3, 3] while block-scoped let prints [0, 1, 2].',
      code: [
        'const fns = [];',
        'for (let i = 0; i < 3; i++) {  // vs var i = 0',
        '  fns.push(() => i);',
        '}',
        'fns.map(fn => fn());'
      ],
      lexicalResult: 'let: [0, 1, 2]  |  var: [3, 3, 3]',
      dynamicResult: '[3, 3, 3] (single shared mutable i)',
      why: 'var is function-scoped so all 3 closures share ONE mutable cell (final value 3). let creates a fresh lexical binding per iteration.',
      steps: [
        {
          line: 2, action: 'var i: one shared frame E_loop', activeEnv: 'E_loop', callStack: ['Global', 'for (var)'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { fns: '[f0, f1, f2]' } },
            { id: 'E_loop', name: 'Shared var Frame', lexParent: 'E0', dynParent: 'E0', bindings: { i: '3' }, captured: true, note: 'All 3 closures point HERE!' }
          ],
          note: 'With var, f0, f1, f2 all capture the same E_loop where i eventually becomes 3.'
        },
        {
          line: 3, action: 'let i: fresh frame per iteration (0, 1, 2)', activeEnv: 'E_i2', callStack: ['Global', 'for (let)'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { fns: '[f0, f1, f2]' } },
            { id: 'E_i0', name: 'Iter 0', lexParent: 'E0', dynParent: 'E0', bindings: { i: '0' }, captured: true },
            { id: 'E_i1', name: 'Iter 1', lexParent: 'E0', dynParent: 'E0', bindings: { i: '1' }, captured: true },
            { id: 'E_i2', name: 'Iter 2', lexParent: 'E0', dynParent: 'E0', bindings: { i: '2' }, captured: true }
          ],
          note: 'With let, each loop iteration allocates a fresh immutable-per-closure binding: [0, 1, 2].'
        }
      ]
    },
    {
      id: 'adder',
      name: 'Higher-Order Adder (Currying)',
      summary: 'Returning specialized functions that retain their outer parameter x.',
      code: [
        'const makeAdder = x => y => x + y;',
        'const add5 = makeAdder(5);',
        'const x = 100;              // Unrelated global x',
        'add5(3);                    // → ?'
      ],
      lexicalResult: '8 (uses captured x = 5)',
      dynamicResult: '103 (wrongly grabs caller x = 100!)',
      why: 'Higher-order functions break catastrophically under dynamic scope because caller variables accidentally hijack captured parameters.',
      steps: [
        {
          line: 2, action: 'makeAdder(5) captures x = 5 in E1', activeEnv: 'E1', callStack: ['Global', 'makeAdder(5)'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { makeAdder: '⟨fn, E0⟩', add5: '⟨fn y, env:E1⟩' } },
            { id: 'E1', name: 'makeAdder(5)', lexParent: 'E0', dynParent: 'E0', bindings: { x: '5' }, captured: true }
          ],
          note: 'add5 remembers x = 5 inside E1.'
        },
        {
          line: 4, action: 'Call add5(3) after defining global x = 100', activeEnv: 'E2', callStack: ['Global (x=100)', 'add5(3)'],
          envs: [
            { id: 'E0', name: 'Global', lexParent: null, dynParent: null, bindings: { x: '100', add5: '⟨fn y, env:E1⟩' } },
            { id: 'E1', name: 'makeAdder(5)', lexParent: 'E0', dynParent: null, bindings: { x: '5' }, captured: true },
            { id: 'E2', name: 'add5(3)', lexParent: 'E1', dynParent: 'E0', bindings: { y: '3' }, note: 'Lex: 5+3=8 | Dyn: 100+3=103' }
          ],
          note: 'Lexical scope safely returns 8; dynamic scope leaks global x=100 and returns 103.'
        }
      ]
    }
  ];

  /* ==========================================================================
     3. EVALUATION STRATEGIES & PARAMETER PASSING ENGINE
     Call-by-Value | Call-by-Name | Call-by-Need | Call-by-Reference
     ========================================================================== */
  const evalPresets = [
    {
      id: 'const-diverge',
      name: 'const(42, loop()) — Non-terminating unused arg',
      expr: 'const(42, loop())   // where const(a, b) = a',
      note: 'Classic test distinguishing strict (CBV/CBR) from non-strict (CBN/CBNeed) evaluation.'
    },
    {
      id: 'double-inc',
      name: 'double(inc()) — Effectful arg used twice',
      expr: 'double(inc())       // where double(x) = x + x, counter starts at 1',
      note: 'Exposes the crucial difference between Call-by-Name (re-evaluates thunk!) and Call-by-Need (memoizes thunk!).'
    },
    {
      id: 'square-add',
      name: 'square(3 + 4) — Pure arg used twice',
      expr: 'square(3 + 4)       // where square(x) = x * x',
      note: 'Shows step count overhead of CBN re-evaluating (3 + 4) twice vs CBV/CBNeed evaluating once.'
    },
    {
      id: 'alias-swap',
      name: 'bumpBoth(a, a) — Aliasing & Caller Mutation',
      expr: 'a = 5; bumpBoth(a, a) // where bumpBoth(x, y) = { x = x + 1; y = y + 10; return x + y; }',
      note: 'Shows Call-by-Reference mutating the caller variable directly (with x & y aliasing the same slot!).'
    }
  ];

  function evaluateStrategy(presetId, strategy) {
    // Returns { strategy, terminated, result, steps, sideEffects, callerAfter, trace }
    const trace = [];
    let steps = 0;
    let sideEffects = 0;
    const step = (msg) => { steps++; trace.push(`${steps}. ${msg}`); };

    if (presetId === 'const-diverge') {
      if (strategy === 'cbv' || strategy === 'cbr') {
        step(`Evaluate arg 1: 42 → 42`);
        step(`Evaluate arg 2 BEFORE call: loop() → loop()`);
        step(`loop() → loop() (infinite recursion!)`);
        step(`ABORTED at step cap — ${strategy.toUpperCase()} diverges on unused infinite argument.`);
        return { strategy, terminated: false, result: '⊥ (diverges)', steps: '∞ (capped 20)', sideEffects: 0, callerAfter: '—', trace };
      }
      if (strategy === 'cbn') {
        step(`Wrap args as thunks: a := ⟨42⟩, b := ⟨loop()⟩`);
        step(`Enter body of const(a, b) = a`);
        step(`Force thunk a → 42`);
        step(`Thunk b = ⟨loop()⟩ is NEVER forced → terminates!`);
        return { strategy, terminated: true, result: '42', steps, sideEffects: 0, callerAfter: '—', trace };
      }
      // cbneed
      step(`Wrap args as memoized thunks (shareable): a := ⟨42⟩, b := ⟨loop()⟩`);
      step(`Enter body of const(a, b) = a`);
      step(`Force & memoize thunk a → 42 (cached)`);
      step(`Thunk b = ⟨loop()⟩ is NEVER forced → terminates!`);
      return { strategy, terminated: true, result: '42', steps, sideEffects: 0, callerAfter: '—', trace };
    }

    if (presetId === 'double-inc') {
      let counter = 1;
      const inc = (tag) => {
        sideEffects++;
        const v = counter++;
        step(`${tag} execute inc() → counter becomes ${counter}, returns ${v}`);
        return v;
      };
      if (strategy === 'cbv') {
        const v = inc('Eval arg once:');
        step(`Bind x = ${v}`);
        step(`Evaluate x + x = ${v} + ${v} → ${v + v}`);
        return { strategy, terminated: true, result: String(v + v), steps, sideEffects, callerAfter: `counter = ${counter}`, trace };
      }
      if (strategy === 'cbr') {
        step(`Note: inc() returns an r-value, so CBR materializes a temporary location holding its evaluated result`);
        const v = inc('Eval temp slot:');
        step(`Bind x → &temp (${v})`);
        step(`Evaluate *x + *x = ${v} + ${v} → ${v + v}`);
        return { strategy, terminated: true, result: String(v + v), steps, sideEffects, callerAfter: `counter = ${counter}`, trace };
      }
      if (strategy === 'cbn') {
        step(`Substitute unevaluated expression: inc() + inc()`);
        const v1 = inc('1st occurrence:');
        const v2 = inc('2nd occurrence (RE-EVAL!):');
        step(`Compute ${v1} + ${v2} → ${v1 + v2} (BUGGY/SURPRISING with side effects!)`);
        return { strategy, terminated: true, result: String(v1 + v2), steps, sideEffects, callerAfter: `counter = ${counter}`, trace };
      }
      // cbneed
      step(`Create memoized thunk x := ⟨inc(), evaluated: false⟩`);
      step(`Evaluate x + x: force x (cache miss)`);
      const v = inc('Thunk forced once:');
      step(`Update thunk x := ⟨${v}, evaluated: true⟩ (memoized!)`);
      step(`2nd x read hits cache → ${v}; compute ${v} + ${v} → ${v + v}`);
      return { strategy, terminated: true, result: String(v + v), steps, sideEffects, callerAfter: `counter = ${counter}`, trace };
    }

    if (presetId === 'square-add') {
      if (strategy === 'cbv') {
        step(`Evaluate arg: 3 + 4 → 7`);
        step(`Bind x = 7`);
        step(`Evaluate x * x = 7 * 7 → 49`);
        return { strategy, terminated: true, result: '49', steps, sideEffects: 0, callerAfter: '—', trace };
      }
      if (strategy === 'cbr') {
        step(`Materialize temp = 3 + 4 → 7`);
        step(`Bind x → &temp (7)`);
        step(`Evaluate (*x) * (*x) = 7 * 7 → 49`);
        return { strategy, terminated: true, result: '49', steps, sideEffects: 0, callerAfter: '—', trace };
      }
      if (strategy === 'cbn') {
        step(`Substitute expr: (3 + 4) * (3 + 4)`);
        step(`Evaluate left (3 + 4) → 7`);
        step(`Re-evaluate right (3 + 4) → 7  (duplicate work!)`);
        step(`Evaluate 7 * 7 → 49`);
        return { strategy, terminated: true, result: '49', steps, sideEffects: 0, callerAfter: '—', trace };
      }
      // cbneed
      step(`Create memoized thunk x := ⟨3 + 4⟩`);
      step(`Left x forces thunk: 3 + 4 → 7 (memoized!)`);
      step(`Right x hits memoized value → 7`);
      step(`Evaluate 7 * 7 → 49`);
      return { strategy, terminated: true, result: '49', steps, sideEffects: 0, callerAfter: '—', trace };
    }

    // alias-swap: a = 5; bumpBoth(a, a)
    let a = 5;
    if (strategy === 'cbr') {
      step(`Caller frame: a = 5 at address @0x100`);
      step(`Bind x → @0x100, y → @0x100  (x and y ALIAS a!)`);
      sideEffects++; a = a + 1; step(`x = x + 1 mutates @0x100 → a = ${a}`);
      sideEffects++; a = a + 10; step(`y = y + 10 mutates @0x100 → a = ${a}`);
      const res = a + a;
      step(`return x + y = ${a} + ${a} → ${res} (caller a is now ${a}!)`);
      return { strategy, terminated: true, result: String(res), steps, sideEffects, callerAfter: `a = ${a} (MUTATED!)`, trace };
    }
    if (strategy === 'cbv') {
      step(`Caller frame: a = 5`);
      step(`Copy values: local x = 5, local y = 5 (independent slots)`);
      let x = a, y = a;
      x = x + 1; step(`x = x + 1 → local x = ${x}`);
      y = y + 10; step(`y = y + 10 → local y = ${y}`);
      step(`return x + y = ${x} + ${y} → ${x + y} (caller a untouched = 5)`);
      return { strategy, terminated: true, result: String(x + y), steps, sideEffects: 0, callerAfter: 'a = 5 (unchanged)', trace };
    }
    if (strategy === 'cbn') {
      step(`Note: pure CBN has no mutable l-value slots; simulating name substitution`);
      step(`Copy thunk x := ⟨a⟩, y := ⟨a⟩; local updates stay isolated unless language allows l-value thunks (Algol 60)`);
      sideEffects++; a = a + 1; step(`Algol-60 style x = x + 1 updates a → ${a}`);
      sideEffects++; a = a + 10; step(`Algol-60 style y = y + 10 updates a → ${a}`);
      step(`return a + a → ${a + a}`);
      return { strategy, terminated: true, result: String(a + a), steps, sideEffects, callerAfter: `a = ${a} (Algol l-value)`, trace };
    }
    // cbneed (pure languages disallow mutable parameter aliasing)
    step(`Pure Call-by-Need (Haskell): immutable bindings — parameters cannot mutate caller a`);
    step(`Evaluates local copy: x' = 5 + 1 = 6, y' = 5 + 10 = 15`);
    step(`return x' + y' → 21 (caller a stays 5)`);
    return { strategy, terminated: true, result: '21', steps, sideEffects: 0, callerAfter: 'a = 5 (immutable)', trace };
  }

  /* ==========================================================================
     4. HINDLEY-MILNER TYPE INFERENCE ENGINE (ALGORITHM W)
     Real tokenizer, parser, Robinson unification, occurs check, let-polymorphism
     ========================================================================== */
  const hmPresets = [
    { id: 'id', name: 'Identity', code: 'fn x => x', expect: '∀a. a -> a' },
    { id: 'const', name: 'Const (K combinator)', code: 'fn x => fn y => x', expect: '∀a b. a -> b -> a' },
    { id: 'twice', name: 'Twice (apply f twice)', code: 'fn f => fn x => f (f x)', expect: '∀a. (a -> a) -> a -> a' },
    { id: 'compose', name: 'Function Composition', code: 'fn f => fn g => fn x => f (g x)', expect: '∀a b c. (a -> b) -> (c -> a) -> c -> b' },
    { id: 's-comb', name: 'S Combinator', code: 'fn x => fn y => fn z => x z (y z)', expect: '∀a b c. (a -> b -> c) -> (a -> b) -> a -> c' },
    { id: 'let-poly', name: 'Let-Polymorphism', code: 'let id = fn x => x in (id 42, id true)', expect: 'Int * Bool' },
    { id: 'map-pair', name: 'Higher-order if', code: 'fn f => fn p => if f (fst p) then snd p else 0', expect: '∀a. (a -> Bool) -> (a * Int) -> Int' },
    { id: 'err-mismatch', name: 'Type Error: 1 + true', code: 'fn x => x + true', expect: 'ERROR: Type mismatch' },
    { id: 'err-occurs', name: 'Occurs Check: fn x => x x', code: 'fn x => x x', expect: 'ERROR: Occurs check' }
  ];

  // Type constructors
  const tVar = (name) => ({ tag: 'var', name });
  const tCon = (name) => ({ tag: 'con', name });
  const tArrow = (from, to) => ({ tag: 'arrow', from, to });
  const tPair = (fst, snd) => ({ tag: 'pair', fst, snd });
  const tList = (elem) => ({ tag: 'list', elem });
  const T_INT = tCon('Int');
  const T_BOOL = tCon('Bool');
  const T_UNIT = tCon('Unit');

  function fmtType(t, prec) {
    prec = prec || 0;
    if (t.tag === 'var') return t.name;
    if (t.tag === 'con') return t.name;
    if (t.tag === 'list') return `List ${fmtType(t.elem, 3)}`;
    if (t.tag === 'pair') {
      const s = `${fmtType(t.fst, 2)} * ${fmtType(t.snd, 2)}`;
      return prec > 1 ? `(${s})` : s;
    }
    if (t.tag === 'arrow') {
      const s = `${fmtType(t.from, 1)} -> ${fmtType(t.to, 0)}`;
      return prec > 0 ? `(${s})` : s;
    }
    return '?';
  }

  function prettyScheme(vars, type) {
    // Normalize generated type var names to a, b, c, ...
    const seen = new Map();
    const alpha = 'abcdefghijklmnopqrstuvwxyz';
    const nextName = () => {
      const i = seen.size;
      return i < 26 ? alpha[i] : 't' + i;
    };
    const quantSet = new Set(vars);
    const orderedVars = [];
    function visit(t) {
      if (t.tag === 'var') {
        if (!seen.has(t.name)) {
          const nn = nextName();
          seen.set(t.name, nn);
          if (quantSet.has(t.name)) orderedVars.push(nn);
        }
        return tVar(seen.get(t.name));
      }
      if (t.tag === 'arrow') return tArrow(visit(t.from), visit(t.to));
      if (t.tag === 'pair') return tPair(visit(t.fst), visit(t.snd));
      if (t.tag === 'list') return tList(visit(t.elem));
      return t;
    }
    const norm = visit(type);
    const prefix = orderedVars.length ? `∀${orderedVars.join(' ')}. ` : '';
    return prefix + fmtType(norm, 0);
  }

  function ftvType(t) {
    const s = new Set();
    (function go(x) {
      if (x.tag === 'var') s.add(x.name);
      else if (x.tag === 'arrow') { go(x.from); go(x.to); }
      else if (x.tag === 'pair') { go(x.fst); go(x.snd); }
      else if (x.tag === 'list') { go(x.elem); }
    })(t);
    return s;
  }

  function applySubstType(subst, t) {
    if (t.tag === 'var') return subst[t.name] ? applySubstType(subst, subst[t.name]) : t;
    if (t.tag === 'arrow') return tArrow(applySubstType(subst, t.from), applySubstType(subst, t.to));
    if (t.tag === 'pair') return tPair(applySubstType(subst, t.fst), applySubstType(subst, t.snd));
    if (t.tag === 'list') return tList(applySubstType(subst, t.elem));
    return t;
  }

  function applySubstScheme(subst, sc) {
    const s2 = Object.assign({}, subst);
    sc.vars.forEach((v) => { delete s2[v]; });
    return { vars: sc.vars.slice(), type: applySubstType(s2, sc.type) };
  }

  function applySubstEnv(subst, env) {
    const out = {};
    Object.keys(env).forEach((k) => { out[k] = applySubstScheme(subst, env[k]); });
    return out;
  }

  function ftvEnv(env) {
    const s = new Set();
    Object.keys(env).forEach((k) => {
      const sc = env[k];
      const fv = ftvType(sc.type);
      sc.vars.forEach((v) => fv.delete(v));
      fv.forEach((v) => s.add(v));
    });
    return s;
  }

  function composeSubst(s2, s1) {
    const out = Object.assign({}, s2);
    Object.keys(s1).forEach((k) => { out[k] = applySubstType(s2, s1[k]); });
    return out;
  }

  function generalize(env, t) {
    const envFv = ftvEnv(env);
    const vars = Array.from(ftvType(t)).filter((v) => !envFv.has(v));
    return { vars, type: t };
  }

  // Lexer for tiny ML syntax
  function hmTokenize(src) {
    const toks = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (src.slice(i, i + 2) === '=>') { toks.push({ k: 'ARROW', v: '=>' }); i += 2; continue; }
      if (src.slice(i, i + 2) === '->') { toks.push({ k: 'ARROW', v: '->' }); i += 2; continue; }
      if (src.slice(i, i + 2) === '==') { toks.push({ k: 'OP', v: '==' }); i += 2; continue; }
      if (src.slice(i, i + 2) === '&&') { toks.push({ k: 'OP', v: '&&' }); i += 2; continue; }
      if (src.slice(i, i + 2) === '||') { toks.push({ k: 'OP', v: '||' }); i += 2; continue; }
      if ('(),.λ\\=+-*<'.includes(c)) {
        if (c === '\\' || c === 'λ') toks.push({ k: 'LAM', v: c });
        else if (c === '.') toks.push({ k: 'DOT', v: '.' });
        else if (c === '(') toks.push({ k: 'LP', v: '(' });
        else if (c === ')') toks.push({ k: 'RP', v: ')' });
        else if (c === ',') toks.push({ k: 'COMMA', v: ',' });
        else if (c === '=') toks.push({ k: 'EQ', v: '=' });
        else toks.push({ k: 'OP', v: c });
        i++;
        continue;
      }
      if (/[0-9]/.test(c)) {
        let j = i;
        while (j < src.length && /[0-9]/.test(src[j])) j++;
        toks.push({ k: 'INT', v: src.slice(i, j) });
        i = j;
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_']/.test(src[j])) j++;
        const w = src.slice(i, j);
        const kw = ['fn', 'let', 'in', 'if', 'then', 'else', 'true', 'false'];
        toks.push({ k: kw.includes(w) ? w.toUpperCase() : 'ID', v: w });
        i = j;
        continue;
      }
      throw new Error(`Unexpected character '${c}' at position ${i}`);
    }
    toks.push({ k: 'EOF', v: '' });
    return toks;
  }

  function hmParse(src) {
    const toks = hmTokenize(src);
    let p = 0;
    const peek = () => toks[p];
    const eat = (k) => {
      const t = toks[p];
      if (k && t.k !== k) throw new Error(`Expected ${k}, got '${t.v || t.k}'`);
      p++;
      return t;
    };

    function parseExpr() {
      const t = peek();
      if (t.k === 'FN' || t.k === 'LAM') {
        eat();
        const params = [];
        while (peek().k === 'ID') params.push(eat('ID').v);
        if (!params.length) throw new Error('Expected parameter name after fn / λ');
        if (peek().k === 'ARROW' || peek().k === 'DOT') eat();
        else throw new Error("Expected '=>' or '.' after lambda parameters");
        let body = parseExpr();
        for (let i = params.length - 1; i >= 0; i--) {
          body = { tag: 'lam', param: params[i], body };
        }
        return body;
      }
      if (t.k === 'LET') {
        eat('LET');
        const name = eat('ID').v;
        eat('EQ');
        const val = parseExpr();
        eat('IN');
        const body = parseExpr();
        return { tag: 'let', name, val, body };
      }
      if (t.k === 'IF') {
        eat('IF');
        const c = parseExpr();
        eat('THEN');
        const tr = parseExpr();
        eat('ELSE');
        const fl = parseExpr();
        return { tag: 'if', c, t: tr, e: fl };
      }
      return parseBin(0);
    }

    const PREC = { '||': 1, '&&': 2, '==': 3, '<': 3, '+': 4, '-': 4, '*': 5 };
    function parseBin(minP) {
      let left = parseApp();
      while (peek().k === 'OP' && PREC[peek().v] >= minP) {
        const op = eat('OP').v;
        const right = parseBin(PREC[op] + 1);
        left = { tag: 'bin', op, left, right };
      }
      return left;
    }

    function parseApp() {
      let expr = parseAtom();
      while (['INT', 'TRUE', 'FALSE', 'ID', 'LP'].includes(peek().k)) {
        const arg = parseAtom();
        expr = { tag: 'app', fn: expr, arg };
      }
      return expr;
    }

    function parseAtom() {
      const t = peek();
      if (t.k === 'INT') { eat(); return { tag: 'lit', kind: 'Int', value: t.v }; }
      if (t.k === 'TRUE' || t.k === 'FALSE') { eat(); return { tag: 'lit', kind: 'Bool', value: t.v }; }
      if (t.k === 'ID') { eat(); return { tag: 'var', name: t.v }; }
      if (t.k === 'LP') {
        eat('LP');
        if (peek().k === 'RP') { eat('RP'); return { tag: 'lit', kind: 'Unit', value: '()' }; }
        const first = parseExpr();
        if (peek().k === 'COMMA') {
          eat('COMMA');
          const second = parseExpr();
          eat('RP');
          return { tag: 'pair', fst: first, snd: second };
        }
        eat('RP');
        return first;
      }
      throw new Error(`Unexpected token '${t.v || t.k}'`);
    }

    const ast = parseExpr();
    if (peek().k !== 'EOF') throw new Error(`Trailing token '${peek().v}'`);
    return ast;
  }

  function hmInfer(src) {
    let tvIdx = 0;
    const fresh = () => tVar('t' + tvIdx++);
    const logs = [];
    const equations = [];
    const substLog = [];

    function instantiate(sc) {
      const map = {};
      sc.vars.forEach((v) => { map[v] = fresh(); });
      return applySubstType(map, sc.type);
    }

    function bindVar(name, t) {
      if (t.tag === 'var' && t.name === name) return {};
      if (ftvType(t).has(name)) {
        throw new Error(`Occurs check failed: cannot construct infinite type ${name} ~ ${fmtType(t)}`);
      }
      const s = {};
      s[name] = t;
      substLog.push(`{ ${name} ↦ ${fmtType(t)} }`);
      return s;
    }

    function mgu(t1, t2, why) {
      equations.push(`${fmtType(t1)} ~ ${fmtType(t2)}${why ? '   (' + why + ')' : ''}`);
      if (t1.tag === 'con' && t2.tag === 'con' && t1.name === t2.name) return {};
      if (t1.tag === 'var') return bindVar(t1.name, t2);
      if (t2.tag === 'var') return bindVar(t2.name, t1);
      if (t1.tag === 'arrow' && t2.tag === 'arrow') {
        const s1 = mgu(t1.from, t2.from, 'arrow param');
        const s2 = mgu(applySubstType(s1, t1.to), applySubstType(s1, t2.to), 'arrow return');
        return composeSubst(s2, s1);
      }
      if (t1.tag === 'pair' && t2.tag === 'pair') {
        const s1 = mgu(t1.fst, t2.fst, 'pair fst');
        const s2 = mgu(applySubstType(s1, t1.snd), applySubstType(s1, t2.snd), 'pair snd');
        return composeSubst(s2, s1);
      }
      if (t1.tag === 'list' && t2.tag === 'list') {
        return mgu(t1.elem, t2.elem, 'list elem');
      }
      throw new Error(`Type mismatch: cannot unify ${fmtType(t1)} with ${fmtType(t2)}`);
    }

    const baseEnv = {
      fst: { vars: ['a', 'b'], type: tArrow(tPair(tVar('a'), tVar('b')), tVar('a')) },
      snd: { vars: ['a', 'b'], type: tArrow(tPair(tVar('a'), tVar('b')), tVar('b')) },
      not: { vars: [], type: tArrow(T_BOOL, T_BOOL) },
      pair: { vars: ['a', 'b'], type: tArrow(tVar('a'), tArrow(tVar('b'), tPair(tVar('a'), tVar('b')))) },
      fix: { vars: ['a'], type: tArrow(tArrow(tVar('a'), tVar('a')), tVar('a')) },
      nil: { vars: ['a'], type: tList(tVar('a')) },
      cons: { vars: ['a'], type: tArrow(tVar('a'), tArrow(tList(tVar('a')), tList(tVar('a')))) },
      head: { vars: ['a'], type: tArrow(tList(tVar('a')), tVar('a')) },
      isEmpty: { vars: ['a'], type: tArrow(tList(tVar('a')), T_BOOL) }
    };

    function W(env, node) {
      if (node.tag === 'lit') {
        const t = node.kind === 'Int' ? T_INT : node.kind === 'Bool' ? T_BOOL : T_UNIT;
        logs.push(`Literal ${node.value} : ${fmtType(t)}`);
        return { s: {}, t };
      }
      if (node.tag === 'var') {
        if (!env[node.name]) throw new Error(`Unbound variable '${node.name}'`);
        const t = instantiate(env[node.name]);
        logs.push(`Var ${node.name} ↦ instantiated as ${fmtType(t)}`);
        return { s: {}, t };
      }
      if (node.tag === 'lam') {
        const tv = fresh();
        logs.push(`Lam fn ${node.param}: assume ${node.param} : ${fmtType(tv)}`);
        const env2 = Object.assign({}, env);
        env2[node.param] = { vars: [], type: tv };
        const { s, t } = W(env2, node.body);
        const fnT = tArrow(applySubstType(s, tv), t);
        logs.push(`Lam fn ${node.param} : ${fmtType(fnT)}`);
        return { s, t: fnT };
      }
      if (node.tag === 'app') {
        const tv = fresh();
        const r1 = W(env, node.fn);
        const r2 = W(applySubstEnv(r1.s, env), node.arg);
        const s3 = mgu(applySubstType(r2.s, r1.t), tArrow(r2.t, tv), 'application');
        const resS = composeSubst(s3, composeSubst(r2.s, r1.s));
        const resT = applySubstType(s3, tv);
        logs.push(`App result : ${fmtType(resT)}`);
        return { s: resS, t: resT };
      }
      if (node.tag === 'let') {
        const r1 = W(env, node.val);
        const env1 = applySubstEnv(r1.s, env);
        const sc = generalize(env1, r1.t);
        logs.push(`Let-generalize ${node.name} : ${prettyScheme(sc.vars, sc.type)}`);
        const env2 = Object.assign({}, env1);
        env2[node.name] = sc;
        const r2 = W(env2, node.body);
        return { s: composeSubst(r2.s, r1.s), t: r2.t };
      }
      if (node.tag === 'pair') {
        const r1 = W(env, node.fst);
        const r2 = W(applySubstEnv(r1.s, env), node.snd);
        const t = tPair(applySubstType(r2.s, r1.t), r2.t);
        return { s: composeSubst(r2.s, r1.s), t };
      }
      if (node.tag === 'if') {
        const r1 = W(env, node.c);
        const sc = mgu(r1.t, T_BOOL, 'if condition');
        const s1 = composeSubst(sc, r1.s);
        const r2 = W(applySubstEnv(s1, env), node.t);
        const s2 = composeSubst(r2.s, s1);
        const r3 = W(applySubstEnv(s2, env), node.e);
        const sb = mgu(applySubstType(r3.s, r2.t), r3.t, 'if branches');
        return { s: composeSubst(sb, composeSubst(r3.s, s2)), t: applySubstType(sb, r3.t) };
      }
      if (node.tag === 'bin') {
        const isArith = ['+', '-', '*'].includes(node.op);
        const isCmp = node.op === '<';
        const isEq = node.op === '==';
        const r1 = W(env, node.left);
        const r2 = W(applySubstEnv(r1.s, env), node.right);
        const s12 = composeSubst(r2.s, r1.s);
        const lt = applySubstType(r2.s, r1.t);
        const rt = r2.t;
        if (isArith) {
          const sa = mgu(lt, T_INT, `op '${node.op}' lhs`);
          const sb = mgu(applySubstType(sa, rt), T_INT, `op '${node.op}' rhs`);
          return { s: composeSubst(sb, composeSubst(sa, s12)), t: T_INT };
        }
        if (isCmp) {
          const sa = mgu(lt, T_INT, `op '<' lhs`);
          const sb = mgu(applySubstType(sa, rt), T_INT, `op '<' rhs`);
          return { s: composeSubst(sb, composeSubst(sa, s12)), t: T_BOOL };
        }
        if (isEq) {
          const sa = mgu(lt, rt, `op '==' operands`);
          return { s: composeSubst(sa, s12), t: T_BOOL };
        }
        // && ||
        const sa = mgu(lt, T_BOOL, `op '${node.op}' lhs`);
        const sb = mgu(applySubstType(sa, rt), T_BOOL, `op '${node.op}' rhs`);
        return { s: composeSubst(sb, composeSubst(sa, s12)), t: T_BOOL };
      }
      throw new Error('Unknown AST node: ' + node.tag);
    }

    try {
      const ast = hmParse(src);
      const { s, t } = W(baseEnv, ast);
      const finalT = applySubstType(s, t);
      const scheme = generalize({}, finalT);
      return {
        ok: true,
        type: prettyScheme(scheme.vars, scheme.type),
        rawType: fmtType(finalT),
        equations,
        substitutions: substLog,
        logs,
        ast
      };
    } catch (err) {
      return {
        ok: false,
        error: err.message,
        equations,
        substitutions: substLog,
        logs
      };
    }
  }

  /* ==========================================================================
     5. SUBTYPING, VARIANCE & GENERICS ENGINE
     Animal -> Dog -> Puppy, Cat | Co / Contra / Invariance + Soundness proof
     ========================================================================== */
  const varianceHierarchy = {
    Any: null,
    Animal: 'Any',
    Dog: 'Animal',
    Puppy: 'Dog',
    Cat: 'Animal'
  };

  function isSubtype(sub, sup) {
    let cur = sub;
    while (cur) {
      if (cur === sup) return true;
      cur = varianceHierarchy[cur] || null;
    }
    return false;
  }

  const varianceContexts = [
    { id: 'readonly', name: 'ReadOnlyList<+T>', variance: 'covariant', desc: 'Producer (out-only): only returns T values.' },
    { id: 'sink', name: 'Sink<-T>', variance: 'contravariant', desc: 'Consumer (in-only): only accepts T values.' },
    { id: 'mutable', name: 'MutableArray<T> (Safe)', variance: 'invariant', desc: 'Both reads & writes T — must be invariant for soundness!' },
    { id: 'mutable-unsound', name: 'Java/TS Array<+T> (Unsound!)', variance: 'covariant-unsound', desc: 'Famous historical pitfall: allows Dog[] → Animal[] assignment.' },
    { id: 'fn-ret', name: '() → +T  (Return Position)', variance: 'covariant', desc: 'Function return type is covariant in T.' },
    { id: 'fn-arg', name: '-T → Void  (Param Position)', variance: 'contravariant', desc: 'Function parameter type is contravariant in T.' },
    { id: 'callback', name: '((T → Void) → Void)  (Callback)', variance: 'covariant', desc: 'Double contravariance (− × − = +) flips back to covariant!' }
  ];

  function checkVariance(contextId, subType, supType) {
    // Tests: Is C<subType> <: C<supType> ?
    const ctx = varianceContexts.find((c) => c.id === contextId) || varianceContexts[0];
    const directSub = isSubtype(subType, supType);
    const revSub = isSubtype(supType, subType);
    const eq = subType === supType;

    let allowed = false;
    let sound = true;
    let reason = '';
    let proof = [];

    if (ctx.variance === 'covariant') {
      allowed = directSub;
      reason = allowed
        ? `Allowed: ${subType} <: ${supType} and ${ctx.name} is covariant (+T).`
        : `Rejected: ${subType} is NOT a subtype of ${supType}.`;
      proof = allowed
        ? [`Caller expects a ${ctx.name.replace('T', supType)}.`, `Every ${subType} produced IS-A ${supType}.`, `No write path exists, so no invalid value can be injected.`]
        : [`Cannot substitute ${subType} where ${supType} is required under covariance.`];
    } else if (ctx.variance === 'contravariant') {
      allowed = revSub;
      reason = allowed
        ? `Allowed: ${supType} <: ${subType} and ${ctx.name} is contravariant (−T).`
        : `Rejected: contravariance reverses direction — needs ${supType} <: ${subType}.`;
      proof = allowed
        ? [`Caller will pass a ${supType} in.`, `Handler accepts any ${subType}, and every ${supType} IS-A ${subType}.`, `Safe under Liskov Substitution Principle (LSP)!`]
        : [`Caller could pass a ${supType}, which a ${subType}-only consumer cannot safely handle.`];
    } else if (ctx.variance === 'invariant') {
      allowed = eq;
      reason = allowed
        ? `Allowed: exact match ${subType} = ${supType} (invariant).`
        : `Rejected: ${ctx.name} is invariant — both reads & writes require exact type equality!`;
      proof = allowed
        ? [`Identical types trivially guarantee safe reads and writes.`]
        : [
          `If Dog[] <: Animal[] were allowed:`,
          `  const dogs: Dog[] = [new Dog()];`,
          `  const animals: Animal[] = dogs; // alias!`,
          `  animals.push(new Cat());        // looks valid on Animal[]!`,
          `  dogs[1].bark();                 // BOOM: Cat cannot bark!`
        ];
    } else {
      // covariant-unsound (Java / TS array pitfall)
      allowed = directSub;
      sound = eq || !directSub;
      reason = allowed && !eq
        ? `⚠ COMPILES (UNSOUND!): Java/TS permits ${subType}[] <: ${supType}[], risking runtime ArrayStoreException!`
        : allowed
          ? `Safe only because ${subType} = ${supType}.`
          : `Rejected: ${subType} is NOT a subtype of ${supType}.`;
      proof = allowed && !eq
        ? [
          `${subType}[] dogs = new ${subType}[2];`,
          `${supType}[] animals = dogs;        // Accepted at compile time!`,
          `animals[0] = new Cat();           // Runtime check needed!`,
          `→ Java throws java.lang.ArrayStoreException (runtime cost on every store).`,
          `→ TypeScript has NO runtime check — silent type-system corruption!`
        ]
        : [`No unsound aliasing occurs here.`];
    }

    return { context: ctx, subType, supType, directSub, revSub, allowed, sound, reason, proof };
  }

  /* ==========================================================================
     6. ALGEBRAIC DATA TYPES (ADTs), CARDINALITY & EXHAUSTIVENESS
     ========================================================================== */
  const adtBaseTypes = {
    Never: 0n,
    Unit: 1n,
    Bool: 2n,
    RGB: 3n,
    Weekday: 7n,
    Byte: 256n,
    Int16: 65536n,
    Int32: 4294967296n
  };

  function adtCardinality(node) {
    if (!node) return 0n;
    if (node.kind === 'base') return adtBaseTypes[node.name] !== undefined ? adtBaseTypes[node.name] : 1n;
    if (node.kind === 'product') return node.fields.reduce((acc, f) => acc * adtCardinality(f), 1n);
    if (node.kind === 'sum') return node.variants.reduce((acc, v) => acc + adtCardinality(v), 0n);
    if (node.kind === 'option') return adtCardinality(node.inner) + 1n;
    if (node.kind === 'result') return adtCardinality(node.ok) + adtCardinality(node.err);
    if (node.kind === 'fn') {
      const a = adtCardinality(node.from);
      const b = adtCardinality(node.to);
      if (a === 0n) return 1n;
      if (a > 64n && b > 1n) return null; // astronomically huge
      let res = 1n;
      for (let i = 0n; i < a; i++) res *= b;
      return res;
    }
    return 1n;
  }

  function formatBigCard(n) {
    if (n === null) return 'astronomical (b^a)';
    const s = n.toString();
    if (s.length <= 12) return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${s[0]}.${s.slice(1, 4)} × 10^${s.length - 1}`;
  }

  const exhaustPresets = [
    {
      id: 'result-bool',
      name: 'Result<Bool, Err> (Err = Timeout | Io)',
      typeDesc: 'Ok(Bool) | Err(Timeout | Io)',
      universe: ['Ok(true)', 'Ok(false)', 'Err(Timeout)', 'Err(Io)'],
      defaultArms: ['Ok(true)', 'Ok(false)', 'Err(Timeout)']
    },
    {
      id: 'opt-opt-bool',
      name: 'Option<Option<Bool>> (5 inhabitants)',
      typeDesc: 'None | Some(None) | Some(Some(true)) | Some(Some(false))',
      universe: ['None', 'Some(None)', 'Some(Some(true))', 'Some(Some(false))'],
      defaultArms: ['None', 'Some(None)', 'Some(Some(true))', 'Some(Some(false))', '_']
    },
    {
      id: 'traffic',
      name: 'TrafficLight (3 variants)',
      typeDesc: 'Red | Yellow | Green',
      universe: ['Red', 'Yellow', 'Green'],
      defaultArms: ['Red', 'Green']
    },
    {
      id: 'bool-pair',
      name: '(Bool, Bool) Product (4 values)',
      typeDesc: '(Bool, Bool)',
      universe: ['(true, true)', '(true, false)', '(false, true)', '(false, false)'],
      defaultArms: ['(true, _)', '(false, true)', '(true, false)']
    }
  ];

  function matchesUniverseValue(pattern, value) {
    const p = pattern.trim().replace(/\s+/g, '');
    const v = value.trim().replace(/\s+/g, '');
    if (p === '_') return true;
    if (p === v) return true;
    // Wildcard inside parens: e.g., Ok(_), Err(_), Some(_), (true, _), (_, false)
    const pRegex = '^' + p
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/_/g, '[^,()]+') + '$';
    try {
      // Handle nested wildcard like Some(_) matching Some(Some(true))
      if (p.includes('_') && /^([A-Za-z]+)\(_\)$/.test(p)) {
        const tag = p.slice(0, p.indexOf('('));
        return v.startsWith(tag + '(') && v.endsWith(')');
      }
      return new RegExp(pRegex).test(v);
    } catch (_) {
      return false;
    }
  }

  function checkExhaustiveness(universe, arms) {
    const covered = new Set();
    const unreachable = [];
    const armMatches = [];

    arms.forEach((raw, idx) => {
      const pat = raw.trim();
      if (!pat) return;
      const newlyCovered = [];
      universe.forEach((u) => {
        if (!covered.has(u) && matchesUniverseValue(pat, u)) {
          covered.add(u);
          newlyCovered.push(u);
        }
      });
      if (newlyCovered.length === 0) {
        unreachable.push({
          index: idx + 1,
          pattern: pat,
          reason: covered.size === universe.length
            ? 'All inhabitants were already matched by earlier arms.'
            : 'Already subsumed by an earlier arm or does not match any inhabitant.'
        });
      }
      armMatches.push({ index: idx + 1, pattern: pat, covers: newlyCovered });
    });

    const missing = universe.filter((u) => !covered.has(u));
    return {
      exhaustive: missing.length === 0,
      universeSize: universe.length,
      coveredCount: covered.size,
      missing,
      unreachable,
      armMatches
    };
  }

  /* ==========================================================================
     7. UNTYPED LAMBDA CALCULUS PARSER & STEP-BY-STEP REDUCER
     α-renaming | Normal-order β-reduction | η-reduction | Church encodings
     ========================================================================== */
  const lcMacros = {
    I: '(\\x. x)',
    K: '(\\x. \\y. x)',
    S: '(\\x. \\y. \\z. x z (y z))',
    TRUE: '(\\t. \\f. t)',
    FALSE: '(\\t. \\f. f)',
    NOT: '(\\b. b (\\t. \\f. f) (\\t. \\f. t))',
    AND: '(\\p. \\q. p q (\\t. \\f. f))',
    OR: '(\\p. \\q. p (\\t. \\f. t) q)',
    IF: '(\\b. \\t. \\f. b t f)',
    '0': '(\\f. \\x. x)',
    '1': '(\\f. \\x. f x)',
    '2': '(\\f. \\x. f (f x))',
    '3': '(\\f. \\x. f (f (f x)))',
    ZERO: '(\\f. \\x. x)',
    SUCC: '(\\n. \\f. \\x. f (n f x))',
    ADD: '(\\m. \\n. \\f. \\x. m f (n f x))',
    MUL: '(\\m. \\n. \\f. m (n f))',
    OMEGA: '((\\x. x x) (\\x. x x))',
    Y: '(\\f. (\\x. f (x x)) (\\x. f (x x)))'
  };

  const lcPresets = [
    { id: 'id-app', name: 'Identity: (λx. x) y', code: '(\\x. x) y' },
    { id: 'alpha-cap', name: 'α-Renaming: (λx. λy. x) y', code: '(\\x. \\y. x) y' },
    { id: 'church-not', name: 'Church Boolean: NOT TRUE', code: 'NOT TRUE' },
    { id: 'church-and', name: 'Church Boolean: AND TRUE FALSE', code: 'AND TRUE FALSE' },
    { id: 'church-succ', name: 'Church Numeral: SUCC 2', code: 'SUCC 2' },
    { id: 'church-add', name: 'Church Numeral: ADD 2 3', code: 'ADD 2 3' },
    { id: 'eta-demo', name: 'η-Reduction: λx. f x', code: '\\x. f x' },
    { id: 'y-comb', name: 'Y-Combinator Step: Y g', code: 'Y g' },
    { id: 'omega', name: 'Ω Divergence: (λx. x x)(λx. x x)', code: 'OMEGA' }
  ];

  function lcTokenize(src) {
    const toks = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '\\' || c === 'λ') { toks.push({ k: 'LAM' }); i++; continue; }
      if (c === '.') { toks.push({ k: 'DOT' }); i++; continue; }
      if (c === '(') { toks.push({ k: 'LP' }); i++; continue; }
      if (c === ')') { toks.push({ k: 'RP' }); i++; continue; }
      if (/[A-Za-z0-9_']/.test(c)) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_']/.test(src[j])) j++;
        toks.push({ k: 'ID', v: src.slice(i, j) });
        i = j;
        continue;
      }
      throw new Error(`Unexpected char '${c}' in lambda term`);
    }
    toks.push({ k: 'EOF' });
    return toks;
  }

  function lcParse(src) {
    const toks = lcTokenize(src);
    let p = 0;
    const peek = () => toks[p];
    const eat = (k) => {
      const t = toks[p];
      if (k && t.k !== k) throw new Error(`Expected ${k}, got ${t.v || t.k}`);
      p++;
      return t;
    };

    function parseExpr() {
      if (peek().k === 'LAM') {
        eat('LAM');
        const params = [];
        while (peek().k === 'ID') params.push(eat('ID').v);
        if (!params.length) throw new Error('Expected variable after λ');
        eat('DOT');
        let body = parseExpr();
        for (let i = params.length - 1; i >= 0; i--) {
          body = { tag: 'abs', param: params[i], body };
        }
        return body;
      }
      let expr = parseAtom();
      while (['ID', 'LP', 'LAM'].includes(peek().k)) {
        const arg = peek().k === 'LAM' ? parseExpr() : parseAtom();
        expr = { tag: 'app', fn: expr, arg };
      }
      return expr;
    }

    function parseAtom() {
      const t = peek();
      if (t.k === 'ID') {
        eat();
        if (lcMacros[t.v]) return lcParse(lcMacros[t.v]);
        return { tag: 'var', name: t.v };
      }
      if (t.k === 'LP') {
        eat('LP');
        const e = parseExpr();
        eat('RP');
        return e;
      }
      throw new Error(`Unexpected token '${t.v || t.k}' in lambda term`);
    }

    const ast = parseExpr();
    if (peek().k !== 'EOF') throw new Error(`Trailing token '${peek().v || peek().k}'`);
    return ast;
  }

  function lcFmt(node, useUnicode) {
    const lam = useUnicode === false ? '\\' : 'λ';
    function go(n, prec) {
      if (n.tag === 'var') return n.name;
      if (n.tag === 'abs') {
        const s = `${lam}${n.param}. ${go(n.body, 0)}`;
        return prec > 0 ? `(${s})` : s;
      }
      const f = go(n.fn, 1);
      const a = go(n.arg, 2);
      const s = `${f} ${a}`;
      return prec > 1 ? `(${s})` : s;
    }
    return go(node, 0);
  }

  function lcFV(node) {
    const s = new Set();
    (function go(n) {
      if (n.tag === 'var') s.add(n.name);
      else if (n.tag === 'abs') {
        const inner = lcFV(n.body);
        inner.delete(n.param);
        inner.forEach((v) => s.add(v));
      } else {
        go(n.fn);
        go(n.arg);
      }
    })(node);
    return s;
  }

  function lcAllVars(node) {
    const s = new Set();
    (function go(n) {
      if (n.tag === 'var') s.add(n.name);
      else if (n.tag === 'abs') { s.add(n.param); go(n.body); }
      else { go(n.fn); go(n.arg); }
    })(node);
    return s;
  }

  function freshVar(base, avoid) {
    let cand = base + "'";
    let k = 1;
    while (avoid.has(cand)) { cand = base + (++k); }
    return cand;
  }

  function lcSubst(node, target, val, alphaNotes) {
    if (node.tag === 'var') return node.name === target ? lcClone(val) : node;
    if (node.tag === 'app') {
      return { tag: 'app', fn: lcSubst(node.fn, target, val, alphaNotes), arg: lcSubst(node.arg, target, val, alphaNotes) };
    }
    // abs
    if (node.param === target) return lcClone(node); // shadowed
    const valFV = lcFV(val);
    if (valFV.has(node.param)) {
      const avoid = new Set([...lcAllVars(node.body), ...lcAllVars(val), target]);
      const nv = freshVar(node.param, avoid);
      if (alphaNotes) alphaNotes.push(`α: λ${node.param} → λ${nv} (prevent capture of '${node.param}')`);
      const renamedBody = lcSubst(node.body, node.param, { tag: 'var', name: nv }, alphaNotes);
      return { tag: 'abs', param: nv, body: lcSubst(renamedBody, target, val, alphaNotes) };
    }
    return { tag: 'abs', param: node.param, body: lcSubst(node.body, target, val, alphaNotes) };
  }

  function lcClone(n) {
    if (n.tag === 'var') return { tag: 'var', name: n.name };
    if (n.tag === 'abs') return { tag: 'abs', param: n.param, body: lcClone(n.body) };
    return { tag: 'app', fn: lcClone(n.fn), arg: lcClone(n.arg) };
  }

  function lcStepNormal(node) {
    if (node.tag === 'app' && node.fn.tag === 'abs') {
      const alphaNotes = [];
      const next = lcSubst(node.fn.body, node.fn.param, node.arg, alphaNotes);
      return { changed: true, node: next, kind: 'β', alphaNotes, redex: lcFmt(node) };
    }
    if (node.tag === 'app') {
      const l = lcStepNormal(node.fn);
      if (l.changed) return { changed: true, node: { tag: 'app', fn: l.node, arg: lcClone(node.arg) }, kind: l.kind, alphaNotes: l.alphaNotes, redex: l.redex };
      const r = lcStepNormal(node.arg);
      if (r.changed) return { changed: true, node: { tag: 'app', fn: lcClone(node.fn), arg: r.node }, kind: r.kind, alphaNotes: r.alphaNotes, redex: r.redex };
      return { changed: false, node };
    }
    if (node.tag === 'abs') {
      const b = lcStepNormal(node.body);
      if (b.changed) return { changed: true, node: { tag: 'abs', param: node.param, body: b.node }, kind: b.kind, alphaNotes: b.alphaNotes, redex: b.redex };
    }
    return { changed: false, node };
  }

  function lcStepEta(node) {
    if (node.tag === 'abs' && node.body.tag === 'app' && node.body.arg.tag === 'var' && node.body.arg.name === node.param) {
      if (!lcFV(node.body.fn).has(node.param)) {
        return { changed: true, node: lcClone(node.body.fn), kind: 'η', alphaNotes: [], redex: lcFmt(node) };
      }
    }
    if (node.tag === 'abs') {
      const b = lcStepEta(node.body);
      if (b.changed) return { changed: true, node: { tag: 'abs', param: node.param, body: b.node }, kind: 'η', alphaNotes: [], redex: b.redex };
    }
    if (node.tag === 'app') {
      const l = lcStepEta(node.fn);
      if (l.changed) return { changed: true, node: { tag: 'app', fn: l.node, arg: lcClone(node.arg) }, kind: 'η', alphaNotes: [], redex: l.redex };
      const r = lcStepEta(node.arg);
      if (r.changed) return { changed: true, node: { tag: 'app', fn: lcClone(node.fn), arg: r.node }, kind: 'η', alphaNotes: [], redex: r.redex };
    }
    return { changed: false, node };
  }

  function decodeChurchNumeral(node) {
    if (node.tag !== 'abs' || node.body.tag !== 'abs') return null;
    const f = node.param;
    const x = node.body.param;
    if (f === x) return null;
    let cur = node.body.body;
    let n = 0;
    while (cur.tag === 'app' && cur.fn.tag === 'var' && cur.fn.name === f) {
      n++;
      cur = cur.arg;
      if (n > 200) return null;
    }
    return cur.tag === 'var' && cur.name === x ? n : null;
  }

  function decodeChurchBool(node) {
    if (node.tag !== 'abs' || node.body.tag !== 'abs') return null;
    const t = node.param;
    const f = node.body.param;
    if (t === f || node.body.body.tag !== 'var') return null;
    if (node.body.body.name === t) return 'TRUE';
    if (node.body.body.name === f) return 'FALSE';
    return null;
  }

  function lcReduce(src, opts) {
    opts = opts || {};
    const maxSteps = opts.maxSteps || 40;
    const doEta = opts.eta !== false;
    try {
      let cur = lcParse(src);
      const steps = [{ step: 0, kind: 'start', expr: lcFmt(cur), alphaNotes: [] }];
      let haltedByLimit = false;
      const seen = new Set([lcFmt(cur)]);
      let cycle = false;

      for (let i = 1; i <= maxSteps; i++) {
        const res = lcStepNormal(cur);
        if (!res.changed) break;
        cur = res.node;
        const txt = lcFmt(cur);
        steps.push({ step: i, kind: res.kind, expr: txt, alphaNotes: res.alphaNotes, redex: res.redex });
        if (seen.has(txt)) { cycle = true; break; }
        seen.add(txt);
        if (i === maxSteps) haltedByLimit = true;
      }

      if (doEta && !cycle && !haltedByLimit) {
        for (let j = 0; j < 8; j++) {
          const er = lcStepEta(cur);
          if (!er.changed) break;
          cur = er.node;
          steps.push({ step: steps.length, kind: 'η', expr: lcFmt(cur), alphaNotes: [], redex: er.redex });
        }
      }

      return {
        ok: true,
        normalForm: lcFmt(cur),
        steps,
        stepCount: steps.length - 1,
        terminated: !haltedByLimit && !cycle,
        cycle,
        haltedByLimit,
        churchNum: decodeChurchNumeral(cur),
        churchBool: decodeChurchBool(cur)
      };
    } catch (err) {
      return { ok: false, error: err.message, steps: [] };
    }
  }

  /* ==========================================================================
     8. LANGUAGE PARADIGMS & RUNTIME COMPARISON MATRIX
     ========================================================================== */
  const langMatrix = [
    {
      lang: 'C', typing: 'Static', safety: 'Weak', exec: 'AOT Compiled',
      memory: 'Manual (malloc/free)', paradigms: 'Imperative, Procedural',
      inference: 'None', tco: 'Compiler opt', concurrency: 'OS Threads (pthreads)',
      bestFor: 'Kernels, embedded, databases, runtimes', tradeoff: 'Use-after-free, buffer overflows, no generics'
    },
    {
      lang: 'Rust', typing: 'Static', safety: 'Strong', exec: 'AOT Compiled',
      memory: 'Ownership & Borrow Checker', paradigms: 'Multi (FP + Systems)',
      inference: 'Local (HM-like)', tco: 'Limited', concurrency: 'Fearless (Send/Sync, async)',
      bestFor: 'Safe systems, WebAssembly, CLIs, browsers', tradeoff: 'Steep borrow-checker learning curve, compile times'
    },
    {
      lang: 'Go', typing: 'Static', safety: 'Strong', exec: 'AOT Compiled',
      memory: 'Tracing GC (Low-pause)', paradigms: 'Imperative, CSP',
      inference: 'Local (:=)', tco: 'No', concurrency: 'Goroutines & Channels',
      bestFor: 'Cloud services, DevOps tooling, APIs', tradeoff: 'Simpler type system, GC overhead vs Rust/C'
    },
    {
      lang: 'Java', typing: 'Static', safety: 'Strong', exec: 'Bytecode VM + JIT',
      memory: 'Tracing GC (G1/ZGC)', paradigms: 'OOP, Functional-ish',
      inference: 'Local (var)', tco: 'No', concurrency: 'Virtual Threads (Loom)',
      bestFor: 'Enterprise backends, Android, JVM ecosystem', tradeoff: 'Higher RAM footprint, startup warmup'
    },
    {
      lang: 'Python', typing: 'Dynamic', safety: 'Strong', exec: 'Bytecode VM (Interpreted)',
      memory: 'RefCount + Cycle GC', paradigms: 'Multi (OOP, Scripting)',
      inference: 'Optional hints', tco: 'No', concurrency: 'asyncio / GIL (3.13 free-thread)',
      bestFor: 'ML/AI, automation, data science, glue code', tradeoff: 'Slower CPU loops, runtime type errors'
    },
    {
      lang: 'JS / TS', typing: 'Dynamic / Gradual', safety: 'Weak (JS) / Structural (TS)', exec: 'Bytecode + JIT (V8)',
      memory: 'Generational Tracing GC', paradigms: 'Multi (Event, FP, OOP)',
      inference: 'Structural (TS)', tco: 'Spec only (Safari)', concurrency: 'Single-threaded Event Loop',
      bestFor: 'Web UI, full-stack, serverless edge', tradeoff: 'JS coercion quirks; TS erased at runtime'
    },
    {
      lang: 'Haskell', typing: 'Static', safety: 'Strong', exec: 'AOT Compiled (GHC)',
      memory: 'Generational GC', paradigms: 'Pure Functional (Lazy)',
      inference: 'Global (HM + Classes)', tco: 'Yes (lazy)', concurrency: 'Green Threads & STM',
      bestFor: 'Compilers, finance, formal verification', tradeoff: 'Space leaks from laziness, steep theory curve'
    },
    {
      lang: 'OCaml', typing: 'Static', safety: 'Strong', exec: 'AOT Compiled / Bytecode',
      memory: 'Generational GC', paradigms: 'Functional + Imperative',
      inference: 'Global (HM)', tco: 'Yes', concurrency: 'Domains & Effects (5.x)',
      bestFor: 'Proof assistants, static analyzers, HFT', tradeoff: 'Smaller ecosystem than JS/Python'
    },
    {
      lang: 'Elixir', typing: 'Dynamic', safety: 'Strong', exec: 'Bytecode VM (BEAM)',
      memory: 'Per-Process Tracing GC', paradigms: 'Functional, Actor Model',
      inference: 'Optional (gradual WIP)', tco: 'Yes', concurrency: 'Lightweight BEAM Actors',
      bestFor: 'Fault-tolerant telecom, realtime chat, IoT', tradeoff: 'Not suited for heavy numeric/GPU compute'
    },
    {
      lang: 'Zig', typing: 'Static', safety: 'Strong-ish (manual)', exec: 'AOT Compiled',
      memory: 'Manual (Explicit Allocators)', paradigms: 'Imperative, Comptime',
      inference: 'Local', tco: 'No', concurrency: 'OS Threads / async (WIP)',
      bestFor: 'C replacement, game engines, build tools', tradeoff: 'Manual safety burden, pre-1.0 churn'
    }
  ];

  global.PLEngines = {
    SLOT_BYTES,
    createGCHeap,
    gcAllocate,
    gcAddEdge,
    gcRemoveEdge,
    gcDropRoot,
    gcAddRoot,
    gcCollect,
    gcSummary,
    recomputeRefCounts,
    computeFragmentation,
    computeReachable,
    scopeScenarios,
    evalPresets,
    evaluateStrategy,
    hmPresets,
    hmInfer,
    hmParse,
    varianceHierarchy,
    varianceContexts,
    isSubtype,
    checkVariance,
    adtBaseTypes,
    adtCardinality,
    formatBigCard,
    exhaustPresets,
    checkExhaustiveness,
    lcMacros,
    lcPresets,
    lcParse,
    lcFmt,
    lcReduce,
    decodeChurchNumeral,
    decodeChurchBool,
    langMatrix
  };
})(typeof window !== 'undefined' ? window : globalThis);
