/* ============================================================================
   System Design Studio — 18-Lesson Beginner-to-Expert Tutorial Curriculum
   No quizzes; hands-on links straight into the 9 live interactive labs.
   ============================================================================ */
(function (global) {
  'use strict';

  const TUTORIAL = [
    {
      id: 1, level: 'Beginner', lab: 'blueprints',
      title: 'How to Approach System Design Interviews',
      summary: 'A repeatable 4-step framework so you never freeze on an open-ended architecture prompt.',
      body: `
<p>Open-ended system design questions fail when candidates jump straight to "let's use Kafka and Kubernetes." Great engineers drive a structured conversation grounded in constraints and trade-offs.</p>
<h4>The 4-Step Framework (~45 minutes)</h4>
<ol>
  <li><strong>Clarify Scope & Requirements (5 min):</strong> Separate <em>functional</em> requirements (what users do) from <em>non-functional</em> (scale, p99 latency, availability vs consistency, compliance).</li>
  <li><strong>Back-of-the-Envelope Math (5 min):</strong> Estimate QPS, bandwidth, storage, and cache RAM to identify the real bottleneck before drawing boxes.</li>
  <li><strong>High-Level Design & APIs (15 min):</strong> Sketch core endpoints, database schema, and the happy-path request flow from client → LB → service → cache/DB.</li>
  <li><strong>Deep Dives & Bottlenecks (20 min):</strong> Pick 2–3 hardest problems (hot keys, split-brain, fan-out, idempotency, failover) and defend explicit trade-offs.</li>
</ol>
<pre>Golden Rule: Every box in your diagram must earn its rent.
Don't add a queue, shard, or microservice until you name the bottleneck it solves.</pre>
<div class="callout"><strong>Interview Tip:</strong> Say the downside of every choice you make ("Redis cuts read latency to &lt;1ms, at the cost of eventual consistency and cache invalidation complexity").</div>`
    },
    {
      id: 2, level: 'Beginner', lab: 'capacity',
      title: 'Scaling Fundamentals (Vertical vs Horizontal)',
      summary: 'Know when a bigger box beats a cluster — and what stateless design unlocks.',
      body: `
<p>There are two primary ways to handle growing traffic:</p>
<ul>
  <li><strong>Vertical Scaling (Scale Up):</strong> Upgrade CPU, RAM, or NVMe on one machine. Zero code changes, zero distributed bugs — but hits hard physical ceilings and creates a Single Point of Failure (SPOF).</li>
  <li><strong>Horizontal Scaling (Scale Out):</strong> Add more commodity nodes behind a load balancer. Virtually unlimited scale and high availability — but requires stateless app tiers, coordination, and distributed data strategies.</li>
</ul>
<h4>Stateless vs Stateful Services</h4>
<p>Keep web/API servers <strong>stateless</strong> by pushing sessions, tokens, and user files into Redis, DBs, or S3. Any node can die or autoscale seamlessly without dropping user sessions.</p>
<div class="callout ok"><strong>Pragmatic Rule:</strong> Modern single-node PostgreSQL handles tens of thousands of QPS on NVMe. Scale vertically + read replicas + caching first; shard horizontally only when a single writer or disk limit truly forces your hand.</div>`
    },
    {
      id: 3, level: 'Beginner', lab: 'capacity',
      title: 'Capacity Estimation & Numbers to Know',
      summary: 'Convert DAU into QPS, bandwidth, storage, and cache RAM in under 60 seconds.',
      body: `
<p>Exact arithmetic does not matter — <em>orders of magnitude</em> do. Knowing whether you need 100 GB or 10 PB completely changes the architecture.</p>
<h4>Essential Mental Shortcuts</h4>
<pre>1 day  = 86,400 sec  ≈ 10^5 sec
1M req/day ≈ 12 QPS   |   100M req/day ≈ 1,200 QPS
1 KB/s × 1,000 = 1 MB/s = 8 Mbps
Peak QPS ≈ 2× to 5× Average QPS (flash events can hit 10×+)</pre>
<h4>The 80/20 Caching Heuristic</h4>
<p>Typically <strong>20% of objects generate 80% of reads</strong>. Provisioning RAM for 20% of your daily read working set keeps hit ratios high and protects your origin database.</p>
<ul>
  <li><strong>RAM read:</strong> ~100 ns (fast!)</li>
  <li><strong>SSD random read:</strong> ~100 μs (1,000× slower than RAM)</li>
  <li><strong>Same-DC network RTT:</strong> ~0.5 ms</li>
  <li><strong>Cross-continent RTT:</strong> ~150 ms</li>
</ul>`
    },
    {
      id: 4, level: 'Beginner', lab: 'lb',
      title: 'DNS, CDN & Edge Caching',
      summary: 'Resolve traffic fast and serve heavy static & dynamic bytes from the edge.',
      body: `
<p>Before a request ever reaches your backend cluster, two global layers shape latency and absorb enormous load:</p>
<h4>1. DNS (Domain Name System)</h4>
<p>Translates hostnames into IP addresses using TTL-cached hierarchies. Managed DNS (Route 53, Cloudflare) adds <strong>Geo-DNS routing</strong> (send EU users to Frankfurt), health checks, and weighted canary cutovers.</p>
<h4>2. CDN (Content Delivery Network)</h4>
<p>Edge POPs cached worldwide serve images, video segments, JS/CSS, and cacheable API responses (<code>Cache-Control: public, max-age=300</code>) close to users, collapsing round-trip time from 150ms to &lt;20ms.</p>
<ul>
  <li><strong>Pull CDN:</strong> Edge fetches from origin on miss and caches it (default, zero ops).</li>
  <li><strong>Push CDN:</strong> You proactively upload large assets to edge (rare, specialized releases).</li>
</ul>
<div class="callout warn"><strong>Watch Out:</strong> Invalidate stale assets using <em>content-hashed filenames</em> (<code>app.9f3a1c.js</code>) with 1-year TTLs instead of slow global purge jobs.</div>`
    },
    {
      id: 5, level: 'Beginner', lab: 'lb',
      title: 'Load Balancers (L4 vs L7) & Reverse Proxies',
      summary: 'Distribute connections, terminate TLS, run active health checks, and fail over gracefully.',
      body: `
<p>A load balancer sits in front of a backend pool, hides server IPs, runs periodic health checks, and routes requests away from crashed nodes.</p>
<h4>Layer 4 vs Layer 7</h4>
<ul>
  <li><strong>L4 (Transport — TCP/UDP):</strong> Routes packets based on IP + port without inspecting payloads (e.g., AWS NLB, HAProxy TCP). Ultra-high throughput, minimal latency.</li>
  <li><strong>L7 (Application — HTTP/gRPC):</strong> Parses URL paths, headers, cookies, and TLS (e.g., Envoy, Nginx, AWS ALB). Enables path routing (<code>/api/*</code>), canary splits, auth, and compression.</li>
</ul>
<h4>Routing Algorithms</h4>
<ul>
  <li><strong>Round Robin / Weighted RR:</strong> Cycles evenly or proportional to hardware capacity.</li>
  <li><strong>Least Connections:</strong> Sends to the least-busy server — critical for uneven/slow requests!</li>
  <li><strong>IP Hash:</strong> Sticky routing to the same node for stateful caches/WebSockets (breaks when nodes change unless using consistent hashing).</li>
</ul>`
    },
    {
      id: 6, level: 'Beginner', lab: 'blueprints',
      title: 'API Design (REST, gRPC, GraphQL & Idempotency)',
      summary: 'Pick the right wire protocol and make network retries safe by design.',
      body: `
<p>External clients and internal microservices have different needs:</p>
<ul>
  <li><strong>REST + JSON:</strong> Best default for public APIs — cacheable GETs, standard HTTP status codes (<code>200</code>, <code>201</code>, <code>404</code>, <code>429</code>, <code>503</code>), universal tooling.</li>
  <li><strong>gRPC + Protobuf (HTTP/2):</strong> Best for internal service-to-service calls — compact binary payloads, strict schemas, multiplexing, streaming.</li>
  <li><strong>GraphQL:</strong> Great for mobile/BFFs combining diverse data graphs without over-fetching (watch for N+1 queries and lost HTTP caching).</li>
</ul>
<h4>Pagination & Idempotency</h4>
<p>Prefer <strong>cursor-based pagination</strong> (<code>?after=id_92&amp;limit=20</code>) over <code>OFFSET 100000</code>, which forces databases to scan and discard rows. For mutating endpoints like payments, require an <code>Idempotency-Key</code> header so retried timeouts never double-charge.</p>`
    },
    {
      id: 7, level: 'Intermediate', lab: 'caching',
      title: 'Caching Layers, Eviction & Stampede Mitigation',
      summary: 'Master Cache-Aside, Write-Through, Write-Back, LRU/LFU, and thundering-herd fixes.',
      body: `
<p>Caching hides database latency by keeping hot data in RAM. Choose your write strategy deliberately:</p>
<ul>
  <li><strong>Cache-Aside (Lazy):</strong> App reads cache → on miss loads DB → sets cache with TTL. On write: update DB, then <strong>delete</strong> cache key.</li>
  <li><strong>Write-Through:</strong> Writes go synchronously to cache + DB. Strong consistency, slower writes.</li>
  <li><strong>Write-Back (Behind):</strong> ACK immediately after writing cache; flush asynchronously to DB. Blazing writes, risk of data loss on crash without replication/WAL.</li>
</ul>
<h4>Eviction Policies</h4>
<p><strong>LRU</strong> (Least Recently Used) drops oldest-accessed items — great for temporal locality. <strong>LFU</strong> (Least Frequently Used) protects truly popular items even during one-off table scans.</p>
<div class="callout err"><strong>Cache Stampede Fix:</strong> When a viral key expires and 10,000 requests miss simultaneously, use <em>singleflight/mutex coalescing</em> (only 1 request queries the DB), add <em>random jitter</em> to TTLs, or refresh hot keys slightly before expiry.</div>`
    },
    {
      id: 8, level: 'Intermediate', lab: 'capacity',
      title: 'Database Scaling (Indexing, Replication & Read Replicas)',
      summary: 'Push relational databases far before sharding: B+ trees, replicas, and replication lag.',
      body: `
<p>Before splitting a database into shards, exhaust the simpler levers:</p>
<ol>
  <li><strong>Right-size Indexes:</strong> B+ tree indexes turn O(N) table scans into O(log N) seeks. Composite indexes follow the <em>leftmost-prefix rule</em>; avoid over-indexing write-heavy tables.</li>
  <li><strong>Connection Pooling:</strong> Put PgBouncer/RDS Proxy in front of PostgreSQL so thousands of app pods reuse a small pool of DB connections.</li>
  <li><strong>Read Replicas:</strong> Stream WAL/binlogs asynchronously from primary to replicas. Scale reads linearly while handling backups & analytics off-primary.</li>
</ol>
<h4>Replication Lag Traps</h4>
<p>With asynchronous replication, a user might write a comment and immediately refresh — hitting a lagging replica and seeing it "vanish." Mitigate with <strong>read-your-own-writes</strong> routing (send recent writers to primary for a few seconds).</p>`
    },
    {
      id: 9, level: 'Intermediate', lab: 'hashring',
      title: 'Sharding, Partitioning & Hot Keys',
      summary: 'Split giant datasets across machines without creating celebrity bottlenecks or cross-shard joins.',
      body: `
<p><strong>Sharding</strong> (horizontal partitioning) spreads rows across independent database nodes when write QPS or storage exceeds a single primary.</p>
<ul>
  <li><strong>Range Sharding:</strong> e.g. user IDs 1–10M on Shard A. Fast range scans, but risks write hotspots on newest IDs/timestamps!</li>
  <li><strong>Hash Sharding:</strong> <code>shard = hash(shard_key) % N</code>. Even distribution, but breaks range scans and forces massive rehashing when <code>N</code> changes.</li>
  <li><strong>Directory / Lookup Sharding:</strong> Flexible mapping service — extra hop & SPOF unless cached/replicated.</li>
</ul>
<h4>Picking the Shard Key & Mitigating Hot Keys</h4>
<p>Choose a high-cardinality key matching your dominant query (e.g., <code>tenant_id</code> or <code>conv_id</code>). If one celebrity key saturates a single shard, <strong>salt the key</strong> (<code>celeb:42#0..#9</code>) for writes and scatter-gather reads across the salted buckets.</p>`
    },
    {
      id: 10, level: 'Intermediate', lab: 'hashring',
      title: 'Consistent Hashing & Virtual Nodes',
      summary: 'Scale distributed caches and storage rings while remapping only ~K/N keys.',
      body: `
<p>With naive <code>hash(key) % N</code>, adding 1 server to a 4-node cluster changes the denominator to 5 and remaps <strong>~80% of all keys</strong> — triggering a catastrophic cache miss storm.</p>
<h4>How the Hash Ring Fixes It</h4>
<p>Both servers and keys hash onto a circular ring <code>[0, 2³²−1]</code>. Each key belongs to the first server encountered walking <strong>clockwise</strong>. When a node joins or leaves, only keys in its immediate preceding arc move — averaging <code>K / N</code> keys!</p>
<h4>Why Virtual Nodes (vnodes) Are Essential</h4>
<p>With only 1 position per physical server, random hash gaps cause ugly load skew (one server holding 3× another). Assigning <strong>virtual nodes</strong> (e.g., 100–200 points per server in production) smooths distribution and spreads a dead node's load evenly across every surviving peer.</p>`
    },
    {
      id: 11, level: 'Intermediate', lab: 'ratelimit',
      title: 'Rate Limiting & API Gateways',
      summary: 'Stop bursts, DDoS, and runaway clients with Token Bucket, Leaky Bucket, and Sliding Windows.',
      body: `
<p>Rate limiters enforce fairness and protect downstream systems at the API gateway edge, returning <code>429 Too Many Requests</code> with <code>Retry-After</code> headers.</p>
<ul>
  <li><strong>Token Bucket:</strong> Allows healthy bursts up to bucket size while sustaining average refill rate (AWS, Stripe standard).</li>
  <li><strong>Leaky Bucket:</strong> Enforces smooth constant outflow; protects fragile backends at the cost of queueing/dropping bursts.</li>
  <li><strong>Fixed Window Counter:</strong> Tiny O(1) Redis counter, but suffers from a <strong>2× boundary spike</strong> at window rollovers.</li>
  <li><strong>Sliding Window Log:</strong> Exact rolling timestamp log — zero edge spikes, high RAM per active user.</li>
  <li><strong>Sliding Window Counter:</strong> Weighted blend of previous & current window counters — near-exact accuracy with O(1) memory!</li>
</ul>
<div class="callout"><strong>Concurrency Pitfall:</strong> Never do separate Redis <code>GET</code> then <code>SET</code>. Wrap check-and-decrement inside an <strong>atomic Lua script</strong> so concurrent gateway pods never race past the quota.</div>`
    },
    {
      id: 12, level: 'Intermediate', lab: 'kafka',
      title: 'Message Queues, Pub/Sub & Kafka',
      summary: 'Decouple slow work with durable append-only logs, partitions, consumer groups, and DLQs.',
      body: `
<p>Asynchronous messaging buffers spikes, decouples teams, and prevents slow downstream jobs (email, video encoding, analytics) from blocking API latency.</p>
<h4>Queue vs Log-Based Streaming (Kafka)</h4>
<ul>
  <li><strong>Traditional Queue (SQS / RabbitMQ):</strong> Broker deletes messages once acknowledged. Great for independent task workers.</li>
  <li><strong>Event Stream (Kafka / Redpanda):</strong> Durable append-only partitioned log kept for days/weeks. Multiple consumer groups replay history independently at their own <strong>offset</strong>.</li>
</ul>
<h4>Ordering, Parallelism & Poison Messages</h4>
<p>Kafka guarantees strict ordering <strong>only within a single partition</strong>. Hash related events by key (e.g., <code>order_id</code>) so state transitions land on the same partition. Max active consumers in a group equals the partition count. Route messages that fail max retries to a <strong>Dead Letter Queue (DLQ)</strong> so one corrupt payload never blocks the whole partition.</p>`
    },
    {
      id: 13, level: 'Advanced', lab: 'blueprints',
      title: 'Microservices, Service Discovery & API Composition',
      summary: 'Decompose for team velocity without creating a fragile distributed monolith.',
      body: `
<p>Microservices trade single-process simplicity for independent deployment, polyglot storage, and fault isolation. Start with a <strong>modular monolith</strong> until team size or scaling profiles genuinely diverge.</p>
<h4>Core Platform Building Blocks</h4>
<ul>
  <li><strong>API Gateway / BFF:</strong> Single entry point handling TLS, auth, rate limiting, and response aggregation for mobile/web clients.</li>
  <li><strong>Service Discovery:</strong> Clients locate healthy ephemeral pod IPs via DNS/Kubernetes Services, Consul, or Envoy sidecars (service mesh).</li>
  <li><strong>Database per Service:</strong> Never share a database across microservices — communicate via APIs or events so schemas evolve independently.</li>
</ul>
<div class="callout warn"><strong>Distributed Monolith Smell:</strong> If deploying Service A always requires deploying Services B &amp; C simultaneously, or a single GET fans out synchronously across 12 hops, re-draw your boundaries!</div>`
    },
    {
      id: 14, level: 'Advanced', lab: 'blueprints',
      title: 'Distributed Transactions (2PC, Saga & Outbox)',
      summary: 'Maintain consistency across independent databases without holding global locks.',
      body: `
<p>When an order spans Orders DB, Inventory DB, and Payments PSP, a single SQL <code>BEGIN...COMMIT</code> no longer works.</p>
<ul>
  <li><strong>Two-Phase Commit (2PC):</strong> Coordinator asks all nodes to <em>Prepare</em> (lock rows), then <em>Commit</em>. Strong atomicity, but slow, blocking, and stalls if the coordinator crashes.</li>
  <li><strong>Saga Pattern:</strong> Chain local transactions with explicit <strong>compensating actions</strong> on failure (e.g., release reserved seat, issue refund). Prefer <em>Orchestration</em> for complex payment flows, <em>Choreography</em> (events) for simple decoupled chains.</li>
  <li><strong>Transactional Outbox:</strong> Dual-writes ("update DB, then publish to Kafka") lose events if the process crashes between lines. Instead, insert the event into an <code>outbox</code> table inside the <strong>same local DB transaction</strong>, and relay it asynchronously to Kafka.</li>
</ul>`
    },
    {
      id: 15, level: 'Advanced', lab: 'quorum',
      title: 'CAP, PACELC & Quorum Consistency',
      summary: 'Reason clearly about partition behavior, tail latency, and Dynamo-style W + R > N quorums.',
      body: `
<p><strong>CAP Theorem:</strong> During a network partition (<strong>P</strong>), a distributed store must choose between <strong>Consistency</strong> (reject writes/reads that might be stale — CP) or <strong>Availability</strong> (serve possibly stale data — AP). You cannot drop P on real networks.</p>
<h4>PACELC — The Missing Half</h4>
<p>What happens when there is <em>no</em> partition (99.9% of the time)? <strong>E</strong>lse choose <strong>L</strong>atency or <strong>C</strong>onsistency. Example: DynamoDB/Cassandra default to <strong>PA/EL</strong>; Spanner/HBase lean <strong>PC/EC</strong>.</p>
<h4>Sloppy &amp; Strict Quorums (N, W, R)</h4>
<pre>N = replica count,  W = write ACKs,  R = read ACKs
If  W + R &gt; N  →  read &amp; write sets overlap → sees latest write!
Example: N=3, W=2, R=2 → tolerates 1 dead node with strong overlap.
         N=3, W=1, R=1 → ultra-fast eventual consistency (stale reads possible).</pre>`
    },
    {
      id: 16, level: 'Expert', lab: 'quorum',
      title: 'Consensus (Raft / Paxos) & Leader Election',
      summary: 'How etcd, ZooKeeper, CockroachDB, and Kafka KRaft agree on state despite crashes.',
      body: `
<p>Consensus algorithms let a cluster of <code>N = 2f + 1</code> nodes safely tolerate <code>f</code> crashes while keeping a single agreed-upon log (e.g., 5 nodes tolerate 2 failures; quorum = 3).</p>
<h4>Core Raft Mechanics</h4>
<ul>
  <li><strong>Terms:</strong> Monotonic logical clock (Term 1, 2, 3...) that invalidates stale leaders immediately.</li>
  <li><strong>Leader Election:</strong> If heartbeats stop, a follower increments term, becomes <em>Candidate</em>, and requests votes. First to gather <code>⌊N/2⌋ + 1</code> majority votes becomes Leader.</li>
  <li><strong>Log Replication:</strong> Leader appends writes locally, replicates to followers, and <strong>commits</strong> only once a majority ACKs.</li>
</ul>
<div class="callout ok"><strong>Why Split-Brain Can't Commit Twice:</strong> In a 5-node cluster partitioned 2 vs 3, at most ONE side has ≥3 nodes. The minority side rejects writes and elections — preserving strict safety!</div>`
    },
    {
      id: 17, level: 'Expert', lab: 'resilience',
      title: 'Resilience (Timeouts, Retries, Circuit Breakers & Bulkheads)',
      summary: 'Survive partial outages without triggering cascading retry storms.',
      body: `
<p>In distributed systems, dependencies <em>will</em> hang, slow down, or return 500s. Resilience patterns keep one bad dependency from taking down the entire site:</p>
<ul>
  <li><strong>Timeouts Everywhere:</strong> An unbounded wait leaks threads/sockets until OOM. Always set connect + read deadlines shorter than your upstream budget.</li>
  <li><strong>Exponential Backoff + Full Jitter:</strong> Retrying immediately amplifies load ("retry storm"). Sleep <code>random(0, min(cap, base × 2^attempt))</code> to spread load smoothly.</li>
  <li><strong>Circuit Breaker:</strong> Tracks rolling errors: <code>CLOSED → OPEN</code> (fast-fail instantly!) → after cooldown <code>HALF-OPEN</code> (allow a few canary probes).</li>
  <li><strong>Bulkheads:</strong> Separate thread/connection pools per downstream so slow PDF generation cannot starve checkout threads.</li>
</ul>`
    },
    {
      id: 18, level: 'Expert', lab: 'blueprints',
      title: 'Observability (Logs, Metrics, Traces, SLOs & Error Budgets)',
      summary: 'See inside production latency tails and make release decisions with real data.',
      body: `
<p>Monitoring asks <em>"is it broken?"</em> Observability lets you ask <em>"why is p99 spiking only for EU iOS users?"</em> using three correlated pillars:</p>
<ul>
  <li><strong>Metrics (Prometheus/OTel):</strong> Cheap numeric counters & histograms — focus on the <strong>Four Golden Signals</strong>: Latency (p50/p95/p99), Traffic, Errors, Saturation. Never rely on averages!</li>
  <li><strong>Structured Logs:</strong> JSON events carrying <code>trace_id</code>, <code>user_id</code>, status, and error class for fast querying.</li>
  <li><strong>Distributed Traces (Jaeger/Tempo):</strong> Propagates a single <code>trace_id</code> across microservices to pinpoint the exact slow span.</li>
</ul>
<h4>SLIs, SLOs &amp; Error Budgets</h4>
<p>An <strong>SLI</strong> measures user happiness (e.g., % requests &lt;200ms). An <strong>SLO</strong> sets the target (e.g., 99.9%). The remaining 0.1% (~43.8 min/mo) is your <strong>error budget</strong>: when it runs out, pause risky launches and invest in reliability.</p>`
    }
  ];

  global.SYS_TUTORIAL = TUTORIAL;
})(window);
