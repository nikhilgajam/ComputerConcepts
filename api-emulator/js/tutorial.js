/* ============================================================================
   API & Backend Studio — 18-Lesson Tutorial Curriculum (window.API_TUTORIAL)
   No leading numbers in title, no quizzes, direct links to all 8 live labs.
   ============================================================================ */
(function (global) {
  'use strict';

  global.API_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '5 min', labView: 'protocols', labLabel: 'Open Protocol Lab',
      title: 'HTTP Foundations & Request Anatomy',
      body: `
        <p>Every web API sits atop HTTP (RFC 9110). A request contains a <strong>method</strong>, <strong>target URI</strong>, <strong>headers</strong>, and an optional <strong>body</strong>; the server replies with a <strong>status code</strong>, headers, and an optional body.</p>
        <h4>Core Mental Model</h4>
        <pre>GET /v1/orders/ord_94812 HTTP/2
Accept: application/json
Authorization: Bearer &lt;token&gt;

HTTP/2 200 OK
Content-Type: application/json
Cache-Control: private, max-age=30</pre>
        <ul>
          <li><strong>Stateless Requests:</strong> Each request carries all auth and context needed to process it — enabling horizontal scaling.</li>
          <li><strong>Content Negotiation:</strong> Clients ask with <code>Accept</code>; servers declare payload type with <code>Content-Type</code>.</li>
        </ul>`
    },
    {
      id: 2, level: 'Beginner', est: '6 min', labView: 'protocols', labLabel: 'Compare REST',
      title: 'REST Architecture & Resource Modeling',
      body: `
        <p>REST models nouns (resources) with plural paths and uses HTTP verbs for actions — rather than RPC verbs like <code>/getOrderById</code>.</p>
        <ul>
          <li><code>GET /orders</code> — list collection (safe, idempotent)</li>
          <li><code>POST /orders</code> — create resource (return <code>201 Created</code> + <code>Location</code>)</li>
          <li><code>PATCH /orders/{id}</code> — partial update</li>
          <li><code>DELETE /orders/{id}</code> — remove resource (return <code>204 No Content</code>)</li>
        </ul>
        <p>Use consistent casing (<code>snake_case</code> or <code>camelCase</code>) across every endpoint and keep nesting shallow (<code>/orders/12/items</code>, not 5 levels deep).</p>`
    },
    {
      id: 3, level: 'Beginner', est: '6 min', labView: 'status', labLabel: 'Explore Status Codes',
      title: 'HTTP Status Codes Without Ambiguity',
      body: `
        <p>Status codes let proxies, CDNs, SDKs, and humans reason about responses without parsing JSON bodies.</p>
        <ul>
          <li><strong>2xx Success:</strong> <code>200</code> OK, <code>201</code> Created, <code>202</code> Accepted (async), <code>204</code> No Content.</li>
          <li><strong>3xx Redirect/Cache:</strong> <code>301</code> Permanent, <code>304</code> Not Modified, <code>307</code> Temp (keeps method).</li>
          <li><strong>4xx Client Error:</strong> <code>400</code> bad syntax, <code>401</code> unauthenticated, <code>403</code> forbidden, <code>404</code> missing, <code>409</code> conflict, <code>422</code> schema/logic error, <code>429</code> rate limited.</li>
          <li><strong>5xx Server Error:</strong> <code>500</code> bug, <code>502</code> bad upstream, <code>503</code> overloaded, <code>504</code> timeout.</li>
        </ul>`
    },
    {
      id: 4, level: 'Beginner', est: '7 min', labView: 'protocols', labLabel: 'Try GraphQL vs REST',
      title: 'GraphQL Queries, Over-Fetching & N+1',
      body: `
        <p>GraphQL lets clients declare the exact shape of data they need in a single round trip — eliminating REST's classic <strong>over-fetching</strong> (huge unused fields) and <strong>under-fetching</strong> (waterfall requests).</p>
        <pre>query OrderCard($id: ID!) {
  order(id: $id) {
    id
    status
    totalCents
    customer { name }
  }
}</pre>
        <h4>Trade-offs to Watch</h4>
        <ul>
          <li><strong>N+1 Queries:</strong> Naive field resolvers hit the DB once per list item — batch them with DataLoader.</li>
          <li><strong>HTTP Caching:</strong> Everything goes over <code>POST /graphql</code>, so CDN caching requires persisted queries.</li>
          <li><strong>DoS Protection:</strong> Enforce max query depth, complexity budgets, and timeouts.</li>
        </ul>`
    },
    {
      id: 5, level: 'Intermediate', est: '7 min', labView: 'protocols', labLabel: 'Inspect Protobuf Bytes',
      title: 'gRPC, Protobuf & Binary Contracts',
      body: `
        <p>Internal microservices often prefer <strong>gRPC</strong> over JSON REST: strict <code>.proto</code> schemas generate typed clients/servers across languages and serialize compactly over HTTP/2.</p>
        <ul>
          <li><strong>Numeric Field Tags:</strong> Instead of repeating <code>"total_cents"</code> on the wire, Protobuf encodes a 1-byte tag + varint value.</li>
          <li><strong>Never Reuse Field Numbers:</strong> Mark deleted fields <code>reserved</code> so old payloads aren't misread as new fields.</li>
          <li><strong>Four Streaming Modes:</strong> Unary, server-streaming, client-streaming, and bidirectional.</li>
        </ul>`
    },
    {
      id: 6, level: 'Intermediate', est: '6 min', labView: 'protocols', labLabel: 'Compare WS vs SSE',
      title: 'Real-Time APIs: WebSockets vs SSE',
      body: `
        <p>Polling wastes bandwidth and adds latency. Pick push-based transports based on directionality:</p>
        <ul>
          <li><strong>Server-Sent Events (SSE):</strong> One-way server → client over plain HTTP (<code>text/event-stream</code>). Ideal for LLM token streams, notifications, and live status trackers. Built-in browser <code>EventSource</code> reconnects with <code>Last-Event-ID</code>!</li>
          <li><strong>WebSocket (RFC 6455):</strong> Full-duplex framed TCP socket after an HTTP <code>101</code> upgrade. Ideal for chat, multiplayer games, and collaborative editors. Requires heartbeats and sticky/pub-sub routing.</li>
        </ul>`
    },
    {
      id: 7, level: 'Intermediate', est: '8 min', labView: 'schema', labLabel: 'Open Schema Validator',
      title: 'OpenAPI 3.1 & JSON Schema Design',
      body: `
        <p>OpenAPI 3.1 aligns natively with <strong>JSON Schema Draft 2020-12</strong> — one machine-readable contract powers docs, SDK codegen, mock servers, and runtime request validation.</p>
        <ul>
          <li>Set <code>additionalProperties: false</code> on strict write endpoints to catch client typos immediately.</li>
          <li>Distinguish <code>integer</code> vs <code>number</code>, enforce <code>minLength</code>, <code>pattern</code>, and closed <code>enum</code> values.</li>
          <li>Return field-level JSONPath errors (<code>$.user.email</code>) so callers fix bugs in seconds.</li>
        </ul>`
    },
    {
      id: 8, level: 'Intermediate', est: '7 min', labView: 'pagination', labLabel: 'Trigger Offset Drift',
      title: 'Offset Pagination & Why It Breaks at Scale',
      body: `
        <p><code>LIMIT 25 OFFSET 100000</code> looks simple, yet causes two severe production issues:</p>
        <ul>
          <li><strong>Drift Bugs:</strong> If a new row is inserted at the top while a user reads page 1, requesting page 2 shifts everything down and returns a <strong>duplicate row</strong>. Deletes cause <strong>skipped rows</strong>.</li>
          <li><strong>O(offset + limit) Cost:</strong> The database still scans and discards the first 100,000 rows before returning 25.</li>
        </ul>
        <p>Try inserting a row mid-browse in the Pagination Lab to watch duplicates appear live.</p>`
    },
    {
      id: 9, level: 'Intermediate', est: '7 min', labView: 'pagination', labLabel: 'Test Cursor Stability',
      title: 'Cursor / Keyset Pagination Mastery',
      body: `
        <p>Cursor (keyset) pagination replaces fragile page numbers with an opaque token encoding the last seen sort key.</p>
        <pre>SELECT id, customer, amount_cents
FROM orders
WHERE id &lt; :last_id
ORDER BY id DESC
LIMIT 25;</pre>
        <ul>
          <li><strong>Insert-Stable:</strong> New rows added at the top never shift items below your cursor.</li>
          <li><strong>O(log N + limit):</strong> Jumps directly via B+ Tree index seek — page 10,000 is as fast as page 1.</li>
          <li><strong>Tie-Breaking:</strong> If sorting by <code>created_at</code> (non-unique), use a composite tuple <code>(created_at, id) &lt; (:ts, :id)</code>.</li>
        </ul>`
    },
    {
      id: 10, level: 'Advanced', est: '8 min', labView: 'idempotency', labLabel: 'Simulate Double Charge',
      title: 'Idempotency Keys & Exactly-Once Effects',
      body: `
        <p>Networks fail <em>after</em> the server commits a write — leaving the client unsure if payment succeeded. Retrying a blind <code>POST /payments</code> risks charging the customer twice.</p>
        <ul>
          <li>Client generates a unique <code>Idempotency-Key</code> (e.g., UUIDv4) per logical action and reuses it across retries.</li>
          <li>Server hashes the canonical request body (SHA-256) and stores <code>(key, hash, status, response)</code>.</li>
          <li>Same key + same body replays the cached response with <code>Idempotency-Replayed: true</code>.</li>
          <li>Same key + <strong>different</strong> body returns <code>422</code> / <code>409</code> so bugs never silently replay the wrong charge.</li>
        </ul>`
    },
    {
      id: 11, level: 'Advanced', est: '8 min', labView: 'webhooks', labLabel: 'Sign & Verify Webhook',
      title: 'Webhook Architecture & HMAC-SHA256 Security',
      body: `
        <p>Webhooks flip the direction of APIs: instead of polling, providers push signed events to your HTTPS endpoint.</p>
        <pre>X-Signature: t=1723630938,v1=hmac_sha256(secret, t + "." + raw_body)</pre>
        <h4>Four Rules of Bulletproof Receivers</h4>
        <ol>
          <li>Compute HMAC over the <strong>raw unparsed body bytes</strong> (whitespace changes break signatures).</li>
          <li>Compare digests with a <strong>constant-time</strong> comparison to prevent timing attacks.</li>
          <li>Reject timestamps older than a tolerance window (e.g., <code>±300s</code>) to defeat replay attacks.</li>
          <li>Deduplicate by event <code>id</code> and return <code>2xx</code> quickly before doing heavy async work.</li>
        </ol>`
    },
    {
      id: 12, level: 'Advanced', est: '7 min', labView: 'webhooks', labLabel: 'Run Retry Timeline',
      title: 'Webhook Retries, Backoff & Dead Letter Queues',
      body: `
        <p>Receivers go down for deploys, traffic spikes, and timeouts. Providers protect both sides with bounded exponential backoff retries:</p>
        <pre>0s → 5s → 30s → 2m → 10m → Dead Letter Queue (DLQ)</pre>
        <ul>
          <li><strong>Short Timeouts:</strong> Wait ~3–5s per attempt so slow receivers don't exhaust sender worker pools.</li>
          <li><strong>Terminal Failures:</strong> Stop retrying immediately on <code>410 Gone</code> (endpoint retired).</li>
          <li><strong>DLQ & Replay:</strong> After exhausting retries, preserve failed events for alerting and manual replay once the receiver recovers.</li>
        </ul>`
    },
    {
      id: 13, level: 'Advanced', est: '7 min', labView: 'status', labLabel: 'Build Problem JSON',
      title: 'RFC 9457 Problem Details Error Design',
      body: `
        <p>Every team inventing its own error JSON (<code>{ err }</code> vs <code>{ message }</code> vs <code>{ errors }</code>) slows down every caller. <strong>RFC 9457</strong> standardizes HTTP API errors with <code>application/problem+json</code>.</p>
        <pre>{
  "type": "urn:problem:insufficient-funds",
  "title": "Insufficient funds",
  "status": 422,
  "detail": "Account balance $12.00 is below charge $49.00.",
  "instance": "/payments/pay_91a",
  "balance_cents": 1200
}</pre>
        <p>Keep <code>type</code> and <code>title</code> stable per error category; add machine-readable domain fields as extension members.</p>`
    },
    {
      id: 14, level: 'Advanced', est: '7 min', labView: 'ratelimit', labLabel: 'Trigger 429 Burst',
      title: 'Rate-Limiting Algorithms Compared',
      body: `
        <p>Rate limiters protect APIs from noisy neighbors, abuse, and cascading overload. Each algorithm trades memory for burst smoothness:</p>
        <ul>
          <li><strong>Fixed Window:</strong> 1 counter per interval. Tiny RAM, but allows a <strong>2× boundary burst</strong> (full quota at 00:59 and 01:00).</li>
          <li><strong>Token Bucket:</strong> Refills continuously at steady rate; allows controlled bursts up to bucket capacity. Industry default for APIs.</li>
          <li><strong>Sliding Window Log:</strong> Stores request timestamps for exact rolling quota enforcement at higher memory cost.</li>
        </ul>`
    },
    {
      id: 15, level: 'Advanced', est: '6 min', labView: 'ratelimit', labLabel: 'Inspect Headers',
      title: 'RateLimit Headers, Retry-After & Jitter',
      body: `
        <p>A polite <code>429 Too Many Requests</code> tells well-behaved clients exactly when to come back:</p>
        <pre>RateLimit-Policy: 100;w=60
RateLimit-Limit: 100
RateLimit-Remaining: 0
RateLimit-Reset: 14
Retry-After: 14</pre>
        <p>When thousands of clients wake up simultaneously after an outage, naive exponential backoff creates a <strong>thundering herd</strong>. Add <strong>Full Jitter</strong> (<code>random(0, min(cap, base * 2^attempt))</code>) to spread retries smoothly.</p>`
    },
    {
      id: 16, level: 'Expert', est: '8 min', labView: 'versioning', labLabel: 'Run Contract Diff',
      title: 'Contract Evolution & Breaking Changes',
      body: `
        <p>APIs are long-lived promises. Automate OpenAPI/schema diffs in CI so accidental breaks never reach production.</p>
        <ul>
          <li><strong>Breaking:</strong> Removing endpoints/fields, changing a type (<code>integer → string</code>), narrowing request enums, tightening min/max, or adding a <em>required</em> request field.</li>
          <li><strong>Safe (Additive):</strong> Adding optional fields, adding new endpoints, relaxing request constraints, or widening request enums.</li>
          <li><strong>Expand-Contract Pattern:</strong> Add new field → dual-write → migrate clients → deprecate old field → remove in next major version.</li>
        </ul>`
    },
    {
      id: 17, level: 'Expert', est: '7 min', labView: 'versioning', labLabel: 'Compare Strategies',
      title: 'API Versioning Strategies & Deprecation',
      body: `
        <p>Compare the 4 common versioning styles across DX, CDN caching, and governance:</p>
        <ul>
          <li><strong>URL Path (<code>/v2/orders</code>):</strong> Most discoverable, natural CDN cache key, effortless to log and route.</li>
          <li><strong>Header / Date (<code>API-Version: 2026-08-01</code>):</strong> Stripe-style pinned snapshots — requires <code>Vary: API-Version</code> on caches!</li>
          <li><strong>Media Type (<code>Accept: application/vnd.acme.v2+json</code>):</strong> RFC content negotiation purism — steeper DX.</li>
          <li><strong>Query Param (<code>?version=2</code>):</strong> Easy retrofits, weaker governance.</li>
        </ul>
        <p>Always publish <code>Deprecation</code> and <code>Sunset</code> (RFC 8594) headers months ahead of removal.</p>`
    },
    {
      id: 18, level: 'Expert', est: '8 min', labView: 'idempotency', labLabel: 'Review Safe Retries',
      title: 'Production API Reliability Checklist',
      body: `
        <p>Great backend APIs combine every building block in this studio into predictable, operable systems:</p>
        <ul>
          <li><strong>Strict Timeouts & Deadlines:</strong> Set client, gateway, and DB timeouts; propagate deadlines downstream.</li>
          <li><strong>Optimistic Concurrency:</strong> Use <code>ETag</code> + <code>If-Match</code> (<code>412 Precondition Failed</code>) to prevent lost updates.</li>
          <li><strong>Traceability:</strong> Propagate W3C <code>traceparent</code> / <code>X-Request-Id</code> and include <code>instance</code> in RFC 9457 errors.</li>
          <li><strong>Defense in Depth:</strong> Schema validation at the edge, idempotency on mutations, signed webhooks, rate limits with jitter, and automated breaking-change CI gates.</li>
        </ul>`
    }
  ];
})(window);
