/* ============================================================================
   Web & Browser Studio — Main UI Controller (js/app.js)
   Wires all 8 interactive labs, Tutorial (18), Reference & Quick Jump modals.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.WebEngines;
  const REF = window.WEB_REFERENCE;
  const TUT = window.WEB_TUTORIAL;

  const LAB_ORDER = [
    { id: 'eventloop', label: 'Event Loop', num: 1 },
    { id: 'crp', label: 'Critical Render Path', num: 2 },
    { id: 'layout', label: 'Flexbox & Grid', num: 3 },
    { id: 'dom', label: 'Events & Specificity', num: 4 },
    { id: 'http', label: 'CORS, Cache & Cookies', num: 5 },
    { id: 'storage', label: 'Browser Storage', num: 6 },
    { id: 'vitals', label: 'Core Web Vitals', num: 7 },
    { id: 'a11y', label: 'a11y & Contrast', num: 8 },
  ];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    $('toastWrap').appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  /* --------------------------------------------------------------------------
     Navigation & View Switching
     -------------------------------------------------------------------------- */
  let activeView = 'eventloop';
  function switchView(viewId) {
    const meta = LAB_ORDER.find((l) => l.id === viewId);
    if (!meta) return;
    activeView = viewId;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewId}`);
    });
    $('activeLabBadge').textContent = `${meta.num} / 8 · ${meta.label}`;
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('btnToggleNav').addEventListener('click', () => {
    $('sidebar').classList.toggle('is-collapsed');
  });

  /* --------------------------------------------------------------------------
     LAB 1: JavaScript Event Loop Visualizer
     -------------------------------------------------------------------------- */
  let elSim = E.createEventLoopSimulator('classic');
  let elTimer = null;

  function stopElPlay() {
    if (elTimer) {
      clearInterval(elTimer);
      elTimer = null;
    }
    $('elBtnPlay').textContent = '▶ Play';
  }

  function renderLane(boxId, countId, items, pillCls) {
    $(countId).textContent = String(items.length);
    if (!items.length) {
      $(boxId).innerHTML = '<span class="el-empty">(empty)</span>';
      return;
    }
    $(boxId).innerHTML = items.map((t) => `<div class="el-pill ${pillCls}">${esc(t)}</div>`).join('');
  }

  function renderEventLoop() {
    const p = elSim.preset;
    const st = elSim.state;
    $('elPresetTitle').textContent = `${p.name} (${p.level})`;
    $('elPresetSummary').textContent = p.summary;
    $('elStepCounter').textContent = `Step ${Math.max(0, elSim.index + 1)} / ${elSim.total}`;
    $('elStepDesc').innerHTML = esc(st.desc);

    const phaseBadge = $('elPhaseBadge');
    phaseBadge.textContent = st.phase;
    phaseBadge.className = 'tag ' + (st.phase === 'micro' ? 'ok' : st.phase === 'macro' ? 'warn' : st.phase === 'webapi' ? 'purple' : st.phase === 'render' ? 'indigo' : '');

    $('elCodeBox').innerHTML = p.code
      .map((line, i) => `<div class="el-line ${st.line === i + 1 ? 'active' : ''}"><span class="el-lnum">${i + 1}</span><span>${esc(line || ' ')}</span></div>`)
      .join('');

    $('elConsoleBox').textContent = st.output.length ? st.output.join('\n') : '(no console output yet)';
    $('elExpectedBox').textContent = p.expectedConsole.join('\n');

    renderLane('elStackBox', 'elStackCount', st.callStack, 'stack');
    renderLane('elWebApiBox', 'elWebApiCount', st.webApis, 'webapi');
    renderLane('elMicroBox', 'elMicroCount', st.microtasks, 'micro');
    renderLane('elRafBox', 'elRafCount', st.raf, 'raf');
    renderLane('elMacroBox', 'elMacroCount', st.macrotasks, 'macro');

    $('elBtnBack').disabled = elSim.index < 0;
    $('elBtnStep').disabled = elSim.done;
  }

  $('elPresetSelect').innerHTML = E.EVENT_LOOP_PRESETS
    .map((p) => `<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.level)})</option>`)
    .join('');

  $('elPresetSelect').addEventListener('change', (e) => {
    stopElPlay();
    elSim = E.createEventLoopSimulator(e.target.value);
    renderEventLoop();
  });
  $('elBtnStep').addEventListener('click', () => {
    stopElPlay();
    elSim.step();
    renderEventLoop();
  });
  $('elBtnBack').addEventListener('click', () => {
    stopElPlay();
    elSim.back();
    renderEventLoop();
  });
  $('elBtnReset').addEventListener('click', () => {
    stopElPlay();
    elSim.reset();
    renderEventLoop();
  });
  $('elBtnPlay').addEventListener('click', () => {
    if (elTimer) {
      stopElPlay();
      return;
    }
    if (elSim.done) elSim.reset();
    $('elBtnPlay').textContent = '⏸ Pause';
    elTimer = setInterval(() => {
      elSim.step();
      renderEventLoop();
      if (elSim.done) stopElPlay();
    }, 1050);
  });

  /* --------------------------------------------------------------------------
     LAB 2: Critical Rendering Path & Layout Thrashing
     -------------------------------------------------------------------------- */
  let crpStageIdx = 0;
  let crpScriptMode = 'defer';
  let crpPropName = 'transform';

  function renderCrp() {
    const propInfo = E.analyzeCssProperty(crpPropName);

    $('crpStagesGrid').innerHTML = E.CRP_STAGES.map((st, idx) => {
      const classes = ['crp-stage'];
      if (idx === crpStageIdx) classes.push('active');
      if (st.id === 'layout') classes.push(propInfo.layout ? 'hit-layout' : 'skipped');
      if (st.id === 'paint') classes.push(propInfo.paint ? 'hit-paint' : 'skipped');
      if (st.id === 'composite') classes.push(propInfo.composite ? 'hit-comp' : 'skipped');
      return `<button class="${classes.join(' ')}" data-idx="${idx}">
        <div class="crp-stage-num">STAGE ${idx + 1}</div>
        <div class="crp-stage-title">${esc(st.title)}</div>
        <div class="crp-stage-sub">${esc(st.sub)}</div>
      </button>`;
    }).join('');

    $('crpStagesGrid').querySelectorAll('.crp-stage').forEach((btn) => {
      btn.addEventListener('click', () => {
        crpStageIdx = Number(btn.dataset.idx);
        renderCrp();
      });
    });

    const cur = E.CRP_STAGES[crpStageIdx];
    $('crpActiveTag').textContent = `${crpStageIdx + 1} / ${E.CRP_STAGES.length} · ${cur.title}`;
    $('crpStageDetail').innerHTML = `<strong>${esc(cur.title)}:</strong> ${esc(cur.detail)}`;

    // Script waterfall
    const sm = E.SCRIPT_MODES[crpScriptMode];
    const sb = $('crpScriptBadge');
    sb.textContent = sm.badge;
    sb.className = `tag ${sm.tone}`;
    $('crpWaterfall').innerHTML = sm.bars.map((b) => `
      <div class="wf-row">
        <div class="wf-label">${esc(b.name)}</div>
        <div class="wf-track">
          ${b.segs.map((sg) => `<div class="wf-seg ${sg.cls}" style="left:${sg.start}%;width:${sg.width}%">${esc(sg.txt)}</div>`).join('')}
        </div>
      </div>`).join('');
    $('crpScriptDcl').textContent = sm.dcl;
    $('crpScriptOrder').textContent = sm.execOrder;
    $('crpScriptNote').innerHTML = `<code>${esc(sm.label)}</code> &mdash; ${esc(sm.note)}`;

    // CSS property impact
    $('crpPropChips').innerHTML = E.CSS_PROPERTIES.map((p) =>
      `<button class="prop-chip ${p.cost} ${p.prop === crpPropName ? 'active' : ''}" data-prop="${esc(p.prop)}">${esc(p.prop)}</button>`
    ).join('');
    $('crpPropChips').querySelectorAll('.prop-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        crpPropName = btn.dataset.prop;
        renderCrp();
      });
    });

    const costTag = $('crpPropCostTag');
    costTag.textContent = propInfo.layout ? 'Layout + Paint + Comp' : propInfo.paint ? 'Paint + Comp' : 'Composite Only';
    costTag.className = `tag ${propInfo.layout ? 'err' : propInfo.paint ? 'warn' : 'ok'}`;

    $('crpPropDetail').innerHTML = `
      <div class="kv-list">
        <div><span>Example</span><code>${esc(propInfo.example)}</code></div>
        <div><span>Layout (Reflow)</span><code class="${propInfo.layout ? 'text-err' : 'text-ok'}">${propInfo.layout ? 'YES (expensive)' : 'SKIPPED'}</code></div>
        <div><span>Paint (Raster)</span><code class="${propInfo.paint ? 'text-warn' : 'text-ok'}">${propInfo.paint ? 'YES' : 'SKIPPED'}</code></div>
        <div><span>Composite (GPU)</span><code class="text-ok">${propInfo.composite ? 'YES' : 'NO'}</code></div>
        <div><span>Performance Tier</span><code>${esc(propInfo.fps)}</code></div>
      </div>
      <p class="small muted mt-8" style="margin-bottom:0">${esc(propInfo.tip)}</p>`;
  }

  $('crpBtnPrev').addEventListener('click', () => {
    crpStageIdx = (crpStageIdx - 1 + E.CRP_STAGES.length) % E.CRP_STAGES.length;
    renderCrp();
  });
  $('crpBtnNext').addEventListener('click', () => {
    crpStageIdx = (crpStageIdx + 1) % E.CRP_STAGES.length;
    renderCrp();
  });
  $('crpScriptBtns').querySelectorAll('.btn-seg').forEach((btn) => {
    btn.addEventListener('click', () => {
      crpScriptMode = btn.dataset.mode;
      $('crpScriptBtns').querySelectorAll('.btn-seg').forEach((b) => b.classList.toggle('active', b === btn));
      renderCrp();
    });
  });

  /* --------------------------------------------------------------------------
     LAB 3: CSS Flexbox & Grid Interactive Playground
     -------------------------------------------------------------------------- */
  let layoutMode = 'flex';
  let gridPresetKey = 'cards';

  function renderGridPresetButtons() {
    $('gridPresetBtns').innerHTML = Object.entries(E.GRID_PRESETS).map(([k, p]) =>
      `<button class="chip ${k === gridPresetKey ? 'ok' : 'muted'}" data-preset="${k}">${esc(p.name)}</button>`
    ).join('');
    $('gridPresetBtns').querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gridPresetKey = btn.dataset.preset;
        const p = E.GRID_PRESETS[gridPresetKey];
        $('gridCols').value = p.columns;
        $('gridPlace').value = p.placeItems;
        $('gridGap').value = String(p.gap);
        renderLayout();
      });
    });
  }

  function renderLayout() {
    const preview = $('layoutPreview');
    const isFlex = layoutMode === 'flex';
    $('flexControls').classList.toggle('hidden', !isFlex);
    $('gridControls').classList.toggle('hidden', isFlex);
    $('layoutPreviewTitle').textContent = isFlex ? 'Live Flex Container' : 'Live CSS Grid Container';
    $('layoutCtrlTag').textContent = isFlex ? 'Flexbox' : 'CSS Grid';

    if (isFlex) {
      const cfg = {
        direction: $('flexDir').value,
        justify: $('flexJustify').value,
        align: $('flexAlign').value,
        wrap: $('flexWrap').value,
        gap: Number($('flexGap').value),
        growItem2: Number($('flexGrow2').value),
        alignSelfItem2: $('flexSelf2').value,
      };
      $('flexGapVal').textContent = String(cfg.gap);
      preview.style.display = 'flex';
      preview.style.flexDirection = cfg.direction;
      preview.style.justifyContent = cfg.justify;
      preview.style.alignItems = cfg.align;
      preview.style.flexWrap = cfg.wrap;
      preview.style.gap = `${cfg.gap}px`;
      preview.style.gridTemplateColumns = '';
      preview.style.gridTemplateRows = '';
      preview.style.placeItems = '';

      preview.innerHTML = ['Item 1', 'Item 2 ★', 'Item 3', 'Item 4'].map((label, idx) => {
        const extra = idx === 1 ? `flex-grow:${cfg.growItem2};align-self:${cfg.alignSelfItem2};` : '';
        const h = idx === 0 ? 'min-height:58px;' : idx === 2 ? 'min-height:44px;' : '';
        return `<div class="layout-item ${idx === 1 ? 'featured' : ''}" style="${extra}${h}">${esc(label)}</div>`;
      }).join('');
      $('layoutCssOut').textContent = E.generateFlexCSS(cfg);
    } else {
      renderGridPresetButtons();
      const preset = E.GRID_PRESETS[gridPresetKey] || E.GRID_PRESETS.cards;
      const cfg = {
        preset: gridPresetKey,
        columns: $('gridCols').value.trim() || preset.columns,
        rows: preset.rows,
        gap: Number($('gridGap').value),
        placeItems: $('gridPlace').value,
      };
      $('gridGapVal').textContent = String(cfg.gap);
      preview.style.display = 'grid';
      preview.style.flexDirection = '';
      preview.style.justifyContent = '';
      preview.style.alignItems = '';
      preview.style.flexWrap = '';
      preview.style.gridTemplateColumns = cfg.columns;
      preview.style.gridTemplateRows = cfg.rows;
      preview.style.gap = `${cfg.gap}px`;
      preview.style.placeItems = cfg.placeItems;

      preview.innerHTML = preset.items.map((it, i) =>
        `<div class="layout-item ${i === 0 ? 'featured' : ''}" style="grid-column:${it.col};grid-row:${it.row}">${esc(it.label)}</div>`
      ).join('');
      $('layoutCssOut').textContent = E.generateGridCSS(cfg);
    }
  }

  $('layoutModeBtns').querySelectorAll('.btn-seg').forEach((btn) => {
    btn.addEventListener('click', () => {
      layoutMode = btn.dataset.mode;
      $('layoutModeBtns').querySelectorAll('.btn-seg').forEach((b) => b.classList.toggle('active', b === btn));
      renderLayout();
    });
  });
  ['flexDir', 'flexJustify', 'flexAlign', 'flexWrap', 'flexGap', 'flexGrow2', 'flexSelf2', 'gridCols', 'gridPlace', 'gridGap']
    .forEach((id) => $(id).addEventListener('input', renderLayout));

  $('layoutBtnCopy').addEventListener('click', () => {
    const css = $('layoutCssOut').textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(css).then(() => toast('CSS copied to clipboard!'), () => toast('Select & copy CSS manually', 'warn'));
    } else {
      toast('CSS ready in code panel below', 'ok');
    }
  });

  /* --------------------------------------------------------------------------
     LAB 4: DOM Event Propagation & CSS Specificity Calculator
     -------------------------------------------------------------------------- */
  function flashNode(nodeName) {
    const map = { grandparent: 'domGrandparent', parent: 'domParent', child: 'domChild' };
    const el = $(map[nodeName]);
    if (!el) return;
    el.classList.add('dom-flash');
    setTimeout(() => el.classList.remove('dom-flash'), 300);
  }

  function runDomPropagation(targetName) {
    const capture = $('domCaptureChk').checked;
    const stopAt = $('domStopAt').value;
    const delegation = $('domDelegationChk').checked;
    const events = E.simulateEventPropagation(targetName, { capture, stopAt });

    const lines = events.map((ev, i) => `${i + 1}. [${ev.phase.toUpperCase()}] ${ev.label}`);
    if (delegation) {
      lines.push(`→ Delegation: parent listener checked event.target.closest('#${targetName}')`);
    }
    $('domLogBox').textContent = lines.join('\n');

    events.forEach((ev, i) => {
      if (ev.phase !== 'stop') setTimeout(() => flashNode(ev.node), i * 190);
    });
  }

  ['domGrandparent', 'domParent', 'domChild'].forEach((id) => {
    $(id).addEventListener('click', (e) => {
      e.stopPropagation();
      const targetName = id === 'domGrandparent' ? 'grandparent' : id === 'domParent' ? 'parent' : 'child';
      runDomPropagation(targetName);
    });
  });

  const SPEC_PRESETS = {
    where: [':where(#hero .cta) a.btn', 'a.btn'],
    is: ['li:is(.active, #selected)', 'li#selected'],
    id: ['#app', '.a.b.c.d.e.f.g.h.i.j.k.l'],
    attr: ['input[type="text"]:focus', 'form input'],
  };

  function renderSpecificity() {
    const cmp = E.compareSpecificity($('specInputA').value, $('specInputB').value);
    const renderTuple = (elId, sp) => {
      $(elId).innerHTML = `<span class="spec-part a" title="IDs">${sp.a}</span><span class="spec-part b" title="Classes/Attrs/Pseudo-classes">${sp.b}</span><span class="spec-part c" title="Elements/Pseudo-elements">${sp.c}</span>`;
    };
    const renderToks = (elId, sp) => {
      $(elId).innerHTML = sp.tokens.slice(0, 10).map((t) =>
        `<span class="chip ${t.type === 'id' ? 'err' : t.type === 'where' ? 'muted' : t.type === 'element' || t.type === 'pseudo-el' ? '' : 'warn'}">${esc(t.token)} ${esc(t.weight)}</span>`
      ).join('');
    };
    renderTuple('specTupleA', cmp.A);
    renderTuple('specTupleB', cmp.B);
    renderToks('specTokensA', cmp.A);
    renderToks('specTokensB', cmp.B);

    const wt = $('specWinnerTag');
    wt.textContent = cmp.winner === 'tie' ? 'TIE (source order)' : `Selector ${cmp.winner} Wins`;
    wt.className = `tag ${cmp.winner === 'tie' ? 'warn' : 'ok'}`;
    $('specResultCallout').innerHTML = `<strong>Verdict:</strong> ${esc(cmp.reason)}`;
  }

  $('specInputA').addEventListener('input', renderSpecificity);
  $('specInputB').addEventListener('input', renderSpecificity);
  document.querySelectorAll('[data-spec-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [a, b] = SPEC_PRESETS[btn.dataset.specPreset];
      $('specInputA').value = a;
      $('specInputB').value = b;
      renderSpecificity();
    });
  });

  /* --------------------------------------------------------------------------
     LAB 5: HTTP, CORS, Cache-Control & Cookies
     -------------------------------------------------------------------------- */
  $('httpSubtabs').querySelectorAll('.subtab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      $('httpSubtabs').querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      ['cors', 'cache', 'cookie'].forEach((t) => $(`http-tab-${t}`).classList.toggle('hidden', t !== tab));
    });
  });

  function renderCORS() {
    const res = E.evaluateCORS({
      origin: $('corsOrigin').value,
      target: $('corsTarget').value,
      method: $('corsMethod').value,
      contentType: $('corsContentType').value,
      headers: $('corsHeaders').value.split(',').map((s) => s.trim()).filter(Boolean),
      credentials: $('corsCreds').checked,
      acao: $('corsAcao').value,
      acam: $('corsAcam').value,
      acah: $('corsAcah').value,
      acac: $('corsAcac').checked,
    });

    const pf = $('corsPreflightBadge');
    pf.textContent = res.isSameOrigin ? 'Same-Origin' : res.preflightRequired ? 'Preflight OPTIONS' : 'Simple Request';
    pf.className = `tag ${res.isSameOrigin ? 'ok' : res.preflightRequired ? 'warn' : 'indigo'}`;

    const vt = $('corsVerdictTag');
    vt.textContent = res.allowed ? 'ALLOWED' : 'BLOCKED';
    vt.className = `tag ${res.allowed ? 'ok' : 'err'}`;

    const vb = $('corsVerdictBox');
    vb.className = `callout mb-12 ${res.allowed ? 'ok' : 'err'}`;
    vb.innerHTML = `<strong>${esc(res.verdict)}</strong>` +
      (res.preflightReasons.length ? `<div class="small mt-8">Why preflight: ${res.preflightReasons.map(esc).join(' ')}</div>` : '') +
      (res.browserError ? `<div class="small mt-8 text-err">Console Error: ${esc(res.browserError)}</div>` : '');

    const wire = [];
    if (res.preflightRequest) {
      wire.push('=== 1. PREFLIGHT REQUEST ===', res.preflightRequest, '', '=== 2. PREFLIGHT RESPONSE ===', res.preflightResponse, '');
    }
    wire.push(res.preflightRequest ? '=== 3. ACTUAL REQUEST ===' : '=== 1. REQUEST ===', res.mainRequest, '', res.preflightRequest ? '=== 4. ACTUAL RESPONSE ===' : '=== 2. RESPONSE ===', res.mainResponse);
    $('corsWireBox').textContent = wire.join('\n');
  }

  ['corsOrigin', 'corsTarget', 'corsMethod', 'corsContentType', 'corsHeaders', 'corsCreds', 'corsAcao', 'corsAcam', 'corsAcah', 'corsAcac']
    .forEach((id) => $(id).addEventListener('input', renderCORS));

  function renderCache() {
    const res = E.simulateCacheTimeline({
      maxAge: $('cacheMaxAge').value,
      sMaxAge: $('cacheSMaxAge').value,
      visibility: $('cacheVisibility').value,
      noStore: $('cacheNoStore').checked,
      noCache: $('cacheNoCache').checked,
      mustRevalidate: $('cacheMustReval').checked,
      immutable: $('cacheImmutable').checked,
      useEtag: $('cacheEtag').checked,
      originChangedAt: Number($('cacheChangedAt').value),
      times: [0, 30, 120],
    });
    $('cacheHeaderOut').textContent = res.header;
    $('cacheTimeline').innerHTML = res.events.map((ev) => `
      <div class="tl-item ${ev.badge}">
        <div class="tl-title">t = ${ev.t}s &middot; <span class="tag ${ev.badge}">${esc(ev.source)}</span> &middot; <code>${esc(ev.status)}</code></div>
        <div class="tl-desc"><strong>Req:</strong> <code>${esc(ev.reqHeader)}</code><br/>${esc(ev.note)}</div>
      </div>`).join('');
  }

  ['cacheMaxAge', 'cacheSMaxAge', 'cacheVisibility', 'cacheChangedAt', 'cacheNoStore', 'cacheNoCache', 'cacheMustReval', 'cacheImmutable', 'cacheEtag']
    .forEach((id) => $(id).addEventListener('input', renderCache));

  function renderCookie() {
    const res = E.analyzeCookie({
      name: $('ckName').value,
      sameSite: $('ckSameSite').value,
      path: $('ckPath').value,
      domain: $('ckDomain').value,
      maxAge: $('ckMaxAge').value,
      httpOnly: $('ckHttpOnly').checked,
      secure: $('ckSecure').checked,
    });
    $('ckHeaderOut').textContent = res.header;
    $('ckXss').textContent = res.xssRisk;
    $('ckCsrf').textContent = res.csrfRisk;
    $('ckHttps').textContent = res.httpsOnly;

    const st = $('ckStatusTag');
    st.textContent = res.rejectedByBrowser ? 'REJECTED' : res.warnings.length ? `${res.warnings.length} Warning(s)` : 'Hardened';
    st.className = `tag ${res.rejectedByBrowser ? 'err' : res.warnings.length ? 'warn' : 'ok'}`;

    $('ckWarnings').innerHTML = res.warnings.length
      ? res.warnings.map((w) => `<div class="callout ${res.rejectedByBrowser ? 'err' : 'warn'} mb-8">${esc(w)}</div>`).join('')
      : '<div class="callout ok mb-8"><strong>Strong configuration!</strong> HttpOnly + Secure + SameSite protects against XSS theft, MITM, and common CSRF.</div>';

    $('ckMatrixBody').innerHTML = res.sendMatrix.map((m) => `
      <tr>
        <td>${esc(m.ctx)}</td>
        <td><span class="tag ${m.sent ? 'warn' : 'ok'}">${m.sent ? 'SENT' : 'BLOCKED'}</span></td>
        <td>${esc(m.note)}</td>
      </tr>`).join('');
  }

  ['ckName', 'ckSameSite', 'ckPath', 'ckDomain', 'ckMaxAge', 'ckHttpOnly', 'ckSecure']
    .forEach((id) => $(id).addEventListener('input', renderCookie));

  /* --------------------------------------------------------------------------
     LAB 6: Browser Storage Comparator & Live Sandbox
     -------------------------------------------------------------------------- */
  function renderStorage() {
    $('storageTableBody').innerHTML = E.STORAGE_SPECS.map((s) => `
      <tr>
        <td><strong>${esc(s.name)}</strong></td>
        <td>${esc(s.capacity)}</td>
        <td>${esc(s.persistence)}</td>
        <td>${esc(s.scope)}</td>
        <td>${esc(s.sync)}</td>
        <td><span class="tag ${s.httpSent.startsWith('YES') ? 'warn' : ''}">${esc(s.httpSent)}</span></td>
        <td>${esc(s.workers)}</td>
        <td>${esc(s.xssRisk)}</td>
        <td>${esc(s.bestFor)}</td>
      </tr>`).join('');
    refreshStorageDump();
  }

  function getStore() {
    return $('stTarget').value === 'local' ? window.localStorage : window.sessionStorage;
  }

  function refreshStorageDump() {
    try {
      const store = getStore();
      const label = $('stTarget').value === 'local' ? 'localStorage' : 'sessionStorage';
      const rows = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        rows.push(`${k} = ${store.getItem(k)}`);
      }
      $('stDumpBox').textContent = rows.length ? `// ${label} (${rows.length} keys)\n${rows.join('\n')}` : `// ${label} is currently empty.`;
    } catch (err) {
      $('stDumpBox').textContent = `Storage unavailable in this browser context: ${err.message}`;
    }
  }

  $('stTarget').addEventListener('change', refreshStorageDump);
  $('stBtnRefresh').addEventListener('click', refreshStorageDump);
  $('stBtnSet').addEventListener('click', () => {
    const k = $('stKey').value.trim();
    if (!k) return toast('Enter a key name', 'warn');
    try {
      getStore().setItem(k, $('stVal').value);
      refreshStorageDump();
      toast(`Saved "${k}"`);
    } catch (err) {
      toast(`Write failed: ${err.message}`, 'err');
    }
  });
  $('stBtnRemove').addEventListener('click', () => {
    const k = $('stKey').value.trim();
    if (!k) return;
    try {
      getStore().removeItem(k);
      refreshStorageDump();
      toast(`Removed "${k}"`, 'warn');
    } catch (err) {
      toast(`Remove failed: ${err.message}`, 'err');
    }
  });

  /* --------------------------------------------------------------------------
     LAB 7: Core Web Vitals & Performance Budget
     -------------------------------------------------------------------------- */
  function renderVitalGauge(metric, sliderId, valId, badgeId, markerId, tipsId) {
    const raw = Number($(sliderId).value);
    const t = E.VITALS_THRESHOLDS[metric];
    const r = E.rateVital(metric, raw);
    const pct = Math.min(100, Math.max(0, (raw / t.max) * 100));
    $(valId).textContent = metric === 'CLS' ? raw.toFixed(2) : `${raw}${t.unit}`;
    $(valId).className = `kpi-value ${r.cls}`;
    $(badgeId).textContent = r.rating;
    $(badgeId).className = `tag ${r.cls}`;
    $(markerId).style.left = `${pct}%`;
    $(tipsId).innerHTML = E.VITALS_FIXES[metric].map((tip) => `<li>${esc(tip)}</li>`).join('');
  }

  function renderVitals() {
    renderVitalGauge('LCP', 'lcpSlider', 'lcpValue', 'lcpBadge', 'lcpMarker', 'lcpTips');
    renderVitalGauge('INP', 'inpSlider', 'inpValue', 'inpBadge', 'inpMarker', 'inpTips');
    renderVitalGauge('CLS', 'clsSlider', 'clsValue', 'clsBadge', 'clsMarker', 'clsTips');
    const imp = $('clsImpact').value;
    const dist = $('clsDistance').value;
    $('clsImpactVal').textContent = Number(imp).toFixed(2);
    $('clsDistanceVal').textContent = Number(dist).toFixed(2);
    const calc = E.calcCLS(imp, dist);
    $('clsCalcOut').textContent = calc.score.toFixed(4);
    $('clsCalcOut').className = `kpi-value ${calc.cls}`;
    $('clsCalcRating').textContent = `${calc.rating} (Good <= 0.10)`;
  }

  ['lcpSlider', 'inpSlider', 'clsSlider', 'clsImpact', 'clsDistance'].forEach((id) => $(id).addEventListener('input', renderVitals));

  /* --------------------------------------------------------------------------
     LAB 8: Accessibility (a11y) & WCAG 2.2 Contrast Checker
     -------------------------------------------------------------------------- */
  function normalizeHex(val, fallback) {
    const h = String(val || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(h)) return h;
    if (/^#[0-9a-fA-F]{3}$/.test(h)) return '#' + h.slice(1).split('').map((c) => c + c).join('');
    return fallback;
  }

  function renderA11y() {
    const fg = normalizeHex($('a11yFgText').value, '#f1f5f9');
    const bg = normalizeHex($('a11yBgText').value, '#0f172a');
    $('a11yFgPick').value = fg;
    $('a11yBgPick').value = bg;

    const r = E.evaluateContrast(fg, bg);
    const tag = $('a11yRatioTag');
    tag.textContent = `${r.ratio.toFixed(2)} : 1`;
    tag.className = `tag ${r.aaNormal ? 'ok' : r.aaLarge ? 'warn' : 'err'}`;

    const setBadge = (id, pass) => {
      $(id).textContent = pass ? 'PASS' : 'FAIL';
      $(id).className = `kpi-value ${pass ? 'ok' : 'err'}`;
    };
    setBadge('a11yAANorm', r.aaNormal);
    setBadge('a11yAALarge', r.aaLarge);
    setBadge('a11yAAANorm', r.aaaNormal);
    setBadge('a11yAAALarge', r.aaaLarge);

    const prev = $('a11yPreview');
    prev.style.color = fg;
    prev.style.background = bg;
    $('a11yLumMeta').textContent = `L(fg) = ${r.fgLum.toFixed(4)}  |  L(bg) = ${r.bgLum.toFixed(4)}  |  Ratio = ${r.ratio.toFixed(2)}:1`;
  }

  $('a11yFgPick').addEventListener('input', (e) => { $('a11yFgText').value = e.target.value; renderA11y(); });
  $('a11yBgPick').addEventListener('input', (e) => { $('a11yBgText').value = e.target.value; renderA11y(); });
  $('a11yFgText').addEventListener('input', renderA11y);
  $('a11yBgText').addEventListener('input', renderA11y);
  $('a11yBtnSwap').addEventListener('click', () => {
    const tmp = $('a11yFgText').value;
    $('a11yFgText').value = $('a11yBgText').value;
    $('a11yBgText').value = tmp;
    renderA11y();
  });
  document.querySelectorAll('[data-pair]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [fg, bg] = btn.dataset.pair.split('|');
      $('a11yFgText').value = fg;
      $('a11yBgText').value = bg;
      renderA11y();
    });
  });

  function initA11yStatic() {
    const ex = E.SEMANTIC_EXAMPLES[0];
    $('a11yBadCode').textContent = ex.bad;
    $('a11yGoodCode').textContent = ex.good;
    $('a11yWhy').textContent = ex.why;
    $('a11yAriaBody').innerHTML = E.ARIA_CHEATSHEET.map((a) =>
      `<tr><td><strong>${esc(a.role)}</strong></td><td><code>${esc(a.keys)}</code></td><td>${esc(a.desc)}</td></tr>`
    ).join('');
  }

  /* --------------------------------------------------------------------------
     Tutorial Modal (18 Lessons + localStorage Progress)
     -------------------------------------------------------------------------- */
  const TUT_STORAGE_KEY = 'web_studio_tut_done_v1';
  let tutIndex = 0;
  let tutDone = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(TUT_STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) tutDone = new Set(saved);
  } catch (_) {}

  function saveTutDone() {
    try { localStorage.setItem(TUT_STORAGE_KEY, JSON.stringify([...tutDone])); } catch (_) {}
  }

  function renderTutorial() {
    const lessons = TUT.LESSONS;
    const l = lessons[tutIndex];
    const pct = Math.round((tutDone.size / lessons.length) * 100);
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgPct').textContent = `${tutDone.size}/${lessons.length} (${pct}%)`;
    $('tutProgress').textContent = `${tutIndex + 1} / ${lessons.length}`;

    $('tutSidebar').innerHTML = lessons.map((it, idx) => `
      <button class="tut-nav-item ${idx === tutIndex ? 'active' : ''}" data-idx="${idx}">
        <span class="tut-nav-title">${idx + 1}. ${esc(it.title)}${tutDone.has(it.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(it.level)} &middot; ${esc(it.readTime)}</span>
      </button>`).join('');

    $('tutSidebar').querySelectorAll('.tut-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        tutIndex = Number(btn.dataset.idx);
        renderTutorial();
      });
    });

    const isDone = tutDone.has(l.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8">
        <span class="tag">${esc(l.level)}</span>
        <span class="tag indigo">Lesson ${tutIndex + 1} of ${lessons.length}</span>
        <span class="muted small">${esc(l.readTime)} read</span>
      </div>
      <h3>${esc(l.title)}</h3>
      ${l.body}
      <div class="tut-done-bar">
        <label class="inline-lbl"><input type="checkbox" id="tutDoneChk" ${isDone ? 'checked' : ''} /> Mark lesson complete</label>
        <span class="small muted">Saved locally in browser storage</span>
      </div>`;

    $('tutDoneChk').addEventListener('change', (e) => {
      if (e.target.checked) tutDone.add(l.id);
      else tutDone.delete(l.id);
      saveTutDone();
      renderTutorial();
    });

    $('btnTutPrev').disabled = tutIndex === 0;
    $('btnTutNext').disabled = tutIndex === lessons.length - 1;
    $('btnTutOpenLab').textContent = `Open Live Lab: ${l.labLabel}`;
  }

  function openTut(idx) {
    if (typeof idx === 'number') tutIndex = idx;
    $('tutModal').classList.remove('hidden');
    renderTutorial();
  }
  $('btnTutorial').addEventListener('click', () => openTut());
  $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
  $('btnTutPrev').addEventListener('click', () => { if (tutIndex > 0) { tutIndex--; renderTutorial(); } });
  $('btnTutNext').addEventListener('click', () => { if (tutIndex < TUT.LESSONS.length - 1) { tutIndex++; renderTutorial(); } });
  $('btnTutOpenLab').addEventListener('click', () => {
    const l = TUT.LESSONS[tutIndex];
    $('tutModal').classList.add('hidden');
    switchView(l.labView);
  });
  $('btnResetTut').addEventListener('click', () => {
    tutDone.clear();
    saveTutDone();
    renderTutorial();
    toast('Tutorial progress reset', 'warn');
  });

  /* --------------------------------------------------------------------------
     Searchable Reference Modal
     -------------------------------------------------------------------------- */
  let refCat = 'All';
  function renderReference() {
    const q = $('refSearch').value.trim().toLowerCase();
    const list = REF.ITEMS.filter((it) => {
      if (refCat !== 'All' && it.cat !== refCat) return false;
      if (!q) return true;
      return `${it.cat} ${it.tier} ${it.key} ${it.desc}`.toLowerCase().includes(q);
    });

    if (!list.length) {
      $('refBody').innerHTML = '<div class="callout warn">No reference items matched your search.</div>';
      return;
    }

    const grouped = {};
    list.forEach((it) => {
      (grouped[it.cat] = grouped[it.cat] || []).push(it);
    });

    $('refBody').innerHTML = Object.entries(grouped).map(([cat, items]) => `
      <div>
        <h3 class="ref-section-title">${esc(cat)} (${items.length})</h3>
        <div class="table-wrap">
          <table class="mono-table">
            <thead><tr><th style="width:280px">TOPIC / DIRECTIVE</th><th style="width:105px">LEVEL</th><th>EXPLANATION</th></tr></thead>
            <tbody>
              ${items.map((it) => `<tr><td><strong>${esc(it.key)}</strong></td><td><span class="tag">${esc(it.tier)}</span></td><td>${esc(it.desc)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`).join('');
  }

  $('btnRef').addEventListener('click', () => { $('refModal').classList.remove('hidden'); renderReference(); $('refSearch').focus(); });
  $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
  $('refSearch').addEventListener('input', renderReference);
  $('refCatBtns').querySelectorAll('.btn-seg').forEach((btn) => {
    btn.addEventListener('click', () => {
      refCat = btn.dataset.cat;
      $('refCatBtns').querySelectorAll('.btn-seg').forEach((b) => b.classList.toggle('active', b === btn));
      renderReference();
    });
  });

  /* --------------------------------------------------------------------------
     Quick Jump Command Palette (Ctrl+K)
     -------------------------------------------------------------------------- */
  const palActions = [
    ...LAB_ORDER.map((l) => ({ cat: 'Lab', title: `${l.num}. ${l.label}`, run: () => switchView(l.id) })),
    ...TUT.LESSONS.map((l, idx) => ({ cat: 'Lesson', title: `${idx + 1}. ${l.title}`, run: () => openTut(idx) })),
    { cat: 'Action', title: 'Open Searchable Reference (? Ref)', run: () => { $('refModal').classList.remove('hidden'); renderReference(); } },
    { cat: 'Action', title: 'Open Tutorial (18 Lessons)', run: () => openTut() },
    { cat: 'Event Loop', title: 'Preset: Nested Microtasks (Starvation)', run: () => { switchView('eventloop'); $('elPresetSelect').value = 'nested_micro'; elSim = E.createEventLoopSimulator('nested_micro'); renderEventLoop(); } },
    { cat: 'Event Loop', title: 'Preset: async/await Ordering', run: () => { switchView('eventloop'); $('elPresetSelect').value = 'async_await'; elSim = E.createEventLoopSimulator('async_await'); renderEventLoop(); } },
  ];

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const hits = palActions.filter((a) => !q || `${a.cat} ${a.title}`.toLowerCase().includes(q)).slice(0, 24);
    $('palList').innerHTML = hits.map((a, idx) =>
      `<button class="pal-item ${idx === 0 ? 'active' : ''}" data-idx="${idx}"><span>${esc(a.title)}</span><span class="pal-cat">${esc(a.cat)}</span></button>`
    ).join('');
    $('palList').querySelectorAll('.pal-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('palModal').classList.add('hidden');
        hits[Number(btn.dataset.idx)].run();
      });
    });
  }

  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    renderPalette();
    $('palInput').focus();
  }
  $('btnPalette').addEventListener('click', openPalette);
  $('palInput').addEventListener('input', renderPalette);
  $('palInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = $('palList').querySelector('.pal-item');
      if (first) first.click();
    }
  });

  // Backdrop click close
  ['tutModal', 'refModal', 'palModal'].forEach((id) => {
    $(id).addEventListener('click', (e) => {
      if (e.target === $(id)) $(id).classList.add('hidden');
    });
  });

  // Keyboard shortcuts: Ctrl+K, Esc, 1-8
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === 'Escape') {
      ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
      return;
    }
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (['tutModal', 'refModal', 'palModal'].some((id) => !$(id).classList.contains('hidden'))) return;
    const n = Number(e.key);
    if (n >= 1 && n <= 8 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      switchView(LAB_ORDER[n - 1].id);
    }
  });

  /* --------------------------------------------------------------------------
     Initial Boot
     -------------------------------------------------------------------------- */
  renderEventLoop();
  renderCrp();
  renderLayout();
  runDomPropagation('child');
  renderSpecificity();
  renderCORS();
  renderCache();
  renderCookie();
  renderStorage();
  renderVitals();
  initA11yStatic();
  renderA11y();
})();
