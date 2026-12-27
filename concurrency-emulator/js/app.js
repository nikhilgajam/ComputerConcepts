/* ============================================================================
   Concurrency & Distributed Theory Studio — UI & SVG Controller
   Wires all 8 labs, Tutorial (18), Reference, Quick Jump Palette & Shortcuts.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.ConcEngines;
  const REF = window.CONC_REFERENCE;
  const TUT = window.CONC_TUTORIAL;
  const LS_KEY = 'conc_studio_tut_done_v1';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const VIEWS = ['race', 'cas', 'memmodel', 'models', 'sync', 'clocks', 'tx', 'crdt'];
  let activeView = 'race';

  function toast(msg, kind) {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function switchView(viewId) {
    if (!VIEWS.includes(viewId)) return;
    activeView = viewId;
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === viewId));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + viewId));
    if (viewId === 'clocks') renderClocks();
    if (viewId === 'models') renderModels();
  }

  /* ==========================================================================
     1. RACE CONDITION & INTERLEAVING EXPLORER
     ========================================================================== */
  let raceState = E.createRaceState('lost-update');
  let raceEnum = E.enumerateInterleavings('lost-update');

  function initRace() {
    const bar = $('racePresets');
    bar.innerHTML = '';
    Object.values(E.RACE_PRESETS).forEach((p) => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-sm btn-seg' + (p.id === raceState.presetId ? ' active' : '');
      btn.textContent = p.name;
      btn.onclick = () => loadRacePreset(p.id);
      bar.appendChild(btn);
    });
    $('btnRaceStep1').onclick = () => doRaceStep(1);
    $('btnRaceStep2').onclick = () => doRaceStep(2);
    $('btnRaceRand').onclick = runRandomRace;
    $('btnRaceReset').onclick = () => loadRacePreset(raceState.presetId);
    renderRace();
  }

  function loadRacePreset(presetId) {
    raceState = E.createRaceState(presetId);
    raceEnum = E.enumerateInterleavings(presetId);
    document.querySelectorAll('#racePresets .btn-seg').forEach((b) => {
      b.classList.toggle('active', b.textContent === E.RACE_PRESETS[presetId].name);
    });
    renderRace();
  }

  function doRaceStep(tid) {
    const res = E.stepRace(raceState, tid);
    if (!res.moved) {
      toast(res.reason === 'blocked-on-mutex' ? `T${tid} blocked — mutex M held!` : `T${tid} already finished.`, 'warn');
      return;
    }
    raceState = res.state;
    renderRace();
  }

  function runRandomRace() {
    let st = E.createRaceState(raceState.presetId);
    let guard = 0;
    while (!st.done && guard++ < 40) {
      const avail = [1, 2].filter((t) => E.canStepRace(st, t).ok);
      if (avail.length === 0) break;
      const pick = avail[Math.floor(Math.random() * avail.length)];
      st = E.stepRace(st, pick).state;
    }
    raceState = st;
    const preset = E.RACE_PRESETS[st.presetId];
    toast(`Finished: ${preset.varName} = ${preset.unit}${st.shared} (expected ${preset.unit}${preset.expected})`,
      st.shared === preset.expected ? 'ok' : 'err');
    renderRace();
  }

  function renderRace() {
    const preset = E.RACE_PRESETS[raceState.presetId];
    $('raceTitle').textContent = preset.name;
    $('raceDesc').textContent = preset.description;

    const pill = $('raceSharedPill');
    pill.textContent = `${preset.varName} = ${preset.unit}${raceState.shared}`;
    pill.className = 'shared-mem-pill';
    if (raceState.done) {
      pill.classList.add(raceState.shared === preset.expected ? 'ok' : 'err');
    }

    const sTag = $('raceStatusTag');
    if (raceEnum.hasRace) {
      sTag.className = 'tag warn';
      sTag.textContent = 'RACE POSSIBLE';
    } else {
      sTag.className = 'tag ok';
      sTag.textContent = 'RACE-FREE (100% SAFE)';
    }

    $('btnRaceStep1').disabled = !E.canStepRace(raceState, 1).ok;
    $('btnRaceStep2').disabled = !E.canStepRace(raceState, 2).ok;

    const threadsEl = $('raceThreads');
    threadsEl.innerHTML = [1, 2].map((tid) => {
      const key = tid === 1 ? 't1' : 't2';
      const ops = preset[key];
      const pc = raceState.pc[key];
      const chk = E.canStepRace(raceState, tid);
      const regText = preset.id === 'check-then-act'
        ? `allow=${raceState.okFlag[key]}`
        : `r${tid}=${raceState.regs[key] === null ? '—' : raceState.regs[key]}`;
      const lockBadge = raceState.lockOwner === key ? ' <span class="tag ok">holds M</span>' : '';
      return `
        <div class="thread-col">
          <div class="thread-head">
            <span>Thread T${tid}${lockBadge}</span>
            <span class="mono small muted">${regText}</span>
          </div>
          ${ops.map((inst, i) => {
            let cls = 'op-line';
            let badge = '';
            if (i < pc) { cls += ' done'; badge = 'DONE'; }
            else if (i === pc) {
              if (!chk.ok && chk.reason === 'blocked-on-mutex') { cls += ' blocked'; badge = 'WAIT M'; }
              else { cls += ' curr'; badge = 'NEXT'; }
            }
            return `<div class="${cls}"><span>${esc(inst.label)}</span><span class="small">${badge}</span></div>`;
          }).join('')}
        </div>`;
    }).join('');

    $('raceTotalTag').textContent = `${raceEnum.total} valid path${raceEnum.total === 1 ? '' : 's'}`;
    $('raceOutcomes').innerHTML = raceEnum.summary.map((s) => {
      const pct = s.pct.toFixed(1);
      return `
        <div class="bar-row">
          <span class="bar-label">${preset.varName} = ${preset.unit}${s.value} ${s.isExpected ? '✓' : '⚠'}</span>
          <div class="bar-track"><div class="bar-fill ${s.isExpected ? 'ok' : 'err'}" style="width:${pct}%"></div></div>
          <span class="bar-val">${s.count}/${raceEnum.total} (${pct}%)</span>
        </div>`;
    }).join('') + `
      <div class="callout ${raceEnum.hasRace ? 'err' : 'ok'} mt-12 small">
        ${raceEnum.hasRace
          ? `<strong>Exact Proof:</strong> Out of ${raceEnum.total} possible thread interleavings, only <strong>${raceEnum.summary.filter((s) => s.isExpected).reduce((a, b) => a + b.count, 0)}</strong> yield the correct answer (${preset.unit}${preset.expected}). Click a replay button to witness each outcome!`
          : `<strong>Exact Proof:</strong> Every single one of the ${raceEnum.total} valid interleavings yields <strong>${preset.unit}${preset.expected}</strong>. Synchronization preserves correctness!`}
      </div>`;

    $('raceTraceCount').textContent = `${raceState.trace.length} step${raceState.trace.length === 1 ? '' : 's'}`;
    $('raceTraceLog').innerHTML = raceState.trace.length === 0
      ? '<div class="log-item info">Click Step T1 / Step T2 or Random Interleaving to build a trace.</div>'
      : raceState.trace.map((tr) => `
          <div class="log-item ${tr.tid === 1 ? 'info' : 'ok'}">
            <strong>#${tr.step} ${tr.thread}</strong> ${esc(tr.detail)}
          </div>`).join('');

    const sampleWrap = $('raceSamplePaths');
    sampleWrap.innerHTML = '<div class="small muted mb-8">Replay witness path for outcome:</div><div class="chip-row">' +
      raceEnum.summary.map((s) => `<button class="chip ${s.isExpected ? 'ok' : 'err'}" data-replayval="${s.value}">Replay ${preset.varName}=${preset.unit}${s.value}</button>`).join('') +
      '</div>';
    sampleWrap.querySelectorAll('[data-replayval]').forEach((btn) => {
      btn.onclick = () => {
        const val = Number(btn.dataset.replayval);
        const found = raceEnum.summary.find((x) => x.value === val);
        if (!found) return;
        const st = E.createRaceState(raceState.presetId);
        st.trace = found.sampleTrace;
        st.shared = val;
        st.pc.t1 = preset.t1.length;
        st.pc.t2 = preset.t2.length;
        st.done = true;
        raceState = st;
        renderRace();
      };
    });
  }

  /* ==========================================================================
     2. LOCK-FREE ATOMICS, CAS & ABA PROBLEM
     ========================================================================== */
  let casState = E.createCasLabState('cas', 3);
  let abaStep = 0;
  let abaVersioned = false;

  function initCas() {
    document.querySelectorAll('#casTabs .subtab-btn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#casTabs .subtab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const isAba = btn.dataset.castab === 'aba';
        $('casLoopPane').classList.toggle('hidden', isAba);
        $('casAbaPane').classList.toggle('hidden', !isAba);
        if (isAba) renderAba();
      };
    });
    document.querySelectorAll('#casModeBtns .btn-seg').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#casModeBtns .btn-seg').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        casState = E.createCasLabState(btn.dataset.casmode, Number($('casThreadCount').value));
        renderCas();
      };
    });
    $('casThreadCount').onchange = () => {
      casState = E.createCasLabState(casState.mode, Number($('casThreadCount').value));
      renderCas();
    };
    $('btnCasBurst').onclick = () => {
      for (let i = 0; i < 6; i++) {
        const pick = casState.threads[Math.floor(Math.random() * casState.threads.length)];
        casState = E.stepCasThread(casState, pick.id);
      }
      renderCas();
    };
    $('btnCasReset').onclick = () => {
      casState = E.createCasLabState(casState.mode, Number($('casThreadCount').value));
      renderCas();
    };

    $('chkAbaVersioned').onchange = (e) => {
      abaVersioned = e.target.checked;
      renderAba();
    };
    $('btnAbaPrev').onclick = () => { abaStep = Math.max(0, abaStep - 1); renderAba(); };
    $('btnAbaNext').onclick = () => { abaStep = Math.min(5, abaStep + 1); renderAba(); };
    $('btnAbaReset').onclick = () => { abaStep = 0; renderAba(); };

    renderCas();
    renderAba();
  }

  function renderCas() {
    const gTag = $('casGuaranteeTag');
    if (casState.mode === 'faa') { gTag.textContent = 'WAIT-FREE'; gTag.className = 'tag ok'; }
    else if (casState.mode === 'spinlock') { gTag.textContent = 'BLOCKING (SPIN)'; gTag.className = 'tag warn'; }
    else { gTag.textContent = 'LOCK-FREE'; gTag.className = 'tag indigo'; }

    $('casKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Shared x</span><span class="kpi-value accent">${casState.shared}</span><span class="kpi-sub">version v${casState.version}</span></div>
      <div class="kpi-card"><span class="kpi-label">Total Successes</span><span class="kpi-value ok">${casState.totalSuccesses}</span><span class="kpi-sub">${casState.totalOps} total steps</span></div>
      <div class="kpi-card"><span class="kpi-label">${casState.mode === 'spinlock' ? 'Spin Cycles Wasted' : 'CAS Retries'}</span><span class="kpi-value ${casState.totalRetries > 0 ? 'warn' : 'ok'}">${casState.totalRetries}</span><span class="kpi-sub">${casState.mode === 'faa' ? 'always 0!' : 'contention cost'}</span></div>
      <div class="kpi-card"><span class="kpi-label">Lock Owner</span><span class="kpi-value">${casState.lockOwner || 'None'}</span><span class="kpi-sub">${casState.mode === 'spinlock' ? 'exclusive TAS' : 'lockless'}</span></div>
    `;

    $('casThreadsGrid').innerHTML = casState.threads.map((th) => {
      const nextLabel = casState.mode === 'faa'
        ? 'Exec FAA(+1)'
        : casState.mode === 'spinlock'
          ? (casState.lockOwner === th.id ? 'Inc & Unlock' : 'Try Acquire')
          : (th.pc === 'IDLE' ? '1. Load x' : th.pc === 'READ' ? '2. Compute +1' : `3. CAS(${th.expected}→${th.desired})`);
      return `
        <div class="node-card ${casState.lockOwner === th.id ? 'ok' : ''}">
          <div class="thread-head"><span>${th.id}</span><span class="tag">${th.pc}</span></div>
          <div class="kv-list small">
            <div><span>Expected / Desired</span><code>${th.expected === null ? '—' : th.expected} → ${th.desired === null ? '—' : th.desired}</code></div>
            <div><span>Succeeded / Retries</span><code>${th.completed} / ${casState.mode === 'spinlock' ? th.spins : th.retries}</code></div>
          </div>
          <button class="btn btn-accent btn-sm" data-stepth="${th.id}">${nextLabel}</button>
        </div>`;
    }).join('');

    $('casThreadsGrid').querySelectorAll('[data-stepth]').forEach((btn) => {
      btn.onclick = () => { casState = E.stepCasThread(casState, btn.dataset.stepth); renderCas(); };
    });

    $('casLog').innerHTML = casState.log.map((l) => `<div class="log-item ${l.type}">${esc(l.msg)}</div>`).join('');
  }

  function renderAba() {
    const trace = E.buildAbaTrace(abaVersioned);
    const cur = trace[abaStep];
    $('abaStepTag').textContent = `Step ${abaStep} / ${trace.length - 1}`;
    $('btnAbaPrev').disabled = abaStep === 0;
    $('btnAbaNext').disabled = abaStep === trace.length - 1;

    const headDisp = abaVersioned ? `(${cur.head}, v${cur.version})` : cur.head;
    const t1Disp = cur.t1Obs
      ? (abaVersioned ? `expected=(${cur.t1Obs.ptr}, v${cur.t1Obs.ver}), next=${cur.t1Obs.next}` : `expected=${cur.t1Obs.ptr}, next=${cur.t1Obs.next}`)
      : 'not started';

    $('abaBody').innerHTML = `
      <div class="callout ${cur.status === 'err' ? 'err' : cur.status === 'ok' ? 'ok' : cur.status === 'warn' ? 'warn' : ''} mb-12">
        <strong>[${cur.actor}] ${esc(cur.title)}:</strong> ${esc(cur.desc)}
      </div>
      <div class="grid-2 mb-12">
        <div>
          <div class="small muted mb-8">Shared Stack (<code>head = ${esc(headDisp)}</code>)</div>
          <div class="stack-strip">
            <span class="tag indigo">head</span><span>&rarr;</span>
            ${cur.stack.map((n, i) => `<span class="stack-node ${cur.corrupted ? 'danger' : ''}">${esc(n)}</span>${i < cur.stack.length - 1 ? '<span>&rarr;</span>' : ''}`).join('')}
          </div>
        </div>
        <div>
          <div class="small muted mb-8">Allocator / Freed / Leaked Nodes</div>
          <div class="stack-strip">
            ${cur.freed.length === 0 ? '<span class="muted small">none</span>' : cur.freed.map((n) => `<span class="stack-node freed">${esc(n)}</span>`).join('')}
          </div>
        </div>
      </div>
      <div class="small mono muted">T1 Saved Snapshot: <strong style="color:#f8fafc;">${esc(t1Disp)}</strong></div>
    `;

    $('abaTimeline').innerHTML = '<div class="timeline">' + trace.map((st, idx) => `
      <div class="tl-item ${st.status === 'err' ? 'err' : st.status === 'ok' ? 'ok' : st.status === 'warn' ? 'warn' : ''}" style="${idx === abaStep ? 'border-color:var(--accent);background:rgba(56,189,248,0.08);' : 'opacity:0.7;cursor:pointer;'}" data-abastep="${idx}">
        <div class="tl-title">Step ${idx} · [${st.actor}] ${esc(st.title)}</div>
        <div class="tl-desc">${esc(st.desc)}</div>
      </div>`).join('') + '</div>';
    $('abaTimeline').querySelectorAll('[data-abastep]').forEach((el) => {
      el.onclick = () => { abaStep = Number(el.dataset.abastep); renderAba(); };
    });
  }

  /* ==========================================================================
     3. CPU MEMORY MODELS & STORE-BUFFER REORDERING
     ========================================================================== */
  let mmTest = 'sb';
  let mmModel = 'TSO';
  let mmFence = false;
  let mmSelectedOutcome = null;

  function initMemModel() {
    $('mmTest').onchange = (e) => { mmTest = e.target.value; mmSelectedOutcome = null; renderMemModel(); };
    document.querySelectorAll('#mmModelBtns .btn-seg').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#mmModelBtns .btn-seg').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        mmModel = btn.dataset.mm;
        mmSelectedOutcome = null;
        renderMemModel();
      };
    });
    $('chkMmFence').onchange = (e) => { mmFence = e.target.checked; mmSelectedOutcome = null; renderMemModel(); };
    renderMemModel();
  }

  function renderMemModel() {
    const meta = E.LITMUS_TESTS[mmTest];
    const res = E.exploreMemoryModel(mmTest, mmModel, mmFence);
    $('mmDesc').textContent = meta.summary;

    const vTag = $('mmVerdictTag');
    if (res.anomalyObserved) {
      vTag.className = 'tag err';
      vTag.textContent = `ANOMALY (${meta.forbiddenUnderSC}) OBSERVABLE!`;
    } else {
      vTag.className = 'tag ok';
      vTag.textContent = `SAFE — (${meta.forbiddenUnderSC}) FORBIDDEN`;
    }

    const fenceLine = mmFence ? `<div class="op-line curr"><span>${mmModel === 'WEAK' ? 'DMB SY (Full Barrier)' : 'MFENCE / SeqCst'}</span><span class="small">FENCE</span></div>` : '';
    $('mmProgram').innerHTML = `
      <div class="thread-col">
        <div class="thread-head"><span>Core 0</span><span class="tag">x=0, y=0</span></div>
        <div class="op-line done"><span>${esc(meta.c0[0])}</span></div>
        ${fenceLine}
        <div class="op-line done"><span>${esc(meta.c0[1])}</span></div>
      </div>
      <div class="thread-col">
        <div class="thread-head"><span>Core 1</span><span class="tag">SB=FIFO</span></div>
        <div class="op-line done"><span>${esc(meta.c1[0])}</span></div>
        ${fenceLine}
        <div class="op-line done"><span>${esc(meta.c1[1])}</span></div>
      </div>`;

    $('mmCallout').innerHTML = `<div class="callout ${res.anomalyObserved ? 'err' : 'ok'} small">
      ${res.anomalyObserved
        ? `<strong>Reordering Proven:</strong> Under <strong>${mmModel}</strong> without a fence, <code>(r1, r2) = (${meta.forbiddenUnderSC})</code> IS reachable! Click the red card to inspect the exact hardware witness trace.`
        : `<strong>Safety Preserved:</strong> Under <strong>${mmModel}${mmFence ? ' + Fence' : ''}</strong>, the forbidden outcome <code>(${meta.forbiddenUnderSC})</code> cannot occur in any execution.`}
    </div>`;

    if (!mmSelectedOutcome || !res.outcomes.find((o) => o.key === mmSelectedOutcome && o.possible)) {
      const anom = res.outcomes.find((o) => o.isAnomaly && o.possible);
      mmSelectedOutcome = anom ? anom.key : res.outcomes.find((o) => o.possible).key;
    }

    $('mmOutcomes').innerHTML = res.outcomes.map((o) => `
      <div class="outcome-card ${o.possible ? '' : 'impossible'} ${o.isAnomaly && o.possible ? 'anomaly' : ''} ${o.key === mmSelectedOutcome ? 'selected' : ''}" data-mmout="${o.key}" data-pos="${o.possible ? '1' : '0'}">
        <div class="row-gap" style="justify-content:space-between;">
          <span class="mono" style="font-size:16px;font-weight:800;">(r1=${o.r1}, r2=${o.r2})</span>
          <span class="tag ${o.possible ? (o.isAnomaly ? 'err' : 'ok') : ''}">${o.possible ? (o.isAnomaly ? 'ANOMALY' : 'VALID') : 'IMPOSSIBLE'}</span>
        </div>
        <span class="small muted">${o.isAnomaly ? 'Forbidden under Sequential Consistency' : 'Allowed in textbook SC'}</span>
      </div>`).join('');

    $('mmOutcomes').querySelectorAll('[data-mmout]').forEach((card) => {
      card.onclick = () => {
        if (card.dataset.pos !== '1') return;
        mmSelectedOutcome = card.dataset.mmout;
        renderMemModel();
      };
    });

    const chosen = res.outcomes.find((o) => o.key === mmSelectedOutcome);
    $('mmWitnessTag').textContent = chosen ? `(r1=${chosen.r1}, r2=${chosen.r2})` : '—';
    $('mmWitnessLog').innerHTML = chosen && chosen.trace
      ? chosen.trace.map((line, i) => `<div class="log-item ${line.includes('Buffered') ? 'warn' : line.includes('Flush') ? 'err' : 'info'}"><strong>#${i + 1}</strong> ${esc(line)}</div>`).join('')
      : '<div class="log-item">Outcome unreachable.</div>';
  }

  /* ==========================================================================
     4. CONCURRENCY MODELS COMPARATOR & TIMELINE
     ========================================================================== */
  let cmActive = 'green';
  const CM_IDS = ['single', 'os-threads', 'async', 'green', 'actors'];

  function initModels() {
    const tabs = $('cmModelTabs');
    tabs.innerHTML = CM_IDS.map((id) => `<button class="subtab-btn ${id === cmActive ? 'active' : ''}" data-cm="${id}">${esc(E.MODEL_META[id].name.split(' ')[0])}${id === 'os-threads' ? ' Threads' : id === 'single' ? '-Thread' : id === 'green' ? ' (M:N)' : ''}</button>`).join('');
    tabs.querySelectorAll('[data-cm]').forEach((btn) => {
      btn.onclick = () => {
        cmActive = btn.dataset.cm;
        tabs.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b.dataset.cm === cmActive));
        renderModels();
      };
    });
    $('cmWorkload').onchange = renderModels;
    $('cmTasks').oninput = () => { $('cmTasksVal').textContent = $('cmTasks').value; renderModels(); };
    $('cmCores').oninput = () => { $('cmCoresVal').textContent = $('cmCores').value; renderModels(); };
    renderModels();
  }

  function renderModels() {
    const opts = {
      workload: $('cmWorkload').value,
      tasks: Number($('cmTasks').value),
      cores: Number($('cmCores').value)
    };
    const allSims = CM_IDS.map((id) => E.simulateConcurrencyModel(id, opts));
    const cur = allSims.find((s) => s.modelId === cmActive);

    $('cmKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Model</span><span class="kpi-value" style="font-size:15px;">${esc(cur.meta.name)}</span><span class="kpi-sub">${cur.laneCount} active OS lane(s)</span></div>
      <div class="kpi-card"><span class="kpi-label">Total Wall Time</span><span class="kpi-value accent">${cur.totalTime} ms</span><span class="kpi-sub">${opts.tasks} tasks · ${opts.workload}</span></div>
      <div class="kpi-card"><span class="kpi-label">Throughput</span><span class="kpi-value ok">${cur.throughput}/s</span><span class="kpi-sub">tasks per second</span></div>
      <div class="kpi-card"><span class="kpi-label">RAM / 10K Tasks</span><span class="kpi-value warn" style="font-size:14.5px;">${esc(cur.meta.memPer10k)}</span><span class="kpi-sub">${cur.ctxSwitches} context switches</span></div>
    `;

    // Render SVG timeline
    const maxTime = Math.max(...allSims.map((s) => s.totalTime), 1);
    const viewTime = Math.max(cur.totalTime, Math.round(maxTime * 0.55));
    const laneH = Math.min(38, Math.floor(195 / Math.max(1, cur.laneCount)));
    const padL = 78, padR = 24, padT = 28;
    const width = 920 - padL - padR;
    const scale = (t) => padL + (Math.min(t, viewTime) / viewTime) * width;
    const colors = { cpu: '#38bdf8', 'io-block': '#fbbf24', 'io-async': '#a855f7', ctx: '#fb7185' };

    let svg = `<rect x="0" y="0" width="920" height="260" fill="#070a0f"/>`;
    // Grid ticks
    for (let g = 0; g <= 5; g++) {
      const t = Math.round((viewTime / 5) * g);
      const x = scale(t);
      svg += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + cur.laneCount * laneH + 8}" stroke="#1e293b" stroke-dasharray="3 3"/>`;
      svg += `<text x="${x}" y="${padT - 8}" fill="#94a3b8" font-size="10.5" font-family="monospace" text-anchor="middle">${t}ms</text>`;
    }
    for (let l = 0; l < cur.laneCount; l++) {
      const y = padT + l * laneH + 6;
      svg += `<rect x="${padL}" y="${y}" width="${width}" height="${laneH - 8}" rx="4" fill="#0f172a" stroke="#1e293b"/>`;
      svg += `<text x="${padL - 10}" y="${y + (laneH - 8) / 2 + 4}" fill="#cbd5e1" font-size="11" font-family="monospace" text-anchor="end">Lane ${l + 1}</text>`;
    }
    // Async I/O bars rendered subtly at bottom if present
    cur.tasks.forEach((tk) => {
      tk.segments.forEach((seg) => {
        if (seg.kind === 'io-async') {
          const x = scale(seg.start);
          const w = Math.max(2, scale(seg.end) - x);
          const y = padT + seg.lane * laneH + laneH - 9;
          svg += `<rect x="${x}" y="${y}" width="${w}" height="4" rx="2" fill="#a855f7" opacity="0.55"/>`;
        } else {
          const x = scale(seg.start);
          const w = Math.max(3, scale(seg.end) - x);
          const y = padT + seg.lane * laneH + 8;
          const h = laneH - 18;
          svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${colors[seg.kind]}" opacity="${seg.kind === 'io-block' ? 0.55 : 0.92}"><title>${tk.id} (${seg.kind}: ${seg.start}–${seg.end}ms)</title></rect>`;
          if (w > 22) {
            svg += `<text x="${x + w / 2}" y="${y + h / 2 + 3.5}" fill="#06101b" font-size="9.5" font-weight="700" font-family="monospace" text-anchor="middle">${tk.id}</text>`;
          }
        }
      });
    });
    const noteY = 244;
    svg += `<text x="${padL}" y="${noteY}" fill="#94a3b8" font-size="11" font-family="sans-serif">Pros: ${esc(cur.meta.pros)}  |  Cons: ${esc(cur.meta.cons)}</text>`;
    $('cmSvg').innerHTML = svg;

    $('cmTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>Model</th><th class="num">Wall Time</th><th class="num">Throughput</th><th class="num">Ctx Sw</th><th>RAM / 10K</th><th>Cancellation</th><th>Backpressure</th></tr></thead>
      <tbody>${allSims.map((s) => `
        <tr style="${s.modelId === cmActive ? 'background:rgba(56,189,248,0.08);' : ''}">
          <td><strong>${esc(s.meta.name)}</strong></td>
          <td class="num">${s.totalTime} ms</td>
          <td class="num">${s.throughput}/s</td>
          <td class="num">${s.ctxSwitches}</td>
          <td>${esc(s.meta.memPer10k)}</td>
          <td>${esc(s.meta.cancel)}</td>
          <td>${esc(s.meta.backpressure)}</td>
        </tr>`).join('')}
      </tbody></table>`;
  }

  /* ==========================================================================
     5. CLASSIC SYNC PRIMITIVES & DEADLOCK AVOIDANCE
     ========================================================================== */
  let syncState = E.createSyncLabState();

  function initSync() {
    $('btnSyncResetAll').onclick = () => { syncState = E.createSyncLabState(); $('chkDlOrdered').checked = false; $('rwPolicy').value = 'reader-pref'; renderSync(); };
    $('barButtons').innerHTML = ['T1', 'T2', 'T3', 'T4'].map((t) => `<button class="chip" data-bar="${t}">Arrive ${t}</button>`).join('');
    $('barButtons').querySelectorAll('[data-bar]').forEach((b) => {
      b.onclick = () => { syncState.barrier = E.barrierArrive(syncState.barrier, b.dataset.bar); renderSync(); };
    });

    $('chkDlOrdered').onchange = (e) => {
      syncState.deadlock = { ordered: e.target.checked, t1: { pc: 0, holds: [], waiting: null }, t2: { pc: 0, holds: [], waiting: null }, owners: { A: null, B: null }, deadlocked: false, log: [e.target.checked ? 'Safe mode: BOTH T1 and T2 acquire A → B!' : 'Unsafe mode: T1 locks A→B, T2 locks B→A.'] };
      renderSync();
    };
    $('btnDlT1').onclick = () => { syncState.deadlock = E.stepDeadlock(syncState.deadlock, 1); renderSync(); };
    $('btnDlT2').onclick = () => { syncState.deadlock = E.stepDeadlock(syncState.deadlock, 2); renderSync(); };
    $('btnDlTrigger').onclick = () => {
      syncState.deadlock = E.stepDeadlock(syncState.deadlock, 1);
      syncState.deadlock = E.stepDeadlock(syncState.deadlock, 2);
      syncState.deadlock = E.stepDeadlock(syncState.deadlock, 1);
      syncState.deadlock = E.stepDeadlock(syncState.deadlock, 2);
      renderSync();
    };
    $('btnDlReset').onclick = () => {
      const ord = $('chkDlOrdered').checked;
      syncState.deadlock = { ordered: ord, t1: { pc: 0, holds: [], waiting: null }, t2: { pc: 0, holds: [], waiting: null }, owners: { A: null, B: null }, deadlocked: false, log: [ord ? 'Safe mode reset (A→B).' : 'Unsafe mode reset (A→B vs B→A).'] };
      renderSync();
    };

    $('rwPolicy').onchange = (e) => { syncState.rwlock.policy = e.target.value; syncState.rwlock.log.unshift(`Policy switched to ${e.target.value}.`); renderSync(); };
    $('btnRwAddR').onclick = () => { syncState.rwlock = E.rwRequest(syncState.rwlock, 'R'); renderSync(); };
    $('btnRwAddW').onclick = () => { syncState.rwlock = E.rwRequest(syncState.rwlock, 'W'); renderSync(); };
    $('btnRwRelR').onclick = () => { syncState.rwlock = E.rwReleaseOne(syncState.rwlock, 'R'); renderSync(); };
    $('btnRwRelW').onclick = () => { syncState.rwlock = E.rwReleaseOne(syncState.rwlock, 'W'); renderSync(); };

    $('btnSemAcq').onclick = () => { syncState.semaphore = E.semAcquire(syncState.semaphore); renderSync(); };
    $('btnSemRel').onclick = () => { syncState.semaphore = E.semRelease(syncState.semaphore); renderSync(); };
    renderSync();
  }

  function renderSync() {
    const b = syncState.barrier;
    $('barGenTag').textContent = `gen ${b.generation}`;
    $('barSlots').innerHTML = Array.from({ length: b.parties }, (_, i) => {
      const who = b.arrived[i];
      return `<div class="slot-box ${who ? 'used' : ''}">${who || 'empty'}</div>`;
    }).join('');
    $('barLog').innerHTML = b.log.map((l) => `<div class="log-item ${l.includes('RELEASED') ? 'ok' : 'info'}">${esc(l)}</div>`).join('');

    const dl = syncState.deadlock;
    $('dlVisual').innerHTML = `
      <div class="grid-2 small mb-8">
        <div class="node-card ${dl.deadlocked ? 'blocking' : ''}"><strong>T1</strong> (${dl.ordered ? 'A→B' : 'A→B'})<br/>Holds: <code>${dl.t1.holds.join(',') || '—'}</code> | Wait: <code>${dl.t1.waiting || '—'}</code></div>
        <div class="node-card ${dl.deadlocked ? 'blocking' : ''}"><strong>T2</strong> (${dl.ordered ? 'A→B' : 'B→A'})<br/>Holds: <code>${dl.t2.holds.join(',') || '—'}</code> | Wait: <code>${dl.t2.waiting || '—'}</code></div>
      </div>
      ${dl.deadlocked ? '<div class="callout err small"><strong>DEADLOCK CYCLE!</strong> Neither thread can ever progress. Reset and enable canonical order (A→B) to prevent it mathematically.</div>' : ''}`;
    $('dlLog').innerHTML = dl.log.map((l) => `<div class="log-item ${l.includes('DEADLOCK') ? 'err' : l.includes('BLOCKED') ? 'warn' : 'info'}">${esc(l)}</div>`).join('');

    const rw = syncState.rwlock;
    $('rwVisual').innerHTML = `
      <div class="row-gap small mb-8">
        <span class="tag ok">Active R: ${rw.activeReaders.join(', ') || 'none'}</span>
        <span class="tag err">Active W: ${rw.activeWriter || 'none'}</span>
      </div>
      <div class="row-gap small">
        <span class="tag">Wait R: ${rw.waitReaders.join(', ') || 'none'}</span>
        <span class="tag warn">Wait W: ${rw.waitWriters.join(', ') || 'none'}</span>
        ${rw.starvationTicks > 0 ? `<span class="tag err">Starvation ticks: ${rw.starvationTicks}</span>` : ''}
      </div>`;
    $('rwLog').innerHTML = rw.log.map((l) => `<div class="log-item ${l.includes('STARVING') ? 'err' : l.includes('WRITE') ? 'warn' : 'info'}">${esc(l)}</div>`).join('');

    const sem = syncState.semaphore;
    $('semFreeTag').textContent = `${sem.permitsFree} / ${sem.permitsMax} free`;
    $('semFreeTag').className = 'tag ' + (sem.permitsFree > 0 ? 'ok' : 'err');
    $('semVisual').innerHTML = `
      <div class="row-gap mb-8">${Array.from({ length: sem.permitsMax }, (_, i) => {
        const h = sem.holders[i];
        return `<div class="slot-box ${h ? 'used' : 'ready'}" style="width:78px;">${h || 'FREE'}</div>`;
      }).join('')}</div>
      <div class="small muted">FIFO Wait Queue: <code class="mono">${sem.queue.join(' → ') || 'empty'}</code></div>`;
    $('semLog').innerHTML = sem.log.map((l) => `<div class="log-item ${l.includes('blocked') ? 'warn' : 'info'}">${esc(l)}</div>`).join('');
  }

  /* ==========================================================================
     6. LAMPORT & VECTOR CLOCKS SIMULATOR
     ========================================================================== */
  let clkRawEvents = [];
  let clkMessages = [];
  let clkNextId = 1;
  let clkSel = [];

  function loadClockPreset(key) {
    const p = E.CLOCK_PRESETS[key];
    clkRawEvents = JSON.parse(JSON.stringify(p.events));
    clkMessages = JSON.parse(JSON.stringify(p.messages));
    clkNextId = clkRawEvents.length + 1;
    clkSel = key === 'false-causality' ? ['e1', 'e4'] : [clkRawEvents[0].id, clkRawEvents[clkRawEvents.length - 1].id];
    document.querySelectorAll('#clkPresets .btn-seg').forEach((b) => b.classList.toggle('active', b.dataset.preset === key));
    renderClocks();
  }

  function initClocks() {
    const bar = $('clkPresets');
    bar.innerHTML = Object.entries(E.CLOCK_PRESETS).map(([k, v]) => `<button class="btn btn-sm btn-seg" data-preset="${k}">${esc(v.name)}</button>`).join('');
    bar.querySelectorAll('[data-preset]').forEach((b) => { b.onclick = () => loadClockPreset(b.dataset.preset); });

    [0, 1, 2].forEach((p) => {
      $('btnClkLoc' + p).onclick = () => {
        const id = 'e' + clkNextId++;
        clkRawEvents.push({ id, proc: p, label: 'Local' });
        renderClocks();
      };
    });
    $('btnClkSend').onclick = () => {
      const fromP = Number($('clkFrom').value);
      const toP = Number($('clkTo').value);
      if (fromP === toP) { toast('Pick two different nodes for send → recv.', 'warn'); return; }
      const sId = 'e' + clkNextId++;
      const rId = 'e' + clkNextId++;
      const mLabel = 'm' + (clkMessages.length + 1);
      clkRawEvents.push({ id: sId, proc: fromP, label: 'Send ' + mLabel });
      clkRawEvents.push({ id: rId, proc: toP, label: 'Recv ' + mLabel });
      clkMessages.push({ from: sId, to: rId, label: mLabel });
      renderClocks();
    };
    $('btnClkClear').onclick = () => { clkSel = []; renderClocks(); };
    loadClockPreset('false-causality');
  }

  function renderClocks() {
    const res = E.computeClocks(clkRawEvents, clkMessages, 3);
    const evs = res.events;
    const laneY = [65, 150, 235];
    const padL = 70, padR = 50;

    // Assign x-coordinates respecting global causal/creation order
    const cols = Math.max(evs.length, 1);
    const pos = new Map();
    const stepX = Math.min(110, (920 - padL - padR) / Math.max(cols, 1));
    evs.forEach((ev, idx) => {
      pos.set(ev.id, { x: padL + 35 + idx * stepX, y: laneY[ev.proc] });
    });

    let svg = `<rect x="0" y="0" width="920" height="300" fill="#070a0f"/>`;
    svg += `<defs><marker id="clkArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/></marker></defs>`;
    ['P1', 'P2', 'P3'].forEach((name, i) => {
      const y = laneY[i];
      svg += `<line x1="${padL}" y1="${y}" x2="890" y2="${y}" stroke="#2d3d57" stroke-width="2"/>`;
      svg += `<text x="34" y="${y + 4}" fill="#e2e8f0" font-weight="700" font-size="13" font-family="monospace">${name}</text>`;
    });

    clkMessages.forEach((m) => {
      const a = pos.get(m.from), b = pos.get(m.to);
      if (!a || !b) return;
      svg += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#38bdf8" stroke-width="2" marker-end="url(#clkArrow)" opacity="0.88"/>`;
      svg += `<text x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 - 6}" fill="#7dd3fc" font-size="10" font-family="monospace" text-anchor="middle">${esc(m.label)}</text>`;
    });

    evs.forEach((ev) => {
      const p = pos.get(ev.id);
      const isA = clkSel[0] === ev.id, isB = clkSel[1] === ev.id;
      const fill = isA ? '#38bdf8' : isB ? '#fbbf24' : '#141b27';
      const stroke = isA ? '#bae6fd' : isB ? '#fde68a' : '#818cf8';
      svg += `<g class="clock-event-node" data-evid="${ev.id}">
        <circle cx="${p.x}" cy="${p.y}" r="13" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
        <text x="${p.x}" y="${p.y + 4}" fill="${isA || isB ? '#06101b' : '#f8fafc'}" font-size="10.5" font-weight="700" font-family="monospace" text-anchor="middle">${ev.id}</text>
        <text x="${p.x}" y="${p.y - 20}" fill="#fde68a" font-size="10.5" font-family="monospace" text-anchor="middle">L=${ev.lamport}</text>
        <text x="${p.x}" y="${p.y + 27}" fill="#a7f3d0" font-size="10" font-family="monospace" text-anchor="middle">[${ev.vector.join(',')}]</text>
      </g>`;
    });
    $('clkSvg').innerHTML = svg;
    $('clkSvg').querySelectorAll('[data-evid]').forEach((g) => {
      g.onclick = () => {
        const id = g.dataset.evid;
        if (clkSel.length >= 2) clkSel = [id];
        else clkSel.push(id);
        renderClocks();
      };
    });

    $('clkCountTag').textContent = `${evs.length} event${evs.length === 1 ? '' : 's'}`;
    $('clkTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>Event</th><th>Node</th><th>Label</th><th>Lamport L</th><th>Vector V</th></tr></thead>
      <tbody>${evs.map((e) => `<tr><td><strong>${e.id}</strong></td><td>P${e.proc + 1}</td><td>${esc(e.label)}</td><td>${e.lamport}</td><td>[${e.vector.join(', ')}]</td></tr>`).join('')}</tbody>
    </table>`;

    const cmpWrap = $('clkCompare');
    if (clkSel.length < 2) {
      $('clkSelTag').textContent = clkSel.length === 1 ? `Picked ${clkSel[0]} — pick 2nd` : 'Select A & B';
      cmpWrap.innerHTML = `<div class="callout small">Click any <strong>two event circles</strong> on the space-time diagram above to compare their Lamport and Vector timestamps.</div>`;
    } else {
      const c = E.compareClockEvents(evs, clkSel[0], clkSel[1]);
      $('clkSelTag').textContent = `${clkSel[0]} ${c.symbol} ${clkSel[1]}`;
      cmpWrap.innerHTML = `
        <div class="callout ${c.falseLamport ? 'warn' : c.relation === 'concurrent' ? '' : 'ok'} mb-12">
          <strong>${esc(c.desc)}</strong>
        </div>
        <div class="kv-list small">
          <div><span>Lamport Timestamps</span><code>${esc(c.lamportNote)}</code></div>
          <div><span>Vector Clocks</span><code>${esc(c.vectorNote)}</code></div>
        </div>
        ${c.falseLamport ? `<div class="callout err mt-12 small"><strong>Why Vector Clocks Matter:</strong> <code>L(${clkSel[0]}) &lt; L(${clkSel[1]})</code> looks ordered, yet Vector Clocks prove they are <strong>concurrent (∥)</strong>! Lamport only gives a one-way implication (<code>a → b ⇒ L(a) &lt; L(b)</code>).</div>` : ''}`;
    }
  }

  /* ==========================================================================
     7. TWO-PHASE COMMIT (2PC) VS SAGA PATTERN
     ========================================================================== */
  let txScenario = E.buildTxScenario('2pc-coord-crash');
  let txStep = 0;

  function initTx() {
    const ids = ['2pc-happy', '2pc-abort', '2pc-coord-crash', 'saga-happy', 'saga-compensate'];
    const bar = $('txScenarios');
    bar.innerHTML = ids.map((id) => {
      const s = E.buildTxScenario(id);
      return `<button class="btn btn-sm btn-seg ${id === txScenario.id ? 'active' : ''}" data-txid="${id}">${esc(s.name)}</button>`;
    }).join('');
    bar.querySelectorAll('[data-txid]').forEach((b) => {
      b.onclick = () => {
        txScenario = E.buildTxScenario(b.dataset.txid);
        txStep = 0;
        bar.querySelectorAll('.btn-seg').forEach((x) => x.classList.toggle('active', x.dataset.txid === txScenario.id));
        renderTx();
      };
    });
    $('btnTxPrev').onclick = () => { txStep = Math.max(0, txStep - 1); renderTx(); };
    $('btnTxNext').onclick = () => { txStep = Math.min(txScenario.steps.length - 1, txStep + 1); renderTx(); };
    $('btnTxReset').onclick = () => { txStep = 0; renderTx(); };
    renderTx();
  }

  function renderTx() {
    const cur = txScenario.steps[txStep];
    $('txTitle').textContent = `${txScenario.name} — ${cur.title}`;
    $('txStepTag').textContent = `Step ${txStep + 1} / ${txScenario.steps.length}`;
    $('btnTxPrev').disabled = txStep === 0;
    $('btnTxNext').disabled = txStep === txScenario.steps.length - 1;

    $('txBanner').className = 'callout mb-12 ' + (cur.blocking ? 'err' : cur.coord.includes('COMP') || cur.coord.includes('ABORT') ? 'warn' : cur.coord === 'COMMITTED' || cur.coord === 'COMPLETE' ? 'ok' : '');
    $('txBanner').innerHTML = `<strong>${esc(txScenario.protocol)} · ${esc(cur.coord)}:</strong> ${esc(cur.msg)}`;

    $('txDiagram').innerHTML = `
      <div class="node-card ${cur.blocking ? 'blocking' : cur.coord === 'COMMITTED' || cur.coord === 'COMPLETE' ? 'ok' : ''} mb-12" style="align-items:center;text-align:center;">
        <div class="small muted">${txScenario.protocol === '2PC' ? 'Transaction Coordinator (WAL)' : 'Saga Orchestrator'}</div>
        <div class="mono" style="font-size:17px;font-weight:800;">${esc(cur.coord)}</div>
      </div>
      <div class="grid-3">
        ${cur.participants.map((p) => `
          <div class="node-card ${p.state === 'IN-DOUBT' || p.state === 'FAILED' || p.state === 'VOTED NO' ? 'blocking' : p.state === 'COMMITTED' ? 'ok' : p.state === 'COMPENSATED' ? 'warn' : ''}">
            <div class="thread-head"><span>${esc(p.name)}</span><span class="tag ${p.lock ? 'err' : ''}">${p.lock ? 'LOCKED' : 'NO LOCK'}</span></div>
            <div class="mono" style="font-weight:700;">${esc(p.state)}</div>
            <div class="small muted">${esc(p.note)}</div>
          </div>`).join('')}
      </div>`;

    $('txTimeline').innerHTML = '<div class="timeline">' + txScenario.steps.map((s, i) => `
      <div class="tl-item ${s.blocking ? 'err' : s.coord === 'COMMITTED' || s.coord === 'COMPLETE' ? 'ok' : s.coord.includes('COMP') || s.coord.includes('ABORT') ? 'warn' : ''}" style="${i === txStep ? 'border-color:var(--accent);background:rgba(56,189,248,0.08);' : 'opacity:0.72;cursor:pointer;'}" data-txstep="${i}">
        <div class="tl-title">${i + 1}. ${esc(s.title)} <span class="tag">${esc(s.coord)}</span></div>
        <div class="tl-desc">${esc(s.msg)}</div>
      </div>`).join('') + '</div>';
    $('txTimeline').querySelectorAll('[data-txstep]').forEach((el) => {
      el.onclick = () => { txStep = Number(el.dataset.txstep); renderTx(); };
    });
  }

  /* ==========================================================================
     8. CRDTs LAB
     ========================================================================== */
  let crdtState = E.createCrdtState('or-set', 3);
  let crdtPartitioned = true;

  function initCrdt() {
    $('crdtType').onchange = resetCrdt;
    $('crdtCount').onchange = resetCrdt;
    $('btnCrdtReset').onclick = resetCrdt;
    $('btnCrdtMerge').onclick = () => {
      crdtState = E.mergeAllReplicas(crdtState);
      toast('All replicas merged & converged!', 'ok');
      renderCrdt();
    };
    $('btnCrdtTogglePart').onclick = () => {
      crdtPartitioned = !crdtPartitioned;
      if (!crdtPartitioned) {
        crdtState = E.mergeAllReplicas(crdtState);
        toast('Partition healed — live auto-sync enabled!', 'ok');
      }
      renderCrdt();
    };
    renderCrdt();
  }

  function resetCrdt() {
    crdtState = E.createCrdtState($('crdtType').value, Number($('crdtCount').value));
    renderCrdt();
  }

  function crdtOp(rid, op, arg) {
    crdtState = E.applyCrdtOp(crdtState, rid, op, arg);
    if (!crdtPartitioned) crdtState = E.mergeAllReplicas(crdtState);
    renderCrdt();
  }

  function renderCrdt() {
    const pBar = $('crdtPartBar');
    pBar.className = 'partition-bar' + (crdtPartitioned ? ' split' : '');
    $('crdtPartText').textContent = crdtPartitioned
      ? 'NETWORK PARTITION ACTIVE — Replicas are offline and diverging independently.'
      : 'CONNECTED — All writes auto-merge across replicas instantly.';

    const laws = E.verifyCrdtLaws(crdtState);
    const allOk = laws.commutative && laws.associative && laws.idempotent;
    $('crdtLawTag').textContent = allOk ? 'ALL PASS' : 'VIOLATION';
    $('crdtLawTag').className = 'tag ' + (allOk ? 'ok' : 'err');
    $('crdtLaws').innerHTML = `
      <span class="law-pill ${laws.commutative ? '' : 'fail'}">${laws.commutative ? '✓' : '✗'} Commutative (A⊔B = B⊔A)</span>
      <span class="law-pill ${laws.associative ? '' : 'fail'}">${laws.associative ? '✓' : '✗'} Associative ((A⊔B)⊔C = A⊔(B⊔C))</span>
      <span class="law-pill ${laws.idempotent ? '' : 'fail'}">${laws.idempotent ? '✓' : '✗'} Idempotent (A⊔A = A)</span>`;

    const explainMap = {
      'g-counter': 'G-Counter stores a per-replica map and merges by element-wise MAX. Value = sum of entries.',
      'pn-counter': 'PN-Counter keeps separate grow-only P (increments) and N (decrements) maps. Value = sum(P) − sum(N).',
      'g-set': 'G-Set merges via plain set union (∪). Elements can never be removed.',
      'or-set': 'OR-Set attaches unique tags (replica:seq) on add. Remove tombstones only currently observed tags → concurrent ADD beats concurrent REMOVE (Add-Wins!).',
      'lww-reg': 'LWW-Element-Register picks the highest logical timestamp, breaking ties deterministically by replica ID.'
    };
    $('crdtExplain').textContent = explainMap[crdtState.type] || '';

    $('crdtReplicas').innerHTML = crdtState.ids.map((rid) => {
      const st = crdtState.replicas[rid];
      const val = E.crdtValue(crdtState.type, st);
      const valStr = Array.isArray(val) ? `{ ${val.join(', ') || '∅'} }` : String(val);
      let controls = '';
      if (crdtState.type === 'g-counter') {
        controls = `<button class="btn btn-accent btn-sm" data-op="inc" data-rid="${rid}">+1 Increment</button>`;
      } else if (crdtState.type === 'pn-counter') {
        controls = `<div class="row-gap"><button class="btn btn-accent btn-sm" data-op="inc" data-rid="${rid}">+1</button><button class="btn btn-danger btn-sm" data-op="dec" data-rid="${rid}">−1</button></div>`;
      } else if (crdtState.type === 'g-set') {
        controls = `<div class="row-gap"><input type="text" class="full-input" style="max-width:120px;padding:4px 7px;" id="in-${rid}" placeholder="item" value="milk" /><button class="btn btn-accent btn-sm" data-op="add" data-rid="${rid}">Add</button></div>`;
      } else if (crdtState.type === 'or-set') {
        controls = `<div class="row-gap"><input type="text" class="full-input" style="max-width:110px;padding:4px 7px;" id="in-${rid}" placeholder="item" value="milk" /><button class="btn btn-accent btn-sm" data-op="add" data-rid="${rid}">Add</button><button class="btn btn-danger btn-sm" data-op="remove" data-rid="${rid}">Remove</button></div>`;
      } else {
        controls = `<div class="row-gap"><input type="text" class="full-input" style="max-width:120px;padding:4px 7px;" id="in-${rid}" placeholder="value" value="v-${rid}" /><button class="btn btn-accent btn-sm" data-op="set" data-rid="${rid}">Write</button></div>`;
      }
      return `
        <div class="node-card">
          <div class="thread-head"><span>Replica ${rid}</span><span class="tag ${crdtPartitioned ? 'warn' : 'ok'}">${crdtPartitioned ? 'OFFLINE' : 'SYNCED'}</span></div>
          <div class="mono" style="font-size:17px;font-weight:800;color:#f8fafc;">${esc(valStr)}</div>
          <div class="box small" style="padding:6px 8px;font-size:10.8px;">${esc(JSON.stringify(st))}</div>
          ${controls}
        </div>`;
    }).join('');

    $('crdtReplicas').querySelectorAll('[data-op]').forEach((btn) => {
      btn.onclick = () => {
        const rid = btn.dataset.rid;
        const op = btn.dataset.op;
        const inp = $('in-' + rid);
        crdtOp(rid, op, inp ? inp.value : 1);
      };
    });

    $('crdtLog').innerHTML = crdtState.log.map((l) => `<div class="log-item ${l.includes('MERGED') ? 'ok' : 'info'}">${esc(l)}</div>`).join('');
  }

  /* ==========================================================================
     TUTORIAL MODAL (18 Lessons + localStorage Progress)
     ========================================================================== */
  let tutIdx = 0;
  let tutDone = new Set();
  try { tutDone = new Set(JSON.parse(localStorage.getItem(LS_KEY) || '[]')); } catch (_) {}

  function saveTutDone() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(Array.from(tutDone))); } catch (_) {}
  }

  function openTutorial(idx) {
    if (typeof idx === 'number') tutIdx = Math.max(0, Math.min(TUT.length - 1, idx));
    $('tutModal').classList.remove('hidden');
    renderTutorial();
  }

  function renderTutorial() {
    const lesson = TUT[tutIdx];
    $('tutMeta').textContent = `${tutIdx + 1} / ${TUT.length}`;
    const pct = Math.round((tutDone.size / TUT.length) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgText').textContent = `${tutDone.size} / ${TUT.length} done (${pct}%)`;

    $('tutNavList').innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-tidx="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)}</span>
      </button>`).join('');
    $('tutNavList').querySelectorAll('[data-tidx]').forEach((b) => {
      b.onclick = () => { tutIdx = Number(b.dataset.tidx); renderTutorial(); };
    });

    $('tutContent').innerHTML = `
      <span class="tag ${lesson.level === 'Beginner' ? 'ok' : lesson.level === 'Intermediate' ? '' : lesson.level === 'Advanced' ? 'warn' : 'purple'}">${esc(lesson.level)}</span>
      <h3>${esc(lesson.title)}</h3>
      <p class="muted">${esc(lesson.summary)}</p>
      ${lesson.body}
    `;
    $('chkTutDone').checked = tutDone.has(lesson.id);
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
    $('btnTutOpenLab').onclick = () => {
      $('tutModal').classList.add('hidden');
      switchView(lesson.lab);
    };
  }

  function initModals() {
    $('btnTutorial').onclick = () => openTutorial();
    $('btnTutClose').onclick = () => $('tutModal').classList.add('hidden');
    $('btnTutPrev').onclick = () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } };
    $('btnTutNext').onclick = () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTutorial(); } };
    $('chkTutDone').onchange = (e) => {
      const id = TUT[tutIdx].id;
      if (e.target.checked) tutDone.add(id); else tutDone.delete(id);
      saveTutDone();
      renderTutorial();
    };
    $('btnTutResetProg').onclick = () => { tutDone.clear(); saveTutDone(); renderTutorial(); };

    // Reference
    let refTab = 'all';
    const renderRef = () => {
      const q = $('refSearch').value.trim().toLowerCase();
      const match = (obj) => !q || JSON.stringify(obj).toLowerCase().includes(q);
      const parts = [];
      if (refTab === 'all' || refTab === 'sync') {
        const rows = REF.SYNC_MATRIX.filter(match);
        if (rows.length) parts.push(`<div><div class="ref-section-title">Synchronization Primitives Matrix</div><div class="table-wrap"><table class="mono-table"><thead><tr><th>Primitive</th><th>Scope</th><th>Blocking</th><th>Progress</th><th>Best For</th><th>Pitfall</th></tr></thead><tbody>${rows.map((r) => `<tr><td><strong>${esc(r.primitive)}</strong></td><td>${esc(r.scope)}</td><td>${esc(r.blocking)}</td><td>${esc(r.progress)}</td><td>${esc(r.bestFor)}</td><td>${esc(r.pitfall)}</td></tr>`).join('')}</tbody></table></div></div>`);
      }
      if (refTab === 'all' || refTab === 'mem') {
        const rows = REF.MEMORY_ORDERING.filter(match);
        if (rows.length) parts.push(`<div><div class="ref-section-title">Memory Ordering Levels (C++ / Rust Atomics)</div><div class="table-wrap"><table class="mono-table"><thead><tr><th>Order</th><th>Guarantee</th><th>Use Case</th></tr></thead><tbody>${rows.map((r) => `<tr><td><strong>${esc(r.cpp)}</strong> / ${esc(r.rust)}</td><td>${esc(r.guarantee)}</td><td>${esc(r.useCase)}</td></tr>`).join('')}</tbody></table></div></div>`);
      }
      if (refTab === 'all' || refTab === 'dist') {
        const rows = REF.CONSISTENCY.filter(match);
        if (rows.length) parts.push(`<div><div class="ref-section-title">Consistency Models Hierarchy</div><div class="table-wrap"><table class="mono-table"><thead><tr><th>Model</th><th>Strength</th><th>Order</th><th>Cost</th><th>Examples</th></tr></thead><tbody>${rows.map((r) => `<tr><td><strong>${esc(r.model)}</strong></td><td>${esc(r.strength)}</td><td>${esc(r.order)}</td><td>${esc(r.cost)}</td><td>${esc(r.examples)}</td></tr>`).join('')}</tbody></table></div></div>`);
        const falls = REF.FALLACIES.filter(match);
        if (falls.length) parts.push(`<div><div class="ref-section-title">8 Fallacies of Distributed Computing</div><div class="grid-2">${falls.map((f) => `<div class="callout small"><strong>#${f.num} ${esc(f.title)}</strong><br/>${esc(f.reality)}</div>`).join('')}</div></div>`);
      }
      if (refTab === 'all' || refTab === 'theorems') {
        const rows = REF.THEOREMS.filter(match);
        if (rows.length) parts.push(`<div><div class="ref-section-title">Classic Theorems &amp; Laws</div><div class="grid-2">${rows.map((t) => `<div class="node-card"><strong>${esc(t.name)}</strong><code class="mono small text-accent">${esc(t.formula)}</code><span class="small muted">${esc(t.insight)}</span></div>`).join('')}</div></div>`);
      }
      if (refTab === 'all' || refTab === 'glossary') {
        const rows = REF.GLOSSARY.filter(match);
        if (rows.length) parts.push(`<div><div class="ref-section-title">Glossary</div><div class="kv-list">${rows.map((g) => `<div><strong style="color:#f8fafc;min-width:190px;">${esc(g.term)}</strong><span style="text-align:right;">${esc(g.def)}</span></div>`).join('')}</div></div>`);
      }
      $('refBody').innerHTML = parts.join('') || '<div class="muted small">No matches found.</div>';
    };
    $('btnRef').onclick = () => { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus(); };
    $('btnRefClose').onclick = () => $('refModal').classList.add('hidden');
    $('refSearch').oninput = renderRef;
    document.querySelectorAll('#refTabs .btn-seg').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('#refTabs .btn-seg').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        refTab = btn.dataset.reftab;
        renderRef();
      };
    });

    // Quick Jump Palette
    const buildPalItems = (q) => {
      const term = (q || '').trim().toLowerCase();
      const items = [
        ...VIEWS.map((v, i) => ({ cat: 'LAB ' + (i + 1), label: document.querySelector(`.nav-item[data-view="${v}"] .nav-label`).textContent, act: () => switchView(v) })),
        ...TUT.map((l, i) => ({ cat: 'LESSON ' + (i + 1), label: l.title, act: () => openTutorial(i) })),
        { cat: 'MODAL', label: 'Open Quick Reference', act: () => $('btnRef').click() }
      ];
      return items.filter((it) => !term || it.label.toLowerCase().includes(term) || it.cat.toLowerCase().includes(term));
    };
    const renderPal = () => {
      const list = buildPalItems($('palInput').value);
      $('palList').innerHTML = list.map((it, idx) => `<button class="pal-item ${idx === 0 ? 'active' : ''}" data-pidx="${idx}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`).join('') || '<div class="muted small" style="padding:10px;">No results.</div>';
      $('palList').querySelectorAll('[data-pidx]').forEach((b) => {
        b.onclick = () => {
          $('palModal').classList.add('hidden');
          list[Number(b.dataset.pidx)].act();
        };
      });
    };
    $('btnPalette').onclick = () => { $('palModal').classList.remove('hidden'); $('palInput').value = ''; renderPal(); $('palInput').focus(); };
    $('palInput').oninput = renderPal;
    $('palInput').onkeydown = (e) => {
      if (e.key === 'Enter') {
        const first = $('palList').querySelector('.pal-item');
        if (first) first.click();
      }
    };

    // Backdrop click to close
    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => { if (e.target.id === id) $(id).classList.add('hidden'); });
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('btnPalette').click();
        return;
      }
      if (e.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
        return;
      }
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!$('tutModal').classList.contains('hidden') || !$('refModal').classList.contains('hidden') || !$('palModal').classList.contains('hidden')) return;
      const num = Number(e.key);
      if (num >= 1 && num <= VIEWS.length) {
        switchView(VIEWS[num - 1]);
      }
    });
  }

  function init() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.onclick = () => switchView(btn.dataset.view);
    });
    $('btnToggleNav').onclick = () => $('sidebar').classList.toggle('is-collapsed');

    initRace();
    initCas();
    initMemModel();
    initModels();
    initSync();
    initClocks();
    initTx();
    initCrdt();
    initModals();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
