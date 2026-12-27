/* ============================================================================
   Distributed Data & Big Data Studio — Pure Algorithmic Engines
   Exposes window.BigDataEngines (100% offline, deterministic, zero deps)
   ============================================================================ */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     Shared Utilities: Seeded PRNG, Hashing, Byte Size Helpers
     ------------------------------------------------------------------------ */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash32(str, seed) {
    const s = String(str);
    let h = (2166136261 ^ ((seed || 0) >>> 0)) >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    // Murmur3 fmix32 avalanche for strong uniform bit dispersion (critical for HLL/CMS/MinHash)
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  }

  function utf8Bytes(str) {
    const s = String(str);
    let bytes = 0;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code < 0x80) bytes += 1;
      else if (code < 0x800) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff) { bytes += 4; i++; }
      else bytes += 3;
    }
    return bytes;
  }

  function formatBytes(n) {
    if (!Number.isFinite(n) || n < 0) return '0 B';
    if (n < 1024) return Math.round(n) + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function clz32FromWidth(val, width) {
    if (width <= 0) return 0;
    const masked = val & ((width === 32) ? 0xffffffff : ((1 << width) - 1));
    if (masked === 0) return width;
    const shift = 32 - width;
    return Math.clz32(masked << shift);
  }

  /* ------------------------------------------------------------------------
     LAB 1: MapReduce Step-by-Step Pipeline
     ------------------------------------------------------------------------ */
  const MAPREDUCE_PRESETS = {
    wordcount: {
      name: 'Word Count',
      desc: 'Classic word frequency aggregation across distributed document splits.',
      corpus:
`doc1: spark spark hadoop data big data fast spark
doc2: map reduce data splits data cluster map reduce
doc3: big data pipelines combine data map and reduce data
doc4: spark keeps data in memory spark fast data analytics`,
      reducers: 3,
      useCombiner: true
    },
    inverted: {
      name: 'Inverted Index',
      desc: 'Maps every term to the sorted unique list of document IDs containing it.',
      corpus:
`doc1: parquet columnar storage enables fast parquet scan
doc2: delta lake and iceberg wrap parquet files in iceberg
doc3: columnar compression shrinks columnar storage footprint
doc4: iceberg metadata tracks snapshots over parquet metadata`,
      reducers: 3,
      useCombiner: true
    },
    logstatus: {
      name: 'Log Status Counts',
      desc: 'Extracts HTTP status codes from access log splits and aggregates counts.',
      corpus:
`srv1: GET /api/items 200 | POST /login 200 | GET /old 404 | GET /api/items 200
srv2: GET /pay 500 | GET /api/items 200 | GET /old 404 | GET /health 200
srv3: POST /pay 502 | GET /api/items 200 | GET /old 404 | GET /pay 500
srv4: GET /api/items 200 | GET /static/app.js 304 | GET /health 200 | POST /pay 200`,
      reducers: 3,
      useCombiner: true
    }
  };

  function parseDocuments(rawCorpus) {
    const lines = String(rawCorpus || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const docs = [];
    lines.forEach((line, idx) => {
      const m = line.match(/^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
      if (m) docs.push({ id: m[1], text: m[2] });
      else docs.push({ id: 'doc' + (idx + 1), text: line });
    });
    return docs;
  }

  function pairBytes(k, v) {
    // Wire representation estimate: key + value + framing overhead
    return utf8Bytes(String(k)) + utf8Bytes(String(v)) + 6;
  }

  function runMapReduce(opts) {
    const mode = opts.mode || 'wordcount';
    const docs = parseDocuments(opts.corpus || '');
    const R = Math.max(1, Math.min(6, Number(opts.reducers) || 3));
    const useCombiner = Boolean(opts.useCombiner);

    const inputBytes = docs.reduce((s, d) => s + utf8Bytes(d.text), 0);

    // Phase 1: Map (one mapper task per document split)
    const mapTasks = docs.map((doc, idx) => {
      const emitted = [];
      if (mode === 'wordcount') {
        const tokens = doc.text.toLowerCase().match(/[a-z0-9]+/g) || [];
        tokens.forEach(tok => emitted.push({ k: tok, v: 1 }));
      } else if (mode === 'inverted') {
        const tokens = doc.text.toLowerCase().match(/[a-z0-9]+/g) || [];
        tokens.forEach(tok => emitted.push({ k: tok, v: doc.id }));
      } else if (mode === 'logstatus') {
        const codes = doc.text.match(/\b([1-5]\d{2})\b/g) || [];
        codes.forEach(code => emitted.push({ k: code, v: 1 }));
      }
      return {
        taskId: 'M' + idx,
        docId: doc.id,
        input: doc.text,
        emitted
      };
    });

    const totalMapRecords = mapTasks.reduce((s, t) => s + t.emitted.length, 0);
    const rawShuffleBytes = mapTasks.reduce(
      (s, t) => s + t.emitted.reduce((b, p) => b + pairBytes(p.k, p.v), 0),
      0
    );

    // Phase 2: Combine (optional local map-side aggregation)
    const combineTasks = mapTasks.map(task => {
      if (!useCombiner) {
        return { taskId: task.taskId, docId: task.docId, combined: task.emitted.slice(), skipped: true };
      }
      const grouped = new Map();
      task.emitted.forEach(p => {
        if (!grouped.has(p.k)) grouped.set(p.k, []);
        grouped.get(p.k).push(p.v);
      });
      const combined = [];
      Array.from(grouped.keys()).sort().forEach(k => {
        const vals = grouped.get(k);
        if (mode === 'inverted') {
          const uniq = Array.from(new Set(vals)).sort();
          combined.push({ k, v: uniq.join(',') });
        } else {
          const sum = vals.reduce((a, b) => a + Number(b), 0);
          combined.push({ k, v: sum });
        }
      });
      return { taskId: task.taskId, docId: task.docId, combined, skipped: false };
    });

    const totalPostCombineRecords = combineTasks.reduce((s, t) => s + t.combined.length, 0);
    const actualShuffleBytes = combineTasks.reduce(
      (s, t) => s + t.combined.reduce((b, p) => b + pairBytes(p.k, p.v), 0),
      0
    );
    const savedBytes = Math.max(0, rawShuffleBytes - actualShuffleBytes);
    const savedPct = rawShuffleBytes > 0 ? (savedBytes / rawShuffleBytes) * 100 : 0;

    // Phase 3: Shuffle & Sort across R reducers via hash(key) % R
    const partitions = Array.from({ length: R }, (_, r) => ({
      reducerId: 'R' + r,
      index: r,
      incoming: [],
      grouped: [],
      bytes: 0
    }));

    combineTasks.forEach(task => {
      task.combined.forEach(p => {
        const r = hash32(p.k, 17) % R;
        partitions[r].incoming.push({ k: p.k, v: p.v, from: task.taskId });
        partitions[r].bytes += pairBytes(p.k, p.v);
      });
    });

    partitions.forEach(part => {
      const g = new Map();
      part.incoming.forEach(rec => {
        if (!g.has(rec.k)) g.set(rec.k, []);
        g.get(rec.k).push(rec.v);
      });
      part.grouped = Array.from(g.keys()).sort().map(k => ({ k, values: g.get(k) }));
    });

    // Phase 4: Reduce
    const reducedByReducer = partitions.map(part => {
      const outputs = part.grouped.map(entry => {
        if (mode === 'inverted') {
          const docSet = new Set();
          entry.values.forEach(val => String(val).split(',').filter(Boolean).forEach(d => docSet.add(d)));
          const sortedDocs = Array.from(docSet).sort();
          return { k: entry.k, v: sortedDocs.join(', '), count: sortedDocs.length, docs: sortedDocs };
        }
        const sum = entry.values.reduce((a, b) => a + Number(b), 0);
        return { k: entry.k, v: sum, count: sum };
      });
      return { reducerId: part.reducerId, index: part.index, outputs };
    });

    const finalOutput = reducedByReducer
      .flatMap(r => r.outputs.map(o => ({ ...o, reducerId: r.reducerId })))
      .sort((a, b) => (b.count - a.count) || a.k.localeCompare(b.k));

    return {
      mode,
      reducers: R,
      useCombiner,
      docs,
      inputBytes,
      mapTasks,
      combineTasks,
      partitions,
      reducedByReducer,
      finalOutput,
      stats: {
        totalMapRecords,
        totalPostCombineRecords,
        rawShuffleBytes,
        actualShuffleBytes,
        savedBytes,
        savedPct,
        uniqueKeys: finalOutput.length
      }
    };
  }

  /* ------------------------------------------------------------------------
     LAB 2: Apache Spark DAG, Partitions & Shuffle Visualizer
     ------------------------------------------------------------------------ */
  const SPARK_PRESETS = {
    reduceByKey: {
      name: 'ETL: reduceByKey (Optimized)',
      desc: 'Narrow transformations pipeline inside Stage 0; reduceByKey does map-side partial aggregation before shuffling.',
      stages: [
        {
          id: 0, label: 'Stage 0 — Map & Local Combine', wideAfter: true, shuffleLabel: 'Shuffle Write (partial sums)',
          ops: [
            { op: 'textFile()', type: 'source', note: 'Read HDFS/S3 splits' },
            { op: 'flatMap()', type: 'narrow', note: 'Tokenize rows' },
            { op: 'filter()', type: 'narrow', note: 'Drop noise / nulls' },
            { op: 'map(k → (k,1))', type: 'narrow', note: 'Project key-value' }
          ]
        },
        {
          id: 1, label: 'Stage 1 — Shuffle Reduce & Sort', wideAfter: false, shuffleLabel: '',
          ops: [
            { op: 'reduceByKey(+)', type: 'wide', note: 'Combine per key after shuffle' },
            { op: 'mapValues()', type: 'narrow', note: 'Format metrics' },
            { op: 'write.parquet()', type: 'sink', note: 'Commit output files' }
          ]
        }
      ],
      highlightCompare: true
    },
    groupByKey: {
      name: 'Anti-Pattern: groupByKey',
      desc: 'Moves EVERY raw record over the network without map-side combining, risking executor OOM and huge shuffle I/O.',
      stages: [
        {
          id: 0, label: 'Stage 0 — Map Only (No Combine!)', wideAfter: true, shuffleLabel: 'Full Raw Shuffle (ALL records!)',
          ops: [
            { op: 'textFile()', type: 'source', note: 'Read HDFS/S3 splits' },
            { op: 'flatMap()', type: 'narrow', note: 'Tokenize rows' },
            { op: 'filter()', type: 'narrow', note: 'Drop noise / nulls' },
            { op: 'map(k → (k,1))', type: 'narrow', note: 'Emit raw pairs' }
          ]
        },
        {
          id: 1, label: 'Stage 1 — Buffer Full Lists & Sum', wideAfter: false, shuffleLabel: '',
          ops: [
            { op: 'groupByKey()', type: 'wide', note: 'Shuffle ALL raw values!' },
            { op: 'mapValues(sum)', type: 'narrow', note: 'Aggregate post-shuffle' },
            { op: 'write.parquet()', type: 'sink', note: 'Commit output files' }
          ]
        }
      ],
      highlightCompare: true
    },
    join: {
      name: 'Sort-Merge Join vs Broadcast',
      desc: 'Two-input DAG: large fact table + small dimension table. Shuffle join shuffles both sides; broadcast avoids shuffling fact table.',
      stages: [
        {
          id: 0, label: 'Stage 0 — Scan Orders (Fact)', wideAfter: true, shuffleLabel: 'Hash-Partition Orders',
          ops: [
            { op: 'parquet("orders")', type: 'source', note: 'Large table (100 GB)' },
            { op: 'filter(status="PAID")', type: 'narrow', note: 'Pushdown filter' }
          ]
        },
        {
          id: 1, label: 'Stage 1 — Scan Users (Dim)', wideAfter: true, shuffleLabel: 'Hash-Partition / Broadcast',
          ops: [
            { op: 'parquet("users")', type: 'source', note: 'Dimension (40 MB)' },
            { op: 'select(id, tier)', type: 'narrow', note: 'Column prune' }
          ]
        },
        {
          id: 2, label: 'Stage 2 — Join & Aggregate', wideAfter: false, shuffleLabel: '',
          ops: [
            { op: 'join(user_id)', type: 'wide', note: 'Merge matching partitions' },
            { op: 'agg(sum amount)', type: 'narrow', note: 'Final output' }
          ]
        }
      ],
      highlightCompare: false
    },
    repartition: {
      name: 'Repartition + Skewed Shuffle',
      desc: 'Explicit repartition(P) forces a full wide shuffle across the cluster to rebalance downstream parallelism.',
      stages: [
        {
          id: 0, label: 'Stage 0 — Ingest Raw Events', wideAfter: true, shuffleLabel: 'Full Round-Robin Shuffle',
          ops: [
            { op: 'read.json()', type: 'source', note: 'Uneven source files' },
            { op: 'select(cols)', type: 'narrow', note: 'Parse schema' }
          ]
        },
        {
          id: 1, label: 'Stage 1 — Rebalanced Processing', wideAfter: true, shuffleLabel: 'Key Shuffle (Skew Risk)',
          ops: [
            { op: 'repartition(8)', type: 'wide', note: 'Even file sizes' },
            { op: 'map(enrich)', type: 'narrow', note: 'CPU transform' }
          ]
        },
        {
          id: 2, label: 'Stage 2 — Key Aggregation', wideAfter: false, shuffleLabel: '',
          ops: [
            { op: 'reduceByKey(+)', type: 'wide', note: 'Hot key causes straggler' },
            { op: 'save()', type: 'sink', note: 'Write partitioned table' }
          ]
        }
      ],
      highlightCompare: true
    }
  };

  function simulateSparkShuffle(opts) {
    const totalRows = Math.max(100, Math.min(200000, Number(opts.rows) || 12000));
    const numKeys = Math.max(4, Math.min(500, Number(opts.numKeys) || 40));
    const partitions = Math.max(2, Math.min(12, Number(opts.partitions) || 6));
    const skew = Math.max(0, Math.min(0.95, Number(opts.skew) || 0.45));
    const useSalting = Boolean(opts.useSalting);
    const saltBuckets = useSalting ? Math.max(2, Math.min(partitions, 4)) : 1;

    const avgKeyBytes = 14;
    const avgValBytes = 8;
    const pairSize = avgKeyBytes + avgValBytes + 4; // key + val + framing

    // Assign rows to keys: hot key receives share governed by skew factor
    const hotKeyCount = Math.max(1, Math.floor(totalRows * skew));
    const remainingRows = totalRows - hotKeyCount;
    const rng = mulberry32(42019);

    const keyCounts = new Array(numKeys).fill(0);
    keyCounts[0] = hotKeyCount;
    for (let i = 0; i < remainingRows; i++) {
      const k = 1 + Math.floor(rng() * (numKeys - 1));
      keyCounts[k]++;
    }

    // groupByKey shuffles every raw record from every mapper partition
    const gbkRecords = totalRows;
    const gbkBytes = gbkRecords * pairSize;

    // reduceByKey combines locally in each input partition first
    // Approximate unique keys present per partition using occupancy probability
    const rbkRecords = keyCounts.reduce((sum, cnt) => {
      if (cnt === 0) return sum;
      const pNotInPart = Math.pow(1 - 1 / partitions, cnt);
      const expectedParts = partitions * (1 - pNotInPart);
      return sum + Math.min(cnt, Math.max(1, Math.round(expectedParts)));
    }, 0);
    const rbkBytes = rbkRecords * pairSize;

    // Compute partition load (task rows) for straggler simulation
    const partLoad = new Array(partitions).fill(0);
    keyCounts.forEach((cnt, k) => {
      if (cnt === 0) return;
      if (k === 0 && useSalting) {
        // Hot key salted across saltBuckets partitions
        const base = Math.floor(cnt / saltBuckets);
        let rem = cnt - base * saltBuckets;
        for (let s = 0; s < saltBuckets; s++) {
          const p = hash32('key_0_salt_' + s, 91) % partitions;
          partLoad[p] += base + (rem-- > 0 ? 1 : 0);
        }
      } else {
        const p = hash32('key_' + k, 91) % partitions;
        partLoad[p] += cnt;
      }
    });

    const avgLoad = totalRows / partitions;
    const maxLoad = Math.max(...partLoad);
    const skewRatio = avgLoad > 0 ? maxLoad / avgLoad : 1;
    const taskDurationsMs = partLoad.map(load => Math.round(120 + (load / Math.max(1, avgLoad)) * 380));

    return {
      totalRows,
      numKeys,
      partitions,
      skew,
      useSalting,
      saltBuckets,
      gbkRecords,
      gbkBytes,
      rbkRecords,
      rbkBytes,
      bytesSaved: Math.max(0, gbkBytes - rbkBytes),
      savingsPct: gbkBytes > 0 ? ((gbkBytes - rbkBytes) / gbkBytes) * 100 : 0,
      partLoad,
      avgLoad,
      maxLoad,
      skewRatio,
      taskDurationsMs,
      stageWallMs: Math.max(...taskDurationsMs)
    };
  }

  /* ------------------------------------------------------------------------
     LAB 3: Row vs Columnar Storage & Predicate Pushdown
     ------------------------------------------------------------------------ */
  const COL_NAMES = ['date', 'region', 'category', 'user_id', 'amount', 'status'];
  const COL_LABELS = {
    date: 'date (ISO)',
    region: 'region (low-card)',
    category: 'category (low-card)',
    user_id: 'user_id (high-card)',
    amount: 'amount (float)',
    status: 'status (RLE-friendly)'
  };

  function buildAnalyticsDataset() {
    const rng = mulberry32(202607);
    const regions = ['us-east', 'us-west', 'eu-west', 'ap-south'];
    const categories = ['compute', 'storage', 'network', 'analytics'];
    const statuses = ['COMPLETED', 'COMPLETED', 'COMPLETED', 'PENDING', 'REFUNDED'];
    const rows = [];
    // 100 rows sorted by date, partitioned into 4 row groups of 25 rows
    for (let i = 0; i < 100; i++) {
      const month = 1 + Math.floor(i / 25); // 4 row groups: Jan, Feb, Mar, Apr
      const day = 1 + (i % 25);
      const dateStr = '2026-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      const region = regions[(Math.floor(i / 7) + Math.floor(rng() * 2)) % regions.length];
      const category = categories[Math.floor(rng() * categories.length)];
      const userId = 'u_' + String(1000 + Math.floor(rng() * 88));
      const baseAmt = 20 + month * 45 + Math.floor(rng() * 140);
      const amount = Math.round(baseAmt * 100) / 100;
      // Cluster statuses for realistic RLE runs
      const status = i < 60 ? 'COMPLETED' : (i < 82 ? statuses[i % 4] : 'REFUNDED');
      rows.push({ id: i + 1, date: dateStr, region, category, user_id: userId, amount, status });
    }
    return rows;
  }

  const ANALYTICS_ROWS = buildAnalyticsDataset();
  const ROW_GROUP_SIZE = 25;

  function encodeColumnStats(values, colName, useCompression) {
    const rawBytes = values.reduce((s, v) => s + utf8Bytes(String(v)), 0);
    if (!useCompression) {
      return { rawBytes, encodedBytes: rawBytes, encoding: 'Plain' };
    }
    if (colName === 'date') {
      // Delta + dictionary-like compact integer encoding
      return { rawBytes, encodedBytes: Math.round(values.length * 2.1 + 14), encoding: 'Delta+BitPack' };
    }
    if (colName === 'amount') {
      // Fixed 4-byte float/decimal scaled int vs ASCII text
      return { rawBytes, encodedBytes: Math.round(values.length * 3.8 + 12), encoding: 'BitPack+ZSTD' };
    }
    // Dictionary / RLE estimation
    const unique = new Set(values);
    let runs = 1;
    for (let i = 1; i < values.length; i++) {
      if (values[i] !== values[i - 1]) runs++;
    }
    const dictBytes = Array.from(unique).reduce((s, v) => s + utf8Bytes(String(v)) + 1, 0);
    const bitsPerIdx = Math.max(1, Math.ceil(Math.log2(Math.max(2, unique.size))));
    const dictEncoded = dictBytes + Math.ceil((values.length * bitsPerIdx) / 8) + 8;
    const rleEncoded = runs * 3 + dictBytes + 6;
    if (rleEncoded < dictEncoded && runs <= values.length * 0.55) {
      return { rawBytes, encodedBytes: Math.min(rawBytes, rleEncoded), encoding: 'Dict+RLE' };
    }
    return { rawBytes, encodedBytes: Math.min(rawBytes, dictEncoded), encoding: 'Dictionary' };
  }

  function compareVal(a, op, b, colName) {
    const isNum = colName === 'amount';
    const av = isNum ? Number(a) : String(a);
    const bv = isNum ? Number(b) : String(b);
    if (op === '=') return av === bv;
    if (op === '>=') return av >= bv;
    if (op === '<=') return av <= bv;
    if (op === '>') return av > bv;
    if (op === '<') return av < bv;
    return av === bv;
  }

  function zoneMapMayMatch(minV, maxV, op, target, colName) {
    const isNum = colName === 'amount';
    const lo = isNum ? Number(minV) : String(minV);
    const hi = isNum ? Number(maxV) : String(maxV);
    const t = isNum ? Number(target) : String(target);
    if (op === '=') return t >= lo && t <= hi;
    if (op === '>=') return hi >= t;
    if (op === '>') return hi > t;
    if (op === '<=') return lo <= t;
    if (op === '<') return lo < t;
    return true;
  }

  function analyzeColumnarStorage(opts) {
    const selectedCols = (opts.selectedCols && opts.selectedCols.length)
      ? opts.selectedCols.filter(c => COL_NAMES.includes(c))
      : ['region', 'amount'];
    const filterCol = COL_NAMES.includes(opts.filterCol) ? opts.filterCol : 'date';
    const filterOp = opts.filterOp || '>=';
    const filterVal = opts.filterVal !== undefined ? String(opts.filterVal) : '2026-03-01';
    const usePruning = opts.usePruning !== false;
    const usePushdown = opts.usePushdown !== false;
    const useCompression = opts.useCompression !== false;

    const neededCols = new Set(usePruning ? [...selectedCols, filterCol] : COL_NAMES);

    // Row-oriented total sizes (always scan all rows & all columns)
    let csvBytes = utf8Bytes(COL_NAMES.join(',') + '\n');
    let jsonBytes = 0;
    let matchingRows = 0;
    const sampleMatches = [];

    ANALYTICS_ROWS.forEach(row => {
      csvBytes += utf8Bytes(COL_NAMES.map(c => row[c]).join(',') + '\n');
      jsonBytes += utf8Bytes(JSON.stringify(row) + '\n');
      if (compareVal(row[filterCol], filterOp, filterVal, filterCol)) {
        matchingRows++;
        if (sampleMatches.length < 8) sampleMatches.push(row);
      }
    });

    // Build 4 Parquet/ORC row groups of 25 rows
    const rowGroups = [];
    let parquetTotalDisk = 0;
    let parquetScanned = 0;
    let orcTotalDisk = 0;
    let orcScanned = 0;
    let skippedGroups = 0;

    for (let g = 0; g < ANALYTICS_ROWS.length; g += ROW_GROUP_SIZE) {
      const slice = ANALYTICS_ROWS.slice(g, g + ROW_GROUP_SIZE);
      const rgIdx = g / ROW_GROUP_SIZE;
      const colChunks = {};
      const stats = {};

      COL_NAMES.forEach(col => {
        const vals = slice.map(r => r[col]);
        const isNum = col === 'amount';
        const sorted = vals.slice().sort((a, b) => isNum ? a - b : String(a).localeCompare(String(b)));
        const enc = encodeColumnStats(vals, col, useCompression);
        colChunks[col] = enc;
        stats[col] = { min: sorted[0], max: sorted[sorted.length - 1] };
        parquetTotalDisk += enc.encodedBytes;
        orcTotalDisk += Math.round(enc.encodedBytes * 0.96); // ORC stripe Zlib/RLE slightly tighter
      });

      const rgFilterStat = stats[filterCol];
      const canSkip = usePushdown && !zoneMapMayMatch(rgFilterStat.min, rgFilterStat.max, filterOp, filterVal, filterCol);
      if (canSkip) skippedGroups++;

      let rgParquetScan = 0;
      let rgOrcScan = 0;
      COL_NAMES.forEach(col => {
        if (!canSkip && neededCols.has(col)) {
          rgParquetScan += colChunks[col].encodedBytes;
          rgOrcScan += Math.round(colChunks[col].encodedBytes * 0.96);
        }
      });
      parquetScanned += rgParquetScan;
      orcScanned += rgOrcScan;

      rowGroups.push({
        id: 'RG-' + rgIdx,
        rowRange: (g + 1) + '–' + (g + slice.length),
        rows: slice.length,
        filterMin: rgFilterStat.min,
        filterMax: rgFilterStat.max,
        skipped: canSkip,
        colChunks,
        stats,
        scannedBytes: rgParquetScan
      });
    }

    // Add realistic footer / zone-map metadata overhead
    const parquetFooter = 160;
    const orcFooter = 180;
    parquetTotalDisk += parquetFooter;
    orcTotalDisk += orcFooter;
    parquetScanned += parquetFooter;
    orcScanned += orcFooter;

    const savingsVsCsv = csvBytes > 0 ? ((csvBytes - parquetScanned) / csvBytes) * 100 : 0;
    const savingsVsJson = jsonBytes > 0 ? ((jsonBytes - parquetScanned) / jsonBytes) * 100 : 0;
    const compressionRatio = parquetTotalDisk > 0 ? csvBytes / parquetTotalDisk : 1;

    return {
      totalRows: ANALYTICS_ROWS.length,
      matchingRows,
      sampleMatches,
      selectedCols,
      neededCols: Array.from(neededCols),
      filterCol,
      filterOp,
      filterVal,
      usePruning,
      usePushdown,
      useCompression,
      rowGroups,
      skippedGroups,
      bytes: {
        csv: csvBytes,
        json: jsonBytes,
        parquetDisk: parquetTotalDisk,
        parquetScanned,
        orcDisk: orcTotalDisk,
        orcScanned
      },
      savingsVsCsv,
      savingsVsJson,
      compressionRatio
    };
  }

  /* ------------------------------------------------------------------------
     LAB 4: HyperLogLog (HLL) Approximate Distinct Counter
     ------------------------------------------------------------------------ */
  function hllAlpha(m) {
    if (m === 16) return 0.673;
    if (m === 32) return 0.697;
    if (m === 64) return 0.709;
    return 0.7213 / (1 + 1.079 / m);
  }

  function createHLL(p) {
    const precision = Math.max(4, Math.min(10, Number(p) || 6));
    const m = 1 << precision;
    const registers = new Uint8Array(m);
    const exactSet = new Set();
    let totalSeen = 0;
    const history = [];
    let streamSeq = 0;

    function add(item) {
      const key = String(item);
      totalSeen++;
      exactSet.add(key);

      const h = hash32(key, 0x9747b28c);
      const idx = h >>> (32 - precision);
      const wBits = 32 - precision;
      const w = h & ((1 << wBits) - 1);
      const rho = clz32FromWidth(w, wBits) + 1;
      if (rho > registers[idx]) registers[idx] = rho;
      return { idx, rho, h };
    }

    function estimate() {
      let invSum = 0;
      let zeros = 0;
      let maxReg = 0;
      for (let i = 0; i < m; i++) {
        const r = registers[i];
        invSum += Math.pow(2, -r);
        if (r === 0) zeros++;
        if (r > maxReg) maxReg = r;
      }
      const raw = (hllAlpha(m) * m * m) / invSum;
      let est = raw;
      let correction = 'Raw Harmonic Mean';
      const twoPow32 = 4294967296;

      if (raw <= 2.5 * m && zeros > 0) {
        est = m * Math.log(m / zeros);
        correction = 'Small-Range Linear Counting';
      } else if (raw > twoPow32 / 30) {
        est = -twoPow32 * Math.log(1 - raw / twoPow32);
        correction = 'Large-Range 32-bit Correction';
      }

      const exact = exactSet.size;
      const absErr = Math.abs(est - exact);
      const relErrPct = exact > 0 ? (absErr / exact) * 100 : 0;
      const theoreticalSePct = (1.04 / Math.sqrt(m)) * 100;
      // Exact Set memory estimate (string bytes + JS Set node overhead ~48B/entry)
      const exactMemBytes = exact * 56;
      const hllMemBytes = m; // 1 byte/reg here (6-bit packed = ceil(m*6/8))
      const packedMemBytes = Math.ceil((m * 6) / 8);

      return {
        precision,
        m,
        totalSeen,
        exact,
        rawEstimate: raw,
        estimate: Math.round(est),
        estimateFloat: est,
        zeros,
        fillPct: ((m - zeros) / m) * 100,
        maxReg,
        correction,
        absErr: Math.round(absErr),
        relErrPct,
        theoreticalSePct,
        exactMemBytes,
        hllMemBytes,
        packedMemBytes
      };
    }

    function addBatch(count, dupRatePct) {
      const n = Math.max(1, Math.min(20000, Number(count) || 200));
      const dupRate = Math.max(0, Math.min(95, Number(dupRatePct) || 0)) / 100;
      const rng = mulberry32(1337 + streamSeq * 97 + totalSeen);
      const pool = Array.from(exactSet);
      for (let i = 0; i < n; i++) {
        if (pool.length > 0 && rng() < dupRate) {
          const pick = pool[Math.floor(rng() * pool.length)];
          add(pick);
        } else {
          streamSeq++;
          const id = 'user_' + streamSeq;
          add(id);
          if (pool.length < 4000) pool.push(id);
        }
      }
      const snap = estimate();
      history.push({ totalSeen: snap.totalSeen, exact: snap.exact, estimate: snap.estimate, relErrPct: snap.relErrPct });
      if (history.length > 24) history.shift();
      return snap;
    }

    function getRegisterHistogram() {
      const counts = new Map();
      for (let i = 0; i < m; i++) {
        const r = registers[i];
        counts.set(r, (counts.get(r) || 0) + 1);
      }
      const maxVal = Math.max(1, ...Array.from(counts.keys()));
      const bins = [];
      for (let r = 0; r <= maxVal; r++) {
        bins.push({ rho: r, count: counts.get(r) || 0 });
      }
      return bins;
    }

    return {
      precision,
      m,
      registers,
      exactSet,
      history,
      add,
      addBatch,
      estimate,
      getRegisterHistogram,
      reset() {
        registers.fill(0);
        exactSet.clear();
        totalSeen = 0;
        streamSeq = 0;
        history.length = 0;
      }
    };
  }

  /* ------------------------------------------------------------------------
     LAB 5: Count-Min Sketch (Frequency Estimation)
     ------------------------------------------------------------------------ */
  const CMS_SEEDS = [0x1b873593, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f, 0x165667b1, 0x9e3779b1];

  function createCMS(depth, width) {
    const d = Math.max(2, Math.min(6, Number(depth) || 4));
    const w = Math.max(8, Math.min(32, Number(width) || 16));
    const table = Array.from({ length: d }, () => new Uint32Array(w));
    const exactCounts = new Map();
    let totalCount = 0;
    let streamSeq = 0;

    function cellIndex(row, item) {
      return hash32(String(item), CMS_SEEDS[row % CMS_SEEDS.length]) % w;
    }

    function increment(item, amount) {
      const key = String(item);
      const delta = Math.max(1, Number(amount) || 1);
      totalCount += delta;
      exactCounts.set(key, (exactCounts.get(key) || 0) + delta);
      const coords = [];
      for (let r = 0; r < d; r++) {
        const c = cellIndex(r, key);
        table[r][c] += delta;
        coords.push({ r, c, value: table[r][c] });
      }
      return coords;
    }

    function query(item) {
      const key = String(item);
      const cells = [];
      let minVal = Infinity;
      let minRow = 0;
      for (let r = 0; r < d; r++) {
        const c = cellIndex(r, key);
        const val = table[r][c];
        cells.push({ r, c, value: val });
        if (val < minVal) {
          minVal = val;
          minRow = r;
        }
      }
      const trueCount = exactCounts.get(key) || 0;
      const estimate = minVal === Infinity ? 0 : minVal;
      const overcount = estimate - trueCount;
      const epsilon = Math.E / w;
      const deltaProb = Math.exp(-d);
      const errorBound = epsilon * totalCount;
      return {
        item: key,
        cells,
        minRow,
        trueCount,
        estimate,
        overcount,
        neverUndercounts: estimate >= trueCount,
        epsilon,
        deltaProb,
        errorBound,
        withinBound: overcount <= errorBound + 1e-9
      };
    }

    function injectZipfStream(events) {
      const n = Math.max(10, Math.min(5000, Number(events) || 250));
      const vocab = [
        '/api/search', '/api/login', '/api/feed', '/api/cart',
        '/api/checkout', '/api/profile', '/static/main.js', '/api/orders',
        '/api/metrics', '/api/alerts', '/api/export', '/api/webhooks',
        '/api/audit', '/api/billing', '/api/settings', '/api/tokens',
        '/api/graph', '/api/events', '/api/health', '/api/docs'
      ];
      // Zipfian weights: w_i = 1 / (i + 1)^1.15
      const weights = vocab.map((_, i) => 1 / Math.pow(i + 1, 1.15));
      const wSum = weights.reduce((a, b) => a + b, 0);
      const cdf = [];
      let acc = 0;
      for (let i = 0; i < weights.length; i++) {
        acc += weights[i] / wSum;
        cdf.push(acc);
      }
      const rng = mulberry32(9001 + streamSeq * 31);
      for (let i = 0; i < n; i++) {
        const u = rng();
        let idx = cdf.findIndex(p => u <= p);
        if (idx < 0) idx = vocab.length - 1;
        increment(vocab[idx], 1);
        streamSeq++;
      }
    }

    function topItems(limit) {
      const k = limit || 10;
      return Array.from(exactCounts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, k)
        .map(([item, trueCount]) => {
          const q = query(item);
          return { item, trueCount, estimate: q.estimate, overcount: q.overcount, neverUndercounts: q.neverUndercounts };
        });
    }

    return {
      d,
      w,
      table,
      exactCounts,
      get totalCount() { return totalCount; },
      epsilon: Math.E / w,
      deltaProb: Math.exp(-d),
      cellIndex,
      increment,
      query,
      injectZipfStream,
      topItems,
      reset() {
        table.forEach(row => row.fill(0));
        exactCounts.clear();
        totalCount = 0;
        streamSeq = 0;
      }
    };
  }

  /* ------------------------------------------------------------------------
     LAB 6: MinHash & Locality-Sensitive Hashing (LSH) Similarity
     ------------------------------------------------------------------------ */
  const MINHASH_PRESETS = {
    nearDup: {
      name: 'Near-Duplicate News',
      docA: 'distributed data engines process petabytes of event logs across commodity clusters using columnar parquet storage and vectorized execution',
      docB: 'distributed data systems process petabytes of event logs across commodity clusters using columnar parquet files and vectorized execution'
    },
    partial: {
      name: 'Partial Overlap (Plagiarism)',
      docA: 'stream processing frameworks track event time with watermarks to handle late arriving records in tumbling and sliding windows accurately',
      docB: 'batch pipelines run nightly on object storage while stream processing frameworks track event time with watermarks to handle late arriving records'
    },
    template: {
      name: 'Template Log Lines',
      docA: 'error timeout connecting to replica node east primary database pool exhausted retry scheduled',
      docB: 'error timeout connecting to replica node west standby database pool exhausted retry aborted'
    },
    unrelated: {
      name: 'Unrelated Topics',
      docA: 'relational optimizers choose hash joins or sort merge joins based on histogram selectivity and memory budgets',
      docB: 'cryptographic signatures authenticate firmware images using elliptic curves and collision resistant digests'
    }
  };

  function makeShingles(text, n, mode) {
    const clean = String(text || '').toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
    const set = new Set();
    if (!clean) return set;
    const size = Math.max(1, Math.min(5, Number(n) || 2));
    if (mode === 'char') {
      if (clean.length <= size) { set.add(clean); return set; }
      for (let i = 0; i <= clean.length - size; i++) set.add(clean.slice(i, i + size));
      return set;
    }
    const words = clean.split(' ').filter(Boolean);
    if (words.length <= size) { set.add(words.join(' ')); return set; }
    for (let i = 0; i <= words.length - size; i++) set.add(words.slice(i, i + size).join(' '));
    return set;
  }

  function computeMinHash(opts) {
    const shingleSize = Math.max(1, Math.min(5, Number(opts.shingleSize) || 2));
    const shingleMode = opts.shingleMode === 'char' ? 'char' : 'word';
    const k = Math.max(8, Math.min(128, Number(opts.numHashes) || 32));
    const bands = Math.max(1, Math.min(k, Number(opts.bands) || 8));
    const rowsPerBand = Math.max(1, Math.floor(k / bands));

    const setA = makeShingles(opts.docA, shingleSize, shingleMode);
    const setB = makeShingles(opts.docB, shingleSize, shingleMode);
    const union = new Set([...setA, ...setB]);
    const intersection = [];
    setA.forEach(s => { if (setB.has(s)) intersection.push(s); });

    const exactJaccard = union.size > 0 ? intersection.length / union.size : 0;

    // Generate k independent hash functions via distinct seeded hash32 calls
    const sigA = new Uint32Array(k);
    const sigB = new Uint32Array(k);
    const arrA = Array.from(setA);
    const arrB = Array.from(setB);
    let matches = 0;

    for (let i = 0; i < k; i++) {
      const seed = (0x517cc1b7 + Math.imul(i + 1, 0x9e3779b1)) >>> 0;
      let minA = 0xffffffff;
      for (let j = 0; j < arrA.length; j++) {
        const hv = hash32(arrA[j], seed);
        if (hv < minA) minA = hv;
      }
      let minB = 0xffffffff;
      for (let j = 0; j < arrB.length; j++) {
        const hv = hash32(arrB[j], seed);
        if (hv < minB) minB = hv;
      }
      sigA[i] = arrA.length ? minA : 0;
      sigB[i] = arrB.length ? minB : 0;
      if (arrA.length && arrB.length && minA === minB) matches++;
    }

    const estJaccard = (arrA.length && arrB.length) ? matches / k : 0;

    // LSH Banding: pair is a candidate if ANY band matches identically
    const bandDetails = [];
    let matchedBands = 0;
    for (let b = 0; b < bands; b++) {
      const start = b * rowsPerBand;
      const end = Math.min(k, start + rowsPerBand);
      let same = start < end;
      for (let i = start; i < end; i++) {
        if (sigA[i] !== sigB[i]) { same = false; break; }
      }
      if (same) matchedBands++;
      bandDetails.push({ band: b, start, end, match: same });
    }

    const lshCandidateProb = s => 1 - Math.pow(1 - Math.pow(s, rowsPerBand), bands);
    const lshThreshold = Math.pow(1 / bands, 1 / rowsPerBand);

    return {
      shingleSize,
      shingleMode,
      k,
      bands,
      rowsPerBand,
      setA: arrA,
      setB: arrB,
      intersection,
      unionSize: union.size,
      exactJaccard,
      estJaccard,
      absError: Math.abs(estJaccard - exactJaccard),
      matches,
      sigA: Array.from(sigA),
      sigB: Array.from(sigB),
      bandDetails,
      matchedBands,
      isLshCandidate: matchedBands > 0,
      probAtExact: lshCandidateProb(exactJaccard),
      lshThreshold,
      lshCandidateProb
    };
  }

  /* ------------------------------------------------------------------------
     LAB 7: Stream Processing — Windows & Watermarks
     ------------------------------------------------------------------------ */
  const BASE_STREAM_EVENTS = [
    { id: 'e1', eventTime: 1, arrivalTime: 2, value: 12, label: 'click', late: false },
    { id: 'e2', eventTime: 3, arrivalTime: 4, value: 18, label: 'view', late: false },
    { id: 'e3', eventTime: 6, arrivalTime: 7, value: 25, label: 'buy', late: false },
    { id: 'e4', eventTime: 9, arrivalTime: 10, value: 14, label: 'click', late: false },
    { id: 'e5', eventTime: 11, arrivalTime: 12, value: 30, label: 'buy', late: false },
    { id: 'e6', eventTime: 13, arrivalTime: 14, value: 9, label: 'view', late: false },
    { id: 'e7', eventTime: 17, arrivalTime: 18, value: 22, label: 'click', late: false },
    { id: 'e8', eventTime: 22, arrivalTime: 23, value: 35, label: 'buy', late: false },
    { id: 'e9', eventTime: 24, arrivalTime: 25, value: 16, label: 'view', late: false },
    { id: 'e10', eventTime: 27, arrivalTime: 28, value: 19, label: 'click', late: false }
  ];

  const LATE_STREAM_EVENTS = [
    { id: 'L1', eventTime: 4, arrivalTime: 13, value: 20, label: 'late-buy', late: true },
    { id: 'L2', eventTime: 8, arrivalTime: 19, value: 15, label: 'late-click', late: true },
    { id: 'L3', eventTime: 12, arrivalTime: 24, value: 28, label: 'very-late', late: true },
    { id: 'L4', eventTime: 18, arrivalTime: 21, value: 11, label: 'mild-late', late: true }
  ];

  function simulateStreamWindows(opts) {
    const windowType = opts.windowType || 'tumbling'; // tumbling | sliding | session
    const windowSize = Math.max(4, Math.min(16, Number(opts.windowSize) || 10));
    const slideSize = Math.max(2, Math.min(windowSize, Number(opts.slideSize) || 5));
    const sessionGap = Math.max(2, Math.min(10, Number(opts.sessionGap) || 5));
    const watermarkSlack = Math.max(0, Math.min(12, Number(opts.watermarkSlack) ?? 4));
    const allowedLateness = Math.max(0, Math.min(10, Number(opts.allowedLateness) ?? 3));
    const includeLate = opts.includeLate !== false;

    const events = (includeLate ? [...BASE_STREAM_EVENTS, ...LATE_STREAM_EVENTS] : [...BASE_STREAM_EVENTS])
      .map(e => ({ ...e }))
      .sort((a, b) => a.arrivalTime - b.arrivalTime || a.eventTime - b.eventTime);

    const maxT = 30;
    let maxEventTimeSeen = 0;
    const watermarkTrace = [];

    const processed = events.map(ev => {
      if (ev.eventTime > maxEventTimeSeen) maxEventTimeSeen = ev.eventTime;
      const watermark = Math.max(0, maxEventTimeSeen - watermarkSlack);
      watermarkTrace.push({ arrivalTime: ev.arrivalTime, watermark, maxEventTimeSeen });
      return { ...ev, watermarkAtArrival: watermark };
    });

    // Build windows
    let windows = [];
    if (windowType === 'tumbling') {
      for (let start = 0; start < maxT; start += windowSize) {
        windows.push({ id: `W[${start},${start + windowSize})`, start, end: start + windowSize, events: [], sum: 0, onTime: 0, lateAccepted: 0, dropped: 0 });
      }
    } else if (windowType === 'sliding') {
      for (let start = 0; start < maxT; start += slideSize) {
        const end = start + windowSize;
        if (start >= maxT) break;
        windows.push({ id: `W[${start},${end})`, start, end, events: [], sum: 0, onTime: 0, lateAccepted: 0, dropped: 0 });
      }
    } else {
      // Session windows grouped by event-time gap on non-dropped sequence
      const byEt = processed.slice().sort((a, b) => a.eventTime - b.eventTime);
      let cur = null;
      let sIdx = 0;
      byEt.forEach(ev => {
        if (!cur || ev.eventTime - cur.lastEt > sessionGap) {
          cur = {
            id: `S${++sIdx}`,
            start: ev.eventTime,
            end: ev.eventTime + sessionGap,
            lastEt: ev.eventTime,
            events: [],
            sum: 0,
            onTime: 0,
            lateAccepted: 0,
            dropped: 0
          };
          windows.push(cur);
        } else {
          cur.lastEt = ev.eventTime;
          cur.end = ev.eventTime + sessionGap;
        }
      });
    }

    // Assign & classify each event
    let onTimeCount = 0;
    let lateAcceptedCount = 0;
    let droppedCount = 0;

    const classified = processed.map(ev => {
      const targetWins = windows.filter(w => ev.eventTime >= w.start && ev.eventTime < w.end);
      // Use primary window (first matching) for event-level status display
      const refWinEnd = targetWins.length ? Math.max(...targetWins.map(w => w.end)) : ev.eventTime + windowSize;
      const lateness = Math.max(0, ev.watermarkAtArrival - refWinEnd);

      let status = 'on-time';
      if (ev.watermarkAtArrival >= refWinEnd + allowedLateness) {
        status = 'dropped';
        droppedCount++;
      } else if (ev.watermarkAtArrival >= refWinEnd) {
        status = 'late-accepted';
        lateAcceptedCount++;
      } else {
        status = 'on-time';
        onTimeCount++;
      }

      targetWins.forEach(w => {
        let ws = 'on-time';
        if (ev.watermarkAtArrival >= w.end + allowedLateness) ws = 'dropped';
        else if (ev.watermarkAtArrival >= w.end) ws = 'late-accepted';
        w.events.push({ id: ev.id, eventTime: ev.eventTime, value: ev.value, status: ws });
        if (ws === 'on-time') { w.onTime++; w.sum += ev.value; }
        else if (ws === 'late-accepted') { w.lateAccepted++; w.sum += ev.value; }
        else { w.dropped++; }
      });

      return { ...ev, status, refWinEnd, lateness, windowIds: targetWins.map(w => w.id) };
    });

    return {
      windowType,
      windowSize,
      slideSize,
      sessionGap,
      watermarkSlack,
      allowedLateness,
      includeLate,
      maxT,
      events: classified,
      windows: windows.filter(w => w.events.length > 0 || windowType !== 'session'),
      watermarkTrace,
      summary: {
        total: classified.length,
        onTimeCount,
        lateAcceptedCount,
        droppedCount
      }
    };
  }

  /* ------------------------------------------------------------------------
     LAB 8: Lakehouse Partitioning & Small-Files Calculator
     ------------------------------------------------------------------------ */
  function calculatePartitioning(opts) {
    const dataGb = Math.max(1, Number(opts.dataGb) || 500);
    const targetFileMb = Math.max(32, Math.min(2048, Number(opts.targetFileMb) || 256));
    const timeGranularity = opts.timeGranularity || 'daily'; // none | monthly | daily | hourly
    const retentionDays = Math.max(1, Number(opts.retentionDays) || 365);
    const extraCard = Math.max(1, Number(opts.extraCardinality) || 12);

    let timeParts = 1;
    if (timeGranularity === 'monthly') timeParts = Math.max(1, Math.ceil(retentionDays / 30));
    else if (timeGranularity === 'daily') timeParts = retentionDays;
    else if (timeGranularity === 'hourly') timeParts = retentionDays * 24;

    const totalPartitions = timeParts * extraCard;
    const totalMb = dataGb * 1024;
    const avgMbPerPart = totalMb / totalPartitions;
    const filesPerPartition = Math.max(1, Math.ceil(avgMbPerPart / targetFileMb));
    const totalFiles = totalPartitions * filesPerPartition;
    const actualAvgFileMb = totalMb / totalFiles;

    // Approximate metadata footprint (~1.2 KB per file entry in Iceberg/Hive/Delta log)
    const metadataMb = (totalFiles * 1.2) / 1024;
    // Listing / planning latency heuristic (S3 LIST / NameNode RPCs)
    const estPlanMs = Math.round(25 + totalPartitions * 0.45 + totalFiles * 0.04);

    let verdict = 'healthy';
    let verdictLabel = 'Healthy File Sizing';
    let advice = [];

    if (actualAvgFileMb < 16) {
      verdict = 'critical';
      verdictLabel = 'Critical: Small-Files Problem!';
      advice.push('Average file size is below 16 MB — metadata scans, S3 LIST calls, and file-open overhead will dominate query latency.');
      advice.push('Drop high-cardinality partition keys (e.g., user_id, region×hour) or coarsen time partitioning from hourly → daily/monthly.');
      advice.push('Run scheduled compaction (OPTIMIZE / bin-pack) and consider Apache Iceberg hidden partitioning or Z-Order/liquid clustering.');
    } else if (actualAvgFileMb < 64) {
      verdict = 'warn';
      verdictLabel = 'Warning: Sub-Optimal Files';
      advice.push('Files are smaller than the 128–512 MB analytical sweet spot. Coalescing writes or using coarser partitions will speed up scans.');
      if (timeGranularity === 'hourly') advice.push('Switching from hourly → daily partitions cuts partition count by 24×.');
    } else if (actualAvgFileMb > 1024) {
      verdict = 'warn';
      verdictLabel = 'Warning: Oversized Files';
      advice.push('Files exceed 1 GB — lower target file size to 256–512 MB so Spark/Trino can split work evenly across executors.');
    } else {
      verdict = 'healthy';
      verdictLabel = 'Optimal Analytical Sizing';
      advice.push('File sizes sit cleanly inside the 128–512 MB sweet spot for S3/HDFS throughput and low metadata overhead.');
    }

    if (totalPartitions > 10000) {
      advice.push(`Over ${totalPartitions.toLocaleString()} partitions puts heavy pressure on Hive Metastore / catalog pruning.`);
    }

    return {
      dataGb,
      targetFileMb,
      timeGranularity,
      retentionDays,
      extraCard,
      timeParts,
      totalPartitions,
      avgMbPerPart,
      filesPerPartition,
      totalFiles,
      actualAvgFileMb,
      metadataMb,
      estPlanMs,
      verdict,
      verdictLabel,
      advice
    };
  }

  /* ------------------------------------------------------------------------
     Lakehouse Time-Travel Snapshot Presets (Lab 8)
     ------------------------------------------------------------------------ */
  const LAKEHOUSE_SNAPSHOTS = [
    {
      ver: 'v1', ts: '2026-06-01 00:15 UTC', op: 'CREATE TABLE + INITIAL LOAD',
      schema: 'id, user_id, event_ts, amount',
      rows: 1200000, added: ['part-000.parquet', 'part-001.parquet'], deleted: [],
      note: 'Manifest v1 points to 2 immutable Parquet files in Bronze/Silver.'
    },
    {
      ver: 'v2', ts: '2026-06-02 01:00 UTC', op: 'APPEND (Daily Batch)',
      schema: 'id, user_id, event_ts, amount',
      rows: 1480000, added: ['part-002.parquet'], deleted: [],
      note: 'Atomic commit creates manifest-v2 referencing v1 files + part-002. No rewrite needed!'
    },
    {
      ver: 'v3', ts: '2026-06-03 01:20 UTC', op: 'DELETE (GDPR Erase) + SCHEMA EVOLVE',
      schema: 'id, user_id, event_ts, amount, currency',
      rows: 1479420, added: ['part-001-clean.parquet', 'part-003.parquet'], deleted: ['part-001.parquet'],
      note: 'Copy-on-Write replaces part-001 without deleting old file yet — v1/v2 remain queryable via Time Travel!'
    },
    {
      ver: 'v4', ts: '2026-06-04 02:10 UTC', op: 'COMPACTION (OPTIMIZE / BIN-PACK)',
      schema: 'id, user_id, event_ts, amount, currency',
      rows: 1479420, added: ['compact-000.parquet'], deleted: ['part-000.parquet', 'part-001-clean.parquet', 'part-002.parquet', 'part-003.parquet'],
      note: 'Small files merged into 1 optimal 256 MB Parquet file. Queries drop from 4 file opens to 1.'
    }
  ];

  global.BigDataEngines = {
    mulberry32,
    hash32,
    utf8Bytes,
    formatBytes,
    MAPREDUCE_PRESETS,
    parseDocuments,
    runMapReduce,
    SPARK_PRESETS,
    simulateSparkShuffle,
    COL_NAMES,
    COL_LABELS,
    ANALYTICS_ROWS,
    ROW_GROUP_SIZE,
    analyzeColumnarStorage,
    createHLL,
    createCMS,
    MINHASH_PRESETS,
    makeShingles,
    computeMinHash,
    simulateStreamWindows,
    calculatePartitioning,
    LAKEHOUSE_SNAPSHOTS
  };
})(typeof window !== 'undefined' ? window : globalThis);
