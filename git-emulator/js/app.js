/* ============================================================================
   Git Studio — Application Controller & UI Renderers
   Zero dependencies, offline-ready (file://).
   ============================================================================ */
(function () {
  'use strict';

  const E = window.GitEngines;
  const REF = window.GitReference;
  const TUT = window.GitTutorial;

  const repo = new E.GitRepo();

  // ---------- App State ----------
  const state = {
    activeView: 'dag',
    selectedCommitSha: null,
    feedMode: 'log',
    diffMode: 'unstaged',
    editorFile: 'app.js',
    objFilter: 'all',
    selectedObjSha: null,
    conflictIdx: 0,
    conflictResolved: null,
    resetMode: 'soft',
    bisect: E.createBisectState(),
    rebaseItems: JSON.parse(JSON.stringify(E.DEFAULT_REBASE_COMMITS)),
    refTier: 'All',
    tutIndex: 0,
    tutDone: loadTutDone(),
    cmdHistory: [],
    cmdHistIdx: -1,
    palItems: [],
    palActive: 0,
    lastLostSha: null,
  };

  const VIEW_ORDER = ['dag', 'areas', 'merge', 'objects', 'undo', 'workflows', 'advanced', 'release'];

  // ---------- Helpers ----------
  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg, kind = 'ok') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function loadTutDone() {
    try {
      const raw = localStorage.getItem('gitstudio_tut_done_v1');
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  function saveTutDone() {
    try {
      localStorage.setItem('gitstudio_tut_done_v1', JSON.stringify([...state.tutDone]));
    } catch {
      // ignore storage errors on restricted file:// origins
    }
  }

  // ---------- Navigation ----------
  function switchView(view) {
    if (!VIEW_ORDER.includes(view)) return;
    state.activeView = view;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.view').forEach((el) => {
      el.classList.toggle('active', el.id === `view-${view}`);
    });
    renderActiveView();
  }

  function renderActiveView() {
    updateTopbar();
    if (state.activeView === 'dag') renderDagLab();
    else if (state.activeView === 'areas') renderAreasLab();
    else if (state.activeView === 'merge') renderMergeLab();
    else if (state.activeView === 'objects') renderObjectsLab();
    else if (state.activeView === 'undo') renderUndoLab();
    else if (state.activeView === 'workflows') renderWorkflowsLab();
    else if (state.activeView === 'advanced') renderAdvancedLab();
    else if (state.activeView === 'release') renderReleaseLab();
  }

  function updateTopbar() {
    const headTag = $('headTag');
    const isDetached = repo.HEAD.type === 'detached';
    headTag.textContent = isDetached
      ? `DETACHED @ ${E.shortSha(repo.HEAD.sha)}`
      : `HEAD → ${repo.HEAD.name}`;
    headTag.className = isDetached ? 'tag warn' : 'tag ok';
    $('termPrompt').textContent = `${repo.getHeadLabel()} $`;
  }

  // ---------- Terminal ----------
  function appendTerm(text, cls = '') {
    const out = $('termOut');
    const div = document.createElement('div');
    if (cls) div.className = cls;
    div.textContent = text;
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  }

  function runCli(line) {
    const trimmed = line.trim();
    if (!trimmed) return;
    state.cmdHistory.push(trimmed);
    state.cmdHistIdx = state.cmdHistory.length;

    const promptDiv = document.createElement('div');
    promptDiv.innerHTML = `<span class="term-prompt">${esc(repo.getHeadLabel())} $</span> <span class="term-cmd">${esc(trimmed)}</span>`;
    $('termOut').appendChild(promptDiv);

    const res = repo.exec(trimmed);
    if (res.kind === 'clear') {
      $('termOut').innerHTML = '';
    } else if (res.out) {
      const cls = res.kind === 'err' ? 'term-err' : res.kind === 'ok' ? 'term-ok' : res.kind === 'warn' ? 'term-warn' : '';
      appendTerm(res.out, cls);
    }
    $('termOut').scrollTop = $('termOut').scrollHeight;
    renderAllSynced();
  }

  function renderAllSynced() {
    updateTopbar();
    renderDagLab();
    if (state.activeView === 'areas') renderAreasLab();
    if (state.activeView === 'objects') renderObjectsLab();
    if (state.activeView === 'undo') renderUndoLab();
  }

  // ---------- LAB 1: LIVE CLI & MULTI-LANE SVG DAG ----------
  function renderDagLab() {
    const st = repo.getStatus();
    const commits = repo.getAllReachableCommits(false);
    $('kpiHead').textContent = repo.HEAD.type === 'detached' ? 'DETACHED' : repo.HEAD.name;
    $('kpiHead').className = repo.HEAD.type === 'detached' ? 'kpi-value warn' : 'kpi-value accent';
    $('kpiHeadSha').textContent = E.shortSha(repo.getHeadSha());
    $('kpiCommits').textContent = String(commits.length);
    $('kpiObjects').textContent = String(repo.objects.size);
    $('kpiTreeState').textContent = st.clean ? 'Clean' : 'Dirty';
    $('kpiTreeState').className = st.clean ? 'kpi-value ok' : 'kpi-value warn';
    $('kpiStashCount').textContent = `${repo.stash.length} stash${repo.stash.length === 1 ? '' : 'es'}`;

    // Branch & tag chips
    const chips = $('branchChips');
    const branchHtml = Object.keys(repo.branches).sort().map((b) => {
      const isCur = repo.HEAD.type === 'branch' && repo.HEAD.name === b;
      return `<button class="chip ${isCur ? 'ok' : ''}" data-checkout="${esc(b)}">${isCur ? '* ' : ''}${esc(b)}</button>`;
    }).join('');
    const tagHtml = Object.keys(repo.tags).sort().map((t) => {
      return `<span class="chip purple">${esc(t)}</span>`;
    }).join('');
    chips.innerHTML = branchHtml + tagHtml;
    chips.querySelectorAll('[data-checkout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runCli(`git checkout ${btn.dataset.checkout}`);
      });
    });

    renderDagSvg();
    renderCommitInspector();
    renderHistoryFeed();
  }

  function renderDagSvg() {
    const svg = $('dagSvg');
    const layout = repo.computeDagLayout(true);
    const nodes = layout.nodes;
    if (!nodes.length) {
      svg.setAttribute('viewBox', '0 0 860 120');
      svg.innerHTML = '<text x="430" y="60" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="13">No commits yet. Run git commit.</text>';
      return;
    }

    const rowH = 38;
    const padTop = 26;
    const padLeft = 28;
    const laneGap = 28;
    const textX = padLeft + Math.max(layout.lanes, 2) * laneGap + 18;
    const width = Math.max(860, textX + 520);
    const height = Math.max(180, padTop * 2 + nodes.length * rowH - 8);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const nx = (lane) => padLeft + lane * laneGap;
    const ny = (row) => padTop + row * rowH;

    let edgesSvg = '';
    for (const e of layout.edges) {
      const x1 = nx(e.from.lane);
      const y1 = ny(e.from.row);
      const x2 = nx(e.to.lane);
      const y2 = ny(e.to.row);
      const color = layout.laneColors[e.lane % layout.laneColors.length];
      if (x1 === x2) {
        edgesSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" />`;
      } else {
        const midY = (y1 + y2) / 2;
        edgesSvg += `<path d="M${x1},${y1} C${x1},${midY} ${x2},${midY} ${x2},${y2}" fill="none" stroke="${color}" stroke-width="2.3" ${e.isMergeEdge ? 'stroke-dasharray="5 3"' : ''} stroke-linecap="round" />`;
      }
    }

    let nodesSvg = '';
    for (const n of nodes) {
      const cx = nx(n.lane);
      const cy = ny(n.row);
      const color = layout.laneColors[n.lane % layout.laneColors.length];
      const isSelected = state.selectedCommitSha === n.sha;

      // Render ref pills
      let pillX = textX + 70;
      let pillsSvg = '';
      for (const r of n.refs) {
        const bg = r.kind === 'head' ? 'rgba(52,211,153,0.18)' : r.kind === 'remote' ? 'rgba(129,140,248,0.18)' : r.kind === 'tag' ? 'rgba(192,132,252,0.18)' : 'rgba(56,189,248,0.16)';
        const stroke = r.kind === 'head' ? '#34d399' : r.kind === 'remote' ? '#818cf8' : r.kind === 'tag' ? '#c084fc' : '#38bdf8';
        const fg = r.kind === 'head' ? '#6ee7b7' : r.kind === 'remote' ? '#c7d2fe' : r.kind === 'tag' ? '#e9d5ff' : '#7dd3fc';
        const pw = Math.max(40, r.text.length * 6.8 + 14);
        pillsSvg += `<rect x="${pillX}" y="${cy - 10}" width="${pw}" height="20" rx="4" fill="${bg}" stroke="${stroke}" stroke-width="1"/>`;
        pillsSvg += `<text x="${pillX + pw / 2}" y="${cy + 3.5}" text-anchor="middle" fill="${fg}" font-family="monospace" font-size="10.2" font-weight="700">${esc(r.text)}</text>`;
        pillX += pw + 6;
      }

      const msgTrunc = n.message.length > 52 ? n.message.slice(0, 49) + '...' : n.message;
      nodesSvg += `<g class="dag-node ${isSelected ? 'selected' : ''}" data-sha="${n.sha}">
        <rect class="dag-row-bg" x="6" y="${cy - 17}" width="${width - 12}" height="34" rx="5"/>
        <circle cx="${cx}" cy="${cy}" r="${n.isHead ? 9.5 : n.isMerge ? 8.5 : 7}" fill="${n.isHead ? '#0b1917' : '#0f141d'}" stroke="${n.isHead ? '#34d399' : color}" stroke-width="${n.isHead ? 3.2 : 2.5}"/>
        ${n.isMerge ? `<circle cx="${cx}" cy="${cy}" r="3" fill="${color}"/>` : ''}
        <text x="${textX}" y="${cy + 4}" fill="#fde68a" font-family="monospace" font-size="11.5" font-weight="700">${esc(n.shortSha)}</text>
        ${pillsSvg}
        <text x="${pillX + 4}" y="${cy + 4}" fill="${n.isHead ? '#f8fafc' : '#cbd5e1'}" font-family="monospace" font-size="12">${esc(msgTrunc)}</text>
      </g>`;
    }

    svg.innerHTML = edgesSvg + nodesSvg;
    svg.querySelectorAll('.dag-node').forEach((g) => {
      g.addEventListener('click', () => {
        state.selectedCommitSha = g.dataset.sha;
        renderDagSvg();
        renderCommitInspector();
      });
    });
  }

  function renderCommitInspector() {
    const box = $('commitInspector');
    const sha = state.selectedCommitSha || repo.getHeadSha();
    const obj = sha ? repo.objects.get(sha) : null;
    if (!obj || obj.type !== 'commit') {
      box.textContent = 'Click any commit node above to inspect its SHA, tree hash, parents, author, and diff summary.';
      return;
    }
    const m = obj.meta;
    const parentsHtml = m.parents.length
      ? m.parents.map((p) => `<button class="sha-link" data-jump-obj="${p}">${E.shortSha(p)}</button>`).join(', ')
      : '<span class="muted">(root commit)</span>';
    box.innerHTML = `
      <div class="row-gap" style="justify-content:space-between">
        <div><strong>commit</strong> <code>${esc(obj.sha)}</code> ${m.parents.length > 1 ? '<span class="tag purple">MERGE</span>' : ''}</div>
        <div class="row-gap">
          <button class="btn btn-ghost btn-xs" id="btnInspCheckout">checkout</button>
          <button class="btn btn-ghost btn-xs" id="btnInspCherry">cherry-pick</button>
          <button class="btn btn-ghost btn-xs" id="btnInspRevert">revert</button>
          <button class="btn btn-accent btn-xs" id="btnInspObject">Inspect in .git/objects</button>
        </div>
      </div>
      <div class="small muted mt-8">
        <strong>Tree:</strong> <button class="sha-link" data-jump-obj="${m.tree}">${E.shortSha(m.tree)}</button> &nbsp;|&nbsp;
        <strong>Parents:</strong> ${parentsHtml} &nbsp;|&nbsp;
        <strong>Author:</strong> ${esc(m.author)} &nbsp;|&nbsp;
        <strong>Date:</strong> ${esc(m.date)}
      </div>
      <div class="mt-8" style="color:#f8fafc;font-family:var(--font-mono);font-size:12.5px">${esc(m.message)}</div>
    `;
    box.querySelectorAll('[data-jump-obj]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedObjSha = b.dataset.jumpObj;
        state.objFilter = 'all';
        switchView('objects');
      });
    });
    $('btnInspCheckout').addEventListener('click', () => runCli(`git checkout ${E.shortSha(obj.sha)}`));
    $('btnInspCherry').addEventListener('click', () => runCli(`git cherry-pick ${E.shortSha(obj.sha)}`));
    $('btnInspRevert').addEventListener('click', () => runCli(`git revert ${E.shortSha(obj.sha)}`));
    $('btnInspObject').addEventListener('click', () => {
      state.selectedObjSha = obj.sha;
      state.objFilter = 'all';
      switchView('objects');
    });
  }

  function renderHistoryFeed() {
    const box = $('feedBox');
    if (state.feedMode === 'log') {
      const res = repo.exec('git log --oneline --all --graph');
      box.textContent = res.out || '(no commits)';
    } else {
      const res = repo.exec('git reflog');
      box.textContent = res.out || '(reflog empty)';
    }
  }

  // ---------- LAB 2: THREE AREAS & REMOTE ----------
  function renderAreasLab() {
    const st = repo.getStatus();
    const headIdx = repo.getCommitIndex(repo.getHeadSha());
    const workFiles = Object.keys(repo.workingTree).sort();
    const indexFiles = Object.keys(repo.index).sort();
    const localCommits = repo.getLogCommits(repo.getHeadSha(), 6);

    $('cntWork').textContent = String(st.unstaged.length + st.untracked.length);
    $('cntIndex').textContent = String(st.staged.length);
    $('cntLocal').textContent = String(localCommits.length);
    $('cntRemote').textContent = String(Object.keys(repo.remote.branches).length);

    // 1. Working directory
    const workEl = $('areaWork');
    workEl.innerHTML = workFiles.length ? workFiles.map((f) => {
      const isUntracked = st.untracked.some((x) => x.file === f);
      const isMod = st.unstaged.some((x) => x.file === f);
      const cls = isUntracked ? 'is-new' : isMod ? 'is-mod' : 'is-clean';
      const badge = isUntracked ? '<span class="tag ok">untracked</span>' : isMod ? '<span class="tag warn">modified</span>' : '<span class="tag">clean</span>';
      return `<div class="area-file ${cls}">
        <div class="area-file-top"><span>${esc(f)}</span>${badge}</div>
        <div class="row-gap">
          <button class="btn btn-ghost btn-xs" data-edit-file="${esc(f)}">Edit</button>
          ${(isUntracked || isMod) ? `<button class="btn btn-accent btn-xs" data-stage-file="${esc(f)}">Stage +</button>` : ''}
          ${(isUntracked || isMod) ? `<button class="btn btn-danger btn-xs" data-discard-file="${esc(f)}">Discard</button>` : ''}
        </div>
      </div>`;
    }).join('') : '<div class="muted small">Working tree empty.</div>';

    workEl.querySelectorAll('[data-edit-file]').forEach((b) => {
      b.addEventListener('click', () => loadFileIntoEditor(b.dataset.editFile));
    });
    workEl.querySelectorAll('[data-stage-file]').forEach((b) => {
      b.addEventListener('click', () => {
        const r = repo.stageFile(b.dataset.stageFile);
        toast(r.msg, r.ok ? 'ok' : 'err');
        renderAllSynced();
      });
    });
    workEl.querySelectorAll('[data-discard-file]').forEach((b) => {
      b.addEventListener('click', () => {
        const r = repo.discardFile(b.dataset.discardFile);
        toast(r.msg, 'warn');
        renderAllSynced();
      });
    });

    // 2. Staging Area (Index)
    const idxEl = $('areaIndex');
    idxEl.innerHTML = indexFiles.length ? indexFiles.map((f) => {
      const stagedInfo = st.staged.find((x) => x.file === f);
      const cls = stagedInfo ? (stagedInfo.status === 'new' ? 'is-new' : 'is-mod') : 'is-clean';
      const badge = stagedInfo ? `<span class="tag ok">${esc(stagedInfo.status)}</span>` : '<span class="tag">synced</span>';
      return `<div class="area-file ${cls}">
        <div class="area-file-top"><span>${esc(f)}</span>${badge}</div>
        <div class="row-gap">
          <span class="muted small">${E.shortSha(repo.index[f])}</span>
          ${stagedInfo ? `<button class="btn btn-ghost btn-xs" data-unstage-file="${esc(f)}">Unstage &minus;</button>` : ''}
        </div>
      </div>`;
    }).join('') : '<div class="muted small">Index empty.</div>';

    // Also show staged deletions
    for (const d of st.staged.filter((x) => x.status === 'deleted')) {
      const div = document.createElement('div');
      div.className = 'area-file is-del';
      div.innerHTML = `<div class="area-file-top"><span>${esc(d.file)}</span><span class="tag err">deleted</span></div><button class="btn btn-ghost btn-xs" data-unstage-file="${esc(d.file)}">Unstage</button>`;
      idxEl.appendChild(div);
    }

    idxEl.querySelectorAll('[data-unstage-file]').forEach((b) => {
      b.addEventListener('click', () => {
        const r = repo.unstageFile(b.dataset.unstageFile);
        toast(r.msg, 'warn');
        renderAllSynced();
      });
    });

    // 3. Local repo HEAD commits
    $('areaLocal').innerHTML = localCommits.map((c, idx) => `
      <div class="area-file ${idx === 0 ? 'is-new' : 'is-clean'}">
        <div class="area-file-top"><span>${E.shortSha(c.sha)}</span>${idx === 0 ? '<span class="tag ok">HEAD</span>' : ''}</div>
        <div class="muted small">${esc(c.meta.message)}</div>
      </div>
    `).join('');

    // 4. Remote origin
    const remBranches = Object.entries(repo.remote.branches);
    $('areaRemote').innerHTML = remBranches.length ? remBranches.map(([b, sha]) => {
      const localSha = repo.branches[b];
      const synced = localSha === sha;
      const ahead = localSha && repo.isAncestor(sha, localSha) && !synced;
      const behind = localSha && repo.isAncestor(localSha, sha) && !synced;
      const status = synced ? '<span class="tag ok">in sync</span>' : ahead ? '<span class="tag warn">local ahead</span>' : behind ? '<span class="tag err">remote ahead</span>' : '<span class="tag purple">diverged</span>';
      const c = repo.objects.get(sha);
      return `<div class="area-file is-clean">
        <div class="area-file-top"><span>origin/${esc(b)}</span>${status}</div>
        <div class="muted small">${E.shortSha(sha)} — ${esc(c ? c.meta.message : '')}</div>
      </div>`;
    }).join('') : '<div class="muted small">No remote refs yet.</div>';

    // Editor initial value
    if (state.editorFile && repo.workingTree[state.editorFile] !== undefined && !$('editorFileName').value) {
      loadFileIntoEditor(state.editorFile);
    }

    // Live Diff box
    const diffRes = repo.exec(state.diffMode === 'staged' ? 'git diff --staged' : 'git diff');
    const diffBox = $('areasDiffBox');
    if (!diffRes.out || diffRes.out === '(no diff)') {
      diffBox.textContent = state.diffMode === 'staged' ? 'No staged changes vs HEAD.' : 'No unstaged changes vs Staging Area.';
    } else {
      diffBox.innerHTML = diffRes.out.split('\n').map((ln) => {
        const cls = ln.startsWith('+') && !ln.startsWith('+++') ? 'diff-add' : ln.startsWith('-') && !ln.startsWith('---') ? 'diff-del' : 'diff-ctx';
        return `<div class="diff-line ${cls}">${esc(ln)}</div>`;
      }).join('');
    }
  }

  function loadFileIntoEditor(name) {
    state.editorFile = name;
    $('editorFileName').value = name;
    $('editorFileTag').textContent = name;
    $('editorFileBody').value = repo.workingTree[name] !== undefined ? repo.workingTree[name] : '';
  }

  // ---------- LAB 3: MERGE STRATEGIES & CONFLICT RESOLVER ----------
  let mergeLabInitialized = false;

  function renderMergeLab() {
    if (!mergeLabInitialized) {
      mergeLabInitialized = true;
      $('mergeStrategyGrid').innerHTML = E.MERGE_STRATEGIES.map((s) => `
        <div class="card">
          <div class="card-head">
            <span>${esc(s.title)}</span>
            <span class="tag ${s.badgeKind}">${esc(s.badge)}</span>
          </div>
          <div class="card-body">
            ${s.svg}
            <div class="code-block">${esc(s.cmd)}</div>
            <p class="small muted mt-8 mb-8">${esc(s.summary)}</p>
            <div class="grid-2 small">
              <div><strong class="text-ok">Pros:</strong><ul style="margin:4px 0 0 16px">${s.pros.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
              <div><strong class="text-warn">Trade-offs:</strong><ul style="margin:4px 0 0 16px">${s.cons.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
            </div>
          </div>
        </div>
      `).join('');

      $('conflictScenarioTabs').innerHTML = E.CONFLICT_SCENARIOS.map((sc, i) => `
        <button class="btn btn-xs btn-seg ${i === 0 ? 'active' : ''}" data-cidx="${i}">${esc(sc.file)}</button>
      `).join('');
      $('conflictScenarioTabs').querySelectorAll('[data-cidx]').forEach((b) => {
        b.addEventListener('click', () => {
          state.conflictIdx = Number(b.dataset.cidx);
          state.conflictResolved = null;
          $('conflictEditorWrap').classList.add('hidden');
          $('conflictResultWrap').classList.add('hidden');
          renderConflictScenario();
        });
      });
    }
    renderConflictScenario();
  }

  function renderConflictScenario() {
    const sc = E.CONFLICT_SCENARIOS[state.conflictIdx];
    $('conflictScenarioTabs').querySelectorAll('[data-cidx]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.cidx) === state.conflictIdx);
    });
    $('conflictDesc').innerHTML = `<strong>${esc(sc.title)}</strong> — ${esc(sc.desc)}`;
    $('conflictHunkView').innerHTML = `
      <div class="conflict-seg ctx">${esc(sc.before)}</div>
      <div class="conflict-seg mark">&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD (main)</div>
      <div class="conflict-seg cur">${esc(sc.current)}</div>
      <div class="conflict-seg mark">=======</div>
      <div class="conflict-seg inc">${esc(sc.incoming)}</div>
      <div class="conflict-seg mark">&gt;&gt;&gt;&gt;&gt;&gt;&gt; ${esc(sc.branch)}</div>
      <div class="conflict-seg ctx">${esc(sc.after)}</div>
    `;
    $('conflictStateLbl').textContent = state.conflictResolved !== null ? 'Resolved ✓' : 'Unresolved (markers active)';
    $('conflictStateLbl').className = state.conflictResolved !== null ? 'small text-ok' : 'small text-warn';
  }

  function applyConflictResolution(resolvedText) {
    state.conflictResolved = resolvedText;
    $('conflictEditorWrap').classList.add('hidden');
    $('conflictResultWrap').classList.remove('hidden');
    $('conflictResolvedPre').textContent = resolvedText;
    renderConflictScenario();
    toast('Conflict hunk resolved — ready to stage & merge!', 'ok');
  }

  // ---------- LAB 4: .git/objects INTERNALS BROWSER ----------
  function renderObjectsLab() {
    const allObjs = [...repo.objects.values()].sort((a, b) => {
      const order = { commit: 0, tree: 1, tag: 2, blob: 3 };
      return (order[a.type] ?? 9) - (order[b.type] ?? 9);
    });
    const filtered = state.objFilter === 'all' ? allObjs : allObjs.filter((o) => o.type === state.objFilter);
    $('objCountTag').textContent = `${filtered.length} / ${allObjs.length} objects`;

    if (!state.selectedObjSha || !repo.objects.has(state.selectedObjSha)) {
      state.selectedObjSha = repo.getHeadSha() || (filtered[0] && filtered[0].sha);
    }

    const listEl = $('objList');
    listEl.innerHTML = filtered.map((o) => {
      const cls = o.type === 'commit' ? 'warn' : o.type === 'tree' ? 'ok' : o.type === 'tag' ? 'purple' : '';
      const active = o.sha === state.selectedObjSha;
      const hint = o.type === 'commit' ? o.meta.message.slice(0, 22) : o.type === 'tag' ? o.meta.tag : `${o.size} B`;
      return `<button class="obj-row ${active ? 'active' : ''}" data-osha="${o.sha}">
        <span><span class="tag ${cls}" style="padding:1px 5px;font-size:10px">${o.type}</span> ${E.shortSha(o.sha)}</span>
        <span class="muted small">${esc(hint)}</span>
      </button>`;
    }).join('');
    listEl.querySelectorAll('[data-osha]').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedObjSha = b.dataset.osha;
        renderObjectsLab();
      });
    });

    // Selected object payload
    const obj = repo.objects.get(state.selectedObjSha);
    if (obj) {
      const path = `.git/objects/${obj.sha.slice(0, 2)}/${obj.sha.slice(2)}`;
      $('objMetaHeader').innerHTML = `<strong>${obj.type.toUpperCase()}</strong> <code>${obj.sha}</code><br/><span class="small muted">Header: <code>"${obj.type} ${obj.size}\\0"</code> &nbsp;|&nbsp; Loose path: <code>${path}</code></span>`;

      if (obj.type === 'commit') {
        const pLinks = obj.meta.parents.map((p) => `<button class="sha-link" data-follow="${p}">${p}</button>`).join('\nparent ') || '(none - root)';
        $('objPayload').innerHTML =
          `tree <button class="sha-link" data-follow="${obj.meta.tree}">${obj.meta.tree}</button>\n` +
          (obj.meta.parents.length ? `parent ${pLinks}\n` : '') +
          `author ${esc(obj.meta.author)} ${esc(obj.meta.date)}\n` +
          `committer ${esc(obj.meta.author)} ${esc(obj.meta.date)}\n\n` +
          esc(obj.meta.message);
      } else if (obj.type === 'tree') {
        $('objPayload').innerHTML = obj.meta.entries.map((e) =>
          `${e.mode} ${e.type} <button class="sha-link" data-follow="${e.sha}">${e.sha}</button>\t${esc(e.name)}`
        ).join('\n');
      } else if (obj.type === 'tag') {
        $('objPayload').innerHTML =
          `object <button class="sha-link" data-follow="${obj.meta.object}">${obj.meta.object}</button>\n` +
          `type ${esc(obj.meta.type)}\ntag ${esc(obj.meta.tag)}\ntagger ${esc(obj.meta.tagger)}\n\n${esc(obj.meta.message)}`;
      } else {
        $('objPayload').textContent = obj.content;
      }

      $('objPayload').querySelectorAll('[data-follow]').forEach((b) => {
        b.addEventListener('click', () => {
          state.selectedObjSha = b.dataset.follow;
          state.objFilter = 'all';
          document.querySelectorAll('#objFilterBtns button').forEach((fb) => fb.classList.toggle('active', fb.dataset.type === 'all'));
          renderObjectsLab();
        });
      });
    }

    // Refs inspector
    const rows = [];
    rows.push(['.git/HEAD', repo.HEAD.type === 'branch' ? `ref: refs/heads/${repo.HEAD.name}` : repo.HEAD.sha]);
    for (const [b, s] of Object.entries(repo.branches).sort()) {
      rows.push([`.git/refs/heads/${b}`, E.shortSha(s)]);
    }
    for (const [b, s] of Object.entries(repo.remote.branches).sort()) {
      rows.push([`.git/refs/remotes/origin/${b}`, E.shortSha(s)]);
    }
    for (const [t, info] of Object.entries(repo.tags).sort()) {
      rows.push([`.git/refs/tags/${t}`, `${E.shortSha(info.sha)} (${info.annotated ? 'annotated' : 'lightweight'})`]);
    }
    $('refsInspector').innerHTML = rows.map(([k, v]) => `<div><span>${esc(k)}</span><code>${esc(v)}</code></div>`).join('');
  }

  // ---------- LAB 5: UNDO, RECOVERY & REFLOG ----------
  let undoLabInitialized = false;

  function renderUndoLab() {
    if (!undoLabInitialized) {
      undoLabInitialized = true;
      $('undoWizardList').innerHTML = E.UNDO_WIZARD_OPTIONS.map((opt, idx) => `
        <button class="wizard-opt" data-widx="${idx}">${esc(opt.q)}</button>
      `).join('');
      $('undoWizardList').querySelectorAll('[data-widx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          $('undoWizardList').querySelectorAll('.wizard-opt').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const opt = E.UNDO_WIZARD_OPTIONS[Number(btn.dataset.widx)];
          const ans = $('undoWizardAnswer');
          ans.className = `callout mt-12 ${opt.danger === 'high' ? 'err' : opt.danger === 'warn' ? 'warn' : 'ok'}`;
          ans.innerHTML = `
            <div><strong>Recommended Command:</strong></div>
            <pre class="code-block">${esc(opt.cmd)}</pre>
            <div class="small muted">Classic alternative: <code>${esc(opt.oldCmd)}</code></div>
            <div class="small mt-8">${esc(opt.note)}</div>
          `;
        });
      });
    }
    renderResetMatrix();
  }

  function renderResetMatrix() {
    const mode = state.resetMode;
    const rows = [
      {
        area: 'HEAD pointer',
        moves: 'Yes (moves to target)',
        edits: 'Points to target commit',
        risk: 'Safe (recoverable via reflog)',
        cls: 'text-ok',
      },
      {
        area: 'Staging Area (Index)',
        moves: mode === 'soft' ? 'No (kept as-is)' : 'Yes (reset to target)',
        edits: mode === 'soft' ? 'All undone commits stay STAGED' : mode === 'mixed' ? 'Moves edits out of Index (unstaged)' : 'OVERWRITTEN with target commit',
        risk: mode === 'hard' ? 'HIGH (wipes staged changes)' : 'Safe',
        cls: mode === 'hard' ? 'text-err' : 'text-ok',
      },
      {
        area: 'Working Directory',
        moves: mode === 'hard' ? 'Yes (reset to target)' : 'No (untouched)',
        edits: mode === 'hard' ? 'Uncommitted & target diffs WIPED!' : 'Files stay completely intact on disk',
        risk: mode === 'hard' ? 'HIGH (data loss if uncommitted!)' : 'Safe',
        cls: mode === 'hard' ? 'text-err' : 'text-ok',
      },
    ];
    $('resetMatrixBody').innerHTML = rows.map((r) => `
      <tr>
        <td><strong>${r.area}</strong></td>
        <td>${r.moves}</td>
        <td>${r.edits}</td>
        <td class="${r.cls}">${r.risk}</td>
      </tr>
    `).join('');
  }

  // ---------- LAB 6: WORKFLOWS & CONVENTIONAL COMMITS ----------
  let workflowsInitialized = false;

  function renderWorkflowsLab() {
    if (!workflowsInitialized) {
      workflowsInitialized = true;
      $('workflowGrid').innerHTML = E.WORKFLOW_MODELS.map((w) => `
        <div class="card">
          <div class="card-head"><span>${esc(w.title)}</span><span class="tag">${esc(w.cadence)}</span></div>
          <div class="card-body">
            ${w.svg}
            <div class="small muted mt-8"><strong>Branches:</strong> ${esc(w.branches)}</div>
            <div class="small muted mt-8"><strong>Best for:</strong> ${esc(w.bestFor)}</div>
          </div>
        </div>
      `).join('');

      $('workflowTableBody').innerHTML = E.WORKFLOW_MODELS.map((w) => `
        <tr>
          <td><strong>${esc(w.title)}</strong></td>
          <td>${esc(w.cadence)}</td>
          <td>${esc(w.branches)}</td>
          <td>${esc(w.bestFor)}</td>
          <td class="muted">${esc(w.tradeoff)}</td>
        </tr>
      `).join('');

      $('ccType').innerHTML = E.CONVENTIONAL_TYPES.map((t) => `<option value="${t.type}">${t.type} — ${t.desc}</option>`).join('');
      ['ccType', 'ccScope', 'ccSubject', 'ccBreaking', 'ccBody', 'ccFooter'].forEach((id) => {
        $(id).addEventListener('input', updateConventionalPreview);
        $(id).addEventListener('change', updateConventionalPreview);
      });
    }
    updateConventionalPreview();
  }

  function updateConventionalPreview() {
    const type = $('ccType').value;
    const scope = $('ccScope').value.trim();
    const subject = $('ccSubject').value.trim();
    const breaking = $('ccBreaking').checked;
    const body = $('ccBody').value.trim();
    const footer = $('ccFooter').value.trim();

    const header = `${type}${scope ? `(${scope})` : ''}${breaking ? '!' : ''}: ${subject}`;
    const full = [header, body, footer].filter(Boolean).join('\n\n');
    $('ccPreview').textContent = full;

    const lint = E.lintConventionalCommit(header, body, footer, breaking);
    const bumpTag = $('ccBumpTag');
    bumpTag.textContent = `SemVer: ${lint.bump}`;
    bumpTag.className = `tag ${lint.bump === 'MAJOR' ? 'err' : lint.bump === 'MINOR' ? 'ok' : lint.bump === 'PATCH' ? 'warn' : ''}`;

    const out = $('ccLintOut');
    if (lint.valid) {
      out.className = 'callout ok mt-8';
      out.innerHTML = `<strong>Valid Conventional Commit!</strong> Header length: <code>${header.length}/72</code> chars.`;
    } else {
      out.className = 'callout warn mt-8';
      out.innerHTML = `<strong>Suggestions:</strong> ${lint.issues.map(esc).join(' &bull; ')}`;
    }
  }

  // ---------- LAB 7: ADVANCED GIT (BISECT, REBASE -I, HOOKS) ----------
  let hooksInitialized = false;

  function renderAdvancedLab() {
    renderBisect();
    renderRebasePlanner();
    if (!hooksInitialized) {
      hooksInitialized = true;
      $('hooksTableBody').innerHTML = E.GIT_HOOKS.map((h) => `
        <tr>
          <td><code style="color:${h.side === 'Server' ? '#c084fc' : '#7dd3fc'}">${esc(h.name)}</code></td>
          <td><span class="tag ${h.side === 'Server' ? 'purple' : ''}">${esc(h.side)}</span></td>
          <td>${esc(h.trigger)}</td>
          <td>${esc(h.abort)}</td>
          <td class="muted">${esc(h.use)}</td>
        </tr>
      `).join('');
    }
  }

  function renderBisect() {
    const bs = state.bisect;
    $('bisectMeta').textContent = bs.found
      ? `FOUND in ${bs.steps} steps!`
      : `Steps: ${bs.steps} | Range: [${bs.low}..${bs.high}]`;
    $('bisectMeta').className = bs.found ? 'tag ok' : 'tag warn';

    $('bisectStrip').innerHTML = bs.commits.map((c) => {
      const classes = ['bisect-card'];
      if (bs.found && c.idx === bs.culprit) classes.push('culprit');
      else if (!bs.found && c.idx === bs.mid) classes.push('mid');
      else if (c.mark === 'good') classes.push('good');
      else if (c.mark === 'bad') classes.push('bad');
      else if (c.idx < bs.low || c.idx > bs.high) classes.push('out');

      const badge = bs.found && c.idx === bs.culprit ? 'CULPRIT'
        : !bs.found && c.idx === bs.mid ? 'MID (test)'
        : c.mark ? c.mark.toUpperCase() : 'untested';
      return `<div class="${classes.join(' ')}">
        <div style="display:flex;justify-content:space-between"><strong>#${c.idx}</strong><span>${c.sha}</span></div>
        <div class="muted" style="font-size:10px;line-height:1.25">${esc(c.msg)}</div>
        <div style="font-size:9.8px;font-weight:700;color:${badge === 'GOOD' ? 'var(--green)' : badge === 'BAD' || badge === 'CULPRIT' ? 'var(--rose)' : badge.startsWith('MID') ? 'var(--amber)' : 'var(--text-muted)'}">${badge}</div>
      </div>`;
    }).join('');

    const cur = bs.commits[bs.mid];
    if (bs.found) {
      $('bisectPromptTag').textContent = `First bad commit: #${bs.culprit} (${bs.commits[bs.culprit].sha})`;
      $('bisectPromptTag').className = 'tag err';
      $('btnBisectGood').disabled = true;
      $('btnBisectBad').disabled = true;
      $('btnBisectAuto').disabled = true;
    } else {
      $('bisectPromptTag').textContent = `Inspect #${cur.idx} (${cur.sha}) — test result: ${cur.isBuggy ? 'FAILING' : 'PASSING'}`;
      $('bisectPromptTag').className = 'tag accent';
      $('btnBisectGood').disabled = false;
      $('btnBisectBad').disabled = false;
      $('btnBisectAuto').disabled = false;
    }
    $('bisectLog').textContent = bs.log.join('\n');
  }

  function renderRebasePlanner() {
    const todo = $('rebaseTodoList');
    todo.innerHTML = state.rebaseItems.map((it, idx) => `
      <div class="rebase-row ${it.action === 'drop' ? 'dropped' : ''}">
        <select data-rb-action="${idx}">
          ${['pick', 'reword', 'squash', 'fixup', 'drop'].map((a) => `<option value="${a}" ${it.action === a ? 'selected' : ''}>${a}</option>`).join('')}
        </select>
        <span class="text-accent">${it.sha}</span>
        <div>
          ${it.action === 'reword'
            ? `<input type="text" data-rb-msg="${idx}" value="${esc(it.rewordMsg || it.msg)}" style="width:100%;font-family:var(--font-mono);font-size:11.5px;padding:3px 6px"/>`
            : `<span>${esc(it.msg)}</span>`}
        </div>
        <div class="row-gap">
          <button class="btn btn-ghost btn-xs" data-rb-up="${idx}" ${idx === 0 ? 'disabled' : ''}>&uarr;</button>
          <button class="btn btn-ghost btn-xs" data-rb-dn="${idx}" ${idx === state.rebaseItems.length - 1 ? 'disabled' : ''}>&darr;</button>
        </div>
      </div>
    `).join('');

    todo.querySelectorAll('[data-rb-action]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const i = Number(sel.dataset.rbAction);
        state.rebaseItems[i].action = sel.value;
        renderRebasePlanner();
      });
    });
    todo.querySelectorAll('[data-rb-msg]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.rbMsg);
        state.rebaseItems[i].rewordMsg = inp.value;
        renderRebasePreviewOnly();
      });
    });
    todo.querySelectorAll('[data-rb-up]').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.rbUp);
        if (i > 0) {
          const tmp = state.rebaseItems[i - 1];
          state.rebaseItems[i - 1] = state.rebaseItems[i];
          state.rebaseItems[i] = tmp;
          renderRebasePlanner();
        }
      });
    });
    todo.querySelectorAll('[data-rb-dn]').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.rbDn);
        if (i < state.rebaseItems.length - 1) {
          const tmp = state.rebaseItems[i + 1];
          state.rebaseItems[i + 1] = state.rebaseItems[i];
          state.rebaseItems[i] = tmp;
          renderRebasePlanner();
        }
      });
    });
    renderRebasePreviewOnly();
  }

  function renderRebasePreviewOnly() {
    const res = E.computeRebasePreview(state.rebaseItems);
    $('rebaseWarnings').innerHTML = res.warnings.map((w) => `<div class="callout warn small mb-8">${esc(w)}</div>`).join('');
    $('rebasePreviewList').innerHTML = res.output.length
      ? res.output.map((c) => `
          <div class="area-file is-new">
            <div class="area-file-top">
              <span class="text-ok">${c.newSha} <span class="muted">(rewritten)</span></span>
              <span class="tag purple">${esc(c.mergedFrom.join(' + '))}</span>
            </div>
            <div>${esc(c.msg)}</div>
          </div>
        `).join('')
      : '<div class="callout warn small">All commits dropped — branch would have 0 new commits.</div>';
  }

  // ---------- LAB 8: BLAME, INTERACTIVE PATCH (add -p) & SEMVER RELEASES ----------
  const BLAME_LINES = [
    { sha: '9f2a1c4', author: 'Asha Rao', date: '2026-09-12', ln: 1, code: 'export async function verifySession(req) {', msg: 'feat(auth): initialize session verifier module (#102)', note: 'Introduced async boundary so token lookup can call Redis without blocking.' },
    { sha: '9f2a1c4', author: 'Asha Rao', date: '2026-09-12', ln: 2, code: '  const token = req.cookies?.session_id;', msg: 'feat(auth): initialize session verifier module (#102)', note: 'Reads HttpOnly session cookie instead of Authorization header.' },
    { sha: '4c81de7', author: 'Nikhil G.', date: '2026-10-03', ln: 3, code: '  if (!token || token.length < 24) return null;', msg: 'fix(auth): reject empty or short session cookies (#148)', note: 'Guards against malformed cookies before hitting the session store.' },
    { sha: '71b0e2a', author: 'Maya Lin', date: '2026-11-18', ln: 4, code: '  const session = await store.get(hashToken(token));', msg: 'sec(auth): store SHA-256 hashed session IDs (#201)', note: 'Prevents raw session token exposure if the cache layer is dumped.' },
    { sha: '2e9c0f1', author: 'Nikhil G.', date: '2026-12-09', ln: 5, code: '  if (!session || session.expiresAt < Date.now()) return null;', msg: 'fix(auth): enforce strict expiry timestamp check (#239)', note: 'Closes TTL race window when eviction lags behind wall-clock expiry.' },
    { sha: '2e9c0f1', author: 'Nikhil G.', date: '2026-12-09', ln: 6, code: '  return { userId: session.userId, role: session.role };', msg: 'fix(auth): enforce strict expiry timestamp check (#239)', note: 'Returns minimal principal claims to avoid leaking internal metadata.' },
    { sha: '9f2a1c4', author: 'Asha Rao', date: '2026-09-12', ln: 7, code: '}', msg: 'feat(auth): initialize session verifier module (#102)', note: 'Original closing brace.' }
  ];

  const PATCH_HUNKS = [
    { id: 0, header: '@@ -12,4 +12,5 @@ src/api.js', decision: 'pending', lines: [
      { t: 'ctx', s: '  export function fetchOrders(limit = 20) {' },
      { t: 'del', s: '-   return db.query(`SELECT * FROM orders LIMIT ${limit}`);' },
      { t: 'add', s: '+   const safeLimit = Math.min(Math.max(1, Number(limit) || 20), 100);' },
      { t: 'add', s: '+   return db.query("SELECT * FROM orders LIMIT $1", [safeLimit]);' }
    ]},
    { id: 1, header: '@@ -38,3 +39,4 @@ src/api.js', decision: 'pending', lines: [
      { t: 'ctx', s: '  function logRequest(path) {' },
      { t: 'add', s: '+   console.log("DEBUG temporary trace", path);' },
      { t: 'ctx', s: '    metrics.inc("http_requests_total");' }
    ]},
    { id: 2, header: '@@ -64,3 +66,4 @@ src/api.js', decision: 'pending', lines: [
      { t: 'ctx', s: '  export function health() {' },
      { t: 'del', s: '-   return { ok: true };' },
      { t: 'add', s: '+   return { ok: true, uptime: process.uptime() };' }
    ]}
  ];

  let selectedBlameLn = 4;

  function computeSemverRelease(baseRaw, text) {
    const m = String(baseRaw || 'v1.0.0').trim().match(/^v?(\d+)\.(\d+)\.(\d+)$/);
    let maj = m ? Number(m[1]) : 1;
    let min = m ? Number(m[2]) : 0;
    let pat = m ? Number(m[3]) : 0;
    const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const groups = { breaking: [], feat: [], fix: [], other: [] };
    for (const l of lines) {
      if (/^[a-z]+(\([^)]*\))?!:/.test(l) || /BREAKING CHANGE/i.test(l)) groups.breaking.push(l);
      else if (/^feat(\([^)]*\))?:/i.test(l)) groups.feat.push(l);
      else if (/^(fix|perf)(\([^)]*\))?:/i.test(l)) groups.fix.push(l);
      else groups.other.push(l);
    }
    let bump = 'none';
    if (groups.breaking.length) { maj += 1; min = 0; pat = 0; bump = 'MAJOR'; }
    else if (groups.feat.length) { min += 1; pat = 0; bump = 'MINOR'; }
    else if (groups.fix.length || groups.other.length) { pat += 1; bump = 'PATCH'; }
    return { nextTag: `v${maj}.${min}.${pat}`, bump, groups };
  }

  function renderReleaseLab() {
    const tbody = $('blameBody');
    if (tbody) {
      tbody.innerHTML = BLAME_LINES.map(row => `
        <tr data-ln="${row.ln}" style="cursor:pointer;${row.ln === selectedBlameLn ? 'background:rgba(56,189,248,0.12)' : ''}">
          <td style="color:#fbbf24">${row.sha}</td>
          <td style="color:#7dd3fc">${esc(row.author)}</td>
          <td class="muted">${row.date}</td>
          <td class="muted">${row.ln}</td>
          <td style="white-space:pre">${esc(row.code)}</td>
        </tr>`).join('');
      tbody.querySelectorAll('tr').forEach(tr => {
        tr.addEventListener('click', () => {
          selectedBlameLn = Number(tr.dataset.ln);
          renderReleaseLab();
        });
      });
      const sel = BLAME_LINES.find(r => r.ln === selectedBlameLn) || BLAME_LINES[0];
      $('blameInspector').innerHTML = `<strong>Line ${sel.ln} &middot; ${sel.sha}</strong> (${esc(sel.author)}, ${sel.date})<br/><code>${esc(sel.msg)}</code><div class="small muted mt-8">${esc(sel.note)}</div>`;
    }

    const wrap = $('patchHunksWrap');
    if (wrap) {
      const stagedCount = PATCH_HUNKS.filter(h => h.decision === 'stage').length;
      const skippedCount = PATCH_HUNKS.filter(h => h.decision === 'skip').length;
      $('patchSummaryTag').textContent = `${stagedCount} staged · ${skippedCount} skipped`;
      $('patchSummaryTag').className = stagedCount > 0 ? 'tag ok' : 'tag';
      wrap.innerHTML = PATCH_HUNKS.map(h => {
        const badge = h.decision === 'stage' ? '<span class="tag ok">STAGED (y)</span>'
          : h.decision === 'skip' ? '<span class="tag warn">SKIPPED (n)</span>'
          : '<span class="tag">UNDECIDED</span>';
        return `<div style="border:1px solid var(--border-strong);border-radius:6px;overflow:hidden;background:#070a0f">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 10px;background:#101622;border-bottom:1px solid var(--border);font-family:var(--font-mono);font-size:11px">
            <span style="color:#c084fc">${esc(h.header)}</span>
            <div class="row-gap">${badge}
              <button class="btn btn-run btn-xs" data-hunk="${h.id}" data-act="stage">y (stage)</button>
              <button class="btn btn-ghost btn-xs" data-hunk="${h.id}" data-act="skip">n (skip)</button>
            </div>
          </div>
          <div style="padding:6px 4px">
            ${h.lines.map(ln => `<div class="diff-line ${ln.t === 'add' ? 'diff-add' : ln.t === 'del' ? 'diff-del' : 'diff-ctx'}">${esc(ln.s)}</div>`).join('')}
          </div>
        </div>`;
      }).join('');
      wrap.querySelectorAll('[data-hunk]').forEach(btn => {
        btn.addEventListener('click', () => {
          const h = PATCH_HUNKS.find(x => x.id === Number(btn.dataset.hunk));
          if (h) { h.decision = btn.dataset.act; renderReleaseLab(); }
        });
      });
    }

    const rel = computeSemverRelease($('semverBase').value, $('semverCommits').value);
    $('semverNextTag').textContent = `${rel.nextTag} (${rel.bump})`;
    const parts = [
      `git tag -a ${rel.nextTag} -m "Release ${rel.nextTag}"`,
      `# Bump detected: ${rel.bump}`,
      ''
    ];
    if (rel.groups.breaking.length) parts.push('### BREAKING CHANGES', ...rel.groups.breaking.map(c => `- ${c}`), '');
    if (rel.groups.feat.length) parts.push('### Features', ...rel.groups.feat.map(c => `- ${c}`), '');
    if (rel.groups.fix.length) parts.push('### Fixes & Performance', ...rel.groups.fix.map(c => `- ${c}`), '');
    if (rel.groups.other.length) parts.push('### Other', ...rel.groups.other.map(c => `- ${c}`));
    $('semverOut').textContent = parts.join('\n');
  }

  // ---------- TUTORIAL MODAL (18 LESSONS) ----------
  function openTutorial(idx) {
    if (typeof idx === 'number') state.tutIndex = Math.max(0, Math.min(TUT.LESSONS.length - 1, idx));
    $('tutModal').classList.remove('hidden');
    renderTutorial();
  }

  function renderTutorial() {
    const lessons = TUT.LESSONS;
    const cur = lessons[state.tutIndex];
    const doneCount = state.tutDone.size;
    const pct = Math.round((doneCount / lessons.length) * 100);
    $('tutProgress').textContent = `${state.tutIndex + 1} / ${lessons.length}`;
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgPct').textContent = `${pct}% (${doneCount}/${lessons.length})`;

    $('tutSidebar').innerHTML = lessons.map((l, i) => `
      <button class="tut-nav-item ${i === state.tutIndex ? 'active' : ''}" data-tidx="${i}">
        <span class="tut-nav-title">${esc(l.title)}${state.tutDone.has(l.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)} &bull; ${esc(l.readTime)}</span>
      </button>
    `).join('');
    $('tutSidebar').querySelectorAll('[data-tidx]').forEach((b) => {
      b.addEventListener('click', () => {
        state.tutIndex = Number(b.dataset.tidx);
        renderTutorial();
      });
    });

    const isDone = state.tutDone.has(cur.id);
    $('tutContent').innerHTML = `
      <div class="row-gap">
        <span class="tag">${esc(cur.level)}</span>
        <span class="tag ok">${esc(cur.readTime)} read</span>
      </div>
      <h3>${esc(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer">
          <input type="checkbox" id="chkTutDone" ${isDone ? 'checked' : ''} />
          <span>Mark lesson completed</span>
        </label>
        <button class="btn btn-run btn-xs" id="btnInlineOpenLab">Open ${esc(cur.labLabel)} &rarr;</button>
      </div>
    `;
    $('chkTutDone').addEventListener('change', (e) => {
      if (e.target.checked) state.tutDone.add(cur.id);
      else state.tutDone.delete(cur.id);
      saveTutDone();
      renderTutorial();
    });
    $('btnInlineOpenLab').addEventListener('click', () => {
      $('tutModal').classList.add('hidden');
      switchView(cur.labView);
    });
    $('btnTutPrev').disabled = state.tutIndex === 0;
    $('btnTutNext').disabled = state.tutIndex === lessons.length - 1;
    $('btnTutOpenLab').textContent = `Open ${cur.labLabel}`;
  }

  // ---------- REFERENCE MODAL ----------
  function openReference() {
    $('refModal').classList.remove('hidden');
    renderReference();
    $('refSearch').focus();
  }

  function renderReference() {
    const q = $('refSearch').value.trim().toLowerCase();
    const tier = state.refTier;
    const cmds = REF.COMMANDS.filter((c) => (tier === 'All' || c.tier === tier) && (!q || c.cmd.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q)));
    const revs = REF.REVISIONS.filter((r) => !q || r.syntax.toLowerCase().includes(q) || r.meaning.toLowerCase().includes(q));
    const map = REF.DOT_GIT_MAP.filter((m) => !q || m.path.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q));
    const cfg = REF.GITCONFIG_TIPS.filter((g) => !q || g.key.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q));

    $('refBody').innerHTML = `
      <div>
        <div class="ref-section-title">Commands (${cmds.length})</div>
        <div class="table-wrap"><table class="mono-table"><tbody>
          ${cmds.map((c) => `<tr><td style="width:270px"><code style="color:#7dd3fc">${esc(c.cmd)}</code></td><td>${esc(c.desc)}</td><td style="width:96px"><span class="tag">${esc(c.tier)}</span></td></tr>`).join('') || '<tr><td class="muted">No matching commands.</td></tr>'}
        </tbody></table></div>
      </div>
      ${revs.length ? `<div><div class="ref-section-title">Revision Syntax</div><div class="table-wrap"><table class="mono-table"><tbody>
        ${revs.map((r) => `<tr><td style="width:220px"><code style="color:#fde68a">${esc(r.syntax)}</code></td><td>${esc(r.meaning)}</td></tr>`).join('')}
      </tbody></table></div></div>` : ''}
      ${map.length ? `<div><div class="ref-section-title">.git/ Directory Map</div><div class="table-wrap"><table class="mono-table"><tbody>
        ${map.map((m) => `<tr><td style="width:220px"><code style="color:#a7f3d0">${esc(m.path)}</code></td><td>${esc(m.desc)}</td></tr>`).join('')}
      </tbody></table></div></div>` : ''}
      ${cfg.length ? `<div><div class="ref-section-title">Pro .gitconfig Tips</div><div class="table-wrap"><table class="mono-table"><tbody>
        ${cfg.map((g) => `<tr><td style="width:310px"><code style="color:#e9d5ff">${esc(g.key)}</code></td><td>${esc(g.desc)}</td></tr>`).join('')}
      </tbody></table></div></div>` : ''}
    `;
  }

  // ---------- QUICK JUMP COMMAND PALETTE (Ctrl+K) ----------
  function buildPaletteItems() {
    const items = [];
    VIEW_ORDER.forEach((v, i) => {
      const label = document.querySelector(`.nav-item[data-view="${v}"] .nav-label`).textContent;
      items.push({ label: `Lab ${i + 1}: ${label}`, cat: 'Lab', run: () => switchView(v) });
    });
    items.push({ label: 'Open Tutorial (18 Lessons)', cat: 'Modal', run: () => openTutorial() });
    items.push({ label: 'Open Command Reference Cheat Sheet', cat: 'Modal', run: () => openReference() });
    items.push({ label: 'Reset Demo Repository', cat: 'Action', run: () => { repo.reset(); state.selectedCommitSha = null; renderAllSynced(); toast('Repository reset to initial state', 'warn'); } });
    items.push({ label: 'Run: git status', cat: 'CLI', run: () => { switchView('dag'); runCli('git status'); } });
    items.push({ label: 'Run: git log --oneline --all --graph', cat: 'CLI', run: () => { switchView('dag'); runCli('git log --oneline --all --graph'); } });
    items.push({ label: 'Run: git reflog', cat: 'CLI', run: () => { switchView('dag'); runCli('git reflog'); } });
    TUT.LESSONS.forEach((l, i) => {
      items.push({ label: l.title, cat: `Lesson (${l.level})`, run: () => openTutorial(i) });
    });
    return items;
  }

  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    state.palActive = 0;
    renderPalette();
    $('palInput').focus();
  }

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const all = buildPaletteItems();
    state.palItems = q ? all.filter((x) => x.label.toLowerCase().includes(q) || x.cat.toLowerCase().includes(q)) : all.slice(0, 14);
    if (state.palActive >= state.palItems.length) state.palActive = 0;
    $('palList').innerHTML = state.palItems.map((it, i) => `
      <button class="pal-item ${i === state.palActive ? 'active' : ''}" data-pidx="${i}">
        <span>${esc(it.label)}</span>
        <span class="pal-cat">${esc(it.cat)}</span>
      </button>
    `).join('') || '<div class="muted small" style="padding:12px">No matches found.</div>';
    $('palList').querySelectorAll('[data-pidx]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.pidx);
        $('palModal').classList.add('hidden');
        state.palItems[idx].run();
      });
    });
  }

  // ---------- Event Bindings ----------
  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnTutorial').addEventListener('click', () => openTutorial());
    $('btnRef').addEventListener('click', () => openReference());
    $('btnPalette').addEventListener('click', () => openPalette());

    // Lab 1 Quick Actions
    $('btnQuickCommit').addEventListener('click', () => {
      const msg = $('commitMsg').value.trim() || 'chore: update files';
      // Ensure there is something to commit if tree clean
      if (repo.getStatus().clean) {
        const f = `note-${repo.commitSeq}.txt`;
        repo.workingTree[f] = `Commit #${repo.commitSeq}: ${msg}\n`;
      }
      repo.stageAll();
      runCli(`git commit -m "${msg.replace(/"/g, '\\"')}"`);
      toast('Committed to ' + repo.getHeadLabel(), 'ok');
    });
    $('btnQuickBranch').addEventListener('click', () => {
      const b = $('branchName').value.trim();
      if (!b) return;
      runCli(`git checkout -b ${b}`);
    });
    $('btnQuickMerge').addEventListener('click', () => {
      const b = $('branchName').value.trim();
      if (!b) return;
      runCli(`git merge ${b}`);
    });
    $('btnResetRepo').addEventListener('click', () => {
      repo.reset();
      state.selectedCommitSha = null;
      $('termOut').innerHTML = '';
      appendTerm('Repository reset! Try: git status, git log --oneline --all --graph, git merge feat/auth', 'term-info');
      renderAllSynced();
      toast('Repository reset', 'warn');
    });

    document.querySelectorAll('.cmd-chip').forEach((c) => {
      c.addEventListener('click', () => runCli(c.dataset.cmd));
    });

    $('btnFeedLog').addEventListener('click', () => {
      state.feedMode = 'log';
      $('btnFeedLog').classList.add('active');
      $('btnFeedReflog').classList.remove('active');
      renderHistoryFeed();
    });
    $('btnFeedReflog').addEventListener('click', () => {
      state.feedMode = 'reflog';
      $('btnFeedReflog').classList.add('active');
      $('btnFeedLog').classList.remove('active');
      renderHistoryFeed();
    });

    // Terminal keyboard (Enter, Tab autocomplete, ↑/↓ history)
    $('termContainer').addEventListener('click', () => $('termInput').focus());
    $('termInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = e.target.value;
        e.target.value = '';
        runCli(val);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        e.target.value = repo.autocomplete(e.target.value);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (state.cmdHistory.length && state.cmdHistIdx > 0) {
          state.cmdHistIdx--;
          e.target.value = state.cmdHistory[state.cmdHistIdx];
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (state.cmdHistIdx < state.cmdHistory.length - 1) {
          state.cmdHistIdx++;
          e.target.value = state.cmdHistory[state.cmdHistIdx];
        } else {
          state.cmdHistIdx = state.cmdHistory.length;
          e.target.value = '';
        }
      }
    });

    // Lab 2: Three Areas
    $('btnAreaNewFile').addEventListener('click', () => {
      $('editorFileName').value = `module-${Object.keys(repo.workingTree).length + 1}.js`;
      $('editorFileBody').value = `export const created = true;\n`;
      $('editorFileTag').textContent = 'New file (unsaved)';
      $('editorFileName').focus();
    });
    $('btnAreaStageAll').addEventListener('click', () => {
      const r = repo.stageAll();
      toast(r.msg, 'ok');
      renderAllSynced();
    });
    $('btnAreaFetch').addEventListener('click', () => {
      const r = repo.fetch();
      toast(r.msg.split('\n')[0], 'ok');
      renderAllSynced();
    });
    $('btnAreaPull').addEventListener('click', () => {
      const r = repo.pull();
      toast(r.msg.split('\n')[0], r.ok ? 'ok' : 'err');
      renderAllSynced();
    });
    $('btnAreaPush').addEventListener('click', () => {
      const r = repo.push();
      toast(r.msg.split('\n')[0], r.ok ? 'ok' : 'err');
      renderAllSynced();
    });
    $('btnAreaRemoteCommit').addEventListener('click', () => {
      const r = repo.simulateRemoteCommit('main', 'fix(remote): hotfix timeout');
      toast(r.msg, 'warn');
      renderAllSynced();
    });
    $('btnSaveFile').addEventListener('click', () => {
      const name = $('editorFileName').value.trim();
      if (!name) return toast('Enter a filename first', 'err');
      repo.workingTree[name] = $('editorFileBody').value;
      $('editorFileTag').textContent = name;
      toast(`Saved ${name} to Working Directory`, 'ok');
      renderAllSynced();
    });
    $('btnSaveAndStage').addEventListener('click', () => {
      const name = $('editorFileName').value.trim();
      if (!name) return toast('Enter a filename first', 'err');
      repo.workingTree[name] = $('editorFileBody').value;
      repo.stageFile(name);
      $('editorFileTag').textContent = name;
      toast(`Saved & staged ${name}`, 'ok');
      renderAllSynced();
    });
    $('btnDiffUnstaged').addEventListener('click', () => {
      state.diffMode = 'unstaged';
      $('btnDiffUnstaged').classList.add('active');
      $('btnDiffStaged').classList.remove('active');
      renderAreasLab();
    });
    $('btnDiffStaged').addEventListener('click', () => {
      state.diffMode = 'staged';
      $('btnDiffStaged').classList.add('active');
      $('btnDiffUnstaged').classList.remove('active');
      renderAreasLab();
    });
    $('btnAreasCommit').addEventListener('click', () => {
      const msg = $('areasCommitMsg').value.trim() || 'feat: update project files';
      const r = repo.commit(msg);
      toast(r.msg, r.ok ? 'ok' : 'warn');
      if (r.ok) $('areasCommitMsg').value = '';
      renderAllSynced();
    });

    // Lab 3: Conflict Resolver
    $('btnAcceptCurrent').addEventListener('click', () => {
      const sc = E.CONFLICT_SCENARIOS[state.conflictIdx];
      applyConflictResolution(`${sc.before}\n${sc.current}\n${sc.after}`);
    });
    $('btnAcceptIncoming').addEventListener('click', () => {
      const sc = E.CONFLICT_SCENARIOS[state.conflictIdx];
      applyConflictResolution(`${sc.before}\n${sc.incoming}\n${sc.after}`);
    });
    $('btnAcceptBoth').addEventListener('click', () => {
      const sc = E.CONFLICT_SCENARIOS[state.conflictIdx];
      applyConflictResolution(`${sc.before}\n${sc.current}\n${sc.incoming}\n${sc.after}`);
    });
    $('btnCustomEdit').addEventListener('click', () => {
      const sc = E.CONFLICT_SCENARIOS[state.conflictIdx];
      $('conflictCustomText').value = `${sc.before}\n${sc.current}\n${sc.incoming}\n${sc.after}`;
      $('conflictEditorWrap').classList.remove('hidden');
    });
    $('btnApplyCustom').addEventListener('click', () => {
      const txt = $('conflictCustomText').value;
      if (/<<<<<<<|=======|>>>>>>>/.test(txt)) {
        return toast('Remove all <<<<<<< / ======= / >>>>>>> markers first!', 'err');
      }
      applyConflictResolution(txt);
    });
    $('btnCompleteMergeCommit').addEventListener('click', () => {
      if (state.conflictResolved === null) return;
      const sc = E.CONFLICT_SCENARIOS[state.conflictIdx];
      repo.workingTree[sc.file] = state.conflictResolved;
      repo.stageFile(sc.file);
      const r = repo.commit(`merge: resolve conflict in ${sc.file} from ${sc.branch}`);
      toast(r.msg, r.ok ? 'ok' : 'warn');
      renderAllSynced();
    });
    $('btnResetConflict').addEventListener('click', () => {
      state.conflictResolved = null;
      $('conflictResultWrap').classList.add('hidden');
      $('conflictEditorWrap').classList.add('hidden');
      renderConflictScenario();
    });

    // Lab 4: Object filters
    document.querySelectorAll('#objFilterBtns button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.objFilter = btn.dataset.type;
        document.querySelectorAll('#objFilterBtns button').forEach((b) => b.classList.toggle('active', b === btn));
        renderObjectsLab();
      });
    });

    // Lab 5: Undo scenarios & Reset Matrix
    $('btnScenLostSetup').addEventListener('click', () => {
      const r = repo.setupLostCommitScenario();
      state.lastLostSha = r.lostSha;
      $('undoScenOut').textContent = `${r.msg}\n\n${repo.exec('git reflog').out}`;
      renderAllSynced();
      toast(`Disaster simulated! Lost ${r.lostSha}`, 'err');
    });
    $('btnScenLostRecover').addEventListener('click', () => {
      const target = state.lastLostSha || (repo.reflog.find((x) => x.action === 'commit') && E.shortSha(repo.reflog.find((x) => x.action === 'commit').sha));
      if (!target) return toast('Trigger Scenario A first!', 'warn');
      const cr = repo.createBranch('recovered-fix', target);
      if (cr.ok) repo.checkout('recovered-fix');
      $('undoScenOut').textContent = `Recovered commit ${target} onto branch 'recovered-fix'!\n\n${repo.exec('git log --oneline -n 5').out}`;
      renderAllSynced();
      toast(`Recovered ${target} onto 'recovered-fix'!`, 'ok');
    });
    $('btnScenDetachSetup').addEventListener('click', () => {
      const r = repo.setupDetachedHeadScenario();
      $('undoScenOut').textContent = `${r.msg}\n\nHEAD is now: ${repo.getHeadLabel()}`;
      renderAllSynced();
      toast(`Detached commit ${r.sha} created`, 'warn');
    });
    $('btnScenDetachRescue').addEventListener('click', () => {
      const bname = repo.branches.rescue ? `rescue-${repo.commitSeq}` : 'rescue';
      repo.createBranch(bname);
      repo.checkout(bname);
      $('undoScenOut').textContent = `Rescued detached HEAD commit onto branch '${bname}'!\n\n${repo.exec('git branch').out}`;
      renderAllSynced();
      toast(`Saved onto branch '${bname}'!`, 'ok');
    });
    document.querySelectorAll('#resetModeBtns button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.resetMode = btn.dataset.mode;
        document.querySelectorAll('#resetModeBtns button').forEach((b) => b.classList.toggle('active', b === btn));
        renderResetMatrix();
      });
    });

    // Lab 6: Conventional Commits
    $('btnCcUseCommit').addEventListener('click', () => {
      const header = $('ccPreview').textContent.split('\n')[0];
      $('commitMsg').value = header;
      $('areasCommitMsg').value = header;
      toast(`Copied "${header}" to commit message inputs`, 'ok');
    });

    // Lab 7: Bisect & Rebase -i
    $('btnBisectGood').addEventListener('click', () => {
      const r = E.stepBisect(state.bisect, 'good');
      if (r.lastWarning) toast(r.lastWarning, 'warn');
      renderBisect();
    });
    $('btnBisectBad').addEventListener('click', () => {
      const r = E.stepBisect(state.bisect, 'bad');
      if (r.lastWarning) toast(r.lastWarning, 'warn');
      renderBisect();
    });
    $('btnBisectAuto').addEventListener('click', () => {
      const cur = state.bisect.commits[state.bisect.mid];
      E.stepBisect(state.bisect, cur.isBuggy ? 'bad' : 'good');
      renderBisect();
      if (state.bisect.found) toast(`Culprit found: ${state.bisect.commits[state.bisect.culprit].sha}!`, 'ok');
    });
    $('btnBisectReset').addEventListener('click', () => {
      state.bisect = E.createBisectState();
      renderBisect();
      toast('Generated a new regression bug to hunt!', 'ok');
    });
    $('btnRebaseReset').addEventListener('click', () => {
      state.rebaseItems = JSON.parse(JSON.stringify(E.DEFAULT_REBASE_COMMITS));
      renderRebasePlanner();
    });

    // Modals: Tutorial
    $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
    $('tutModal').addEventListener('click', (e) => { if (e.target.id === 'tutModal') $('tutModal').classList.add('hidden'); });
    $('btnTutPrev').addEventListener('click', () => { if (state.tutIndex > 0) { state.tutIndex--; renderTutorial(); } });
    $('btnTutNext').addEventListener('click', () => { if (state.tutIndex < TUT.LESSONS.length - 1) { state.tutIndex++; renderTutorial(); } });
    $('btnTutOpenLab').addEventListener('click', () => {
      const cur = TUT.LESSONS[state.tutIndex];
      $('tutModal').classList.add('hidden');
      switchView(cur.labView);
    });
    $('btnResetTut').addEventListener('click', () => {
      state.tutDone.clear();
      saveTutDone();
      renderTutorial();
      toast('Tutorial progress reset', 'warn');
    });

    // Modals: Reference
    $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
    $('refModal').addEventListener('click', (e) => { if (e.target.id === 'refModal') $('refModal').classList.add('hidden'); });
    $('refSearch').addEventListener('input', renderReference);
    document.querySelectorAll('#refTierBtns button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.refTier = btn.dataset.tier;
        document.querySelectorAll('#refTierBtns button').forEach((b) => b.classList.toggle('active', b === btn));
        renderReference();
      });
    });

    // Modals: Command Palette
    $('palModal').addEventListener('click', (e) => { if (e.target.id === 'palModal') $('palModal').classList.add('hidden'); });
    $('palInput').addEventListener('input', () => { state.palActive = 0; renderPalette(); });
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.palActive = Math.min(state.palItems.length - 1, state.palActive + 1);
        renderPalette();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.palActive = Math.max(0, state.palActive - 1);
        renderPalette();
      } else if (e.key === 'Enter' && state.palItems[state.palActive]) {
        e.preventDefault();
        const item = state.palItems[state.palActive];
        $('palModal').classList.add('hidden');
        item.run();
      }
    });

    // Global shortcuts: Ctrl+K, Esc, 1-8
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
        return;
      }
      if (e.key === 'Escape') {
        $('tutModal').classList.add('hidden');
        $('refModal').classList.add('hidden');
        $('palModal').classList.add('hidden');
        return;
      }
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if (e.key >= '1' && e.key <= '8' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        switchView(VIEW_ORDER[Number(e.key) - 1]);
      }
    });

    // Lab 8: Blame, Patch & SemVer Releases
    const btnResetPatch = $('btnResetPatch');
    if (btnResetPatch) btnResetPatch.addEventListener('click', () => {
      PATCH_HUNKS.forEach(h => { h.decision = 'pending'; });
      renderReleaseLab();
      toast('Hunks reset', 'ok');
    });
    const btnCalcRelease = $('btnCalcRelease');
    if (btnCalcRelease) btnCalcRelease.addEventListener('click', () => renderReleaseLab());
    const semverBase = $('semverBase');
    if (semverBase) semverBase.addEventListener('input', () => renderReleaseLab());
    const semverCommits = $('semverCommits');
    if (semverCommits) semverCommits.addEventListener('input', () => renderReleaseLab());
    const btnLoadSampleCommits = $('btnLoadSampleCommits');
    if (btnLoadSampleCommits) btnLoadSampleCommits.addEventListener('click', () => {
      $('semverCommits').value = 'feat(auth): add PKCE verifier check\nfix(api): guard against null cursor token\nperf(dag): memoize lane layout coordinates\ndocs: clarify git reset safety matrix\nfeat(cli)!: drop deprecated --legacy flag';
      renderReleaseLab();
    });
  }

  // ---------- Boot ----------
  function init() {
    bindEvents();
    appendTerm('Git Studio CLI ready — pure-JS SHA-1 in-memory repository.', 'term-info');
    appendTerm('Tip: Try "git status", "git diff", "git add .", "git merge feat/auth", or "help".', 'term-ok');
    loadFileIntoEditor('app.js');
    renderActiveView();
  }

  init();
})();
