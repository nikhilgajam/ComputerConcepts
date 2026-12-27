/* ============================================================================
   Distributed Data & Big Data Studio — Searchable Quick Reference
   Exposes window.BIGDATA_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.BIGDATA_REFERENCE = [
    {
      cat: 'MapReduce',
      title: 'MapReduce Execution Pipeline',
      code: 'Input Splits → Map(k1,v1) → [Combiner] → Partition(hash(k)%R)\n             → Shuffle & Sort (network!) → Reduce(k2, list<v2>) → Output',
      notes: 'Combiners run locally inside each mapper to pre-aggregate associative/commutative ops (SUM, MIN, MAX, COUNT). They are NOT valid for raw AVG unless you emit (sum, count) pairs.'
    },
    {
      cat: 'MapReduce',
      title: 'Hash Partitioning & Reducer Balance',
      code: 'partition(key) = abs(hash(key)) mod R\nSame key ALWAYS lands on the same reducer R_i.',
      notes: 'A skewed key (e.g., NULL or a celebrity user_id) funnels disproportionately to one reducer, creating a straggler that stalls the entire job.'
    },
    {
      cat: 'Spark',
      title: 'Narrow vs Wide Transformations',
      code: 'Narrow (1-to-1, pipelined inside 1 Stage):\n  map, flatMap, filter, mapPartitions, union, coalesce(decrease)\n\nWide (Shuffle boundary → new Stage!):\n  reduceByKey, groupByKey, join, distinct, repartition, sortBy',
      notes: 'Spark builds a lazy DAG of stages separated by wide shuffle boundaries. Narrow ops fuse into a single JVM loop with zero network transfer.'
    },
    {
      cat: 'Spark',
      title: 'reduceByKey vs groupByKey',
      code: 'BAD : rdd.groupByKey().mapValues(vals => vals.sum)  // shuffles ALL raw rows\nGOOD: rdd.reduceByKey((a, b) => a + b)              // map-side combine first!',
      notes: 'reduceByKey shrinks shuffle volume dramatically when keys repeat inside a partition and prevents executor OutOfMemoryError on skewed keys.'
    },
    {
      cat: 'Spark',
      title: 'Data Skew Mitigation (Salting & Broadcast)',
      code: 'Salting   : key → key + "_" + rand(0..S-1) → partial agg → strip salt → final agg\nBroadcast : small dim table (<10-100 MB) sent to every executor\nAQE (3.x) : spark.sql.adaptive.skewJoin.enabled = true',
      notes: 'Broadcast Hash Join eliminates shuffling the large fact table completely. Key salting splits a hot key across S tasks to kill stragglers.'
    },
    {
      cat: 'Storage',
      title: 'Row vs Columnar Storage Formats',
      code: 'Row (CSV/JSON/Avro)     : Great for OLTP writes & full-row reads\nColumnar (Parquet/ORC)  : Great for OLAP scans, SUM/AVG, wide tables\n  • Column Pruning      : Skip unselected column chunks entirely\n  • Zone-Map Pushdown   : Skip row groups via min/max stats\n  • Encodings           : Dictionary, RLE, Delta, Bit-Packing + ZSTD/Snappy',
      notes: 'Columnar compression ratios of 4×–10× are common because adjacent values in a column share type and repeating domains.'
    },
    {
      cat: 'Storage',
      title: 'Parquet Row Group & Zone-Map Anatomy',
      code: 'Parquet File = [Row Group 0] [Row Group 1] ... [Footer Metadata]\nEach Row Group (~128–512 MB) stores Column Chunks + min/max stats.\nFilter WHERE date >= "2026-03-01" skips any RG with max(date) < "2026-03-01".',
      notes: 'Sorting or Z-Ordering data on common filter columns maximizes row-group skipping; randomly shuffled data defeats min/max pruning.'
    },
    {
      cat: 'Probabilistic',
      title: 'HyperLogLog (HLL) Cardinality Sketch',
      code: 'm = 2^p registers (p ∈ [4..16]) | Memory = m × 6 bits (12 KB at p=14)\nIndex j = top p bits of h(x) | ρ = leadingZeros(remaining) + 1\nM[j] = max(M[j], ρ)\nE = α_m · m² / Σ 2^(-M[j])     | Standard Error ≈ 1.04 / √m',
      notes: 'Small-range linear counting (m · ln(m / V)) fixes harmonic-mean bias when many registers are still zero. HLLs are mergeable via element-wise max!'
    },
    {
      cat: 'Probabilistic',
      title: 'Count-Min Sketch (CMS) Frequency Bounds',
      code: 'Table: d hash rows × w counter columns (d = ⌈ln(1/δ)⌉, w = ⌈e/ε⌉)\nupdate(x, c) : table[r][h_r(x)] += c  for r = 0..d-1\nestimate(x)  : min_r( table[r][h_r(x)] )\nGuarantee    : true(x) ≤ estimate(x) ≤ true(x) + ε·N  with prob ≥ 1−δ',
      notes: 'Because counters only increment and collisions only add non-negative noise, CMS NEVER undercounts. Ideal for heavy hitters and network telemetry.'
    },
    {
      cat: 'Probabilistic',
      title: 'MinHash & LSH Banding Formula',
      code: 'Jaccard(A, B) = |A ∩ B| / |A ∪ B|\nPr[min(h(A)) == min(h(B))] = Jaccard(A, B)\nLSH (b bands × r rows, k = b·r):\n  P(candidate pair | s) = 1 − (1 − s^r)^b\n  Inflection threshold  t ≈ (1 / b)^(1 / r)',
      notes: 'MinHash shrinks massive documents into k integers. LSH avoids O(N²) pairwise comparisons by hashing bands into buckets so only likely matches collide.'
    },
    {
      cat: 'Streaming',
      title: 'Event Time, Processing Time & Watermarks',
      code: 'Event Time      : Timestamp when the event actually occurred on client\nProcessing Time : Wall-clock time when the stream processor receives it\nWatermark(t)    : Assertion that events with eventTime < t are mostly complete\nHeuristic       : Watermark = max(eventTimeSeen) − slack',
      notes: 'Higher watermark slack tolerates more out-of-order events at the cost of higher window emit latency. Allowed lateness retriggers already-emitted windows.'
    },
    {
      cat: 'Streaming',
      title: 'Stream Window Types',
      code: 'Tumbling : Fixed, non-overlapping [0,10), [10,20)   (size W)\nSliding  : Overlapping [0,10), [5,15), [10,20)      (size W, slide S)\nSession  : Activity bursts closed after gap G of silence',
      notes: 'Events arriving past (windowEnd + allowedLateness) are dropped or routed to a dead-letter / side-output stream for offline reconciliation.'
    },
    {
      cat: 'Architecture',
      title: 'Lambda vs Kappa vs Medallion Lakehouse',
      code: 'Lambda    : Batch Layer + Speed Layer + Serving merge (2 codebases!)\nKappa     : Immutable Kafka log + 1 Streaming job + Replay for backfill\nLakehouse : Object Storage + Open Table Format (Iceberg/Delta/Hudi)\n            Bronze (raw) → Silver (cleaned/ACID) → Gold (BI aggregates)',
      notes: 'Table formats add ACID snapshots, schema evolution, time travel, and hidden partitioning on top of immutable Parquet files in S3/GCS/ADLS.'
    },
    {
      cat: 'Architecture',
      title: 'Small-Files Problem & Partition Sizing',
      code: 'Sweet Spot : 128 MB – 512 MB per Parquet file\nDanger     : < 16 MB average → LIST/RPC/metadata planning dominates!\nFixes      : Coarsen time grain (hour→day), drop high-card keys,\n             run OPTIMIZE compaction, use Iceberg hidden partitioning',
      notes: 'Never partition by user_id, UUID, or timestamp! Cardinality × retention × writers explodes into millions of tiny files.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
