/* ============================================================================
   Discrete Math & Linear Algebra Studio — Interactive UI & SVG Engine
   100% offline, zero dependencies, pure ES2020
   ============================================================================ */
(function () {
  'use strict';

  const E = window.MathEngines;
  const TUTORIALS = window.MATH_TUTORIAL || [];
  const REFERENCE = window.MATH_REFERENCE || [];

  const VIEWS = [
    { id: 'logic', name: 'Logic & Truth Tables', key: '1' },
    { id: 'sets', name: 'Sets, Venn & Relations', key: '2' },
    { id: 'combo', name: 'Combinatorics & Birthday', key: '3' },
    { id: 'num', name: 'Number Theory & CRT', key: '4' },
    { id: 'prob', name: 'Probability & Bayes', key: '5' },
    { id: 'vec2d', name: '2D Vectors & Transform', key: '6' },
    { id: 'matrix', name: 'Matrix RREF & Eigen', key: '7' },
    { id: 'graph', name: 'Graph Theory Explorer', key: '8' }
  ];

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const state = {
    view: 'logic',
    vennMode: 2,
    setOp: 'AuB',
    distType: 'binomial',
    matSize: 2,
    graphPreset: 'k5',
    animId: null,
    tutIdx: 0,
    tutDone: loadTutDone(),
    refCat: 'All'
  };

  /* ==========================================================================
     Toast & Navigation Helpers
     ========================================================================== */
  function toast(msg, kind = 'ok') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.25s'; setTimeout(() => el.remove(), 260); }, 2400);
  }

  function switchView(viewId) {
    if (!VIEWS.some(v => v.id === viewId)) return;
    state.view = viewId;
    document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === `view-${viewId}`));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === viewId));
    if (viewId === 'vec2d') render2D();
    if (viewId === 'matrix') solveMatrix();
    if (viewId === 'graph') renderGraph();
  }

  function loadTutDone() {
    try {
      const raw = localStorage.getItem('math_studio_tut_done_v1');
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  }
  function saveTutDone() {
    try { localStorage.setItem('math_studio_tut_done_v1', JSON.stringify(state.tutDone)); } catch {}
  }

  function kpi(label, value, sub = '', cls = '') {
    return `<div class="kpi-card"><span class="kpi-label">${esc(label)}</span><span class="kpi-value ${cls}">${esc(value)}</span>${sub ? `<span class="kpi-sub">${esc(sub)}</span>` : ''}</div>`;
  }

  function propPill(name, ok, detail) {
    return `<div class="prop-pill ${ok ? 'yes' : 'no'}"><span><strong>${esc(name)}</strong>${detail ? `<br/><span class="small muted">${esc(detail)}</span>` : ''}</span><span class="tag ${ok ? 'ok' : 'err'}">${ok ? 'YES' : 'NO'}</span></div>`;
  }

  function fmtSet(arr) {
    return arr.length ? `{ ${arr.join(', ')} }` : '∅';
  }

  /* ==========================================================================
     LAB 1: PROPOSITIONAL LOGIC & TRUTH TABLES
     ========================================================================== */
  function renderLogicRules() {
    $('logicRulesGrid').innerHTML = E.LOGIC_RULES.map((r, i) => `
      <button type="button" class="rule-card" data-rule="${i}">
        <strong>${esc(r.name)}</strong>
        <code>${esc(r.premises.join(', '))} ⊢ ${esc(r.conclusion)}</code>
        <span class="small muted">${esc(r.desc)}</span>
      </button>`).join('');
    $('logicRulesGrid').querySelectorAll('.rule-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = E.LOGIC_RULES[Number(btn.dataset.rule)];
        $('logicExprA').value = r.expr;
        evalLogic();
        toast(`Loaded ${r.name} — verified tautology!`);
      });
    });
  }

  function evalLogic() {
    const expr = $('logicExprA').value.trim();
    const errEl = $('logicError');
    try {
      const res = E.analyzeLogic(expr);
      errEl.classList.add('hidden');
      const clsTag = res.classification === 'Tautology' ? 'ok' : res.classification === 'Contradiction' ? 'err' : 'warn';
      $('logicClassBadge').innerHTML = `<span class="status-badge ${clsTag === 'ok' ? '' : clsTag}">${res.classification.toUpperCase()}</span>`;
      $('logicPrettyTag').textContent = res.pretty;
      $('logicKpis').innerHTML = [
        kpi('Variables', res.vars.length, res.vars.join(', ') || 'constants only'),
        kpi('Total Rows', res.rows.length, '2^n assignments'),
        kpi('True Rows (T)', res.trueCount, `${((res.trueCount / res.rows.length) * 100).toFixed(1)}% satisfiable`, res.trueCount > 0 ? 'ok' : 'err'),
        kpi('False Rows (F)', res.falseCount, `${((res.falseCount / res.rows.length) * 100).toFixed(1)}% falsified`, res.falseCount === 0 ? 'ok' : 'warn')
      ].join('');

      let html = '<table class="mono-table"><thead><tr>';
      res.vars.forEach(v => html += `<th class="center">${esc(v)}</th>`);
      html += `<th class="center">${esc(res.pretty)}</th></tr></thead><tbody>`;
      res.rows.forEach(row => {
        html += '<tr>';
        res.vars.forEach(v => {
          const val = row.env[v];
          html += `<td class="${val ? 'tt-t' : 'tt-f'}">${val ? 'T' : 'F'}</td>`;
        });
        html += `<td class="${row.result ? 'tt-res-t' : 'tt-res-f'}">${row.result ? 'T' : 'F'}</td></tr>`;
      });
      html += '</tbody></table>';
      $('logicTableWrap').innerHTML = html;
      $('logicDnf').textContent = res.dnf;
      $('logicCnf').textContent = res.cnf;
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
      $('logicClassBadge').innerHTML = `<span class="status-badge err">SYNTAX ERROR</span>`;
    }
  }

  function runEquivalence() {
    try {
      const res = E.checkEquivalence($('logicExprA').value.trim(), $('logicExprB').value.trim());
      if (res.equivalent) {
        $('equivBadge').className = 'tag ok';
        $('equivBadge').textContent = 'A ≡ B';
        $('equivOut').innerHTML = `<span class="text-ok"><strong>Logically Equivalent!</strong></span> All ${res.rows.length} rows match identically between <code>${esc(res.prettyA)}</code> and <code>${esc(res.prettyB)}</code>.`;
      } else {
        $('equivBadge').className = 'tag err';
        $('equivBadge').textContent = 'NOT EQUIV';
        const assign = res.vars.map(v => `${v}=${res.counterexample[v] ? 'T' : 'F'}`).join(', ');
        $('equivOut').innerHTML = `<span class="text-err"><strong>Not Equivalent.</strong></span> Counterexample: <code>${esc(assign)}</code> gives A=<code>${res.counterexample.A ? 'T' : 'F'}</code>, B=<code>${res.counterexample.B ? 'T' : 'F'}</code>.`;
      }
    } catch (err) {
      $('equivBadge').className = 'tag err';
      $('equivBadge').textContent = 'ERROR';
      $('equivOut').innerHTML = `<span class="text-err">${esc(err.message)}</span>`;
    }
  }

  /* ==========================================================================
     LAB 2: SET THEORY, VENN DIAGRAM SVG & BINARY RELATIONS
     ========================================================================== */
  const OP_LABELS = {
    AuB: 'A ∪ B', AnB: 'A ∩ B', AminusB: 'A \\ B', AxorB: 'A △ B',
    Ac: 'Aᶜ (U \\ A)', AnBnC: 'A ∩ B ∩ C', AuBuC: 'A ∪ B ∪ C'
  };

  function drawVenn2(res, op) {
    const hi = {
      AuB: ['A', 'B', 'AB'],
      AnB: ['AB'],
      AminusB: ['A'],
      AxorB: ['A', 'B'],
      Ac: ['B', 'OUT'],
      AnBnC: ['AB'],
      AuBuC: ['A', 'B', 'AB']
    }[op] || ['A', 'B', 'AB'];
    const on = k => hi.includes(k);
    const fillOn = 'rgba(56, 189, 248, 0.34)';
    const fillOff = 'rgba(15, 23, 42, 0.28)';
    const lbl = arr => {
      const s = arr.join(', ');
      return s.length > 16 ? s.slice(0, 14) + '…' : (s || '∅');
    };
    const r = res.regions2;
    return `
      <defs>
        <clipPath id="v2A"><circle cx="235" cy="165" r="102"/></clipPath>
        <clipPath id="v2B"><circle cx="365" cy="165" r="102"/></clipPath>
      </defs>
      <rect x="20" y="18" width="560" height="284" rx="10" fill="${on('OUT') ? 'rgba(192,132,252,0.18)' : '#090e16'}" stroke="#2d3d57" stroke-width="1.5"/>
      <text x="34" y="40" fill="#94a3b8" font-family="var(--font-mono)" font-size="12">U = ${esc(lbl(res.U))}</text>
      <text x="34" y="286" fill="${on('OUT') ? '#e9d5ff' : '#64748b'}" font-family="var(--font-mono)" font-size="11.5">Outside: ${esc(lbl(r.OUT))} (${r.OUT.length})</text>
      <circle cx="235" cy="165" r="102" fill="${on('A') ? fillOn : fillOff}" stroke="#38bdf8" stroke-width="2.2"/>
      <circle cx="365" cy="165" r="102" fill="${on('B') ? fillOn : fillOff}" stroke="#34d399" stroke-width="2.2"/>
      ${on('AB') ? `<circle cx="365" cy="165" r="102" clip-path="url(#v2A)" fill="rgba(251,191,36,0.36)"/>` : ''}
      <circle cx="235" cy="165" r="102" fill="none" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="365" cy="165" r="102" fill="none" stroke="#34d399" stroke-width="2"/>
      <text x="190" y="94" fill="#7dd3fc" font-weight="700" font-size="15">A</text>
      <text x="400" y="94" fill="#6ee7b7" font-weight="700" font-size="15">B</text>
      <text x="192" y="162" text-anchor="middle" fill="#f1f5f9" font-family="var(--font-mono)" font-size="11.5">${esc(lbl(r.A))}</text>
      <text x="192" y="180" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">(${r.A.length})</text>
      <text x="300" y="162" text-anchor="middle" fill="#fef08a" font-family="var(--font-mono)" font-weight="700" font-size="11.5">${esc(lbl(r.AB))}</text>
      <text x="300" y="180" text-anchor="middle" fill="#fde68a" font-family="var(--font-mono)" font-size="10">(${r.AB.length})</text>
      <text x="408" y="162" text-anchor="middle" fill="#f1f5f9" font-family="var(--font-mono)" font-size="11.5">${esc(lbl(r.B))}</text>
      <text x="408" y="180" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">(${r.B.length})</text>
    `;
  }

  function drawVenn3(res, op) {
    const hi = {
      AuB: ['A', 'B', 'AB', 'AC', 'BC', 'ABC'],
      AnB: ['AB', 'ABC'],
      AminusB: ['A', 'AC'],
      AxorB: ['A', 'B', 'AC', 'BC'],
      Ac: ['B', 'C', 'BC', 'OUT'],
      AnBnC: ['ABC'],
      AuBuC: ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC']
    }[op] || ['ABC'];
    const on = k => hi.includes(k);
    const lbl = arr => arr.length ? (arr.join(',').length > 10 ? arr.length + ' el' : arr.join(',')) : '∅';
    const r = res.regions3;
    const cA = [250, 130], cB = [350, 130], cC = [300, 212], R = 84;
    return `
      <defs>
        <clipPath id="v3A"><circle cx="${cA[0]}" cy="${cA[1]}" r="${R}"/></clipPath>
        <clipPath id="v3B"><circle cx="${cB[0]}" cy="${cB[1]}" r="${R}"/></clipPath>
        <clipPath id="v3C"><circle cx="${cC[0]}" cy="${cC[1]}" r="${R}"/></clipPath>
        <clipPath id="v3AB"><circle cx="${cB[0]}" cy="${cB[1]}" r="${R}" clip-path="url(#v3A)"/></clipPath>
      </defs>
      <rect x="20" y="14" width="560" height="292" rx="10" fill="${on('OUT') ? 'rgba(192,132,252,0.16)' : '#090e16'}" stroke="#2d3d57" stroke-width="1.5"/>
      <text x="34" y="36" fill="#94a3b8" font-family="var(--font-mono)" font-size="11.5">U (${res.U.length}) | Outside: ${esc(lbl(r.OUT))}</text>
      <circle cx="${cA[0]}" cy="${cA[1]}" r="${R}" fill="${on('A') ? 'rgba(56,189,248,0.28)' : 'rgba(56,189,248,0.06)'}" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="${cB[0]}" cy="${cB[1]}" r="${R}" fill="${on('B') ? 'rgba(52,211,153,0.28)' : 'rgba(52,211,153,0.06)'}" stroke="#34d399" stroke-width="2"/>
      <circle cx="${cC[0]}" cy="${cC[1]}" r="${R}" fill="${on('C') ? 'rgba(192,132,252,0.28)' : 'rgba(192,132,252,0.06)'}" stroke="#c084fc" stroke-width="2"/>
      ${on('AB') ? `<circle cx="${cB[0]}" cy="${cB[1]}" r="${R}" clip-path="url(#v3A)" fill="rgba(56,189,248,0.28)"/>` : ''}
      ${on('AC') ? `<circle cx="${cC[0]}" cy="${cC[1]}" r="${R}" clip-path="url(#v3A)" fill="rgba(56,189,248,0.28)"/>` : ''}
      ${on('BC') ? `<circle cx="${cC[0]}" cy="${cC[1]}" r="${R}" clip-path="url(#v3B)" fill="rgba(52,211,153,0.28)"/>` : ''}
      ${on('ABC') ? `<circle cx="${cC[0]}" cy="${cC[1]}" r="${R}" clip-path="url(#v3AB)" fill="rgba(251,191,36,0.48)"/>` : ''}
      <circle cx="${cA[0]}" cy="${cA[1]}" r="${R}" fill="none" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="${cB[0]}" cy="${cB[1]}" r="${R}" fill="none" stroke="#34d399" stroke-width="2"/>
      <circle cx="${cC[0]}" cy="${cC[1]}" r="${R}" fill="none" stroke="#c084fc" stroke-width="2"/>
      <text x="172" y="72" fill="#7dd3fc" font-weight="700" font-size="14">A</text>
      <text x="418" y="72" fill="#6ee7b7" font-weight="700" font-size="14">B</text>
      <text x="300" y="294" text-anchor="middle" fill="#e9d5ff" font-weight="700" font-size="14">C</text>
      <text x="218" y="122" text-anchor="middle" fill="#f1f5f9" font-family="var(--font-mono)" font-size="11">${esc(lbl(r.A))}</text>
      <text x="382" y="122" text-anchor="middle" fill="#f1f5f9" font-family="var(--font-mono)" font-size="11">${esc(lbl(r.B))}</text>
      <text x="300" y="246" text-anchor="middle" fill="#f1f5f9" font-family="var(--font-mono)" font-size="11">${esc(lbl(r.C))}</text>
      <text x="300" y="112" text-anchor="middle" fill="#e2e8f0" font-family="var(--font-mono)" font-size="10.5">${esc(lbl(r.AB))}</text>
      <text x="252" y="190" text-anchor="middle" fill="#e2e8f0" font-family="var(--font-mono)" font-size="10.5">${esc(lbl(r.AC))}</text>
      <text x="348" y="190" text-anchor="middle" fill="#e2e8f0" font-family="var(--font-mono)" font-size="10.5">${esc(lbl(r.BC))}</text>
      <text x="300" y="160" text-anchor="middle" fill="#fef08a" font-weight="700" font-family="var(--font-mono)" font-size="11">${esc(lbl(r.ABC))}</text>
    `;
  }

  function renderSets() {
    const res = E.analyzeSets($('setU').value, $('setA').value, $('setB').value, $('setC').value);
    $('vennTitle').textContent = state.vennMode === 2 ? 'Interactive 2-Set Venn Diagram' : 'Interactive 3-Set Venn Diagram';
    $('vennOpTag').textContent = OP_LABELS[state.setOp] || state.setOp;
    $('vennSvg').innerHTML = state.vennMode === 2 ? drawVenn2(res, state.setOp) : drawVenn3(res, state.setOp);
    $('incExcTag').textContent = `|A∪B|=${res.incExc2.lhs} = ${res.A.length}+${res.B.length}−${res.AnB.length}`;

    $('setResults').innerHTML = `
      <div class="kv-list">
        <div><span>A &cup; B</span><code>${esc(fmtSet(res.AuB))}</code></div>
        <div><span>A &cap; B</span><code>${esc(fmtSet(res.AnB))}</code></div>
        <div><span>A \\ B</span><code>${esc(fmtSet(res.AminusB))}</code></div>
        <div><span>B \\ A</span><code>${esc(fmtSet(res.BminusA))}</code></div>
        <div><span>A &triangle; B (XOR)</span><code>${esc(fmtSet(res.AxorB))}</code></div>
        <div><span>A&#7580; (U \\ A)</span><code>${esc(fmtSet(res.Ac))}</code></div>
        ${state.vennMode === 3 ? `
        <div><span>A &cap; B &cap; C</span><code>${esc(fmtSet(res.AnBnC))}</code></div>
        <div><span>A &cup; B &cup; C</span><code>${esc(fmtSet(res.AuBuC))}</code></div>` : ''}
        <div><span>|P(A)| Power Set</span><code>2^${res.A.length} = ${res.powerSetCount} subsets</code></div>
      </div>
      <div class="callout ok mt-12">
        <strong>Inclusion–Exclusion Check:</strong><br/>
        2-Set: <code>|A∪B| = |A| + |B| − |A∩B|</code> &rarr; <code>${res.incExc2.lhs} = ${res.A.length} + ${res.B.length} − ${res.AnB.length}</code> ✓
        ${state.vennMode === 3 ? `<br/>3-Set: <code>|A∪B∪C| = ${res.incExc3.rhs}</code> (${res.incExc3.lhs} unique) ✓` : ''}
      </div>`;
  }

  function renderRelation() {
    const res = E.checkRelation($('relS').value, $('relR').value);
    const propsHtml = [
      propPill('Reflexive', res.reflexive, res.reflexive ? 'All (a,a) present' : `Missing: ${res.reflexFails.map(x => `(${x},${x})`).slice(0, 2).join(', ')}`),
      propPill('Irreflexive', res.irreflexive, res.irreflexive ? 'No self-loops' : `Has loop: ${res.irreflexFails.map(x => `(${x},${x})`).slice(0, 2).join(', ')}`),
      propPill('Symmetric', res.symmetric, res.symmetric ? 'All arrows two-way' : res.symFails[0] || ''),
      propPill('Antisymmetric', res.antisymmetric, res.antisymmetric ? 'No distinct 2-cycles' : res.antiSymFails[0] || ''),
      propPill('Transitive', res.transitive, res.transitive ? 'All shortcuts closed' : res.transFails[0] || ''),
      propPill('Equivalence Rel.', res.equivalence, res.equivalence ? `Classes: ${res.eqClasses.map(c => `{${c.join(',')}}`).join(' ')}` : 'Needs Refl + Sym + Trans'),
      propPill('Partial Order', res.partialOrder, res.partialOrder ? `Min: {${res.minimal.join(',')}} · Max: {${res.maximal.join(',')}}` : 'Needs Refl + Antisym + Trans'),
      propPill('Asymmetric', res.asymmetric, res.asymmetric ? 'Irreflexive + Antisymmetric' : 'Has loop or 2-cycle')
    ].join('');
    $('relProps').innerHTML = propsHtml;

    let tbl = '<div class="small muted mb-8"><strong>Relation Matrix</strong> (row → col)</div><table class="mono-table"><thead><tr><th></th>';
    res.S.forEach(c => tbl += `<th class="center">${esc(c)}</th>`);
    tbl += '</tr></thead><tbody>';
    res.S.forEach((r, ri) => {
      tbl += `<tr><th>${esc(r)}</th>`;
      res.matrix[ri].forEach(v => tbl += `<td class="${v ? 'tt-res-t' : 'muted center'}">${v}</td>`);
      tbl += '</tr>';
    });
    tbl += '</tbody></table>';
    $('relMatrixWrap').innerHTML = tbl;
  }

  /* ==========================================================================
     LAB 3: COMBINATORICS, PASCAL'S TRIANGLE & BIRTHDAY PARADOX
     ========================================================================== */
  function renderCombinatorics() {
    const n = Math.max(0, Math.min(100, Math.floor(Number($('comboN').value) || 0)));
    const r = Math.max(0, Math.min(100, Math.floor(Number($('comboR').value) || 0)));
    const k = Math.max(1, Math.min(50, Math.floor(Number($('comboK').value) || 1)));
    const bn = Math.max(1, Math.min(80, Math.floor(Number($('bdayN').value) || 23)));

    const fact = E.factorialBig(n);
    const perm = E.permBig(n, r);
    const comb = E.combBig(n, r);
    const sbEmpty = E.starsAndBars(n, k, true);
    const sbPos = E.starsAndBars(n, k, false);
    const der = E.derangementBig(Math.min(n, 40));

    $('comboKpis').innerHTML = [
      kpi(`${n}!`, E.fmtBig(fact), 'All permutations'),
      kpi(`P(${n},${r})`, E.fmtBig(perm), 'Ordered, no repeat', 'accent'),
      kpi(`C(${n},${r})`, E.fmtBig(comb), 'Unordered subsets', 'ok'),
      kpi(`Stars&Bars (≥0)`, E.fmtBig(sbEmpty), `n=${n} in k=${k} bins`),
      kpi(`Stars&Bars (≥1)`, E.fmtBig(sbPos), 'Non-empty bins'),
      kpi(`!${Math.min(n, 40)} Derange`, E.fmtBig(der), 'No fixed points', 'warn')
    ].join('');

    $('pascalHighlightTag').textContent = `C(${n},${r}) = ${E.fmtBig(comb, 16)}`;
    drawPascal(Number($('pascalRows').value), n, r);
    drawBirthday(bn);

    const ph = E.pigeonhole(n, k);
    $('pigeonBox').innerHTML = `<strong>Pigeonhole Guarantee (${n} items &rarr; ${k} bins):</strong> At least one bin must contain <strong>&ge; ${ph.minInOne} item${ph.minInOne === 1 ? '' : 's'}</strong> (${ph.guaranteedCollision ? 'collision GUARANTEED!' : 'no forced collision yet'}).`;
  }

  function drawPascal(rows, selN, selR) {
    $('pascalRowsLbl').textContent = String(rows);
    const tri = E.pascalsTriangle(rows);
    const W = 600, H = 320;
    const rowGap = Math.min(28, (H - 36) / rows);
    let svg = '';
    tri.forEach((row, rn) => {
      const y = 26 + rn * rowGap;
      const cellW = Math.min(44, (W - 96) / Math.max(rows, 1));
      const startX = (W - 56) / 2 - ((row.length - 1) * cellW) / 2;
      row.forEach((val, cn) => {
        const x = startX + cn * cellW;
        const isSel = rn === selN && cn === selR;
        const s = val.toString();
        svg += `<g class="p-cell" data-n="${rn}" data-r="${cn}" style="cursor:pointer;">
          <rect x="${x - 18}" y="${y - 11}" width="36" height="22" rx="4" fill="${isSel ? 'rgba(52,211,153,0.28)' : '#0f1624'}" stroke="${isSel ? '#34d399' : '#2d3d57'}" stroke-width="${isSel ? 2 : 1}"/>
          <text x="${x}" y="${y + 4}" text-anchor="middle" fill="${isSel ? '#6ee7b7' : '#e2e8f0'}" font-family="var(--font-mono)" font-size="${s.length > 3 ? 9 : 11}">${esc(s)}</text>
        </g>`;
      });
      svg += `<text x="${W - 14}" y="${y + 4}" text-anchor="end" fill="#64748b" font-family="var(--font-mono)" font-size="10">&Sigma;=2^${rn}=${1 << rn}</text>`;
    });
    $('pascalSvg').innerHTML = svg;
    $('pascalSvg').querySelectorAll('.p-cell').forEach(g => {
      g.addEventListener('click', () => {
        $('comboN').value = g.dataset.n;
        $('comboR').value = g.dataset.r;
        renderCombinatorics();
      });
    });
  }

  function drawBirthday(selN) {
    const pts = E.birthdayCurve(80, 365);
    const W = 560, H = 270, padL = 46, padR = 18, padT = 20, padB = 34;
    const xOf = n => padL + ((n - 1) / 79) * (W - padL - padR);
    const yOf = p => H - padB - p * (H - padT - padB);

    const linePath = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(pt.n).toFixed(1)},${yOf(pt.p).toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${xOf(80).toFixed(1)},${yOf(0)} L${xOf(1).toFixed(1)},${yOf(0)} Z`;
    const pSel = E.birthdayProb(selN, 365);
    $('bdayTag').textContent = `n=${selN} → ${(pSel * 100).toFixed(2)}%`;

    let grid = '';
    [0, 0.25, 0.5, 0.75, 1].forEach(yv => {
      const y = yOf(yv);
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${yv === 0.5 ? '#fbbf24' : '#1e293b'}" stroke-dasharray="${yv === 0.5 ? '5,4' : 'none'}" stroke-width="1"/>
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="${yv === 0.5 ? '#fde68a' : '#94a3b8'}" font-family="var(--font-mono)" font-size="10">${Math.round(yv * 100)}%</text>`;
    });
    [1, 10, 23, 35, 50, 65, 80].forEach(xv => {
      const x = xOf(xv);
      grid += `<text x="${x}" y="${H - 12}" text-anchor="middle" fill="${xv === 23 ? '#fbbf24' : '#94a3b8'}" font-family="var(--font-mono)" font-size="10">${xv}</text>`;
    });

    const sx = xOf(selN), sy = yOf(pSel);
    $('bdaySvg').innerHTML = `
      ${grid}
      <path d="${areaPath}" fill="rgba(56,189,248,0.14)"/>
      <path d="${linePath}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
      <line x1="${sx}" y1="${yOf(0)}" x2="${sx}" y2="${sy}" stroke="#fb7185" stroke-dasharray="4,3" stroke-width="1.4"/>
      <circle cx="${sx}" cy="${sy}" r="5.5" fill="#fb7185" stroke="#070a0f" stroke-width="1.5"/>
      <text x="${Math.min(W - 95, Math.max(padL + 8, sx + 8))}" y="${Math.max(padT + 14, sy - 8)}" fill="#fecdd3" font-family="var(--font-mono)" font-weight="700" font-size="11">n=${selN}: ${(pSel * 100).toFixed(2)}%</text>
      <text x="${W / 2}" y="${H - 1}" text-anchor="middle" fill="#64748b" font-size="10">Group size n (days = 365)</text>
    `;
  }

  /* ==========================================================================
     LAB 4: NUMBER THEORY & MODULAR ARITHMETIC
     ========================================================================== */
  function renderNT() {
    const n = Math.max(1, Math.floor(Number($('ntN').value) || 12));
    const pf = E.primeFactors(n);
    const tot = E.eulerTotient(n);
    $('ntPrimeTag').className = `tag ${pf.isPrime ? 'ok' : 'warn'}`;
    $('ntPrimeTag').textContent = pf.isPrime ? 'PRIME' : n === 1 ? 'UNIT' : 'COMPOSITE';

    $('ntFactorOut').innerHTML = `
      <div class="kpi-row mb-12">
        ${kpi('Factorization', pf.expr, pf.isPrime ? 'Only 1 & itself' : `${pf.factors.length} distinct prime(s)`, 'accent')}
        ${kpi(`Euler φ(${n})`, tot.phi, 'Coprime count 1..n', 'ok')}
      </div>
      ${tot.coprimes.length ? `<div class="small muted mb-8">Coprime residues modulo ${n} (count = ${tot.phi}):</div><div class="box" style="font-size:11.5px;max-height:92px;overflow-y:auto;">{ ${tot.coprimes.join(', ')} }</div>` : `<div class="small muted">φ(n) computed via formula n · Π(1 − 1/p).</div>`}
    `;
  }

  function renderGcd() {
    const a = Math.floor(Number($('gcdA').value) || 0);
    const b = Math.floor(Number($('gcdB').value) || 0);
    const res = E.egcd(a, b);
    $('gcdTag').textContent = `gcd=${res.gcd} | lcm=${res.lcm}`;
    const inv = b > 1 && res.gcd === 1 ? ((res.x % b) + b) % b : null;
    $('gcdOut').innerHTML = `
      <div class="callout ok mb-8">
        <strong>Bézout Identity:</strong> <code>${a}·(${res.x}) + ${b}·(${res.y}) = ${res.check}</code> ✓
        ${inv !== null ? `<br/><strong>Modular Inverse:</strong> <code>${a}⁻¹ ≡ ${inv} (mod ${b})</code>` : ''}
      </div>
      <div class="step-log box scroll-y" style="max-height:115px;">
        ${res.steps.map(s => `<div>${s.oldR} = ${s.q} × ${s.r} + <strong>${s.rem}</strong></div>`).join('') || '<div>Done in 0 steps.</div>'}
      </div>`;
  }

  function renderSieve() {
    const lim = Math.max(20, Math.min(200, Math.floor(Number($('sieveLim').value) || 100)));
    const res = E.sieve(lim);
    $('sieveCountTag').textContent = `${res.primes.length} primes ≤ ${lim}`;
    let html = '';
    for (let i = 1; i <= lim; i++) {
      const cls = i === 1 ? 'unit' : res.isPrime[i] ? 'prime' : 'comp';
      const title = i === 1 ? 'Unit (neither prime nor composite)' : res.isPrime[i] ? `${i} is prime` : `${i} crossed out by ${res.markedBy[i]}`;
      html += `<div class="sieve-cell ${cls}" title="${title}">${i}</div>`;
    }
    $('sieveGrid').innerHTML = html;
  }

  function renderCrt() {
    const rows = Array.from($('crtInputs').querySelectorAll('.crt-row'));
    const congs = rows.map(row => ({
      a: Number(row.querySelector('.crt-a').value),
      m: Number(row.querySelector('.crt-m').value)
    }));
    try {
      const res = E.solveCRT(congs);
      $('crtTag').className = 'tag ok';
      $('crtTag').textContent = `x ≡ ${res.x} (mod ${res.M})`;
      $('crtOut').innerHTML = `
        <div class="callout ok mb-8"><strong>Unique Solution:</strong> <code>x ≡ ${res.x} (mod ${res.M})</code> — Verified all ${res.steps.length} congruences ✓</div>
        <div class="step-log box scroll-y" style="max-height:125px;">
          <div>M = ${res.steps.map(s => s.m).join(' × ')} = <strong>${res.M}</strong></div>
          ${res.steps.map(s => `<div>#${s.idx}: M_${s.idx}=${s.Mi}, y_${s.idx}=${s.Mi}⁻¹ mod ${s.m}=${s.yi} → term = ${s.aNorm}·${s.Mi}·${s.yi} = ${s.term}</div>`).join('')}
        </div>`;
    } catch (err) {
      $('crtTag').className = 'tag err';
      $('crtTag').textContent = 'NO STD CRT';
      $('crtOut').innerHTML = `<div class="callout err">${esc(err.message)}</div>`;
    }
  }

  /* ==========================================================================
     LAB 5: PROBABILITY, BAYES 1,000-DOT GRID & DISTRIBUTIONS
     ========================================================================== */
  function renderBayes() {
    const priorPct = Number($('bayesPrior').value);
    const sensPct = Number($('bayesSens').value);
    const fprPct = Number($('bayesFpr').value);
    $('bayesPriorLbl').textContent = `${priorPct.toFixed(1)}%`;
    $('bayesSensLbl').textContent = `${sensPct.toFixed(1)}%`;
    $('bayesFprLbl').textContent = `${fprPct.toFixed(1)}%`;

    const res = E.bayes(priorPct / 100, sensPct / 100, fprPct / 100);
    const postPct = res.posterior * 100;
    $('bayesPostTag').textContent = `Posterior: ${postPct.toFixed(2)}%`;
    $('bayesPostTag').className = `tag ${postPct >= 60 ? 'ok' : postPct >= 25 ? 'warn' : 'err'}`;

    $('bayesKpis').innerHTML = [
      kpi('Posterior P(H|E)', `${postPct.toFixed(2)}%`, 'Given positive test', postPct >= 60 ? 'ok' : postPct >= 25 ? 'warn' : 'err'),
      kpi('Base Rate P(H)', `${priorPct.toFixed(1)}%`, 'Prior before test'),
      kpi('Total Pos P(E)', `${(res.pE * 100).toFixed(2)}%`, 'TP + FP rate', 'accent'),
      kpi('Likelihood Ratio', Number.isFinite(res.lrPlus) ? `${res.lrPlus.toFixed(1)}×` : '∞', 'P(E|H) / P(E|¬H)')
    ].join('');

    $('bayesExplain').innerHTML = `Out of <strong>1,000 people</strong>, <strong>${res.grid.tp + res.grid.fn}</strong> truly have condition H. <strong>${res.grid.tp}</strong> test positive (True Pos) while <strong>${res.grid.fp}</strong> healthy people also test positive (False Pos). So only <code>${res.grid.tp} / (${res.grid.tp} + ${res.grid.fp}) ≈ ${postPct.toFixed(2)}%</code> of positive results are real!`;

    // Draw 40x25 = 1,000 dots
    const cols = 40, cell = 10;
    const states = [
      ...new Array(res.grid.tp).fill('#34d399'),
      ...new Array(res.grid.fn).fill('#fbbf24'),
      ...new Array(res.grid.fp).fill('#fb7185'),
      ...new Array(res.grid.tn).fill('#1e293b')
    ];
    let svg = '';
    for (let i = 0; i < 1000; i++) {
      const x = (i % cols) * cell + 1.5;
      const y = Math.floor(i / cols) * cell + 1.5;
      svg += `<rect x="${x}" y="${y}" width="7" height="7" rx="1.6" fill="${states[i]}"/>`;
    }
    $('bayesGridSvg').innerHTML = svg;
    $('bayesLegend').innerHTML = `
      <span><span class="dot-swatch" style="background:#34d399;"></span>True Pos: <strong>${res.grid.tp}</strong></span>
      <span><span class="dot-swatch" style="background:#fb7185;"></span>False Pos: <strong>${res.grid.fp}</strong></span>
      <span><span class="dot-swatch" style="background:#fbbf24;"></span>False Neg: <strong>${res.grid.fn}</strong></span>
      <span><span class="dot-swatch" style="background:#1e293b;border:1px solid #334155;"></span>True Neg: <strong>${res.grid.tn}</strong></span>
    `;
  }

  function renderDistControls() {
    const t = state.distType;
    if (t === 'binomial') {
      $('distControls').innerHTML = `
        <div class="grid-2" style="gap:8px;">
          <div class="field"><label>Trials n</label><input id="dParam1" type="number" min="1" max="60" value="20" /></div>
          <div class="field"><label>Prob p</label><input id="dParam2" type="number" min="0.01" max="0.99" step="0.05" value="0.5" /></div>
          <div class="field"><label>Min k</label><input id="dMin" type="number" min="0" max="60" value="8" /></div>
          <div class="field"><label>Max k</label><input id="dMax" type="number" min="0" max="60" value="12" /></div>
        </div>`;
    } else if (t === 'poisson') {
      $('distControls').innerHTML = `
        <div class="grid-2" style="gap:8px;">
          <div class="field"><label>Rate &lambda;</label><input id="dParam1" type="number" min="0.5" max="30" step="0.5" value="5" /></div>
          <div class="field"><label>Min k</label><input id="dMin" type="number" min="0" max="60" value="3" /></div>
          <div class="field"><label>Max k</label><input id="dMax" type="number" min="0" max="60" value="7" /></div>
        </div>`;
    } else {
      $('distControls').innerHTML = `
        <div class="grid-2" style="gap:8px;">
          <div class="field"><label>Mean &mu;</label><input id="dParam1" type="number" step="0.5" value="0" /></div>
          <div class="field"><label>Std Dev &sigma;</label><input id="dParam2" type="number" min="0.2" step="0.2" value="1" /></div>
          <div class="field"><label>Min x</label><input id="dMin" type="number" step="0.25" value="-1" /></div>
          <div class="field"><label>Max x</label><input id="dMax" type="number" step="0.25" value="1" /></div>
        </div>`;
    }
    $('distControls').querySelectorAll('input').forEach(inp => inp.addEventListener('input', renderDist));
    renderDist();
  }

  function renderDist() {
    const p1 = Number($('dParam1').value);
    const p2 = $('dParam2') ? Number($('dParam2').value) : 0;
    const mn = Number($('dMin').value);
    const mx = Number($('dMax').value);
    const res = state.distType === 'binomial'
      ? E.binomialDist(p1, p2, mn, mx)
      : state.distType === 'poisson'
        ? E.poissonDist(p1, mn, mx)
        : E.normalDist(p1, p2, mn, mx);

    const W = 680, H = 280, padL = 48, padR = 18, padT = 22, padB = 34;
    const maxY = Math.max(...res.points.map(p => p.y), 1e-6) * 1.14;
    const yOf = y => H - padB - (y / maxY) * (H - padT - padB);

    let svg = `<line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#2d3d57" stroke-width="1.5"/>`;
    if (res.type === 'normal') {
      const xOf = x => padL + ((x - res.lo) / (res.hi - res.lo)) * (W - padL - padR);
      const curvePath = res.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`).join(' ');
      const shadePts = res.points.filter(p => p.inRange);
      if (shadePts.length > 1) {
        const shadePath = `M${xOf(shadePts[0].x).toFixed(1)},${yOf(0)} ` +
          shadePts.map(p => `L${xOf(p.x).toFixed(1)},${yOf(p.y).toFixed(1)}`).join(' ') +
          ` L${xOf(shadePts[shadePts.length - 1].x).toFixed(1)},${yOf(0)} Z`;
        svg += `<path d="${shadePath}" fill="rgba(52,211,153,0.28)"/>`;
      }
      svg += `<path d="${curvePath}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`;
      svg += `<line x1="${xOf(res.mean)}" y1="${padT}" x2="${xOf(res.mean)}" y2="${H - padB}" stroke="#fbbf24" stroke-dasharray="4,3"/>`;
      for (let k = -3; k <= 3; k++) {
        const xv = res.mean + k * res.std;
        svg += `<text x="${xOf(xv)}" y="${H - 12}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${E.fmtNum(xv, 1)}</text>`;
      }
    } else {
      const nPts = res.points.length;
      const bw = Math.max(4, (W - padL - padR) / nPts - 3);
      const step = (W - padL - padR) / nPts;
      res.points.forEach((p, i) => {
        const x = padL + i * step + (step - bw) / 2;
        const y = yOf(p.y);
        svg += `<rect x="${x}" y="${y}" width="${bw}" height="${Math.max(0, yOf(0) - y)}" rx="2" fill="${p.inRange ? '#34d399' : '#334155'}" stroke="${p.inRange ? '#6ee7b7' : '#475569'}" stroke-width="0.6"><title>k=${p.x}: P=${p.y.toFixed(4)}</title></rect>`;
        if (nPts <= 26 || i % Math.ceil(nPts / 16) === 0) {
          svg += `<text x="${x + bw / 2}" y="${H - 12}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${p.x}</text>`;
        }
      });
    }
    svg += `<text x="${W - padR}" y="${padT}" text-anchor="end" fill="#6ee7b7" font-family="var(--font-mono)" font-weight="700" font-size="12">Shaded P(${mn} ≤ X ≤ ${mx}) = ${(res.rangeProb * 100).toFixed(2)}%</text>`;
    $('distSvg').innerHTML = svg;

    $('distStats').innerHTML = `
      <div><span>Distribution</span><code>${res.type === 'binomial' ? `B(${p1}, ${p2})` : res.type === 'poisson' ? `Pois(${p1})` : `N(${p1}, ${E.fmtNum(p2 * p2, 2)})`}</code></div>
      <div><span>Mean E[X]</span><code>${E.fmtNum(res.mean, 4)}</code></div>
      <div><span>Variance Var(X)</span><code>${E.fmtNum(res.variance, 4)}</code></div>
      <div><span>Std Dev &sigma;</span><code>${E.fmtNum(res.std, 4)}</code></div>
      <div><span>P(${mn} &le; X &le; ${mx})</span><code class="text-ok">${(res.rangeProb * 100).toFixed(2)}%</code></div>
    `;
  }

  /* ==========================================================================
     LAB 6: 2D VECTORS & LIVE LINEAR TRANSFORMATION
     ========================================================================== */
  function read2DState() {
    const mat = [
      [Number($('tA').value) || 0, Number($('tB').value) || 0],
      [Number($('tC').value) || 0, Number($('tD').value) || 0]
    ];
    const u = [Number($('ux').value) || 0, Number($('uy').value) || 0];
    const v = [Number($('vx').value) || 0, Number($('vy').value) || 0];
    return { mat, u, v };
  }

  function drawPlane2D(mat, u, v) {
    const W = 620, H = 420, cx = W / 2, cy = H / 2, scale = 52;
    const toSvg = ([x, y]) => [cx + x * scale, cy - y * scale];
    const apply = ([x, y]) => [mat[0][0] * x + mat[0][1] * y, mat[1][0] * x + mat[1][1] * y];

    let svg = `<defs>
      <marker id="arrG" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#34d399"/></marker>
      <marker id="arrR" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#fb7185"/></marker>
      <marker id="arrA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#fbbf24"/></marker>
      <marker id="arrP" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#c084fc"/></marker>
    </defs>`;

    // Original faint reference grid
    for (let i = -6; i <= 6; i++) {
      const [x1, y1] = toSvg([i, -4.5]), [x2, y2] = toSvg([i, 4.5]);
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#141c2b" stroke-width="1"/>`;
    }
    for (let j = -4; j <= 4; j++) {
      const [x1, y1] = toSvg([-6.5, j]), [x2, y2] = toSvg([6.5, j]);
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#141c2b" stroke-width="1"/>`;
    }

    // Transformed grid
    for (let i = -4; i <= 4; i++) {
      const p1 = toSvg(apply([i, -4])), p2 = toSvg(apply([i, 4]));
      svg += `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="${i === 0 ? '#64748b' : 'rgba(56,189,248,0.22)'}" stroke-width="${i === 0 ? 1.6 : 1}"/>`;
    }
    for (let j = -4; j <= 4; j++) {
      const p1 = toSvg(apply([-4, j])), p2 = toSvg(apply([4, j]));
      svg += `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="${j === 0 ? '#64748b' : 'rgba(56,189,248,0.22)'}" stroke-width="${j === 0 ? 1.6 : 1}"/>`;
    }

    // Transformed unit square
    const det = mat[0][0] * mat[1][1] - mat[0][1] * mat[1][0];
    const sqPts = [[0, 0], [1, 0], [1, 1], [0, 1]].map(p => toSvg(apply(p)).join(',')).join(' ');
    svg += `<polygon points="${sqPts}" fill="${det >= 0 ? 'rgba(56,189,248,0.22)' : 'rgba(251,113,133,0.22)'}" stroke="${det >= 0 ? '#38bdf8' : '#fb7185'}" stroke-width="1.5"/>`;

    const drawArrow = (vec, color, marker, label, dashed = false) => {
      const [ox, oy] = toSvg([0, 0]);
      const [tx, ty] = toSvg(vec);
      svg += `<line x1="${ox}" y1="${oy}" x2="${tx}" y2="${ty}" stroke="${color}" stroke-width="${dashed ? 1.8 : 2.6}" ${dashed ? 'stroke-dasharray="5,4"' : ''} marker-end="url(#${marker})"/>`;
      if (label) svg += `<text x="${tx + 6}" y="${ty - 5}" fill="${color}" font-family="var(--font-mono)" font-weight="700" font-size="11.5">${label}</text>`;
    };

    const res = E.analyze2D(mat, u, v);
    drawArrow(v, '#c084fc', 'arrP', `v`);
    // Projection of u onto v
    const [pux, puy] = toSvg(res.projUonV);
    const [uxs, uys] = toSvg(u);
    svg += `<line x1="${uxs}" y1="${uys}" x2="${pux}" y2="${puy}" stroke="#c084fc" stroke-dasharray="3,3" stroke-width="1.2" opacity="0.7"/>`;
    svg += `<circle cx="${pux}" cy="${puy}" r="4" fill="#c084fc"/>`;

    drawArrow(u, 'rgba(251,191,36,0.55)', 'arrA', 'u', true);
    drawArrow(res.uTrans, '#fbbf24', 'arrA', `Au`);
    drawArrow(res.iHat, '#34d399', 'arrG', 'î');
    drawArrow(res.jHat, '#fb7185', 'arrR', 'ĵ');

    svg += `<circle cx="${cx}" cy="${cy}" r="3.5" fill="#f8fafc"/>`;
    svg += `<text x="12" y="20" fill="${det < 0 ? '#fda4af' : '#7dd3fc'}" font-family="var(--font-mono)" font-size="11.5">det(A) = ${E.fmtNum(det, 3)} ${det < 0 ? '(orientation flipped!)' : Math.abs(det) < 1e-6 ? '(collapsed!)' : ''}</text>`;
    $('plane2dSvg').innerHTML = svg;
  }

  function render2D(customMat = null) {
    const { mat, u, v } = read2DState();
    const activeMat = customMat || mat;
    drawPlane2D(activeMat, u, v);
    if (customMat) return;

    const res = E.analyze2D(mat, u, v);
    $('txGeomTag').textContent = res.geometry;
    $('txGeomTag').className = `tag ${res.isSingular ? 'err' : res.det < 0 ? 'warn' : 'ok'}`;
    $('txStats').innerHTML = `
      <div><span>det(A) (area)</span><code class="${res.isSingular ? 'text-err' : res.det < 0 ? 'text-warn' : 'text-ok'}">${E.fmtNum(res.det, 4)}</code></div>
      <div><span>trace(A)</span><code>${E.fmtNum(res.trace, 4)}</code></div>
      <div><span>rank(A)</span><code>${res.rank}</code></div>
      <div><span>Orthogonal?</span><code>${res.isOrthogonal ? 'Yes (Qᵀ=Q⁻¹)' : 'No'}</code></div>
    `;
    $('txInvOut').innerHTML = res.inv
      ? `<div class="mat-static" style="grid-template-columns:repeat(2,auto);">
          <span>${E.fmtNum(res.inv[0][0], 3)}</span><span>${E.fmtNum(res.inv[0][1], 3)}</span>
          <span>${E.fmtNum(res.inv[1][0], 3)}</span><span>${E.fmtNum(res.inv[1][1], 3)}</span>
         </div>`
      : `<div class="callout err small">Singular (det = 0): no inverse exists!</div>`;

    $('vecStats').innerHTML = `
      <div><span>u · v (dot)</span><code>${E.fmtNum(res.uvDot, 3)}</code></div>
      <div><span>u × v (2D area)</span><code>${E.fmtNum(res.uvCross, 3)}</code></div>
      <div><span>Angle &theta;</span><code>${res.angleDeg === null ? 'N/A' : E.fmtNum(res.angleDeg, 2) + '°'}</code></div>
      <div><span>||u||, ||v||</span><code>${E.fmtNum(res.uNorm, 2)}, ${E.fmtNum(res.vNorm, 2)}</code></div>
      <div><span>proj<sub>v</sub>(u)</span><code>(${E.fmtNum(res.projUonV[0], 2)}, ${E.fmtNum(res.projUonV[1], 2)})</code></div>
      <div><span>Au</span><code class="text-warn">(${E.fmtNum(res.uTrans[0], 2)}, ${E.fmtNum(res.uTrans[1], 2)})</code></div>
    `;
  }

  function animate2D() {
    if (state.animId) cancelAnimationFrame(state.animId);
    const { mat: target } = read2DState();
    const start = performance.now();
    const dur = 950;
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const cur = [
        [1 + (target[0][0] - 1) * ease, target[0][1] * ease],
        [target[1][0] * ease, 1 + (target[1][1] - 1) * ease]
      ];
      render2D(cur);
      if (t < 1) state.animId = requestAnimationFrame(step);
      else render2D();
    };
    state.animId = requestAnimationFrame(step);
  }

  /* ==========================================================================
     LAB 7: MATRIX LAB (2×2 & 3×3 RREF, INVERSE, MULTIPLY & EIGENVALUES)
     ========================================================================== */
  function buildMatrixInputs(size, valsA = null, valsB = null) {
    state.matSize = size;
    $('matSizeTag').textContent = `${size} × ${size}`;
    const defA = valsA || (size === 2 ? [2, 1, 1, 2] : [2, 1, -1, -3, -1, 2, -2, 1, 2]);
    const defB = valsB || (size === 2 ? [1, 2, 0, -1] : [1, 0, 2, -1, 3, 1, 0, 2, -1]);

    const makeGrid = (id, prefix, vals) => {
      const el = $(id);
      el.style.gridTemplateColumns = `repeat(${size}, 64px)`;
      el.innerHTML = vals.map((v, i) => `<input type="text" class="mat-cell-in ${prefix}-cell" data-i="${i}" value="${v}" />`).join('');
    };
    makeGrid('matAGrid', 'ma', defA);
    makeGrid('matBGrid', 'mb', defB);
    solveMatrix();
  }

  function readMatrix(cls) {
    const n = state.matSize;
    const inputs = Array.from(document.querySelectorAll(`.${cls}`));
    const M = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) row.push(Number(inputs[r * n + c].value) || 0);
      M.push(row);
    }
    return M;
  }

  function renderMatBox(matStr, pivots = null) {
    const cols = matStr[0].length;
    let html = `<div class="mat-static" style="grid-template-columns:repeat(${cols},auto);">`;
    matStr.forEach((row, r) => row.forEach((cell, c) => {
      const isPiv = pivots && pivots.some(([pr, pc]) => pr === r && pc === c);
      html += `<span class="${isPiv ? 'piv' : ''}">${esc(cell)}</span>`;
    }));
    return html + '</div>';
  }

  function solveMatrix() {
    const A = readMatrix('ma-cell');
    const B = readMatrix('mb-cell');
    const rrefRes = E.rrefExact(A);
    const invRes = E.invertExact(A);
    const trA = E.transpose(A);
    const prodAB = E.matMul(A, B);

    $('matKpis').innerHTML = [
      kpi('det(A)', rrefRes.detStr, invRes.invertible ? 'Non-singular' : 'Singular (collapsed)', invRes.invertible ? 'ok' : 'err'),
      kpi('rank(A)', rrefRes.rank, `of ${state.matSize} cols`, 'accent'),
      kpi('nullity(A)', rrefRes.nullity, 'dim(ker A)'),
      kpi('Row Ops', rrefRes.steps.length, 'To RREF')
    ].join('');

    $('matInvTag').className = `tag ${invRes.invertible ? 'ok' : 'err'}`;
    $('matInvTag').textContent = invRes.invertible ? `Invertible (err < ${invRes.maxErr.toExponential(1)})` : 'Singular';
    $('matStepsTag').textContent = `${invRes.steps.length} ops`;

    $('matResults').innerHTML = `
      <div class="row-gap" style="gap:18px;align-items:flex-start;">
        <div><div class="small muted mb-8"><strong>RREF(A)</strong></div>${renderMatBox(rrefRes.rrefStr, rrefRes.pivots)}</div>
        <div><div class="small muted mb-8"><strong>Aᵀ</strong></div>${renderMatBox(trA.map(r => r.map(v => E.fmtNum(v, 3))))}</div>
        <div><div class="small muted mb-8"><strong>A⁻¹</strong></div>${invRes.invertible ? renderMatBox(invRes.inverseStr) : '<span class="tag err">Does Not Exist</span>'}</div>
        <div><div class="small muted mb-8"><strong>A · B</strong></div>${renderMatBox(prodAB.map(r => r.map(v => E.fmtNum(v, 3))))}</div>
      </div>
      ${invRes.invertible ? `<div class="callout ok mt-12 small"><strong>Verified:</strong> <code>A · A⁻¹ = I</code> with max absolute error <code>${invRes.maxErr.toExponential(2)}</code>.</div>` : `<div class="callout err mt-12 small"><strong>Singular Matrix:</strong> <code>det(A) = 0</code>, so rows/columns are linearly dependent and <code>A⁻¹</code> does not exist.</div>`}
    `;

    $('matStepsLog').innerHTML = invRes.steps.length
      ? invRes.steps.map((s, i) => `<div><span class="muted">${i + 1}.</span> ${esc(s)}</div>`).join('')
      : '<div>Matrix [A | I] is already reduced!</div>';

    // Eigenvalues & plot (exact 2×2 or top-left 2×2 notice)
    const A2 = state.matSize === 2 ? A : [[A[0][0], A[0][1]], [A[1][0], A[1][1]]];
    const eig = E.eigen2x2(A2);
    const note = state.matSize === 3 ? '<span class="muted">(showing top-left 2×2 block)</span> ' : '';
    if (eig.type === 'complex') {
      $('eigenTag').textContent = 'Complex λ';
      $('eigenSummary').innerHTML = `${note}<strong>λ = ${eig.values.join(', ')}</strong> — no real eigen-lines (pure rotation / spiral!).`;
    } else {
      const lamTxt = eig.pairs.map((p, i) => `λ${i + 1}=${E.fmtNum(p.lambda, 3)}`).join(', ');
      $('eigenTag').textContent = lamTxt;
      $('eigenSummary').innerHTML = note + eig.pairs.map((p, i) =>
        `<strong>λ<sub>${i + 1}</sub> = ${E.fmtNum(p.lambda, 3)}</strong>` +
        (p.vector ? `, v<sub>${i + 1}</sub> = (${E.fmtNum(p.vector[0], 3)}, ${E.fmtNum(p.vector[1], 3)})` : ' (any vector)')
      ).join(' &nbsp;|&nbsp; ');
    }
    drawEigenSvg(A2, eig);
  }

  function drawEigenSvg(mat, eig) {
    const W = 380, H = 260, cx = W / 2, cy = H / 2, sc = 36;
    const toS = ([x, y]) => [cx + x * sc, cy - y * sc];
    const apply = ([x, y]) => [mat[0][0] * x + mat[0][1] * y, mat[1][0] * x + mat[1][1] * y];

    let svg = `<defs>
      <marker id="eArr1" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#34d399"/></marker>
      <marker id="eArr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#c084fc"/></marker>
    </defs>`;
    for (let i = -5; i <= 5; i++) {
      svg += `<line x1="${cx + i * sc}" y1="0" x2="${cx + i * sc}" y2="${H}" stroke="#121a28" stroke-width="1"/>`;
    }
    for (let j = -3; j <= 3; j++) {
      svg += `<line x1="0" y1="${cy + j * sc}" x2="${W}" y2="${cy + j * sc}" stroke="#121a28" stroke-width="1"/>`;
    }
    svg += `<line x1="0" y1="${cy}" x2="${W}" y2="${cy}" stroke="#334155"/><line x1="${cx}" y1="0" x2="${cx}" y2="${H}" stroke="#334155"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${sc}" fill="none" stroke="rgba(56,189,248,0.22)" stroke-dasharray="4,3"/>`;

    const colors = ['#34d399', '#c084fc'];
    const markers = ['eArr1', 'eArr2'];
    if (eig.type !== 'complex') {
      eig.pairs.forEach((p, idx) => {
        if (!p.vector) return;
        const c = colors[idx % 2];
        const l1 = toS([-p.vector[0] * 5, -p.vector[1] * 5]);
        const l2 = toS([p.vector[0] * 5, p.vector[1] * 5]);
        svg += `<line x1="${l1[0]}" y1="${l1[1]}" x2="${l2[0]}" y2="${l2[1]}" stroke="${c}" stroke-dasharray="5,4" opacity="0.45"/>`;
        const av = apply(p.vector);
        const [tx, ty] = toS(av);
        const [vx, vy] = toS(p.vector);
        svg += `<line x1="${cx}" y1="${cy}" x2="${tx}" y2="${ty}" stroke="${c}" stroke-width="2.4" marker-end="url(#${markers[idx % 2]})"/>`;
        svg += `<circle cx="${vx}" cy="${vy}" r="4" fill="#f8fafc" stroke="${c}" stroke-width="1.6"/>`;
        svg += `<text x="${tx + 6}" y="${ty - 4}" fill="${c}" font-family="var(--font-mono)" font-size="10.5">λ${idx + 1}=${E.fmtNum(p.lambda, 2)}</text>`;
      });
    } else {
      svg += `<text x="${cx}" y="${cy - 12}" text-anchor="middle" fill="#fda4af" font-family="var(--font-mono)" font-size="12">Rotation/spiral — no real eigen-lines</text>`;
    }
    svg += `<circle cx="${cx}" cy="${cy}" r="3" fill="#f8fafc"/>`;
    $('eigenSvg').innerHTML = svg;
  }

  /* ==========================================================================
     LAB 8: GRAPH THEORY EXPLORER
     ========================================================================== */
  function layoutGraph(nodes, preset) {
    const W = 640, H = 340, cx = W / 2, cy = H / 2;
    const pos = {};
    if (preset === 'k33' && nodes.length === 6) {
      nodes.slice(0, 3).forEach((v, i) => pos[v] = [190, 75 + i * 95]);
      nodes.slice(3, 6).forEach((v, i) => pos[v] = [450, 75 + i * 95]);
      return pos;
    }
    if (preset === 'petersen' && nodes.length === 10) {
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        pos[nodes[i]] = [cx + Math.cos(ang) * 126, cy + Math.sin(ang) * 126];
        pos[nodes[i + 5]] = [cx + Math.cos(ang) * 60, cy + Math.sin(ang) * 60];
      }
      return pos;
    }
    if (preset === 'tree' && nodes.length === 7) {
      const coords = [[320, 52], [180, 155], [460, 155], [105, 270], [255, 270], [385, 270], [535, 270]];
      nodes.forEach((v, i) => pos[v] = coords[i]);
      return pos;
    }
    const r = Math.min(130, 62 + nodes.length * 10);
    nodes.forEach((v, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(nodes.length, 1);
      pos[v] = [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
    });
    return pos;
  }

  function renderGraph() {
    const presetObj = E.GRAPH_PRESETS[state.graphPreset];
    const extraNodes = presetObj ? presetObj.nodes : [];
    const res = E.analyzeGraph($('graphEdges').value, state.graphPreset === 'custom' ? [] : extraNodes);

    $('graphTitle').textContent = presetObj ? presetObj.name : 'Custom Graph';
    $('graphDesc').textContent = presetObj ? presetObj.desc : 'Edit the edge list on the right to inspect any simple undirected graph.';
    $('graphBiTag').className = `tag ${res.bipartite ? 'ok' : 'err'}`;
    $('graphBiTag').textContent = res.bipartite ? 'Bipartite (2-Colorable)' : 'Non-Bipartite (Odd Cycle)';
    $('graphHandTag').textContent = `Σdeg=${res.degreeSum} = 2×${res.edges.length} ✓`;

    $('graphKpis').innerHTML = [
      kpi('|V| Vertices', res.nodes.length),
      kpi('|E| Edges', res.edges.length),
      kpi('Components', res.components.length, res.connected ? 'Connected' : 'Disconnected', res.connected ? 'ok' : 'warn'),
      kpi('Σ deg(v)', res.degreeSum, `2|E| = ${2 * res.edges.length}`, 'ok')
    ].join('');

    $('graphProps').innerHTML = [
      propPill('Handshaking Lemma', res.handshakingHolds, `Σdeg (${res.degreeSum}) = 2|E| (${2 * res.edges.length})`),
      propPill('Bipartite (2-Colorable)', res.bipartite, res.bipartite ? 'Nodes colored sky vs amber' : `Conflict: ${res.oddCycleConflict}`),
      propPill('Eulerian', res.eulerian !== 'None', `${res.eulerian} (odd deg vertices: ${res.oddVertices.length ? res.oddVertices.join(', ') : '0'})`),
      propPill('Tree?', res.isTree, res.isTree ? 'Connected & |E| = |V| − 1' : `|E|=${res.edges.length}, need ${Math.max(0, res.nodes.length - 1)} & connected`)
    ].join('');

    // SVG drawing
    const pos = layoutGraph(res.nodes, state.graphPreset);
    let svg = '';
    res.edges.forEach(([u, v]) => {
      const p1 = pos[u], p2 = pos[v];
      svg += `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="#334155" stroke-width="2"/>`;
    });
    res.nodes.forEach(v => {
      const [x, y] = pos[v];
      const fill = res.bipartite ? (res.color[v] === 0 ? '#0c4a6e' : '#78350f') : '#141b27';
      const stroke = res.bipartite ? (res.color[v] === 0 ? '#38bdf8' : '#fbbf24') : '#818cf8';
      svg += `<g><circle cx="${x}" cy="${y}" r="20" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>
        <text x="${x}" y="${y + 5}" text-anchor="middle" fill="#f8fafc" font-family="var(--font-mono)" font-weight="700" font-size="13">${esc(v)}</text>
        <text x="${x + 19}" y="${y - 16}" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">d=${res.degrees[v]}</text></g>`;
    });
    $('graphSvg').innerHTML = svg;

    // Adjacency Matrix
    let tbl = '<table class="mono-table"><thead><tr><th></th>';
    res.nodes.forEach(v => tbl += `<th class="center">${esc(v)}</th>`);
    tbl += '</tr></thead><tbody>';
    res.nodes.forEach((u, i) => {
      tbl += `<tr><th>${esc(u)}</th>`;
      res.adjMatrix[i].forEach(val => tbl += `<td class="${val ? 'tt-res-t' : 'muted center'}">${val}</td>`);
      tbl += '</tr>';
    });
    tbl += '</tbody></table>';
    $('graphMatrixWrap').innerHTML = tbl;

    $('graphAdjList').innerHTML = `<div class="kv-list">` + res.nodes.map(v =>
      `<div><span><code>${esc(v)}</code> <span class="muted small">(deg ${res.degrees[v]})</span></span><code>[${res.adj[v].join(', ') || 'isolated'}]</code></div>`
    ).join('') + `</div>`;
  }

  /* ==========================================================================
     MODALS: TUTORIAL (18), REFERENCE & COMMAND PALETTE
     ========================================================================== */
  function openTut(idx = state.tutIdx) {
    state.tutIdx = Math.max(0, Math.min(TUTORIALS.length - 1, idx));
    $('tutModal').classList.remove('hidden');
    renderTut();
  }

  function renderTut() {
    const doneCount = TUTORIALS.filter(t => state.tutDone[t.id]).length;
    const pct = Math.round((doneCount / TUTORIALS.length) * 100);
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgPct').textContent = `${doneCount}/${TUTORIALS.length} (${pct}%)`;
    $('tutProgress').textContent = `${state.tutIdx + 1} / ${TUTORIALS.length}`;

    $('tutSidebar').innerHTML = TUTORIALS.map((t, i) => `
      <button type="button" class="tut-nav-item ${i === state.tutIdx ? 'active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(t.title)}${state.tutDone[t.id] ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(t.level)} · ${esc(t.est)}</span>
      </button>`).join('');
    $('tutSidebar').querySelectorAll('.tut-nav-item').forEach(btn => {
      btn.addEventListener('click', () => { state.tutIdx = Number(btn.dataset.ti); renderTut(); });
    });

    const cur = TUTORIALS[state.tutIdx];
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8">
        <span class="tag">${esc(cur.level)}</span>
        <span class="tag purple">Lesson ${state.tutIdx + 1} of ${TUTORIALS.length}</span>
        <span class="muted small">${esc(cur.est)} read</span>
      </div>
      <h3>${esc(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <label class="tut-check-lbl"><input type="checkbox" id="tutDoneChk" ${state.tutDone[cur.id] ? 'checked' : ''}/> Mark lesson as completed</label>
        <button type="button" class="btn btn-accent btn-sm" id="btnTutOpenLab">${esc(cur.labLabel || 'Open Live Lab')} &rarr;</button>
      </div>`;
    $('tutDoneChk').addEventListener('change', e => {
      state.tutDone[cur.id] = e.target.checked;
      saveTutDone();
      renderTut();
    });
    $('btnTutOpenLab').addEventListener('click', () => {
      $('tutModal').classList.add('hidden');
      switchView(cur.labView);
      toast(`Opened ${cur.labLabel}`);
    });
    $('btnTutPrev').disabled = state.tutIdx === 0;
    $('btnTutNext').disabled = state.tutIdx === TUTORIALS.length - 1;
  }

  function renderRefCats() {
    const cats = ['All', ...Array.from(new Set(REFERENCE.map(r => r.cat)))];
    $('refCats').innerHTML = cats.map(c => `<button type="button" class="btn btn-seg btn-xs ${state.refCat === c ? 'active' : ''}" data-rc="${esc(c)}">${esc(c)}</button>`).join('');
    $('refCats').querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => { state.refCat = btn.dataset.rc; renderRefCats(); renderRef(); });
    });
  }

  function renderRef() {
    const q = $('refSearch').value.trim().toLowerCase();
    const items = REFERENCE.filter(r =>
      (state.refCat === 'All' || r.cat === state.refCat) &&
      (!q || (r.title + ' ' + r.cat + ' ' + r.code + ' ' + r.notes).toLowerCase().includes(q))
    );
    const groups = {};
    items.forEach(it => { (groups[it.cat] ||= []).push(it); });
    const cats = Object.keys(groups);
    $('refBody').innerHTML = cats.length ? cats.map(cat => `
      <div>
        <h3 class="ref-section-title">${esc(cat)}</h3>
        ${groups[cat].map(it => `
          <div class="card mb-8">
            <div class="card-head"><span>${esc(it.title)}</span><span class="tag">${esc(it.cat)}</span></div>
            <div class="card-body tight">
              <pre class="code-block" style="margin:0 0 6px;">${esc(it.code)}</pre>
              <div class="small muted">${esc(it.notes)}</div>
            </div>
          </div>`).join('')}
      </div>`).join('') : '<div class="muted">No matching reference entries.</div>';
  }

  function buildPaletteItems() {
    const list = [];
    VIEWS.forEach(v => list.push({ cat: 'Lab', title: v.name, hint: `Key ${v.key}`, action: () => switchView(v.id) }));
    TUTORIALS.forEach((t, i) => list.push({ cat: 'Tutorial', title: `${i + 1}. ${t.title}`, hint: t.level, action: () => openTut(i) }));
    REFERENCE.forEach(r => list.push({
      cat: 'Ref', title: r.title, hint: r.cat,
      action: () => { $('refModal').classList.remove('hidden'); $('refSearch').value = r.title; renderRefCats(); renderRef(); }
    }));
    return list;
  }

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const items = buildPaletteItems().filter(it => !q || (it.title + ' ' + it.cat + ' ' + it.hint).toLowerCase().includes(q)).slice(0, 24);
    $('palList').innerHTML = items.map((it, i) => `<button type="button" class="pal-item ${i === 0 ? 'active' : ''}" data-pi="${i}"><span>${esc(it.title)}</span><span class="pal-cat">${esc(it.cat)} · ${esc(it.hint)}</span></button>`).join('');
    $('palList').querySelectorAll('.pal-item').forEach((btn, i) => {
      btn.addEventListener('click', () => { $('palModal').classList.add('hidden'); items[i].action(); });
    });
  }

  function closeModals() {
    $('tutModal').classList.add('hidden');
    $('refModal').classList.add('hidden');
    $('palModal').classList.add('hidden');
  }

  /* ==========================================================================
     WIRE EVENTS & INITIALIZE
     ========================================================================== */
  function init() {
    // Sidebar nav & toggle
    document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

    // Lab 1: Logic
    renderLogicRules();
    $('btnEvalLogic').addEventListener('click', evalLogic);
    $('logicExprA').addEventListener('keydown', e => { if (e.key === 'Enter') evalLogic(); });
    document.querySelectorAll('.sym-btn').forEach(b => b.addEventListener('click', () => {
      const inp = $('logicExprA');
      const start = inp.selectionStart || inp.value.length;
      inp.value = inp.value.slice(0, start) + b.dataset.ins + inp.value.slice(inp.selectionEnd || start);
      inp.focus();
      inp.setSelectionRange(start + b.dataset.ins.length, start + b.dataset.ins.length);
    }));
    document.querySelectorAll('.logic-pre').forEach(b => b.addEventListener('click', () => { $('logicExprA').value = b.dataset.e; evalLogic(); }));
    $('btnCheckEquiv').addEventListener('click', runEquivalence);
    document.querySelectorAll('.eq-pre').forEach(b => b.addEventListener('click', () => {
      $('logicExprA').value = b.dataset.a;
      $('logicExprB').value = b.dataset.b;
      evalLogic(); runEquivalence();
    }));

    // Lab 2: Sets & Relations
    document.querySelectorAll('[data-venn]').forEach(btn => btn.addEventListener('click', () => {
      state.vennMode = Number(btn.dataset.venn);
      document.querySelectorAll('[data-venn]').forEach(x => x.classList.toggle('active', x === btn));
      renderSets();
    }));
    document.querySelectorAll('.set-op').forEach(btn => btn.addEventListener('click', () => {
      state.setOp = btn.dataset.op;
      document.querySelectorAll('.set-op').forEach(x => x.classList.toggle('active', x === btn));
      renderSets();
    }));
    $('btnCalcSets').addEventListener('click', renderSets);
    ['setU', 'setA', 'setB', 'setC'].forEach(id => $(id).addEventListener('input', renderSets));
    $('btnCheckRel').addEventListener('click', renderRelation);
    document.querySelectorAll('.rel-pre').forEach(btn => btn.addEventListener('click', () => {
      $('relS').value = btn.dataset.s;
      $('relR').value = btn.dataset.r;
      renderRelation();
    }));

    // Lab 3: Combinatorics
    $('btnCalcCombo').addEventListener('click', renderCombinatorics);
    ['comboN', 'comboR', 'comboK', 'bdayN', 'pascalRows'].forEach(id => $(id).addEventListener('input', renderCombinatorics));

    // Lab 4: Number Theory
    $('btnCalcNT').addEventListener('click', renderNT);
    document.querySelectorAll('.nt-pre').forEach(b => b.addEventListener('click', () => { $('ntN').value = b.dataset.n; renderNT(); }));
    $('btnCalcGcd').addEventListener('click', renderGcd);
    $('btnRunSieve').addEventListener('click', renderSieve);
    $('btnSolveCrt').addEventListener('click', renderCrt);
    $('btnAddCrt').addEventListener('click', () => {
      const n = $('crtInputs').children.length + 1;
      if (n > 5) return toast('Max 5 equations in UI.', 'warn');
      const div = document.createElement('div');
      div.className = 'crt-row';
      div.innerHTML = `<span class="muted">x &equiv;</span><input type="number" class="crt-a" value="1" /><span class="muted center">mod</span><input type="number" class="crt-m" value="11" /><span class="tag">#${n}</span>`;
      $('crtInputs').appendChild(div);
    });
    $('btnRemCrt').addEventListener('click', () => {
      const rows = $('crtInputs').querySelectorAll('.crt-row');
      if (rows.length > 2) rows[rows.length - 1].remove();
    });

    // Lab 5: Probability & Bayes
    ['bayesPrior', 'bayesSens', 'bayesFpr'].forEach(id => $(id).addEventListener('input', renderBayes));
    document.querySelectorAll('.bayes-pre').forEach(b => b.addEventListener('click', () => {
      $('bayesPrior').value = b.dataset.p;
      $('bayesSens').value = b.dataset.s;
      $('bayesFpr').value = b.dataset.f;
      renderBayes();
    }));
    document.querySelectorAll('[data-dist]').forEach(btn => btn.addEventListener('click', () => {
      state.distType = btn.dataset.dist;
      document.querySelectorAll('[data-dist]').forEach(x => x.classList.toggle('active', x === btn));
      renderDistControls();
    }));

    // Lab 6: 2D Vectors & Transform
    ['tA', 'tB', 'tC', 'tD', 'ux', 'uy', 'vx', 'vy'].forEach(id => $(id).addEventListener('input', () => render2D()));
    $('btnAnim2D').addEventListener('click', animate2D);
    document.querySelectorAll('.tx-pre').forEach(b => b.addEventListener('click', () => {
      const [a, bb, c, d] = b.dataset.m.split(',');
      $('tA').value = a; $('tB').value = bb; $('tC').value = c; $('tD').value = d;
      animate2D();
    }));

    // Lab 7: Matrix Lab
    document.querySelectorAll('[data-msize]').forEach(btn => btn.addEventListener('click', () => {
      const sz = Number(btn.dataset.msize);
      document.querySelectorAll('[data-msize]').forEach(x => x.classList.toggle('active', x === btn));
      buildMatrixInputs(sz);
    }));
    document.querySelectorAll('.mat-pre').forEach(b => b.addEventListener('click', () => {
      const sz = Number(b.dataset.sz);
      document.querySelectorAll('[data-msize]').forEach(x => x.classList.toggle('active', Number(x.dataset.msize) === sz));
      buildMatrixInputs(sz, b.dataset.v.split(',').map(Number));
    }));
    $('btnSolveMat').addEventListener('click', solveMatrix);

    // Lab 8: Graph Explorer
    document.querySelectorAll('.g-pre').forEach(b => b.addEventListener('click', () => {
      state.graphPreset = b.dataset.gp;
      $('graphEdges').value = E.GRAPH_PRESETS[b.dataset.gp].edges;
      renderGraph();
    }));
    $('btnAnalyzeGraph').addEventListener('click', () => { state.graphPreset = 'custom'; renderGraph(); });

    // Modals & Shortcuts
    $('btnTutorial').addEventListener('click', () => openTut());
    $('btnCloseTut').addEventListener('click', closeModals);
    $('btnTutPrev').addEventListener('click', () => { if (state.tutIdx > 0) { state.tutIdx--; renderTut(); } });
    $('btnTutNext').addEventListener('click', () => { if (state.tutIdx < TUTORIALS.length - 1) { state.tutIdx++; renderTut(); } });
    $('btnResetTut').addEventListener('click', () => { state.tutDone = {}; saveTutDone(); renderTut(); toast('Tutorial progress reset.'); });

    $('btnRef').addEventListener('click', () => { $('refModal').classList.remove('hidden'); renderRefCats(); renderRef(); $('refSearch').focus(); });
    $('btnCloseRef').addEventListener('click', closeModals);
    $('refSearch').addEventListener('input', renderRef);

    $('btnPalette').addEventListener('click', () => { $('palModal').classList.remove('hidden'); $('palInput').value = ''; renderPalette(); $('palInput').focus(); });
    $('palInput').addEventListener('input', renderPalette);
    $('palInput').addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const first = $('palList').querySelector('.pal-item');
        if (first) first.click();
      }
    });

    ['tutModal', 'refModal', 'palModal'].forEach(id => {
      $(id).addEventListener('click', e => { if (e.target === $(id)) closeModals(); });
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { closeModals(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('palModal').classList.remove('hidden');
        $('palInput').value = '';
        renderPalette();
        $('palInput').focus();
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?') {
        $('refModal').classList.remove('hidden'); renderRefCats(); renderRef(); $('refSearch').focus();
        return;
      }
      const hit = VIEWS.find(v => v.key === e.key);
      if (hit) switchView(hit.id);
    });

    // Initial renders
    evalLogic();
    runEquivalence();
    renderSets();
    renderRelation();
    renderCombinatorics();
    renderNT();
    renderGcd();
    renderSieve();
    renderCrt();
    renderBayes();
    renderDistControls();
    render2D();
    buildMatrixInputs(2);
    $('graphEdges').value = E.GRAPH_PRESETS.k5.edges;
    renderGraph();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
