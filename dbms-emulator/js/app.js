/* ============================================================================
   DBMS Studio — Main UI Controller (Zero-Dependency Vanilla JS)
   Connects all 9 interactive labs, SVGs, Schema Browser, Modals, Quick Jump,
   and Keyboard Shortcuts.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.DBEngines;
  const TUTORIALS = window.DB_TUTORIALS || [];
  const REFERENCE = window.DB_REFERENCE || [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg, type = '') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  /* --------------------------------------------------------------------------
     NAVIGATION & SHORTCUTS
     -------------------------------------------------------------------------- */
  const VIEW_ORDER = ['sql', 'er', 'norm', 'btree', 'lsm', 'exec', 'acid', 'wal', 'dist'];
  const VIEW_LABELS = {
    sql: 'SQL Playground',
    er: 'ER Modeling & DDL',
    norm: 'Normalization & FDs',
    btree: 'B+ Tree Index',
    lsm: 'LSM-Tree & Storage',
    exec: 'Execution & Joins',
    acid: 'ACID, 2PL & MVCC',
    wal: 'WAL & ARIES Recovery',
    dist: 'Replication & Sharding'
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
     LAB 1: SQL PLAYGROUND & OPTIMIZER
     -------------------------------------------------------------------------- */
  let sqlDb = E.createSqlDb();

  function renderSchemaBrowser() {
    const host = $('schemaBrowser');
    const names = Object.keys(sqlDb.tables);
    $('schemaCountTag').textContent = `${names.length} tables`;
    host.innerHTML = names.map((tName) => {
      const t = sqlDb.tables[tName];
      const colsHtml = t.columns.map((c) => {
        const badge = c === t.pk ? '<span style="color:#fde68a">PK</span>' : '';
        return `<button class="schema-col-btn" data-tbl="${esc(tName)}" data-col="${esc(c)}" title="Insert ${esc(c)}">${esc(c)} ${badge}</button>`;
      }).join('');
      return `<div class="schema-tbl">
        <div class="schema-tbl-head" data-tbl="${esc(tName)}" title="Click to SELECT * FROM ${esc(tName)}">
          <span>${esc(tName)}</span><span class="muted">${t.rows.length}</span>
        </div>
        <div class="schema-cols">${colsHtml}</div>
      </div>`;
    }).join('');

    host.querySelectorAll('.schema-tbl-head').forEach((el) => {
      el.addEventListener('click', () => {
        $('sqlInput').value = `SELECT * FROM ${el.dataset.tbl}`;
        executeSql(false);
      });
    });
    host.querySelectorAll('.schema-col-btn').forEach((el) => {
      el.addEventListener('click', () => {
        const ta = $('sqlInput');
        const pos = ta.selectionStart || ta.value.length;
        ta.value = ta.value.slice(0, pos) + el.dataset.col + ta.value.slice(pos);
        ta.focus();
      });
    });
  }

  function renderExplainPlan(plan) {
    const host = $('sqlPlanTree');
    if (!plan) { host.innerHTML = '<div class="muted small">No plan available.</div>'; return; }
    $('sqlPlanTag').textContent = `${plan.summary} · cost=${plan.totalCost}`;
    host.innerHTML = plan.lines.map((l) => `
      <div class="plan-node">
        <div>${esc(l.text)}</div>
        ${l.detail ? `<small>${esc(l.detail)}</small>` : ''}
      </div>`).join('');
  }

  function executeSql(forceExplain) {
    const raw = $('sqlInput').value.trim();
    const q = forceExplain && !/^EXPLAIN\s+/i.test(raw) ? 'EXPLAIN ' + raw : raw;
    try {
      const res = E.runSql(sqlDb, q);
      if (res.mutated) renderSchemaBrowser();
      $('sqlCountTag').textContent = `${res.rows.length} row(s) · ${res.elapsedMs.toFixed(1)} ms`;
      $('sqlCountTag').className = 'tag ok';
      renderExplainPlan(res.plan);

      if (!res.columns.length) {
        $('sqlResults').innerHTML = `<div class="callout ok">${esc(res.message)}</div>`;
        return;
      }
      const thead = `<thead><tr>${res.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${res.rows.map((r) => `<tr>${res.columns.map((c) => {
        const v = r[c];
        return v === null || v === undefined ? `<td><span class="null-pill">NULL</span></td>` : `<td>${esc(v)}</td>`;
      }).join('')}</tr>`).join('')}</tbody>`;
      $('sqlResults').innerHTML = `<table class="mono-table">${thead}${tbody}</table>`;
    } catch (err) {
      $('sqlCountTag').textContent = 'SQL Error';
      $('sqlCountTag').className = 'tag err';
      $('sqlResults').innerHTML = `<div class="callout err"><strong>Error:</strong> ${esc(err.message)}</div>`;
      toast(err.message, 'err');
    }
  }

  function renderPlanCosts() {
    const res = E.estimateQueryCost({
      rows: 1000000,
      selectivityPct: Number($('selPct').value),
      rowsPerPage: Number($('rowsPerPage').value),
      cacheHitPct: Number($('cacheHitPct').value)
    });
    const maxCost = Math.max(...res.results.map((r) => r.cost), 1);
    $('planCostOut').innerHTML = `
      <div class="small muted mb-8">Matching <strong>${res.matchRows.toLocaleString()}</strong> / 1,000,000 rows (${res.selectivityPct}%) &bull; Table: ${res.totalPages.toLocaleString()} pages &bull; B+ height: ${res.btreeHeight}</div>
      ${res.results.map((r) => {
        const pct = Math.max(3, Math.round((r.cost / maxCost) * 100));
        const isWin = r.strategy === res.best;
        return `<div class="bar-row">
          <div class="bar-label" title="${esc(r.strategy)}">${isWin ? '★ ' : ''}${esc(r.strategy)}</div>
          <div class="bar-track"><div class="bar-fill ${isWin ? 'ok' : ''}" style="width:${pct}%"></div></div>
          <div class="bar-val">${r.cost.toLocaleString()}</div>
        </div>
        <div class="muted" style="font-size:10.5px;margin:0 0 6px 140px;">${esc(r.note)}</div>`;
      }).join('')}
      <div class="callout ok mt-8">Optimizer chooses <strong>${esc(res.best)}</strong>.</div>`;
  }

  $('btnRunSql').addEventListener('click', () => executeSql(false));
  $('btnExplainSql').addEventListener('click', () => executeSql(true));
  $('btnResetDb').addEventListener('click', () => {
    sqlDb = E.createSqlDb();
    renderSchemaBrowser();
    executeSql(false);
    toast('Database reset to default 5 tables.', 'ok');
  });
  $('sqlInput').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); executeSql(false); }
  });
  document.querySelectorAll('.sql-pre').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('sqlInput').value = btn.dataset.q;
      executeSql(false);
    });
  });
  $('btnCalcPlan').addEventListener('click', renderPlanCosts);

  /* --------------------------------------------------------------------------
     LAB 2: ER MODELING & DDL GENERATOR
     -------------------------------------------------------------------------- */
  let erKey = 'university';
  let erSelected = 'students';

  function renderEr() {
    const schema = E.ER_SCHEMAS[erKey];
    $('erTitle').textContent = schema.name;
    const byId = Object.fromEntries(schema.entities.map((e) => [e.id, e]));
    if (!byId[erSelected]) erSelected = schema.entities[0].id;

    const linesSvg = schema.rels.map((r) => {
      const a = byId[r.from], b = byId[r.to];
      const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
      const bx = b.x + b.w / 2, by = b.y + b.h / 2;
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      return `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#475569" stroke-width="2" stroke-dasharray="4 3"/>
        <rect x="${mx - 20}" y="${my - 9}" width="40" height="18" rx="4" fill="#0b0f17" stroke="#334155"/>
        <text x="${mx}" y="${my + 4}" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="10">${esc(r.label)}</text>`;
    }).join('');

    const entsSvg = schema.entities.map((ent) => {
      const active = ent.id === erSelected;
      const rowsSvg = ent.cols.map((c, idx) => {
        const tag = c.pk && c.fk ? 'PFK' : c.pk ? 'PK' : c.fk ? 'FK' : c.uq ? 'UQ' : '';
        const color = c.pk ? '#fde68a' : c.fk ? '#7dd3fc' : '#cbd5e1';
        return `<text x="${ent.x + 10}" y="${ent.y + 44 + idx * 17}" fill="${color}" font-family="monospace" font-size="10.5">${tag ? tag.padEnd(4) : '    '}${esc(c.name)} : ${esc(c.type.replace(/VARCHAR.*/, 'STR').replace(/DECIMAL.*/, 'DEC'))}</text>`;
      }).join('');
      return `<g class="er-ent" data-eid="${esc(ent.id)}">
        <rect x="${ent.x}" y="${ent.y}" width="${ent.w}" height="${ent.h}" rx="7" fill="${active ? '#192438' : '#111827'}" stroke="${ent.color}" stroke-width="${active ? 2.8 : 1.7}"/>
        <rect x="${ent.x}" y="${ent.y}" width="${ent.w}" height="24" rx="7" fill="${ent.color}" fill-opacity="0.18"/>
        <text x="${ent.x + ent.w / 2}" y="${ent.y + 16}" text-anchor="middle" fill="${ent.color}" font-family="monospace" font-size="12" font-weight="700">${esc(ent.id)}</text>
        ${rowsSvg}
      </g>`;
    }).join('');

    const svg = $('erSvg');
    svg.innerHTML = linesSvg + entsSvg;
    svg.querySelectorAll('.er-ent').forEach((g) => {
      g.addEventListener('click', () => { erSelected = g.dataset.eid; renderEr(); });
    });

    const cur = byId[erSelected];
    $('erSelTag').textContent = cur.id;
    $('erDetail').innerHTML = `
      <p class="small muted mt-0">${esc(cur.desc)}</p>
      <table class="mono-table">
        <thead><tr><th>COLUMN</th><th>TYPE</th><th>KEY</th></tr></thead>
        <tbody>${cur.cols.map((c) => {
          const flags = [c.pk ? 'PK' : '', c.fk ? `FK→${c.fk}` : '', c.uq ? 'UQ' : '', c.notNull ? 'NN' : ''].filter(Boolean).join(' ');
          return `<tr><td>${esc(c.name)}</td><td>${esc(c.type)}</td><td class="text-warn">${esc(flags || '—')}</td></tr>`;
        }).join('')}</tbody>
      </table>`;

    const dialect = $('ddlDialect').value;
    $('ddlDialectTag').textContent = dialect === 'postgres' ? 'PostgreSQL' : dialect === 'mysql' ? 'MySQL InnoDB' : 'SQLite';
    $('ddlOut').textContent = E.generateDdl(erKey, dialect);
  }

  document.querySelectorAll('[data-er]').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-er]').forEach((x) => x.classList.toggle('active', x === b));
      erKey = b.dataset.er;
      erSelected = E.ER_SCHEMAS[erKey].entities[0].id;
      renderEr();
    });
  });
  $('ddlDialect').addEventListener('change', renderEr);
  $('btnCopyDdl').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('ddlOut').textContent);
      toast('DDL copied to clipboard!', 'ok');
    } catch { toast('Copy failed — select from the box manually.', 'warn'); }
  });

  /* --------------------------------------------------------------------------
     LAB 3: NORMALIZATION STEPPER & FD / CANDIDATE KEY CALCULATOR
     -------------------------------------------------------------------------- */
  function renderNormStep(idx) {
    const s = E.NORM_STEPS[idx];
    document.querySelectorAll('.nf-btn').forEach((b) => {
      const act = Number(b.dataset.nf) === idx;
      b.className = `btn ${act ? 'btn-accent' : 'btn-ghost'} btn-sm nf-btn`;
    });
    $('nfTitle').textContent = s.title;
    $('nfRule').textContent = s.badge;
    $('nfRule').className = 'tag ' + s.badgeCls;
    const tablesHtml = s.tables.map((t) => `
      <div class="card">
        <div class="card-head"><span>${esc(t.name)}</span><span class="tag">${t.rows.length} rows</span></div>
        <div class="card-body table-wrap">
          <table class="mono-table">
            <thead><tr>${t.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
            <tbody>${t.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`).join('');
    $('nfBody').innerHTML = `
      <div class="callout ${s.badgeCls} mb-12"><strong>Rule / FDs:</strong> <code>${esc(s.fds)}</code><br/>${esc(s.summary)}</div>
      <div class="grid-2 mb-12">${tablesHtml}</div>
      <div class="small muted"><strong>Notes / Anomalies:</strong> ${s.anomalies.map((a) => `<div>&bull; ${esc(a)}</div>`).join('')}</div>`;
  }

  document.querySelectorAll('.nf-btn').forEach((b) => b.addEventListener('click', () => renderNormStep(Number(b.dataset.nf))));

  function renderFdCalc() {
    const attrs = E.parseAttributes($('fdAttrs').value);
    const fds = E.parseFDs($('fdList').value);
    const target = E.parseAttributes($('fdTarget').value.split('').join(','));
    if (!attrs.length || !fds.length) {
      $('fdOut').innerHTML = '<div class="callout warn">Enter comma-separated attributes (e.g. <code>A,B,C,D</code>) and FDs (e.g. <code>A->B, BC->D</code>).</div>';
      return;
    }
    const cl = E.computeClosure(target, fds);
    const nf = E.analyzeNormalForms(attrs, fds);
    const isSuper = cl.closure.length === attrs.length;
    $('fdOut').innerHTML = `
      <div class="card">
        <div class="card-head"><span>Attribute Closure {${esc(target.join(''))}}⁺</span><span class="tag ${isSuper ? 'ok' : 'warn'}">${isSuper ? 'SUPERKEY ✓' : 'Not Superkey'}</span></div>
        <div class="card-body">
          <div class="box">${cl.steps.map((s) => esc(s)).join('\n')}</div>
          <div class="mt-8 small"><strong>Result:</strong> <code>{${esc(cl.closure.join(', '))}}</code></div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><span>Candidate Keys &amp; Normal Form Audit</span><span class="tag ${nf.highest === 'BCNF' ? 'ok' : nf.highest === '3NF' ? 'accent' : 'warn'}">Highest: ${nf.highest}</span></div>
        <div class="card-body">
          <div class="mb-8 small"><strong>Minimal Candidate Key(s):</strong> ${nf.candidateKeys.map((k) => `<span class="chip ok">${esc(k.join(''))}</span>`).join(' ')}</div>
          <div class="mb-8 small"><strong>Prime Attributes:</strong> <code>{${esc(nf.primeAttrs.join(', '))}}</code></div>
          <div class="kv-list small">
            <div><span>2NF Check</span><code class="${nf.twoViol.length ? 'text-err' : 'text-ok'}">${nf.twoViol.length ? 'FAIL: ' + esc(nf.twoViol.join(', ')) : 'PASS ✓'}</code></div>
            <div><span>3NF Check</span><code class="${nf.threeViol.length ? 'text-err' : 'text-ok'}">${nf.threeViol.length ? 'FAIL: ' + esc(nf.threeViol.join(', ')) : 'PASS ✓'}</code></div>
            <div><span>BCNF Check</span><code class="${nf.bcnfViol.length ? 'text-warn' : 'text-ok'}">${nf.bcnfViol.length ? 'FAIL: ' + esc(nf.bcnfViol.join(', ')) : 'PASS ✓'}</code></div>
          </div>
        </div>
      </div>`;
  }

  $('btnCalcFd').addEventListener('click', renderFdCalc);
  document.querySelectorAll('.fd-pre').forEach((b) => {
    b.addEventListener('click', () => {
      $('fdAttrs').value = b.dataset.a;
      $('fdList').value = b.dataset.f;
      $('fdTarget').value = b.dataset.x;
      renderFdCalc();
    });
  });

  /* --------------------------------------------------------------------------
     LAB 4: B+ TREE INDEX & CAPACITY CALCULATOR
     -------------------------------------------------------------------------- */
  let btree = new E.BPlusTree(4);
  let btHighlight = new Set();

  function seedBTree(order) {
    btree = new E.BPlusTree(order);
    [10, 20, 30, 40, 50, 15, 25, 35, 45, 5, 60].forEach((k) => btree.insert(k));
    btHighlight = new Set();
    $('btTrace').textContent = `Initialized Order-${order} B+ Tree with 11 keys. Try Search, Insert, Delete, or Range Scan [15..42]!`;
    renderBTree();
  }

  function renderBTree() {
    const levels = btree.levels();
    $('btMeta').textContent = `Order ${btree.order} · Keys: ${btree.allKeys.length} · Height: ${btree.height()}`;
    const svgW = 820, rowH = 74;
    const coords = new Map();
    let out = `<defs><marker id="leafArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#34d399"/></marker></defs>`;

    levels.forEach((lvl, li) => {
      const y = 26 + li * rowH;
      const slot = svgW / lvl.length;
      lvl.forEach((node, ni) => {
        const nodeW = Math.max(66, node.keys.length * 30 + 22);
        const cx = slot * ni + slot / 2;
        coords.set(node.id, { x: cx, y, w: nodeW, h: 34 });
      });
    });

    // Parent -> child edges
    levels.forEach((lvl) => {
      lvl.forEach((node) => {
        if (!node.isLeaf) {
          const p = coords.get(node.id);
          node.children.forEach((ch) => {
            const c = coords.get(ch.id);
            const active = btHighlight.has(node.id) && btHighlight.has(ch.id);
            out += `<line x1="${p.x}" y1="${p.y + p.h}" x2="${c.x}" y2="${c.y}" stroke="${active ? '#fbbf24' : '#475569'}" stroke-width="${active ? 2.5 : 1.5}"/>`;
          });
        }
      });
    });

    // Linked leaf arrows
    const leaves = levels[levels.length - 1];
    for (let i = 0; i < leaves.length - 1; i++) {
      const a = coords.get(leaves[i].id);
      const b = coords.get(leaves[i + 1].id);
      const hot = btHighlight.has(leaves[i].id) && btHighlight.has(leaves[i + 1].id);
      out += `<line x1="${a.x + a.w / 2 + 2}" y1="${a.y + a.h / 2}" x2="${b.x - b.w / 2 - 4}" y2="${b.y + b.h / 2}" stroke="${hot ? '#34d399' : '#1e6e58'}" stroke-width="${hot ? 2.6 : 1.6}" marker-end="url(#leafArr)"/>`;
    }

    // Nodes
    levels.forEach((lvl) => {
      lvl.forEach((node) => {
        const c = coords.get(node.id);
        const hot = btHighlight.has(node.id);
        const fill = hot ? (node.isLeaf ? '#113028' : '#2e2412') : (node.isLeaf ? '#111b28' : '#151e2e');
        const stroke = hot ? (node.isLeaf ? '#34d399' : '#fbbf24') : (node.isLeaf ? '#38bdf8' : '#818cf8');
        out += `<rect x="${c.x - c.w / 2}" y="${c.y}" width="${c.w}" height="${c.h}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${hot ? 2.4 : 1.6}"/>
          <text x="${c.x}" y="${c.y + 21}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11.5" font-weight="700">${node.keys.join(' | ') || '∅'}</text>`;
        if (node.isLeaf) {
          out += `<text x="${c.x}" y="${c.y + 47}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="9">leaf #${node.id}</text>`;
        }
      });
    });

    $('btSvg').setAttribute('viewBox', `0 0 ${svgW} ${Math.max(220, levels.length * rowH + 34)}`);
    $('btSvg').innerHTML = out;
  }

  function renderBTreeCap() {
    const res = E.calcBTreeCapacity({
      rows: Number($('bcRows').value) || 10000000,
      pageSize: Number($('bcPage').value) || 8192,
      keySize: Number($('bcKey').value) || 8,
      ptrSize: Number($('bcPtr').value) || 6
    });
    $('bcOut').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Internal Fanout</span><span class="kpi-value accent">${res.fanout}</span><span class="kpi-sub">keys + ptrs / page</span></div>
      <div class="kpi-card"><span class="kpi-label">Tree Height</span><span class="kpi-value ok">${res.height}</span><span class="kpi-sub">disk I/Os per lookup</span></div>
      <div class="kpi-card"><span class="kpi-label">Leaf Entries/Page</span><span class="kpi-value">${res.leafEntries}</span><span class="kpi-sub">${res.leafPages.toLocaleString()} leaf pages</span></div>
      <div class="kpi-card"><span class="kpi-label">Est. Index Size</span><span class="kpi-value warn">${res.sizeMB} MB</span><span class="kpi-sub">max capacity @h=${res.height}: ${(res.maxAtHeight / 1e6).toFixed(1)}M</span></div>`;
  }

  $('btOrder').addEventListener('change', () => seedBTree(Number($('btOrder').value)));
  $('btnBtReset').addEventListener('click', () => seedBTree(Number($('btOrder').value)));
  $('btnBtIns').addEventListener('click', () => {
    const r = btree.insert($('btVal').value);
    btHighlight = new Set();
    $('btTrace').textContent = [r.msg, ...(r.splits || [])].join('\n');
    toast(r.msg, r.ok ? 'ok' : 'warn');
    $('btVal').value = Number($('btVal').value) + 7;
    renderBTree();
  });
  $('btnBtDel').addEventListener('click', () => {
    const r = btree.delete($('btVal').value);
    btHighlight = new Set();
    $('btTrace').textContent = r.msg;
    toast(r.msg, r.ok ? 'ok' : 'warn');
    renderBTree();
  });
  $('btnBtSearch').addEventListener('click', () => {
    const r = btree.search($('btVal').value);
    btHighlight = new Set(r.pathIds);
    $('btTrace').textContent = [`Point Search (${r.ios} page I/Os):`, ...r.trace].join('\n');
    renderBTree();
  });
  $('btnBtRange').addEventListener('click', () => {
    const r = btree.rangeScan($('btLow').value, $('btHigh').value);
    btHighlight = new Set(r.pathIds);
    $('btTrace').textContent = [`Range Scan [${$('btLow').value}..${$('btHigh').value}] → [${r.results.join(', ')}] (${r.ios} I/Os, ${r.leafHops} linked leaf hops):`, ...r.trace].join('\n');
    renderBTree();
  });
  ['bcRows', 'bcPage', 'bcKey', 'bcPtr'].forEach((id) => $(id).addEventListener('input', renderBTreeCap));

  /* --------------------------------------------------------------------------
     LAB 5: LSM-TREE & STORAGE ENGINE
     -------------------------------------------------------------------------- */
  const lsm = new E.LsmEngine(4);

  function renderLsm() {
    const m = lsm.getMetrics();
    $('lsmKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">MemTable / WAL</span><span class="kpi-value accent">${lsm.memtable.size}/${lsm.memLimit}</span><span class="kpi-sub">${lsm.wal.length} WAL entries</span></div>
      <div class="kpi-card"><span class="kpi-label">Write Amp (WA)</span><span class="kpi-value ok">${m.writeAmp}×</span><span class="kpi-sub">${lsm.stats.compactions} compactions</span></div>
      <div class="kpi-card"><span class="kpi-label">Read Amp (RA)</span><span class="kpi-value ${m.readAmp > 3 ? 'warn' : 'ok'}">${m.readAmp} SST</span><span class="kpi-sub">${lsm.stats.bloomSkips} Bloom skips</span></div>
      <div class="kpi-card"><span class="kpi-label">Space Amp (SA)</span><span class="kpi-value">${m.spaceAmp}×</span><span class="kpi-sub">${m.liveKeys} live / ${m.totalKeysOnDisk} disk</span></div>`;

    const memItems = Array.from(lsm.memtable.entries()).sort().map(([k, v]) =>
      `<span class="chip ${v === '__TOMB__' ? 'err' : 'ok'}">${esc(k)}=${v === '__TOMB__' ? '⟂' : esc(v)}</span>`
    ).join('') || '<span class="muted small">Empty (fast in-memory SkipList)</span>';

    const renderLevel = (list, cls) => list.length
      ? list.map((s) => `<div class="sst-box ${cls}"><div class="sst-id"><span>${s.id}</span><span class="muted">[${esc(s.min)}..${esc(s.max)}]</span></div><div class="sst-kv">${s.entries.map(([k, v]) => `${esc(k)}:${v === '__TOMB__' ? '<span class="tomb">⟂</span>' : esc(v)}`).join(' · ')}</div></div>`).join('')
      : '<span class="muted small">No SSTables</span>';

    $('lsmBoard').innerHTML = `
      <div class="lsm-row"><div class="lsm-label"><strong>MemTable</strong><span>RAM (RW)</span></div><div class="lsm-cells">${memItems}</div></div>
      <div class="lsm-row"><div class="lsm-label"><strong>Level 0</strong><span>Overlapping</span></div><div class="lsm-cells">${renderLevel(lsm.l0, 'l0')}</div></div>
      <div class="lsm-row"><div class="lsm-label"><strong>Level 1</strong><span>Sorted Runs</span></div><div class="lsm-cells">${renderLevel(lsm.l1, 'l1')}</div></div>
      <div class="lsm-row"><div class="lsm-label"><strong>Level 2</strong><span>Bottom Level</span></div><div class="lsm-cells">${renderLevel(lsm.l2, 'l2')}</div></div>`;
    $('lsmTrace').textContent = lsm.lastTrace.join('\n');
  }

  function seedLsm() {
    lsm.reset();
    [['user:10', 'ava'], ['user:22', 'ben'], ['order:9', 'paid'], ['user:10', 'ava-v2'], ['user:42', 'alice'], ['order:14', 'ship'], ['item:3', 'book'], ['user:55', 'neo'], ['item:8', 'pen']].forEach(([k, v]) => lsm.put(k, v));
    lsm.del('order:9');
    renderLsm();
  }

  $('btnLsmPut').addEventListener('click', () => { lsm.put($('lsmKey').value, $('lsmVal').value); renderLsm(); });
  $('btnLsmDel').addEventListener('click', () => { lsm.del($('lsmKey').value); renderLsm(); });
  $('btnLsmGet').addEventListener('click', () => { lsm.get($('lsmKey').value); renderLsm(); });
  $('btnLsmFlush').addEventListener('click', () => { lsm.flush(); renderLsm(); });
  $('btnLsmCompact').addEventListener('click', () => { lsm.compact(); renderLsm(); });
  $('btnLsmSeed').addEventListener('click', seedLsm);
  $('btnLsmReset').addEventListener('click', () => { lsm.reset(); renderLsm(); });

  /* --------------------------------------------------------------------------
     LAB 6: EXECUTION & JOIN ALGORITHMS
     -------------------------------------------------------------------------- */
  function renderJoinCosts() {
    const res = E.calcJoinCosts({
      pagesR: Number($('jnR').value) || 1000,
      pagesS: Number($('jnS').value) || 5000,
      bufFrames: Number($('jnB').value) || 52,
      rowsPerPageR: Number($('jnRpp').value) || 50,
      hasIndexOnS: $('jnIdx').checked
    });
    $('joinWinnerTag').textContent = `Winner: ${res.winner}`;
    const validIos = res.rows.filter((r) => r.ios !== null).map((r) => r.ios);
    const maxLog = Math.log10(Math.max(...validIos, 10));
    $('joinOut').innerHTML = `
      <table class="mono-table">
        <thead><tr><th>ALGORITHM</th><th>EST. I/Os</th><th>FORMULA</th><th>RELATIVE (LOG SCALE)</th><th>BEST FOR</th></tr></thead>
        <tbody>${res.rows.map((r) => {
          const isWin = r.algo === res.winner;
          const pct = r.ios === null ? 0 : Math.max(4, Math.round((Math.log10(Math.max(r.ios, 1)) / maxLog) * 100));
          return `<tr>
            <td><strong>${isWin ? '★ ' : ''}${esc(r.algo)}</strong></td>
            <td class="${isWin ? 'text-ok' : ''}">${r.ios === null ? 'N/A' : r.ios.toLocaleString()}</td>
            <td class="muted">${esc(r.formula)}</td>
            <td style="min-width:120px;"><div class="bar-track"><div class="bar-fill ${isWin ? 'ok' : ''}" style="width:${pct}%"></div></div></td>
            <td class="muted small">${esc(r.bestFor)}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>
      <div class="small muted mt-8">Outer |R| = ${res.rowsR.toLocaleString()} rows &bull; Two-pass Grace Hash feasible? <strong class="${res.canTwoPassHash ? 'text-ok' : 'text-warn'}">${res.canTwoPassHash ? 'YES' : 'NO (needs extra pass)'}</strong> &bull; Two-pass Sort-Merge? <strong class="${res.canTwoPassSmj ? 'text-ok' : 'text-warn'}">${res.canTwoPassSmj ? 'YES' : 'NO'}</strong></div>`;
  }

  function renderLogicalOrder(activeStep = 3) {
    $('orderList').innerHTML = E.LOGICAL_ORDER_STEPS.map((s) => `
      <div class="order-step ${s.step === activeStep ? 'active' : ''}" data-step="${s.step}">
        <span class="tag">${s.step}</span>
        <strong>${esc(s.clause)}</strong>
        <span class="muted mono">${esc(s.rows)} r</span>
        <span class="muted small">click</span>
      </div>`).join('');
    const cur = E.LOGICAL_ORDER_STEPS.find((s) => s.step === activeStep);
    $('orderDetail').innerHTML = `<strong>Step ${cur.step} — <code>${esc(cur.clause)}</code></strong> (${esc(cur.rows)} rows flowing out):<br/>${esc(cur.desc)}`;
    $('orderList').querySelectorAll('.order-step').forEach((el) => {
      el.addEventListener('click', () => renderLogicalOrder(Number(el.dataset.step)));
    });
  }

  $('btnCalcJoin').addEventListener('click', renderJoinCosts);

  /* --------------------------------------------------------------------------
     LAB 7: ACID, 2PL DEADLOCK & MVCC
     -------------------------------------------------------------------------- */
  let accounts = { alice: 1000, bob: 500 };
  const lockMgr = new E.LockManager();

  function renderTx(msg, tagText = 'Idle', tagCls = '') {
    $('txTag').textContent = tagText;
    $('txTag').className = 'tag ' + tagCls;
    $('txBox').textContent = `Balances: Alice = $${accounts.alice} | Bob = $${accounts.bob} | Total = $${accounts.alice + accounts.bob}\n\n${msg}`;
  }

  $('btnTxCommit').addEventListener('click', () => {
    if (accounts.alice < 200) { renderTx('ABORTED: Insufficient funds in Alice’s account.', 'Rollback', 'err'); return; }
    accounts.alice -= 200; accounts.bob += 200;
    renderTx('BEGIN;\nWAL[1] Alice: $' + (accounts.alice + 200) + ' -> $' + accounts.alice + '\nWAL[2] Bob:   $' + (accounts.bob - 200) + ' -> $' + accounts.bob + '\nWAL[3] COMMIT (fsync OK ✓)\nInvariant preserved: total sum unchanged.', 'Committed ✓', 'ok');
  });
  $('btnTxFail').addEventListener('click', () => {
    renderTx('BEGIN;\nWAL[1] Alice: $' + accounts.alice + ' -> $' + (accounts.alice - 200) + ' (uncommitted)\n⚡ POWER / CONSTRAINT FAILURE before crediting Bob!\nROLLBACK: Undo WAL[1] → Alice restored to $' + accounts.alice + '.\nAtomicity preserved: zero money lost.', 'Rolled Back', 'warn');
  });
  $('btnTxReset').addEventListener('click', () => {
    accounts = { alice: 1000, bob: 500 };
    renderTx('Accounts reset. Click Commit or Fail Mid-Way to observe Atomicity & WAL.');
  });

  function renderLocks() {
    const dead = Boolean(lockMgr.deadlockCycle);
    $('lockTag').textContent = dead ? 'DEADLOCK DETECTED!' : 'No Deadlock';
    $('lockTag').className = 'tag ' + (dead ? 'err' : 'ok');

    const statusLine = `Row A: [${lockMgr.holders.A.map((h) => `${h.tx}:${h.mode}`).join(', ') || 'FREE'}]   Row B: [${lockMgr.holders.B.map((h) => `${h.tx}:${h.mode}`).join(', ') || 'FREE'}]`;
    $('lockBox').textContent = statusLine + '\n' + '─'.repeat(42) + '\n' + lockMgr.log.slice(0, 12).join('\n');

    // Wait-For Graph SVG
    const edges = lockMgr.getEdges();
    const edgeSvg = edges.map((ed) => {
      const y = ed.from === 'TX1' ? 66 : 108;
      const x1 = ed.from === 'TX1' ? 110 : 210;
      const x2 = ed.to === 'TX1' ? 110 : 210;
      const color = dead ? '#fb7185' : '#fbbf24';
      return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}" stroke-width="2.6" marker-end="url(#wfgArr)"/>
        <text x="160" y="${ed.from === 'TX1' ? 56 : 126}" text-anchor="middle" fill="${color}" font-family="monospace" font-size="10">waits ${ed.mode}(${ed.row})</text>`;
    }).join('');

    $('wfgSvg').innerHTML = `
      <defs><marker id="wfgArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${dead ? '#fb7185' : '#fbbf24'}"/></marker></defs>
      <text x="160" y="22" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">WAIT-FOR GRAPH (CYCLE = DEADLOCK)</text>
      <circle cx="80" cy="88" r="28" fill="#141b27" stroke="${dead ? '#fb7185' : '#38bdf8'}" stroke-width="2.5"/>
      <text x="80" y="92" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">TX1</text>
      <circle cx="240" cy="88" r="28" fill="#141b27" stroke="${dead ? '#fb7185' : '#818cf8'}" stroke-width="2.5"/>
      <text x="240" y="92" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">TX2</text>
      ${edgeSvg || '<text x="160" y="156" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">No wait edges — all locks granted</text>'}`;
  }

  document.querySelectorAll('.lk-btn').forEach((b) => {
    b.addEventListener('click', () => { lockMgr.request(b.dataset.tx, b.dataset.row, b.dataset.mode); renderLocks(); });
  });
  $('btnDemoDeadlock').addEventListener('click', () => {
    lockMgr.reset();
    lockMgr.request('TX1', 'A', 'X');
    lockMgr.request('TX2', 'B', 'X');
    lockMgr.request('TX1', 'B', 'X');
    lockMgr.request('TX2', 'A', 'X');
    renderLocks();
    toast('Deadlock cycle TX1 ↔ TX2 reproduced!', 'err');
  });
  $('btnAbortTx1').addEventListener('click', () => { lockMgr.abort('TX1'); renderLocks(); });
  $('btnAbortTx2').addEventListener('click', () => { lockMgr.abort('TX2'); renderLocks(); });
  $('btnLockClear').addEventListener('click', () => { lockMgr.reset(); renderLocks(); });

  function renderMvcc(idx = 0) {
    document.querySelectorAll('.mvcc-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.mi) === idx));
    const sc = E.MVCC_SCENARIOS[idx];
    $('mvccExplain').innerHTML = `<strong>${esc(sc.name)}</strong> (${esc(sc.isolation)}):<br/>${esc(sc.explain)}`;
    const bars = sc.timeline.map((t, i) => {
      const y = 26 + i * 38;
      const x = 120 + t.start * 6.0;
      const w = Math.max(80, (t.end - t.start) * 6.0);
      return `<text x="12" y="${y + 17}" fill="#cbd5e1" font-family="monospace" font-size="11">${esc(t.tx)}</text>
        <rect x="${x}" y="${y}" width="${w}" height="24" rx="5" fill="${t.color}" fill-opacity="0.22" stroke="${t.color}" stroke-width="1.8"/>
        <text x="${x + 10}" y="${y + 16}" fill="#f8fafc" font-family="monospace" font-size="10.2">${esc(t.reads)}</text>`;
    }).join('');
    $('mvccSvg').innerHTML = `<line x1="120" y1="14" x2="735" y2="14" stroke="#334155" stroke-width="1.5"/>${bars}<text x="735" y="138" text-anchor="end" fill="#64748b" font-family="monospace" font-size="9.5">time →</text>`;
    $('mvccTuples').innerHTML = `<table class="mono-table"><thead><tr><th>VERSION</th><th>VALUE</th><th>XMIN</th><th>XMAX</th><th>VISIBILITY</th></tr></thead><tbody>${sc.tuples.map((v) =>
      `<tr><td>${esc(v.id)}</td><td><strong>${esc(v.val)}</strong></td><td>${esc(v.xmin)}</td><td>${esc(v.xmax)}</td><td class="${v.state === 'current' ? 'text-ok' : v.state === 'aborted' ? 'text-err' : 'text-warn'}">${esc(v.note)}</td></tr>`
    ).join('')}</tbody></table>`;
  }
  document.querySelectorAll('.mvcc-btn').forEach((b) => b.addEventListener('click', () => renderMvcc(Number(b.dataset.mi))));

  /* --------------------------------------------------------------------------
     LAB 8: WAL & ARIES CRASH RECOVERY
     -------------------------------------------------------------------------- */
  let ariesPhase = 0; // 0=pre, 1=crashed, 2=analysis, 3=redo, 4=undo

  function renderAries() {
    const key = $('ariesScenario').value;
    const sc = E.ARIES_SCENARIOS[key];
    const labels = ['Pre-Crash', 'CRASHED!', 'Phase 1: Analysis', 'Phase 2: Redo', 'Phase 3: Undo ✓'];
    const cls = ['', 'err', 'accent', 'warn', 'ok'][ariesPhase];
    $('ariesTag').textContent = labels[ariesPhase];
    $('ariesTag').className = 'tag ' + cls;
    $('ariesPhaseBanner').className = 'callout ' + (ariesPhase === 1 ? 'err' : ariesPhase === 4 ? 'ok' : '');
    $('ariesPhaseBanner').innerHTML = `<strong>${esc(sc.name)}:</strong> ${esc(sc.desc)}`;

    $('ariesLogTable').innerHTML = `<table class="mono-table"><thead><tr><th>LSN</th><th>TX</th><th>TYPE</th><th>PAGE</th><th>DETAILS</th></tr></thead><tbody>${sc.logs.map((l) => {
      const rowCls = l.type === 'CRASH' ? 'crash' : l.type === 'CHECKPOINT' ? 'ckpt' : l.type === 'COMMIT' ? 'commit' : '';
      return `<tr class="wal-row ${rowCls}"><td>${l.lsn}</td><td>${esc(l.tx)}</td><td>${esc(l.type)}</td><td>${esc(l.page)}</td><td>${esc(l.desc)}</td></tr>`;
    }).join('')}</tbody></table>`;

    const diskRows = Object.entries(sc.diskPages).map(([p, lsn]) => `<div><span>Disk ${p}.pageLSN</span><code>${lsn}</code></div>`).join('');
    const attHtml = ariesPhase >= 2 ? `<div class="mt-12"><div class="small muted mb-8"><strong>Active TX Table (ATT)</strong></div>${sc.analysis.att.map((t) => `<div class="small"><code>${t.tx}</code> · ${esc(t.status)} (lastLSN=${t.lastLSN})</div>`).join('')}</div>` : '';
    const dptHtml = ariesPhase >= 2 ? `<div class="mt-12"><div class="small muted mb-8"><strong>Dirty Page Table (DPT)</strong></div>${sc.analysis.dpt.map((d) => `<div class="small"><code>${d.page}</code> · recLSN=${d.recLSN} (disk=${d.diskLSN})</div>`).join('')}</div>` : '';
    $('ariesState').innerHTML = `<div class="kv-list">${diskRows}</div>${attHtml}${dptHtml}`;

    let trace = [];
    if (ariesPhase === 0) trace = ['Healthy Steal/No-Force operation. Click "Inject Crash" to simulate power loss.'];
    if (ariesPhase === 1) trace = ['⚡ CRASH! Buffer Pool RAM lost. On reboot, ARIES starts Phase 1 (Analysis).'];
    if (ariesPhase >= 2) trace.push('=== PHASE 1: ANALYSIS ===', sc.analysis.note);
    if (ariesPhase >= 3) trace.push('', '=== PHASE 2: REDO (Repeating History) ===', ...sc.redo);
    if (ariesPhase >= 4) trace.push('', '=== PHASE 3: UNDO (Reverse LSN + CLRs) ===', ...sc.undo);
    $('ariesTrace').textContent = trace.join('\n');
  }

  $('ariesScenario').addEventListener('change', () => { ariesPhase = 0; renderAries(); });
  $('btnAriesCrash').addEventListener('click', () => { ariesPhase = 1; renderAries(); toast('Crash injected! Run Analysis → Redo → Undo.', 'err'); });
  $('btnAriesAnalysis').addEventListener('click', () => { ariesPhase = 2; renderAries(); });
  $('btnAriesRedo').addEventListener('click', () => { ariesPhase = 3; renderAries(); });
  $('btnAriesUndo').addEventListener('click', () => { ariesPhase = 4; renderAries(); toast('Database recovered consistently!', 'ok'); });

  /* --------------------------------------------------------------------------
     LAB 9: REPLICATION, SHARDING & WORKLOAD ADVISOR
     -------------------------------------------------------------------------- */
  const rep = new E.ReplicationSim();

  function renderRep() {
    const staleA = rep.replicaA.lsn < rep.lsn;
    const staleB = rep.replicaB.lsn < rep.lsn;
    $('repNodes').innerHTML = `
      <div class="node-card primary"><h4>Primary (Leader)</h4><div class="mono text-ok">LSN #${rep.lsn}</div><div class="small mt-8">${esc(rep.primaryVal)}</div><div class="tag ok mt-8">READ / WRITE</div></div>
      <div class="node-card ${staleA ? 'stale' : ''}"><h4>Replica A</h4><div class="mono">LSN #${rep.replicaA.lsn}</div><div class="small mt-8">${esc(rep.replicaA.val)}</div><div class="tag ${staleA ? 'warn' : 'ok'} mt-8">${staleA ? `LAGGING (${rep.lsn - rep.replicaA.lsn})` : 'IN SYNC'}</div></div>
      <div class="node-card ${staleB ? 'stale' : ''}"><h4>Replica B</h4><div class="mono">LSN #${rep.replicaB.lsn}</div><div class="small mt-8">${esc(rep.replicaB.val)}</div><div class="tag ${staleB ? 'warn' : 'ok'} mt-8">${staleB ? `LAGGING (${rep.lsn - rep.replicaB.lsn})` : 'IN SYNC'}</div></div>`;
    $('repLog').textContent = rep.log.slice(0, 10).join('\n');
  }

  document.querySelectorAll('.rep-mode').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.rep-mode').forEach((x) => x.classList.toggle('active', x === b));
      rep.reset(b.dataset.rm);
      renderRep();
    });
  });
  $('btnRepWrite').addEventListener('click', () => { rep.write('$' + (100 + rep.lsn * 25)); renderRep(); });
  $('btnRepTick').addEventListener('click', () => { rep.tick(); renderRep(); });
  $('btnRepReadA').addEventListener('click', () => { const r = rep.readReplica('A'); renderRep(); toast(r.stale ? 'Stale read on Replica A!' : 'Fresh read on Replica A', r.stale ? 'warn' : 'ok'); });
  $('btnRepReadB').addEventListener('click', () => { const r = rep.readReplica('B'); renderRep(); toast(r.stale ? 'Stale read on Replica B!' : 'Fresh read on Replica B', r.stale ? 'warn' : 'ok'); });
  $('btnRepReset').addEventListener('click', () => { rep.reset(rep.mode); renderRep(); });

  const SAMPLE_KEYS = ['alice', 'bob', 'carol', 'dave', 'eva', 'frank', 'grace', 'vip:acme', 'zara', 'nina'];
  function renderShards() {
    const N = Number($('shardN').value) || 4;
    const strat = $('shardStrat').value;
    const routed = E.routeShards(SAMPLE_KEYS, N, strat);
    const moved = routed.filter((r) => r.moved).length;
    $('shardMoveTag').textContent = `${moved}/${routed.length} keys moved (${N}→${N + 1})`;
    $('shardMoveTag').className = 'tag ' + (moved > 5 ? 'err' : moved <= 3 ? 'ok' : 'warn');
    $('shardOut').innerHTML = `<table class="mono-table"><thead><tr><th>KEY</th><th>HASH°</th><th>SHARD (N=${N})</th><th>SHARD (N=${N + 1})</th><th>STATUS</th></tr></thead><tbody>${routed.map((r) =>
      `<tr><td>${esc(r.key)}</td><td>${r.hash}°</td><td>Shard ${r.shard}</td><td>Shard ${r.nextShard}</td><td class="${r.moved ? 'text-warn' : 'text-ok'}">${r.moved ? 'MOVED' : 'STABLE'}</td></tr>`
    ).join('')}</tbody></table>`;
  }
  $('btnShardCalc').addEventListener('click', renderShards);
  $('shardStrat').addEventListener('change', renderShards);
  $('shardN').addEventListener('change', renderShards);

  function renderAdvisor() {
    const picks = E.adviseDatabase({
      model: $('advModel').value,
      consistency: $('advCons').value,
      scale: $('advScale').value,
      vector: $('advVec').value
    });
    $('advOut').innerHTML = picks.map((p, i) => `
      <div class="callout ${i === 0 ? 'ok' : ''} mb-8" style="padding:8px 11px;">
        <strong>#${i + 1} ${esc(p.name)}</strong> <span class="tag">${esc(p.family)}</span>
        <div class="small muted mt-8">${p.why.map(esc).join(' &bull; ')}</div>
      </div>`).join('');
  }
  ['advModel', 'advCons', 'advScale', 'advVec'].forEach((id) => $(id).addEventListener('change', renderAdvisor));

  /* --------------------------------------------------------------------------
     TUTORIAL MODAL (18 LESSONS + localStorage PERSISTENCE)
     -------------------------------------------------------------------------- */
  const TUT_STORAGE_KEY = 'dbms_studio_tut_done_v1';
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
  $('btnRef').addEventListener('click', () => { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus(); });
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
    $('palInput').focus();
  }
  $('btnPalette').addEventListener('click', openPalette);
  $('palInput').addEventListener('input', () => { palActive = 0; renderPalette(); });
  $('palInput').addEventListener('keydown', (e) => {
    const btns = $('palList').querySelectorAll('.pal-item');
    if (e.key === 'ArrowDown') { e.preventDefault(); palActive = Math.min(btns.length - 1, palActive + 1); renderPalette(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); palActive = Math.max(0, palActive - 1); renderPalette(); }
    if (e.key === 'Enter' && btns[palActive]) { btns[palActive].click(); }
  });

  // Backdrop click close
  ['tutModal', 'refModal', 'palModal'].forEach((id) => {
    $(id).addEventListener('click', (e) => { if (e.target === $(id)) $(id).classList.add('hidden'); });
  });

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if (e.key === 'Escape') {
      ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
      return;
    }
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (e.key === '?') { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus(); return; }
    const n = Number(e.key);
    if (n >= 1 && n <= 9) switchView(VIEW_ORDER[n - 1]);
  });

  /* --------------------------------------------------------------------------
     BOOT ALL 9 LABS
     -------------------------------------------------------------------------- */
  renderSchemaBrowser();
  executeSql(false);
  renderPlanCosts();
  renderEr();
  renderNormStep(0);
  renderFdCalc();
  seedBTree(4);
  renderBTreeCap();
  seedLsm();
  renderJoinCosts();
  renderLogicalOrder(3);
  renderTx('Accounts ready. Click Commit or Fail Mid-Way to observe Atomicity & WAL.');
  renderLocks();
  renderMvcc(0);
  renderAries();
  renderRep();
  renderShards();
  renderAdvisor();
})();
