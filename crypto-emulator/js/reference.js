/* ============================================================================
   Crypto & Security Studio — Searchable Reference Data
   ============================================================================ */
window.SEC_REFERENCE = [
  {
    id: "algos",
    title: "Modern vs Deprecated Cryptographic Algorithms",
    columns: ["Category", "Recommended (Modern)", "Deprecated / Broken", "Notes"],
    rows: [
      ["Symmetric AEAD", "AES-256-GCM, ChaCha20-Poly1305", "DES, 3DES, RC4, Blowfish, AES-ECB", "Always use AEAD; never reuse 96-bit nonce."],
      ["Cryptographic Hash", "SHA-256, SHA-384, SHA-512, SHA-3, BLAKE3", "MD5, SHA-1, CRC32 (not crypto)", "MD5/SHA-1 suffer practical collision attacks."],
      ["Password Hashing", "Argon2id (preferred), scrypt, bcrypt", "Plain MD5/SHA-256, DES crypt", "Require memory-hardness + unique random salt."],
      ["MAC / Integrity", "HMAC-SHA256, Poly1305, KMAC256", "Hash(key || msg) (length-extension!)", "Verify tags with constant-time compare."],
      ["Key Exchange", "X25519 (ECDH), ECDHE P-256, ML-KEM-768", "Static RSA key transport, DH-1024", "Ephemeral keys provide Forward Secrecy (PFS)."],
      ["Digital Signatures", "Ed25519, ECDSA P-256, RSA-PSS, ML-DSA", "RSA-PKCS1v1.5 w/ SHA-1, DSA-1024", "Ed25519 avoids bad-nonce private key leak."],
      ["CSPRNG", "crypto.getRandomValues, /dev/urandom, OS CSPRNG", "Math.random(), rand(), timestamp seed", "Predictable randomness breaks every cipher."]
    ]
  },
  {
    id: "keylen",
    title: "Equivalent Security Levels (Symmetric vs RSA vs ECC vs PQC)",
    columns: ["Security Level", "Symmetric (AES)", "RSA / DH Modulus", "ECC (ECDSA/ECDH)", "Post-Quantum (NIST)"],
    rows: [
      ["80-bit (LEGACY — UNSAFE)", "Skipjack / 2TDEA", "1024-bit", "160-bit", "N/A"],
      ["112-bit (Deprecated soon)", "3DES (legacy)", "2048-bit", "224-bit", "N/A"],
      ["128-bit (CURRENT STANDARD)", "AES-128", "3072-bit", "256-bit (P-256 / X25519)", "ML-KEM-512 / ML-DSA-44"],
      ["192-bit (High Security)", "AES-192", "7680-bit", "384-bit (P-384)", "ML-KEM-768 / ML-DSA-65"],
      ["256-bit (Top Secret / Long-term)", "AES-256", "15360-bit", "512-bit (P-521 / Ed448)", "ML-KEM-1024 / ML-DSA-87"]
    ]
  },
  {
    id: "tls13",
    title: "TLS 1.3 Cipher Suites & Named Groups (RFC 8446)",
    columns: ["Identifier", "Type", "Primitives", "Properties"],
    rows: [
      ["TLS_AES_128_GCM_SHA256", "Cipher Suite", "AES-128-GCM + SHA-256 HKDF", "Mandatory to implement; HW accelerated (AES-NI)."],
      ["TLS_AES_256_GCM_SHA384", "Cipher Suite", "AES-256-GCM + SHA-384 HKDF", "Higher margin for quantum Grover's (128-bit post-quantum)."],
      ["TLS_CHACHA20_POLY1305_SHA256", "Cipher Suite", "ChaCha20-Poly1305 + SHA-256", "Blazing fast in software on phones without AES-NI."],
      ["x25519", "Key Exchange Group", "Curve25519 ECDHE", "Default in browsers; constant-time, fast, safe."],
      ["secp256r1 (P-256)", "Key Exchange Group", "NIST P-256 ECDHE", "Wide enterprise/FIPS compatibility."],
      ["X25519MLKEM768", "Hybrid PQ Group", "X25519 + ML-KEM-768 (Kyber)", "Protects today's traffic against 'Harvest Now, Decrypt Later'."]
    ]
  },
  {
    id: "headers",
    title: "Essential HTTP Security Headers",
    columns: ["Header", "Recommended Value", "Prevents"],
    rows: [
      ["Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload", "HTTP downgrade / SSL stripping"],
      ["Content-Security-Policy", "default-src 'self'; script-src 'self' 'nonce-...'; object-src 'none'", "XSS, inline script injection, clickjacking"],
      ["X-Content-Type-Options", "nosniff", "MIME sniffing execution"],
      ["X-Frame-Options", "DENY (or CSP frame-ancestors 'none')", "Clickjacking / UI redressing"],
      ["Referrer-Policy", "strict-origin-when-cross-origin", "URL path/token leakage"],
      ["Permissions-Policy", "camera=(), microphone=(), geolocation=()", "Unauthorized hardware API access"],
      ["Set-Cookie Flags", "HttpOnly; Secure; SameSite=Lax (or Strict)", "Session theft (XSS/HTTP) & CSRF"]
    ]
  },
  {
    id: "owasp",
    title: "OWASP Top 10 (2021) Quick Map",
    columns: ["Code", "Category", "Primary Mitigation"],
    rows: [
      ["A01", "Broken Access Control", "Server-side RBAC/ABAC + ownership check + deny by default"],
      ["A02", "Cryptographic Failures", "TLS 1.3, AES-GCM, Argon2id, KMS key management"],
      ["A03", "Injection (SQLi / Cmd / XSS)", "Prepared statements, safe APIs, output escaping + CSP"],
      ["A04", "Insecure Design", "STRIDE threat modeling, rate limiting, abuse-case tests"],
      ["A05", "Security Misconfiguration", "Hardened defaults, minimal images, security headers"],
      ["A06", "Vulnerable & Outdated Components", "SBOM, lockfiles, Dependabot, Trivy / npm audit"],
      ["A07", "Identification & Auth Failures", "MFA / Passkeys, HIBP checks, strict JWT verification"],
      ["A08", "Software & Data Integrity Failures", "SRI hashes, artifact signing (Sigstore), safe parsers"],
      ["A09", "Logging & Monitoring Failures", "Structured SIEM logs, alerting, no secrets in logs"],
      ["A10", "Server-Side Request Forgery (SSRF)", "Host allowlist, block private/metadata IPs, IMDSv2"]
    ]
  },
  {
    id: "glossary",
    title: "Cryptography & Security Glossary",
    columns: ["Term", "Definition"],
    rows: [
      ["AEAD", "Authenticated Encryption with Associated Data — provides confidentiality, integrity, and authenticity together (e.g., AES-GCM)."],
      ["Avalanche Effect", "Flipping 1 input bit flips ~50% of output digest bits unpredictably."],
      ["CIA Triad", "Confidentiality (privacy), Integrity (unaltered), Availability (uptime/resilience)."],
      ["CSPRNG", "Cryptographically Secure Pseudo-Random Number Generator safe for keys, IVs, and tokens."],
      ["Forward Secrecy (PFS)", "Compromising a server's long-term private key cannot decrypt past recorded TLS sessions."],
      ["HMAC", "Hash-based Message Authentication Code — keyed digest preventing forgery and length-extension."],
      ["IDOR", "Insecure Direct Object Reference — accessing another user's record by changing an ID parameter."],
      ["KDF", "Key Derivation Function (PBKDF2, scrypt, Argon2id, HKDF) stretching passwords or secrets into keys."],
      ["mTLS", "Mutual TLS — BOTH client and server present X.509 certificates to authenticate each other."],
      ["Nonce / IV", "Number used once — unique value ensuring identical plaintexts encrypt to different ciphertexts."],
      ["OCSP Stapling", "Server attaches a fresh CA-signed certificate revocation status directly inside TLS handshake."],
      ["PKCE", "Proof Key for Code Exchange (RFC 7636) — stops OAuth 2.0 auth code interception attacks."],
      ["Salt", "Unique random bytes stored per password hash to defeat rainbow tables and duplicate detection."],
      ["Zero Trust", "Never trust, always verify — authenticate/authorize every request regardless of network location."]
    ]
  }
];
