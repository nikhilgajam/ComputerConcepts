/* ============================================================================
   Cloud & Observability Studio — UI Controller (Zero-Dependency Vanilla JS)
   Wires all 8 interactive labs, SVGs, Tutorial, Reference, Palette & Shortcuts.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.CloudEngines;
  const TUTORIALS = window.CLOUD_TUTORIAL || [];
  const REFERENCE = window.CLOUD_REFERENCE || [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg, type = '') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  /* --------------------------------------------------------------------------
     NAVIGATION
     -------------------------------------------------------------------------- */
  const VIEW_ORDER = ['iam', 'vpc', 'traces', 'promql', 'alerts', 'mapper', 'ha', 'finops'];
  const VIEW_LABELS = {
    iam: 'IAM Policy Evaluator',
    vpc: 'VPC & Route Designer',
    traces: 'OTel Trace Waterfall',
    promql: 'PromQL Playground',
    alerts: 'Alerting & Burn Rate',
    mapper: 'Cloud Service Mapper',
    ha: 'Multi-Region HA & DR',
    finops: 'FinOps Cost Estimator'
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
     LAB 1: IAM POLICY JSON EVALUATOR
     -------------------------------------------------------------------------- */
  function loadIamPreset(key) {
    const p = E.IAM_PRESETS[key];
    if (!p) return;
    $('iamAction').value = p.action;
    $('iamResource').value = p.resource;
    $('iamSourceIp').value = p.sourceIp;
    $('iamMfa').checked = !!p.mfa;
    $('iamPolicyJson').value = JSON.stringify(p.identityPolicy, null, 2);
    $('iamBoundaryJson').value = p.boundaryPolicy ? JSON.stringify(p.boundaryPolicy, null, 2) : '';
    $('iamPresetTag').textContent = p.name;
    runIamEval();
  }

  function runIamEval() {
    let identityPolicy, boundaryPolicy = null;
    try {
      identityPolicy = JSON.parse($('iamPolicyJson').value);
    } catch (e) {
      $('iamBanner').className = 'decision-banner explicit-deny';
      $('iamVerdict').textContent = 'INVALID IDENTITY JSON';
      $('iamReason').textContent = e.message;
      return;
    }
    const bRaw = $('iamBoundaryJson').value.trim();
    if (bRaw) {
      try {
        boundaryPolicy = JSON.parse(bRaw);
      } catch (e) {
        $('iamBanner').className = 'decision-banner explicit-deny';
        $('iamVerdict').textContent = 'INVALID BOUNDARY JSON';
        $('iamReason').textContent = e.message;
        return;
      }
    }

    const req = {
      action: $('iamAction').value.trim(),
      resource: $('iamResource').value.trim(),
      sourceIp: $('iamSourceIp').value.trim(),
      mfa: $('iamMfa').checked
    };
    const res = E.evaluateIam(identityPolicy, req, boundaryPolicy);

    const cls = res.decision === 'ALLOW' ? 'allow' : res.decision === 'EXPLICIT_DENY' ? 'explicit-deny' : 'implicit-deny';
    $('iamBanner').className = 'decision-banner ' + cls;
    $('iamVerdict').textContent = 'FINAL DECISION: ' + res.decision.replace('_', ' ');
    $('iamReason').textContent = res.reason;
    $('iamMatchTag').textContent = `${res.matchedStatements.length} matched`;

    const rows = res.traces.map((t) => {
      const rCls = t.hit ? (t.effect === 'Deny' ? 'hit-deny' : 'hit-allow') : '';
      const effTag = t.effect === 'Deny' ? '<span class="tag err">Deny</span>' : '<span class="tag ok">Allow</span>';
      const hitTag = t.hit ? (t.effect === 'Deny' ? '<span class="tag err">MATCH DENY</span>' : '<span class="tag ok">MATCH ALLOW</span>') : '<span class="muted">No match</span>';
      return `<tr class="iam-trace-row ${rCls}">
        <td>${esc(t.policy)}</td>
        <td><strong>${esc(t.sid)}</strong></td>
        <td>${effTag}</td>
        <td>${t.actionMatch ? '<span class="text-ok">YES</span>' : '<span class="muted">no</span>'}</td>
        <td>${t.resourceMatch ? '<span class="text-ok">YES</span>' : '<span class="muted">no</span>'}</td>
        <td title="${esc(t.conditionDetail)}">${t.conditionMatch ? '<span class="text-ok">PASS</span>' : '<span class="text-err">FAIL</span>'}</td>
        <td>${hitTag}</td>
      </tr>`;
    }).join('');
    $('iamTraceTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>Policy</th><th>Sid</th><th>Effect</th><th>Action</th><th>Resource</th><th>Condition</th><th>Result</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="7" class="muted">No statements found.</td></tr>'}</tbody>
    </table>`;

    $('iamSteps').innerHTML = res.steps.map((s, i) => {
      const dot = i === res.steps.length - 1
        ? (res.decision === 'ALLOW' ? 'ok' : res.decision === 'EXPLICIT_DENY' ? 'err' : 'warn')
        : '';
      return `<div class="tl-item ${dot}"><div class="tl-title">Step ${i + 1}</div><div class="tl-desc">${esc(s)}</div></div>`;
    }).join('');
  }

  document.querySelectorAll('.iam-preset').forEach((b) => {
    b.addEventListener('click', () => loadIamPreset(b.dataset.preset));
  });
  $('btnEvalIam').addEventListener('click', runIamEval);
  $('btnClearBoundary').addEventListener('click', () => { $('iamBoundaryJson').value = ''; runIamEval(); });
  ['iamAction', 'iamResource', 'iamSourceIp'].forEach((id) => {
    $(id).addEventListener('input', () => { /* live feel on Enter or button */ });
  });
  $('iamMfa').addEventListener('change', runIamEval);

  /* --------------------------------------------------------------------------
     LAB 2: VPC, SUBNETS, ROUTE TABLES (LPM) & SG VS NACL
     -------------------------------------------------------------------------- */
  const vpc = E.DEFAULT_VPC;
  let activeVpcTrace = 'app-to-s3-endpoint';

  function initVpcSelectors() {
    const sel = $('vpcTraceSel');
    sel.innerHTML = Object.entries(E.VPC_TRACES).map(([k, v]) => `<option value="${k}" ${k === activeVpcTrace ? 'selected' : ''}>${esc(v.label)}</option>`).join('');
    sel.addEventListener('change', () => { activeVpcTrace = sel.value; renderVpcDiagram(); });
    $('btnRunVpcTrace').addEventListener('click', () => { activeVpcTrace = sel.value; renderVpcDiagram(); toast('Packet trace updated', 'ok'); });
  }

  function renderVpcDiagram() {
    const t = E.VPC_TRACES[activeVpcTrace];
    const isHit = (k) => {
      if (activeVpcTrace === 'internet-to-alb') return ['igw', 'alb'].includes(k);
      if (activeVpcTrace === 'alb-to-app') return ['alb', 'app'].includes(k);
      if (activeVpcTrace === 'app-to-rds') return ['app', 'rds'].includes(k);
      if (activeVpcTrace === 'app-to-s3-endpoint') return ['app', 'vpce', 's3'].includes(k);
      if (activeVpcTrace === 'app-to-internet-nat') return ['app', 'nat', 'igw'].includes(k);
      if (activeVpcTrace === 'internet-to-rds') return ['igw', 'rds'].includes(k);
      return false;
    };
    const hi = (k) => isHit(k) ? (activeVpcTrace === 'internet-to-rds' ? '#fb7185' : '#38bdf8') : '#2d3d57';
    const hiFill = (k) => isHit(k) ? (activeVpcTrace === 'internet-to-rds' ? 'rgba(251,113,133,0.14)' : 'rgba(56,189,248,0.15)') : '#0f172a';

    let pathSvg = '';
    if (activeVpcTrace === 'internet-to-alb') pathSvg = '<path d="M95,70 L185,70 L290,118" fill="none" stroke="#34d399" stroke-width="3" stroke-dasharray="6,4"/>';
    else if (activeVpcTrace === 'alb-to-app') pathSvg = '<path d="M350,145 L350,202" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="6,4"/>';
    else if (activeVpcTrace === 'app-to-rds') pathSvg = '<path d="M350,248 L350,290" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="6,4"/>';
    else if (activeVpcTrace === 'app-to-s3-endpoint') pathSvg = '<path d="M415,222 L735,222" fill="none" stroke="#34d399" stroke-width="3" stroke-dasharray="6,4"/>';
    else if (activeVpcTrace === 'app-to-internet-nat') pathSvg = '<path d="M415,212 L485,130 L240,70 L95,70" fill="none" stroke="#fbbf24" stroke-width="3" stroke-dasharray="6,4"/>';
    else if (activeVpcTrace === 'internet-to-rds') pathSvg = '<path d="M95,70 L185,70 L280,295" fill="none" stroke="#fb7185" stroke-width="3" stroke-dasharray="4,4"/>';

    $('vpcSvg').innerHTML = `
      <rect x="14" y="18" width="892" height="308" rx="10" fill="#090e18" stroke="#1e293b" stroke-width="1.5"/>
      <text x="30" y="38" fill="#94a3b8" font-family="monospace" font-size="11">AWS VPC: prod-vpc (10.0.0.0/16) — Region us-east-1</text>

      <!-- External Internet & S3 -->
      <rect x="26" y="48" width="76" height="44" rx="6" fill="#131c2b" stroke="#64748b"/>
      <text x="64" y="74" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11">Internet</text>

      <rect x="180" y="48" width="90" height="44" rx="6" fill="${hiFill('igw')}" stroke="${hi('igw')}" stroke-width="2"/>
      <text x="225" y="68" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="700">IGW</text>
      <text x="225" y="82" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">igw-01a2b3</text>

      <!-- AZ A & AZ B boxes -->
      <rect x="150" y="100" width="290" height="214" rx="8" fill="rgba(15,23,42,0.55)" stroke="#243044" stroke-dasharray="5,4"/>
      <text x="164" y="116" fill="#7dd3fc" font-family="monospace" font-size="10" font-weight="700">AZ: us-east-1a</text>

      <rect x="460" y="100" width="230" height="214" rx="8" fill="rgba(15,23,42,0.55)" stroke="#243044" stroke-dasharray="5,4"/>
      <text x="474" y="116" fill="#7dd3fc" font-family="monospace" font-size="10" font-weight="700">AZ: us-east-1b</text>

      <!-- Public Subnets -->
      <rect x="164" y="124" width="262" height="54" rx="6" fill="rgba(52,211,153,0.06)" stroke="#1e4e3f"/>
      <text x="174" y="139" fill="#6ee7b7" font-family="monospace" font-size="9.5">Public-A 10.0.1.0/24 (rt-public)</text>
      <rect x="284" y="144" width="130" height="28" rx="4" fill="${hiFill('alb')}" stroke="${hi('alb')}" stroke-width="1.8"/>
      <text x="349" y="162" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="10.5">ALB (:443)</text>

      <rect x="474" y="124" width="202" height="54" rx="6" fill="rgba(52,211,153,0.06)" stroke="#1e4e3f"/>
      <text x="484" y="139" fill="#6ee7b7" font-family="monospace" font-size="9.5">Public-B 10.0.2.0/24</text>
      <rect x="486" y="144" width="126" height="28" rx="4" fill="${hiFill('nat')}" stroke="${hi('nat')}" stroke-width="1.8"/>
      <text x="549" y="162" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="10.5">NAT Gateway</text>

      <!-- Private App Subnets -->
      <rect x="164" y="190" width="262" height="60" rx="6" fill="rgba(56,189,248,0.05)" stroke="#1d4466"/>
      <text x="174" y="205" fill="#7dd3fc" font-family="monospace" font-size="9.5">Private-App-A 10.0.11.0/24 (rt-private-app)</text>
      <rect x="284" y="212" width="130" height="30" rx="4" fill="${hiFill('app')}" stroke="${hi('app')}" stroke-width="1.8"/>
      <text x="349" y="231" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="10.5">App EC2 (:8080)</text>

      <rect x="474" y="190" width="202" height="60" rx="6" fill="rgba(56,189,248,0.05)" stroke="#1d4466"/>
      <text x="484" y="205" fill="#7dd3fc" font-family="monospace" font-size="9.5">Private-App-B 10.0.12.0/24</text>
      <rect x="486" y="212" width="126" height="30" rx="4" fill="#0f172a" stroke="#2d3d57"/>
      <text x="549" y="231" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="10.5">App EC2 (:8080)</text>

      <!-- Private Data Subnets -->
      <rect x="164" y="262" width="262" height="44" rx="6" fill="rgba(129,140,248,0.07)" stroke="#3730a3"/>
      <text x="174" y="276" fill="#c7d2fe" font-family="monospace" font-size="9.5">Private-Data-A 10.0.21.0/24 (no internet)</text>
      <rect x="284" y="280" width="130" height="22" rx="4" fill="${hiFill('rds')}" stroke="${hi('rds')}" stroke-width="1.8"/>
      <text x="349" y="295" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="10">RDS Primary (:5432)</text>

      <rect x="474" y="262" width="202" height="44" rx="6" fill="rgba(129,140,248,0.07)" stroke="#3730a3"/>
      <text x="484" y="276" fill="#c7d2fe" font-family="monospace" font-size="9.5">Private-Data-B 10.0.22.0/24</text>
      <rect x="486" y="280" width="126" height="22" rx="4" fill="#0f172a" stroke="#2d3d57"/>
      <text x="549" y="295" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="10">RDS Standby</text>

      <!-- Gateway VPC Endpoint + S3 -->
      <rect x="718" y="198" width="166" height="48" rx="6" fill="${hiFill('s3')}" stroke="${hi('vpce')}" stroke-width="2"/>
      <text x="801" y="218" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10.5" font-weight="700">vpce-s3-gw → S3</text>
      <text x="801" y="234" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9">52.216.0.0/15 (Free!)</text>

      ${pathSvg}
    `;

    const hopsHtml = t.hops.map((h, i) => {
      const drop = h.startsWith('DROP:');
      return (i > 0 ? '<span class="hop-arrow">&rarr;</span>' : '') + `<span class="hop-pill ${drop ? 'drop' : ''}">${esc(h)}</span>`;
    }).join(' ');
    $('vpcTraceFooter').innerHTML = `<div class="row-gap mb-8">${hopsHtml}</div><div>${esc(t.note)}</div>`;
  }

  function runLpm() {
    const rtKey = $('lpmTableSel').value;
    const dest = $('lpmDestIp').value.trim();
    const routes = vpc.routeTables[rtKey] || [];
    const res = E.matchRoute(routes, dest);
    const rows = routes.map((r) => {
      const isWin = res.winner && res.winner.dest === r.dest && res.winner.target === r.target;
      const isCand = res.candidates.some((c) => c.dest === r.dest && c.target === r.target);
      return `<tr class="${isWin ? 'iam-trace-row hit-allow' : ''}">
        <td><code>${esc(r.dest)}</code></td>
        <td><strong>${esc(r.target)}</strong></td>
        <td>${isWin ? '<span class="tag ok">WINNER (LPM)</span>' : isCand ? '<span class="tag">Matches (shorter)</span>' : '<span class="muted">—</span>'}</td>
        <td class="small muted">${esc(r.note)}</td>
      </tr>`;
    }).join('');
    const summary = res.winner
      ? `<div class="callout ok mb-8">Destination <code>${esc(dest)}</code> matched <strong>${esc(res.winner.dest)}</strong> (/${res.winner.prefixLen}) &rarr; <code>${esc(res.winner.target)}</code>.</div>`
      : `<div class="callout err mb-8">No matching route for <code>${esc(dest)}</code> — packet dropped!</div>`;
    $('lpmOut').innerHTML = summary + `<table class="mono-table"><thead><tr><th>Destination</th><th>Target</th><th>Match</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function runFirewallSim() {
    const port = Number($('fwPort').value) || 443;
    const srcIp = $('fwSrcIp').value.trim();
    const sgAllow = $('fwSgAllow').checked;
    const naclIn = $('fwNaclIn').checked;
    const naclOut = $('fwNaclOut').checked;
    const res = E.evalFirewall({
      protocol: 'TCP',
      port,
      srcIp,
      sgAllowsInbound: sgAllow,
      naclInRules: [{ num: 100, proto: 'TCP', fromPort: port, toPort: port, cidr: '0.0.0.0/0', action: naclIn ? 'ALLOW' : 'DENY' }],
      naclOutRules: [{ num: 100, proto: 'TCP', fromPort: 1024, toPort: 65535, cidr: '0.0.0.0/0', action: naclOut ? 'ALLOW' : 'DENY' }]
    });
    $('fwResult').innerHTML = `<div class="callout ${res.allowed ? 'ok' : 'err'}">
      <strong>${res.allowed ? 'TRAFFIC ALLOWED (Bidirectional)' : 'TRAFFIC BLOCKED'}</strong><br/>
      <span class="small">SG Inbound: <strong>${res.sgIn ? 'ALLOW' : 'DENY'}</strong> | SG Return (stateful): <strong>${res.sgReturn ? 'AUTO-ALLOW' : 'N/A'}</strong> | NACL In: <strong>${res.naclIn.action}</strong> | NACL Out (ephemeral): <strong>${res.naclOut.action}</strong></span>
      ${res.failReason ? `<div class="small mt-8">${esc(res.failReason)}</div>` : ''}
    </div>`;
  }

  function renderVpcSubnets(checkCidr) {
    const vpcCidr = $('vpcCustomCidr').value.trim();
    const val = E.validateVpcSubnets(vpcCidr, vpc.subnets);
    $('vpcOverlapTag').className = 'tag ' + (val.valid ? 'ok' : 'err');
    $('vpcOverlapTag').textContent = val.valid ? 'CIDRs Valid' : `${val.issues.length} Issue(s)`;

    if (checkCidr) {
      const parsed = E.parseCidr(checkCidr);
      if (!parsed) {
        $('vpcSubnetCheckOut').innerHTML = `<div class="callout err">Invalid CIDR syntax: <code>${esc(checkCidr)}</code></div>`;
      } else {
        const inside = E.cidrContains(vpcCidr, checkCidr);
        const overlaps = vpc.subnets.filter((s) => E.cidrOverlaps(s.cidr, checkCidr)).map((s) => `${s.name} (${s.cidr})`);
        const cls = inside && !overlaps.length ? 'ok' : 'err';
        $('vpcSubnetCheckOut').innerHTML = `<div class="callout ${cls}">
          <strong>${esc(checkCidr)}</strong> — ${parsed.total.toLocaleString()} total IPs (<strong>${parsed.awsUsable.toLocaleString()}</strong> usable in AWS).
          Inside VPC: <strong>${inside ? 'YES' : 'NO'}</strong>.
          Overlaps: <strong>${overlaps.length ? esc(overlaps.join(', ')) : 'None!'}</strong>
        </div>`;
      }
    }

    $('vpcSubnetTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>Subnet</th><th>AZ</th><th>CIDR</th><th>Tier</th><th>Route Table</th><th class="num">Total IPs</th><th class="num">AWS Usable</th></tr></thead>
      <tbody>${vpc.subnets.map((s) => {
        const c = E.parseCidr(s.cidr);
        return `<tr><td><strong>${esc(s.name)}</strong></td><td>${esc(s.az)}</td><td><code>${esc(s.cidr)}</code></td><td>${esc(s.tier)}</td><td><code>${esc(s.routeTable)}</code></td><td class="num">${c.total}</td><td class="num">${c.awsUsable}</td></tr>`;
      }).join('')}</tbody>
    </table>`;
  }

  $('btnLpmLookup').addEventListener('click', runLpm);
  document.querySelectorAll('.lpm-quick').forEach((b) => {
    b.addEventListener('click', () => { $('lpmDestIp').value = b.dataset.ip; runLpm(); });
  });
  ['fwSrcIp', 'fwPort'].forEach((id) => $(id).addEventListener('input', runFirewallSim));
  ['fwSgAllow', 'fwNaclIn', 'fwNaclOut'].forEach((id) => $(id).addEventListener('change', runFirewallSim));
  $('btnCheckSubnet').addEventListener('click', () => renderVpcSubnets($('vpcTestSubnet').value.trim()));

  /* --------------------------------------------------------------------------
     LAB 3: OPENTELEMETRY DISTRIBUTED TRACING WATERFALL
     -------------------------------------------------------------------------- */
  const TRACES = E.makeTraces();
  let activeTraceKey = 'healthy';
  let selectedSpanId = null;

  const SVC_COLORS = {
    'api-gateway': '#38bdf8',
    'auth-service': '#818cf8',
    'order-service': '#34d399',
    'payment-service': '#fbbf24',
    'inventory-service': '#c084fc',
    'postgres-db': '#fb923c',
    'kafka-broker': '#2dd4bf',
    'notification-service': '#f472b6'
  };

  function decodeTraceParent() {
    const res = E.parseTraceParent($('tpInput').value);
    const tag = $('tpValidTag');
    if (!res.valid) {
      tag.className = 'tag err';
      tag.textContent = 'Invalid Header';
      $('tpDecoded').innerHTML = `<div class="callout err" style="grid-column:1/-1;">${esc(res.error)}</div>`;
      return;
    }
    tag.className = 'tag ok';
    tag.textContent = res.sampled ? 'Valid (Sampled)' : 'Valid (Not Sampled)';
    $('tpDecoded').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Version</span><span class="kpi-value accent">${esc(res.version)}</span><span class="kpi-sub">W3C spec v1</span></div>
      <div class="kpi-card"><span class="kpi-label">Trace ID (128-bit)</span><span class="kpi-value" style="font-size:12px;word-break:break-all;">${esc(res.traceId)}</span><span class="kpi-sub">32 lowercase hex</span></div>
      <div class="kpi-card"><span class="kpi-label">Parent Span ID (64-bit)</span><span class="kpi-value" style="font-size:13.5px;">${esc(res.spanId)}</span><span class="kpi-sub">16 lowercase hex</span></div>
      <div class="kpi-card"><span class="kpi-label">Trace Flags</span><span class="kpi-value ${res.sampled ? 'ok' : 'warn'}">${esc(res.flags)}</span><span class="kpi-sub">bits ${esc(res.flagBits)} &middot; sampled=${res.sampled}</span></div>
    `;
  }

  function renderTraceLab() {
    const sc = TRACES[activeTraceKey];
    const critSet = new Set(sc.criticalPath);
    if (!selectedSpanId || !sc.spans.some((s) => s.id === selectedSpanId)) {
      selectedSpanId = sc.spans[0].id;
    }
    $('tpInput').value = sc.traceparent;
    decodeTraceParent();

    const errCount = sc.spans.filter((s) => s.status === 'ERROR').length;
    const svcCount = new Set(sc.spans.map((s) => s.svc)).size;
    $('traceKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Total Duration</span><span class="kpi-value ${sc.totalDur > 1000 ? 'err' : sc.totalDur > 400 ? 'warn' : 'ok'}">${sc.totalDur} ms</span><span class="kpi-sub">${esc(sc.name)}</span></div>
      <div class="kpi-card"><span class="kpi-label">Spans</span><span class="kpi-value accent">${sc.spans.length}</span><span class="kpi-sub">${sc.criticalPath.length} on critical path</span></div>
      <div class="kpi-card"><span class="kpi-label">Services Hit</span><span class="kpi-value">${svcCount}</span><span class="kpi-sub">distributed hops</span></div>
      <div class="kpi-card"><span class="kpi-label">Error Spans</span><span class="kpi-value ${errCount ? 'err' : 'ok'}">${errCount}</span><span class="kpi-sub">${errCount ? 'Investigate below' : 'All OK'}</span></div>
    `;
    $('traceSummaryTag').textContent = `${sc.totalDur} ms`;
    $('traceSummaryText').innerHTML = `<strong>${esc(sc.name)}:</strong> ${esc(sc.summary)}`;

    const rowH = 26;
    const topPad = 30;
    const leftW = 240;
    const chartW = 555;
    const h = topPad + sc.spans.length * rowH + 18;
    const svg = $('traceSvg');
    svg.setAttribute('viewBox', `0 0 820 ${h}`);

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const x = leftW + f * chartW;
      return `<line x1="${x}" y1="22" x2="${x}" y2="${h - 10}" stroke="#1e293b" stroke-dasharray="3,3"/>
        <text x="${x}" y="16" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="9.5">${Math.round(f * sc.totalDur)} ms</text>`;
    }).join('');

    const depthMap = {};
    sc.spans.forEach((s) => { depthMap[s.id] = s.parent ? (depthMap[s.parent] || 0) + 1 : 0; });

    const rows = sc.spans.map((s, idx) => {
      const y = topPad + idx * rowH;
      const x = leftW + (s.start / sc.totalDur) * chartW;
      const w = Math.max(4, (s.dur / sc.totalDur) * chartW);
      const color = s.status === 'ERROR' ? '#fb7185' : (SVC_COLORS[s.svc] || '#38bdf8');
      const isCrit = critSet.has(s.id);
      const isSel = s.id === selectedSpanId;
      const indent = (depthMap[s.id] || 0) * 10;
      const label = `${s.svc}: ${s.op}`.slice(0, 29 - Math.min(10, Math.floor(indent / 4)));
      return `<g class="span-row" data-sid="${esc(s.id)}">
        <rect x="4" y="${y - 2}" width="812" height="${rowH - 2}" rx="3" fill="${isSel ? 'rgba(56,189,248,0.12)' : (idx % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'transparent')}"/>
        <text x="${10 + indent}" y="${y + 14}" fill="${isSel ? '#f8fafc' : '#cbd5e1'}" font-family="monospace" font-size="10">${esc(label)}</text>
        <rect x="${x}" y="${y + 3}" width="${w}" height="15" rx="3" fill="${color}" opacity="0.88" stroke="${isCrit ? '#fbbf24' : 'none'}" stroke-width="${isCrit ? 2 : 0}"/>
        <text x="${Math.min(x + w + 5, 768)}" y="${y + 14}" fill="#94a3b8" font-family="monospace" font-size="9.5">${s.dur}ms</text>
      </g>`;
    }).join('');

    svg.innerHTML = gridLines + rows;
    svg.querySelectorAll('.span-row').forEach((g) => {
      g.addEventListener('click', () => {
        selectedSpanId = g.dataset.sid;
        renderTraceLab();
      });
    });

    const sp = sc.spans.find((x) => x.id === selectedSpanId) || sc.spans[0];
    $('spanStatusTag').className = 'tag ' + (sp.status === 'ERROR' ? 'err' : 'ok');
    $('spanStatusTag').textContent = sp.status;
    const attrsHtml = Object.entries(sp.attrs || {}).map(([k, v]) => `<div><span>${esc(k)}</span><code>${esc(v)}</code></div>`).join('');
    $('spanInspector').innerHTML = `
      <div class="kv-list mb-12">
        <div><span>Service</span><code>${esc(sp.svc)}</code></div>
        <div><span>Operation</span><code>${esc(sp.op)}</code></div>
        <div><span>Span ID</span><code>${esc(sp.id)}</code></div>
        <div><span>Start Offset</span><code>${sp.start} ms</code></div>
        <div><span>Duration</span><code>${sp.dur} ms (${((sp.dur / sc.totalDur) * 100).toFixed(1)}%)</code></div>
        <div><span>Critical Path</span><code>${critSet.has(sp.id) ? 'YES (bottleneck chain)' : 'No (parallel / non-blocking)'}</code></div>
      </div>
      <div class="small muted mb-8" style="text-transform:uppercase;font-weight:700;">OTel Span Attributes</div>
      <div class="kv-list">${attrsHtml}</div>
    `;
  }

  document.querySelectorAll('.trace-sc').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.trace-sc').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      activeTraceKey = b.dataset.sc;
      selectedSpanId = null;
      renderTraceLab();
    });
  });
  $('btnParseTp').addEventListener('click', decodeTraceParent);
  $('btnRandTp').addEventListener('click', () => {
    const randHex = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    $('tpInput').value = E.buildTraceParent(randHex(32), randHex(16), true);
    decodeTraceParent();
  });

  /* --------------------------------------------------------------------------
     LAB 4: PROMETHEUS / PROMQL PLAYGROUND
     -------------------------------------------------------------------------- */
  const metricsStore = E.buildMetricsStore();
  const CHART_COLORS = ['#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#c084fc', '#fb923c', '#2dd4bf', '#a3e635'];

  function runPromql() {
    const q = $('promInput').value.trim();
    const errEl = $('promError');
    try {
      const res = E.evalPromql(q, metricsStore);
      errEl.classList.add('hidden');
      const series = res.series || [];
      $('promMetaTag').className = 'tag ok';
      $('promMetaTag').textContent = `${series.length} series`;
      renderPromChart(series);
    } catch (e) {
      errEl.classList.remove('hidden');
      errEl.textContent = 'PromQL Error: ' + e.message;
      $('promMetaTag').className = 'tag err';
      $('promMetaTag').textContent = 'Error';
    }
  }

  function formatLabels(lbls) {
    const keys = Object.keys(lbls || {}).sort();
    if (!keys.length) return '{} (result)';
    return '{' + keys.map((k) => `${k}="${lbls[k]}"`).join(', ') + '}';
  }

  function renderPromChart(series) {
    const svg = $('promSvg');
    if (!series.length) {
      svg.innerHTML = '<text x="460" y="150" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="13">Empty vector — no matching time series.</text>';
      $('promLegend').innerHTML = '';
      $('promTable').innerHTML = '';
      return;
    }

    const W = 920, H = 300, padL = 62, padR = 20, padT = 22, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const allVals = series.flatMap((s) => s.values);
    let minV = Math.min(...allVals);
    let maxV = Math.max(...allVals);
    if (minV === maxV) { minV = minV > 0 ? 0 : minV - 1; maxV = maxV + 1; }
    else { minV = Math.max(0, minV * 0.9); maxV = maxV * 1.08; }
    const N = series[0].values.length;

    const xOf = (i) => padL + (i / (N - 1)) * plotW;
    const yOf = (v) => padT + plotH - ((v - minV) / (maxV - minV)) * plotH;

    // Incident band t=32..40
    const incBand = `<rect x="${xOf(32)}" y="${padT}" width="${xOf(40) - xOf(32)}" height="${plotH}" fill="rgba(251,113,133,0.09)"/>
      <text x="${(xOf(32) + xOf(40)) / 2}" y="${padT + 12}" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="9">incident</text>`;

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => {
      const v = minV + f * (maxV - minV);
      const y = yOf(v);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1e293b" stroke-dasharray="3,3"/>
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#64748b" font-family="monospace" font-size="10">${v >= 100 ? v.toFixed(0) : v.toFixed(2)}</text>`;
    }).join('');

    const xTicks = [0, 15, 30, 45, 59].map((i) => {
      return `<text x="${xOf(i)}" y="${H - 12}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">t=${i}m</text>`;
    }).join('');

    const lines = series.map((s, si) => {
      const c = CHART_COLORS[si % CHART_COLORS.length];
      const pts = s.values.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
      return `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>`;
    }).join('');

    svg.innerHTML = incBand + yTicks + xTicks + lines;

    $('promLegend').innerHTML = series.map((s, si) => {
      const c = CHART_COLORS[si % CHART_COLORS.length];
      return `<span class="legend-item"><span class="legend-dot" style="background:${c}"></span>${esc(formatLabels(s.labels))}</span>`;
    }).join('');

    $('promTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>Series Labels</th><th class="num">Latest</th><th class="num">Peak</th><th class="num">Min</th><th class="num">Avg</th></tr></thead>
      <tbody>${series.map((s) => {
        const latest = s.values[s.values.length - 1];
        const peak = Math.max(...s.values);
        const mn = Math.min(...s.values);
        const avg = s.values.reduce((a, b) => a + b, 0) / s.values.length;
        const fmt = (n) => (Math.abs(n) >= 100 ? n.toFixed(1) : n.toFixed(4));
        return `<tr><td><code>${esc(formatLabels(s.labels))}</code></td><td class="num">${fmt(latest)}</td><td class="num">${fmt(peak)}</td><td class="num">${fmt(mn)}</td><td class="num">${fmt(avg)}</td></tr>`;
      }).join('')}</tbody>
    </table>`;
  }

  $('btnRunProm').addEventListener('click', runPromql);
  $('promInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || true)) runPromql(); });
  document.querySelectorAll('.prom-pre').forEach((b) => {
    b.addEventListener('click', () => { $('promInput').value = b.dataset.q; runPromql(); });
  });

  /* --------------------------------------------------------------------------
     LAB 5: ALERTING, SLO BURN RATE & ALERT FATIGUE
     -------------------------------------------------------------------------- */
  let activeAlertSc = 'flappy-blips';

  function renderAlertLab() {
    const sloPct = Number($('sloSelect').value);
    const res = E.simulateAlerting(activeAlertSc, sloPct);
    const routeTag = $('alertRouteTag');
    routeTag.textContent = res.routing;
    routeTag.className = 'tag ' + (res.routing.includes('P1') ? 'err' : res.routing.includes('P2') ? 'warn' : res.routing.includes('TICKET') ? 'indigo' : 'ok');

    $('alertKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Static Threshold Alerts</span><span class="kpi-value ${res.staticAlerts > 2 ? 'err' : 'warn'}">${res.staticAlerts}</span><span class="kpi-sub">${res.staticWindows} noisy windows</span></div>
      <div class="kpi-card"><span class="kpi-label">SLO Multi-Window Pages</span><span class="kpi-value ${res.sloPages > 0 ? 'warn' : 'ok'}">${res.sloPages}</span><span class="kpi-sub">${res.sloTickets} ticket(s)</span></div>
      <div class="kpi-card"><span class="kpi-label">30d Budget Used Today</span><span class="kpi-value ${res.monthlyBudgetConsumedPct > 20 ? 'err' : 'accent'}">${res.monthlyBudgetConsumedPct}%</span><span class="kpi-sub">Budget = ${(res.budget * 100).toFixed(2)}%</span></div>
      <div class="kpi-card"><span class="kpi-label">Time to Detect (MTTD)</span><span class="kpi-value">${res.sloMttd !== null ? res.sloMttd + 'm' : 'N/A'}</span><span class="kpi-sub">Static MTTD: ${res.staticMttd !== null ? res.staticMttd + 'm' : 'N/A'}</span></div>
    `;

    const W = 920, H = 270, padL = 50, padR = 16, padT = 22, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxErr = Math.max(0.025, ...res.errRates) * 1.12;
    const xOf = (i) => padL + (i / (res.errRates.length - 1)) * plotW;
    const yOf = (e) => padT + plotH - (e / maxErr) * plotH;

    const threshY = yOf(0.01);
    const pts = res.errRates.map((e, i) => `${xOf(i).toFixed(1)},${yOf(e).toFixed(1)}`).join(' ');
    const staticMarks = res.staticFires.map((i) => `<rect x="${xOf(i) - 1.5}" y="${H - 22}" width="3" height="7" fill="#fbbf24"/>`).join('');
    const p1Marks = res.sloP1Fires.map((i) => `<rect x="${xOf(i) - 1.5}" y="${H - 12}" width="3" height="8" fill="#fb7185"/>`).join('');
    const p2Marks = res.sloP2Fires.map((i) => `<rect x="${xOf(i) - 1.5}" y="${H - 12}" width="3" height="8" fill="#c084fc"/>`).join('');
    const tickMarks = res.sloTicketsArr.map((i) => `<rect x="${xOf(i) - 1.5}" y="${H - 12}" width="3" height="8" fill="#38bdf8"/>`).join('');

    $('alertSvg').innerHTML = `
      <line x1="${padL}" y1="${threshY}" x2="${W - padR}" y2="${threshY}" stroke="#fbbf24" stroke-dasharray="5,4"/>
      <text x="${W - padR - 4}" y="${threshY - 5}" text-anchor="end" fill="#fde68a" font-family="monospace" font-size="9.5">static 1% threshold</text>
      <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="#64748b" font-family="monospace" font-size="9.5">${(maxErr * 100).toFixed(1)}%</text>
      <text x="${padL - 6}" y="${padT + plotH}" text-anchor="end" fill="#64748b" font-family="monospace" font-size="9.5">0%</text>
      <polyline points="${pts}" fill="none" stroke="#38bdf8" stroke-width="2"/>
      ${staticMarks}${p1Marks}${p2Marks}${tickMarks}
      <text x="${padL}" y="${H - 15}" fill="#fde68a" font-family="monospace" font-size="9" text-anchor="end">Stat</text>
      <text x="${padL}" y="${H - 5}" fill="#fda4af" font-family="monospace" font-size="9" text-anchor="end">SLO</text>
    `;

    $('alertExplain').innerHTML = activeAlertSc === 'flappy-blips'
      ? `<strong>Zero Alert Fatigue:</strong> Static threshold paged <strong>${res.staticAlerts} times</strong> on harmless 5-minute deploy blips, while Multi-Window SLO alerting stayed completely silent (<strong>0 pages</strong>).`
      : `<strong>Actionable Signal:</strong> Burn-rate routing emitted <code>${esc(res.routing)}</code> based on exact error-budget depletion velocity rather than raw momentary spikes.`;
  }

  document.querySelectorAll('.alert-sc').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.alert-sc').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      activeAlertSc = b.dataset.sc;
      renderAlertLab();
    });
  });
  $('sloSelect').addEventListener('change', renderAlertLab);

  /* --------------------------------------------------------------------------
     LAB 6: CLOUD SERVICE MAPPER
     -------------------------------------------------------------------------- */
  let mapperCat = 'All';
  let mapperSelectedIdx = 0;

  function initMapper() {
    const cats = ['All', ...new Set(E.SERVICE_MAP.map((r) => r.cat))];
    $('mapperCats').innerHTML = cats.map((c) => `<button class="btn btn-xs btn-seg ${c === 'All' ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    $('mapperCats').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        $('mapperCats').querySelectorAll('button').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        mapperCat = b.dataset.cat;
        renderMapper();
      });
    });
    $('mapperSearch').addEventListener('input', renderMapper);
    renderMapper();
  }

  function renderMapper() {
    const q = $('mapperSearch').value.trim().toLowerCase();
    const filtered = E.SERVICE_MAP.filter((r) => {
      const catOk = mapperCat === 'All' || r.cat === mapperCat;
      const qOk = !q || [r.cat, r.capability, r.aws, r.gcp, r.azure, r.oss].join(' ').toLowerCase().includes(q);
      return catOk && qOk;
    });
    $('mapperCountTag').textContent = `${filtered.length} services`;

    $('mapperTableWrap').innerHTML = `<table class="mono-table">
      <thead><tr><th>Category</th><th>Capability</th><th>AWS</th><th>GCP</th><th>Azure</th><th>OSS Alt</th></tr></thead>
      <tbody>${filtered.map((r, i) => {
        const gIdx = E.SERVICE_MAP.indexOf(r);
        return `<tr class="mapper-row ${gIdx === mapperSelectedIdx ? 'selected' : ''}" data-gidx="${gIdx}">
          <td><span class="tag">${esc(r.cat)}</span></td>
          <td><strong>${esc(r.capability)}</strong></td>
          <td>${esc(r.aws)}</td><td>${esc(r.gcp)}</td><td>${esc(r.azure)}</td><td class="muted">${esc(r.oss)}</td>
        </tr>`;
      }).join('')}</tbody>
    </table>`;

    $('mapperTableWrap').querySelectorAll('.mapper-row').forEach((tr) => {
      tr.addEventListener('click', () => {
        mapperSelectedIdx = Number(tr.dataset.gidx);
        renderMapper();
      });
    });

    const cur = E.SERVICE_MAP[mapperSelectedIdx] || E.SERVICE_MAP[0];
    const lkCls = cur.lockIn === 'High' ? 'err' : cur.lockIn === 'Medium' ? 'warn' : 'ok';
    $('mapperLockTag').className = 'tag ' + lkCls;
    $('mapperLockTag').textContent = `Lock-In: ${cur.lockIn}`;
    $('mapperDetail').innerHTML = `
      <h4 style="margin:0 0 8px;color:#f8fafc;">${esc(cur.capability)}</h4>
      <div class="kv-list mb-12">
        <div><span>AWS</span><code>${esc(cur.aws)}</code></div>
        <div><span>GCP</span><code>${esc(cur.gcp)}</code></div>
        <div><span>Azure</span><code>${esc(cur.azure)}</code></div>
        <div><span>Open-Source</span><code>${esc(cur.oss)}</code></div>
        <div><span>Lock-In Risk</span><code>${esc(cur.lockIn)}</code></div>
      </div>
      <div class="callout ok mb-8"><strong>Pros:</strong> ${esc(cur.pros)}</div>
      <div class="callout warn"><strong>Tradeoffs / Cons:</strong> ${esc(cur.cons)}</div>
    `;
  }

  /* --------------------------------------------------------------------------
     LAB 7: MULTI-REGION HA, DR & COMPOSITE SLA
     -------------------------------------------------------------------------- */
  let activeDr = 'warm-standby';
  let primaryDown = false;

  function renderHaLab() {
    $('drCards').innerHTML = Object.entries(E.DR_STRATEGIES).map(([k, d]) => {
      return `<div class="dr-card ${k === activeDr ? 'active' : ''}" data-dr="${k}">
        <h4>${esc(d.name)}</h4>
        <div class="small muted mb-8">${esc(d.desc)}</div>
        <div class="kv-list">
          <div><span>RTO</span><code>${esc(d.rto)}</code></div>
          <div><span>RPO</span><code>${esc(d.rpo)}</code></div>
          <div><span>Replication</span><code>${esc(d.repl)}</code></div>
          <div><span>Cost Mult</span><code>${d.costMult}&times;</code></div>
        </div>
      </div>`;
    }).join('');
    $('drCards').querySelectorAll('.dr-card').forEach((c) => {
      c.addEventListener('click', () => { activeDr = c.dataset.dr; renderHaLab(); });
    });

    const d = E.DR_STRATEGIES[activeDr];
    const stateTag = $('haStateTag');
    stateTag.className = 'tag ' + (primaryDown ? 'err' : 'ok');
    stateTag.textContent = primaryDown ? 'FAILOVER ACTIVE → us-west-2' : 'ALL HEALTHY';

    const pStroke = primaryDown ? '#fb7185' : '#34d399';
    const pFill = primaryDown ? 'rgba(251,113,133,0.14)' : 'rgba(52,211,153,0.12)';
    const sStroke = primaryDown ? '#38bdf8' : '#818cf8';
    const sFill = primaryDown ? 'rgba(56,189,248,0.18)' : 'rgba(129,140,248,0.09)';
    const leftPct = primaryDown ? '0%' : (activeDr === 'active-active' ? '50%' : '100%');
    const rightPct = primaryDown ? '100%' : (activeDr === 'active-active' ? '50%' : '0%');

    $('haSvg').innerHTML = `
      <rect x="330" y="18" width="260" height="52" rx="8" fill="#131c2b" stroke="#38bdf8" stroke-width="2"/>
      <text x="460" y="40" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">Global DNS / Route 53</text>
      <text x="460" y="57" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">Health checks every 10s (TTL 30s)</text>

      <line x1="400" y1="70" x2="220" y2="128" stroke="${pStroke}" stroke-width="${primaryDown ? 2 : 3}" stroke-dasharray="${primaryDown ? '5,5' : 'none'}"/>
      <text x="275" y="96" fill="${pStroke}" font-family="monospace" font-size="11" font-weight="700">${leftPct} traffic</text>

      <line x1="520" y1="70" x2="700" y2="128" stroke="${sStroke}" stroke-width="${primaryDown || activeDr === 'active-active' ? 3 : 1.5}" stroke-dasharray="${!primaryDown && activeDr !== 'active-active' ? '5,5' : 'none'}"/>
      <text x="615" y="96" fill="${sStroke}" font-family="monospace" font-size="11" font-weight="700">${rightPct} traffic</text>

      <rect x="80" y="128" width="290" height="106" rx="8" fill="${pFill}" stroke="${pStroke}" stroke-width="2"/>
      <text x="225" y="156" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="700">Primary: us-east-1</text>
      <text x="225" y="178" text-anchor="middle" fill="${pStroke}" font-family="monospace" font-size="11">${primaryDown ? 'OUTAGE — UNHEALTHY' : 'HEALTHY (Active Primary)'}</text>
      <text x="225" y="200" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">ALB + EKS + RDS Primary</text>

      <rect x="550" y="128" width="290" height="106" rx="8" fill="${sFill}" stroke="${sStroke}" stroke-width="2"/>
      <text x="695" y="156" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="700">Secondary: us-west-2</text>
      <text x="695" y="178" text-anchor="middle" fill="${sStroke}" font-family="monospace" font-size="11">${primaryDown ? 'PROMOTED — SERVING 100%' : esc(d.standbyState)}</text>
      <text x="695" y="200" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">Repl: ${esc(d.repl)}</text>

      <line x1="370" y1="184" x2="550" y2="184" stroke="#64748b" stroke-width="2" stroke-dasharray="4,4"/>
      <text x="460" y="176" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="10">${esc(d.repl)}</text>
    `;

    $('haExplain').innerHTML = primaryDown
      ? `<strong>Simulated Outage (${esc(d.name)}):</strong> Health check marks <code>us-east-1</code> unhealthy. Expected recovery time (<strong>RTO</strong>): <code>${esc(d.rto)}</code> | Potential data loss (<strong>RPO</strong>): <code>${esc(d.rpo)}</code>.`
      : `<strong>Normal Operation (${esc(d.name)}):</strong> Estimated cost multiplier is <strong>${d.costMult}&times;</strong> single-region baseline.`;
  }

  function renderSlaCalc() {
    const mode = $('slaMode').value;
    const a = Number($('slaA').value) || 0.999;
    const b = Number($('slaB').value) || 0.999;
    const res = E.computeCompositeSla(mode, a, b);
    $('slaKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Composite SLA</span><span class="kpi-value ${res.composite >= 0.9995 ? 'ok' : 'warn'}">${res.pct}</span><span class="kpi-sub">decimal ${res.composite}</span></div>
      <div class="kpi-card"><span class="kpi-label">Allowed Down / Year</span><span class="kpi-value accent">${res.perYear}</span><span class="kpi-sub">365.25 days</span></div>
      <div class="kpi-card"><span class="kpi-label">Allowed Down / Month</span><span class="kpi-value">${res.perMonth}</span><span class="kpi-sub">30.4 days avg</span></div>
      <div class="kpi-card"><span class="kpi-label">Allowed Down / Day</span><span class="kpi-value">${res.perDay}</span><span class="kpi-sub">${mode === 'series' ? 'Series A × B' : 'Parallel 1-(1-A)(1-B)'}</span></div>
    `;
  }

  $('btnTriggerOutage').addEventListener('click', () => { primaryDown = true; renderHaLab(); toast('us-east-1 outage triggered — DNS failing over!', 'warn'); });
  $('btnRestoreRegion').addEventListener('click', () => { primaryDown = false; renderHaLab(); toast('Primary region restored healthy', 'ok'); });
  ['slaMode', 'slaA', 'slaB'].forEach((id) => $(id).addEventListener('input', renderSlaCalc));
  document.querySelectorAll('.sla-pre').forEach((b) => {
    b.addEventListener('click', () => {
      $('slaMode').value = b.dataset.mode;
      $('slaA').value = b.dataset.a;
      $('slaB').value = b.dataset.b;
      renderSlaCalc();
    });
  });

  /* --------------------------------------------------------------------------
     LAB 8: FINOPS COST ESTIMATOR
     -------------------------------------------------------------------------- */
  const FIN_PRESETS = {
    startup: { vmCount: 2, vmHours: 730, pricing: 'on-demand', dbBase: 140, dbStorage: 150, dbMultiAz: false, s3Std: 500, s3Ia: 200, s3Glacier: 1000, egress: 400, crossAz: 300, nat: 150, lb: 1, logs: 6, metrics: 120 },
    growth: { vmCount: 6, vmHours: 730, pricing: 'on-demand', dbBase: 320, dbStorage: 500, dbMultiAz: true, s3Std: 4000, s3Ia: 1500, s3Glacier: 8000, egress: 2500, crossAz: 3000, nat: 1200, lb: 3, logs: 35, metrics: 400 },
    'egress-trap': { vmCount: 4, vmHours: 730, pricing: 'ri-1yr', dbBase: 280, dbStorage: 400, dbMultiAz: true, s3Std: 12000, s3Ia: 0, s3Glacier: 0, egress: 8000, crossAz: 18000, nat: 9500, lb: 4, logs: 120, metrics: 1200 }
  };

  function renderFinOps() {
    const cfg = {
      vmCount: Number($('finVmCount').value),
      vmHours: Number($('finVmHours').value),
      pricing: $('finPricing').value,
      dbMonthly: Number($('finDbBase').value),
      dbStorageGb: Number($('finDbStorage').value),
      dbMultiAz: $('finDbMultiAz').checked,
      s3StdGb: Number($('finS3Std').value),
      s3IaGb: Number($('finS3Ia').value),
      s3GlacierGb: Number($('finS3Glacier').value),
      internetEgressGb: Number($('finEgress').value),
      crossAzGb: Number($('finCrossAz').value),
      natGb: Number($('finNat').value),
      lbCount: Number($('finLb').value),
      logGbDay: Number($('finLogs').value),
      customMetrics: Number($('finMetrics').value)
    };
    const res = E.calculateFinOps(cfg);
    const fmtUsd = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    $('finKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Estimated Monthly Bill</span><span class="kpi-value accent">${fmtUsd(res.total)}</span><span class="kpi-sub">Run-rate ${fmtUsd(res.total * 12)}/yr</span></div>
      <div class="kpi-card"><span class="kpi-label">Potential Savings</span><span class="kpi-value ${res.potentialSavings > 0 ? 'warn' : 'ok'}">${fmtUsd(res.potentialSavings)}</span><span class="kpi-sub">${res.total > 0 ? ((res.potentialSavings / res.total) * 100).toFixed(1) : '0.0'}% of bill</span></div>
      <div class="kpi-card"><span class="kpi-label">Egress / NAT / Cross-AZ</span><span class="kpi-value err">${fmtUsd(res.items.find((x) => x.key === 'egress').cost)}</span><span class="kpi-sub">Hidden network tax</span></div>
      <div class="kpi-card"><span class="kpi-label">Optimizations Found</span><span class="kpi-value">${res.recs.length}</span><span class="kpi-sub">Live rules engine</span></div>
    `;
    $('finSaveTag').textContent = `${fmtUsd(res.potentialSavings)}/mo saveable`;

    // Stacked horizontal SVG bar
    const W = 920, barX = 18, barW = W - 36, barY = 34, barH = 44;
    let curX = barX;
    const total = Math.max(res.total, 1);
    const segs = res.items.map((it) => {
      const w = (it.cost / total) * barW;
      const rect = `<rect x="${curX.toFixed(1)}" y="${barY}" width="${Math.max(0, w).toFixed(1)}" height="${barH}" fill="${it.color}" rx="2"><title>${it.label}: ${fmtUsd(it.cost)}</title></rect>`;
      curX += w;
      return rect;
    }).join('');
    const legend = res.items.map((it, i) => {
      const lx = 18 + (i % 3) * 300;
      const ly = 104 + Math.floor(i / 3) * 22;
      return `<rect x="${lx}" y="${ly - 9}" width="11" height="11" rx="2" fill="${it.color}"/>
        <text x="${lx + 17}" y="${ly}" fill="#cbd5e1" font-family="monospace" font-size="11">${esc(it.label)}: ${fmtUsd(it.cost)} (${((it.cost / total) * 100).toFixed(1)}%)</text>`;
    }).join('');
    $('finSvg').innerHTML = `<text x="18" y="20" fill="#94a3b8" font-family="monospace" font-size="11">Monthly Cost Distribution — Total ${fmtUsd(res.total)}</text>${segs}${legend}`;

    $('finTable').innerHTML = `<table class="mono-table">
      <thead><tr><th>Category</th><th class="num">Monthly Cost</th><th class="num">Share %</th></tr></thead>
      <tbody>${res.items.map((it) => `<tr><td><span class="legend-dot" style="background:${it.color};margin-right:8px;"></span>${esc(it.label)}</td><td class="num">${fmtUsd(it.cost)}</td><td class="num">${((it.cost / total) * 100).toFixed(1)}%</td></tr>`).join('')}
      <tr style="font-weight:700;color:#f8fafc;"><td>TOTAL</td><td class="num">${fmtUsd(res.total)}</td><td class="num">100.0%</td></tr></tbody>
    </table>`;

    $('finRecs').innerHTML = res.recs.map((r) => {
      const cls = r.impact === 'HIGH' ? 'high' : r.impact === 'LOW' ? 'low' : '';
      return `<div class="rec-card ${cls}">
        <div class="row-gap" style="justify-content:space-between;">
          <strong style="color:#f8fafc;font-size:12.5px;">${esc(r.title)}</strong>
          <span class="tag ${r.impact === 'HIGH' ? 'err' : r.impact === 'LOW' ? 'ok' : 'warn'}">${r.estSave > 0 ? 'Save ' + fmtUsd(r.estSave) : r.impact}</span>
        </div>
        <div class="small muted">${esc(r.detail)}</div>
      </div>`;
    }).join('');
  }

  ['finVmCount', 'finVmHours', 'finPricing', 'finDbBase', 'finDbStorage', 'finDbMultiAz', 'finS3Std', 'finS3Ia', 'finS3Glacier', 'finEgress', 'finCrossAz', 'finNat', 'finLb', 'finLogs', 'finMetrics'].forEach((id) => {
    $(id).addEventListener('input', renderFinOps);
    $(id).addEventListener('change', renderFinOps);
  });
  document.querySelectorAll('.fin-pre').forEach((b) => {
    b.addEventListener('click', () => {
      const p = FIN_PRESETS[b.dataset.p];
      if (!p) return;
      $('finVmCount').value = p.vmCount;
      $('finVmHours').value = p.vmHours;
      $('finPricing').value = p.pricing;
      $('finDbBase').value = p.dbBase;
      $('finDbStorage').value = p.dbStorage;
      $('finDbMultiAz').checked = p.dbMultiAz;
      $('finS3Std').value = p.s3Std;
      $('finS3Ia').value = p.s3Ia;
      $('finS3Glacier').value = p.s3Glacier;
      $('finEgress').value = p.egress;
      $('finCrossAz').value = p.crossAz;
      $('finNat').value = p.nat;
      $('finLb').value = p.lb;
      $('finLogs').value = p.logs;
      $('finMetrics').value = p.metrics;
      renderFinOps();
      toast('Loaded FinOps preset: ' + b.textContent, 'ok');
    });
  });

  /* --------------------------------------------------------------------------
     TUTORIAL MODAL (18 LESSONS, LOCALSTORAGE PROGRESS, NO QUIZZES)
     -------------------------------------------------------------------------- */
  const TUT_KEY = 'cloud_studio_tut_done_v1';
  let tutDone = new Set();
  try { tutDone = new Set(JSON.parse(localStorage.getItem(TUT_KEY) || '[]')); } catch (_) {}
  let tutIdx = 0;

  function saveTutDone() {
    try { localStorage.setItem(TUT_KEY, JSON.stringify(Array.from(tutDone))); } catch (_) {}
  }

  function renderTut() {
    const lesson = TUTORIALS[tutIdx];
    if (!lesson) return;
    const pct = Math.round((tutDone.size / TUTORIALS.length) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${tutDone.size} / ${TUTORIALS.length} (${pct}%)`;
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUTORIALS.length}`;

    $('tutSidebar').innerHTML = TUTORIALS.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)} &middot; ${esc(l.est)}</span>
      </button>
    `).join('');
    $('tutSidebar').querySelectorAll('.tut-nav-item').forEach((b) => {
      b.addEventListener('click', () => { tutIdx = Number(b.dataset.ti); renderTut(); });
    });

    $('tutContent').innerHTML = `
      <div class="row-gap mb-8"><span class="tag">${esc(lesson.level)}</span><span class="tag indigo">${esc(lesson.est)}</span></div>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.body}
      <div class="tut-done-bar">
        <label class="check-row"><input id="tutDoneChk" type="checkbox" ${tutDone.has(lesson.id) ? 'checked' : ''} /> Mark lesson complete</label>
        <button id="btnTutOpenLab" class="btn btn-accent btn-sm">${esc(lesson.labLabel || 'Open Live Lab')} &rarr;</button>
      </div>
    `;
    $('tutDoneChk').addEventListener('change', (e) => {
      if (e.target.checked) tutDone.add(lesson.id); else tutDone.delete(lesson.id);
      saveTutDone();
      renderTut();
    });
    $('btnTutOpenLab').addEventListener('click', () => {
      $('tutModal').classList.add('hidden');
      switchView(lesson.labView);
      toast('Opened ' + VIEW_LABELS[lesson.labView], 'ok');
    });
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUTORIALS.length - 1;
  }

  $('btnTutorial').addEventListener('click', () => { $('tutModal').classList.remove('hidden'); renderTut(); });
  $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
  $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTut(); } });
  $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUTORIALS.length - 1) { tutIdx++; renderTut(); } });
  $('btnResetTut').addEventListener('click', () => { tutDone.clear(); saveTutDone(); renderTut(); toast('Tutorial progress reset', 'warn'); });

  /* --------------------------------------------------------------------------
     REFERENCE MODAL
     -------------------------------------------------------------------------- */
  let refCat = 'All';

  function renderRef() {
    const q = $('refSearch').value.trim().toLowerCase();
    const cats = ['All', ...new Set(REFERENCE.map((r) => r.cat))];
    $('refCats').innerHTML = cats.map((c) => `<button class="btn btn-xs btn-seg ${c === refCat ? 'active' : ''}" data-rc="${esc(c)}">${esc(c)}</button>`).join('');
    $('refCats').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { refCat = b.dataset.rc; renderRef(); });
    });
    const list = REFERENCE.filter((r) => (refCat === 'All' || r.cat === refCat) && (!q || (r.title + ' ' + r.code + ' ' + r.notes + ' ' + r.cat).toLowerCase().includes(q)));
    $('refBody').innerHTML = list.map((r) => `
      <div>
        <div class="ref-section-title">${esc(r.cat)} &mdash; ${esc(r.title)}</div>
        <pre class="code-block">${esc(r.code)}</pre>
        <div class="small muted">${esc(r.notes)}</div>
      </div>
    `).join('') || '<div class="muted">No matching reference entries.</div>';
  }

  $('btnRef').addEventListener('click', () => { $('refModal').classList.remove('hidden'); renderRef(); $('refSearch').focus({ preventScroll: true }); });
  $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
  $('refSearch').addEventListener('input', renderRef);

  /* --------------------------------------------------------------------------
     COMMAND PALETTE (CTRL+K)
     -------------------------------------------------------------------------- */
  const palItems = [
    ...VIEW_ORDER.map((v, i) => ({ cat: `Lab ${i + 1}`, label: VIEW_LABELS[v], act: () => switchView(v) })),
    ...TUTORIALS.map((l, i) => ({ cat: 'Tutorial', label: l.title, act: () => { tutIdx = i; $('tutModal').classList.remove('hidden'); renderTut(); } })),
    ...REFERENCE.map((r) => ({ cat: 'Ref', label: `${r.cat}: ${r.title}`, act: () => { refCat = 'All'; $('refSearch').value = r.title; $('refModal').classList.remove('hidden'); renderRef(); } }))
  ];

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const hits = palItems.filter((it) => !q || (it.label + ' ' + it.cat).toLowerCase().includes(q)).slice(0, 24);
    $('palList').innerHTML = hits.map((it, i) => `<button class="pal-item ${i === 0 ? 'active' : ''}" data-pi="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`).join('');
    $('palList').querySelectorAll('.pal-item').forEach((b) => {
      b.addEventListener('click', () => {
        $('palModal').classList.add('hidden');
        hits[Number(b.dataset.pi)].act();
      });
    });
  }

  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    renderPalette();
    $('palInput').focus({ preventScroll: true });
  }
  $('btnPalette').addEventListener('click', openPalette);
  $('palInput').addEventListener('input', renderPalette);
  $('palInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = $('palList').querySelector('.pal-item');
      if (first) first.click();
    }
  });

  /* --------------------------------------------------------------------------
     GLOBAL KEYBOARD SHORTCUTS & BACKDROP DISMISS
     -------------------------------------------------------------------------- */
  ['tutModal', 'refModal', 'palModal'].forEach((id) => {
    $(id).addEventListener('click', (e) => { if (e.target.id === id) $(id).classList.add('hidden'); });
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === 'Escape') {
      ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
      return;
    }
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (e.key === '?') {
      $('refModal').classList.remove('hidden');
      renderRef();
      $('refSearch').focus({ preventScroll: true });
      return;
    }
    const idx = Number(e.key) - 1;
    if (e.key >= '1' && e.key <= '8' && VIEW_ORDER[idx]) {
      switchView(VIEW_ORDER[idx]);
    }
  });

  /* --------------------------------------------------------------------------
     INITIAL BOOTSTRAP
     -------------------------------------------------------------------------- */
  loadIamPreset('least-priv-s3');
  initVpcSelectors();
  renderVpcDiagram();
  runLpm();
  runFirewallSim();
  renderVpcSubnets();
  renderTraceLab();
  runPromql();
  renderAlertLab();
  initMapper();
  renderHaLab();
  renderSlaCalc();
  renderFinOps();
})();
