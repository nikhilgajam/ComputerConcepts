/* ============================================================================
   PL & Type Theory Studio — UI Controller & Interactive Lab Visualizations
   Zero external dependencies, 100% offline file:// & GitHub Pages ready
   ============================================================================ */
(function () {
  'use strict';

  const E = window.PLEngines;
  const REF = window.PL_REFERENCE || [];
  const TUT = window.PL_TUTORIAL || [];
  const STORAGE_KEY = 'pl_studio_tut_done_v1';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const VIEWS = ['gc', 'scoping', 'eval', 'hm', 'variance', 'adt', 'lambda', 'paradigms'];
  let activeView = 'gc';

  function toast(msg, kind) {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2600);
  }

  function switchView(view) {
    if (!VIEWS.includes(view)) return;
    activeView = view;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.id === 'view-' + view);
    });
    const stage = document.querySelector('.stage');
    if (stage) stage.scrollTop = 0;
  }

  /* ==========================================================================
     LAB 1: GARBAGE COLLECTION (GC) LIVE HEAP VISUALIZER
     ========================================================================== */
  let gcHeap = null;

  function initGc(algo, preset) {
    algo = algo || $('gcAlgo').value;
    preset = preset || $('gcPreset').value;
    gcHeap = E.createGCHeap(algo, preset);
    $('btnGcMajor').classList.toggle('hidden', algo !== 'generational');
    const names = {
      'mark-sweep': 'Mark-and-Sweep',
      refcount: 'Reference Counting',
      cheney: 'Cheney Copying',
      generational: 'Generational GC'
    };
    $('gcAlgoTag').textContent = names[algo] || algo;
    $('gcTraceTag').textContent = 'Ready';
    $('gcTraceTag').className = 'tag ok';
    $('gcTrace').textContent = 'Click "GC Collect" to run ' + (names[algo] || algo) + '.\nTry allocating objects, linking edges, creating cycles, or dropping roots.';
    renderGc();
  }

  function renderGc() {
    const sum = E.gcSummary(gcHeap);
    const liveObjs = gcHeap.objects.filter((o) => o.alive);
    const rootedIds = new Set(gcHeap.roots.map((r) => r.target));

    // KPIs
    $('gcKpis').innerHTML = [
      { l: 'Live Objects', v: sum.liveCount, s: `${sum.liveBytes}B / ${sum.totalBytes}B`, cls: 'accent' },
      { l: 'Unreachable Garbage', v: sum.unreachableCount, s: 'No path from roots', cls: sum.unreachableCount > 0 ? 'warn' : 'ok' },
      { l: 'Leaked Cycles / Bytes', v: `${sum.leakedCount} (${sum.leakedBytes}B)`, s: gcHeap.algo === 'refcount' ? 'RefCount cannot free cycles' : '0 after full collection', cls: sum.leakedCount > 0 ? 'err' : 'ok' },
      { l: 'Fragmentation', v: `${sum.fragmentationPct}%`, s: gcHeap.algo === 'cheney' ? '0% after Cheney copy' : 'Gaps between live slots', cls: sum.fragmentationPct >= 30 ? 'warn' : 'ok' },
      { l: 'Collections Run', v: sum.collections, s: `Last freed: ${gcHeap.stats.lastFreed} (${gcHeap.stats.lastFreedBytes}B)`, cls: '' }
    ].map((k) => `<div class="kpi-card"><span class="kpi-label">${esc(k.l)}</span><span class="kpi-value ${k.cls}">${esc(k.v)}</span><span class="kpi-sub">${esc(k.s)}</span></div>`).join('');

    // Heap slot grid
    const bySlot = new Map();
    liveObjs.forEach((o) => bySlot.set(o.slot, o));

    function renderSlot(i, isToSpace, genLabel) {
      const o = bySlot.get(i);
      if (!o) {
        return `<div class="heap-slot ${isToSpace ? 'tospace' : ''}"><div class="slot-top"><span>#${i}</span><span>${esc(genLabel || 'free')}</span></div><div class="muted" style="text-align:center;font-size:10px;opacity:0.55;">empty</div><div class="slot-meta"><span>0B</span></div></div>`;
      }
      const cls = ['heap-slot', 'used'];
      if (o.leaked) cls.push('leaked');
      else if (rootedIds.has(o.id)) cls.push('rooted');
      else if (gcHeap.algo === 'generational' && o.gen === 'old') cls.push('old-gen');
      else if (gcHeap.algo === 'generational' && o.gen === 'survivor') cls.push('surv-gen');
      const rcBadge = gcHeap.algo === 'refcount' ? `RC=${o.refCount}` : (gcHeap.algo === 'generational' ? `age=${o.age}` : `${o.bytes}B`);
      return `<div class="${cls.join(' ')}">
        <div class="slot-top"><span>#${i}</span><span>${esc(genLabel || (o.leaked ? 'LEAK' : (rootedIds.has(o.id) ? 'ROOT' : 'live')))}</span></div>
        <div class="slot-id">${esc(o.id)}</div>
        <div class="slot-lbl" title="${esc(o.label)}">${esc(o.label)}</div>
        <div class="slot-meta"><span>${esc(rcBadge)}</span><span>${o.refs.length ? '→' + esc(o.refs.join(',')) : 'leaf'}</span></div>
      </div>`;
    }

    let gridHtml = '';
    if (gcHeap.algo === 'cheney') {
      const fBase = gcHeap.fromSpace === 0 ? 0 : 8;
      const tBase = gcHeap.fromSpace === 0 ? 8 : 0;
      gridHtml += `<div class="space-label"><span>FromSpace (Active Allocation: slots #${fBase}..#${fBase + 7})</span><span class="text-accent">bump-ptr allocation</span></div>`;
      gridHtml += '<div class="heap-grid">' + Array.from({ length: 8 }, (_, k) => renderSlot(fBase + k, false, 'FROM')).join('') + '</div>';
      gridHtml += `<div class="space-label"><span>ToSpace (Reserved Copy Target: slots #${tBase}..#${tBase + 7})</span><span class="muted">compacted on collect</span></div>`;
      gridHtml += '<div class="heap-grid">' + Array.from({ length: 8 }, (_, k) => renderSlot(tBase + k, true, 'TO')).join('') + '</div>';
    } else if (gcHeap.algo === 'generational') {
      gridHtml += '<div class="space-label"><span>Young — Eden (#0..#5)</span><span class="text-accent">Fast Minor GC</span></div>';
      gridHtml += '<div class="heap-grid" style="grid-template-columns:repeat(6,minmax(0,1fr));">' + Array.from({ length: 6 }, (_, i) => renderSlot(i, false, 'Eden')).join('') + '</div>';
      gridHtml += '<div class="space-label"><span>Young — Survivor (#6..#9) &nbsp;|&nbsp; Old / Tenured (#10..#15)</span><span style="color:#c084fc;">Age ≥ 2 promotes to Old</span></div>';
      gridHtml += '<div class="heap-grid" style="grid-template-columns:repeat(10,minmax(0,1fr));">' +
        Array.from({ length: 4 }, (_, k) => renderSlot(6 + k, false, 'Surv')).join('') +
        Array.from({ length: 6 }, (_, k) => renderSlot(10 + k, false, 'Old')).join('') +
        '</div>';
    } else {
      gridHtml = '<div class="heap-grid">' + Array.from({ length: 16 }, (_, i) => renderSlot(i, false, '')).join('') + '</div>';
    }
    $('gcHeapGrid').innerHTML = gridHtml;

    // Edge selectors
    const opts = liveObjs.map((o) => `<option value="${esc(o.id)}">${esc(o.id)} (${esc(o.label)})</option>`).join('');
    const prevF = $('gcEdgeFrom').value;
    const prevT = $('gcEdgeTo').value;
    $('gcEdgeFrom').innerHTML = opts;
    $('gcEdgeTo').innerHTML = opts;
    if (liveObjs.some((o) => o.id === prevF)) $('gcEdgeFrom').value = prevF;
    if (liveObjs.some((o) => o.id === prevT)) $('gcEdgeTo').value = prevT;
    else if (liveObjs[1]) $('gcEdgeTo').value = liveObjs[1].id;

    // Roots chips
    if (!gcHeap.roots.length) {
      $('gcRootsList').innerHTML = '<span class="small muted">No stack roots — all objects are unreachable!</span>';
    } else {
      $('gcRootsList').innerHTML = gcHeap.roots.map((r, i) =>
        `<button class="chip ok" data-drop-root="${i}" title="Click to drop root">${esc(r.name)} → ${esc(r.target)} &times;</button>`
      ).join('');
      $('gcRootsList').querySelectorAll('[data-drop-root]').forEach((b) => {
        b.addEventListener('click', () => {
          E.gcDropRoot(gcHeap, Number(b.dataset.dropRoot));
          renderGc();
        });
      });
    }

    renderGcGraphSvg(liveObjs, rootedIds);
  }

  function renderGcGraphSvg(liveObjs, rootedIds) {
    const svg = $('gcGraphSvg');
    const W = 760, H = 230;
    const reachable = E.computeReachable(gcHeap);
    const defs = `<defs>
      <marker id="gcArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker>
      <marker id="gcArrOk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399"/></marker>
      <marker id="gcArrLeak" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#fb7185"/></marker>
    </defs>`;

    const pos = new Map();
    const cols = Math.max(1, Math.min(4, Math.ceil(liveObjs.length / 2)));
    liveObjs.forEach((o, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 195 + col * ((W - 250) / Math.max(1, cols - 1 || 1));
      const y = liveObjs.length <= cols ? H / 2 : (row === 0 ? 68 : 165) + ((col % 2) * 10 - 5);
      pos.set(o.id, { x: cols === 1 ? 420 : x, y });
    });

    let body = `<rect x="14" y="18" width="110" height="${H - 36}" rx="6" fill="#0d1422" stroke="#2d3d57"/>`;
    body += `<text x="69" y="38" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11" font-weight="700">STACK ROOTS</text>`;

    // Roots
    gcHeap.roots.forEach((r, idx) => {
      const ry = 66 + idx * 36;
      if (ry > H - 28) return;
      body += `<rect x="24" y="${ry - 13}" width="90" height="24" rx="4" fill="rgba(52,211,153,0.14)" stroke="#34d399"/>`;
      body += `<text x="69" y="${ry + 3}" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="11">${esc(r.name)}</text>`;
      const tp = pos.get(r.target);
      if (tp) {
        body += `<line x1="114" y1="${ry}" x2="${tp.x - 32}" y2="${tp.y}" stroke="#34d399" stroke-width="1.8" marker-end="url(#gcArrOk)"/>`;
      }
    });

    // Heap edges
    liveObjs.forEach((o) => {
      const a = pos.get(o.id);
      o.refs.forEach((tid) => {
        const b = pos.get(tid);
        if (!a || !b) return;
        const isSelf = o.id === tid;
        const leakEdge = o.leaked || !reachable.has(o.id);
        const col = leakEdge ? '#fb7185' : '#64748b';
        const mk = leakEdge ? 'url(#gcArrLeak)' : 'url(#gcArr)';
        if (isSelf) {
          body += `<path d="M ${a.x + 12} ${a.y - 22} C ${a.x + 42} ${a.y - 54}, ${a.x - 24} ${a.y - 54}, ${a.x - 10} ${a.y - 22}" fill="none" stroke="${col}" stroke-width="1.6" marker-end="${mk}"/>`;
        } else {
          const dx = b.x - a.x, dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len * 10, ny = dx / len * 10;
          const mx = (a.x + b.x) / 2 + nx, my = (a.y + b.y) / 2 + ny;
          const sx = a.x + (dx / len) * 28, sy = a.y + (dy / len) * 22;
          const ex = b.x - (dx / len) * 30, ey = b.y - (dy / len) * 22;
          body += `<path d="M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}" fill="none" stroke="${col}" stroke-width="1.6" marker-end="${mk}"/>`;
        }
      });
    });

    // Nodes
    liveObjs.forEach((o) => {
      const p = pos.get(o.id);
      const stroke = o.leaked ? '#fb7185' : (rootedIds.has(o.id) ? '#34d399' : (!reachable.has(o.id) ? '#fbbf24' : '#38bdf8'));
      const fill = o.leaked ? 'rgba(251,113,133,0.16)' : (rootedIds.has(o.id) ? 'rgba(52,211,153,0.12)' : '#111a29');
      body += `<g>
        <rect x="${p.x - 30}" y="${p.y - 21}" width="60" height="42" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        <text x="${p.x}" y="${p.y - 4}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="700">${esc(o.id)}</text>
        <text x="${p.x}" y="${p.y + 11}" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="9.5">${esc(gcHeap.algo === 'refcount' ? 'RC=' + o.refCount : o.label.slice(0, 8))}</text>
      </g>`;
    });

    if (!liveObjs.length) {
      body += `<text x="440" y="118" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="13">Heap is completely empty (all memory reclaimed!)</text>`;
    }

    svg.innerHTML = defs + body;
  }

  function runGc(mode) {
    const res = E.gcCollect(gcHeap, mode);
    $('gcTrace').textContent = res.trace.join('\n');
    if (res.leakedIds.length) {
      $('gcTraceTag').textContent = `Leaked ${res.leakedIds.length}!`;
      $('gcTraceTag').className = 'tag err';
      toast(`Leak detected: ${res.leakedIds.join(', ')} (${res.leakedBytes}B)`, 'err');
    } else {
      $('gcTraceTag').textContent = `Freed ${res.freedCount} (+${res.freedBytes}B)`;
      $('gcTraceTag').className = 'tag ok';
      toast(`GC freed ${res.freedCount} object(s) (${res.freedBytes}B)`, 'ok');
    }
    renderGc();
  }

  /* ==========================================================================
     LAB 2: CLOSURES & SCOPING
     ========================================================================== */
  let scopeIdx = 0;
  let scopeStep = 0;

  function initScoping() {
    $('scopeScenario').innerHTML = E.scopeScenarios.map((s, i) => `<option value="${i}">${esc(s.name)}</option>`).join('');
    renderScoping();
  }

  function renderScoping() {
    const sc = E.scopeScenarios[scopeIdx];
    const st = sc.steps[scopeStep];
    $('scopeSummaryCallout').innerHTML = `<strong>${esc(sc.name)}:</strong> ${esc(sc.summary)}`;
    $('scopeStepTag').textContent = `Step ${scopeStep + 1} / ${sc.steps.length}`;
    $('scopeLexRes').textContent = sc.lexicalResult;
    $('scopeDynRes').textContent = sc.dynamicResult;
    $('scopeWhy').textContent = sc.why;
    $('scopeStepNote').innerHTML = `<strong>${esc(st.action)}:</strong> ${esc(st.note)}`;

    $('scopeCode').innerHTML = sc.code.map((ln, i) =>
      `<div class="code-line ${i + 1 === st.line ? 'active' : ''}"><span class="code-ln">${i + 1}</span><span>${esc(ln)}</span></div>`
    ).join('');

    $('btnScopePrev').disabled = scopeStep === 0;
    $('btnScopeNext').disabled = scopeStep >= sc.steps.length - 1;

    // Draw Environment Chain SVG
    const svg = $('scopeSvg');
    const defs = `<defs>
      <marker id="lexArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/></marker>
      <marker id="dynArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24"/></marker>
    </defs>`;
    const n = st.envs.length;
    const bw = Math.min(200, Math.floor((600 - (n - 1) * 26) / Math.max(1, n)));
    const gap = Math.max(20, Math.floor((600 - n * bw) / Math.max(1, n - 1 || 1)));
    const startX = n === 1 ? 220 : 20;
    const pos = new Map();
    let html = '';

    st.envs.forEach((env, idx) => {
      const x = startX + idx * (bw + gap);
      const y = env.captured ? 50 : 95;
      const entries = Object.keys(env.bindings || {});
      const bh = 48 + Math.max(1, entries.length) * 18 + (env.note ? 18 : 0);
      pos.set(env.id, { x, y, w: bw, h: bh });
      const active = env.id === st.activeEnv;
      const stroke = active ? '#34d399' : (env.captured ? '#c084fc' : '#2d3d57');
      html += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="6" fill="${active ? 'rgba(52,211,153,0.1)' : '#0d1422'}" stroke="${stroke}" stroke-width="${active ? 2.2 : 1.5}"/>`;
      html += `<text x="${x + 10}" y="${y + 18}" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="700">${esc(env.id)}: ${esc(env.name)}</text>`;
      html += `<line x1="${x}" y1="${y + 26}" x2="${x + bw}" y2="${y + 26}" stroke="#1e293b"/>`;
      if (!entries.length) {
        html += `<text x="${x + 10}" y="${y + 44}" fill="#64748b" font-family="monospace" font-size="10.5">(no locals)</text>`;
      } else {
        entries.forEach((k, ei) => {
          html += `<text x="${x + 10}" y="${y + 44 + ei * 18}" fill="#7dd3fc" font-family="monospace" font-size="10.5">${esc(k)} = <tspan fill="#e2e8f0">${esc(env.bindings[k])}</tspan></text>`;
        });
      }
      if (env.note) {
        html += `<text x="${x + 10}" y="${y + bh - 8}" fill="#fbbf24" font-family="monospace" font-size="9.2">${esc(env.note.slice(0, 32))}</text>`;
      }
    });

    st.envs.forEach((env) => {
      const a = pos.get(env.id);
      if (env.lexParent && pos.has(env.lexParent)) {
        const b = pos.get(env.lexParent);
        const mx = (a.x + b.x + b.w) / 2;
        html += `<path d="M ${a.x} ${a.y + 16} Q ${mx} ${Math.min(a.y, b.y) - 26} ${b.x + b.w} ${b.y + 16}" fill="none" stroke="#38bdf8" stroke-width="1.8" marker-end="url(#lexArr)"/>`;
      }
      if (env.dynParent && env.dynParent !== env.lexParent && pos.has(env.dynParent)) {
        const b = pos.get(env.dynParent);
        const mx = (a.x + b.x + b.w) / 2;
        html += `<path d="M ${a.x} ${a.y + a.h - 14} Q ${mx} ${Math.max(a.y + a.h, b.y + b.h) + 34} ${b.x + b.w} ${b.y + b.h - 14}" fill="none" stroke="#fbbf24" stroke-dasharray="5,4" stroke-width="1.8" marker-end="url(#dynArr)"/>`;
      }
    });

    html += `<text x="20" y="264" fill="#38bdf8" font-family="monospace" font-size="10.5">── Solid Cyan: Lexical Parent (Definition Site)</text>`;
    html += `<text x="338" y="264" fill="#fbbf24" font-family="monospace" font-size="10.5">-- Dashed Amber: Dynamic Parent (Call Site)</text>`;
    svg.innerHTML = defs + html;
  }

  /* ==========================================================================
     LAB 3: EVALUATION STRATEGIES
     ========================================================================== */
  function initEval() {
    $('evalPreset').innerHTML = E.evalPresets.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    renderEval();
  }

  function renderEval() {
    const pid = $('evalPreset').value;
    const preset = E.evalPresets.find((p) => p.id === pid) || E.evalPresets[0];
    $('evalExpr').textContent = preset.expr;
    $('evalNote').textContent = preset.note;

    const strategies = [
      { id: 'cbv', title: 'Call-by-Value (Strict)', lang: 'C, JS, Python, Rust, Java' },
      { id: 'cbn', title: 'Call-by-Name (Lazy re-eval)', lang: 'Algol 60, Scala => T' },
      { id: 'cbneed', title: 'Call-by-Need (Memoized Lazy)', lang: 'Haskell, Nix, R' },
      { id: 'cbr', title: 'Call-by-Reference (Alias)', lang: 'C++ T&, C# ref' }
    ];

    $('evalGrid').innerHTML = strategies.map((s) => {
      const r = E.evaluateStrategy(pid, s.id);
      const cls = !r.terminated ? 'diverged' : (s.id === 'cbneed' ? 'winner' : '');
      const badge = !r.terminated ? '<span class="tag err">DIVERGES</span>' : '<span class="tag ok">TERMINATES</span>';
      return `<div class="card eval-card ${cls}">
        <div class="card-head"><span>${esc(s.title)} <span class="muted small">(${esc(s.lang)})</span></span>${badge}</div>
        <div class="card-body">
          <div class="kpi-row mb-8" style="grid-template-columns:repeat(3,1fr);">
            <div class="kpi-card"><span class="kpi-label">Result</span><span class="kpi-value ${!r.terminated ? 'err' : 'ok'}" style="font-size:14px;">${esc(r.result)}</span></div>
            <div class="kpi-card"><span class="kpi-label">Steps</span><span class="kpi-value accent" style="font-size:14px;">${esc(r.steps)}</span></div>
            <div class="kpi-card"><span class="kpi-label">Side Effects</span><span class="kpi-value ${r.sideEffects > 1 ? 'warn' : ''}" style="font-size:14px;">${esc(r.sideEffects)}</span></div>
          </div>
          <div class="small muted mb-8">Caller state after: <code>${esc(r.callerAfter)}</code></div>
          <div class="box" style="font-size:11.3px;max-height:145px;overflow-y:auto;">${esc(r.trace.join('\n'))}</div>
        </div>
      </div>`;
    }).join('');
  }

  /* ==========================================================================
     LAB 4: HINDLEY-MILNER (ALGORITHM W)
     ========================================================================== */
  function initHm() {
    $('hmPresets').innerHTML = E.hmPresets.map((p) =>
      `<button class="btn btn-ghost btn-xs" data-hm="${esc(p.code)}" title="Expect: ${esc(p.expect)}">${esc(p.name)}</button>`
    ).join('');
    $('hmPresets').querySelectorAll('[data-hm]').forEach((b) => {
      b.addEventListener('click', () => {
        $('hmInput').value = b.dataset.hm;
        runHm();
      });
    });
    runHm();
  }

  function runHm() {
    const src = $('hmInput').value.trim();
    if (!src) return;
    const res = E.hmInfer(src);
    const ban = $('hmBanner');
    if (res.ok) {
      ban.className = 'type-banner ok';
      ban.textContent = `Principal Type  ⇒  ${res.type}`;
    } else {
      ban.className = 'type-banner err';
      ban.textContent = `✗ ${res.error}`;
    }
    $('hmEqCount').textContent = res.equations.length;
    $('hmSubCount').textContent = res.substitutions.length;
    $('hmLogCount').textContent = res.logs.length;
    $('hmEqs').textContent = res.equations.length ? res.equations.join('\n') : '(no constraints needed)';
    $('hmSubs').textContent = res.substitutions.length ? res.substitutions.join('\n') : '(empty identity substitution)';
    $('hmLogs').textContent = res.logs.length ? res.logs.join('\n') : '(no steps)';
  }

  /* ==========================================================================
     LAB 5: SUBTYPING & VARIANCE
     ========================================================================== */
  function initVariance() {
    $('varContext').innerHTML = E.varianceContexts.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    renderVariance();
  }

  function renderVariance() {
    const ctxId = $('varContext').value;
    const sub = $('varSub').value;
    const sup = $('varSup').value;
    const res = E.checkVariance(ctxId, sub, sup);

    const tag = $('varVerdictTag');
    const q = $('varQuery');
    const sym = res.context.name.includes('Array') ? res.context.name.replace(/<.*>/, '') + '<T>' : res.context.name;
    q.textContent = `${sym.replace('T', sub)}  <:  ${sym.replace('T', sup)}   →   ${res.allowed ? (res.sound ? 'ALLOWED ✓' : 'UNSOUND ⚠') : 'REJECTED ✗'}`;
    if (res.allowed && res.sound) {
      tag.textContent = 'Sound & Allowed'; tag.className = 'tag ok'; q.className = 'type-banner ok';
    } else if (res.allowed && !res.sound) {
      tag.textContent = 'Compiles — UNSOUND!'; tag.className = 'tag warn'; q.className = 'type-banner err';
    } else {
      tag.textContent = 'Rejected'; tag.className = 'tag err'; q.className = 'type-banner err';
    }
    q.style.fontSize = '14px';
    $('varReason').textContent = res.reason;
    $('varProof').textContent = res.proof.join('\n');

    // Hierarchy SVG
    const nodes = [
      { id: 'Any', x: 320, y: 34 },
      { id: 'Animal', x: 320, y: 92 },
      { id: 'Dog', x: 205, y: 154 },
      { id: 'Cat', x: 435, y: 154 },
      { id: 'Puppy', x: 205, y: 210 }
    ];
    const edges = [['Animal', 'Any'], ['Dog', 'Animal'], ['Cat', 'Animal'], ['Puppy', 'Dog']];
    const nmap = new Map(nodes.map((n) => [n.id, n]));
    let svgHtml = `<defs><marker id="subArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker></defs>`;
    edges.forEach(([c, p]) => {
      const a = nmap.get(c), b = nmap.get(p);
      svgHtml += `<line x1="${a.x}" y1="${a.y - 16}" x2="${b.x}" y2="${b.y + 16}" stroke="#475569" stroke-width="1.8" marker-end="url(#subArr)"/>`;
    });
    nodes.forEach((n) => {
      const isA = n.id === sub, isB = n.id === sup;
      const stroke = isA ? '#38bdf8' : (isB ? '#34d399' : '#2d3d57');
      const fill = isA ? 'rgba(56,189,248,0.18)' : (isB ? 'rgba(52,211,153,0.16)' : '#111a29');
      const role = isA && isB ? ' (A=B)' : isA ? ' (A)' : isB ? ' (B)' : '';
      svgHtml += `<g class="var-node" data-vtype="${n.id}">
        <rect x="${n.x - 58}" y="${n.y - 16}" width="116" height="32" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${isA || isB ? 2.2 : 1.4}"/>
        <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">${n.id}${role}</text>
      </g>`;
    });
    svgHtml += `<text x="16" y="228" fill="#64748b" font-family="monospace" font-size="10">Click node = set A · Shift+Click = set B</text>`;
    $('varSvg').innerHTML = svgHtml;
    $('varSvg').querySelectorAll('[data-vtype]').forEach((g) => {
      g.addEventListener('click', (ev) => {
        if (ev.shiftKey) $('varSup').value = g.dataset.vtype;
        else $('varSub').value = g.dataset.vtype;
        renderVariance();
      });
    });
  }

  /* ==========================================================================
     LAB 6: ADTs, CARDINALITY & EXHAUSTIVENESS
     ========================================================================== */
  function initAdt() {
    const baseOpts = Object.keys(E.adtBaseTypes).map((k) => `<option value="${k}">${k} (${E.formatBigCard(E.adtBaseTypes[k])})</option>`).join('');
    $('adtTypeA').innerHTML = baseOpts;
    $('adtTypeB').innerHTML = baseOpts;
    $('adtTypeA').value = 'Bool';
    $('adtTypeB').value = 'RGB';

    const classics = [
      ['Option<Bool>', '|Bool| + 1', E.adtCardinality({ kind: 'option', inner: { kind: 'base', name: 'Bool' } })],
      ['Result<Bool, RGB>', '|Bool| + |RGB|', E.adtCardinality({ kind: 'result', ok: { kind: 'base', name: 'Bool' }, err: { kind: 'base', name: 'RGB' } })],
      ['(Bool, Weekday)', '|Bool| × |Weekday|', E.adtCardinality({ kind: 'product', fields: [{ kind: 'base', name: 'Bool' }, { kind: 'base', name: 'Weekday' }] })],
      ['Bool → RGB', '|RGB|^|Bool| = 3²', E.adtCardinality({ kind: 'fn', from: { kind: 'base', name: 'Bool' }, to: { kind: 'base', name: 'RGB' } })],
      ['RGB → Bool', '|Bool|^|RGB| = 2³', E.adtCardinality({ kind: 'fn', from: { kind: 'base', name: 'RGB' }, to: { kind: 'base', name: 'Bool' } })],
      ['(Bool, Bool) → Bool', '2^(2×2) = 2⁴', E.adtCardinality({ kind: 'fn', from: { kind: 'product', fields: [{ kind: 'base', name: 'Bool' }, { kind: 'base', name: 'Bool' }] }, to: { kind: 'base', name: 'Bool' } })]
    ];
    $('adtTable').innerHTML = classics.map(([t, f, c]) => `<tr><td>${esc(t)}</td><td class="muted">${esc(f)}</td><td class="num text-accent">${esc(E.formatBigCard(c))}</td></tr>`).join('');

    $('exPreset').innerHTML = E.exhaustPresets.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    loadExhaustPreset();
    renderAdtCard();
  }

  function renderAdtCard() {
    const kind = $('adtKind').value;
    const aName = $('adtTypeA').value;
    const bName = $('adtTypeB').value;
    $('adtTypeBWrap').style.opacity = kind === 'option' ? '0.35' : '1';
    $('adtTypeB').disabled = kind === 'option';
    const a = { kind: 'base', name: aName };
    const b = { kind: 'base', name: bName };
    const ca = E.adtBaseTypes[aName];
    const cb = E.adtBaseTypes[bName];
    let node, expr, formula;

    if (kind === 'product') {
      node = { kind: 'product', fields: [a, b] };
      expr = `(${aName}, ${bName})`;
      formula = `|${aName} × ${bName}| = ${E.formatBigCard(ca)} × ${E.formatBigCard(cb)}`;
    } else if (kind === 'sum') {
      node = { kind: 'sum', variants: [a, b] };
      expr = `${aName} | ${bName}`;
      formula = `|${aName} + ${bName}| = ${E.formatBigCard(ca)} + ${E.formatBigCard(cb)}`;
    } else if (kind === 'option') {
      node = { kind: 'option', inner: a };
      expr = `Option<${aName}>`;
      formula = `|Option<${aName}>| = |${aName}| + |Unit| = ${E.formatBigCard(ca)} + 1`;
    } else if (kind === 'result') {
      node = { kind: 'result', ok: a, err: b };
      expr = `Result<${aName}, ${bName}>`;
      formula = `|Result<${aName}, ${bName}>| = ${E.formatBigCard(ca)} + ${E.formatBigCard(cb)}`;
    } else {
      node = { kind: 'fn', from: a, to: b };
      expr = `${aName} → ${bName}`;
      formula = `|${aName} → ${bName}| = |${bName}|^|${aName}| = ${E.formatBigCard(cb)}^${E.formatBigCard(ca)}`;
    }
    const card = E.adtCardinality(node);
    const fmt = E.formatBigCard(card);
    $('adtCardTag').textContent = `|T| = ${fmt}`;
    $('adtCardOut').textContent = `${expr}   has   ${fmt}   inhabitants`;
    $('adtFormula').innerHTML = `<strong>Algebra:</strong> <code>${esc(formula)} = ${esc(fmt)}</code>`;
  }

  function loadExhaustPreset() {
    const p = E.exhaustPresets.find((x) => x.id === $('exPreset').value) || E.exhaustPresets[0];
    $('exUniverse').innerHTML = `Universe (${p.universe.length}): <code>${esc(p.universe.join(' | '))}</code>`;
    $('exArms').value = p.defaultArms.join('\n');
    runExhaustCheck();
  }

  function runExhaustCheck() {
    const p = E.exhaustPresets.find((x) => x.id === $('exPreset').value) || E.exhaustPresets[0];
    const arms = $('exArms').value.split('\n').map((s) => s.trim()).filter(Boolean);
    const res = E.checkExhaustiveness(p.universe, arms);
    const tag = $('exTag');
    tag.textContent = res.exhaustive ? (res.unreachable.length ? 'Exhaustive (Warnings)' : 'Exhaustive ✓') : `Missing ${res.missing.length}!`;
    tag.className = 'tag ' + (res.exhaustive ? (res.unreachable.length ? 'warn' : 'ok') : 'err');

    let html = `<div class="callout ${res.exhaustive ? 'ok' : 'err'}">`;
    html += res.exhaustive
      ? `<strong>✓ Exhaustive match!</strong> All ${res.universeSize} inhabitants are covered.`
      : `<strong>✗ Non-exhaustive match!</strong> Missing variants: <code>${esc(res.missing.join(', '))}</code>`;
    html += '</div>';

    if (res.unreachable.length) {
      html += `<div class="callout warn mt-8"><strong>⚠ Unreachable / Redundant arm(s):</strong><ul style="margin:4px 0 0 18px;">` +
        res.unreachable.map((u) => `<li>Arm #${u.index} <code>${esc(u.pattern)}</code> — ${esc(u.reason)}</li>`).join('') + '</ul></div>';
    }
    html += `<div class="mt-8 small muted">` + res.armMatches.map((m) =>
      `Arm #${m.index} <code>${esc(m.pattern)}</code> → covers ${m.covers.length ? m.covers.map((c) => `<code>${esc(c)}</code>`).join(', ') : '<span class="text-warn">nothing new</span>'}`
    ).join('<br/>') + '</div>';
    $('exResult').innerHTML = html;
  }

  /* ==========================================================================
     LAB 7: LAMBDA CALCULUS REDUCER
     ========================================================================== */
  function initLambda() {
    $('lcPresets').innerHTML = E.lcPresets.map((p) =>
      `<button class="btn btn-ghost btn-xs" data-lc="${esc(p.code)}">${esc(p.name)}</button>`
    ).join('');
    $('lcPresets').querySelectorAll('[data-lc]').forEach((b) => {
      b.addEventListener('click', () => {
        $('lcInput').value = b.dataset.lc;
        runLambda();
      });
    });
    runLambda();
  }

  function runLambda() {
    const src = $('lcInput').value.trim();
    if (!src) return;
    const maxSteps = Math.max(1, Math.min(80, Number($('lcMaxSteps').value) || 35));
    const eta = $('lcEtaToggle').checked;
    const res = E.lcReduce(src, { maxSteps, eta });
    const ban = $('lcBanner');

    if (!res.ok) {
      ban.className = 'type-banner err';
      ban.textContent = `✗ Parse error: ${res.error}`;
      $('lcStepTag').textContent = 'Error';
      $('lcSteps').innerHTML = '';
      return;
    }

    let extra = '';
    if (res.churchNum !== null) extra = `   [Church Numeral = ${res.churchNum}]`;
    else if (res.churchBool !== null) extra = `   [Church Bool = ${res.churchBool}]`;

    if (res.terminated) {
      ban.className = 'type-banner ok';
      ban.textContent = `Normal Form:  ${res.normalForm}${extra}`;
    } else if (res.cycle) {
      ban.className = 'type-banner err';
      ban.textContent = `∞ Cycle detected (divergent term like Ω):  ${res.normalForm}`;
    } else {
      ban.className = 'type-banner';
      ban.textContent = `Stopped at step limit (${maxSteps}):  ${res.normalForm}`;
    }
    $('lcStepTag').textContent = `${res.stepCount} step${res.stepCount === 1 ? '' : 's'}`;

    $('lcSteps').innerHTML = res.steps.map((s) => {
      const badgeCls = s.kind === 'start' ? 'indigo' : (s.kind === 'η' ? 'purple' : 'ok');
      const alphaHtml = s.alphaNotes && s.alphaNotes.length
        ? `<div class="step-alpha">${s.alphaNotes.map((a) => esc(a)).join(' · ')}</div>`
        : '';
      return `<div class="step-row">
        <span class="muted">#${s.step}</span>
        <span><span class="tag ${badgeCls}">${esc(s.kind)}</span></span>
        <span style="word-break:break-all;color:#e2e8f0;">${esc(s.expr)}</span>
        ${alphaHtml}
      </div>`;
    }).join('');
  }

  /* ==========================================================================
     LAB 8: LANGUAGE PARADIGMS & RUNTIME MATRIX
     ========================================================================== */
  function renderLangMatrix() {
    const tf = $('langFilterTyping').value;
    const mf = $('langFilterMem').value;
    const q = $('langSearch').value.trim().toLowerCase();

    const rows = E.langMatrix.filter((l) => {
      if (tf !== 'all' && !l.typing.includes(tf)) return false;
      if (mf === 'GC' && !l.memory.includes('GC') && !l.memory.includes('RefCount')) return false;
      if (mf === 'Manual' && !l.memory.includes('Manual')) return false;
      if (mf === 'Ownership' && !l.memory.includes('Ownership')) return false;
      if (q) {
        const hay = Object.values(l).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $('langCountTag').textContent = `${rows.length} language${rows.length === 1 ? '' : 's'}`;
    $('langTableBody').innerHTML = rows.map((l) => {
      const memTag = l.memory.includes('Ownership') ? 'ok' : (l.memory.includes('Manual') ? 'warn' : 'indigo');
      return `<tr>
        <td><strong style="color:#f8fafc;">${esc(l.lang)}</strong><div class="small muted">${esc(l.paradigms)}</div></td>
        <td><span class="tag ${l.typing.startsWith('Static') ? '' : 'warn'}">${esc(l.typing)}</span></td>
        <td>${esc(l.safety)}</td>
        <td>${esc(l.exec)}</td>
        <td><span class="tag ${memTag}">${esc(l.memory)}</span></td>
        <td>${esc(l.inference)}</td>
        <td>${esc(l.tco)}</td>
        <td>${esc(l.concurrency)}</td>
        <td style="min-width:190px;"><div>${esc(l.bestFor)}</div><div class="small muted">${esc(l.tradeoff)}</div></td>
      </tr>`;
    }).join('');
  }

  /* ==========================================================================
     MODALS: TUTORIAL (18), REFERENCE, QUICK JUMP PALETTE
     ========================================================================== */
  let tutIdx = 0;
  let tutDone = new Set();

  function loadTutProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) tutDone = new Set(JSON.parse(raw));
    } catch (_) { tutDone = new Set(); }
  }

  function saveTutProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(tutDone))); } catch (_) {}
  }

  function renderTut() {
    const pct = Math.round((tutDone.size / Math.max(1, TUT.length)) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${tutDone.size}/${TUT.length} (${pct}%)`;
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUT.length}`;

    $('tutSidebar').innerHTML = TUT.map((t, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-tut="${i}">
        <span class="tut-nav-title">${esc(t.title)}${tutDone.has(t.id) ? '<span class="tut-done-dot">●</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(t.level)} · ${esc(t.est)}</span>
      </button>
    `).join('');
    $('tutSidebar').querySelectorAll('[data-tut]').forEach((b) => {
      b.addEventListener('click', () => { tutIdx = Number(b.dataset.tut); renderTut(); });
    });

    const cur = TUT[tutIdx];
    const done = tutDone.has(cur.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8">
        <span class="tag">${esc(cur.level)}</span>
        <span class="tag indigo">${esc(cur.est)}</span>
        <button id="btnTutOpenLab" class="btn btn-accent btn-xs">${esc(cur.labLabel)} &rarr;</button>
      </div>
      <h3>${esc(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer;">
          <input id="chkTutDone" type="checkbox" ${done ? 'checked' : ''} />
          Mark lesson completed
        </label>
        <button id="btnTutLabFoot" class="btn btn-run btn-xs">${esc(cur.labLabel)} &rarr;</button>
      </div>`;

    const openLab = () => {
      closeModals();
      switchView(cur.labView);
      toast(`Opened ${cur.labView.toUpperCase()} lab`, 'ok');
    };
    $('btnTutOpenLab').addEventListener('click', openLab);
    $('btnTutLabFoot').addEventListener('click', openLab);
    $('chkTutDone').addEventListener('change', (e) => {
      if (e.target.checked) tutDone.add(cur.id);
      else tutDone.delete(cur.id);
      saveTutProgress();
      renderTut();
    });
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx >= TUT.length - 1;
    $('tutContent').scrollTop = 0;
  }

  let refCat = 'All';
  function renderRef() {
    const cats = ['All', ...Array.from(new Set(REF.map((r) => r.cat)))];
    $('refCats').innerHTML = cats.map((c) =>
      `<button class="subtab-btn ${c === refCat ? 'active' : ''}" data-rcat="${esc(c)}">${esc(c)}</button>`
    ).join('');
    $('refCats').querySelectorAll('[data-rcat]').forEach((b) => {
      b.addEventListener('click', () => { refCat = b.dataset.rcat; renderRef(); });
    });

    const q = $('refSearch').value.trim().toLowerCase();
    const items = REF.filter((r) => {
      if (refCat !== 'All' && r.cat !== refCat) return false;
      if (!q) return true;
      return (r.title + ' ' + r.syntax + ' ' + r.summary + ' ' + r.cat).toLowerCase().includes(q);
    });

    if (!items.length) {
      $('refBody').innerHTML = '<div class="muted">No matching reference entries.</div>';
      return;
    }
    const grouped = new Map();
    items.forEach((it) => {
      if (!grouped.has(it.cat)) grouped.set(it.cat, []);
      grouped.get(it.cat).push(it);
    });
    let html = '';
    grouped.forEach((list, cat) => {
      html += `<div><div class="ref-section-title">${esc(cat)}</div><div class="grid-2">` +
        list.map((it) => `<div class="card"><div class="card-head"><span>${esc(it.title)}</span></div><div class="card-body"><div class="code-block" style="margin-top:0;">${esc(it.syntax)}</div><div class="small muted">${esc(it.summary)}</div></div></div>`).join('') +
        '</div></div>';
    });
    $('refBody').innerHTML = html;
  }

  function buildPaletteItems() {
    const labNames = [
      ['gc', 'Garbage Collection (GC) Heap Visualizer', 'Lab 1'],
      ['scoping', 'Closures & Scoping Lab', 'Lab 2'],
      ['eval', 'Evaluation Strategies Lab', 'Lab 3'],
      ['hm', 'Hindley–Milner (Algorithm W) Lab', 'Lab 4'],
      ['variance', 'Subtyping & Variance Explorer', 'Lab 5'],
      ['adt', 'ADTs & Exhaustiveness Checker', 'Lab 6'],
      ['lambda', 'Lambda Calculus Reducer', 'Lab 7'],
      ['paradigms', 'Language Paradigms & Runtimes', 'Lab 8']
    ];
    const out = labNames.map(([v, label, cat]) => ({ label, cat, run: () => switchView(v) }));
    TUT.forEach((t, i) => out.push({ label: t.title, cat: 'Tutorial', run: () => { tutIdx = i; openModal('tutModal'); renderTut(); } }));
    REF.forEach((r) => out.push({ label: r.title, cat: 'Ref · ' + r.cat, run: () => { refCat = 'All'; openModal('refModal'); $('refSearch').value = r.title; renderRef(); } }));
    return out;
  }

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const all = buildPaletteItems().filter((x) => !q || (x.label + ' ' + x.cat).toLowerCase().includes(q)).slice(0, 28);
    $('palList').innerHTML = all.map((it, i) =>
      `<button class="pal-item ${i === 0 ? 'active' : ''}" data-pal="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`
    ).join('') || '<div class="muted small" style="padding:10px;">No matches found.</div>';
    $('palList').querySelectorAll('[data-pal]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.pal);
        closeModals();
        all[idx].run();
      });
    });
  }

  function openModal(id) {
    closeModals();
    const el = $(id);
    if (!el) return;
    el.classList.remove('hidden');
    if (id === 'palModal') {
      $('palInput').value = '';
      renderPalette();
      $('palInput').focus({ preventScroll: true });
    } else if (id === 'refModal') {
      renderRef();
      $('refSearch').focus({ preventScroll: true });
    } else if (id === 'tutModal') {
      renderTut();
    }
  }

  function closeModals() {
    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      const el = $(id);
      if (el) el.classList.add('hidden');
    });
  }

  /* ==========================================================================
     BOOTSTRAP & EVENT WIRING
     ========================================================================== */
  function bindAll() {
    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => {
      $('sidebar').classList.toggle('is-collapsed');
    });

    // Topbar modals
    $('btnTutorial').addEventListener('click', () => openModal('tutModal'));
    $('btnCloseTut').addEventListener('click', closeModals);
    $('btnRef').addEventListener('click', () => openModal('refModal'));
    $('btnCloseRef').addEventListener('click', closeModals);
    $('btnPalette').addEventListener('click', () => openModal('palModal'));

    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => { if (e.target.id === id) closeModals(); });
    });

    $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTut(); } });
    $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTut(); } });
    $('btnResetTut').addEventListener('click', () => {
      tutDone.clear(); saveTutProgress(); renderTut(); toast('Tutorial progress reset', 'warn');
    });
    $('refSearch').addEventListener('input', renderRef);
    $('palInput').addEventListener('input', renderPalette);
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = $('palList').querySelector('.pal-item');
        if (first) first.click();
      }
    });

    // GC Lab
    $('gcAlgo').addEventListener('change', () => initGc());
    $('gcPreset').addEventListener('change', () => initGc());
    $('btnGcReset').addEventListener('click', () => initGc());
    $('btnGcCollect').addEventListener('click', () => runGc('minor'));
    $('btnGcMajor').addEventListener('click', () => runGc('major'));
    $('btnGcAlloc').addEventListener('click', () => {
      const lbl = $('gcNewLabel').value.trim();
      const rootName = $('gcNewRoot').checked ? ('r' + (gcHeap.roots.length + 1)) : null;
      const r = E.gcAllocate(gcHeap, lbl, rootName, 'eden');
      if (!r.ok) return toast(r.error, 'warn');
      $('gcNewLabel').value = '';
      renderGc();
    });
    $('btnGcLink').addEventListener('click', () => {
      const r = E.gcAddEdge(gcHeap, $('gcEdgeFrom').value, $('gcEdgeTo').value);
      if (!r.ok) return toast(r.error, 'warn');
      renderGc();
    });
    $('btnGcUnlink').addEventListener('click', () => {
      E.gcRemoveEdge(gcHeap, $('gcEdgeFrom').value, $('gcEdgeTo').value);
      renderGc();
    });
    $('btnGcMakeCycle').addEventListener('click', () => {
      const a = E.gcAllocate(gcHeap, 'CycA', null, 'eden');
      const b = E.gcAllocate(gcHeap, 'CycB', null, 'eden');
      if (!a.ok || !b.ok) return toast('Not enough free heap slots — collect first!', 'warn');
      E.gcAddEdge(gcHeap, a.object.id, b.object.id);
      E.gcAddEdge(gcHeap, b.object.id, a.object.id);
      toast(`Created unreachable cycle ${a.object.id} ↔ ${b.object.id}`, 'warn');
      renderGc();
    });
    $('btnGcDropAll').addEventListener('click', () => {
      gcHeap.roots = [];
      E.recomputeRefCounts(gcHeap);
      renderGc();
      toast('Dropped all stack roots', 'warn');
    });

    // Scoping Lab
    $('scopeScenario').addEventListener('change', (e) => {
      scopeIdx = Number(e.target.value);
      scopeStep = 0;
      renderScoping();
    });
    $('btnScopePrev').addEventListener('click', () => { if (scopeStep > 0) { scopeStep--; renderScoping(); } });
    $('btnScopeNext').addEventListener('click', () => {
      if (scopeStep < E.scopeScenarios[scopeIdx].steps.length - 1) { scopeStep++; renderScoping(); }
    });

    // Eval Lab
    $('evalPreset').addEventListener('change', renderEval);
    $('btnEvalRun').addEventListener('click', renderEval);

    // HM Lab
    $('btnHmInfer').addEventListener('click', runHm);
    $('hmInput').addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runHm(); }
    });

    // Variance Lab
    $('varContext').addEventListener('change', renderVariance);
    $('varSub').addEventListener('change', renderVariance);
    $('varSup').addEventListener('change', renderVariance);

    // ADT Lab
    $('adtKind').addEventListener('change', renderAdtCard);
    $('adtTypeA').addEventListener('change', renderAdtCard);
    $('adtTypeB').addEventListener('change', renderAdtCard);
    $('exPreset').addEventListener('change', loadExhaustPreset);
    $('btnExCheck').addEventListener('click', runExhaustCheck);

    // Lambda Lab
    $('btnLcReduce').addEventListener('click', runLambda);
    $('lcEtaToggle').addEventListener('change', runLambda);
    $('lcInput').addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runLambda(); }
    });

    // Paradigms Lab
    $('langFilterTyping').addEventListener('change', renderLangMatrix);
    $('langFilterMem').addEventListener('change', renderLangMatrix);
    $('langSearch').addEventListener('input', renderLangMatrix);

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openModal('palModal');
        return;
      }
      if (e.key === 'Escape') { closeModals(); return; }
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === '?') { e.preventDefault(); openModal('refModal'); return; }
      const num = Number(e.key);
      if (num >= 1 && num <= VIEWS.length) {
        switchView(VIEWS[num - 1]);
      }
    });
  }

  function init() {
    loadTutProgress();
    bindAll();
    initGc('mark-sweep', 'cycle');
    initScoping();
    initEval();
    initHm();
    initVariance();
    initAdt();
    initLambda();
    renderLangMatrix();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
