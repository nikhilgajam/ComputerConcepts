/* ============================================================================
   API & Backend Studio — Searchable Quick Reference (window.API_REFERENCE)
   ============================================================================ */
(function (global) {
  'use strict';

  global.API_REFERENCE = [
    {
      cat: 'HTTP Methods',
      title: 'Safety, Idempotency & Cacheability Matrix',
      code: 'Method  | Safe | Idempotent | Body | Typical Status\n--------|------|------------|------|---------------\nGET     | Yes  | Yes        | No   | 200, 304, 404\nHEAD    | Yes  | Yes        | No   | 200, 304, 404\nPOST    | No   | No*        | Yes  | 201, 202, 200\nPUT     | No   | Yes        | Yes  | 200, 201, 204\nPATCH   | No   | Usually No | Yes  | 200, 204, 409\nDELETE  | No   | Yes        | Opt  | 204, 200, 404',
      notes: '*Make POST idempotent on money/side-effects using the Idempotency-Key header (Lab 4).'
    },
    {
      cat: 'Protocols',
      title: 'REST vs GraphQL vs gRPC vs WS vs SSE',
      code: 'REST    : Public CRUD, HTTP caching/CDNs, ubiquitous tooling\nGraphQL : Flexible client queries, 1 RTT for nested graphs (watch N+1!)\ngRPC    : Internal microservices, Protobuf binary, HTTP/2 multiplexing\nWS      : Full-duplex low-latency (chat, gaming, live collab)\nSSE     : One-way server push (LLM tokens, feeds, auto-reconnect)',
      notes: 'Pick the simplest protocol that fits your client, caching, and latency constraints.'
    },
    {
      cat: 'OpenAPI',
      title: 'JSON Schema Validation Keywords',
      code: 'type                 : object | array | string | integer | number | boolean | null\nrequired             : ["id", "email"]\nadditionalProperties : false (reject unexpected keys!)\nminimum / maximum    : inclusive numeric bounds\nminLength / maxLength: string length bounds\npattern              : ECMAScript regex\nenum / const         : closed set or exact literal',
      notes: 'OpenAPI 3.1 aligns 100% with JSON Schema Draft 2020-12 (supports type: ["string","null"]).'
    },
    {
      cat: 'Pagination',
      title: 'Offset vs Cursor / Keyset SQL',
      code: '-- Offset (slow at depth, drifts on live inserts):\nSELECT * FROM orders ORDER BY id DESC LIMIT 25 OFFSET 100000;\n\n-- Cursor / Keyset (O(log N + limit), insert-stable):\nSELECT * FROM orders WHERE id < :cursor_id ORDER BY id DESC LIMIT 25;',
      notes: 'For non-unique sort columns like created_at, break ties with a composite cursor: (created_at, id) < (:ts, :id).'
    },
    {
      cat: 'Idempotency',
      title: 'Safe Retry Header Contract',
      code: 'POST /v1/payments\nIdempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d\nContent-Type: application/json\n\n# On replay:\nIdempotency-Replayed: true\n# On same key + different payload:\nHTTP/1.1 422 Unprocessable Content',
      notes: 'Store (key, payload_sha256, status, body) atomically in the same DB transaction as the charge when possible.'
    },
    {
      cat: 'Webhooks',
      title: 'HMAC-SHA256 Signing & Verification',
      code: 'signed_payload = timestamp + "." + raw_body\nv1 = HMAC_SHA256(webhook_secret, signed_payload)\nX-Signature: t=1723630938,v1=<hex>\n\n# Verify:\n1. Use RAW unparsed request bytes\n2. Compare with constant-time equality\n3. Reject if |now - t| > 300s (replay protection)',
      notes: 'Acknowledge webhooks fast with 2xx and enqueue heavy work asynchronously so timeouts do not trigger storms.'
    },
    {
      cat: 'Webhooks',
      title: 'Standard Backoff Retry Schedule',
      code: 'Attempt 1 : immediate (0s)\nAttempt 2 : +5s\nAttempt 3 : +30s\nAttempt 4 : +2m\nAttempt 5 : +10m → Dead Letter Queue (DLQ) + alert',
      notes: 'Stop retrying immediately on 410 Gone (endpoint permanently deleted). Always add jitter in large fleets.'
    },
    {
      cat: 'RFC 9457',
      title: 'Problem Details (application/problem+json)',
      code: 'HTTP/1.1 422 Unprocessable Content\nContent-Type: application/problem+json\n\n{\n  "type": "urn:problem:validation-failed",\n  "title": "Request validation failed",\n  "status": 422,\n  "detail": "2 fields failed schema checks.",\n  "instance": "/requests/req_8f91",\n  "errors": [{ "path": "$.user.email", "reason": "pattern" }]\n}',
      notes: 'RFC 9457 supersedes RFC 7807. Keep "type" and "title" stable per error class; put per-request info in "detail" & extensions.'
    },
    {
      cat: 'Status Codes',
      title: 'Frequently Confused Codes',
      code: '401 vs 403 : Unauthenticated (who?) vs Forbidden (not allowed)\n400 vs 422 : Broken syntax/JSON vs valid JSON failing business/schema rules\n409 vs 412 : State conflict vs failed If-Match ETag precondition\n502 vs 504 : Bad upstream reply vs upstream timeout',
      notes: 'Never return 200 OK with { "error": "..." } in REST APIs — it breaks caches, proxies, and observability.'
    },
    {
      cat: 'Rate Limits',
      title: 'Standard RateLimit & Retry-After Headers',
      code: 'HTTP/1.1 429 Too Many Requests\nRateLimit-Policy: 100;w=60\nRateLimit-Limit: 100\nRateLimit-Remaining: 0\nRateLimit-Reset: 14\nRetry-After: 14',
      notes: 'Retry-After accepts integer delta-seconds OR an HTTP-date. Clients must pair backoff with Full Jitter to stop thundering herds.'
    },
    {
      cat: 'Versioning',
      title: 'Breaking vs Non-Breaking Changes',
      code: 'BREAKING     : Remove endpoint/field, change type, narrow enum,\n               add required request field, raise minimum\nCAUTION      : Add response enum value, mark Deprecated header\nNON-BREAKING : Add optional field, add new endpoint, widen request enum',
      notes: 'Emit Deprecation and Sunset (RFC 8594) headers well before retiring old API versions.'
    },
    {
      cat: 'HTTP/2 & 3',
      title: 'Wire & Caching Headers Quick Guide',
      code: 'ETag / If-None-Match   : Conditional GET → 304 Not Modified\nIf-Match               : Optimistic concurrency → 412 on stale write\nCache-Control: max-age : Freshness window (use immutable for hashed assets)\nVary: Accept, API-Version : Include header dimensions in CDN cache key',
      notes: 'Missing Vary headers on header/media-type versioned APIs cause cross-version cache poisoning!'
    }
  ];
})(window);
