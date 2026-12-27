/* ============================================================================
   System Design Studio — Pure Simulation Engines
   Zero-dependency distributed systems models (runs offline via file://)
   ============================================================================ */
(function (global) {
  'use strict';

  /* ---------- Utility Hashing (Deterministic FNV-1a 32-bit) ---------- */
  function fnv1a32(str) {
    let h = 0x811c9dc5;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function hashToDeg(str) {
    return ((fnv1a32(str) % 36000) / 100);
  }

  function seededRand(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function fmtBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
    let i = 0;
    let v = bytes;
    while (v >= 1000 && i < units.length - 1) {
      v /= 1000;
      i++;
    }
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + ' ' + units[i];
  }

  function fmtNum(n) {
    if (!Number.isFinite(n)) return '0';
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'K';
    return Math.round(n).toLocaleString();
  }

  /* ==========================================================================
     1. BACK-OF-THE-ENVELOPE CAPACITY ESTIMATOR
     ========================================================================== */
  const CAPACITY_PRESETS = [
    {
      id: 'url',
      name: 'URL Shortener',
      tagline: 'Read-heavy 100:1 redirect service',
      dau: 50000000,
      readsPerUser: 10,
      writesPerUser: 0.1,
      readPayloadKB: 1,
      writePayloadKB: 0.5,
      peakMultiplier: 2.5,
      replicationFactor: 3,
      retentionYears: 5,
      cacheHitPct: 80,
      serverRps: 5000,
      note: 'Tiny rows (~500 B), extreme read-to-write ratio. Redis caches hot 20% URLs to slash DB load.'
    },
    {
      id: 'twitter',
      name: 'X / Twitter Feed',
      tagline: 'Fan-out timeline with media links',
      dau: 200000000,
      readsPerUser: 20,
      writesPerUser: 2,
      readPayloadKB: 12,
      writePayloadKB: 2,
      peakMultiplier: 3,
      replicationFactor: 3,
      retentionYears: 5,
      cacheHitPct: 85,
      serverRps: 3000,
      note: 'Timeline reads dominate; celebrity fan-out uses hybrid push/pull to avoid write amplification.'
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Chat',
      tagline: 'Balanced persistent messaging',
      dau: 500000000,
      readsPerUser: 40,
      writesPerUser: 30,
      readPayloadKB: 1.5,
      writePayloadKB: 1.5,
      peakMultiplier: 2.2,
      replicationFactor: 3,
      retentionYears: 3,
      cacheHitPct: 60,
      serverRps: 4000,
      note: 'Nearly 1:1 read/write chat ratio with persistent WebSocket connections and ephemeral delivery queues.'
    },
    {
      id: 'youtube',
      name: 'YouTube Video',
      tagline: 'Bandwidth-bound media streaming',
      dau: 300000000,
      readsPerUser: 5,
      writesPerUser: 0.02,
      readPayloadKB: 15000,
      writePayloadKB: 50000,
      peakMultiplier: 2.5,
      replicationFactor: 3,
      retentionYears: 5,
      cacheHitPct: 90,
      serverRps: 1500,
      note: 'Dominated by CDN egress bandwidth & object storage (PB scale), not metadata DB QPS.'
    },
    {
      id: 'uber',
      name: 'Uber Location',
      tagline: 'Write-heavy geospatial pings',
      dau: 20000000,
      readsPerUser: 25,
      writesPerUser: 120,
      readPayloadKB: 2,
      writePayloadKB: 0.4,
      peakMultiplier: 3.5,
      replicationFactor: 2,
      retentionYears: 1,
      cacheHitPct: 70,
      serverRps: 6000,
      note: 'Frequent driver GPS updates every ~4s create massive write QPS into in-memory geo indexes (H3/S2).'
    }
  ];

  function computeCapacity(p) {
    const dau = Math.max(1, Number(p.dau) || 0);
    const rpu = Math.max(0, Number(p.readsPerUser) || 0);
    const wpu = Math.max(0, Number(p.writesPerUser) || 0);
    const rKB = Math.max(0.01, Number(p.readPayloadKB) || 0);
    const wKB = Math.max(0.01, Number(p.writePayloadKB) || 0);
    const peakMult = Math.max(1, Number(p.peakMultiplier) || 1);
    const rep = Math.max(1, Math.round(Number(p.replicationFactor) || 1));
    const years = Math.max(0.1, Number(p.retentionYears) || 1);
    const cacheHit = Math.min(99, Math.max(0, Number(p.cacheHitPct) || 0));
    const serverRps = Math.max(10, Number(p.serverRps) || 1000);

    const SEC_DAY = 86400;
    const dailyReads = dau * rpu;
    const dailyWrites = dau * wpu;

    const avgReadQps = dailyReads / SEC_DAY;
    const avgWriteQps = dailyWrites / SEC_DAY;
    const avgTotalQps = avgReadQps + avgWriteQps;
    const peakReadQps = avgReadQps * peakMult;
    const peakWriteQps = avgWriteQps * peakMult;
    const peakTotalQps = avgTotalQps * peakMult;

    // Bandwidth (1 KB = 1000 B decimal SI)
    const avgReadMBps = (avgReadQps * rKB) / 1000;
    const avgWriteMBps = (avgWriteQps * wKB) / 1000;
    const peakReadMBps = avgReadMBps * peakMult;
    const peakWriteMBps = avgWriteMBps * peakMult;
    const avgTotalMBps = avgReadMBps + avgWriteMBps;
    const peakTotalMBps = peakReadMBps + peakWriteMBps;
    const avgTotalGbps = (avgTotalMBps * 8) / 1000;
    const peakTotalGbps = (peakTotalMBps * 8) / 1000;

    // Storage (writes persist to DB/object store)
    const dailyRawBytes = dailyWrites * wKB * 1000;
    const dailyRepBytes = dailyRawBytes * rep;
    const annualRawBytes = dailyRawBytes * 365;
    const annualRepBytes = dailyRepBytes * 365;
    const retentionRawBytes = annualRawBytes * years;
    const retentionRepBytes = annualRepBytes * years;

    // Cache RAM (80/20 rule: 20% of daily read data hot in cache)
    const dailyReadBytes = dailyReads * rKB * 1000;
    const hotCacheBytes = dailyReadBytes * 0.2;
    const originReadQpsAvg = avgReadQps * (1 - cacheHit / 100);
    const originReadQpsPeak = peakReadQps * (1 - cacheHit / 100);

    // Compute fleet (with vs without cache offload on origin DB/app)
    const appServersWithPeak = Math.ceil(peakTotalQps / serverRps);
    const dbReadServersNoCache = Math.ceil(peakReadQps / serverRps);
    const dbReadServersWithCache = Math.max(1, Math.ceil((originReadQpsPeak + peakWriteQps) / serverRps));
    const rwRatio = avgWriteQps > 0 ? avgReadQps / avgWriteQps : Infinity;

    // Bottleneck classification
    const hints = [];
    if (peakTotalGbps >= 10) hints.push(`Bandwidth-heavy (${peakTotalGbps.toFixed(1)} Gbps peak): put static/media behind CDN + edge POPs.`);
    if (retentionRepBytes >= 1e15) hints.push(`PB-scale retention (${fmtBytes(retentionRepBytes)}): tier cold data to object storage (S3/Glacier).`);
    if (rwRatio >= 20) hints.push(`Read-heavy (${rwRatio.toFixed(0)}:1): add Redis cache + read replicas (cache cuts origin QPS by ${cacheHit}%).`);
    else if (rwRatio <= 0.5) hints.push(`Write-heavy (1:${(1 / Math.max(rwRatio, 0.001)).toFixed(1)}): use LSM-tree storage (Cassandra/RocksDB) or async queue buffering.`);
    else hints.push(`Balanced workload (${rwRatio.toFixed(1)}:1 R:W): shard horizontally and keep hot working set in RAM.`);
    if (appServersWithPeak >= 50) hints.push(`High compute fleet (${appServersWithPeak} nodes at peak): enable autoscaling across ≥3 AZs.`);
    if (hotCacheBytes >= 1e12) hints.push(`Hot cache working set is ${fmtBytes(hotCacheBytes)}: cluster Redis across ~${Math.ceil(hotCacheBytes / (64 * 1e9))}× 64GB shards.`);

    return {
      dailyReads, dailyWrites,
      avgReadQps, avgWriteQps, avgTotalQps,
      peakReadQps, peakWriteQps, peakTotalQps,
      originReadQpsAvg, originReadQpsPeak,
      avgReadMBps, avgWriteMBps, peakReadMBps, peakWriteMBps,
      avgTotalMBps, peakTotalMBps, avgTotalGbps, peakTotalGbps,
      dailyRawBytes, dailyRepBytes, annualRawBytes, annualRepBytes,
      retentionRawBytes, retentionRepBytes,
      dailyReadBytes, hotCacheBytes,
      appServersWithPeak, dbReadServersNoCache, dbReadServersWithCache,
      rwRatio, hints
    };
  }

  /* ==========================================================================
     2. CONSISTENT HASHING RING ENGINE
     ========================================================================== */
  const NODE_COLORS = ['#38bdf8', '#34d399', '#fbbf24', '#c084fc', '#fb7185', '#fb923c', '#818cf8', '#2dd4bf'];

  class ConsistentHashRing {
    constructor() {
      this.vnodes = 4;
      this.nodes = [];
      this.keys = [];
      this.lastMove = { reason: 'Initial ring ready', moved: 0, total: 0, pct: 0, naiveMoved: 0, naivePct: 0 };
      this._seq = 1;
      this.reset();
    }

    reset() {
      this.vnodes = 4;
      this._seq = 1;
      this.nodes = [
        this._makeNode('S1'),
        this._makeNode('S2'),
        this._makeNode('S3'),
        this._makeNode('S4')
      ];
      this.keys = [
        'user:101', 'user:204', 'user:309', 'user:412',
        'sess:a7', 'sess:b9', 'sess:c3', 'cart:88',
        'order:51', 'order:64', 'img:hero', 'img:logo',
        'feed:9', 'feed:22', 'api:auth', 'api:pay'
      ];
      this.lastMove = { reason: 'Initialized 4 nodes × 4 vnodes = 16 ring slots', moved: 0, total: this.keys.length, pct: 0, naiveMoved: 0, naivePct: 0 };
    }

    _makeNode(name) {
      const color = NODE_COLORS[(this._seq - 1) % NODE_COLORS.length];
      this._seq++;
      return { id: name, color };
    }

    _ringPoints() {
      const pts = [];
      this.nodes.forEach((n) => {
        for (let v = 0; v < this.vnodes; v++) {
          const label = `${n.id}#v${v}`;
          pts.push({ nodeId: n.id, color: n.color, vnode: v, label, deg: hashToDeg(label) });
        }
      });
      pts.sort((a, b) => a.deg - b.deg || a.label.localeCompare(b.label));
      return pts;
    }

    _ownerMap(ringPts, nodes) {
      const map = {};
      if (ringPts.length === 0) return map;
      this.keys.forEach((k) => {
        const kd = hashToDeg(k);
        let owner = ringPts[0];
        for (let i = 0; i < ringPts.length; i++) {
          if (ringPts[i].deg >= kd) { owner = ringPts[i]; break; }
        }
        map[k] = owner.nodeId;
      });
      return map;
    }

    _naiveMap(nodes) {
      const map = {};
      if (nodes.length === 0) return map;
      this.keys.forEach((k) => {
        map[k] = nodes[fnv1a32(k) % nodes.length].id;
      });
      return map;
    }

    _measureChange(prevNodes, prevPts, reason) {
      const prevRing = this._ownerMap(prevPts, prevNodes);
      const nextRing = this._ownerMap(this._ringPoints(), this.nodes);
      const prevNaive = this._naiveMap(prevNodes);
      const nextNaive = this._naiveMap(this.nodes);
      let moved = 0;
      let naiveMoved = 0;
      this.keys.forEach((k) => {
        if (prevRing[k] !== nextRing[k]) moved++;
        if (prevNaive[k] !== nextNaive[k]) naiveMoved++;
      });
      const total = this.keys.length || 1;
      this.lastMove = {
        reason,
        moved,
        total: this.keys.length,
        pct: (moved / total) * 100,
        naiveMoved,
        naivePct: (naiveMoved / total) * 100
      };
    }

    addNode() {
      if (this.nodes.length >= 8) return { ok: false, msg: 'Max 8 physical nodes in studio view.' };
      const prevNodes = this.nodes.slice();
      const prevPts = this._ringPoints();
      let idx = 1;
      while (this.nodes.some((n) => n.id === `S${idx}`)) idx++;
      const node = this._makeNode(`S${idx}`);
      this.nodes.push(node);
      this._measureChange(prevNodes, prevPts, `Added ${node.id} (${this.vnodes} vnodes)`);
      return { ok: true, node };
    }

    removeNode(nodeId) {
      if (this.nodes.length <= 2) return { ok: false, msg: 'Keep at least 2 nodes on the ring.' };
      const prevNodes = this.nodes.slice();
      const prevPts = this._ringPoints();
      const target = nodeId ? this.nodes.find((n) => n.id === nodeId) : this.nodes[this.nodes.length - 1];
      if (!target) return { ok: false, msg: 'Node not found.' };
      this.nodes = this.nodes.filter((n) => n.id !== target.id);
      this._measureChange(prevNodes, prevPts, `Removed ${target.id} (only its clockwise keys moved)`);
      return { ok: true, node: target };
    }

    setVnodes(v) {
      const nv = Math.max(1, Math.min(16, Math.round(Number(v) || 1)));
      if (nv === this.vnodes) return;
      const prevNodes = this.nodes.slice();
      const prevPts = this._ringPoints();
      this.vnodes = nv;
      this._measureChange(prevNodes, prevPts, `Changed virtual nodes per server: ${nv}`);
    }

    addKey(k) {
      const clean = String(k || '').trim();
      if (!clean) return { ok: false, msg: 'Enter a non-empty key.' };
      if (this.keys.includes(clean)) return { ok: false, msg: `Key "${clean}" already on ring.` };
      this.keys.push(clean);
      const st = this.getState();
      const rec = st.keyMap.find((x) => x.key === clean);
      this.lastMove = {
        reason: `Added key "${clean}" → ${rec ? rec.nodeId : 'N/A'} (0 existing keys moved)`,
        moved: 0,
        total: this.keys.length,
        pct: 0,
        naiveMoved: 0,
        naivePct: 0
      };
      return { ok: true, key: clean, owner: rec ? rec.nodeId : null };
    }

    removeKey(k) {
      this.keys = this.keys.filter((x) => x !== k);
    }

    getState() {
      const pts = this._ringPoints();
      const counts = {};
      const keyGroups = {};
      this.nodes.forEach((n) => { counts[n.id] = 0; keyGroups[n.id] = []; });

      const keyMap = this.keys.map((k) => {
        const deg = hashToDeg(k);
        let owner = pts[0];
        for (let i = 0; i < pts.length; i++) {
          if (pts[i].deg >= deg) { owner = pts[i]; break; }
        }
        if (owner) {
          counts[owner.nodeId] = (counts[owner.nodeId] || 0) + 1;
          keyGroups[owner.nodeId].push(k);
        }
        return { key: k, deg, nodeId: owner ? owner.nodeId : '—', color: owner ? owner.color : '#94a3b8', via: owner ? owner.label : '—' };
      }).sort((a, b) => a.deg - b.deg);

      const vals = this.nodes.map((n) => counts[n.id] || 0);
      const min = vals.length ? Math.min(...vals) : 0;
      const max = vals.length ? Math.max(...vals) : 0;
      const ideal = this.nodes.length ? this.keys.length / this.nodes.length : 0;
      const variance = vals.length ? vals.reduce((acc, v) => acc + Math.pow(v - ideal, 2), 0) / vals.length : 0;
      const stdDev = Math.sqrt(variance);
      const skewPct = ideal > 0 ? ((max - ideal) / ideal) * 100 : 0;

      return {
        vnodes: this.vnodes,
        nodes: this.nodes.map((n) => ({ ...n, count: counts[n.id] || 0, keys: keyGroups[n.id] || [] })),
        ringPoints: pts,
        keyMap,
        metrics: { min, max, ideal, stdDev, skewPct, totalKeys: this.keys.length, totalVnodes: pts.length },
        lastMove: this.lastMove
      };
    }
  }

  /* ==========================================================================
     3. RATE LIMITER LAB (5 ALGORITHMS)
     ========================================================================== */
  const RATE_LIMIT_TRADEOFFS = [
    { id: 'token', name: 'Token Bucket', memory: 'O(1) / user', burst: 'Allows bursts up to capacity', accuracy: 'Smooth avg rate', pros: 'Simple, burst-friendly, Stripe/AWS standard', cons: '2 params to tune (capacity + refill)' },
    { id: 'leaky', name: 'Leaky Bucket', memory: 'O(1) / user', burst: 'Smooths bursts (drops overflow)', accuracy: 'Strict constant outflow', pros: 'Protects fragile downstream DBs', cons: 'Adds queueing latency; slow burst recovery' },
    { id: 'fixed', name: 'Fixed Window Counter', memory: 'O(1) / user', burst: '2× spike at window boundary!', accuracy: 'Low at edges', pros: 'Ultra-cheap Redis INCR + EXPIRE', cons: 'Boundary burst problem' },
    { id: 'slidingLog', name: 'Sliding Window Log', memory: 'O(limit) / user', burst: 'No boundary spike', accuracy: 'Exact', pros: '100% accurate rolling enforcement', cons: 'High RAM if limit is large (Redis ZSET)' },
    { id: 'slidingCounter', name: 'Sliding Window Counter', memory: 'O(1) / user', burst: 'Smooths boundary spike', accuracy: 'Very good (~99%)', pros: 'Near-exact with tiny memory (Cloudflare)', cons: 'Assumes prior window was evenly spaced' }
  ];

  class RateLimiterLab {
    constructor() {
      this.algo = 'token';
      this.limit = 5;
      this.windowSec = 10;
      this.refillRate = 1; // tokens/sec or leak req/sec
      this.reset();
    }

    configure({ algo, limit, windowSec, refillRate }) {
      if (algo && algo !== this.algo) {
        this.algo = algo;
        this.reset();
        return;
      }
      if (limit !== undefined) this.limit = Math.max(1, Math.min(20, Math.round(Number(limit) || 5)));
      if (windowSec !== undefined) this.windowSec = Math.max(2, Math.min(60, Math.round(Number(windowSec) || 10)));
      if (refillRate !== undefined) this.refillRate = Math.max(0.5, Math.min(10, Number(refillRate) || 1));
      if (this.tokens > this.limit) this.tokens = this.limit;
      if (this.queue > this.limit) this.queue = this.limit;
    }

    reset() {
      this.time = 0;
      this.tokens = this.limit;
      this.queue = 0;
      this.fixedWindowStart = 0;
      this.fixedCount = 0;
      this.logTimestamps = [];
      this.swWindowStart = 0;
      this.swCurrCount = 0;
      this.swPrevCount = 0;
      this.allowed = 0;
      this.blocked = 0;
      this.seq = 0;
      this.events = []; // { id, t, ok, code, detail }
      this.buckets = []; // per-second chart bins
    }

    _recordBucket(t, ok) {
      const sec = Math.floor(t);
      let b = this.buckets.find((x) => x.sec === sec);
      if (!b) {
        b = { sec, ok: 0, err: 0 };
        this.buckets.push(b);
        if (this.buckets.length > 24) this.buckets.shift();
      }
      if (ok) b.ok++; else b.err++;
    }

    advance(sec) {
      const dt = Math.max(0, Number(sec) || 0);
      if (dt === 0) return;
      this.time = +(this.time + dt).toFixed(2);

      // Token bucket refill
      this.tokens = Math.min(this.limit, +(this.tokens + dt * this.refillRate).toFixed(2));
      // Leaky bucket drain
      this.queue = Math.max(0, +(this.queue - dt * this.refillRate).toFixed(2));
      // Fixed window rollover
      if (this.time - this.fixedWindowStart >= this.windowSec) {
        const jumps = Math.floor((this.time - this.fixedWindowStart) / this.windowSec);
        this.fixedWindowStart = +(this.fixedWindowStart + jumps * this.windowSec).toFixed(2);
        this.fixedCount = 0;
      }
      // Sliding window log prune
      this.logTimestamps = this.logTimestamps.filter((ts) => this.time - ts < this.windowSec);
      // Sliding window counter rollover
      if (this.time - this.swWindowStart >= this.windowSec) {
        const jumps = Math.floor((this.time - this.swWindowStart) / this.windowSec);
        this.swPrevCount = jumps === 1 ? this.swCurrCount : 0;
        this.swCurrCount = 0;
        this.swWindowStart = +(this.swWindowStart + jumps * this.windowSec).toFixed(2);
      }

      this.events.unshift({
        id: ++this.seq,
        t: this.time,
        ok: null,
        code: 'TICK',
        detail: `Clock advanced +${dt}s → t=${this.time}s`
      });
      if (this.events.length > 32) this.events.pop();
    }

    send(count = 1) {
      const n = Math.max(1, Math.round(count));
      const results = [];
      for (let i = 0; i < n; i++) {
        let ok = false;
        let detail = '';

        if (this.algo === 'token') {
          if (this.tokens >= 1) {
            this.tokens = +(this.tokens - 1).toFixed(2);
            ok = true;
            detail = `Consumed 1 token (${this.tokens.toFixed(1)}/${this.limit} left)`;
          } else {
            ok = false;
            detail = `Bucket empty (${this.tokens.toFixed(1)}/${this.limit}) → wait ${(1 / this.refillRate).toFixed(1)}s`;
          }
        } else if (this.algo === 'leaky') {
          if (this.queue + 1 <= this.limit) {
            this.queue = +(this.queue + 1).toFixed(2);
            ok = true;
            detail = `Queued in bucket (${this.queue.toFixed(1)}/${this.limit}) — drains ${this.refillRate}/s`;
          } else {
            ok = false;
            detail = `Bucket overflow (${this.queue.toFixed(1)}/${this.limit}) → dropped`;
          }
        } else if (this.algo === 'fixed') {
          if (this.time - this.fixedWindowStart >= this.windowSec) {
            this.fixedWindowStart = this.time;
            this.fixedCount = 0;
          }
          if (this.fixedCount < this.limit) {
            this.fixedCount++;
            ok = true;
            detail = `Window [${this.fixedWindowStart}–${this.fixedWindowStart + this.windowSec}s]: ${this.fixedCount}/${this.limit}`;
          } else {
            ok = false;
            const retry = Math.max(0, this.windowSec - (this.time - this.fixedWindowStart)).toFixed(1);
            detail = `Window limit hit (${this.fixedCount}/${this.limit}) → retry in ${retry}s`;
          }
        } else if (this.algo === 'slidingLog') {
          this.logTimestamps = this.logTimestamps.filter((ts) => this.time - ts < this.windowSec);
          if (this.logTimestamps.length < this.limit) {
            this.logTimestamps.push(this.time);
            ok = true;
            detail = `Rolling log [${Math.max(0, this.time - this.windowSec).toFixed(1)}–${this.time}s]: ${this.logTimestamps.length}/${this.limit}`;
          } else {
            ok = false;
            const oldest = this.logTimestamps[0];
            const retry = Math.max(0, this.windowSec - (this.time - oldest)).toFixed(1);
            detail = `Exact log full (${this.logTimestamps.length}/${this.limit}) → retry in ${retry}s`;
          }
        } else if (this.algo === 'slidingCounter') {
          const elapsed = this.time - this.swWindowStart;
          if (elapsed >= this.windowSec) {
            const jumps = Math.floor(elapsed / this.windowSec);
            this.swPrevCount = jumps === 1 ? this.swCurrCount : 0;
            this.swCurrCount = 0;
            this.swWindowStart = +(this.swWindowStart + jumps * this.windowSec).toFixed(2);
          }
          const frac = Math.min(1, Math.max(0, (this.time - this.swWindowStart) / this.windowSec));
          const prevWeight = 1 - frac;
          const est = this.swPrevCount * prevWeight + this.swCurrCount;
          if (est + 1 <= this.limit + 1e-9) {
            this.swCurrCount++;
            ok = true;
            detail = `Est=${(est + 1).toFixed(2)}/${this.limit} (prev:${this.swPrevCount}×${(prevWeight * 100).toFixed(0)}% + curr:${this.swCurrCount})`;
          } else {
            ok = false;
            detail = `Weighted est=${est.toFixed(2)} + 1 > ${this.limit} (prev:${this.swPrevCount}×${(prevWeight * 100).toFixed(0)}% + curr:${this.swCurrCount})`;
          }
        }

        if (ok) this.allowed++; else this.blocked++;
        this._recordBucket(this.time, ok);
        const ev = { id: ++this.seq, t: this.time, ok, code: ok ? '200' : '429', detail };
        this.events.unshift(ev);
        if (this.events.length > 32) this.events.pop();
        results.push(ev);
      }
      return results;
    }

    getState() {
      const frac = Math.min(1, Math.max(0, (this.time - this.swWindowStart) / this.windowSec));
      const swPrevWeight = 1 - frac;
      const swEstimated = +(this.swPrevCount * swPrevWeight + this.swCurrCount).toFixed(2);
      return {
        algo: this.algo,
        limit: this.limit,
        windowSec: this.windowSec,
        refillRate: this.refillRate,
        time: this.time,
        tokens: this.tokens,
        queue: this.queue,
        fixedWindowStart: this.fixedWindowStart,
        fixedCount: this.fixedCount,
        logTimestamps: this.logTimestamps.slice(),
        swWindowStart: this.swWindowStart,
        swPrevCount: this.swPrevCount,
        swCurrCount: this.swCurrCount,
        swPrevWeight,
        swEstimated,
        allowed: this.allowed,
        blocked: this.blocked,
        events: this.events.slice(),
        buckets: this.buckets.slice()
      };
    }
  }

  /* ==========================================================================
     4. LOAD BALANCER & HEALTH CHECK LAB
     ========================================================================== */
  class LoadBalancerLab {
    constructor() {
      this.algo = 'RR';
      this.clientIp = '203.0.113.42';
      this.reset();
    }

    reset() {
      this.rrIdx = 0;
      this.seq = 0;
      this.servers = [
        { id: 'app-1', region: 'us-east-1a', weight: 3, healthy: true, active: 0, total: 0, curWeight: 0 },
        { id: 'app-2', region: 'us-east-1b', weight: 2, healthy: true, active: 0, total: 0, curWeight: 0 },
        { id: 'app-3', region: 'us-east-1c', weight: 1, healthy: true, active: 0, total: 0, curWeight: 0 },
        { id: 'app-4', region: 'us-west-2a', weight: 1, healthy: true, active: 0, total: 0, curWeight: 0 }
      ];
      this.dropped = 0;
      this.log = [];
    }

    toggleHealth(id) {
      const s = this.servers.find((x) => x.id === id);
      if (!s) return;
      s.healthy = !s.healthy;
      if (!s.healthy) s.curWeight = 0;
      this._pushLog(`${s.id} marked ${s.healthy ? 'HEALTHY (back in rotation)' : 'UNHEALTHY (health check failed → drained)'}`, s.healthy ? 'ok' : 'err');
    }

    setWeight(id, w) {
      const s = this.servers.find((x) => x.id === id);
      if (!s) return;
      s.weight = Math.max(1, Math.min(10, Math.round(Number(w) || 1)));
    }

    _pushLog(msg, kind = 'info') {
      this.log.unshift({ id: ++this.seq, msg, kind });
      if (this.log.length > 20) this.log.pop();
    }

    _pickServer(ip) {
      const pool = this.servers.filter((s) => s.healthy);
      if (pool.length === 0) return { server: null, reason: '503 Service Unavailable — all backends unhealthy!' };

      if (this.algo === 'RR') {
        const s = pool[this.rrIdx % pool.length];
        this.rrIdx++;
        return { server: s, reason: `Round Robin index → ${s.id}` };
      }

      if (this.algo === 'WRR') {
        // Smooth Weighted Round Robin (Nginx algorithm)
        const totalW = pool.reduce((sum, s) => sum + s.weight, 0);
        let best = pool[0];
        pool.forEach((s) => {
          s.curWeight += s.weight;
          if (s.curWeight > best.curWeight) best = s;
        });
        best.curWeight -= totalW;
        return { server: best, reason: `Smooth WRR (w=${best.weight}/${totalW}) → ${best.id}` };
      }

      if (this.algo === 'LC') {
        let best = pool[0];
        pool.forEach((s) => {
          if (s.active < best.active || (s.active === best.active && s.total < best.total)) best = s;
        });
        return { server: best, reason: `Least Connections (active=${best.active}) → ${best.id}` };
      }

      // IP Hash
      const h = fnv1a32(ip || this.clientIp);
      const s = pool[h % pool.length];
      return { server: s, reason: `hash("${ip || this.clientIp}") % ${pool.length} = ${h % pool.length} → ${s.id}` };
    }

    send(count = 1, ip) {
      const useIp = ip !== undefined ? String(ip).trim() : this.clientIp;
      if (ip !== undefined) this.clientIp = useIp || '10.0.0.1';
      for (let i = 0; i < count; i++) {
        const { server, reason } = this._pickServer(this.clientIp);
        if (!server) {
          this.dropped++;
          this._pushLog(`503 ${reason}`, 'err');
        } else {
          server.active++;
          server.total++;
          this._pushLog(`200 ${reason}`, 'ok');
        }
      }
    }

    drain(amount = 2) {
      let drained = 0;
      for (let i = 0; i < amount; i++) {
        const busy = this.servers.filter((s) => s.active > 0).sort((a, b) => b.active - a.active);
        if (!busy.length) break;
        busy[0].active--;
        drained++;
      }
      if (drained > 0) this._pushLog(`Completed & drained ${drained} in-flight request(s)`, 'info');
      return drained;
    }

    getState() {
      const total = this.servers.reduce((a, s) => a + s.total, 0);
      const active = this.servers.reduce((a, s) => a + s.active, 0);
      const healthyCount = this.servers.filter((s) => s.healthy).length;
      return {
        algo: this.algo,
        clientIp: this.clientIp,
        servers: this.servers.map((s) => ({ ...s })),
        total, active, healthyCount, dropped: this.dropped,
        log: this.log.slice()
      };
    }
  }

  /* ==========================================================================
     5. CACHING STRATEGIES & EVICTION LAB
     ========================================================================== */
  const CACHE_PATTERNS = [
    {
      id: 'cache-aside',
      name: 'Cache-Aside (Lazy Loading)',
      writeCost: 'Low (app writes DB, invalidates cache)',
      readMissCost: 'High (3 hops: cache miss → DB → cache set)',
      consistency: 'Eventual (stale until TTL/invalidation)',
      failure: 'Cache down? Falls back to DB (watch for stampede!)',
      useCase: 'Default for 90% of read-heavy web apps (user profiles, feeds).',
      steps: [
        { label: 'App → Cache', desc: 'Application checks Redis first for key "user:42".', active: ['app', 'cache'] },
        { label: 'Cache MISS → DB', desc: 'Miss! App queries PostgreSQL directly.', active: ['app', 'db'] },
        { label: 'DB → App → Cache', desc: 'App populates Redis with TTL=300s and returns response.', active: ['app', 'cache', 'db'] },
        { label: 'On Write: Invalidate', desc: 'Update DB first, then DEL "user:42" (avoid setting stale value under race!).', active: ['app', 'db', 'cache'] }
      ]
    },
    {
      id: 'read-through',
      name: 'Read-Through Cache',
      writeCost: 'N/A (often paired with Write-Through)',
      readMissCost: 'High on cold miss (cache fetches DB transparently)',
      consistency: 'Eventual (bounded by TTL)',
      failure: 'Cache sits in critical read path; requires HA cluster.',
      useCase: 'ORM/library-managed caches (DAX for DynamoDB, Caffeine loading cache).',
      steps: [
        { label: 'App → Cache Provider', desc: 'App only talks to cache layer — cleaner app code.', active: ['app', 'cache'] },
        { label: 'Cache → DB (on miss)', desc: 'Cache itself loads missing record from DB.', active: ['cache', 'db'] },
        { label: 'Cache Stores & Returns', desc: 'Entry cached locally; subsequent reads hit RAM in <1ms.', active: ['app', 'cache'] },
        { label: 'Warm Hit Path', desc: 'Zero DB queries until TTL expires or eviction happens.', active: ['app', 'cache'] }
      ]
    },
    {
      id: 'write-through',
      name: 'Write-Through',
      writeCost: 'Higher (sync write to BOTH cache + DB)',
      readMissCost: 'Low (writes are already warm in cache)',
      consistency: 'Strong between cache & DB',
      failure: 'If cache or DB fails mid-write, need retry/tx coordination.',
      useCase: 'Low-latency reads of freshly written data (inventory, balances, configs).',
      steps: [
        { label: 'App → Cache', desc: 'Application sends write directly to cache layer.', active: ['app', 'cache'] },
        { label: 'Cache → DB (sync)', desc: 'Cache synchronously persists write to DB before returning.', active: ['cache', 'db'] },
        { label: 'ACK → App', desc: 'Both cache & DB match — zero stale window!', active: ['app', 'cache', 'db'] },
        { label: 'Fast Next Read', desc: 'Immediate read hits cache without cold-miss penalty.', active: ['app', 'cache'] }
      ]
    },
    {
      id: 'write-back',
      name: 'Write-Back (Write-Behind)',
      writeCost: 'Ultra-low (ACK after RAM write only!)',
      readMissCost: 'Low (hot writes sit in cache)',
      consistency: 'Eventual (DB lags behind cache)',
      failure: 'RISK: Node crash before flush = DATA LOSS unless WAL/replicated!',
      useCase: 'High-throughput counters, likes, analytics, SSD write coalescing.',
      steps: [
        { label: 'App → Cache (ACK!)', desc: 'App writes to cache and returns immediately (<1ms).', active: ['app', 'cache'] },
        { label: 'Dirty Buffer Queue', desc: 'Cache batches multiple updates to same key (write coalescing).', active: ['cache'] },
        { label: 'Async Flush → DB', desc: 'Background worker flushes dirty entries to DB in bulk.', active: ['cache', 'db'] },
        { label: 'Trade-off: Durability', desc: 'Fastest writes, but requires AOF/replication to prevent loss.', active: ['cache', 'db'] }
      ]
    }
  ];

  class CachingLab {
    constructor() {
      this.policy = 'LRU';
      this.capacity = 4;
      this.patternId = 'cache-aside';
      this.patternStep = 0;
      this.reset();
    }

    reset() {
      this.items = []; // { key, freq, lastUsed } ordered MRU (index 0) -> LRU (end)
      this.clock = 0;
      this.hits = 0;
      this.misses = 0;
      this.evictions = 0;
      this.log = [];
    }

    setPolicy(policy) {
      if (policy !== 'LRU' && policy !== 'LFU') return;
      this.policy = policy;
      this.reset();
    }

    setCapacity(cap) {
      this.capacity = Math.max(3, Math.min(6, Math.round(Number(cap) || 4)));
      while (this.items.length > this.capacity) {
        this._evictOne();
      }
    }

    _evictOne() {
      if (!this.items.length) return null;
      let victimIdx = this.items.length - 1;
      if (this.policy === 'LFU') {
        let minFreq = Infinity;
        let oldest = Infinity;
        this.items.forEach((it, idx) => {
          if (it.freq < minFreq || (it.freq === minFreq && it.lastUsed < oldest)) {
            minFreq = it.freq;
            oldest = it.lastUsed;
            victimIdx = idx;
          }
        });
      }
      const [evicted] = this.items.splice(victimIdx, 1);
      this.evictions++;
      return evicted;
    }

    access(rawKey) {
      const key = String(rawKey || '').trim().toUpperCase();
      if (!key) return null;
      this.clock++;
      const idx = this.items.findIndex((it) => it.key === key);
      if (idx !== -1) {
        this.hits++;
        const [item] = this.items.splice(idx, 1);
        item.freq++;
        item.lastUsed = this.clock;
        this.items.unshift(item);
        this.log.unshift({ kind: 'hit', msg: `HIT  "${key}" (freq=${item.freq}) → moved to MRU head` });
        if (this.log.length > 18) this.log.pop();
        return { hit: true, key, evicted: null };
      }

      this.misses++;
      let evicted = null;
      if (this.items.length >= this.capacity) {
        evicted = this._evictOne();
      }
      this.items.unshift({ key, freq: 1, lastUsed: this.clock });
      const evMsg = evicted ? ` (evicted "${evicted.key}"${this.policy === 'LFU' ? ` freq=${evicted.freq}` : ''})` : '';
      this.log.unshift({ kind: 'miss', msg: `MISS "${key}" → loaded from DB${evMsg}` });
      if (this.log.length > 18) this.log.pop();
      return { hit: false, key, evicted: evicted ? evicted.key : null };
    }

    getState() {
      const total = this.hits + this.misses;
      const hitRate = total > 0 ? (this.hits / total) * 100 : 0;
      // Display order: for LFU sort visual highlight of next victim
      let nextVictimKey = null;
      if (this.items.length >= this.capacity) {
        if (this.policy === 'LRU') {
          nextVictimKey = this.items[this.items.length - 1].key;
        } else {
          let v = this.items[0];
          this.items.forEach((it) => {
            if (it.freq < v.freq || (it.freq === v.freq && it.lastUsed < v.lastUsed)) v = it;
          });
          nextVictimKey = v.key;
        }
      }
      return {
        policy: this.policy,
        capacity: this.capacity,
        items: this.items.map((x) => ({ ...x })),
        hits: this.hits,
        misses: this.misses,
        evictions: this.evictions,
        hitRate,
        nextVictimKey,
        patternId: this.patternId,
        patternStep: this.patternStep,
        log: this.log.slice()
      };
    }
  }

  /* ==========================================================================
     6. EVENT STREAMING & KAFKA TOPIC LAB
     ========================================================================== */
  class KafkaLab {
    constructor() {
      this.partitionCount = 3;
      this.reset();
    }

    reset(partitionCount) {
      if (partitionCount) this.partitionCount = partitionCount === 4 ? 4 : 3;
      this.rrCursor = 0;
      this.msgSeq = 1;
      this.partitions = Array.from({ length: this.partitionCount }, (_, i) => ({
        id: i,
        messages: [], // { offset, key, value, poison, ts }
        committedOffset: 0,
        assignedConsumer: null
      }));
      this.consumers = [{ id: 'C1', active: true }, { id: 'C2', active: true }];
      this.dlq = [];
      this.log = [];
      this._rebalance('Initial consumer group formed');
      // Seed a few sample events so the UI immediately looks alive
      this.publish('order:101', 'OrderCreated $49', false);
      this.publish('order:202', 'OrderCreated $120', false);
      this.publish('order:101', 'PaymentCaptured', false);
      this.publish('', 'MetricsHeartbeat', false);
    }

    _rebalance(reason) {
      const n = this.consumers.length;
      this.partitions.forEach((p, idx) => {
        p.assignedConsumer = n > 0 ? this.consumers[idx % n].id : null;
      });
      if (reason) this._addLog(`REBALANCE: ${reason} (${this.partitionCount}P across ${n}C)`, 'warn');
    }

    _addLog(msg, kind = 'info') {
      this.log.unshift({ msg, kind });
      if (this.log.length > 18) this.log.pop();
    }

    addConsumer() {
      if (this.consumers.length >= 5) return { ok: false, msg: 'Max 5 consumers in group.' };
      let idx = 1;
      while (this.consumers.some((c) => c.id === `C${idx}`)) idx++;
      const c = { id: `C${idx}`, active: true };
      this.consumers.push(c);
      this._rebalance(`${c.id} joined group`);
      return { ok: true, id: c.id };
    }

    removeConsumer() {
      if (this.consumers.length <= 0) return { ok: false, msg: 'No consumers left.' };
      const rem = this.consumers.pop();
      this._rebalance(`${rem.id} left group`);
      return { ok: true, id: rem.id };
    }

    setPartitions(n) {
      const target = n === 4 ? 4 : 3;
      if (target === this.partitionCount) return;
      this.reset(target);
    }

    publish(key, value, isPoison = false) {
      const k = String(key || '').trim();
      const v = String(value || `event-${this.msgSeq}`).trim();
      let pid;
      let route;
      if (k) {
        pid = fnv1a32(k) % this.partitionCount;
        route = `hash("${k}")%${this.partitionCount}`;
      } else {
        pid = this.rrCursor % this.partitionCount;
        this.rrCursor++;
        route = 'round-robin';
      }
      const p = this.partitions[pid];
      const msg = {
        offset: p.messages.length,
        key: k || '(null)',
        value: isPoison ? `POISON: ${v}` : v,
        poison: !!isPoison,
        seq: this.msgSeq++
      };
      p.messages.push(msg);
      this._addLog(`PRODUCE P${pid}@${msg.offset} [${route}] ${msg.value}`, isPoison ? 'err' : 'ok');
      return { partition: pid, offset: msg.offset };
    }

    consumeBatch(maxPerPartition = 1) {
      if (this.consumers.length === 0) {
        this._addLog('No active consumers! Lag continues to build.', 'warn');
        return { consumed: 0, dlqMoved: 0 };
      }
      let consumed = 0;
      let dlqMoved = 0;
      this.partitions.forEach((p) => {
        if (!p.assignedConsumer) return;
        for (let i = 0; i < maxPerPartition; i++) {
          if (p.committedOffset >= p.messages.length) break;
          const m = p.messages[p.committedOffset];
          p.committedOffset++;
          if (m.poison) {
            this.dlq.unshift({ partition: p.id, offset: m.offset, key: m.key, value: m.value, consumer: p.assignedConsumer, reason: 'Schema/deserialization failed after 3 retries' });
            dlqMoved++;
            this._addLog(`DLQ ← ${p.assignedConsumer} routed P${p.id}@${m.offset} after 3 retries`, 'err');
          } else {
            consumed++;
            this._addLog(`COMMIT ${p.assignedConsumer} processed P${p.id}@${m.offset} (${m.key})`, 'info');
          }
        }
      });
      if (consumed === 0 && dlqMoved === 0) this._addLog('All assigned partitions caught up (lag = 0).', 'info');
      return { consumed, dlqMoved };
    }

    getState() {
      const totalLag = this.partitions.reduce((sum, p) => sum + (p.messages.length - p.committedOffset), 0);
      const idleConsumers = this.consumers.filter((c) => !this.partitions.some((p) => p.assignedConsumer === c.id)).map((c) => c.id);
      return {
        partitionCount: this.partitionCount,
        partitions: this.partitions.map((p) => ({
          id: p.id,
          leo: p.messages.length,
          committedOffset: p.committedOffset,
          lag: p.messages.length - p.committedOffset,
          assignedConsumer: p.assignedConsumer,
          messages: p.messages.slice(-8)
        })),
        consumers: this.consumers.slice(),
        idleConsumers,
        totalLag,
        dlq: this.dlq.slice(),
        log: this.log.slice()
      };
    }
  }

  /* ==========================================================================
     7. CAP, PACELC & RAFT QUORUM LAB
     ========================================================================== */
  function computeQuorum(N, W, R) {
    const n = Math.max(1, Math.min(9, Math.round(Number(N) || 5)));
    const w = Math.max(1, Math.min(n, Math.round(Number(W) || 3)));
    const r = Math.max(1, Math.min(n, Math.round(Number(R) || 3)));
    const strong = (w + r) > n;
    const writeFaultTol = n - w;
    const readFaultTol = n - r;
    const overlap = Math.max(0, w + r - n);
    let profile = 'Eventual (AP-leaning)';
    if (strong && w === n) profile = 'Write-All / Fast Reads (low write availability)';
    else if (strong && r === n) profile = 'Fast Writes / Read-All (low read availability)';
    else if (strong) profile = 'Strong Quorum Overlap (Balanced CP)';
    return { N: n, W: w, R: r, strong, overlap, writeFaultTol, readFaultTol, profile };
  }

  class RaftQuorumLab {
    constructor() {
      this.reset();
    }

    reset() {
      this.term = 1;
      this.partitioned = false;
      this.nodes = [
        { id: 'N1', up: true, role: 'LEADER', zone: 'A', log: ['SET x=1'], commitIdx: 0 },
        { id: 'N2', up: true, role: 'FOLLOWER', zone: 'A', log: ['SET x=1'], commitIdx: 0 },
        { id: 'N3', up: true, role: 'FOLLOWER', zone: 'B', log: ['SET x=1'], commitIdx: 0 },
        { id: 'N4', up: true, role: 'FOLLOWER', zone: 'B', log: ['SET x=1'], commitIdx: 0 },
        { id: 'N5', up: true, role: 'FOLLOWER', zone: 'B', log: ['SET x=1'], commitIdx: 0 }
      ];
      this.entrySeq = 2;
      this.trace = ['Term 1: N1 elected leader with 5/5 votes. Majority quorum = ⌊5/2⌋+1 = 3.'];
    }

    _log(msg) {
      this.trace.unshift(msg);
      if (this.trace.length > 20) this.trace.pop();
    }

    _reachable(zone) {
      return this.nodes.filter((n) => n.up && (!this.partitioned || n.zone === zone));
    }

    toggleNode(id) {
      const n = this.nodes.find((x) => x.id === id);
      if (!n) return;
      n.up = !n.up;
      if (!n.up) {
        const wasLeader = n.role === 'LEADER';
        n.role = 'DOWN';
        this._log(`${n.id} crashed (DOWN).${wasLeader ? ' Trigger Leader Election to recover!' : ''}`);
      } else {
        n.role = 'FOLLOWER';
        this._log(`${n.id} recovered (UP) as FOLLOWER in Zone ${n.zone}.`);
      }
    }

    togglePartition() {
      this.partitioned = !this.partitioned;
      if (this.partitioned) {
        this._log('NETWORK PARTITION! Zone A [N1,N2] isolated from Zone B [N3,N4,N5]. Zone A has only 2 nodes (<3 quorum!).');
        // Keep N1 leader label visible as stale minority leader to teach split-brain!
        if (this.nodes.filter((n) => n.zone === 'B' && n.up).length >= 3) {
          this.triggerElection('B');
        }
      } else {
        this._log('NETWORK HEALED! All UP nodes reconnect; highest term leader wins.');
        // Demote lower-term / duplicate leaders cleanly
        const leaders = this.nodes.filter((n) => n.up && n.role === 'LEADER');
        if (leaders.length > 1) {
          leaders.forEach((l) => { l.role = 'FOLLOWER'; });
          const winner = leaders.find((l) => l.zone === 'B') || leaders[0];
          winner.role = 'LEADER';
          this._log(`Split-brain resolved: ${winner.id} retained leadership (higher term ${this.term}); stale leader stepped down.`);
        }
      }
    }

    triggerElection(targetZone) {
      const zone = this.partitioned ? (targetZone || 'B') : 'A';
      const reach = this._reachable(zone);
      this.term++;
      if (reach.length === 0) {
        this._log(`Term ${this.term}: No UP nodes in ${this.partitioned ? `Zone ${zone}` : 'cluster'} — election failed.`);
        return { ok: false, votes: 0, leader: null };
      }
      // Demote leaders in reachable set only
      reach.forEach((n) => { n.role = 'FOLLOWER'; });
      const candidate = reach[0];
      const votes = reach.length;
      if (votes >= 3) {
        candidate.role = 'LEADER';
        this._log(`Term ${this.term}: ${candidate.id} won election with ${votes}/5 votes (≥3 quorum) → LEADER!`);
        return { ok: true, votes, leader: candidate.id };
      } else {
        candidate.role = 'CANDIDATE';
        this._log(`Term ${this.term}: ${candidate.id} got only ${votes}/5 votes (<3 quorum) — CANNOT elect leader!`);
        return { ok: false, votes, leader: null };
      }
    }

    appendEntry(cmdText, sideZone) {
      const cmd = String(cmdText || `SET k=${this.entrySeq}`).trim();
      const zone = this.partitioned ? (sideZone || 'B') : (this.nodes.find((n) => n.role === 'LEADER' && n.up)?.zone || 'A');
      const reach = this._reachable(zone);
      if (reach.length === 0) {
        this._log(`WRITE "${cmd}" REJECTED: no reachable nodes.`);
        return { ok: false, acks: 0 };
      }
      const leader = reach.find((n) => n.role === 'LEADER');
      if (!leader && !this.partitioned) {
        this._log(`WRITE "${cmd}" REJECTED: no active LEADER. Run election first.`);
        return { ok: false, acks: 0 };
      }
      if (reach.length >= 3) {
        reach.forEach((n) => {
          n.log.push(cmd);
          n.commitIdx = n.log.length - 1;
        });
        this.entrySeq++;
        this._log(`WRITE "${cmd}" COMMITTED on ${this.partitioned ? `Zone ${zone}` : 'cluster'} (${reach.length}/5 acks ≥ 3 quorum).`);
        return { ok: true, acks: reach.length };
      } else {
        // Minority side rejects commit (CP safety!)
        this._log(`WRITE "${cmd}" BLOCKED on Zone ${zone}: only ${reach.length}/5 nodes reachable (<3 quorum). CP prevents split-brain!`);
        return { ok: false, acks: reach.length };
      }
    }

    getState() {
      const upCount = this.nodes.filter((n) => n.up).length;
      const zoneAUp = this.nodes.filter((n) => n.zone === 'A' && n.up).length;
      const zoneBUp = this.nodes.filter((n) => n.zone === 'B' && n.up).length;
      const hasQuorum = this.partitioned ? (zoneAUp >= 3 || zoneBUp >= 3) : upCount >= 3;
      return {
        term: this.term,
        partitioned: this.partitioned,
        nodes: this.nodes.map((n) => ({ ...n, log: n.log.slice() })),
        upCount, zoneAUp, zoneBUp, hasQuorum,
        trace: this.trace.slice()
      };
    }
  }

  /* ==========================================================================
     8. RESILIENCE: CIRCUIT BREAKER & BACKOFF LAB
     ========================================================================== */
  class ResilienceLab {
    constructor() {
      this.failureThreshold = 3;
      this.successThreshold = 2;
      this.cooldownSec = 10;
      this.jitterSeed = 42;
      this.reset();
    }

    configure({ failureThreshold, successThreshold, cooldownSec }) {
      if (failureThreshold !== undefined) this.failureThreshold = Math.max(1, Math.min(8, Math.round(Number(failureThreshold) || 3)));
      if (successThreshold !== undefined) this.successThreshold = Math.max(1, Math.min(5, Math.round(Number(successThreshold) || 2)));
      if (cooldownSec !== undefined) this.cooldownSec = Math.max(2, Math.min(30, Math.round(Number(cooldownSec) || 10)));
    }

    reset() {
      this.state = 'CLOSED'; // CLOSED | OPEN | HALF-OPEN
      this.failures = 0;
      this.halfOpenSuccesses = 0;
      this.cooldownLeft = 0;
      this.stats = { ok: 0, fail: 0, rejected: 0 };
      this.log = ['Circuit initialized in CLOSED state (normal traffic flowing).'];
    }

    _push(msg) {
      this.log.unshift(msg);
      if (this.log.length > 20) this.log.pop();
    }

    send(isSuccess) {
      if (this.state === 'OPEN') {
        this.stats.rejected++;
        this._push(`FAST-FAIL (OPEN): rejected immediately without calling downstream (${this.cooldownLeft}s cooldown left).`);
        return 'REJECTED';
      }

      if (this.state === 'CLOSED') {
        if (isSuccess) {
          this.failures = 0;
          this.stats.ok++;
          this._push('200 OK (CLOSED): downstream healthy; failure counter reset to 0.');
        } else {
          this.failures++;
          this.stats.fail++;
          if (this.failures >= this.failureThreshold) {
            this.state = 'OPEN';
            this.cooldownLeft = this.cooldownSec;
            this._push(`500 FAIL (${this.failures}/${this.failureThreshold}) → TRIPPED OPEN! Cooldown ${this.cooldownSec}s started.`);
          } else {
            this._push(`500 FAIL (CLOSED): failure ${this.failures}/${this.failureThreshold}.`);
          }
        }
        return isSuccess ? 'OK' : 'FAIL';
      }

      // HALF-OPEN probe
      if (isSuccess) {
        this.halfOpenSuccesses++;
        this.stats.ok++;
        if (this.halfOpenSuccesses >= this.successThreshold) {
          this.state = 'CLOSED';
          this.failures = 0;
          this.halfOpenSuccesses = 0;
          this._push(`PROBE OK (${this.successThreshold}/${this.successThreshold}) → RECOVERED to CLOSED!`);
        } else {
          this._push(`PROBE OK (HALF-OPEN): ${this.halfOpenSuccesses}/${this.successThreshold} needed to close.`);
        }
        return 'OK';
      } else {
        this.state = 'OPEN';
        this.halfOpenSuccesses = 0;
        this.cooldownLeft = this.cooldownSec;
        this.stats.fail++;
        this._push(`PROBE FAILED (HALF-OPEN) → RE-OPENED! Restarting ${this.cooldownSec}s cooldown.`);
        return 'FAIL';
      }
    }

    advance(sec) {
      const dt = Math.max(1, Math.round(Number(sec) || 5));
      if (this.state !== 'OPEN') {
        this._push(`Advanced +${dt}s (state ${this.state}; cooldown timer only ticks while OPEN).`);
        return;
      }
      this.cooldownLeft = Math.max(0, this.cooldownLeft - dt);
      if (this.cooldownLeft === 0) {
        this.state = 'HALF-OPEN';
        this.halfOpenSuccesses = 0;
        this._push(`Cooldown expired → HALF-OPEN! Sending limited probe requests.`);
      } else {
        this._push(`Advanced +${dt}s → ${this.cooldownLeft}s cooldown remaining.`);
      }
    }

    computeBackoff(baseMs = 200, capMs = 6400, attempts = 6, seed) {
      const rand = seededRand(seed !== undefined ? seed : this.jitterSeed);
      const rows = [];
      for (let i = 0; i < attempts; i++) {
        const exp = Math.min(capMs, baseMs * Math.pow(2, i));
        const fixed = baseMs * 2;
        // Simulate 5 concurrent clients retrying together
        const jitterSamples = Array.from({ length: 5 }, () => Math.round(rand() * exp));
        const jitterAvg = Math.round(jitterSamples.reduce((a, b) => a + b, 0) / jitterSamples.length);
        rows.push({
          attempt: i + 1,
          none: 0,
          fixed,
          exp,
          jitterAvg,
          jitterSamples
        });
      }
      return rows;
    }

    rerollJitter() {
      this.jitterSeed = (this.jitterSeed * 1103515245 + 12345) >>> 0;
    }

    getState() {
      return {
        state: this.state,
        failureThreshold: this.failureThreshold,
        successThreshold: this.successThreshold,
        cooldownSec: this.cooldownSec,
        cooldownLeft: this.cooldownLeft,
        failures: this.failures,
        halfOpenSuccesses: this.halfOpenSuccesses,
        stats: { ...this.stats },
        log: this.log.slice(),
        jitterSeed: this.jitterSeed
      };
    }
  }

  /* ==========================================================================
     9. REAL-WORLD ARCHITECTURE BLUEPRINTS (6 CASE STUDIES)
     ========================================================================== */
  const BLUEPRINTS = [
    {
      id: 'url-shortener',
      title: 'URL Shortener (Bitly / TinyURL)',
      scale: '100M writes/mo · 10B reads/mo · 100:1 R:W',
      summary: 'Generate short collision-free 7-char Base62 aliases (62⁷ ≈ 3.5 trillion IDs) with sub-20ms 302 redirects.',
      apis: [
        'POST /api/v1/urls  { long_url, custom_alias?, ttl? } → 201 { short_url }',
        'GET  /:code        → 302 Found (Location: long_url) or 301 for CDN-cached permanent'
      ],
      dataModel: 'urls(short_code PK, long_url TEXT, user_id, created_at, expires_at) — sharded by short_code hash; ~500 B/row.',
      bottlenecks: ['Hot viral links overwhelm a single DB shard', 'Unique ID generation contention across app nodes', 'Abuse/spam redirects & analytics write storms'],
      scaling: ['Snowflake / ZooKeeper key-range allocator (zero DB locks)', 'Redis LRU cache (80/20 rule) + CDN edge for 301s', 'Async Kafka pipeline for click analytics & geo stats'],
      tradeoffs: ['301 Moved Permanently: fastest (browser caches) but loses click analytics.', '302 Found: keeps analytics accurate but hits server/CDN each click.']
    },
    {
      id: 'rate-limiter',
      title: 'Distributed Rate Limiter',
      scale: '1M req/s global · <2ms overhead budget',
      summary: 'API Gateway middleware protecting microservices from noisy neighbors, DDoS, and runaway clients.',
      apis: [
        'Headers returned: X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset',
        '429 Too Many Requests + Retry-After: <seconds>'
      ],
      dataModel: 'Redis keys rl:{tier}:{user_id} with atomic Lua scripts (Token Bucket or Sliding Window Counter) + TTL auto-cleanup.',
      bottlenecks: ['Race conditions (GET then SET) under concurrency', 'Cross-region sync latency for global limits', 'Redis cluster failure taking down APIs'],
      scaling: ['Atomic Redis Lua scripts eliminate read-modify-write races', 'Local L1 in-memory batch sync + eventual Redis gossip', 'Consistent hashing across Redis shards + fail-open policy'],
      tradeoffs: ['Fail-open: keeps APIs alive if Redis dies, risks overload.', 'Fail-closed: protects DB strictly, hurts availability on cache outage.']
    },
    {
      id: 'chat',
      title: 'Real-Time Chat (WhatsApp / Slack)',
      scale: '500M DAU · 50B msgs/day · <100ms delivery',
      summary: 'Persistent full-duplex WebSockets with offline delivery queues, presence heartbeats, and end-to-end ordering.',
      apis: [
        'WSS /v1/chat  { type: "msg", conv_id, client_msg_id, body }',
        'GET /v1/conversations/:id/messages?before_seq=<id>&limit=50'
      ],
      dataModel: 'messages(conv_id PK, msg_seq SK, sender_id, body, status) in Cassandra/ScyllaDB (LSM-tree excels at sequential writes).',
      bottlenecks: ['Sticky stateful WebSocket servers (millions of TCP fds)', 'Group chat fan-out (1000+ members)', 'Presence heartbeat storms (last seen / online)'],
      scaling: ['Session router maps user_id → gateway_pod in Redis', 'Offline inbox queue + FCM/APNs push notifications', 'Snowflake/per-conversation monotonic sequence IDs for ordering'],
      tradeoffs: ['Small groups: push to all online member sockets immediately.', 'Giant channels (100K+): pull/subscribe via Kafka/pub-sub fan-out.']
    },
    {
      id: 'news-feed',
      title: 'News Feed (X / Instagram Hybrid)',
      scale: '300M DAU · 100K posts/s · 2M feed reads/s',
      summary: 'Hybrid push/pull fan-out delivers personalized timelines in <100ms without choking on celebrity accounts.',
      apis: [
        'POST /v1/posts   { media_ids, text } → 201 { post_id }',
        'GET  /v1/feed?cursor=<ts>&limit=20   → ranked post IDs hydrated from cache'
      ],
      dataModel: 'Graph DB/edges (follower_id → followee_id), Post store (post_id → payload), Feed Cache (Redis Sorted Set per user_id: post_id scored by ts).',
      bottlenecks: ['Celebrity problem: 50M followers × 1 tweet = 50M writes', 'Cold feed hydration joins across posts/users/likes', 'Stale deleted/edited posts in fan-out caches'],
      scaling: ['Fan-out on Write (push) for normal users (<10K followers)', 'Fan-out on Read (pull) & merge at read time for celebrities', 'Pre-rank top 200 items; hydrate user/post blobs via mget batching'],
      tradeoffs: ['Push: O(1) fast reads, expensive writes & extra RAM.', 'Pull: zero write amplification, slower & heavier read merges.']
    },
    {
      id: 'payments',
      title: 'Payments (Idempotency & Saga)',
      scale: 'Strict ACID ledger · zero double-charges',
      summary: 'Fault-tolerant payment orchestration across PSP, ledger, fraud, and wallet services using double-entry accounting.',
      apis: [
        'POST /v1/payments  Header: Idempotency-Key: <uuid>  { amount, currency, src, dst }',
        'GET  /v1/payments/:id → { status: PENDING | CAPTURED | FAILED | REFUNDED }'
      ],
      dataModel: 'ledger_entries(tx_id, account_id, debit, credit, balance_after) append-only + idempotency_keys(key PK, req_hash, resp_json, status).',
      bottlenecks: ['Network timeouts causing duplicate charge retries', 'Partial failures across Wallet, PSP, and Orders DB', 'Hot merchant ledger row lock contention'],
      scaling: ['Transactional Outbox pattern + Kafka guarantees event delivery', 'Saga orchestrator runs compensating refunds on downstream fail', 'Daily automated reconciliation jobs against external PSP settlements'],
      tradeoffs: ['2PC locks rows across DBs (slow, fragile on partition).', 'Saga + Idempotency: high availability with explicit compensating flows.']
    },
    {
      id: 'typeahead',
      title: 'Search Typeahead (Autocomplete)',
      scale: '100K QPS · <50ms p99 keystroke latency',
      summary: 'Serve top-5 prefix suggestions globally on every keystroke using in-memory Tries and offline aggregation.',
      apis: [
        'GET /v1/suggest?q=<prefix>&k=5  → ["system design", "system call", ...]',
        'Async: POST /v1/events/search_log → Kafka → Spark/Flink aggregator'
      ],
      dataModel: 'Prefix Trie nodes store precomputed top-K weighted queries (avoid traversing subtree at query time!); serialized snapshots on S3.',
      bottlenecks: ['Hot 1-char prefixes ("a", "s") hit every node', 'Mutating live Trie on every search causes lock stalls', 'Unicode/typo sensitivity & malicious spam queries'],
      scaling: ['Debounce client 150ms + browser/CDN cache 1-2 char prefixes', 'Build immutable Trie snapshots offline hourly; blue-green swap', 'Shard Trie by prefix range (a-g, h-p, q-z) with replicas'],
      tradeoffs: ['Live Trie updates: fresher trends, complex locking & bugs.', 'Periodic snapshots: blistering read speed, slight lag (fine for most apps).']
    }
  ];

  global.SysEngines = {
    fnv1a32,
    hashToDeg,
    fmtBytes,
    fmtNum,
    CAPACITY_PRESETS,
    computeCapacity,
    ConsistentHashRing,
    RATE_LIMIT_TRADEOFFS,
    RateLimiterLab,
    LoadBalancerLab,
    CACHE_PATTERNS,
    CachingLab,
    KafkaLab,
    computeQuorum,
    RaftQuorumLab,
    ResilienceLab,
    BLUEPRINTS
  };
})(window);
