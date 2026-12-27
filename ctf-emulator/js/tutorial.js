/* ============================================================================
   AppSec & Defensive CTF Studio — 18-Lesson Guided Curriculum
   No leading numbers in titles, no quizzes, progress tracked in localStorage.
   ============================================================================ */
window.CTF_TUTORIAL = [
  {
    id: 1,
    level: "Beginner",
    title: "AppSec Foundations & Trust Boundaries",
    lab: "idor",
    summary: "Identify where untrusted input enters a system and apply fail-closed defaults.",
    html: `<h3>AppSec Foundations &amp; Trust Boundaries</h3>
      <p>Every defensive fix starts with mapping <strong>trust boundaries</strong>: anywhere data crosses from a lower-trust caller (browser, webhook, URL parameter, header) into a higher-trust component (database, template, filesystem, subprocess).</p>
      <div class="callout"><strong>Core Rule:</strong> Treat all client-supplied fields—headers, cookies, path segments, JSON keys, and redirects—as untrusted until validated on the server.</div>
      <ul><li><strong>Fail closed:</strong> Unknown schemes, malformed encodings, or missing claims deny access.</li><li><strong>Allowlist first:</strong> Define what is valid rather than chasing every bad pattern.</li><li><strong>Defense in depth:</strong> Pair validation with least privilege and safe APIs.</li></ul>`
  },
  {
    id: 2,
    level: "Beginner",
    title: "Data vs Code Separation",
    lab: "sqli",
    summary: "Why injection happens when untrusted strings are merged into a parser grammar.",
    html: `<h3>Data vs Code Separation</h3>
      <p>Injection defects share one root cause: concatenating user data into text that a downstream interpreter parses as syntax (SQL, HTML, JavaScript, or a shell command).</p>
      <pre>// Vulnerable: parser cannot tell where code ends
"SELECT * FROM users WHERE username = '" + input + "'"

// Safe: data stays in a separate bound channel
query("SELECT * FROM users WHERE username = $1", [input])</pre>
      <p>Open the <strong>SQL Injection Defense</strong> lab to compare the AST diff between concatenation and parameterization.</p>`
  },
  {
    id: 3,
    level: "Beginner",
    title: "Parameterized Queries & Prepared Statements",
    lab: "sqli",
    summary: "How bound parameters prevent grammar changes and simplify query planning.",
    html: `<h3>Parameterized Queries &amp; Prepared Statements</h3>
      <p>Prepared statements send the SQL template separately from the parameter values. The database compiles the query structure first, then binds values strictly as literals—no quote or keyword inside data can alter the AST.</p>
      <ul><li>Use bound placeholders for all row values.</li><li>For dynamic column names or <code>ORDER BY</code> directions, map input through a strict server-side allowlist.</li><li>Restrict database accounts to least privilege (no unnecessary DDL or admin rights).</li></ul>`
  },
  {
    id: 4,
    level: "Beginner",
    title: "Why Blocklists Fail Against Syntax Variations",
    lab: "sqli",
    summary: "Compare brittle string stripping with structural defenses across SQLi, paths, and shells.",
    html: `<h3>Why Blocklists Fail Against Syntax Variations</h3>
      <p>A blocklist guesses how an attacker might encode a bad input—stripping <code>--</code>, uppercase <code>OR</code>, or single-pass <code>../</code>. Minor case shifts, double encoding, or alternate separators immediately bypass it.</p>
      <div class="callout warn"><strong>Takeaway:</strong> Always fix the parser boundary (parameterization, canonicalization, argv arrays, exact allowlists) instead of patching individual strings.</div>`
  },
  {
    id: 5,
    level: "Beginner",
    title: "HTML Body Output Encoding",
    lab: "xss",
    summary: "Neutralize untrusted markup in document body contexts safely.",
    html: `<h3>HTML Body Output Encoding</h3>
      <p>When displaying plain text inside an element like <code>&lt;div&gt;...&lt;/div&gt;</code>, prefer DOM APIs such as <code>textContent</code> over raw HTML sinks. When templating strings server-side, encode <code>&amp; &lt; &gt; " '</code> into HTML entities so markup renders strictly as text.</p>`
  },
  {
    id: 6,
    level: "Intermediate",
    title: "Attribute, JS String & URL Context Escaping",
    lab: "xss",
    summary: "Match each output sink with its exact encoder and scheme validator.",
    html: `<h3>Attribute, JS String &amp; URL Context Escaping</h3>
      <p>HTML escaping alone does not protect every context:</p>
      <ul><li><strong>HTML Attributes:</strong> Always quote attributes and encode quotes so data cannot escape the attribute boundary.</li><li><strong>JavaScript Strings:</strong> Serialize with safe JSON/hex escaping and avoid placing raw user strings inside inline scripts.</li><li><strong>URL Attributes (<code>href</code>/<code>src</code>):</strong> Parse and allowlist schemes (<code>https:</code>, <code>http:</code>, <code>mailto:</code>) after trimming control characters and whitespace.</li></ul>`
  },
  {
    id: 7,
    level: "Intermediate",
    title: "Content Security Policy as Defense in Depth",
    lab: "xss",
    summary: "Layer CSP headers on top of context-aware output encoding.",
    html: `<h3>Content Security Policy as Defense in Depth</h3>
      <p>A strict <strong>Content-Security-Policy (CSP)</strong> reduces blast radius if an encoding bug slips through. Start with <code>default-src 'self'</code>, avoid unsafe inline/eval rules, disable plugins (<code>object-src 'none'</code>), and restrict framing with <code>frame-ancestors 'none'</code>.</p>`
  },
  {
    id: 8,
    level: "Beginner",
    title: "Anatomy & Limits of JSON Web Tokens",
    lab: "jwt",
    summary: "Base64URL encoding provides readability, not confidentiality or trust.",
    html: `<h3>Anatomy &amp; Limits of JSON Web Tokens</h3>
      <p>A JWT has three Base64URL segments: <code>header.payload.signature</code>. Anyone can decode the header and payload—never store secrets in claims, and never trust claims until verification completes against server-owned policy.</p>`
  },
  {
    id: 9,
    level: "Intermediate",
    title: "JWT Algorithm Pinning & Key Strength",
    lab: "jwt",
    summary: "Enforce explicit algorithms and high-entropy signing keys.",
    html: `<h3>JWT Algorithm Pinning &amp; Key Strength</h3>
      <p>Never rely on the token header's <code>alg</code> value to select your verifier behavior. Pin an explicit allowlist on the server (e.g., reject <code>none</code>), use high-entropy rotated keys for HMAC or asymmetric keys for multi-service verification, and verify signatures in constant time.</p>`
  },
  {
    id: 10,
    level: "Intermediate",
    title: "Enforcing exp, iss & aud Claims",
    lab: "jwt",
    summary: "Prevent stale or cross-service token replay with strict claim checks.",
    html: `<h3>Enforcing exp, iss &amp; aud Claims</h3>
      <p>A valid signature alone only proves the issuer signed <em>some</em> token once. Always validate:</p>
      <ul><li><code>exp</code> (and <code>nbf</code>): Keep access tokens short-lived.</li><li><code>iss</code>: Confirm the token came from your expected identity provider.</li><li><code>aud</code>: Confirm the token was minted for this specific API.</li></ul>`
  },
  {
    id: 11,
    level: "Intermediate",
    title: "Path Canonicalization & Boundary Checks",
    lab: "path",
    summary: "Normalize encoded paths before checking the upload base directory.",
    html: `<h3>Path Canonicalization &amp; Boundary Checks</h3>
      <p>Naive <code>.replace('../','')</code> filters fail against nested segments, Windows backslashes, percent-encoding, and double encoding. Follow a strict pipeline: reject null bytes → decode safely → normalize separators &amp; resolve segments → verify the canonical path starts with the exact base directory (including trailing slash).</p>`
  },
  {
    id: 12,
    level: "Intermediate",
    title: "Safe File Upload & Download Design",
    lab: "path",
    summary: "Eliminate user-controlled filesystem paths with opaque server keys.",
    html: `<h3>Safe File Upload &amp; Download Design</h3>
      <p>The cleanest path traversal fix is removing user filenames from disk paths entirely: store files under server-generated UUIDs outside the web root, persist metadata in the database, and serve downloads with safe headers (<code>X-Content-Type-Options: nosniff</code> and <code>Content-Disposition: attachment</code>).</p>`
  },
  {
    id: 13,
    level: "Intermediate",
    title: "SSRF Parsing Pitfalls & Alternate IP Formats",
    lab: "ssrf",
    summary: "Understand why regex blocklists miss shorthand, hex, integer, and IPv6 addresses.",
    html: `<h3>SSRF Parsing Pitfalls &amp; Alternate IP Formats</h3>
      <p>URL parsers and OS resolvers normalize alternate IP notations (shorthand, hex, decimal, IPv6-mapped) and authority segments containing userinfo (<code>@</code>). Always parse with a strict standards-compliant parser, reject userinfo, and normalize addresses to canonical binary/CIDR form before deciding whether to block.</p>`
  },
  {
    id: 14,
    level: "Advanced",
    title: "Egress Allowlists & Metadata Protection",
    lab: "ssrf",
    summary: "Restrict outbound fetches to approved HTTPS hosts and block internal ranges.",
    html: `<h3>Egress Allowlists &amp; Metadata Protection</h3>
      <p>Block loopback, link-local metadata, private RFC1918, unspecified, and CGNAT ranges—and better yet, maintain an exact host allowlist for outbound integrations. Enforce scheme restrictions (<code>https:</code>), validate resolved IPs at connect time to prevent DNS rebinding, and disable unnecessary redirects.</p>`
  },
  {
    id: 15,
    level: "Intermediate",
    title: "Preventing IDOR & Broken Access Control",
    lab: "idor",
    summary: "Enforce session-backed ownership and role checks on every endpoint.",
    html: `<h3>Preventing IDOR &amp; Broken Access Control</h3>
      <p>Authentication proves <em>who</em> is calling; authorization proves <em>what</em> they may access. Never trust client-supplied user IDs or role flags. Check <code>resource.ownerId === session.user.id || session.user.role === 'admin'</code> on the server for every object operation, and enforce role checks on administrative routes.</p>`
  },
  {
    id: 16,
    level: "Intermediate",
    title: "Hardening CORS Origin Policies",
    lab: "cors",
    summary: "Replace reflection and loose regex checks with exact origin allowlists.",
    html: `<h3>Hardening CORS Origin Policies</h3>
      <p>Reflecting the incoming <code>Origin</code> header or matching unanchored regexes lets lookalike domains read authenticated responses. Use an exact-match set of full origin tuples (scheme + host + port), never combine broad origins with credentials, and include <code>Vary: Origin</code> when returning dynamic allowlist headers.</p>`
  },
  {
    id: 17,
    level: "Intermediate",
    title: "CSRF Defense with SameSite & Tokens",
    lab: "cors",
    summary: "Protect cookie-authenticated state changes across browsers.",
    html: `<h3>CSRF Defense with SameSite &amp; Tokens</h3>
      <p>Pair <code>SameSite=Lax</code> (or <code>Strict</code>) session cookies with per-session or per-request anti-CSRF tokens on state-changing routes (<code>POST</code>, <code>PUT</code>, <code>DELETE</code>). Avoid state mutations over <code>GET</code>, and verify token values in constant time.</p>`
  },
  {
    id: 18,
    level: "Advanced",
    title: "Eliminating Command Injection via Safe APIs",
    lab: "cmdi",
    summary: "Validate inputs tightly and pass argument arrays without invoking a shell.",
    html: `<h3>Eliminating Command Injection via Safe APIs</h3>
      <p>Whenever possible, use native language libraries instead of spawning OS commands. If a subprocess is required, validate inputs with strict allowlists (such as exact IPv4 or RFC-1123 host checks), pass an explicit argv array with <code>shell: false</code>, and place <code>--</code> before positional user arguments to prevent option injection.</p>`
  }
];
