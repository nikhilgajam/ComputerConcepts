# API & Backend Studio

Zero-dependency, 100% offline (`file://`) and GitHub Pages ready interactive studio for HTTP, REST, GraphQL, gRPC, OpenAPI/JSON Schema, Pagination, Idempotency, Webhooks, RFC 9457, Rate Limits, and Contract Versioning.

## 8 Interactive Labs
1. **Protocol Comparator & Request Simulator** — Compare **REST**, **GraphQL**, **gRPC (Protobuf)**, **WebSocket**, and **SSE** side-by-side on the same Order + Items + Customer scenario (payload bytes, headers, round trips, over/under-fetching).
2. **OpenAPI / JSON Schema Validator** — Live JSON Schema Draft 2020-12 / OpenAPI 3.1 subset validator (`type`, `required`, `properties`, `minimum`/`maximum`, `minLength`/`maxLength`, `enum`, `const`, `pattern`, `items`, `additionalProperties`) with exact JSONPath errors (`$.user.email`).
3. **Pagination Lab (Offset vs Cursor/Keyset)** — 25-row dataset with mid-browse top inserts proving live why **Offset** creates duplicate/skipped rows while **Cursor/Keyset** remains stable, plus SQL scan cost comparison (`OFFSET 100000` vs indexed `WHERE id < cursor`).
4. **Idempotency Key & Safe Retries Simulator** — Server-side store with canonical SHA-256 body fingerprinting: drop responses mid-flight, replay safely with `Idempotency-Replayed: true`, trigger double-charge bugs without a key, or catch `422`/`409` payload mismatches.
5. **Webhook Delivery, HMAC Signatures & Retries** — Pure-JS FIPS 180-4 SHA-256 / RFC 2104 **HMAC-SHA256** signer & constant-time verifier (`X-Signature: t=...,v1=...`), replay-window check, tamper simulation, and exponential backoff timeline (`0s, 5s, 30s, 2m, 10m → DLQ`).
6. **RFC 9457 Problem Details & Status Code Builder** — HTTP status code explorer (`2xx/3xx/4xx/5xx`) and validated `application/problem+json` response builder with extension fields and `Retry-After`.
7. **Rate-Limit Headers & Backoff Lab** — Token Bucket, Fixed Window, and Sliding Window Log limiters emitting `RateLimit-*`, `X-RateLimit-*`, and `Retry-After` on `429 Too Many Requests`, plus exponential backoff + jitter table.
8. **API Versioning, Contracts & Breaking-Change Checker** — Recursive `v1` vs `v2` contract diff flagging **Breaking** vs **Caution** vs **Non-Breaking** changes, paired with URL/Header/Media-Type/Query strategy comparison.

## Architecture
- `index.html` — Shell, 8 labs, Tutorial (18), Reference (`?`), Quick Jump (`Ctrl+K`)
- `favicon.svg` — Custom SVG icon
- `js/engines.js` — `window.APIEngines` (pure-JS engines & crypto)
- `js/reference.js` — `window.API_REFERENCE` (searchable cheat sheet)
- `js/tutorial.js` — `window.API_TUTORIAL` (18 beginner-to-expert lessons, `localStorage` progress)
- `js/app.js` — Zero-dependency UI controller

Reuses `../dbms-emulator/css/styles.css` directly (unmodified). Open [`index.html`](index.html) directly in any modern browser.
