/* ============================================================================
   Search Engines & IR Studio — Interactive UI Controller (js/app.js)
   Zero dependencies, 100% offline, safe escaping, { preventScroll: true }
   ============================================================================ */
(function () {
  'use strict';

  var E = window.SearchEngines;
  var REF = window.SEARCH_REFERENCE || [];
  var TUT = window.SEARCH_TUTORIAL || [];
  var TUT_KEY = 'searchStudioTutDone_v1';

  var VIEWS = [
    { id: 'index', label: 'Analyzer & Inverted Index', cat: 'Lab 1' },
    { id: 'query', label: 'Boolean & Phrase Query Engine', cat: 'Lab 2' },
    { id: 'rank', label: 'TF-IDF vs Okapi BM25 Comparator', cat: 'Lab 3' },
    { id: 'hybrid', label: 'Hybrid Search: BM25 + Vector + RRF', cat: 'Lab 4' },
    { id: 'pagerank', label: 'PageRank Iterative Graph Solver', cat: 'Lab 5' },
    { id: 'fuzzy', label: 'Fuzzy Search & Edit Distance DP', cat: 'Lab 6' },
    { id: 'eval', label: 'Evaluation Metrics (P@K, MRR, MAP, NDCG)', cat: 'Lab 7' },
    { id: 'arch', label: 'Architecture & Autocomplete Trie', cat: 'Lab 8' }
  ];

  var state = {
    activeView: 'index',
    corpus: E.DEFAULT_CORPUS.map(function (d) { return Object.assign({}, d); }),
    selectedDocId: 1,
    analysisOpts: { lowercase: true, stripPunct: true, stopWords: true, stemming: true },
    indexData: null,
    prState: E.initPageRankState('balanced'),
    prPendingSrc: null,
    evalDocs: E.EVAL_PRESETS.near_ideal.docs.map(function (d) { return Object.assign({}, d); }),
    evalQuery: E.EVAL_PRESETS.near_ideal.query,
    evalTotalRel: E.EVAL_PRESETS.near_ideal.totalRelevant,
    queries: E.DEFAULT_QUERIES.map(function (q) { return Object.assign({}, q); }),
    trie: null,
    tutIdx: 0,
    tutDone: loadTutDone(),
    palIdx: 0,
    palItems: []
  };

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */
  function $(id) { return document.getElementById(id); }

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(n, d) {
    var digits = d !== undefined ? d : 3;
    return Number(n || 0).toFixed(digits);
  }

  function toast(msg, type) {
    var wrap = $('toastWrap');
    if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2500);
  }

  function loadTutDone() {
    try {
      var raw = localStorage.getItem(TUT_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) { return {}; }
  }

  function saveTutDone() {
    try { localStorage.setItem(TUT_KEY, JSON.stringify(state.tutDone)); } catch (_) {}
  }

  function rebuildIndex() {
    state.indexData = E.buildInvertedIndex(state.corpus, state.analysisOpts);
  }

  function refreshAllCorpusDependent() {
    rebuildIndex();
    renderIndexLab();
    renderQueryLab();
    renderRankLab();
    renderHybridLab();
    renderFuzzyLab();
  }

  /* --------------------------------------------------------------------------
     Navigation & Modals
     -------------------------------------------------------------------------- */
  function switchView(viewId) {
    if (!document.getElementById('view-' + viewId)) return;
    state.activeView = viewId;
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === viewId);
    });
    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + viewId);
    });
    var stage = document.querySelector('.stage');
    if (stage) stage.scrollTop = 0;
  }

  function openModal(id) {
    var m = $(id);
    if (!m) return;
    m.classList.remove('hidden');
  }

  function closeModal(id) {
    var m = $(id);
    if (!m) return;
    m.classList.add('hidden');
  }

  /* --------------------------------------------------------------------------
     LAB 1: Text Analysis Pipeline & Inverted Index Builder
     -------------------------------------------------------------------------- */
  function renderIndexLab() {
    var data = state.indexData;
    var st = data.stats;

    $('idxKpis').innerHTML =
      kpi('Documents', st.docCount, 'avgdl = ' + fmt(st.avgdl, 1) + ' tok', 'accent') +
      kpi('Vocabulary', st.vocabSize, st.totalIndexedTokens + ' / ' + st.totalRawTokens + ' tokens kept', 'ok') +
      kpi('Total Postings', st.totalPostings, 'sorted by docId', '') +
      kpi('Varint Savings', fmt(st.savingsPct, 1) + '%', st.deltaVarintBytes + 'B vs ' + st.rawDocIdBytes + 'B raw', 'ok') +
      kpi('Elias-Gamma', fmt(st.gammaSavingsPct, 1) + '%', st.deltaGammaBits + 'b vs ' + st.rawGammaBits + 'b raw', 'warn');

    $('idxDocCountTag').textContent = st.docCount + ' Docs';
    $('idxCompNote').innerHTML = 'Delta encoding converts doc IDs to small gaps (<code>d₀, d₁−d₀, ...</code>). On this corpus, Varint drops doc-ID storage from <strong>' + st.rawDocIdBytes + ' B</strong> to <strong>' + st.deltaVarintBytes + ' B</strong>.';

    // Doc list
    var docHtml = '';
    data.docs.forEach(function (doc) {
      var active = doc.id === state.selectedDocId ? ' active' : '';
      docHtml += '<div class="doc-card' + active + '" data-doc-id="' + doc.id + '">' +
        '<div class="doc-card-head"><span class="doc-card-title">D' + doc.id + ': ' + esc(doc.title) + '</span><span class="tag">' + doc.docLen + ' tok</span></div>' +
        '<div class="doc-card-body">' + esc(doc.text) + '</div></div>';
    });
    $('idxDocList').innerHTML = docHtml;
    $('idxDocList').querySelectorAll('.doc-card').forEach(function (el) {
      el.addEventListener('click', function () {
        state.selectedDocId = Number(el.getAttribute('data-doc-id'));
        renderIndexLab();
      });
    });

    // Selected doc editor
    var selDoc = state.corpus.find(function (d) { return d.id === state.selectedDocId; }) || state.corpus[0];
    if (selDoc) {
      state.selectedDocId = selDoc.id;
      $('idxEditTitle').textContent = 'Editing D' + selDoc.id + ' (' + selDoc.code + ')';
      if (document.activeElement !== $('docTitleInput')) $('docTitleInput').value = selDoc.title;
      if (document.activeElement !== $('docCodeInput')) $('docCodeInput').value = selDoc.code || '';
      if (document.activeElement !== $('docTextInput')) $('docTextInput').value = selDoc.text;
      var analyzed = E.analyzeText(selDoc.text, state.analysisOpts);
      var stageHtml = '';
      analyzed.tokens.slice(0, 60).forEach(function (tk) {
        var cls = tk.term !== tk.preStem ? ' stemmed' : '';
        var lbl = tk.term !== tk.preStem ? (tk.preStem + '→' + tk.term) : tk.term;
        stageHtml += '<span class="tok-chip' + cls + '">' + esc(lbl) + '</span>';
      });
      analyzed.removedStops.slice(0, 18).forEach(function (sw) {
        stageHtml += '<span class="tok-chip stop">' + esc(sw) + '</span>';
      });
      $('idxStageStrip').innerHTML = stageHtml || '<span class="muted small">No tokens</span>';
    }

    // Inverted index table
    var filter = ($('idxFilter').value || '').toLowerCase().trim();
    var terms = data.terms.filter(function (t) { return !filter || t.indexOf(filter) !== -1; });
    var rows = '';
    terms.slice(0, 180).forEach(function (term) {
      var entry = data.index[term];
      var pills = entry.postings.map(function (p) {
        var posStr = p.positions.slice(0, 5).join(',') + (p.positions.length > 5 ? '…' : '');
        return '<span class="post-pill"><b>D' + p.docId + '</b> tf=' + p.tf + ' <span class="pos">[' + posStr + ']</span> <span class="gap">Δ' + p.gap + '</span></span>';
      }).join('');
      rows += '<tr><td style="color:#f8fafc;font-weight:700;">' + esc(term) + '</td>' +
        '<td class="num">' + entry.df + '</td>' +
        '<td class="num">' + entry.totalTf + '</td>' +
        '<td><div class="postings-wrap">' + pills + '</div></td></tr>';
    });
    if (!rows) rows = '<tr><td colspan="4" class="muted">No terms match filter.</td></tr>';
    $('idxTableBody').innerHTML = rows;
  }

  function kpi(label, value, sub, tone) {
    return '<div class="kpi-card"><div class="kpi-label">' + esc(label) + '</div>' +
      '<div class="kpi-value' + (tone ? ' ' + tone : '') + '">' + esc(value) + '</div>' +
      '<div class="kpi-sub">' + esc(sub) + '</div></div>';
  }

  /* --------------------------------------------------------------------------
     LAB 2: Boolean & Phrase Query Execution Engine
     -------------------------------------------------------------------------- */
  function highlightText(text, spans) {
    if (!spans || !spans.length) return esc(text);
    // Merge overlapping intervals
    var sorted = spans.slice().sort(function (a, b) { return a.start - b.start || b.end - a.end; });
    var merged = [];
    for (var i = 0; i < sorted.length; i++) {
      var cur = sorted[i];
      if (!merged.length || cur.start > merged[merged.length - 1].end) {
        merged.push({ start: cur.start, end: cur.end });
      } else {
        merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, cur.end);
      }
    }
    var out = '';
    var cursor = 0;
    for (var j = 0; j < merged.length; j++) {
      var sp = merged[j];
      if (sp.start > cursor) out += esc(text.slice(cursor, sp.start));
      out += '<mark class="hit">' + esc(text.slice(sp.start, sp.end)) + '</mark>';
      cursor = sp.end;
    }
    if (cursor < text.length) out += esc(text.slice(cursor));
    return out;
  }

  function renderQueryLab() {
    var q = $('qryInput').value;
    var res = E.executeBooleanQuery(state.indexData, q);

    if (res.error) {
      $('qryMatchTag').textContent = 'Syntax Error';
      $('qryMatchTag').className = 'tag err';
      $('qryAstBox').className = 'callout err';
      $('qryAstBox').innerHTML = '<strong>Parser Error:</strong> ' + esc(res.error);
      $('qrySnippets').innerHTML = '<div class="muted small">Fix the query syntax to execute against the inverted index.</div>';
      $('qryTrace').innerHTML = '';
      return;
    }

    $('qryMatchTag').textContent = res.docs.length + ' match' + (res.docs.length === 1 ? '' : 'es');
    $('qryMatchTag').className = 'tag ' + (res.docs.length ? 'ok' : 'warn');
    $('qryCmpTag').textContent = res.totalComparisons + ' cmp';
    $('qrySkipTag').textContent = res.totalSkips + ' skip jumps';
    $('qryAstBox').className = 'callout ok';
    $('qryAstBox').innerHTML = '<strong>Parsed AST:</strong> <code>' + esc(E.astToString(res.ast)) + '</code> &nbsp;→&nbsp; Matching IDs: <code>[' + res.docs.join(', ') + ']</code>';

    if (!res.docs.length) {
      $('qrySnippets').innerHTML = '<div class="callout warn">Zero documents matched this Boolean expression under the current analyzer settings.</div>';
    } else {
      var html = '';
      res.docs.forEach(function (id) {
        var doc = state.indexData.docMap[id];
        if (!doc) return;
        html += '<div class="snippet-card">' +
          '<div class="snippet-title"><span>D' + doc.id + ': ' + esc(doc.title) + '</span><span class="tag">' + esc(doc.code) + ' · ' + doc.docLen + ' tok</span></div>' +
          '<div class="snippet-text">' + highlightText(doc.text, res.matchedSpans[id]) + '</div></div>';
      });
      $('qrySnippets').innerHTML = html;
    }

    var traceHtml = '';
    res.trace.forEach(function (step, i) {
      traceHtml += '<div class="trace-item op-' + esc(step.op) + '">' +
        '<div><strong>' + (i + 1) + '. ' + esc(step.op) + '</strong> — ' + esc(step.detail) + '</div>' +
        '<div class="muted" style="margin-top:2px;">out: [' + step.output.map(function (id) { return 'D' + id; }).join(', ') + ']</div>' +
        (step.steps && step.steps.length ? '<div style="color:#7dd3fc;margin-top:2px;">' + esc(step.steps.slice(0, 6).join(' | ')) + '</div>' : '') +
        '</div>';
    });
    $('qryTrace').innerHTML = traceHtml || '<span class="muted small">No steps executed.</span>';
  }

  /* --------------------------------------------------------------------------
     LAB 3: TF-IDF vs Okapi BM25 Ranking Comparator
     -------------------------------------------------------------------------- */
  function renderRankLab() {
    var q = $('rankQuery').value;
    var k1 = parseFloat($('rankK1').value);
    var b = parseFloat($('rankB').value);
    var sublinearTf = $('rankSublinear').checked;

    $('rankK1Val').textContent = fmt(k1, 2);
    $('rankBVal').textContent = fmt(b, 2);
    $('rankAsymTag').textContent = 'cap = ' + fmt(k1 + 1, 2);

    var res = E.scoreQueryComparison(state.indexData, q, { k1: k1, b: b, sublinearTf: sublinearTf });
    $('rankAvgdlTag').textContent = 'avgdl = ' + fmt(res.avgdl, 1) + ' tok';

    var tfidfHtml = '';
    res.byTfidf.forEach(function (r, idx) {
      var top = idx === 0 && r.tfidf > 0 ? ' top' : '';
      tfidfHtml += '<div class="rank-row' + top + '">' +
        '<div class="rank-num">#' + (idx + 1) + '</div>' +
        '<div class="rank-info"><div class="rank-title">D' + r.docId + ': ' + esc(r.title) + '</div>' +
        '<div class="rank-meta"><span>' + esc(r.code) + '</span><span>|d|=' + r.docLen + ' (' + fmt(r.lenRatio, 2) + '×)</span></div></div>' +
        '<div class="rank-score" style="color:#fde68a;">' + fmt(r.tfidf, 3) + '</div></div>';
    });
    $('rankTfidfList').innerHTML = tfidfHtml;

    var bm25Html = '';
    res.byBm25.forEach(function (r, idx) {
      var top = idx === 0 && r.bm25 > 0 ? ' top' : '';
      var shiftCls = r.rankShift > 0 ? 'shift-up' : (r.rankShift < 0 ? 'shift-dn' : 'shift-eq');
      var shiftTxt = r.rankShift > 0 ? ('▲' + r.rankShift) : (r.rankShift < 0 ? ('▼' + Math.abs(r.rankShift)) : '—');
      bm25Html += '<div class="rank-row' + top + '">' +
        '<div class="rank-num">#' + (idx + 1) + '</div>' +
        '<div class="rank-info"><div class="rank-title">D' + r.docId + ': ' + esc(r.title) + '</div>' +
        '<div class="rank-meta"><span>' + esc(r.code) + '</span><span>|d|=' + r.docLen + '</span><span class="' + shiftCls + '">vs TF-IDF: ' + shiftTxt + '</span></div></div>' +
        '<div class="rank-score" style="color:#6ee7b7;">' + fmt(r.bm25, 3) + '</div></div>';
    });
    $('rankBm25List').innerHTML = bm25Html;

    // Breakdown table (only rows where tf > 0, or first doc if none)
    var bRows = '';
    res.byBm25.forEach(function (r) {
      r.breakdown.forEach(function (bd) {
        if (bd.tf === 0) return;
        bRows += '<tr><td><b>D' + r.docId + '</b></td>' +
          '<td style="color:var(--accent);">' + esc(bd.term) + '</td>' +
          '<td class="num">' + bd.tf + '</td>' +
          '<td class="num">' + bd.df + '</td>' +
          '<td class="num">' + fmt(bd.lenRatio, 2) + '</td>' +
          '<td class="num">' + fmt(bd.bm25Idf, 3) + '</td>' +
          '<td class="num">' + fmt(bd.tfNorm, 3) + '</td>' +
          '<td class="num" style="color:#6ee7b7;font-weight:700;">' + fmt(bd.bm25Contrib, 3) + '</td>' +
          '<td class="num" style="color:#fde68a;">' + fmt(bd.tfidfContrib, 3) + '</td></tr>';
      });
    });
    $('rankBreakdownBody').innerHTML = bRows || '<tr><td colspan="9" class="muted">No matching query terms in corpus.</td></tr>';

    // Saturation SVG
    renderSaturationSvg(k1, b);
  }

  function renderSaturationSvg(k1, b) {
    var pts = E.computeSaturationCurve(k1, b, 1.0, 20);
    var W = 420, H = 260, padL = 44, padR = 16, padT = 20, padB = 34;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var maxY = Math.max(6, Math.ceil(k1 + 2.5));

    function sx(tf) { return padL + (tf / 20) * plotW; }
    function sy(v) { return padT + plotH - Math.min(1, v / maxY) * plotH; }

    var bmPath = pts.map(function (p, i) { return (i ? 'L' : 'M') + sx(p.tf).toFixed(1) + ',' + sy(p.bm25).toFixed(1); }).join(' ');
    var rawPath = pts.map(function (p, i) { return (i ? 'L' : 'M') + sx(p.tf).toFixed(1) + ',' + sy(p.rawTf * 0.55).toFixed(1); }).join(' ');
    var asymY = sy(k1 + 1);

    var svg = '';
    for (var g = 0; g <= 4; g++) {
      var gy = padT + (plotH * g) / 4;
      var val = maxY * (1 - g / 4);
      svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="#1e293b" stroke-dasharray="3 3"/>';
      svg += '<text x="' + (padL - 6) + '" y="' + (gy + 4) + '" fill="#94a3b8" font-size="10" text-anchor="end" font-family="monospace">' + val.toFixed(1) + '</text>';
    }
    for (var tx = 0; tx <= 20; tx += 5) {
      svg += '<text x="' + sx(tx) + '" y="' + (H - 12) + '" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace">' + tx + '</text>';
    }
    svg += '<line x1="' + padL + '" y1="' + asymY + '" x2="' + (W - padR) + '" y2="' + asymY + '" stroke="#34d399" stroke-dasharray="4 4" opacity="0.65"/>';
    svg += '<text x="' + (W - padR - 4) + '" y="' + (asymY - 5) + '" fill="#34d399" font-size="9.5" text-anchor="end" font-family="monospace">asymptote k1+1 = ' + fmt(k1 + 1, 2) + '</text>';
    svg += '<path d="' + rawPath + '" fill="none" stroke="#fbbf24" stroke-width="2.2" stroke-dasharray="5 3"/>';
    svg += '<path d="' + bmPath + '" fill="none" stroke="#34d399" stroke-width="2.8"/>';
    svg += '<text x="' + (padL + plotW / 2) + '" y="' + (H - 1) + '" fill="#cbd5e1" font-size="10" text-anchor="middle" font-family="monospace">Term Frequency (tf)</text>';
    // Legend
    svg += '<rect x="52" y="8" width="12" height="3" fill="#34d399"/><text x="68" y="13" fill="#cbd5e1" font-size="10" font-family="monospace">BM25 tfNorm</text>';
    svg += '<rect x="160" y="8" width="12" height="3" fill="#fbbf24"/><text x="176" y="13" fill="#cbd5e1" font-size="10" font-family="monospace">Raw TF (scaled)</text>';
    $('rankCurveSvg').innerHTML = svg;
  }

  /* --------------------------------------------------------------------------
     LAB 4: Hybrid Search (BM25 + Dense Vector + RRF)
     -------------------------------------------------------------------------- */
  function renderHybridLab() {
    var q = $('hybQuery').value;
    var k = parseInt($('hybK').value, 10);
    var wB = parseFloat($('hybWBm25').value);
    var wD = parseFloat($('hybWDense').value);

    $('hybKVal').textContent = k;
    $('hybWBm25Val').textContent = fmt(wB, 1);
    $('hybWDenseVal').textContent = fmt(wD, 1);

    var res = E.hybridSearchRRF(state.indexData, q, { k: k, wBm25: wB, wDense: wD });

    $('hybBm25List').innerHTML = res.bm25Ranked.map(function (r, idx) {
      return '<div class="rank-row' + (idx === 0 && r.bm25 > 0 ? ' top' : '') + '">' +
        '<div class="rank-num">#' + (idx + 1) + '</div>' +
        '<div class="rank-info"><div class="rank-title">D' + r.docId + ': ' + esc(r.title) + '</div>' +
        '<div class="rank-meta"><span>' + esc(r.code) + (r.codeHit ? ' · EXACT ID HIT' : '') + '</span></div></div>' +
        '<div class="rank-score" style="color:#fde68a;">' + fmt(r.bm25, 2) + '</div></div>';
    }).join('');

    $('hybDenseList').innerHTML = res.denseRanked.map(function (r, idx) {
      return '<div class="rank-row' + (idx === 0 ? ' top' : '') + '">' +
        '<div class="rank-num">#' + (idx + 1) + '</div>' +
        '<div class="rank-info"><div class="rank-title">D' + r.docId + ': ' + esc(r.title) + '</div>' +
        '<div class="rank-meta"><span>' + esc(r.code) + '</span></div></div>' +
        '<div class="rank-score" style="color:#d8b4fe;">' + fmt(r.cosine, 3) + '</div></div>';
    }).join('');

    $('hybRrfList').innerHTML = res.fused.map(function (r, idx) {
      return '<div class="rank-row' + (idx === 0 ? ' top' : '') + '">' +
        '<div class="rank-num">#' + (idx + 1) + '</div>' +
        '<div class="rank-info"><div class="rank-title">D' + r.docId + ': ' + esc(r.title) + '</div>' +
        '<div class="rank-meta"><span>B#' + r.bm25Rank + ' + D#' + r.denseRank + '</span></div></div>' +
        '<div class="rank-score" style="color:#6ee7b7;">' + fmt(r.rrfScore, 4) + '</div></div>';
    }).join('');

    $('hybBreakdownBody').innerHTML = res.fused.map(function (r) {
      return '<tr><td><b>#' + r.hybridRank + '</b></td>' +
        '<td>D' + r.docId + ' <span class="muted">(' + esc(r.code) + ')</span></td>' +
        '<td class="num">#' + r.bm25Rank + '</td>' +
        '<td class="num">#' + r.denseRank + '</td>' +
        '<td class="num" style="color:#fde68a;">' + fmt(r.bm25Rrf, 4) + '</td>' +
        '<td class="num" style="color:#d8b4fe;">' + fmt(r.denseRrf, 4) + '</td>' +
        '<td class="num" style="color:#6ee7b7;font-weight:700;">' + fmt(r.rrfScore, 4) + '</td>' +
        '<td class="num">' + fmt(r.linearScore, 3) + '</td></tr>';
    }).join('');

    var maxV = Math.max.apply(null, res.queryVector.concat([0.01]));
    $('hybConceptBars').innerHTML = res.dims.map(function (dim, i) {
      var val = res.queryVector[i];
      var pct = Math.min(100, (val / maxV) * 100);
      return '<div class="bar-row"><span class="bar-label">' + esc(dim) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
        '<span class="bar-val">' + fmt(val, 3) + '</span></div>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     LAB 5: PageRank Iterative Graph Solver
     -------------------------------------------------------------------------- */
  function renderPageRankLab() {
    var st = state.prState;
    var d = parseFloat($('prDamp').value);
    var allowLeak = $('prLeakToggle').checked;
    $('prDampVal').textContent = fmt(d, 2);

    $('prGraphTitle').textContent = st.name;
    $('prPresetDesc').textContent = st.desc;
    $('prStatusTag').textContent = st.converged ? ('Converged @ ' + st.iteration) : ('Iter ' + st.iteration);
    $('prStatusTag').className = 'tag ' + (st.converged ? 'ok' : 'warn');
    $('prSumTag').textContent = 'Σ = ' + fmt(st.sum, 6);
    $('prSumTag').className = 'tag ' + (Math.abs(st.sum - 1) < 1e-4 ? 'ok' : 'err');

    var topNode = st.nodes.slice().sort(function (a, b) { return st.ranks[b.id] - st.ranks[a.id]; })[0];
    $('prKpis').innerHTML =
      kpi('Iteration', st.iteration, st.converged ? 'L1 < 1e-6 reached' : 'power iteration active', 'accent') +
      kpi('Σ PageRank', fmt(st.sum, 6), Math.abs(st.sum - 1) < 1e-4 ? 'Valid distribution' : 'MASS LEAKING!', Math.abs(st.sum - 1) < 1e-4 ? 'ok' : 'err') +
      kpi('L1 Residual Δ', st.iteration ? st.l1Delta.toExponential(2) : '—', 'Σ |PRₜ₊₁ − PRₜ|', st.l1Delta < 1e-6 && st.iteration > 0 ? 'ok' : 'warn') +
      kpi('Top Authority', topNode ? topNode.label : '—', topNode ? fmt(st.ranks[topNode.id] * 100, 1) + '% share' : '', 'ok') +
      kpi('Dangling Mass', fmt(st.danglingMass, 4), allowLeak ? 'Leaked!' : 'Redistributed', st.danglingMass > 0 && allowLeak ? 'err' : '');

    // Build degree maps
    var outDeg = {}, inDeg = {}, nodeMap = {};
    st.nodes.forEach(function (n) { outDeg[n.id] = 0; inDeg[n.id] = 0; nodeMap[n.id] = n; });
    st.edges.forEach(function (e) { if (outDeg[e[0]] !== undefined) outDeg[e[0]]++; if (inDeg[e[1]] !== undefined) inDeg[e[1]]++; });

    // SVG graph
    var svg = '<defs><marker id="prArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/></marker></defs>';
    var edgeSet = new Set(st.edges.map(function (e) { return e[0] + '->' + e[1]; }));

    function nodeRadius(id) {
      return 19 + Math.min(26, (st.ranks[id] || 0) * st.nodes.length * 14);
    }

    st.edges.forEach(function (e) {
      var a = nodeMap[e[0]], b = nodeMap[e[1]];
      if (!a || !b) return;
      var dx = b.x - a.x, dy = b.y - a.y;
      var dist = Math.hypot(dx, dy) || 1;
      var ux = dx / dist, uy = dy / dist;
      var r1 = nodeRadius(a.id) + 2, r2 = nodeRadius(b.id) + 5;
      var hasRev = edgeSet.has(e[1] + '->' + e[0]);
      if (hasRev) {
        var nx = -uy * 16, ny = ux * 16;
        var cx = (a.x + b.x) / 2 + nx, cy = (a.y + b.y) / 2 + ny;
        var sx = a.x + ux * r1 + nx * 0.25, sy = a.y + uy * r1 + ny * 0.25;
        var ex = b.x - ux * r2 + nx * 0.25, ey = b.y - uy * r2 + ny * 0.25;
        svg += '<path d="M' + sx.toFixed(1) + ',' + sy.toFixed(1) + ' Q' + cx.toFixed(1) + ',' + cy.toFixed(1) + ' ' + ex.toFixed(1) + ',' + ey.toFixed(1) + '" fill="none" stroke="#475569" stroke-width="1.7" marker-end="url(#prArrow)"/>';
      } else {
        svg += '<line x1="' + (a.x + ux * r1).toFixed(1) + '" y1="' + (a.y + uy * r1).toFixed(1) + '" x2="' + (b.x - ux * r2).toFixed(1) + '" y2="' + (b.y - uy * r2).toFixed(1) + '" stroke="#475569" stroke-width="1.7" marker-end="url(#prArrow)"/>';
      }
    });

    st.nodes.forEach(function (n) {
      var r = nodeRadius(n.id);
      var isSel = state.prPendingSrc === n.id;
      var isDangling = outDeg[n.id] === 0;
      var stroke = isSel ? '#fbbf24' : (isDangling ? '#fb7185' : '#38bdf8');
      var fill = isDangling ? 'rgba(251,113,133,0.18)' : 'rgba(56,189,248,0.18)';
      svg += '<g class="pr-node" data-node="' + esc(n.id) + '">' +
        '<circle cx="' + n.x + '" cy="' + n.y + '" r="' + r.toFixed(1) + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (isSel ? 3 : 2) + '"/>' +
        '<text x="' + n.x + '" y="' + (n.y - 3) + '" fill="#f8fafc" font-size="11.5" font-weight="700" text-anchor="middle" font-family="sans-serif">' + esc(n.label) + '</text>' +
        '<text x="' + n.x + '" y="' + (n.y + 12) + '" fill="#7dd3fc" font-size="10.2" font-weight="700" text-anchor="middle" font-family="monospace">' + fmt(st.ranks[n.id], 3) + '</text>' +
        '</g>';
    });
    $('prSvg').innerHTML = svg;
    $('prSvg').querySelectorAll('.pr-node').forEach(function (g) {
      g.addEventListener('click', function () {
        var id = g.getAttribute('data-node');
        if (!state.prPendingSrc) {
          state.prPendingSrc = id;
          $('prEdgeHint').textContent = 'Source: ' + id + ' — click another node to toggle edge ' + id + ' → ?';
        } else if (state.prPendingSrc === id) {
          state.prPendingSrc = null;
          $('prEdgeHint').textContent = 'Click source node, then target node to toggle edge';
        } else {
          var src = state.prPendingSrc, dst = id;
          var idx = state.prState.edges.findIndex(function (e) { return e[0] === src && e[1] === dst; });
          if (idx >= 0) {
            state.prState.edges.splice(idx, 1);
            toast('Removed edge ' + src + ' → ' + dst, 'warn');
          } else {
            state.prState.edges.push([src, dst]);
            toast('Added edge ' + src + ' → ' + dst, 'ok');
          }
          state.prState.converged = false;
          state.prPendingSrc = null;
          $('prEdgeHint').textContent = 'Click source node, then target node to toggle edge';
        }
        renderPageRankLab();
      });
    });

    // Rank table
    var sorted = st.nodes.slice().sort(function (a, b) { return st.ranks[b.id] - st.ranks[a.id]; });
    var maxR = Math.max(0.01, sorted[0] ? st.ranks[sorted[0].id] : 1);
    $('prRankBody').innerHTML = sorted.map(function (n) {
      var val = st.ranks[n.id];
      var pct = Math.min(100, (val / maxR) * 100);
      return '<tr><td><b>' + esc(n.label) + '</b> <span class="muted">(' + esc(n.id) + ')</span>' + (outDeg[n.id] === 0 ? ' <span class="text-err">*dead</span>' : '') + '</td>' +
        '<td class="num">' + inDeg[n.id] + '/' + outDeg[n.id] + '</td>' +
        '<td class="num" style="color:#7dd3fc;font-weight:700;">' + fmt(val, 4) + '</td>' +
        '<td><div class="bar-track" style="height:8px;"><div class="bar-fill ok" style="width:' + pct.toFixed(1) + '%"></div></div></td></tr>';
    }).join('');

    // Convergence sparkline
    var hist = st.history;
    if (!hist.length) {
      $('prConvSvg').innerHTML = '<text x="180" y="65" fill="#94a3b8" font-size="11" text-anchor="middle" font-family="monospace">Click Step +1 or Converge to trace L1 residual Δ</text>';
    } else {
      var maxD = Math.max(1e-5, Math.max.apply(null, hist.map(function (h) { return h.delta; })));
      var pts = hist.map(function (h, i) {
        var x = 24 + (hist.length === 1 ? 160 : (i / (hist.length - 1)) * 320);
        var y = 100 - (h.delta / maxD) * 80;
        return (i ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
      $('prConvSvg').innerHTML =
        '<line x1="24" y1="100" x2="344" y2="100" stroke="#1e293b"/>' +
        '<path d="' + pts + '" fill="none" stroke="#38bdf8" stroke-width="2.2"/>' +
        '<text x="24" y="16" fill="#94a3b8" font-size="9.5" font-family="monospace">max Δ=' + maxD.toExponential(2) + '</text>' +
        '<text x="344" y="16" fill="#34d399" font-size="9.5" text-anchor="end" font-family="monospace">latest Δ=' + hist[hist.length - 1].delta.toExponential(2) + '</text>';
    }
  }

  /* --------------------------------------------------------------------------
     LAB 6: Fuzzy Search & Edit Distance DP Matrix
     -------------------------------------------------------------------------- */
  function renderFuzzyLab() {
    var typo = ($('fzTypo').value || '').trim();
    var target = ($('fzTarget').value || '').trim();
    var mode = $('fzMode').value;
    var minJac = parseFloat($('fzJac').value);
    $('fzJacVal').textContent = fmt(minJac, 2);

    var lev = E.levenshtein(typo, target);
    var dam = E.damerauLevenshtein(typo, target);
    var active = mode === 'levenshtein' ? lev : dam;

    var triA = E.extractTrigrams(typo);
    var triB = E.extractTrigrams(target);
    var jac = E.jaccardSimilarity(triA, triB);

    $('fzKpis').innerHTML =
      kpi('Levenshtein', lev.distance, 'ins / del / sub', 'warn') +
      kpi('Damerau-Lev', dam.distance, dam.transpositions + ' transposition(s)', 'ok') +
      kpi('Trigram Jaccard', fmt(jac, 3), 'boundary $word$', 'accent') +
      kpi('Active Ops', active.ops.length, mode === 'levenshtein' ? 'Standard DP' : 'Transposition-aware', '');

    $('fzMatrixTitle').textContent = (mode === 'levenshtein' ? 'Levenshtein' : 'Damerau-Levenshtein') + ' DP Matrix ("' + typo + '" → "' + target + '")';
    $('fzOpsTag').textContent = 'distance = ' + active.distance;

    // Matrix HTML
    var a = active.a, b = active.b;
    var tbl = '<table class="dp-tbl"><thead><tr><th></th><th>ε</th>';
    for (var j = 0; j < b.length; j++) tbl += '<th>' + esc(b[j]) + '</th>';
    tbl += '</tr></thead><tbody>';
    for (var i = 0; i <= a.length; i++) {
      tbl += '<tr><th>' + (i === 0 ? 'ε' : esc(a[i - 1])) + '</th>';
      for (var c = 0; c <= b.length; c++) {
        var isFinal = (i === a.length && c === b.length);
        var onPath = !!active.path[i + ',' + c];
        var cls = isFinal ? 'dp-final' : (onPath ? 'dp-path' : '');
        tbl += '<td class="' + cls + '">' + active.dp[i][c] + '</td>';
      }
      tbl += '</tr>';
    }
    tbl += '</tbody></table>';
    $('fzMatrixWrap').innerHTML = tbl;

    $('fzOpsChips').innerHTML = active.ops.map(function (op) {
      var cls = op[0] === '=' ? 'ok' : (op[0] === '⇄' ? 'purple' : (op[0] === '-' ? 'err' : 'warn'));
      return '<span class="chip ' + cls + '">' + esc(op) + '</span>';
    }).join('');

    // Corpus vocabulary suggestions
    var vocab = state.indexData.terms.map(function (term) {
      return { term: term, freq: state.indexData.index[term].totalTf };
    });
    var sug = E.suggestSpelling(typo, vocab, { mode: mode, minJaccard: minJac, limit: 12 });
    $('fzFilterTag').textContent = sug.filteredCount + ' / ' + sug.totalVocab + ' checked';
    $('fzTriChips').innerHTML = sug.queryTrigrams.map(function (g) { return '<span class="chip muted">' + esc(g) + '</span>'; }).join('');

    $('fzSuggestBody').innerHTML = sug.suggestions.map(function (s) {
      return '<tr style="cursor:pointer;" data-pick="' + esc(s.term) + '">' +
        '<td style="color:#f8fafc;font-weight:700;">' + esc(s.term) + '</td>' +
        '<td class="num" style="color:' + (s.distance <= 1 ? '#6ee7b7' : '#fde68a') + ';font-weight:700;">' + s.distance + '</td>' +
        '<td class="num">' + fmt(s.jaccard, 3) + '</td>' +
        '<td class="num">' + s.freq + '</td></tr>';
    }).join('') || '<tr><td colspan="4" class="muted">No candidates passed Jaccard threshold.</td></tr>';

    $('fzSuggestBody').querySelectorAll('tr[data-pick]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        $('fzTarget').value = tr.getAttribute('data-pick');
        renderFuzzyLab();
      });
    });
  }

  /* --------------------------------------------------------------------------
     LAB 7: Evaluation Metrics (P@K, R@K, MRR, MAP, DCG/NDCG)
     -------------------------------------------------------------------------- */
  function renderEvalLab() {
    var k = parseInt($('evK').value, 10);
    var thresh = parseInt($('evThresh').value, 10);
    var totalRel = Math.max(1, parseInt($('evTotalRel').value, 10) || 1);
    $('evKVal').textContent = k;
    $('evQueryTag').textContent = '"' + state.evalQuery + '"';

    var m = E.computeEvalMetrics(state.evalDocs, k, { relThreshold: thresh, totalRelevant: totalRel });
    // Multi-query MAP suite using current graded list + two fixed baselines
    var suiteMap = E.computeMAP([
      { docs: state.evalDocs, totalRelevant: m.totalRelevant },
      { docs: E.EVAL_PRESETS.ideal.docs, totalRelevant: E.EVAL_PRESETS.ideal.totalRelevant },
      { docs: E.EVAL_PRESETS.swapped.docs, totalRelevant: E.EVAL_PRESETS.swapped.totalRelevant }
    ], k, { relThreshold: thresh });

    $('evMapTag').textContent = 'MAP@' + k + ' = ' + fmt(suiteMap, 3);

    $('evKpis').innerHTML =
      kpi('Precision@' + k, fmt(m.precisionAtK, 3), m.relHits + ' / ' + k + ' relevant', m.precisionAtK >= 0.6 ? 'ok' : 'warn') +
      kpi('Recall@' + k, fmt(m.recallAtK, 3), m.relHits + ' / ' + m.totalRelevant + ' found', m.recallAtK >= 0.7 ? 'ok' : 'warn') +
      kpi('MRR', fmt(m.mrr, 3), m.firstRelRank ? ('1st hit @ #' + m.firstRelRank) : 'No hit', m.mrr >= 0.5 ? 'ok' : 'err') +
      kpi('AP@' + k, fmt(m.ap, 3), 'MAP suite: ' + fmt(suiteMap, 3), 'accent') +
      kpi('NDCG@' + k, fmt(m.ndcg, 3), 'DCG ' + fmt(m.dcg, 2) + ' / ' + fmt(m.idcg, 2), m.ndcg >= 0.999 ? 'ok' : (m.ndcg >= 0.8 ? 'accent' : 'warn'));

    // Build rows for all docs (highlight cutoff K)
    var rows = '';
    state.evalDocs.forEach(function (doc, idx) {
      var rank = idx + 1;
      var inK = rank <= k;
      var rowInfo = m.rows[idx];
      var gain = Math.pow(2, doc.rel) - 1;
      var dcgTerm = inK ? rowInfo.dcgTerm : (gain / Math.log2(rank + 1));
      var btns = [0, 1, 2, 3].map(function (g) {
        return '<button class="rel-btn' + (doc.rel === g ? (' active-' + g) : '') + '" data-ev-idx="' + idx + '" data-ev-g="' + g + '">' + g + '</button>';
      }).join('');
      rows += '<tr style="' + (inK ? '' : 'opacity:0.55;') + '">' +
        '<td><b>#' + rank + '</b>' + (inK ? '' : ' <span class="muted small">&gt;K</span>') + '</td>' +
        '<td><b>' + esc(doc.id) + '</b> ' + esc(doc.title) + '</td>' +
        '<td><div class="rel-grp">' + btns + '</div></td>' +
        '<td class="num">' + gain + '</td>' +
        '<td class="num">' + fmt(dcgTerm, 3) + '</td>' +
        '<td class="num">' + (inK ? fmt(rowInfo.pAtR, 3) : '—') + '</td>' +
        '<td style="white-space:nowrap;">' +
        '<button class="btn btn-ghost btn-xs" data-mv="' + idx + '" data-dir="-1"' + (idx === 0 ? ' disabled' : '') + '>&uarr;</button> ' +
        '<button class="btn btn-ghost btn-xs" data-mv="' + idx + '" data-dir="1"' + (idx === state.evalDocs.length - 1 ? ' disabled' : '') + '>&darr;</button>' +
        '</td></tr>';
    });
    $('evTableBody').innerHTML = rows;

    $('evTableBody').querySelectorAll('.rel-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-ev-idx'), 10);
        var g = parseInt(btn.getAttribute('data-ev-g'), 10);
        state.evalDocs[idx].rel = g;
        renderEvalLab();
      });
    });
    $('evTableBody').querySelectorAll('button[data-mv]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-mv'), 10);
        var dir = parseInt(btn.getAttribute('data-dir'), 10);
        var j = idx + dir;
        if (j < 0 || j >= state.evalDocs.length) return;
        var tmp = state.evalDocs[idx];
        state.evalDocs[idx] = state.evalDocs[j];
        state.evalDocs[j] = tmp;
        renderEvalLab();
      });
    });

    var metricBars = [
      { lbl: 'Precision@' + k, val: m.precisionAtK, cls: '' },
      { lbl: 'Recall@' + k, val: m.recallAtK, cls: 'ok' },
      { lbl: 'F1@' + k, val: m.f1AtK, cls: '' },
      { lbl: 'MRR', val: m.mrr, cls: 'warn' },
      { lbl: 'AP@' + k, val: m.ap, cls: '' },
      { lbl: 'MAP (3-query)', val: suiteMap, cls: '' },
      { lbl: 'NDCG@' + k, val: m.ndcg, cls: m.ndcg >= 0.99 ? 'ok' : 'warn' }
    ];
    $('evBars').innerHTML = metricBars.map(function (b) {
      return '<div class="bar-row"><span class="bar-label">' + esc(b.lbl) + '</span>' +
        '<div class="bar-track"><div class="bar-fill ' + b.cls + '" style="width:' + (b.val * 100).toFixed(1) + '%"></div></div>' +
        '<span class="bar-val">' + fmt(b.val, 3) + '</span></div>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     LAB 8: Search Architecture & Autocomplete Trie
     -------------------------------------------------------------------------- */
  function renderArchLab() {
    if (!state.trie) state.trie = E.buildPrefixTrie(state.queries);
    var prefix = $('trInput').value;
    var wRec = parseFloat($('trWRec').value);
    var wFreq = Math.max(0.05, 1 - wRec);
    $('trWRecVal').textContent = fmt(wRec, 2);
    $('trStatsTag').textContent = state.trie.nodeCount + ' trie nodes';

    var res = E.searchPrefixTrie(state.trie, prefix, { wFreq: wFreq, wRecency: wRec, limit: 8 });
    $('trPathBox').className = 'callout ' + (res.found ? 'ok' : 'warn');
    $('trPathBox').innerHTML = '<strong>Trie Lookup:</strong> <code>' + res.trieSteps + ' steps</code> vs <code>' + res.linearComparisons + '</code> linear scans &nbsp;·&nbsp; Matched: <strong>' + (res.matchedTotal || 0) + '</strong> queries';

    if (!res.results.length) {
      $('trResults').innerHTML = '<div class="ac-row"><span class="muted">No prefix match in trie. Try inserting it below!</span></div>';
    } else {
      $('trResults').innerHTML = res.results.map(function (r) {
        var preLen = res.prefix.length;
        var highlighted = preLen > 0
          ? '<span class="ac-match">' + esc(r.q.slice(0, preLen)) + '</span>' + esc(r.q.slice(preLen))
          : esc(r.q);
        return '<div class="ac-row" data-ac="' + esc(r.q) + '">' +
          '<span>' + highlighted + ' <span class="tag">' + esc(r.cat) + '</span></span>' +
          '<span class="mono small" style="color:#6ee7b7;">' + fmt(r.score, 2) + ' <span class="muted">(' + r.freq + '×, ' + r.recencyDays + 'd)</span></span></div>';
      }).join('');
      $('trResults').querySelectorAll('.ac-row[data-ac]').forEach(function (row) {
        row.addEventListener('click', function () {
          $('trInput').value = row.getAttribute('data-ac');
          renderArchLab();
        });
      });
    }

    // Pipeline latency estimator
    var docsM = parseInt($('archDocs').value, 10);
    var shards = parseInt($('archShards').value, 10);
    var rep = parseInt($('archRep').value, 10);
    var rerankK = parseInt($('archRerank').value, 10);
    $('archDocsVal').textContent = docsM + 'M';
    $('archShardsVal').textContent = shards;
    $('archRepVal').textContent = rep + '×';
    $('archRerankVal').textContent = rerankK;

    var b = E.estimatePipelineBudget({ docsMillions: docsM, shards: shards, replicas: rep, rerankK: rerankK });
    $('archP95Tag').textContent = 'p95 ≈ ' + fmt(b.totalP95, 1) + ' ms';
    $('archRamNote').innerHTML = 'Cluster estimate: <strong>' + fmt(b.docsPerShardM, 1) + 'M docs/shard</strong> · Inverted <strong>' + fmt(b.indexGb, 1) + ' GB</strong> + HNSW <strong>' + fmt(b.vectorGb, 1) + ' GB</strong> · Working RAM ≈ <strong>' + fmt(b.clusterRamGb, 1) + ' GB</strong>.';

    var maxMs = Math.max(40, b.totalP50 * 0.9);
    var stages = [
      { lbl: 'Parse / Analyze', ms: b.parseMs, cls: '' },
      { lbl: 'BM25 Shard Scan', ms: b.bm25ShardMs, cls: 'warn' },
      { lbl: 'HNSW Vector ANN', ms: b.hnswShardMs, cls: '' },
      { lbl: 'Scatter-Gather Net', ms: b.scatterNetMs, cls: '' },
      { lbl: 'RRF Rank Merge', ms: b.rrfMergeMs, cls: 'ok' },
      { lbl: 'Cross-Enc Rerank', ms: b.rerankMs, cls: 'err' }
    ];
    $('archBudgetBars').innerHTML = stages.map(function (s) {
      return '<div class="bar-row"><span class="bar-label">' + esc(s.lbl) + '</span>' +
        '<div class="bar-track"><div class="bar-fill ' + s.cls + '" style="width:' + Math.min(100, (s.ms / maxMs) * 100).toFixed(1) + '%"></div></div>' +
        '<span class="bar-val">' + fmt(s.ms, 1) + ' ms</span></div>';
    }).join('');

    // Pipeline SVG
    renderPipelineSvg(b);
  }

  function renderPipelineSvg(b) {
    var nodes = [
      { x: 18, y: 65, w: 132, h: 86, title: 'Crawler / Ingest', sub: b.docsMillions + 'M docs', meta: 'NRT Segments', color: '#38bdf8' },
      { x: 176, y: 65, w: 132, h: 86, title: 'Analyzer', sub: 'Tokenize + Stem', meta: fmt(b.parseMs, 1) + ' ms', color: '#818cf8' },
      { x: 334, y: 20, w: 158, h: 74, title: 'Inverted Index', sub: b.shards + ' Shards × ' + b.replicas + 'R', meta: fmt(b.bm25ShardMs, 1) + ' ms BM25', color: '#fbbf24' },
      { x: 334, y: 122, w: 158, h: 74, title: 'HNSW Vectors', sub: fmt(b.vectorGb, 1) + ' GB int8', meta: fmt(b.hnswShardMs, 1) + ' ms ANN', color: '#c084fc' },
      { x: 520, y: 65, w: 140, h: 86, title: 'Scatter-Gather', sub: 'Coordinator', meta: '+' + fmt(b.scatterNetMs, 1) + ' ms net', color: '#38bdf8' },
      { x: 686, y: 65, w: 130, h: 86, title: 'RRF Fusion', sub: 'k = 60 merge', meta: fmt(b.rrfMergeMs, 1) + ' ms', color: '#34d399' },
      { x: 842, y: 65, w: 122, h: 86, title: 'Reranker', sub: 'Top-' + b.rerankK + ' CE', meta: fmt(b.rerankMs, 1) + ' ms', color: '#fb7185' }
    ];

    var svg = '<defs><marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 L10 5 L0 9 z" fill="#475569"/></marker></defs>';
    var links = [
      [150, 108, 176, 108],
      [308, 92, 334, 57],
      [308, 124, 334, 159],
      [492, 57, 520, 92],
      [492, 159, 520, 124],
      [660, 108, 686, 108],
      [816, 108, 842, 108]
    ];
    links.forEach(function (l) {
      svg += '<line x1="' + l[0] + '" y1="' + l[1] + '" x2="' + l[2] + '" y2="' + l[3] + '" stroke="#475569" stroke-width="2" marker-end="url(#arw)"/>';
    });
    nodes.forEach(function (n) {
      svg += '<rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="8" fill="#0d131f" stroke="' + n.color + '" stroke-width="1.8"/>' +
        '<text x="' + (n.x + n.w / 2) + '" y="' + (n.y + 26) + '" fill="#f8fafc" font-size="12" font-weight="700" text-anchor="middle" font-family="sans-serif">' + esc(n.title) + '</text>' +
        '<text x="' + (n.x + n.w / 2) + '" y="' + (n.y + 47) + '" fill="#cbd5e1" font-size="10.5" text-anchor="middle" font-family="monospace">' + esc(n.sub) + '</text>' +
        '<text x="' + (n.x + n.w / 2) + '" y="' + (n.y + 66) + '" fill="' + n.color + '" font-size="10.5" font-weight="700" text-anchor="middle" font-family="monospace">' + esc(n.meta) + '</text>';
    });
    svg += '<text x="490" y="212" fill="#94a3b8" font-size="10.5" text-anchor="middle" font-family="monospace">Total Query Budget → p50 ≈ ' + fmt(b.totalP50, 1) + ' ms · p95 ≈ ' + fmt(b.totalP95, 1) + ' ms</text>';
    $('archSvg').innerHTML = svg;
  }

  /* --------------------------------------------------------------------------
     Tutorial Modal (18 Lessons, localStorage progress)
     -------------------------------------------------------------------------- */
  function renderTutorial() {
    if (!TUT.length) return;
    var doneCount = TUT.filter(function (l) { return !!state.tutDone[l.id]; }).length;
    $('tutProgFill').style.width = ((doneCount / TUT.length) * 100).toFixed(1) + '%';
    $('tutProgText').textContent = doneCount + ' / ' + TUT.length + ' done';
    $('tutMeta').textContent = (state.tutIdx + 1) + ' / ' + TUT.length;

    $('tutNavList').innerHTML = TUT.map(function (l, i) {
      var done = state.tutDone[l.id] ? '<span class="tut-done-dot">&#10003;</span>' : '';
      return '<button class="tut-nav-item' + (i === state.tutIdx ? ' active' : '') + '" data-tidx="' + i + '">' +
        '<span class="tut-nav-title">' + (i + 1) + '. ' + esc(l.title) + done + '</span>' +
        '<span class="tut-nav-badge">' + esc(l.level) + ' · ' + esc(l.lab.toUpperCase()) + '</span></button>';
    }).join('');
    $('tutNavList').querySelectorAll('.tut-nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tutIdx = parseInt(btn.getAttribute('data-tidx'), 10);
        renderTutorial();
      });
    });

    var lesson = TUT[state.tutIdx];
    var isDone = !!state.tutDone[lesson.id];
    $('tutContent').innerHTML =
      '<span class="tag ' + (lesson.level === 'Beginner' ? 'ok' : (lesson.level === 'Intermediate' ? 'warn' : 'purple')) + '">' + esc(lesson.level) + '</span>' +
      '<h3>' + esc(lesson.title) + '</h3>' + lesson.html +
      '<div class="tut-done-bar">' +
      '<label class="check-row"><input type="checkbox" id="tutDoneChk"' + (isDone ? ' checked' : '') + ' /> Mark lesson completed</label>' +
      '<span class="muted small">Progress saved locally in browser</span></div>';
    $('tutContent').scrollTop = 0;

    $('tutDoneChk').addEventListener('change', function () {
      state.tutDone[lesson.id] = this.checked;
      saveTutDone();
      renderTutorial();
    });
    $('tutPrev').disabled = state.tutIdx === 0;
    $('tutNext').disabled = state.tutIdx === TUT.length - 1;
  }

  /* --------------------------------------------------------------------------
     Reference Modal
     -------------------------------------------------------------------------- */
  function renderReference() {
    var q = ($('refSearch').value || '').toLowerCase().trim();
    var matchedRows = 0;
    var html = '';
    REF.forEach(function (sec) {
      var rows = sec.rows.filter(function (r) {
        if (!q) return true;
        return sec.section.toLowerCase().indexOf(q) !== -1 || r.some(function (c) { return String(c).toLowerCase().indexOf(q) !== -1; });
      });
      if (!rows.length) return;
      matchedRows += rows.length;
      html += '<div><div class="ref-section-title">' + esc(sec.section) + '</div><div class="table-wrap"><table class="mono-table"><thead><tr>' +
        sec.headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' +
        rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table></div></div>';
    });
    $('refBody').innerHTML = html || '<div class="muted">No matching reference entries.</div>';
    $('refCount').textContent = matchedRows + ' entries';
  }

  /* --------------------------------------------------------------------------
     Command Palette (Ctrl+K)
     -------------------------------------------------------------------------- */
  function buildPaletteItems(q) {
    var s = (q || '').toLowerCase().trim();
    var items = [];
    VIEWS.forEach(function (v) { items.push({ kind: 'view', id: v.id, title: v.label, cat: v.cat }); });
    TUT.forEach(function (l, idx) { items.push({ kind: 'tut', idx: idx, title: l.title, cat: 'Lesson · ' + l.level }); });
    REF.forEach(function (sec) { items.push({ kind: 'ref', query: sec.section, title: sec.section, cat: 'Reference' }); });
    if (!s) return items;
    return items.filter(function (it) {
      return it.title.toLowerCase().indexOf(s) !== -1 || it.cat.toLowerCase().indexOf(s) !== -1;
    });
  }

  function renderPalette() {
    state.palItems = buildPaletteItems($('palInput').value);
    if (state.palIdx >= state.palItems.length) state.palIdx = 0;
    $('palList').innerHTML = state.palItems.slice(0, 20).map(function (it, i) {
      return '<button class="pal-item' + (i === state.palIdx ? ' active' : '') + '" data-pidx="' + i + '">' +
        '<span>' + esc(it.title) + '</span><span class="pal-cat">' + esc(it.cat) + '</span></button>';
    }).join('') || '<div class="muted small" style="padding:10px;">No matches.</div>';
    $('palList').querySelectorAll('.pal-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activatePaletteItem(state.palItems[parseInt(btn.getAttribute('data-pidx'), 10)]);
      });
    });
  }

  function activatePaletteItem(it) {
    if (!it) return;
    closeModal('palModal');
    if (it.kind === 'view') {
      switchView(it.id);
    } else if (it.kind === 'tut') {
      state.tutIdx = it.idx;
      renderTutorial();
      openModal('tutModal');
    } else if (it.kind === 'ref') {
      $('refSearch').value = it.query;
      renderReference();
      openModal('refModal');
    }
  }

  /* --------------------------------------------------------------------------
     Wire Event Listeners
     -------------------------------------------------------------------------- */
  function init() {
    rebuildIndex();

    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () { switchView(btn.getAttribute('data-view')); });
    });
    $('btnToggleNav').addEventListener('click', function () {
      $('sidebar').classList.toggle('is-collapsed');
    });

    // Modals
    $('btnTutorial').addEventListener('click', function () { renderTutorial(); openModal('tutModal'); });
    $('btnRef').addEventListener('click', function () { renderReference(); openModal('refModal'); $('refSearch').focus({ preventScroll: true }); });
    $('btnPalette').addEventListener('click', function () { $('palInput').value = ''; state.palIdx = 0; renderPalette(); openModal('palModal'); $('palInput').focus({ preventScroll: true }); });

    document.querySelectorAll('[data-close]').forEach(function (btn) {
      btn.addEventListener('click', function () { closeModal(btn.getAttribute('data-close')); });
    });
    document.querySelectorAll('.modal-backdrop').forEach(function (bg) {
      bg.addEventListener('click', function (ev) { if (ev.target === bg) bg.classList.add('hidden'); });
    });

    $('tutPrev').addEventListener('click', function () { if (state.tutIdx > 0) { state.tutIdx--; renderTutorial(); } });
    $('tutNext').addEventListener('click', function () { if (state.tutIdx < TUT.length - 1) { state.tutIdx++; renderTutorial(); } });
    $('tutOpenLab').addEventListener('click', function () {
      var lesson = TUT[state.tutIdx];
      closeModal('tutModal');
      if (lesson && lesson.lab) switchView(lesson.lab);
    });
    $('tutResetProg').addEventListener('click', function () {
      state.tutDone = {};
      saveTutDone();
      renderTutorial();
      toast('Tutorial progress reset', 'warn');
    });

    $('refSearch').addEventListener('input', renderReference);
    $('palInput').addEventListener('input', function () { state.palIdx = 0; renderPalette(); });
    $('palInput').addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); state.palIdx = Math.min(state.palItems.length - 1, state.palIdx + 1); renderPalette(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); state.palIdx = Math.max(0, state.palIdx - 1); renderPalette(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); activatePaletteItem(state.palItems[state.palIdx]); }
    });

    // Global shortcuts
    document.addEventListener('keydown', function (ev) {
      var tag = ev.target && ev.target.tagName;
      var inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        $('palInput').value = '';
        state.palIdx = 0;
        renderPalette();
        openModal('palModal');
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (ev.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach(closeModal);
        return;
      }
      if (inField) return;
      if (ev.key === '?') {
        ev.preventDefault();
        renderReference();
        openModal('refModal');
        $('refSearch').focus({ preventScroll: true });
        return;
      }
      var num = parseInt(ev.key, 10);
      if (num >= 1 && num <= VIEWS.length) switchView(VIEWS[num - 1].id);
    });

    // Lab 1 controls
    ['optLower', 'optPunct', 'optStops', 'optStem'].forEach(function (id) {
      $(id).addEventListener('change', function () {
        state.analysisOpts = {
          lowercase: $('optLower').checked,
          stripPunct: $('optPunct').checked,
          stopWords: $('optStops').checked,
          stemming: $('optStem').checked
        };
        refreshAllCorpusDependent();
      });
    });
    $('idxFilter').addEventListener('input', renderIndexLab);
    ['docTitleInput', 'docCodeInput', 'docTextInput'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        var doc = state.corpus.find(function (d) { return d.id === state.selectedDocId; });
        if (!doc) return;
        doc.title = $('docTitleInput').value;
        doc.code = $('docCodeInput').value;
        doc.text = $('docTextInput').value;
        refreshAllCorpusDependent();
      });
    });
    $('idxAddDoc').addEventListener('click', function () {
      var nextId = state.corpus.reduce(function (mx, d) { return Math.max(mx, d.id); }, 0) + 1;
      state.corpus.push({
        id: nextId,
        title: 'Custom Document ' + nextId,
        tag: 'Custom',
        code: 'DOC-' + nextId,
        text: 'Custom search engine document covering inverted index postings, BM25 ranking saturation, and vector similarity.'
      });
      state.selectedDocId = nextId;
      refreshAllCorpusDependent();
      toast('Added D' + nextId, 'ok');
    });
    $('idxDeleteDoc').addEventListener('click', function () {
      if (state.corpus.length <= 2) { toast('Keep at least 2 documents', 'warn'); return; }
      state.corpus = state.corpus.filter(function (d) { return d.id !== state.selectedDocId; });
      state.selectedDocId = state.corpus[0].id;
      refreshAllCorpusDependent();
      toast('Document removed', 'warn');
    });
    $('idxResetCorpus').addEventListener('click', function () {
      state.corpus = E.DEFAULT_CORPUS.map(function (d) { return Object.assign({}, d); });
      state.selectedDocId = 1;
      refreshAllCorpusDependent();
      toast('Default 8-doc CS corpus restored', 'ok');
    });

    // Lab 2 controls
    $('qryRunBtn').addEventListener('click', renderQueryLab);
    $('qryInput').addEventListener('input', renderQueryLab);
    document.querySelectorAll('[data-qry]').forEach(function (btn) {
      btn.addEventListener('click', function () { $('qryInput').value = btn.getAttribute('data-qry'); renderQueryLab(); });
    });

    // Lab 3 controls
    ['rankQuery', 'rankK1', 'rankB', 'rankSublinear'].forEach(function (id) {
      $(id).addEventListener('input', renderRankLab);
      $(id).addEventListener('change', renderRankLab);
    });
    document.querySelectorAll('[data-rankq]').forEach(function (btn) {
      btn.addEventListener('click', function () { $('rankQuery').value = btn.getAttribute('data-rankq'); renderRankLab(); });
    });

    // Lab 4 controls
    ['hybQuery', 'hybK', 'hybWBm25', 'hybWDense'].forEach(function (id) {
      $(id).addEventListener('input', renderHybridLab);
    });
    document.querySelectorAll('[data-hybq]').forEach(function (btn) {
      btn.addEventListener('click', function () { $('hybQuery').value = btn.getAttribute('data-hybq'); renderHybridLab(); });
    });

    // Lab 5 controls
    $('prPreset').addEventListener('change', function () {
      state.prState = E.initPageRankState($('prPreset').value);
      state.prPendingSrc = null;
      renderPageRankLab();
    });
    $('prDamp').addEventListener('input', renderPageRankLab);
    $('prLeakToggle').addEventListener('change', renderPageRankLab);
    $('prStepBtn').addEventListener('click', function () {
      state.prState = E.stepPageRank(state.prState, { damping: parseFloat($('prDamp').value), allowLeak: $('prLeakToggle').checked });
      renderPageRankLab();
    });
    $('prStep10Btn').addEventListener('click', function () {
      var opts = { damping: parseFloat($('prDamp').value), allowLeak: $('prLeakToggle').checked };
      for (var i = 0; i < 10; i++) state.prState = E.stepPageRank(state.prState, opts);
      renderPageRankLab();
    });
    $('prConvBtn').addEventListener('click', function () {
      state.prState = E.convergePageRank(state.prState, { damping: parseFloat($('prDamp').value), allowLeak: $('prLeakToggle').checked, maxIter: 200 });
      renderPageRankLab();
      toast('Converged in ' + state.prState.iteration + ' iterations', 'ok');
    });
    $('prResetBtn').addEventListener('click', function () {
      state.prState = E.initPageRankState($('prPreset').value);
      state.prPendingSrc = null;
      renderPageRankLab();
    });

    // Lab 6 controls
    ['fzTypo', 'fzTarget', 'fzMode', 'fzJac'].forEach(function (id) {
      $(id).addEventListener('input', renderFuzzyLab);
      $(id).addEventListener('change', renderFuzzyLab);
    });
    document.querySelectorAll('[data-fz]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pair = btn.getAttribute('data-fz').split('|');
        $('fzTypo').value = pair[0];
        $('fzTarget').value = pair[1];
        renderFuzzyLab();
      });
    });

    // Lab 7 controls
    $('evPreset').addEventListener('change', function () {
      var p = E.EVAL_PRESETS[$('evPreset').value] || E.EVAL_PRESETS.near_ideal;
      state.evalDocs = p.docs.map(function (d) { return Object.assign({}, d); });
      state.evalQuery = p.query;
      state.evalTotalRel = p.totalRelevant;
      $('evTotalRel').value = p.totalRelevant;
      renderEvalLab();
    });
    ['evK', 'evThresh', 'evTotalRel'].forEach(function (id) {
      $(id).addEventListener('input', renderEvalLab);
      $(id).addEventListener('change', renderEvalLab);
    });

    // Lab 8 controls
    ['trInput', 'trWRec', 'archDocs', 'archShards', 'archRep', 'archRerank'].forEach(function (id) {
      $(id).addEventListener('input', renderArchLab);
    });
    document.querySelectorAll('[data-pref]').forEach(function (btn) {
      btn.addEventListener('click', function () { $('trInput').value = btn.getAttribute('data-pref'); renderArchLab(); });
    });
    $('trAddBtn').addEventListener('click', function () {
      var q = ($('trNewQ').value || '').trim().toLowerCase();
      var freq = Math.max(1, parseInt($('trNewFreq').value, 10) || 500);
      if (!q) { toast('Enter a query string first', 'warn'); return; }
      state.queries.push({ q: q, freq: freq, recencyDays: 0, cat: 'Custom' });
      state.trie = E.buildPrefixTrie(state.queries);
      $('trNewQ').value = '';
      $('trInput').value = q.slice(0, Math.min(3, q.length));
      renderArchLab();
      toast('Inserted "' + q + '" into trie', 'ok');
    });

    // Initial render of all 8 labs
    renderIndexLab();
    renderQueryLab();
    renderRankLab();
    renderHybridLab();
    renderPageRankLab();
    renderFuzzyLab();
    renderEvalLab();
    renderArchLab();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
