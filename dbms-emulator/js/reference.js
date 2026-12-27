/* ============================================================================
   DBMS Studio — Searchable Reference Cheat Sheet
   ============================================================================ */
(function (global) {
  'use strict';

  global.DB_REFERENCE = [
    {
      cat: 'SQL Syntax',
      title: 'Core SELECT & Logical Order',
      code: 'SELECT [DISTINCT] col, AGG(x) AS alias\nFROM t1 JOIN t2 ON t1.id = t2.t1_id\nWHERE row_filter\nGROUP BY col\nHAVING agg_filter\nORDER BY alias DESC\nLIMIT n OFFSET m;',
      notes: 'Logical order: FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT.'
    },
    {
      cat: 'SQL Syntax',
      title: 'NULL Semantics & 3-Valued Logic',
      code: 'WHERE col IS NULL       -- TRUE if missing\nWHERE col IS NOT NULL\nCOALESCE(col, \'fallback\')\nCOUNT(*)                -- counts NULL rows\nCOUNT(col)              -- skips NULLs',
      notes: 'In SQL, NULL = NULL evaluates to UNKNOWN (never TRUE). Aggregates AVG/SUM/MIN/MAX ignore NULLs.'
    },
    {
      cat: 'SQL Syntax',
      title: 'CTEs & Recursive CTEs',
      code: 'WITH RECURSIVE tree AS (\n  SELECT id, parent_id, 0 AS depth FROM nodes WHERE parent_id IS NULL\n  UNION ALL\n  SELECT n.id, n.parent_id, t.depth + 1\n  FROM nodes n JOIN tree t ON n.parent_id = t.id\n)\nSELECT * FROM tree;',
      notes: 'CTEs improve readability. PostgreSQL 12+ inlines non-recursive CTEs unless marked MATERIALIZED.'
    },
    {
      cat: 'Window Functions',
      title: 'ROW_NUMBER, RANK & DENSE_RANK',
      code: 'SELECT name, dept, gpa,\n  ROW_NUMBER() OVER (PARTITION BY dept ORDER BY gpa DESC) AS rn,\n  RANK()       OVER (PARTITION BY dept ORDER BY gpa DESC) AS rnk,\n  DENSE_RANK() OVER (PARTITION BY dept ORDER BY gpa DESC) AS drnk\nFROM students;',
      notes: 'Ties: ROW_NUMBER assigns 1,2,3 | RANK leaves gaps 1,1,3 | DENSE_RANK has no gaps 1,1,2.'
    },
    {
      cat: 'Window Functions',
      title: 'LAG, LEAD & Running Totals',
      code: 'SELECT day, revenue,\n  LAG(revenue, 1, 0) OVER (ORDER BY day) AS prev_day,\n  LEAD(revenue, 1)   OVER (ORDER BY day) AS next_day,\n  SUM(revenue)       OVER (ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total\nFROM sales;',
      notes: 'Window functions keep every row intact (unlike GROUP BY, which collapses rows).'
    },
    {
      cat: 'Indexes',
      title: 'B+ Tree (Default Index)',
      code: 'CREATE INDEX idx_stu_dept_gpa ON students (dept, gpa DESC);',
      notes: 'Best for equality (=), ranges (<, BETWEEN), ORDER BY, and prefix LIKE \'foo%\'. Follows leftmost prefix rule!'
    },
    {
      cat: 'Indexes',
      title: 'Hash, GIN, GiST & BRIN',
      code: 'Hash : O(1) equality only (no range/sort)\nGIN  : Inverted index (JSONB, arrays, full-text)\nGiST : Spatial / geo / overlapping ranges\nBRIN : Block Range min/max (tiny! huge time-series)',
      notes: 'Pick BRIN when rows are naturally ordered by timestamp; pick GIN for JSONB key/value or full-text search.'
    },
    {
      cat: 'Indexes',
      title: 'Covering Index & Index-Only Scan',
      code: 'CREATE INDEX idx_pay_cov ON payments (student_id) INCLUDE (amount, status);',
      notes: 'Stores payload columns in leaf pages so queries satisfy SELECT without random heap page fetches.'
    },
    {
      cat: 'Indexes',
      title: 'Vector Indexes (HNSW / IVFFlat)',
      code: 'CREATE INDEX ON docs USING hnsw (embedding vector_cosine_ops);',
      notes: 'HNSW gives fast high-recall ANN search (higher RAM). IVFFlat uses k-means clusters (lower RAM, faster build).'
    },
    {
      cat: 'Isolation',
      title: 'ANSI SQL Isolation Levels vs Real Engines',
      code: 'Read Uncommitted : Dirty, Non-Repeat, Phantom possible\nRead Committed   : Prevents Dirty (PG default)\nRepeatable Read  : Prevents Dirty + Non-Repeat (InnoDB default, PG uses SI)\nSerializable     : Full serial equivalence (PG SSI)',
      notes: 'PostgreSQL MVCC Repeatable Read actually prevents Phantom Reads too, via Snapshot Isolation!'
    },
    {
      cat: 'Normalization',
      title: 'Normal Form Checklist',
      code: '1NF  : Atomic values, no repeating groups\n2NF  : 1NF + no partial dependency on composite PK\n3NF  : 2NF + no transitive dependency (key → non-key → non-key)\nBCNF : For every non-trivial FD X → Y, X is a superkey\n4NF  : No non-trivial multi-valued dependencies',
      notes: 'OLTP targets 3NF/BCNF for write integrity. OLAP star schemas intentionally denormalize for fast scans.'
    },
    {
      cat: 'ACID & Dist',
      title: 'ACID vs BASE & CAP Theorem',
      code: 'ACID : Atomicity, Consistency, Isolation, Durability\nBASE : Basically Available, Soft State, Eventual Consistency\nCAP  : During a network Partition (P), pick Consistency (CP) or Availability (AP)\nPACELC: Else Latency (EL) vs Consistency (EC)',
      notes: 'CP systems: CockroachDB, Spanner, etcd. AP systems: Cassandra, DynamoDB (eventual mode).'
    },
    {
      cat: 'Storage',
      title: 'WAL, ARIES & LSM RUM Conjecture',
      code: 'WAL   : Flush log BEFORE dirty page (Steal / No-Force)\nARIES : Analysis → Redo (repeat history) → Undo (CLRs)\nRUM   : Can optimize at most 2 of Read, Update(Write), Memory(Space) Overhead',
      notes: 'B+ Trees optimize Reads (lower RA). LSM-Trees optimize Writes (lower WA, higher RA/compaction).'
    },
    {
      cat: 'Dialects',
      title: 'Key Differences: PG vs MySQL vs SQLite',
      code: 'Auto PK : GENERATED AS IDENTITY | AUTO_INCREMENT | INTEGER PRIMARY KEY\nUpsert  : ON CONFLICT DO UPDATE | ON DUPLICATE KEY UPDATE | ON CONFLICT\nJSON    : JSONB (indexed!)        | JSON                     | JSON1 text\nMVCC    : Tuple versions + VACUUM | Undo log + clustered PK | Single-writer WAL',
      notes: 'InnoDB clusters table rows inside the Primary Key B+ Tree — pick narrow, monotonic PKs!'
    }
  ];
})(window);
