/* ============================================================================
   Cloud & Observability Studio — Core Simulation Engines (Zero-Dependency)
   Exposes window.CloudEngines for all 8 interactive labs & Node VM smoke tests.
   ============================================================================ */
(function (global) {
  'use strict';

  /* ==========================================================================
     SHARED IPv4 / CIDR / WILDCARD UTILITIES
     ========================================================================== */
  function ipToInt(ip) {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip || '').trim());
    if (!m) return null;
    let out = 0;
    for (let i = 1; i <= 4; i++) {
      const oct = Number(m[i]);
      if (oct < 0 || oct > 255) return null;
      out = ((out << 8) | oct) >>> 0;
    }
    return out;
  }

  function intToIp(n) {
    n = n >>> 0;
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }

  function parseCidr(cidr) {
    const raw = String(cidr || '').trim();
    const parts = raw.split('/');
    if (parts.length !== 2) return null;
    const ip = ipToInt(parts[0]);
    const prefix = Number(parts[1]);
    if (ip === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const network = (ip & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const total = Math.pow(2, 32 - prefix);
    return { cidr: raw, ip, prefix, mask, network, broadcast, total, awsUsable: Math.max(0, total - 5) };
  }

  function ipInCidr(ipStr, cidrStr) {
    const ip = ipToInt(ipStr);
    const c = parseCidr(cidrStr);
    if (ip === null || !c) return false;
    return ((ip & c.mask) >>> 0) === c.network;
  }

  function cidrOverlaps(aStr, bStr) {
    const a = parseCidr(aStr);
    const b = parseCidr(bStr);
    if (!a || !b) return false;
    return a.network <= b.broadcast && b.network <= a.broadcast;
  }

  function cidrContains(parentStr, childStr) {
    const p = parseCidr(parentStr);
    const c = parseCidr(childStr);
    if (!p || !c) return false;
    return c.network >= p.network && c.broadcast <= p.broadcast;
  }

  function wildcardToRegex(pattern, caseInsensitive) {
    const escaped = String(pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp('^' + escaped + '$', caseInsensitive ? 'i' : '');
  }

  function matchesAny(value, listOrStr, caseInsensitive) {
    const arr = Array.isArray(listOrStr) ? listOrStr : [listOrStr];
    return arr.some((pat) => wildcardToRegex(pat, caseInsensitive).test(String(value)));
  }

  /* ==========================================================================
     LAB 1: IAM POLICY JSON EVALUATOR (AWS-ACCURATE LOGIC)
     ========================================================================== */
  const IAM_PRESETS = {
    'least-priv-s3': {
      name: 'Least-Privilege S3 Read',
      desc: 'Allows listing and reading only objects under prod-analytics/reports/*.',
      action: 's3:GetObject',
      resource: 'arn:aws:s3:::prod-analytics/reports/2026-q1.csv',
      sourceIp: '10.0.11.42',
      mfa: false,
      identityPolicy: {
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'ListReportsPrefix',
            Effect: 'Allow',
            Action: ['s3:ListBucket'],
            Resource: 'arn:aws:s3:::prod-analytics',
            Condition: { StringLike: { 's3:prefix': ['reports/*'] } }
          },
          {
            Sid: 'ReadReportsOnly',
            Effect: 'Allow',
            Action: ['s3:GetObject'],
            Resource: 'arn:aws:s3:::prod-analytics/reports/*'
          }
        ]
      },
      boundaryPolicy: null
    },
    'explicit-deny': {
      name: 'Explicit Deny Guardrail',
      desc: 'Admin has wildcard Allow, yet Explicit Deny overrides it on secrets & billing.',
      action: 's3:DeleteObject',
      resource: 'arn:aws:s3:::audit-logs-immutable/cloudtrail/2026.json.gz',
      sourceIp: '10.0.11.42',
      mfa: true,
      identityPolicy: {
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'BroadPowerUser',
            Effect: 'Allow',
            Action: '*',
            Resource: '*'
          },
          {
            Sid: 'ProtectAuditLogs',
            Effect: 'Deny',
            Action: ['s3:Delete*', 's3:PutBucketPolicy'],
            Resource: ['arn:aws:s3:::audit-logs-immutable', 'arn:aws:s3:::audit-logs-immutable/*']
          }
        ]
      },
      boundaryPolicy: null
    },
    'admin-vs-boundary': {
      name: 'Admin Wildcard vs Boundary',
      desc: 'Identity grants *, but Permissions Boundary caps effective access to read-only & non-IAM.',
      action: 'iam:CreateAccessKey',
      resource: 'arn:aws:iam::123456789012:user/ci-deployer',
      sourceIp: '198.51.100.14',
      mfa: true,
      identityPolicy: {
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'DeveloperAdminRole',
            Effect: 'Allow',
            Action: '*',
            Resource: '*'
          }
        ]
      },
      boundaryPolicy: {
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'BoundaryAllowedServices',
            Effect: 'Allow',
            Action: ['s3:*', 'logs:*', 'ec2:Describe*', 'cloudwatch:Get*'],
            Resource: '*'
          },
          {
            Sid: 'DenyPrivilegeEscalation',
            Effect: 'Deny',
            Action: ['iam:*', 'organizations:*'],
            Resource: '*'
          }
        ]
      }
    },
    'ip-restricted-prod': {
      name: 'IP-Restricted Prod Access',
      desc: 'Allows EC2/RDS prod changes only from corporate VPN CIDR 203.0.113.0/24.',
      action: 'ec2:TerminateInstances',
      resource: 'arn:aws:ec2:us-east-1:123456789012:instance/i-0abc1234',
      sourceIp: '198.51.100.88',
      mfa: true,
      identityPolicy: {
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'AllowOpsFromCorpVpn',
            Effect: 'Allow',
            Action: ['ec2:*', 'rds:RebootDBInstance'],
            Resource: '*',
            Condition: {
              IpAddress: { 'aws:SourceIp': '203.0.113.0/24' },
              Bool: { 'aws:MultiFactorAuthPresent': 'true' }
            }
          },
          {
            Sid: 'DenyOutsideVpn',
            Effect: 'Deny',
            Action: ['ec2:TerminateInstances', 'rds:Delete*'],
            Resource: '*',
            Condition: {
              NotIpAddress: { 'aws:SourceIp': '203.0.113.0/24' }
            }
          }
        ]
      },
      boundaryPolicy: null
    }
  };

  function evalIamCondition(cond, ctx) {
    if (!cond || typeof cond !== 'object') return { matched: true, detail: 'No Condition block' };
    const checks = [];
    for (const op of Object.keys(cond)) {
      const kvs = cond[op] || {};
      for (const key of Object.keys(kvs)) {
        const expected = Array.isArray(kvs[key]) ? kvs[key] : [kvs[key]];
        const actual = String(
          key === 'aws:SourceIp' ? (ctx.sourceIp || '') :
          key === 'aws:MultiFactorAuthPresent' ? (ctx.mfa ? 'true' : 'false') :
          key === 's3:prefix' ? (ctx.prefix || (ctx.resource || '').split('/').slice(1).join('/') || 'reports/') :
          (ctx[key] || '')
        );
        let ok = false;
        if (op === 'StringEquals') ok = expected.some((v) => String(v) === actual);
        else if (op === 'StringNotEquals') ok = expected.every((v) => String(v) !== actual);
        else if (op === 'StringLike') ok = matchesAny(actual, expected, false);
        else if (op === 'Bool') ok = expected.some((v) => String(v).toLowerCase() === actual.toLowerCase());
        else if (op === 'IpAddress') ok = expected.some((cidr) => ipInCidr(actual, cidr));
        else if (op === 'NotIpAddress') ok = expected.every((cidr) => !ipInCidr(actual, cidr));
        else ok = false;
        checks.push(`${op}(${key}=${actual} vs [${expected.join(', ')}]) → ${ok ? 'TRUE' : 'FALSE'}`);
        if (!ok) return { matched: false, detail: checks.join('; ') };
      }
    }
    return { matched: true, detail: checks.join('; ') };
  }

  function evalSinglePolicy(policyObj, label, req) {
    const matched = [];
    const stmts = (policyObj && Array.isArray(policyObj.Statement)) ? policyObj.Statement : [];
    stmts.forEach((st, idx) => {
      const sid = st.Sid || `Stmt#${idx + 1}`;
      const actOk = st.Action ? matchesAny(req.action, st.Action, true) : false;
      const resOk = st.Resource ? matchesAny(req.resource, st.Resource, false) : false;
      const condRes = evalIamCondition(st.Condition, req);
      const hit = actOk && resOk && condRes.matched;
      matched.push({
        policy: label,
        sid,
        effect: st.Effect === 'Deny' ? 'Deny' : 'Allow',
        actionMatch: actOk,
        resourceMatch: resOk,
        conditionMatch: condRes.matched,
        conditionDetail: condRes.detail,
        hit
      });
    });
    return matched;
  }

  function evaluateIam(identityPolicy, req, boundaryPolicy) {
    const idTraces = evalSinglePolicy(identityPolicy, 'Identity Policy', req);
    const bTraces = boundaryPolicy ? evalSinglePolicy(boundaryPolicy, 'Permissions Boundary', req) : [];
    const allTraces = [...idTraces, ...bTraces];

    const idDenies = idTraces.filter((t) => t.hit && t.effect === 'Deny');
    const bDenies = bTraces.filter((t) => t.hit && t.effect === 'Deny');
    const idAllows = idTraces.filter((t) => t.hit && t.effect === 'Allow');
    const bAllows = bTraces.filter((t) => t.hit && t.effect === 'Allow');

    const steps = [];
    steps.push('Start with default decision: IMPLICIT_DENY.');

    if (idDenies.length || bDenies.length) {
      const first = idDenies[0] || bDenies[0];
      steps.push(`Explicit Deny matched in ${first.policy} (${first.sid}). Evaluation stops immediately.`);
      return {
        decision: 'EXPLICIT_DENY',
        reason: `Explicitly denied by ${first.policy} statement "${first.sid}". Explicit Deny always overrides every Allow.`,
        traces: allTraces,
        matchedStatements: [...idDenies, ...bDenies],
        steps
      };
    }
    steps.push('No Explicit Deny matched across attached policies.');

    if (!idAllows.length) {
      steps.push('No Allow statement matched in Identity Policy.');
      return {
        decision: 'IMPLICIT_DENY',
        reason: 'No Allow statement matched the requested Action, Resource, and Conditions in the Identity Policy.',
        traces: allTraces,
        matchedStatements: [],
        steps
      };
    }
    steps.push(`Identity Policy Allow matched: ${idAllows.map((t) => t.sid).join(', ')}.`);

    if (boundaryPolicy) {
      if (!bAllows.length) {
        steps.push('Permissions Boundary is attached but has NO matching Allow statement.');
        return {
          decision: 'IMPLICIT_DENY',
          reason: `Identity Policy allowed (${idAllows[0].sid}), but Permissions Boundary did not allow "${req.action}". Effective access = intersection.`,
          traces: allTraces,
          matchedStatements: idAllows,
          steps
        };
      }
      steps.push(`Permissions Boundary Allow matched: ${bAllows.map((t) => t.sid).join(', ')}.`);
    }

    steps.push('All required policies allow and no Explicit Deny exists → FINAL: ALLOW.');
    return {
      decision: 'ALLOW',
      reason: boundaryPolicy
        ? `Allowed by Identity (${idAllows[0].sid}) AND permitted within Permissions Boundary (${bAllows[0].sid}).`
        : `Allowed by Identity Policy statement "${idAllows[0].sid}" with no overriding Deny.`,
      traces: allTraces,
      matchedStatements: [...idAllows, ...bAllows],
      steps
    };
  }

  /* ==========================================================================
     LAB 2: VPC, SUBNETS, ROUTE TABLES (LPM) & SG VS NACL EVALUATOR
     ========================================================================== */
  const DEFAULT_VPC = {
    cidr: '10.0.0.0/16',
    name: 'prod-vpc (us-east-1)',
    subnets: [
      { id: 'pub-a', name: 'Public-A', az: 'us-east-1a', cidr: '10.0.1.0/24', tier: 'public', routeTable: 'rt-public', nacl: 'nacl-public' },
      { id: 'pub-b', name: 'Public-B', az: 'us-east-1b', cidr: '10.0.2.0/24', tier: 'public', routeTable: 'rt-public', nacl: 'nacl-public' },
      { id: 'app-a', name: 'Private-App-A', az: 'us-east-1a', cidr: '10.0.11.0/24', tier: 'private-app', routeTable: 'rt-private-app', nacl: 'nacl-app' },
      { id: 'app-b', name: 'Private-App-B', az: 'us-east-1b', cidr: '10.0.12.0/24', tier: 'private-app', routeTable: 'rt-private-app', nacl: 'nacl-app' },
      { id: 'db-a', name: 'Private-Data-A', az: 'us-east-1a', cidr: '10.0.21.0/24', tier: 'private-db', routeTable: 'rt-private-db', nacl: 'nacl-db' },
      { id: 'db-b', name: 'Private-Data-B', az: 'us-east-1b', cidr: '10.0.22.0/24', tier: 'private-db', routeTable: 'rt-private-db', nacl: 'nacl-db' }
    ],
    routeTables: {
      'rt-public': [
        { dest: '10.0.0.0/16', target: 'local', note: 'VPC internal routing' },
        { dest: '10.0.21.0/24', target: 'local', note: 'Specific data subnet local route' },
        { dest: '0.0.0.0/0', target: 'igw-01a2b3', note: 'Internet Gateway (public)' }
      ],
      'rt-private-app': [
        { dest: '10.0.0.0/16', target: 'local', note: 'VPC internal routing' },
        { dest: '52.216.0.0/15', target: 'vpce-s3-gw', note: 'S3 Gateway Endpoint (no NAT cost!)' },
        { dest: '0.0.0.0/0', target: 'nat-gw-a', note: 'NAT Gateway for outbound APIs' }
      ],
      'rt-private-db': [
        { dest: '10.0.0.0/16', target: 'local', note: 'VPC internal only — no internet route' }
      ]
    }
  };

  function validateVpcSubnets(vpcCidr, subnets) {
    const issues = [];
    for (const s of subnets) {
      if (!parseCidr(s.cidr)) issues.push(`Invalid CIDR on ${s.name}: ${s.cidr}`);
      else if (!cidrContains(vpcCidr, s.cidr)) issues.push(`${s.name} (${s.cidr}) falls outside VPC ${vpcCidr}`);
    }
    for (let i = 0; i < subnets.length; i++) {
      for (let j = i + 1; j < subnets.length; j++) {
        if (cidrOverlaps(subnets[i].cidr, subnets[j].cidr)) {
          issues.push(`Overlap detected: ${subnets[i].name} (${subnets[i].cidr}) overlaps ${subnets[j].name} (${subnets[j].cidr})`);
        }
      }
    }
    return { valid: issues.length === 0, issues };
  }

  function matchRoute(routes, destIp) {
    const matches = [];
    for (const r of routes) {
      const c = parseCidr(r.dest);
      if (c && ipInCidr(destIp, r.dest)) {
        matches.push({ ...r, prefixLen: c.prefix });
      }
    }
    matches.sort((a, b) => b.prefixLen - a.prefixLen);
    return { winner: matches[0] || null, candidates: matches };
  }

  function evalFirewall({ protocol, port, srcIp, sgAllowsInbound, naclInRules, naclOutRules, ephemeralPort = 52344 }) {
    // Security Group is STATEFUL: allow inbound implies return traffic allowed automatically.
    const sgIn = !!sgAllowsInbound;
    const sgReturn = sgIn; // automatic connection tracking

    // NACL is STATELESS: ascending rule number evaluation for BOTH inbound and outbound ephemeral!
    function checkNacl(rules, checkPort) {
      const sorted = [...rules].sort((a, b) => a.num - b.num);
      for (const r of sorted) {
        const protoOk = r.proto === 'ALL' || r.proto === protocol;
        const portOk = checkPort >= r.fromPort && checkPort <= r.toPort;
        const cidrOk = ipInCidr(srcIp, r.cidr);
        if (protoOk && portOk && cidrOk) return { action: r.action, rule: r };
      }
      return { action: 'DENY', rule: { num: '*', action: 'DENY', note: 'Implicit default deny (*)' } };
    }

    const naclIn = checkNacl(naclInRules, port);
    const naclOut = checkNacl(naclOutRules, ephemeralPort);
    const allowed = sgIn && naclIn.action === 'ALLOW' && naclOut.action === 'ALLOW';
    let failReason = '';
    if (!sgIn) failReason = 'Blocked by Security Group (no matching Allow inbound rule).';
    else if (naclIn.action !== 'ALLOW') failReason = `Blocked by NACL Inbound Rule #${naclIn.rule.num}.`;
    else if (naclOut.action !== 'ALLOW') failReason = `Request arrived, but return packet to ephemeral port ${ephemeralPort} was blocked by stateless NACL Outbound Rule #${naclOut.rule.num}!`;

    return { allowed, sgIn, sgReturn, naclIn, naclOut, failReason };
  }

  const VPC_TRACES = {
    'internet-to-alb': {
      label: 'Internet → ALB (HTTPS 443)',
      src: '198.51.100.77', dest: '10.0.1.25', proto: 'TCP', port: 443, rt: 'rt-public',
      hops: ['Internet', 'IGW', 'Public-A (NACL)', 'ALB SG (443)', 'ALB'],
      sgOk: true, naclInOk: true, naclOutOk: true,
      note: 'Public subnet routes 0.0.0.0/0 → igw-01a2b3. ALB SG allows TCP/443 from 0.0.0.0/0 and returns automatically (stateful).'
    },
    'alb-to-app': {
      label: 'ALB → App EC2 (HTTP 8080)',
      src: '10.0.1.25', dest: '10.0.11.42', proto: 'TCP', port: 8080, rt: 'rt-private-app',
      hops: ['ALB', 'VPC Router (local)', 'Private-App-A (NACL)', 'App SG (from ALB-SG)', 'App EC2'],
      sgOk: true, naclInOk: true, naclOutOk: true,
      note: 'Matches 10.0.0.0/16 → local. App SG references sg-alb rather than broad IPs.'
    },
    'app-to-rds': {
      label: 'App EC2 → RDS Postgres (5432)',
      src: '10.0.11.42', dest: '10.0.21.15', proto: 'TCP', port: 5432, rt: 'rt-private-db',
      hops: ['App EC2', 'VPC Router (local)', 'Private-Data-A (NACL)', 'RDS SG (from App-SG)', 'RDS Primary'],
      sgOk: true, naclInOk: true, naclOutOk: true,
      note: 'Private data subnet has zero internet route. RDS SG strictly permits TCP/5432 from sg-app only.'
    },
    'app-to-s3-endpoint': {
      label: 'App EC2 → S3 (Gateway Endpoint)',
      src: '10.0.11.42', dest: '52.216.44.10', proto: 'TCP', port: 443, rt: 'rt-private-app',
      hops: ['App EC2', 'Route LPM (/15 beats /0)', 'vpce-s3-gw', 'Amazon S3'],
      sgOk: true, naclInOk: true, naclOutOk: true,
      note: 'Longest-Prefix Match picks 52.216.0.0/15 → vpce-s3-gw instead of 0.0.0.0/0 → NAT, saving ~$0.045/GB!'
    },
    'app-to-internet-nat': {
      label: 'App EC2 → External API (via NAT)',
      src: '10.0.11.42', dest: '93.184.216.34', proto: 'TCP', port: 443, rt: 'rt-private-app',
      hops: ['App EC2', 'rt-private-app (0.0.0.0/0)', 'NAT Gateway (Public-A)', 'IGW', 'External API'],
      sgOk: true, naclInOk: true, naclOutOk: true,
      note: 'Private instances initiate outbound calls via NAT Gateway; external hosts cannot initiate inbound connections back.'
    },
    'internet-to-rds': {
      label: 'Internet → RDS Direct (Blocked!)',
      src: '198.51.100.77', dest: '10.0.21.15', proto: 'TCP', port: 5432, rt: 'rt-private-db',
      hops: ['Internet', 'IGW', 'DROP: No public IP / No IGW route / SG Deny'],
      sgOk: false, naclInOk: false, naclOutOk: false,
      note: 'Blocked at 3 independent layers: Private subnet has no IGW route, RDS has no public IP, and RDS SG denies internet CIDRs.'
    }
  };

  /* ==========================================================================
     LAB 3: OPENTELEMETRY DISTRIBUTED TRACING WATERFALL
     ========================================================================== */
  function parseTraceParent(header) {
    const s = String(header || '').trim();
    const m = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/.exec(s);
    if (!m) return { valid: false, error: 'Expected format: version(2)-traceId(32)-parentSpanId(16)-flags(2) in lowercase hex.' };
    const [, version, traceId, spanId, flags] = m;
    if (version !== '00') return { valid: false, error: `Unsupported version "${version}" (W3C spec v1 uses "00").` };
    if (/^0+$/.test(traceId)) return { valid: false, error: 'trace-id cannot be all zeros (invalid per W3C spec).' };
    if (/^0+$/.test(spanId)) return { valid: false, error: 'parent-id (span-id) cannot be all zeros (invalid per W3C spec).' };
    const flagByte = parseInt(flags, 16);
    return {
      valid: true,
      version,
      traceId,
      spanId,
      flags,
      sampled: (flagByte & 0x01) === 1,
      flagBits: flagByte.toString(2).padStart(8, '0')
    };
  }

  function buildTraceParent(traceId, spanId, sampled) {
    return `00-${traceId}-${spanId}-${sampled ? '01' : '00'}`;
  }

  function computeCriticalPath(spans) {
    const byId = {};
    const children = {};
    spans.forEach((s) => { byId[s.id] = s; children[s.id] = []; });
    spans.forEach((s) => { if (s.parent && children[s.parent]) children[s.parent].push(s); });
    const crit = new Set();
    let cur = spans.find((s) => !s.parent) || spans[0];
    while (cur) {
      crit.add(cur.id);
      const kids = children[cur.id] || [];
      if (!kids.length) break;
      // Pick the child that ends latest (closest to bottleneck end)
      kids.sort((a, b) => (b.start + b.dur) - (a.start + a.dur));
      cur = kids[0];
    }
    return crit;
  }

  function makeTraces() {
    const nPlus1Spans = [
      { id: 'sp-1', parent: null, svc: 'api-gateway', op: 'POST /v1/orders', start: 0, dur: 612, status: 'OK', attrs: { 'http.method': 'POST', 'http.status_code': 200, 'net.peer.ip': '203.0.113.10' } },
      { id: 'sp-2', parent: 'sp-1', svc: 'auth-service', op: 'VerifyJWT', start: 6, dur: 18, status: 'OK', attrs: { 'auth.alg': 'RS256', 'auth.tenant': 'acme' } },
      { id: 'sp-3', parent: 'sp-1', svc: 'order-service', op: 'CreateOrder', start: 26, dur: 562, status: 'OK', attrs: { 'order.items': 10, 'warning': 'N+1 sequential DB queries detected!' } }
    ];
    for (let i = 0; i < 10; i++) {
      nPlus1Spans.push({
        id: `sp-db-${i + 1}`, parent: 'sp-3', svc: 'postgres-db', op: `SELECT price FROM sku WHERE id=${100 + i}`,
        start: 38 + i * 44, dur: 41, status: 'OK',
        attrs: { 'db.system': 'postgresql', 'db.operation': 'SELECT', 'db.statement': `SELECT price, stock FROM sku WHERE id = ${100 + i}` }
      });
    }
    nPlus1Spans.push(
      { id: 'sp-pay', parent: 'sp-3', svc: 'payment-service', op: 'ChargeCard', start: 482, dur: 82, status: 'OK', attrs: { 'payment.provider': 'stripe', 'amount_cents': 12900 } },
      { id: 'sp-kaf', parent: 'sp-1', svc: 'kafka-broker', op: 'produce order.created', start: 590, dur: 14, status: 'OK', attrs: { 'messaging.system': 'kafka', 'messaging.destination': 'order.created' } }
    );

    const scenarios = {
      healthy: {
        name: 'Healthy Checkout',
        summary: 'Balanced fan-out with parallel payment & inventory calls; p50-like 184 ms total.',
        traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
        spans: [
          { id: 's1', parent: null, svc: 'api-gateway', op: 'POST /v1/checkout', start: 0, dur: 184, status: 'OK', attrs: { 'http.method': 'POST', 'http.route': '/v1/checkout', 'http.status_code': 200 } },
          { id: 's2', parent: 's1', svc: 'auth-service', op: 'VerifyJWT', start: 6, dur: 19, status: 'OK', attrs: { 'auth.cache_hit': true, 'auth.alg': 'RS256' } },
          { id: 's3', parent: 's1', svc: 'order-service', op: 'ProcessCheckout', start: 27, dur: 140, status: 'OK', attrs: { 'order.id': 'ord-94821', 'order.region': 'us-east-1' } },
          { id: 's4', parent: 's3', svc: 'payment-service', op: 'AuthorizeCharge', start: 34, dur: 98, status: 'OK', attrs: { 'payment.gateway': 'stripe', 'payment.currency': 'USD', 'http.status_code': 200 } },
          { id: 's5', parent: 's3', svc: 'inventory-service', op: 'ReserveStock', start: 34, dur: 52, status: 'OK', attrs: { 'db.system': 'postgresql', 'sku.count': 2 } },
          { id: 's6', parent: 's3', svc: 'kafka-broker', op: 'publish order.confirmed', start: 136, dur: 24, status: 'OK', attrs: { 'messaging.system': 'kafka', 'messaging.partition': 4 } },
          { id: 's7', parent: 's6', svc: 'notification-service', op: 'SendReceiptEmail', start: 148, dur: 32, status: 'OK', attrs: { 'channel': 'email', 'async': true } }
        ]
      },
      'n-plus-1': {
        name: 'N+1 DB Query',
        summary: '10 sequential SELECTs inside a loop turn a 12 ms batch lookup into 440 ms of wasted RTT!',
        traceparent: '00-7d4b1982fa304c9e82b1d70091c6e412-a1b2c3d4e5f60718-01',
        spans: nPlus1Spans
      },
      'retry-storm': {
        name: 'Retry Storm',
        summary: 'Payment gateway flickers 503; unjittered retries triple traffic and inflate tail latency to 1,420 ms.',
        traceparent: '00-9f112233445566778899aabbccddeeff-1122334455667788-01',
        spans: [
          { id: 'r1', parent: null, svc: 'api-gateway', op: 'POST /v1/checkout', start: 0, dur: 1420, status: 'OK', attrs: { 'http.status_code': 200, 'retry.amplification': '3×' } },
          { id: 'r2', parent: 'r1', svc: 'auth-service', op: 'VerifyJWT', start: 5, dur: 16, status: 'OK', attrs: { 'auth.cache_hit': true } },
          { id: 'r3', parent: 'r1', svc: 'order-service', op: 'ProcessCheckout', start: 24, dur: 1370, status: 'OK', attrs: { 'resilience.retries': 2 } },
          { id: 'r4', parent: 'r3', svc: 'payment-service', op: 'ChargeCard (attempt 1)', start: 30, dur: 290, status: 'ERROR', attrs: { 'http.status_code': 503, 'error.type': 'ServiceUnavailable' } },
          { id: 'r5', parent: 'r3', svc: 'payment-service', op: 'ChargeCard (attempt 2)', start: 420, dur: 380, status: 'ERROR', attrs: { 'http.status_code': 503, 'backoff_ms': 100 } },
          { id: 'r6', parent: 'r3', svc: 'payment-service', op: 'ChargeCard (attempt 3)', start: 1000, dur: 375, status: 'OK', attrs: { 'http.status_code': 200, 'backoff_ms': 200 } },
          { id: 'r7', parent: 'r1', svc: 'kafka-broker', op: 'publish order.confirmed', start: 1396, dur: 18, status: 'OK', attrs: { 'messaging.destination': 'order.confirmed' } }
        ]
      },
      timeout: {
        name: 'Slow Downstream Timeout',
        summary: 'Inventory DB lock stalls request for 2,000 ms socket timeout before failing over with HTTP 504.',
        traceparent: '00-31415926535897932384626433832795-0f1e2d3c4b5a6978-01',
        spans: [
          { id: 't1', parent: null, svc: 'api-gateway', op: 'POST /v1/checkout', start: 0, dur: 2150, status: 'ERROR', attrs: { 'http.status_code': 504, 'error.message': 'Upstream timeout' } },
          { id: 't2', parent: 't1', svc: 'auth-service', op: 'VerifyJWT', start: 8, dur: 17, status: 'OK', attrs: { 'auth.tenant': 'enterprise' } },
          { id: 't3', parent: 't1', svc: 'order-service', op: 'ProcessCheckout', start: 28, dur: 2100, status: 'ERROR', attrs: { 'circuit_breaker': 'HALF_OPEN' } },
          { id: 't4', parent: 't3', svc: 'inventory-service', op: 'ReserveStock (lock wait)', start: 40, dur: 2010, status: 'ERROR', attrs: { 'http.timeout_ms': 2000, 'db.lock_wait': 'row_exclusive' } },
          { id: 't5', parent: 't3', svc: 'notification-service', op: 'AlertOpsWebhook', start: 2060, dur: 58, status: 'OK', attrs: { 'fallback': 'queued_dead_letter' } }
        ]
      }
    };
    Object.values(scenarios).forEach((sc) => {
      sc.totalDur = Math.max(...sc.spans.map((s) => s.start + s.dur));
      sc.criticalPath = Array.from(computeCriticalPath(sc.spans));
    });
    return scenarios;
  }

  /* ==========================================================================
     LAB 4: PROMETHEUS / PROMQL TIME-SERIES STORE & SUBSET EVALUATOR
     ========================================================================== */
  function buildMetricsStore() {
    const N = 60; // 60 samples, 1 min step (last 60m)
    const series = [];
    const stepSec = 60;
    const baseTs = 1700000000;
    const timestamps = Array.from({ length: N }, (_, i) => baseTs + i * stepSec);

    function bump(i, amp) {
      // Traffic wave + incident spike around t=32..40
      const wave = 1 + 0.25 * Math.sin(i / 6);
      const spike = (i >= 32 && i <= 40) ? (1 + amp * Math.sin(((i - 32) / 8) * Math.PI)) : 1;
      return wave * spike;
    }

    const instances = ['api-1', 'api-2'];
    const routes = [
      { route: '/api/orders', method: 'POST', baseRps: 42, errFrac: 0.008, p95Base: 0.18 },
      { route: '/api/search', method: 'GET', baseRps: 95, errFrac: 0.003, p95Base: 0.11 }
    ];

    // http_requests_total (monotonic counters)
    instances.forEach((inst, ii) => {
      routes.forEach((r) => {
        let okTotal = 10000 + ii * 800;
        let errTotal = 80 + ii * 10;
        const okVals = [];
        const errVals = [];
        for (let i = 0; i < N; i++) {
          const factor = bump(i, 0.9) * (ii === 0 ? 1.05 : 0.95);
          const reqs = r.baseRps * stepSec * factor;
          const incErr = (i >= 32 && i <= 40) ? r.errFrac * 6.5 : r.errFrac;
          okTotal += Math.round(reqs * (1 - incErr));
          errTotal += Math.round(reqs * incErr);
          okVals.push(okTotal);
          errVals.push(errTotal);
        }
        series.push({ metric: 'http_requests_total', labels: { instance: inst, route: r.route, method: r.method, status: '200' }, values: okVals });
        series.push({ metric: 'http_requests_total', labels: { instance: inst, route: r.route, method: r.method, status: '500' }, values: errVals });
      });
    });

    // http_request_duration_seconds_bucket (cumulative monotonic histogram counters)
    const buckets = ['0.05', '0.1', '0.25', '0.5', '1', '2.5', '+Inf'];
    instances.forEach((inst, ii) => {
      const cum = {};
      buckets.forEach((b) => { cum[b] = 0; });
      const histValues = {};
      buckets.forEach((b) => { histValues[b] = []; });
      for (let i = 0; i < N; i++) {
        const inc = (i >= 32 && i <= 40);
        const total = Math.round(135 * stepSec * bump(i, 0.8) * (ii === 0 ? 1.04 : 0.96));
        const dist = inc
          ? [0.18, 0.36, 0.62, 0.80, 0.92, 0.98, 1.0]
          : [0.42, 0.72, 0.91, 0.97, 0.992, 0.998, 1.0];
        let prev = 0;
        buckets.forEach((b, bi) => {
          const delta = Math.round(total * dist[bi]);
          prev = Math.max(prev, delta);
          cum[b] += prev;
          histValues[b].push(cum[b]);
        });
      }
      buckets.forEach((b) => {
        series.push({ metric: 'http_request_duration_seconds_bucket', labels: { instance: inst, le: b }, values: histValues[b] });
      });
    });

    // process_cpu_seconds_total (monotonic counter)
    instances.forEach((inst, ii) => {
      let c = 1200 + ii * 140;
      const vals = [];
      for (let i = 0; i < N; i++) {
        const util = (0.28 + 0.12 * Math.sin(i / 5) + (i >= 32 && i <= 40 ? 0.38 : 0)) * (ii === 0 ? 1.06 : 0.94);
        c += util * stepSec;
        vals.push(Number(c.toFixed(2)));
      }
      series.push({ metric: 'process_cpu_seconds_total', labels: { instance: inst }, values: vals });
    });

    // node_memory_bytes (gauge)
    instances.forEach((inst, ii) => {
      const cap = 8 * 1024 * 1024 * 1024;
      const usedVals = [];
      const freeVals = [];
      for (let i = 0; i < N; i++) {
        const used = Math.round(cap * (0.56 + 0.08 * Math.sin(i / 7) + (i >= 32 && i <= 40 ? 0.14 : 0) + ii * 0.03));
        usedVals.push(used);
        freeVals.push(cap - used);
      }
      series.push({ metric: 'node_memory_bytes', labels: { instance: inst, mode: 'used' }, values: usedVals });
      series.push({ metric: 'node_memory_bytes', labels: { instance: inst, mode: 'free' }, values: freeVals });
    });

    return { timestamps, stepSec, N, series };
  }

  function parseDurationSteps(str, stepSec) {
    const m = /^(\d+)([smhd])$/.exec(String(str).trim());
    if (!m) return 5;
    const n = Number(m[1]);
    const mult = { s: 1, m: 60, h: 3600, d: 86400 }[m[2]];
    return Math.max(1, Math.round((n * mult) / stepSec));
  }

  function parseLabelMatchers(raw) {
    if (!raw || !raw.trim()) return [];
    const matchers = [];
    const re = /([a-zA-Z_][a-zA-Z0-9_]*)\s*(=~|!~|!=|=)\s*"([^"]*)"/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      matchers.push({ name: m[1], op: m[2], value: m[3] });
    }
    return matchers;
  }

  function matchSeriesLabels(labels, matchers) {
    return matchers.every((m) => {
      const actual = labels[m.name] ?? '';
      if (m.op === '=') return actual === m.value;
      if (m.op === '!=') return actual !== m.value;
      if (m.op === '=~') return new RegExp('^(' + m.value + ')$').test(actual);
      if (m.op === '!~') return !new RegExp('^(' + m.value + ')$').test(actual);
      return false;
    });
  }

  function labelKey(labels, keep) {
    const keys = keep ? keep.filter((k) => labels[k] !== undefined) : Object.keys(labels).sort();
    return keys.map((k) => `${k}="${labels[k]}"`).join(',');
  }

  function splitTopLevel(expr, ops) {
    let depth = 0, inStr = false;
    for (let i = expr.length - 1; i >= 0; i--) {
      const ch = expr[i];
      if (ch === '"') inStr = !inStr;
      else if (!inStr) {
        if (ch === ')') depth++;
        else if (ch === '(') depth--;
        else if (depth === 0 && ops.includes(ch)) {
          // Avoid splitting scientific notation or leading unary minus
          if (ch === '-' && i === 0) continue;
          return { op: ch, left: expr.slice(0, i).trim(), right: expr.slice(i + 1).trim() };
        }
      }
    }
    return null;
  }

  function evalPromql(query, store) {
    const N = store.N;

    function evalExpr(raw) {
      const q = raw.trim();
      if (!q) throw new Error('Empty PromQL expression');

      // Strip redundant outer parens
      if (q.startsWith('(') && q.endsWith(')')) {
        let d = 0, ok = true;
        for (let i = 0; i < q.length - 1; i++) {
          if (q[i] === '(') d++;
          else if (q[i] === ')') d--;
          if (d === 0) { ok = false; break; }
        }
        if (ok) return evalExpr(q.slice(1, -1));
      }

      // Numeric literal
      if (/^-?\d+(\.\d+)?$/.test(q)) {
        const val = Number(q);
        return { kind: 'scalar', value: val, series: [{ labels: {}, values: Array(N).fill(val) }] };
      }

      // Binary + / -
      const addSplit = splitTopLevel(q, ['+', '-']);
      if (addSplit && addSplit.left && addSplit.right) {
        return combineVectors(evalExpr(addSplit.left), evalExpr(addSplit.right), addSplit.op);
      }
      // Binary * /
      const mulSplit = splitTopLevel(q, ['*', '/']);
      if (mulSplit && mulSplit.left && mulSplit.right) {
        return combineVectors(evalExpr(mulSplit.left), evalExpr(mulSplit.right), mulSplit.op);
      }

      // Function call: fn(...) optionally with aggregation modifier `by (...)` / `without (...)`
      const aggMatch = /^(sum|avg|max|min|count)\s+(by|without)\s*\(([^)]*)\)\s*\((.*)\)$/s.exec(q);
      if (aggMatch) {
        const [, fn, mod, lblsRaw, inner] = aggMatch;
        const lbls = lblsRaw.split(',').map((s) => s.trim()).filter(Boolean);
        return applyAgg(fn, evalExpr(inner), mod, lbls);
      }
      const aggPrefix = /^(sum|avg|max|min|count)\s*\((.*)\)\s*(by|without)\s*\(([^)]*)\)$/s.exec(q);
      if (aggPrefix) {
        const [, fn, inner, mod, lblsRaw] = aggPrefix;
        const lbls = lblsRaw.split(',').map((s) => s.trim()).filter(Boolean);
        return applyAgg(fn, evalExpr(inner), mod, lbls);
      }
      const aggPlain = /^(sum|avg|max|min|count)\s*\((.*)\)$/s.exec(q);
      if (aggPlain) {
        return applyAgg(aggPlain[1], evalExpr(aggPlain[2]), 'by', []);
      }

      // histogram_quantile(phi, inner)
      const hq = /^histogram_quantile\s*\(\s*([0-9.]+)\s*,\s*(.*)\)$/s.exec(q);
      if (hq) {
        const phi = Number(hq[1]);
        const innerRes = evalExpr(hq[2]);
        return computeHistogramQuantile(phi, innerRes.series, N);
      }

      // Range vector functions: rate / irate / increase / avg_over_time / max_over_time
      const rngFn = /^(rate|irate|increase|avg_over_time|max_over_time)\s*\(\s*([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{([^}]*)\})?\s*\[([^\]]+)\]\s*\)$/.exec(q);
      if (rngFn) {
        const [, fn, metric, lraw, durStr] = rngFn;
        const winSteps = parseDurationSteps(durStr, store.stepSec);
        const matchers = parseLabelMatchers(lraw);
        const matched = store.series.filter((s) => s.metric === metric && matchSeriesLabels(s.labels, matchers));
        return {
          kind: 'vector',
          series: matched.map((s) => ({
            labels: { ...s.labels },
            values: computeRangeFn(fn, s.values, winSteps, store.stepSec)
          }))
        };
      }

      // Instant selector: metric{labels}
      const sel = /^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{([^}]*)\})?$/.exec(q);
      if (sel) {
        const [, metric, lraw] = sel;
        const matchers = parseLabelMatchers(lraw);
        const matched = store.series.filter((s) => s.metric === metric && matchSeriesLabels(s.labels, matchers));
        return {
          kind: 'vector',
          series: matched.map((s) => ({ labels: { ...s.labels }, values: [...s.values] }))
        };
      }

      throw new Error(`Unsupported or malformed PromQL syntax: "${q}"`);
    }

    function computeRangeFn(fn, vals, win, stepSec) {
      return vals.map((_, i) => {
        const start = Math.max(0, i - win);
        if (fn === 'avg_over_time') {
          let sum = 0, c = 0;
          for (let j = start; j <= i; j++) { sum += vals[j]; c++; }
          return Number((sum / Math.max(1, c)).toFixed(4));
        }
        if (fn === 'max_over_time') {
          let mx = -Infinity;
          for (let j = start; j <= i; j++) if (vals[j] > mx) mx = vals[j];
          return Number(mx.toFixed(4));
        }
        if (i === 0) return Number((vals.length > 1 ? Math.max(0, vals[1] - vals[0]) / (fn === 'increase' ? 1 : stepSec) : 0).toFixed(4));
        const sIdx = fn === 'irate' ? Math.max(0, i - 1) : start;
        const delta = Math.max(0, vals[i] - vals[sIdx]);
        const spanSec = Math.max(stepSec, (i - sIdx) * stepSec);
        if (fn === 'increase') return Number(delta.toFixed(4));
        return Number((delta / spanSec).toFixed(4));
      });
    }

    function applyAgg(fn, vec, mod, lbls) {
      const groups = new Map();
      vec.series.forEach((s) => {
        let outLabels = {};
        if (mod === 'by') {
          lbls.forEach((k) => { if (s.labels[k] !== undefined) outLabels[k] = s.labels[k]; });
        } else {
          Object.keys(s.labels).forEach((k) => { if (!lbls.includes(k)) outLabels[k] = s.labels[k]; });
        }
        const key = labelKey(outLabels);
        if (!groups.has(key)) groups.set(key, { labels: outLabels, list: [] });
        groups.get(key).list.push(s.values);
      });
      const out = [];
      groups.forEach(({ labels, list }) => {
        const vals = Array.from({ length: N }, (_, i) => {
          const xs = list.map((a) => a[i]);
          if (fn === 'sum') return Number(xs.reduce((a, b) => a + b, 0).toFixed(4));
          if (fn === 'avg') return Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(4));
          if (fn === 'max') return Number(Math.max(...xs).toFixed(4));
          if (fn === 'min') return Number(Math.min(...xs).toFixed(4));
          if (fn === 'count') return xs.length;
          return 0;
        });
        out.push({ labels, values: vals });
      });
      return { kind: 'vector', series: out };
    }

    function combineVectors(L, R, op) {
      function calc(a, b) {
        if (op === '+') return a + b;
        if (op === '-') return a - b;
        if (op === '*') return a * b;
        if (op === '/') return b === 0 ? 0 : a / b;
        return 0;
      }
      if (L.kind === 'scalar' && R.kind === 'scalar') {
        const v = Number(calc(L.value, R.value).toFixed(4));
        return { kind: 'scalar', value: v, series: [{ labels: {}, values: Array(N).fill(v) }] };
      }
      if (L.kind === 'scalar') {
        return { kind: 'vector', series: R.series.map((s) => ({ labels: s.labels, values: s.values.map((x) => Number(calc(L.value, x).toFixed(4))) })) };
      }
      if (R.kind === 'scalar') {
        return { kind: 'vector', series: L.series.map((s) => ({ labels: s.labels, values: s.values.map((x) => Number(calc(x, R.value).toFixed(4))) })) };
      }
      // Match by identical label sets or single-series broadcast
      const rMap = new Map(R.series.map((s) => [labelKey(s.labels), s]));
      const out = [];
      L.series.forEach((ls) => {
        const match = rMap.get(labelKey(ls.labels)) || (R.series.length === 1 ? R.series[0] : null);
        if (!match) return;
        out.push({
          labels: ls.labels,
          values: ls.values.map((x, i) => Number(calc(x, match.values[i]).toFixed(4)))
        });
      });
      return { kind: 'vector', series: out };
    }

    function computeHistogramQuantile(phi, seriesList, len) {
      const grouped = new Map();
      seriesList.forEach((s) => {
        const leStr = s.labels.le;
        if (leStr === undefined) return;
        const le = leStr === '+Inf' ? Infinity : Number(leStr);
        const rest = { ...s.labels };
        delete rest.le;
        const key = labelKey(rest);
        if (!grouped.has(key)) grouped.set(key, { labels: rest, buckets: [] });
        grouped.get(key).buckets.push({ le, values: s.values });
      });
      const out = [];
      grouped.forEach(({ labels, buckets }) => {
        buckets.sort((a, b) => a.le - b.le);
        const vals = Array.from({ length: len }, (_, i) => {
          // Enforce cumulative monotonicity
          let last = 0;
          const bPts = buckets.map((b) => { last = Math.max(last, b.values[i]); return { le: b.le, count: last }; });
          const total = bPts[bPts.length - 1]?.count || 0;
          if (total <= 0) return 0;
          const rank = phi * total;
          for (let k = 0; k < bPts.length; k++) {
            if (bPts[k].count >= rank) {
              if (!isFinite(bPts[k].le)) return k > 0 ? bPts[k - 1].le : 0;
              const prevCount = k === 0 ? 0 : bPts[k - 1].count;
              const prevLe = k === 0 ? 0 : bPts[k - 1].le;
              const span = bPts[k].count - prevCount;
              const frac = span <= 0 ? 0 : (rank - prevCount) / span;
              return Number((prevLe + frac * (bPts[k].le - prevLe)).toFixed(4));
            }
          }
          return 0;
        });
        out.push({ labels: { ...labels, quantile: String(phi) }, values: vals });
      });
      return { kind: 'vector', series: out };
    }

    return evalExpr(query);
  }

  /* ==========================================================================
     LAB 5: ALERTING, SLO BURN RATE & ALERT FATIGUE SIMULATOR
     ========================================================================== */
  function simulateAlerting(scenarioId, sloPct) {
    const W = 288; // 24h in 5-min steps
    const slo = Math.max(0.9, Math.min(0.99999, sloPct / 100));
    const budget = 1 - slo; // e.g., 0.001 for 99.9%
    const errRates = Array.from({ length: W }, (_, i) => {
      let e = 0.0002; // baseline 0.02%
      if (scenarioId === 'flappy-blips') {
        if ([24, 62, 118, 165, 210, 255].includes(i)) e = 0.018; // harmless 5m deploy blip
      } else if (scenarioId === 'fast-outage') {
        if (i >= 100 && i <= 106) e = 0.15; // 35-min major outage
      } else if (scenarioId === 'slow-burn') {
        if (i >= 40 && i <= 160) e = 0.009; // 10h subtle burn (9× for 99.9%)
      } else {
        // mixed-day
        if ([30, 88, 220].includes(i)) e = 0.016; // noise blips
        if (i >= 140 && i <= 148) e = 0.045; // real 45m partial degradation
      }
      return e;
    });

    function avgWindow(end, len) {
      const s = Math.max(0, end - len + 1);
      let sum = 0, c = 0;
      for (let j = s; j <= end; j++) { sum += errRates[j]; c++; }
      return sum / c;
    }

    const staticFires = [];
    const sloP1Fires = [];
    const sloP2Fires = [];
    const sloTickets = [];

    for (let i = 0; i < W; i++) {
      const burn5m = errRates[i] / budget;
      const burn30m = avgWindow(i, 6) / budget;
      const burn1h = avgWindow(i, 12) / budget;
      const burn6h = avgWindow(i, 72) / budget;

      if (errRates[i] > 0.01) staticFires.push(i);
      if (burn1h >= 14.4 && burn5m >= 14.4) sloP1Fires.push(i);
      else if (burn6h >= 6 && burn30m >= 6) sloP2Fires.push(i);
      else if (burn6h >= 3 && burn30m >= 1) sloTickets.push(i);
    }

    const avgErr = errRates.reduce((a, b) => a + b, 0) / W;
    // 24h consumes fraction of 30-day error budget (1 day = 1/30th of monthly window)
    const monthlyBudgetConsumedPct = (avgErr / budget) * (1 / 30) * 100;

    // Group contiguous bursts into distinct alert incidents
    function countIncidents(arr) {
      let c = 0;
      for (let k = 0; k < arr.length; k++) if (k === 0 || arr[k] > arr[k - 1] + 1) c++;
      return c;
    }

    const incidentStart = errRates.findIndex((e) => e >= 0.008 && scenarioId !== 'flappy-blips');
    const staticMttd = incidentStart >= 0 && staticFires.find((i) => i >= incidentStart) !== undefined
      ? (staticFires.find((i) => i >= incidentStart) - incidentStart + 1) * 5 : null;
    const firstSlo = [...sloP1Fires, ...sloP2Fires].sort((a, b) => a - b).find((i) => incidentStart >= 0 && i >= incidentStart);
    const sloMttd = firstSlo !== undefined ? (firstSlo - incidentStart + 1) * 5 : null;

    const routing = sloP1Fires.length
      ? 'PAGE P1 (Fast Burn 14.4× — 1h & 5m)'
      : sloP2Fires.length
        ? 'PAGE P2 (Medium Burn 6× — 6h & 30m)'
        : sloTickets.length
          ? 'CREATE TICKET (Slow Burn 3× — no wake-up)'
          : 'SILENT (Within Error Budget)';

    return {
      errRates,
      budget,
      monthlyBudgetConsumedPct: Number(monthlyBudgetConsumedPct.toFixed(1)),
      staticAlerts: countIncidents(staticFires),
      staticWindows: staticFires.length,
      sloPages: countIncidents([...sloP1Fires, ...sloP2Fires].sort((a, b) => a - b)),
      sloTickets: countIncidents(sloTickets),
      sloP1Fires,
      sloP2Fires,
      sloTicketsArr: sloTickets,
      staticFires,
      staticMttd,
      sloMttd,
      routing
    };
  }

  /* ==========================================================================
     LAB 6: CLOUD SERVICE MAPPER (AWS ↔ GCP ↔ AZURE ↔ OSS)
     ========================================================================== */
  const SERVICE_MAP = [
    { cat: 'Compute', capability: 'Virtual Machines', aws: 'EC2', gcp: 'Compute Engine', azure: 'Virtual Machines', oss: 'KVM / Proxmox / OpenStack', lockIn: 'Low', pros: 'Total OS & kernel control; supports GPUs & bare metal.', cons: 'You own patching, scaling, and capacity hygiene.' },
    { cat: 'Compute', capability: 'Managed Kubernetes', aws: 'EKS', gcp: 'GKE', azure: 'AKS', oss: 'Kubernetes / k3s / Talos', lockIn: 'Low', pros: 'Portable workloads, rich CNCF ecosystem, fine scheduling.', cons: 'Steep ops complexity; control plane + add-on management.' },
    { cat: 'Compute', capability: 'Managed Container PaaS', aws: 'ECS Fargate', gcp: 'Cloud Run', azure: 'Container Apps', oss: 'Nomad / Knative', lockIn: 'Medium', pros: 'No node patching; fast autoscaling (Cloud Run scales to 0).', cons: 'Limited host-level DaemonSets & networking hooks.' },
    { cat: 'Serverless', capability: 'Event Functions (FaaS)', aws: 'Lambda', gcp: 'Cloud Functions (v2)', azure: 'Azure Functions', oss: 'OpenFaaS / Knative', lockIn: 'Medium', pros: 'Pay per ms, zero idle cost, built-in event triggers.', cons: 'Cold starts, execution timeouts, vendor trigger glue.' },
    { cat: 'Serverless', capability: 'Workflow Orchestration', aws: 'Step Functions', gcp: 'Workflows', azure: 'Logic Apps / Durable', oss: 'Temporal / Airflow', lockIn: 'High', pros: 'Visual retries, timeouts, and saga compensation out of the box.', cons: 'Proprietary DSL (ASL) raises migration cost.' },
    { cat: 'Storage', capability: 'Object Storage', aws: 'S3', gcp: 'Cloud Storage (GCS)', azure: 'Blob Storage', oss: 'MinIO / Ceph RGW', lockIn: 'Low', pros: '11 nines durability, cheap lifecycle tiers, S3 API standard.', cons: 'Not POSIX; egress fees apply when leaving provider.' },
    { cat: 'Storage', capability: 'Block Storage (VM Disk)', aws: 'EBS (gp3/io2)', gcp: 'Persistent Disk / Hyperdisk', azure: 'Managed Disks', oss: 'Longhorn / Ceph RBD', lockIn: 'Low', pros: 'Low-latency persistent disks with snapshots.', cons: 'Usually zonal (bound to a single AZ).' },
    { cat: 'Storage', capability: 'Shared POSIX File System', aws: 'EFS / FSx', gcp: 'Filestore', azure: 'Azure Files / NetApp', oss: 'NFS / GlusterFS', lockIn: 'Low', pros: 'Multi-node shared mounts for legacy or ML datasets.', cons: 'Higher $/GB and tail latency than local/block disks.' },
    { cat: 'Databases', capability: 'Managed Relational (SQL)', aws: 'RDS / Aurora', gcp: 'Cloud SQL / AlloyDB', azure: 'Azure SQL / PG Flex', oss: 'PostgreSQL / Patroni', lockIn: 'Low', pros: 'Automated backups, Multi-AZ failover, read replicas.', cons: 'Aurora/AlloyDB features introduce mild engine lock-in.' },
    { cat: 'Databases', capability: 'Global Distributed SQL', aws: 'Aurora Global DB', gcp: 'Cloud Spanner', azure: 'Cosmos DB (PG)', oss: 'CockroachDB / TiDB', lockIn: 'High', pros: 'Global horizontal writes with strong consistency.', cons: 'Expensive; requires latency-aware schema design.' },
    { cat: 'Databases', capability: 'Serverless NoSQL KV/Doc', aws: 'DynamoDB', gcp: 'Firestore / Bigtable', azure: 'Cosmos DB', oss: 'ScyllaDB / MongoDB', lockIn: 'High', pros: 'Single-digit ms p99 at massive scale with zero ops.', cons: 'Access patterns must be designed upfront; painful ad-hoc joins.' },
    { cat: 'Databases', capability: 'In-Memory Cache', aws: 'ElastiCache / MemoryDB', gcp: 'Memorystore', azure: 'Azure Managed Redis', oss: 'Redis / Valkey', lockIn: 'Low', pros: 'Sub-ms read caching, rate limiting, leaderboards.', cons: 'RAM is costly; plan eviction & cache invalidation.' },
    { cat: 'Databases', capability: 'Data Warehouse (OLAP)', aws: 'Redshift', gcp: 'BigQuery', azure: 'Synapse / Fabric', oss: 'ClickHouse / DuckDB', lockIn: 'High', pros: 'Petabyte SQL analytics; BigQuery is truly serverless.', cons: 'Cost spikes from unpartitioned full-table scans.' },
    { cat: 'Networking', capability: 'Virtual Private Network', aws: 'VPC (Regional)', gcp: 'VPC (Global)', azure: 'VNet (Regional)', oss: 'Cilium / Calico / WireGuard', lockIn: 'Low', pros: 'Strict L3/L4 isolation and private service endpoints.', cons: 'CIDR planning mistakes require painful re-IP migrations.' },
    { cat: 'Networking', capability: 'Global CDN & Edge', aws: 'CloudFront', gcp: 'Cloud CDN', azure: 'Front Door', oss: 'Varnish / Caddy', lockIn: 'Low', pros: 'Cuts origin load and egress bills via edge caching.', cons: 'Cache invalidation & dynamic header rules take care.' },
    { cat: 'Networking', capability: 'Managed DNS', aws: 'Route 53', gcp: 'Cloud DNS', azure: 'Azure DNS', oss: 'CoreDNS / PowerDNS', lockIn: 'Low', pros: '100% SLA, health checks, latency/geo failover routing.', cons: 'Client TTL caching delays instant DNS cutovers.' },
    { cat: 'Networking', capability: 'Layer 7 Load Balancer', aws: 'ALB', gcp: 'Cloud Load Balancing', azure: 'Application Gateway', oss: 'Envoy / HAProxy / Traefik', lockIn: 'Low', pros: 'TLS offload, path/host routing, WAF integration.', cons: 'Per-hour + LCU fees accumulate at high request counts.' },
    { cat: 'Messaging', capability: 'Managed Task Queue', aws: 'SQS', gcp: 'Cloud Tasks / Pub/Sub', azure: 'Queue Storage / Service Bus', oss: 'RabbitMQ / NATS', lockIn: 'Medium', pros: 'Decouples producers/consumers; built-in DLQs & retries.', cons: 'At-least-once delivery requires idempotent consumers.' },
    { cat: 'Messaging', capability: 'Event Pub/Sub Fan-out', aws: 'SNS / EventBridge', gcp: 'Pub/Sub', azure: 'Event Grid', oss: 'NATS JetStream', lockIn: 'Medium', pros: 'Routes one event to many independent subscribers.', cons: 'Debugging distributed async flows requires trace IDs.' },
    { cat: 'Messaging', capability: 'Streaming Log / Kafka', aws: 'MSK / Kinesis', gcp: 'Managed Kafka / Pub/Sub', azure: 'Event Hubs', oss: 'Apache Kafka / Redpanda', lockIn: 'Low', pros: 'Replayable high-throughput ordered partitions.', cons: 'Broker sizing & consumer-lag tuning demand care.' },
    { cat: 'IAM/Security', capability: 'Identity & Roles', aws: 'IAM / IAM Identity Center', gcp: 'Cloud IAM', azure: 'Entra ID / RBAC', oss: 'Keycloak / OPA', lockIn: 'High', pros: 'Deep fine-grained API auth across every service.', cons: 'Policy semantics differ subtly across clouds.' },
    { cat: 'IAM/Security', capability: 'Secrets & Key Mgmt', aws: 'Secrets Manager / KMS', gcp: 'Secret Manager / KMS', azure: 'Key Vault', oss: 'HashiCorp Vault / OpenBao', lockIn: 'Medium', pros: 'Hardware HSM envelope encryption & auto-rotation.', cons: 'Hard-coded cross-cloud KMS ARNs need abstraction.' },
    { cat: 'IAM/Security', capability: 'Web App Firewall (WAF)', aws: 'AWS WAF + Shield', gcp: 'Cloud Armor', azure: 'Azure WAF + DDoS', oss: 'ModSecurity / Coraza', lockIn: 'Low', pros: 'Blocks OWASP Top 10, bots, and volumetric floods.', cons: 'Over-strict rules can cause false-positive blocks.' },
    { cat: 'Observability', capability: 'Metrics & Dashboards', aws: 'CloudWatch / AMP / AMG', gcp: 'Cloud Monitoring', azure: 'Azure Monitor', oss: 'Prometheus + Grafana', lockIn: 'Low', pros: 'Zero-setup cloud telemetry; AMP/AMG support PromQL.', cons: 'Native pricing climbs sharply on custom metrics.' },
    { cat: 'Observability', capability: 'Distributed Tracing', aws: 'X-Ray / Distro OTel', gcp: 'Cloud Trace', azure: 'Application Insights', oss: 'Jaeger / Grafana Tempo', lockIn: 'Low', pros: 'OTel SDK makes trace instrumentation vendor-neutral.', cons: 'High trace volume needs head or tail sampling.' },
    { cat: 'Observability', capability: 'Centralized Log Mgmt', aws: 'CloudWatch Logs', gcp: 'Cloud Logging', azure: 'Log Analytics', oss: 'Grafana Loki / OpenSearch', lockIn: 'Medium', pros: 'Native ingestion from VPC Flow Logs & serverless.', cons: 'Ingestion $/GB is a top unexpected cloud bill item.' },
    { cat: 'AI/ML', capability: 'Managed LLM APIs', aws: 'Bedrock', gcp: 'Vertex AI', azure: 'Azure OpenAI / Foundry', oss: 'vLLM / Ollama', lockIn: 'High', pros: 'Private VPC inference with enterprise IAM & SOC2.', cons: 'Model availability and token pricing vary by region.' },
    { cat: 'AI/ML', capability: 'ML Training & Serving', aws: 'SageMaker', gcp: 'Vertex AI Pipelines', azure: 'Azure ML', oss: 'Ray / Kubeflow / MLflow', lockIn: 'Medium', pros: 'Managed GPU clusters, registries & autoscaling.', cons: 'Idle GPU endpoints drain budgets very quickly.' }
  ];

  /* ==========================================================================
     LAB 7: MULTI-REGION HA, DR & COMPOSITE SLA CALCULATOR
     ========================================================================== */
  const DR_STRATEGIES = {
    backup: {
      name: 'Backup & Restore',
      rto: '4–24 hours',
      rpo: '1–24 hours',
      costMult: 1.1,
      repl: 'Async Snapshots',
      standbyState: 'Cold (0 running compute in secondary)',
      desc: 'Store encrypted DB snapshots and IaC templates in a secondary region. Cheapest option, slowest recovery.'
    },
    'pilot-light': {
      name: 'Pilot Light',
      rto: '15–60 min',
      rpo: '1–5 min',
      costMult: 1.35,
      repl: 'Async DB Replica',
      standbyState: 'Core DB replicated; app servers scaled to 0',
      desc: 'Keep critical data continuously replicated while spinning up stateless app fleets only during a declared failover.'
    },
    'warm-standby': {
      name: 'Warm Standby',
      rto: '2–10 min',
      rpo: 'Seconds',
      costMult: 1.65,
      repl: 'Async Streaming',
      standbyState: 'Scaled-down live stack ready to auto-scale',
      desc: 'Secondary region serves synthetic health checks continuously and scales up rapidly when DNS flips.'
    },
    'active-active': {
      name: 'Multi-Site Active-Active',
      rto: '< 30 sec (near 0)',
      rpo: '0–1 sec',
      costMult: 2.3,
      repl: 'Sync / Multi-Master',
      standbyState: 'Full 100% live traffic in both regions',
      desc: 'Both regions actively serve users behind global routing. Highest availability and lowest latency—highest cost & data conflict complexity.'
    }
  };

  function downtimeBreakdown(avail) {
    const downFrac = Math.max(0, 1 - avail);
    const yrMin = downFrac * 365.25 * 24 * 60;
    const moMin = downFrac * (365.25 / 12) * 24 * 60;
    const daySec = downFrac * 24 * 60 * 60;
    function fmtMin(m) {
      if (m < 1) return `${(m * 60).toFixed(1)} sec`;
      if (m < 120) return `${m.toFixed(2)} min`;
      return `${(m / 60).toFixed(2)} hrs`;
    }
    return {
      pct: (avail * 100).toFixed(avail >= 0.99999 ? 5 : 4) + '%',
      perYear: fmtMin(yrMin),
      perMonth: fmtMin(moMin),
      perDay: daySec < 120 ? `${daySec.toFixed(1)} sec` : `${(daySec / 60).toFixed(2)} min`
    };
  }

  function computeCompositeSla(mode, a, b) {
    const val = mode === 'parallel'
      ? 1 - (1 - a) * (1 - b)
      : a * b;
    const rounded = Number(val.toFixed(9));
    return {
      mode,
      a,
      b,
      composite: rounded,
      ...downtimeBreakdown(rounded)
    };
  }

  /* ==========================================================================
     LAB 8: CLOUD FINOPS & COST ESTIMATOR
     ========================================================================== */
  const PRICING_DISCOUNTS = {
    'on-demand': { label: 'On-Demand', factor: 1.0 },
    'ri-1yr': { label: '1yr Reserved / SP (-32%)', factor: 0.68 },
    'ri-3yr': { label: '3yr Reserved / SP (-52%)', factor: 0.48 },
    spot: { label: 'Spot / Preemptible (-70%)', factor: 0.30 }
  };

  function calculateFinOps(cfg) {
    const disc = PRICING_DISCOUNTS[cfg.pricing] || PRICING_DISCOUNTS['on-demand'];
    const vmHourly = Number(cfg.vmHourly || 0.192); // e.g., m6i.xlarge ~$0.192/hr
    const vmCount = Math.max(0, Number(cfg.vmCount || 0));
    const vmHours = Math.max(0, Number(cfg.vmHours || 730));

    const computeCost = vmCount * vmHours * vmHourly * disc.factor;
    const dbBase = Number(cfg.dbMonthly || 280);
    const dbCost = dbBase * (cfg.dbMultiAz ? 2 : 1) + Number(cfg.dbStorageGb || 0) * 0.115;
    const storageCost =
      Number(cfg.s3StdGb || 0) * 0.023 +
      Number(cfg.s3IaGb || 0) * 0.0125 +
      Number(cfg.s3GlacierGb || 0) * 0.004;
    const egressCost =
      Number(cfg.internetEgressGb || 0) * 0.09 +
      Number(cfg.crossAzGb || 0) * 0.01 +
      Number(cfg.natGb || 0) * 0.045;
    const lbCost = Number(cfg.lbCount || 0) * 28.5; // base + modest LCU
    const obsCost =
      Number(cfg.logGbDay || 0) * 30 * 0.65 +
      Number(cfg.customMetrics || 0) * 0.30;

    const r = (n) => Number(n.toFixed(2));
    const items = [
      { key: 'compute', label: 'Compute (VMs / Nodes)', color: '#38bdf8', cost: r(computeCost) },
      { key: 'db', label: 'Managed DB + Storage', color: '#818cf8', cost: r(dbCost) },
      { key: 'storage', label: 'Object Storage (Tiers)', color: '#34d399', cost: r(storageCost) },
      { key: 'egress', label: 'Egress, Cross-AZ & NAT', color: '#fb7185', cost: r(egressCost) },
      { key: 'lb', label: 'Load Balancers', color: '#fbbf24', cost: r(lbCost) },
      { key: 'obs', label: 'Observability (Logs/Metrics)', color: '#c084fc', cost: r(obsCost) }
    ];
    const total = r(items.reduce((sum, x) => sum + x.cost, 0));

    // Actionable FinOps recommendations
    const recs = [];
    if (cfg.pricing === 'on-demand' && vmCount >= 2 && vmHours >= 500) {
      const save = r(computeCost * 0.32);
      recs.push({ impact: 'HIGH', title: 'Commit baseline compute to 1yr Savings Plan', estSave: save, detail: `Steady 24/7 VMs on On-Demand cost $${r(computeCost).toLocaleString()}/mo. A 1yr plan cuts ~$${save.toLocaleString()}/mo (32%).` });
    }
    if (Number(cfg.natGb || 0) >= 500) {
      const save = r(Number(cfg.natGb) * 0.045 * 0.7);
      recs.push({ impact: 'HIGH', title: 'Add S3/DynamoDB Gateway VPC Endpoint', estSave: save, detail: `Route internal object-storage downloads off the NAT Gateway ($0.045/GB) to a free Gateway Endpoint (~70% typical NAT savings).` });
    }
    if (Number(cfg.s3StdGb || 0) >= 2000) {
      const save = r(Number(cfg.s3StdGb) * 0.6 * (0.023 - 0.004));
      recs.push({ impact: 'MED', title: 'Enable Object Lifecycle Tiering', estSave: save, detail: `Transitioning 60% of cold Standard data (${(Number(cfg.s3StdGb) * 0.6).toFixed(0)} GB) to Glacier saves ~$${save.toLocaleString()}/mo.` });
    }
    if (Number(cfg.logGbDay || 0) >= 20) {
      const save = r(Number(cfg.logGbDay) * 0.4 * 30 * 0.65);
      recs.push({ impact: 'HIGH', title: 'Sample noisy logs & drop DEBUG in prod', estSave: save, detail: `Ingesting ${cfg.logGbDay} GB/day costs $${r(Number(cfg.logGbDay) * 30 * 0.65).toLocaleString()}/mo. Cutting 40% noise saves ~$${save.toLocaleString()}/mo.` });
    }
    if (Number(cfg.crossAzGb || 0) >= 2000) {
      const save = r(Number(cfg.crossAzGb) * 0.01 * 0.65);
      recs.push({ impact: 'MED', title: 'Enable AZ-aware topology routing', estSave: save, detail: `Cross-AZ chatter transfers ${cfg.crossAzGb} GB/mo. Prefer local AZ endpoints to cut inter-AZ transfer fees.` });
    }
    if (Number(cfg.internetEgressGb || 0) >= 1500) {
      const save = r(Number(cfg.internetEgressGb) * 0.05);
      recs.push({ impact: 'MED', title: 'Offload static assets through a CDN', estSave: save, detail: `Direct internet egress ($0.09/GB) scales poorly. Serving cacheable content via CDN improves latency and lowers bills.` });
    }
    if (!recs.length) {
      recs.push({ impact: 'LOW', title: 'Architecture looks well-optimized!', estSave: 0, detail: 'Keep tagging resources by team/env and review quarterly for orphaned disks and idle load balancers.' });
    }

    return { items, total, recs, potentialSavings: r(recs.reduce((s, x) => s + x.estSave, 0)) };
  }

  global.CloudEngines = {
    // utils
    ipToInt, intToIp, parseCidr, ipInCidr, cidrOverlaps, cidrContains,
    // Lab 1
    IAM_PRESETS, evaluateIam,
    // Lab 2
    DEFAULT_VPC, VPC_TRACES, validateVpcSubnets, matchRoute, evalFirewall,
    // Lab 3
    parseTraceParent, buildTraceParent, computeCriticalPath, makeTraces,
    // Lab 4
    buildMetricsStore, evalPromql,
    // Lab 5
    simulateAlerting,
    // Lab 6
    SERVICE_MAP,
    // Lab 7
    DR_STRATEGIES, downtimeBreakdown, computeCompositeSla,
    // Lab 8
    PRICING_DISCOUNTS, calculateFinOps
  };
})(window);
