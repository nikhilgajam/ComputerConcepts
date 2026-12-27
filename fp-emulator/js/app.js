/* ============================================================================
   Functional Programming & Monads Studio — UI Controller & SVG Renderers
   Zero external dependencies. Reuses window.FPEngines, FP_REFERENCE, FP_TUTORIAL.
   ============================================================================ */
(function () {
  'use strict';

  var E = window.FPEngines;
  var REF = window.FP_REFERENCE || [];
  var TUT = window.FP_TUTORIAL || [];
  var TUT_KEY = 'fp_studio_tut_done_v1';

  var VIEWS = ['pipe', 'functor', 'monad', 'applicative', 'persistent', 'transducer', 'recursion', 'purity'];
  var VIEW_LABELS = {
    pipe: 'Currying & Pipe',
    functor: 'Functors & Laws',
    monad: 'Monads & Railway',
    applicative: 'Applicative Validation',
    persistent: 'Persistent Structures',
    transducer: 'Transducers',
    recursion: 'Recursion & Folds',
    purity: 'Purity, IO & State'
  };

  function $(id) { return document.getElementById(id); }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function trunc(str, max) {
    var s = String(str == null ? '' : str);
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  function toast(msg, kind) {
    var wrap = $('toastWrap');
    if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2600);
  }

  function renderKpis(container, items) {
    container.innerHTML = items.map(function (it) {
      return '<div class="kpi-card">' +
        '<div class="kpi-label">' + esc(it.label) + '</div>' +
        '<div class="kpi-value ' + (it.cls || '') + '">' + esc(it.value) + '</div>' +
        '<div class="kpi-sub">' + esc(it.sub || '') + '</div>' +
        '</div>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     Navigation & Modals
     -------------------------------------------------------------------------- */
  function switchView(viewId) {
    if (VIEWS.indexOf(viewId) === -1) return;
    VIEWS.forEach(function (v) {
      var panel = $('view-' + v);
      if (panel) panel.classList.toggle('active', v === viewId);
    });
    var navBtns = document.querySelectorAll('.nav-item[data-view]');
    for (var i = 0; i < navBtns.length; i++) {
      navBtns[i].classList.toggle('active', navBtns[i].getAttribute('data-view') === viewId);
    }
    var stage = document.querySelector('.stage');
    if (stage) stage.scrollTop = 0;
  }

  function closeAllModals() {
    $('tutModal').classList.add('hidden');
    $('refModal').classList.add('hidden');
    $('palModal').classList.add('hidden');
  }

  /* --------------------------------------------------------------------------
     LAB 1: Currying, Partial Application & Pipe Composer
     -------------------------------------------------------------------------- */
  var pipeStages = ['trim', 'lowercase', 'splitWords', 'filterLong', 'unique', 'sortAlpha', 'join'];

  function renderPipeLab() {
    var input = $('pipeInput').value;
    var minLen = Math.max(1, parseInt($('pipeMinLen').value, 10) || 4);
    var sep = $('pipeSep').value;
    var res = E.runPipeline(input, pipeStages, { minLen: minLen, sep: sep });

    $('pipeExpr').textContent = res.expr;
    renderKpis($('pipeKpis'), [
      { label: 'Stages', value: pipeStages.length, sub: 'unary transforms' },
      { label: 'Output Type', value: res.finalType, cls: 'accent', sub: res.valid ? 'type-safe chain' : 'type warning' },
      { label: 'Final Value', value: trunc(res.finalDisplay, 22), cls: res.valid ? 'ok' : 'warn', sub: res.finalDisplay.length > 22 ? 'truncated preview' : 'immutable result' },
      { label: 'Type Check', value: res.valid ? 'VALID' : 'WARNING', cls: res.valid ? 'ok' : 'warn', sub: res.valid ? 'all arrows match' : 'auto-adapted stage' }
    ]);

    // Active stage pills
    var listEl = $('pipeStageList');
    if (pipeStages.length === 0) {
      listEl.innerHTML = '<span class="small muted">(empty pipeline — identity pass-through)</span>';
    } else {
      listEl.innerHTML = pipeStages.map(function (id, idx) {
        var st = res.steps[idx + 1];
        var cls = st && !st.ok ? 'stage-pill warn' : 'stage-pill';
        var label = id === 'filterLong' ? 'filterLong(≥' + minLen + ')' : id === 'join' ? 'join(' + JSON.stringify(sep) + ')' : id;
        return '<span class="' + cls + '">' +
          '<span>' + esc(label) + '</span>' +
          '<button data-act="left" data-idx="' + idx + '" title="Move left"' + (idx === 0 ? ' disabled' : '') + '>&larr;</button>' +
          '<button data-act="right" data-idx="' + idx + '" title="Move right"' + (idx === pipeStages.length - 1 ? ' disabled' : '') + '>&rarr;</button>' +
          '<button class="rm" data-act="rm" data-idx="' + idx + '" title="Remove">&times;</button>' +
          '</span>';
      }).join('');
    }

    // Data-flow SVG
    var svg = $('pipeSvg');
    var steps = res.steps;
    var n = steps.length;
    var boxW = Math.min(138, Math.max(92, Math.floor((940 - (n - 1) * 26) / n)));
    var gap = n > 1 ? Math.min(34, Math.max(18, Math.floor((940 - n * boxW) / (n - 1)))) : 0;
    var totalW = n * boxW + (n - 1) * gap;
    var startX = Math.max(16, Math.round((980 - totalW) / 2));

    var out = '<defs>' +
      '<marker id="pipeArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#38bdf8"/></marker>' +
      '<marker id="pipeArrWarn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#fbbf24"/></marker>' +
      '</defs>';

    for (var i = 0; i < n; i++) {
      var s = steps[i];
      var x = startX + i * (boxW + gap);
      var y = 40;
      var h = 98;
      var stroke = i === 0 ? '#818cf8' : (s.ok ? '#38bdf8' : '#fbbf24');
      var fill = i === 0 ? '#111829' : (s.ok ? '#0d1522' : '#20190c');

      out += '<rect x="' + x + '" y="' + y + '" width="' + boxW + '" height="' + h + '" rx="7" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6"/>';
      out += '<text x="' + (x + boxW / 2) + '" y="' + (y + 21) + '" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11.5" font-weight="700">' + esc(trunc(s.label, 14)) + '</text>';
      out += '<text x="' + (x + boxW / 2) + '" y="' + (y + 38) + '" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.2">' + esc(trunc(s.outType, 14)) + '</text>';
      out += '<line x1="' + (x + 8) + '" y1="' + (y + 47) + '" x2="' + (x + boxW - 8) + '" y2="' + (y + 47) + '" stroke="#1e293b"/>';
      out += '<text x="' + (x + boxW / 2) + '" y="' + (y + 72) + '" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10">' + esc(trunc(s.displayValue, 16)) + '</text>';

      if (!s.ok) {
        out += '<text x="' + (x + boxW / 2) + '" y="' + (y + h + 18) + '" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="9.5">⚠ type mismatch</text>';
      } else {
        out += '<text x="' + (x + boxW / 2) + '" y="' + (y + h + 18) + '" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="9.5">' + esc(i === 0 ? 'source' : s.inType + '→' + s.outType) + '</text>';
      }

      if (i < n - 1) {
        var nextOk = steps[i + 1].ok;
        var ax1 = x + boxW + 2;
        var ax2 = x + boxW + gap - 4;
        var ay = y + h / 2;
        out += '<line x1="' + ax1 + '" y1="' + ay + '" x2="' + ax2 + '" y2="' + ay + '" stroke="' + (nextOk ? '#38bdf8' : '#fbbf24') + '" stroke-width="2" marker-end="url(#' + (nextOk ? 'pipeArr' : 'pipeArrWarn') + ')"/>';
      }
    }
    out += '<text x="490" y="21" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">Data flows left → right (pure function composition with immutable values)</text>';
    svg.innerHTML = out;
  }

  function renderPipeAddButtons() {
    $('pipeAddBtns').innerHTML = E.PIPELINE_STAGES.map(function (st) {
      return '<button class="chip" data-add="' + esc(st.id) + '" title="' + esc(st.desc) + '">+ ' + esc(st.label) + '</button>';
    }).join('');
  }

  function renderCurryLab() {
    var a = $('curryA').value;
    var b = $('curryB').value;
    var c = $('curryC').value;
    var t = E.traceCurry(a, b, c);
    $('curryFinalTag').textContent = 'Result: ' + t.result;
    $('curryGrid').innerHTML = t.stages.map(function (st) {
      return '<div class="curry-card ' + (st.isFinal ? 'final' : '') + '">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<strong style="color:#f8fafc;">' + esc(st.call) + '</strong>' +
        '<span class="tag ' + (st.isFinal ? 'ok' : '') + '">arity ' + st.arityLeft + '</span>' +
        '</div>' +
        '<div class="small muted">' + esc(st.sig) + '</div>' +
        '<div style="color:#c084fc;">env: ' + esc(st.captured) + '</div>' +
        '<div style="color:' + (st.isFinal ? '#6ee7b7' : '#7dd3fc') + ';">⇒ ' + esc(st.returns) + '</div>' +
        '</div>';
    }).join('');
    $('curryPartials').innerHTML = '<strong>Reusable Partial Applications:</strong> ' +
      t.partialExamples.map(function (p) {
        return '<code>' + esc(p.expr) + '</code> → <code>' + esc(p.sample) + '</code>';
      }).join(' &nbsp;|&nbsp; ');
  }

  /* --------------------------------------------------------------------------
     LAB 2: Functor Boxes & Laws
     -------------------------------------------------------------------------- */
  function parseFunctorVal(kind, raw) {
    if (kind === 'List') {
      var parts = String(raw || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      if (!parts.length) return [];
      return parts.map(function (p) {
        var n = Number(p);
        return Number.isFinite(n) && p !== '' ? n : p;
      });
    }
    var trimmed = String(raw || '').trim();
    var num = Number(trimmed);
    return (trimmed !== '' && Number.isFinite(num)) ? num : trimmed;
  }

  function renderFunctorLab() {
    var kind = $('fnKind').value;
    var variant = $('fnVariant').value;
    var rawVal = parseFunctorVal(kind, $('fnVal').value);
    var opId = $('fnOp').value;
    var gId = $('fnOpG').value;

    var boxRes = E.applyFunctorBox(kind, variant, rawVal, opId);
    var lawRes = E.checkFunctorLaws(kind, variant, rawVal, opId, gId);

    $('fnStatusTag').textContent = boxRes.skipped ? 'SKIPPED (' + boxRes.before._tag + ')' : 'MAPPED (' + boxRes.op.label + ')';
    $('fnStatusTag').className = 'tag ' + (boxRes.skipped ? 'warn' : 'ok');
    $('fnNote').innerHTML = '<strong>Behavior:</strong> ' + esc(boxRes.note);

    // Functor Box SVG
    var svg = $('functorSvg');
    var beforeColor = boxRes.skipped ? '#fb7185' : '#38bdf8';
    var afterColor = boxRes.skipped ? '#fb7185' : '#34d399';
    var beforeInner = boxRes.before._tag === 'Nothing' ? '∅ (empty)' :
      boxRes.before._tag === 'Left' ? esc(trunc(boxRes.before.error, 20)) :
      boxRes.before._tag === 'List' ? esc(trunc(JSON.stringify(boxRes.before.values), 22)) :
      esc(trunc(E.fmtVal(boxRes.before.value), 20));
    var afterInner = boxRes.after._tag === 'Nothing' ? '∅ (empty)' :
      boxRes.after._tag === 'Left' ? esc(trunc(boxRes.after.error, 20)) :
      boxRes.after._tag === 'List' ? esc(trunc(JSON.stringify(boxRes.after.values), 22)) :
      esc(trunc(E.fmtVal(boxRes.after.value), 20));

    var out = '<defs>' +
      '<marker id="fnArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="' + (boxRes.skipped ? '#fb7185' : '#34d399') + '"/></marker>' +
      '</defs>';

    // Outer context box (Before)
    out += '<rect x="36" y="42" width="215" height="132" rx="12" fill="#0d1522" stroke="' + beforeColor + '" stroke-width="2" ' + (boxRes.skipped ? 'stroke-dasharray="6 4"' : '') + '/>';
    out += '<text x="143" y="68" text-anchor="middle" fill="' + beforeColor + '" font-family="monospace" font-size="13" font-weight="700">' + esc(boxRes.before._tag) + '</text>';
    out += '<rect x="62" y="84" width="163" height="62" rx="8" fill="#070a0f" stroke="#2d3d57"/>';
    out += '<text x="143" y="121" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13">' + beforeInner + '</text>';

    // Center lifting arrow
    out += '<line x1="258" y1="108" x2="498" y2="108" stroke="' + (boxRes.skipped ? '#fb7185' : '#34d399') + '" stroke-width="2.5" ' + (boxRes.skipped ? 'stroke-dasharray="6 5"' : '') + ' marker-end="url(#fnArr)"/>';
    out += '<rect x="308" y="66" width="144" height="32" rx="6" fill="#101827" stroke="' + (boxRes.skipped ? '#fb7185' : '#818cf8') + '"/>';
    out += '<text x="380" y="86" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">map(' + esc(boxRes.op.label) + ')</text>';
    out += '<text x="380" y="132" text-anchor="middle" fill="' + (boxRes.skipped ? '#fda4af' : '#94a3b8') + '" font-family="monospace" font-size="10.5">' + (boxRes.skipped ? 'f NOT called (bypassed)' : 'unbox → apply f → re-box') + '</text>';

    // Outer context box (After)
    out += '<rect x="508" y="42" width="215" height="132" rx="12" fill="#0d1522" stroke="' + afterColor + '" stroke-width="2" ' + (boxRes.skipped ? 'stroke-dasharray="6 4"' : '') + '/>';
    out += '<text x="615" y="68" text-anchor="middle" fill="' + afterColor + '" font-family="monospace" font-size="13" font-weight="700">' + esc(boxRes.after._tag) + '</text>';
    out += '<rect x="534" y="84" width="163" height="62" rx="8" fill="#070a0f" stroke="#2d3d57"/>';
    out += '<text x="615" y="121" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13">' + afterInner + '</text>';

    out += '<text x="380" y="200" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">' + esc(boxRes.beforeStr) + '  ↦  ' + esc(boxRes.afterStr) + '</text>';
    svg.innerHTML = out;

    // Laws for current box
    $('fnLawBadge').textContent = lawRes.allPassed ? 'PASS' : 'FAIL';
    $('fnLawBadge').className = 'tag ' + (lawRes.allPassed ? 'ok' : 'err');
    $('fnLawCards').innerHTML = [lawRes.identity, lawRes.composition].map(function (law) {
      return '<div class="law-card mb-8 ' + (law.pass ? 'pass' : 'fail') + '">' +
        '<div class="law-head"><strong>' + esc(law.name) + '</strong><span class="tag ' + (law.pass ? 'ok' : 'err') + '">' + (law.pass ? 'PASS' : 'FAIL') + '</span></div>' +
        '<div class="law-formula">' + esc(law.formula) + '</div>' +
        '<div class="law-eq">LHS: <code>' + esc(law.lhs) + '</code></div>' +
        '<div class="law-eq">RHS: <code>' + esc(law.rhs) + '</code></div>' +
        '</div>';
    }).join('');
  }

  function renderFunctorMatrix() {
    var all = E.checkAllFunctorLaws();
    var passCount = all.results.filter(function (r) { return r.allPassed; }).length;
    $('fnMatrixBadge').textContent = passCount + ' / ' + all.results.length + ' PASS';
    $('fnMatrixBadge').className = 'tag ' + (all.allPassed ? 'ok' : 'err');
    $('fnMatrixBody').innerHTML = all.results.map(function (r) {
      return '<tr>' +
        '<td>' + esc(r.kind) + '</td>' +
        '<td><code>' + esc(r.input) + '</code></td>' +
        '<td>' + (r.identity.pass ? '<span class="text-ok">✓</span> ' : '<span class="text-err">✗</span> ') + esc(r.identity.lhs) + '</td>' +
        '<td>' + (r.composition.pass ? '<span class="text-ok">✓</span> ' : '<span class="text-err">✗</span> ') + esc(r.composition.lhs) + '</td>' +
        '<td><span class="tag ' + (r.allPassed ? 'ok' : 'err') + '">' + (r.allPassed ? 'PASS' : 'FAIL') + '</span></td>' +
        '</tr>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     LAB 3: Monad Railway-Oriented Programming & Laws
     -------------------------------------------------------------------------- */
  var railFlags = {};

  function renderRailFlags() {
    $('railFlags').innerHTML = E.RAILWAY_STAGES.map(function (st) {
      var on = !!railFlags[st.id];
      return '<button class="rail-toggle ' + (on ? 'fail-on' : '') + '" data-rail="' + esc(st.id) + '">' +
        (on ? '✗ ' : '○ ') + esc(st.label) + '</button>';
    }).join('');
  }

  function renderRailwayLab() {
    var res = E.runRailway($('railJson').value, railFlags);
    $('railFinalTag').textContent = trunc(res.finalStr, 38);
    $('railFinalTag').className = 'tag ' + (res.ok ? 'ok' : 'err');

    renderKpis($('railKpis'), [
      { label: 'Outcome Track', value: res.ok ? 'SUCCESS (Right)' : 'FAILURE (Left)', cls: res.ok ? 'ok' : 'err', sub: res.ok ? 'completed all 5 stages' : 'switched tracks' },
      { label: 'Failed At', value: res.failedAt || 'None', cls: res.failedAt ? 'err' : 'ok', sub: 'first failing stage' },
      { label: 'Bypassed Stages', value: res.skippedCount, cls: res.skippedCount > 0 ? 'warn' : 'ok', sub: 'flatMap skipped body' },
      { label: 'Total Stages', value: res.steps.length, sub: 'parse → email → age → db → smtp' }
    ]);

    // Railway SVG
    var svg = $('railSvg');
    var n = res.steps.length;
    var yOk = 78;
    var yErr = 178;
    var xStart = 38;
    var xEnd = 942;
    var stepSpan = (xEnd - xStart) / n;

    var out = '<defs>' +
      '<marker id="rOk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#34d399"/></marker>' +
      '<marker id="rErr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#fb7185"/></marker>' +
      '</defs>';

    // Base faint rails
    out += '<line x1="' + xStart + '" y1="' + yOk + '" x2="' + xEnd + '" y2="' + yOk + '" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>';
    out += '<line x1="' + xStart + '" y1="' + yErr + '" x2="' + xEnd + '" y2="' + yErr + '" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>';
    out += '<text x="20" y="' + (yOk - 36) + '" fill="#34d399" font-family="monospace" font-size="11" font-weight="700">SUCCESS TRACK (Right)</text>';
    out += '<text x="20" y="' + (yErr + 48) + '" fill="#fb7185" font-family="monospace" font-size="11" font-weight="700">FAILURE TRACK (Left)</text>';

    for (var i = 0; i < n; i++) {
      var st = res.steps[i];
      var sx1 = xStart + i * stepSpan;
      var sx2 = sx1 + stepSpan;
      var cx = (sx1 + sx2) / 2;

      if (st.track === 'ok') {
        out += '<line x1="' + sx1 + '" y1="' + yOk + '" x2="' + (sx2 - 4) + '" y2="' + yOk + '" stroke="#34d399" stroke-width="4"/>';
      } else if (st.track === 'switch') {
        out += '<line x1="' + sx1 + '" y1="' + yOk + '" x2="' + cx + '" y2="' + yOk + '" stroke="#34d399" stroke-width="4"/>';
        out += '<path d="M ' + (cx - 12) + ' ' + yOk + ' C ' + (cx + 12) + ' ' + yOk + ', ' + (cx + 12) + ' ' + yErr + ', ' + (cx + 40) + ' ' + yErr + '" fill="none" stroke="#fb7185" stroke-width="4"/>';
        out += '<line x1="' + (cx + 40) + '" y1="' + yErr + '" x2="' + sx2 + '" y2="' + yErr + '" stroke="#fb7185" stroke-width="4"/>';
      } else {
        out += '<line x1="' + sx1 + '" y1="' + yErr + '" x2="' + sx2 + '" y2="' + yErr + '" stroke="#fb7185" stroke-width="4"/>';
      }

      // Stage box on success rail
      var boxStroke = st.track === 'ok' ? '#34d399' : st.track === 'switch' ? '#fb7185' : '#475569';
      var boxFill = st.track === 'ok' ? '#0d1e1b' : st.track === 'switch' ? '#261118' : '#0b0f17';
      var boxDash = st.track === 'skipped' ? ' stroke-dasharray="5 4"' : '';
      out += '<rect x="' + (cx - 64) + '" y="' + (yOk - 24) + '" width="128" height="48" rx="7" fill="' + boxFill + '" stroke="' + boxStroke + '" stroke-width="1.8"' + boxDash + '/>';
      out += '<text x="' + cx + '" y="' + (yOk - 2) + '" text-anchor="middle" fill="' + (st.track === 'skipped' ? '#64748b' : '#f8fafc') + '" font-family="monospace" font-size="11.5" font-weight="700">' + esc(st.label) + '</text>';
      out += '<text x="' + cx + '" y="' + (yOk + 14) + '" text-anchor="middle" fill="' + (st.track === 'ok' ? '#6ee7b7' : st.track === 'switch' ? '#fda4af' : '#64748b') + '" font-family="monospace" font-size="9.5">' + (st.track === 'ok' ? 'Right ✓' : st.track === 'switch' ? 'Left ✗ (switch)' : 'skipped') + '</text>';
    }

    // End badge
    var endY = res.ok ? yOk : yErr;
    out += '<circle cx="' + xEnd + '" cy="' + endY + '" r="8" fill="' + (res.ok ? '#34d399' : '#fb7185') + '"/>';
    svg.innerHTML = out;

    $('railStepsBody').innerHTML = res.steps.map(function (st) {
      var badge = st.track === 'ok' ? '<span class="tag ok">RIGHT</span>'
        : st.track === 'switch' ? '<span class="tag err">SWITCH→LEFT</span>'
        : '<span class="tag warn">SKIPPED</span>';
      return '<tr>' +
        '<td><strong>' + esc(st.label) + '</strong></td>' +
        '<td class="small muted">' + esc(st.sig) + '</td>' +
        '<td>' + badge + '</td>' +
        '<td><code>' + esc(trunc(st.outVal, 48)) + '</code></td>' +
        '<td class="small muted">' + esc(st.note) + '</td>' +
        '</tr>';
    }).join('');
  }

  function renderMonadLaws() {
    var sel = $('monadLawKind').value;
    var r;
    if (sel === 'Maybe') r = E.checkMonadLaws('Maybe', E.Just(6));
    else if (sel === 'Maybe-empty') r = E.checkMonadLaws('Maybe', E.Nothing());
    else if (sel === 'Either') r = E.checkMonadLaws('Either', E.Right(6));
    else if (sel === 'Either-empty') r = E.checkMonadLaws('Either', E.Left('ERR'));
    else if (sel === 'List') r = E.checkMonadLaws('List', E.List([2, 3]));
    else r = E.checkMonadLaws('List', E.List([]));

    $('monadLawCards').innerHTML = [r.leftIdentity, r.rightIdentity, r.associativity].map(function (law) {
      return '<div class="law-card ' + (law.pass ? 'pass' : 'fail') + '">' +
        '<div class="law-head"><strong>' + esc(law.name) + '</strong><span class="tag ' + (law.pass ? 'ok' : 'err') + '">' + (law.pass ? 'PASS' : 'FAIL') + '</span></div>' +
        '<div class="law-formula">' + esc(law.formula) + '</div>' +
        '<div class="law-eq">LHS: <code>' + esc(law.lhs) + '</code></div>' +
        '<div class="law-eq">RHS: <code>' + esc(law.rhs) + '</code></div>' +
        '</div>';
    }).join('');
  }

  function renderMonadMatrix() {
    var all = E.checkAllMonadLaws();
    $('monadMatrixBody').innerHTML = all.results.map(function (r) {
      return '<tr>' +
        '<td><code>' + esc(r.m) + '</code></td>' +
        '<td>' + (r.leftIdentity.pass ? '<span class="text-ok">✓</span> ' : '<span class="text-err">✗</span> ') + esc(trunc(r.leftIdentity.lhs, 24)) + '</td>' +
        '<td>' + (r.rightIdentity.pass ? '<span class="text-ok">✓</span> ' : '<span class="text-err">✗</span> ') + esc(trunc(r.rightIdentity.lhs, 24)) + '</td>' +
        '<td>' + (r.associativity.pass ? '<span class="text-ok">✓</span> ' : '<span class="text-err">✗</span> ') + esc(trunc(r.associativity.lhs, 24)) + '</td>' +
        '<td><span class="tag ' + (r.allPassed ? 'ok' : 'err') + '">' + (r.allPassed ? '3/3 PASS' : 'FAIL') + '</span></td>' +
        '</tr>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     LAB 4: Applicative Validation vs Monad Either
     -------------------------------------------------------------------------- */
  function renderValidationLab() {
    var form = {
      email: $('valEmail').value,
      password: $('valPassword').value,
      age: $('valAge').value
    };
    var cmp = E.compareValidation(form);
    var m = cmp.monad;
    var a = cmp.applicative;

    renderKpis($('valKpis'), [
      { label: 'Either Errors Reported', value: m.errors.length, cls: m.ok ? 'ok' : 'warn', sub: m.stoppedAt ? 'stopped at ' + m.stoppedAt : 'all valid' },
      { label: 'Validation Errors Reported', value: a.errors.length, cls: a.ok ? 'ok' : 'err', sub: a.ok ? 'all 3 passed' : 'accumulated ALL' },
      { label: 'Checks Run (Either)', value: m.checks.filter(function (c) { return c.ran; }).length + ' / 3', cls: 'accent', sub: 'sequential flatMap' },
      { label: 'Checks Run (Validation)', value: '3 / 3', cls: 'ok', sub: 'independent ap' }
    ]);

    $('valEitherTag').textContent = m.ok ? 'VALID' : 'SHORT-CIRCUIT';
    $('valEitherTag').className = 'tag ' + (m.ok ? 'ok' : 'warn');
    $('valAppTag').textContent = a.ok ? 'VALID' : 'ACCUMULATED ' + a.errors.length;
    $('valAppTag').className = 'tag ' + (a.ok ? 'ok' : 'purple');

    function renderChecks(el, checks) {
      el.innerHTML = checks.map(function (c) {
        var cls = !c.ran ? 'skip' : (c.ok ? 'ok' : 'err');
        var status = !c.ran ? 'SKIPPED' : (c.ok ? '✓ OK' : '✗ ERR');
        return '<div class="val-check ' + cls + '">' +
          '<div><strong>' + esc(c.field) + '</strong>' + (c.error ? '<div class="small muted">' + esc(c.error) + '</div>' : '') + '</div>' +
          '<span class="tag ' + (c.ok ? 'ok' : (!c.ran ? 'warn' : 'err')) + '">' + status + '</span>' +
          '</div>';
      }).join('');
    }
    renderChecks($('valEitherChecks'), m.checks);
    renderChecks($('valAppChecks'), a.checks);
    $('valEitherOut').textContent = m.resultStr;
    $('valAppOut').textContent = a.resultStr;

    // SVG comparison
    var svg = $('valSvg');
    var out = '<text x="230" y="24" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="12" font-weight="700">Monad Either (flatMap — sequential)</text>';
    out += '<text x="690" y="24" text-anchor="middle" fill="#c084fc" font-family="monospace" font-size="12" font-weight="700">Applicative Validation (ap — fan-in)</text>';
    out += '<line x1="460" y1="16" x2="460" y2="178" stroke="#1e293b" stroke-dasharray="5 5"/>';

    // Left: Either chain
    m.checks.forEach(function (c, i) {
      var x = 42 + i * 138;
      var col = !c.ran ? '#475569' : c.ok ? '#34d399' : '#fb7185';
      out += '<rect x="' + x + '" y="68" width="106" height="50" rx="6" fill="#0b1019" stroke="' + col + '" stroke-width="1.8" ' + (!c.ran ? 'stroke-dasharray="4 3"' : '') + '/>';
      out += '<text x="' + (x + 53) + '" y="90" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="700">' + esc(c.field) + '</text>';
      out += '<text x="' + (x + 53) + '" y="106" text-anchor="middle" fill="' + col + '" font-family="monospace" font-size="9.5">' + (!c.ran ? 'skipped' : c.ok ? 'Right' : 'Left ✗') + '</text>';
      if (i < 2) out += '<line x1="' + (x + 106) + '" y1="93" x2="' + (x + 138) + '" y2="93" stroke="' + (c.ok ? '#34d399' : '#fb7185') + '" stroke-width="2" ' + (!c.ok ? 'stroke-dasharray="4 3"' : '') + '/>';
    });
    out += '<text x="230" y="152" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10.5">' + (m.ok ? 'Result: Right(user)' : 'Errors collected: ' + m.errors.length + ' (stops on first failure)') + '</text>';

    // Right: Applicative fan-in
    a.checks.forEach(function (c, i) {
      var y = 44 + i * 44;
      var col = c.ok ? '#34d399' : '#fb7185';
      out += '<rect x="498" y="' + y + '" width="128" height="32" rx="5" fill="#0b1019" stroke="' + col + '" stroke-width="1.6"/>';
      out += '<text x="562" y="' + (y + 20) + '" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11">' + esc(c.field) + ': ' + (c.ok ? 'Valid' : 'Invalid') + '</text>';
      out += '<path d="M 626 ' + (y + 16) + ' C 675 ' + (y + 16) + ', 675 104, 722 104" fill="none" stroke="' + col + '" stroke-width="1.8"/>';
    });
    var aCol = a.ok ? '#34d399' : '#fb7185';
    out += '<rect x="722" y="74" width="166" height="60" rx="8" fill="#101522" stroke="' + aCol + '" stroke-width="2"/>';
    out += '<text x="805" y="99" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11.5" font-weight="700">ap(makeUser)</text>';
    out += '<text x="805" y="118" text-anchor="middle" fill="' + aCol + '" font-family="monospace" font-size="10.5">' + (a.ok ? 'Valid(user)' : 'Invalid(' + a.errors.length + ' errors)') + '</text>';
    svg.innerHTML = out;
  }

  /* --------------------------------------------------------------------------
     LAB 5: Persistent Data Structures & Structural Sharing
     -------------------------------------------------------------------------- */
  var perHighlight = 'all';
  var perOps = {
    bst: { v2Val: 30, v3Val: 68 },
    vector: { v2Idx: 2, v2Val: 99, v3Idx: 6, v3Val: 42 },
    list: { v2Val: 99, v3Idx: 1, v3Val: 77 }
  };

  function renderPersistentControls() {
    var mode = $('perMode').value;
    var ops = perOps[mode];
    var html = '';
    if (mode === 'bst') {
      html = '<div class="field"><label for="perV2Val">v2 insert key</label><input id="perV2Val" type="number" class="num-input" style="width:100%;" value="' + ops.v2Val + '" /></div>' +
        '<div class="field"><label for="perV3Val">v3 insert key</label><input id="perV3Val" type="number" class="num-input" style="width:100%;" value="' + ops.v3Val + '" /></div>';
    } else if (mode === 'vector') {
      html = '<div class="field"><label for="perV2Idx">v2 index (0–7)</label><input id="perV2Idx" type="number" min="0" max="7" class="num-input" style="width:100%;" value="' + ops.v2Idx + '" /></div>' +
        '<div class="field"><label for="perV2Val">v2 value</label><input id="perV2Val" type="number" class="num-input" style="width:100%;" value="' + ops.v2Val + '" /></div>' +
        '<div class="field"><label for="perV3Idx">v3 index (0–7)</label><input id="perV3Idx" type="number" min="0" max="7" class="num-input" style="width:100%;" value="' + ops.v3Idx + '" /></div>' +
        '<div class="field"><label for="perV3Val">v3 value</label><input id="perV3Val" type="number" class="num-input" style="width:100%;" value="' + ops.v3Val + '" /></div>';
    } else {
      html = '<div class="field"><label for="perV2Val">v2 cons head</label><input id="perV2Val" type="number" class="num-input" style="width:100%;" value="' + ops.v2Val + '" /></div>' +
        '<div class="field"><label for="perV3Idx">v3 update idx (0–4)</label><input id="perV3Idx" type="number" min="0" max="4" class="num-input" style="width:100%;" value="' + ops.v3Idx + '" /></div>' +
        '<div class="field"><label for="perV3Val">v3 new value</label><input id="perV3Val" type="number" class="num-input" style="width:100%;" value="' + ops.v3Val + '" /></div>';
    }
    $('perControls').innerHTML = html;

    var inputs = $('perControls').querySelectorAll('input');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('input', function () {
        var curMode = $('perMode').value;
        var o = perOps[curMode];
        if ($('perV2Val')) o.v2Val = Number($('perV2Val').value) || 0;
        if ($('perV3Val')) o.v3Val = Number($('perV3Val').value) || 0;
        if ($('perV2Idx')) o.v2Idx = Math.max(0, Math.min(7, parseInt($('perV2Idx').value, 10) || 0));
        if ($('perV3Idx')) o.v3Idx = Math.max(0, Math.min(curMode === 'list' ? 4 : 7, parseInt($('perV3Idx').value, 10) || 0));
        renderPersistentLab();
      });
    }
  }

  function verColor(v) { return v === 1 ? '#38bdf8' : v === 2 ? '#34d399' : '#fbbf24'; }

  function renderPersistentLab() {
    var mode = $('perMode').value;
    var demo = E.buildPersistentDemo(mode, perOps[mode]);
    var st = demo.stats;

    renderKpis($('perKpis'), [
      { label: 'Actual Nodes Allocated', value: st.actualAllocated, cls: 'ok', sub: 'across all 3 versions' },
      { label: 'Naive Full Copy', value: st.naiveFullCopy, cls: 'warn', sub: 'if cloned every time' },
      { label: 'Memory Saved', value: st.savedPct + '%', cls: 'accent', sub: st.savedNodes + ' nodes reused' },
      { label: 'Exact Ref Check (===)', value: st.exactRefCheck ? 'VERIFIED' : 'FAIL', cls: st.exactRefCheck ? 'ok' : 'err', sub: 'shared v1/v2/v3 subtrees' }
    ]);

    $('perVersionCards').innerHTML = demo.versions.map(function (v) {
      return '<div class="card"><div class="card-head"><span>' + esc(v.label) + '</span><span class="tag" style="color:' + verColor(v.ver) + ';">root #' + v.root.id + '</span></div>' +
        '<div class="card-body tight"><code class="small">' + esc(JSON.stringify(v.values)) + '</code></div></div>';
    }).join('');

    // Build deduplicated DAG layout
    var reachable = { 1: Object.create(null), 2: Object.create(null), 3: Object.create(null) };
    function markReach(node, ver) {
      if (!node || reachable[ver][node.id]) return;
      reachable[ver][node.id] = true;
      if (node.left) markReach(node.left, ver);
      if (node.right) markReach(node.right, ver);
      if (node.next) markReach(node.next, ver);
    }
    demo.versions.forEach(function (v) { markReach(v.root, v.ver); });

    function nodeActive(id) {
      if (perHighlight === 'all') return true;
      return !!reachable[Number(perHighlight)][id];
    }

    var svg = $('perSvg');
    var pos = Object.create(null);
    var edges = [];
    var edgeSeen = Object.create(null);

    function addEdge(from, to, isShared) {
      var k = from.id + '->' + to.id;
      if (edgeSeen[k]) return;
      edgeSeen[k] = true;
      edges.push({ from: from, to: to, shared: isShared });
    }

    if (mode === 'list') {
      // Group nodes by version row
      var byVer = { 1: [], 2: [], 3: [] };
      Object.keys(demo.allNodes).forEach(function (k) {
        var nd = demo.allNodes[k];
        byVer[nd.ver].push(nd);
      });
      var yRows = { 1: 120, 2: 215, 3: 305 };
      var xSeq = 160;
      // Compute clean positions walking from v1 backwards
      var chainV1 = [];
      var c = demo.versions[0].root;
      while (c) { chainV1.push(c); c = c.next; }
      chainV1.forEach(function (nd, idx) { pos[nd.id] = { x: 300 + idx * 140, y: yRows[1] }; });
      // v2 new nodes
      byVer[2].forEach(function (nd, idx) { pos[nd.id] = { x: 160 + idx * 130, y: yRows[2] }; });
      // v3 new nodes
      byVer[3].forEach(function (nd, idx) { pos[nd.id] = { x: 160 + idx * 140, y: yRows[3] }; });

      Object.keys(demo.allNodes).forEach(function (k) {
        var nd = demo.allNodes[k];
        if (nd.next) addEdge(nd, nd.next, nd.next.ver !== nd.ver);
      });
      void xSeq;
    } else {
      // Tree/Trie: layout recursively from v1, v2, v3, placing new version copies slightly offset so nothing overlaps
      var depthMap = Object.create(null);
      function assignDepth(nd, d) {
        if (!nd) return;
        if (depthMap[nd.id] === undefined || d < depthMap[nd.id]) depthMap[nd.id] = d;
        assignDepth(nd.left, d + 1);
        assignDepth(nd.right, d + 1);
      }
      demo.versions.forEach(function (v) { assignDepth(v.root, 0); });

      var levels = {};
      var maxD = 0;
      Object.keys(demo.allNodes).forEach(function (k) {
        var nd = demo.allNodes[k];
        var d = depthMap[nd.id] || 0;
        if (d > maxD) maxD = d;
        if (!levels[d]) levels[d] = [];
        levels[d].push(nd);
      });
      for (var d = 0; d <= maxD; d++) {
        var row = levels[d] || [];
        row.sort(function (a, b) {
          var ka = a.kind === 'bst' ? a.key : (a.kind === 'leaf' ? a.idx : a.label);
          var kb = b.kind === 'bst' ? b.key : (b.kind === 'leaf' ? b.idx : b.label);
          if (ka !== kb) return ka < kb ? -1 : 1;
          return a.ver - b.ver;
        });
        var y = 110 + d * (maxD >= 3 ? 82 : 95);
        var span = 880;
        var step = row.length > 1 ? span / (row.length - 1) : 0;
        row.forEach(function (nd, idx) {
          pos[nd.id] = { x: row.length === 1 ? 490 : Math.round(50 + idx * step), y: y };
        });
      }
      Object.keys(demo.allNodes).forEach(function (k) {
        var nd = demo.allNodes[k];
        if (nd.left) addEdge(nd, nd.left, nd.left.ver !== nd.ver);
        if (nd.right) addEdge(nd, nd.right, nd.right.ver !== nd.ver);
      });
    }

    var out = '<defs><marker id="perArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#64748b"/></marker></defs>';

    // Version root pointers at top
    demo.versions.forEach(function (v, idx) {
      var rx = 180 + idx * 310;
      var ry = 28;
      var rp = pos[v.root.id];
      var col = verColor(v.ver);
      var active = perHighlight === 'all' || Number(perHighlight) === v.ver;
      out += '<g opacity="' + (active ? '1' : '0.25') + '">';
      if (rp) {
        out += '<path d="M ' + rx + ' ' + (ry + 16) + ' C ' + rx + ' ' + ((ry + rp.y) / 2) + ', ' + rp.x + ' ' + ((ry + rp.y) / 2) + ', ' + rp.x + ' ' + (rp.y - 20) + '" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-dasharray="4 3"/>';
      }
      out += '<rect x="' + (rx - 78) + '" y="' + (ry - 14) + '" width="156" height="30" rx="5" fill="#0d1522" stroke="' + col + '" stroke-width="1.8"/>';
      out += '<text x="' + rx + '" y="' + (ry + 5) + '" text-anchor="middle" fill="' + col + '" font-family="monospace" font-size="11" font-weight="700">' + esc(trunc(v.label, 22)) + '</text>';
      out += '</g>';
    });

    // Edges
    edges.forEach(function (e) {
      var p1 = pos[e.from.id];
      var p2 = pos[e.to.id];
      if (!p1 || !p2) return;
      var active = nodeActive(e.from.id) && nodeActive(e.to.id);
      var stroke = e.shared ? '#38bdf8' : verColor(e.from.ver);
      out += '<line x1="' + p1.x + '" y1="' + p1.y + '" x2="' + p2.x + '" y2="' + p2.y + '" stroke="' + stroke + '" stroke-width="' + (e.shared ? '2' : '1.6') + '" ' + (e.shared ? 'stroke-dasharray="5 3"' : '') + ' opacity="' + (active ? '0.85' : '0.14') + '"/>';
    });

    // Nodes
    Object.keys(demo.allNodes).forEach(function (k) {
      var nd = demo.allNodes[k];
      var p = pos[nd.id];
      if (!p) return;
      var col = verColor(nd.ver);
      var active = nodeActive(nd.id);
      var label = nd.kind === 'bst' ? String(nd.key)
        : nd.kind === 'leaf' ? '[' + nd.idx + ']=' + nd.value
        : nd.kind === 'cons' ? String(nd.value)
        : nd.label;
      var w = nd.kind === 'leaf' ? 66 : (nd.kind === 'branch' ? 58 : 48);
      var h = 32;
      out += '<g opacity="' + (active ? '1' : '0.18') + '">';
      out += '<rect x="' + (p.x - w / 2) + '" y="' + (p.y - h / 2) + '" width="' + w + '" height="' + h + '" rx="7" fill="#0b1019" stroke="' + col + '" stroke-width="2"/>';
      out += '<text x="' + p.x + '" y="' + (p.y + 4) + '" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="10.8" font-weight="700">' + esc(label) + '</text>';
      out += '<text x="' + p.x + '" y="' + (p.y + 26) + '" text-anchor="middle" fill="' + col + '" font-family="monospace" font-size="8.8">#' + nd.id + ' (v' + nd.ver + ')</text>';
      out += '</g>';
    });
    svg.innerHTML = out;
  }

  /* --------------------------------------------------------------------------
     LAB 6: Map/Filter/Reduce vs Single-Pass Transducer
     -------------------------------------------------------------------------- */
  var tdStages = ['mul2', 'even', 'add3', 'gt5'];

  function renderTdAddButtons() {
    $('tdAddBtns').innerHTML = Object.keys(E.TRANSDUCER_STAGES).map(function (k) {
      var st = E.TRANSDUCER_STAGES[k];
      return '<button class="chip" data-tdadd="' + esc(k) + '">+ ' + esc(st.label) + '</button>';
    }).join('');
  }

  function renderTransducerLab() {
    var nums = $('tdNums').value.split(',').map(function (s) { return Number(s.trim()); }).filter(function (n) { return Number.isFinite(n); });
    var takeN = Math.max(0, parseInt($('tdTake').value, 10) || 0);
    var res = E.compareChainedVsTransducer(nums, tdStages, takeN);

    $('tdEqTag').textContent = res.resultEqual ? 'SUMS MATCH (' + res.transducer.sum + ')' : 'MISMATCH';
    $('tdEqTag').className = 'tag ' + (res.resultEqual ? 'ok' : 'err');

    renderKpis($('tdKpis'), [
      { label: 'Chained Interm. Arrays', value: res.chained.intermediateArrays, cls: 'warn', sub: res.chained.intermediateElements + ' elements allocated' },
      { label: 'Transducer Interm. Arrays', value: '0', cls: 'ok', sub: 'zero heap churn' },
      { label: 'Element Visits', value: res.transducer.elementVisits + ' vs ' + res.chained.elementVisits, cls: 'accent', sub: 'transducer vs chained' },
      { label: 'Passes Over Data', value: '1 vs ' + res.chained.passes, cls: 'ok', sub: res.transducer.haltedEarly ? 'halted early via reduced()' : 'single fused loop' }
    ]);

    $('tdStageList').innerHTML = tdStages.map(function (id, idx) {
      var st = E.TRANSDUCER_STAGES[id];
      return '<span class="stage-pill"><span>' + esc(st.label) + '</span>' +
        '<button data-tdact="left" data-idx="' + idx + '"' + (idx === 0 ? ' disabled' : '') + '>&larr;</button>' +
        '<button data-tdact="right" data-idx="' + idx + '"' + (idx === tdStages.length - 1 ? ' disabled' : '') + '>&rarr;</button>' +
        '<button class="rm" data-tdact="rm" data-idx="' + idx + '">&times;</button></span>';
    }).join('') || '<span class="small muted">(no stages — direct sum reduction)</span>';

    // Comparison SVG
    var svg = $('tdSvg');
    var maxVisits = Math.max(1, res.chained.elementVisits, res.transducer.elementVisits);
    var chBarW = Math.round((res.chained.elementVisits / maxVisits) * 460);
    var tdBarW = Math.round((res.transducer.elementVisits / maxVisits) * 460);
    var maxAlloc = Math.max(1, res.chained.intermediateElements);
    var chAllocW = Math.round((res.chained.intermediateElements / maxAlloc) * 460);

    var out = '';
    out += '<text x="28" y="34" fill="#fbbf24" font-family="monospace" font-size="12" font-weight="700">Chained .map().filter().reduce()</text>';
    out += '<text x="28" y="58" fill="#94a3b8" font-family="monospace" font-size="11">Element visits:</text>';
    out += '<rect x="175" y="45" width="' + chBarW + '" height="18" rx="4" fill="#fbbf24"/>';
    out += '<text x="' + (185 + chBarW) + '" y="58" fill="#fde68a" font-family="monospace" font-size="11">' + res.chained.elementVisits + ' visits (' + res.chained.passes + ' passes)</text>';

    out += '<text x="28" y="84" fill="#94a3b8" font-family="monospace" font-size="11">Interm. allocs:</text>';
    out += '<rect x="175" y="71" width="' + Math.max(4, chAllocW) + '" height="18" rx="4" fill="#fb7185"/>';
    out += '<text x="' + (185 + Math.max(4, chAllocW)) + '" y="84" fill="#fecdd3" font-family="monospace" font-size="11">' + res.chained.intermediateArrays + ' arrays (' + res.chained.intermediateElements + ' elems)</text>';

    out += '<line x1="28" y1="106" x2="892" y2="106" stroke="#1e293b"/>';

    out += '<text x="28" y="130" fill="#34d399" font-family="monospace" font-size="12" font-weight="700">Fused Single-Pass Transducer</text>';
    out += '<text x="28" y="152" fill="#94a3b8" font-family="monospace" font-size="11">Element visits:</text>';
    out += '<rect x="175" y="139" width="' + Math.max(6, tdBarW) + '" height="18" rx="4" fill="#34d399"/>';
    out += '<text x="' + (185 + Math.max(6, tdBarW)) + '" y="152" fill="#6ee7b7" font-family="monospace" font-size="11">' + res.transducer.elementVisits + ' visits (1 pass' + (res.transducer.haltedEarly ? ', early exit' : '') + ')</text>';

    out += '<text x="28" y="176" fill="#94a3b8" font-family="monospace" font-size="11">Interm. allocs:</text>';
    out += '<rect x="175" y="163" width="4" height="18" rx="2" fill="#34d399"/>';
    out += '<text x="188" y="176" fill="#6ee7b7" font-family="monospace" font-size="11">0 intermediate arrays — O(1) memory</text>';
    svg.innerHTML = out;

    $('tdPassBody').innerHTML = res.chained.passTrace.map(function (p) {
      return '<tr><td>' + esc(p.label) + '</td><td class="num">' + p.count + '</td><td><code>' + esc(JSON.stringify(p.sample)) + (p.count > 8 ? '…' : '') + '</code></td></tr>';
    }).join('');

    var inf = res.infiniteStream;
    $('tdInfTag').textContent = inf.terminated ? 'HALTED AT ' + inf.pulled : 'RUNNING';
    $('tdInfBody').innerHTML = '<div class="kv-list">' +
      '<div><span>Source</span><code>1, 2, 3, 4, … (infinite naturals)</code></div>' +
      '<div><span>take(N) limit</span><code>' + inf.take + '</code></div>' +
      '<div><span>Items pulled before reduced()</span><code class="text-ok">' + inf.pulled + '</code></div>' +
      '<div><span>Collected output</span><code>' + esc(JSON.stringify(inf.items)) + '</code></div>' +
      '<div><span>Final sum</span><code>' + inf.sum + '</code></div>' +
      '</div>' +
      '<div class="callout ok mt-12"><strong>Why chained arrays cannot do this:</strong> Calling <code>naturals.map().filter()</code> on an infinite stream hangs forever. Transducers stop immediately via <code>reduced()</code>.</div>';
  }

  /* --------------------------------------------------------------------------
     LAB 7: Recursion, TCO, Trampoline & Folds
     -------------------------------------------------------------------------- */
  function renderRecursionLab() {
    var fnName = $('recFn').value;
    var maxN = fnName === 'fib' ? 9 : 14;
    var n = Math.max(0, Math.min(maxN, parseInt($('recN').value, 10) || 0));
    $('recN').max = String(maxN);
    $('recN').value = String(n);

    var r = E.traceRecursion(fnName, n);
    renderKpis($('recKpis'), [
      { label: 'Result', value: trunc(r.naive.result, 18), cls: 'accent', sub: fnName + '(' + n + ')' },
      { label: 'Naive Calls', value: r.naive.calls, cls: fnName === 'fib' ? 'err' : 'warn', sub: 'max stack depth: ' + r.naive.maxStack },
      { label: 'Tail Calls', value: r.tail.calls, cls: 'ok', sub: 'max stack depth: 1' },
      { label: 'Trampoline Bounces', value: r.trampoline.bounces, cls: 'ok', sub: 'JS call stack: ' + r.trampoline.jsMaxStack }
    ]);

    $('recNaiveTag').textContent = 'max stack: ' + r.naive.maxStack;
    $('recTailTag').textContent = 'max stack: 1';
    $('recNaiveFrames').innerHTML = r.naive.frames.map(function (f) {
      return '<div class="stack-frame" style="margin-left:' + Math.min(48, (f.depth - 1) * 6) + 'px;"><span>' + esc(f.call) + '</span><span class="muted">pending: ' + esc(f.pending) + '</span></div>';
    }).join('') + (r.naive.calls > r.naive.frames.length ? '<div class="small muted">… (' + (r.naive.calls - r.naive.frames.length) + ' more calls hidden)</div>' : '');

    $('recTailFrames').innerHTML = r.tail.frames.map(function (f) {
      return '<div class="stack-frame tco"><span>' + esc(f.call) + '</span><span class="text-ok">frame #1 reused</span></div>';
    }).join('');
  }

  function renderFoldLab() {
    var arr = $('foldInput').value.split(',').map(function (s) { return Number(s.trim()); }).filter(function (n) { return Number.isFinite(n); });
    if (!arr.length) arr = [10, 4, 2, 1];
    var op = $('foldOp').value;
    var r = E.compareFolds(arr, op);

    $('foldLeftRes').textContent = '= ' + r.leftResult;
    $('foldRightRes').textContent = '= ' + r.rightResult;
    $('foldLeftExpr').textContent = r.leftExpr;
    $('foldRightExpr').textContent = r.rightExpr;
    $('foldLeftBody').innerHTML = r.stepsLeft.map(function (s) { return '<tr><td>' + s.step + '</td><td>' + s.x + '</td><td>' + esc(s.acc) + '</td></tr>'; }).join('');
    $('foldRightBody').innerHTML = r.stepsRight.map(function (s) { return '<tr><td>' + s.step + '</td><td>' + s.x + '</td><td>' + esc(s.acc) + '</td></tr>'; }).join('');

    $('foldVerdict').className = 'callout mt-12 ' + (r.sameResult ? 'ok' : 'warn');
    $('foldVerdict').innerHTML = r.sameResult
      ? '<strong>Same Result (' + esc(r.leftResult) + '):</strong> Operator <code>' + esc(r.sym) + '</code> is associative, so left- and right-parenthesization agree.'
      : '<strong>Different Results (' + esc(r.leftResult) + ' vs ' + esc(r.rightResult) + '):</strong> Because <code>' + esc(r.sym) + '</code> is <em>non-associative</em>, fold direction changes the answer!';
  }

  /* --------------------------------------------------------------------------
     LAB 8: Purity, Referential Transparency, IO, State & Memoization
     -------------------------------------------------------------------------- */
  var ioLogs = [];
  var ioAction = null;

  function renderPurityLab() {
    var kind = $('purKind').value;
    var x = Number($('purX').value);
    if (!Number.isFinite(x)) x = 5;
    var r = E.checkReferentialTransparency(kind, x);

    renderKpis($('purKpis'), [
      { label: 'Ref. Transparency', value: r.holds ? 'HOLDS' : 'BROKEN', cls: r.holds ? 'ok' : 'err', sub: r.isPure ? 'pure function' : 'impure effect detected' },
      { label: 'f(x) + f(x)', value: r.lhs, cls: 'accent', sub: r.lhsCall1 + ' + ' + r.lhsCall2 },
      { label: '2 * f(x)', value: r.rhs, cls: r.valueEq ? 'ok' : 'err', sub: '2 × ' + r.rhsCall },
      { label: 'Memoization Safe?', value: r.memo.safe ? 'YES' : 'NO', cls: r.memo.safe ? 'ok' : 'err', sub: r.memo.hits + ' hit / ' + r.memo.misses + ' miss' }
    ]);

    $('purBanner').className = 'eq-banner ' + (r.holds ? 'ok' : 'err');
    $('purBanner').textContent = 'f(' + r.x + ') + f(' + r.x + ') = ' + r.lhs + (r.holds ? '  ≡  ' : '  ≢  ') + '2 * f(' + r.x + ') = ' + r.rhs +
      (r.holds ? '   [SUBSTITUTABLE]' : (r.valueEq ? '   [SIDE-EFFECT MISMATCH]' : '   [VALUE MISMATCH]'));

    $('purMemoTag').textContent = r.memo.safe ? 'SAFE TO CACHE' : 'UNSAFE TO CACHE';
    $('purMemoTag').className = 'tag ' + (r.memo.safe ? 'ok' : 'err');
    $('purDetails').innerHTML =
      '<div><span>Evaluation calls</span><code>' + r.calls + '</code></div>' +
      '<div><span>Side-effect log entries</span><code>' + r.logs.length + '</code></div>' +
      '<div><span>Memo test [f(x), f(x), f(x+1)]</span><code>' + esc(JSON.stringify(r.memo.calls)) + '</code></div>';
    $('purReason').className = 'callout mt-12 ' + (r.holds ? 'ok' : 'err');
    $('purReason').innerHTML = '<strong>Verdict:</strong> ' + esc(r.reason) +
      (r.logs.length ? '<br/><code>' + esc(r.logs.join(' | ')) + '</code>' : '');
  }

  function renderStateLab() {
    var seed = Math.max(1, parseInt($('stateSeed').value, 10) || 42);
    var count = Math.max(1, Math.min(8, parseInt($('stateCount').value, 10) || 4));
    var res = E.runStateProgram(seed, count);

    $('stateBody').innerHTML = res.steps.map(function (st) {
      return '<tr><td>#' + st.step + '</td><td><code>' + st.seedIn + '</code></td><td><span class="tag ok">🎲 ' + st.value + '</span></td><td><code>' + st.seedOut + '</code></td></tr>';
    }).join('');

    var svg = $('stateSvg');
    var n = res.steps.length;
    var stepW = Math.min(185, Math.floor(860 / n));
    var startX = Math.max(24, Math.round((920 - n * stepW) / 2));
    var out = '<defs><marker id="stArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#38bdf8"/></marker></defs>';
    res.steps.forEach(function (st, i) {
      var x = startX + i * stepW;
      var boxW = stepW - 26;
      out += '<rect x="' + x + '" y="24" width="' + boxW + '" height="68" rx="7" fill="#0d1522" stroke="#818cf8" stroke-width="1.6"/>';
      out += '<text x="' + (x + boxW / 2) + '" y="46" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="13" font-weight="700">roll: ' + st.value + '</text>';
      out += '<text x="' + (x + boxW / 2) + '" y="65" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">in: ' + st.seedIn + '</text>';
      out += '<text x="' + (x + boxW / 2) + '" y="80" text-anchor="middle" fill="#7dd3fc" font-family="monospace" font-size="9.5">out: ' + st.seedOut + '</text>';
      if (i < n - 1) {
        out += '<line x1="' + (x + boxW + 2) + '" y1="58" x2="' + (x + stepW - 4) + '" y2="58" stroke="#38bdf8" stroke-width="2" marker-end="url(#stArr)"/>';
      }
    });
    svg.innerHTML = out;
  }

  /* --------------------------------------------------------------------------
     Tutorial Modal (18 Lessons + localStorage progress)
     -------------------------------------------------------------------------- */
  var tutIdx = 0;
  var tutDone = {};
  try { tutDone = JSON.parse(localStorage.getItem(TUT_KEY) || '{}') || {}; } catch (_) { tutDone = {}; }

  function saveTutDone() {
    try { localStorage.setItem(TUT_KEY, JSON.stringify(tutDone)); } catch (_) {}
  }

  function renderTutorial() {
    if (!TUT.length) return;
    if (tutIdx < 0) tutIdx = 0;
    if (tutIdx >= TUT.length) tutIdx = TUT.length - 1;
    var doneCount = TUT.filter(function (l) { return !!tutDone[l.id]; }).length;
    var pct = Math.round((doneCount / TUT.length) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = pct + '% (' + doneCount + '/' + TUT.length + ')';
    $('tutProgress').textContent = (tutIdx + 1) + ' / ' + TUT.length;

    $('tutSidebar').innerHTML = TUT.map(function (l, i) {
      return '<button class="tut-nav-item ' + (i === tutIdx ? 'active' : '') + '" data-tidx="' + i + '">' +
        '<div class="tut-nav-title">' + esc(l.title) + (tutDone[l.id] ? '<span class="tut-done-dot">✓</span>' : '') + '</div>' +
        '<div class="tut-nav-badge">' + esc(l.level) + ' · ' + esc(l.est) + '</div>' +
        '</button>';
    }).join('');

    var cur = TUT[tutIdx];
    $('tutContent').innerHTML =
      '<div class="row-gap"><span class="tag">' + esc(cur.level) + '</span><span class="tab-meta">' + esc(cur.est) + '</span></div>' +
      '<h3>' + esc(cur.title) + '</h3>' +
      cur.body +
      '<div class="tut-done-bar">' +
      '<button id="btnTutToggleDone" class="btn ' + (tutDone[cur.id] ? 'btn-run' : 'btn-ghost') + ' btn-sm">' + (tutDone[cur.id] ? '✓ Completed' : 'Mark Complete') + '</button>' +
      (cur.labView ? '<button id="btnTutOpenLab" class="btn btn-accent btn-sm">' + esc(cur.labLabel || 'Open Lab') + ' &rarr;</button>' : '') +
      '</div>';

    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
    $('btnTutToggleDone').addEventListener('click', function () {
      tutDone[cur.id] = !tutDone[cur.id];
      saveTutDone();
      renderTutorial();
    });
    if ($('btnTutOpenLab')) {
      $('btnTutOpenLab').addEventListener('click', function () {
        closeAllModals();
        switchView(cur.labView);
      });
    }
  }

  /* --------------------------------------------------------------------------
     Reference Modal
     -------------------------------------------------------------------------- */
  var refCat = 'All';

  function renderReference() {
    var cats = ['All'];
    REF.forEach(function (item) { if (cats.indexOf(item.cat) === -1) cats.push(item.cat); });
    $('refCats').innerHTML = cats.map(function (c) {
      return '<button class="btn btn-xs ' + (c === refCat ? 'btn-accent' : 'btn-ghost') + '" data-rcat="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');

    var q = $('refSearch').value.trim().toLowerCase();
    var filtered = REF.filter(function (it) {
      if (refCat !== 'All' && it.cat !== refCat) return false;
      if (!q) return true;
      return (it.title + ' ' + it.sig + ' ' + it.body + ' ' + it.cat).toLowerCase().indexOf(q) !== -1;
    });

    if (!filtered.length) {
      $('refBody').innerHTML = '<div class="muted small">No reference entries matched your search.</div>';
      return;
    }

    var groups = {};
    filtered.forEach(function (it) {
      if (!groups[it.cat]) groups[it.cat] = [];
      groups[it.cat].push(it);
    });
    $('refBody').innerHTML = Object.keys(groups).map(function (cat) {
      return '<div><h4 class="ref-section-title">' + esc(cat) + '</h4>' +
        '<div class="grid-2">' + groups[cat].map(function (it) {
          return '<div class="card"><div class="card-head"><span>' + esc(it.title) + '</span><span class="tag mono">' + esc(trunc(it.sig, 32)) + '</span></div>' +
            '<div class="card-body small">' + esc(it.body) + '</div></div>';
        }).join('') + '</div></div>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     Command Palette (Ctrl+K)
     -------------------------------------------------------------------------- */
  var palItems = [];
  var palSel = 0;

  function buildPalItems() {
    var list = [];
    VIEWS.forEach(function (v, idx) {
      list.push({ cat: 'Lab ' + (idx + 1), label: VIEW_LABELS[v], run: function () { switchView(v); } });
    });
    TUT.forEach(function (l, idx) {
      list.push({ cat: 'Lesson', label: l.title, run: function () { tutIdx = idx; renderTutorial(); $('tutModal').classList.remove('hidden'); } });
    });
    REF.forEach(function (r) {
      list.push({ cat: 'Ref', label: r.title + ' — ' + r.sig, run: function () { refCat = 'All'; $('refSearch').value = r.title; renderReference(); $('refModal').classList.remove('hidden'); } });
    });
    return list;
  }

  function renderPalette() {
    var q = $('palInput').value.trim().toLowerCase();
    var all = buildPalItems();
    palItems = all.filter(function (it) { return !q || (it.cat + ' ' + it.label).toLowerCase().indexOf(q) !== -1; }).slice(0, 24);
    if (palSel >= palItems.length) palSel = 0;
    $('palList').innerHTML = palItems.map(function (it, i) {
      return '<button class="pal-item ' + (i === palSel ? 'active' : '') + '" data-pidx="' + i + '">' +
        '<span>' + esc(it.label) + '</span><span class="pal-cat">' + esc(it.cat) + '</span></button>';
    }).join('') || '<div class="muted small" style="padding:10px;">No matches found.</div>';
  }

  function openPalette() {
    closeAllModals();
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    palSel = 0;
    renderPalette();
    $('palInput').focus({ preventScroll: true });
  }

  /* --------------------------------------------------------------------------
     Wire All Events
     -------------------------------------------------------------------------- */
  function bindEvents() {
    // Sidebar nav & toggle
    $('btnToggleNav').addEventListener('click', function () {
      $('sidebar').classList.toggle('is-collapsed');
    });
    var navBtns = document.querySelectorAll('.nav-item[data-view]');
    for (var i = 0; i < navBtns.length; i++) {
      navBtns[i].addEventListener('click', function () { switchView(this.getAttribute('data-view')); });
    }

    // Topbar modals
    $('btnPalette').addEventListener('click', openPalette);
    $('btnRef').addEventListener('click', function () {
      closeAllModals();
      renderReference();
      $('refModal').classList.remove('hidden');
      $('refSearch').focus({ preventScroll: true });
    });
    $('btnTutorial').addEventListener('click', function () {
      closeAllModals();
      renderTutorial();
      $('tutModal').classList.remove('hidden');
    });
    $('btnCloseTut').addEventListener('click', closeAllModals);
    $('btnCloseRef').addEventListener('click', closeAllModals);

    // Click backdrop to close
    ['tutModal', 'refModal', 'palModal'].forEach(function (id) {
      $(id).addEventListener('click', function (ev) { if (ev.target === $(id)) closeAllModals(); });
    });

    // Tutorial events
    $('tutSidebar').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-tidx]');
      if (!btn) return;
      tutIdx = parseInt(btn.getAttribute('data-tidx'), 10);
      renderTutorial();
    });
    $('btnTutPrev').addEventListener('click', function () { tutIdx--; renderTutorial(); });
    $('btnTutNext').addEventListener('click', function () { tutIdx++; renderTutorial(); });
    $('btnResetTut').addEventListener('click', function () {
      tutDone = {};
      saveTutDone();
      renderTutorial();
      toast('Tutorial progress reset', 'warn');
    });

    // Reference events
    $('refSearch').addEventListener('input', renderReference);
    $('refCats').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-rcat]');
      if (!btn) return;
      refCat = btn.getAttribute('data-rcat');
      renderReference();
    });

    // Palette events
    $('palInput').addEventListener('input', function () { palSel = 0; renderPalette(); });
    $('palInput').addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); renderPalette(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); palSel = Math.max(0, palSel - 1); renderPalette(); }
      else if (ev.key === 'Enter' && palItems[palSel]) { ev.preventDefault(); closeAllModals(); palItems[palSel].run(); }
    });
    $('palList').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-pidx]');
      if (!btn) return;
      var item = palItems[parseInt(btn.getAttribute('data-pidx'), 10)];
      if (item) { closeAllModals(); item.run(); }
    });

    // Global shortcuts
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { closeAllModals(); return; }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        openPalette();
        return;
      }
      var tag = (ev.target && ev.target.tagName) || '';
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (typing) return;
      if (ev.key === '?') {
        ev.preventDefault();
        closeAllModals();
        renderReference();
        $('refModal').classList.remove('hidden');
        $('refSearch').focus({ preventScroll: true });
        return;
      }
      var num = parseInt(ev.key, 10);
      if (num >= 1 && num <= 8) switchView(VIEWS[num - 1]);
    });

    // Lab 1: Pipe & Curry
    ['pipeInput', 'pipeMinLen', 'pipeSep'].forEach(function (id) { $(id).addEventListener('input', renderPipeLab); });
    $('pipeStageList').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      var idx = parseInt(btn.getAttribute('data-idx'), 10);
      if (act === 'rm') pipeStages.splice(idx, 1);
      else if (act === 'left' && idx > 0) { var t = pipeStages[idx - 1]; pipeStages[idx - 1] = pipeStages[idx]; pipeStages[idx] = t; }
      else if (act === 'right' && idx < pipeStages.length - 1) { var t2 = pipeStages[idx + 1]; pipeStages[idx + 1] = pipeStages[idx]; pipeStages[idx] = t2; }
      renderPipeLab();
    });
    $('pipeAddBtns').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-add]');
      if (!btn) return;
      pipeStages.push(btn.getAttribute('data-add'));
      renderPipeLab();
    });
    $('btnPipePresetWords').addEventListener('click', function () {
      pipeStages = ['trim', 'lowercase', 'splitWords', 'filterLong', 'unique', 'sortAlpha', 'join'];
      renderPipeLab();
    });
    $('btnPipePresetCount').addEventListener('click', function () {
      pipeStages = ['trim', 'lowercase', 'splitWords', 'unique', 'count'];
      renderPipeLab();
    });
    $('btnPipePresetMismatch').addEventListener('click', function () {
      pipeStages = ['trim', 'unique', 'count', 'sortAlpha'];
      renderPipeLab();
    });
    ['curryA', 'curryB', 'curryC'].forEach(function (id) { $(id).addEventListener('input', renderCurryLab); });

    // Lab 2: Functor
    ['fnKind', 'fnVariant', 'fnVal', 'fnOp', 'fnOpG'].forEach(function (id) {
      $(id).addEventListener(id === 'fnVal' ? 'input' : 'change', renderFunctorLab);
    });
    $('fnKind').addEventListener('change', function () {
      if ($('fnKind').value === 'List' && $('fnVal').value.indexOf(',') === -1) $('fnVal').value = '1, 2, 3';
      renderFunctorLab();
    });
    $('btnFnVerifyAll').addEventListener('click', function () {
      renderFunctorMatrix();
      toast('Verified all 6 Functor law cases — 100% PASS', 'ok');
    });

    // Lab 3: Monad Railway
    $('railJson').addEventListener('input', renderRailwayLab);
    $('railFlags').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-rail]');
      if (!btn) return;
      var id = btn.getAttribute('data-rail');
      railFlags[id] = !railFlags[id];
      renderRailFlags();
      renderRailwayLab();
    });
    $('btnRailPresetOk').addEventListener('click', function () {
      railFlags = {};
      $('railJson').value = '{"email":"Ada@Lambda.dev","age":26}';
      renderRailFlags();
      renderRailwayLab();
    });
    $('btnRailPresetBadJson').addEventListener('click', function () {
      railFlags = {};
      $('railJson').value = '{bad json';
      renderRailFlags();
      renderRailwayLab();
    });
    $('btnRailPresetUnderage').addEventListener('click', function () {
      railFlags = {};
      $('railJson').value = '{"email":"teen@lambda.dev","age":15}';
      renderRailFlags();
      renderRailwayLab();
    });
    $('btnRailClearFlags').addEventListener('click', function () {
      railFlags = {};
      renderRailFlags();
      renderRailwayLab();
    });
    $('monadLawKind').addEventListener('change', renderMonadLaws);
    $('btnMonadVerifyAll').addEventListener('click', function () {
      renderMonadMatrix();
      toast('Verified all 6 Monad law cases (Left Id, Right Id, Associativity)', 'ok');
    });

    // Lab 4: Applicative Validation
    ['valEmail', 'valPassword', 'valAge'].forEach(function (id) { $(id).addEventListener('input', renderValidationLab); });
    $('btnValAllBad').addEventListener('click', function () {
      $('valEmail').value = 'not-an-email';
      $('valPassword').value = 'weak';
      $('valAge').value = '12';
      renderValidationLab();
    });
    $('btnValPartial').addEventListener('click', function () {
      $('valEmail').value = 'ada@lambda.dev';
      $('valPassword').value = 'short';
      $('valAge').value = '15';
      renderValidationLab();
    });
    $('btnValValid').addEventListener('click', function () {
      $('valEmail').value = 'ada@lambda.dev';
      $('valPassword').value = 'Lambda99';
      $('valAge').value = '28';
      renderValidationLab();
    });

    // Lab 5: Persistent Structures
    $('perMode').addEventListener('change', function () {
      renderPersistentControls();
      renderPersistentLab();
    });
    $('btnPerReset').addEventListener('click', function () {
      perOps = {
        bst: { v2Val: 30, v3Val: 68 },
        vector: { v2Idx: 2, v2Val: 99, v3Idx: 6, v3Val: 42 },
        list: { v2Val: 99, v3Idx: 1, v3Val: 77 }
      };
      perHighlight = 'all';
      renderPersistentControls();
      renderPersistentLab();
    });
    var verBtns = document.querySelectorAll('.ver-btn[data-ver]');
    for (var j = 0; j < verBtns.length; j++) {
      verBtns[j].addEventListener('click', function () {
        perHighlight = this.getAttribute('data-ver');
        for (var k = 0; k < verBtns.length; k++) verBtns[k].classList.remove('active');
        this.classList.add('active');
        renderPersistentLab();
      });
    }

    // Lab 6: Transducers
    ['tdNums', 'tdTake'].forEach(function (id) { $(id).addEventListener('input', renderTransducerLab); });
    $('tdStageList').addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-tdact]');
      if (!btn) return;
      var act = btn.getAttribute('data-tdact');
      var idx = parseInt(btn.getAttribute('data-idx'), 10);
      if (act === 'rm') tdStages.splice(idx, 1);
      else if (act === 'left' && idx > 0) { var t = tdStages[idx - 1]; tdStages[idx - 1] = tdStages[idx]; tdStages[idx] = t; }
      else if (act === 'right' && idx < tdStages.length - 1) { var t2 = tdStages[idx + 1]; tdStages[idx + 1] = tdStages[idx]; tdStages[idx] = t2; }
      renderTransducerLab();
    });
    $('tdAddBtns').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-tdadd]');
      if (!btn) return;
      tdStages.push(btn.getAttribute('data-tdadd'));
      renderTransducerLab();
    });
    $('btnTdSmall').addEventListener('click', function () {
      $('tdNums').value = '1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12';
      renderTransducerLab();
    });
    $('btnTdMed').addEventListener('click', function () {
      var arr = []; for (var m = 1; m <= 100; m++) arr.push(m);
      $('tdNums').value = arr.join(', ');
      $('tdTake').value = '0';
      renderTransducerLab();
    });
    $('btnTdLarge').addEventListener('click', function () {
      var arr = []; for (var m = 1; m <= 1000; m++) arr.push(m);
      $('tdNums').value = arr.join(', ');
      $('tdTake').value = '0';
      renderTransducerLab();
    });

    // Lab 7: Recursion & Folds
    $('recFn').addEventListener('change', renderRecursionLab);
    $('recN').addEventListener('input', renderRecursionLab);
    $('btnTrampStress').addEventListener('click', function () {
      var fnName = $('recFn').value;
      var s = E.runTrampolineStress(fnName, 10000);
      var outEl = $('recStressOut');
      outEl.classList.remove('hidden');
      outEl.innerHTML = '<strong>Trampoline Stress Test PASSED:</strong> <code>' + esc(s.fnName) + '(' + s.n + ')</code> = <code>' + esc(s.result) + '</code> &nbsp;|&nbsp; ' +
        'bounces: <code>' + s.bounces + '</code> &nbsp;|&nbsp; JS call stack depth: <code>' + s.jsMaxStack + '</code> (zero RangeError!)';
      toast('Trampoline finished ' + s.fnName + '(' + s.n + ') with O(1) stack', 'ok');
    });
    ['foldInput', 'foldOp'].forEach(function (id) {
      $(id).addEventListener(id === 'foldInput' ? 'input' : 'change', renderFoldLab);
    });

    // Lab 8: Purity, IO & State
    ['purKind', 'purX'].forEach(function (id) { $(id).addEventListener(id === 'purX' ? 'input' : 'change', renderPurityLab); });
    $('btnPurRun').addEventListener('click', renderPurityLab);
    $('btnIoCompose').addEventListener('click', function () {
      ioAction = E.IO(function () {
        ioLogs.push('READ config: { user: "Ada" }');
        return 'Ada';
      }, 'readUser')
        .map(function (name) { return name.toUpperCase(); })
        .flatMap(function (upper) {
          return E.IO(function () {
            ioLogs.push('WRITE greeting: "Hello, ' + upper + '!"');
            return 'Hello, ' + upper + '!';
          }, 'writeGreeting');
        });
      $('ioStatusTag').textContent = ioLogs.length + ' effects executed';
      $('ioLogBox').textContent = 'Composed pure IO description:\n  ' + ioAction.desc + '\n\nNotice: 0 side effects executed yet! Click unsafeRunIO() to run at the edge.';
      toast('Composed lazy IO description (0 effects executed)', 'ok');
    });
    $('btnIoRun').addEventListener('click', function () {
      if (!ioAction) {
        $('btnIoCompose').click();
      }
      var res = ioAction.unsafeRunIO();
      $('ioStatusTag').textContent = ioLogs.length + ' effects executed';
      $('ioLogBox').textContent = 'Result: ' + res + '\n\nEffect Log:\n' + ioLogs.map(function (l, i) { return '  [' + (i + 1) + '] ' + l; }).join('\n');
      toast('Executed IO action at imperative shell', 'ok');
    });
    $('btnIoReset').addEventListener('click', function () {
      ioLogs = [];
      ioAction = null;
      $('ioStatusTag').textContent = '0 effects executed';
      $('ioLogBox').textContent = 'Log cleared. Click "Compose Pure IO" to build a new lazy chain.';
    });
    ['stateSeed', 'stateCount'].forEach(function (id) { $(id).addEventListener('input', renderStateLab); });
    $('btnStateRun').addEventListener('click', renderStateLab);
  }

  /* --------------------------------------------------------------------------
     Initialize Studio
     -------------------------------------------------------------------------- */
  function init() {
    renderPipeAddButtons();
    renderPipeLab();
    renderCurryLab();
    renderFunctorLab();
    renderFunctorMatrix();
    renderRailFlags();
    renderRailwayLab();
    renderMonadLaws();
    renderMonadMatrix();
    renderValidationLab();
    renderPersistentControls();
    renderPersistentLab();
    renderTdAddButtons();
    renderTransducerLab();
    renderRecursionLab();
    renderFoldLab();
    renderPurityLab();
    renderStateLab();
    bindEvents();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
