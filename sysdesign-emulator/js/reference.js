/* ============================================================================
   System Design Studio — Searchable Reference Database
   Latency numbers, SLA table, Storage Matrix, API Protocols, Patterns Glossary
   ============================================================================ */
(function (global) {
  'use strict';

  const LATENCY = [
    { op: 'L1 cache reference', time: '0.5 ns', human: '0.5 sec (heartbeat)', cat: 'CPU' },
    { op: 'Branch mispredict', time: '5 ns', human: '5 sec', cat: 'CPU' },
    { op: 'L2 cache reference', time: '7 ns', human: '7 sec', cat: 'CPU' },
    { op: 'Mutex lock / unlock', time: '25 ns', human: '25 sec', cat: 'CPU' },
    { op: 'Main memory (RAM) reference', time: '100 ns', human: '1.7 min', cat: 'RAM' },
    { op: 'Compress 1 KB with Zippy/LZ4', time: '3,000 ns (3 μs)', human: '50 min', cat: 'CPU' },
    { op: 'Send 2 KB over 1 Gbps LAN', time: '20 μs', human: '5.5 hr', cat: 'NET' },
    { op: 'NVMe / SSD random read (4 KB)', time: '100–150 μs', human: '1.2–1.7 days', cat: 'DISK' },
    { op: 'Round trip inside same datacenter', time: '500 μs (0.5 ms)', human: '5.8 days', cat: 'NET' },
    { op: 'Read 1 MB sequentially from RAM', time: '250 μs (0.25 ms)', human: '2.9 days', cat: 'RAM' },
    { op: 'Read 1 MB sequentially from SSD', time: '1 ms', human: '11.5 days', cat: 'DISK' },
    { op: 'HDD disk seek', time: '10 ms', human: '3.8 months', cat: 'DISK' },
    { op: 'Read 1 MB sequentially from HDD', time: '20–30 ms', human: '7.6–11.5 months', cat: 'DISK' },
    { op: 'Cross-continent packet (US ↔ EU)', time: '150 ms', human: '4.75 years', cat: 'NET' },
    { op: 'Rule of thumb: 1 day', time: '86,400 sec', human: '≈ 10⁵ sec (for quick QPS math)', cat: 'MATH' }
  ];

  const SLA = [
    { nines: '99% (Two Nines)', perDay: '14.4 min', perMonth: '7.2 hr', perYear: '3.65 days', typical: 'Internal tools, dev staging' },
    { nines: '99.5%', perDay: '7.2 min', perMonth: '3.6 hr', perYear: '1.83 days', typical: 'Non-critical batch portals' },
    { nines: '99.9% (Three Nines)', perDay: '1.44 min', perMonth: '43.8 min', perYear: '8.76 hr', typical: 'Most SaaS APIs, consumer apps' },
    { nines: '99.95%', perDay: '43.2 sec', perMonth: '21.9 min', perYear: '4.38 hr', typical: 'Single-AZ managed cloud DBs' },
    { nines: '99.99% (Four Nines)', perDay: '8.64 sec', perMonth: '4.38 min', perYear: '52.6 min', typical: 'Payments, auth, multi-AZ HA' },
    { nines: '99.999% (Five Nines)', perDay: '0.86 sec', perMonth: '26.3 sec', perYear: '5.26 min', typical: 'Global CDN, DNS, telecom core' }
  ];

  const STORAGE = [
    { family: 'Relational (RDBMS)', examples: 'PostgreSQL, MySQL, CockroachDB', model: 'Tables, joins, ACID', bestFor: 'Banking, orders, ERP, strict integrity', avoid: 'Unbounded write firehose without sharding' },
    { family: 'Key-Value / In-Memory', examples: 'Redis, Valkey, Memcached, DynamoDB', model: 'O(1) key → blob/struct', bestFor: 'Sessions, caching, rate limits, leaderboards', avoid: 'Complex ad-hoc joins or full-text search' },
    { family: 'Document Store', examples: 'MongoDB, Firestore, Couchbase', model: 'JSON / BSON docs', bestFor: 'Catalogs, CMS, flexible nested aggregates', avoid: 'Deep relational many-to-many joins' },
    { family: 'Wide-Column (LSM)', examples: 'Cassandra, ScyllaDB, Bigtable', model: 'Partition + clustering key', bestFor: 'Chat messages, IoT, write-heavy time-series', avoid: 'Arbitrary WHERE filters on non-key cols' },
    { family: 'Search Engine', examples: 'Elasticsearch, OpenSearch, Typesense', model: 'Inverted index', bestFor: 'Full-text search, facets, log analytics', avoid: 'Primary source of truth / ACID txns' },
    { family: 'Time-Series DB', examples: 'ClickHouse, TimescaleDB, Prometheus', model: 'Columnar ts chunks', bestFor: 'Metrics, observability, financial ticks', avoid: 'Frequent random single-row updates' },
    { family: 'Graph DB', examples: 'Neo4j, Amazon Neptune', model: 'Nodes + typed edges', bestFor: 'Fraud rings, permissions, social graphs', avoid: 'Bulk tabular OLAP aggregations' },
    { family: 'Object Storage', examples: 'S3, GCS, MinIO, R2', model: 'Immutable blobs + keys', bestFor: 'Videos, images, backups, data lakehouse', avoid: 'Sub-millisecond mutable row updates' },
    { family: 'Vector DB', examples: 'pgvector, Qdrant, Pinecone', model: 'HNSW / IVF embeddings', bestFor: 'RAG, semantic search, recommendations', avoid: 'Exact transactional lookups' }
  ];

  const PROTOCOLS = [
    { name: 'REST (HTTP/1.1 or 2)', format: 'JSON (text)', direction: 'Client → Server (req/res)', bestFor: 'Public APIs, CRUD, CDN-cacheable GETs', tradeoffs: 'Ubiquitous & debuggable; verbose, over/under-fetching' },
    { name: 'gRPC (HTTP/2)', format: 'Protobuf (binary)', direction: 'Unary + bidirectional stream', bestFor: 'Internal microservice-to-microservice RPC', tradeoffs: 'Fast, strict typed contracts; poor browser support w/o proxy' },
    { name: 'GraphQL', format: 'JSON over HTTP', direction: 'Client-specified query', bestFor: 'Mobile/BFF aggregating many entities', tradeoffs: 'Zero over-fetching; harder HTTP caching & N+1 risks' },
    { name: 'WebSocket', format: 'Binary/Text frames', direction: 'Full-duplex persistent TCP', bestFor: 'Chat, collaborative docs, live trading', tradeoffs: 'Sub-50ms push; stateful scaling & sticky load balancers' },
    { name: 'SSE (Server-Sent Events)', format: 'UTF-8 event stream', direction: 'Server → Client (HTTP)', bestFor: 'LLM token streaming, live feeds, alerts', tradeoffs: 'Auto-reconnect & simple HTTP/2; one-way only' },
    { name: 'Webhooks', format: 'JSON POST callbacks', direction: 'Server → Server async', bestFor: 'Stripe events, GitHub CI triggers', tradeoffs: 'Decoupled async; requires HMAC signing, retries & idempotency' }
  ];

  const GLOSSARY = [
    { term: 'Idempotency', def: 'Applying the same request multiple times yields the same state as once (e.g., Stripe Idempotency-Key). Crucial for safe retries.' },
    { term: 'Backpressure', def: 'Signaling upstream producers to slow down when consumers or queues fill up, preventing OOM crashes.' },
    { term: 'Cache Stampede', def: 'When a hot key expires and thousands of concurrent requests miss and hammer the DB simultaneously. Fix: singleflight locks, jittered TTLs, early refresh.' },
    { term: 'Consistent Hashing', def: 'Maps keys & servers onto a ring so adding/removing a node remaps only ~K/N keys instead of nearly all keys under hash%N.' },
    { term: 'Virtual Nodes (vnodes)', def: 'Multiple ring positions per physical server so key distribution is balanced and hot spots shrink dramatically.' },
    { term: 'Fan-Out (Push vs Pull)', def: 'Push pre-computes follower feeds on write (fast reads, heavy celebrity writes). Pull merges followee posts on read.' },
    { term: 'Circuit Breaker', def: 'Wraps downstream calls (CLOSED → OPEN → HALF-OPEN) to fail fast during outages instead of exhausting thread pools.' },
    { term: 'Bulkhead Pattern', def: 'Isolates thread/connection pools per dependency so one slow service cannot sink unrelated endpoints.' },
    { term: 'Saga Pattern', def: 'Long-lived distributed transaction implemented as local transactions + compensating actions on failure (instead of blocking 2PC).' },
    { term: 'Transactional Outbox', def: 'Writes business state + outbound event in the same local DB transaction; a relay publishes reliably to Kafka/SQS.' },
    { term: 'Quorum (W + R > N)', def: 'With N replicas, write ACK W, and read quorum R, overlapping read/write sets guarantee seeing the latest committed value.' },
    { term: 'Split-Brain', def: 'Two network-isolated partitions both believe they are leader and accept conflicting writes. Prevented by majority quorum.' },
    { term: 'CAP / PACELC', def: 'During Partition choose Consistency or Availability; Else choose Latency or Consistency (PACELC).' },
    { term: 'LSM-Tree', def: 'Log-Structured Merge tree (Cassandra, RocksDB): turns random writes into fast sequential appends + background compaction.' },
    { term: 'B+ Tree', def: 'Balanced page tree with linked leaves (Postgres, InnoDB): excels at fast point lookups and ordered range scans.' },
    { term: 'Write-Ahead Log (WAL)', def: 'Append-only durability log flushed before mutating data pages; replays uncommitted crashes cleanly.' },
    { term: 'Bloom Filter', def: 'Compact probabilistic bitset answering "definitely not present" vs "maybe present" — avoids useless disk seeks.' },
    { term: 'Dead Letter Queue (DLQ)', def: 'Side queue capturing poison messages that fail processing after max retries, so healthy traffic keeps flowing.' },
    { term: 'Thundering Herd', def: 'Coordinated wake-up or retry wave hitting a recovering server simultaneously. Fix: exponential backoff + full jitter.' },
    { term: 'Error Budget & SLO', def: 'An SLO of 99.9% leaves a 0.1% error budget (~43.8 min/mo) to spend on releases/experiments before freezing changes.' }
  ];

  global.SYS_REFERENCE = { LATENCY, SLA, STORAGE, PROTOCOLS, GLOSSARY };
})(window);
