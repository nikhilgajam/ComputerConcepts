# AppSec & Defensive CTF Studio

Offline, zero-dependency, strictly defensive **Application Security & CTF Patching Studio**. Reuses the shared dark engineering stylesheet at `../dbms-emulator/css/styles.css`.

Open [`index.html`](index.html) directly in any modern browser.

## Live Security Scorecard & 8 Defensive Labs (Shortcuts `1`–`8`)

A persistent **Live Security Scorecard Banner (`0 / 8 Labs Patched`)** tracks pass/fail status across every lab using `localStorage`. Each lab runs automated functional + security test suites, includes guided hints, and offers **Reset Vulnerable** and **Apply Reference Fix** controls.

1. **SQLi Defense (`1`)** — AST token channel diff comparing string concatenation, naive blocklist stripping, and parameterized queries (`$1`).
2. **XSS 4-Context (`2`)** — Safe, non-executing `textContent` previews across HTML body, HTML attribute, JS string literal, and URL `href` sinks.
3. **JWT Audit (`3`)** — Pure-JS HMAC-SHA256 verifier testing `alg:none` pinning, signature verification, weak-secret rejection, `exp`, and `iss`/`aud` claims.
4. **Path Traversal (`4`)** — Virtual filesystem boundary checks blocking `../`, `..\\`, `%252e%252e%252f` double encoding, `....//`, null bytes, and sibling directory prefixes.
5. **SSRF Guard (`5`)** — Strict URL parser + IPv4/IPv6 CIDR normalizer blocking IMDS, `localhost`, `127.1`, `0x7f000001`, decimal IPs, `[::1]`, `file://`, and `@` userinfo confusion.
6. **IDOR / RBAC (`6`)** — API request simulator enforcing session authentication (`401`), object ownership (`403`), admin route authorization, and ignoring spoofed client role headers.
7. **CORS / CSRF (`7`)** — Exact origin tuple allowlist blocking prefix/suffix lookalikes (`app.example.com.evil.com`), `null` origin, and `http://` downgrade, paired with `SameSite=Lax/Strict` and anti-CSRF tokens.
8. **Command Injection (`8`)** — Strict IPv4/RFC-1123 hostname allowlist and argv array execution (`shell: false` with `--` delimiter).

## Tools & Learning Aids

- **18-Lesson Curriculum** (`Tutorial (18)`) with `localStorage` completion tracking and *Open Live Lab* buttons.
- **Quick Reference** (`? Ref`) searchable tables for defensive patterns, OWASP mapping, HTTP headers, reserved CIDRs, and glossary.
- **Command Palette** (`Ctrl+K`) for instant navigation across labs, lessons, and actions.

## Files

- [`index.html`](index.html) — Workspace shell, scorecard banner, 8 lab views, and modals
- [`js/engines.js`](js/engines.js) — Deterministic pure-JS simulation engines (`window.CTFEngines`)
- [`js/reference.js`](js/reference.js) — Searchable reference tables (`window.CTF_REFERENCE`)
- [`js/tutorial.js`](js/tutorial.js) — 18 guided lessons (`window.CTF_TUTORIAL`)
- [`js/app.js`](js/app.js) — UI wiring, test rendering, shortcuts, modals, and persistence
