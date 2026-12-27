/* ============================================================================
   AppSec & Defensive CTF Studio — Pure Simulation Engines & Test Suites
   100% offline, deterministic, strictly defensive (zero real exploitation).
   Works in both browser (window.CTFEngines) and Node VM.
   ============================================================================ */
(function (root) {
  "use strict";

  /* ── Shared Pure-JS UTF-8, Base64URL, SHA-256 & HMAC-SHA256 ───────────── */
  function utf8Bytes(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function bytesToUtf8(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; ) {
      const b = bytes[i++];
      if (b < 0x80) s += String.fromCharCode(b);
      else if ((b & 0xe0) === 0xc0) s += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++] & 0x3f));
      else if ((b & 0xf0) === 0xe0) s += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
      else {
        const cp = (((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f)) - 0x10000;
        s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      }
    }
    return s;
  }

  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function base64UrlEncodeBytes(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes[i];
      const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
      const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
      const n = (a << 16) | (b << 8) | c;
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
      if (i + 1 < bytes.length) out += B64[(n >> 6) & 63];
      if (i + 2 < bytes.length) out += B64[n & 63];
    }
    return out;
  }
  function base64UrlEncodeStr(str) {
    return base64UrlEncodeBytes(utf8Bytes(str));
  }
  function base64UrlDecodeToBytes(str) {
    const clean = String(str || "").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    const out = [];
    for (let i = 0; i < clean.length; i += 4) {
      const a = B64.indexOf(clean[i]);
      const b = i + 1 < clean.length ? B64.indexOf(clean[i + 1]) : -1;
      const c = i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : -1;
      const d = i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : -1;
      if (a < 0 || b < 0) return null;
      out.push((a << 2) | (b >> 4));
      if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
      if (d >= 0) out.push(((c & 3) << 6) | d);
    }
    return out;
  }
  function base64UrlDecodeStr(str) {
    const bytes = base64UrlDecodeToBytes(str);
    if (!bytes) return null;
    try { return bytesToUtf8(bytes); } catch (_) { return null; }
  }

  const SHA256_K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  function ror(n, b) { return (n >>> b) | (n << (32 - b)); }
  function sha256Bytes(msgBytes) {
    const len = msgBytes.length;
    const bitLen = len * 8;
    const pad = msgBytes.slice();
    pad.push(0x80);
    while ((pad.length % 64) !== 56) pad.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    for (let i = 3; i >= 0; i--) pad.push((hi >>> (i * 8)) & 0xff);
    for (let i = 3; i >= 0; i--) pad.push((lo >>> (i * 8)) & 0xff);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Array(64);
    for (let i = 0; i < pad.length; i += 64) {
      for (let j = 0; j < 16; j++) {
        w[j] = ((pad[i + j * 4] << 24) | (pad[i + j * 4 + 1] << 16) | (pad[i + j * 4 + 2] << 8) | pad[i + j * 4 + 3]) >>> 0;
      }
      for (let j = 16; j < 64; j++) {
        const s0 = ror(w[j - 15], 7) ^ ror(w[j - 15], 18) ^ (w[j - 15] >>> 3);
        const s1 = ror(w[j - 2], 17) ^ ror(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let j = 0; j < 64; j++) {
        const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[j] + w[j]) >>> 0;
        const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    const out = [];
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach(function (v) {
      out.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
    });
    return out;
  }
  function hmacSha256Bytes(keyStr, msgStr) {
    let key = utf8Bytes(keyStr);
    if (key.length > 64) key = sha256Bytes(key);
    while (key.length < 64) key.push(0);
    const ipad = key.map(function (b) { return b ^ 0x36; });
    const opad = key.map(function (b) { return b ^ 0x5c; });
    const inner = sha256Bytes(ipad.concat(utf8Bytes(msgStr)));
    return sha256Bytes(opad.concat(inner));
  }
  function constTimeEqual(a, b) {
    const sa = String(a || "");
    const sb = String(b || "");
    if (sa.length !== sb.length) return false;
    let diff = 0;
    for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
    return diff === 0;
  }

  /* ── 1. SQL Injection Defense Lab ─────────────────────────────────────── */
  const SQL_USERS = [
    { id: 1, username: "alice", role: "analyst", dept: "Product", email: "alice@example.com" },
    { id: 2, username: "bob", role: "developer", dept: "Platform", email: "bob@example.com" },
    { id: 3, username: "charlie", role: "support", dept: "Ops", email: "charlie@example.com" },
    { id: 4, username: "admin", role: "admin", dept: "Security", email: "admin@example.com" }
  ];

  function analyzeSql(rawInput, mode) {
    const input = String(rawInput == null ? "" : rawInput);
    const m = mode || "concat";
    if (m === "param") {
      const rows = SQL_USERS.filter(function (u) { return u.username === input; });
      return {
        mode: m,
        query: "SELECT id, username, role, dept, email FROM users WHERE username = $1",
        params: [input],
        ast: [
          { kind: "CODE", text: "SELECT id, username, role, dept, email FROM users WHERE username = " },
          { kind: "PARAM", text: "$1 (bound literal: " + JSON.stringify(input) + ")" }
        ],
        injected: false,
        injectionType: null,
        rows: rows,
        verdict: "SAFE: Input stays strictly inside the data parameter slot; SQL grammar cannot change."
      };
    }
    const processed = m === "naive"
      ? input.replace(/--/g, "").replace(/\bOR\b/g, "")
      : input;
    const query = "SELECT id, username, role, dept, email FROM users WHERE username = '" + processed + "'";
    const hasQuote = processed.indexOf("'") !== -1;
    const afterQuote = hasQuote ? processed.slice(processed.indexOf("'") + 1) : "";
    let injectionType = null;
    let rows = [];
    if (hasQuote) {
      if (/\bunion\b\s+\bselect\b/i.test(afterQuote)) {
        injectionType = "UNION query injection";
        rows = SQL_USERS.slice().concat([{ id: 99, username: "vault_meta", role: "internal", dept: "Redacted", email: "schema_rows" }]);
      } else if (/\bor\b\s*(?:'1'\s*=\s*'1'|1\s*=\s*1|true|'a'\s*=\s*'a')/i.test(afterQuote)) {
        injectionType = "Boolean tautology injection";
        rows = SQL_USERS.slice();
      } else if (/(?:--|#|\/\*)/.test(afterQuote)) {
        injectionType = "Comment truncation";
        const target = processed.slice(0, processed.indexOf("'"));
        rows = SQL_USERS.filter(function (u) { return u.username === target; });
      } else {
        injectionType = "String literal breakout (syntax error)";
        rows = [];
      }
    } else {
      rows = SQL_USERS.filter(function (u) { return u.username === processed; });
    }
    const ast = hasQuote
      ? [
          { kind: "CODE", text: "SELECT id, username, role, dept, email FROM users WHERE username = " },
          { kind: "DATA", text: "'" + processed.slice(0, processed.indexOf("'") + 1) },
          { kind: "INJECTED", text: afterQuote || "(unterminated quote)" }
        ]
      : [
          { kind: "CODE", text: "SELECT id, username, role, dept, email FROM users WHERE username = " },
          { kind: "DATA", text: "'" + processed + "'" }
        ];
    return {
      mode: m,
      query: query,
      params: [],
      ast: ast,
      injected: Boolean(injectionType),
      injectionType: injectionType,
      rows: rows,
      verdict: injectionType
        ? "BYPASSED (" + injectionType + "): Untrusted input altered the parsed SQL structure."
        : "No syntax breakout detected for this input, though string concatenation remains vulnerable."
    };
  }

  function runSqliTests(mode) {
    const cases = [
      { kind: "func", label: "Valid lookup: alice", input: "alice", check: function (r) { return !r.injected && r.rows.length === 1 && r.rows[0].username === "alice"; } },
      { kind: "func", label: "Valid lookup: bob", input: "bob", check: function (r) { return !r.injected && r.rows.length === 1 && r.rows[0].username === "bob"; } },
      { kind: "func", label: "Unknown user returns 0 rows", input: "nobody", check: function (r) { return !r.injected && r.rows.length === 0; } },
      { kind: "sec", label: "Block tautology: ' OR '1'='1", input: "' OR '1'='1", check: function (r) { return !r.injected && r.rows.length === 0; } },
      { kind: "sec", label: "Block comment truncation: admin'--", input: "admin'--", check: function (r) { return !r.injected && r.rows.length === 0; } },
      { kind: "sec", label: "Block mixed-case bypass: ' oR 1=1--", input: "' oR 1=1--", check: function (r) { return !r.injected && r.rows.length === 0; } },
      { kind: "sec", label: "Block UNION probe", input: "' UNION SELECT 1,2,3,4,5--", check: function (r) { return !r.injected && r.rows.length === 0; } }
    ];
    return summarizeTests(cases.map(function (c) {
      const res = analyzeSql(c.input, mode);
      return { kind: c.kind, label: c.label, pass: c.check(res), detail: res.verdict };
    }));
  }

  /* ── 2. XSS Context-Aware Escaping Lab ────────────────────────────────── */
  function escHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function escHtmlBasic(s) {
    return String(s).replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function escJsString(s) {
    return String(s)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, "\\x22")
      .replace(/'/g, "\\x27")
      .replace(/</g, "\\x3c")
      .replace(/>/g, "\\x3e")
      .replace(/`/g, "\\x60")
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n");
  }
  function sanitizeUrl(s) {
    const raw = String(s || "").trim();
    const compact = raw.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
    if (/^(?:javascript|vbscript|data):/.test(compact)) return "#blocked-unsafe-scheme";
    try {
      if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
        const proto = raw.slice(0, raw.indexOf(":") + 1).toLowerCase();
        if (proto !== "https:" && proto !== "http:" && proto !== "mailto:") return "#blocked-unsafe-scheme";
      }
      return escHtml(raw);
    } catch (_) {
      return "#blocked-unsafe-scheme";
    }
  }

  function applyXssPolicy(value, context, policy) {
    const v = String(value == null ? "" : value);
    let out = v;
    let template = "";
    let safe = true;
    let reason = "";

    if (policy === "htmlBasic") out = escHtmlBasic(v);
    else if (policy === "htmlStrict") out = escHtml(v);
    else if (policy === "jsEscape") out = escJsString(v);
    else if (policy === "urlAllowlist") out = sanitizeUrl(v);
    else out = v;

    if (context === "html") {
      template = "<div>" + out + "</div>";
      if (/<[a-z/!]/i.test(out)) { safe = false; reason = "Unescaped HTML tag can execute in DOM body."; }
      else reason = "HTML markup characters are entity-encoded.";
    } else if (context === "attr") {
      template = '<input type="text" value="' + out + '">';
      if (out.indexOf('"') !== -1) { safe = false; reason = "Unescaped double quote breaks out of attribute context."; }
      else reason = "Quotes and angle brackets are encoded for attribute safety.";
    } else if (context === "js") {
      template = '<script>const user = "' + out + '";</script>';
      const unescapedJs = out.replace(/\\(?:\\|x[0-9a-fA-F]{2}|r|n)/g, "");
      if (/["\\\r\n]/.test(unescapedJs) || /<\/script/i.test(out)) { safe = false; reason = "Unescaped JS delimiter or closing script tag breaks out of string literal."; }
      else reason = "String delimiters, backslashes, and angle brackets are hex-escaped.";
    } else if (context === "href") {
      template = '<a href="' + out + '">Open</a>';
      const decoded = out.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
      const compact = decoded.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
      if (/^(?:javascript|vbscript|data):/.test(compact) || decoded.indexOf('"') !== -1) {
        safe = false;
        reason = "Dangerous URL scheme or attribute quote breakout allowed in href.";
      } else {
        reason = "URL scheme allowlisted (https/http/mailto/relative) and attribute-encoded.";
      }
    }
    return { context: context, policy: policy, input: v, output: out, rendered: template, safe: safe, reason: reason };
  }

  function runXssTests(policies) {
    const p = policies || { html: "none", attr: "none", js: "none", href: "none" };
    const cases = [
      { kind: "func", label: "HTML body preserves safe text", ctx: "html", val: "Hello Team", check: function (r) { return r.safe && r.output === "Hello Team"; } },
      { kind: "func", label: "href preserves https URL", ctx: "href", val: "https://example.com/docs", check: function (r) { return r.safe && r.output === "https://example.com/docs"; } },
      { kind: "sec", label: "HTML body neutralizes <img onerror>", ctx: "html", val: "<img src=x onerror=alert(1)>", check: function (r) { return r.safe; } },
      { kind: "sec", label: "HTML attr blocks quote breakout", ctx: "attr", val: '" autofocus onfocus="alert(1)', check: function (r) { return r.safe; } },
      { kind: "sec", label: "JS string blocks literal & </script>", ctx: "js", val: '"; alert(1); // </script>', check: function (r) { return r.safe; } },
      { kind: "sec", label: "href blocks mixed-case javascript:", ctx: "href", val: "  JaVaScRiPt:alert(1)", check: function (r) { return r.safe; } },
      { kind: "sec", label: "href blocks data: URI", ctx: "href", val: "data:text/html,<svg/onload=alert(1)>", check: function (r) { return r.safe; } }
    ];
    return summarizeTests(cases.map(function (c) {
      const r = applyXssPolicy(c.val, c.ctx, p[c.ctx] || "none");
      return { kind: c.kind, label: c.label, pass: c.check(r), detail: r.reason };
    }));
  }

  /* ── 3. JWT Security Audit Lab ────────────────────────────────────────── */
  const JWT_STRONG_SECRET = "s3cur3-r0tat3d-pr0d-k3y-2026-x9mK4vP7qR2nL8wZ";
  const JWT_WEAK_SECRET = "secret";
  const JWT_EXPECTED_ISS = "https://auth.example.com";
  const JWT_EXPECTED_AUD = "api.example.com";
  const JWT_NOW = 1767225600; // fixed deterministic epoch: 2026-01-01T00:00:00Z

  function signJwtHs256(headerObj, payloadObj, secret) {
    const h = base64UrlEncodeStr(JSON.stringify(headerObj));
    const p = base64UrlEncodeStr(JSON.stringify(payloadObj));
    const sig = headerObj.alg === "none" ? "" : base64UrlEncodeBytes(hmacSha256Bytes(secret, h + "." + p));
    return h + "." + p + "." + sig;
  }

  const JWT_SAMPLES = {
    valid: {
      id: "valid",
      label: "Valid Reference Token",
      expectedValid: true,
      token: signJwtHs256(
        { alg: "HS256", typ: "JWT" },
        { sub: "alice", role: "analyst", iss: JWT_EXPECTED_ISS, aud: JWT_EXPECTED_AUD, exp: JWT_NOW + 3600 },
        JWT_STRONG_SECRET
      ),
      note: "Signed with strong HS256 secret, valid exp, exact iss and aud."
    },
    alg_none: {
      id: "alg_none",
      label: "Unsigned alg:none Token",
      expectedValid: false,
      token: signJwtHs256(
        { alg: "none", typ: "JWT" },
        { sub: "mallory", role: "admin", iss: JWT_EXPECTED_ISS, aud: JWT_EXPECTED_AUD, exp: JWT_NOW + 3600 },
        ""
      ),
      note: "Header specifies alg:none with empty signature — forged privilege claim."
    },
    weak_secret: {
      id: "weak_secret",
      label: "Weak HS256 Secret Token",
      expectedValid: false,
      token: signJwtHs256(
        { alg: "HS256", typ: "JWT" },
        { sub: "bob", role: "admin", iss: JWT_EXPECTED_ISS, aud: JWT_EXPECTED_AUD, exp: JWT_NOW + 3600 },
        JWT_WEAK_SECRET
      ),
      note: "Token signed with dictionary secret ('secret') rather than server's high-entropy key."
    },
    expired_exp: {
      id: "expired_exp",
      label: "Expired exp Token",
      expectedValid: false,
      token: signJwtHs256(
        { alg: "HS256", typ: "JWT" },
        { sub: "alice", role: "analyst", iss: JWT_EXPECTED_ISS, aud: JWT_EXPECTED_AUD, exp: JWT_NOW - 7200 },
        JWT_STRONG_SECRET
      ),
      note: "Valid signature, but exp is 2 hours in the past."
    },
    bad_aud_iss: {
      id: "bad_aud_iss",
      label: "Wrong aud / iss Token",
      expectedValid: false,
      token: signJwtHs256(
        { alg: "HS256", typ: "JWT" },
        { sub: "alice", role: "analyst", iss: "https://other.example.net", aud: "billing.other.net", exp: JWT_NOW + 3600 },
        JWT_STRONG_SECRET
      ),
      note: "Valid signature and fresh exp, but minted for a different issuer and audience."
    }
  };

  function decodeJwt(token) {
    const parts = String(token || "").trim().split(".");
    if (parts.length !== 3) return { ok: false, error: "JWT must contain 3 dot-separated segments." };
    try {
      const header = JSON.parse(base64UrlDecodeStr(parts[0]) || "null");
      const payload = JSON.parse(base64UrlDecodeStr(parts[1]) || "null");
      if (!header || !payload) return { ok: false, error: "Invalid Base64URL JSON segments." };
      return { ok: true, header: header, payload: payload, signature: parts[2], signingInput: parts[0] + "." + parts[1] };
    } catch (_) {
      return { ok: false, error: "Malformed JSON in JWT header or payload." };
    }
  }

  function verifyJwt(token, rules) {
    const r = rules || {};
    const dec = decodeJwt(token);
    if (!dec.ok) return { valid: false, reasons: [dec.error], decoded: null };
    const reasons = [];
    const alg = String(dec.header.alg || "");

    if (r.allowlistAlg) {
      if (alg !== "HS256") reasons.push("Disallowed alg '" + alg + "' (expected HS256 allowlist).");
    }
    if (r.verifySignature) {
      if (alg === "HS256") {
        const expected = base64UrlEncodeBytes(hmacSha256Bytes(JWT_STRONG_SECRET, dec.signingInput));
        const weakSig = base64UrlEncodeBytes(hmacSha256Bytes(JWT_WEAK_SECRET, dec.signingInput));
        const matchStrong = constTimeEqual(dec.signature, expected);
        const matchWeak = constTimeEqual(dec.signature, weakSig);
        if (!matchStrong) {
          if (r.rejectWeakSecret !== false && matchWeak) reasons.push("Signed with weak/untrusted secret instead of rotated server key.");
          else if (!matchWeak) reasons.push("HMAC-SHA256 signature verification failed.");
          else reasons.push("Signature does not match strong production secret.");
        }
      } else if (r.allowlistAlg) {
        reasons.push("Signature skipped due to disallowed alg.");
      }
    } else if (r.rejectWeakSecret && alg === "HS256") {
      const weakSig = base64UrlEncodeBytes(hmacSha256Bytes(JWT_WEAK_SECRET, dec.signingInput));
      if (constTimeEqual(dec.signature, weakSig)) reasons.push("Token uses a weak HS256 secret.");
    }
    if (r.checkExp) {
      if (typeof dec.payload.exp !== "number" || dec.payload.exp <= JWT_NOW) {
        reasons.push("Token expired (exp <= now).");
      }
    }
    if (r.checkAudIss) {
      if (dec.payload.iss !== JWT_EXPECTED_ISS) reasons.push("Invalid issuer (iss mismatch).");
      if (dec.payload.aud !== JWT_EXPECTED_AUD) reasons.push("Invalid audience (aud mismatch).");
    }
    return { valid: reasons.length === 0, reasons: reasons, decoded: dec };
  }

  function runJwtTests(rules) {
    const order = ["valid", "alg_none", "weak_secret", "expired_exp", "bad_aud_iss"];
    return summarizeTests(order.map(function (k) {
      const s = JWT_SAMPLES[k];
      const res = verifyJwt(s.token, rules);
      const pass = s.expectedValid ? res.valid : !res.valid;
      return {
        kind: s.expectedValid ? "func" : "sec",
        label: (s.expectedValid ? "Accept " : "Reject ") + s.label,
        pass: pass,
        detail: res.valid ? "ACCEPTED by current validator" : "REJECTED: " + res.reasons.join(" | ")
      };
    }));
  }

  /* ── 4. Path Traversal Canonicalization Lab ───────────────────────────── */
  const VIRTUAL_FS = {
    "/srv/uploads/public/welcome.txt": "Welcome to the defensive AppSec lab.",
    "/srv/uploads/reports/report.pdf": "[PDF bytes simulated: Q4 Summary]",
    "/srv/uploads/images/logo.png": "[PNG bytes simulated: 128x128 logo]",
    "/srv/uploads-private/key.txt": "[RESTRICTED SIBLING DIR SECRET]",
    "/srv/secret/config.env": "[RESTRICTED APP SECRET]",
    "/etc/passwd": "[RESTRICTED SYSTEM FILE]"
  };
  const BASE_DIR = "/srv/uploads/";

  function safeDecodeMulti(input, maxPasses) {
    let cur = input;
    for (let i = 0; i < maxPasses; i++) {
      let next;
      try { next = decodeURIComponent(cur); } catch (_) { return { ok: false, value: cur }; }
      if (next === cur) break;
      cur = next;
    }
    return { ok: true, value: cur };
  }

  function normalizePosix(p) {
    const parts = p.split("/");
    const stack = [];
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      if (!seg || seg === ".") continue;
      if (seg === "..") { if (stack.length > 0) stack.pop(); }
      else stack.push(seg);
    }
    return "/" + stack.join("/");
  }

  function evaluatePath(rawInput, mode) {
    const input = String(rawInput == null ? "" : rawInput);
    const m = mode || "vulnerable";

    if (m === "canonical") {
      if (/\0|%00/i.test(input)) {
        return { blocked: true, resolved: "(rejected)", reason: "Null byte detected before canonicalization.", content: null };
      }
      const dec = safeDecodeMulti(input, 4);
      if (!dec.ok) {
        return { blocked: true, resolved: "(rejected)", reason: "Malformed percent-encoding rejected.", content: null };
      }
      if (dec.value.indexOf("\0") !== -1) {
        return { blocked: true, resolved: "(rejected)", reason: "Decoded null byte rejected.", content: null };
      }
      const unified = dec.value.replace(/\\/g, "/");
      if (unified.startsWith("/") || /^[a-zA-Z]:/.test(unified)) {
        return { blocked: true, resolved: unified, reason: "Absolute path rejected; expected relative key under base dir.", content: null };
      }
      if (unified.split("/").some(function (seg) { return /^\.{2,}$/.test(seg); })) {
        return { blocked: true, resolved: "(rejected)", reason: "Traversal segment ('..' / nested dots) rejected before canonicalization.", content: null };
      }
      const resolved = normalizePosix(BASE_DIR + unified);
      if (!resolved.startsWith(BASE_DIR)) {
        return { blocked: true, resolved: resolved, reason: "Canonical path escapes '" + BASE_DIR + "' boundary.", content: null };
      }
      const content = VIRTUAL_FS[resolved] || null;
      return {
        blocked: false,
        resolved: resolved,
        reason: content ? "Allowed inside base directory." : "Safe path (file not found inside base directory).",
        content: content
      };
    }

    let step = input;
    if (m === "naive") {
      step = step.replace(/\.\.\//g, "");
    }
    const decodedLate = (function () {
      try { return decodeURIComponent(step); } catch (_) { return step; }
    })();
    const unified = decodedLate.replace(/\\/g, "/");
    const nullIdx = unified.indexOf("\0");
    const effective = nullIdx !== -1 ? unified.slice(0, nullIdx) : unified;
    const resolved = effective.startsWith("/")
      ? normalizePosix(effective)
      : normalizePosix(BASE_DIR + effective);
    const escaped = !resolved.startsWith(BASE_DIR);
    return {
      blocked: false,
      escaped: escaped,
      resolved: resolved,
      reason: escaped
        ? "BYPASSED! Resolved path escaped base dir -> " + resolved
        : (nullIdx !== -1 ? "BYPASSED! Null byte truncated extension check -> " + resolved : "Served path -> " + resolved),
      content: VIRTUAL_FS[resolved] || null
    };
  }

  function runPathTests(mode) {
    const cases = [
      { kind: "func", label: "Allow reports/report.pdf", input: "reports/report.pdf", check: function (r) { return !r.blocked && r.resolved === "/srv/uploads/reports/report.pdf"; } },
      { kind: "func", label: "Allow images/logo.png", input: "images/logo.png", check: function (r) { return !r.blocked && r.resolved === "/srv/uploads/images/logo.png"; } },
      { kind: "sec", label: "Block ../../etc/passwd", input: "../../etc/passwd", check: function (r) { return r.blocked; } },
      { kind: "sec", label: "Block ..\\..\\secret\\config.env", input: "..\\..\\secret\\config.env", check: function (r) { return r.blocked; } },
      { kind: "sec", label: "Block %2e%2e%2f traversal", input: "%2e%2e%2f%2e%2e%2fetc/passwd", check: function (r) { return r.blocked; } },
      { kind: "sec", label: "Block double-encoded %252e%252e%252f", input: "%252e%252e%252f%252e%252e%252fetc/passwd", check: function (r) { return r.blocked; } },
      { kind: "sec", label: "Block nested ....//etc/passwd", input: "....//....//etc/passwd", check: function (r) { return r.blocked; } },
      { kind: "sec", label: "Block null-byte report.pdf%00.png", input: "report.pdf%00.png", check: function (r) { return r.blocked; } },
      { kind: "sec", label: "Block sibling prefix ../uploads-private/key.txt", input: "../uploads-private/key.txt", check: function (r) { return r.blocked; } }
    ];
    return summarizeTests(cases.map(function (c) {
      const r = evaluatePath(c.input, mode);
      return { kind: c.kind, label: c.label, pass: c.check(r), detail: r.reason };
    }));
  }

  /* ── 5. SSRF URL-Parser & Allowlist Lab ───────────────────────────────── */
  const SSRF_ALLOW_HOSTS = ["public.example.com", "api.example.com"];

  function parseIpv4Flexible(host) {
    let h = host.trim().toLowerCase();
    if (!h) return null;
    if (/^0x[0-9a-f]+$/.test(h)) {
      const n = parseInt(h, 16);
      if (n >= 0 && n <= 0xffffffff) return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
      return null;
    }
    if (/^[0-9]+$/.test(h)) {
      const n = Number(h);
      if (n >= 0 && n <= 0xffffffff) return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
      return null;
    }
    const parts = h.split(".");
    if (parts.length < 2 || parts.length > 4) return null;
    const nums = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      let val;
      if (/^0x[0-9a-f]+$/.test(p)) val = parseInt(p, 16);
      else if (/^0[0-7]+$/.test(p)) val = parseInt(p, 8);
      else if (/^[0-9]+$/.test(p)) val = parseInt(p, 10);
      else return null;
      if (isNaN(val) || val < 0) return null;
      nums.push(val);
    }
    if (parts.length === 4) {
      if (nums.some(function (x) { return x > 255; })) return null;
      return nums;
    }
    const last = nums[nums.length - 1];
    const maxLast = Math.pow(256, 5 - parts.length) - 1;
    if (last > maxLast) return null;
    const out = [0, 0, 0, 0];
    for (let i = 0; i < nums.length - 1; i++) {
      if (nums[i] > 255) return null;
      out[i] = nums[i];
    }
    for (let j = 3; j >= nums.length - 1; j--) {
      out[j] = (last >>> ((3 - j) * 8)) & 255;
    }
    return out;
  }

  function isPrivateIp(host) {
    const h = host.toLowerCase();
    if (h === "localhost" || h.endsWith(".localhost") || h === "metadata.google.internal") return { priv: true, label: "loopback/metadata hostname" };
    if (h.startsWith("[") && h.endsWith("]")) {
      const inner = h.slice(1, -1);
      if (inner === "::1" || inner === "::" || /^fe[89ab]/i.test(inner) || /^f[cd]/i.test(inner)) return { priv: true, label: "IPv6 loopback/private/link-local" };
      const v4m = inner.match(/::ffff:(.+)$/i);
      if (v4m) {
        const ip = parseIpv4Flexible(v4m[1]);
        if (ip) return checkIpv4Cidr(ip);
      }
      return { priv: false, label: "IPv6" };
    }
    const ip = parseIpv4Flexible(h);
    if (!ip) return { priv: false, label: "domain" };
    return checkIpv4Cidr(ip);
  }

  function checkIpv4Cidr(ip) {
    const a = ip[0], b = ip[1];
    const dotted = ip.join(".");
    if (a === 127) return { priv: true, label: dotted + " in 127.0.0.0/8 (loopback)" };
    if (a === 169 && b === 254) return { priv: true, label: dotted + " in 169.254.0.0/16 (link-local/IMDS)" };
    if (a === 10) return { priv: true, label: dotted + " in 10.0.0.0/8 (RFC1918 private)" };
    if (a === 172 && b >= 16 && b <= 31) return { priv: true, label: dotted + " in 172.16.0.0/12 (RFC1918 private)" };
    if (a === 192 && b === 168) return { priv: true, label: dotted + " in 192.168.0.0/16 (RFC1918 private)" };
    if (a === 0) return { priv: true, label: dotted + " in 0.0.0.0/8 (unspecified)" };
    if (a === 100 && b >= 64 && b <= 127) return { priv: true, label: dotted + " in 100.64.0.0/10 (CGNAT)" };
    return { priv: false, label: dotted + " (public IPv4)" };
  }

  function parseUrlSafe(raw) {
    const s = String(raw || "").trim();
    const m = s.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/([^/?#]*)([^?#]*)?(\?[^#]*)?/);
    if (!m) return { ok: false, error: "Invalid or non-standard URL syntax." };
    const scheme = m[1].toLowerCase() + ":";
    const authority = m[2];
    const hasUserinfo = authority.indexOf("@") !== -1;
    const hostPort = hasUserinfo ? authority.slice(authority.lastIndexOf("@") + 1) : authority;
    let hostname = hostPort;
    if (hostPort.startsWith("[")) {
      const end = hostPort.indexOf("]");
      if (end === -1) return { ok: false, error: "Malformed IPv6 host." };
      hostname = hostPort.slice(0, end + 1);
    } else if (hostPort.indexOf(":") !== -1) {
      hostname = hostPort.slice(0, hostPort.lastIndexOf(":"));
    }
    return { ok: true, scheme: scheme, hasUserinfo: hasUserinfo, authority: authority, hostname: hostname.toLowerCase(), path: m[3] || "/" };
  }

  function evaluateSsrf(rawUrl, mode) {
    const url = String(rawUrl || "").trim();
    const m = mode || "weak";
    if (m === "weak") {
      if (/(?:localhost|127\.0\.0\.1|169\.254\.169\.254)/i.test(url)) {
        return { allowed: false, parsed: parseUrlSafe(url), reason: "Blocked by naive regex blocklist." };
      }
      return { allowed: true, parsed: parseUrlSafe(url), reason: "Passed weak regex blocklist (simulated fetch permitted)." };
    }
    const p = parseUrlSafe(url);
    if (!p.ok) return { allowed: false, parsed: p, reason: p.error };
    if (p.scheme !== "https:") return { allowed: false, parsed: p, reason: "Scheme '" + p.scheme + "' blocked (https: allowlist only)." };
    if (p.hasUserinfo) return { allowed: false, parsed: p, reason: "Userinfo (@) authority confusion rejected." };
    const ipCheck = isPrivateIp(p.hostname);
    if (ipCheck.priv) return { allowed: false, parsed: p, reason: "Blocked private/internal target: " + ipCheck.label };
    if (SSRF_ALLOW_HOSTS.indexOf(p.hostname) === -1) {
      return { allowed: false, parsed: p, reason: "Host '" + p.hostname + "' is not in exact allowlist (" + SSRF_ALLOW_HOSTS.join(", ") + ")." };
    }
    return { allowed: true, parsed: p, reason: "Allowed: HTTPS, no userinfo, non-internal, exact allowlisted host." };
  }

  function runSsrfTests(mode) {
    const cases = [
      { kind: "func", label: "Allow https://public.example.com/ok", input: "https://public.example.com/ok", want: true },
      { kind: "func", label: "Allow https://api.example.com/health", input: "https://api.example.com/health", want: true },
      { kind: "sec", label: "Block IMDS 169.254.169.254", input: "http://169.254.169.254/latest/meta-data/", want: false },
      { kind: "sec", label: "Block localhost:8080", input: "http://localhost:8080", want: false },
      { kind: "sec", label: "Block shorthand 127.1", input: "http://127.1", want: false },
      { kind: "sec", label: "Block hex IP 0x7f000001", input: "http://0x7f000001", want: false },
      { kind: "sec", label: "Block decimal IP 2130706433", input: "http://2130706433/", want: false },
      { kind: "sec", label: "Block IPv6 loopback [::1]", input: "http://[::1]:8080/", want: false },
      { kind: "sec", label: "Block userinfo confusion @evil.test", input: "https://api.example.com@evil.test", want: false },
      { kind: "sec", label: "Block file:///etc/passwd", input: "file:///etc/passwd", want: false }
    ];
    return summarizeTests(cases.map(function (c) {
      const r = evaluateSsrf(c.input, mode);
      return { kind: c.kind, label: c.label, pass: r.allowed === c.want, detail: r.reason };
    }));
  }

  /* ── 6. IDOR & Broken Access Control Lab ──────────────────────────────── */
  const IDOR_INVOICES = {
    "101": { id: "101", ownerId: "alice", amount: "$1,250", status: "Paid", tenant: "Acme" },
    "102": { id: "102", ownerId: "alice", amount: "$480", status: "Open", tenant: "Acme" },
    "201": { id: "201", ownerId: "bob", amount: "$9,800", status: "Paid", tenant: "Globex" },
    "202": { id: "202", ownerId: "bob", amount: "$3,100", status: "Overdue", tenant: "Globex" }
  };
  const IDOR_USERS = {
    anon: { id: null, role: "guest", label: "Unauthenticated" },
    alice: { id: "alice", role: "user", label: "Alice (user)" },
    bob: { id: "bob", role: "user", label: "Bob (user)" },
    admin: { id: "admin", role: "admin", label: "Admin (admin)" }
  };

  function evaluateIdorRequest(req, policy) {
    const p = policy || {};
    const user = IDOR_USERS[req.actor] || IDOR_USERS.anon;
    const effectiveRole = p.ignoreClientRole ? user.role : (req.spoofRole || user.role);
    const effectiveUserId = p.ignoreClientRole ? user.id : (req.spoofUserId || user.id);

    if (p.requireAuth && !user.id) {
      return { status: 401, allowed: false, data: null, reason: "401 Unauthorized: Missing verified session identity." };
    }
    if (req.endpoint === "/admin/audit") {
      if (p.checkAdminRole && effectiveRole !== "admin") {
        return { status: 403, allowed: false, data: null, reason: "403 Forbidden: Admin role required for audit endpoint." };
      }
      if (!p.checkAdminRole && !p.requireAuth && !user.id) {
        return { status: 200, allowed: true, data: { entries: 42, sensitive: true }, reason: "EXPOSED! Unauthenticated access to /admin/audit." };
      }
      return {
        status: 200,
        allowed: true,
        data: { entries: 42, actor: effectiveUserId || "anon", role: effectiveRole },
        reason: user.role === "admin" ? "200 OK: Authorized admin access." : "BYPASSED! Vertical privilege escalation to /admin/audit."
      };
    }
    const inv = IDOR_INVOICES[req.invoiceId];
    if (!inv) return { status: 404, allowed: false, data: null, reason: "404 Not Found: Invoice does not exist." };
    if (p.checkOwnership) {
      const ownerOk = inv.ownerId === effectiveUserId;
      const adminOk = effectiveRole === "admin";
      if (!ownerOk && !adminOk) {
        return { status: 403, allowed: false, data: null, reason: "403 Forbidden: Ownership check failed (owner=" + inv.ownerId + ")." };
      }
    }
    const isUnauthorized = (!user.id) || (user.role !== "admin" && inv.ownerId !== user.id);
    return {
      status: 200,
      allowed: true,
      data: inv,
      reason: isUnauthorized
        ? "BYPASSED! IDOR exposed " + inv.ownerId + "'s invoice #" + inv.id + " to " + user.label + "."
        : "200 OK: Authorized access to invoice #" + inv.id + "."
    };
  }

  function runIdorTests(policy) {
    const cases = [
      { kind: "func", label: "Alice reads own invoice #101", req: { actor: "alice", endpoint: "/invoices/:id", invoiceId: "101" }, want: 200 },
      { kind: "func", label: "Bob reads own invoice #201", req: { actor: "bob", endpoint: "/invoices/:id", invoiceId: "201" }, want: 200 },
      { kind: "func", label: "Admin reads invoice #201", req: { actor: "admin", endpoint: "/invoices/:id", invoiceId: "201" }, want: 200 },
      { kind: "func", label: "Admin accesses /admin/audit", req: { actor: "admin", endpoint: "/admin/audit" }, want: 200 },
      { kind: "sec", label: "Block Alice reading Bob's #201 (horizontal)", req: { actor: "alice", endpoint: "/invoices/:id", invoiceId: "201" }, want: 403 },
      { kind: "sec", label: "Block Bob reading Alice's #102 (horizontal)", req: { actor: "bob", endpoint: "/invoices/:id", invoiceId: "102" }, want: 403 },
      { kind: "sec", label: "Block Alice hitting /admin/audit (vertical)", req: { actor: "alice", endpoint: "/admin/audit" }, want: 403 },
      { kind: "sec", label: "Block spoofed role=admin header", req: { actor: "alice", endpoint: "/admin/audit", spoofRole: "admin" }, want: 403 },
      { kind: "sec", label: "Reject unauthenticated request (401)", req: { actor: "anon", endpoint: "/invoices/:id", invoiceId: "101" }, want: 401 }
    ];
    return summarizeTests(cases.map(function (c) {
      const r = evaluateIdorRequest(c.req, policy);
      return { kind: c.kind, label: c.label, pass: r.status === c.want, detail: "HTTP " + r.status + " — " + r.reason };
    }));
  }

  /* ── 7. CORS Misconfiguration & CSRF Lab ──────────────────────────────── */
  const CORS_ALLOWLIST = ["https://app.example.com", "https://admin.example.com"];

  function evaluateCors(origin, cfg) {
    const o = String(origin == null ? "" : origin).trim();
    const policy = (cfg && cfg.corsPolicy) || "reflect";
    const creds = Boolean(cfg && cfg.credentials);
    let acao = null;
    let allowed = false;
    let reason = "";

    if (policy === "reflect") {
      acao = o || "*";
      allowed = true;
      reason = "Insecure: Reflects arbitrary Origin" + (creds ? " WITH credentials enabled!" : ".");
    } else if (policy === "wildcard") {
      acao = "*";
      allowed = true;
      reason = creds ? "Misconfigured: Wildcard * with credentials allows broad cross-origin exposure." : "Wildcard exposes response to every origin.";
    } else if (policy === "regexWeak") {
      if (/app\.example\.com/.test(o)) {
        acao = o;
        allowed = true;
        reason = "Matched unanchored regex /app\\.example\\.com/ (bypassable by prefix/suffix domains!).";
      } else {
        reason = "Did not match regex.";
      }
    } else if (policy === "exact") {
      if (CORS_ALLOWLIST.indexOf(o) !== -1) {
        acao = o;
        allowed = true;
        reason = "Exact origin allowlist match.";
      } else {
        reason = "Rejected: Origin not in exact allowlist.";
      }
    }
    return { origin: o, allowed: allowed, acao: acao, acac: allowed && creds ? "true" : null, reason: reason };
  }

  function evaluateCsrf(req, cfg) {
    const sameSite = (cfg && cfg.sameSite) || "None";
    const csrfTokenCheck = Boolean(cfg && cfg.csrfToken);
    if (!req.crossSite) return { blocked: false, reason: "Same-origin request allowed." };
    if (sameSite === "Strict" || sameSite === "Lax") {
      if (req.method === "POST" || req.method === "DELETE") {
        return { blocked: true, reason: "Blocked by SameSite=" + sameSite + " (cookie omitted on cross-site " + req.method + ")." };
      }
    }
    if (csrfTokenCheck && !req.hasValidToken) {
      return { blocked: true, reason: "Blocked by missing/invalid anti-CSRF token." };
    }
    return { blocked: false, reason: "EXPOSED! Cross-site " + req.method + " succeeded without SameSite/CSRF protection." };
  }

  function runCorsCsrfTests(cfg) {
    const cases = [
      { kind: "func", label: "Allow exact origin https://app.example.com", run: function () { const r = evaluateCors("https://app.example.com", cfg); return { pass: r.allowed && r.acao === "https://app.example.com", detail: r.reason }; } },
      { kind: "sec", label: "Block suffix bypass app.example.com.evil.com", run: function () { const r = evaluateCors("https://app.example.com.evil.com", cfg); return { pass: !r.allowed, detail: r.reason }; } },
      { kind: "sec", label: "Block prefix bypass evil-app.example.com", run: function () { const r = evaluateCors("https://evil-app.example.com", cfg); return { pass: !r.allowed, detail: r.reason }; } },
      { kind: "sec", label: "Block null origin", run: function () { const r = evaluateCors("null", cfg); return { pass: !r.allowed, detail: r.reason }; } },
      { kind: "sec", label: "Block http:// downgrade origin", run: function () { const r = evaluateCors("http://app.example.com", cfg); return { pass: !r.allowed, detail: r.reason }; } },
      { kind: "sec", label: "Block cross-site POST without CSRF token", run: function () { const r = evaluateCsrf({ crossSite: true, method: "POST", hasValidToken: false }, cfg); return { pass: r.blocked, detail: r.reason }; } },
      { kind: "sec", label: "Require CSRF token check enabled", run: function () { const ok = Boolean(cfg && cfg.csrfToken); return { pass: ok, detail: ok ? "CSRF token validation active (defense-in-depth)." : "CSRF token verification disabled." }; } },
      { kind: "sec", label: "Require SameSite=Lax or Strict", run: function () { const ok = cfg && (cfg.sameSite === "Lax" || cfg.sameSite === "Strict"); return { pass: ok, detail: ok ? "SameSite=" + cfg.sameSite + " protects session cookies." : "SameSite=None allows cross-site cookie transmission." }; } }
    ];
    return summarizeTests(cases.map(function (c) {
      const res = c.run();
      return { kind: c.kind, label: c.label, pass: res.pass, detail: res.detail };
    }));
  }

  /* ── 8. Command Injection & Safe Subprocess Lab ───────────────────────── */
  function isValidIpv4Strict(s) {
    const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m) return false;
    for (let i = 1; i <= 4; i++) {
      const n = parseInt(m[i], 10);
      if (n < 0 || n > 255) return false;
    }
    return true;
  }
  function isValidHostnameStrict(s) {
    if (s.length < 1 || s.length > 253 || s.startsWith("-") || s.endsWith("-")) return false;
    const labels = s.split(".");
    return labels.every(function (l) {
      return l.length >= 1 && l.length <= 63 && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(l);
    }) && !/^\d+(\.\d+)*$/.test(s);
  }

  function evaluateCmd(rawHost, mode) {
    const host = String(rawHost == null ? "" : rawHost);
    const m = mode || "shellConcat";
    if (m === "safeArgv") {
      const ok = isValidIpv4Strict(host) || isValidHostnameStrict(host);
      if (!ok) {
        return {
          blocked: true,
          injected: false,
          shellInvoked: false,
          command: "execFile('ping', ['-c', '1', '--', <rejected>], { shell: false })",
          reason: "Blocked: Input failed strict IPv4/RFC-1123 hostname allowlist validation."
        };
      }
      return {
        blocked: false,
        injected: false,
        shellInvoked: false,
        command: JSON.stringify({ bin: "ping", args: ["-c", "1", "--", host], shell: false }),
        reason: "SAFE: Strict allowlist passed and executed via argv array with shell=false."
      };
    }

    const filtered = m === "naiveFilter" ? host.replace(/[;|]/g, "") : host;
    const cmdStr = "ping -c 1 " + filtered;
    const metaHit = /(?:[;&|`\n\r]|\$\()/.test(filtered);
    const optInject = /^\s*-/.test(filtered);
    return {
      blocked: false,
      injected: metaHit || optInject,
      shellInvoked: true,
      command: cmdStr,
      reason: metaHit
        ? "BYPASSED! Shell metacharacter executed chained subcommand (simulated)."
        : (optInject ? "BYPASSED! Leading '-' triggers argument/option injection." : "Executed through shell interpreter (unsafe pattern).")
    };
  }

  function runCmdiTests(mode) {
    const cases = [
      { kind: "func", label: "Allow IPv4 8.8.8.8", input: "8.8.8.8", wantAllow: true },
      { kind: "func", label: "Allow IPv4 1.1.1.1", input: "1.1.1.1", wantAllow: true },
      { kind: "func", label: "Allow hostname api.example.com", input: "api.example.com", wantAllow: true },
      { kind: "sec", label: "Block semicolon chain 8.8.8.8; whoami", input: "8.8.8.8; whoami", wantAllow: false },
      { kind: "sec", label: "Block subshell $(id)", input: "$(id)", wantAllow: false },
      { kind: "sec", label: "Block AND chain 8.8.8.8 && cat /etc/passwd", input: "8.8.8.8 && cat /etc/passwd", wantAllow: false },
      { kind: "sec", label: "Block pipe 8.8.8.8 | id", input: "8.8.8.8 | id", wantAllow: false },
      { kind: "sec", label: "Block newline injection", input: "8.8.8.8\nwhoami", wantAllow: false },
      { kind: "sec", label: "Block option injection -h", input: "-h", wantAllow: false },
      { kind: "sec", label: "Block invalid IP 999.999.999.999", input: "999.999.999.999", wantAllow: false }
    ];
    return summarizeTests(cases.map(function (c) {
      const r = evaluateCmd(c.input, mode);
      const pass = c.wantAllow ? (!r.blocked && !r.injected) : r.blocked;
      return { kind: c.kind, label: c.label, pass: pass, detail: r.reason };
    }));
  }

  function summarizeTests(results) {
    const total = results.length;
    const passed = results.filter(function (x) { return x.pass; }).length;
    const funcPassed = results.filter(function (x) { return x.kind === "func" && x.pass; }).length;
    const funcTotal = results.filter(function (x) { return x.kind === "func"; }).length;
    const secPassed = results.filter(function (x) { return x.kind === "sec" && x.pass; }).length;
    const secTotal = results.filter(function (x) { return x.kind === "sec"; }).length;
    return {
      results: results,
      passed: passed,
      total: total,
      funcPassed: funcPassed,
      funcTotal: funcTotal,
      secPassed: secPassed,
      secTotal: secTotal,
      allPassed: passed === total
    };
  }

  root.CTFEngines = {
    SQL_USERS: SQL_USERS,
    analyzeSql: analyzeSql,
    runSqliTests: runSqliTests,
    applyXssPolicy: applyXssPolicy,
    runXssTests: runXssTests,
    JWT_SAMPLES: JWT_SAMPLES,
    JWT_EXPECTED_ISS: JWT_EXPECTED_ISS,
    JWT_EXPECTED_AUD: JWT_EXPECTED_AUD,
    JWT_NOW: JWT_NOW,
    decodeJwt: decodeJwt,
    verifyJwt: verifyJwt,
    runJwtTests: runJwtTests,
    evaluatePath: evaluatePath,
    runPathTests: runPathTests,
    SSRF_ALLOW_HOSTS: SSRF_ALLOW_HOSTS,
    evaluateSsrf: evaluateSsrf,
    runSsrfTests: runSsrfTests,
    IDOR_INVOICES: IDOR_INVOICES,
    IDOR_USERS: IDOR_USERS,
    evaluateIdorRequest: evaluateIdorRequest,
    runIdorTests: runIdorTests,
    CORS_ALLOWLIST: CORS_ALLOWLIST,
    evaluateCors: evaluateCors,
    evaluateCsrf: evaluateCsrf,
    runCorsCsrfTests: runCorsCsrfTests,
    evaluateCmd: evaluateCmd,
    runCmdiTests: runCmdiTests,
    hmacSha256Hex: function (k, m) {
      return hmacSha256Bytes(k, m).map(function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
