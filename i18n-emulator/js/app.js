/* ============================================================================
   i18n, Localization & Design Systems Studio — UI Controller
   Uses window.I18nEngines, window.I18N_REFERENCE, window.I18N_TUTORIAL
   ============================================================================ */
(function () {
  'use strict';

  const E = window.I18nEngines;
  const REF = window.I18N_REFERENCE || [];
  const TUT = window.I18N_TUTORIAL || [];
  const VIEWS = ['tz', 'plural', 'num', 'bidi', 'icu', 'type', 'tokens', 'collate'];
  const PROG_KEY = 'i18n_studio_tut_done_v1';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function toast(msg, kind) {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'ok');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(`Copied ${label || 'to clipboard'}`, 'ok'))
        .catch(() => fallbackCopy(text, label));
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(`Copied ${label || 'to clipboard'}`, 'ok'); }
    catch (_) { toast('Copy failed — select manually', 'warn'); }
    ta.remove();
  }

  /* ------------------------------------------------------------------------
     NAVIGATION & MODALS
     ------------------------------------------------------------------------ */
  let currentView = 'tz';

  function switchView(viewId) {
    if (!VIEWS.includes(viewId)) return;
    currentView = viewId;
    document.querySelectorAll('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewId));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + viewId));
    if (viewId === 'tz') renderTzLab();
    else if (viewId === 'plural') renderPluralLab();
    else if (viewId === 'num') renderNumLab();
    else if (viewId === 'bidi') renderBidiLab();
    else if (viewId === 'icu') { renderIcuLab(); renderPseudoLab(); }
    else if (viewId === 'type') renderTypeLab();
    else if (viewId === 'tokens') renderTokensLab();
    else if (viewId === 'collate') renderCollateLab();
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  function closeAllModals() {
    ['tutModal', 'refModal', 'palModal'].forEach(closeModal);
  }

  /* ------------------------------------------------------------------------
     LAB 1: TIMEZONE, DST & ISO-8601
     ------------------------------------------------------------------------ */
  function initTzLab() {
    const sel = $('dstZone');
    const allZones = [...E.TIMEZONES, { id: 'Asia/Kathmandu', label: 'Kathmandu', city: 'Nepal (+05:45)', note: 'Quarter-hour offset' }];
    sel.innerHTML = allZones.map((z) => `<option value="${esc(z.id)}">${esc(z.id)} (${esc(z.label)})</option>`).join('');
    sel.value = 'America/New_York';

    const chips = $('dstPresetChips');
    chips.innerHTML = E.DST_PRESETS.map((p) => `<button class="chip muted" data-pid="${esc(p.id)}">${esc(p.label)}</button>`).join('');
    chips.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-pid]');
      if (!btn) return;
      const preset = E.DST_PRESETS.find((x) => x.id === btn.dataset.pid);
      if (!preset) return;
      $('dstZone').value = preset.tz;
      $('dstDate').value = `${preset.year}-${String(preset.month).padStart(2, '0')}-${String(preset.day).padStart(2, '0')}`;
      $('dstTime').value = `${String(preset.hour).padStart(2, '0')}:${String(preset.minute).padStart(2, '0')}`;
      renderDstCheck();
    });

    $('tzApplyBtn').addEventListener('click', renderTzLab);
    $('tzNowBtn').addEventListener('click', () => {
      $('tzUtcInput').value = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
      renderTzLab();
    });
    $('dstAnalyzeBtn').addEventListener('click', renderDstCheck);
    $('isoDateInput').addEventListener('input', renderIsoTrap);
    document.querySelectorAll('.iso-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('isoDateInput').value = btn.dataset.date;
        renderIsoTrap();
      });
    });

    renderTzLab();
    renderDstCheck();
    renderIsoTrap();
  }

  function renderTzLab() {
    const raw = $('tzUtcInput').value.trim();
    const d = new Date(raw);
    if (isNaN(d.getTime())) {
      $('tzUtcBadge').textContent = 'INVALID UTC';
      $('tzUtcBadge').className = 'tag err';
      return;
    }
    $('tzUtcBadge').textContent = d.toISOString().replace('.000Z', 'Z');
    $('tzUtcBadge').className = 'tag ok';

    const rows = E.compareTimezones(d);
    const tbody = $('tzTable').querySelector('tbody');
    tbody.innerHTML = rows.map((r) => `
      <tr>
        <td><strong>${esc(r.id)}</strong><div class="small muted">${esc(r.city)}</div></td>
        <td style="color:#f8fafc;">${esc(r.weekday)} ${esc(r.displayDate)} <strong>${esc(r.displayTime)}</strong></td>
        <td><span class="tag ${r.fractionalHour ? 'warn' : ''}">${esc(r.offsetLabel)} (${esc(r.zoneName)})</span></td>
        <td>${r.dayDelta === 0 ? '<span class="muted">Same day</span>' : `<span class="tag ${r.dayDelta > 0 ? 'ok' : 'purple'}">${esc(r.dayDeltaLabel)}</span>`}</td>
        <td>${r.isDst ? '<span class="tag warn">DST ON</span>' : '<span class="muted">Std</span>'}</td>
        <td class="small muted">${esc(r.note)}</td>
      </tr>
    `).join('');

    // SVG 24-hour bar chart showing local clock hour position
    const svg = $('tzSvg');
    const padL = 165, padR = 24, w = 860 - padL - padR;
    let out = `<line x1="${padL}" y1="16" x2="${padL + w}" y2="16" stroke="#1e293b"/>`;
    for (let h = 0; h <= 24; h += 3) {
      const x = padL + (h / 24) * w;
      out += `<line x1="${x}" y1="22" x2="${x}" y2="210" stroke="#172030" stroke-dasharray="3,3"/>`;
      out += `<text x="${x}" y="14" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace">${String(h).padStart(2, '0')}:00</text>`;
    }
    rows.forEach((r, i) => {
      const y = 30 + i * 22;
      const frac = (r.hour + r.minute / 60) / 24;
      const cx = padL + frac * w;
      const isNight = r.hour < 6 || r.hour >= 20;
      const col = r.id === 'UTC' ? '#38bdf8' : r.isDst ? '#fbbf24' : isNight ? '#818cf8' : '#34d399';
      out += `<text x="${padL - 8}" y="${y + 11}" fill="#cbd5e1" font-size="10.5" text-anchor="end" font-family="monospace">${esc(r.label)}</text>`;
      out += `<rect x="${padL}" y="${y}" width="${w}" height="14" rx="3" fill="#0f172a" stroke="#1e293b"/>`;
      out += `<rect x="${Math.max(padL, cx - 22)}" y="${y + 1}" width="44" height="12" rx="3" fill="${col}" opacity="0.28"/>`;
      out += `<circle cx="${cx}" cy="${y + 7}" r="4.5" fill="${col}"/>`;
      out += `<text x="${Math.min(padL + w - 26, Math.max(padL + 26, cx))}" y="${y + 10.5}" fill="#f8fafc" font-size="9" text-anchor="middle" font-family="monospace">${String(r.hour).padStart(2, '0')}:${String(r.minute).padStart(2, '0')}</text>`;
    });
    svg.innerHTML = out;
  }

  function renderDstCheck() {
    const tz = $('dstZone').value;
    const dm = $('dstDate').value.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const tm = $('dstTime').value.trim().match(/^(\d{1,2}):(\d{1,2})$/);
    if (!dm || !tm) {
      $('dstVerdict').className = 'verdict-banner err mt-12';
      $('dstVerdict').textContent = 'Use YYYY-MM-DD and HH:MM format.';
      return;
    }
    const res = E.analyzeWallTime({
      timeZone: tz,
      year: parseInt(dm[1], 10),
      month: parseInt(dm[2], 10),
      day: parseInt(dm[3], 10),
      hour: parseInt(tm[1], 10),
      minute: parseInt(tm[2], 10)
    });

    const tag = $('dstStatusTag');
    const verdict = $('dstVerdict');
    if (res.status === 'valid') {
      tag.className = 'tag ok'; tag.textContent = 'VALID (1 MATCH)';
      verdict.className = 'verdict-banner ok mt-12';
      verdict.innerHTML = `<span>&#10003; Unambiguous Wall Time</span><span>${esc(res.matches[0].offsetLabel)}</span>`;
      $('dstDetails').textContent = `${res.explanation}\nUTC: ${res.matches[0].utcIso}\nLocal: ${res.matches[0].local} (${res.matches[0].zoneName}, DST=${res.matches[0].isDst})`;
    } else if (res.status === 'nonexistent') {
      tag.className = 'tag err'; tag.textContent = 'DST GAP (0 MATCHES)';
      verdict.className = 'verdict-banner err mt-12';
      verdict.innerHTML = `<span>&#9888; Non-Existent Hour (Spring-Forward Gap)</span><span>0 UTC matches</span>`;
      let txt = res.explanation;
      if (res.transition) {
        txt += `\nTransition UTC: ${res.transition.utcIso}\nJump: ${res.transition.fromLocal} (${res.transition.fromOffset}) -> ${res.transition.toLocal} (${res.transition.toOffset}) [+${res.transition.gapMinutes}m]`;
      }
      txt += `\nIf shifted forward: ${res.shiftedForward.local} (${res.shiftedForward.offsetLabel})`;
      $('dstDetails').textContent = txt;
    } else {
      tag.className = 'tag warn'; tag.textContent = 'AMBIGUOUS (2 MATCHES)';
      verdict.className = 'verdict-banner warn mt-12';
      verdict.innerHTML = `<span>&#9888; Ambiguous Hour (Fall-Back Fold)</span><span>${res.matches.length} UTC matches</span>`;
      const lines = [res.explanation];
      res.matches.forEach((m, idx) => {
        lines.push(`Occurrence #${idx + 1}: UTC ${m.utcIso}  |  ${m.offsetLabel} (${m.zoneName}, DST=${m.isDst})`);
      });
      $('dstDetails').textContent = lines.join('\n');
    }
  }

  function renderIsoTrap() {
    const m = $('isoDateInput').value.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) { $('isoTrapOutput').innerHTML = '<div class="callout err">Enter date as YYYY-MM-DD</div>'; return; }
    const d = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)));
    const info = E.getISOWeekInfo(d);
    $('isoTrapOutput').innerHTML = `
      <div class="kv-list">
        <div><span>Calendar Date (yyyy-MM-dd)</span><code class="text-ok">${esc(info.correctYyyyFormat)}</code></div>
        <div><span>ISO Week-Date</span><code>${esc(info.isoWeekString)}</code></div>
        <div><span>Buggy <code>YYYY-MM-dd</code> output</span><code class="${info.mismatch ? 'text-err' : 'text-ok'}">${esc(info.buggyYYYYFormat)} ${info.mismatch ? '← WRONG YEAR!' : '(matches)'}</code></div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     LAB 2: CLDR PLURAL RULES
     ------------------------------------------------------------------------ */
  let plType = 'cardinal';
  const PL_PRESETS = [0, 1, 2, 3, 4, 5, 11, 21, 100, 1.5];

  function initPluralLab() {
    $('plChips').innerHTML = PL_PRESETS.map((v) => `<button class="chip muted" data-pv="${v}">${v}</button>`).join('');
    $('plChips').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-pv]');
      if (!btn) return;
      $('plNumber').value = btn.dataset.pv;
      $('plSlider').value = Math.min(105, Math.max(0, Math.round(Number(btn.dataset.pv))));
      renderPluralLab();
    });
    $('plNumber').addEventListener('input', () => {
      const v = Number($('plNumber').value);
      if (Number.isFinite(v)) $('plSlider').value = Math.min(105, Math.max(0, Math.round(v)));
      renderPluralLab();
    });
    $('plSlider').addEventListener('input', () => {
      $('plNumber').value = $('plSlider').value;
      renderPluralLab();
    });
    $('plBandLocale').addEventListener('change', renderPluralLab);
    document.querySelectorAll('[data-ptype]').forEach((btn) => {
      btn.addEventListener('click', () => {
        plType = btn.dataset.ptype;
        document.querySelectorAll('[data-ptype]').forEach((b) => b.classList.toggle('active', b === btn));
        renderPluralLab();
      });
    });
    renderPluralLab();
  }

  function catClass(cat) {
    return 'cat-' + (['zero', 'one', 'two', 'few', 'many', 'other'].includes(cat) ? cat : 'other');
  }

  function renderPluralLab() {
    const n = Number($('plNumber').value);
    const val = Number.isFinite(n) ? n : 0;
    $('plActiveVal').textContent = `n = ${val} (${plType})`;
    $('plSliderVal').textContent = String(val);

    $('plLocaleCards').innerHTML = E.PLURAL_LOCALES.map((loc) => {
      const res = E.evaluatePlural(loc.code, val, plType);
      const cats = res.categories.map((c) => `<span class="plural-band ${catClass(c)} ${c === res.category ? 'active' : ''}" style="width:auto;padding:0 5px;">${esc(c)}</span>`).join('');
      return `
        <div class="card" style="background:#0c111a;">
          <div class="card-head"><span>${esc(loc.name)} <code class="muted">(${esc(loc.code)})</code></span><span class="plural-band ${catClass(res.category)} active" style="width:auto;padding:0 7px;">${esc(res.category)}</span></div>
          <div class="card-body">
            <div dir="${loc.code === 'ar' ? 'rtl' : 'ltr'}" style="font-size:16px;font-weight:700;color:#f8fafc;margin-bottom:8px;">${esc(res.message)}</div>
            <div style="display:flex;flex-wrap:wrap;gap:3px;">${cats}</div>
          </div>
        </div>
      `;
    }).join('');

    // Band strip 0..50
    const bandLoc = $('plBandLocale').value;
    const strip = [];
    for (let i = 0; i <= 50; i++) {
      const r = E.evaluatePlural(bandLoc, i, plType);
      strip.push(`<span class="plural-band ${catClass(r.category)} ${i === val ? 'active' : ''}" title="${i} → ${r.category}">${i}</span>`);
    }
    $('plBandStrip').innerHTML = strip.join('');

    // Matrix
    const matrix = E.pluralMatrix(PL_PRESETS, plType);
    const thead = `<thead><tr><th>Locale</th>${PL_PRESETS.map((v) => `<th class="num">${v}</th>`).join('')}</tr></thead>`;
    const tbody = `<tbody>${matrix.map((row) => `
      <tr>
        <td><strong>${esc(row.code)}</strong> <span class="muted small">${esc(row.name)}</span></td>
        ${row.cells.map((c) => `<td class="num"><span class="plural-band ${catClass(c.category)} ${c.n === val ? 'active' : ''}" style="width:auto;padding:0 6px;">${esc(c.category)}</span></td>`).join('')}
      </tr>`).join('')}</tbody>`;
    $('plMatrixTable').innerHTML = thead + tbody;
  }

  /* ------------------------------------------------------------------------
     LAB 3: NUMBERS, CURRENCIES, FLOAT MONEY & ROUNDING
     ------------------------------------------------------------------------ */
  function initNumLab() {
    ['numInput', 'numStyle', 'numNotation', 'numCurrDisp', 'numPartsLocale', 'rndCustom', 'rndDecimals'].forEach((id) => {
      $(id).addEventListener('input', renderNumLab);
      $(id).addEventListener('change', renderNumLab);
    });
    renderNumLab();
  }

  function renderNumLab() {
    const val = Number($('numInput').value);
    const num = Number.isFinite(val) ? val : 0;
    const style = $('numStyle').value;
    const notation = $('numNotation').value;
    const currencyDisplay = $('numCurrDisp').value;

    const tbody = $('numTable').querySelector('tbody');
    tbody.innerHTML = E.NUMBER_LOCALES.map((loc) => {
      const r = E.formatNumberLocale(num, loc.code, { style, notation, currencyDisplay });
      const minor = r.resolved.maximumFractionDigits;
      return `
        <tr>
          <td><strong>${esc(loc.code)}</strong><div class="small muted">${esc(loc.label)}</div></td>
          <td dir="${loc.code.startsWith('ar') ? 'rtl' : 'ltr'}" style="color:#f8fafc;font-weight:700;font-size:13.5px;">${esc(r.formatted)}</td>
          <td><code>${r.groupSep === ' ' ? 'SPACE' : r.groupSep === '\u202f' ? 'NNBSP' : r.groupSep === '\u00a0' ? 'NBSP' : esc(r.groupSep)}</code></td>
          <td><code>${esc(r.decimalSep)}</code></td>
          <td>${minor}</td>
          <td class="small muted">${esc(loc.note)}</td>
        </tr>
      `;
    }).join('');

    // formatToParts chips
    const partsLoc = $('numPartsLocale').value;
    const partsRes = E.formatNumberLocale(num, partsLoc, { style, notation, currencyDisplay });
    $('numPartsChips').innerHTML = partsRes.parts.map((p) => {
      const disp = p.value === '\u202f' ? 'NNBSP' : p.value === '\u00a0' ? 'NBSP' : p.value === ' ' ? '␣' : p.value;
      return `<span class="part-chip t-${esc(p.type)}"><span class="pval">${esc(disp)}</span><span class="ptype">${esc(p.type)}</span></span>`;
    }).join('');

    // Float money trap
    const floatCases = E.simulateFloatMoneyTrap();
    $('floatMoneyTable').innerHTML = `
      <thead><tr><th>Expression</th><th>IEEE-754 Float</th><th>Minor Units</th><th>Exact Decimal</th></tr></thead>
      <tbody>${floatCases.map((c) => `
        <tr>
          <td>${esc(c.label)}</td>
          <td class="${c.floatEqExpected ? 'text-ok' : 'text-err'}">${esc(c.floatRaw)}</td>
          <td>${esc(c.minorUnits)}</td>
          <td class="text-ok"><strong>${esc(c.exactDecimal)}</strong></td>
        </tr>`).join('')}</tbody>
    `;

    // Rounding comparison
    const dec = parseInt($('rndDecimals').value, 10) || 0;
    const custom = $('rndCustom').value.trim();
    const list = ['0.5', '1.5', '2.5', '3.5', '4.5', '-2.5', '-3.5'];
    if (custom && !list.includes(custom) && Number.isFinite(Number(custom))) list.unshift(custom);
    const rndRows = E.roundingComparison(list, dec);
    $('roundingTable').innerHTML = `
      <thead><tr><th>Input</th><th class="num">Half-Even</th><th class="num">Half-Up</th><th class="num">Half-Ceil</th><th class="num">Trunc</th></tr></thead>
      <tbody>${rndRows.map((r) => `
        <tr>
          <td><strong>${esc(r.input)}</strong></td>
          <td class="num text-ok">${r.halfEven}</td>
          <td class="num text-warn">${r.halfUp}</td>
          <td class="num">${r.halfCeil}</td>
          <td class="num muted">${r.trunc}</td>
        </tr>`).join('')}</tbody>
    `;
    const posHalves = ['0.5', '1.5', '2.5', '3.5', '4.5', '5.5'];
    const sumExact = posHalves.reduce((s, v) => s + Number(v), 0);
    const sumEven = posHalves.reduce((s, v) => s + E.roundDecimal(v, 0, 'half-even'), 0);
    const sumUp = posHalves.reduce((s, v) => s + E.roundDecimal(v, 0, 'half-up'), 0);
    $('rndBiasNote').textContent = `Sum of [0.5..5.5]: exact = ${sumExact} · Half-Even = ${sumEven} (drift ${sumEven - sumExact}) · Half-Up = ${sumUp} (drift +${sumUp - sumExact})`;
  }

  /* ------------------------------------------------------------------------
     LAB 4: BIDI & RTL LAYOUT
     ------------------------------------------------------------------------ */
  let bidiDir = 'ltr';

  function initBidiLab() {
    document.querySelectorAll('[data-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bidiDir = btn.dataset.dir;
        document.querySelectorAll('[data-dir]').forEach((b) => b.classList.toggle('active', b === btn));
        renderBidiLab();
      });
    });
    const presets = $('bidiPresets');
    presets.innerHTML = E.BIDI_PRESETS.map((p) => `<button class="chip muted" data-bp="${esc(p.id)}">${esc(p.label)}</button>`).join('');
    presets.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-bp]');
      if (!btn) return;
      const p = E.BIDI_PRESETS.find((x) => x.id === btn.dataset.bp);
      if (!p) return;
      $('bidiInput').value = p.text;
      bidiDir = p.baseDir;
      document.querySelectorAll('[data-dir]').forEach((b) => b.classList.toggle('active', b.dataset.dir === bidiDir));
      renderBidiLab();
    });
    $('bidiInput').addEventListener('input', renderBidiLab);
    $('bidiIsolate').addEventListener('change', renderBidiLab);
    renderBidiLab();
  }

  function renderBidiLab() {
    const isRtl = bidiDir === 'rtl';
    ['bidiLogicalPreview', 'bidiPhysicalPreview'].forEach((id) => $(id).setAttribute('dir', bidiDir));
    const title = isRtl ? 'إشعار شحن الطلب' : 'Order Notification';
    const body = isRtl ? 'تم شحن طلبك من Acme Store اليوم.' : 'Your package from Acme Store shipped today.';
    const btnTxt = isRtl ? '← تتبّع الطلب' : 'Track Order →';
    const badge = isRtl ? 'قيد التوصيل' : 'IN TRANSIT';
    $('bidiLogTitle').textContent = $('bidiPhysTitle').textContent = title;
    $('bidiLogBody').textContent = $('bidiPhysBody').textContent = body;
    $('bidiLogBtn').textContent = $('bidiPhysBtn').textContent = btnTxt;
    $('bidiLogBadge').textContent = $('bidiPhysBadge').textContent = badge;

    const text = $('bidiInput').value;
    const analysis = E.analyzeBidiString(text, bidiDir);
    $('bidiLogicalCells').innerHTML = analysis.chars.slice(0, 48).map((c) => `
      <span class="bidi-cell cls-${esc(c.cls)}" title="${esc(c.codePoint)}">
        <span class="idx">${c.index}</span>
        <span>${c.char === ' ' ? '␣' : esc(c.char)}</span>
        <span class="cls">${esc(c.cls)}</span>
      </span>
    `).join('');

    $('bidiVisualRuns').innerHTML = `<div style="direction:${bidiDir};display:flex;flex-wrap:wrap;gap:4px;">` +
      analysis.visualRuns.map((run) => {
        const s = run.chars.map((c) => c.char).join('');
        const cls = run.kind === 'EN' ? 'en' : run.dir;
        return `<span class="bidi-visual-run ${cls}" dir="${run.dir}" title="dir=${run.dir}">${esc(s)}</span>`;
      }).join('') + `</div>`;

    const iso = $('bidiIsolate').checked;
    const sampleName = 'أحمد (Pro)!';
    $('bidiIsolationDemo').innerHTML = iso
      ? `<div dir="ltr">User: <bdi>${esc(sampleName)}</bdi> — 3 messages</div><div class="small text-ok mt-8">With &lt;bdi&gt;: punctuation &amp; count stay anchored cleanly in LTR.</div>`
      : `<div dir="ltr">User: ${esc(sampleName)} — 3 messages</div><div class="small text-warn mt-8">Without &lt;bdi&gt;: RTL punctuation inside user input can leak into surrounding LTR runs.</div>`;
  }

  /* ------------------------------------------------------------------------
     LAB 5: ICU MESSAGEFORMAT & PSEUDO-LOCALIZATION
     ------------------------------------------------------------------------ */
  function initIcuLab() {
    const bar = $('icuPresetBar');
    bar.innerHTML = E.ICU_PRESETS.map((p) => `<button class="btn btn-ghost btn-sm" data-icu="${esc(p.id)}">${esc(p.label)}</button>`).join('');
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-icu]');
      if (!btn) return;
      const p = E.ICU_PRESETS.find((x) => x.id === btn.dataset.icu);
      if (!p) return;
      $('icuPattern').value = p.pattern;
      $('icuLocale').value = p.locale;
      $('icuName').value = p.vars.name;
      $('icuCount').value = p.vars.count;
      $('icuGender').value = p.vars.gender;
      renderIcuLab();
    });
    const first = E.ICU_PRESETS[0];
    $('icuPattern').value = first.pattern;
    $('icuLocale').value = first.locale;

    ['icuPattern', 'icuLocale', 'icuName', 'icuCount', 'icuGender'].forEach((id) => {
      $(id).addEventListener('input', renderIcuLab);
      $(id).addEventListener('change', renderIcuLab);
    });
    ['pseudoInput', 'pseudoExpand', 'pseudoBtnW', 'pseudoBrackets'].forEach((id) => {
      $(id).addEventListener('input', renderPseudoLab);
      $(id).addEventListener('change', renderPseudoLab);
    });
    renderIcuLab();
    renderPseudoLab();
  }

  function renderIcuLab() {
    const pattern = $('icuPattern').value;
    const locale = $('icuLocale').value;
    const vars = {
      name: $('icuName').value,
      count: Number($('icuCount').value),
      gender: $('icuGender').value
    };
    try {
      const out = E.formatIcuMessage(pattern, vars, locale);
      $('icuStatus').className = 'tag ok'; $('icuStatus').textContent = 'VALID ICU';
      $('icuOutput').setAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
      $('icuOutput').textContent = out;
    } catch (err) {
      $('icuStatus').className = 'tag err'; $('icuStatus').textContent = 'PARSE ERROR';
      $('icuOutput').textContent = err.message;
    }
  }

  function renderPseudoLab() {
    const text = $('pseudoInput').value;
    const expandPct = Number($('pseudoExpand').value);
    const widthPx = Number($('pseudoBtnW').value);
    const brackets = $('pseudoBrackets').checked;
    $('pseudoExpandVal').textContent = `+${expandPct}%`;
    $('pseudoExpTag').textContent = `+${expandPct}%`;
    $('pseudoBtnWVal').textContent = `${widthPx}px`;

    const res = E.pseudoLocalize(text, { expandPct, brackets });
    $('pseudoOutput').textContent = `${res.pseudo}\n\nLength: ${res.originalLength} → ${res.pseudoLength} chars (+${res.expansionPct}%) · Placeholders preserved!`;

    const origBtn = $('truncOrigBtn');
    const pseudoBtn = $('truncPseudoBtn');
    origBtn.style.width = `${widthPx}px`;
    pseudoBtn.style.width = `${widthPx}px`;
    origBtn.textContent = text;
    pseudoBtn.textContent = res.pseudo;

    const clipped = pseudoBtn.scrollWidth > pseudoBtn.clientWidth + 1;
    pseudoBtn.classList.toggle('overflow', clipped);
    const diff = pseudoBtn.scrollWidth - pseudoBtn.clientWidth;
    const verdict = $('truncVerdict');
    if (clipped) {
      verdict.className = 'verdict-banner err mt-8';
      verdict.innerHTML = `<span>&#9888; TRUNCATED by ~${diff}px!</span><span>Avoid fixed width: ${widthPx}px</span>`;
    } else {
      verdict.className = 'verdict-banner ok mt-8';
      verdict.innerHTML = `<span>&#10003; Fits cleanly inside ${widthPx}px</span><span>Safe for +${expandPct}% expansion</span>`;
    }
  }

  /* ------------------------------------------------------------------------
     LAB 6: FLUID TYPOGRAPHY (clamp()) & SPACING SCALE
     ------------------------------------------------------------------------ */
  function initTypeLab() {
    const ratioSel = $('tyRatio');
    ratioSel.innerHTML = E.TYPE_RATIOS.map((r) => `<option value="${r.value}">${r.value.toFixed(3)} — ${esc(r.name)}</option>`).join('');
    ratioSel.value = '1.25';

    ['tyMinPx', 'tyMaxPx', 'tyMinVw', 'tyMaxVw', 'tyRootPx', 'tyVwScrub', 'tyRatio', 'tyBasePx', 'tySpaceGrid'].forEach((id) => {
      $(id).addEventListener('input', renderTypeLab);
      $(id).addEventListener('change', renderTypeLab);
    });
    $('typeCopyCss').addEventListener('click', () => copyText($('tyCssExport').textContent, 'CSS Custom Properties'));
    renderTypeLab();
  }

  function renderTypeLab() {
    const minPx = Number($('tyMinPx').value) || 16;
    const maxPx = Number($('tyMaxPx').value) || 36;
    const minVw = Number($('tyMinVw').value) || 320;
    const maxVw = Number($('tyMaxVw').value) || 1440;
    const rootPx = Number($('tyRootPx').value) || 16;
    const curVw = Number($('tyVwScrub').value) || 768;

    const c = E.calcClamp({ minPx, maxPx, minVw, maxVw, rootPx });
    const curPx = c.evaluateAt(curVw);
    $('tyVwScrubVal').textContent = `${curVw}px`;
    $('clampCurTag').textContent = `${curPx.toFixed(2)}px @ ${curVw}px`;
    $('tyClampOut').textContent = `font-size: ${c.css};`;

    // Plot curve SVG
    const svg = $('tyCurveSvg');
    const padL = 48, padR = 24, padT = 20, padB = 34;
    const pw = 820 - padL - padR, ph = 220 - padT - padB;
    const xMin = 240, xMax = 1600;
    const yMin = Math.max(8, Math.min(minPx, maxPx) - 6);
    const yMax = Math.max(minPx, maxPx) + 8;
    const sx = (vw) => padL + ((vw - xMin) / (xMax - xMin)) * pw;
    const sy = (px) => padT + ph - ((px - yMin) / (yMax - yMin)) * ph;

    let pathD = '';
    for (let vw = xMin; vw <= xMax; vw += 8) {
      const y = c.evaluateAt(vw);
      pathD += (vw === xMin ? 'M' : 'L') + `${sx(vw).toFixed(1)},${sy(y).toFixed(1)} `;
    }
    const cx = sx(curVw), cy = sy(curPx);
    svg.innerHTML = `
      <rect x="${sx(minVw)}" y="${padT}" width="${Math.max(0, sx(maxVw) - sx(minVw))}" height="${ph}" fill="rgba(56,189,248,0.06)"/>
      <line x1="${padL}" y1="${sy(minPx)}" x2="${padL + pw}" y2="${sy(minPx)}" stroke="#334155" stroke-dasharray="4,4"/>
      <line x1="${padL}" y1="${sy(maxPx)}" x2="${padL + pw}" y2="${sy(maxPx)}" stroke="#334155" stroke-dasharray="4,4"/>
      <text x="${padL - 6}" y="${sy(minPx) + 3}" fill="#94a3b8" font-size="10" text-anchor="end" font-family="monospace">${minPx}px</text>
      <text x="${padL - 6}" y="${sy(maxPx) + 3}" fill="#94a3b8" font-size="10" text-anchor="end" font-family="monospace">${maxPx}px</text>
      <text x="${sx(minVw)}" y="206" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace">${minVw}px</text>
      <text x="${sx(maxVw)}" y="206" fill="#94a3b8" font-size="10" text-anchor="middle" font-family="monospace">${maxVw}px</text>
      <path d="${pathD}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
      <line x1="${cx}" y1="${padT}" x2="${cx}" y2="${padT + ph}" stroke="#34d399" stroke-width="1.5" stroke-dasharray="3,3"/>
      <circle cx="${cx}" cy="${cy}" r="5.5" fill="#34d399" stroke="#090c11" stroke-width="2"/>
      <text x="${cx}" y="${Math.max(padT + 12, cy - 10)}" fill="#a7f3d0" font-size="11" font-weight="700" text-anchor="middle" font-family="monospace">${curPx.toFixed(1)}px</text>
    `;

    // Modular scale
    const ratio = Number($('tyRatio').value) || 1.25;
    const basePx = Number($('tyBasePx').value) || 16;
    const scale = E.buildTypeScale(basePx, ratio, minVw, maxVw, rootPx);
    $('tyScaleTable').innerHTML = `
      <thead><tr><th>Token</th><th class="num">Min</th><th class="num">@ ${curVw}px</th><th class="num">Max</th><th>Sample</th></tr></thead>
      <tbody>${scale.map((s) => `
        <tr>
          <td><code>${esc(s.token)}</code></td>
          <td class="num muted">${s.minPx}px</td>
          <td class="num text-ok">${s.evaluateAt(curVw)}px</td>
          <td class="num">${s.maxPx}px</td>
          <td style="font-size:${Math.min(24, Math.max(11, s.evaluateAt(curVw)))}px;font-weight:700;color:#f8fafc;line-height:1.1;">Aa</td>
        </tr>`).join('')}</tbody>
    `;

    // Spacing scale
    const grid = Number($('tySpaceGrid').value) || 4;
    const mults = [1, 2, 3, 4, 6, 8, 12];
    $('tySpacingBars').innerHTML = mults.map((m) => {
      const px = grid * m;
      return `<div class="bar-row"><span class="bar-label">--space-${m}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, (px / 96) * 100)}%;"></div></div><span class="bar-val">${px}px (${(px / rootPx).toFixed(2)}rem)</span></div>`;
    }).join('');

    const cssLines = [':root {'];
    scale.forEach((s) => cssLines.push(`  ${s.token}: ${s.css};`));
    mults.forEach((m) => cssLines.push(`  --space-${m}: ${((grid * m) / rootPx).toFixed(3)}rem; /* ${grid * m}px */`));
    cssLines.push('}');
    $('tyCssExport').textContent = cssLines.join('\n');
  }

  /* ------------------------------------------------------------------------
     LAB 7: DESIGN TOKENS & WCAG 2.2
     ------------------------------------------------------------------------ */
  let activeThemeKey = 'dark';
  let tokExportFmt = 'css';
  let workingThemes = JSON.parse(JSON.stringify(E.TOKEN_THEMES));

  function initTokensLab() {
    document.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeThemeKey = btn.dataset.theme;
        document.querySelectorAll('[data-theme]').forEach((b) => b.classList.toggle('active', b === btn));
        renderTokenEditors();
        renderTokensLab();
      });
    });
    document.querySelectorAll('[data-tokexp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tokExportFmt = btn.dataset.tokexp;
        document.querySelectorAll('[data-tokexp]').forEach((b) => b.classList.toggle('active', b === btn));
        renderTokensLab();
      });
    });
    $('tokResetBtn').addEventListener('click', () => {
      workingThemes = JSON.parse(JSON.stringify(E.TOKEN_THEMES));
      renderTokenEditors();
      renderTokensLab();
      toast('Reset theme tokens', 'ok');
    });
    $('tokCopyExport').addEventListener('click', () => copyText($('tokExportBox').textContent, tokExportFmt.toUpperCase() + ' tokens'));
    renderTokenEditors();
    renderTokensLab();
  }

  function renderTokenEditors() {
    const theme = workingThemes[activeThemeKey];
    const box = $('tokEditors');
    box.innerHTML = Object.entries(theme.primitive).map(([k, hex]) => `
      <div class="tok-swatch-row">
        <span>--prim-${esc(k)}</span>
        <div class="row-gap">
          <code class="muted">${esc(hex)}</code>
          <input type="color" data-pk="${esc(k)}" value="${esc(hex)}" aria-label="Color for ${esc(k)}" />
        </div>
      </div>
    `).join('');
    box.querySelectorAll('input[type="color"]').forEach((inp) => {
      inp.addEventListener('input', () => {
        workingThemes[activeThemeKey].primitive[inp.dataset.pk] = inp.value;
        inp.previousElementSibling.textContent = inp.value;
        renderTokensLab();
      });
    });
  }

  function renderTokensLab() {
    const theme = workingThemes[activeThemeKey];
    const res = E.resolveThemeTokens(theme);
    const c = res.component;
    $('tokThemeTag').textContent = theme.name.toUpperCase();

    const prev = $('tokPreview');
    prev.style.background = c['card-bg'];
    prev.style.color = c['card-fg'];
    $('tokPrevMuted').style.color = c['card-muted'];
    const btn = $('tokPrevBtn');
    btn.style.background = c['btn-primary-bg'];
    btn.style.color = c['btn-primary-fg'];
    $('tokPrevOk').style.color = c['badge-ok-fg'];
    $('tokPrevErr').style.color = c['badge-err-fg'];

    const passCount = res.checks.filter((x) => x.aaNormal).length;
    $('tokPassTag').textContent = `${passCount}/${res.checks.length} AA PASS`;
    $('tokPassTag').className = passCount === res.checks.length ? 'tag ok' : 'tag warn';

    $('tokWcagTable').innerHTML = `
      <thead><tr><th>Pair</th><th>Colors</th><th class="num">Ratio</th><th>Grade</th></tr></thead>
      <tbody>${res.checks.map((ch) => `
        <tr>
          <td>${esc(ch.label)}</td>
          <td><span class="color-dot" style="background:${esc(ch.fg)}"></span> ${esc(ch.fg)} on <span class="color-dot" style="background:${esc(ch.bg)}"></span> ${esc(ch.bg)}</td>
          <td class="num"><strong>${ch.ratio.toFixed(2)}:1</strong></td>
          <td><span class="tag ${ch.grade === 'AAA' || ch.grade === 'AA' ? 'ok' : ch.grade === 'AA Large' ? 'warn' : 'err'}">${esc(ch.grade)}</span></td>
        </tr>`).join('')}</tbody>
    `;

    $('tokExportBox').textContent = tokExportFmt === 'css'
      ? E.exportTokensCss(theme.name, theme)
      : E.exportTokensJson(theme);
  }

  /* ------------------------------------------------------------------------
     LAB 8: COLLATION & TEXT EXPANSION
     ------------------------------------------------------------------------ */
  function initCollateLab() {
    const bar = $('colPresetBar');
    bar.innerHTML = E.COLLATION_PRESETS.map((p) => `<button class="btn btn-ghost btn-sm" data-cp="${esc(p.id)}">${esc(p.label.split('(')[0].trim())}</button>`).join('');
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-cp]');
      if (!btn) return;
      const p = E.COLLATION_PRESETS.find((x) => x.id === btn.dataset.cp);
      if (!p) return;
      $('colItems').value = p.items.join(', ');
      renderCollateLab();
    });
    ['colItems', 'colSensitivity', 'colNumeric', 'colIgnorePunct', 'expInput'].forEach((id) => {
      $(id).addEventListener('input', renderCollateLab);
      $(id).addEventListener('change', renderCollateLab);
    });
    document.querySelectorAll('.exp-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('expInput').value = btn.dataset.txt;
        renderCollateLab();
      });
    });
    renderCollateLab();
  }

  function renderCollateLab() {
    const items = $('colItems').value.split(',').map((s) => s.trim()).filter(Boolean);
    const opts = {
      numeric: $('colNumeric').checked,
      sensitivity: $('colSensitivity').value,
      ignorePunctuation: $('colIgnorePunct').checked
    };
    const naive = E.sortNaiveUtf16(items);
    const cols = [
      { title: 'Naive UTF-16 .sort()', list: naive, badge: 'BUGGY', badgeCls: 'err' },
      { title: 'en-US Collator', list: E.sortWithCollator(items, 'en-US', opts), badge: 'en-US', badgeCls: '' },
      { title: 'de-DE Collator', list: E.sortWithCollator(items, 'de-DE', opts), badge: 'de-DE', badgeCls: 'warn' },
      { title: 'sv-SE (Swedish)', list: E.sortWithCollator(items, 'sv-SE', opts), badge: 'sv-SE', badgeCls: 'purple' }
    ];
    $('colResults').innerHTML = cols.map((c) => `
      <div class="card" style="background:#0c111a;">
        <div class="card-head"><span>${esc(c.title)}</span><span class="tag ${c.badgeCls}">${esc(c.badge)}</span></div>
        <div class="card-body tight">
          <ol class="mono small" style="margin:0;padding-left:22px;line-height:1.75;">
            ${c.list.map((w, i) => `<li style="color:${naive[i] !== w ? '#7dd3fc' : '#cbd5e1'};">${esc(w)}</li>`).join('')}
          </ol>
        </div>
      </div>
    `).join('');

    // Text expansion SVG
    const text = $('expInput').value;
    const est = E.estimateExpansion(text);
    const maxLen = Math.max(10, ...est.map((x) => x.estChars));
    $('expLenTag').textContent = `${text.trim().length} chars baseline`;
    const padL = 160, padR = 95, w = 820 - padL - padR;
    $('expSvg').innerHTML = est.map((d, i) => {
      const y = 16 + i * 26;
      const bw = Math.max(8, (d.estChars / maxLen) * w);
      const col = d.scaledPct === 0 ? '#38bdf8' : d.scaledPct > 40 ? '#fb7185' : d.scaledPct > 0 ? '#fbbf24' : '#34d399';
      const sign = d.scaledPct > 0 ? '+' : '';
      return `
        <text x="${padL - 8}" y="${y + 13}" fill="#cbd5e1" font-size="11" text-anchor="end" font-family="monospace">${esc(d.lang)}</text>
        <rect x="${padL}" y="${y}" width="${w}" height="17" rx="3" fill="#0f172a" stroke="#1e293b"/>
        <rect x="${padL}" y="${y + 1}" width="${bw.toFixed(1)}" height="15" rx="3" fill="${col}" opacity="0.75"/>
        <text x="${padL + w + 8}" y="${y + 12.5}" fill="#f8fafc" font-size="11" font-family="monospace">${sign}${d.scaledPct}% (${d.estChars})</text>
      `;
    }).join('');
  }

  /* ------------------------------------------------------------------------
     TUTORIAL MODAL (18 Lessons, localStorage progress)
     ------------------------------------------------------------------------ */
  let tutIdx = 0;

  function loadTutDone() {
    try { return JSON.parse(localStorage.getItem(PROG_KEY) || '{}'); }
    catch (_) { return {}; }
  }

  function saveTutDone(map) {
    try { localStorage.setItem(PROG_KEY, JSON.stringify(map)); } catch (_) {}
  }

  function renderTut() {
    const done = loadTutDone();
    const doneCount = TUT.filter((l) => done[l.id]).length;
    $('tutProgFill').style.width = `${TUT.length ? (doneCount / TUT.length) * 100 : 0}%`;
    $('tutProgText').textContent = `${doneCount} / ${TUT.length} done`;
    $('tutMeta').textContent = `${tutIdx + 1} / ${TUT.length}`;

    $('tutNavList').innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${esc(l.title)}${done[l.id] ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)}</span>
      </button>
    `).join('');

    const cur = TUT[tutIdx];
    const isDone = Boolean(done[cur.id]);
    $('tutContent').innerHTML = `
      <span class="tag">${esc(cur.level)}</span>
      <h3>${esc(cur.title)}</h3>
      ${cur.html}
      <div class="tut-done-bar">
        <label class="check-row"><input type="checkbox" id="tutDoneChk" ${isDone ? 'checked' : ''} /> Mark lesson complete</label>
        <span class="small muted">Saved locally in browser</span>
      </div>
    `;
    $('tutDoneChk').addEventListener('change', (e) => {
      const m = loadTutDone();
      m[cur.id] = e.target.checked;
      saveTutDone(m);
      renderTut();
    });
    $('tutPrev').disabled = tutIdx === 0;
    $('tutNext').disabled = tutIdx >= TUT.length - 1;
  }

  /* ------------------------------------------------------------------------
     REFERENCE MODAL & COMMAND PALETTE
     ------------------------------------------------------------------------ */
  function renderRef() {
    const q = $('refSearch').value.trim().toLowerCase();
    let count = 0;
    const html = REF.map((sec) => {
      const rows = sec.rows.filter((r) => !q || sec.section.toLowerCase().includes(q) || r.some((cell) => cell.toLowerCase().includes(q)));
      if (!rows.length) return '';
      count += rows.length;
      return `
        <div>
          <h4 class="ref-section-title">${esc(sec.section)}</h4>
          <div class="table-wrap"><table class="mono-table">
            <thead><tr>${sec.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>${rows.map((r) => `<tr>${r.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table></div>
        </div>
      `;
    }).join('');
    $('refBody').innerHTML = html || '<div class="muted">No matching entries found.</div>';
    $('refCount').textContent = `${count} rows`;
  }

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const items = [];
    document.querySelectorAll('.nav-item').forEach((btn) => {
      const lbl = btn.querySelector('.nav-label').textContent;
      items.push({ cat: 'LAB', label: lbl, action: () => switchView(btn.dataset.view) });
    });
    TUT.forEach((l, i) => items.push({ cat: 'LESSON', label: l.title, action: () => { tutIdx = i; renderTut(); openModal('tutModal'); } }));
    items.push({ cat: 'MODAL', label: 'Open Quick Reference (?)', action: () => { renderRef(); openModal('refModal'); } });

    const filtered = items.filter((it) => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q));
    $('palList').innerHTML = filtered.slice(0, 24).map((it, idx) => `
      <button class="pal-item ${idx === 0 ? 'active' : ''}" data-pidx="${idx}">
        <span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span>
      </button>
    `).join('');
    $('palList').querySelectorAll('.pal-item').forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        closeModal('palModal');
        filtered[idx].action();
      });
    });
  }

  /* ------------------------------------------------------------------------
     BOOT & GLOBAL SHORTCUTS
     ------------------------------------------------------------------------ */
  function init() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnTutorial').addEventListener('click', () => { renderTut(); openModal('tutModal'); });
    $('btnRef').addEventListener('click', () => { renderRef(); openModal('refModal'); $('refSearch').focus({ preventScroll: true }); });
    $('btnPalette').addEventListener('click', () => { $('palInput').value = ''; renderPalette(); openModal('palModal'); $('palInput').focus({ preventScroll: true }); });

    document.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', () => closeModal(btn.dataset.close)));
    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeModal(id); });
    });

    $('tutNavList').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-ti]');
      if (!btn) return;
      tutIdx = Number(btn.dataset.ti);
      renderTut();
    });
    $('tutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTut(); } });
    $('tutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTut(); } });
    $('tutOpenLab').addEventListener('click', () => {
      const lab = TUT[tutIdx].lab;
      closeModal('tutModal');
      switchView(lab);
    });
    $('tutResetProg').addEventListener('click', () => { saveTutDone({}); renderTut(); toast('Tutorial progress reset', 'warn'); });

    $('refSearch').addEventListener('input', renderRef);
    $('palInput').addEventListener('input', renderPalette);

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('palInput').value = '';
        renderPalette();
        openModal('palModal');
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (e.key === 'Escape') { closeAllModals(); return; }
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?') { renderRef(); openModal('refModal'); $('refSearch').focus({ preventScroll: true }); return; }
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= VIEWS.length) switchView(VIEWS[n - 1]);
    });

    initTzLab();
    initPluralLab();
    initNumLab();
    initBidiLab();
    initIcuLab();
    initTypeLab();
    initTokensLab();
    initCollateLab();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
