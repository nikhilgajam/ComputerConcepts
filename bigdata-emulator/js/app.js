/* ============================================================================
   Distributed Data & Big Data Studio — UI Controller & SVG Renderers
   Zero dependencies, 100% offline, uses window.BigDataEngines
   ============================================================================ */
(function () {
  'use strict';

  const E = window.BigDataEngines;
  const REF = window.BIGDATA_REFERENCE || [];
  const TUT = window.BIGDATA_TUTORIAL || [];

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const VIEWS = ['mapreduce', 'spark', 'columnar', 'hll', 'cms', 'minhash', 'streaming', 'lakehouse'];
  const VIEW_LABELS = {
    mapreduce: 'MapReduce Pipeline',
    spark: 'Spark DAG & Shuffle',
    columnar: 'Row vs Columnar Storage',
    hll: 'HyperLogLog Counter',
    cms: 'Count-Min Sketch',
    minhash: 'MinHash & LSH',
    streaming: 'Stream Windows & Watermarks',
    lakehouse: 'Lakehouse & Partitioning'
  };

  function toast(msg, kind) {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2600);
  }

  function switchView(viewId) {
    if (!VIEWS.includes(viewId)) return;
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });
    document.querySelectorAll('.view').forEach(sec => {
      sec.classList.toggle('active', sec.id === 'view-' + viewId);
    });
    const stage = document.querySelector('.stage');
    if (stage) stage.scrollTop = 0;
  }

  function kpiHtml(items) {
    return items.map(it => `
      <div class="kpi-card">
        <div class="kpi-label">${esc(it.label)}</div>
        <div class="kpi-value ${it.cls || ''}">${esc(it.value)}</div>
        <div class="kpi-sub">${esc(it.sub || '')}</div>
      </div>`).join('');
  }

  function barRow(label, valueText, pct, cls) {
    const w = Math.max(2, Math.min(100, pct));
    return `
      <div class="bar-row">
        <div class="bar-label" title="${esc(label)}">${esc(label)}</div>
        <div class="bar-track"><div class="bar-fill ${cls || ''}" style="width:${w.toFixed(1)}%"></div></div>
        <div class="bar-val">${esc(valueText)}</div>
      </div>`;
  }

  /* ========================================================================
     LAB 1: MAPREDUCE PIPELINE
     ======================================================================== */
  const MR_PHASES = ['Input', 'Map', 'Combine', 'Shuffle & Sort', 'Reduce'];
  let mrPhase = 4; // Start showing complete pipeline so value is immediate
  let lastMr = null;

  function loadMrPreset(presetKey) {
    const p = E.MAPREDUCE_PRESETS[presetKey] || E.MAPREDUCE_PRESETS.wordcount;
    $('mrMode').value = presetKey;
    $('mrCorpus').value = p.corpus;
    $('mrReducers').value = String(p.reducers);
    $('mrCombiner').checked = p.useCombiner;
    mrPhase = 4;
    renderMapReduce();
  }

  function renderMapReduce() {
    const res = E.runMapReduce({
      mode: $('mrMode').value,
      corpus: $('mrCorpus').value,
      reducers: Number($('mrReducers').value),
      useCombiner: $('mrCombiner').checked
    });
    lastMr = res;

    // Phase bar
    $('mrPhaseBar').innerHTML = MR_PHASES.map((name, idx) => {
      const cls = idx === mrPhase ? 'active' : (idx < mrPhase ? 'done' : '');
      return `<button class="phase-pill ${cls}" data-phase="${idx}">${idx + 1}. ${esc(name)}</button>`;
    }).join('');
    $('mrPhaseBar').querySelectorAll('.phase-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        mrPhase = Number(btn.dataset.phase);
        renderMrPhasePanel();
      });
    });

    // KPIs
    $('mrKpis').innerHTML = kpiHtml([
      { label: 'Input Size', value: E.formatBytes(res.inputBytes), sub: `${res.docs.length} document splits` },
      { label: 'Map Emitted', value: String(res.stats.totalMapRecords), sub: `${E.formatBytes(res.stats.rawShuffleBytes)} raw wire` },
      { label: 'Post-Combine', value: String(res.stats.totalPostCombineRecords), sub: res.useCombiner ? 'Combiner active' : 'Combiner bypassed', cls: res.useCombiner ? 'ok' : 'warn' },
      { label: 'Network Shuffle', value: E.formatBytes(res.stats.actualShuffleBytes), sub: res.stats.savedPct > 0 ? `Saved ${res.stats.savedPct.toFixed(1)}% (${E.formatBytes(res.stats.savedBytes)})` : '0% saved', cls: res.stats.savedPct > 20 ? 'ok' : '' },
      { label: 'Unique Keys', value: String(res.stats.uniqueKeys), sub: `Across R = ${res.reducers} reducers`, cls: 'accent' }
    ]);

    renderMrPhasePanel();

    // Final reduced table
    $('mrOutTag').textContent = `${res.stats.uniqueKeys} keys reduced`;
    if (!res.finalOutput.length) {
      $('mrFinalTable').innerHTML = '<p class="muted small">Enter at least one document line above to execute MapReduce.</p>';
      $('mrBalanceBars').innerHTML = '';
      return;
    }
    const maxCnt = Math.max(1, ...res.finalOutput.map(o => o.count));
    $('mrFinalTable').innerHTML = `
      <table class="mono-table">
        <thead><tr><th>Key</th><th>Reduced Value</th><th class="num">Count</th><th>Reducer</th></tr></thead>
        <tbody>
          ${res.finalOutput.slice(0, 24).map(o => `
            <tr>
              <td class="text-accent">${esc(o.k)}</td>
              <td>${esc(o.v)}</td>
              <td class="num">${o.count}</td>
              <td><span class="tag">${esc(o.reducerId)}</span></td>
            </tr>`).join('')}
        </tbody>
      </table>`;

    const maxBytes = Math.max(1, ...res.partitions.map(p => p.bytes));
    $('mrBalanceBars').innerHTML =
      `<div class="small muted mb-8"><strong>Reducer Shuffle Load (hash(k) % ${res.reducers})</strong></div>` +
      res.partitions.map(p => barRow(p.reducerId, E.formatBytes(p.bytes), (p.bytes / maxBytes) * 100, p.bytes > (res.stats.actualShuffleBytes / res.reducers) * 1.4 ? 'warn' : 'ok')).join('') +
      `<div class="small muted mt-12 mb-8"><strong>Top Output Keys</strong></div>` +
      res.finalOutput.slice(0, 8).map(o => barRow(o.k, String(o.count), (o.count / maxCnt) * 100, '')).join('');
  }

  function renderMrPhasePanel() {
    if (!lastMr) return;
    const res = lastMr;
    $('mrStageTitle').textContent = `Phase ${mrPhase + 1} of 5: ${MR_PHASES[mrPhase]}`;
    $('mrStageTag').textContent = MR_PHASES[mrPhase];
    $('mrStageTag').className = 'tag ' + (mrPhase === 2 && res.useCombiner ? 'ok' : (mrPhase === 3 ? 'warn' : ''));
    $('mrPhaseBar').querySelectorAll('.phase-pill').forEach((el, idx) => {
      el.classList.toggle('active', idx === mrPhase);
      el.classList.toggle('done', idx < mrPhase);
    });

    if (mrPhase === 0) {
      $('mrStageBody').innerHTML = `<div class="mr-lanes">${res.docs.map((d, i) => `
        <div class="mr-box">
          <div class="mr-box-head"><span>Split ${i} (${esc(d.id)})</span><span class="muted">${E.utf8Bytes(d.text)} B</span></div>
          <div class="mono small">${esc(d.text)}</div>
        </div>`).join('')}</div>`;
    } else if (mrPhase === 1) {
      $('mrStageBody').innerHTML = `<div class="mr-lanes">${res.mapTasks.map(t => `
        <div class="mr-box">
          <div class="mr-box-head"><span>${esc(t.taskId)} (${esc(t.docId)})</span><span class="muted">${t.emitted.length} pairs</span></div>
          <div>${t.emitted.map(p => `<span class="kv-chip">&lt;${esc(p.k)}, ${esc(p.v)}&gt;</span>`).join('') || '<span class="muted small">no matches</span>'}</div>
        </div>`).join('')}</div>`;
    } else if (mrPhase === 2) {
      const note = res.useCombiner
        ? `<div class="callout ok mb-8"><strong>Combiner Enabled:</strong> Local aggregation reduced intermediate records from <strong>${res.stats.totalMapRecords}</strong> &rarr; <strong>${res.stats.totalPostCombineRecords}</strong>, saving <strong>${res.stats.savedPct.toFixed(1)}%</strong> (${E.formatBytes(res.stats.savedBytes)}) of network shuffle traffic.</div>`
        : `<div class="callout warn mb-8"><strong>Combiner Disabled:</strong> All <strong>${res.stats.totalMapRecords}</strong> raw records will be serialized and shipped across the network during Shuffle.</div>`;
      $('mrStageBody').innerHTML = note + `<div class="mr-lanes">${res.combineTasks.map(t => `
        <div class="mr-box">
          <div class="mr-box-head"><span>${esc(t.taskId)} ${t.skipped ? '(passthrough)' : 'Combined'}</span><span class="muted">${t.combined.length} pairs</span></div>
          <div>${t.combined.map(p => `<span class="kv-chip ${t.skipped ? '' : 'saved'}">&lt;${esc(p.k)}, ${esc(p.v)}&gt;</span>`).join('') || '<span class="muted small">empty</span>'}</div>
        </div>`).join('')}</div>`;
    } else if (mrPhase === 3) {
      $('mrStageBody').innerHTML = `<div class="mr-lanes">${res.partitions.map(p => `
        <div class="mr-box">
          <div class="mr-box-head"><span>Partition ${esc(p.reducerId)}</span><span class="muted">${E.formatBytes(p.bytes)}</span></div>
          <div>${p.grouped.map(g => `<span class="kv-chip">&lt;${esc(g.k)}, [${g.values.map(esc).join(', ')}]&gt;</span>`).join('') || '<span class="muted small">no keys assigned</span>'}</div>
        </div>`).join('')}</div>`;
    } else {
      $('mrStageBody').innerHTML = `<div class="mr-lanes">${res.reducedByReducer.map(r => `
        <div class="mr-box">
          <div class="mr-box-head"><span>Reducer ${esc(r.reducerId)} Output</span><span class="muted">${r.outputs.length} keys</span></div>
          <div>${r.outputs.map(o => `<span class="kv-chip saved">&lt;${esc(o.k)}, ${esc(o.v)}&gt;</span>`).join('') || '<span class="muted small">empty</span>'}</div>
        </div>`).join('')}</div>`;
    }
  }

  /* ========================================================================
     LAB 2: APACHE SPARK DAG & SHUFFLE VISUALIZER
     ======================================================================== */
  let activeSparkPreset = 'reduceByKey';

  function renderSparkDagSvg(preset) {
    const svg = $('sparkDagSvg');
    const stages = preset.stages;
    const w = 960;
    const h = 220;
    const n = stages.length;
    const padX = 24;
    const gap = n === 3 ? 62 : 96;
    const stageW = (w - padX * 2 - gap * (n - 1)) / n;

    let out = `
      <defs>
        <marker id="arrNarrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#34d399" />
        </marker>
        <marker id="arrWide" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#fb923c" />
        </marker>
      </defs>`;

    stages.forEach((st, idx) => {
      const sx = padX + idx * (stageW + gap);
      const sy = 18;
      const sh = h - 36;
      const isShuffleStage = st.ops.some(o => o.type === 'wide');
      const borderCol = isShuffleStage ? '#fb923c' : '#38bdf8';

      out += `<rect x="${sx}" y="${sy}" width="${stageW}" height="${sh}" rx="8" fill="#0d1422" stroke="${borderCol}" stroke-width="1.5" stroke-dasharray="6 4" />`;
      out += `<text x="${sx + 12}" y="${sy + 20}" fill="${borderCol}" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${esc(st.label)}</text>`;

      const opCount = st.ops.length;
      const boxH = 30;
      const usableH = sh - 42;
      const stepY = usableH / Math.max(1, opCount);

      st.ops.forEach((op, oi) => {
        const bx = sx + 14;
        const bw = stageW - 28;
        const by = sy + 32 + oi * stepY + (stepY - boxH) / 2;
        let fill = '#131d2f', stroke = '#38bdf8', txtCol = '#f1f5f9';
        if (op.type === 'narrow') { stroke = '#34d399'; fill = 'rgba(52,211,153,0.10)'; }
        else if (op.type === 'wide') { stroke = '#fb923c'; fill = 'rgba(251,146,60,0.14)'; }
        else if (op.type === 'sink') { stroke = '#818cf8'; fill = 'rgba(129,140,248,0.14)'; }

        out += `<rect x="${bx}" y="${by}" width="${bw}" height="${boxH}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="1.4" />`;
        out += `<text x="${bx + 10}" y="${by + 19}" fill="${txtCol}" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${esc(op.op)}</text>`;
        out += `<text x="${bx + bw - 8}" y="${by + 18}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.6">${esc(op.note)}</text>`;

        if (oi < opCount - 1) {
          const nextBy = sy + 32 + (oi + 1) * stepY + (stepY - boxH) / 2;
          out += `<line x1="${bx + bw / 2}" y1="${by + boxH}" x2="${bx + bw / 2}" y2="${nextBy - 2}" stroke="#34d399" stroke-width="1.6" marker-end="url(#arrNarrow)" />`;
        }
      });

      if (st.wideAfter && idx < n - 1) {
        const x1 = sx + stageW;
        const x2 = sx + stageW + gap;
        const midX = (x1 + x2) / 2;
        const yTop = sy + 64, yMid = sy + sh / 2, yBot = sy + sh - 46;
        // Crossed shuffle mesh lines
        [yTop, yMid, yBot].forEach(ya => {
          [yTop, yMid, yBot].forEach(yb => {
            out += `<line x1="${x1}" y1="${ya}" x2="${x2 - 3}" y2="${yb}" stroke="rgba(251,146,60,0.48)" stroke-width="1.3" stroke-dasharray="3 2" marker-end="url(#arrWide)" />`;
          });
        });
        out += `<rect x="${midX - 38}" y="${yMid - 11}" width="76" height="22" rx="4" fill="#1e1410" stroke="#fb923c" stroke-width="1.2" />`;
        out += `<text x="${midX}" y="${yMid + 4}" text-anchor="middle" fill="#fdba74" font-family="var(--font-mono)" font-size="9.8" font-weight="700">SHUFFLE</text>`;
      }
    });

    svg.innerHTML = out;
  }

  function renderSpark() {
    const preset = E.SPARK_PRESETS[activeSparkPreset] || E.SPARK_PRESETS.reduceByKey;
    $('sparkDagTitle').textContent = preset.name;
    $('sparkDagTag').textContent = `${preset.stages.length} Stages`;
    $('sparkDagDesc').textContent = preset.desc;
    renderSparkDagSvg(preset);

    const rows = Number($('sparkRows').value);
    const numKeys = Number($('sparkKeys').value);
    const partitions = Number($('sparkParts').value);
    const skewPct = Number($('sparkSkew').value);
    const useSalting = $('sparkSalting').checked;

    $('sparkRowsVal').textContent = rows.toLocaleString();
    $('sparkKeysVal').textContent = String(numKeys);
    $('sparkPartsVal').textContent = String(partitions);
    $('sparkSkewVal').textContent = skewPct + '%';

    const sim = E.simulateSparkShuffle({
      rows,
      numKeys,
      partitions,
      skew: skewPct / 100,
      useSalting
    });

    $('sparkKpis').innerHTML = kpiHtml([
      { label: 'groupByKey Shuffle', value: E.formatBytes(sim.gbkBytes), sub: `${sim.gbkRecords.toLocaleString()} raw pairs`, cls: 'err' },
      { label: 'reduceByKey Shuffle', value: E.formatBytes(sim.rbkBytes), sub: `${sim.rbkRecords.toLocaleString()} combined pairs`, cls: 'ok' },
      { label: 'Shuffle Reduction', value: sim.savingsPct.toFixed(1) + '%', sub: `${E.formatBytes(sim.bytesSaved)} saved`, cls: 'accent' },
      { label: 'Max/Avg Skew Ratio', value: sim.skewRatio.toFixed(2) + 'x', sub: useSalting ? `Salted (${sim.saltBuckets} buckets)` : 'No salting', cls: sim.skewRatio > 1.8 ? 'err' : (sim.skewRatio > 1.3 ? 'warn' : 'ok') }
    ]);

    $('sparkCompareBars').innerHTML = `
      <div class="small muted mb-8">Same <strong>${rows.toLocaleString()}</strong> rows across <strong>${numKeys}</strong> keys &amp; <strong>${partitions}</strong> partitions:</div>
      ${barRow('groupByKey()', E.formatBytes(sim.gbkBytes), 100, 'err')}
      ${barRow('reduceByKey()', E.formatBytes(sim.rbkBytes), (sim.rbkBytes / Math.max(1, sim.gbkBytes)) * 100, 'ok')}
      <div class="callout ${activeSparkPreset === 'groupByKey' ? 'err' : 'ok'} mt-12">
        ${activeSparkPreset === 'groupByKey'
          ? '<strong>Anti-Pattern Active:</strong> <code>groupByKey()</code> ships EVERY raw record across the network and buffers full value lists in reducer RAM.'
          : '<strong>Best Practice:</strong> <code>reduceByKey()</code> performs map-side partial aggregation inside each partition before network shuffle.'}
        ${useSalting ? ` Key salting spread the hot key across <strong>${sim.saltBuckets}</strong> buckets, reducing max partition load to <strong>${sim.maxLoad.toLocaleString()}</strong> rows.` : ''}
      </div>`;

    // Gantt SVG for tasks
    const svg = $('sparkGanttSvg');
    const gw = 560, gh = 220;
    const padL = 56, padR = 24, padT = 20, padB = 28;
    const plotW = gw - padL - padR;
    const plotH = gh - padT - padB;
    const maxMs = Math.max(600, sim.stageWallMs * 1.12);
    const barH = Math.max(10, Math.min(22, (plotH / sim.partitions) - 5));
    const stepY = plotH / sim.partitions;

    let g = `<line x1="${padL}" y1="${padT + plotH}" x2="${gw - padR}" y2="${padT + plotH}" stroke="#334155" stroke-width="1" />`;
    for (let i = 0; i <= 4; i++) {
      const tx = padL + (plotW * i) / 4;
      const ms = Math.round((maxMs * i) / 4);
      g += `<line x1="${tx}" y1="${padT}" x2="${tx}" y2="${padT + plotH}" stroke="rgba(51,65,85,0.4)" stroke-dasharray="3 3" />`;
      g += `<text x="${tx}" y="${gh - 8}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${ms} ms</text>`;
    }

    sim.taskDurationsMs.forEach((ms, i) => {
      const y = padT + i * stepY + (stepY - barH) / 2;
      const bw = Math.max(6, (ms / maxMs) * plotW);
      const isStraggler = sim.partLoad[i] > sim.avgLoad * 1.55;
      const col = isStraggler ? '#fb7185' : (sim.partLoad[i] > sim.avgLoad * 1.2 ? '#fbbf24' : '#38bdf8');
      g += `<text x="${padL - 8}" y="${y + barH / 2 + 4}" text-anchor="end" fill="#cbd5e1" font-family="var(--font-mono)" font-size="10.5">T${i}</text>`;
      g += `<rect x="${padL}" y="${y}" width="${bw}" height="${barH}" rx="3" fill="${col}" fill-opacity="0.82" />`;
      g += `<text x="${Math.min(gw - 64, padL + bw + 6)}" y="${y + barH / 2 + 4}" fill="#e2e8f0" font-family="var(--font-mono)" font-size="10">${ms}ms (${sim.partLoad[i]})</text>`;
    });

    svg.innerHTML = g;
    $('sparkSkewTag').textContent = sim.skewRatio > 1.55 ? `Straggler! ${sim.stageWallMs}ms` : `Balanced ${sim.stageWallMs}ms`;
    $('sparkSkewTag').className = 'tag ' + (sim.skewRatio > 1.55 ? 'err' : 'ok');
  }

  /* ========================================================================
     LAB 3: ROW VS COLUMNAR STORAGE
     ======================================================================== */
  const colState = { selectedCols: new Set(['region', 'amount']) };

  function initColumnarControls() {
    $('colSelectBoxes').innerHTML = E.COL_NAMES.map(col => `
      <label class="check-row"><input type="checkbox" class="col-chk" value="${col}" ${colState.selectedCols.has(col) ? 'checked' : ''} /> <code>${col}</code></label>`).join('');
    $('colSelectBoxes').querySelectorAll('.col-chk').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) colState.selectedCols.add(chk.value);
        else if (colState.selectedCols.size > 1) colState.selectedCols.delete(chk.value);
        else chk.checked = true;
        renderColumnar();
      });
    });

    $('colFilterCol').innerHTML = E.COL_NAMES.map(c => `<option value="${c}">${esc(E.COL_LABELS[c] || c)}</option>`).join('');
    $('colFilterCol').value = 'date';
  }

  function renderColumnar() {
    const selectedCols = Array.from(colState.selectedCols);
    const filterCol = $('colFilterCol').value;
    const filterOp = $('colFilterOp').value;
    const filterVal = $('colFilterVal').value.trim();
    const usePruning = $('colOptPrune').checked;
    const usePushdown = $('colOptPush').checked;
    const useCompression = $('colOptComp').checked;

    $('colSqlPreview').textContent = `SELECT ${selectedCols.join(', ')}\nFROM billing_events  -- 100 rows across 4 sorted row groups\nWHERE ${filterCol} ${filterOp} '${filterVal}';`;

    const res = E.analyzeColumnarStorage({
      selectedCols, filterCol, filterOp, filterVal, usePruning, usePushdown, useCompression
    });

    $('colKpis').innerHTML = kpiHtml([
      { label: 'CSV Scan (Row)', value: E.formatBytes(res.bytes.csv), sub: 'Always reads all cols & rows', cls: 'warn' },
      { label: 'JSON Scan (Row)', value: E.formatBytes(res.bytes.json), sub: 'Key overhead per row', cls: 'err' },
      { label: 'Parquet Scanned', value: E.formatBytes(res.bytes.parquetScanned), sub: `${res.savingsVsCsv.toFixed(1)}% less than CSV`, cls: 'ok' },
      { label: 'Row Groups Skipped', value: `${res.skippedGroups} / ${res.rowGroups.length}`, sub: `${res.matchingRows} matching rows`, cls: res.skippedGroups > 0 ? 'accent' : '' },
      { label: 'Compression Ratio', value: res.compressionRatio.toFixed(2) + 'x', sub: `Parquet disk: ${E.formatBytes(res.bytes.parquetDisk)}`, cls: 'ok' }
    ]);

    $('colScanTag').textContent = `${res.neededCols.length}/6 cols · ${4 - res.skippedGroups}/4 RGs read`;
    $('colScanTag').className = 'tag ' + (res.skippedGroups > 0 || res.neededCols.length < 6 ? 'ok' : 'warn');

    // SVG Grid of 4 Row Groups x 6 Columns
    const svg = $('colGridSvg');
    const padL = 74, padT = 32, cw = 96, ch = 40, gx = 6, gy = 8;
    let out = '';
    E.COL_NAMES.forEach((col, ci) => {
      const needed = res.neededCols.includes(col);
      const x = padL + ci * (cw + gx) + cw / 2;
      out += `<text x="${x}" y="20" text-anchor="middle" fill="${needed ? '#7dd3fc' : '#64748b'}" font-family="var(--font-mono)" font-size="11" font-weight="700">${esc(col)}</text>`;
    });

    res.rowGroups.forEach((rg, ri) => {
      const y = padT + ri * (ch + gy);
      out += `<text x="10" y="${y + 18}" fill="${rg.skipped ? '#64748b' : '#f1f5f9'}" font-family="var(--font-mono)" font-size="11" font-weight="700">${rg.id}</text>`;
      out += `<text x="10" y="${y + 32}" fill="#64748b" font-family="var(--font-mono)" font-size="9.2">r${rg.rowRange}</text>`;

      E.COL_NAMES.forEach((col, ci) => {
        const x = padL + ci * (cw + gx);
        const needed = res.neededCols.includes(col);
        const chunk = rg.colChunks[col];
        let fill = '#0b1019', stroke = '#1e293b', txt = '#475569', statusTxt = 'PRUNED';
        if (rg.skipped) {
          fill = '#181116'; stroke = '#5a2433'; txt = '#fb7185'; statusTxt = 'SKIPPED';
        } else if (needed) {
          fill = col === filterCol ? 'rgba(56,189,248,0.18)' : 'rgba(52,211,153,0.16)';
          stroke = col === filterCol ? '#38bdf8' : '#34d399';
          txt = '#f1f5f9';
          statusTxt = `${chunk.encodedBytes} B`;
        }
        out += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="1.3" />`;
        out += `<text x="${x + cw / 2}" y="${y + 17}" text-anchor="middle" fill="${txt}" font-family="var(--font-mono)" font-size="10.2" font-weight="700">${statusTxt}</text>`;
        out += `<text x="${x + cw / 2}" y="${y + 31}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="8.8">${esc(chunk.encoding)}</text>`;
      });
    });
    svg.innerHTML = out;

    $('colZoneTable').innerHTML = `
      <table class="mono-table">
        <thead><tr><th>Row Group</th><th>Rows</th><th>Zone Map (${esc(filterCol)})</th><th>Status</th><th class="num">Bytes Read</th></tr></thead>
        <tbody>
          ${res.rowGroups.map(rg => `
            <tr>
              <td>${rg.id}</td>
              <td>${rg.rowRange}</td>
              <td>[${esc(rg.filterMin)} .. ${esc(rg.filterMax)}]</td>
              <td><span class="tag ${rg.skipped ? 'err' : 'ok'}">${rg.skipped ? 'SKIPPED' : 'SCANNED'}</span></td>
              <td class="num">${E.formatBytes(rg.scannedBytes)}</td>
            </tr>`).join('')}
        </tbody>
      </table>`;

    const maxB = Math.max(1, res.bytes.json);
    $('colBars').innerHTML =
      barRow('JSON (Row)', E.formatBytes(res.bytes.json), (res.bytes.json / maxB) * 100, 'err') +
      barRow('CSV (Row)', E.formatBytes(res.bytes.csv), (res.bytes.csv / maxB) * 100, 'warn') +
      barRow('Parquet Scan', E.formatBytes(res.bytes.parquetScanned), (res.bytes.parquetScanned / maxB) * 100, 'ok') +
      barRow('ORC Scan', E.formatBytes(res.bytes.orcScanned), (res.bytes.orcScanned / maxB) * 100, 'ok') +
      `<div class="callout mt-12">
        <strong>Savings:</strong> Parquet scanned <strong>${res.savingsVsJson.toFixed(1)}%</strong> fewer bytes than JSON and <strong>${res.savingsVsCsv.toFixed(1)}%</strong> fewer than CSV.
        ${res.useCompression ? 'Low-cardinality columns benefited from Dictionary/RLE encoding.' : 'Turn compression ON to see Dictionary/RLE gains.'}
      </div>`;
    $('colMatchesNote').textContent = `Query matched ${res.matchingRows} of ${res.totalRows} rows. Footer metadata overhead: 160 B (Parquet) / 180 B (ORC).`;
  }

  /* ========================================================================
     LAB 4: HYPERLOGLOG (HLL)
     ======================================================================== */
  let hll = E.createHLL(6);
  hll.addBatch(600, 35);

  function rebuildHll() {
    const p = Number($('hllP').value);
    const prevTotal = hll.estimate().totalSeen || 600;
    hll = E.createHLL(p);
    hll.addBatch(Math.min(prevTotal, 3000), Number($('hllDup').value));
    renderHll();
  }

  function renderHll() {
    const st = hll.estimate();
    $('hllPVal').textContent = `${st.precision} → ${st.m} regs`;
    $('hllDupVal').textContent = $('hllDup').value + '%';
    $('hllCorrTag').textContent = st.correction;
    $('hllFillTag').textContent = `${st.fillPct.toFixed(1)}% filled (${st.m - st.zeros}/${st.m})`;

    $('hllKpis').innerHTML = kpiHtml([
      { label: 'Total Stream Seen', value: st.totalSeen.toLocaleString(), sub: 'Includes duplicates' },
      { label: 'Exact Distinct (Set)', value: st.exact.toLocaleString(), sub: E.formatBytes(st.exactMemBytes) + ' RAM' },
      { label: 'HLL Estimate', value: st.estimate.toLocaleString(), sub: `${st.packedMemBytes} B (6-bit packed)`, cls: 'accent' },
      { label: 'Relative Error', value: st.relErrPct.toFixed(2) + '%', sub: `±${st.absErr.toLocaleString()} items`, cls: st.relErrPct <= st.theoreticalSePct * 2 ? 'ok' : 'warn' },
      { label: 'Theoretical SE', value: '±' + st.theoreticalSePct.toFixed(2) + '%', sub: `1.04 / √${st.m}`, cls: 'ok' }
    ]);

    // Histogram SVG
    const bins = hll.getRegisterHistogram();
    const maxCnt = Math.max(1, ...bins.map(b => b.count));
    const hSvg = $('hllHistSvg');
    const hw = 540, hh = 220, padL = 40, padB = 30, padT = 18, padR = 16;
    const pw = hw - padL - padR, ph = hh - padT - padB;
    const bw = Math.max(8, pw / bins.length - 6);
    let out = `<line x1="${padL}" y1="${padT + ph}" x2="${hw - padR}" y2="${padT + ph}" stroke="#334155" />`;
    bins.forEach((b, idx) => {
      const x = padL + idx * (pw / bins.length) + 3;
      const barH = (b.count / maxCnt) * ph;
      const y = padT + ph - barH;
      const fill = b.rho === 0 ? '#475569' : '#38bdf8';
      out += `<rect x="${x}" y="${y}" width="${bw}" height="${Math.max(1, barH)}" rx="3" fill="${fill}" fill-opacity="0.88" />`;
      out += `<text x="${x + bw / 2}" y="${padT + ph + 14}" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="10">ρ=${b.rho}</text>`;
      if (b.count > 0) out += `<text x="${x + bw / 2}" y="${Math.max(12, y - 4)}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${b.count}</text>`;
    });
    hSvg.innerHTML = out;

    // Convergence SVG
    const cSvg = $('hllConvSvg');
    const hist = hll.history;
    if (hist.length < 1) {
      cSvg.innerHTML = `<text x="270" y="110" text-anchor="middle" fill="#64748b" font-family="var(--font-mono)" font-size="12">Add items to plot convergence</text>`;
    } else {
      const maxY = Math.max(10, ...hist.map(p => Math.max(p.exact, p.estimate))) * 1.1;
      const ptsExact = hist.map((p, i) => {
        const x = hist.length === 1 ? padL + pw / 2 : padL + (i / (hist.length - 1)) * pw;
        const y = padT + ph - (p.exact / maxY) * ph;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      const ptsEst = hist.map((p, i) => {
        const x = hist.length === 1 ? padL + pw / 2 : padL + (i / (hist.length - 1)) * pw;
        const y = padT + ph - (p.estimate / maxY) * ph;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      cSvg.innerHTML = `
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" stroke="#334155" />
        <line x1="${padL}" y1="${padT + ph}" x2="${hw - padR}" y2="${padT + ph}" stroke="#334155" />
        <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${Math.round(maxY)}</text>
        <text x="${padL - 6}" y="${padT + ph}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">0</text>
        <polyline points="${ptsExact}" fill="none" stroke="#34d399" stroke-width="2.2" />
        <polyline points="${ptsEst}" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-dasharray="5 3" />
        ${hist.map((p, i) => {
          const x = hist.length === 1 ? padL + pw / 2 : padL + (i / (hist.length - 1)) * pw;
          return `<circle cx="${x}" cy="${padT + ph - (p.estimate / maxY) * ph}" r="3" fill="#38bdf8" />`;
        }).join('')}
        <text x="${hw - 16}" y="22" text-anchor="end" fill="#34d399" font-family="var(--font-mono)" font-size="10">― Exact Set</text>
        <text x="${hw - 16}" y="36" text-anchor="end" fill="#38bdf8" font-family="var(--font-mono)" font-size="10">┄ HLL Estimate</text>`;
    }

    const ratio = st.packedMemBytes > 0 ? st.exactMemBytes / st.packedMemBytes : 1;
    $('hllMemInfo').innerHTML =
      barRow('Exact JS Set', E.formatBytes(st.exactMemBytes), 100, 'err') +
      barRow(`HLL (p=${st.precision})`, `${st.packedMemBytes} B`, Math.min(100, (st.packedMemBytes / Math.max(1, st.exactMemBytes)) * 100), 'ok') +
      `<div class="small muted mt-8">At current cardinality, HLL uses <strong>${ratio.toFixed(1)}x less memory</strong>. At 100M unique users, an exact Set needs ~5.6 GB while Redis HLL (<code>p=14</code>) stays fixed at <strong>12 KB</strong>!</div>`;
  }

  /* ========================================================================
     LAB 5: COUNT-MIN SKETCH (CMS)
     ======================================================================== */
  let cms = E.createCMS(4, 16);
  cms.injectZipfStream(240);

  function rebuildCms() {
    cms = E.createCMS(Number($('cmsD').value), Number($('cmsW').value));
    cms.injectZipfStream(240);
    renderCms();
  }

  function renderCms() {
    const queryKey = $('cmsQueryKey').value.trim() || '/api/search';
    const q = cms.query(queryKey);
    $('cmsDVal').textContent = String(cms.d);
    $('cmsWVal').textContent = String(cms.w);
    $('cmsBoundTag').textContent = `ε=${q.epsilon.toFixed(3)} · δ=${(q.deltaProb * 100).toFixed(1)}%`;

    $('cmsKpis').innerHTML = kpiHtml([
      { label: 'Total Events (N)', value: cms.totalCount.toLocaleString(), sub: `${cms.exactCounts.size} unique keys` },
      { label: 'True Count', value: String(q.trueCount), sub: queryKey },
      { label: 'CMS Estimate', value: String(q.estimate), sub: `Row ${q.minRow} min cell`, cls: 'accent' },
      { label: 'Overcount (+err)', value: '+' + q.overcount, sub: `Bound ε·N = ${q.errorBound.toFixed(1)}`, cls: q.overcount === 0 ? 'ok' : (q.withinBound ? 'warn' : 'err') },
      { label: 'Never Undercounts', value: q.neverUndercounts ? 'VERIFIED' : 'FAIL', sub: 'est ≥ trueCount', cls: q.neverUndercounts ? 'ok' : 'err' }
    ]);

    // Find max cell value for heatmap intensity
    let maxCell = 1;
    for (let r = 0; r < cms.d; r++) {
      for (let c = 0; c < cms.w; c++) if (cms.table[r][c] > maxCell) maxCell = cms.table[r][c];
    }

    const hitMap = new Map(q.cells.map(cl => [cl.r, cl.c]));
    let html = `<table class="cms-table"><thead><tr><th>Hash</th>`;
    for (let c = 0; c < cms.w; c++) html += `<th>${c}</th>`;
    html += `</tr></thead><tbody>`;
    for (let r = 0; r < cms.d; r++) {
      html += `<tr><th>h${r}(x)</th>`;
      for (let c = 0; c < cms.w; c++) {
        const val = cms.table[r][c];
        const alpha = val === 0 ? 0.04 : (0.1 + (val / maxCell) * 0.52);
        const isHit = hitMap.get(r) === c;
        const isMin = isHit && r === q.minRow;
        const cls = isMin ? 'cms-cell hit-min' : (isHit ? 'cms-cell hit' : 'cms-cell');
        html += `<td class="${cls}" style="background:rgba(56,189,248,${alpha.toFixed(2)});">${val}</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody></table>`;
    $('cmsMatrix').innerHTML = html;

    const tops = cms.topItems(12);
    $('cmsTopTable').innerHTML = `
      <table class="mono-table">
        <thead><tr><th>Key</th><th class="num">True Count</th><th class="num">CMS Estimate</th><th class="num">Overcount</th><th>Proof</th></tr></thead>
        <tbody>
          ${tops.map(t => `
            <tr class="cms-row" data-key="${esc(t.item)}" style="cursor:pointer;${t.item === queryKey ? 'background:var(--accent-dim);' : ''}">
              <td class="text-accent">${esc(t.item)}</td>
              <td class="num">${t.trueCount}</td>
              <td class="num"><strong>${t.estimate}</strong></td>
              <td class="num ${t.overcount > 0 ? 'text-warn' : 'text-ok'}">+${t.overcount}</td>
              <td><span class="tag ${t.neverUndercounts ? 'ok' : 'err'}">est &ge; true</span></td>
            </tr>`).join('')}
        </tbody>
      </table>`;
    $('cmsTopTable').querySelectorAll('.cms-row').forEach(tr => {
      tr.addEventListener('click', () => {
        $('cmsQueryKey').value = tr.dataset.key;
        renderCms();
      });
    });
  }

  /* ========================================================================
     LAB 6: MINHASH & LSH
     ======================================================================== */
  function loadMhPreset(key) {
    const p = E.MINHASH_PRESETS[key] || E.MINHASH_PRESETS.nearDup;
    $('mhDocA').value = p.docA;
    $('mhDocB').value = p.docB;
    renderMinHash();
  }

  function renderMinHash() {
    const k = Number($('mhK').value);
    const bInput = $('mhB');
    if (Number(bInput.value) > k) bInput.value = String(k);
    const b = Number(bInput.value);

    const res = E.computeMinHash({
      docA: $('mhDocA').value,
      docB: $('mhDocB').value,
      shingleSize: Number($('mhN').value),
      shingleMode: $('mhMode').value,
      numHashes: k,
      bands: b
    });

    $('mhNVal').textContent = String(res.shingleSize);
    $('mhKVal').textContent = String(res.k);
    $('mhBVal').textContent = `${res.bands} (${res.rowsPerBand} r/band)`;
    $('mhSetATag').textContent = `${res.setA.length} shingles`;
    $('mhSetBTag').textContent = `${res.setB.length} shingles`;
    $('mhCandTag').textContent = res.isLshCandidate ? `CANDIDATE (${res.matchedBands}/${res.bands} bands)` : `Not Candidate (0/${res.bands})`;
    $('mhCandTag').className = 'tag ' + (res.isLshCandidate ? 'ok' : 'warn');
    $('mhThreshTag').textContent = `t ≈ ${res.lshThreshold.toFixed(2)}`;
    $('mhMatchTag').textContent = `${res.matches}/${res.k} exact matches`;

    $('mhKpis').innerHTML = kpiHtml([
      { label: 'Exact Jaccard', value: (res.exactJaccard * 100).toFixed(1) + '%', sub: `${res.intersection.length} / ${res.unionSize} shingles`, cls: 'ok' },
      { label: 'MinHash Estimate', value: (res.estJaccard * 100).toFixed(1) + '%', sub: `Error: ${(res.absError * 100).toFixed(1)}%`, cls: 'accent' },
      { label: 'LSH P(candidate)', value: (res.probAtExact * 100).toFixed(1) + '%', sub: `b=${res.bands}, r=${res.rowsPerBand}`, cls: 'purple' },
      { label: 'Band Collisions', value: `${res.matchedBands} / ${res.bands}`, sub: res.isLshCandidate ? 'Flagged for compare' : 'Pruned in O(1)', cls: res.isLshCandidate ? 'ok' : 'warn' }
    ]);

    // S-Curve SVG
    const svg = $('mhCurveSvg');
    const sw = 540, sh = 230, padL = 44, padR = 20, padT = 18, padB = 34;
    const pw = sw - padL - padR, ph = sh - padT - padB;
    const pts = [];
    for (let i = 0; i <= 50; i++) {
      const s = i / 50;
      const p = res.lshCandidateProb(s);
      pts.push(`${(padL + s * pw).toFixed(1)},${(padT + ph - p * ph).toFixed(1)}`);
    }
    const tx = padL + Math.min(1, res.lshThreshold) * pw;
    const jx = padL + res.exactJaccard * pw;
    const jy = padT + ph - res.probAtExact * ph;

    svg.innerHTML = `
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" stroke="#334155" />
      <line x1="${padL}" y1="${padT + ph}" x2="${sw - padR}" y2="${padT + ph}" stroke="#334155" />
      <line x1="${tx}" y1="${padT}" x2="${tx}" y2="${padT + ph}" stroke="#c084fc" stroke-dasharray="4 3" />
      <text x="${Math.min(sw - 68, tx + 4)}" y="${padT + 14}" fill="#c084fc" font-family="var(--font-mono)" font-size="9.5">t≈${res.lshThreshold.toFixed(2)}</text>
      <polyline points="${pts.join(' ')}" fill="none" stroke="#38bdf8" stroke-width="2.4" />
      <circle cx="${jx}" cy="${jy}" r="5.5" fill="#34d399" stroke="#0b1220" stroke-width="1.5" />
      <text x="${Math.min(sw - 120, Math.max(padL + 4, jx + 8))}" y="${Math.max(padT + 16, jy - 6)}" fill="#6ee7b7" font-family="var(--font-mono)" font-size="10">J=${res.exactJaccard.toFixed(2)}, P=${res.probAtExact.toFixed(2)}</text>
      <text x="${padL + pw / 2}" y="${sh - 8}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">Jaccard Similarity (s)</text>
      <text x="${padL - 8}" y="${padT + 8}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">1.0</text>
      <text x="${padL - 8}" y="${padT + ph}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">0.0</text>`;

    // Signature match slots
    const showN = Math.min(32, res.k);
    $('mhSigGrid').innerHTML = Array.from({ length: showN }, (_, i) => {
      const m = res.sigA[i] === res.sigB[i];
      return `<div class="sig-slot ${m ? 'match' : ''}" title="A=${res.sigA[i].toString(16)} | B=${res.sigB[i].toString(16)}">h${i}: ${m ? 'MATCH' : res.sigA[i].toString(16).slice(0, 4) + '≠' + res.sigB[i].toString(16).slice(0, 4)}</div>`;
    }).join('');

    $('mhSharedShingles').innerHTML =
      `<span class="muted small">Shared (${res.intersection.length}):</span>` +
      res.intersection.slice(0, 12).map(s => `<span class="chip ok">${esc(s)}</span>`).join('') +
      (res.intersection.length > 12 ? `<span class="chip muted">+${res.intersection.length - 12} more</span>` : '');
  }

  /* ========================================================================
     LAB 7: STREAM WINDOWS & WATERMARKS
     ======================================================================== */
  let streamWinType = 'tumbling';

  function renderStreaming() {
    const winSize = Number($('stWinSize').value);
    const slideSize = Number($('stSlideSize').value);
    const sessionGap = Number($('stGapSize').value);
    const watermarkSlack = Number($('stSlack').value);
    const allowedLateness = Number($('stAllowedLate').value);
    const includeLate = $('stIncludeLate').checked;

    $('stWinVal').textContent = winSize + 's';
    $('stSlideVal').textContent = slideSize + 's';
    $('stGapVal').textContent = sessionGap + 's';
    $('stSlackVal').textContent = watermarkSlack + 's';
    $('stLateVal').textContent = allowedLateness + 's';
    $('stModeTag').textContent = streamWinType[0].toUpperCase() + streamWinType.slice(1);

    const res = E.simulateStreamWindows({
      windowType: streamWinType,
      windowSize: winSize,
      slideSize,
      sessionGap,
      watermarkSlack,
      allowedLateness,
      includeLate
    });

    $('stKpis').innerHTML = kpiHtml([
      { label: 'Total Events', value: String(res.summary.total), sub: includeLate ? 'Includes 4 late events' : 'In-order only' },
      { label: 'On-Time', value: String(res.summary.onTimeCount), sub: 'Before watermark closes win', cls: 'ok' },
      { label: 'Late (Retriggered)', value: String(res.summary.lateAcceptedCount), sub: `Within +${allowedLateness}s lateness`, cls: res.summary.lateAcceptedCount > 0 ? 'warn' : '' },
      { label: 'Dropped / DLQ', value: String(res.summary.droppedCount), sub: 'Sent to side output', cls: res.summary.droppedCount > 0 ? 'err' : 'ok' },
      { label: 'Active Windows', value: String(res.windows.length), sub: `Slack = ${watermarkSlack}s`, cls: 'accent' }
    ]);

    // SVG Event-Time (X) vs Arrival-Time (Y)
    const svg = $('stTimelineSvg');
    const sw = 960, sh = 300, padL = 56, padR = 26, padT = 24, padB = 42;
    const pw = sw - padL - padR, ph = sh - padT - padB;
    const maxX = 32, maxY = 30;
    const xOf = t => padL + (t / maxX) * pw;
    const yOf = t => padT + ph - (t / maxY) * ph;

    let out = '';
    // Draw window vertical bands
    const winPalette = ['rgba(56,189,248,0.08)', 'rgba(129,140,248,0.09)', 'rgba(52,211,153,0.07)'];
    res.windows.forEach((w, idx) => {
      const wx1 = xOf(w.start);
      const wx2 = xOf(Math.min(maxX, w.end));
      out += `<rect x="${wx1}" y="${padT}" width="${Math.max(4, wx2 - wx1)}" height="${ph}" fill="${winPalette[idx % winPalette.length]}" stroke="rgba(148,163,184,0.22)" />`;
      out += `<text x="${(wx1 + wx2) / 2}" y="${padT + 14 + (streamWinType === 'sliding' ? (idx % 2) * 12 : 0)}" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="9.5">${esc(w.id)}</text>`;
    });

    // Axes
    out += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" stroke="#475569" />`;
    out += `<line x1="${padL}" y1="${padT + ph}" x2="${sw - padR}" y2="${padT + ph}" stroke="#475569" />`;
    for (let t = 0; t <= 30; t += 5) {
      out += `<text x="${xOf(t)}" y="${padT + ph + 16}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${t}s</text>`;
      out += `<text x="${padL - 8}" y="${yOf(t) + 4}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${t}s</text>`;
    }
    out += `<text x="${padL + pw / 2}" y="${sh - 8}" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="11">Event Time (when it happened)</text>`;
    out += `<text x="15" y="${padT + ph / 2}" transform="rotate(-90 15 ${padT + ph / 2})" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="11">Arrival Time</text>`;

    // Watermark diagonal curve (watermark on X vs arrival on Y)
    const wmPts = res.watermarkTrace.map(p => `${xOf(p.watermark).toFixed(1)},${yOf(p.arrivalTime).toFixed(1)}`).join(' ');
    out += `<polyline points="${wmPts}" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-dasharray="6 3" />`;
    out += `<text x="${sw - padR - 4}" y="${padT + 18}" text-anchor="end" fill="#38bdf8" font-family="var(--font-mono)" font-size="10.2">┄ Watermark (maxET - ${watermarkSlack}s)</text>`;

    // Events
    res.events.forEach(ev => {
      const cx = xOf(ev.eventTime);
      const cy = yOf(ev.arrivalTime);
      const col = ev.status === 'on-time' ? '#34d399' : (ev.status === 'late-accepted' ? '#fbbf24' : '#fb7185');
      out += `<circle cx="${cx}" cy="${cy}" r="${ev.late ? 7.2 : 5.8}" fill="${col}" stroke="#070a0f" stroke-width="1.6"><title>${esc(ev.id)} (${ev.label}) | ET=${ev.eventTime}s, Arr=${ev.arrivalTime}s, WM=${ev.watermarkAtArrival}s → ${ev.status}</title></circle>`;
      out += `<text x="${cx + 8}" y="${cy + 3.5}" fill="#f1f5f9" font-family="var(--font-mono)" font-size="9.5">${esc(ev.id)}</text>`;
    });

    svg.innerHTML = out;

    $('stWinTable').innerHTML = `
      <table class="mono-table">
        <thead><tr><th>Window</th><th class="num">On-Time</th><th class="num">Late</th><th class="num">Dropped</th><th class="num">SUM</th></tr></thead>
        <tbody>
          ${res.windows.map(w => `
            <tr>
              <td class="text-accent">${esc(w.id)}</td>
              <td class="num text-ok">${w.onTime}</td>
              <td class="num ${w.lateAccepted ? 'text-warn' : ''}">${w.lateAccepted}</td>
              <td class="num ${w.dropped ? 'text-err' : ''}">${w.dropped}</td>
              <td class="num"><strong>${w.sum}</strong></td>
            </tr>`).join('')}
        </tbody>
      </table>`;

    $('stEventTable').innerHTML = `
      <table class="mono-table">
        <thead><tr><th>Event</th><th class="num">ET</th><th class="num">Arr</th><th class="num">WM</th><th>Status</th></tr></thead>
        <tbody>
          ${res.events.map(ev => `
            <tr>
              <td>${esc(ev.id)} <span class="muted small">(${esc(ev.label)})</span></td>
              <td class="num">${ev.eventTime}s</td>
              <td class="num">${ev.arrivalTime}s</td>
              <td class="num">${ev.watermarkAtArrival}s</td>
              <td><span class="tag ${ev.status === 'on-time' ? 'ok' : (ev.status === 'late-accepted' ? 'warn' : 'err')}">${esc(ev.status)}</span></td>
            </tr>`).join('')}
        </tbody>
      </table>`;
  }

  /* ========================================================================
     LAB 8: LAKEHOUSE, LAMBDA VS KAPPA & PARTITIONING CALCULATOR
     ======================================================================== */
  let activeArch = 'lakehouse';
  let activeSnapVer = 'v4';

  function renderArchSvg() {
    const svg = $('lhArchSvg');
    const titleEl = $('lhArchTitle');
    const tagEl = $('lhArchTag');
    const notesEl = $('lhArchNotes');

    const box = (x, y, w, h, title, sub, stroke, fill) => `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />
      <text x="${x + w / 2}" y="${y + h / 2 - 4}" text-anchor="middle" fill="#f8fafc" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${esc(title)}</text>
      <text x="${x + w / 2}" y="${y + h / 2 + 12}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${esc(sub)}</text>`;
    const arr = (x1, y1, x2, y2, col) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="2" marker-end="url(#lhArr)" />`;

    const defs = `<defs><marker id="lhArr" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#64748b" /></marker></defs>`;

    if (activeArch === 'lambda') {
      titleEl.textContent = 'Lambda Architecture (Dual Batch + Speed Paths)';
      tagEl.textContent = '2 Codebases · Drift Risk';
      tagEl.className = 'tag warn';
      svg.innerHTML = defs +
        box(28, 78, 150, 64, 'Event Sources', 'APIs / DB / Logs', '#38bdf8', '#0d1829') +
        box(250, 26, 200, 64, 'Batch Layer', 'Spark / HDFS (accurate)', '#818cf8', 'rgba(129,140,248,0.12)') +
        box(250, 130, 200, 64, 'Speed Layer', 'Flink / Kafka (low-lat)', '#fbbf24', 'rgba(251,191,36,0.12)') +
        box(525, 78, 190, 64, 'Serving Layer', 'Merge Batch + Speed', '#fb7185', 'rgba(251,113,133,0.12)') +
        box(780, 78, 150, 64, 'BI & Apps', 'Dual-logic queries', '#34d399', 'rgba(52,211,153,0.12)') +
        arr(178, 96, 246, 58, '#818cf8') + arr(178, 124, 246, 162, '#fbbf24') +
        arr(450, 58, 521, 96, '#818cf8') + arr(450, 162, 521, 124, '#fbbf24') +
        arr(715, 110, 776, 110, '#34d399');
      notesEl.className = 'callout warn mt-12';
      notesEl.innerHTML = '<strong>Trade-off:</strong> Lambda achieves both low latency and historical accuracy, but forces teams to maintain <strong>two separate codebases</strong> (batch + streaming) that frequently drift apart.';
    } else if (activeArch === 'kappa') {
      titleEl.textContent = 'Kappa Architecture (Single Immutable Log + Stream Replay)';
      tagEl.textContent = '1 Codebase · Replayable';
      tagEl.className = 'tag ok';
      svg.innerHTML = defs +
        box(28, 78, 150, 64, 'Event Sources', 'CDC / Apps / IoT', '#38bdf8', '#0d1829') +
        box(238, 66, 200, 88, 'Immutable Event Log', 'Kafka / Pulsar (retention)', '#38bdf8', 'rgba(56,189,248,0.14)') +
        box(500, 78, 200, 64, 'Single Stream Engine', 'Flink / Spark Structured', '#34d399', 'rgba(52,211,153,0.14)') +
        box(760, 78, 170, 64, 'Serving Views', 'ClickHouse / Redis / DB', '#818cf8', 'rgba(129,140,248,0.14)') +
        arr(178, 110, 234, 110, '#38bdf8') + arr(438, 110, 496, 110, '#34d399') + arr(700, 110, 756, 110, '#818cf8') +
        `<path d="M 600 142 C 600 192, 338 192, 338 158" fill="none" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="5 3" marker-end="url(#lhArr)" />` +
        `<text x="469" y="198" text-anchor="middle" fill="#c084fc" font-family="var(--font-mono)" font-size="10">Backfill = Replay from offset 0</text>`;
      notesEl.className = 'callout ok mt-12';
      notesEl.innerHTML = '<strong>Trade-off:</strong> Kappa simplifies engineering to <strong>one streaming pipeline</strong>. Historical recomputation replays the immutable log from an earlier offset — but complex ad-hoc SQL still benefits from a Lakehouse layer.';
    } else {
      titleEl.textContent = 'Medallion Lakehouse (Bronze → Silver → Gold + Iceberg / Delta)';
      tagEl.textContent = 'ACID + Time Travel + Open Format';
      tagEl.className = 'tag ok';
      svg.innerHTML = defs +
        box(24, 72, 140, 64, 'Sources', 'Batch + Kafka', '#38bdf8', '#0d1829') +
        box(205, 58, 170, 92, 'BRONZE (Raw)', 'Immutable Parquet', '#fb923c', 'rgba(251,146,60,0.12)') +
        box(418, 58, 175, 92, 'SILVER (Clean)', 'ACID / GDPR / Typed', '#38bdf8', 'rgba(56,189,248,0.14)') +
        box(636, 58, 160, 92, 'GOLD (Curated)', 'Aggs & ML Features', '#fbbf24', 'rgba(251,191,36,0.14)') +
        box(830, 72, 112, 64, 'BI / ML', 'Trino / Spark', '#34d399', 'rgba(52,211,153,0.14)') +
        arr(164, 104, 201, 104, '#fb923c') + arr(375, 104, 414, 104, '#38bdf8') +
        arr(593, 104, 632, 104, '#fbbf24') + arr(796, 104, 826, 104, '#34d399') +
        `<rect x="205" y="168" width="591" height="32" rx="6" fill="#121826" stroke="#c084fc" stroke-width="1.2" stroke-dasharray="4 3" />` +
        `<text x="500" y="188" text-anchor="middle" fill="#c084fc" font-family="var(--font-mono)" font-size="10.5" font-weight="700">Open Table Format Metadata (Iceberg / Delta): ACID Snapshots · Schema Evolution · Hidden Partitioning · Time Travel</text>`;
      notesEl.className = 'callout ok mt-12';
      notesEl.innerHTML = '<strong>Why It Won:</strong> Combines cheap S3/GCS object storage with warehouse ACID reliability, safe GDPR deletes, and zero lock-in — Spark, Trino, DuckDB, and Snowflake can all query the exact same Parquet files.';
    }
  }

  function renderSnapshots() {
    $('lhSnapButtons').innerHTML = E.LAKEHOUSE_SNAPSHOTS.map(s => `
      <button class="snap-btn ${s.ver === activeSnapVer ? 'active' : ''}" data-ver="${s.ver}">
        <span class="mono" style="font-weight:700;color:var(--accent);">${s.ver} · ${esc(s.op.split(' ')[0])}</span>
        <span class="small muted">${esc(s.ts)}</span>
      </button>`).join('');
    $('lhSnapButtons').querySelectorAll('.snap-btn').forEach(btn => {
      btn.addEventListener('click', () => { activeSnapVer = btn.dataset.ver; renderSnapshots(); });
    });

    const snap = E.LAKEHOUSE_SNAPSHOTS.find(s => s.ver === activeSnapVer) || E.LAKEHOUSE_SNAPSHOTS[3];
    $('lhSnapTag').textContent = `Querying: VERSION AS OF ${snap.ver}`;
    $('lhSnapDetail').textContent =
`SELECT * FROM lakehouse.orders VERSION AS OF '${snap.ver}';
────────────────────────────────────────────────────────────
Timestamp : ${snap.ts}
Operation : ${snap.op}
Schema    : (${snap.schema})
Row Count : ${snap.rows.toLocaleString()}
Added     : ${snap.added.join(', ') || 'none'}
Removed   : ${snap.deleted.join(', ') || 'none'}
Note      : ${snap.note}`;
  }

  function renderPartitionCalc() {
    const res = E.calculatePartitioning({
      dataGb: Number($('lhDataGb').value),
      targetFileMb: Number($('lhTargetMb').value),
      timeGranularity: $('lhTimeGran').value,
      retentionDays: Number($('lhRetDays').value),
      extraCardinality: Number($('lhExtraCard').value)
    });

    const vCls = res.verdict === 'healthy' ? 'ok' : (res.verdict === 'warn' ? 'warn' : 'err');
    $('lhPartTag').textContent = res.verdictLabel;
    $('lhPartTag').className = 'tag ' + vCls;

    $('lhPartKpis').innerHTML = kpiHtml([
      { label: 'Total Partitions', value: res.totalPartitions.toLocaleString(), sub: `${res.timeParts} time × ${res.extraCard} key` },
      { label: 'Total Files', value: res.totalFiles.toLocaleString(), sub: `${res.filesPerPartition} file(s)/partition`, cls: res.totalFiles > 50000 ? 'warn' : '' },
      { label: 'Avg File Size', value: res.actualAvgFileMb.toFixed(1) + ' MB', sub: `Sweet spot: 128–512 MB`, cls: vCls },
      { label: 'Metadata Footprint', value: res.metadataMb.toFixed(1) + ' MB', sub: `Est plan: ~${res.estPlanMs} ms`, cls: res.estPlanMs > 1000 ? 'warn' : '' }
    ]);

    // Log-scale file size sweet-spot gauge SVG
    const svg = $('lhFileSvg');
    const gw = 920, padL = 40, padR = 40, y = 44, h = 24;
    const trackW = gw - padL - padR;
    // Log scale from 1 MB to 2048 MB
    const xPos = mb => padL + (Math.log2(Math.max(1, Math.min(2048, mb))) / 11) * trackW;
    const markerX = xPos(res.actualAvgFileMb);
    const mCol = res.verdict === 'healthy' ? '#34d399' : (res.verdict === 'warn' ? '#fbbf24' : '#fb7185');

    svg.innerHTML = `
      <rect x="${xPos(1)}" y="${y}" width="${xPos(16) - xPos(1)}" height="${h}" fill="rgba(251,113,133,0.28)" rx="3" />
      <rect x="${xPos(16)}" y="${y}" width="${xPos(128) - xPos(16)}" height="${h}" fill="rgba(251,191,36,0.25)" />
      <rect x="${xPos(128)}" y="${y}" width="${xPos(512) - xPos(128)}" height="${h}" fill="rgba(52,211,153,0.34)" />
      <rect x="${xPos(512)}" y="${y}" width="${xPos(1024) - xPos(512)}" height="${h}" fill="rgba(56,189,248,0.22)" />
      <rect x="${xPos(1024)}" y="${y}" width="${xPos(2048) - xPos(1024)}" height="${h}" fill="rgba(251,191,36,0.25)" rx="3" />
      ${[1, 16, 64, 128, 256, 512, 1024, 2048].map(v => `
        <line x1="${xPos(v)}" y1="${y + h}" x2="${xPos(v)}" y2="${y + h + 6}" stroke="#64748b" />
        <text x="${xPos(v)}" y="${y + h + 19}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${v >= 1024 ? (v / 1024) + 'GB' : v + 'MB'}</text>`).join('')}
      <text x="${(xPos(128) + xPos(512)) / 2}" y="${y - 10}" text-anchor="middle" fill="#6ee7b7" font-family="var(--font-mono)" font-size="10.5" font-weight="700">OPTIMAL SWEET SPOT (128–512 MB)</text>
      <text x="${(xPos(1) + xPos(16)) / 2}" y="${y - 10}" text-anchor="middle" fill="#fda4af" font-family="var(--font-mono)" font-size="9.5">TINY FILES</text>
      <polygon points="${markerX},${y - 2} ${markerX - 7},${y - 14} ${markerX + 7},${y - 14}" fill="${mCol}" />
      <line x1="${markerX}" y1="${y - 2}" x2="${markerX}" y2="${y + h + 2}" stroke="${mCol}" stroke-width="2.5" />
      <text x="${Math.min(gw - 90, Math.max(80, markerX))}" y="${y + h + 35}" text-anchor="middle" fill="${mCol}" font-family="var(--font-mono)" font-size="10.5" font-weight="700">Actual: ${res.actualAvgFileMb.toFixed(1)} MB</text>`;

    $('lhPartAdvice').className = 'callout mt-12 ' + (res.verdict === 'healthy' ? 'ok' : (res.verdict === 'warn' ? 'warn' : 'err'));
    $('lhPartAdvice').innerHTML = `<strong>${esc(res.verdictLabel)}:</strong> ${res.advice.map(esc).join(' ')}`;
  }

  /* ========================================================================
     TUTORIAL MODAL (18 Lessons + localStorage Progress)
     ======================================================================== */
  const TUT_STORE_KEY = 'bigdata-studio-tut-done-v1';
  let tutIdx = 0;
  let tutDone = new Set();

  try {
    const saved = JSON.parse(localStorage.getItem(TUT_STORE_KEY) || '[]');
    if (Array.isArray(saved)) tutDone = new Set(saved);
  } catch (e) { /* offline file:// safe */ }

  function saveTutDone() {
    try { localStorage.setItem(TUT_STORE_KEY, JSON.stringify(Array.from(tutDone))); } catch (e) { /* ignore */ }
  }

  function openTutorial(index) {
    if (typeof index === 'number') tutIdx = Math.max(0, Math.min(TUT.length - 1, index));
    $('tutModal').classList.remove('hidden');
    renderTutorial();
  }

  function renderTutorial() {
    const doneCnt = tutDone.size;
    const pct = TUT.length ? Math.round((doneCnt / TUT.length) * 100) : 0;
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${pct}% (${doneCnt}/${TUT.length})`;
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUT.length}`;

    $('tutSidebar').innerHTML = TUT.map((les, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-idx="${i}">
        <span class="tut-nav-title">${esc(les.title)}${tutDone.has(les.id) ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(les.level)} · ${esc(les.est)}</span>
      </button>`).join('');
    $('tutSidebar').querySelectorAll('.tut-nav-item').forEach(btn => {
      btn.addEventListener('click', () => { tutIdx = Number(btn.dataset.idx); renderTutorial(); });
    });

    const cur = TUT[tutIdx];
    const isDone = tutDone.has(cur.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8"><span class="tag">${esc(cur.level)}</span><span class="tag indigo">${esc(cur.est)}</span></div>
      <h3>${esc(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <label class="check-row"><input id="tutDoneChk" type="checkbox" ${isDone ? 'checked' : ''} /> Mark lesson complete</label>
        <button id="tutOpenLab" class="btn btn-accent btn-sm">${esc(cur.labLabel || 'Open Live Lab')} &rarr;</button>
      </div>`;
    $('tutContent').scrollTop = 0;

    $('tutDoneChk').addEventListener('change', e => {
      if (e.target.checked) tutDone.add(cur.id);
      else tutDone.delete(cur.id);
      saveTutDone();
      renderTutorial();
    });
    $('tutOpenLab').addEventListener('click', () => {
      $('tutModal').classList.add('hidden');
      switchView(cur.labView);
      toast(`Opened ${VIEW_LABELS[cur.labView]}`, 'ok');
    });

    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
  }

  /* ========================================================================
     REFERENCE MODAL
     ======================================================================== */
  let refActiveCat = 'All';

  function openRef() {
    $('refModal').classList.remove('hidden');
    renderRef();
    $('refSearch').focus({ preventScroll: true });
  }

  function renderRef() {
    const cats = ['All', ...Array.from(new Set(REF.map(r => r.cat)))];
    $('refCats').innerHTML = cats.map(c => `<button class="btn btn-xs ${c === refActiveCat ? 'btn-accent' : 'btn-ghost'}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    $('refCats').querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => { refActiveCat = btn.dataset.cat; renderRef(); });
    });

    const q = $('refSearch').value.trim().toLowerCase();
    const filtered = REF.filter(r => {
      if (refActiveCat !== 'All' && r.cat !== refActiveCat) return false;
      if (!q) return true;
      return (r.cat + ' ' + r.title + ' ' + r.code + ' ' + r.notes).toLowerCase().includes(q);
    });

    $('refBody').innerHTML = filtered.length ? filtered.map(r => `
      <div class="card">
        <div class="card-head"><span>${esc(r.title)}</span><span class="tag">${esc(r.cat)}</span></div>
        <div class="card-body">
          <pre class="code-block mt-0">${esc(r.code)}</pre>
          <p class="small muted mb-0">${esc(r.notes)}</p>
        </div>
      </div>`).join('') : '<p class="muted">No reference entries matched your filter.</p>';
  }

  /* ========================================================================
     COMMAND PALETTE (Ctrl+K)
     ======================================================================== */
  let palItems = [];

  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    renderPalette();
    $('palInput').focus({ preventScroll: true });
  }

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const all = [
      ...VIEWS.map((v, i) => ({ cat: 'Lab ' + (i + 1), label: VIEW_LABELS[v], action: () => switchView(v) })),
      ...TUT.map((t, i) => ({ cat: 'Tutorial', label: t.title, action: () => openTutorial(i) })),
      ...REF.map(r => ({ cat: 'Ref · ' + r.cat, label: r.title, action: () => { refActiveCat = 'All'; $('refSearch').value = r.title; openRef(); } }))
    ];
    palItems = q ? all.filter(it => (it.cat + ' ' + it.label).toLowerCase().includes(q)) : all.slice(0, 18);

    $('palList').innerHTML = palItems.length ? palItems.map((it, idx) => `
      <button class="pal-item ${idx === 0 ? 'active' : ''}" data-idx="${idx}">
        <span>${esc(it.label)}</span>
        <span class="pal-cat">${esc(it.cat)}</span>
      </button>`).join('') : '<div class="muted small" style="padding:12px;">No matches found.</div>';

    $('palList').querySelectorAll('.pal-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const picked = palItems[Number(btn.dataset.idx)];
        $('palModal').classList.add('hidden');
        if (picked) picked.action();
      });
    });
  }

  /* ========================================================================
     EVENT WIRING & BOOTSTRAP
     ======================================================================== */
  function bindEvents() {
    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

    // Topbar modals
    $('btnPalette').addEventListener('click', openPalette);
    $('btnRef').addEventListener('click', openRef);
    $('btnTutorial').addEventListener('click', () => openTutorial());
    $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
    $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
    $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
    $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTutorial(); } });
    $('btnResetTut').addEventListener('click', () => { tutDone.clear(); saveTutDone(); renderTutorial(); toast('Tutorial progress reset', 'warn'); });
    $('refSearch').addEventListener('input', renderRef);
    $('palInput').addEventListener('input', renderPalette);
    $('palInput').addEventListener('keydown', e => {
      if (e.key === 'Enter' && palItems[0]) {
        $('palModal').classList.add('hidden');
        palItems[0].action();
      }
    });

    ['tutModal', 'refModal', 'palModal'].forEach(id => {
      $(id).addEventListener('click', e => { if (e.target.id === id) $(id).classList.add('hidden'); });
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', e => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
        return;
      }
      if (e.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach(id => $(id).classList.add('hidden'));
        return;
      }
      if (typing) return;
      if (e.key === '?') { e.preventDefault(); openRef(); return; }
      const num = Number(e.key);
      if (num >= 1 && num <= VIEWS.length) switchView(VIEWS[num - 1]);
    });

    // Lab 1: MapReduce
    document.querySelectorAll('.mr-preset').forEach(b => b.addEventListener('click', () => loadMrPreset(b.dataset.preset)));
    $('mrMode').addEventListener('change', () => { mrPhase = 4; renderMapReduce(); });
    $('mrReducers').addEventListener('change', renderMapReduce);
    $('mrCombiner').addEventListener('change', renderMapReduce);
    $('mrCorpus').addEventListener('input', renderMapReduce);
    $('btnMrPrev').addEventListener('click', () => { mrPhase = Math.max(0, mrPhase - 1); renderMrPhasePanel(); });
    $('btnMrNext').addEventListener('click', () => { mrPhase = Math.min(4, mrPhase + 1); renderMrPhasePanel(); });
    $('btnMrRunAll').addEventListener('click', () => { mrPhase = 4; renderMapReduce(); toast('MapReduce pipeline completed', 'ok'); });

    // Lab 2: Spark
    document.querySelectorAll('.spark-preset').forEach(b => b.addEventListener('click', () => {
      activeSparkPreset = b.dataset.preset;
      if (activeSparkPreset === 'repartition') $('sparkSkew').value = '60';
      renderSpark();
    }));
    ['sparkRows', 'sparkKeys', 'sparkParts', 'sparkSkew', 'sparkSalting'].forEach(id => {
      $(id).addEventListener('input', renderSpark);
      $(id).addEventListener('change', renderSpark);
    });

    // Lab 3: Columnar
    document.querySelectorAll('.col-preset').forEach(b => b.addEventListener('click', () => {
      const p = b.dataset.preset;
      if (p === 'dateRange') {
        colState.selectedCols = new Set(['region', 'amount']);
        $('colFilterCol').value = 'date'; $('colFilterOp').value = '>='; $('colFilterVal').value = '2026-03-01';
        $('colOptPrune').checked = true; $('colOptPush').checked = true; $('colOptComp').checked = true;
      } else if (p === 'highAmt') {
        colState.selectedCols = new Set(['user_id', 'amount']);
        $('colFilterCol').value = 'amount'; $('colFilterOp').value = '>='; $('colFilterVal').value = '260';
        $('colOptPrune').checked = true; $('colOptPush').checked = true; $('colOptComp').checked = true;
      } else {
        colState.selectedCols = new Set(E.COL_NAMES);
        $('colOptPrune').checked = false; $('colOptPush').checked = false; $('colOptComp').checked = false;
      }
      initColumnarControls();
      renderColumnar();
    }));
    ['colFilterCol', 'colFilterOp', 'colFilterVal', 'colOptPrune', 'colOptPush', 'colOptComp'].forEach(id => {
      $(id).addEventListener('input', renderColumnar);
      $(id).addEventListener('change', renderColumnar);
    });

    // Lab 4: HLL
    document.querySelectorAll('.hll-add').forEach(b => b.addEventListener('click', () => {
      hll.addBatch(Number(b.dataset.n), Number($('hllDup').value));
      renderHll();
    }));
    $('hllP').addEventListener('input', rebuildHll);
    $('hllDup').addEventListener('input', () => { $('hllDupVal').textContent = $('hllDup').value + '%'; });
    $('btnHllAddOne').addEventListener('click', () => {
      const val = $('hllCustomItem').value.trim();
      if (!val) return;
      hll.add(val);
      $('hllCustomItem').value = '';
      renderHll();
      toast(`Added "${val}" to HLL`, 'ok');
    });
    $('btnHllReset').addEventListener('click', () => { hll.reset(); renderHll(); toast('HLL registers reset', 'warn'); });

    // Lab 5: CMS
    document.querySelectorAll('.cms-zipf').forEach(b => b.addEventListener('click', () => {
      cms.injectZipfStream(Number(b.dataset.n));
      renderCms();
    }));
    $('cmsD').addEventListener('input', rebuildCms);
    $('cmsW').addEventListener('input', rebuildCms);
    $('btnCmsQuery').addEventListener('click', renderCms);
    $('cmsQueryKey').addEventListener('keydown', e => { if (e.key === 'Enter') renderCms(); });
    $('btnCmsInc1').addEventListener('click', () => {
      const k = $('cmsQueryKey').value.trim() || '/api/search';
      cms.increment(k, 1); renderCms();
    });
    $('btnCmsInc10').addEventListener('click', () => {
      const k = $('cmsQueryKey').value.trim() || '/api/search';
      cms.increment(k, 10); renderCms();
    });
    $('btnCmsReset').addEventListener('click', () => { cms.reset(); renderCms(); toast('Count-Min Sketch cleared', 'warn'); });

    // Lab 6: MinHash & LSH
    document.querySelectorAll('.mh-preset').forEach(b => b.addEventListener('click', () => loadMhPreset(b.dataset.preset)));
    ['mhDocA', 'mhDocB', 'mhMode', 'mhN', 'mhK', 'mhB'].forEach(id => {
      $(id).addEventListener('input', renderMinHash);
      $(id).addEventListener('change', renderMinHash);
    });

    // Lab 7: Streaming
    document.querySelectorAll('.win-type').forEach(b => b.addEventListener('click', () => {
      streamWinType = b.dataset.type;
      document.querySelectorAll('.win-type').forEach(x => x.classList.toggle('active', x.dataset.type === streamWinType));
      renderStreaming();
    }));
    ['stWinSize', 'stSlideSize', 'stGapSize', 'stSlack', 'stAllowedLate', 'stIncludeLate'].forEach(id => {
      $(id).addEventListener('input', renderStreaming);
      $(id).addEventListener('change', renderStreaming);
    });

    // Lab 8: Lakehouse
    document.querySelectorAll('.arch-tab').forEach(b => b.addEventListener('click', () => {
      activeArch = b.dataset.arch;
      document.querySelectorAll('.arch-tab').forEach(x => x.classList.toggle('active', x.dataset.arch === activeArch));
      renderArchSvg();
    }));
    ['lhDataGb', 'lhTargetMb', 'lhTimeGran', 'lhRetDays', 'lhExtraCard'].forEach(id => {
      $(id).addEventListener('input', renderPartitionCalc);
      $(id).addEventListener('change', renderPartitionCalc);
    });
  }

  function init() {
    initColumnarControls();
    bindEvents();
    loadMrPreset('wordcount');
    renderSpark();
    renderColumnar();
    renderHll();
    renderCms();
    loadMhPreset('nearDup');
    renderStreaming();
    renderArchSvg();
    renderSnapshots();
    renderPartitionCalc();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
