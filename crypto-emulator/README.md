# Crypto & Security Studio — Cryptography, Network & Application Security Lab

Zero-dependency, offline-ready (`file://`) interactive **Cryptography, Network & Application Security** studio built with vanilla HTML, CSS, and JavaScript. Reuses the shared dark engineering stylesheet at `../dbms-emulator/css/styles.css`.

Open [`index.html`](index.html) directly in any modern browser.

## 9 Interactive Labs (Shortcuts `1`–`9`)

1. **Hash, HMAC & PBKDF2** — Live WebCrypto (`SHA-1`/`SHA-256`/`SHA-384`/`SHA-512`) with pure-JS FIPS 180-4 `SHA-256` fallback, bit-level **Avalanche Effect** strip, RFC 2104 **HMAC-SHA256** generator/verifier (constant-time), and **PBKDF2** iteration benchmark.
2. **Ciphers & Encoding** — **Caesar** (+ automated 26-shift χ² frequency cracker), **Vigenère**, **ROT13**, **XOR**, **Base64 / Base64URL / Hex / URL Encoding**, and real **AES-256-GCM** WebCrypto encrypt/decrypt with tamper test.
3. **DH & RSA Lab** — Real `BigInt` **Diffie-Hellman** with interactive **MITM attacker (Eve)** SVG visualizer, and **RSA** keygen (`n`, `φ(n)`, `e`, `d`), encrypt/decrypt, and digital signature sign/verify with tamper test.
4. **Crypto Math & Entropy** — **Extended Euclidean Algorithm** step table (`gcd` & `a⁻¹ mod m`), **Fast Modular Exponentiation** square-and-multiply trace, **Miller-Rabin** primality test & trial factoring, and **Password Entropy** crack-time estimator.
5. **JWT & OAuth2 / PKCE** — Live **JWT Decoder**, real **HS256 Signer & Verifier**, security claim audit (`alg: none`, `exp`, `nbf`, `iss`, `aud`, weak secrets), and **OAuth 2.0 + PKCE** flow diagram with live `code_verifier → S256 code_challenge` generator.
6. **PKI, X.509 & TLS 1.3** — Interactive **Chain of Trust** SVG (`Root → Intermediate → Leaf`) with expired/revoked/mismatch/untrusted/self-signed modes, plus step-by-step **TLS 1.3 1-RTT** handshake SVG.
7. **OWASP Top 10 & AppSec** — Searchable **OWASP Top 10 (2021)** with Vulnerable vs Secure code, **SQLi vs Parameterized Query** sandbox, safe **XSS Escape** preview, and **HTTP Security Headers / CSP** grader.
8. **Auth, Hashes & RBAC** — Interactive **RBAC/ABAC Policy Evaluator**, password hashing comparator (`MD5` through `Argon2id`), and **CORS / SameSite / Cookie Flags** checker.
9. **STRIDE & Zero Trust** — **STRIDE Threat Matrix** generator across 6 system components, **Zero Trust Pillars** diagram, and persistent **Crypto Pitfalls Checklist**.

## Additional Features

- **18-Lesson Academy** (`📖 Tutorial (18)`) covering beginner through expert topics (including ECC, TLS 1.3, Memory Safety, Post-Quantum ML-KEM/ML-DSA, and Incident Response) with `localStorage` progress tracking and *Open Live Lab* buttons.
- **Quick Reference** (`? Ref`) searchable lookup for modern vs deprecated algorithms, key-length equivalence, TLS 1.3 suites, security headers, OWASP Top 10, and glossary.
- **Command Palette** (`Ctrl+K`) for instant jumping across labs, lessons, and actions.

## Architecture

- [`index.html`](index.html) — 9-lab workspace shell, modals, and security-specific styles
- [`js/engines.js`](js/engines.js) — Pure-JS & WebCrypto engines (`window.CryptoEngines`)
- [`js/reference.js`](js/reference.js) — Searchable security reference (`window.SEC_REFERENCE`)
- [`js/tutorial.js`](js/tutorial.js) — 18 beginner-to-expert lessons (`window.SEC_TUTORIAL`)
- [`js/app.js`](js/app.js) — UI wiring, inline SVGs, modals, shortcuts, and toasts
