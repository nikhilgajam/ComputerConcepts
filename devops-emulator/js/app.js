/* ============================================================================
   Linux & DevOps Studio — UI Wiring, SVG Visualizations & Modals
   ============================================================================ */
(function () {
  'use strict';

  const E = window.DevOpsEngines;
  const TUT = window.DEVOPS_TUTORIAL.LESSONS;
  const REF = window.DEVOPS_REFERENCE.SECTIONS;
  const STORAGE_KEY = 'devops_studio_tut_done_v1';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg, kind = 'ok') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2600);
  }

  /* --------------------------------------------------------------------------
     NAVIGATION & SHORTCUTS
     -------------------------------------------------------------------------- */
  const VIEW_ORDER = ['cli', 'docker', 'k8s', 'cicd', 'perms', 'cron', 'nginx', 'sre'];
  let activeView = 'cli';

  function switchView(view) {
    if (!VIEW_ORDER.includes(view)) return;
    activeView = view;
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
    if (view === 'k8s') renderK8sCluster();
    if (view === 'cicd') renderPipeline();
    if (view === 'nginx') runNginx(1);
    if (view === 'cli') renderCliTables();
  }

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

  /* --------------------------------------------------------------------------
     LAB 1: LINUX & DOCKER SANDBOX CLI
     -------------------------------------------------------------------------- */
  let sandbox = E.createSandbox();
  let cmdHistory = [];
  let histIdx = 0;

  function appendTermLine(html, cls = '') {
    const div = document.createElement('div');
    div.className = `term-line ${cls}`;
    div.innerHTML = html;
    $('termOutput').appendChild(div);
    const card = $('termCard');
    card.scrollTop = card.scrollHeight;
  }

  function renderCliTables() {
    const cBody = $('cliContainersTbl').querySelector('tbody');
    cBody.innerHTML = sandbox.state.containers.map(c => `
      <tr>
        <td>${esc(c.name)}</td>
        <td class="muted">${esc(c.image)}</td>
        <td><span class="tag ${c.running ? 'ok' : 'warn'}">${c.running ? 'Up' : 'Exited'}</span></td>
      </tr>`).join('') || '<tr><td colspan="3" class="muted">No containers</td></tr>';

    const pBody = $('cliPodsTbl').querySelector('tbody');
    pBody.innerHTML = sandbox.state.pods.slice(0, 7).map(p => `
      <tr>
        <td title="${esc(p.name)}">${esc(p.name.length > 22 ? p.name.slice(0, 21) + '…' : p.name)}</td>
        <td class="muted">${esc(p.node)}</td>
        <td><span class="tag ok">${esc(p.status)}</span></td>
      </tr>`).join('') || '<tr><td colspan="3" class="muted">No pods</td></tr>';

    $('cliUnitsRow').innerHTML = Object.entries(sandbox.state.systemd).map(([k, v]) =>
      `<span class="chip ${v.active === 'active' ? 'ok' : 'muted'}">${esc(k)}: ${esc(v.active)}</span>`
    ).join('');

    const runningC = sandbox.state.containers.filter(c => c.running).length;
    $('cliStateSummary').textContent = `${runningC} ctrs · ${sandbox.state.pods.length} pods`;
  }

  function runCliCommand(raw) {
    const cmd = raw.trim();
    appendTermLine(`<span class="term-prompt">devops@prod-node-01:~$ </span><span class="term-cmd">${esc(cmd)}</span>`);
    if (cmd) {
      cmdHistory.push(cmd);
      histIdx = cmdHistory.length;
    }
    const res = sandbox.exec(cmd);
    if (res.clear) {
      $('termOutput').innerHTML = '';
    } else if (res.out) {
      const cls = res.kind === 'err' ? 'term-err' : res.kind === 'ok' ? 'term-ok' : res.kind === 'warn' ? 'term-warn' : res.kind === 'info' ? 'term-info' : '';
      appendTermLine(esc(res.out), cls);
    }
    renderCliTables();
  }

  function initCli() {
    $('termOutput').innerHTML = '';
    appendTermLine('Welcome to Linux &amp; DevOps Studio Sandbox (Ubuntu 24.04.2 LTS · Docker 27 · K8s v1.31)', 'term-info');
    appendTermLine('Type "help" for available commands, press Tab to autocomplete, or click a quick chip above.', 'muted');
    renderCliTables();
  }

  const termCard = $('termCard');
  const termInput = $('termInput');
  const termLive = $('termLive');

  termCard.addEventListener('click', () => {
    termInput.focus({ preventScroll: true });
  });
  termInput.addEventListener('input', () => {
    termLive.textContent = termInput.value;
  });
  termInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = termInput.value;
      termInput.value = '';
      termLive.textContent = '';
      runCliCommand(val);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (histIdx > 0) {
        histIdx--;
        termInput.value = cmdHistory[histIdx] || '';
        termLive.textContent = termInput.value;
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx < cmdHistory.length - 1) {
        histIdx++;
        termInput.value = cmdHistory[histIdx] || '';
      } else {
        histIdx = cmdHistory.length;
        termInput.value = '';
      }
      termLive.textContent = termInput.value;
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const matches = sandbox.autocomplete(termInput.value);
      if (matches.length === 1) {
        termInput.value = matches[0];
        termLive.textContent = matches[0];
      } else if (matches.length > 1) {
        appendTermLine(matches.slice(0, 8).map(esc).join('   '), 'muted');
      }
    }
  });

  document.querySelectorAll('#view-cli .chip[data-cmd]').forEach(chip => {
    chip.addEventListener('click', () => {
      runCliCommand(chip.dataset.cmd);
      termInput.focus({ preventScroll: true });
    });
  });
  $('btnCliReset').addEventListener('click', () => {
    sandbox = E.createSandbox();
    initCli();
    toast('Sandbox reset to initial state');
  });
  $('btnCliClear').addEventListener('click', () => { $('termOutput').innerHTML = ''; });

  /* --------------------------------------------------------------------------
     LAB 2: DOCKERFILE BUILDER & LAYER CACHE ANALYZER
     -------------------------------------------------------------------------- */
  function renderDockerAnalysis() {
    const src = $('dkEditor').value;
    const chg = $('dkChange').value;
    const res = E.analyzeDockerfile(src, chg);

    $('dkSize').textContent = `${res.finalSizeMB} MB`;
    $('dkSize').className = `kpi-value ${res.finalSizeMB < 200 ? 'ok' : res.finalSizeMB < 500 ? 'accent' : 'warn'}`;
    $('dkStageInfo').textContent = `${res.stages.length} stage${res.stages.length === 1 ? '' : 's'}${res.multiStage ? ' (multi-stage)' : ''}`;
    $('dkHits').textContent = `${res.hitCount} / ${res.layers.length}`;
    $('dkHits').className = `kpi-value ${res.missCount === 0 ? 'ok' : res.hitCount >= res.missCount ? 'accent' : 'warn'}`;
    $('dkRebuild').textContent = `~${res.rebuildEstSec}s est. rebuild`;
    $('dkScore').textContent = `${res.score}/100`;
    $('dkScore').className = `kpi-value ${res.score >= 85 ? 'ok' : res.score >= 60 ? 'warn' : 'err'}`;
    $('dkUser').textContent = `user: ${res.finalUser}`;
    $('dkFindings').textContent = String(res.lint.length);
    $('dkFindings').className = `kpi-value ${res.lint.some(f => f.sev === 'err') ? 'err' : res.lint.length ? 'warn' : 'ok'}`;

    $('dkLayers').innerHTML = res.layers.map(l => `
      <div class="layer-row ${l.cache.toLowerCase()}" title="${esc(l.reason)}">
        <span class="muted">L${l.line}</span>
        <span class="tag ${l.cache === 'HIT' ? 'ok' : 'err'}">${l.cache}</span>
        <span class="layer-cmd">${esc(l.text)}</span>
        <span class="muted" style="text-align:right">+${l.deltaMB.toFixed(1)}M</span>
        <span class="small muted" style="text-align:right">${esc(l.stage)}</span>
      </div>`).join('') || '<div class="muted small">Add Dockerfile instructions to inspect layers.</div>';

    $('dkLint').innerHTML = res.lint.length ? res.lint.map(f => `
      <div class="issue-item ${f.sev}">
        <span class="tag ${f.sev === 'err' ? 'err' : f.sev === 'warn' ? 'warn' : ''}">${esc(f.rule)}</span>
        <div>${f.line ? `<span class="muted mono">L${f.line}</span> ` : ''}${esc(f.msg)}</div>
      </div>`).join('') : '<div class="callout ok"><strong>Clean Dockerfile!</strong> Multi-stage/minimal runtime, pinned tags, non-root user, and smart layer caching.</div>';
  }

  function initDocker() {
    const grp = $('dockerPresets');
    grp.innerHTML = Object.entries(E.DOCKER_PRESETS).map(([k, p], idx) =>
      `<button class="btn btn-sm btn-seg${idx === 0 ? ' active' : ''}" data-preset="${k}">${esc(p.label)}</button>`
    ).join('');
    grp.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        grp.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        $('dkEditor').value = E.DOCKER_PRESETS[btn.dataset.preset].dockerfile;
        renderDockerAnalysis();
      });
    });
    $('dkEditor').value = E.DOCKER_PRESETS['node-naive'].dockerfile;
    $('dkEditor').addEventListener('input', renderDockerAnalysis);
    $('dkChange').addEventListener('change', renderDockerAnalysis);
    renderDockerAnalysis();
  }

  /* --------------------------------------------------------------------------
     LAB 3: KUBERNETES CLUSTER SVG & YAML VALIDATOR
     -------------------------------------------------------------------------- */
  const k8s = E.createK8sCluster();
  let rollTimer = null;

  function renderK8sCluster() {
    const svg = $('k8sSvg');
    const healthyCount = k8s.nodes.filter(n => n.healthy).length;
    const pendingPods = k8s.pods.filter(p => p.status === 'Pending');
    $('k8sVersionTag').textContent = k8s.rollingStep > 0
      ? `Rolling: ${k8s.version} → ${k8s.targetVersion} (${k8s.rollingStep}/${k8s.replicas})`
      : `web-api@${k8s.version}`;
    $('statusBadge').textContent = healthyCount === 3 ? 'CLUSTER HEALTHY' : healthyCount > 0 ? `DEGRADED (${healthyCount}/3 NODES)` : 'OUTAGE (0 NODES)';
    $('statusBadge').className = `status-badge ${healthyCount === 3 ? '' : healthyCount > 0 ? 'warn' : 'err'}`;

    const cpBoxes = [
      { x: 35, label: 'API Server', sub: 'REST / RBAC' },
      { x: 185, label: 'etcd', sub: 'Raft KV State' },
      { x: 335, label: 'Scheduler', sub: 'Pod Placement' },
      { x: 485, label: 'Controller Mgr', sub: 'Reconcile Loop' },
    ];
    let out = `
      <rect x="18" y="14" width="640" height="78" rx="8" fill="#0f172a" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="1.5"/>
      <text x="32" y="32" fill="#38bdf8" font-size="11" font-family="monospace" font-weight="700">CONTROL PLANE (k8s-cp-1)</text>
      ${cpBoxes.map(b => `
        <rect x="${b.x}" y="42" width="135" height="38" rx="5" fill="#141e30" stroke="#334155"/>
        <text x="${b.x + 67}" y="58" fill="#f1f5f9" font-size="11.5" font-family="sans-serif" font-weight="600" text-anchor="middle">${b.label}</text>
        <text x="${b.x + 67}" y="72" fill="#94a3b8" font-size="9.5" font-family="monospace" text-anchor="middle">${b.sub}</text>
      `).join('')}

      <rect x="680" y="14" width="222" height="78" rx="8" fill="#0f172a" stroke="#c084fc" stroke-opacity="0.6" stroke-width="1.5"/>
      <text x="694" y="32" fill="#c084fc" font-size="11" font-family="monospace" font-weight="700">INGRESS &amp; SERVICE</text>
      <rect x="694" y="42" width="92" height="38" rx="5" fill="#1b1630" stroke="#7c3aed" stroke-opacity="0.6"/>
      <text x="740" y="59" fill="#e9d5ff" font-size="11" font-weight="600" text-anchor="middle">Ingress</text>
      <text x="740" y="72" fill="#c4b5fd" font-size="9" font-family="monospace" text-anchor="middle">TLS /api/*</text>
      <rect x="798" y="42" width="90" height="38" rx="5" fill="#10222f" stroke="#38bdf8" stroke-opacity="0.6"/>
      <text x="843" y="59" fill="#bae6fd" font-size="11" font-weight="600" text-anchor="middle">ClusterIP</text>
      <text x="843" y="72" fill="#7dd3fc" font-size="9" font-family="monospace" text-anchor="middle">web-api-svc</text>
      <line x1="786" y1="61" x2="798" y2="61" stroke="#a78bfa" stroke-width="1.8"/>
    `;

    // Worker Nodes
    k8s.nodes.forEach((n, idx) => {
      const nx = 18 + idx * 298;
      const ny = 122;
      const nw = 282;
      const nh = 166;
      const nodePods = k8s.pods.filter(p => p.nodeId === n.id);
      const stroke = n.healthy ? '#34d399' : '#fb7185';
      const fill = n.healthy ? '#0c1622' : '#1f1016';
      out += `
        <line x1="${340 + idx * 30}" y1="92" x2="${nx + nw / 2}" y2="${ny}" stroke="${stroke}" stroke-opacity="0.45" stroke-dasharray="4 3" stroke-width="1.4"/>
        <g class="node-btn" data-node="${n.id}">
          <rect x="${nx}" y="${ny}" width="${nw}" height="${nh}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>
          <text x="${nx + 14}" y="${ny + 22}" fill="${stroke}" font-size="11.5" font-family="monospace" font-weight="700">${esc(n.name)} (${esc(n.zone)})</text>
          <text x="${nx + nw - 12}" y="${ny + 22}" fill="${stroke}" font-size="10.5" font-family="monospace" font-weight="700" text-anchor="end">${n.healthy ? 'READY' : 'NOTREADY'}</text>
          <text x="${nx + 14}" y="${ny + 39}" fill="#94a3b8" font-size="9.5" font-family="monospace">kubelet · kube-proxy · containerd</text>
      `;
      if (!n.healthy) {
        out += `<text x="${nx + nw / 2}" y="${ny + 104}" fill="#fda4af" font-size="12" font-family="monospace" font-weight="700" text-anchor="middle">NODE OFFLINE — CLICK TO RECOVER</text>`;
      } else {
        nodePods.forEach((p, pi) => {
          const px = nx + 14 + (pi % 3) * 86;
          const py = ny + 54 + Math.floor(pi / 3) * 34;
          const isNew = p.version === 'v1.5.0';
          out += `
            <rect x="${px}" y="${py}" width="80" height="27" rx="4" fill="${isNew ? 'rgba(52,211,153,0.2)' : 'rgba(56,189,248,0.16)'}" stroke="${isNew ? '#34d399' : '#38bdf8'}"/>
            <text x="${px + 40}" y="${py + 12}" fill="#f8fafc" font-size="9.2" font-family="monospace" text-anchor="middle">pod-${p.id.slice(-1)}</text>
            <text x="${px + 40}" y="${py + 22}" fill="${isNew ? '#6ee7b7' : '#7dd3fc'}" font-size="8.6" font-family="monospace" text-anchor="middle">${esc(p.version)}</text>
          `;
        });
        if (!nodePods.length) {
          out += `<text x="${nx + nw / 2}" y="${ny + 105}" fill="#64748b" font-size="10.5" font-family="monospace" text-anchor="middle">(no pods scheduled)</text>`;
        }
      }
      out += `</g>`;
    });

    if (pendingPods.length) {
      out += `<rect x="18" y="294" width="884" height="16" rx="4" fill="#3f1722"/><text x="460" y="305" fill="#fda4af" font-size="10.5" font-family="monospace" text-anchor="middle">WARNING: ${pendingPods.length} pod(s) Pending — zero healthy worker nodes available!</text>`;
    }

    svg.innerHTML = out;
    svg.querySelectorAll('.node-btn').forEach(g => {
      g.addEventListener('click', () => {
        k8s.toggleNode(g.dataset.node);
        renderK8sCluster();
      });
    });

    $('k8sEvents').innerHTML = k8s.events.slice(0, 2).map(ev => `<div>&bull; ${esc(ev)}</div>`).join('');
  }

  function renderYamlValidation() {
    const res = E.validateK8sYaml($('k8sYaml').value);
    const st = $('k8sYamlStatus');
    st.textContent = res.valid ? (res.warnings ? `VALID (${res.warnings} warn)` : 'VALID (PROD)') : `${res.errors} ERROR${res.errors > 1 ? 'S' : ''}`;
    st.className = `tag ${res.valid ? (res.warnings ? 'warn' : 'ok') : 'err'}`;
    $('k8sYamlReport').innerHTML = res.issues.length
      ? res.issues.map(i => `<div class="issue-item ${i.sev}"><span class="tag ${i.sev === 'err' ? 'err' : i.sev === 'warn' ? 'warn' : ''}">${esc(i.field)}</span><div>${esc(i.msg)}</div></div>`).join('')
      : `<div class="callout ok"><strong>Manifest passed all checks!</strong> <code>${esc(res.kind)}/${esc(res.name)}</code> has matching selectors, pinned image tag, resource limits, and health probes.</div>`;
  }

  function initK8s() {
    $('k8sReplicas').addEventListener('input', (e) => {
      const n = parseInt(e.target.value, 10);
      $('k8sReplicasVal').textContent = String(n);
      k8s.setReplicas(n);
      renderK8sCluster();
    });
    $('btnK8sRollout').addEventListener('click', () => { k8s.stepRollingUpdate(); renderK8sCluster(); });
    $('btnK8sAutoRoll').addEventListener('click', () => {
      if (rollTimer) clearInterval(rollTimer);
      k8s.startRollingUpdate();
      renderK8sCluster();
      rollTimer = setInterval(() => {
        k8s.stepRollingUpdate();
        renderK8sCluster();
        if (k8s.rollingStep === 0) { clearInterval(rollTimer); rollTimer = null; toast('Rolling update completed cleanly!'); }
      }, 650);
    });
    $('k8sYaml').value = E.K8S_YAML_PRESETS.broken.yaml;
    $('k8sYaml').addEventListener('input', renderYamlValidation);
    $('btnYamlBroken').addEventListener('click', () => { $('k8sYaml').value = E.K8S_YAML_PRESETS.broken.yaml; renderYamlValidation(); });
    $('btnYamlProd').addEventListener('click', () => { $('k8sYaml').value = E.K8S_YAML_PRESETS.prod.yaml; renderYamlValidation(); });
    renderK8sCluster();
    renderYamlValidation();
  }

  /* --------------------------------------------------------------------------
     LAB 4: CI/CD PIPELINE DAG & DEPLOYMENT STRATEGIES
     -------------------------------------------------------------------------- */
  let activeStrat = 'canary';

  function renderPipeline() {
    const res = E.simulatePipeline($('ciPreset').value, {
      cache: $('ciCache').checked,
      parallel: $('ciParallel').checked,
      failAt: $('ciFail').value,
    });
    $('ciStatus').textContent = res.status;
    $('ciStatus').className = `kpi-value ${res.status === 'PASSED' ? 'ok' : 'err'}`;
    $('ciFile').textContent = res.file;
    $('ciWall').textContent = `${res.wallSec}s`;
    $('ciSeq').textContent = `vs ${res.baselineSeq}s baseline`;
    $('ciSaved').textContent = `${res.savedSec}s`;

    const coords = {
      checkout: { x: 24, y: 66 },
      lint: { x: 174, y: 24 },
      test: { x: 174, y: 108 },
      build: { x: 334, y: 66 },
      scan: { x: 484, y: 66 },
      staging: { x: 634, y: 66 },
      prod: { x: 784, y: 66 },
    };
    const edges = [
      ['checkout', 'lint'], ['checkout', 'test'], ['lint', 'build'], ['test', 'build'],
      ['build', 'scan'], ['scan', 'staging'], ['staging', 'prod'],
    ];
    const colorOf = (s) => s === 'passed' ? '#34d399' : s === 'failed' ? '#fb7185' : '#64748b';
    const bgOf = (s) => s === 'passed' ? 'rgba(52,211,153,0.12)' : s === 'failed' ? 'rgba(251,113,133,0.18)' : '#0e1522';

    const byId = Object.fromEntries(res.stages.map(s => [s.id, s]));
    let svg = edges.map(([a, b]) => {
      const ca = coords[a], cb = coords[b];
      const stroke = byId[b]?.status === 'skipped' ? '#334155' : colorOf(byId[a]?.status);
      return `<line x1="${ca.x + 114}" y1="${ca.y + 26}" x2="${cb.x}" y2="${cb.y + 26}" stroke="${stroke}" stroke-width="2" stroke-opacity="0.75"/>`;
    }).join('');
    svg += res.stages.map(st => {
      const c = coords[st.id];
      const col = colorOf(st.status);
      return `
        <rect x="${c.x}" y="${c.y}" width="114" height="52" rx="7" fill="${bgOf(st.status)}" stroke="${col}" stroke-width="1.6"/>
        <text x="${c.x + 57}" y="${c.y + 21}" fill="#f8fafc" font-size="11" font-family="sans-serif" font-weight="600" text-anchor="middle">${esc(st.name)}</text>
        <text x="${c.x + 57}" y="${c.y + 39}" fill="${col}" font-size="10" font-family="monospace" font-weight="700" text-anchor="middle">${st.status.toUpperCase()} · ${st.status === 'skipped' ? '-' : st.durationSec + 's'}</text>
      `;
    }).join('');
    $('ciSvg').innerHTML = svg;
  }

  function renderStrategies() {
    const btns = $('stratBtns');
    btns.innerHTML = Object.entries(E.DEPLOY_STRATEGIES).map(([k, s]) =>
      `<button class="btn btn-sm btn-seg${k === activeStrat ? ' active' : ''}" data-strat="${k}">${esc(s.name)}</button>`
    ).join('');
    btns.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { activeStrat = b.dataset.strat; renderStrategies(); });
    });

    const st = E.DEPLOY_STRATEGIES[activeStrat];
    $('stratBody').innerHTML = `
      <div class="kpi-row mb-12">
        <div class="kpi-card"><span class="kpi-label">Downtime</span><span class="kpi-value ${st.downtime === 'Zero' ? 'ok' : 'err'}">${esc(st.downtime)}</span></div>
        <div class="kpi-card"><span class="kpi-label">Rollback Speed</span><span class="kpi-value accent" style="font-size:15px">${esc(st.rollback)}</span></div>
        <div class="kpi-card"><span class="kpi-label">Peak Cost</span><span class="kpi-value" style="font-size:16px">${esc(st.cost)}</span></div>
        <div class="kpi-card"><span class="kpi-label">Blast Risk</span><span class="kpi-value ${st.risk === 'Very Low' || st.risk === 'Low' ? 'ok' : st.risk === 'Medium' ? 'warn' : 'err'}" style="font-size:16px">${esc(st.risk)}</span></div>
      </div>
      <p class="muted small mb-12">${esc(st.summary)}</p>
      ${st.steps.map(step => `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
            <strong class="mono">${esc(step.label)}</strong>
            <span class="muted">${esc(step.note)}</span>
          </div>
          <div class="strat-bar">
            ${step.v1 > 0 ? `<div class="strat-v1" style="width:${step.v1}%">v1: ${step.v1}%</div>` : ''}
            ${step.v2 > 0 ? `<div class="strat-v2" style="width:${step.v2}%">v2: ${step.v2}%</div>` : ''}
            ${step.v1 === 0 && step.v2 === 0 ? `<div style="width:100%;display:flex;align-items:center;justify-content:center;color:#fda4af;background:rgba(251,113,133,0.16)">0% AVAILABLE (OUTAGE)</div>` : ''}
          </div>
        </div>`).join('')}
    `;
  }

  function initCicd() {
    ['ciPreset', 'ciCache', 'ciParallel', 'ciFail'].forEach(id => $(id).addEventListener('change', renderPipeline));
    renderPipeline();
    renderStrategies();
  }

  /* --------------------------------------------------------------------------
     LAB 5: LINUX PERMISSIONS & BITWISE umask
     -------------------------------------------------------------------------- */
  let permBits = E.Permissions.octalToBits('0755');

  function renderPermissions() {
    const isDir = $('permIsDir').checked;
    const rows = [
      { label: 'Owner (u)', keys: ['ur', 'uw', 'ux'] },
      { label: 'Group (g)', keys: ['gr', 'gw', 'gx'] },
      { label: 'Other (o)', keys: ['or', 'ow', 'ox'] },
    ];
    let html = `<div></div><div class="perm-hdr">Read (4)</div><div class="perm-hdr">Write (2)</div><div class="perm-hdr">Exec (1)</div>`;
    rows.forEach(r => {
      html += `<div class="perm-lbl">${r.label}</div>`;
      r.keys.forEach((k, i) => {
        const ch = ['r', 'w', 'x'][i];
        html += `<label class="perm-cell${permBits[k] ? ' active' : ''}"><input type="checkbox" data-bit="${k}" ${permBits[k] ? 'checked' : ''} /> ${ch}</label>`;
      });
    });
    $('permGrid').innerHTML = html;
    $('permGrid').querySelectorAll('input[data-bit]').forEach(inp => {
      inp.addEventListener('change', () => {
        permBits[inp.dataset.bit] = inp.checked;
        renderPermissions();
      });
    });
    $('bitSuid').checked = permBits.suid;
    $('bitSgid').checked = permBits.sgid;
    $('bitSticky').checked = permBits.sticky;

    const info = E.Permissions.analyze(permBits, isDir);
    if (document.activeElement !== $('permOctal')) $('permOctal').value = info.octal;
    $('permSym').value = info.symbolic;
    $('permCmd').value = `chmod ${info.octal} target`;
    $('permNotes').innerHTML = info.notes.map(n =>
      `<div class="issue-item ${n.sev}"><div>${esc(n.msg)}</div></div>`
    ).join('') || '<div class="small muted">Custom permission combination.</div>';
  }

  function renderUmask() {
    const res = E.Permissions.calcUmask($('umaskInput').value);
    $('umaskFileOct').textContent = '0' + res.fileOct;
    $('umaskFileSym').textContent = res.fileSym;
    $('umaskDirOct').textContent = '0' + res.dirOct;
    $('umaskDirSym').textContent = res.dirSym;
    $('umaskExplain').textContent = [
      `umask  : 0${res.umask.slice(-3)}  (bin ${res.maskBin})`,
      `~umask :        (bin ${( ~res.umaskVal & 0o777 ).toString(2).padStart(9, '0')})`,
      ``,
      `FILE : 0666 & ~0${res.umask.slice(-3)} = 0${res.fileOct} (${res.fileSym})`,
      `       110110110 & ${( ~res.umaskVal & 0o777 ).toString(2).padStart(9, '0')} = ${res.fileBin}`,
      `DIR  : 0777 & ~0${res.umask.slice(-3)} = 0${res.dirOct} (${res.dirSym})`,
      `       111111111 & ${( ~res.umaskVal & 0o777 ).toString(2).padStart(9, '0')} = ${res.dirBin}`,
    ].join('\n');
  }

  function initPerms() {
    $('permIsDir').addEventListener('change', renderPermissions);
    [['bitSuid', 'suid'], ['bitSgid', 'sgid'], ['bitSticky', 'sticky']].forEach(([id, key]) => {
      $(id).addEventListener('change', (e) => { permBits[key] = e.target.checked; renderPermissions(); });
    });
    $('permOctal').addEventListener('input', (e) => {
      if (/^[0-7]{3,4}$/.test(e.target.value.trim())) {
        permBits = E.Permissions.octalToBits(e.target.value.trim());
        renderPermissions();
      }
    });
    document.querySelectorAll('#view-perms .chip[data-oct]').forEach(c => {
      c.addEventListener('click', () => {
        permBits = E.Permissions.octalToBits(c.dataset.oct);
        $('permOctal').value = c.dataset.oct;
        $('permIsDir').checked = c.dataset.oct === '1777';
        renderPermissions();
      });
    });
    $('umaskInput').addEventListener('input', renderUmask);
    document.querySelectorAll('#view-perms .chip[data-umask]').forEach(c => {
      c.addEventListener('click', () => { $('umaskInput').value = c.dataset.umask; renderUmask(); });
    });
    renderPermissions();
    renderUmask();
  }

  /* --------------------------------------------------------------------------
     LAB 6: CRON EXPRESSION BUILDER & NEXT 8 RUNS
     -------------------------------------------------------------------------- */
  function fmtRel(target, now) {
    const min = Math.round((target - now) / 60000);
    if (min < 60) return `in ${min}m`;
    const h = Math.floor(min / 60);
    if (h < 48) return `in ${h}h ${min % 60}m`;
    return `in ${Math.floor(h / 24)}d ${h % 24}h`;
  }

  function syncCronFieldsFromFull() {
    const parts = $('cronFull').value.trim().split(/\s+/);
    if (parts.length === 5) {
      $('cronMin').value = parts[0];
      $('cronHour').value = parts[1];
      $('cronDom').value = parts[2];
      $('cronMon').value = parts[3];
      $('cronDow').value = parts[4];
    }
    renderCron();
  }

  function syncCronFullFromFields() {
    $('cronFull').value = [$('cronMin').value, $('cronHour').value, $('cronDom').value, $('cronMon').value, $('cronDow').value].map(s => s.trim() || '*').join(' ');
    renderCron();
  }

  function renderCron() {
    const expr = $('cronFull').value.trim();
    const tbody = $('cronRunsTbl').querySelector('tbody');
    try {
      const desc = E.Cron.describeCron(expr);
      const now = new Date();
      const runs = E.Cron.nextCronRuns(expr, 8, now);
      $('cronValidTag').textContent = 'VALID';
      $('cronValidTag').className = 'tag ok';
      $('cronDesc').className = 'callout ok';
      $('cronDesc').innerHTML = `<strong>Schedule:</strong> ${esc(desc)}`;
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      tbody.innerHTML = runs.map((dt, i) => `
        <tr>
          <td class="muted">${i + 1}</td>
          <td class="text-accent">${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}:00</td>
          <td>${days[dt.getDay()]}</td>
          <td class="muted">${fmtRel(dt, now)}</td>
        </tr>`).join('') || '<tr><td colspan="4" class="muted">No runs found within next 12 months.</td></tr>';
    } catch (err) {
      $('cronValidTag').textContent = 'INVALID';
      $('cronValidTag').className = 'tag err';
      $('cronDesc').className = 'callout err';
      $('cronDesc').textContent = err.message;
      tbody.innerHTML = '';
    }
  }

  function initCron() {
    $('cronPresets').innerHTML = E.Cron.PRESETS.map(p =>
      `<button class="chip" data-expr="${esc(p.expr)}">${esc(p.label)}</button>`
    ).join('');
    $('cronPresets').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { $('cronFull').value = b.dataset.expr; syncCronFieldsFromFull(); });
    });
    $('cronFull').addEventListener('input', syncCronFieldsFromFull);
    ['cronMin', 'cronHour', 'cronDom', 'cronMon', 'cronDow'].forEach(id => $(id).addEventListener('input', syncCronFullFromFields));
    $('cronTzNote').textContent = `Timezone: ${Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'}`;
    renderCron();
  }

  /* --------------------------------------------------------------------------
     LAB 7: NGINX REVERSE PROXY & TLS
     -------------------------------------------------------------------------- */
  function runNginx(reqCount = 1) {
    const res = E.Nginx.simulateRequest({
      scheme: $('nxScheme').value,
      path: $('nxPath').value.trim() || '/',
      httpsRedirect: $('nxRedirect').checked,
      rateLimit: $('nxRate').checked,
      gzip: $('nxGzip').checked,
      cors: $('nxCors').checked,
      api1Up: $('nxApi1').checked,
      api2Up: $('nxApi2').checked,
      reqCount,
    });
    const st = $('nxStatusTag');
    st.textContent = `${res.status} ${res.statusText}`;
    st.className = `tag ${res.status < 300 ? 'ok' : res.status < 400 ? 'warn' : 'err'}`;
    $('nxLatency').textContent = `${res.totalMs} ms total`;

    const matchedId = res.matched?.rule?.id;
    $('nxRules').innerHTML = E.Nginx.RULES.map(r => `
      <div class="nginx-rule${r.id === matchedId ? ' matched' : ''}">
        <span class="tag ${r.modifier === '=' ? 'ok' : r.modifier === '^~' ? 'indigo' : r.modifier.startsWith('~') ? 'purple' : ''}">${esc(r.modifier || 'pfx')}</span>
        <span>${esc(r.pattern)}</span>
        <span class="muted">${esc(r.target)}</span>
      </div>`).join('') + (res.matched ? `<div class="callout ok mt-8"><strong>Match Reason:</strong> ${esc(res.matched.reason)}</div>` : '');

    $('nxTrace').innerHTML = res.trace.map(t => `
      <div class="tl-item ${res.status >= 400 ? 'err' : 'ok'}">
        <div class="tl-title">${esc(t.stage)} <span class="muted small mono">(${t.ms}ms)</span></div>
        <div class="tl-desc mono">${esc(t.detail)}</div>
      </div>`).join('');

    $('nxHeaders').textContent = `HTTP/2 ${res.status} ${res.statusText}\n` +
      Object.entries(res.headers).map(([k, v]) => `${k}: ${v}`).join('\n');
  }

  function initNginx() {
    document.querySelectorAll('#view-nginx .chip[data-path]').forEach(c => {
      c.addEventListener('click', () => { $('nxPath').value = c.dataset.path; runNginx(1); });
    });
    $('btnNxSend').addEventListener('click', () => runNginx(1));
    $('btnNxBurst').addEventListener('click', () => runNginx(2));
    ['nxScheme', 'nxRedirect', 'nxRate', 'nxGzip', 'nxCors', 'nxApi1', 'nxApi2'].forEach(id => $(id).addEventListener('change', () => runNginx(1)));
    $('nxPath').addEventListener('input', () => runNginx(1));
    runNginx(1);
  }

  /* --------------------------------------------------------------------------
     LAB 8: SRE, SLO, BURN RATE & POSTMORTEM
     -------------------------------------------------------------------------- */
  function renderSRE() {
    const slo = E.SRE.calcSLO($('sreSlo').value, $('sreWin').value, $('sreReqs').value);
    const burn = E.SRE.calcBurnRate($('sreSlo').value, $('sreWin').value, $('sreErrRate').value);
    const avail = E.SRE.calcAvailability($('sreMtbf').value, $('sreMttr').value);

    $('sreDown').textContent = slo.allowedDownHuman;
    $('sreDownSub').textContent = `${slo.errorBudgetPct}% error budget (${slo.dailyDownSec}s/day)`;
    $('sreFailReqs').textContent = slo.allowedFailedReqs.toLocaleString();
    $('sreBurn').textContent = `${burn.burnRate}×`;
    $('sreBurn').className = `kpi-value ${burn.severity.startsWith('page') ? 'err' : burn.severity === 'ticket' || burn.severity === 'warn' ? 'warn' : 'ok'}`;
    $('sreExhaust').textContent = `exhausts in ${burn.exhaustHuman} (${burn.pctIn1h}%/h)`;
    $('sreAvail').textContent = `${avail.availabilityPct}%`;
    $('sreNines').textContent = `${avail.nines} nines · ${avail.annualDownHuman}/yr`;

    const box = $('sreAlertBox');
    box.className = `callout ${burn.severity.startsWith('page') ? 'err' : burn.severity === 'ticket' || burn.severity === 'warn' ? 'warn' : 'ok'}`;
    box.innerHTML = `<strong>Alert Policy:</strong> ${esc(burn.action)}`;

    $('pmOut').value = E.SRE.buildPostmortem({
      id: $('pmId').value,
      service: $('pmSvc').value,
      severity: $('pmSev').value,
      duration: $('pmDur').value,
      budgetPct: `${Math.min(100, Math.round(burn.pctIn1h * 20) / 10)}%`,
    });
  }

  function initSRE() {
    document.querySelectorAll('#view-sre .chip[data-slo]').forEach(c => {
      c.addEventListener('click', () => { $('sreSlo').value = c.dataset.slo; renderSRE(); });
    });
    ['sreSlo', 'sreWin', 'sreReqs', 'sreErrRate', 'sreMtbf', 'sreMttr', 'pmId', 'pmSvc', 'pmSev', 'pmDur'].forEach(id => {
      $(id).addEventListener('input', renderSRE);
      $(id).addEventListener('change', renderSRE);
    });
    $('btnCopyPm').addEventListener('click', () => {
      navigator.clipboard?.writeText($('pmOut').value).then(() => toast('Postmortem Markdown copied!'), () => toast('Select text in box to copy', 'warn'));
    });
    renderSRE();
  }

  /* --------------------------------------------------------------------------
     TUTORIAL MODAL (18 Lessons + localStorage progress)
     -------------------------------------------------------------------------- */
  let tutIdx = 0;
  let tutDone = new Set();
  try {
    tutDone = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
  } catch { tutDone = new Set(); }

  function saveTutDone() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(tutDone))); } catch { /* ignore */ }
  }

  function renderTutorial() {
    const lesson = TUT[tutIdx];
    const pct = Math.round((tutDone.size / TUT.length) * 100);
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgText').textContent = `${tutDone.size} / ${TUT.length} done`;
    $('tutProgPct').textContent = `${pct}%`;
    $('tutCounter').textContent = `${tutIdx + 1} / ${TUT.length}`;

    $('tutNav').innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item${i === tutIdx ? ' active' : ''}" data-i="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)} · ${esc(l.readTime)}</span>
      </button>`).join('');
    $('tutNav').querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => { tutIdx = Number(b.dataset.i); renderTutorial(); });
    });

    const isDone = tutDone.has(lesson.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8">
        <span class="tag">${esc(lesson.level)}</span>
        <span class="tag indigo">Lesson ${tutIdx + 1} of ${TUT.length}</span>
        <span class="small muted">${esc(lesson.readTime)} read</span>
      </div>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.body}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer;">
          <input type="checkbox" id="tutCheckDone" ${isDone ? 'checked' : ''} style="accent-color:#34d399;" />
          Mark lesson completed
        </label>
        <span class="small muted">Suggested lab: <strong>${esc(lesson.labLabel)}</strong></span>
      </div>
    `;
    $('tutCheckDone').addEventListener('change', (e) => {
      if (e.target.checked) tutDone.add(lesson.id);
      else tutDone.delete(lesson.id);
      saveTutDone();
      renderTutorial();
    });
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUT.length - 1;
    $('btnTutLab').textContent = `Open ${lesson.labLabel}`;
  }

  $('btnTutorial').addEventListener('click', () => { renderTutorial(); $('tutModal').classList.remove('hidden'); });
  $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
  $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
  $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTutorial(); } });
  $('btnTutLab').addEventListener('click', () => {
    switchView(TUT[tutIdx].labView);
    $('tutModal').classList.add('hidden');
  });

  /* --------------------------------------------------------------------------
     REFERENCE MODAL (? Ref)
     -------------------------------------------------------------------------- */
  function renderRef() {
    const q = $('refSearch').value.trim().toLowerCase();
    const html = REF.map(sec => {
      const rows = sec.rows.filter(r => !q || sec.title.toLowerCase().includes(q) || r.some(cell => String(cell).toLowerCase().includes(q)));
      if (!rows.length) return '';
      return `
        <div>
          <h4 class="ref-section-title">${esc(sec.title)}</h4>
          <div class="table-wrap"><table class="mono-table">
            <thead><tr>${sec.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
            <tbody>${rows.map(r => `<tr>${r.map((cell, ci) => `<td${ci === 0 ? ' class="text-accent"' : ''}>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table></div>
        </div>`;
    }).join('');
    $('refBody').innerHTML = html || '<div class="muted small">No reference entries matched your search.</div>';
  }
  $('btnRef').addEventListener('click', () => { renderRef(); $('refModal').classList.remove('hidden'); $('refSearch').focus(); });
  $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
  $('refSearch').addEventListener('input', renderRef);
  $('btnRefClear').addEventListener('click', () => { $('refSearch').value = ''; renderRef(); });

  /* --------------------------------------------------------------------------
     COMMAND PALETTE (Ctrl+K)
     -------------------------------------------------------------------------- */
  const PAL_ITEMS = [
    { label: 'Lab 1: Linux & Docker Sandbox CLI', cat: 'Lab', act: () => switchView('cli') },
    { label: 'Lab 2: Dockerfile Builder & Layer Cache Analyzer', cat: 'Lab', act: () => switchView('docker') },
    { label: 'Lab 3: Kubernetes Architecture & YAML Validator', cat: 'Lab', act: () => switchView('k8s') },
    { label: 'Lab 4: CI/CD Pipeline & Deployment Strategies', cat: 'Lab', act: () => switchView('cicd') },
    { label: 'Lab 5: Linux Permissions (chmod) & umask', cat: 'Lab', act: () => switchView('perms') },
    { label: 'Lab 6: Cron Expression Builder & Next 8 Runs', cat: 'Lab', act: () => switchView('cron') },
    { label: 'Lab 7: Nginx Reverse Proxy & TLS Lab', cat: 'Lab', act: () => switchView('nginx') },
    { label: 'Lab 8: SRE, SLOs, Error Budgets & Postmortem', cat: 'Lab', act: () => switchView('sre') },
    { label: 'Open Quick Reference (? Ref)', cat: 'Modal', act: () => $('btnRef').click() },
    { label: 'Open DevOps Academy Tutorial (18 lessons)', cat: 'Modal', act: () => $('btnTutorial').click() },
    ...TUT.map((l, i) => ({
      label: `Lesson ${i + 1}: ${l.title}`,
      cat: l.level,
      act: () => { tutIdx = i; renderTutorial(); $('tutModal').classList.remove('hidden'); },
    })),
  ];

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const hits = PAL_ITEMS.filter(it => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q)).slice(0, 14);
    $('palList').innerHTML = hits.map((it, i) =>
      `<button class="pal-item${i === 0 ? ' active' : ''}" data-idx="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`
    ).join('') || '<div class="muted small" style="padding:10px;">No matches.</div>';
    $('palList').querySelectorAll('button').forEach((btn, i) => {
      btn.addEventListener('click', () => {
        $('palModal').classList.add('hidden');
        hits[i].act();
      });
    });
  }

  function openPalette() {
    $('palInput').value = '';
    renderPalette();
    $('palModal').classList.remove('hidden');
    $('palInput').focus();
  }
  $('btnPalette').addEventListener('click', openPalette);
  $('palInput').addEventListener('input', renderPalette);
  $('palInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = $('palList').querySelector('button');
      if (first) first.click();
    }
  });

  // Backdrop click closes modals
  ['tutModal', 'refModal', 'palModal'].forEach(id => {
    $(id).addEventListener('click', (e) => { if (e.target.id === id) $(id).classList.add('hidden'); });
  });

  // Global keyboard shortcuts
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
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (/^[1-8]$/.test(e.key)) {
      switchView(VIEW_ORDER[parseInt(e.key, 10) - 1]);
    }
  });

  // Boot all 8 labs
  initCli();
  initDocker();
  initK8s();
  initCicd();
  initPerms();
  initCron();
  initNginx();
  initSRE();
})();
