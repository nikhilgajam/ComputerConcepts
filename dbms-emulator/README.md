# DBMS Studio — Databases, SQL, Storage Engines, ACID & Distributed DBs

Zero-dependency, offline-ready (`file://`) interactive **DBMS Studio** featuring **9 live labs**, a **searchable Reference sheet**, **`Ctrl+K` Quick Jump**, and an **18-lesson beginner-to-expert tutorial** with `localStorage`-persisted progress.

## Labs Included
1. **SQL Playground & Optimizer** — 5-table schema (`departments`, `students`, `courses`, `enrollments`, `payments` with `NULL` edge cases), live Schema Browser, `SELECT`/`DISTINCT`/`AS`/`WHERE` (`AND`/`OR`/`NOT`/`LIKE`/`IN`/`BETWEEN`/`IS NULL`), `INNER`/`LEFT JOIN`, `GROUP BY`/`HAVING`, aggregates, `ORDER BY`/`LIMIT`/`OFFSET`, `INSERT`/`UPDATE`/`DELETE`/`CREATE TABLE`/`DROP TABLE`, live `EXPLAIN` plan trees, and 1M-row Query Plan Cost Estimator.
2. **ER Modeling & DDL Generator** — Interactive University & E-Commerce SVG schemas, 7 key types reference, cardinality mapping, and copy-ready DDL for PostgreSQL, MySQL InnoDB, and SQLite.
3. **Normalization & FD Calculator** — `UNF → 1NF → 2NF → 3NF → BCNF` decomposition stepper plus a live **Attribute Closure `X⁺`**, **Minimal Candidate Keys**, and **2NF/3NF/BCNF Violation** analyzer.
4. **B+ Tree Index Visualizer** — Order 3/4/5 B+ Tree with insert/delete/search, linked leaf **Range Scan**, and page-level height/capacity calculator.
5. **LSM-Tree & Storage Engine** — `WAL + MemTable → L0/L1/L2 SSTables` simulator with tombstones, Bloom filter skips, compaction, and **RUM Conjecture** metrics.
6. **Execution & Join Algorithms** — I/O cost comparator (`NLJ`, `Block NLJ`, `Index NLJ`, `Sort-Merge`, `Grace Hash`) and clickable SQL Logical Execution Order pipeline.
7. **ACID, 2PL & MVCC** — Bank Transfer Atomicity/WAL simulator, ANSI/real isolation matrix, interactive 2PL Lock Conflict Matrix with **Wait-For Graph** deadlock detection, and **MVCC Snapshot Isolation** timeline.
8. **WAL & ARIES Crash Recovery** — Inject a crash mid-flight and step through `Analysis → Redo → Undo` (Steal/No-Force, ATT, DPT, CLRs).
9. **Replication, Sharding & Workload Advisor** — `Sync / Semi-Sync / Async` replication lag simulator, `Range / Hash / Consistent Hash / Directory` sharding router (`N → N+1` reshards), and interactive SQL/NoSQL/Vector DB Advisor.

## Architecture
- `index.html` — Workspace shell, 9 lab views, Tutorial/Reference/Palette modals, shortcuts (`1`–`9`, `Ctrl+K`, `?`, `Esc`)
- `css/styles.css` — Shared dark engineering stylesheet
- `js/engines.js` — All database engines & calculators
- `js/reference.js` — Searchable quick-reference dataset
- `js/tutorial.js` — 18-lesson beginner-to-expert curriculum
- `js/app.js` — UI controller & SVG renderers

Open [`index.html`](index.html) directly in any modern browser.
