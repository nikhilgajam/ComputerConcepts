/* ============================================================================
   API & Backend Studio — Core Pure-JS Engines (window.APIEngines)
   Zero-dependency, offline-safe, spec-accurate implementations:
     - FIPS 180-4 SHA-256 & RFC 2104 HMAC-SHA256
     - Lab 1: Protocol Comparator (REST / GraphQL / gRPC / WebSocket / SSE)
     - Lab 2: JSON Schema / OpenAPI 3.1 Subset Validator
     - Lab 3: Pagination Engine (Offset vs Cursor/Keyset + Drift Detector)
     - Lab 4: Idempotency Key & Safe Retries Engine
     - Lab 5: Webhook Signer/Verifier & Exponential Backoff Scheduler
     - Lab 6: HTTP Status Catalog & RFC 9457 Problem Details Builder/Validator
     - Lab 7: Rate-Limiter (Token Bucket / Fixed / Sliding Window) & Headers
     - Lab 8: OpenAPI / JSON Schema Breaking-Change Diff Engine
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     0. PURE-JS UTF-8, BASE64URL, CANONICAL JSON, SHA-256 & HMAC-SHA256
     -------------------------------------------------------------------------- */
  function utf8Bytes(str) {
    const s = String(str ?? '');
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(s));
    const out = [];
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        const c2 = s.charCodeAt(++i);
        const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function byteLength(str) {
    return utf8Bytes(str).length;
  }

  function bytesToHex(bytes) {
    return bytes.map((b) => (b & 0xff).toString(16).padStart(2, '0')).join('');
  }

  function toBase64Url(str) {
    const bytes = utf8Bytes(str);
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const a = bytes[i];
      const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
      const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
      const n = (a << 16) | (b << 8) | c;
      out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63];
      if (i + 1 < bytes.length) out += chars[(n >> 6) & 63];
      if (i + 2 < bytes.length) out += chars[n & 63];
    }
    return out;
  }

  function fromBase64Url(b64) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const clean = String(b64 || '').replace(/=+$/, '');
    const bytes = [];
    for (let i = 0; i < clean.length; i += 4) {
      const c0 = chars.indexOf(clean[i]);
      const c1 = chars.indexOf(clean[i + 1]);
      const c2 = i + 2 < clean.length ? chars.indexOf(clean[i + 2]) : -1;
      const c3 = i + 3 < clean.length ? chars.indexOf(clean[i + 3]) : -1;
      if (c0 < 0 || c1 < 0) return null;
      bytes.push(((c0 << 2) | (c1 >> 4)) & 0xff);
      if (c2 >= 0) bytes.push((((c1 & 15) << 4) | (c2 >> 2)) & 0xff);
      if (c3 >= 0) bytes.push((((c2 & 3) << 6) | c3) & 0xff);
    }
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(new Uint8Array(bytes));
    return String.fromCharCode(...bytes);
  }

  function canonicalJson(val) {
    if (val === null || typeof val !== 'object') return JSON.stringify(val);
    if (Array.isArray(val)) return '[' + val.map(canonicalJson).join(',') + ']';
    const keys = Object.keys(val).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalJson(val[k])).join(',') + '}';
  }

  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function rotr(n, x) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Bytes(input) {
    const msg = Array.isArray(input) ? input.slice() : utf8Bytes(input);
    const bitLen = msg.length * 8;
    msg.push(0x80);
    while ((msg.length % 64) !== 56) msg.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    msg.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
    msg.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Array(64);

    for (let i = 0; i < msg.length; i += 64) {
      for (let j = 0; j < 16; j++) {
        w[j] = ((msg[i + j * 4] << 24) | (msg[i + j * 4 + 1] << 16) | (msg[i + j * 4 + 2] << 8) | msg[i + j * 4 + 3]) >>> 0;
      }
      for (let j = 16; j < 64; j++) {
        const s0 = (rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3)) >>> 0;
        const s1 = (rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10)) >>> 0;
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let j = 0; j < 64; j++) {
        const S1 = (rotr(6, e) ^ rotr(11, e) ^ rotr(25, e)) >>> 0;
        const ch = ((e & f) ^ ((~e) & g)) >>> 0;
        const temp1 = (h + S1 + ch + SHA256_K[j] + w[j]) >>> 0;
        const S0 = (rotr(2, a) ^ rotr(13, a) ^ rotr(22, a)) >>> 0;
        const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = [];
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((hv) => {
      out.push((hv >>> 24) & 0xff, (hv >>> 16) & 0xff, (hv >>> 8) & 0xff, hv & 0xff);
    });
    return out;
  }

  function sha256Hex(str) {
    return bytesToHex(sha256Bytes(str));
  }

  function hmacSha256Hex(secret, message) {
    const blockSize = 64;
    let key = utf8Bytes(secret);
    if (key.length > blockSize) key = sha256Bytes(key);
    while (key.length < blockSize) key.push(0);
    const ipad = key.map((b) => b ^ 0x36);
    const opad = key.map((b) => b ^ 0x5c);
    const inner = sha256Bytes(ipad.concat(utf8Bytes(message)));
    return bytesToHex(sha256Bytes(opad.concat(inner)));
  }

  function timingSafeEqualStr(a, b) {
    const sa = String(a ?? '');
    const sb = String(b ?? '');
    const len = Math.max(sa.length, sb.length);
    let diff = sa.length ^ sb.length;
    for (let i = 0; i < len; i++) {
      diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
    }
    return diff === 0;
  }

  /* --------------------------------------------------------------------------
     LAB 1: PROTOCOL COMPARATOR (REST / GraphQL / gRPC / WebSocket / SSE)
     -------------------------------------------------------------------------- */
  const ORDER_DATA = {
    order: {
      id: 'ord_94812',
      status: 'shipped',
      currency: 'USD',
      subtotal_cents: 18400,
      tax_cents: 1472,
      total_cents: 19872,
      created_at: '2026-08-14T10:22:18Z',
      updated_at: '2026-08-14T14:05:41Z',
      warehouse: 'us-east-iad-2',
      carrier: 'UPS-GROUND',
      tracking_number: '1Z999AA10123456784',
      customer_id: 'cus_4410',
      internal_flags: ['fraud_check_pass', 'vip_tier'],
      notes: 'Leave at side porch'
    },
    customer: {
      id: 'cus_4410',
      name: 'Maya Lin',
      email: 'maya.lin@example.test',
      tier: 'pro',
      locale: 'en-US',
      phone: '+1-415-555-0192',
      lifetime_orders: 27,
      created_at: '2023-02-09T08:11:00Z',
      marketing_opt_in: false,
      billing_address: { city: 'Seattle', region: 'WA', postal: '98101', country: 'US' }
    },
    items: [
      { id: 'itm_1', sku: 'MECH-KB-75', name: 'Tactile 75% Keyboard', qty: 1, unit_price_cents: 13900, weight_g: 890, category: 'peripherals' },
      { id: 'itm_2', sku: 'USB4-CBL-2M', name: 'Braided USB4 Cable 2m', qty: 2, unit_price_cents: 2250, weight_g: 110, category: 'cables' }
    ]
  };

  function varintSize(n) {
    let v = Math.abs(Math.floor(n));
    let size = 1;
    while (v >= 0x80) { v = Math.floor(v / 128); size++; }
    return size;
  }

  function protoStringSize(fieldNum, str) {
    const len = byteLength(str);
    return varintSize((fieldNum << 3) | 2) + varintSize(len) + len;
  }

  function protoIntSize(fieldNum, val) {
    return varintSize((fieldNum << 3) | 0) + varintSize(val);
  }

  function compareProtocols(scenarioKey) {
    const scenario = scenarioKey || 'full'; // 'full' | 'summary' | 'stream'
    const d = ORDER_DATA;

    // Build payloads per protocol & scenario
    const restFullOrder = JSON.stringify(d.order);
    const restFullCustomer = JSON.stringify(d.customer);
    const restFullItems = JSON.stringify(d.items);

    const restReqFull =
      `GET /v1/orders/ord_94812 HTTP/1.1\n` +
      `Host: api.store.test\nAccept: application/json\n\n` +
      `GET /v1/customers/cus_4410 HTTP/1.1\n` +
      `Host: api.store.test\nAccept: application/json\n\n` +
      `GET /v1/orders/ord_94812/items HTTP/1.1\n` +
      `Host: api.store.test\nAccept: application/json`;

    const restRespFull = JSON.stringify(
      scenario === 'stream'
        ? { id: d.order.id, status: 'out_for_delivery', updated_at: '2026-08-14T15:10:02Z' }
        : { order: d.order, customer: d.customer, items: d.items },
      null, 2
    );

    const restWireBytes = scenario === 'stream'
      ? byteLength(JSON.stringify({ id: d.order.id, status: 'out_for_delivery', updated_at: '2026-08-14T15:10:02Z' })) * 4
      : byteLength(restFullOrder) + byteLength(restFullCustomer) + byteLength(restFullItems);

    const restRoundTrips = scenario === 'stream' ? 4 : 2; // GET order -> parallel GET customer + items (or 4 polls)
    const restUsefulFields = scenario === 'summary' ? 4 : (scenario === 'stream' ? 2 : 24);
    const restSentFields = scenario === 'stream' ? 12 : 34;

    // GraphQL
    const gqlQuery = scenario === 'summary'
      ? `query OrderCard($id: ID!) {\n  order(id: $id) {\n    id\n    status\n    totalCents\n    customer { name }\n  }\n}`
      : scenario === 'stream'
        ? `subscription OrderStatus($id: ID!) {\n  orderStatusUpdated(id: $id) {\n    status\n    updatedAt\n  }\n}`
        : `query OrderDetail($id: ID!) {\n  order(id: $id) {\n    id status totalCents trackingNumber\n    customer { id name email tier }\n    items { sku name qty unitPriceCents }\n  }\n}`;

    const gqlBody = scenario === 'summary'
      ? { data: { order: { id: d.order.id, status: d.order.status, totalCents: d.order.total_cents, customer: { name: d.customer.name } } } }
      : scenario === 'stream'
        ? { data: { orderStatusUpdated: { status: 'out_for_delivery', updatedAt: '2026-08-14T15:10:02Z' } } }
        : {
            data: {
              order: {
                id: d.order.id, status: d.order.status, totalCents: d.order.total_cents, trackingNumber: d.order.tracking_number,
                customer: { id: d.customer.id, name: d.customer.name, email: d.customer.email, tier: d.customer.tier },
                items: d.items.map((it) => ({ sku: it.sku, name: it.name, qty: it.qty, unitPriceCents: it.unit_price_cents }))
              }
            }
          };
    const gqlRespJson = JSON.stringify(gqlBody, null, 2);
    const gqlWireBytes = scenario === 'stream'
      ? byteLength(JSON.stringify(gqlBody)) * 4
      : byteLength(JSON.stringify(gqlBody));

    // gRPC (Protobuf binary wire-size calculation)
    const protoOrderBytes =
      protoStringSize(1, d.order.id) +
      protoStringSize(2, d.order.status) +
      protoIntSize(3, d.order.total_cents) +
      protoStringSize(4, d.order.tracking_number);
    const protoCustBytes =
      protoStringSize(1, d.customer.id) +
      protoStringSize(2, d.customer.name) +
      protoStringSize(3, d.customer.email) +
      protoStringSize(4, d.customer.tier);
    const protoItemsBytes = d.items.reduce((acc, it) => (
      acc + 2 + protoStringSize(1, it.sku) + protoStringSize(2, it.name) + protoIntSize(3, it.qty) + protoIntSize(4, it.unit_price_cents)
    ), 0);
    const protoSummaryBytes =
      protoStringSize(1, d.order.id) +
      protoStringSize(2, d.order.status) +
      protoIntSize(3, d.order.total_cents) +
      2 + protoStringSize(1, d.customer.name);
    const protoStreamEvent = 5 + protoStringSize(1, 'out_for_delivery') + protoStringSize(2, '2026-08-14T15:10:02Z');

    const grpcFrameBytes = scenario === 'summary'
      ? 5 + protoSummaryBytes
      : scenario === 'stream'
        ? protoStreamEvent * 4
        : 5 + protoOrderBytes + 2 + protoCustBytes + protoItemsBytes;

    const grpcHexPreview = scenario === 'summary'
      ? '00 00 00 00 22  0a 09 6f 72 64 5f 39 34 38 31 32  12 07 73 68 69 70 70 65 64  18 a0 9b 01  22 0a 0a 08 4d 61 79 61 20 4c 69 6e'
      : scenario === 'stream'
        ? '[frame 1..4] 00 00 00 00 2a  0a 10 6f 75 74 5f 66 6f 72 5f 64 65 6c 69 76 65 72 79  12 14 32 30 32 36 2d 30 38 2d ...'
        : '00 00 00 00 b4  0a 09 6f 72 64 5f 39 34 38 31 32  12 07 73 68 69 70 70 65 64  18 a0 9b 01  22 12 31 5a 39 39 39 41 ...';

    const grpcProtoDef =
      `service OrderService {\n` +
      (scenario === 'stream'
        ? `  rpc WatchOrder (OrderReq) returns (stream StatusEvent);\n}`
        : `  rpc GetOrder (OrderReq) returns (OrderReply);\n}`) +
      `\n\nmessage OrderReply {\n  string id = 1;            // tag 0x0a\n  string status = 2;        // tag 0x12\n  int64 total_cents = 3;    // tag 0x18 (varint)\n  Customer customer = 4;    // length-delimited\n  repeated Item items = 5;\n}`;

    // WebSocket (persistent full-duplex frame: 2-byte server frame header + JSON text)
    const wsPayload = scenario === 'summary'
      ? { t: 'order', id: d.order.id, status: d.order.status, total: d.order.total_cents, name: d.customer.name }
      : scenario === 'stream'
        ? { t: 'status', id: d.order.id, status: 'out_for_delivery', ts: '15:10:02Z' }
        : { t: 'order_detail', id: d.order.id, status: d.order.status, total_cents: d.order.total_cents, customer: { name: d.customer.name, email: d.customer.email }, items: d.items.map((i) => ({ sku: i.sku, qty: i.qty, unit_price_cents: i.unit_price_cents })) };
    const wsMsgStr = JSON.stringify(wsPayload);
    const wsWireBytes = scenario === 'stream' ? (2 + byteLength(wsMsgStr)) * 4 : (2 + byteLength(wsMsgStr));

    // SSE (Server-Sent Events over HTTP/1.1 or HTTP/2 text/event-stream)
    const sseEvents = scenario === 'stream'
      ? [
          `id: 101\nevent: status\ndata: {"id":"ord_94812","status":"packed"}\n\n`,
          `id: 102\nevent: status\ndata: {"id":"ord_94812","status":"in_transit"}\n\n`,
          `id: 103\nevent: status\ndata: {"id":"ord_94812","status":"out_for_delivery"}\n\n`,
          `id: 104\nevent: status\ndata: {"id":"ord_94812","status":"delivered"}\n\n`
        ].join('')
      : `id: 101\nevent: order_snapshot\ndata: ${JSON.stringify(scenario === 'summary' ? { id: d.order.id, status: d.order.status, total_cents: d.order.total_cents, customer: d.customer.name } : { order: { id: d.order.id, status: d.order.status, total_cents: d.order.total_cents }, customer: d.customer.name, items: d.items.map((i) => i.sku) })}\n\n`;
    const sseWireBytes = byteLength(sseEvents);

    const results = [
      {
        id: 'rest', name: 'REST (HTTP/1.1 JSON)', transport: 'HTTP/1.1 or HTTP/2',
        direction: 'Client → Server (req/resp)',
        payloadBytes: restWireBytes,
        headerBytes: scenario === 'stream' ? 680 : 540,
        roundTrips: restRoundTrips,
        fetchProfile: scenario === 'summary' ? 'Severe Over-fetch + Under-fetch' : (scenario === 'stream' ? 'Polling Waste (3 empty/repeat polls)' : 'Under-fetching (3 endpoints)'),
        fetchSeverity: scenario === 'full' ? 'warn' : 'err',
        caching: 'Native HTTP (ETag, Cache-Control, CDN)',
        browserNative: 'Yes (fetch)',
        request: restReqFull,
        headers: 'HTTP/1.1 200 OK\nContent-Type: application/json\nCache-Control: private, max-age=30\nETag: "w/ord-94812-v3"',
        response: restRespFull,
        usefulRatio: Math.round((restUsefulFields / restSentFields) * 100),
        notes: 'Best for public CRUD APIs, CDN caching, and universal tooling. Suffers from over-fetching fixed schemas and multi-round-trip joins.'
      },
      {
        id: 'graphql', name: 'GraphQL (JSON over POST)', transport: 'HTTP POST (or WS for subs)',
        direction: scenario === 'stream' ? 'Server → Client (Subscription)' : 'Client → Server (exact query)',
        payloadBytes: gqlWireBytes,
        headerBytes: scenario === 'stream' ? 120 : 210,
        roundTrips: 1,
        fetchProfile: 'Exact Selection (0 over/under-fetch)',
        fetchSeverity: 'ok',
        caching: 'Harder (POST body; needs persisted queries)',
        browserNative: 'Yes (POST JSON)',
        request: `POST /graphql HTTP/2\nContent-Type: application/json\n\n` + gqlQuery,
        headers: 'HTTP/2 200 OK\nContent-Type: application/json\nX-Query-Complexity: 14 / 1000',
        response: gqlRespJson,
        usefulRatio: 100,
        notes: 'Ideal for diverse mobile/web clients needing tailored nested graphs in 1 round trip. Beware N+1 resolvers (use DataLoader) and query depth limits.'
      },
      {
        id: 'grpc', name: 'gRPC (Protobuf over HTTP/2)', transport: 'HTTP/2 binary frames (HPACK)',
        direction: scenario === 'stream' ? 'Server-Streaming RPC' : 'Unary RPC (supports bi-di)',
        payloadBytes: grpcFrameBytes,
        headerBytes: scenario === 'stream' ? 28 : 42,
        roundTrips: 1,
        fetchProfile: 'Compact Binary Schema (field tags)',
        fetchSeverity: 'ok',
        caching: 'No HTTP CDN cache (app-level)',
        browserNative: 'No (needs gRPC-Web / Envoy)',
        request: grpcProtoDef,
        headers: ':status: 200\ncontent-type: application/grpc\ngrpc-encoding: identity\ngrpc-status: 0 (OK)',
        response: `5-byte gRPC Length-Prefixed Frame + Protobuf Wire Bytes:\n\n${grpcHexPreview}\n\nDecoded ≈ ${grpcFrameBytes} bytes total (${Math.round((1 - grpcFrameBytes / Math.max(restWireBytes, 1)) * 100)}% smaller than REST JSON)`,
        usefulRatio: 96,
        notes: 'Gold standard for internal microservice-to-microservice RPC: strict .proto contracts, codegen, HTTP/2 multiplexing, and tiny binary payloads.'
      },
      {
        id: 'ws', name: 'WebSocket (RFC 6455)', transport: 'Single upgraded TCP socket',
        direction: 'Full-duplex bi-directional',
        payloadBytes: wsWireBytes,
        headerBytes: 185, // initial 101 upgrade handshake only; 2B per frame after
        roundTrips: 1,
        fetchProfile: scenario === 'stream' ? 'Push-native (2-byte frame header!)' : 'Overkill for one-shot CRUD',
        fetchSeverity: scenario === 'stream' ? 'ok' : 'warn',
        caching: 'None (stateful socket)',
        browserNative: 'Yes (new WebSocket)',
        request: `GET /ws/orders HTTP/1.1\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nSec-WebSocket-Version: 13`,
        headers: 'HTTP/1.1 101 Switching Protocols\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=',
        response: (scenario === 'stream' ? '4 server→client frames (2B header each, no HTTP headers):\n' : '1 server frame:\n') + wsMsgStr,
        usefulRatio: 95,
        notes: 'Use when BOTH client and server stream rapidly (chat, multiplayer games, collaborative cursors, trading books). Requires sticky routing & heartbeats.'
      },
      {
        id: 'sse', name: 'SSE (text/event-stream)', transport: 'HTTP/1.1 or HTTP/2 chunked',
        direction: 'One-way Server → Client push',
        payloadBytes: sseWireBytes,
        headerBytes: 160,
        roundTrips: 1,
        fetchProfile: scenario === 'stream' ? 'Built-in reconnect + Last-Event-ID' : 'Awkward for single fetch',
        fetchSeverity: scenario === 'stream' ? 'ok' : 'warn',
        caching: 'no-store (live stream)',
        browserNative: 'Yes (EventSource API)',
        request: `GET /v1/orders/ord_94812/events HTTP/2\nAccept: text/event-stream\nLast-Event-ID: 100`,
        headers: 'HTTP/2 200 OK\nContent-Type: text/event-stream; charset=utf-8\nCache-Control: no-cache, no-transform\nConnection: keep-alive',
        response: sseEvents.trim(),
        usefulRatio: 90,
        notes: 'Simpler than WebSocket for one-way server push: LLM token streaming, live order tracking, dashboards, notifications. Auto-reconnects with Last-Event-ID.'
      }
    ];

    return { scenario, results };
  }

  /* --------------------------------------------------------------------------
     LAB 2: OPENAPI / JSON SCHEMA VALIDATOR
     -------------------------------------------------------------------------- */
  const SCHEMA_PRESETS = {
    createUser: {
      name: 'Create User (Valid)',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['user', 'role'],
        properties: {
          user: {
            type: 'object',
            additionalProperties: false,
            required: ['email', 'name', 'age'],
            properties: {
              email: { type: 'string', minLength: 5, maxLength: 120, pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' },
              name: { type: 'string', minLength: 2, maxLength: 60 },
              age: { type: 'integer', minimum: 18, maximum: 130 },
              tags: { type: 'array', minItems: 0, maxItems: 5, items: { type: 'string', minLength: 1 } }
            }
          },
          role: { type: 'string', enum: ['member', 'editor', 'admin'] }
        }
      },
      payload: {
        user: { email: 'maya.lin@example.test', name: 'Maya Lin', age: 29, tags: ['backend', 'api'] },
        role: 'editor'
      }
    },
    paymentIntent: {
      name: 'Payment Intent (Valid)',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['amount', 'currency', 'customer_id'],
        properties: {
          amount: { type: 'integer', minimum: 50, maximum: 99999999 },
          currency: { type: 'string', enum: ['USD', 'EUR', 'GBP', 'JPY'] },
          customer_id: { type: 'string', pattern: '^cus_[a-zA-Z0-9]{4,}$' },
          capture_method: { type: 'string', enum: ['automatic', 'manual'] },
          metadata: { type: 'object', additionalProperties: { type: 'string', maxLength: 64 } }
        }
      },
      payload: {
        amount: 4900,
        currency: 'USD',
        customer_id: 'cus_4410ab',
        capture_method: 'automatic',
        metadata: { order_id: 'ord_94812' }
      }
    },
    invalidPayload: {
      name: 'Invalid Payload (Multiple Errors)',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['user', 'role'],
        properties: {
          user: {
            type: 'object',
            additionalProperties: false,
            required: ['email', 'name', 'age'],
            properties: {
              email: { type: 'string', minLength: 5, pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' },
              name: { type: 'string', minLength: 2, maxLength: 60 },
              age: { type: 'integer', minimum: 18, maximum: 130 },
              tags: { type: 'array', items: { type: 'string', minLength: 2 } }
            }
          },
          role: { type: 'string', enum: ['member', 'editor', 'admin'] }
        }
      },
      payload: {
        user: { email: 'not-an-email', name: 'M', age: 15, tags: ['ok', 'x'], extraFlag: true },
        role: 'superboss'
      }
    },
    typeMismatch: {
      name: 'Type Mismatch (Subtle JSON Bugs)',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['amount', 'currency', 'items', 'live_mode'],
        properties: {
          amount: { type: 'integer', minimum: 100 },
          currency: { type: 'string', enum: ['USD', 'EUR'] },
          live_mode: { type: 'boolean' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              required: ['sku', 'qty'],
              properties: {
                sku: { type: 'string', pattern: '^[A-Z0-9-]+$' },
                qty: { type: 'integer', minimum: 1, maximum: 99 }
              }
            }
          }
        }
      },
      payload: {
        amount: '4900',
        currency: 'CAD',
        live_mode: 'true',
        items: [
          { sku: 'KB-75', qty: 1.5 },
          { sku: 'bad sku' }
        ]
      }
    }
  };

  function jsonType(val) {
    if (val === null) return 'null';
    if (Array.isArray(val)) return 'array';
    if (typeof val === 'number') return Number.isInteger(val) ? 'integer' : 'number';
    return typeof val;
  }

  function matchesType(val, expected) {
    const actual = jsonType(val);
    if (expected === 'number') return actual === 'number' || actual === 'integer';
    return actual === expected;
  }

  function validateJsonSchema(schema, data, rootPath) {
    const errors = [];
    let checks = 0;

    function visit(sch, val, path) {
      if (!sch || typeof sch !== 'object') return;

      // const
      if (Object.prototype.hasOwnProperty.call(sch, 'const')) {
        checks++;
        if (canonicalJson(val) !== canonicalJson(sch.const)) {
          errors.push({ path, keyword: 'const', message: `Expected constant ${JSON.stringify(sch.const)}, got ${JSON.stringify(val)}` });
        }
      }

      // enum
      if (Array.isArray(sch.enum)) {
        checks++;
        const ok = sch.enum.some((opt) => canonicalJson(opt) === canonicalJson(val));
        if (!ok) {
          errors.push({ path, keyword: 'enum', message: `Value ${JSON.stringify(val)} is not in enum [${sch.enum.map((x) => JSON.stringify(x)).join(', ')}]` });
        }
      }

      // type (single or array union)
      if (sch.type) {
        checks++;
        const allowed = Array.isArray(sch.type) ? sch.type : [sch.type];
        if (!allowed.some((t) => matchesType(val, t))) {
          errors.push({ path, keyword: 'type', message: `Expected type ${allowed.join(' | ')}, got ${jsonType(val)} (${JSON.stringify(val)})` });
          return; // skip type-specific checks on mismatch
        }
      }

      const actualType = jsonType(val);

      if (actualType === 'string') {
        if (typeof sch.minLength === 'number') {
          checks++;
          if (val.length < sch.minLength) errors.push({ path, keyword: 'minLength', message: `String length ${val.length} < minLength ${sch.minLength}` });
        }
        if (typeof sch.maxLength === 'number') {
          checks++;
          if (val.length > sch.maxLength) errors.push({ path, keyword: 'maxLength', message: `String length ${val.length} > maxLength ${sch.maxLength}` });
        }
        if (typeof sch.pattern === 'string') {
          checks++;
          try {
            const re = new RegExp(sch.pattern);
            if (!re.test(val)) errors.push({ path, keyword: 'pattern', message: `String ${JSON.stringify(val)} does not match /${sch.pattern}/` });
          } catch (e) {
            errors.push({ path, keyword: 'pattern', message: `Invalid schema regex /${sch.pattern}/: ${e.message}` });
          }
        }
      }

      if (actualType === 'integer' || actualType === 'number') {
        if (typeof sch.minimum === 'number') {
          checks++;
          if (val < sch.minimum) errors.push({ path, keyword: 'minimum', message: `Value ${val} < minimum ${sch.minimum}` });
        }
        if (typeof sch.maximum === 'number') {
          checks++;
          if (val > sch.maximum) errors.push({ path, keyword: 'maximum', message: `Value ${val} > maximum ${sch.maximum}` });
        }
        if (typeof sch.exclusiveMinimum === 'number') {
          checks++;
          if (val <= sch.exclusiveMinimum) errors.push({ path, keyword: 'exclusiveMinimum', message: `Value ${val} <= exclusiveMinimum ${sch.exclusiveMinimum}` });
        }
        if (typeof sch.exclusiveMaximum === 'number') {
          checks++;
          if (val >= sch.exclusiveMaximum) errors.push({ path, keyword: 'exclusiveMaximum', message: `Value ${val} >= exclusiveMaximum ${sch.exclusiveMaximum}` });
        }
      }

      if (actualType === 'array') {
        if (typeof sch.minItems === 'number') {
          checks++;
          if (val.length < sch.minItems) errors.push({ path, keyword: 'minItems', message: `Array length ${val.length} < minItems ${sch.minItems}` });
        }
        if (typeof sch.maxItems === 'number') {
          checks++;
          if (val.length > sch.maxItems) errors.push({ path, keyword: 'maxItems', message: `Array length ${val.length} > maxItems ${sch.maxItems}` });
        }
        if (sch.items) {
          val.forEach((item, idx) => visit(sch.items, item, `${path}[${idx}]`));
        }
      }

      if (actualType === 'object') {
        const props = sch.properties || {};
        if (Array.isArray(sch.required)) {
          sch.required.forEach((reqKey) => {
            checks++;
            if (!Object.prototype.hasOwnProperty.call(val, reqKey)) {
              const reqPath = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(reqKey) ? `${path}.${reqKey}` : `${path}["${reqKey}"]`;
              errors.push({ path: reqPath, keyword: 'required', message: `Missing required property "${reqKey}"` });
            }
          });
        }
        Object.keys(val).forEach((k) => {
          const childPath = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? `${path}.${k}` : `${path}["${k}"]`;
          if (Object.prototype.hasOwnProperty.call(props, k)) {
            visit(props[k], val[k], childPath);
          } else if (sch.additionalProperties === false) {
            checks++;
            errors.push({ path: childPath, keyword: 'additionalProperties', message: `Additional property "${k}" is not allowed` });
          } else if (sch.additionalProperties && typeof sch.additionalProperties === 'object') {
            visit(sch.additionalProperties, val[k], childPath);
          }
        });
      }
    }

    visit(schema, data, rootPath || '$');
    return { valid: errors.length === 0, errors, checks };
  }

  /* --------------------------------------------------------------------------
     LAB 3: PAGINATION LAB (OFFSET VS CURSOR / KEYSET)
     -------------------------------------------------------------------------- */
  const SEED_CUSTOMERS = [
    'Maya Lin', 'Liam Patel', 'Nora Chen', 'Omar Farooq', 'Elena Novak',
    'Devon Brooks', 'Sora Takahashi', 'Aria Gomez', 'Jude Kim', 'Zoe Martin',
    'Tariq Hassan', 'Clara Weber', 'Kiran Rao', 'Eva Rossi', 'Leo Park',
    'Hannah Cole', 'Yuki Sato', 'Mateo Silva', 'Priya Nair', 'Owen Grant',
    'Ruby Shaw', 'Felix Braun', 'Aisha Diallo', 'Isaac Meyer', 'Chloe Wu'
  ];

  function createPaginationDataset(count) {
    const n = count || 25;
    const rows = [];
    const baseMs = Date.parse('2026-08-14T12:00:00Z');
    for (let i = n; i >= 1; i--) {
      rows.push({
        id: 1000 + i,
        customer: SEED_CUSTOMERS[(n - i) % SEED_CUSTOMERS.length],
        amountCents: 1500 + ((i * 379) % 18000),
        status: i % 5 === 0 ? 'refunded' : (i % 4 === 0 ? 'pending' : 'paid'),
        region: ['us-east', 'us-west', 'eu-west', 'ap-south'][i % 4],
        createdAt: new Date(baseMs - (n - i) * 60000).toISOString()
      });
    }
    return rows; // sorted id DESC (newest first)
  }

  function insertTopRow(rows, label) {
    const maxId = rows.reduce((m, r) => Math.max(m, r.id), 1000);
    const nextId = maxId + 1;
    const topMs = rows.length ? Date.parse(rows[0].createdAt) : Date.parse('2026-08-14T12:00:00Z');
    const newRow = {
      id: nextId,
      customer: label || `⚡ NEW Order (${nextId})`,
      amountCents: 9900,
      status: 'paid',
      region: 'us-east',
      createdAt: new Date(topMs + 45000).toISOString(),
      isNew: true
    };
    rows.unshift(newRow);
    return newRow;
  }

  function encodeCursor(row) {
    return toBase64Url(JSON.stringify({ id: row.id, ts: row.createdAt }));
  }

  function decodeCursor(token) {
    if (!token) return null;
    try {
      const parsed = JSON.parse(fromBase64Url(token));
      return parsed && typeof parsed.id === 'number' ? parsed : null;
    } catch { return null; }
  }

  function getOffsetPage(rows, page, limit) {
    const p = Math.max(1, page || 1);
    const l = Math.max(1, limit || 5);
    const offset = (p - 1) * l;
    const items = rows.slice(offset, offset + l);
    return {
      mode: 'offset',
      page: p,
      limit: l,
      offset,
      total: rows.length,
      items,
      hasMore: offset + l < rows.length,
      sql: `SELECT id, customer, amount_cents, status\nFROM orders\nORDER BY id DESC\nLIMIT ${l} OFFSET ${offset};`,
      rowsScanned: Math.min(rows.length, offset + l)
    };
  }

  function getCursorPage(rows, cursor, limit) {
    const l = Math.max(1, limit || 5);
    const decoded = decodeCursor(cursor);
    const filtered = decoded ? rows.filter((r) => r.id < decoded.id) : rows;
    const items = filtered.slice(0, l);
    const hasMore = filtered.length > l;
    const nextCursor = hasMore && items.length ? encodeCursor(items[items.length - 1]) : null;
    return {
      mode: 'cursor',
      cursor: cursor || null,
      decoded,
      limit: l,
      items,
      hasMore,
      nextCursor,
      sql: decoded
        ? `SELECT id, customer, amount_cents, status\nFROM orders\nWHERE id < ${decoded.id}\nORDER BY id DESC\nLIMIT ${l};`
        : `SELECT id, customer, amount_cents, status\nFROM orders\nORDER BY id DESC\nLIMIT ${l};`,
      rowsScanned: Math.min(filtered.length, l)
    };
  }

  function analyzePaginationDrift(seenPages, baselineIds) {
    const seenCounts = new Map();
    const seenOrder = [];
    seenPages.forEach((pg) => {
      pg.forEach((r) => {
        if (seenCounts.has(r.id)) seenCounts.set(r.id, seenCounts.get(r.id) + 1);
        else { seenCounts.set(r.id, 1); seenOrder.push(r.id); }
      });
    });
    const duplicates = Array.from(seenCounts.entries()).filter(([, c]) => c > 1).map(([id]) => id);
    const maxSeen = seenOrder.length ? Math.max(...seenOrder) : -Infinity;
    const minSeen = seenOrder.length ? Math.min(...seenOrder) : Infinity;
    const skipped = (baselineIds || []).filter((id) => id < maxSeen && id > minSeen && !seenCounts.has(id));
    return { duplicates, skipped, uniqueCount: seenCounts.size };
  }

  function estimatePaginationSqlCost(offsetVal, limitVal) {
    const off = Math.max(0, Number(offsetVal) || 0);
    const lim = Math.max(1, Number(limitVal) || 25);
    const offsetRows = off + lim;
    const cursorRows = lim;
    const offsetMs = Number((0.4 + offsetRows * 0.0012).toFixed(2));
    const cursorMs = Number((0.4 + cursorRows * 0.0012).toFixed(2));
    const pagesOffset = Math.ceil(offsetRows / 40);
    const pagesCursor = 4; // ~3 B+ Tree internal levels + 1 leaf page
    return {
      offset: { rowsRead: offsetRows, heapPages: pagesOffset, estMs: offsetMs, complexity: 'O(offset + limit)' },
      cursor: { rowsRead: cursorRows, heapPages: pagesCursor, estMs: cursorMs, complexity: 'O(log N + limit)' },
      speedup: Math.max(1, Math.round(offsetRows / cursorRows))
    };
  }

  /* --------------------------------------------------------------------------
     LAB 4: IDEMPOTENCY KEY & SAFE RETRIES SIMULATOR
     -------------------------------------------------------------------------- */
  function createIdempotencyServer() {
    return {
      store: new Map(), // key -> { key, payloadHash, state, status, body, createdAt, replays }
      ledger: [],       // actual charges committed
      seq: 100
    };
  }

  function sendIdempotentPayment(server, opts) {
    const key = (opts.key || '').trim();
    const payload = opts.payload || { amount: 4900, currency: 'USD', customer: 'cus_4410' };
    const dropResponse = Boolean(opts.dropResponse);
    const conflictMode = opts.conflictStatus === 409 ? 409 : 422;
    const bodyHash = sha256Hex(canonicalJson(payload));

    // Case A: No Idempotency-Key header -> UNSAFE!
    if (!key) {
      server.seq += 1;
      const charge = {
        chargeId: `ch_${server.seq}`,
        amount: payload.amount,
        currency: payload.currency,
        customer: payload.customer,
        key: null,
        ts: new Date().toISOString()
      };
      server.ledger.push(charge);
      const response = { status: 201, headers: { 'Content-Type': 'application/json' }, body: { id: charge.chargeId, status: 'succeeded', amount: charge.amount, currency: charge.currency } };
      if (dropResponse) {
        return { outcome: 'dropped_no_key', chargeCreated: true, replayed: false, networkError: true, status: 0, note: 'Server CHARGED card (' + charge.chargeId + ') with NO key, then response dropped! Retrying will DOUBLE CHARGE.', charge, response };
      }
      return { outcome: server.ledger.length > 1 ? 'double_charge' : 'created_no_key', chargeCreated: true, replayed: false, networkError: false, status: 201, note: server.ledger.length > 1 ? 'DOUBLE CHARGE BUG! Ledger now has ' + server.ledger.length + ' charges.' : 'Created charge without idempotency protection.', charge, response };
    }

    // Case B: Key already exists in store
    if (server.store.has(key)) {
      const entry = server.store.get(key);
      if (entry.payloadHash !== bodyHash) {
        const errBody = {
          type: 'urn:problem:idempotency-key-reuse',
          title: 'Idempotency Key Payload Mismatch',
          status: conflictMode,
          detail: `Key "${key}" was already used with a different request body hash (${entry.payloadHash.slice(0, 10)}… vs ${bodyHash.slice(0, 10)}…).`,
          idempotency_key: key
        };
        return {
          outcome: 'payload_mismatch',
          chargeCreated: false,
          replayed: false,
          networkError: false,
          status: conflictMode,
          note: `Rejected ${conflictMode}: same Idempotency-Key sent with DIFFERENT payload!`,
          response: { status: conflictMode, headers: { 'Content-Type': 'application/problem+json' }, body: errBody },
          entry
        };
      }
      entry.replays += 1;
      const replayedResp = {
        status: entry.status,
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key, 'Idempotency-Replayed': 'true' },
        body: entry.body
      };
      return {
        outcome: 'replayed',
        chargeCreated: false,
        replayed: true,
        networkError: false,
        status: entry.status,
        note: `Cache HIT! Replayed original ${entry.status} response (${entry.body.id}) with Idempotency-Replayed: true — 0 new charges.`,
        response: replayedResp,
        entry
      };
    }

    // Case C: First time seeing this key -> commit atomically & store result
    server.seq += 1;
    const charge = {
      chargeId: `ch_${server.seq}`,
      amount: payload.amount,
      currency: payload.currency,
      customer: payload.customer,
      key,
      ts: new Date().toISOString()
    };
    server.ledger.push(charge);
    const respBody = { id: charge.chargeId, status: 'succeeded', amount: charge.amount, currency: charge.currency, idempotency_key: key };
    const entry = { key, payloadHash: bodyHash, state: 'completed', status: 201, body: respBody, createdAt: charge.ts, replays: 0 };
    server.store.set(key, entry);

    if (dropResponse) {
      return {
        outcome: 'dropped_with_key',
        chargeCreated: true,
        replayed: false,
        networkError: true,
        status: 0,
        note: `Server committed ${charge.chargeId} and cached key "${key}", then the TCP response DROPPED! Safe to retry with the same key.`,
        charge,
        entry,
        response: { status: 0, headers: {}, body: null }
      };
    }

    return {
      outcome: 'created',
      chargeCreated: true,
      replayed: false,
      networkError: false,
      status: 201,
      note: `Committed ${charge.chargeId} and stored response under Idempotency-Key "${key}".`,
      charge,
      entry,
      response: { status: 201, headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key, 'Idempotency-Replayed': 'false' }, body: respBody }
    };
  }

  /* --------------------------------------------------------------------------
     LAB 5: WEBHOOK SIGNER, VERIFIER & EXPONENTIAL BACKOFF RETRY TIMELINE
     -------------------------------------------------------------------------- */
  function signWebhook(secret, rawBody, timestampSec) {
    const t = typeof timestampSec === 'number' ? Math.floor(timestampSec) : Math.floor(Date.now() / 1000);
    const signedPayload = `${t}.${rawBody}`;
    const v1 = hmacSha256Hex(secret, signedPayload);
    return {
      timestamp: t,
      signedPayload,
      signature: v1,
      header: `t=${t},v1=${v1}`
    };
  }

  function verifyWebhook(secret, rawBody, sigHeader, opts) {
    const nowSec = typeof (opts && opts.nowSec) === 'number' ? Math.floor(opts.nowSec) : Math.floor(Date.now() / 1000);
    const toleranceSec = typeof (opts && opts.toleranceSec) === 'number' ? opts.toleranceSec : 300;

    const parts = {};
    String(sigHeader || '').split(',').forEach((seg) => {
      const idx = seg.indexOf('=');
      if (idx > 0) parts[seg.slice(0, idx).trim()] = seg.slice(idx + 1).trim();
    });

    if (!parts.t || !parts.v1 || !/^\d+$/.test(parts.t)) {
      return { valid: false, reason: 'malformed_header', message: 'Signature header must contain numeric t=<unix> and v1=<hex>.', expected: null, provided: parts.v1 || null, ageSec: null };
    }

    const t = Number(parts.t);
    const ageSec = nowSec - t;
    const expected = hmacSha256Hex(secret, `${t}.${rawBody}`);
    const sigMatch = timingSafeEqualStr(expected, parts.v1);
    const withinWindow = Math.abs(ageSec) <= toleranceSec;

    if (!sigMatch) {
      return { valid: false, reason: 'signature_mismatch', message: 'HMAC-SHA256 mismatch — payload or secret was tampered with!', expected, provided: parts.v1, ageSec, withinWindow };
    }
    if (!withinWindow) {
      return { valid: false, reason: 'replay_expired', message: `Timestamp outside replay window (${Math.abs(ageSec)}s > ±${toleranceSec}s tolerance).`, expected, provided: parts.v1, ageSec, withinWindow };
    }
    return { valid: true, reason: 'ok', message: `Verified! HMAC-SHA256 matches and timestamp drift (${ageSec}s) is within ±${toleranceSec}s.`, expected, provided: parts.v1, ageSec, withinWindow };
  }

  const WEBHOOK_RETRY_SCHEDULE = [
    { attempt: 1, delaySec: 0, label: '0s' },
    { attempt: 2, delaySec: 5, label: '5s' },
    { attempt: 3, delaySec: 30, label: '30s' },
    { attempt: 4, delaySec: 120, label: '2m' },
    { attempt: 5, delaySec: 600, label: '10m' }
  ];

  function simulateWebhookDelivery(receiverBehavior) {
    // receiverBehavior: '200' | '500_then_200' | 'always_500' | 'timeout' | '410'
    const steps = [];
    let cumSec = 0;
    for (let i = 0; i < WEBHOOK_RETRY_SCHEDULE.length; i++) {
      const s = WEBHOOK_RETRY_SCHEDULE[i];
      cumSec += s.delaySec;
      let status = 500;
      let label = '500 Internal Server Error';
      let outcome = 'retry';
      if (receiverBehavior === '200') {
        status = 200; label = '200 OK'; outcome = 'delivered';
      } else if (receiverBehavior === '500_then_200') {
        if (i < 2) { status = 500; label = '500 Internal Server Error'; outcome = 'retry'; }
        else { status = 200; label = '200 OK'; outcome = 'delivered'; }
      } else if (receiverBehavior === 'timeout') {
        status = 504; label = '504 Gateway Timeout (>5s)'; outcome = i === WEBHOOK_RETRY_SCHEDULE.length - 1 ? 'dlq' : 'retry';
      } else if (receiverBehavior === '410') {
        status = 410; label = '410 Gone (Disable Endpoint)'; outcome = 'stopped';
      } else {
        status = 500; label = '500 Internal Server Error'; outcome = i === WEBHOOK_RETRY_SCHEDULE.length - 1 ? 'dlq' : 'retry';
      }
      steps.push({ attempt: s.attempt, delayLabel: s.label, delaySec: s.delaySec, cumulativeSec: cumSec, status, label, outcome });
      if (outcome === 'delivered' || outcome === 'stopped') break;
    }
    const finalState = steps[steps.length - 1].outcome;
    return { behavior: receiverBehavior, finalState, totalAttempts: steps.length, totalElapsedSec: cumSec, steps };
  }

  /* --------------------------------------------------------------------------
     LAB 6: HTTP STATUS CATALOG & RFC 9457 PROBLEM DETAILS
     -------------------------------------------------------------------------- */
  const HTTP_STATUS_CATALOG = [
    { code: 200, reason: 'OK', cls: '2xx', retryable: false, cacheable: true, rfc: 'RFC 9110 §15.3.1', when: 'Standard success for GET, PUT, PATCH, DELETE (with body).' },
    { code: 201, reason: 'Created', cls: '2xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.3.2', when: 'POST created a new resource; include Location header.' },
    { code: 202, reason: 'Accepted', cls: '2xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.3.3', when: 'Async job queued; return status URL to poll progress.' },
    { code: 204, reason: 'No Content', cls: '2xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.3.5', when: 'Success with intentionally empty response body (DELETE).' },
    { code: 301, reason: 'Moved Permanently', cls: '3xx', retryable: false, cacheable: true, rfc: 'RFC 9110 §15.4.2', when: 'Permanent URL move; caches & SEO update to Location.' },
    { code: 304, reason: 'Not Modified', cls: '3xx', retryable: false, cacheable: true, rfc: 'RFC 9110 §15.4.5', when: 'Conditional GET (If-None-Match / ETag) hit; no body.' },
    { code: 307, reason: 'Temporary Redirect', cls: '3xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.4.8', when: 'Temporary redirect preserving HTTP method & body.' },
    { code: 400, reason: 'Bad Request', cls: '4xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.5.1', when: 'Malformed JSON syntax, invalid query param, broken framing.' },
    { code: 401, reason: 'Unauthorized', cls: '4xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.5.2', when: 'Missing or invalid authentication; include WWW-Authenticate.' },
    { code: 403, reason: 'Forbidden', cls: '4xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.5.4', when: 'Authenticated, but lacks permission/scope for resource.' },
    { code: 404, reason: 'Not Found', cls: '4xx', retryable: false, cacheable: true, rfc: 'RFC 9110 §15.5.5', when: 'Resource does not exist (or hidden to avoid ID probing).' },
    { code: 409, reason: 'Conflict', cls: '4xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.5.10', when: 'State conflict: duplicate email, stale ETag, in-flight lock.' },
    { code: 412, reason: 'Precondition Failed', cls: '4xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.5.13', when: 'Optimistic lock failed (If-Match ETag mismatch).' },
    { code: 422, reason: 'Unprocessable Content', cls: '4xx', retryable: false, cacheable: false, rfc: 'RFC 9110 §15.5.21', when: 'Valid JSON syntax, but semantic/schema validation failed.' },
    { code: 429, reason: 'Too Many Requests', cls: '4xx', retryable: true, cacheable: false, rfc: 'RFC 6585 §4', when: 'Rate limit exceeded; send Retry-After & RateLimit-* headers.' },
    { code: 500, reason: 'Internal Server Error', cls: '5xx', retryable: true, cacheable: false, rfc: 'RFC 9110 §15.6.1', when: 'Unexpected server bug; never leak stack traces!' },
    { code: 502, reason: 'Bad Gateway', cls: '5xx', retryable: true, cacheable: false, rfc: 'RFC 9110 §15.6.3', when: 'Upstream proxy/service returned an invalid response.' },
    { code: 503, reason: 'Service Unavailable', cls: '5xx', retryable: true, cacheable: false, rfc: 'RFC 9110 §15.6.4', when: 'Overloaded or maintenance; send Retry-After header.' },
    { code: 504, reason: 'Gateway Timeout', cls: '5xx', retryable: true, cacheable: false, rfc: 'RFC 9110 §15.6.5', when: 'Upstream timed out; client must use Idempotency-Key before retry!' }
  ];

  function buildProblemDetails(input) {
    const status = Number(input.status) || 422;
    const obj = {
      type: (input.type || 'about:blank').trim(),
      title: (input.title || 'Request Failed').trim(),
      status
    };
    if (input.detail && String(input.detail).trim()) obj.detail = String(input.detail).trim();
    if (input.instance && String(input.instance).trim()) obj.instance = String(input.instance).trim();
    if (input.extensions && typeof input.extensions === 'object') {
      Object.keys(input.extensions).forEach((k) => {
        if (!['type', 'title', 'status', 'detail', 'instance'].includes(k)) obj[k] = input.extensions[k];
      });
    }
    const headers = { 'Content-Type': 'application/problem+json' };
    if ((status === 429 || status === 503) && input.retryAfter) {
      headers['Retry-After'] = String(input.retryAfter);
    }
    const checks = validateProblemDetails(obj, status, headers);
    return { body: obj, headers, validation: checks };
  }

  function validateProblemDetails(obj, httpStatus, headers) {
    const issues = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { valid: false, issues: [{ sev: 'err', msg: 'Root must be a JSON object.' }] };
    }
    const ct = (headers && (headers['Content-Type'] || headers['content-type'])) || '';
    if (!ct.toLowerCase().includes('application/problem+json')) {
      issues.push({ sev: 'err', msg: 'RFC 9457 requires Content-Type: application/problem+json.' });
    }
    if (typeof obj.type !== 'string' || !obj.type.trim()) {
      issues.push({ sev: 'warn', msg: '"type" omitted (defaults to "about:blank" per RFC 9457 §3.1.1).' });
    } else if (obj.type !== 'about:blank' && !/^(urn:|\/|[a-zA-Z][a-zA-Z0-9+.-]*:)/.test(obj.type)) {
      issues.push({ sev: 'err', msg: '"type" must be a valid URI reference, URN, relative path, or "about:blank".' });
    }
    if (typeof obj.title !== 'string' || !obj.title.trim()) {
      issues.push({ sev: 'warn', msg: '"title" should be a short, stable human-readable summary for the problem type.' });
    }
    if (typeof obj.status !== 'number' || !Number.isInteger(obj.status) || obj.status < 100 || obj.status > 599) {
      issues.push({ sev: 'err', msg: '"status" must be an integer HTTP status code (100–599).' });
    } else if (typeof httpStatus === 'number' && obj.status !== httpStatus) {
      issues.push({ sev: 'err', msg: `"status" (${obj.status}) does not match HTTP status line (${httpStatus}).` });
    }
    if (obj.detail !== undefined && typeof obj.detail !== 'string') {
      issues.push({ sev: 'err', msg: '"detail" must be a string describing this specific occurrence.' });
    }
    if (obj.instance !== undefined && typeof obj.instance !== 'string') {
      issues.push({ sev: 'err', msg: '"instance" must be a URI reference identifying this occurrence.' });
    }
    if ((obj.status === 429 || obj.status === 503) && !(headers && (headers['Retry-After'] || headers['retry-after']))) {
      issues.push({ sev: 'warn', msg: `For ${obj.status}, strongly recommended to emit a Retry-After header.` });
    }
    return { valid: !issues.some((x) => x.sev === 'err'), issues };
  }

  /* --------------------------------------------------------------------------
     LAB 7: RATE-LIMIT HEADERS & BACKOFF LAB
     -------------------------------------------------------------------------- */
  function createRateLimiter(opts) {
    return {
      algorithm: (opts && opts.algorithm) || 'token_bucket', // 'token_bucket' | 'fixed_window' | 'sliding_window'
      limit: Math.max(1, Number(opts && opts.limit) || 10),
      windowSec: Math.max(1, Number(opts && opts.windowSec) || 60),
      tokens: Math.max(1, Number(opts && opts.limit) || 10),
      count: 0,
      windowStartSec: 0,
      timestamps: [],
      nowSec: 0,
      lastRefillSec: 0,
      totalAllowed: 0,
      totalBlocked: 0
    };
  }

  function advanceRateClock(rl, deltaSec) {
    rl.nowSec += Math.max(0, Number(deltaSec) || 0);
    if (rl.algorithm === 'token_bucket') {
      const rate = rl.limit / rl.windowSec;
      const elapsed = rl.nowSec - rl.lastRefillSec;
      rl.tokens = Math.min(rl.limit, rl.tokens + elapsed * rate);
      rl.lastRefillSec = rl.nowSec;
    } else if (rl.algorithm === 'fixed_window') {
      if (rl.nowSec - rl.windowStartSec >= rl.windowSec) {
        rl.windowStartSec = Math.floor(rl.nowSec / rl.windowSec) * rl.windowSec;
        rl.count = 0;
      }
    } else {
      rl.timestamps = rl.timestamps.filter((ts) => rl.nowSec - ts < rl.windowSec);
    }
  }

  function hitRateLimiter(rl) {
    advanceRateClock(rl, 0);
    let allowed = false;
    let remaining = 0;
    let resetSec = 0;
    let retryAfter = 0;

    if (rl.algorithm === 'token_bucket') {
      const rate = rl.limit / rl.windowSec;
      if (rl.tokens >= 1) {
        rl.tokens -= 1;
        allowed = true;
      } else {
        retryAfter = Math.max(1, Math.ceil((1 - rl.tokens) / rate));
      }
      remaining = Math.floor(rl.tokens);
      resetSec = Math.ceil((rl.limit - rl.tokens) / rate);
    } else if (rl.algorithm === 'fixed_window') {
      const windowEnd = rl.windowStartSec + rl.windowSec;
      resetSec = Math.max(1, Math.ceil(windowEnd - rl.nowSec));
      if (rl.count < rl.limit) {
        rl.count += 1;
        allowed = true;
        remaining = rl.limit - rl.count;
      } else {
        remaining = 0;
        retryAfter = resetSec;
      }
    } else {
      // sliding_window log
      if (rl.timestamps.length < rl.limit) {
        rl.timestamps.push(rl.nowSec);
        allowed = true;
        remaining = rl.limit - rl.timestamps.length;
        const oldest = rl.timestamps[0];
        resetSec = oldest !== undefined ? Math.max(1, Math.ceil(rl.windowSec - (rl.nowSec - oldest))) : rl.windowSec;
      } else {
        remaining = 0;
        const oldest = rl.timestamps[0];
        retryAfter = Math.max(1, Math.ceil(rl.windowSec - (rl.nowSec - oldest)));
        resetSec = retryAfter;
      }
    }

    if (allowed) rl.totalAllowed += 1; else rl.totalBlocked += 1;

    const headers = {
      'RateLimit-Policy': `${rl.limit};w=${rl.windowSec}`,
      'RateLimit-Limit': String(rl.limit),
      'RateLimit-Remaining': String(remaining),
      'RateLimit-Reset': String(resetSec),
      'X-RateLimit-Limit': String(rl.limit),
      'X-RateLimit-Remaining': String(remaining)
    };
    if (!allowed) headers['Retry-After'] = String(retryAfter);

    return {
      allowed,
      status: allowed ? 200 : 429,
      atSec: rl.nowSec,
      remaining,
      resetSec,
      retryAfter: allowed ? 0 : retryAfter,
      headers
    };
  }

  function computeBackoffSchedule(baseSec, maxSec, attempts) {
    const base = Math.max(0.1, Number(baseSec) || 1);
    const cap = Math.max(base, Number(maxSec) || 60);
    const n = Math.max(1, Math.min(10, Number(attempts) || 5));
    const rows = [];
    for (let i = 0; i < n; i++) {
      const exp = Math.min(cap, base * Math.pow(2, i));
      rows.push({
        attempt: i + 1,
        deterministicSec: Number(exp.toFixed(1)),
        equalJitterRange: `${(exp / 2).toFixed(1)}s – ${exp.toFixed(1)}s`,
        fullJitterRange: `0.0s – ${exp.toFixed(1)}s`
      });
    }
    return rows;
  }

  /* --------------------------------------------------------------------------
     LAB 8: API VERSIONING, CONTRACTS & BREAKING-CHANGE CHECKER
     -------------------------------------------------------------------------- */
  const CONTRACT_PRESETS = {
    breakingOrder: {
      name: 'Breaking Order v1 → v2',
      v1: {
        endpoints: {
          'GET /orders/{id}': {
            request: { type: 'object', properties: { include_items: { type: 'boolean' } } },
            response: {
              type: 'object',
              required: ['id', 'amount', 'status', 'currency'],
              properties: {
                id: { type: 'string' },
                amount: { type: 'integer' },
                status: { type: 'string', enum: ['pending', 'paid', 'shipped', 'refunded'] },
                currency: { type: 'string' },
                legacy_note: { type: 'string' }
              }
            }
          },
          'DELETE /orders/{id}': { request: { type: 'object', properties: {} }, response: { type: 'object', properties: {} } }
        }
      },
      v2: {
        endpoints: {
          'GET /orders/{id}': {
            request: {
              type: 'object',
              required: ['tenant_id'],
              properties: {
                include_items: { type: 'boolean' },
                tenant_id: { type: 'string' }
              }
            },
            response: {
              type: 'object',
              required: ['id', 'amount', 'status', 'currency'],
              properties: {
                id: { type: 'string' },
                amount: { type: 'string' },
                status: { type: 'string', enum: ['pending', 'paid', 'shipped'] },
                currency: { type: ['string', 'null'] },
                tracking_url: { type: 'string' }
              }
            }
          }
        }
      }
    },
    additiveSafe: {
      name: 'Additive Safe v1 → v2',
      v1: {
        endpoints: {
          'POST /users': {
            request: {
              type: 'object',
              required: ['email'],
              properties: {
                email: { type: 'string', minLength: 5 },
                role: { type: 'string', enum: ['member', 'admin'] }
              }
            },
            response: {
              type: 'object',
              required: ['id', 'email'],
              properties: { id: { type: 'string' }, email: { type: 'string' } }
            }
          }
        }
      },
      v2: {
        endpoints: {
          'POST /users': {
            request: {
              type: 'object',
              required: ['email'],
              properties: {
                email: { type: 'string', minLength: 3 },
                role: { type: 'string', enum: ['member', 'editor', 'admin'] },
                display_name: { type: 'string' }
              }
            },
            response: {
              type: 'object',
              required: ['id', 'email'],
              properties: {
                id: { type: 'string' },
                email: { type: 'string' },
                created_at: { type: 'string' }
              }
            }
          },
          'GET /users/{id}/audit': {
            request: { type: 'object', properties: {} },
            response: { type: 'object', properties: { events: { type: 'array' } } }
          }
        }
      }
    },
    enumNarrow: {
      name: 'Enum Narrowing & Type Shift',
      v1: {
        endpoints: {
          'POST /payments': {
            request: {
              type: 'object',
              required: ['amount', 'method'],
              properties: {
                amount: { type: 'integer', minimum: 50, maximum: 500000 },
                method: { type: 'string', enum: ['card', 'ach', 'wire', 'crypto'] }
              }
            },
            response: {
              type: 'object',
              required: ['id', 'fee'],
              properties: { id: { type: 'string' }, fee: { type: 'number' } }
            }
          }
        }
      },
      v2: {
        endpoints: {
          'POST /payments': {
            request: {
              type: 'object',
              required: ['amount', 'method'],
              additionalProperties: false,
              properties: {
                amount: { type: 'integer', minimum: 100, maximum: 250000 },
                method: { type: 'string', enum: ['card', 'ach'] }
              }
            },
            response: {
              type: 'object',
              required: ['id', 'fee'],
              properties: { id: { type: 'string' }, fee: { type: 'string' } }
            }
          }
        }
      }
    }
  };

  function typeKey(t) {
    if (!t) return 'any';
    return Array.isArray(t) ? t.slice().sort().join('|') : String(t);
  }

  function diffSchema(oldSch, newSch, path, direction, changes) {
    // direction: 'request' (stricter = breaking) | 'response' (looser/missing = breaking)
    const o = oldSch || {};
    const n = newSch || {};

    // Type change
    if (o.type !== undefined || n.type !== undefined) {
      const ot = typeKey(o.type);
      const nt = typeKey(n.type);
      if (ot !== nt) {
        changes.push({
          severity: 'BREAKING',
          scope: direction,
          path,
          kind: 'type_changed',
          message: `Type changed from ${ot} → ${nt}`
        });
        return;
      }
    }

    // Enum changes
    if (Array.isArray(o.enum) && Array.isArray(n.enum)) {
      const removed = o.enum.filter((v) => !n.enum.includes(v));
      const added = n.enum.filter((v) => !o.enum.includes(v));
      if (removed.length) {
        changes.push({
          severity: 'BREAKING',
          scope: direction,
          path,
          kind: 'enum_removed',
          message: `Removed enum value(s): [${removed.join(', ')}]`
        });
      }
      if (added.length) {
        changes.push({
          severity: direction === 'response' ? 'CAUTION' : 'NON-BREAKING',
          scope: direction,
          path,
          kind: 'enum_added',
          message: direction === 'response'
            ? `Added response enum value(s): [${added.join(', ')}] (may break exhaustive switches)`
            : `Widened request enum with: [${added.join(', ')}]`
        });
      }
    }

    // Numeric / string constraint tightening
    if (direction === 'request') {
      if (typeof n.minimum === 'number' && (typeof o.minimum !== 'number' || n.minimum > o.minimum)) {
        changes.push({ severity: 'BREAKING', scope: direction, path, kind: 'constraint_tightened', message: `Raised minimum ${o.minimum ?? 'none'} → ${n.minimum}` });
      }
      if (typeof n.maximum === 'number' && (typeof o.maximum !== 'number' || n.maximum < o.maximum)) {
        changes.push({ severity: 'BREAKING', scope: direction, path, kind: 'constraint_tightened', message: `Lowered maximum ${o.maximum ?? 'none'} → ${n.maximum}` });
      }
      if (typeof n.minLength === 'number' && (typeof o.minLength !== 'number' || n.minLength > o.minLength)) {
        changes.push({ severity: 'BREAKING', scope: direction, path, kind: 'constraint_tightened', message: `Raised minLength ${o.minLength ?? 'none'} → ${n.minLength}` });
      }
      if (typeof o.minLength === 'number' && typeof n.minLength === 'number' && n.minLength < o.minLength) {
        changes.push({ severity: 'NON-BREAKING', scope: direction, path, kind: 'constraint_relaxed', message: `Relaxed minLength ${o.minLength} → ${n.minLength}` });
      }
      if (n.additionalProperties === false && o.additionalProperties !== false) {
        changes.push({ severity: 'BREAKING', scope: direction, path, kind: 'additional_props_disallowed', message: 'Set additionalProperties: false (rejects extra fields old clients send)' });
      }
    }

    // Object properties & required
    const oProps = o.properties || {};
    const nProps = n.properties || {};
    const oReq = new Set(o.required || []);
    const nReq = new Set(n.required || []);

    Object.keys(oProps).forEach((k) => {
      const p = `${path}.${k}`;
      if (!Object.prototype.hasOwnProperty.call(nProps, k)) {
        changes.push({
          severity: 'BREAKING',
          scope: direction,
          path: p,
          kind: 'field_removed',
          message: `Removed ${direction} field "${k}"`
        });
      } else {
        diffSchema(oProps[k], nProps[k], p, direction, changes);
      }
    });

    Object.keys(nProps).forEach((k) => {
      if (!Object.prototype.hasOwnProperty.call(oProps, k)) {
        const p = `${path}.${k}`;
        const isReq = nReq.has(k);
        if (direction === 'request' && isReq) {
          changes.push({ severity: 'BREAKING', scope: direction, path: p, kind: 'required_field_added', message: `Added REQUIRED request field "${k}"` });
        } else {
          changes.push({ severity: 'NON-BREAKING', scope: direction, path: p, kind: 'field_added', message: `Added ${isReq ? 'required response' : 'optional'} field "${k}"` });
        }
      }
    });

    nReq.forEach((k) => {
      if (!oReq.has(k) && Object.prototype.hasOwnProperty.call(oProps, k)) {
        if (direction === 'request') {
          changes.push({ severity: 'BREAKING', scope: direction, path: `${path}.${k}`, kind: 'became_required', message: `Existing optional request field "${k}" became REQUIRED` });
        }
      }
    });
  }

  function diffApiContracts(v1Spec, v2Spec) {
    const changes = [];
    const e1 = (v1Spec && v1Spec.endpoints) || {};
    const e2 = (v2Spec && v2Spec.endpoints) || {};

    Object.keys(e1).forEach((ep) => {
      if (!Object.prototype.hasOwnProperty.call(e2, ep)) {
        changes.push({ severity: 'BREAKING', scope: 'endpoint', path: ep, kind: 'endpoint_removed', message: `Removed endpoint ${ep}` });
        return;
      }
      if (e1[ep].request || e2[ep].request) {
        diffSchema(e1[ep].request, e2[ep].request, `${ep} [req]`, 'request', changes);
      }
      if (e1[ep].response || e2[ep].response) {
        diffSchema(e1[ep].response, e2[ep].response, `${ep} [res]`, 'response', changes);
      }
    });

    Object.keys(e2).forEach((ep) => {
      if (!Object.prototype.hasOwnProperty.call(e1, ep)) {
        changes.push({ severity: 'NON-BREAKING', scope: 'endpoint', path: ep, kind: 'endpoint_added', message: `Added new endpoint ${ep}` });
      }
    });

    const breakingCount = changes.filter((c) => c.severity === 'BREAKING').length;
    const cautionCount = changes.filter((c) => c.severity === 'CAUTION').length;
    const safeCount = changes.filter((c) => c.severity === 'NON-BREAKING').length;
    const semver = breakingCount > 0 ? 'MAJOR (v2.0.0)' : (safeCount > 0 || cautionCount > 0 ? 'MINOR (v1.1.0)' : 'NONE (v1.0.0)');
    return { breakingCount, cautionCount, safeCount, semver, changes };
  }

  const VERSIONING_STRATEGIES = [
    { id: 'url', name: 'URL Path', example: 'GET /v2/orders/94812', caching: 'Excellent (URL is cache key)', browser: 'Trivial (paste in bar)', openness: 'Loud version in URLs; easy CDN & gateway routing.', pros: 'Most common, easiest to debug & log.', cons: 'Breaks strict "URI identifies resource" purists.' },
    { id: 'header', name: 'Custom Header', example: 'GET /orders/94812\nAPI-Version: 2026-08-01', caching: 'Needs Vary: API-Version', browser: 'Needs curl/extension', openness: 'Stripe-style date versioning lets clients pin exact behavior.', pros: 'Clean URLs, fine-grained date releases.', cons: 'Easy to forget Vary header on CDNs.' },
    { id: 'media', name: 'Media Type (Accept)', example: 'GET /orders/94812\nAccept: application/vnd.acme.v2+json', caching: 'Needs Vary: Accept', browser: 'Harder to test manually', openness: 'GitHub/RFC content-negotiation style.', pros: 'Most RESTful (HTTP spec native).', cons: 'Steeper DX, trickier OpenAPI tooling.' },
    { id: 'query', name: 'Query Parameter', example: 'GET /orders/94812?version=2', caching: 'Good (query in cache key)', browser: 'Easy', openness: 'Optional default version if omitted.', pros: 'Simple to add to existing paths.', cons: 'Clutters filter params; weak default-version traps.' }
  ];

  global.APIEngines = {
    // Crypto / utils
    byteLength,
    canonicalJson,
    toBase64Url,
    fromBase64Url,
    sha256Hex,
    hmacSha256Hex,
    timingSafeEqualStr,
    // Lab 1
    ORDER_DATA,
    compareProtocols,
    // Lab 2
    SCHEMA_PRESETS,
    validateJsonSchema,
    // Lab 3
    createPaginationDataset,
    insertTopRow,
    encodeCursor,
    decodeCursor,
    getOffsetPage,
    getCursorPage,
    analyzePaginationDrift,
    estimatePaginationSqlCost,
    // Lab 4
    createIdempotencyServer,
    sendIdempotentPayment,
    // Lab 5
    WEBHOOK_RETRY_SCHEDULE,
    signWebhook,
    verifyWebhook,
    simulateWebhookDelivery,
    // Lab 6
    HTTP_STATUS_CATALOG,
    buildProblemDetails,
    validateProblemDetails,
    // Lab 7
    createRateLimiter,
    advanceRateClock,
    hitRateLimiter,
    computeBackoffSchedule,
    // Lab 8
    CONTRACT_PRESETS,
    diffApiContracts,
    VERSIONING_STRATEGIES
  };
})(window);
