/* ============================================================================
   AppSec & Defensive CTF Studio — Searchable Quick Reference
   High-level defensive patterns, taxonomy parents, and HTTP security headers.
   ============================================================================ */
window.CTF_REFERENCE = [
  {
    id: "defenses",
    title: "Core Defensive Patterns by Vulnerability Class",
    columns: ["Class", "Root Cause", "Primary Fix"],
    rows: [
      ["SQL Injection", "Untrusted input concatenated into SQL syntax", "Parameterized queries / prepared statements + least-privilege DB role"],
      ["Cross-Site Scripting", "Unescaped data rendered into executable context", "Context-aware output encoding + URL scheme allowlist + strict CSP"],
      ["JWT Misuse", "Missing alg, signature, claim, or key checks", "Pin algorithm allowlist, strong key rotation, enforce exp/iss/aud"],
      ["Path Traversal", "User input resolved outside intended directory", "Reject null bytes, decode, canonicalize, enforce base-dir prefix"],
      ["SSRF", "Server fetches attacker-controlled URLs", "Strict URL parser, block private/link-local CIDRs, exact host allowlist"],
      ["IDOR / Broken AuthZ", "Object lookup without ownership verification", "Deny-by-default server-side ownership & role checks from session"],
      ["CORS / CSRF", "Permissive origin reflection or ambient cookies", "Exact Origin allowlist, SameSite=Lax/Strict, anti-CSRF tokens"],
      ["Command Injection", "Shell interpreter parses untrusted arguments", "Strict allowlist validation + argv array execution (shell: false)"]
    ]
  },
  {
    id: "owasp",
    title: "High-Level Framework Parent Mapping",
    columns: ["Parent Category", "Covered Labs", "Key Principle"],
    rows: [
      ["Broken Access Control", "IDOR, Path Traversal, CORS", "Verify every request against server-trusted identity and boundaries"],
      ["Injection", "SQLi, XSS, Command Injection", "Keep code/control plane strictly separated from untrusted data"],
      ["Security Misconfiguration & Auth", "JWT, CSRF, SSRF", "Validate claims, allowlist destinations, and fail closed by default"]
    ]
  },
  {
    id: "headers",
    title: "Essential HTTP Defense Headers",
    columns: ["Header / Flag", "Recommended Policy", "Role"],
    rows: [
      ["Content-Security-Policy", "default-src 'self'; object-src 'none'; frame-ancestors 'none'", "Limits script origins and framing"],
      ["Strict-Transport-Security", "max-age=31536000; includeSubDomains", "Prevents protocol downgrade"],
      ["X-Content-Type-Options", "nosniff", "Stops MIME sniffing"],
      ["Set-Cookie", "HttpOnly; Secure; SameSite=Lax", "Protects session tokens"],
      ["Referrer-Policy", "strict-origin-when-cross-origin", "Reduces URL data leakage"],
      ["Permissions-Policy", "camera=(), microphone=(), geolocation=()", "Restricts browser APIs"]
    ]
  },
  {
    id: "cidrs",
    title: "Reserved / Internal IP Ranges to Block on Egress",
    columns: ["CIDR / Range", "Scope", "Why Blocked in SSRF Guards"],
    rows: [
      ["127.0.0.0/8, ::1", "Loopback", "Reaches local admin/debug services"],
      ["169.254.0.0/16", "Link-Local / IMDS", "Protects cloud metadata endpoints"],
      ["10.0.0.0/8", "RFC1918 Private", "Internal corporate/VPC services"],
      ["172.16.0.0/12", "RFC1918 Private", "Container & cloud internal networks"],
      ["192.168.0.0/16", "RFC1918 Private", "LAN/internal devices"],
      ["0.0.0.0/8, 100.64.0.0/10", "Unspecified / CGNAT", "Bypasses naive localhost checks"]
    ]
  },
  {
    id: "glossary",
    title: "Defensive AppSec Glossary",
    columns: ["Term", "Definition"],
    rows: [
      ["Allowlist", "Permit only known-safe values; far safer than blocklisting bad patterns."],
      ["Canonicalization", "Converting encoded or relative paths/URLs to one unambiguous form before checking."],
      ["Constant-Time Compare", "Comparing secrets/MACs without early exit to reduce timing side channels."],
      ["Defense in Depth", "Layering independent controls so one defect does not cause full failure."],
      ["Fail Closed", "Denying access on parse errors, unknown values, or missing configuration."],
      ["Least Privilege", "Granting users, services, and DB roles only the minimal permissions required."],
      ["Output Encoding", "Transforming data for its exact destination context (HTML, attr, JS, URL)."],
      ["Parameterized Query", "Sending SQL structure separately from bound user data values."]
    ]
  }
];
