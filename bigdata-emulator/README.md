# Distributed Data & Big Data Studio

An interactive, zero-dependency, 100% offline **Distributed Data & Big Data Engineering Studio** built to take learners from core parallel concepts to modern Lakehouse architecture.

## Included Interactive Labs

1. **MapReduce Step-by-Step Pipeline** — Editable multi-document corpus with **Word Count**, **Inverted Index**, and **Log Status Counts** presets. Step through `Input → Map → Combine → Shuffle & Sort → Reduce`, inspect exact `<k, v>` pairs, toggle Combiner shuffle savings %, and inspect hash-partitioned reducer balance.
2. **Apache Spark DAG, Partitions & Shuffle Visualizer** — Interactive DAG Stage SVG contrasting **Narrow** (pipelined) vs **Wide** (shuffle boundary) transformations. Compare **`groupByKey` vs `reduceByKey`** exact network shuffle bytes and simulate **Data Skew / Straggler Tasks** with optional **Key Salting**.
3. **Row vs Columnar Storage & Predicate Pushdown** — 100-row analytics table comparing **CSV**, **JSON**, **Parquet**, and **ORC** scan bytes with live **Column Pruning**, **Row-Group Min/Max Zone-Map Skipping**, and **Dictionary / RLE / Delta Compression**.
4. **HyperLogLog (HLL) Approximate Distinct Counter** — Real HyperLogLog implementation (`p = 4..10`, `m = 2^p` registers, harmonic mean + small-range linear counting + 32-bit large-range correction). Compares Exact `Set` count/memory vs HLL estimate, relative error %, theoretical `1.04 / √m`, and register histogram SVG.
5. **Count-Min Sketch (Frequency Estimation)** — Real `d × w` CMS matrix fed by skewed Zipf-like traffic. Highlights exact `d` hashed cells on query, proves **`estimate ≥ trueCount`** always (one-sided error), and verifies `ε = e/w` and `δ = e^(-d)`.
6. **MinHash & LSH Similarity** — Real word/char shingle generator, `k` MinHash hash functions, exact vs estimated **Jaccard Similarity**, and **LSH Banding S-Curve SVG** showing candidate probability `1 - (1 - s^r)^b` and threshold `t ≈ (1/b)^(1/r)`.
7. **Stream Processing: Windows & Watermarks** — Event-time vs processing-time SVG timeline supporting **Tumbling**, **Sliding**, and **Session** windows, late-arriving events toggle, adjustable watermark slack, and allowed lateness (on-time vs late-retriggered vs dropped/side output).
8. **Lakehouse, Lambda vs Kappa & Partitioning Calculator** — Architecture comparator SVG (**Lambda**, **Kappa**, **Medallion Lakehouse** with Iceberg/Delta **Time-Travel snapshots v1–v4**) plus a **Small-Files Problem Calculator** checking partition cardinality, average file size MB, metadata overhead, and remediation advice.

## Features

- Zero external dependencies or network requests (`file://` and GitHub Pages ready)
- Shared dark engineering theme from `../dbms-emulator/css/styles.css`
- **18-lesson guided curriculum** (`Tutorial`) with `localStorage` progress tracking and one-click "Open Live Lab" buttons
- Searchable **Quick Reference** (`?`) and **`Ctrl+K` Quick Jump** palette
- Keyboard shortcuts: `1`–`8` switch labs, `Ctrl+K` palette, `?` reference, `Esc` closes modals

## Files

- `index.html` — Studio shell, 8 lab views, tutorial/reference/palette modals
- `favicon.svg` — Custom layered distributed-shards icon
- `js/engines.js` — Pure algorithmic engines (`window.BigDataEngines`)
- `js/reference.js` — Searchable cheat sheet (`window.BIGDATA_REFERENCE`)
- `js/tutorial.js` — 18 beginner-to-expert lessons (`window.BIGDATA_TUTORIAL`)
- `js/app.js` — UI wiring, SVG renderers, modal controllers, keyboard shortcuts
