/* ============================================================================
   Concurrency & Distributed Theory Studio — Searchable Reference Database
   Sync Primitives, Memory Ordering, Consistency Models, 8 Fallacies, Theorems, Glossary
   ============================================================================ */
(function (global) {
  'use strict';

  const SYNC_MATRIX = [
    { primitive: 'Mutex (Mutual Exclusion)', scope: '1 owner', blocking: 'Yes (OS sleep)', progress: 'Blocking', bestFor: 'Short critical sections protecting shared state', pitfall: 'Deadlock if lock ordering violated; priority inversion' },
    { primitive: 'Spinlock (TAS / TTAS)', scope: '1 owner', blocking: 'No (busy-wait)', progress: 'Blocking', bestFor: 'Tiny <100ns kernel critical sections on multicore', pitfall: 'Burns 100% CPU if preempted while held' },
    { primitive: 'RWLock (Shared / Exclusive)', scope: 'N readers OR 1 writer', blocking: 'Yes', progress: 'Blocking', bestFor: 'Read-heavy (>90%) configs & lookup tables', pitfall: 'Writer starvation under reader-preference; cache-line bouncing' },
    { primitive: 'Semaphore (Counting)', scope: 'Up to K permits', blocking: 'Yes (queue)', progress: 'Blocking', bestFor: 'DB connection pools, throttling concurrency', pitfall: 'Not ownership-bound (any thread can release!)' },
    { primitive: 'Condition Variable', scope: 'Wait/notify predicate', blocking: 'Yes', progress: 'Blocking', bestFor: 'Bounded queues, producer-consumer handoff', pitfall: 'Spurious wakeups — always check condition in a while loop!' },
    { primitive: 'Barrier / Latch', scope: 'N participating threads', blocking: 'Yes', progress: 'Blocking', bestFor: 'Phased parallel algorithms (simulations, tests)', pitfall: 'Deadlocks if fewer than N threads ever arrive' },
    { primitive: 'Atomic CAS / FAA', scope: 'Single machine word', blocking: 'No (hardware)', progress: 'Lock-Free / Wait-Free', bestFor: 'Counters, refcounts, Treiber stacks, state flags', pitfall: 'ABA problem & cache-line contention under high cores' },
    { primitive: 'RCU (Read-Copy-Update)', scope: 'Lock-free readers', blocking: 'Readers: No', progress: 'Wait-Free reads', bestFor: 'Kernel routing tables, read-dominant lists', pitfall: 'Complex reclamation via grace periods' }
  ];

  const MEMORY_ORDERING = [
    { order: 'Relaxed (memory_order_relaxed)', cpp: 'Relaxed', rust: 'Ordering::Relaxed', guarantee: 'Atomicity of that single variable only; NO cross-variable ordering.', useCase: 'Independent stats counters, refcount increment (not decrement!).' },
    { order: 'Release (memory_order_release)', cpp: 'Release', rust: 'Ordering::Release', guarantee: 'Prior reads/writes on this thread CANNOT move AFTER this store.', useCase: 'Publishing data pointer / setting "ready = true" flag.' },
    { order: 'Acquire (memory_order_acquire)', cpp: 'Acquire', rust: 'Ordering::Acquire', guarantee: 'Subsequent reads/writes on this thread CANNOT move BEFORE this load.', useCase: 'Reading "ready" flag / acquiring a lock before reading shared data.' },
    { order: 'AcqRel (memory_order_acq_rel)', cpp: 'AcqRel', rust: 'Ordering::AcqRel', guarantee: 'Combines Acquire (on read part) and Release (on write part) of an RMW op.', useCase: 'CAS loop handing off ownership, refcount decrement.' },
    { order: 'SeqCst (memory_order_seq_cst)', cpp: 'SeqCst', rust: 'Ordering::SeqCst', guarantee: 'AcqRel + single global total order agreed upon by ALL cores (emits MFENCE/DMB).', useCase: 'Store Buffering (Dekker/Peterson locks), default safe choice.' }
  ];

  const CONSISTENCY = [
    { model: 'Linearizability (Strict)', strength: 'Strongest', order: 'Real-time global order', anomaly: 'None — acts like 1 single copy', cost: 'High latency (quorum RTT / Paxos / Raft)', examples: 'etcd, ZooKeeper, Spanner, single-node mutex' },
    { model: 'Sequential Consistency', strength: 'Strong', order: 'Global total order (ignores real-time)', anomaly: 'Stale across independent clients possible', cost: 'High coordination (no free store buffers)', examples: 'Lamport SC memory, academic proofs' },
    { model: 'Causal Consistency', strength: 'Medium', order: 'Preserves happens-before (→) only', anomaly: 'Concurrent writes may be seen in diff orders', cost: 'Low latency, available under partition (AP!)', examples: 'COPS, MongoDB causal sessions, Vector-clock logs' },
    { model: 'PRAM / FIFO Consistency', strength: 'Weak-Medium', order: 'Per-sender write order only', anomaly: 'Different readers see diff interleavings', cost: 'Very low latency', examples: 'Single-thread write streams' },
    { model: 'Eventual Consistency', strength: 'Weakest', order: 'Converges when writes stop', anomaly: 'Temporary divergence, lost updates w/o CRDT', cost: 'Lowest latency, max availability (local-first)', examples: 'DNS, Dynamo-style AP, CRDTs (Yjs, Automerge)' }
  ];

  const FALLACIES = [
    { num: 1, title: 'The network is reliable', reality: 'Packets drop, switches reboot, timeouts fire. Always assume partial failure & retry idempotently.' },
    { num: 2, title: 'Latency is zero', reality: 'Same-DC RTT is ~0.5 ms; cross-continent is ~150 ms. Remote calls are 1,000,000× slower than L1 cache.' },
    { num: 3, title: 'Bandwidth is infinite', reality: 'Serialization, fan-out, and cross-AZ egress saturate NICs and budgets quickly.' },
    { num: 4, title: 'The network is secure', reality: 'Zero-trust mTLS, authn/authz, and input validation belong on internal RPCs too.' },
    { num: 5, title: 'Topology doesn’t change', reality: 'Pods autoscale, IPs recycle, DNS TTLs lag. Use service discovery & health checks.' },
    { num: 6, title: 'There is one administrator', reality: 'Multi-region clouds, CDNs, and partner webhooks mean independent failure & rollout domains.' },
    { num: 7, title: 'Transport cost is zero', reality: 'JSON/Protobuf parsing, TLS handshakes, and kernel syscalls burn real CPU cycles.' },
    { num: 8, title: 'The network is homogeneous', reality: 'Mobile 3G, edge caches, and fiber links coexist — design adaptive timeouts & pagination.' }
  ];

  const THEOREMS = [
    { name: 'FLP Impossibility (1985)', formula: 'Async network + ≥1 crash fault ⇒ No deterministic consensus', insight: 'Real protocols (Paxos/Raft) circumvent FLP using timeouts (partial synchrony) or randomization — sacrificing either strict liveness or worst-case latency.' },
    { name: 'CAP Theorem (Brewer / Gilbert-Lynch)', formula: 'Partition ⇒ choose Consistency (CP) OR Availability (AP)', insight: 'Network partitions are unavoidable; choose whether isolated minority nodes reject writes (Raft) or accept divergent writes (CRDTs).' },
    { name: 'Amdahl’s Law', formula: 'Speedup(N) = 1 / ((1 − P) + P / N)', insight: 'Serial fraction (1−P) caps max speedup! If 5% is locked/serial, even 1,000 cores give at most 20× speedup.' },
    { name: 'Gustafson’s Law', formula: 'Scaled Speedup(N) = N − α(N − 1)', insight: 'When problem size grows with available cores (big data, games), parallel fraction scales far better than fixed-size Amdahl predicts.' },
    { name: 'Little’s Law', formula: 'L = λ × W  (In-flight = Throughput × Latency)', insight: 'To sustain 10,000 req/s at 50 ms avg latency, your system must hold 500 concurrent requests in flight.' },
    { name: 'Universal Scalability Law (USL)', formula: 'C(N) = N / (1 + α(N−1) + βN(N−1))', insight: 'Adds coherency penalty β (cache-line ping-pong / consensus). Past peak N, adding more threads actually REDUCES throughput!' }
  ];

  const GLOSSARY = [
    { term: 'Happens-Before (→)', def: 'Lamport’s strict partial order: (1) program order on same node, (2) send(m) → recv(m), (3) transitive closure.' },
    { term: 'Linearizability', def: 'Every operation appears to take effect atomically at some instant between its invocation and response.' },
    { term: 'ABA Problem', def: 'A lock-free CAS sees value A again after another thread changed A→B→A and mistakenly succeeds. Fixed with tagged/versioned pointers or hazard pointers.' },
    { term: 'False Sharing', def: 'Two threads write to unrelated variables sitting on the same 64-byte CPU cache line, forcing constant MESI invalidation ping-pong.' },
    { term: 'Store Buffer', def: 'Per-core FIFO hardware queue buffering writes before committing to L1/RAM; enables x86 TSO Store-Load reordering (e.g., SB anomaly (0,0)).' },
    { term: 'Memory Fence / Barrier', def: 'CPU instruction (MFENCE, DMB, SeqCst) constraining reordering of memory ops across the barrier.' },
    { term: 'Livelock', def: 'Threads keep changing state in response to each other (e.g., retrying CAS or backoff simultaneously) without making forward progress.' },
    { term: 'Starvation', def: 'A runnable thread is perpetually denied a resource (e.g., writers starved by continuous reader stream under reader-preference RWLock).' },
    { term: 'Lock-Free vs Wait-Free', def: 'Lock-free guarantees system-wide progress (some thread finishes in finite steps). Wait-free guarantees EVERY thread finishes in bounded steps.' },
    { term: 'Two-Phase Commit (2PC)', def: 'Atomic commit protocol (PREPARE → COMMIT/ABORT). Guarantees atomicity across shards, but BLOCKS indefinitely if coordinator crashes after PREPARE.' },
    { term: 'Saga Pattern', def: 'Replaces blocking 2PC locks with sequential local transactions plus idempotent compensating transactions on failure.' },
    { term: 'CRDT (CvRDT)', def: 'State-based replicated data type whose merge operator ⊔ forms a join-semilattice: commutative, associative, and idempotent.' },
    { term: 'Quorum / Split-Brain', def: 'Requiring majority (⌊N/2⌋+1) ensures at most one leader/partition can commit writes at a time.' },
    { term: 'Hybrid Logical Clock (HLC)', def: 'Combines NTP physical wall time with a logical counter to give bounded-skew causal timestamps (used by CockroachDB, Yugabyte).' },
    { term: 'Linearizability Testing (Jepsen)', def: 'Fault-injection framework that injects partitions/clock-skew/crashes while checking recorded histories against consistency models.' }
  ];

  global.CONC_REFERENCE = {
    SYNC_MATRIX,
    MEMORY_ORDERING,
    CONSISTENCY,
    FALLACIES,
    THEOREMS,
    GLOSSARY
  };
})(window);
