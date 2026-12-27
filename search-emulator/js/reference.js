/* ============================================================================
   Search Engines & IR Studio — Searchable Reference (window.SEARCH_REFERENCE)
   ============================================================================ */
(function (global) {
  'use strict';

  global.SEARCH_REFERENCE = [
    {
      section: 'Text Analysis & Inverted Index',
      headers: ['Component', 'Behavior / Formula', 'Complexity / Cost', 'Practical Notes'],
      rows: [
        ['Lowercase Folding', '"BM25" → "bm25"', 'O(n chars)', 'Boosts recall; preserve case for proper-noun or code fields.'],
        ['Punctuation Strip', 'Split on non-alphanumerics', 'O(n chars)', 'Be careful with C++, RFC-9114, and email tokens.'],
        ['Stop-Word Removal', 'Drop "the", "of", "and", "in"', 'O(1) hash lookup', 'Shrinks index, but hurts exact phrases like "to be or not to be".'],
        ['Porter Stemming', '"indexing"/"indexed" → "index"', 'O(word len)', 'Higher recall; can over-stem ("universe" ≈ "university").'],
        ['Postings List', 'term → [(docId, tf, pos[])...]', 'Sorted by docId', 'Backbone of sub-10ms lexical search engines (Lucene).'],
        ['Delta Gap Encoding', 'd₀, d₁−d₀, d₂−d₁, ...', '1–2 bytes/gap', 'Replaces 4-byte doc IDs with tiny gaps for Varint/SIMD-BP128.'],
        ['Variable-Byte (Varint)', '7 data bits + 1 continuation bit', '1 byte for 0..127', 'Fast byte-aligned decoding; used in postings compression.'],
        ['Elias Gamma Code', 'unary(⌊log₂ x⌋) + binary(x)', '2⌊log₂ x⌋ + 1 bits', 'Optimal for small positive gaps; slower bit-level decode.']
      ]
    },
    {
      section: 'Boolean, Phrase & Query Execution',
      headers: ['Operator', 'Precedence', 'Execution Strategy', 'Notes'],
      rows: [
        ['NOT x', 'Highest (1)', 'Complement U \\ P(x)', 'Cannot efficiently skip-scan alone; combine with positive clauses.'],
        ['x AND y', 'Middle (2)', 'Sorted two-pointer intersection', 'Start with smallest postings list; O(|A| + |B|) worst case.'],
        ['x OR y', 'Lowest (3)', 'Sorted two-pointer union', 'Merges duplicates cleanly while keeping docId order.'],
        ['"a b"', 'Primary', 'Positional intersect: pos(b) − pos(a) = 1', 'Requires storing word positions inside postings lists.'],
        ['Skip Pointers', 'Optimization', 'Jump ⌊√L⌋ ahead when a[i+skip] ≤ b[j]', 'Sub-linear average intersection when one list is much shorter.'],
        ['Implicit AND', 'Parser rule', 'Adjacent terms default to AND', 'Matches modern web/enterprise search expectations.']
      ]
    },
    {
      section: 'Lexical & Vector Ranking Formulas',
      headers: ['Model', 'Exact Formula', 'Key Parameter', 'Why It Matters'],
      rows: [
        ['Raw TF-IDF', 'tf(t,d) · [log((N+1)/(df+1)) + 1]', 'Linear tf', 'Vulnerable to keyword stuffing and long document bias.'],
        ['BM25 IDF', 'ln(1 + (N − df + 0.5) / (df + 0.5))', 'df / N', 'Lucene variant stays strictly ≥ 0 even for very frequent terms.'],
        ['Okapi BM25', 'Σ IDF · [tf(k₁+1) / (tf + k₁(1−b+b·|d|/avgdl))]', 'k₁≈1.2, b≈0.75', 'Term saturation caps at (k₁+1); b normalizes document length.'],
        ['Cosine Similarity', '(q · d) / (‖q‖ · ‖d‖)', 'Range [−1, 1]', 'Scale-invariant semantic angle matching for dense embeddings.'],
        ['Reciprocal Rank Fusion', 'Σ wᵢ / (k + rankᵢ(d))', 'k ≈ 60', 'Combines BM25 & dense rankings without brittle score scaling.'],
        ['Min-Max Linear Blend', 'α·norm(BM25) + (1−α)·norm(cos)', 'Weight α', 'Sensitive to outlier scores; RRF is safer across distributions.']
      ]
    },
    {
      section: 'Link Analysis & PageRank',
      headers: ['Concept', 'Formula / Definition', 'Edge Case', 'Fix'],
      rows: [
        ['PageRank Update', 'PR(u) = (1−d)/N + d · Σ PR(v)/out(v)', 'd = 0.85 default', 'Models random surfer clicking links or jumping randomly.'],
        ['Spider Trap', 'Closed cycle with no exit links', 'Sucks in 100% mass as d→1', 'Damping factor (1−d)/N teleports surfer out of the trap.'],
        ['Dead End (Dangling)', 'Node with out-degree = 0', 'Probability mass leaks < 1', 'Redistribute dangling mass ΣPR(dangling)/N uniformly.'],
        ['L1 Residual Delta', 'Σ |PRₜ₊₁(u) − PRₜ(u)|', 'Stops at < 1e-6', 'Measures distance from stationary distribution π = πP.'],
        ['Power Iteration', 'Repeat matrix-vector step until stable', 'O(t · |E|)', 'Fast & sparse-friendly; web graphs converge in ~30–60 steps.']
      ]
    },
    {
      section: 'Fuzzy Matching & Edit Distance',
      headers: ['Algorithm', 'Operations Allowed', 'Complexity', 'Example'],
      rows: [
        ['Levenshtein', 'Insert, Delete, Substitute (cost 1)', 'O(m · n)', 'lev("kitten", "sitting") = 3'],
        ['Damerau-Levenshtein', '+ Adjacent Transposition (cost 1)', 'O(m · n)', 'dam("ca", "ac") = 1, dam("teh", "the") = 1'],
        ['Trigram Index', '3-char sliding window on "$word$"', 'O(|query|)', 'Fast inverted candidate filter before running DP.'],
        ['Jaccard Similarity', '|A ∩ B| / |A ∪ B|', 'Range [0, 1]', 'Ranks shared trigram overlap cleanly for typos.']
      ]
    },
    {
      section: 'Information Retrieval Evaluation Metrics',
      headers: ['Metric', 'Formula', 'Range', 'Best For'],
      rows: [
        ['Precision@K', '(# relevant in top K) / K', '[0, 1]', 'Measuring top-of-page cleanliness & low noise.'],
        ['Recall@K', '(# relevant in top K) / total relevant', '[0, 1]', 'Ensuring candidate retrieval does not miss good docs.'],
        ['F1@K', '2·P·R / (P + R)', '[0, 1]', 'Single harmonic balance of Precision and Recall.'],
        ['MRR', '1 / rank(first relevant doc)', '[0, 1]', 'Single-answer tasks (navigational queries, Q&A).'],
        ['AP / MAP', 'mean( (Σ P@i · relᵢ) / totalRel )', '[0, 1]', 'Binary relevance ranking quality across all queries.'],
        ['DCG@K', 'Σᵢ (2ʳᵉˡⁱ − 1) / log₂(i + 1)', '[0, ∞)', 'Exponential gain rewarding grade-3 hits near rank 1.'],
        ['NDCG@K', 'DCG@K / IDCG@K', '[0, 1]', 'Normalized graded relevance; 1.000 = ideal ordering.']
      ]
    },
    {
      section: 'Search Architecture & Latency Budgets',
      headers: ['Stage', 'Typical Budget (p50)', 'Scale Mechanism', 'Key Tradeoff'],
      rows: [
        ['Autocomplete Trie', '1–5 ms', 'In-memory prefix trie + cache', 'Memory footprint vs sub-keystroke speed.'],
        ['Query Analysis', '1–3 ms', 'Stateless analyzer + spellcheck', 'Recall (stemming) vs precision (exact match).'],
        ['BM25 Shard Lookup', '5–25 ms', 'Horizontal document sharding', 'More shards lower CPU time but raise tail latency.'],
        ['HNSW Vector Search', '8–35 ms', 'Approximate graph traversal', 'efSearch raises recall at cost of CPU latency.'],
        ['Scatter-Gather Merge', '2–8 ms', 'Priority queue top-K + RRF', 'Slowest shard dominates p99 (straggler effect).'],
        ['Cross-Encoder Rerank', '10–60 ms', 'Run only on top-K (e.g. K=50)', 'Huge relevance lift; too slow for full corpus.'],
        ['NRT Index Refresh', '1–10 s', 'Immutable segment flush + merge', 'Freshness vs segment merge write amplification.']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
