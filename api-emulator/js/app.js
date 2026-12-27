/* ============================================================================
   API & Backend Studio — Main UI Controller (Zero-Dependency Vanilla JS)
   Wires all 8 interactive labs, Tutorial (18), Reference (?), and Ctrl+K Jump.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.APIEngines;
  const TUTORIALS = window.API_TUTORIAL || [];
  const REFERENCE = window.API_REFERENCE || [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg, type) {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  /* --------------------------------------------------------------------------
     NAVIGATION & SHORTCUTS
     -------------------------------------------------------------------------- */
  const VIEW_ORDER = ['protocols', 'schema', 'pagination', 'idempotency', 'webhooks', 'status', 'ratelimit', 'versioning'];
  const VIEW_LABELS = {
    protocols: 'Protocol Comparator',
    schema: 'OpenAPI & JSON Schema Validator',
    pagination: 'Pagination Lab (Offset vs Cursor)',
    idempotency: 'Idempotency & Safe Retries',
    webhooks: 'Webhooks, HMAC & Retries',
    status: 'RFC 9457 & Status Codes',
    ratelimit: 'Rate-Limit Headers & Backoff',
    versioning: 'Versioning & Breaking Changes'
  };

  function switchView(viewId) {
    if (!VIEW_ORDER.includes(viewId)) return;
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === viewId));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + viewId));
    const stage = document.querySelector('.stage');
    if (stage) stage.scrollTop = 0;
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

  /* --------------------------------------------------------------------------
     LAB 1: PROTOCOL COMPARATOR
     -------------------------------------------------------------------------- */
  let protoScenario = 'full';
  let protoSelected = 'rest';

  function renderProtocols() {
    const { results } = E.compareProtocols(protoScenario);
    const maxTotal = Math.max(...results.map((r) => r.payloadBytes + r.headerBytes), 1);

    $('protoCards').innerHTML = results.map((r) => {
      const sevCls = r.fetchSeverity === 'ok' ? 'ok' : (r.fetchSeverity === 'warn' ? 'warn' : 'err');
      return `<div class="proto-card ${r.id === protoSelected ? 'active' : ''}" data-pid="${esc(r.id)}">
        <div class="proto-card-head">
          <span>${esc(r.name)}</span>
          <span class="tag ${sevCls}">${r.usefulRatio}% useful</span>
        </div>
        <div class="proto-metrics">
          <div class="proto-metric"><span>Body</span><strong>${r.payloadBytes} B</strong></div>
          <div class="proto-metric"><span>Headers</span><strong>${r.headerBytes} B</strong></div>
          <div class="proto-metric"><span>RTTs</span><strong>${r.roundTrips}</strong></div>
        </div>
        <div class="small muted">${esc(r.fetchProfile)}</div>
      </div>`;
    }).join('');

    $('protoCards').querySelectorAll('.proto-card').forEach((card) => {
      card.addEventListener('click', () => {
        protoSelected = card.dataset.pid;
        renderProtocols();
      });
    });

    const cur = results.find((r) => r.id === protoSelected) || results[0];
    $('protoSelTag').textContent = cur.name;
    $('protoBytesTag').textContent = `${cur.payloadBytes} B body + ${cur.headerBytes} B hdr (${cur.roundTrips} RTT)`;
    $('protoReqOut').textContent = cur.request;
    $('protoHdrOut').textContent = cur.headers;
    $('protoRespOut').textContent = cur.response;
    $('protoTradeoff').innerHTML = `<strong>${esc(cur.transport)} &bull; ${esc(cur.direction)}</strong><br/>Caching: <code>${esc(cur.caching)}</code> &bull; Browser Native: <code>${esc(cur.browserNative)}</code><br/>${esc(cur.notes)}`;

    $('protoBars').innerHTML = results.map((r) => {
      const total = r.payloadBytes + r.headerBytes;
      const pct = Math.max(4, Math.round((total / maxTotal) * 100));
      const fillCls = r.id === 'grpc' ? 'ok' : (r.id === 'rest' ? 'err' : '');
      return `<div class="bar-row">
        <div class="bar-label" title="${esc(r.name)}">${esc(r.name.split(' ')[0])}</div>
        <div class="bar-track"><div class="bar-fill ${fillCls}" style="width:${pct}%"></div></div>
        <div class="bar-val">${total} B (${r.payloadBytes}B)</div>
      </div>`;
    }).join('');
  }

  $('protoScenarioBtns').querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      protoScenario = btn.dataset.sc;
      $('protoScenarioBtns').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
      renderProtocols();
    });
  });
  $('btnProtoSim').addEventListener('click', () => {
    renderProtocols();
    toast(`Simulated ${protoSelected.toUpperCase()} (${protoScenario})`, 'ok');
  });

  /* --------------------------------------------------------------------------
     LAB 2: OPENAPI / JSON SCHEMA VALIDATOR
     -------------------------------------------------------------------------- */
  function loadSchemaPreset(key) {
    const p = E.SCHEMA_PRESETS[key];
    if (!p) return;
    $('schemaInput').value = JSON.stringify(p.schema, null, 2);
    $('payloadInput').value = JSON.stringify(p.payload, null, 2);
    runSchemaValidation();
  }

  function runSchemaValidation() {
    let schema;
    let payload;
    try {
      schema = JSON.parse($('schemaInput').value);
    } catch (err) {
      $('schemaStatusTag').textContent = 'SCHEMA SYNTAX ERROR';
      $('schemaStatusTag').className = 'tag err';
      $('schemaResult').innerHTML = `<div class="callout err"><strong>Invalid Schema JSON:</strong> ${esc(err.message)}</div>`;
      return;
    }
    try {
      payload = JSON.parse($('payloadInput').value);
    } catch (err) {
      $('schemaStatusTag').textContent = 'PAYLOAD SYNTAX ERROR';
      $('schemaStatusTag').className = 'tag err';
      $('schemaResult').innerHTML = `<div class="callout err"><strong>Invalid Payload JSON:</strong> ${esc(err.message)}</div>`;
      return;
    }

    const res = E.validateJsonSchema(schema, payload, '$');
    if (res.valid) {
      $('schemaStatusTag').textContent = `VALID (${res.checks} checks)`;
      $('schemaStatusTag').className = 'tag ok';
      $('schemaResult').innerHTML = `<div class="callout ok"><strong>200 OK — Schema Validation Passed.</strong> Evaluated ${res.checks} constraint check(s) with 0 violations.</div>`;
    } else {
      $('schemaStatusTag').textContent = `${res.errors.length} ERROR(S)`;
      $('schemaStatusTag').className = 'tag err';
      $('schemaResult').innerHTML = res.errors.map((e) => `
        <div class="err-row">
          <span class="err-path">${esc(e.path)}</span>
          <span class="tag err">${esc(e.keyword)}</span>
          <span>${esc(e.message)}</span>
        </div>`).join('');
    }
  }

  document.querySelectorAll('.schema-pre').forEach((b) => {
    b.addEventListener('click', () => loadSchemaPreset(b.dataset.pre));
  });
  $('btnValidateSchema').addEventListener('click', runSchemaValidation);
  $('schemaInput').addEventListener('input', runSchemaValidation);
  $('payloadInput').addEventListener('input', runSchemaValidation);

  /* --------------------------------------------------------------------------
     LAB 3: PAGINATION LAB (OFFSET VS CURSOR / KEYSET)
     -------------------------------------------------------------------------- */
  let pgRows = E.createPaginationDataset(25);
  let pgBaselineIds = pgRows.map((r) => r.id);
  let pgLimit = 5;
  let offPageNum = 1;
  let offSeenPages = [];
  let curCursor = null;
  let curPageNum = 1;
  let curSeenPages = [];
  let pgInserts = 0;

  function renderPaginationTable(items, dupSet) {
    if (!items.length) return '<div class="muted small">No more rows.</div>';
    return `<table class="mono-table">
      <thead><tr><th>ID</th><th>Customer</th><th class="num">Amount</th><th>Status</th></tr></thead>
      <tbody>${items.map((r) => {
        const cls = dupSet && dupSet.has(r.id) ? 'pg-row-dup' : (r.isNew ? 'pg-row-new' : '');
        const badge = dupSet && dupSet.has(r.id) ? ' <span class="tag err">DUP</span>' : (r.isNew ? ' <span class="tag ok">NEW</span>' : '');
        return `<tr class="${cls}"><td>#${r.id}${badge}</td><td>${esc(r.customer)}</td><td class="num">$${(r.amountCents / 100).toFixed(2)}</td><td>${esc(r.status)}</td></tr>`;
      }).join('')}</tbody>
    </table>`;
  }

  function resetPagination() {
    pgRows = E.createPaginationDataset(25);
    pgBaselineIds = pgRows.map((r) => r.id);
    pgInserts = 0;
    pgLimit = Number($('pgLimit').value) || 5;
    offPageNum = 1;
    offSeenPages = [];
    curCursor = null;
    curPageNum = 1;
    curSeenPages = [];
    loadOffsetPage(1, true);
    loadCursorPage(null, 1, true);
    renderPaginationCost();
  }

  function loadOffsetPage(page, record) {
    const res = E.getOffsetPage(pgRows, page, pgLimit);
    offPageNum = res.page;
    if (record) offSeenPages.push(res.items);
    const drift = E.analyzePaginationDrift(offSeenPages, pgBaselineIds);
    const dupSet = new Set(drift.duplicates);
    $('offPageTag').textContent = `Page ${res.page} (OFFSET ${res.offset})`;
    $('offTable').innerHTML = renderPaginationTable(res.items, dupSet);
    $('offSql').textContent = res.sql;
    $('btnOffPrev').disabled = res.page <= 1;
    $('btnOffNext').disabled = !res.hasMore;
    if (drift.duplicates.length || drift.skipped.length) {
      $('offDriftBanner').innerHTML = `<div class="callout err small"><strong>DRIFT DETECTED!</strong> Duplicate ID(s): <code>${drift.duplicates.map((x) => '#' + x).join(', ') || 'none'}</code> &bull; Skipped ID(s): <code>${drift.skipped.map((x) => '#' + x).join(', ') || 'none'}</code></div>`;
    } else {
      $('offDriftBanner').innerHTML = `<div class="callout small">Browse Page 1, click <strong>+ Insert New Row at Top</strong>, then click <strong>Next Page</strong> to see Offset duplicate row #${res.items[res.items.length - 1]?.id || ''}!</div>`;
    }
    updatePgKpis(drift);
  }

  function loadCursorPage(cursor, pageNum, record) {
    const res = E.getCursorPage(pgRows, cursor, pgLimit);
    curPageNum = pageNum;
    if (record) curSeenPages.push(res.items);
    const drift = E.analyzePaginationDrift(curSeenPages, pgBaselineIds);
    $('curPageTag').textContent = `Page ${curPageNum}`;
    $('curTable').innerHTML = renderPaginationTable(res.items, new Set(drift.duplicates));
    $('curSql').textContent = res.sql + (res.nextCursor ? `\n-- next_cursor: ${res.nextCursor.slice(0, 26)}…` : '\n-- next_cursor: null (end)');
    $('btnCurNext').disabled = !res.hasMore;
    $('btnCurNext').dataset.next = res.nextCursor || '';
    if (drift.duplicates.length === 0 && drift.skipped.length === 0 && pgInserts > 0) {
      $('curDriftBanner').innerHTML = `<div class="callout ok small"><strong>STABLE!</strong> ${pgInserts} row(s) inserted at top, yet Cursor recorded <strong>0 duplicates &amp; 0 skipped rows</strong>.</div>`;
    } else {
      $('curDriftBanner').innerHTML = `<div class="callout ok small">Cursor anchors on <code>id &lt; last_seen_id</code> — immune to inserts above the cursor.</div>`;
    }
    updatePgKpis(null, drift);
  }

  function updatePgKpis(offDrift, curDrift) {
    const od = offDrift || E.analyzePaginationDrift(offSeenPages, pgBaselineIds);
    const cd = curDrift || E.analyzePaginationDrift(curSeenPages, pgBaselineIds);
    $('pgKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Total Rows</span><span class="kpi-value">${pgRows.length}</span><span class="kpi-sub">${pgInserts} inserted mid-browse</span></div>
      <div class="kpi-card"><span class="kpi-label">Offset Duplicates</span><span class="kpi-value ${od.duplicates.length ? 'err' : 'ok'}">${od.duplicates.length}</span><span class="kpi-sub">${od.uniqueCount} unique seen</span></div>
      <div class="kpi-card"><span class="kpi-label">Cursor Duplicates</span><span class="kpi-value ${cd.duplicates.length ? 'err' : 'ok'}">${cd.duplicates.length}</span><span class="kpi-sub">${cd.uniqueCount} unique seen</span></div>
      <div class="kpi-card"><span class="kpi-label">Cursor Skipped</span><span class="kpi-value ${cd.skipped.length ? 'err' : 'ok'}">${cd.skipped.length}</span><span class="kpi-sub">Original rows preserved</span></div>`;
  }

  function renderPaginationCost() {
    const est = E.estimatePaginationSqlCost($('pgOffDepth').value, $('pgCostLimit').value);
    const offPct = 100;
    const curPct = Math.max(2, Math.round((est.cursor.rowsRead / est.offset.rowsRead) * 100));
    $('pgCostOut').innerHTML = `
      <div class="bar-row"><div class="bar-label">OFFSET ${Number($('pgOffDepth').value).toLocaleString()}</div><div class="bar-track"><div class="bar-fill err" style="width:${offPct}%"></div></div><div class="bar-val">${est.offset.rowsRead.toLocaleString()} rows</div></div>
      <div class="bar-row"><div class="bar-label">WHERE id &lt; cursor</div><div class="bar-track"><div class="bar-fill ok" style="width:${curPct}%"></div></div><div class="bar-val">${est.cursor.rowsRead.toLocaleString()} rows</div></div>
      <div class="small muted mt-8">Offset scans <strong>${est.offset.rowsRead.toLocaleString()} rows</strong> (~${est.offset.heapPages.toLocaleString()} pages, ~${est.offset.estMs} ms, <code>${est.offset.complexity}</code>) vs Cursor B+ Tree seek <strong>${est.cursor.rowsRead} rows</strong> (~${est.cursor.heapPages} pages, ~${est.cursor.estMs} ms, <code>${est.cursor.complexity}</code>) — <strong>${est.speedup.toLocaleString()}× less work!</strong></div>`;
  }

  $('pgLimit').addEventListener('change', resetPagination);
  $('btnPgReset').addEventListener('click', resetPagination);
  $('btnPgInsert').addEventListener('click', () => {
    const r = E.insertTopRow(pgRows);
    pgInserts += 1;
    updatePgKpis();
    toast(`Inserted #${r.id} at the top! Now click Next Page on both sides.`, 'warn');
  });
  $('btnOffNext').addEventListener('click', () => loadOffsetPage(offPageNum + 1, true));
  $('btnOffPrev').addEventListener('click', () => loadOffsetPage(Math.max(1, offPageNum - 1), false));
  $('btnCurNext').addEventListener('click', () => {
    const next = $('btnCurNext').dataset.next;
    if (next) { curCursor = next; loadCursorPage(next, curPageNum + 1, true); }
  });
  $('btnCurReset').addEventListener('click', () => { curCursor = null; curSeenPages = []; loadCursorPage(null, 1, true); });
  $('btnPgCost').addEventListener('click', renderPaginationCost);

  /* --------------------------------------------------------------------------
     LAB 4: IDEMPOTENCY KEY & SAFE RETRIES
     -------------------------------------------------------------------------- */
  let idemServer = E.createIdempotencyServer();
  let idemLogs = [];

  function genUuidKey() {
    const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
    return `idem_${hex()}${hex()}-${hex()}-4${hex().slice(1)}`;
  }

  function readIdemPayload() {
    return {
      amount: Math.max(50, Number($('idemAmount').value) || 4900),
      currency: $('idemCurrency').value || 'USD',
      customer: ($('idemCustomer').value || 'cus_4410').trim()
    };
  }

  function renderIdemState(lastRes) {
    const totalCents = idemServer.ledger.reduce((s, c) => s + c.amount, 0);
    const ledgerCount = idemServer.ledger.length;
    $('idemStoreTag').textContent = `${idemServer.store.size} key(s) stored`;
    $('idemLedgerTag').textContent = `${ledgerCount} charge(s) ($${(totalCents / 100).toFixed(2)})`;
    $('idemLedgerTag').className = ledgerCount > 1 && idemServer.ledger.some((c) => !c.key) ? 'tag err' : 'tag ok';

    $('idemLedger').innerHTML = ledgerCount ? `<table class="mono-table">
      <thead><tr><th>Charge</th><th class="num">Amount</th><th>Key</th></tr></thead>
      <tbody>${idemServer.ledger.map((c) => `<tr><td>${esc(c.chargeId)}</td><td class="num">${(c.amount / 100).toFixed(2)} ${esc(c.currency)}</td><td>${c.key ? `<code>${esc(c.key.slice(0, 14))}…</code>` : '<span class="tag err">NO KEY</span>'}</td></tr>`).join('')}</tbody>
    </table>` : '<div class="muted small">No charges yet.</div>';

    const entries = Array.from(idemServer.store.values());
    $('idemStoreTable').innerHTML = entries.length ? `<table class="mono-table">
      <thead><tr><th>Idempotency-Key</th><th>Body SHA-256</th><th>Charge</th><th class="num">Replays</th></tr></thead>
      <tbody>${entries.map((e) => `<tr><td><code>${esc(e.key.slice(0, 16))}…</code></td><td>${esc(e.payloadHash.slice(0, 12))}…</td><td>${esc(e.body.id)}</td><td class="num">${e.replays}</td></tr>`).join('')}</tbody>
    </table>` : '<div class="muted small">Store is empty. Send a request with an Idempotency-Key.</div>';

    $('idemLog').innerHTML = idemLogs.length ? idemLogs.map((l) => `<div class="log-entry ${l.cls}">${esc(l.text)}</div>`).join('') : '<div class="muted small">No requests sent yet.</div>';

    if (lastRes) {
      const cls = lastRes.outcome === 'replayed' || lastRes.outcome === 'created' ? 'ok'
        : (lastRes.outcome.startsWith('dropped') ? 'warn' : 'err');
      $('idemLastResp').innerHTML = `<div class="callout ${cls}"><strong>${esc(lastRes.status ? 'HTTP ' + lastRes.status : 'NETWORK DROPPED')}</strong> — ${esc(lastRes.note)}</div>
        ${lastRes.response && lastRes.response.body ? `<pre class="code-block mb-0">${esc(JSON.stringify(lastRes.response.headers, null, 2))}\n\n${esc(JSON.stringify(lastRes.response.body, null, 2))}</pre>` : ''}`;
    }
  }

  function runIdem(opts) {
    const res = E.sendIdempotentPayment(idemServer, {
      key: opts.noKey ? '' : $('idemKeyInput').value,
      payload: opts.payload || readIdemPayload(),
      dropResponse: Boolean(opts.dropResponse),
      conflictStatus: Number($('idemConflictCode').value)
    });
    const cls = res.outcome === 'replayed' || res.outcome === 'created' ? 'ok' : (res.networkError ? 'warn' : 'err');
    idemLogs.unshift({ cls, text: `[${new Date().toLocaleTimeString()}] ${res.note}` });
    renderIdemState(res);
  }

  $('btnIdemNewKey').addEventListener('click', () => { $('idemKeyInput').value = genUuidKey(); toast('Generated fresh Idempotency-Key.'); });
  $('btnIdemReset').addEventListener('click', () => { idemServer = E.createIdempotencyServer(); idemLogs = []; $('idemLastResp').innerHTML = ''; renderIdemState(); toast('Reset server store & ledger.'); });
  $('btnIdemClearLog').addEventListener('click', () => { idemLogs = []; renderIdemState(); });
  $('btnIdemSendOk').addEventListener('click', () => runIdem({}));
  $('btnIdemSendDrop').addEventListener('click', () => runIdem({ dropResponse: true }));
  $('btnIdemNoKey').addEventListener('click', () => runIdem({ noKey: true }));
  $('btnIdemTamper').addEventListener('click', () => {
    const p = readIdemPayload();
    p.amount += 1000;
    runIdem({ payload: p });
  });

  /* --------------------------------------------------------------------------
     LAB 5: WEBHOOKS, HMAC-SHA256 & RETRIES
     -------------------------------------------------------------------------- */
  function initWebhook() {
    $('whTimestamp').value = String(Math.floor(Date.now() / 1000));
    $('whBody').value = JSON.stringify({
      id: 'evt_19ac4f',
      type: 'payment_intent.succeeded',
      created: Math.floor(Date.now() / 1000),
      data: { order_id: 'ord_94812', amount_cents: 4900, currency: 'USD' }
    }, null, 2);
    doSignWebhook();
    renderWebhookTimeline();
  }

  function doSignWebhook() {
    const secret = $('whSecret').value;
    const raw = $('whBody').value;
    const ts = Number($('whTimestamp').value) || Math.floor(Date.now() / 1000);
    const sig = E.signWebhook(secret, raw, ts);
    $('whSigHeader').value = sig.header;
    doVerifyWebhook(ts);
  }

  function doVerifyWebhook(refNowSec) {
    const secret = $('whSecret').value;
    const raw = $('whBody').value;
    const header = $('whSigHeader').value;
    const toleranceSec = Number($('whTolerance').value) || 300;
    const nowSec = typeof refNowSec === 'number' ? refNowSec : Math.floor(Date.now() / 1000);
    const res = E.verifyWebhook(secret, raw, header, { nowSec, toleranceSec });

    $('whVerifyTag').textContent = res.valid ? 'VERIFIED' : res.reason.toUpperCase();
    $('whVerifyTag').className = res.valid ? 'tag ok' : 'tag err';
    $('whVerifyResult').innerHTML = `<div class="callout ${res.valid ? 'ok' : 'err'}">
      <strong>${res.valid ? 'Signature Valid' : 'Rejected!'}</strong> ${esc(res.message)}
      ${res.expected ? `<div class="mono-sm mt-8 muted">Expected: ${esc(res.expected.slice(0, 32))}…<br/>Provided: ${esc((res.provided || '').slice(0, 32))}…</div>` : ''}
    </div>`;
  }

  function renderWebhookTimeline() {
    const mode = $('whReceiverMode').value;
    const sim = E.simulateWebhookDelivery(mode);
    const badgeMap = { delivered: 'ok', dlq: 'err', stopped: 'warn' };
    $('whTimeline').innerHTML = `
      <div class="row-gap mb-12">
        <span class="tag ${badgeMap[sim.finalState] || ''}">Final: ${sim.finalState.toUpperCase()}</span>
        <span class="small muted">${sim.totalAttempts} attempt(s) &bull; total elapsed ${sim.totalElapsedSec}s</span>
      </div>
      <div class="timeline">
        ${sim.steps.map((s) => `
          <div class="tl-item ${s.outcome === 'delivered' ? 'ok' : (s.outcome === 'dlq' ? 'err' : 'warn')}">
            <div class="tl-title">Attempt #${s.attempt} (+${s.delayLabel}, t=${s.cumulativeSec}s) &rarr; ${esc(s.label)}</div>
            <div class="tl-desc">${s.outcome === 'delivered' ? 'Acknowledged! Stop retrying.' : s.outcome === 'stopped' ? '410 Gone — endpoint disabled, stop immediately.' : s.outcome === 'dlq' ? 'Max retries exhausted → moved to Dead Letter Queue (DLQ) + alert on-call!' : 'Scheduled next exponential backoff retry.'}</div>
          </div>`).join('')}
      </div>`;
  }

  $('btnWhSign').addEventListener('click', doSignWebhook);
  $('btnWhVerify').addEventListener('click', () => doVerifyWebhook());
  $('btnWhTamper').addEventListener('click', () => {
    $('whBody').value = $('whBody').value.replace(/4900/, '14900');
    doVerifyWebhook();
    toast('Tampered payload amount without re-signing!', 'warn');
  });
  $('btnWhReplay').addEventListener('click', () => {
    const oldTs = Math.floor(Date.now() / 1000) - 600;
    $('whTimestamp').value = String(oldTs);
    const sig = E.signWebhook($('whSecret').value, $('whBody').value, oldTs);
    $('whSigHeader').value = sig.header;
    doVerifyWebhook(Math.floor(Date.now() / 1000));
    toast('Simulated replayed webhook from 10 minutes ago.', 'warn');
  });
  $('btnWhSimRetry').addEventListener('click', renderWebhookTimeline);
  $('whReceiverMode').addEventListener('change', renderWebhookTimeline);

  /* --------------------------------------------------------------------------
     LAB 6: RFC 9457 PROBLEM DETAILS & STATUS CODES
     -------------------------------------------------------------------------- */
  let stFilter = 'all';
  let stSelected = 422;

  function renderStatusCatalog() {
    const list = E.HTTP_STATUS_CATALOG.filter((s) => stFilter === 'all' || s.cls === stFilter);
    $('statusGrid').innerHTML = list.map((s) => {
      const c = 'c' + s.cls[0];
      return `<button class="status-pill ${c} ${s.code === stSelected ? 'active' : ''}" data-code="${s.code}">
        <strong>${s.code}</strong><span>${esc(s.reason)}</span>
      </button>`;
    }).join('');
    $('statusGrid').querySelectorAll('.status-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        stSelected = Number(btn.dataset.code);
        renderStatusCatalog();
      });
    });
    const cur = E.HTTP_STATUS_CATALOG.find((s) => s.code === stSelected) || E.HTTP_STATUS_CATALOG[0];
    $('stSelTag').textContent = `${cur.code} ${cur.reason}`;
    $('statusDetail').innerHTML = `<strong>${cur.code} ${esc(cur.reason)}</strong> <span class="tag">${esc(cur.rfc)}</span>
      <span class="tag ${cur.retryable ? 'warn' : 'muted'}">${cur.retryable ? 'Retryable' : 'Do Not Blindly Retry'}</span>
      <span class="tag ${cur.cacheable ? 'ok' : 'muted'}">${cur.cacheable ? 'Cacheable' : 'Uncacheable'}</span>
      <div class="mt-8">${esc(cur.when)}</div>`;
  }

  $('stFilterBtns').querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      stFilter = btn.dataset.cls;
      $('stFilterBtns').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
      renderStatusCatalog();
    });
  });

  function renderProblemDetails() {
    let ext = {};
    let parseErr = null;
    try {
      ext = $('pdExt').value.trim() ? JSON.parse($('pdExt').value) : {};
    } catch (e) {
      parseErr = e.message;
    }
    const built = E.buildProblemDetails({
      status: Number($('pdStatus').value),
      type: $('pdType').value,
      title: $('pdTitle').value,
      detail: $('pdDetail').value,
      instance: $('pdInstance').value,
      retryAfter: $('pdRetryAfter').value.trim(),
      extensions: parseErr ? {} : ext
    });
    const hdrLines = [`HTTP/1.1 ${built.body.status} ${(E.HTTP_STATUS_CATALOG.find((s) => s.code === built.body.status)?.reason || 'Error')}`]
      .concat(Object.entries(built.headers).map(([k, v]) => `${k}: ${v}`));
    $('pdOutput').textContent = hdrLines.join('\n') + '\n\n' + JSON.stringify(built.body, null, 2);

    const issues = built.validation.issues.slice();
    if (parseErr) issues.unshift({ sev: 'err', msg: `Invalid extension JSON: ${parseErr}` });
    const isOk = !issues.some((i) => i.sev === 'err');
    $('pdValidTag').textContent = isOk ? 'RFC 9457 VALID' : 'ISSUES FOUND';
    $('pdValidTag').className = isOk ? 'tag ok' : 'tag err';
    $('pdAudit').innerHTML = issues.length
      ? issues.map((i) => `<div class="callout ${i.sev === 'err' ? 'err' : 'warn'} small mb-8">${esc(i.msg)}</div>`).join('')
      : '<div class="callout ok small"><strong>Compliant with RFC 9457!</strong> Uses <code>application/problem+json</code>, valid <code>type</code>, matching <code>status</code>, and clean extension members.</div>';
  }

  ['pdStatus', 'pdRetryAfter', 'pdType', 'pdTitle', 'pdDetail', 'pdInstance', 'pdExt'].forEach((id) => {
    $(id).addEventListener('input', renderProblemDetails);
  });
  document.querySelectorAll('.pd-pre').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.pd;
      if (k === 'validation') {
        $('pdStatus').value = 422; $('pdRetryAfter').value = '';
        $('pdType').value = 'urn:problem:validation-failed'; $('pdTitle').value = 'Request validation failed';
        $('pdDetail').value = 'Field $.user.email failed regex validation.'; $('pdInstance').value = '/requests/req_8f91c';
        $('pdExt').value = JSON.stringify({ errors: [{ path: '$.user.email', reason: 'pattern' }], trace_id: '4bf92f3577b34da6' }, null, 2);
      } else if (k === 'ratelimit') {
        $('pdStatus').value = 429; $('pdRetryAfter').value = '14';
        $('pdType').value = 'urn:problem:rate-limit-exceeded'; $('pdTitle').value = 'Too many requests';
        $('pdDetail').value = 'Quota of 100 requests per 60s exhausted. Retry after 14s.'; $('pdInstance').value = '/clients/api_key_99a';
        $('pdExt').value = JSON.stringify({ limit: 100, window_seconds: 60 }, null, 2);
      } else {
        $('pdStatus').value = 403; $('pdRetryAfter').value = '';
        $('pdType').value = '/problems/out-of-credit'; $('pdTitle').value = 'You do not have enough credit.';
        $('pdDetail').value = 'Your current balance is 30, but that costs 50.'; $('pdInstance').value = '/account/12345/msgs/abc';
        $('pdExt').value = JSON.stringify({ balance: 30, accounts: ['/account/12345', '/account/67890'] }, null, 2);
      }
      renderProblemDetails();
    });
  });

  /* --------------------------------------------------------------------------
     LAB 7: RATE-LIMIT HEADERS & BACKOFF
     -------------------------------------------------------------------------- */
  let rl = E.createRateLimiter({ algorithm: 'token_bucket', limit: 10, windowSec: 60 });
  let rlLogs = [];
  let rlLast = null;
  let rlTimer = null;

  function resetRl() {
    rl = E.createRateLimiter({
      algorithm: $('rlAlgo').value,
      limit: Number($('rlLimit').value) || 10,
      windowSec: Number($('rlWindow').value) || 60
    });
    rlLogs = [];
    rlLast = null;
    renderRl();
  }

  function renderRl() {
    const remaining = rl.algorithm === 'token_bucket' ? Math.floor(rl.tokens)
      : rl.algorithm === 'fixed_window' ? Math.max(0, rl.limit - rl.count)
      : Math.max(0, rl.limit - rl.timestamps.length);
    const pct = Math.round((remaining / rl.limit) * 100);
    $('rlClockTag').textContent = `t = ${rl.nowSec}s`;
    $('rlMeter').style.width = pct + '%';
    $('rlMeter').className = 'meter-fill ' + (pct === 0 ? 'err' : (pct <= 30 ? 'warn' : ''));
    $('rlKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Remaining</span><span class="kpi-value ${remaining === 0 ? 'err' : 'ok'}">${remaining} / ${rl.limit}</span><span class="kpi-sub">${esc(rl.algorithm.replace('_', ' '))}</span></div>
      <div class="kpi-card"><span class="kpi-label">Allowed (200)</span><span class="kpi-value ok">${rl.totalAllowed}</span><span class="kpi-sub">Total accepted</span></div>
      <div class="kpi-card"><span class="kpi-label">Blocked (429)</span><span class="kpi-value ${rl.totalBlocked ? 'err' : ''}">${rl.totalBlocked}</span><span class="kpi-sub">Throttled</span></div>
      <div class="kpi-card"><span class="kpi-label">Window</span><span class="kpi-value accent">${rl.windowSec}s</span><span class="kpi-sub">Clock t=${rl.nowSec}s</span></div>`;

    if (rlLast) {
      $('rlLastTag').textContent = rlLast.allowed ? '200 OK' : `429 Retry-After: ${rlLast.retryAfter}s`;
      $('rlLastTag').className = rlLast.allowed ? 'tag ok' : 'tag err';
      $('rlHeadersOut').textContent = [`HTTP/1.1 ${rlLast.status} ${rlLast.allowed ? 'OK' : 'Too Many Requests'}`]
        .concat(Object.entries(rlLast.headers).map(([k, v]) => `${k}: ${v}`)).join('\n');
    } else {
      $('rlLastTag').textContent = 'Ready';
      $('rlLastTag').className = 'tag';
      $('rlHeadersOut').textContent = 'Click "Send 1" or "Burst ×15" to inspect RateLimit-* and Retry-After headers.';
    }
    $('rlLog').innerHTML = rlLogs.slice(0, 14).map((l) => `<div class="log-entry ${l.allowed ? 'ok' : 'err'}">t=${l.atSec}s → ${l.status} (rem=${l.remaining}${l.retryAfter ? `, Retry-After=${l.retryAfter}s` : ''})</div>`).join('');
  }

  function burstRl(n) {
    for (let i = 0; i < n; i++) {
      rlLast = E.hitRateLimiter(rl);
      rlLogs.unshift(rlLast);
    }
    renderRl();
    if (!rlLast.allowed) toast(`429 Too Many Requests! Retry-After: ${rlLast.retryAfter}s`, 'err');
  }

  function renderBackoffTable() {
    const rows = E.computeBackoffSchedule($('boBase').value, $('boCap').value, 6);
    $('boTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>Attempt</th><th class="num">Exp Backoff</th><th>Equal Jitter</th><th>Full Jitter</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td>#${r.attempt}</td><td class="num">${r.deterministicSec}s</td><td>${esc(r.equalJitterRange)}</td><td>${esc(r.fullJitterRange)}</td></tr>`).join('')}</tbody>
    </table>`;
  }

  $('btnRlSend1').addEventListener('click', () => burstRl(1));
  $('btnRlBurst5').addEventListener('click', () => burstRl(5));
  $('btnRlBurst15').addEventListener('click', () => burstRl(15));
  $('btnRlAdvance10').addEventListener('click', () => { E.advanceRateClock(rl, 10); renderRl(); });
  $('btnRlReset').addEventListener('click', resetRl);
  ['rlAlgo', 'rlLimit', 'rlWindow'].forEach((id) => $(id).addEventListener('change', resetRl));
  $('boBase').addEventListener('input', renderBackoffTable);
  $('boCap').addEventListener('input', renderBackoffTable);
  $('btnRlTick').addEventListener('click', () => {
    if (rlTimer) {
      clearInterval(rlTimer);
      rlTimer = null;
      $('btnRlTick').textContent = '▶ Start Real-Time Tick';
    } else {
      rlTimer = setInterval(() => { E.advanceRateClock(rl, 1); renderRl(); }, 1000);
      $('btnRlTick').textContent = '⏸ Pause Clock Tick';
    }
  });

  /* --------------------------------------------------------------------------
     LAB 8: VERSIONING, CONTRACTS & BREAKING-CHANGE CHECKER
     -------------------------------------------------------------------------- */
  function loadVerPreset(key) {
    const p = E.CONTRACT_PRESETS[key];
    if (!p) return;
    $('verV1Input').value = JSON.stringify(p.v1, null, 2);
    $('verV2Input').value = JSON.stringify(p.v2, null, 2);
    runVerDiff();
  }

  function runVerDiff() {
    let v1;
    let v2;
    try { v1 = JSON.parse($('verV1Input').value); } catch (e) { $('verDiffOut').innerHTML = `<div class="callout err">Invalid v1 JSON: ${esc(e.message)}</div>`; return; }
    try { v2 = JSON.parse($('verV2Input').value); } catch (e) { $('verDiffOut').innerHTML = `<div class="callout err">Invalid v2 JSON: ${esc(e.message)}</div>`; return; }

    const diff = E.diffApiContracts(v1, v2);
    $('verSummaryTag').textContent = `${diff.breakingCount} BREAKING · ${diff.semver}`;
    $('verSummaryTag').className = diff.breakingCount ? 'tag err' : 'tag ok';

    const summary = `<div class="kpi-row mb-12">
      <div class="kpi-card"><span class="kpi-label">Breaking</span><span class="kpi-value ${diff.breakingCount ? 'err' : 'ok'}">${diff.breakingCount}</span></div>
      <div class="kpi-card"><span class="kpi-label">Caution</span><span class="kpi-value ${diff.cautionCount ? 'warn' : ''}">${diff.cautionCount}</span></div>
      <div class="kpi-card"><span class="kpi-label">Non-Breaking</span><span class="kpi-value ok">${diff.safeCount}</span></div>
      <div class="kpi-card"><span class="kpi-label">Recommended Bump</span><span class="kpi-value accent">${esc(diff.semver)}</span></div>
    </div>`;

    const rows = diff.changes.length ? diff.changes.map((c) => {
      const cls = c.severity === 'BREAKING' ? 'breaking' : (c.severity === 'CAUTION' ? 'caution' : 'safe');
      const tCls = c.severity === 'BREAKING' ? 'err' : (c.severity === 'CAUTION' ? 'warn' : 'ok');
      return `<div class="chg-row ${cls}">
        <span class="tag ${tCls}">${esc(c.severity)}</span>
        <div><div class="mono-sm"><strong>${esc(c.path)}</strong></div><div class="small muted">${esc(c.message)}</div></div>
      </div>`;
    }).join('') : '<div class="callout ok">No contract differences detected.</div>';
    $('verDiffOut').innerHTML = summary + rows;
  }

  function renderVersioningStrategies() {
    $('verStratTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>Strategy</th><th>Example</th><th>CDN Caching</th><th>Pros</th><th>Cons</th></tr></thead>
      <tbody>${E.VERSIONING_STRATEGIES.map((s) => `<tr>
        <td><strong>${esc(s.name)}</strong></td>
        <td style="white-space:pre-wrap">${esc(s.example)}</td>
        <td>${esc(s.caching)}</td>
        <td>${esc(s.pros)}</td>
        <td>${esc(s.cons)}</td>
      </tr>`).join('')}</tbody>
    </table>`;
  }

  document.querySelectorAll('.ver-pre').forEach((b) => b.addEventListener('click', () => loadVerPreset(b.dataset.pre)));
  $('btnVerDiff').addEventListener('click', runVerDiff);

  /* --------------------------------------------------------------------------
     TUTORIAL MODAL (18 LESSONS + localStorage PERSISTENCE)
     -------------------------------------------------------------------------- */
  const TUT_STORAGE_KEY = 'api_studio_tut_done_v1';
  let tutIdx = 0;
  let tutDone = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(TUT_STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) tutDone = new Set(saved);
  } catch {}

  function saveTut() {
    try { localStorage.setItem(TUT_STORAGE_KEY, JSON.stringify(Array.from(tutDone))); } catch {}
  }

  function renderTutorial() {
    const pct = TUTORIALS.length ? Math.round((tutDone.size / TUTORIALS.length) * 100) : 0;
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${tutDone.size}/${TUTORIALS.length} (${pct}%)`;
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUTORIALS.length}`;

    $('tutSidebar').innerHTML = TUTORIALS.map((t, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${esc(t.title)}${tutDone.has(t.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(t.level)} &bull; ${esc(t.est)}</span>
      </button>`).join('');
    $('tutSidebar').querySelectorAll('.tut-nav-item').forEach((b) => {
      b.addEventListener('click', () => { tutIdx = Number(b.dataset.ti); renderTutorial(); });
    });

    const cur = TUTORIALS[tutIdx];
    const done = tutDone.has(cur.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8"><span class="tag">${esc(cur.level)}</span><span class="tag purple">${esc(cur.est)}</span></div>
      <h3>${esc(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer;"><input type="checkbox" id="tutCheckDone" ${done ? 'checked' : ''} /> Mark lesson complete</label>
        <button id="tutOpenLab" class="btn btn-accent btn-sm">${esc(cur.labLabel || 'Open Live Lab')} &rarr;</button>
      </div>`;
    $('tutCheckDone').addEventListener('change', (e) => {
      if (e.target.checked) tutDone.add(cur.id); else tutDone.delete(cur.id);
      saveTut();
      renderTutorial();
    });
    $('tutOpenLab').addEventListener('click', () => {
      $('tutModal').classList.add('hidden');
      switchView(cur.labView);
    });
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUTORIALS.length - 1;
    $('tutContent').scrollTop = 0;
  }

  $('btnTutorial').addEventListener('click', () => { $('tutModal').classList.remove('hidden'); renderTutorial(); });
  $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
  $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
  $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUTORIALS.length - 1) { tutIdx++; renderTutorial(); } });
  $('btnResetTut').addEventListener('click', () => { tutDone.clear(); saveTut(); renderTutorial(); toast('Tutorial progress reset.'); });

  /* --------------------------------------------------------------------------
     REFERENCE MODAL (? Ref)
     -------------------------------------------------------------------------- */
  let refCat = 'All';
  function renderRef() {
    const cats = ['All', ...Array.from(new Set(REFERENCE.map((r) => r.cat)))];
    $('refCats').innerHTML = cats.map((c) => `<button class="chip ${c === refCat ? 'ok' : 'muted'}" data-rc="${esc(c)}">${esc(c)}</button>`).join('');
    $('refCats').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { refCat = b.dataset.rc; renderRef(); });
    });
    const q = $('refSearch').value.trim().toLowerCase();
    const list = REFERENCE.filter((r) => (refCat === 'All' || r.cat === refCat) && (!q || (r.title + r.code + r.notes + r.cat).toLowerCase().includes(q)));
    $('refBody').innerHTML = list.length ? list.map((r) => `
      <div>
        <div class="ref-section-title">${esc(r.cat)} — ${esc(r.title)}</div>
        <pre class="code-block mt-0">${esc(r.code)}</pre>
        <div class="small muted">${esc(r.notes)}</div>
      </div>`).join('') : '<div class="muted small">No reference items matched your search.</div>';
  }
  $('btnRef').addEventListener('click', () => { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus({ preventScroll: true }); });
  $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
  $('refSearch').addEventListener('input', renderRef);

  /* --------------------------------------------------------------------------
     COMMAND PALETTE (Ctrl+K)
     -------------------------------------------------------------------------- */
  function buildPaletteItems() {
    const items = [];
    VIEW_ORDER.forEach((v, i) => items.push({ cat: `Lab ${i + 1}`, label: VIEW_LABELS[v], action: () => switchView(v) }));
    TUTORIALS.forEach((t, i) => items.push({ cat: `Lesson (${t.level})`, label: t.title, action: () => { tutIdx = i; $('tutModal').classList.remove('hidden'); renderTutorial(); } }));
    REFERENCE.forEach((r) => items.push({ cat: 'Ref', label: `${r.cat}: ${r.title}`, action: () => { refCat = 'All'; $('refSearch').value = r.title; $('refModal').classList.remove('hidden'); renderRef(); } }));
    return items;
  }
  const palItems = buildPaletteItems();
  let palActive = 0;

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const list = palItems.filter((it) => !q || (it.label + ' ' + it.cat).toLowerCase().includes(q)).slice(0, 20);
    palActive = Math.min(palActive, Math.max(0, list.length - 1));
    $('palList').innerHTML = list.map((it, i) => `<button class="pal-item ${i === palActive ? 'active' : ''}" data-pi="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`).join('');
    $('palList').querySelectorAll('.pal-item').forEach((b) => {
      b.addEventListener('click', () => { $('palModal').classList.add('hidden'); list[Number(b.dataset.pi)].action(); });
    });
  }
  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    palActive = 0;
    renderPalette();
    $('palInput').focus({ preventScroll: true });
  }
  $('btnPalette').addEventListener('click', openPalette);
  $('palInput').addEventListener('input', () => { palActive = 0; renderPalette(); });
  $('palInput').addEventListener('keydown', (e) => {
    const btns = $('palList').querySelectorAll('.pal-item');
    if (e.key === 'ArrowDown') { e.preventDefault(); palActive = Math.min(btns.length - 1, palActive + 1); renderPalette(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); palActive = Math.max(0, palActive - 1); renderPalette(); }
    if (e.key === 'Enter' && btns[palActive]) btns[palActive].click();
  });

  ['tutModal', 'refModal', 'palModal'].forEach((id) => {
    $(id).addEventListener('click', (e) => { if (e.target === $(id)) $(id).classList.add('hidden'); });
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if (e.key === 'Escape') {
      ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
      return;
    }
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (e.key === '?') { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus({ preventScroll: true }); return; }
    const n = Number(e.key);
    if (n >= 1 && n <= 8) switchView(VIEW_ORDER[n - 1]);
  });

  /* --------------------------------------------------------------------------
     BOOT ALL 8 LABS
     -------------------------------------------------------------------------- */
  renderProtocols();
  loadSchemaPreset('invalidPayload');
  resetPagination();
  renderIdemState();
  initWebhook();
  renderStatusCatalog();
  renderProblemDetails();
  renderRl();
  renderBackoffTable();
  loadVerPreset('breakingOrder');
  renderVersioningStrategies();
})();
