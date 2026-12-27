/* ============================================================================
   RL & Game AI Studio — UI Controller (js/app.js)
   Zero dependencies, offline-safe, wires all 8 interactive labs + modals.
   ============================================================================ */
(function () {
  'use strict';

  const RL = window.RLEngines;
  const REF = window.RL_REFERENCE || [];
  const TUT = window.RL_TUTORIAL || [];
  const STORE_KEY = 'rl_studio_tut_done_v1';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const VIEWS = ['gridworld', 'cliff', 'bandit', 'tdmc', 'minimax', 'ttt', 'mcts', 'pg'];
  let activeView = 'gridworld';

  /* ---------- Toast ---------- */
  function toast(msg, kind) {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  /* ---------- Navigation ---------- */
  function switchView(viewId) {
    if (!VIEWS.includes(viewId)) return;
    activeView = viewId;
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });
    document.querySelectorAll('.view').forEach(v => {
      v.classList.toggle('active', v.id === 'view-' + viewId);
    });
    if (viewId === 'minimax') mmRender();
    if (viewId === 'mcts') mctsRender();
    if (viewId === 'pg') pgRender();
  }

  function stopAllTimers() {
    if (mmState.timer) { clearInterval(mmState.timer); mmState.timer = null; $('mmPlay').innerHTML = '&#9654; Auto'; }
    if (mctsState.timer) { clearInterval(mctsState.timer); mctsState.timer = null; $('mctsAuto').innerHTML = '&#9654; Auto'; }
  }

  /* ---------- SVG Chart Helper ---------- */
  function buildLineChartSvg(opts) {
    const W = opts.width || 760, H = opts.height || 260;
    const padL = opts.padL || 52, padR = opts.padR || 20, padT = opts.padT || 18, padB = opts.padB || 34;
    const pw = W - padL - padR, ph = H - padT - padB;
    const series = opts.series || [];
    const maxLen = Math.max(2, ...series.map(s => s.values.length));
    let yMin = opts.yMin !== undefined ? opts.yMin : Infinity;
    let yMax = opts.yMax !== undefined ? opts.yMax : -Infinity;
    if (opts.yMin === undefined || opts.yMax === undefined) {
      series.forEach(s => s.values.forEach(v => {
        if (Number.isFinite(v)) {
          if (opts.yMin === undefined && v < yMin) yMin = v;
          if (opts.yMax === undefined && v > yMax) yMax = v;
        }
      }));
    }
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || Math.abs(yMax - yMin) < 1e-6) {
      yMin = 0; yMax = 1;
    }
    const sx = (i) => padL + (i / Math.max(1, maxLen - 1)) * pw;
    const sy = (v) => padT + (1 - Math.max(0, Math.min(1, (v - yMin) / (yMax - yMin)))) * ph;

    let out = '';
    // Grid lines
    const ticks = 4;
    for (let k = 0; k <= ticks; k++) {
      const f = k / ticks;
      const y = padT + f * ph;
      const val = yMax - f * (yMax - yMin);
      out += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#1e293b" stroke-width="1"/>`;
      out += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${opts.fmtY ? opts.fmtY(val) : val.toFixed(1)}</text>`;
    }
    const xTicks = 5;
    for (let k = 0; k <= xTicks; k++) {
      const idx = Math.round((k / xTicks) * (maxLen - 1));
      const x = sx(idx);
      const lbl = opts.xOffset ? idx + opts.xOffset : idx + 1;
      out += `<text x="${x.toFixed(1)}" y="${H - padB + 16}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${lbl}</text>`;
    }
    if (opts.xLabel) {
      out += `<text x="${padL + pw / 2}" y="${H - 5}" text-anchor="middle" fill="#64748b" font-family="var(--font-mono)" font-size="10">${esc(opts.xLabel)}</text>`;
    }
    // Axes
    out += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#334155" stroke-width="1.2"/>`;
    out += `<line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#334155" stroke-width="1.2"/>`;

    // Polylines
    series.forEach(s => {
      if (!s.values.length) return;
      const stride = Math.max(1, Math.floor(s.values.length / 260));
      const pts = [];
      for (let i = 0; i < s.values.length; i += stride) {
        pts.push(sx(i).toFixed(1) + ',' + sy(s.values[i]).toFixed(1));
      }
      if ((s.values.length - 1) % stride !== 0) {
        const last = s.values.length - 1;
        pts.push(sx(last).toFixed(1) + ',' + sy(s.values[last]).toFixed(1));
      }
      out += `<polyline fill="none" stroke="${s.color}" stroke-width="${s.width || 2.1}" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''} points="${pts.join(' ')}"/>`;
    });
    return out;
  }

  /* ==========================================================================
     LAB 1: GRIDWORLD MDP — Value Iteration & Policy Iteration
     ========================================================================== */
  const gwState = {
    gw: null,
    selected: [4, 0],
    algo: 'Ready'
  };

  function gwInit(presetKey) {
    const gamma = parseFloat($('gwGamma').value);
    const living = parseFloat($('gwLiving').value);
    const slip = parseFloat($('gwSlip').value);
    gwState.gw = RL.createGridWorld({ preset: presetKey, gamma, living, slip });
    RL.resetGridValues(gwState.gw);
    gwState.selected = gwState.gw.start.slice();
    gwState.algo = 'Ready';
    gwRender();
  }

  function gwHeatColor(v) {
    if (v >= 0) {
      const t = Math.min(1, v / 1.2);
      const r = Math.round(15 + (16 - 15) * t);
      const g = Math.round(23 + (165 - 23) * t);
      const b = Math.round(42 + (115 - 42) * t);
      return `rgba(${r},${g},${b},${0.45 + 0.42 * t})`;
    } else {
      const t = Math.min(1, Math.abs(v) / 1.2);
      const r = Math.round(25 + (225 - 25) * t);
      const g = Math.round(20 + (45 - 20) * t);
      const b = Math.round(35 + (75 - 35) * t);
      return `rgba(${r},${g},${b},${0.45 + 0.42 * t})`;
    }
  }

  function gwRender() {
    const gw = gwState.gw;
    const board = $('gwBoard');
    board.style.gridTemplateColumns = `repeat(${gw.cols}, minmax(64px, 92px))`;
    board.innerHTML = '';

    for (let r = 0; r < gw.rows; r++) {
      for (let c = 0; c < gw.cols; c++) {
        const cell = gw.cells[r][c];
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'gw-cell';
        const isSel = gwState.selected && gwState.selected[0] === r && gwState.selected[1] === c;
        if (isSel) el.classList.add('selected');
        const isStart = gw.start[0] === r && gw.start[1] === c;

        if (cell.type === 'wall') {
          el.classList.add('wall');
          el.innerHTML = `<span style="font-size:11px;font-weight:700;">WALL</span>`;
        } else if (cell.type === 'goal') {
          el.classList.add('goal');
          el.innerHTML = `<span class="gw-badge">GOAL</span><span class="gw-arrow">★</span><span class="gw-val">+${cell.reward.toFixed(2)}</span>`;
        } else if (cell.type === 'trap') {
          el.classList.add('trap');
          el.innerHTML = `<span class="gw-badge">TRAP</span><span class="gw-arrow">✕</span><span class="gw-val">${cell.reward.toFixed(2)}</span>`;
        } else {
          const v = gw.V[r][c];
          el.style.background = gwHeatColor(v);
          const arrowStr = gw.iterations > 0
            ? RL.getOptimalActions(gw, r, c, 1e-5).actions.slice(0, 2).map(a => RL.DIRS[a].sym).join('')
            : RL.DIRS[gw.policy[r][c]].sym;
          el.innerHTML = `${isStart ? '<span class="gw-badge">S</span>' : ''}<span class="gw-arrow" style="opacity:${gw.iterations > 0 ? 1 : 0.45}">${arrowStr}</span><span class="gw-val">${v >= 0 ? '+' : ''}${v.toFixed(2)}</span>`;
        }

        el.addEventListener('click', () => gwCellClick(r, c));
        board.appendChild(el);
      }
    }

    $('gwAlgoKpi').textContent = gwState.algo;
    $('gwIterKpi').textContent = String(gw.iterations);
    $('gwDeltaKpi').textContent = gw.lastDelta.toFixed(5);
    const statusEl = $('gwStatusKpi');
    if (gw.converged) {
      statusEl.textContent = 'Converged';
      statusEl.className = 'kpi-value ok';
    } else if (gw.iterations > 0) {
      statusEl.textContent = 'Iterating';
      statusEl.className = 'kpi-value warn';
    } else {
      statusEl.textContent = 'Idle';
      statusEl.className = 'kpi-value';
    }
    const sv = gw.V[gw.start[0]][gw.start[1]];
    $('gwStartValKpi').textContent = `V(start) = ${sv >= 0 ? '+' : ''}${sv.toFixed(3)}`;
    gwRenderInspector();
  }

  function gwCellClick(r, c) {
    const mode = $('gwClickMode').value;
    const gw = gwState.gw;
    const isStart = gw.start[0] === r && gw.start[1] === c;
    if (mode === 'inspect') {
      gwState.selected = [r, c];
      gwRender();
      return;
    }
    if (isStart && mode !== 'empty') {
      toast('Start cell cannot be replaced with wall/terminal.', 'warn');
      return;
    }
    if (mode === 'wall') {
      gw.cells[r][c] = gw.cells[r][c].type === 'wall' ? { type: 'empty', reward: 0 } : { type: 'wall', reward: 0 };
    } else if (mode === 'goal') {
      gw.cells[r][c] = { type: 'goal', reward: 1 };
    } else if (mode === 'trap') {
      gw.cells[r][c] = { type: 'trap', reward: -1 };
    } else if (mode === 'empty') {
      gw.cells[r][c] = { type: 'empty', reward: 0 };
    }
    gwState.selected = [r, c];
    RL.resetGridValues(gw);
    gwState.algo = 'Edited';
    gwRender();
  }

  function gwRenderInspector() {
    const gw = gwState.gw;
    const [r, c] = gwState.selected || gw.start;
    const cell = gw.cells[r][c];
    $('gwInspCoord').textContent = `(${r}, ${c}) · ${cell.type.toUpperCase()}`;
    const box = $('gwInspector');
    if (cell.type === 'wall') {
      box.innerHTML = `<p class="muted small">Cell (${r}, ${c}) is an impassable <strong>wall</strong>. Agents bouncing into it stay in their previous cell.</p>`;
      return;
    }
    if (cell.type === 'goal' || cell.type === 'trap') {
      box.innerHTML = `<div class="callout ${cell.type === 'goal' ? 'ok' : 'err'}">Terminal state with fixed reward <strong>${cell.reward >= 0 ? '+' : ''}${cell.reward.toFixed(2)}</strong>. Bellman backups stop here.</div>`;
      return;
    }
    const opt = RL.getOptimalActions(gw, r, c, 1e-6);
    const rowsHtml = RL.DIRS.map((d, a) => {
      const q = opt.qValues[a];
      const isBest = opt.actions.includes(a);
      const trans = RL.getTransitions(gw, r, c, a);
      const tStr = trans.map(t => `${(t.prob * 100).toFixed(0)}%→(${t.r},${t.c})`).join(' ');
      return `<tr${isBest ? ' style="background:rgba(52,211,153,0.1);"' : ''}>
        <td style="font-weight:700;color:${isBest ? '#34d399' : '#e2e8f0'}">${d.sym} ${d.name}</td>
        <td class="num" style="font-weight:700;color:${q >= 0 ? '#34d399' : '#fb7185'}">${q >= 0 ? '+' : ''}${q.toFixed(4)}</td>
        <td style="font-size:10.5px;color:#94a3b8">${tStr}</td>
      </tr>`;
    }).join('');

    box.innerHTML = `
      <div class="kv-list mb-12">
        <div><span>Current V(s)</span><code>${gw.V[r][c] >= 0 ? '+' : ''}${gw.V[r][c].toFixed(4)}</code></div>
        <div><span>Greedy Action</span><code>${opt.actions.map(a => RL.DIRS[a].sym + ' ' + RL.DIRS[a].name).join(' / ')}</code></div>
        <div><span>Params</span><code>γ=${gw.gamma.toFixed(2)} · r=${gw.living.toFixed(2)} · slip=${gw.slip.toFixed(2)}</code></div>
      </div>
      <div class="table-wrap">
        <table class="mono-table">
          <thead><tr><th>Action</th><th class="num">Q(s,a)</th><th>Slip Transitions</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <p class="small muted mt-8">Bellman: <code>Q(s,a) = Σ P(s'|s,a) · [r + γ · V(s')]</code></p>
    `;
  }

  function gwBind() {
    $('gwPreset').addEventListener('change', (e) => {
      const p = RL.GRID_PRESETS[e.target.value];
      if (p) {
        $('gwGamma').value = p.gamma; $('gwGammaVal').textContent = p.gamma.toFixed(2);
        $('gwLiving').value = p.living; $('gwLivingVal').textContent = p.living.toFixed(2);
        $('gwSlip').value = p.slip; $('gwSlipVal').textContent = p.slip.toFixed(2);
      }
      gwInit(e.target.value);
    });
    const syncParams = () => {
      const g = parseFloat($('gwGamma').value);
      const l = parseFloat($('gwLiving').value);
      const s = parseFloat($('gwSlip').value);
      $('gwGammaVal').textContent = g.toFixed(2);
      $('gwLivingVal').textContent = l.toFixed(2);
      $('gwSlipVal').textContent = s.toFixed(2);
      gwState.gw.gamma = g;
      gwState.gw.living = l;
      gwState.gw.slip = s;
      gwState.gw.converged = false;
      gwRender();
    };
    ['gwGamma', 'gwLiving', 'gwSlip'].forEach(id => $(id).addEventListener('input', syncParams));
    $('gwStepVI').addEventListener('click', () => {
      gwState.algo = 'Value Iteration';
      RL.valueIterationStep(gwState.gw);
      gwRender();
    });
    $('gwRunVI').addEventListener('click', () => {
      gwState.algo = 'Value Iteration';
      RL.valueIterationConverge(gwState.gw, 600, 1e-6);
      gwRender();
      toast(`Value Iteration converged in ${gwState.gw.iterations} sweeps.`, 'ok');
    });
    $('gwStepPI').addEventListener('click', () => {
      gwState.algo = 'Policy Iteration';
      RL.policyIterationStep(gwState.gw);
      gwRender();
    });
    $('gwRunPI').addEventListener('click', () => {
      gwState.algo = 'Policy Iteration';
      RL.policyIterationConverge(gwState.gw, 80);
      gwRender();
      toast(`Policy Iteration stabilized in ${gwState.gw.iterations} outer steps.`, 'ok');
    });
    $('gwReset').addEventListener('click', () => {
      RL.resetGridValues(gwState.gw);
      gwState.algo = 'Ready';
      gwRender();
    });
  }

  /* ==========================================================================
     LAB 2: CLIFF WALKING — Q-Learning vs SARSA
     ========================================================================== */
  const cwState = { cw: null };

  function cwInit() {
    cwState.cw = RL.createCliffWalker({
      alpha: parseFloat($('cwAlpha').value),
      epsilon: parseFloat($('cwEpsilon').value),
      gamma: parseFloat($('cwGamma').value),
      seed: 42
    });
    RL.trainCliffEpisodes(cwState.cw, 100);
    cwRender();
  }

  function qColor(q) {
    if (Math.abs(q) < 1e-9) return '#111827';
    // Map Q in [-40, 0] smoothly from crimson to emerald/slate
    const t = Math.max(0, Math.min(1, (q + 45) / 45));
    const r = Math.round(200 * (1 - t) + 16 * t);
    const g = Math.round(45 * (1 - t) + 150 * t);
    const b = Math.round(70 * (1 - t) + 100 * t);
    return `rgba(${r},${g},${b},0.78)`;
  }

  function drawCliffGrid(svgId, qTable, showPath, showText, pathColor) {
    const svg = $(svgId);
    const cw = 60, ch = 60;
    let out = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 12; c++) {
        const x = c * cw, y = r * ch;
        if (RL.isCliffCell(r, c)) {
          out += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="#3b0a18" stroke="#fb7185" stroke-width="0.8"/>`;
          out += `<text x="${x + cw / 2}" y="${y + ch / 2 + 4}" text-anchor="middle" fill="#fda4af" font-family="var(--font-mono)" font-size="9" font-weight="700">CLIFF</text>`;
          continue;
        }
        if (r === 3 && c === 11) {
          out += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="#064e3b" stroke="#34d399" stroke-width="1.2"/>`;
          out += `<text x="${x + cw / 2}" y="${y + ch / 2 + 4}" text-anchor="middle" fill="#6ee7b7" font-family="var(--font-mono)" font-size="11" font-weight="700">GOAL</text>`;
          continue;
        }
        const q = qTable[r][c];
        const cx = x + cw / 2, cy = y + ch / 2;
        const tris = [
          { a: 0, pts: `${x},${y} ${x + cw},${y} ${cx},${cy}`, tx: cx, ty: y + 14 },
          { a: 1, pts: `${x + cw},${y} ${x + cw},${y + ch} ${cx},${cy}`, tx: x + cw - 13, ty: cy + 3 },
          { a: 2, pts: `${x + cw},${y + ch} ${x},${y + ch} ${cx},${cy}`, tx: cx, ty: y + ch - 8 },
          { a: 3, pts: `${x},${y + ch} ${x},${y} ${cx},${cy}`, tx: x + 13, ty: cy + 3 }
        ];
        tris.forEach(tr => {
          out += `<polygon points="${tr.pts}" fill="${qColor(q[tr.a])}" stroke="#0b0f17" stroke-width="0.9"/>`;
          if (showText) {
            const v = q[tr.a];
            out += `<text x="${tr.tx}" y="${tr.ty}" text-anchor="middle" fill="#f8fafc" font-family="var(--font-mono)" font-size="8.2">${v === 0 ? '0' : v.toFixed(0)}</text>`;
          }
        });
        out += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="none" stroke="#1e293b" stroke-width="1"/>`;
        if (r === 3 && c === 0) {
          out += `<circle cx="${cx}" cy="${cy}" r="10" fill="#0f172a" stroke="#38bdf8" stroke-width="1.6"/>`;
          out += `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#7dd3fc" font-family="var(--font-mono)" font-size="9.5" font-weight="700">S</text>`;
        }
      }
    }
    const traced = RL.traceGreedyPath(qTable, 40);
    if (showPath && traced.path.length > 1) {
      const pts = traced.path.map(([r, c]) => `${c * cw + cw / 2},${r * ch + ch / 2}`).join(' ');
      out += `<polyline fill="none" stroke="${pathColor}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.95" points="${pts}"/>`;
    }
    svg.innerHTML = out;
    return traced;
  }

  function movingAvg(arr, win) {
    const out = [];
    let sum = 0;
    for (let i = 0; i < arr.length; i++) {
      sum += arr[i];
      if (i >= win) sum -= arr[i - win];
      out.push(sum / Math.min(i + 1, win));
    }
    return out;
  }

  function cwRender() {
    const cw = cwState.cw;
    const showPath = $('cwShowPath').checked;
    const showText = $('cwShowQText').checked;
    const pQ = drawCliffGrid('cwSvgQ', cw.qTableQ, showPath, showText, '#fb7185');
    const pS = drawCliffGrid('cwSvgS', cw.qTableSarsa, showPath, showText, '#34d399');

    $('cwPathQTag').textContent = pQ.reached ? `Greedy len: ${pQ.path.length - 1}` : (pQ.fell ? 'Falls!' : 'Looping');
    $('cwPathSTag').textContent = pS.reached ? `Greedy len: ${pS.path.length - 1}` : (pS.fell ? 'Falls!' : 'Looping');
    $('cwEpKpi').textContent = String(cw.episodes);
    $('cwFallsKpi').textContent = `${cw.fallsQ} / ${cw.fallsSarsa}`;

    const tail = (arr) => {
      if (!arr.length) return '—';
      const slice = arr.slice(-25);
      return (slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(1);
    };
    $('cwRetQKpi').textContent = tail(cw.returnsQ);
    $('cwRetSKpi').textContent = tail(cw.returnsSarsa);

    const win = Math.max(3, Math.min(20, Math.round(cw.episodes / 15)));
    const maQ = movingAvg(cw.returnsQ, win).map(v => Math.max(-180, v));
    const maS = movingAvg(cw.returnsSarsa, win).map(v => Math.max(-180, v));
    $('cwCurveSvg').innerHTML = buildLineChartSvg({
      width: 920, height: 220, yMin: -180, yMax: 0,
      xLabel: 'Episode', fmtY: (v) => v.toFixed(0),
      series: [
        { values: maQ, color: '#fb7185', width: 2.2 },
        { values: maS, color: '#34d399', width: 2.2 }
      ]
    });
  }

  function cwBind() {
    const sync = () => {
      const a = parseFloat($('cwAlpha').value);
      const e = parseFloat($('cwEpsilon').value);
      const g = parseFloat($('cwGamma').value);
      $('cwAlphaVal').textContent = a.toFixed(2);
      $('cwEpsilonVal').textContent = e.toFixed(2);
      $('cwGammaVal').textContent = g.toFixed(2);
      cwState.cw.alpha = a;
      cwState.cw.epsilon = e;
      cwState.cw.gamma = g;
    };
    ['cwAlpha', 'cwEpsilon', 'cwGamma'].forEach(id => $(id).addEventListener('input', sync));
    $('cwShowPath').addEventListener('change', cwRender);
    $('cwShowQText').addEventListener('change', cwRender);
    $('cwStep1').addEventListener('click', () => { RL.trainCliffEpisodes(cwState.cw, 1); cwRender(); });
    $('cwStep25').addEventListener('click', () => { RL.trainCliffEpisodes(cwState.cw, 25); cwRender(); });
    $('cwStep100').addEventListener('click', () => { RL.trainCliffEpisodes(cwState.cw, 100); cwRender(); });
    $('cwStep500').addEventListener('click', () => { RL.trainCliffEpisodes(cwState.cw, 500); cwRender(); });
    $('cwReset').addEventListener('click', () => {
      cwState.cw = RL.createCliffWalker({
        alpha: parseFloat($('cwAlpha').value),
        epsilon: parseFloat($('cwEpsilon').value),
        gamma: parseFloat($('cwGamma').value),
        seed: 42
      });
      cwRender();
    });
  }

  /* ==========================================================================
     LAB 3: MULTI-ARMED BANDITS
     ========================================================================== */
  const bdState = {
    probs: RL.BANDIT_PRESETS.standard.probs.slice(),
    seed: 1337,
    colors: {
      random: '#64748b',
      egreedy: '#fbbf24',
      optimistic: '#c084fc',
      ucb1: '#38bdf8',
      thompson: '#34d399'
    }
  };

  function bdRenderArms() {
    const wrap = $('bdArmsWrap');
    const maxP = Math.max(...bdState.probs);
    $('bdBestTag').textContent = `Oracle p* = ${(maxP * 100).toFixed(0)}%`;
    wrap.innerHTML = '';
    bdState.probs.forEach((p, idx) => {
      const card = document.createElement('div');
      card.className = 'arm-card' + (p === maxP ? ' best' : '');
      card.innerHTML = `
        <div class="arm-hdr"><span>Arm ${idx + 1}${p === maxP ? ' ★' : ''}</span><span style="color:${p === maxP ? '#34d399' : '#38bdf8'}">${p.toFixed(2)}</span></div>
        <input type="range" min="0.02" max="0.98" step="0.02" value="${p.toFixed(2)}" data-arm="${idx}" style="width:100%" />
      `;
      card.querySelector('input').addEventListener('input', (e) => {
        bdState.probs[idx] = parseFloat(e.target.value);
        bdRenderArms();
        bdRun();
      });
      wrap.appendChild(card);
    });
  }

  function bdRun() {
    const res = RL.runBanditSimulation({
      probs: bdState.probs,
      steps: parseInt($('bdSteps').value, 10),
      runs: parseInt($('bdRuns').value, 10),
      epsilon: parseFloat($('bdEps').value),
      ucbC: parseFloat($('bdUcbC').value),
      optInit: parseFloat($('bdOpt').value),
      seed: bdState.seed
    });

    $('bdLegend').innerHTML = res.algos.map(a =>
      `<span><span class="leg-line" style="background:${bdState.colors[a]}"></span>${esc(res.labels[a])}</span>`
    ).join('');

    $('bdRegretSvg').innerHTML = buildLineChartSvg({
      width: 760, height: 280, yMin: 0,
      xLabel: 'Pull step t', fmtY: (v) => v.toFixed(0),
      series: res.algos.map(a => ({ values: res.cumRegret[a], color: bdState.colors[a], width: a === 'random' ? 1.6 : 2.3, dash: a === 'random' ? '4 4' : null }))
    });

    $('bdOptSvg').innerHTML = buildLineChartSvg({
      width: 920, height: 200, yMin: 0, yMax: 100,
      xLabel: 'Pull step t', fmtY: (v) => v.toFixed(0) + '%',
      series: res.algos.map(a => ({ values: res.optPct[a], color: bdState.colors[a], width: a === 'random' ? 1.6 : 2.2, dash: a === 'random' ? '4 4' : null }))
    });

    const ranked = res.algos.slice().sort((a, b) => res.finalRegret[a] - res.finalRegret[b]);
    const maxReg = Math.max(1, res.finalRegret[ranked[ranked.length - 1]]);
    $('bdBars').innerHTML = ranked.map(a => {
      const reg = res.finalRegret[a];
      const pct = (reg / maxReg) * 100;
      const opt = res.optPct[a][res.steps - 1];
      return `<div class="bar-row">
        <span class="bar-label" title="${esc(res.labels[a])}">${esc(res.labels[a])}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%;background:${bdState.colors[a]}"></div></div>
        <span class="bar-val">${reg.toFixed(1)} (${opt.toFixed(0)}%)</span>
      </div>`;
    }).join('');

    $('bdTableWrap').innerHTML = `<table class="mono-table">
      <thead><tr><th>Algorithm</th><th class="num">Regret</th><th class="num">Opt %</th></tr></thead>
      <tbody>${ranked.map(a => `<tr>
        <td style="color:${bdState.colors[a]};font-weight:700">${esc(res.labels[a])}</td>
        <td class="num">${res.finalRegret[a].toFixed(2)}</td>
        <td class="num">${res.optPct[a][res.steps - 1].toFixed(1)}%</td>
      </tr>`).join('')}</tbody>
    </table>`;
  }

  function bdBind() {
    $('bdPreset').addEventListener('change', (e) => {
      const p = RL.BANDIT_PRESETS[e.target.value];
      if (p) { bdState.probs = p.probs.slice(); bdRenderArms(); bdRun(); }
    });
    const sliders = [
      ['bdSteps', 'bdStepsVal', v => v],
      ['bdRuns', 'bdRunsVal', v => v],
      ['bdEps', 'bdEpsVal', v => Number(v).toFixed(2)],
      ['bdUcbC', 'bdUcbCVal', v => Number(v).toFixed(2)],
      ['bdOpt', 'bdOptVal', v => Number(v).toFixed(1)]
    ];
    sliders.forEach(([id, lbl, fmt]) => {
      $(id).addEventListener('input', () => { $(lbl).textContent = fmt($(id).value); });
      $(id).addEventListener('change', bdRun);
    });
    $('bdRun').addEventListener('click', bdRun);
    $('bdReseed').addEventListener('click', () => {
      bdState.seed = (bdState.seed + 7919) % 999999;
      bdRun();
      toast('Re-seeded bandit simulation.', 'ok');
    });
  }

  /* ==========================================================================
     LAB 4: MC vs TD(0) vs n-STEP TD
     ========================================================================== */
  const tdState = { seed: 2025 };

  function tdRun() {
    const nStep = parseInt($('tdNStep').value, 10);
    const res = RL.runTDvsMC({
      numStates: parseInt($('tdStates').value, 10),
      alpha: parseFloat($('tdAlpha').value),
      gamma: parseFloat($('tdGamma').value),
      nStep,
      episodes: parseInt($('tdEps').value, 10),
      runs: parseInt($('tdRuns').value, 10),
      seed: tdState.seed
    });

    const fMC = res.rmsMC[res.episodes - 1];
    const fTD = res.rmsTD[res.episodes - 1];
    const fN = res.rmsN[res.episodes - 1];
    $('tdRmsMC').textContent = fMC.toFixed(4);
    $('tdRmsTD').textContent = fTD.toFixed(4);
    $('tdRmsN').textContent = fN.toFixed(4);
    $('tdRmsNSub').textContent = `n = ${nStep} backup`;
    const best = [['MC', fMC], ['TD(0)', fTD], [`${nStep}-Step TD`, fN]].sort((a, b) => a[1] - b[1])[0];
    $('tdWinner').textContent = best[0];

    $('tdRmsSvg').innerHTML = buildLineChartSvg({
      width: 760, height: 270, yMin: 0,
      xLabel: 'Episode', fmtY: (v) => v.toFixed(2),
      series: [
        { values: res.rmsMC, color: '#fb7185', width: 2.2 },
        { values: res.rmsTD, color: '#38bdf8', width: 2.2 },
        { values: res.rmsN, color: '#34d399', width: 2.2 }
      ]
    });

    // Value comparison bar/line SVG
    const W = 420, H = 220, padL = 40, padR = 16, padT = 18, padB = 30;
    const pw = W - padL - padR, ph = H - padT - padB;
    const N = res.numStates;
    const sx = (i) => padL + ((i + 0.5) / N) * pw;
    const sy = (v) => padT + (1 - Math.max(0, Math.min(1, v))) * ph;
    let vo = '';
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      const y = sy(t);
      vo += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1e293b"/>`;
      vo += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${t.toFixed(2)}</text>`;
    });
    const poly = (arr, col, dash) => {
      const pts = arr.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
      return `<polyline fill="none" stroke="${col}" stroke-width="2"${dash ? ` stroke-dasharray="${dash}"` : ''} points="${pts}"/>` +
        arr.map((v, i) => `<circle cx="${sx(i).toFixed(1)}" cy="${sy(v).toFixed(1)}" r="3.2" fill="${col}"/>`).join('');
    };
    vo += poly(res.Vtrue, '#e2e8f0', '4 3');
    vo += poly(res.vMC, '#fb7185');
    vo += poly(res.vTD, '#38bdf8');
    vo += poly(res.vN, '#34d399');
    res.stateNames.forEach((nm, i) => {
      vo += `<text x="${sx(i)}" y="${H - 10}" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="11" font-weight="700">${nm}</text>`;
    });
    $('tdValSvg').innerHTML = vo;

    $('tdValTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>State</th><th class="num">True V*</th><th class="num">MC</th><th class="num">TD(0)</th><th class="num">${nStep}-Step</th></tr></thead>
      <tbody>${res.stateNames.map((nm, i) => `<tr>
        <td style="font-weight:700">${nm}</td>
        <td class="num">${res.Vtrue[i].toFixed(3)}</td>
        <td class="num" style="color:#fb7185">${res.vMC[i].toFixed(3)}</td>
        <td class="num" style="color:#38bdf8">${res.vTD[i].toFixed(3)}</td>
        <td class="num" style="color:#34d399">${res.vN[i].toFixed(3)}</td>
      </tr>`).join('')}</tbody>
    </table>`;

    const sLbl = (idx) => idx < 0 ? 'Term(0)' : (idx >= res.numStates ? 'Term(+1)' : res.stateNames[idx]);
    $('tdTraceWrap').innerHTML = `<table class="mono-table">
      <thead><tr><th>t</th><th>Transition</th><th class="num">r</th><th class="num">V(Sₜ)</th><th class="num">MC Gₜ</th><th class="num">TD(0) target</th><th class="num">${nStep}-step target</th><th class="num">TD Error δₜ</th></tr></thead>
      <tbody>${res.sampleTrace.slice(0, 18).map(tr => `<tr>
        <td>${tr.t}</td>
        <td>${sLbl(tr.state)} → ${sLbl(tr.nextState)}</td>
        <td class="num">${tr.reward}</td>
        <td class="num">${tr.vBefore.toFixed(3)}</td>
        <td class="num" style="color:#fb7185">${tr.mcTarget.toFixed(3)}</td>
        <td class="num" style="color:#38bdf8">${tr.tdTarget.toFixed(3)}</td>
        <td class="num" style="color:#34d399">${tr.nTarget.toFixed(3)}</td>
        <td class="num" style="color:${tr.tdError >= 0 ? '#34d399' : '#fb7185'}">${tr.tdError >= 0 ? '+' : ''}${tr.tdError.toFixed(3)}</td>
      </tr>`).join('')}</tbody>
    </table>`;
  }

  function tdBind() {
    const sliders = [
      ['tdStates', 'tdStatesVal', v => v],
      ['tdAlpha', 'tdAlphaVal', v => Number(v).toFixed(2)],
      ['tdGamma', 'tdGammaVal', v => Number(v).toFixed(2)],
      ['tdNStep', 'tdNStepVal', v => v],
      ['tdEps', 'tdEpsVal', v => v],
      ['tdRuns', 'tdRunsVal', v => v]
    ];
    sliders.forEach(([id, lbl, fmt]) => {
      $(id).addEventListener('input', () => { $(lbl).textContent = fmt($(id).value); });
      $(id).addEventListener('change', tdRun);
    });
    $('tdRun').addEventListener('click', tdRun);
    $('tdReseed').addEventListener('click', () => {
      tdState.seed = (tdState.seed + 4999) % 999999;
      tdRun();
      toast('Re-seeded Random Walk simulation.', 'ok');
    });
  }

  /* ==========================================================================
     LAB 5: MINIMAX & ALPHA-BETA PRUNING
     ========================================================================== */
  const mmState = {
    preset: 'classic3',
    depth: 3,
    branching: 2,
    leaves: RL.TREE_PRESETS.classic3.leaves.slice(),
    traceMM: null,
    traceAB: null,
    stepIdx: 0,
    timer: null
  };

  function mmRebuild(goEnd) {
    mmState.traceMM = RL.runMinimaxTrace(mmState.leaves, mmState.depth, mmState.branching);
    mmState.traceAB = RL.runAlphaBetaTrace(mmState.leaves, mmState.depth, mmState.branching);
    const active = $('mmMode').value === 'alphabeta' ? mmState.traceAB : mmState.traceMM;
    mmState.stepIdx = goEnd ? active.events.length - 1 : Math.min(mmState.stepIdx, active.events.length - 1);
    mmRender();
  }

  function mmRenderLeafInputs() {
    const wrap = $('mmLeafInputs');
    wrap.innerHTML = '';
    mmState.leaves.forEach((val, idx) => {
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.value = val;
      inp.ariaLabel = `Leaf ${idx + 1}`;
      inp.addEventListener('change', () => {
        mmState.leaves[idx] = parseInt(inp.value, 10) || 0;
        mmRebuild(true);
      });
      wrap.appendChild(inp);
    });
  }

  function layoutGameTree(root, width, height) {
    const coords = {};
    const leaves = [];
    let maxD = 0;
    function collect(node) {
      if (node.depth > maxD) maxD = node.depth;
      if (node.isLeaf) leaves.push(node);
      else node.children.forEach(collect);
    }
    collect(root);
    const padX = 36, padY = 42;
    const stepX = (width - padX * 2) / Math.max(1, leaves.length - 1);
    const stepY = (height - padY * 2) / Math.max(1, maxD);
    leaves.forEach((lf, i) => {
      coords[lf.id] = { x: padX + i * stepX, y: padY + lf.depth * stepY };
    });
    function assignInternal(node) {
      if (node.isLeaf) return;
      node.children.forEach(assignInternal);
      const avgX = node.children.reduce((s, ch) => s + coords[ch.id].x, 0) / node.children.length;
      coords[node.id] = { x: avgX, y: padY + node.depth * stepY };
    }
    assignInternal(root);
    return coords;
  }

  function mmRender() {
    const isAB = $('mmMode').value === 'alphabeta';
    const tr = isAB ? mmState.traceAB : mmState.traceMM;
    const mm = mmState.traceMM, ab = mmState.traceAB;
    const pctSaved = mm.evaluated > 0 ? ((mm.evaluated - ab.evaluated) / mm.evaluated) * 100 : 0;

    $('mmRootVal').textContent = String(ab.rootValue);
    $('mmMatchSub').textContent = ab.rootValue === mm.rootValue ? 'Exact match w/ Minimax ✓' : 'Mismatch!';
    $('mmNodesMM').textContent = String(mm.evaluated);
    $('mmNodesAB').textContent = String(ab.evaluated);
    $('mmSavedSub').textContent = `${pctSaved.toFixed(1)}% fewer visits`;
    $('mmCutoffs').textContent = String(ab.cutoffs);
    $('mmStepSub').textContent = `Step ${mmState.stepIdx + 1} / ${tr.events.length}`;

    // Reconstruct state at stepIdx
    const visited = new Set();
    const values = {};
    const bounds = {};
    const pruned = new Set();
    let activeId = null;
    for (let i = 0; i <= mmState.stepIdx && i < tr.events.length; i++) {
      const ev = tr.events[i];
      visited.add(ev.nodeId);
      activeId = ev.nodeId;
      if (ev.value !== undefined && (ev.type === 'value' || ev.type === 'done' || ev.type === 'update')) {
        values[ev.nodeId] = ev.value;
      }
      if (ev.alpha !== undefined) bounds[ev.nodeId] = { alpha: ev.alpha, beta: ev.beta };
      if (ev.type === 'prune') {
        const markAll = (node) => {
          pruned.add(node.id);
          node.children.forEach(markAll);
        };
        const findNode = (n, id) => {
          if (n.id === id) return n;
          for (const ch of n.children) { const f = findNode(ch, id); if (f) return f; }
          return null;
        };
        ev.prunedChildren.forEach(pid => {
          const pn = findNode(tr.root, pid);
          if (pn) markAll(pn);
        });
      }
    }
    const atEnd = mmState.stepIdx >= tr.events.length - 1;
    const pvSet = atEnd ? new Set(tr.pv) : new Set();

    const coords = layoutGameTree(tr.root, 960, 360);
    let edges = '', nodes = '';

    function walk(node) {
      const p = coords[node.id];
      node.children.forEach(ch => {
        const c = coords[ch.id];
        const isPruned = pruned.has(ch.id);
        const isPV = pvSet.has(node.id) && pvSet.has(ch.id);
        const col = isPruned ? '#fb7185' : (isPV ? '#34d399' : '#334155');
        const sw = isPV ? 3.2 : (isPruned ? 1.8 : 1.5);
        edges += `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${c.y.toFixed(1)}" stroke="${col}" stroke-width="${sw}"${isPruned ? ' stroke-dasharray="5 4"' : ''}/>`;
        if (isPruned && !pruned.has(node.id)) {
          const mx = (p.x + c.x) / 2, my = (p.y + c.y) / 2;
          edges += `<text x="${mx.toFixed(1)}" y="${(my + 4).toFixed(1)}" text-anchor="middle" fill="#fb7185" font-family="var(--font-mono)" font-size="13" font-weight="800">✕</text>`;
        }
        walk(ch);
      });

      const isActive = node.id === activeId;
      const isPruned = pruned.has(node.id);
      const isPV = pvSet.has(node.id);
      const hasVal = values[node.id] !== undefined;
      const r = node.isLeaf ? 16 : 20;
      const fill = isPruned ? '#2c0d18' : (isActive ? '#0c2c44' : (isPV ? '#063d2d' : '#111827'));
      const stroke = isPruned ? '#fb7185' : (isActive ? '#38bdf8' : (isPV ? '#34d399' : (visited.has(node.id) ? '#64748b' : '#2d3d57')));

      if (node.isLeaf) {
        nodes += `<rect x="${p.x - r}" y="${p.y - 13}" width="${r * 2}" height="26" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${isActive || isPV ? 2.4 : 1.4}"/>`;
        nodes += `<text x="${p.x}" y="${p.y + 4}" text-anchor="middle" fill="${isPruned ? '#fda4af' : '#f8fafc'}" font-family="var(--font-mono)" font-size="11.5" font-weight="700">${node.value}</text>`;
      } else {
        const tri = node.isMax
          ? `${p.x},${p.y - r} ${p.x + r},${p.y + r * 0.72} ${p.x - r},${p.y + r * 0.72}`
          : `${p.x},${p.y + r} ${p.x + r},${p.y - r * 0.72} ${p.x - r},${p.y - r * 0.72}`;
        nodes += `<polygon points="${tri}" fill="${fill}" stroke="${stroke}" stroke-width="${isActive || isPV ? 2.4 : 1.5}"/>`;
        const lbl = hasVal ? String(values[node.id]) : (node.isMax ? 'M' : 'm');
        nodes += `<text x="${p.x}" y="${p.y + (node.isMax ? 6 : 2)}" text-anchor="middle" fill="#f8fafc" font-family="var(--font-mono)" font-size="11" font-weight="800">${lbl}</text>`;
        if (isAB && bounds[node.id] && !isPruned && mmState.depth <= 3) {
          const b = bounds[node.id];
          nodes += `<text x="${p.x}" y="${p.y - (node.isMax ? 24 : 21)}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="8.8">[${RL.fmtInf(b.alpha)},${RL.fmtInf(b.beta)}]</text>`;
        }
      }
    }
    walk(tr.root);
    $('mmTreeSvg').innerHTML = edges + nodes;

    const curEv = tr.events[mmState.stepIdx];
    $('mmEventNote').textContent = curEv ? curEv.note : 'Ready';

    const logEl = $('mmEventLog');
    const start = Math.max(0, mmState.stepIdx - 12);
    const end = Math.min(tr.events.length, mmState.stepIdx + 6);
    logEl.innerHTML = tr.events.slice(start, end).map((ev, offset) => {
      const idx = start + offset;
      const cls = idx === mmState.stepIdx ? ' active' : (ev.type === 'prune' ? ' prune' : '');
      return `<div class="event-line${cls}">[${idx + 1}] ${esc(ev.note)}</div>`;
    }).join('');
  }

  function mmBind() {
    $('mmPreset').addEventListener('change', (e) => {
      const p = RL.TREE_PRESETS[e.target.value];
      if (!p) return;
      mmState.preset = e.target.value;
      mmState.depth = p.depth;
      mmState.branching = p.branching;
      mmState.leaves = p.leaves.slice();
      mmRenderLeafInputs();
      mmRebuild(true);
    });
    $('mmMode').addEventListener('change', () => mmRebuild(true));
    $('mmPrev').addEventListener('click', () => {
      if (mmState.stepIdx > 0) { mmState.stepIdx--; mmRender(); }
    });
    $('mmNext').addEventListener('click', () => {
      const tr = $('mmMode').value === 'alphabeta' ? mmState.traceAB : mmState.traceMM;
      if (mmState.stepIdx < tr.events.length - 1) { mmState.stepIdx++; mmRender(); }
    });
    $('mmEnd').addEventListener('click', () => {
      stopAllTimers();
      const tr = $('mmMode').value === 'alphabeta' ? mmState.traceAB : mmState.traceMM;
      mmState.stepIdx = tr.events.length - 1;
      mmRender();
    });
    $('mmPlay').addEventListener('click', () => {
      if (mmState.timer) { stopAllTimers(); return; }
      const tr = $('mmMode').value === 'alphabeta' ? mmState.traceAB : mmState.traceMM;
      if (mmState.stepIdx >= tr.events.length - 1) mmState.stepIdx = 0;
      $('mmPlay').innerHTML = '&#9632; Pause';
      mmState.timer = setInterval(() => {
        const curTr = $('mmMode').value === 'alphabeta' ? mmState.traceAB : mmState.traceMM;
        if (mmState.stepIdx < curTr.events.length - 1) {
          mmState.stepIdx++;
          mmRender();
        } else {
          stopAllTimers();
        }
      }, 360);
    });
  }

  /* ==========================================================================
     LAB 6: PLAYABLE TIC-TAC-TOE AI
     ========================================================================== */
  const tttState = {
    board: Array(9).fill(null),
    history: [],
    human: 'X',
    scores: { H: 0, D: 0, A: 0 },
    lastNodesAB: null,
    lastNodesMM: null,
    lastAiMove: null
  };

  function tttCurrentTurn() {
    const xCount = tttState.board.filter(v => v === 'X').length;
    const oCount = tttState.board.filter(v => v === 'O').length;
    return xCount === oCount ? 'X' : 'O';
  }

  function tttNewGame() {
    tttState.board = Array(9).fill(null);
    tttState.history = [];
    tttState.human = $('tttHumanSide').value;
    tttState.lastNodesAB = null;
    tttState.lastNodesMM = null;
    tttState.lastAiMove = null;
    if (tttState.human === 'O') {
      tttAiTurn();
    }
    tttRender();
  }

  function tttAiTurn() {
    const res = RL.checkTTTWinner(tttState.board);
    if (res.winner) return;
    const ai = tttState.human === 'X' ? 'O' : 'X';
    const mode = $('tttAiMode').value;
    const evAB = RL.evaluateTTTMoves(tttState.board, ai, 'alphabeta');
    const evMM = RL.evaluateTTTMoves(tttState.board, ai, 'minimax');
    tttState.lastNodesAB = evAB.nodes;
    tttState.lastNodesMM = evMM.nodes;
    const pick = RL.pickTTTMove(tttState.board, ai, mode);
    if (pick.move >= 0) {
      tttState.history.push(tttState.board.slice());
      tttState.board[pick.move] = ai;
      tttState.lastAiMove = pick.move;
      tttCheckScore();
    }
  }

  function tttCheckScore() {
    const res = RL.checkTTTWinner(tttState.board);
    if (!res.winner) return;
    if (res.winner === 'D') tttState.scores.D++;
    else if (res.winner === tttState.human) tttState.scores.H++;
    else tttState.scores.A++;
  }

  function tttRender() {
    const res = RL.checkTTTWinner(tttState.board);
    const turn = tttCurrentTurn();
    const ai = tttState.human === 'X' ? 'O' : 'X';
    const showOv = $('tttShowOverlay').checked;
    const over = Boolean(res.winner);

    const statusTag = $('tttStatusTag');
    if (res.winner === 'D') { statusTag.textContent = 'Draw!'; statusTag.className = 'tag warn'; }
    else if (res.winner === tttState.human) { statusTag.textContent = 'You Win!'; statusTag.className = 'tag ok'; }
    else if (res.winner === ai) { statusTag.textContent = 'AI Wins'; statusTag.className = 'tag err'; }
    else if (turn === tttState.human) { statusTag.textContent = `Your turn (${turn})`; statusTag.className = 'tag ok'; }
    else { statusTag.textContent = `AI thinking (${turn})...`; statusTag.className = 'tag'; }

    let evalMap = {};
    let bestIdx = -1;
    let evalList = [];
    if (!over) {
      const ev = RL.evaluateTTTMoves(tttState.board, turn, 'alphabeta');
      evalList = ev.moves;
      bestIdx = ev.bestMove;
      ev.moves.forEach(m => { evalMap[m.idx] = m; });
    }
    const perspectiveSign = tttState.human === 'X' ? 1 : -1;

    const boardEl = $('tttBoard');
    boardEl.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      const val = tttState.board[i];
      cell.className = 'ttt-cell';
      if (val) cell.classList.add('filled', val.toLowerCase());
      if (res.line && res.line.includes(i)) cell.classList.add('win');
      if (over || turn !== tttState.human) cell.classList.add('locked');
      if (!over && showOv && i === bestIdx && !val) cell.classList.add('best-hint');

      let html = `<span class="ttt-idx">${i}</span>${val ? val : ''}`;
      if (!val && !over && showOv && evalMap[i]) {
        const m = evalMap[i];
        const humanScore = m.score * perspectiveSign;
        const scCls = humanScore > 0 ? 'ttt-score-pos' : (humanScore < 0 ? 'ttt-score-neg' : 'ttt-score-zero');
        const scTxt = humanScore > 0 ? '+1' : (humanScore < 0 ? '−1' : '0');
        html += `<div class="ttt-overlay"><span class="${scCls}">${scTxt}</span><span style="color:#64748b">d=${m.dist}</span></div>`;
      }
      cell.innerHTML = html;
      cell.addEventListener('click', () => {
        if (over || val || turn !== tttState.human) return;
        tttState.history.push(tttState.board.slice());
        tttState.board[i] = tttState.human;
        tttCheckScore();
        if (!RL.checkTTTWinner(tttState.board).winner) tttAiTurn();
        tttRender();
      });
      boardEl.appendChild(cell);
    }

    $('tttScoreH').textContent = String(tttState.scores.H);
    $('tttScoreD').textContent = String(tttState.scores.D);
    $('tttScoreA').textContent = String(tttState.scores.A);

    const savedPct = tttState.lastNodesMM ? ((tttState.lastNodesMM - tttState.lastNodesAB) / tttState.lastNodesMM * 100).toFixed(1) : '—';
    $('tttTelemetry').innerHTML = `
      <div><span>AI Mode</span><code>${esc($('tttAiMode').selectedOptions[0].textContent)}</code></div>
      <div><span>AI Last Move</span><code>${tttState.lastAiMove !== null ? 'Cell ' + tttState.lastAiMove : '—'}</code></div>
      <div><span>Plain Minimax Nodes</span><code>${tttState.lastNodesMM !== null ? tttState.lastNodesMM.toLocaleString() : '—'}</code></div>
      <div><span>Alpha–Beta Nodes</span><code>${tttState.lastNodesAB !== null ? tttState.lastNodesAB.toLocaleString() + ` (${savedPct}% saved)` : '—'}</code></div>
    `;

    $('tttMoveTable').innerHTML = evalList.length
      ? `<table class="mono-table">
          <thead><tr><th>Cell</th><th class="num">X-Score</th><th class="num">You-Score</th><th class="num">Ply d</th></tr></thead>
          <tbody>${evalList.slice(0, 6).map(m => {
            const hs = m.score * perspectiveSign;
            return `<tr${m.idx === bestIdx ? ' style="background:rgba(52,211,153,0.1)"' : ''}>
              <td>Cell ${m.idx}${m.idx === bestIdx ? ' ★' : ''}</td>
              <td class="num">${m.score > 0 ? '+1' : m.score}</td>
              <td class="num" style="color:${hs > 0 ? '#34d399' : (hs < 0 ? '#fb7185' : '#fbbf24')}">${hs > 0 ? '+1' : hs}</td>
              <td class="num">${m.dist}</td>
            </tr>`;
          }).join('')}</tbody>
        </table>`
      : '<p class="small muted">Game finished — start a new game to inspect legal moves.</p>';
  }

  function tttBind() {
    $('tttNew').addEventListener('click', tttNewGame);
    $('tttHumanSide').addEventListener('change', tttNewGame);
    $('tttShowOverlay').addEventListener('change', tttRender);
    $('tttAiMode').addEventListener('change', tttRender);
    $('tttUndo').addEventListener('click', () => {
      if (tttState.history.length >= 2) {
        tttState.history.pop();
        tttState.board = tttState.history.pop();
      } else if (tttState.history.length === 1) {
        tttState.board = tttState.history.pop();
      }
      tttRender();
    });
    $('tttResetScore').addEventListener('click', () => {
      tttState.scores = { H: 0, D: 0, A: 0 };
      tttRender();
    });
  }

  /* ==========================================================================
     LAB 7: MCTS EXPLORER
     ========================================================================== */
  const mctsState = { tree: null, seed: 777, timer: null };

  function mctsInit() {
    const preset = $('mctsPreset').value;
    const c = parseFloat($('mctsC').value);
    mctsState.tree = RL.createMCTSTree(preset, c, mctsState.seed);
    RL.mctsRunMany(mctsState.tree, 4);
    mctsRender();
  }

  function mctsRender() {
    const tree = mctsState.tree;
    const showTrue = $('mctsShowTrue').checked;
    const trace = tree.lastTrace;
    const selSet = new Set(trace ? trace.selectedPath : []);
    const bpSet = new Set(trace ? trace.backpropIds : []);

    $('mctsIterKpi').textContent = String(tree.iterations);
    $('mctsNodesKpi').textContent = `${tree.nodes.length} / 15`;
    $('mctsWinRateKpi').textContent = tree.root.N > 0 ? ((tree.root.W / tree.root.N) * 100).toFixed(1) + '%' : '—';
    if (trace) {
      $('mctsLastRollKpi').textContent = trace.reward === 1 ? 'WIN (+1)' : 'LOSS (0)';
      $('mctsLastRollKpi').className = 'kpi-value ' + (trace.reward === 1 ? 'ok' : 'err');
      $('mctsLastRollSub').textContent = `Leaf #${trace.rolloutLeafIdx} (p=${trace.rolloutProb.toFixed(2)})`;
    } else {
      $('mctsLastRollKpi').textContent = '—';
      $('mctsLastRollSub').textContent = 'Click +1 Iter';
    }

    // Position nodes deterministically by depth and [lo, hi] midpoint
    const W = 780, H = 350, padX = 46, padY = 44;
    const stepY = (H - padY * 2) / 3;
    const pos = {};
    tree.nodes.forEach(n => {
      const mid = (n.lo + n.hi) / 2;
      const frac = mid / 7;
      pos[n.id] = { x: padX + frac * (W - padX * 2), y: padY + n.depth * stepY };
    });

    let edges = '', nodes = '';
    tree.nodes.forEach(n => {
      const p = pos[n.id];
      n.children.forEach(ch => {
        const c = pos[ch.id];
        const onPath = selSet.has(n.id) && selSet.has(ch.id);
        const col = onPath ? '#38bdf8' : '#334155';
        edges += `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${c.y.toFixed(1)}" stroke="${col}" stroke-width="${onPath ? 3 : 1.5}"/>`;
      });
    });

    tree.nodes.forEach(n => {
      const p = pos[n.id];
      const isExp = trace && trace.expandedId === n.id;
      const isRoll = trace && trace.rolloutNodeId === n.id;
      const inSel = selSet.has(n.id);
      const inBp = bpSet.has(n.id);
      const rate = n.N > 0 ? n.W / n.N : 0;
      const fill = isExp ? '#064e3b' : (isRoll ? '#422006' : (inSel ? '#0c2c44' : '#111827'));
      const stroke = isExp ? '#34d399' : (isRoll ? '#fbbf24' : (inSel ? '#38bdf8' : (inBp ? '#818cf8' : '#334155')));
      const bw = 62, bh = 38;
      nodes += `<rect x="${(p.x - bw / 2).toFixed(1)}" y="${(p.y - bh / 2).toFixed(1)}" width="${bw}" height="${bh}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${inSel || isExp || isRoll ? 2.2 : 1.3}"/>`;
      nodes += `<text x="${p.x.toFixed(1)}" y="${(p.y - 4).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-family="var(--font-mono)" font-size="10.5" font-weight="700">${n.label} · ${n.W}/${n.N}</text>`;
      nodes += `<text x="${p.x.toFixed(1)}" y="${(p.y + 11).toFixed(1)}" text-anchor="middle" fill="${rate >= 0.5 ? '#6ee7b7' : '#fda4af'}" font-family="var(--font-mono)" font-size="9.5">${n.N > 0 ? (rate * 100).toFixed(0) + '%' : '—'}${showTrue ? ` (${(n.trueProb * 100).toFixed(0)}%)` : ''}</text>`;
    });
    $('mctsTreeSvg').innerHTML = edges + nodes;

    const panel = $('mctsTracePanel');
    if (!trace) {
      panel.innerHTML = '<p class="muted small">Click <strong>+1 Iter</strong> to trace all 4 MCTS phases.</p>';
      return;
    }
    const ucbHtml = trace.ucbSteps.map(st => {
      const rows = st.details.map(d => {
        const chosen = d.id === st.chosenId;
        const uStr = d.ucb === Infinity ? '+∞' : d.ucb.toFixed(3);
        const eStr = d.explore === Infinity ? '+∞' : d.explore.toFixed(3);
        return `<tr${chosen ? ' style="background:rgba(56,189,248,0.12)"' : ''}>
          <td>${d.label}${chosen ? ' ✓' : ''}</td>
          <td class="num">${d.W}/${d.N}</td>
          <td class="num">${d.exploit.toFixed(2)}</td>
          <td class="num">${eStr}</td>
          <td class="num" style="font-weight:700;color:${chosen ? '#38bdf8' : '#e2e8f0'}">${uStr}</td>
        </tr>`;
      }).join('');
      return `<div class="mb-8"><div class="small muted mb-8" style="margin-bottom:4px;">At <strong>${st.parentLabel}</strong> (Nₚ = ${st.parentN}):</div>
        <table class="mono-table"><thead><tr><th>Child</th><th class="num">W/N</th><th class="num">Exploit</th><th class="num">Explore</th><th class="num">UCB1</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }).join('');

    const expNode = trace.expandedId !== null ? tree.nodes.find(n => n.id === trace.expandedId) : null;
    panel.innerHTML = `
      <div class="timeline">
        <div class="tl-item"><div class="tl-title">1. Selection (UCB1)</div><div class="tl-desc">Followed ${trace.selectedPath.map(id => tree.nodes.find(n => n.id === id).label).join(' → ')}</div></div>
        <div class="tl-item ok"><div class="tl-title">2. Expansion</div><div class="tl-desc">${expNode ? `Added child node <strong>${expNode.label}</strong>` : 'Reached leaf (no expansion needed)'}</div></div>
        <div class="tl-item warn"><div class="tl-title">3. Simulation (Rollout)</div><div class="tl-desc">Sampled Leaf #${trace.rolloutLeafIdx} → reward <strong>${trace.reward}</strong></div></div>
        <div class="tl-item"><div class="tl-title">4. Backpropagation</div><div class="tl-desc">Updated N += 1, W += ${trace.reward} for ${trace.backpropIds.length} ancestor(s)</div></div>
      </div>
      ${ucbHtml ? `<div class="mt-12">${ucbHtml}</div>` : ''}
    `;
  }

  function mctsBind() {
    $('mctsPreset').addEventListener('change', () => { stopAllTimers(); mctsInit(); });
    $('mctsC').addEventListener('input', () => {
      const c = parseFloat($('mctsC').value);
      $('mctsCVal').textContent = c.toFixed(2);
      mctsState.tree.c = c;
    });
    $('mctsShowTrue').addEventListener('change', mctsRender);
    $('mctsStep1').addEventListener('click', () => { RL.mctsStep(mctsState.tree); mctsRender(); });
    $('mctsStep10').addEventListener('click', () => { RL.mctsRunMany(mctsState.tree, 10); mctsRender(); });
    $('mctsStep50').addEventListener('click', () => { RL.mctsRunMany(mctsState.tree, 50); mctsRender(); });
    $('mctsAuto').addEventListener('click', () => {
      if (mctsState.timer) { stopAllTimers(); return; }
      $('mctsAuto').innerHTML = '&#9632; Stop';
      mctsState.timer = setInterval(() => { RL.mctsStep(mctsState.tree); mctsRender(); }, 280);
    });
    $('mctsReset').addEventListener('click', () => { stopAllTimers(); mctsInit(); });
  }

  /* ==========================================================================
     LAB 8: POLICY GRADIENT, PPO CLIP & RLHF/DPO
     ========================================================================== */
  const pgState = {
    names: ['Left', 'Right', 'Jump', 'Wait'],
    colors: ['#38bdf8', '#34d399', '#fbbf24', '#c084fc'],
    logits: [0.4, 0.2, -0.3, 0.1],
    advantages: [0.3, 1.4, -0.8, -0.2]
  };

  function pgRenderActions() {
    const wrap = $('pgActions');
    wrap.innerHTML = '';
    pgState.names.forEach((nm, i) => {
      const row = document.createElement('div');
      row.className = 'pg-action-row';
      row.innerHTML = `
        <span class="act-lbl" style="color:${pgState.colors[i]}">${nm}</span>
        <div class="slider-field" style="min-width:95px"><label><span>Logit z</span><strong id="pgZVal${i}">${pgState.logits[i].toFixed(2)}</strong></label><input type="range" min="-3" max="3" step="0.1" value="${pgState.logits[i]}" id="pgZ${i}"/></div>
        <div class="slider-field" style="min-width:95px"><label><span>Adv A</span><strong id="pgAVal${i}">${pgState.advantages[i].toFixed(2)}</strong></label><input type="range" min="-2" max="2" step="0.1" value="${pgState.advantages[i]}" id="pgA${i}"/></div>
        <span id="pgP${i}" style="text-align:right;font-weight:700">0%</span>
        <span id="pgG${i}" style="text-align:right">∇+0.00</span>
      `;
      row.querySelector('#pgZ' + i).addEventListener('input', (e) => {
        pgState.logits[i] = parseFloat(e.target.value);
        pgRender();
      });
      row.querySelector('#pgA' + i).addEventListener('input', (e) => {
        pgState.advantages[i] = parseFloat(e.target.value);
        pgRender();
      });
      wrap.appendChild(row);
    });
  }

  function pgStep(steps) {
    const temp = parseFloat($('pgTemp').value);
    const beta = parseFloat($('pgBeta').value);
    const lr = parseFloat($('pgLr').value);
    for (let k = 0; k < steps; k++) {
      const st = RL.policyGradientStats(pgState.logits, pgState.advantages, temp, beta);
      for (let i = 0; i < pgState.logits.length; i++) {
        pgState.logits[i] = Math.max(-5, Math.min(5, pgState.logits[i] + lr * st.gradTotal[i]));
      }
    }
    pgState.logits.forEach((z, i) => {
      const inp = $('pgZ' + i);
      if (inp) inp.value = Math.max(-3, Math.min(3, z));
    });
    pgRender();
  }

  function pgRender() {
    const temp = parseFloat($('pgTemp').value);
    const beta = parseFloat($('pgBeta').value);
    const st = RL.policyGradientStats(pgState.logits, pgState.advantages, temp, beta);

    $('pgEntTag').textContent = `H(π) = ${st.entropy.toFixed(3)} / ${st.maxEntropy.toFixed(3)}`;
    $('pgExpAdvTag').textContent = `E[A] = ${st.expectedAdv >= 0 ? '+' : ''}${st.expectedAdv.toFixed(3)}`;

    pgState.names.forEach((_, i) => {
      const zv = $('pgZVal' + i), av = $('pgAVal' + i), pEl = $('pgP' + i), gEl = $('pgG' + i);
      if (zv) zv.textContent = pgState.logits[i].toFixed(2);
      if (av) av.textContent = pgState.advantages[i].toFixed(2);
      if (pEl) pEl.textContent = (st.probs[i] * 100).toFixed(1) + '%';
      if (gEl) {
        const g = st.gradTotal[i];
        gEl.textContent = `∇${g >= 0 ? '+' : ''}${g.toFixed(3)}`;
        gEl.style.color = g >= 0 ? '#34d399' : '#fb7185';
      }
    });

    $('pgSummary').innerHTML = `
      <div><span>Expected Advantage E[A]</span><code>${st.expectedAdv >= 0 ? '+' : ''}${st.expectedAdv.toFixed(4)}</code></div>
      <div><span>Shannon Entropy H(π)</span><code>${st.entropy.toFixed(4)} nats (${((st.entropy / st.maxEntropy) * 100).toFixed(1)}% of max)</code></div>
      <div><span>Combined Objective J</span><code>${(st.expectedAdv + beta * st.entropy).toFixed(4)}</code></div>
    `;

    // Policy bar SVG
    const W = 420, H = 260, padL = 44, padR = 20, padT = 20, padB = 38;
    const pw = W - padL - padR, ph = H - padT - padB;
    const bw = pw / pgState.names.length * 0.62;
    let out = '';
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      const y = padT + (1 - t) * ph;
      out += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1e293b"/>`;
      out += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${Math.round(t * 100)}%</text>`;
    });
    st.probs.forEach((p, i) => {
      const cx = padL + ((i + 0.5) / pgState.names.length) * pw;
      const bh = p * ph;
      const y = padT + ph - bh;
      out += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${pgState.colors[i]}" opacity="0.86"/>`;
      out += `<text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-family="var(--font-mono)" font-size="11" font-weight="700">${(p * 100).toFixed(1)}%</text>`;
      out += `<text x="${cx.toFixed(1)}" y="${H - 14}" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="11">${pgState.names[i]}</text>`;
    });
    $('pgProbSvg').innerHTML = out;

    ppoRender();
  }

  function ppoRender() {
    const eps = parseFloat($('ppoEps').value);
    const adv = parseFloat($('ppoAdv').value);
    const ratio = parseFloat($('ppoRatio').value);
    const res = RL.ppoClipObjective(ratio, adv, eps);

    $('ppoEpsVal').textContent = eps.toFixed(2);
    $('ppoAdvVal').textContent = adv.toFixed(2);
    $('ppoRatioVal').textContent = ratio.toFixed(2);

    const status = $('ppoClipStatus');
    status.textContent = res.isClipped ? 'CLIPPED (Flat Gradient)' : 'Active (Unclipped)';
    status.className = 'tag ' + (res.isClipped ? 'err' : 'ok');

    $('ppoStats').innerHTML = `
      <div><span>Unclipped rₜ·Aₜ</span><code>${res.unclipped.toFixed(4)}</code></div>
      <div><span>Clipped Ratio</span><code>${res.clippedRatio.toFixed(3)} ∈ [${(1 - eps).toFixed(2)}, ${(1 + eps).toFixed(2)}]</code></div>
      <div><span>Clipped Term</span><code>${res.clipped.toFixed(4)}</code></div>
      <div><span>L<sup>CLIP</sup> = min(...)</span><code style="color:#38bdf8;font-weight:700">${res.objective.toFixed(4)}</code></div>
      <div><span>Policy Gradient</span><code>${res.isClipped ? '0 (trust-region stop)' : adv.toFixed(2) + ' (active)'}</code></div>
    `;

    // Plot PPO curve across r in [0.3, 1.9]
    const W = 640, H = 240, padL = 52, padR = 20, padT = 20, padB = 34;
    const pw = W - padL - padR, ph = H - padT - padB;
    const rMin = 0.3, rMax = 1.9;
    const ySpan = Math.max(0.8, Math.abs(adv) * 2.05);
    const yMin = -ySpan, yMax = ySpan;
    const sx = (r) => padL + ((r - rMin) / (rMax - rMin)) * pw;
    const sy = (v) => padT + (1 - (v - yMin) / (yMax - yMin)) * ph;

    let out = '';
    // Trust region band [1-eps, 1+eps]
    const bx1 = sx(Math.max(rMin, 1 - eps)), bx2 = sx(Math.min(rMax, 1 + eps));
    out += `<rect x="${bx1.toFixed(1)}" y="${padT}" width="${(bx2 - bx1).toFixed(1)}" height="${ph}" fill="rgba(56,189,248,0.09)" stroke="rgba(56,189,248,0.35)" stroke-dasharray="3 3"/>`;
    out += `<line x1="${padL}" y1="${sy(0).toFixed(1)}" x2="${W - padR}" y2="${sy(0).toFixed(1)}" stroke="#334155"/>`;
    out += `<line x1="${sx(1).toFixed(1)}" y1="${padT}" x2="${sx(1).toFixed(1)}" y2="${H - padB}" stroke="#475569" stroke-dasharray="2 3"/>`;
    [-1, -0.5, 0, 0.5, 1].forEach(f => {
      const val = f * ySpan;
      const y = sy(val);
      out += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${val.toFixed(1)}</text>`;
    });
    [0.4, 0.8, 1.0, 1.2, 1.6, 1.8].forEach(r => {
      out += `<text x="${sx(r).toFixed(1)}" y="${H - 12}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${r.toFixed(1)}</text>`;
    });
    out += `<text x="${padL + pw / 2}" y="${H - 1}" text-anchor="middle" fill="#64748b" font-family="var(--font-mono)" font-size="9.5">Ratio rₜ = πθ(a|s) / πold(a|s)</text>`;

    const unPts = [], clPts = [];
    for (let i = 0; i <= 80; i++) {
      const r = rMin + (i / 80) * (rMax - rMin);
      const o = RL.ppoClipObjective(r, adv, eps);
      unPts.push(`${sx(r).toFixed(1)},${sy(o.unclipped).toFixed(1)}`);
      clPts.push(`${sx(r).toFixed(1)},${sy(o.objective).toFixed(1)}`);
    }
    out += `<polyline fill="none" stroke="#64748b" stroke-width="1.6" stroke-dasharray="5 4" points="${unPts.join(' ')}"/>`;
    out += `<polyline fill="none" stroke="#34d399" stroke-width="2.8" points="${clPts.join(' ')}"/>`;
    out += `<circle cx="${sx(ratio).toFixed(1)}" cy="${sy(res.objective).toFixed(1)}" r="6" fill="${res.isClipped ? '#fb7185' : '#38bdf8'}" stroke="#f8fafc" stroke-width="2"/>`;
    $('ppoClipSvg').innerHTML = out;
  }

  function renderRlhfDiagram() {
    const svg = $('rlhfDiagramSvg');
    const box = (x, y, w, h, title, sub, col) => `
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#0d1422" stroke="${col}" stroke-width="1.6"/>
      <text x="${x + w / 2}" y="${y + 24}" text-anchor="middle" fill="#f8fafc" font-family="var(--font-ui)" font-size="12" font-weight="700">${title}</text>
      <text x="${x + w / 2}" y="${y + 42}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${sub}</text>`;
    const arr = (x1, y1, x2, y2, col) =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="2"/><polygon points="${x2},${y2} ${x2 - 8},${y2 - 5} ${x2 - 8},${y2 + 5}" fill="${col}"/>`;

    svg.innerHTML = `
      <text x="16" y="22" fill="#38bdf8" font-family="var(--font-mono)" font-size="10.5" font-weight="700">RLHF (3-STAGE PPO)</text>
      ${box(16, 32, 190, 56, 'Pretrained LLM', 'Base next-token model', '#475569')}
      ${arr(206, 60, 236, 60, '#38bdf8')}
      ${box(238, 32, 190, 56, '1. SFT (πref)', 'Human demonstrations', '#38bdf8')}
      ${arr(428, 60, 458, 60, '#818cf8')}
      ${box(460, 32, 200, 56, '2. Reward Model', 'Pairs (y⁺ ≻ y⁻)', '#c084fc')}
      ${arr(660, 60, 690, 60, '#34d399')}
      ${box(692, 32, 212, 56, '3. PPO + KL Penalty', 'max rφ − β·KL(πθ‖πref)', '#34d399')}

      <text x="16" y="109" fill="#fbbf24" font-family="var(--font-mono)" font-size="10.5" font-weight="700">DPO (DIRECT PREFERENCE OPTIMIZATION)</text>
      ${box(16, 118, 220, 48, '1. SFT Reference (πref)', 'Frozen anchor policy', '#38bdf8')}
      ${arr(236, 142, 290, 142, '#fbbf24')}
      ${box(292, 118, 310, 48, '2. Preference Pairs (x, y⁺, y⁻)', 'No separate RM or rollouts!', '#fbbf24')}
      ${arr(602, 142, 656, 142, '#34d399')}
      ${box(658, 118, 246, 48, 'Closed-Form Margin Loss', '−log σ(β·Δ log(πθ/πref))', '#34d399')}
    `;
  }

  function pgBind() {
    pgRenderActions();
    ['pgTemp', 'pgBeta', 'pgLr'].forEach(id => {
      $(id).addEventListener('input', () => {
        $(id + 'Val').textContent = parseFloat($(id).value).toFixed(2);
        pgRender();
      });
    });
    ['ppoEps', 'ppoAdv', 'ppoRatio'].forEach(id => {
      $(id).addEventListener('input', ppoRender);
    });
    $('pgStep').addEventListener('click', () => pgStep(1));
    $('pgStep10').addEventListener('click', () => pgStep(10));
    $('pgReset').addEventListener('click', () => {
      pgState.logits = [0.4, 0.2, -0.3, 0.1];
      pgState.advantages = [0.3, 1.4, -0.8, -0.2];
      pgRenderActions();
      pgRender();
    });
  }

  /* ==========================================================================
     MODALS: TUTORIAL (18), REFERENCE, COMMAND PALETTE
     ========================================================================== */
  let tutIdx = 0;
  let tutDone = new Set();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) tutDone = new Set(JSON.parse(raw));
  } catch (_) {}

  function saveTutDone() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(Array.from(tutDone))); } catch (_) {}
  }

  function renderTutorial() {
    if (!TUT.length) return;
    tutIdx = Math.max(0, Math.min(TUT.length - 1, tutIdx));
    const lesson = TUT[tutIdx];
    $('tutMeta').textContent = `${tutIdx + 1} / ${TUT.length}`;
    const pct = (tutDone.size / TUT.length) * 100;
    $('tutProgFill').style.width = pct.toFixed(1) + '%';
    $('tutProgText').textContent = `${tutDone.size} / ${TUT.length} done`;

    $('tutNavList').innerHTML = TUT.map((l, i) => `
      <button type="button" class="tut-nav-item${i === tutIdx ? ' active' : ''}" data-tut-i="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">●</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)}</span>
      </button>
    `).join('');
    $('tutNavList').querySelectorAll('[data-tut-i]').forEach(btn => {
      btn.addEventListener('click', () => { tutIdx = parseInt(btn.dataset.tutI, 10); renderTutorial(); });
    });

    const isDone = tutDone.has(lesson.id);
    $('tutContent').innerHTML = `
      <span class="tag ${lesson.level === 'Beginner' ? 'ok' : (lesson.level === 'Expert' ? 'purple' : 'indigo')}">${esc(lesson.level)}</span>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.html}
      <div class="tut-done-bar">
        <span class="small muted">${isDone ? 'Completed — saved locally.' : 'Mark complete to track your progress.'}</span>
        <button type="button" class="btn btn-sm ${isDone ? 'btn-ghost' : 'btn-run'}" id="tutToggleDone">${isDone ? 'Completed ✓ (Undo)' : 'Mark Lesson Complete'}</button>
      </div>
    `;
    $('tutContent').scrollTop = 0;
    $('tutToggleDone').addEventListener('click', () => {
      if (tutDone.has(lesson.id)) tutDone.delete(lesson.id);
      else tutDone.add(lesson.id);
      saveTutDone();
      renderTutorial();
    });
    $('tutPrev').disabled = tutIdx === 0;
    $('tutNext').disabled = tutIdx === TUT.length - 1;
  }

  function renderRef(query) {
    const q = (query || '').trim().toLowerCase();
    let total = 0;
    const html = REF.map(sec => {
      const rows = sec.rows.filter(r => !q || sec.section.toLowerCase().includes(q) || r.some(c => String(c).toLowerCase().includes(q)));
      if (!rows.length) return '';
      total += rows.length;
      return `<div>
        <div class="ref-section-title">${esc(sec.section)}</div>
        <div class="table-wrap"><table class="mono-table">
          <thead><tr>${sec.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(r => `<tr>${r.map((c, idx) => idx === 0 ? `<td style="color:#f8fafc;font-weight:700">${esc(c)}</td>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>
      </div>`;
    }).join('');
    $('refBody').innerHTML = html || '<p class="muted small">No matching reference entries.</p>';
    $('refCount').textContent = `${total} entries`;
  }

  function getPaletteItems() {
    const labs = [
      ['gridworld', 'GridWorld MDP — Value & Policy Iteration', 'Lab 1'],
      ['cliff', 'Cliff-Walking — Q-Learning vs SARSA', 'Lab 2'],
      ['bandit', 'Multi-Armed Bandits — UCB1 & Thompson', 'Lab 3'],
      ['tdmc', 'MC vs TD(0) vs n-Step Random Walk', 'Lab 4'],
      ['minimax', 'Minimax & Alpha–Beta Pruning Tree', 'Lab 5'],
      ['ttt', 'Playable Unbeatable Tic-Tac-Toe AI', 'Lab 6'],
      ['mcts', 'MCTS Explorer — UCB1 & Backprop', 'Lab 7'],
      ['pg', 'Policy Gradient, PPO Clip & RLHF/DPO', 'Lab 8']
    ].map(([id, label, cat]) => ({ label, cat, action: () => switchView(id) }));

    const lessons = TUT.map((l, i) => ({
      label: `${i + 1}. ${l.title}`,
      cat: 'Lesson · ' + l.level,
      action: () => { tutIdx = i; renderTutorial(); openModal('tutModal'); }
    }));

    const refs = [{ label: 'Open Quick Reference Cheat Sheet', cat: 'Reference', action: () => { renderRef(''); openModal('refModal'); $('refSearch').focus({ preventScroll: true }); } }];
    return [...labs, ...refs, ...lessons];
  }

  let palActive = 0;
  let palFiltered = [];
  function renderPalette(query) {
    const q = (query || '').trim().toLowerCase();
    palFiltered = getPaletteItems().filter(it => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q));
    palActive = 0;
    const list = $('palList');
    list.innerHTML = palFiltered.map((it, i) => `
      <button type="button" class="pal-item${i === 0 ? ' active' : ''}" data-pal-i="${i}">
        <span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span>
      </button>
    `).join('') || '<div class="muted small" style="padding:12px;">No matches found.</div>';
    list.querySelectorAll('[data-pal-i]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.palI, 10);
        closeAllModals();
        if (palFiltered[idx]) palFiltered[idx].action();
      });
    });
  }

  function openModal(id) {
    closeAllModals();
    const el = $(id);
    if (el) el.classList.remove('hidden');
  }

  function closeAllModals() {
    ['tutModal', 'refModal', 'palModal'].forEach(id => {
      const el = $(id);
      if (el) el.classList.add('hidden');
    });
  }

  function bindGlobal() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnTutorial').addEventListener('click', () => { renderTutorial(); openModal('tutModal'); });
    $('btnRef').addEventListener('click', () => {
      renderRef('');
      openModal('refModal');
      $('refSearch').value = '';
      $('refSearch').focus({ preventScroll: true });
    });
    $('btnPalette').addEventListener('click', () => {
      renderPalette('');
      openModal('palModal');
      $('palInput').value = '';
      $('palInput').focus({ preventScroll: true });
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeAllModals());
    });
    ['tutModal', 'refModal', 'palModal'].forEach(id => {
      $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeAllModals(); });
    });

    $('tutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
    $('tutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTutorial(); } });
    $('tutOpenLab').addEventListener('click', () => {
      const l = TUT[tutIdx];
      closeAllModals();
      if (l && l.lab) switchView(l.lab);
    });
    $('tutResetProg').addEventListener('click', () => {
      tutDone.clear();
      saveTutDone();
      renderTutorial();
      toast('Tutorial progress cleared.', 'warn');
    });
    $('refSearch').addEventListener('input', (e) => renderRef(e.target.value));
    $('palInput').addEventListener('input', (e) => renderPalette(e.target.value));
    $('palInput').addEventListener('keydown', (e) => {
      if (!palFiltered.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        palActive = (palActive + 1) % palFiltered.length;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        palActive = (palActive - 1 + palFiltered.length) % palFiltered.length;
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = palFiltered[palActive];
        closeAllModals();
        if (chosen) chosen.action();
        return;
      } else return;
      $('palList').querySelectorAll('.pal-item').forEach((el, i) => el.classList.toggle('active', i === palActive));
      const cur = $('palList').querySelector('.pal-item.active');
      if (cur) cur.scrollIntoView({ block: 'nearest' });
    });

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        renderPalette('');
        openModal('palModal');
        $('palInput').value = '';
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (e.key === 'Escape') {
        closeAllModals();
        return;
      }
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?') {
        e.preventDefault();
        renderRef('');
        openModal('refModal');
        $('refSearch').focus({ preventScroll: true });
        return;
      }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= VIEWS.length && !e.ctrlKey && !e.metaKey && !e.altKey) {
        switchView(VIEWS[num - 1]);
      }
    });
  }

  /* ---------- Boot ---------- */
  function init() {
    bindGlobal();
    gwBind();
    cwBind();
    bdBind();
    tdBind();
    mmBind();
    tttBind();
    mctsBind();
    pgBind();

    gwInit('classic5');
    cwInit();
    bdRenderArms();
    bdRun();
    tdRun();
    mmRenderLeafInputs();
    mmRebuild(true);
    tttNewGame();
    mctsInit();
    renderRlhfDiagram();
    pgRender();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
