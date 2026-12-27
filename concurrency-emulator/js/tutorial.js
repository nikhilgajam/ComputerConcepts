/* ============================================================================
   Concurrency & Distributed Theory Studio — 18-Lesson Tutorial Curriculum
   No leading numbers in title strings (UI renders index automatically).
   ============================================================================ */
(function (global) {
  'use strict';

  const TUTORIAL = [
    {
      id: 1, level: 'Beginner', lab: 'models',
      title: 'Concurrency vs Parallelism',
      summary: 'Why dealing with many things at once is fundamentally different from doing many things at once.',
      body: `
<p><strong>Concurrency</strong> is about <em>structure</em>: managing multiple tasks whose execution intervals overlap (even on a single CPU core via time-slicing or an event loop).</p>
<p><strong>Parallelism</strong> is about <em>execution</em>: literally running multiple instructions simultaneously across multiple CPU cores or machines.</p>
<pre>1 core, 2 tasks interleaved  → Concurrent, NOT parallel
2 cores, 2 tasks running     → Concurrent AND parallel
1 task split across 4 cores  → Parallel (e.g., matrix multiply)</pre>
<div class="callout"><strong>Key Insight:</strong> You get race conditions from <em>concurrency</em> (overlapping interleavings), even on a single core! Parallelism amplifies hardware issues like CPU cache ping-pong and memory reordering.</div>`
    },
    {
      id: 2, level: 'Beginner', lab: 'race',
      title: 'Race Conditions',
      summary: 'How innocent one-liners like counter++ corrupt state under non-deterministic scheduling.',
      body: `
<p>A <strong>race condition</strong> occurs when a program’s correctness depends on the relative timing or interleaving of threads. A <strong>data race</strong> is a specific memory-level hazard where two threads access the same address concurrently, at least one is a write, and there is no synchronization.</p>
<h4>Why counter++ Loses Updates</h4>
<p>Even in C, Java, or Python (without GIL protection on multi-step logic), <code>counter = counter + 1</code> decomposes into three CPU steps:</p>
<pre>1. READ   r = counter
2. ADD    r = r + 1
3. WRITE  counter = r</pre>
<p>Out of all <strong>C(6,3) = 20</strong> possible interleavings of two threads incrementing <code>counter</code> from 0, only <strong>2</strong> serialize cleanly to <code>2</code> — the other <strong>18</strong> lose an update and produce <code>1</code>!</p>
<div class="callout warn"><strong>Try Lab 1:</strong> Step <code>T1 READ → T2 READ → T1 WRITE → T2 WRITE</code> and watch a $80 double-withdrawal overdraft occur in <strong>Check-Then-Act</strong>!</div>`
    },
    {
      id: 3, level: 'Beginner', lab: 'race',
      title: 'Atomicity & Critical Sections',
      summary: 'Define indivisible boundaries so observers never see half-finished state transitions.',
      body: `
<p>An operation is <strong>atomic</strong> if no other thread can observe it partway through — it appears to happen instantaneously (all-or-nothing).</p>
<p>A <strong>critical section</strong> is a block of code accessing shared mutable state that requires <em>mutual exclusion</em>: at most one thread may execute inside it at any moment.</p>
<h4>Three Required Properties</h4>
<ul>
  <li><strong>Mutual Exclusion:</strong> No two threads inside the critical section simultaneously.</li>
  <li><strong>Progress:</strong> If no thread is inside and some want to enter, one must be chosen without indefinite delay.</li>
  <li><strong>Bounded Waiting:</strong> No thread waits forever while others keep cutting ahead.</li>
</ul>
<div class="callout ok"><strong>Rule of Thumb:</strong> Keep critical sections <em>as tiny as possible</em> — never hold a mutex while performing network I/O, disk fsyncs, or sleeping!</div>`
    },
    {
      id: 4, level: 'Beginner', lab: 'cas',
      title: 'Locks, Mutexes & Spinlocks',
      summary: 'Sleep vs busy-wait: pick the right locking mechanism for contention duration.',
      body: `
<p>When a lock is already held by another thread, a contender faces two fundamental choices:</p>
<ul>
  <li><strong>Mutex (Sleeping Lock):</strong> OS parks the waiting thread in a wait queue and yields the CPU core. Great for longer critical sections (microseconds+). Overhead: syscall + context switch (~1–5 µs).</li>
  <li><strong>Spinlock (Busy-Wait Lock):</strong> Loops tightly executing atomic Test-And-Set (<code>TAS</code>) or Test-and-Test-And-Set (<code>TTAS</code>). Wins only when hold time is shorter than a context switch (&lt;100 ns) and the holder is actively running on another core.</li>
</ul>
<pre>Adaptive Mutex (Linux futex, pthread, Go):
Spin briefly (~few dozen cycles) → if still locked, park in OS kernel!</pre>
<div class="callout warn"><strong>Production Trap:</strong> Spinlocks in user-space code can cause catastrophic <em>priority inversion</em> or waste 100% CPU if the OS preempts the lock holder.</div>`
    },
    {
      id: 5, level: 'Intermediate', lab: 'sync',
      title: 'Condition Variables, Barriers & RW-Locks',
      summary: 'Coordinate thread phases and optimize read-heavy workloads without starving writers.',
      body: `
<p>Mutexes protect data, but threads also need to <em>wait for state changes</em>:</p>
<ul>
  <li><strong>Condition Variable:</strong> Lets a thread atomically release a mutex and sleep until signaled. <strong>Always wrap wait() in a <code>while</code> loop</strong> to guard against spurious wakeups and stolen conditions.</li>
  <li><strong>Barrier / CyclicBarrier:</strong> Holds <code>N</code> threads until all <code>N</code> arrive, then releases the entire wave together and increments its generation counter.</li>
  <li><strong>Read-Write Lock (RWLock):</strong> Allows many concurrent readers OR a single exclusive writer. Beware <strong>writer starvation</strong> under reader-preference policies!</li>
  <li><strong>Semaphore:</strong> Holds up to <code>K</code> permits (classic for bounding DB pools or concurrent downloads).</li>
</ul>
<div class="callout"><strong>Try Lab 5:</strong> Switch RWLock to <em>Reader-Pref</em>, hold a read lock, queue a writer, and keep adding readers — watch the writer starvation counter climb!</div>`
    },
    {
      id: 6, level: 'Intermediate', lab: 'sync',
      title: 'Deadlock, Livelock & Starvation',
      summary: 'Recognize the 4 Coffman conditions and break lock cycles permanently.',
      body: `
<p><strong>Deadlock</strong> occurs when threads wait forever in a cycle for resources held by each other. All <strong>4 Coffman Conditions</strong> must hold simultaneously:</p>
<ol>
  <li><strong>Mutual Exclusion:</strong> Resource cannot be shared.</li>
  <li><strong>Hold and Wait:</strong> Thread holds one lock while requesting another.</li>
  <li><strong>No Preemption:</strong> Locks cannot be forcibly stripped.</li>
  <li><strong>Circular Wait:</strong> <code>T1 → B → T2 → A → T1</code>.</li>
</ol>
<h4>Easiest Universal Fix: Break Circular Wait</h4>
<p>Assign a canonical global ordering to locks (e.g., always lock lower ID first: <code>A → B</code>). A wait-for cycle becomes mathematically impossible!</p>
<ul>
  <li><strong>Livelock:</strong> Threads actively run and yield/retry without making progress (fix with randomized jittered backoff).</li>
  <li><strong>Starvation:</strong> A thread is repeatedly bypassed (fix with FIFO fair queues or aging).</li>
</ul>`
    },
    {
      id: 7, level: 'Intermediate', lab: 'cas',
      title: 'Lock-Free Programming & CAS',
      summary: 'Progress without mutexes using Compare-And-Swap retry loops and progress guarantees.',
      body: `
<p><strong>Compare-And-Swap (CAS)</strong> is an atomic CPU instruction (<code>LOCK CMPXCHG</code> on x86, <code>LDXR/STXR</code> on ARM):</p>
<pre>bool CAS(addr, expected, desired) {
  atomic {
    if (*addr == expected) { *addr = desired; return true; }
    return false;
  }
}</pre>
<h4>Progress Hierarchy</h4>
<ul>
  <li><strong>Wait-Free:</strong> <em>Every</em> thread finishes in a bounded number of steps (e.g., atomic <code>fetch_add</code>).</li>
  <li><strong>Lock-Free:</strong> <em>Some</em> thread always makes progress — if your CAS fails, someone else succeeded! Immune to deadlock &amp; crashed holders.</li>
  <li><strong>Obstruction-Free:</strong> Thread finishes if run alone (rare in practice).</li>
</ul>
<div class="callout ok"><strong>Trade-Off:</strong> Lock-free CAS shines under low-to-moderate contention. Under extreme contention (e.g., 64 cores pounding one counter), retries and cache-line bouncing can make it slower than sharded counters!</div>`
    },
    {
      id: 8, level: 'Advanced', lab: 'cas',
      title: 'The ABA Problem & Memory Reclamation',
      summary: 'Why comparing raw pointers fools lock-free data structures — and how tagged pointers solve it.',
      body: `
<p>Suppose a lock-free stack has <code>head → A → B → C</code>:</p>
<ol>
  <li><code>T1</code> reads <code>head = A</code>, <code>next = B</code>, then pauses.</li>
  <li><code>T2</code> pops <code>A</code>, pops <code>B</code> (frees <code>B</code>!), then pushes a recycled node at address <code>A</code> (<code>A.next = C</code>).</li>
  <li><code>T1</code> wakes and runs <code>CAS(&head, A, B)</code>. Because <code>head</code> is still address <code>A</code>, CAS <strong>succeeds silently</strong> — pointing <code>head</code> at <em>freed memory B</em> and leaking <code>C</code>!</li>
</ol>
<h4>Real-World Fixes</h4>
<ul>
  <li><strong>Versioned / Tagged Pointers:</strong> Pack <code>(ptr, version)</code> and use double-width CAS (<code>CMPXCHG16B</code>). Now <code>(A, v3) ≠ (A, v0)</code>!</li>
  <li><strong>Hazard Pointers / Epoch-Based Reclamation (EBR):</strong> Delay freeing removed nodes until no active reader holds a reference (used by Rust’s <code>crossbeam</code>).</li>
  <li><strong>Garbage Collection:</strong> Prevents address reuse while live references exist (Java/Go), though logical ABA can still happen on values!</li>
</ul>`
    },
    {
      id: 9, level: 'Advanced', lab: 'memmodel',
      title: 'CPU Caches, False Sharing & Memory Ordering',
      summary: 'Hardware does not execute your code in textbook Sequential Consistency — prove Store Buffering live.',
      body: `
<p>Modern CPUs reorder reads and writes using <strong>store buffers</strong>, out-of-order pipelines, and MESI cache hierarchies. On a single core, hardware preserves the illusion of program order. Across cores, <strong>other cores can observe writes out of order!</strong></p>
<h4>Store Buffering (SB) Litmus Test</h4>
<pre>Core 0: x = 1;  r1 = y;
Core 1: y = 1;  r2 = x;
Question: Can BOTH r1 == 0 AND r2 == 0?
  SC (Textbook):    NO — impossible!
  x86 (TSO):        YES — writes sit in store buffers while reads hit RAM!
  ARM / POWER:      YES — even weaker reordering (MP can yield 1,0 too!)</pre>
<h4>False Sharing</h4>
<p>CPU caches transfer 64-byte <em>cache lines</em>. If Thread 1 increments <code>stats.hits</code> and Thread 2 increments <code>stats.misses</code> sitting side-by-side in the same cache line, cores constantly invalidate each other’s copy. Fix: align/pad hot fields to 64 bytes.</p>
<div class="callout warn"><strong>Try Lab 3:</strong> Toggle <em>x86 TSO</em> without fence to observe <code>(0,0)</code>, then insert <code>MFENCE</code> and watch <code>(0,0)</code> vanish!</div>`
    },
    {
      id: 10, level: 'Intermediate', lab: 'models',
      title: 'Async/Await, Futures & Cooperative Multitasking',
      summary: 'Serve 100K concurrent connections on one thread — and avoid blocking the event loop.',
      body: `
<p>Instead of allocating a multi-MB OS stack per connection, <strong>async/await</strong> compiles functions into tiny heap-allocated state machines scheduled cooperatively on an event loop backed by <code>epoll</code> (Linux), <code>kqueue</code> (macOS), or <code>io_uring</code>.</p>
<h4>When Async Wins vs Loses</h4>
<ul>
  <li><strong>Wins:</strong> I/O-bound services (HTTP gateways, WebSockets, DB proxies) — tiny RAM (~KB per task), zero lock contention inside a single thread.</li>
  <li><strong>Loses:</strong> CPU-heavy loops (JSON parsing 50 MB, crypto hashing, image resize) block the event loop and spike p99 latency for <em>every</em> other request! Offload CPU work to a thread pool.</li>
</ul>
<div class="callout"><strong>Remember:</strong> Cooperative multitasking means tasks only yield at <code>await</code> points. One runaway loop freezes everything.</div>`
    },
    {
      id: 11, level: 'Intermediate', lab: 'models',
      title: 'Threads, Thread Pools & M:N Goroutines',
      summary: 'How Go, Tokio, and Erlang multiplex millions of lightweight tasks onto a few OS cores.',
      body: `
<p>OS threads are <strong>1:1</strong> (heavy ~1–8 MB stacks, kernel scheduling). Async event loops are ultra-lightweight but suffer "function coloring." <strong>M:N Green Threads</strong> (Go goroutines, Java Virtual Threads, Erlang processes) give you the best of both worlds:</p>
<ul>
  <li><strong>M lightweight tasks</strong> (starting at ~2 KB growable stack) scheduled across <strong>N OS worker threads</strong> (~num CPU cores).</li>
  <li><strong>Work-Stealing Scheduler:</strong> Idle OS cores steal runnable goroutines from busy cores’ deques to stay balanced.</li>
  <li><strong>Seamless Blocking:</strong> When a goroutine waits on network I/O, the runtime parks it via <code>epoll</code> and runs another — zero wasted OS threads!</li>
</ul>`
    },
    {
      id: 12, level: 'Intermediate', lab: 'models',
      title: 'Actor Model & CSP Channels',
      summary: 'Don’t communicate by sharing memory — share memory by communicating.',
      body: `
<p>Two flagship alternatives to shared-memory locks eliminate data races by design:</p>
<ul>
  <li><strong>Actor Model (Erlang/Elixir, Akka):</strong> Each actor owns private state and a mailbox. Actors exchange immutable async messages and spawn supervisors ("let it crash" fault isolation). Scales seamlessly from 1 CPU to a cluster.</li>
  <li><strong>CSP Channels (Go, Clojure core.async):</strong> Anonymous processes communicate through typed rendezvous/bounded queues (<code>ch &lt;- val</code>). Bounded channels automatically apply <strong>backpressure</strong> when receivers lag!</li>
</ul>
<div class="callout ok"><strong>Warning:</strong> Channels &amp; Actors do NOT eliminate deadlocks! A cycle of blocked sends/receives or unbuffered request-reply calls deadlocks just like mutexes.</div>`
    },
    {
      id: 13, level: 'Intermediate', lab: 'clocks',
      title: 'Distributed Time & Physical Clock Skew',
      summary: 'Why wall-clock timestamps like Date.now() lie across servers — and how Google TrueTime handles uncertainty.',
      body: `
<p>In distributed systems there is <strong>no global clock</strong>. Quartz oscillators drift with temperature, NTP jumps forward <em>and backward</em> (leap seconds, slew), and VM pauses freeze time unexpectedly.</p>
<h4>Never Trust Raw Wall Clocks for Ordering</h4>
<pre>Node A writes X at 12:00:00.050 (clock 100ms fast)
Node B reads X, then writes Y at 12:00:00.010 (clock true)
Result: Cause(X) has a HIGHER timestamp than Effect(Y)!</pre>
<h4>Practical Solutions</h4>
<ul>
  <li><strong>Logical Clocks (Lamport / Vector):</strong> Track causality without wall time.</li>
  <li><strong>Hybrid Logical Clocks (HLC):</strong> Combine NTP time + logical counter (CockroachDB).</li>
  <li><strong>TrueTime (Spanner):</strong> GPS + atomic clocks return an uncertainty interval <code>[earliest, latest]</code> and commit-wait until the interval passes!</li>
</ul>`
    },
    {
      id: 14, level: 'Advanced', lab: 'clocks',
      title: 'Lamport Clocks, Vector Clocks & Happens-Before',
      summary: 'Capture exact causality mathematically and spot false ordering in Lamport timestamps.',
      body: `
<p>Leslie Lamport’s <strong>happens-before relation (<code>a → b</code>)</strong> defines causal ordering:</p>
<ol>
  <li>If <code>a</code> and <code>b</code> are on the same process and <code>a</code> precedes <code>b</code>, then <code>a → b</code>.</li>
  <li>If <code>a = send(m)</code> and <code>b = recv(m)</code>, then <code>a → b</code>.</li>
  <li>Transitivity: if <code>a → b</code> and <code>b → c</code>, then <code>a → c</code>.</li>
</ol>
<h4>Lamport vs Vector Clocks</h4>
<ul>
  <li><strong>Lamport:</strong> Single integer <code>L = max(local, recv) + 1</code>. One-way guarantee: <code>a → b ⇒ L(a) &lt; L(b)</code>, but <strong>converse is FALSE!</strong> Two concurrent events can have <code>L(a) &lt; L(b)</code>.</li>
  <li><strong>Vector Clocks:</strong> Array of <code>N</code> integers. Exact biconditional: <strong><code>a → b ⇔ V(a) &lt; V(b)</code></strong>! Detects true concurrency (<code>a ∥ b</code>) with 100% precision. Trade-off: <code>O(N)</code> metadata size.</li>
</ul>`
    },
    {
      id: 15, level: 'Advanced', lab: 'tx',
      title: 'Consistency Models (Linearizability vs Causal vs Eventual)',
      summary: 'Navigate the strict hierarchy from single-copy illusions to ultra-fast AP convergence.',
      body: `
<p>Not every system needs strict linearizability — every step down the consistency ladder cuts latency and boosts availability during partitions:</p>
<ul>
  <li><strong>Linearizable (Strict):</strong> Acts like a single global copy updated instantaneously (etcd, Raft, Spanner). Essential for leader locks and bank ledgers.</li>
  <li><strong>Sequential:</strong> Every node sees writes in the same order, though not necessarily real-time.</li>
  <li><strong>Causal:</strong> Everyone sees cause before effect (comments appear after the parent post!), while concurrent edits remain unordered.</li>
  <li><strong>Eventual:</strong> If writes stop, replicas converge eventually (DNS, shopping carts, CRDTs).</li>
</ul>
<div class="callout"><strong>Engineering Rule:</strong> Use strong consistency for money, inventory uniqueness, and locks; use causal/eventual consistency for feeds, analytics, and collaborative drafts.</div>`
    },
    {
      id: 16, level: 'Advanced', lab: 'tx',
      title: 'Distributed Commit (2PC, 3PC, Saga & Outbox)',
      summary: 'Why Two-Phase Commit blocks on coordinator failure and how Sagas replace locks with compensations.',
      body: `
<p><strong>Two-Phase Commit (2PC)</strong> coordinates atomic commits across shards via Phase 1 (<code>PREPARE</code> / vote) and Phase 2 (<code>COMMIT</code> or <code>ABORT</code>).</p>
<p><strong>The Fatal Flaw:</strong> If the coordinator crashes <em>after</em> participants voted YES, every participant is <strong>IN-DOUBT</strong> holding exclusive locks indefinitely — they can neither commit nor abort safely!</p>
<h4>Modern Microservice Alternative: Saga + Outbox</h4>
<ul>
  <li><strong>Saga Pattern:</strong> Chain local DB transactions (<code>Reserve → Charge → Ship</code>). On failure, run idempotent <strong>compensating transactions</strong> in reverse (<code>Refund → Restock</code>). Zero blocking locks!</li>
  <li><strong>Transactional Outbox:</strong> Write business state + event row inside one local ACID transaction so you never suffer dual-write loss between DB and Kafka.</li>
</ul>`
    },
    {
      id: 17, level: 'Expert', lab: 'clocks',
      title: 'FLP Impossibility, Leader Election & Consensus',
      summary: 'Understand why consensus is fundamentally hard — and how Raft and Paxos stay safe in practice.',
      body: `
<p>The landmark <strong>FLP Theorem (1985)</strong> proves that in a purely asynchronous network (unbounded message delay), <em>no deterministic consensus protocol can tolerate even a single crash fault</em>. Why? Because you can never distinguish a dead node from a slow network packet.</p>
<h4>How Real Systems Solve It</h4>
<ul>
  <li><strong>Safety Always, Liveness Eventually:</strong> Protocols like <strong>Raft</strong> and <strong>Paxos</strong> assume <em>partial synchrony</em> — randomized election timeouts ensure a single leader eventually wins, while <strong>majority quorums (⌊N/2⌋ + 1)</strong> mathematically prevent split-brain even during wild packet delays!</li>
  <li><strong>Key Invariant:</strong> Any two majorities overlap in at least 1 node, guaranteeing the latest committed log entry survives every election.</li>
</ul>`
    },
    {
      id: 18, level: 'Expert', lab: 'crdt',
      title: 'CRDTs & Local-First Software',
      summary: 'Achieve guaranteed conflict-free convergence offline with zero central coordination.',
      body: `
<p><strong>Conflict-Free Replicated Data Types (CRDTs)</strong> are data structures whose merge operation <code>⊔</code> forms a <strong>join-semilattice</strong>:</p>
<pre>1. Commutative:   A ⊔ B = B ⊔ A   (message order doesn't matter!)
2. Associative:   (A ⊔ B) ⊔ C = A ⊔ (B ⊔ C)  (grouping doesn't matter!)
3. Idempotent:    A ⊔ A = A       (duplicate retries are harmless!)</pre>
<p>These three algebraic laws guarantee that ANY replicas receiving ANY subset of updates in ANY order automatically converge to the exact same state — powering Google-Docs-style offline editing (Figma, Yjs, Automerge, Redis Enterprise)!</p>
<div class="callout ok"><strong>Also Remember — Testing Concurrent Code:</strong> Unit tests rarely catch rare interleavings. Production teams rely on <strong>deterministic simulation testing</strong> (FoundationDB), <strong>TSan / Loom</strong> (Rust model checker), and <strong>Jepsen</strong> fault injection to uncover hidden bugs!</div>`
    }
  ];

  global.CONC_TUTORIAL = TUTORIAL;
})(window);
