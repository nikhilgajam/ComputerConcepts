# Search Engines & Information Retrieval Studio

Interactive, zero-dependency, 100% offline laboratory covering the core algorithms, data structures, and evaluation math behind modern search engines (`file://` and GitHub Pages ready).

## Interactive Labs

1. **Text Analysis Pipeline & Inverted Index Builder** — Editable 8-document CS corpus with live toggles for lowercase folding, punctuation stripping, stop-word removal, and Porter-style stemming. Builds a real sorted inverted index (`term → [df] → postings list`) with Delta-gap, Variable-Byte (Varint), and Elias-Gamma compression telemetry.
2. **Boolean & Phrase Query Execution Engine** — Recursive-descent parser supporting `AND`, `OR`, `NOT`, parentheses, implicit `AND`, and `"exact phrase"` matching with positional offset checks, skip-pointer merge traces, and highlighted snippets.
3. **TF-IDF vs Okapi BM25 Ranking Comparator** — Side-by-side ranking with live `k1` saturation and `b` length-normalization sliders, per-term breakdown table (`IDF`, `tfNorm`, `|d|/avgdl`), and an asymptote saturation curve SVG.
4. **Hybrid Search: BM25 + Dense Vector + RRF Fusion** — Combines sparse BM25 lexical scores with 8D dense concept-vector cosine similarity using Reciprocal Rank Fusion (`RRF = Σ w / (k + rank)`), compared against linear min-max blending.
5. **PageRank Iterative Graph Solver** — Interactive directed web graph SVG (click two nodes to toggle an edge), 4 presets (`Balanced Web`, `Hub & Authority`, `Spider Trap`, `Dead End / Dangling Node`), damping factor `d`, optional dangling mass leak demonstration, L1 convergence delta, and exact probability sum (`Σ PR = 1.000`).
6. **Spelling Correction & Fuzzy Search (Edit Distance)** — Exact Levenshtein and Damerau-Levenshtein (adjacent transposition) DP matrix with optimal backtrace highlighting plus trigram Jaccard candidate filtering against the live corpus vocabulary.
7. **Evaluation Metrics: P@K, R@K, MRR, MAP & NDCG** — Interactive graded relevance editor (`0=Irrelevant`, `1=Fair`, `2=Good`, `3=Perfect`) with reordering controls computing exact `P@K`, `R@K`, `MRR`, `AP/MAP`, `DCG@K`, `IDCG@K`, and `NDCG@K`.
8. **Search Architecture & Autocomplete (Trie + Shards)** — Live prefix Trie with frequency/recency ranking and traversal comparison vs linear scan, paired with a sharded scatter-gather hybrid pipeline SVG and latency budget estimator.

## Included Learning Tools

- **18 Structured Lessons** (Beginner → Intermediate → Expert) with `localStorage` completion tracking and direct "Open Live Lab" links.
- **Searchable IR Quick Reference (`?`)** covering formulas, operators, compression, fuzzy matching, evaluation metrics, and latency budgets.
- **Quick Jump Command Palette (`Ctrl+K`)** and numeric shortcuts (`1`–`8`).

## Files

- `index.html` — UI shell reusing `../dbms-emulator/css/styles.css`
- `favicon.svg` — Custom offline SVG icon
- `js/engines.js` — Pure algorithmic engines (`window.SearchEngines`, Node-testable)
- `js/reference.js` — Searchable reference data (`window.SEARCH_REFERENCE`)
- `js/tutorial.js` — 18-lesson curriculum (`window.SEARCH_TUTORIAL`)
- `js/app.js` — Reactive UI controller and SVG renderers
