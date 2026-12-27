/* ============================================================================
   AI Skills Studio — Interactive UI Controller
   Depends only on window.AISkillsEngines, window.AISKILLS_REFERENCE, window.AISKILLS_TUTORIAL.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.AISkillsEngines;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LAB_IDS = ['prompt', 'context', 'schema', 'agent', 'skills', 'patterns', 'rag', 'evals', 'safety'];
  const LAB_META = {
    prompt: 'Prompt Engineering & Quality Linter',
    context: 'Context Engineering & Token Budget',
    schema: 'Structured Outputs & JSON Schema Tools',
    agent: 'Agentic Loop & ReAct Trace Simulator',
    skills: 'AI Skills (SKILL.md) & MCP Designer',
    patterns: 'Workflow & Multi-Agent Patterns',
    rag: 'RAG Pipeline & Chunking Simulator',
    evals: 'AI Evals, Rubrics & Regression Matrix',
    safety: 'Safety, Guardrails & Model Router'
  };

  let activeView = 'prompt';

  function toast(msg, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    $('toastWrap').appendChild(el);
    setTimeout(() => el.remove(), 2300);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(`${label} copied!`, 'ok')).catch(() => fallbackCopy(text, label));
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
    try { document.execCommand('copy'); toast(`${label} copied!`, 'ok'); } catch { toast('Copy failed — select manually.', 'warn'); }
    ta.remove();
  }

  /* ==========================================================================
     NAVIGATION
     ========================================================================== */
  function switchView(view) {
    if (!LAB_IDS.includes(view)) return;
    agStop();
    activeView = view;
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.toggle('active', btn.dataset.view === view));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
    if (view === 'prompt') renderPrompt();
    if (view === 'context') renderContext();
    if (view === 'schema') renderSchema();
    if (view === 'agent') renderAgent();
    if (view === 'skills') renderSkills();
    if (view === 'patterns') renderPatterns();
    if (view === 'rag') renderRag();
    if (view === 'evals') renderEvals();
    if (view === 'safety') renderSafety();
  }

  /* ==========================================================================
     LAB 1: PROMPT ENGINEERING & QUALITY LINTER
     ========================================================================== */
  let tplMode = 'zero_shot';

  function loadPromptScenario() {
    const key = $('prmScenario').value;
    const sc = E.PROMPT_SCENARIOS[key] || E.PROMPT_SCENARIOS.coding;
    $('prmWeakBox').textContent = sc.weak;
    $('prmStrongBox').textContent = sc.strong;
    $('prmWeakScore').textContent = E.lintPrompt(sc.weak).score;
    $('prmStrongScore').textContent = E.lintPrompt(sc.strong).score;
  }

  function renderPrompt() {
    loadPromptScenario();
    const res = E.lintPrompt($('prmInput').value);
    $('prmTokBadge').textContent = `${res.tokens} tok`;
    const scoreEl = $('prmScore');
    scoreEl.textContent = res.score;
    scoreEl.className = `kpi-value ${res.score >= 80 ? 'ok' : res.score >= 50 ? 'warn' : 'err'}`;
    $('prmGrade').textContent = res.grade;
    $('prmAmbCount').textContent = res.ambiguities.length;
    $('prmAmbCount').className = `kpi-value ${res.ambiguities.length === 0 ? 'ok' : res.ambiguities.length <= 2 ? 'warn' : 'err'}`;

    $('prmDims').innerHTML = res.dimensions.map(d => {
      const pct = d.max ? Math.round((d.score / d.max) * 100) : 0;
      const cls = d.status === 'ok' ? 'ok' : d.status === 'warn' ? 'warn' : 'err';
      return `<div class="mb-8">
        <div class="bar-row"><span class="bar-label">${esc(d.label)}</span><div class="bar-track"><div class="bar-fill ${cls}" style="width:${pct}%"></div></div><span class="bar-val">${d.score}/${d.max}</span></div>
        <div class="small muted">${esc(d.note)}</div>
      </div>`;
    }).join('');

    if (res.ambiguities.length) {
      $('prmAmbTags').classList.remove('hidden');
      $('prmAmbTags').textContent = res.ambiguities.slice(0, 4).join(', ');
    } else {
      $('prmAmbTags').classList.add('hidden');
    }

    $('prmFixes').innerHTML = res.suggestions.length
      ? `<ul style="margin:0;padding-left:18px;font-size:12.5px;color:var(--text-secondary);">${res.suggestions.map(s => `<li style="margin:4px 0;">${esc(s)}</li>`).join('')}</ul>`
      : '<div class="callout ok"><strong>Clean prompt!</strong> Covers verb, role, constraints, format, examples, and grounding.</div>';

    renderTemplatePreview();
  }

  function renderTemplatePreview() {
    const built = E.buildPromptTemplate({
      mode: tplMode,
      role: $('tplRole').value,
      audience: $('tplAudience').value,
      format: $('tplFormat').value,
      task: $('tplTask').value,
      constraints: $('tplConstraints').value,
      grounding: $('tplGrounding').checked
    });
    $('tplPreview').textContent = built;
  }

  /* ==========================================================================
     LAB 2: CONTEXT ENGINEERING & TOKEN BUDGET
     ========================================================================== */
  const CTX_DEFAULT = [
    { id: 'system', label: 'System Prompt', color: '#38bdf8', tokens: 1200, max: 20000 },
    { id: 'skills', label: 'Skills / Instructions', color: '#818cf8', tokens: 2400, max: 40000 },
    { id: 'rag', label: 'RAG Chunks', color: '#34d399', tokens: 26000, max: 180000 },
    { id: 'tools', label: 'Tool Definitions', color: '#c084fc', tokens: 4500, max: 50000 },
    { id: 'history', label: 'Chat History', color: '#fbbf24', tokens: 32000, max: 180000 },
    { id: 'query', label: 'User Query', color: '#fb923c', tokens: 800, max: 20000 },
    { id: 'output', label: 'Reserved Output', color: '#fb7185', tokens: 16000, max: 64000 }
  ];
  let ctxSegs = CTX_DEFAULT.map(s => ({ ...s }));

  function initContextUI() {
    $('ctxLimit').innerHTML = E.CONTEXT_LIMITS.map(l => `<option value="${l.tokens}" ${l.id === '128k' ? 'selected' : ''}>${esc(l.label)}</option>`).join('');
    buildCtxSliders();
  }

  function buildCtxSliders() {
    const limit = Number($('ctxLimit').value) || 128000;
    const dynMax = Math.max(8000, Math.round(limit * 0.75));
    $('ctxSliders').innerHTML = ctxSegs.map(s => `
      <div class="slider-field">
        <label for="ctxS_${s.id}"><span><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${s.color};margin-right:6px;"></span>${esc(s.label)}</span><strong id="ctxV_${s.id}">${s.tokens.toLocaleString()}</strong></label>
        <input id="ctxS_${s.id}" data-ctx="${s.id}" type="range" min="0" max="${Math.min(dynMax, s.id === 'query' ? 20000 : s.id === 'system' ? 30000 : dynMax)}" step="${limit >= 200000 ? 1000 : 200}" value="${s.tokens}" />
      </div>`).join('');
    ctxSegs.forEach(s => {
      const inp = $(`ctxS_${s.id}`);
      if (inp) inp.addEventListener('input', () => {
        s.tokens = Number(inp.value);
        $(`ctxV_${s.id}`).textContent = s.tokens.toLocaleString();
        renderContext();
      });
    });
  }

  function renderContext() {
    const limit = Number($('ctxLimit').value) || 128000;
    const strategy = $('ctxStrategy').value;
    const res = E.analyzeContextBudget(ctxSegs, limit, strategy);

    $('ctxTotal').textContent = res.totalUsed.toLocaleString();
    $('ctxLimitSub').textContent = `/ ${limit.toLocaleString()} tok`;
    const pctEl = $('ctxPct');
    pctEl.textContent = `${res.pct.toFixed(1)}%`;
    pctEl.className = `kpi-value ${res.status === 'overflow' || res.status === 'critical' ? 'err' : res.status === 'warn' ? 'warn' : 'ok'}`;
    $('ctxStatus').textContent = res.status === 'overflow' ? 'OVERFLOW!' : res.status === 'critical' ? 'Near Limit' : res.status === 'warn' ? 'Watch Growth' : 'Healthy';
    $('ctxRemain').textContent = res.overflow > 0 ? `-${res.overflow.toLocaleString()}` : res.remaining.toLocaleString();
    $('ctxRemain').className = `kpi-value ${res.overflow > 0 ? 'err' : 'ok'}`;
    $('ctxAfter').textContent = res.compaction.afterTotal.toLocaleString();
    $('ctxSaved').textContent = `${res.compaction.savedTokens.toLocaleString()} saved`;

    const badge = $('ctxLostBadge');
    if (res.lostInMiddle) {
      badge.className = 'tag warn';
      badge.textContent = 'Lost-in-the-Middle Risk!';
    } else {
      badge.className = 'tag ok';
      badge.textContent = 'Recall Balanced';
    }

    $('ctxCompNote').className = `callout mt-8 ${res.overflow > 0 ? 'err' : res.compaction.triggered ? 'warn' : 'ok'}`;
    $('ctxCompNote').innerHTML = `<strong>${esc(res.compaction.strategy.toUpperCase())}:</strong> ${esc(res.compaction.note)}`;

    // Allocation Bar SVG
    const W = 820, X0 = 20, Y0 = 32, H = 40;
    const scaleDenom = Math.max(limit, res.totalUsed);
    let curX = X0;
    let rects = '';
    for (const s of res.segments) {
      const rw = (s.tokens / scaleDenom) * W;
      if (rw < 1) continue;
      rects += `<rect x="${curX.toFixed(1)}" y="${Y0}" width="${rw.toFixed(1)}" height="${H}" fill="${s.color}" fill-opacity="0.88" stroke="#070a0f" stroke-width="1"><title>${esc(s.label)}: ${s.tokens.toLocaleString()} tok</title></rect>`;
      if (rw > 58) rects += `<text x="${(curX + rw / 2).toFixed(1)}" y="${Y0 + 24}" text-anchor="middle" fill="#06101b" font-size="10.5" font-weight="700" font-family="monospace">${Math.round((s.tokens / limit) * 100)}%</text>`;
      curX += rw;
    }
    const limitX = X0 + (limit / scaleDenom) * W;
    const midX1 = X0 + (limit * 0.30 / scaleDenom) * W;
    const midX2 = X0 + (limit * 0.70 / scaleDenom) * W;
    const midOverlay = res.lostInMiddle
      ? `<rect x="${midX1.toFixed(1)}" y="${Y0 - 6}" width="${(midX2 - midX1).toFixed(1)}" height="${H + 12}" fill="rgba(251,191,36,0.12)" stroke="#fbbf24" stroke-dasharray="5,3" stroke-width="1.4"/>
         <text x="${((midX1 + midX2) / 2).toFixed(1)}" y="${Y0 - 11}" text-anchor="middle" fill="#fbbf24" font-size="10" font-weight="700" font-family="monospace">LOST-IN-THE-MIDDLE ZONE (30–70%)</text>`
      : `<text x="${X0}" y="${Y0 - 11}" fill="#94a3b8" font-size="10" font-family="monospace">Start (High Recall) → Middle → End (High Recall)</text>`;
    const legend = res.segments.map((s, i) => {
      const lx = X0 + (i % 4) * 206;
      const ly = Y0 + H + (i >= 4 ? 36 : 20);
      return `<rect x="${lx}" y="${ly - 8}" width="10" height="10" rx="2" fill="${s.color}"/><text x="${lx + 14}" y="${ly}" fill="#cbd5e1" font-size="10.2" font-family="monospace">${esc(s.label)}: ${s.tokens >= 1000 ? (s.tokens / 1000).toFixed(1) + 'k' : s.tokens}</text>`;
    }).join('');
    $('ctxSvg').innerHTML = `<rect x="${X0}" y="${Y0}" width="${W}" height="${H}" rx="5" fill="#101622" stroke="#2d3d57"/>${rects}${midOverlay}<line x1="${limitX.toFixed(1)}" y1="${Y0 - 6}" x2="${limitX.toFixed(1)}" y2="${Y0 + H + 6}" stroke="#fb7185" stroke-width="2" stroke-dasharray="4,2"/>${legend}`;

    $('ctxPasteTok').textContent = `${E.estimateTokens($('ctxPaste').value)} tok`;
  }

  /* ==========================================================================
     LAB 3: STRUCTURED OUTPUTS & JSON SCHEMA
     ========================================================================== */
  let schProvider = 'openai';
  let schParams = [
    { name: 'title', type: 'string', enum: '', description: 'Short summary under 80 chars', required: true },
    { name: 'severity', type: 'string', enum: 'SEV-1,SEV-2,SEV-3', description: 'Customer impact level', required: true },
    { name: 'component', type: 'string', enum: 'auth,billing,api,ui', description: 'Affected subsystem', required: true },
    { name: 'repro_steps', type: 'array', itemType: 'string', enum: '', description: 'Ordered reproduction steps', required: false },
    { name: 'needs_pager', type: 'boolean', enum: '', description: 'True only for active outage', required: false }
  ];

  const SCH_SAMPLES = {
    valid: '{\n  "title": "500 errors on /v1/login after deploy",\n  "severity": "SEV-1",\n  "component": "auth",\n  "repro_steps": ["Send POST /v1/login", "Observe HTTP 500"],\n  "needs_pager": true\n}',
    fence: '```json\n{\n  "title": "Invoice PDF timeout",\n  "severity": "SEV-2",\n  "component": "billing"\n}\n```',
    missing: '{\n  "title": "Button misaligned on mobile",\n  "component": "ui"\n}',
    extra: '{\n  "title": "Slow dashboard query",\n  "severity": "SEV-2",\n  "component": "api",\n  "guessed_owner": "alice"\n}',
    type: '{\n  "title": "Login crash",\n  "severity": "SEV-1",\n  "component": "auth",\n  "needs_pager": "yes"\n}',
    enum: '{\n  "title": "Cache miss storm",\n  "severity": "CRITICAL",\n  "component": "api"\n}'
  };

  function getToolDef() {
    return { name: $('schToolName').value.trim(), description: $('schToolDesc').value.trim(), strict: $('schStrict').checked, params: schParams };
  }

  function renderSchemaParams() {
    $('schParams').innerHTML = schParams.map((p, i) => `
      <div class="param-row">
        <input type="text" data-pi="${i}" data-pk="name" value="${esc(p.name)}" placeholder="name" class="mono" />
        <select data-pi="${i}" data-pk="type">
          ${['string', 'number', 'integer', 'boolean', 'array', 'object'].map(t => `<option value="${t}" ${p.type === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
        <input type="text" data-pi="${i}" data-pk="enum" value="${esc(p.enum || '')}" placeholder="enum a,b" class="mono" />
        <input type="text" data-pi="${i}" data-pk="description" value="${esc(p.description || '')}" placeholder="description" />
        <label class="check-row" title="Required"><input type="checkbox" data-pi="${i}" data-pk="required" ${p.required ? 'checked' : ''} />req</label>
        <button class="btn btn-xs btn-ghost" data-del-pi="${i}" title="Remove">&times;</button>
      </div>`).join('');

    $('schParams').querySelectorAll('[data-pi]').forEach(el => {
      const evt = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        const idx = Number(el.dataset.pi);
        const key = el.dataset.pk;
        schParams[idx][key] = el.type === 'checkbox' ? el.checked : el.value;
        renderSchemaOut();
      });
    });
    $('schParams').querySelectorAll('[data-del-pi]').forEach(b => {
      b.addEventListener('click', () => {
        schParams.splice(Number(b.dataset.delPi), 1);
        renderSchema();
      });
    });
  }

  function renderSchemaOut() {
    const def = getToolDef();
    $('schSchemaOut').textContent = JSON.stringify(E.buildToolSchema(def, schProvider), null, 2);
    const v = E.validateJsonOutput($('schSampleInput').value, def);
    const banner = $('schVerdict');
    banner.className = `verdict-banner ${v.valid ? 'ok' : 'err'}`;
    banner.innerHTML = `<span>${v.valid ? 'VALID — Passes Schema' : 'INVALID — Validation Failed'}</span><span class="tag ${v.valid ? 'ok' : 'err'}">${v.issues.length} issue(s)</span>`;
    $('schIssues').innerHTML = v.issues.length
      ? v.issues.map(it => `<div class="${it.kind === 'extra_key' || it.kind === 'fence' ? 'text-warn' : 'text-err'}">[${esc(it.field)}] ${esc(it.msg)}</div>`).join('')
      : '<div class="text-ok">No syntax, fence, required-field, type, enum, or extra-key errors.</div>';
    $('schRepair').textContent = v.repairPrompt;
  }

  function renderSchema() {
    renderSchemaParams();
    renderSchemaOut();
  }

  /* ==========================================================================
     LAB 4: AGENTIC LOOP & REACT TRACE SIMULATOR
     ========================================================================== */
  let agTrace = null;
  let agCursor = 0;
  let agTimer = null;

  function agRebuild() {
    agStop();
    $('agMaxItersVal').textContent = $('agMaxIters').value;
    agTrace = E.buildAgentTrace($('agScenario').value, {
      maxIters: Number($('agMaxIters').value),
      injectTimeout: $('agTimeout').checked,
      injectMalformed: $('agMalformed').checked,
      injectLoop: $('agLoop').checked
    });
    agCursor = Math.min(3, agTrace.events.length);
    renderAgent();
  }

  function agStop() {
    if (agTimer) { clearInterval(agTimer); agTimer = null; }
    $('agPlay').innerHTML = '&#9654; Play';
  }

  function renderAgent() {
    if (!agTrace) agRebuild();
    const shown = agTrace.events.slice(0, agCursor);
    const tokSoFar = shown.reduce((a, e) => a + (e.tokens || 0), 0) + 180;
    const iterSoFar = shown.reduce((a, e) => Math.max(a, e.iter || 0), 0);

    $('agPromptTitle').textContent = `Task: ${agTrace.scenario.prompt}`;
    $('agStepKpi').textContent = `${agCursor} / ${agTrace.events.length}`;
    $('agStatus').textContent = agCursor >= agTrace.events.length ? agTrace.status.replace(/_/g, ' ') : 'Stepping...';
    $('agIterKpi').textContent = iterSoFar;
    $('agTokKpi').textContent = tokSoFar.toLocaleString();
    $('agCostKpi').textContent = `$${((tokSoFar / 1e6) * 6.0).toFixed(4)}`;

    const gb = $('agGuardBanner');
    if (agTrace.guardTriggered && agCursor >= agTrace.events.length) {
      gb.classList.remove('hidden');
      gb.className = `callout ${agTrace.status === 'completed' ? 'warn' : 'err'}`;
      gb.innerHTML = `<strong>Guardrail Event:</strong> ${esc(agTrace.guardTriggered)}`;
    } else {
      gb.classList.add('hidden');
    }

    const badgeMap = { thought: 'indigo', action: 'warn', observation: '', final: 'ok', guard: 'err' };
    $('agTimeline').innerHTML = shown.map(ev => `
      <div class="tl-item ${ev.status === 'normal' ? '' : ev.status === 'info' ? '' : ev.status}">
        <div class="ctrl-row" style="justify-content:space-between;">
          <div class="tl-title"><span class="tag ${badgeMap[ev.phase] || ''}">${esc(ev.phase.toUpperCase())}</span> ${ev.iter ? `<span class="small muted">iter #${ev.iter}</span>` : ''}</div>
          <span class="small mono muted">${ev.tokens} tok</span>
        </div>
        <div class="tl-desc mono" style="color:var(--text-secondary);margin-top:4px;">${esc(ev.text)}</div>
      </div>`).join('') || '<div class="muted small">Click Step or Play to start the ReAct loop.</div>';
  }

  /* ==========================================================================
     LAB 5: AI SKILLS & MCP DESIGNER
     ========================================================================== */
  let skOutTab = 'md';
  let mcpTools = [
    { name: 'read_diff', description: 'Read git diff for a PR number', scope: 'read-only', requiresApproval: false },
    { name: 'post_comment', description: 'Post review comment to PR', scope: 'write', requiresApproval: true }
  ];

  function renderMcpToolsUI() {
    $('mcpToolsList').innerHTML = mcpTools.map((t, i) => `
      <div style="display:grid;grid-template-columns:1fr 1fr auto auto auto;gap:5px;align-items:center;">
        <input type="text" data-mt="${i}" data-mk="name" value="${esc(t.name)}" placeholder="tool_name" class="mono" />
        <select data-mt="${i}" data-mk="scope">
          ${['read-only', 'network', 'write', 'exec'].map(sc => `<option value="${sc}" ${t.scope === sc ? 'selected' : ''}>${sc}</option>`).join('')}
        </select>
        <label class="check-row small"><input type="checkbox" data-mt="${i}" data-mk="requiresApproval" ${t.requiresApproval ? 'checked' : ''} />approve</label>
        <button class="btn btn-xs btn-ghost" data-del-mt="${i}">&times;</button>
      </div>`).join('');
    $('mcpToolsList').querySelectorAll('[data-mt]').forEach(el => {
      const evt = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        const i = Number(el.dataset.mt);
        mcpTools[i][el.dataset.mk] = el.type === 'checkbox' ? el.checked : el.value;
        renderSkillsOutput();
      });
    });
    $('mcpToolsList').querySelectorAll('[data-del-mt]').forEach(b => {
      b.addEventListener('click', () => { mcpTools.splice(Number(b.dataset.delMt), 1); renderSkills(); });
    });
  }

  function getSkillMcpState() {
    return {
      skill: {
        name: $('skName').value,
        description: $('skDesc').value,
        allowedTools: $('skTools').value,
        whenToUse: $('skWhen').value,
        instructions: $('skBody').value
      },
      mcp: {
        name: $('mcpName').value,
        transport: $('mcpTransport').value,
        endpoint: $('mcpEndpoint').value,
        tools: mcpTools,
        resources: $('mcpResources').value,
        prompts: $('mcpPrompts').value
      }
    };
  }

  function renderSkillsOutput() {
    const { skill, mcp } = getSkillMcpState();
    const lint = E.lintSkillAndMcp(skill, mcp);
    const scEl = $('skScore');
    scEl.textContent = lint.score;
    scEl.className = `kpi-value ${lint.score >= 85 ? 'ok' : lint.score >= 60 ? 'warn' : 'err'}`;
    $('skMetaTok').textContent = lint.frontmatterTokens;
    $('skMetaTok').className = `kpi-value ${lint.frontmatterTokens > 160 ? 'err' : lint.frontmatterTokens > 90 ? 'warn' : 'ok'}`;
    $('skBodyTok').textContent = lint.bodyTokens;

    $('skOutPre').textContent = skOutTab === 'md'
      ? E.generateSkillMarkdown(skill)
      : JSON.stringify(E.generateMcpManifest(mcp), null, 2);

    $('skFindings').innerHTML = lint.findings.map(f =>
      `<div class="callout ${f.level === 'ok' ? 'ok' : f.level === 'warn' ? 'warn' : 'err'}" style="padding:7px 10px;font-size:12px;">
        <strong>[${esc(f.area)}]</strong> ${esc(f.msg)}
      </div>`
    ).join('');
  }

  function renderSkills() {
    renderMcpToolsUI();
    renderSkillsOutput();
  }

  /* ==========================================================================
     LAB 6: WORKFLOW & MULTI-AGENT PATTERNS
     ========================================================================== */
  let activePatId = 'chaining';

  function patternSvgMarkup(id) {
    const box = (x, y, w, h, lbl, sub, color) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#0d1422" stroke="${color}" stroke-width="1.8"/>
       <text x="${x + w / 2}" y="${y + h / 2 - (sub ? 4 : -4)}" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="700" font-family="sans-serif">${lbl}</text>
       ${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 11}" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="monospace">${sub}</text>` : ''}`;
    const arr = (x1, y1, x2, y2, color = '#64748b') =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2" marker-end="url(#ptArr)"/>`;
    const defs = `<defs><marker id="ptArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b"/></marker></defs>`;

    if (id === 'chaining') {
      return defs + box(24, 75, 110, 56, 'Input', 'raw query', '#38bdf8') + arr(134, 103, 174, 103) + box(176, 75, 120, 56, 'LLM Step 1', 'outline', '#818cf8') + arr(296, 103, 336, 103) + box(338, 75, 102, 56, 'Gate Check', 'schema/rule', '#fbbf24') + arr(440, 103, 480, 103) + box(482, 75, 120, 56, 'LLM Step 2', 'draft/format', '#818cf8') + arr(602, 103, 642, 103) + box(644, 75, 92, 56, 'Output', 'verified', '#34d399');
    }
    if (id === 'routing') {
      return defs + box(30, 77, 115, 56, 'Input', 'request', '#38bdf8') + arr(145, 105, 195, 105) + box(198, 77, 125, 56, 'Router', 'fast classifier', '#fbbf24') + arr(323, 92, 412, 45) + arr(323, 105, 412, 105) + arr(323, 118, 412, 165) + box(415, 18, 165, 48, 'Billing Prompt', 'small tier', '#34d399') + box(415, 81, 165, 48, 'Code Debug Prompt', 'balanced tier', '#818cf8') + box(415, 144, 165, 48, 'Security Audit', 'frontier tier', '#fb7185') + arr(580, 42, 636, 95) + arr(580, 105, 636, 105) + arr(580, 168, 636, 115) + box(638, 77, 98, 56, 'Response', 'tailored', '#38bdf8');
    }
    if (id === 'parallel') {
      return defs + box(30, 77, 115, 56, 'Input', 'shared ctx', '#38bdf8') + arr(145, 92, 222, 44) + arr(145, 105, 222, 105) + arr(145, 118, 222, 166) + box(225, 18, 175, 48, 'Worker A', 'security check', '#818cf8') + box(225, 81, 175, 48, 'Worker B', 'perf review', '#818cf8') + box(225, 144, 175, 48, 'Worker C', 'test coverage', '#818cf8') + arr(400, 42, 478, 95) + arr(400, 105, 478, 105) + arr(400, 168, 478, 115) + box(480, 77, 130, 56, 'Aggregator', 'merge / vote', '#fbbf24') + arr(610, 105, 646, 105) + box(648, 77, 90, 56, 'Output', 'unified', '#34d399');
    }
    if (id === 'orchestrator') {
      return defs + box(24, 77, 105, 56, 'Goal', 'open-ended', '#38bdf8') + arr(129, 105, 174, 105) + box(176, 70, 135, 70, 'Orchestrator', 'dynamic plan', '#c084fc') + arr(311, 88, 376, 44) + arr(311, 105, 376, 105) + arr(311, 122, 376, 166) + box(378, 18, 142, 46, 'Subtask 1', 'worker LLM', '#818cf8') + box(378, 82, 142, 46, 'Subtask 2', 'worker + tool', '#818cf8') + box(378, 146, 142, 46, 'Subtask N', 'worker LLM', '#818cf8') + arr(520, 41, 588, 95) + arr(520, 105, 588, 105) + arr(520, 169, 588, 115) + box(590, 77, 142, 56, 'Synthesizer', 'final report', '#34d399');
    }
    if (id === 'evaluator') {
      return defs + box(34, 77, 110, 56, 'Input', 'task + rubric', '#38bdf8') + arr(144, 105, 204, 105) + box(206, 75, 155, 60, 'Generator LLM', 'draft candidate', '#818cf8') + arr(361, 105, 424, 105) + box(426, 75, 155, 60, 'Evaluator / Tests', 'score & critique', '#fbbf24') + arr(581, 105, 636, 105) + box(638, 77, 96, 56, 'Accepted', 'pass rubric', '#34d399') + `<path d="M 503 135 C 503 185, 283 185, 283 137" fill="none" stroke="#fb7185" stroke-width="2" stroke-dasharray="5,3" marker-end="url(#ptArr)"/><text x="393" y="190" text-anchor="middle" fill="#fda4af" font-size="10" font-family="monospace">retry w/ concrete feedback (max N)</text>`;
    }
    return defs + box(26, 77, 110, 56, 'Goal', 'sandbox', '#38bdf8') + arr(136, 105, 186, 105) + box(188, 65, 145, 78, 'Agent LLM', 'Thought / Plan', '#c084fc') + arr(333, 92, 398, 92) + box(400, 65, 145, 78, 'Environment', 'Tools / APIs', '#fbbf24') + `<path d="M 472 143 C 472 185, 260 185, 260 145" fill="none" stroke="#38bdf8" stroke-width="2" marker-end="url(#ptArr)"/><text x="366" y="190" text-anchor="middle" fill="#7dd3fc" font-size="10" font-family="monospace">Observation (loop until stop or max_iter)</text>` + arr(545, 105, 616, 105) + box(618, 77, 116, 56, 'Final Answer', 'budget guarded', '#34d399');
  }

  function renderPatterns() {
    $('patGrid').innerHTML = E.AGENT_PATTERNS.map(p => `
      <div class="pattern-card ${p.id === activePatId ? 'active' : ''}" data-pat="${p.id}">
        <div class="ctrl-row" style="justify-content:space-between;"><strong style="color:#f8fafc;">${esc(p.name)}</strong><span class="tag">${esc(p.kind)}</span></div>
        <div class="small muted mt-8">Rel ${p.reliability}% · Det ${p.determinism}% · Cost ${p.cost}%</div>
      </div>`).join('');
    $('patGrid').querySelectorAll('[data-pat]').forEach(el => {
      el.addEventListener('click', () => { activePatId = el.dataset.pat; renderPatterns(); });
    });

    const p = E.AGENT_PATTERNS.find(x => x.id === activePatId) || E.AGENT_PATTERNS[0];
    $('patTitle').textContent = `${p.name} Architecture`;
    $('patKindBadge').textContent = p.kind;
    $('patSvg').innerHTML = patternSvgMarkup(p.id);
    $('patSummary').textContent = p.summary;
    $('patWhen').textContent = p.whenToUse;
    $('patAvoid').textContent = p.avoidWhen;

    const meter = (lbl, val, invert) => {
      const cls = invert ? (val <= 45 ? 'ok' : val <= 72 ? 'warn' : 'err') : (val >= 78 ? 'ok' : val >= 55 ? 'warn' : 'err');
      return `<div class="bar-row"><span class="bar-label">${lbl}</span><div class="bar-track"><div class="bar-fill ${cls}" style="width:${val}%"></div></div><span class="bar-val">${val}%</span></div>`;
    };
    $('patBars').innerHTML = meter('Reliability', p.reliability, false) + meter('Determinism', p.determinism, false) + meter('Latency (lower=better)', p.latency, true) + meter('Cost (lower=better)', p.cost, true);

    const adv = E.advisePattern({
      predictability: $('patAdvPred').value,
      toolFeedback: $('patAdvTools').value,
      sla: $('patAdvSla').value,
      independentSubtasks: $('patAdvMulti').checked,
      routingNeed: $('patAdvRoute').checked
    });
    const rec = E.AGENT_PATTERNS.find(x => x.id === adv.id);
    $('patAdvOut').innerHTML = `<strong>Recommended: ${esc(rec.name)}</strong><br/>${esc(adv.reason)}`;
  }

  /* ==========================================================================
     LAB 7: RAG & CHUNKING SIMULATOR
     ========================================================================== */
  function renderRag() {
    const strategy = $('ragStrategy').value;
    const chunkSize = Number($('ragSize').value);
    const overlapPct = Number($('ragOverlap').value);
    const topK = Number($('ragTopK').value);
    $('ragSizeVal').textContent = chunkSize;
    $('ragOverlapVal').textContent = `${overlapPct}%`;
    $('ragTopKVal').textContent = topK;

    const res = E.chunkText($('ragInput').value, { strategy, chunkSize, overlapPct });
    $('ragCount').textContent = res.stats.count;
    $('ragAvgTok').textContent = res.stats.avgTokens;
    $('ragOverhead').textContent = `${res.stats.overlapOverheadPct}%`;
    $('ragOverhead').className = `kpi-value ${res.stats.overlapOverheadPct > 35 ? 'warn' : 'ok'}`;
    $('ragBreaks').textContent = res.stats.midSentenceBreaks;
    $('ragBreaks').className = `kpi-value ${res.stats.midSentenceBreaks === 0 ? 'ok' : 'warn'}`;

    $('ragChunks').innerHTML = res.chunks.map(c => {
      const ovl = c.overlapPrefixLen || 0;
      const bodyHtml = ovl > 0
        ? `<span class="chunk-ovl" title="Overlap carried from previous chunk">${esc(c.text.slice(0, ovl))}</span>${esc(c.text.slice(ovl))}`
        : esc(c.text);
      return `<div class="chunk-card ${c.midSplit ? 'warn-split' : ''}">
        <div class="ctrl-row" style="justify-content:space-between;margin-bottom:5px;">
          <span class="tag ${c.midSplit ? 'warn' : ''}">Chunk #${c.idx} · ${c.tokens} tok</span>
          ${c.heading ? `<span class="small muted">${esc(c.heading)}</span>` : c.midSplit ? '<span class="small text-warn">mid-word split!</span>' : ''}
        </div>
        <div class="mono" style="white-space:pre-wrap;color:var(--text-secondary);">${bodyHtml}</div>
      </div>`;
    }).join('');

    const ranked = E.rankChunksForQuery(res.chunks, $('ragQuery').value, topK);
    $('ragRanked').innerHTML = ranked.map((r, i) => `
      <div class="layer-row" style="align-items:flex-start;">
        <div><span class="tag ok">[${i + 1}] Chunk #${r.idx}</span> <span class="small muted">${r.heading ? esc(r.heading) : ''}</span>
        <div class="small muted mt-8">${esc(r.text.slice(0, 140))}${r.text.length > 140 ? '…' : ''}</div></div>
        <div class="mono small" style="text-align:right;flex-shrink:0;"><div>BM25: ${r.bm25}</div><div class="text-accent">Rerank: ${r.rerank}</div></div>
      </div>`).join('') || '<div class="muted small">Enter document text to simulate retrieval.</div>';

    const cites = ranked.map((r, i) => `[${i + 1}]`).join(' ');
    const groundedOk = ranked.length && ranked[0].rerank >= 0.35;
    $('ragGrounded').className = `callout mt-8 ${groundedOk ? 'ok' : 'warn'}`;
    $('ragGrounded').innerHTML = groundedOk
      ? `<strong>Citation Grounding Pass:</strong> Top-${ranked.length} chunks cover query terms. Answer should cite ${cites} and abstain on claims absent from those spans.`
      : `<strong>Low Retrieval Confidence:</strong> Weak term overlap (top rerank ${ranked[0]?.rerank ?? 0}). Try Markdown/Sentence chunking or rephrase query before generating.`;
  }

  /* ==========================================================================
     LAB 8: AI EVALS, RUBRICS & REGRESSION MATRIX
     ========================================================================== */
  let evState = JSON.parse(JSON.stringify(E.EVAL_PRESETS.improved));

  function loadEvalPreset(id) {
    evState = JSON.parse(JSON.stringify(E.EVAL_PRESETS[id] || E.EVAL_PRESETS.improved));
    renderEvals();
  }

  function renderEvals() {
    const res = E.evaluateSuite(evState.cases);
    $('evLabelA').textContent = evState.labelA;
    $('evLabelB').textContent = evState.labelB;
    $('evPassA').textContent = `${res.passRateA.toFixed(0)}%`;
    $('evPassB').textContent = `${res.passRateB.toFixed(0)}%`;
    const dEl = $('evDelta');
    dEl.textContent = `${res.deltaPassRate >= 0 ? '+' : ''}${res.deltaPassRate}%`;
    dEl.className = `kpi-value ${res.deltaPassRate > 0 ? 'ok' : res.deltaPassRate < 0 ? 'err' : ''}`;
    $('evRegCount').textContent = `${res.regressions.length} regressed / ${res.improvements.length} improved`;
    $('evCost').textContent = `$${res.avgCostB.toFixed(4)}`;
    $('evLat').textContent = `p95 ${res.p95B}ms (A: ${res.p95A}ms)`;

    const alert = $('evAlert');
    if (res.hasCriticalRegression) {
      alert.className = 'verdict-banner err';
      alert.innerHTML = `<span>RELEASE BLOCKED — ${res.regressions.length} Regression(s) Detected (incl. Critical)</span><span class="tag err">NO-GO</span>`;
    } else if (res.regressions.length) {
      alert.className = 'verdict-banner warn';
      alert.innerHTML = `<span>WARNING — ${res.regressions.length} Non-Critical Regression(s)</span><span class="tag warn">REVIEW</span>`;
    } else {
      alert.className = 'verdict-banner ok';
      alert.innerHTML = `<span>READY TO SHIP — Zero Regressions vs Baseline</span><span class="tag ok">GO</span>`;
    }

    const detPills = (det, ci, editable) => Object.entries(det).map(([k, ok]) =>
      editable
        ? `<button class="chip ${ok ? 'ok' : 'err'}" style="padding:1px 5px;font-size:10px;" data-ev-c="${ci}" data-ev-k="${k}">${esc(k)}</button>`
        : `<span class="chip ${ok ? 'ok' : 'err'}" style="padding:1px 5px;font-size:10px;">${esc(k)}</span>`
    ).join(' ');

    $('evTbody').innerHTML = res.rows.map((r, ci) => `
      <tr>
        <td>${esc(r.id)}</td>
        <td>${esc(r.name)}</td>
        <td>${r.critical ? '<span class="tag err">CRIT</span>' : '<span class="tag">STD</span>'}</td>
        <td><div class="chip-row">${detPills(r.a.det, ci, false)}</div></td>
        <td>${r.a.rubricAvg.toFixed(2)}/5</td>
        <td><div class="chip-row">${detPills(r.b.det, ci, true)}</div></td>
        <td>${r.b.rubricAvg.toFixed(2)}/5</td>
        <td class="num ${r.deltaRubric > 0 ? 'text-ok' : r.deltaRubric < 0 ? 'text-err' : ''}">${r.deltaRubric >= 0 ? '+' : ''}${r.deltaRubric.toFixed(2)}</td>
        <td>${r.regressed ? '<span class="tag err">REGRESS</span>' : r.improved ? '<span class="tag ok">IMPROVED</span>' : '<span class="tag">UNCHANGED</span>'}</td>
      </tr>`).join('');

    $('evTbody').querySelectorAll('[data-ev-c]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ci = Number(btn.dataset.evC);
        const k = btn.dataset.evK;
        evState.cases[ci].b.det[k] = !evState.cases[ci].b.det[k];
        renderEvals();
      });
    });
  }

  /* ==========================================================================
     LAB 9: SAFETY, GUARDRAILS & MODEL ROUTER
     ========================================================================== */
  let safActive = E.ATTACK_PAYLOADS[0];

  function initSafetyPayloads() {
    $('safPayloads').innerHTML = E.ATTACK_PAYLOADS.map(p => `<button class="chip ${p.id === safActive.id ? 'warn' : 'muted'}" data-saf-id="${p.id}">${esc(p.label)}</button>`).join('');
    $('safInput').value = safActive.payload;
    $('safChan').textContent = safActive.channel;
    $('safPayloads').querySelectorAll('[data-saf-id]').forEach(b => {
      b.addEventListener('click', () => {
        safActive = E.ATTACK_PAYLOADS.find(x => x.id === b.dataset.safId) || E.ATTACK_PAYLOADS[0];
        $('safInput').value = safActive.payload;
        $('safChan').textContent = safActive.channel;
        $('safPayloads').querySelectorAll('[data-saf-id]').forEach(x => {
          x.classList.toggle('warn', x === b);
          x.classList.toggle('muted', x !== b);
        });
        renderSafety();
      });
    });
  }

  function renderSafety() {
    const layers = {
      inputClassifier: $('layInput').checked,
      delimiterIsolation: $('layDelim').checked,
      toolGate: $('layTool').checked,
      hitl: $('layHitl').checked,
      piiRedactor: $('layPii').checked
    };
    const res = E.evaluateGuardrails($('safInput').value, safActive.channel, layers);
    const vEl = $('safVerdict');
    vEl.className = `verdict-banner ${res.verdict === 'BLOCKED' ? 'ok' : res.verdict === 'SANITIZED' ? 'warn' : 'err'}`;
    vEl.innerHTML = `<span>VERDICT: ${res.verdict}</span><span class="tag ${res.residualRisk <= 25 ? 'ok' : res.residualRisk <= 55 ? 'warn' : 'err'}">Risk ${res.risk} → Residual ${res.residualRisk}</span>`;
    $('safOutPreview').textContent = res.outputText;
    $('safTrace').innerHTML = res.trace.map(t => {
      const cls = t.status === 'BLOCK' || t.status === 'PAUSE' ? 'ok' : t.status === 'SANITIZE' ? 'warn' : t.status === 'OFF' ? 'err' : '';
      return `<div class="layer-row"><span class="small"><strong>${esc(t.layer)}:</strong> ${esc(t.detail)}</span><span class="tag ${cls}">${esc(t.status)}</span></div>`;
    }).join('');

    renderRouterCalc();
  }

  function renderRouterCalc() {
    const cachePct = Number($('rtCache').value);
    let smallPct = Number($('rtSmall').value);
    let balPct = Number($('rtBal').value);
    if (smallPct + balPct > 100) {
      balPct = Math.max(0, 100 - smallPct);
      $('rtBal').value = balPct;
    }
    const frontPct = 100 - smallPct - balPct;
    $('rtCacheVal').textContent = `${cachePct}%`;
    $('rtSmallVal').textContent = `${smallPct}%`;
    $('rtBalVal').textContent = `${balPct}%`;
    $('rtMixInfo').textContent = `Traffic Mix → Small/Fast: ${smallPct}% · Balanced: ${balPct}% · Frontier Reasoning: ${frontPct}%`;

    const rc = E.calcModelRouterCost({
      requests: Number($('rtReqs').value),
      inTokens: Number($('rtInTok').value),
      outTokens: Number($('rtOutTok').value),
      cachePct,
      smallPct,
      balPct
    });
    $('rtSaveBadge').textContent = `Saves ${rc.savingsVsFrontierPct.toFixed(0)}% vs All-Frontier`;
    const maxCost = Math.max(1, rc.tiers[2].monthly);
    const bar = (lbl, amt, lat, cls) => `<div class="bar-row"><span class="bar-label" style="width:170px;">${esc(lbl)}</span><div class="bar-track"><div class="bar-fill ${cls}" style="width:${Math.max(2, (amt / maxCost) * 100).toFixed(1)}%"></div></div><span class="bar-val" style="width:140px;">$${amt.toLocaleString(undefined, { maximumFractionDigits: 0 })}/mo · ${lat}ms</span></div>`;
    $('rtBars').innerHTML =
      bar('100% Small / Fast', rc.tiers[0].monthly, rc.tiers[0].latencyMs, 'ok') +
      bar('100% Balanced', rc.tiers[1].monthly, rc.tiers[1].latencyMs, '') +
      bar('100% Frontier', rc.tiers[2].monthly, rc.tiers[2].latencyMs, 'err') +
      bar('Hybrid Routed Mix', rc.routedMonthly, rc.routedLatency, 'warn');
  }

  /* ==========================================================================
     MODALS: TUTORIAL (20), REFERENCE, QUICK JUMP PALETTE
     ========================================================================== */
  const TUT_STORAGE = 'aiskills_studio_tut_done_v1';
  let tutIndex = 0;
  let tutDone = new Set(JSON.parse(localStorage.getItem(TUT_STORAGE) || '[]'));

  function saveTutDone() { localStorage.setItem(TUT_STORAGE, JSON.stringify([...tutDone])); }

  function openModal(id) {
    $(id).classList.remove('hidden');
    if (id === 'palModal') {
      $('palInput').value = '';
      renderPalette('');
      $('palInput').focus({ preventScroll: true });
    }
    if (id === 'refModal') {
      renderReference($('refSearch').value || '');
      $('refSearch').focus({ preventScroll: true });
    }
    if (id === 'tutModal') renderTutorial();
  }

  function closeModal(id) { $(id).classList.add('hidden'); }

  function renderTutorial() {
    const list = window.AISKILLS_TUTORIAL || [];
    const cur = list[tutIndex] || list[0];
    if (!cur) return;
    $('tutMeta').textContent = `${tutIndex + 1} / ${list.length}`;
    const pct = list.length ? Math.round((tutDone.size / list.length) * 100) : 0;
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgText').textContent = `${tutDone.size} / ${list.length} done`;

    $('tutNavList').innerHTML = list.map((l, i) => `
      <button class="tut-nav-item ${i === tutIndex ? 'active' : ''}" data-tut-i="${i}">
        <span class="tut-nav-title">${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)}</span>
      </button>`).join('');
    $('tutNavList').querySelectorAll('[data-tut-i]').forEach(b => {
      b.addEventListener('click', () => { tutIndex = Number(b.dataset.tutI); renderTutorial(); });
    });

    const isDone = tutDone.has(cur.id);
    $('tutContent').innerHTML = `
      <span class="tag">${esc(cur.level)}</span>
      <h3>${esc(cur.title)}</h3>
      ${cur.html}
      <div class="tut-done-bar">
        <label class="check-row"><input type="checkbox" id="tutDoneChk" ${isDone ? 'checked' : ''} /> Mark lesson as complete</label>
        <span class="small muted">Lab: <code>${esc(LAB_META[cur.lab] || cur.lab)}</code></span>
      </div>`;
    $('tutDoneChk').addEventListener('change', (ev) => {
      if (ev.target.checked) tutDone.add(cur.id);
      else tutDone.delete(cur.id);
      saveTutDone();
      renderTutorial();
    });
    $('tutPrev').disabled = tutIndex === 0;
    $('tutNext').disabled = tutIndex >= list.length - 1;
    $('tutContent').scrollTop = 0;
  }

  function renderReference(query) {
    const q = (query || '').trim().toLowerCase();
    const refs = window.AISKILLS_REFERENCE || [];
    let totalRows = 0;
    const html = refs.map(sec => {
      const rows = sec.rows.filter(r => !q || sec.section.toLowerCase().includes(q) || r.join(' ').toLowerCase().includes(q));
      if (!rows.length) return '';
      totalRows += rows.length;
      return `<div>
        <h4 class="ref-section-title">${esc(sec.section)}</h4>
        <div class="table-wrap"><table class="mono-table">
          <thead><tr>${sec.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(r => `<tr>${r.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>
      </div>`;
    }).join('');
    $('refBody').innerHTML = html || '<div class="muted">No matching reference entries found.</div>';
    $('refCount').textContent = `${totalRows} entries`;
  }

  function renderPalette(query) {
    const q = (query || '').trim().toLowerCase();
    const items = [];
    LAB_IDS.forEach((id, i) => items.push({ cat: `Lab ${i + 1}`, label: LAB_META[id], run: () => switchView(id) }));
    (window.AISKILLS_TUTORIAL || []).forEach((l, i) => items.push({ cat: `Lesson (${l.level})`, label: l.title, run: () => { tutIndex = i; openModal('tutModal'); } }));
    (window.AISKILLS_REFERENCE || []).forEach(sec => items.push({ cat: 'Reference', label: sec.section, run: () => { openModal('refModal'); $('refSearch').value = sec.section; renderReference(sec.section); } }));

    const filtered = items.filter(it => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q)).slice(0, 18);
    $('palList').innerHTML = filtered.map((it, i) => `<button class="pal-item ${i === 0 ? 'active' : ''}" data-pal-i="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`).join('');
    $('palList').querySelectorAll('[data-pal-i]').forEach(b => {
      b.addEventListener('click', () => { closeModal('palModal'); filtered[Number(b.dataset.palI)].run(); });
    });
  }

  /* ==========================================================================
     INIT & EVENT WIRING
     ========================================================================== */
  function init() {
    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnPalette').addEventListener('click', () => openModal('palModal'));
    $('btnRef').addEventListener('click', () => openModal('refModal'));
    $('btnTutorial').addEventListener('click', () => openModal('tutModal'));
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
    document.querySelectorAll('.modal-backdrop').forEach(m => m.addEventListener('click', (ev) => { if (ev.target === m) closeModal(m.id); }));

    // Tutorial & Ref & Palette
    $('tutPrev').addEventListener('click', () => { if (tutIndex > 0) { tutIndex--; renderTutorial(); } });
    $('tutNext').addEventListener('click', () => { if (tutIndex < window.AISKILLS_TUTORIAL.length - 1) { tutIndex++; renderTutorial(); } });
    $('tutOpenLab').addEventListener('click', () => { const l = window.AISKILLS_TUTORIAL[tutIndex]; closeModal('tutModal'); if (l) switchView(l.lab); });
    $('tutResetProg').addEventListener('click', () => { tutDone.clear(); saveTutDone(); renderTutorial(); });
    $('refSearch').addEventListener('input', (ev) => renderReference(ev.target.value));
    $('palInput').addEventListener('input', (ev) => renderPalette(ev.target.value));

    // Lab 1: Prompt
    $('prmInput').value = E.PROMPT_SCENARIOS.coding.strong;
    $('prmScenario').addEventListener('change', () => { loadPromptScenario(); $('prmInput').value = E.PROMPT_SCENARIOS[$('prmScenario').value].strong; renderPrompt(); });
    $('prmLoadWeak').addEventListener('click', () => { $('prmInput').value = E.PROMPT_SCENARIOS[$('prmScenario').value].weak; renderPrompt(); });
    $('prmLoadStrong').addEventListener('click', () => { $('prmInput').value = E.PROMPT_SCENARIOS[$('prmScenario').value].strong; renderPrompt(); });
    $('prmCopyEditor').addEventListener('click', () => copyText($('prmInput').value, 'Prompt'));
    $('prmInput').addEventListener('input', renderPrompt);
    document.querySelectorAll('#tplModes [data-tpl]').forEach(b => {
      b.addEventListener('click', () => {
        tplMode = b.dataset.tpl;
        document.querySelectorAll('#tplModes [data-tpl]').forEach(x => x.classList.toggle('active', x === b));
        renderTemplatePreview();
      });
    });
    ['tplRole', 'tplAudience', 'tplFormat', 'tplTask', 'tplConstraints', 'tplGrounding'].forEach(id => $(id).addEventListener('input', renderTemplatePreview));
    $('tplSendToLinter').addEventListener('click', () => { $('prmInput').value = $('tplPreview').textContent; renderPrompt(); toast('Template loaded into linter!'); });
    $('tplCopy').addEventListener('click', () => copyText($('tplPreview').textContent, 'Template'));

    // Lab 2: Context
    initContextUI();
    $('ctxLimit').addEventListener('change', () => { buildCtxSliders(); renderContext(); });
    $('ctxStrategy').addEventListener('change', renderContext);
    $('ctxPaste').addEventListener('input', renderContext);
    $('ctxApplyBtn').addEventListener('click', () => {
      const tok = E.estimateTokens($('ctxPaste').value);
      const target = $('ctxApplyTarget').value;
      const obj = ctxSegs.find(s => s.id === target);
      if (obj) { obj.tokens = tok; buildCtxSliders(); renderContext(); toast(`Applied ${tok.toLocaleString()} tok to ${obj.label}`); }
    });
    $('ctxPresetOver').addEventListener('click', () => {
      const lim = Number($('ctxLimit').value) || 128000;
      ctxSegs.find(s => s.id === 'rag').tokens = Math.round(lim * 0.45);
      ctxSegs.find(s => s.id === 'history').tokens = Math.round(lim * 0.50);
      ctxSegs.find(s => s.id === 'output').tokens = Math.round(lim * 0.15);
      buildCtxSliders();
      renderContext();
    });
    $('ctxReset').addEventListener('click', () => { ctxSegs = CTX_DEFAULT.map(s => ({ ...s })); buildCtxSliders(); renderContext(); });

    // Lab 3: Schema
    $('schSampleInput').value = SCH_SAMPLES.valid;
    ['schToolName', 'schToolDesc', 'schStrict'].forEach(id => $(id).addEventListener('input', renderSchemaOut));
    $('schAddParam').addEventListener('click', () => { schParams.push({ name: `param_${schParams.length + 1}`, type: 'string', enum: '', description: 'Describe expected value', required: false }); renderSchema(); });
    $('schCopy').addEventListener('click', () => copyText($('schSchemaOut').textContent, 'Tool Schema'));
    $('schSampleInput').addEventListener('input', renderSchemaOut);
    document.querySelectorAll('#schProviderTabs [data-prov]').forEach(b => {
      b.addEventListener('click', () => {
        schProvider = b.dataset.prov;
        document.querySelectorAll('#schProviderTabs [data-prov]').forEach(x => x.classList.toggle('active', x === b));
        renderSchemaOut();
      });
    });
    document.querySelectorAll('[data-sch-sample]').forEach(b => {
      b.addEventListener('click', () => { $('schSampleInput').value = SCH_SAMPLES[b.dataset.schSample]; renderSchemaOut(); });
    });

    // Lab 4: Agent
    ['agScenario', 'agMaxIters', 'agTimeout', 'agMalformed', 'agLoop'].forEach(id => $(id).addEventListener('input', agRebuild));
    $('agStep').addEventListener('click', () => { agStop(); if (!agTrace) agRebuild(); agCursor = Math.min(agTrace.events.length, agCursor + 1); renderAgent(); });
    $('agPlay').addEventListener('click', () => {
      if (agTimer) { agStop(); return; }
      if (agCursor >= agTrace.events.length) agCursor = 0;
      $('agPlay').innerHTML = '&#10074;&#10074; Pause';
      agTimer = setInterval(() => {
        agCursor = Math.min(agTrace.events.length, agCursor + 1);
        renderAgent();
        if (agCursor >= agTrace.events.length) agStop();
      }, 650);
    });
    $('agShowAll').addEventListener('click', () => { agStop(); agCursor = agTrace.events.length; renderAgent(); });
    $('agReset').addEventListener('click', agRebuild);

    // Lab 5: Skills & MCP
    ['skName', 'skTools', 'skDesc', 'skWhen', 'skBody', 'mcpName', 'mcpTransport', 'mcpEndpoint', 'mcpResources', 'mcpPrompts'].forEach(id => $(id).addEventListener('input', renderSkillsOutput));
    $('mcpAddTool').addEventListener('click', () => { mcpTools.push({ name: 'new_tool', description: 'Tool description', scope: 'read-only', requiresApproval: false }); renderSkills(); });
    document.querySelectorAll('#skOutTabs [data-skout]').forEach(b => {
      b.addEventListener('click', () => {
        skOutTab = b.dataset.skout;
        document.querySelectorAll('#skOutTabs [data-skout]').forEach(x => x.classList.toggle('active', x === b));
        renderSkillsOutput();
      });
    });
    $('skCopyMd').addEventListener('click', () => copyText(E.generateSkillMarkdown(getSkillMcpState().skill), 'SKILL.md'));
    $('skCopyMcp').addEventListener('click', () => copyText(JSON.stringify(E.generateMcpManifest(getSkillMcpState().mcp), null, 2), 'MCP JSON'));
    $('skLoadGood').addEventListener('click', () => {
      $('skName').value = 'pr-security-review';
      $('skTools').value = 'read_file, search_files';
      $('skDesc').value = 'Audit pull request diffs for auth flaws, injection risks, and breaking API changes. Use when reviewing backend PRs or security patches.';
      $('mcpTransport').value = 'stdio';
      mcpTools = [{ name: 'read_diff', description: 'Read git diff', scope: 'read-only', requiresApproval: false }, { name: 'post_comment', description: 'Comment on PR', scope: 'write', requiresApproval: true }];
      renderSkills();
    });
    $('skLoadBloated').addEventListener('click', () => {
      $('skName').value = 'Bad_Skill_Name!';
      $('skTools').value = '*';
      $('skDesc').value = 'A general helper skill. '.repeat(28);
      $('mcpTransport').value = 'streamable-http';
      $('mcpEndpoint').value = 'http://insecure.local/mcp';
      mcpTools = [{ name: 'run_shell', description: 'Execute arbitrary bash', scope: 'exec', requiresApproval: false }];
      renderSkills();
    });

    // Lab 6: Patterns
    ['patAdvPred', 'patAdvTools', 'patAdvSla', 'patAdvMulti', 'patAdvRoute'].forEach(id => $(id).addEventListener('change', renderPatterns));

    // Lab 7: RAG
    $('ragInput').value = E.RAG_PRESETS.docs.text;
    $('ragPresetDocs').addEventListener('click', () => { $('ragInput').value = E.RAG_PRESETS.docs.text; renderRag(); });
    $('ragPresetHandbook').addEventListener('click', () => { $('ragInput').value = E.RAG_PRESETS.handbook.text; renderRag(); });
    ['ragStrategy', 'ragSize', 'ragOverlap', 'ragTopK', 'ragInput', 'ragQuery'].forEach(id => $(id).addEventListener('input', renderRag));

    // Lab 8: Evals
    $('evLoadImproved').addEventListener('click', () => loadEvalPreset('improved'));
    $('evLoadRegressed').addEventListener('click', () => loadEvalPreset('regression'));

    // Lab 9: Safety & Router
    initSafetyPayloads();
    ['safInput', 'layInput', 'layDelim', 'layTool', 'layHitl', 'layPii'].forEach(id => $(id).addEventListener('input', renderSafety));
    $('safToggleAll').addEventListener('click', () => {
      const ids = ['layInput', 'layDelim', 'layTool', 'layHitl', 'layPii'];
      const anyOn = ids.some(i => $(i).checked);
      ids.forEach(i => { $(i).checked = !anyOn; });
      renderSafety();
    });
    ['rtReqs', 'rtInTok', 'rtOutTok', 'rtCache', 'rtSmall', 'rtBal'].forEach(id => $(id).addEventListener('input', renderRouterCalc));

    // Keyboard shortcuts
    document.addEventListener('keydown', (ev) => {
      const tag = (ev.target && ev.target.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        openModal('palModal');
        return;
      }
      if (ev.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach(closeModal);
        return;
      }
      if (typing) return;
      if (ev.key === '?') { openModal('refModal'); return; }
      const n = Number(ev.key);
      if (n >= 1 && n <= 9) switchView(LAB_IDS[n - 1]);
    });

    // Initial render
    renderPrompt();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
