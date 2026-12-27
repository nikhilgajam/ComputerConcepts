/* ============================================================================
   DBMS Studio — 18-Lesson Beginner-to-Expert Curriculum
   ============================================================================ */
(function (global) {
  'use strict';

  global.DB_TUTORIALS = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'sql', labLabel: 'Open SQL Playground',
      title: '1. DBMS Architecture & File Systems vs DBs',
      body: `
        <p>Before databases, applications stored records directly in flat CSV or binary files. That quickly breaks down once multiple users read and write concurrently, schemas evolve, or a power outage strikes mid-write.</p>
        <h4>Why a DBMS Exists</h4>
        <ul>
          <li><strong>Data Independence:</strong> Separate logical queries (SQL) from physical storage layout (pages, indexes).</li>
          <li><strong>Concurrency &amp; Transactions:</strong> Thousands of clients mutate rows simultaneously without corrupting balances.</li>
          <li><strong>Crash Recovery:</strong> Write-Ahead Logging ensures committed data survives sudden crashes.</li>
          <li><strong>Integrity &amp; Security:</strong> Constraints (PK, FK, UNIQUE, CHECK) enforced by the engine, not fragile app code.</li>
        </ul>
        <pre>Client App → Parser → Query Optimizer → Execution Engine
                                            ↓
                 Buffer Pool (RAM) ↔ Storage Engine (B+ Tree / LSM)
                                            ↓
                                    Disk (Data + WAL)</pre>
        <p>Use the <strong>SQL Playground</strong> to inspect our live 5-table university database (<code>departments</code>, <code>students</code>, <code>courses</code>, <code>enrollments</code>, <code>payments</code>) and view estimated query plans.</p>`
    },
    {
      id: 2, level: 'Beginner', est: '7 min', labView: 'er', labLabel: 'Open ER & Keys Lab',
      title: '2. Relational Model & Keys',
      body: `
        <p>Edgar F. Codd’s relational model stores data in mathematical relations (tables) where rows are unordered tuples and columns hold typed domains.</p>
        <h4>The 7 Key Types You Must Know</h4>
        <ul>
          <li><strong>Superkey:</strong> Any column set that uniquely identifies a row (e.g., <code>{id}</code> or <code>{id, email}</code>).</li>
          <li><strong>Candidate Key:</strong> A <em>minimal</em> superkey with no redundant attributes (<code>{id}</code>, <code>{email}</code>).</li>
          <li><strong>Primary Key (PK):</strong> The chosen candidate key (NOT NULL + UNIQUE).</li>
          <li><strong>Alternate Key:</strong> Candidate keys not selected as the PK.</li>
          <li><strong>Composite Key:</strong> A PK formed by multiple columns, like <code>(student_id, course_id, semester)</code>.</li>
          <li><strong>Surrogate Key:</strong> An artificial ID (auto-increment int or UUIDv7) vs a natural business key.</li>
          <li><strong>Foreign Key (FK):</strong> References a PK in another table to enforce referential integrity.</li>
        </ul>
        <p>Open the <strong>ER &amp; DDL Lab</strong> to inspect every PK/FK and switch between PostgreSQL, MySQL InnoDB, and SQLite DDL.</p>`
    },
    {
      id: 3, level: 'Beginner', est: '8 min', labView: 'er', labLabel: 'Open ER Schema',
      title: '3. ER Modeling & Schema Design',
      body: `
        <p>Entity-Relationship (ER) modeling translates messy real-world requirements into clean relational tables before writing a single line of SQL.</p>
        <h4>Mapping Cardinalities to Tables</h4>
        <ul>
          <li><strong>1 : 1</strong> — Merge into one table, or place a <code>UNIQUE FK</code> on the optional side.</li>
          <li><strong>1 : N</strong> — Place the <code>FK</code> on the “many” side (e.g., <code>students.dept_id → departments.id</code>).</li>
          <li><strong>M : N</strong> — Create a <em>junction (associative) table</em> with two FKs forming a composite PK (e.g., <code>enrollments</code>, <code>order_items</code>).</li>
        </ul>
        <p><strong>Pro Tip:</strong> Junction tables often carry relationship attributes like <code>grade</code>, <code>semester</code>, or <code>unit_price_cents</code> captured at order time.</p>
        <p>Toggle between the <strong>University</strong> and <strong>E-Commerce</strong> ER diagrams in the ER Lab to see real self-referencing FKs (<code>categories.parent_id</code>) and M:N junction tables.</p>`
    },
    {
      id: 4, level: 'Beginner', est: '8 min', labView: 'sql', labLabel: 'Try SQL CRUD & NULLs',
      title: '4. SQL Basics — CRUD, Filtering & NULLs',
      body: `
        <p>SQL is <em>declarative</em>: you specify <strong>what</strong> data you want, not the loops required to fetch it. Mastering CRUD and <code>NULL</code> semantics prevents the most common production bugs.</p>
        <pre>SELECT name, dept, gpa
FROM students
WHERE gpa &gt;= 3.7 AND email IS NOT NULL
ORDER BY gpa DESC
LIMIT 5;</pre>
        <h4>Three-Valued Logic (TRUE / FALSE / UNKNOWN)</h4>
        <p><code>NULL</code> means “unknown or missing.” Comparisons like <code>gpa = NULL</code> evaluate to <code>UNKNOWN</code> and return <strong>zero rows</strong>. Always use <code>IS NULL</code> or <code>IS NOT NULL</code>.</p>
        <p>In the SQL Playground, notice rows with <code>NULL</code> <code>email</code>, <code>gpa</code>, and <code>paid_at</code> — test <code>SELECT * FROM students WHERE advisor_id IS NULL</code> and compare <code>COUNT(*)</code> vs <code>COUNT(gpa)</code>!</p>`
    },
    {
      id: 5, level: 'Beginner', est: '9 min', labView: 'sql', labLabel: 'Run Multi-Table JOINs',
      title: '5. Joins, Subqueries & Set Operations',
      body: `
        <p>Normalized databases split data across tables; <strong>JOINs</strong> stitch them back together on matching keys.</p>
        <ul>
          <li><strong>INNER JOIN:</strong> Keeps only rows matching in both tables.</li>
          <li><strong>LEFT OUTER JOIN:</strong> Keeps all left rows, padding unmatched right columns with <code>NULL</code>. Great for “find students with no payments/enrollments.”</li>
          <li><strong>RIGHT / FULL JOIN:</strong> Symmetric counterparts.</li>
          <li><strong>UNION vs UNION ALL:</strong> <code>UNION</code> deduplicates (sort/hash cost); <code>UNION ALL</code> simply concatenates (faster!).</li>
        </ul>
        <pre>SELECT s.name, c.title, e.grade
FROM students s
LEFT JOIN enrollments e ON s.id = e.student_id
LEFT JOIN courses c ON c.id = e.course_id;</pre>
        <p><strong>Pitfall:</strong> Putting a filter on the right table inside <code>WHERE</code> after a <code>LEFT JOIN</code> silently turns it into an <code>INNER JOIN</code>! Move it into the <code>ON</code> clause.</p>`
    },
    {
      id: 6, level: 'Intermediate', est: '10 min', labView: 'sql', labLabel: 'Test GROUP BY & HAVING',
      title: '6. Grouping, Aggregates, CTEs & Window Functions',
      body: `
        <p><code>GROUP BY</code> collapses multiple rows into one summary row per bucket. Use <code>WHERE</code> to filter rows <em>before</em> grouping, and <code>HAVING</code> to filter buckets <em>after</em> aggregation.</p>
        <pre>SELECT dept, COUNT(*) AS n, AVG(gpa) AS avg_gpa
FROM students
WHERE gpa IS NOT NULL
GROUP BY dept
HAVING COUNT(*) &gt;= 2
ORDER BY avg_gpa DESC;</pre>
        <h4>Window Functions (Keep Every Row!)</h4>
        <p>Unlike <code>GROUP BY</code>, window functions compute rankings, running totals, or neighbor diffs across a frame while preserving individual rows:</p>
        <pre>SELECT name, dept, gpa,
  DENSE_RANK() OVER (PARTITION BY dept ORDER BY gpa DESC) AS dept_rank,
  LAG(gpa)     OVER (PARTITION BY dept ORDER BY gpa DESC) AS higher_peer
FROM students;</pre>`
    },
    {
      id: 7, level: 'Intermediate', est: '10 min', labView: 'norm', labLabel: 'Open Normalization & FD Lab',
      title: '7. Functional Dependencies & Normalization (1NF → BCNF)',
      body: `
        <p>Normalization systematically removes redundant data and prevents <strong>insert, update, and delete anomalies</strong> using Functional Dependencies (<code>X → Y</code> means knowing <code>X</code> uniquely determines <code>Y</code>).</p>
        <ul>
          <li><strong>1NF:</strong> Atomic cell values, no repeating groups.</li>
          <li><strong>2NF:</strong> No partial dependency on part of a composite candidate key.</li>
          <li><strong>3NF:</strong> No transitive dependency (non-prime → non-prime). Guarantees lossless join &amp; dependency preservation.</li>
          <li><strong>BCNF:</strong> Every non-trivial FD <code>X → Y</code> has a <strong>superkey</strong> on the left side.</li>
        </ul>
        <p>Try our live <strong>Attribute Closure &amp; Candidate Key Calculator</strong> in the Normalization Lab — enter any FDs like <code>A->B, BC->D</code> to compute <code>X⁺</code>, all minimal keys, and check 2NF/3NF/BCNF violations automatically!</p>`
    },
    {
      id: 8, level: 'Intermediate', est: '9 min', labView: 'lsm', labLabel: 'Explore Storage Lab',
      title: '8. Storage Internals — Pages, Slotted Pages & Heap Files',
      body: `
        <p>Disks don’t read single rows — databases manage fixed-size <strong>pages</strong> (PostgreSQL: 8 KB, MySQL InnoDB: 16 KB, SQLite: 4 KB).</p>
        <h4>Inside a Slotted Page</h4>
        <pre>[ Header (pageLSN, free ptr) | Slot Array →   ...Free Space...   ← Row Tuples ]</pre>
        <ul>
          <li><strong>Tuple ID (TID / ctid):</strong> <code>(page_number, slot_index)</code>. Indexes point to the slot, NOT byte offsets, so compacting tuples inside a page never invalidates indexes!</li>
          <li><strong>Heap File vs Clustered Table:</strong> PostgreSQL stores rows unordered in heap pages (indexes store TID). InnoDB stores table rows directly inside the Primary Key B+ Tree leaves.</li>
        </ul>`
    },
    {
      id: 9, level: 'Intermediate', est: '10 min', labView: 'btree', labLabel: 'Open B+ Tree Lab',
      title: '9. B+ Tree & Hash Indexes',
      body: `
        <p>Why do almost all relational databases use <strong>B+ Trees</strong> instead of binary search trees or hash maps?</p>
        <ul>
          <li><strong>High Fanout, Shallow Height:</strong> An 8 KB page holds hundreds of keys — even <strong>100 million rows</strong> fit in height 3–4 (just 3–4 page hops!).</li>
          <li><strong>Values Only in Leaves:</strong> Internal nodes pack more separator keys, dramatically increasing fanout.</li>
          <li><strong>Linked Leaf Pages:</strong> Sequential sibling pointers turn range scans (<code>BETWEEN 20 AND 45</code>) into blazing-fast linear scans.</li>
          <li><strong>Hash Indexes:</strong> O(1) equality only; cannot accelerate <code>&lt;</code>, <code>BETWEEN</code>, <code>ORDER BY</code>, or prefix <code>LIKE</code>.</li>
        </ul>
        <p>Use the <strong>B+ Tree Lab</strong> to switch order (3/4/5), trigger splits, run point searches, and watch a <strong>Range Scan</strong> hop across linked leaf pointers!</p>`
    },
    {
      id: 10, level: 'Advanced', est: '10 min', labView: 'btree', labLabel: 'Open Capacity Calculator',
      title: '10. Advanced Indexing — Composite, Covering, GIN, BRIN & Vector',
      body: `
        <p>Modern DBMS engines ship specialized index structures for wildly different access patterns:</p>
        <ul>
          <li><strong>Composite Index (Leftmost Prefix):</strong> An index on <code>(a, b, c)</code> serves queries on <code>a</code>, <code>(a,b)</code>, and <code>(a,b,c)</code> — NOT <code>b</code> alone. Put equality columns before range columns!</li>
          <li><strong>Covering Index (<code>INCLUDE</code>):</strong> Packs selected columns in the leaf so Postgres runs an <em>Index-Only Scan</em> with zero random heap fetches.</li>
          <li><strong>GIN:</strong> Inverted index for JSONB, arrays, and full-text search.</li>
          <li><strong>BRIN:</strong> Tiny min/max summary per 128-page block — orders of magnitude smaller than B+ Tree for append-only timestamps!</li>
          <li><strong>HNSW / IVFFlat:</strong> Approximate Nearest Neighbor indexes for AI embeddings (<code>pgvector</code>, Qdrant).</li>
        </ul>`
    },
    {
      id: 11, level: 'Advanced', est: '9 min', labView: 'sql', labLabel: 'Run EXPLAIN Plans',
      title: '11. Query Optimization & Execution Plans',
      body: `
        <p>Every SQL statement goes through a <strong>Cost-Based Optimizer (CBO)</strong> that inspects table statistics (row counts, histograms, MCVs) and compares candidate plans by estimated CPU + I/O cost.</p>
        <p>Prefix any query in the SQL Playground with <code>EXPLAIN</code> to inspect the operator tree from bottom (scans) to top (sort/limit).</p>
        <h4>Why Indexes Sometimes Lose to Seq Scan</h4>
        <p>When a query matches &gt; 10–20% of rows, jumping randomly between index leaves and heap pages costs <strong>more</strong> than streaming the table sequentially. Use our <strong>Query Plan Cost Estimator</strong> to see the exact crossover selectivity %!</p>`
    },
    {
      id: 12, level: 'Advanced', est: '10 min', labView: 'exec', labLabel: 'Compare Join Algorithms',
      title: '12. Join Algorithms — NLJ, Hash & Sort-Merge',
      body: `
        <p>How does a database actually execute <code>R JOIN S</code> when neither table fits in RAM?</p>
        <ul>
          <li><strong>Block Nested Loop Join:</strong> Scans S once per memory-sized chunk of R. Cost: <code>R + ⌈R/(B-2)⌉ × S</code>.</li>
          <li><strong>Index Nested Loop Join:</strong> Probes a B+ Tree on S for each matching row of R. Dominant when R is small &amp; selective.</li>
          <li><strong>Grace Hash Join:</strong> Partitions both tables by hash into disk buckets, then hashes each bucket in RAM. Cost: <code>3 × (R + S)</code> — king of large equi-joins!</li>
          <li><strong>Sort-Merge Join:</strong> Sorts both sides then merges in one pass. Wins when inputs are already sorted or for inequality joins.</li>
        </ul>
        <p>Open the <strong>Execution &amp; Joins Lab</strong> to tweak page counts, buffer frames, and index availability and watch the winner flip in real time.</p>`
    },
    {
      id: 13, level: 'Intermediate', est: '8 min', labView: 'acid', labLabel: 'Run Bank Transfer TX',
      title: '13. Transactions & ACID Properties',
      body: `
        <p>A transaction groups multiple reads/writes into a single logical unit that either fully succeeds or leaves zero trace.</p>
        <ul>
          <li><strong>Atomicity:</strong> All-or-nothing (via Undo / Rollback logs).</li>
          <li><strong>Consistency:</strong> Every committed state preserves schema constraints &amp; business invariants.</li>
          <li><strong>Isolation:</strong> Concurrent transactions appear not to interfere with each other.</li>
          <li><strong>Durability:</strong> Once <code>COMMIT</code> returns, the change survives crashes (via <code>fsync</code>ed WAL).</li>
        </ul>
        <p>Test both <strong>COMMIT</strong> and <strong>FAIL MID-WAY (ROLLBACK)</strong> in the ACID Lab and watch WAL records undo partial debits.</p>`
    },
    {
      id: 14, level: 'Advanced', est: '11 min', labView: 'acid', labLabel: 'Test 2PL & Deadlocks',
      title: '14. Concurrency Control — 2PL, Deadlocks & Isolation Levels',
      body: `
        <p>Under <strong>Strict Two-Phase Locking (2PL)</strong>, transactions acquire Shared (<code>S</code>) locks to read and Exclusive (<code>X</code>) locks to write, holding all locks until COMMIT/ROLLBACK.</p>
        <h4>How Deadlocks Happen</h4>
        <p>If <code>TX1</code> holds <code>Row A</code> and waits for <code>Row B</code> while <code>TX2</code> holds <code>Row B</code> and waits for <code>Row A</code>, the <strong>Wait-For Graph</strong> contains a cycle (<code>TX1 → TX2 → TX1</code>). The engine breaks it by aborting one victim transaction.</p>
        <p>Reproduce a real deadlock cycle in our <strong>2PL Lock Matrix &amp; Wait-For Graph</strong> right inside the ACID Lab!</p>`
    },
    {
      id: 15, level: 'Advanced', est: '11 min', labView: 'acid', labLabel: 'Inspect MVCC Timeline',
      title: '15. MVCC — PostgreSQL & InnoDB Internals',
      body: `
        <p><strong>Multi-Version Concurrency Control (MVCC)</strong> keeps multiple versions of a row so <em>readers never block writers and writers never block readers</em>.</p>
        <ul>
          <li><strong>PostgreSQL:</strong> Every tuple carries hidden <code>xmin</code> (creating txid) and <code>xmax</code> (deleting/updating txid). Updates append a new tuple version; <code>VACUUM</code> later reclaims dead tuples no active snapshot can see.</li>
          <li><strong>MySQL InnoDB:</strong> Updates the row in-place inside the clustered index and saves previous versions in an <strong>Undo Log</strong> chain.</li>
        </ul>
        <p>Step through all three <strong>MVCC Snapshot Isolation</strong> scenarios in the ACID Lab (Snapshot Consistency, No Dirty Reads, First-Committer-Wins Write Conflict).</p>`
    },
    {
      id: 16, level: 'Expert', est: '12 min', labView: 'wal', labLabel: 'Run ARIES Crash Recovery',
      title: '16. Crash Recovery — WAL & ARIES',
      body: `
        <p>High-performance databases use a <strong>Steal / No-Force</strong> buffer policy: uncommitted dirty pages may be flushed to disk early (<em>Steal</em>), and committed pages stay in RAM without immediate flush (<em>No-Force</em>). The <strong>WAL rule</strong> guarantees the log record hits disk first.</p>
        <h4>The 3 Phases of ARIES Recovery</h4>
        <ol>
          <li><strong>Analysis:</strong> Scan forward from the last fuzzy <code>CHECKPOINT</code> to rebuild the Active Transaction Table (ATT) and Dirty Page Table (DPT).</li>
          <li><strong>Redo (Repeating History):</strong> Replay every logged update from <code>min(recLSN)</code> unless disk <code>pageLSN &gt;= LSN</code>.</li>
          <li><strong>Undo:</strong> Walk loser transactions backward in reverse LSN order, restoring before-images and appending <strong>CLRs</strong> (Compensation Log Records) so even a crash <em>during recovery</em> is safe!</li>
        </ol>
        <p>Inject a crash and step through all 3 phases interactively in the <strong>WAL &amp; ARIES Lab</strong>.</p>`
    },
    {
      id: 17, level: 'Expert', est: '11 min', labView: 'lsm', labLabel: 'Simulate LSM-Tree',
      title: '17. LSM-Trees & Columnar Stores (OLTP vs OLAP)',
      body: `
        <p>While B+ Trees shine for read-heavy OLTP, random in-place updates hurt write-heavy workloads. <strong>LSM-Trees</strong> (RocksDB, Cassandra, ScyllaDB, LevelDB) convert every write into sequential appends:</p>
        <pre>PUT/DEL → WAL + MemTable (RAM) → Flush → L0 SSTables → Compaction → L1 / L2</pre>
        <ul>
          <li><strong>Tombstones:</strong> Deletes append a marker; space is only reclaimed during bottom-level compaction.</li>
          <li><strong>Bloom Filters:</strong> Probabilistic bit arrays skip SSTables that definitely do not contain a key (0 wasted disk reads!).</li>
          <li><strong>RUM Conjecture:</strong> You can optimize at most 2 of <em>Read</em>, <em>Update (Write)</em>, and <em>Memory (Space)</em> overhead.</li>
          <li><strong>Columnar OLAP (ClickHouse, Parquet):</strong> Stores values by column instead of row for 10× compression and vectorized SIMD scans.</li>
        </ul>`
    },
    {
      id: 18, level: 'Expert', est: '12 min', labView: 'dist', labLabel: 'Open Distributed DB Lab',
      title: '18. Distributed Databases — Replication, Sharding, NewSQL & CAP',
      body: `
        <p>When a single server hits storage, CPU, or latency limits, databases scale out via <strong>replication</strong> (copies for availability/reads) and <strong>sharding</strong> (partitioning for writes/capacity).</p>
        <ul>
          <li><strong>Sync vs Semi-Sync vs Async Replication:</strong> Trades write latency for durability (RPO) and stale-read windows.</li>
          <li><strong>Sharding Strategies:</strong> Range (hotspots!), Hash <code>mod N</code> (costly reshards!), <strong>Consistent Hashing</strong> (minimal movement when adding a node), and Directory lookup.</li>
          <li><strong>CAP &amp; PACELC:</strong> Under a partition, choose Consistency (CP: CockroachDB/Spanner) or Availability (AP: Cassandra/DynamoDB).</li>
          <li><strong>Polyglot Persistence:</strong> Pair Postgres with Redis (cache), ClickHouse (analytics), or pgvector/Qdrant (AI embeddings).</li>
        </ul>
        <p>Try the live <strong>Replication Lag Simulator</strong>, <strong>Consistent Hash Router</strong>, and <strong>Workload Advisor</strong> in Lab 9!</p>`
    }
  ];
})(window);
