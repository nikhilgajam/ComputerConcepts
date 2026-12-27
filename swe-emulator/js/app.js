/* ============================================================================
   Testing & Software Engineering Studio — Interactive UI Controller
   Zero-dependency, 100% offline. Connects index.html to window.SWEEngines.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.SWEEngines;
  const REF = window.SWE_REFERENCE || [];
  const TUT = window.SWE_TUTORIAL || [];
  const LS_KEY = 'swe_studio_tut_done_v1';

  const VIEWS = ['patterns', 'solid', 'pyramid', 'property', 'tdd', 'smells', 'arch', 'adr'];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function toast(msg, tone) {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (tone ? ' ' + tone : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2600);
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(okMsg, 'ok')).catch(() => fallbackCopy(text, okMsg));
    } else {
      fallbackCopy(text, okMsg);
    }
  }
  function fallbackCopy(text, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(okMsg, 'ok'); } catch (_) { toast('Copy failed — select manually', 'warn'); }
    ta.remove();
  }

  /* ------------------------------------------------------------------------
     NAVIGATION & SHORTCUTS
     ------------------------------------------------------------------------ */
  function switchView(viewId) {
    if (!VIEWS.includes(viewId)) return;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === viewId));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + viewId));
  }

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

  /* ------------------------------------------------------------------------
     LAB 1: DESIGN PATTERNS EXPLORER + 10 LIVE RUNNABLE DEMOS
     ------------------------------------------------------------------------ */
  let activePatId = 'factory';
  const demoState = {
    singletonRefId: null,
    singletonCalls: 0,
    proxyCache: {},
    proxyHits: 0,
    proxyMisses: 0,
    observerSubs: { email: true, slack: true, metrics: false },
    observerLog: [],
    cmdValue: 100,
    cmdUndo: [],
    cmdRedo: [],
    cmdLog: []
  };

  function renderPatternList() {
    const box = $('patList');
    const cats = ['Creational', 'Structural', 'Behavioral'];
    box.innerHTML = cats.map(cat => {
      const items = E.DESIGN_PATTERNS.filter(p => p.category === cat);
      return `<div class="pat-cat-lbl">${cat}</div>` + items.map(p =>
        `<button class="pat-btn${p.id === activePatId ? ' active' : ''}" data-pat="${p.id}">
          <span>${esc(p.name)}</span>
          <span class="muted" style="font-size:10px;">&#9656;</span>
        </button>`
      ).join('');
    }).join('');
    box.querySelectorAll('.pat-btn').forEach(btn => {
      btn.addEventListener('click', () => { activePatId = btn.dataset.pat; renderPatternView(); });
    });
  }

  function renderPatternDemo(pat) {
    const area = $('patDemoArea');
    const t = pat.demoType;

    if (t === 'factory') {
      area.innerHTML = `
        <div class="row-gap">
          <label class="inline-lbl">Provider:
            <select id="dmFacSel">
              <option value="stripe">Stripe (2.9% + 30¢)</option>
              <option value="paypal">PayPal (3.4% + 49¢)</option>
              <option value="ach">ACH Bank (flat 50¢)</option>
            </select>
          </label>
          <label class="inline-lbl">Amount ($): <input id="dmFacAmt" type="number" min="1" value="100" class="num-input" /></label>
          <button id="dmFacRun" class="btn btn-run btn-sm">Create &amp; Charge</button>
        </div>
        <div id="dmFacOut" class="box">Click "Create &amp; Charge" to instantiate via PaymentFactory.</div>`;
      $('dmFacRun').onclick = () => {
        const reg = {
          stripe: { name: 'Stripe', fee: c => Math.round(c * 0.029) + 30 },
          paypal: { name: 'PayPal', fee: c => Math.round(c * 0.034) + 49 },
          ach: { name: 'ACH Bank', fee: () => 50 }
        };
        const gw = reg[$('dmFacSel').value];
        const cents = Math.round((Number($('dmFacAmt').value) || 0) * 100);
        const fee = gw.fee(cents);
        $('dmFacOut').textContent = `Factory returned <${gw.name}Gateway> | Charge: $${(cents / 100).toFixed(2)} | Fee: $${(fee / 100).toFixed(2)} | Net: $${((cents - fee) / 100).toFixed(2)}`;
      };
      return;
    }

    if (t === 'builder') {
      area.innerHTML = `
        <div class="row-gap">
          <select id="dmBldMethod"><option>GET</option><option selected>POST</option><option>PUT</option></select>
          <input id="dmBldUrl" type="text" value="/api/orders" style="width:150px" />
          <label class="inline-lbl">Retries: <input id="dmBldRet" type="number" min="0" max="5" value="3" class="num-input" style="width:54px" /></label>
          <label class="chk-row" style="padding:4px 8px;"><input id="dmBldIdem" type="checkbox" checked /> Idempotent</label>
          <button id="dmBldRun" class="btn btn-run btn-sm">.build()</button>
        </div>
        <pre id="dmBldOut" class="code-block" style="margin:0;">Click ".build()" to freeze the constructed request.</pre>`;
      $('dmBldRun').onclick = () => {
        const req = Object.freeze({
          method: $('dmBldMethod').value,
          url: $('dmBldUrl').value.trim() || '/',
          retries: Math.max(0, Math.min(5, Number($('dmBldRet').value) || 0)),
          headers: $('dmBldIdem').checked ? { 'Idempotency-Key': 'ord-9f2a' } : {}
        });
        $('dmBldOut').textContent = `Object.isFrozen(req) === ${Object.isFrozen(req)}\n` + JSON.stringify(req, null, 2);
      };
      return;
    }

    if (t === 'singleton') {
      area.innerHTML = `
        <div class="row-gap">
          <button id="dmSngGet" class="btn btn-run btn-sm">Call getInstance()</button>
          <button id="dmSngReset" class="btn btn-ghost btn-xs">Reset Instance</button>
        </div>
        <div id="dmSngOut" class="box">Calls: ${demoState.singletonCalls} | Active Instance ID: ${demoState.singletonRefId || 'none'}</div>`;
      $('dmSngGet').onclick = () => {
        if (!demoState.singletonRefId) demoState.singletonRefId = 'POOL-' + Math.random().toString(36).slice(2, 7).toUpperCase();
        demoState.singletonCalls++;
        $('dmSngOut').textContent = `Call #${demoState.singletonCalls} returned exact same ref: ${demoState.singletonRefId} (prev === curr: true)`;
      };
      $('dmSngReset').onclick = () => {
        demoState.singletonRefId = null; demoState.singletonCalls = 0;
        $('dmSngOut').textContent = 'Instance cleared. Next getInstance() will construct a fresh pool.';
      };
      return;
    }

    if (t === 'adapter') {
      area.innerHTML = `
        <div class="row-gap">
          <label class="inline-lbl">Domain cents: <input id="dmAdpCents" type="number" min="100" value="4999" class="num-input" /></label>
          <button id="dmAdpRun" class="btn btn-run btn-sm">Call adapter.charge(cents)</button>
        </div>
        <pre id="dmAdpOut" class="code-block" style="margin:0;">Translates cents → legacy USD call and { ok: 1, ref_no } → { ok: true, txId }.</pre>`;
      $('dmAdpRun').onclick = () => {
        const cents = Number($('dmAdpCents').value) || 0;
        const raw = { code: 200, ok: 1, ref_no: 'LEG-' + (cents % 997), charged_usd: (cents / 100).toFixed(2) };
        const adapted = { ok: raw.ok === 1, txId: raw.ref_no };
        $('dmAdpOut').textContent = `Legacy SDK received: make_txn(${(cents / 100).toFixed(2)}, "USD")\nLegacy returned:     ${JSON.stringify(raw)}\nAdapter returned:    ${JSON.stringify(adapted)}`;
      };
      return;
    }

    if (t === 'decorator') {
      area.innerHTML = `
        <div class="row-gap">
          <label class="inline-lbl">Base ($): <input id="dmDecBase" type="number" min="1" value="80" class="num-input" /></label>
          <label class="chk-row" style="padding:4px 8px;"><input id="dmDecDisc" type="checkbox" checked /> -10% Discount</label>
          <label class="chk-row" style="padding:4px 8px;"><input id="dmDecTax" type="checkbox" checked /> +8% Tax</label>
          <label class="chk-row" style="padding:4px 8px;"><input id="dmDecWrap" type="checkbox" /> +$5 Gift Wrap</label>
          <button id="dmDecRun" class="btn btn-run btn-sm">Evaluate Stack</button>
        </div>
        <div id="dmDecOut" class="box">Stack decorators dynamically without subclassing!</div>`;
      const calc = () => {
        let item = { cost: () => Number($('dmDecBase').value) || 0, desc: () => 'Base Item' };
        if ($('dmDecDisc').checked) { const inner = item; item = { cost: () => inner.cost() * 0.9, desc: () => inner.desc() + ' → Discount(-10%)' }; }
        if ($('dmDecTax').checked) { const inner = item; item = { cost: () => inner.cost() * 1.08, desc: () => inner.desc() + ' → Tax(+8%)' }; }
        if ($('dmDecWrap').checked) { const inner = item; item = { cost: () => inner.cost() + 5, desc: () => inner.desc() + ' → GiftWrap(+$5)' }; }
        $('dmDecOut').textContent = `${item.desc()}  ==>  Final: $${item.cost().toFixed(2)}`;
      };
      $('dmDecRun').onclick = calc;
      calc();
      return;
    }

    if (t === 'facade') {
      area.innerHTML = `
        <div class="row-gap">
          <input id="dmFacSku" type="text" value="SKU-404" style="width:110px" />
          <button id="dmFacOrder" class="btn btn-run btn-sm">orderFacade.placeOrder()</button>
        </div>
        <div id="dmFcdOut" class="box">One call orchestrates Inventory → Billing → Warehouse → Emailer.</div>`;
      $('dmFacOrder').onclick = () => {
        const sku = $('dmFacSku').value.trim() || 'SKU-001';
        $('dmFcdOut').textContent = [
          `1. InventoryService.reserve("${sku}", 1)  ✓`,
          `2. PaymentService.authorize("$49.00")     ✓`,
          `3. WarehouseService.schedule("WH-EAST")   ✓`,
          `4. EmailNotifier.sendReceipt("ok")        ✓`
        ].join('\n');
      };
      return;
    }

    if (t === 'proxy') {
      area.innerHTML = `
        <div class="row-gap">
          <select id="dmPrxKey"><option value="user:1">user:1</option><option value="user:2">user:2</option><option value="user:3">user:3</option></select>
          <button id="dmPrxGet" class="btn btn-run btn-sm">proxy.get(key)</button>
          <button id="dmPrxClear" class="btn btn-ghost btn-xs">Clear Cache</button>
        </div>
        <div id="dmPrxOut" class="box">Hits: ${demoState.proxyHits} | Misses: ${demoState.proxyMisses} | Keys cached: ${Object.keys(demoState.proxyCache).length}</div>`;
      $('dmPrxGet').onclick = () => {
        const k = $('dmPrxKey').value;
        const hit = !!demoState.proxyCache[k];
        if (hit) demoState.proxyHits++;
        else { demoState.proxyMisses++; demoState.proxyCache[k] = { id: k, ts: Date.now() }; }
        $('dmPrxOut').textContent = `${hit ? 'CACHE HIT (0ms)' : 'CACHE MISS → RealAPI (120ms)'} for ${k} | Hits: ${demoState.proxyHits} | Misses: ${demoState.proxyMisses}`;
      };
      $('dmPrxClear').onclick = () => {
        demoState.proxyCache = {}; demoState.proxyHits = 0; demoState.proxyMisses = 0;
        $('dmPrxOut').textContent = 'Cache cleared.';
      };
      return;
    }

    if (t === 'observer') {
      area.innerHTML = `
        <div class="row-gap">
          <label class="chk-row" style="padding:4px 8px;"><input id="obsEmail" type="checkbox" ${demoState.observerSubs.email ? 'checked' : ''} /> Email</label>
          <label class="chk-row" style="padding:4px 8px;"><input id="obsSlack" type="checkbox" ${demoState.observerSubs.slack ? 'checked' : ''} /> Slack</label>
          <label class="chk-row" style="padding:4px 8px;"><input id="obsMetrics" type="checkbox" ${demoState.observerSubs.metrics ? 'checked' : ''} /> Metrics</label>
          <button id="obsEmit" class="btn btn-run btn-sm">Emit "OrderShipped"</button>
        </div>
        <div id="obsOut" class="box scroll-y">${demoState.observerLog.join('\n') || 'Toggle subscribers and emit an event!'}</div>`;
      const sync = () => {
        demoState.observerSubs.email = $('obsEmail').checked;
        demoState.observerSubs.slack = $('obsSlack').checked;
        demoState.observerSubs.metrics = $('obsMetrics').checked;
      };
      $('obsEmail').onchange = $('obsSlack').onchange = $('obsMetrics').onchange = sync;
      $('obsEmit').onclick = () => {
        sync();
        const active = Object.entries(demoState.observerSubs).filter(([, v]) => v).map(([k]) => k);
        const line = active.length
          ? `[OrderShipped] notified → ${active.join(', ')}`
          : `[OrderShipped] 0 active subscribers (no-op)`;
        demoState.observerLog.unshift(line);
        $('obsOut').textContent = demoState.observerLog.slice(0, 8).join('\n');
      };
      return;
    }

    if (t === 'strategy') {
      area.innerHTML = `
        <div class="row-gap">
          <select id="dmStrSel">
            <option value="standard">Standard ($5 + $1.20/kg)</option>
            <option value="express">Express ($12 + $2.80/kg)</option>
            <option value="freight">Freight ($25 + $0.90/kg + $0.08/km)</option>
          </select>
          <label class="inline-lbl">Weight kg: <input id="dmStrKg" type="number" min="1" value="8" class="num-input" style="width:60px" /></label>
          <label class="inline-lbl">Dist km: <input id="dmStrKm" type="number" min="1" value="250" class="num-input" style="width:68px" /></label>
        </div>
        <div id="dmStrOut" class="box"></div>`;
      const STRATEGIES = {
        standard: (kg) => 5 + kg * 1.2,
        express: (kg) => 12 + kg * 2.8,
        freight: (kg, km) => 25 + kg * 0.9 + km * 0.08
      };
      const update = () => {
        const k = $('dmStrSel').value;
        const kg = Number($('dmStrKg').value) || 0;
        const km = Number($('dmStrKm').value) || 0;
        $('dmStrOut').textContent = `Strategy "${k}" computed shipping quote: $${STRATEGIES[k](kg, km).toFixed(2)}`;
      };
      $('dmStrSel').onchange = $('dmStrKg').oninput = $('dmStrKm').oninput = update;
      update();
      return;
    }

    if (t === 'command') {
      area.innerHTML = `
        <div class="row-gap">
          <button id="cmdAdd" class="btn btn-run btn-xs">+25</button>
          <button id="cmdSub" class="btn btn-warn btn-xs">-10</button>
          <button id="cmdDbl" class="btn btn-accent btn-xs">&times;2</button>
          <button id="cmdUndo" class="btn btn-ghost btn-xs">&#8630; Undo</button>
          <button id="cmdRedo" class="btn btn-ghost btn-xs">&#8631; Redo</button>
        </div>
        <div id="cmdOut" class="box"></div>`;
      const renderCmd = () => {
        $('cmdOut').textContent = `Balance: ${demoState.cmdValue}  |  Undo stack: ${demoState.cmdUndo.length}  |  Redo stack: ${demoState.cmdRedo.length}\nLast ops: ${demoState.cmdLog.slice(0, 5).join(' · ') || 'none'}`;
      };
      const exec = (label, doFn, undoFn) => {
        doFn(); demoState.cmdUndo.push({ label, doFn, undoFn }); demoState.cmdRedo = [];
        demoState.cmdLog.unshift(label); renderCmd();
      };
      $('cmdAdd').onclick = () => exec('+25', () => { demoState.cmdValue += 25; }, () => { demoState.cmdValue -= 25; });
      $('cmdSub').onclick = () => exec('-10', () => { demoState.cmdValue -= 10; }, () => { demoState.cmdValue += 10; });
      $('cmdDbl').onclick = () => { const prev = demoState.cmdValue; exec('×2', () => { demoState.cmdValue *= 2; }, () => { demoState.cmdValue = prev; }); };
      $('cmdUndo').onclick = () => {
        const c = demoState.cmdUndo.pop();
        if (!c) return; c.undoFn(); demoState.cmdRedo.push(c); demoState.cmdLog.unshift('UNDO(' + c.label + ')'); renderCmd();
      };
      $('cmdRedo').onclick = () => {
        const c = demoState.cmdRedo.pop();
        if (!c) return; c.doFn(); demoState.cmdUndo.push(c); demoState.cmdLog.unshift('REDO(' + c.label + ')'); renderCmd();
      };
      renderCmd();
    }
  }

  function renderPatternView() {
    const pat = E.DESIGN_PATTERNS.find(p => p.id === activePatId) || E.DESIGN_PATTERNS[0];
    renderPatternList();
    $('patCatTag').textContent = pat.category;
    $('patTitle').textContent = pat.name;
    $('patTagline').textContent = pat.tagline;
    $('patProblem').textContent = pat.problem;
    $('patSolution').textContent = pat.solution;
    $('patUml').innerHTML = pat.umlSvg;
    $('patBefore').textContent = pat.before;
    $('patAfter').textContent = pat.after;
    $('patWhenNot').textContent = pat.whenNot;
    renderPatternDemo(pat);
  }

  /* ------------------------------------------------------------------------
     LAB 2: SOLID PRINCIPLES + DI TRACER
     ------------------------------------------------------------------------ */
  let activeSolid = 'SRP';
  let activeDi = 'tight';

  function renderSolid() {
    $('solidBar').innerHTML = E.SOLID_PRINCIPLES.map(s =>
      `<button class="solid-pill${s.id === activeSolid ? ' active' : ''}" data-solid="${s.id}">
        <span class="solid-letter">${s.letter}</span><span>${esc(s.id)}</span>
      </button>`
    ).join('');
    $('solidBar').querySelectorAll('.solid-pill').forEach(btn => {
      btn.addEventListener('click', () => { activeSolid = btn.dataset.solid; renderSolid(); });
    });

    const p = E.SOLID_PRINCIPLES.find(x => x.id === activeSolid) || E.SOLID_PRINCIPLES[0];
    $('solidTag').textContent = p.id;
    $('solidTitle').textContent = `${p.id} — ${p.name}`;
    $('solidMotto').textContent = p.motto;
    $('sldCoupB').style.width = p.couplingBefore + '%'; $('sldCoupBVal').textContent = p.couplingBefore + '%';
    $('sldTestB').style.width = p.testabilityBefore + '%'; $('sldTestBVal').textContent = p.testabilityBefore + '%';
    $('sldCoupA').style.width = p.couplingAfter + '%'; $('sldCoupAVal').textContent = p.couplingAfter + '%';
    $('sldTestA').style.width = p.testabilityAfter + '%'; $('sldTestAVal').textContent = p.testabilityAfter + '%';
    $('solidBeforeLbl').textContent = 'Before: ' + p.beforeLabel;
    $('solidAfterLbl').textContent = 'After: ' + p.afterLabel;
    $('solidBefore').textContent = p.before;
    $('solidAfter').textContent = p.after;
    $('solidImpact').textContent = p.impact;
  }

  function renderDiTracer() {
    document.querySelectorAll('[data-di]').forEach(b => b.classList.toggle('active', b.dataset.di === activeDi));
    if (activeDi === 'tight') {
      $('diTracer').innerHTML = `
        <div class="di-node err"><strong>OrderService</strong><br/><span class="muted">imports concrete</span></div>
        <div class="text-err mono" style="font-weight:700;">&rarr; new() &rarr;</div>
        <div class="di-node err"><strong>PostgresRepo</strong><br/><span class="muted">TCP :5432 required</span></div>
        <div class="text-err mono" style="font-weight:700;">+</div>
        <div class="di-node err"><strong>SendGridAPI</strong><br/><span class="muted">live HTTP call</span></div>`;
      $('diNote').className = 'callout err';
      $('diNote').innerHTML = '<strong>Tightly Coupled:</strong> Running a unit test spins up real sockets or requires fragile monkey-patching.';
    } else if (activeDi === 'prod') {
      $('diTracer').innerHTML = `
        <div class="di-node ok"><strong>OrderService</strong><br/><span class="muted">depends on ports</span></div>
        <div class="text-ok mono" style="font-weight:700;">&larr; injects &larr;</div>
        <div class="di-node"><strong>DI Container</strong><br/><span class="muted">startup wiring</span></div>
        <div class="text-accent mono" style="font-weight:700;">&rarr;</div>
        <div class="di-node ok"><strong>Postgres + SendGrid</strong><br/><span class="muted">prod adapters</span></div>`;
      $('diNote').className = 'callout ok';
      $('diNote').innerHTML = '<strong>Production Wiring:</strong> Domain code never imports Postgres or SendGrid — composition root wires concrete adapters once.';
    } else {
      $('diTracer').innerHTML = `
        <div class="di-node ok"><strong>OrderService</strong><br/><span class="muted">unchanged code</span></div>
        <div class="text-ok mono" style="font-weight:700;">&larr; injects &larr;</div>
        <div class="di-node"><strong>Test Harness</strong><br/><span class="muted">0.4ms runtime</span></div>
        <div class="text-ok mono" style="font-weight:700;">&rarr;</div>
        <div class="di-node ok"><strong>InMemRepo + FakeMail</strong><br/><span class="muted">deterministic fakes</span></div>`;
      $('diNote').className = 'callout ok';
      $('diNote').innerHTML = '<strong>Unit Test Mode:</strong> Fast, offline, deterministic! Zero Docker containers, zero network flake.';
    }
  }
  document.querySelectorAll('[data-di]').forEach(b => b.addEventListener('click', () => { activeDi = b.dataset.di; renderDiTracer(); }));

  /* ------------------------------------------------------------------------
     LAB 3: TEST PYRAMID & MUTATION TESTING
     ------------------------------------------------------------------------ */
  function renderPyramid() {
    const unit = Number($('inUnit').value);
    const integration = Number($('inInt').value);
    const e2e = Number($('inE2e').value);
    const flakiness = Number($('inFlake').value);
    $('lblUnit').textContent = unit; $('lblInt').textContent = integration;
    $('lblE2e').textContent = e2e; $('lblFlake').textContent = flakiness;

    const r = E.evaluatePyramid({ unit, integration, e2e, flakiness });
    $('kpiPyrTotal').textContent = r.total;
    $('kpiPyrSplit').textContent = `${r.uPct} / ${r.iPct} / ${r.ePct}%`;
    $('kpiPyrTime').textContent = r.ciSeconds + 's';
    $('kpiPyrFlake').textContent = r.flakeProb + '%';
    $('kpiPyrConf').textContent = r.confidence;
    $('kpiPyrConf').className = 'kpi-value ' + (r.confidence >= 75 ? 'ok' : r.confidence >= 50 ? 'warn' : 'err');
    $('kpiPyrFlake').className = 'kpi-value ' + (r.flakeProb < 20 ? 'ok' : r.flakeProb < 50 ? 'warn' : 'err');
    $('pyrShapeTag').textContent = r.shape;
    $('pyrShapeTag').className = 'tag ' + r.severity;
    $('pyrAdvice').className = 'callout ' + r.severity;
    $('pyrAdvice').innerHTML = `<strong>${esc(r.shape)}:</strong> ${esc(r.advice)}`;

    // Dynamic proportional trapezoid SVG
    const wE = Math.max(54, Math.min(290, 48 + r.ePct * 2.4));
    const wI = Math.max(64, Math.min(290, 56 + r.iPct * 2.3));
    const wU = Math.max(64, Math.min(290, 56 + r.uPct * 2.3));
    const cx = 170;
    const trap = (y, h, wt, wb, fill, stroke, lbl) =>
      `<polygon points="${cx - wt / 2},${y} ${cx + wt / 2},${y} ${cx + wb / 2},${y + h} ${cx - wb / 2},${y + h}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
       <text x="${cx}" y="${y + h / 2 + 4}" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-family="monospace" font-weight="700">${lbl}</text>`;
    $('pyrSvg').innerHTML =
      trap(20, 54, wE * 0.78, wE, 'rgba(251,113,133,0.22)', '#fb7185', `E2E ${e2e} (${r.ePct}%)`) +
      trap(84, 58, wI * 0.85, wI, 'rgba(251,191,36,0.18)', '#fbbf24', `INT ${integration} (${r.iPct}%)`) +
      trap(152, 62, wU * 0.88, wU, 'rgba(52,211,153,0.2)', '#34d399', `UNIT ${unit} (${r.uPct}%)`);
  }
  ['inUnit', 'inInt', 'inE2e', 'inFlake'].forEach(id => $(id).addEventListener('input', renderPyramid));
  $('btnPyrBalanced').onclick = () => { $('inUnit').value = 140; $('inInt').value = 40; $('inE2e').value = 12; $('inFlake').value = 2; renderPyramid(); };
  $('btnPyrCone').onclick = () => { $('inUnit').value = 12; $('inInt').value = 25; $('inE2e').value = 95; $('inFlake').value = 5; renderPyramid(); };

  let mutSuiteKey = 'withdraw';
  let activeMutTests = [];

  function resetMutTests(enableAll) {
    const suite = E.MUTATION_SUITES[mutSuiteKey];
    activeMutTests = suite.tests.filter(t => enableAll ? true : t.defaultOn).map(t => t.id);
    renderMutation();
  }

  function renderMutation() {
    const suite = E.MUTATION_SUITES[mutSuiteKey];
    $('mutSource').textContent = suite.source.split('\n').map((l, i) => `${i + 1} | ${l}`).join('\n');
    $('mutTests').innerHTML = suite.tests.map(t =>
      `<label class="chk-row"><input type="checkbox" data-mt="${t.id}" ${activeMutTests.includes(t.id) ? 'checked' : ''} /> <span>${esc(t.label)}</span></label>`
    ).join('');
    $('mutTests').querySelectorAll('input').forEach(inp => {
      inp.addEventListener('change', () => {
        const id = inp.dataset.mt;
        if (inp.checked && !activeMutTests.includes(id)) activeMutTests.push(id);
        if (!inp.checked) activeMutTests = activeMutTests.filter(x => x !== id);
        renderMutationResults();
      });
    });
    renderMutationResults();
  }

  function renderMutationResults() {
    const res = E.runMutationSuite(mutSuiteKey, activeMutTests);
    $('mutLineCov').textContent = res.lineCoverage + '%';
    $('mutLineCov').className = 'kpi-value ' + (res.lineCoverage >= 90 ? 'ok' : 'warn');
    $('mutLineSub').textContent = `${res.coveredLines.length} / ${res.totalLines} lines executed`;
    $('mutScore').textContent = res.mutationScore + '%';
    $('mutScore').className = 'kpi-value ' + (res.mutationScore === 100 ? 'ok' : res.mutationScore >= 70 ? 'warn' : 'err');
    $('mutKillSub').textContent = `${res.killedCount} / ${res.totalMutants} mutants killed`;

    $('mutTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>ID</th><th>Line</th><th>Operator</th><th>Mutated Code</th><th>Status</th><th>Killed By</th></tr></thead>
      <tbody>${res.mutants.map(m =>
        `<tr class="${m.killed ? 'mut-row-killed' : 'mut-row-alive'}">
          <td>${m.id}</td><td>L${m.line}</td><td>${esc(m.op)}</td><td>${esc(m.desc)}</td>
          <td><span class="tag ${m.killed ? 'ok' : 'err'}">${m.killed ? 'KILLED' : 'SURVIVED'}</span></td>
          <td>${m.killedBy || '— (gap!)'}</td>
        </tr>`
      ).join('')}</tbody>
    </table>`;
  }
  $('mutSuiteSel').onchange = () => { mutSuiteKey = $('mutSuiteSel').value; resetMutTests(false); };
  $('btnMutAll').onclick = () => resetMutTests(true);
  $('btnMutDefault').onclick = () => resetMutTests(false);

  /* ------------------------------------------------------------------------
     LAB 4: PROPERTY-BASED TESTING & FUZZING
     ------------------------------------------------------------------------ */
  let activePbtProps = [];

  function renderPbtTarget() {
    const key = $('pbtTarget').value;
    const t = E.PBT_TARGETS[key];
    $('pbtCode').textContent = t.code;
    activePbtProps = [...t.defaultProps];
    $('pbtProps').innerHTML = Object.entries(E.PBT_PROPERTIES).map(([pk, prop]) =>
      `<label class="chk-row"><input type="checkbox" data-prop="${pk}" ${activePbtProps.includes(pk) ? 'checked' : ''} /> <span>${esc(prop.label)}</span></label>`
    ).join('');
    $('pbtProps').querySelectorAll('input').forEach(inp => {
      inp.addEventListener('change', () => {
        const pk = inp.dataset.prop;
        if (inp.checked && !activePbtProps.includes(pk)) activePbtProps.push(pk);
        if (!inp.checked) activePbtProps = activePbtProps.filter(x => x !== pk);
      });
    });
    runPbt();
  }

  function runPbt() {
    const key = $('pbtTarget').value;
    const runs = Number($('pbtRuns').value) || 200;
    const seed = Number($('pbtSeed').value) || 42;
    const res = E.runPropertyTest(key, activePbtProps, runs, seed);
    if (res.passed) {
      $('pbtStatusTag').textContent = 'PASSED';
      $('pbtStatusTag').className = 'tag ok';
      $('pbtOut').innerHTML = `<div class="callout ok"><strong>All ${res.runsExecuted} randomized runs passed!</strong><br/>Checked ${res.propertiesChecked} invariants with seed <code>${seed}</code>.</div>`;
    } else {
      $('pbtStatusTag').textContent = 'COUNTEREXAMPLE';
      $('pbtStatusTag').className = 'tag err';
      $('pbtOut').innerHTML = `
        <div class="callout err mb-12"><strong>Falsified on run #${res.runsExecuted} / ${res.totalRuns}</strong><br/>Property violated: <code>${esc(res.failedPropertyLabel)}</code></div>
        <div class="kv-list">
          <div><span>Original fuzz input</span><code>${esc(JSON.stringify(res.originalInput))}</code></div>
          <div><span>Original output</span><code>${esc(JSON.stringify(res.originalOutput))}</code></div>
          <div><span>Shrunk minimal input</span><code class="text-err">${esc(JSON.stringify(res.shrunkInput))}</code></div>
          <div><span>Shrunk output</span><code class="text-warn">${esc(JSON.stringify(res.shrunkOutput))}</code></div>
          <div><span>Shrink iterations</span><code>${res.shrinkSteps}</code></div>
        </div>`;
    }
  }
  $('pbtTarget').onchange = renderPbtTarget;
  $('btnPbtRun').onclick = runPbt;

  /* ------------------------------------------------------------------------
     LAB 5: TDD RED-GREEN-REFACTOR
     ------------------------------------------------------------------------ */
  let tddKataKey = 'fizzbuzz';
  let tddStepIdx = 0;

  function renderTdd() {
    const kata = E.TDD_KATAS[tddKataKey];
    const r = E.runTddStep(tddKataKey, tddStepIdx);
    $('tddTitle').textContent = kata.name + ' — ' + r.title;
    $('tddPhaseBadge').textContent = r.phase;
    $('tddPhaseBadge').className = 'tdd-badge ' + r.phase;
    $('tddStepMeta').textContent = `${r.stepIndex + 1} / ${r.totalSteps}`;
    $('tddPassSummary').textContent = `${r.passed} / ${r.total} passing`;
    $('tddNote').className = 'callout ' + (r.phase === 'RED' ? 'err' : r.phase === 'GREEN' ? 'ok' : 'info');
    $('tddNote').innerHTML = `<strong>${r.phase}:</strong> ${esc(r.note)}`;
    $('tddCode').textContent = r.code;

    $('tddSteps').innerHTML = kata.steps.map((s, i) =>
      `<button class="btn btn-seg btn-xs${i === tddStepIdx ? ' active' : ''}" data-tstep="${i}">${i + 1}. ${s.phase}</button>`
    ).join('');
    $('tddSteps').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { tddStepIdx = Number(b.dataset.tstep); renderTdd(); });
    });

    $('tddTests').innerHTML = r.results.map(t =>
      `<div class="chk-row" style="justify-content:space-between;border-color:${t.pass ? 'rgba(52,211,153,0.45)' : 'rgba(251,113,133,0.45)'};">
        <span>${t.pass ? '&#10004;' : '&#10008;'} ${esc(t.label)}</span>
        <span class="tag ${t.pass ? 'ok' : 'err'}">${t.pass ? 'PASS' : 'GOT ' + esc(JSON.stringify(t.actual))}</span>
      </div>`
    ).join('');
  }
  $('tddKataSel').onchange = () => { tddKataKey = $('tddKataSel').value; tddStepIdx = 0; renderTdd(); };
  $('btnTddPrev').onclick = () => { tddStepIdx = Math.max(0, tddStepIdx - 1); renderTdd(); };
  $('btnTddNext').onclick = () => { const max = E.TDD_KATAS[tddKataKey].steps.length - 1; tddStepIdx = Math.min(max, tddStepIdx + 1); renderTdd(); };

  /* ------------------------------------------------------------------------
     LAB 6: CODE SMELLS & CYCLOMATIC COMPLEXITY
     ------------------------------------------------------------------------ */
  function runSmellAnalysis() {
    const r = E.analyzeCode($('smellInput').value);
    const b = r.breakdown;
    $('smellGrade').textContent = r.grade;
    $('smellGrade').className = 'grade-badge ' + r.grade;
    $('smellScoreTag').textContent = `Score ${r.score}/100`;
    $('smellVerdict').textContent = r.grade === 'A' ? 'Clean & Maintainable' : r.grade === 'B' ? 'Solid (Minor Polish)' : r.grade === 'C' ? 'Needs Refactoring' : 'High Defect Risk';
    $('smellBreakdown').textContent = `if:${b.ifs} for:${b.fors} while:${b.whiles} case:${b.cases} catch:${b.catches} &&:${b.ands} ||:${b.ors} ?:${b.ternaries}`;
    $('kpiCC').textContent = r.complexity;
    $('kpiCC').className = 'kpi-value ' + (r.complexity <= 5 ? 'ok' : r.complexity <= 10 ? 'warn' : 'err');
    $('kpiNest').textContent = r.maxNesting;
    $('kpiNest').className = 'kpi-value ' + (r.maxNesting <= 2 ? 'ok' : r.maxNesting === 3 ? 'warn' : 'err');
    $('kpiLoc').textContent = r.loc;
    $('kpiParams').textContent = r.paramCount;
    $('kpiParams').className = 'kpi-value ' + (r.paramCount <= 4 ? 'ok' : 'warn');
    $('smellCountTag').textContent = `${r.smells.length} smell${r.smells.length === 1 ? '' : 's'}`;
    $('smellCountTag').className = 'tag ' + (r.smells.length === 0 ? 'ok' : r.smells.some(s => s.sev === 'err') ? 'err' : 'warn');

    $('smellList').innerHTML = r.smells.length
      ? r.smells.map(s => `<div class="callout ${s.sev}"><strong>${esc(s.name)}</strong><br/>${esc(s.fix)}</div>`).join('')
      : '<div class="callout ok"><strong>Zero smells detected!</strong> Crisp, shallow, readable function.</div>';
  }
  document.querySelectorAll('.smell-pre').forEach(btn => {
    btn.addEventListener('click', () => { $('smellInput').value = E.SMELL_PRESETS[btn.dataset.p]; runSmellAnalysis(); });
  });
  $('btnAnalyze').onclick = runSmellAnalysis;

  /* ------------------------------------------------------------------------
     LAB 7: ARCHITECTURE STYLES & MICROSERVICES SCORER
     ------------------------------------------------------------------------ */
  let activeArchId = 'modular';

  function renderArch() {
    $('archTabs').innerHTML = E.ARCH_STYLES.map(a =>
      `<button class="subtab-btn${a.id === activeArchId ? ' active' : ''}" data-arch="${a.id}">${esc(a.name)}</button>`
    ).join('');
    $('archTabs').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { activeArchId = b.dataset.arch; renderArch(); });
    });
    const a = E.ARCH_STYLES.find(x => x.id === activeArchId) || E.ARCH_STYLES[0];
    $('archSelTag').textContent = a.name;
    $('archTitle').textContent = a.name;
    $('archSvg').innerHTML = a.svg;
    $('archBestFor').textContent = a.bestFor;
    $('archPros').innerHTML = a.pros.map(x => `<li>${esc(x)}</li>`).join('');
    $('archCons').innerHTML = a.cons.map(x => `<li>${esc(x)}</li>`).join('');
  }

  function renderMsScorer() {
    const devs = Number($('msDevs').value);
    $('lblDevs').textContent = devs;
    const r = E.scoreMicroservicesReadiness({
      devs,
      boundedContexts: $('msBounded').checked,
      matureCi: $('msCi').checked,
      observability: $('msObs').checked,
      independentScaling: $('msScale').checked,
      sharedDbRisk: $('msSharedDb').checked
    });
    $('msScoreTag').textContent = `Score: ${r.score} / 100`;
    $('msScoreTag').className = 'tag ' + r.tone;
    $('msVerdict').className = 'callout ' + r.tone;
    $('msVerdict').innerHTML = `<strong>${esc(r.verdict)}</strong> — Readiness score <code>${r.score}/100</code>.`;
  }
  ['msDevs', 'msBounded', 'msCi', 'msObs', 'msScale', 'msSharedDb'].forEach(id => $(id).addEventListener('input', renderMsScorer));

  /* ------------------------------------------------------------------------
     LAB 8: ADR GENERATOR & PR REVIEW SIMULATOR
     ------------------------------------------------------------------------ */
  function renderAdr() {
    const md = E.generateAdrMarkdown({
      number: $('adrNum').value,
      status: $('adrStatus').value,
      date: $('adrDate').value,
      title: $('adrTitle').value,
      context: $('adrContext').value,
      options: $('adrOptions').value,
      decision: $('adrDecision').value,
      positive: $('adrPos').value,
      negative: $('adrNeg').value
    });
    $('adrPreview').textContent = md;
  }
  ['adrNum', 'adrStatus', 'adrDate', 'adrTitle', 'adrContext', 'adrOptions', 'adrDecision', 'adrPos', 'adrNeg'].forEach(id => $(id).addEventListener('input', renderAdr));
  $('btnCopyAdr').onclick = () => copyText($('adrPreview').textContent, 'ADR Markdown copied!');

  const prAnswers = {};
  function renderPrs() {
    const answered = Object.keys(prAnswers).length;
    const correct = Object.values(prAnswers).filter(Boolean).length;
    $('prScoreTag').textContent = `${answered} / ${E.PR_REVIEWS.length} reviewed (${correct} right)`;
    $('prScoreTag').className = 'tag ' + (answered === E.PR_REVIEWS.length && correct === answered ? 'ok' : '');

    $('prList').innerHTML = E.PR_REVIEWS.map(pr => {
      const done = pr.id in prAnswers;
      return `<div class="pr-card">
        <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <strong style="font-size:13px;">${esc(pr.title)}</strong>
          <span class="tag">${esc(pr.file)}</span>
        </div>
        <div class="mb-8" style="background:#070a0f;border:1px solid var(--border);border-radius:4px;padding:6px;">
          ${pr.diff.map(d => `<div class="diff-line diff-${d.type}">${d.type === 'add' ? '+' : d.type === 'del' ? '-' : ' '} ${esc(d.text)}</div>`).join('')}
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;">
          ${pr.choices.map(c => {
            let cls = 'pr-choice';
            if (done && c.correct) cls += ' ok';
            return `<button class="${cls}" data-pr="${pr.id}" data-ch="${c.id}">${esc(c.label)}</button>`;
          }).join('')}
        </div>
        ${done ? `<div class="callout ${prAnswers[pr.id] ? 'ok' : 'warn'} mt-8"><strong>Staff Feedback:</strong> ${esc(pr.feedback)}</div>` : ''}
      </div>`;
    }).join('');

    $('prList').querySelectorAll('button.pr-choice').forEach(btn => {
      btn.addEventListener('click', () => {
        const pr = E.PR_REVIEWS.find(p => p.id === btn.dataset.pr);
        const ch = pr.choices.find(c => c.id === btn.dataset.ch);
        prAnswers[pr.id] = !!ch.correct;
        renderPrs();
      });
    });
  }

  /* ------------------------------------------------------------------------
     TUTORIAL MODAL (18 Lessons + localStorage progress)
     ------------------------------------------------------------------------ */
  let tutIdx = 0;
  let tutDone = new Set();
  try { tutDone = new Set(JSON.parse(localStorage.getItem(LS_KEY) || '[]')); } catch (_) { tutDone = new Set(); }

  function saveTutDone() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(Array.from(tutDone))); } catch (_) { /* ignore */ }
  }

  function renderTut() {
    const total = TUT.length || 1;
    const pct = Math.round((tutDone.size / total) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${tutDone.size}/${total} (${pct}%)`;
    $('tutProgress').textContent = `${tutIdx + 1} / ${total}`;

    $('tutSidebar').innerHTML = TUT.map((l, i) =>
      `<button class="tut-nav-item${i === tutIdx ? ' active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">&#10004;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)} &middot; ${esc(l.est)}</span>
      </button>`
    ).join('');
    $('tutSidebar').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { tutIdx = Number(b.dataset.ti); renderTut(); });
    });

    const cur = TUT[tutIdx];
    if (!cur) return;
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8">
        <span class="tag">${esc(cur.level)}</span>
        <span class="tag purple">${esc(cur.est)}</span>
      </div>
      <h3>${esc(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer;">
          <input type="checkbox" id="tutDoneChk" ${tutDone.has(cur.id) ? 'checked' : ''} style="accent-color:#34d399;cursor:pointer;" />
          <strong>Mark lesson complete</strong>
        </label>
        <button id="tutOpenLabBtn" class="btn btn-accent btn-sm">${esc(cur.labLabel || 'Open Live Lab')} &rarr;</button>
      </div>`;
    $('tutContent').scrollTop = 0;
    $('tutDoneChk').onchange = (e) => {
      if (e.target.checked) tutDone.add(cur.id); else tutDone.delete(cur.id);
      saveTutDone(); renderTut();
    };
    $('tutOpenLabBtn').onclick = () => {
      $('tutModal').classList.add('hidden');
      switchView(cur.labView);
    };
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
  }

  function openTut(index) {
    if (typeof index === 'number') tutIdx = index;
    $('tutModal').classList.remove('hidden');
    renderTut();
  }
  $('btnTutorial').onclick = () => openTut();
  $('btnCloseTut').onclick = () => $('tutModal').classList.add('hidden');
  $('btnTutPrev').onclick = () => { if (tutIdx > 0) { tutIdx--; renderTut(); } };
  $('btnTutNext').onclick = () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTut(); } };
  $('btnResetTut').onclick = () => { tutDone.clear(); saveTutDone(); renderTut(); toast('Tutorial progress cleared'); };

  /* ------------------------------------------------------------------------
     REFERENCE MODAL (searchable cheat sheet)
     ------------------------------------------------------------------------ */
  let refCat = 'All';
  function renderRef() {
    const q = ($('refSearch').value || '').trim().toLowerCase();
    const cats = ['All', ...Array.from(new Set(REF.map(r => r.cat)))];
    $('refCats').innerHTML = cats.map(c =>
      `<button class="btn btn-seg btn-xs${c === refCat ? ' active' : ''}" data-rc="${esc(c)}">${esc(c)}</button>`
    ).join('');
    $('refCats').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { refCat = b.dataset.rc; renderRef(); });
    });

    const filtered = REF.filter(r =>
      (refCat === 'All' || r.cat === refCat) &&
      (!q || (r.title + ' ' + r.code + ' ' + r.notes + ' ' + r.cat).toLowerCase().includes(q))
    );
    $('refBody').innerHTML = filtered.length
      ? filtered.map(r => `<div class="card"><div class="card-head"><span>${esc(r.title)}</span><span class="tag">${esc(r.cat)}</span></div><div class="card-body"><pre class="code-block" style="margin-top:0;">${esc(r.code)}</pre><p class="small muted" style="margin:6px 0 0;">${esc(r.notes)}</p></div></div>`).join('')
      : '<div class="callout warn">No matching reference items. Try clearing your filter.</div>';
  }
  function openRef() {
    $('refModal').classList.remove('hidden');
    renderRef();
    setTimeout(() => $('refSearch').focus({ preventScroll: true }), 10);
  }
  $('btnRef').onclick = openRef;
  $('btnCloseRef').onclick = () => $('refModal').classList.add('hidden');
  $('refSearch').addEventListener('input', renderRef);

  /* ------------------------------------------------------------------------
     COMMAND PALETTE (Ctrl+K)
     ------------------------------------------------------------------------ */
  const LAB_ITEMS = [
    { cat: 'Lab 1', label: 'Design Patterns Explorer (10 GoF + Live Demos)', action: () => switchView('patterns') },
    { cat: 'Lab 2', label: 'SOLID Principles & DI Container Tracer', action: () => switchView('solid') },
    { cat: 'Lab 3', label: 'Test Pyramid & Mutation Testing Lab', action: () => switchView('pyramid') },
    { cat: 'Lab 4', label: 'Property-Based Testing & Fuzzing Playground', action: () => switchView('property') },
    { cat: 'Lab 5', label: 'TDD Red–Green–Refactor Kata Simulator', action: () => switchView('tdd') },
    { cat: 'Lab 6', label: 'Code Smells & Cyclomatic Complexity Analyzer', action: () => switchView('smells') },
    { cat: 'Lab 7', label: 'Architecture Styles & Microservices Scorer', action: () => switchView('arch') },
    { cat: 'Lab 8', label: 'ADR Markdown Generator & PR Review Studio', action: () => switchView('adr') }
  ];

  function renderPalette() {
    const q = ($('palInput').value || '').trim().toLowerCase();
    const items = [
      ...LAB_ITEMS,
      ...TUT.map((l, i) => ({ cat: 'Tutorial', label: l.title, action: () => openTut(i) })),
      ...REF.map(r => ({ cat: 'Ref: ' + r.cat, label: r.title, action: () => { $('refSearch').value = r.title; openRef(); } }))
    ].filter(x => !q || (x.label + ' ' + x.cat).toLowerCase().includes(q)).slice(0, 28);

    $('palList').innerHTML = items.map((x, idx) =>
      `<button class="pal-item${idx === 0 ? ' active' : ''}" data-pi="${idx}"><span>${esc(x.label)}</span><span class="pal-cat">${esc(x.cat)}</span></button>`
    ).join('');
    $('palList').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        $('palModal').classList.add('hidden');
        items[Number(b.dataset.pi)].action();
      });
    });
  }
  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    renderPalette();
    setTimeout(() => $('palInput').focus({ preventScroll: true }), 10);
  }
  $('btnPalette').onclick = openPalette;
  $('palInput').addEventListener('input', renderPalette);

  // Close modals on backdrop click
  ['tutModal', 'refModal', 'palModal'].forEach(id => {
    $(id).addEventListener('click', (e) => { if (e.target === $(id)) $(id).classList.add('hidden'); });
  });

  // Global keyboard shortcuts (1-8, Ctrl+K, ?, Esc)
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === 'Escape') {
      ['tutModal', 'refModal', 'palModal'].forEach(id => $(id).classList.add('hidden'));
      return;
    }
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (e.key === '?') { e.preventDefault(); openRef(); return; }
    if (e.key >= '1' && e.key <= '8') switchView(VIEWS[Number(e.key) - 1]);
  });

  /* ------------------------------------------------------------------------
     INITIALIZE ALL LABS
     ------------------------------------------------------------------------ */
  renderPatternView();
  renderSolid();
  renderDiTracer();
  renderPyramid();
  resetMutTests(false);
  renderPbtTarget();
  renderTdd();
  $('smellInput').value = E.SMELL_PRESETS.spaghetti;
  runSmellAnalysis();
  renderArch();
  renderMsScorer();
  renderAdr();
  renderPrs();
})();
