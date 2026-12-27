/* ============================================================================
   Search Engines & IR Studio — 18 Structured Lessons (Beginner → Expert)
   NOTE: Titles intentionally have NO leading numbers to avoid double numbering.
   ============================================================================ */
(function (global) {
  'use strict';

  global.SEARCH_TUTORIAL = [
    /* ======================== BEGINNER (1-6) ======================== */
    {
      id: 'how-search-works', level: 'Beginner', lab: 'arch',
      title: 'How Search Engines Work End to End',
      html: `
        <p>A modern search engine splits work into two decoupled phases: an <strong>offline indexing pipeline</strong> that reads documents once and builds fast data structures, and an <strong>online query pipeline</strong> that answers user searches in tens of milliseconds.</p>
        <h4>The Two Pipelines</h4>
        <ul>
          <li><strong>Indexing:</strong> Crawl/ingest → Analyze text → Build <em>inverted index</em> (lexical) and <em>HNSW graph</em> (dense vectors) → Commit immutable shard segments.</li>
          <li><strong>Querying:</strong> Autocomplete → Parse &amp; analyze query → Scatter-gather shards in parallel → Blend BM25 + vector ranks with RRF → Rerank top-K candidates.</li>
        </ul>
        <div class="callout ok"><strong>Core insight:</strong> Scanning every document on disk for every query is <code>O(N · L)</code> — far too slow at web scale. Pre-computing an inverted index flips the problem to <code>O(df)</code> lookup per query term!</div>
      `
    },
    {
      id: 'text-normalization', level: 'Beginner', lab: 'index',
      title: 'Text Normalization, Tokenization & Stop Words',
      html: `
        <p>Before indexing, raw strings must be converted into consistent searchable tokens. If a document stores <code>"Searching,"</code> and a user queries <code>search</code>, an exact string match fails unless both pass through the <strong>same analyzer pipeline</strong>.</p>
        <ul>
          <li><strong>Lowercase folding:</strong> Merges <code>BM25</code>, <code>Bm25</code>, and <code>bm25</code> into one dictionary entry.</li>
          <li><strong>Punctuation stripping:</strong> Removes trailing commas and quotes while splitting hyphenated compounds.</li>
          <li><strong>Stop-word removal:</strong> Drops ultra-common glue words (<code>the</code>, <code>and</code>, <code>of</code>, <code>in</code>) to shrink postings lists drastically.</li>
        </ul>
        <div class="callout warn"><strong>Watch the tradeoff:</strong> Removing stop words saves space, yet breaks exact queries like <code>"to be or not to be"</code> or <code>"Vitamin A"</code>. Modern engines often keep stop words positionally and rely on BM25 IDF to down-weight them naturally.</div>
      `
    },
    {
      id: 'stemming-vs-lemma', level: 'Beginner', lab: 'index',
      title: 'Stemming, Lemmatization & Recall Tradeoffs',
      html: `
        <p>Users rarely type the exact grammatical inflection stored in a document. <strong>Stemming</strong> applies fast deterministic suffix-stripping rules (such as the Porter stemmer) so <code>index</code>, <code>indexed</code>, <code>indexes</code>, and <code>indexing</code> collapse to the same token.</p>
        <pre>Stemming (rule-based):      "distributed" → "distribut"
                            "queries"     → "queri"
Lemmatization (dictionary): "better"      → "good"
                            "running"     → "run"</pre>
        <p>Toggle <strong>Porter Stemming</strong> on and off in Lab 1 to watch vocabulary size shrink while postings lists merge together — raising <em>recall</em> at the slight risk of merging unrelated roots (false positives).</p>
      `
    },
    {
      id: 'inverted-index-postings', level: 'Beginner', lab: 'index',
      title: 'Inside the Inverted Index & Postings Lists',
      html: `
        <p>A <em>forward index</em> maps <code>docId → words in doc</code>. An <strong>inverted index</strong> flips that table so each unique term points to every document containing it:</p>
        <pre>term      df   postings list (docId, tf, [positions])
──────────────────────────────────────────────────────────────
bm25      3    [(2, tf=3, [1,30,45]), (3, tf=1, [19]), (8, tf=2, [9,41])]
index     4    [(1, tf=4, [1,21,36,41]), (3, tf=1, [8]), ...]</pre>
        <ul>
          <li><strong>Document Frequency (<code>df</code>):</strong> How many documents contain the term — critical for IDF weighting and query planning.</li>
          <li><strong>Term Frequency (<code>tf</code>):</strong> How often the term appears inside that document — drives BM25/TF-IDF scoring.</li>
          <li><strong>Positions (<code>pos[]</code>):</strong> Exact token offsets enabling phrase search and snippet highlighting.</li>
        </ul>
      `
    },
    {
      id: 'boolean-phrase-skip', level: 'Beginner', lab: 'query',
      title: 'Boolean Queries, Phrase Search & Skip Pointers',
      html: `
        <p>Because postings lists are kept <strong>sorted by ascending <code>docId</code></strong>, Boolean queries execute with simple two-pointer merges in <code>O(|A| + |B|)</code> time rather than nested loops.</p>
        <ul>
          <li><strong>AND (<code>∩</code>):</strong> Advance whichever pointer has the smaller <code>docId</code>; emit matches when equal.</li>
          <li><strong>OR (<code>∪</code>):</strong> Emit the smaller <code>docId</code> and deduplicate ties.</li>
          <li><strong>Skip Pointers:</strong> Placing shortcut jumps every <code>⌊√L⌋</code> entries lets intersections leap past huge chunks of non-matching IDs!</li>
        </ul>
        <div class="callout ok"><strong>Planner trick:</strong> For multi-term <code>AND</code> queries, always intersect the <em>shortest</em> postings lists (lowest <code>df</code>) first so the intermediate result collapses immediately.</div>
      `
    },
    {
      id: 'precision-recall-basics', level: 'Beginner', lab: 'eval',
      title: 'Measuring Quality with Precision@K and Recall@K',
      html: `
        <p>You cannot improve a search engine you do not measure. The two foundational set-based retrieval metrics at cutoff <code>K</code> are:</p>
        <pre>Precision@K = (# relevant docs in top K) / K
Recall@K    = (# relevant docs in top K) / (total relevant docs)</pre>
        <ul>
          <li><strong>High Precision</strong> means the top results have very few irrelevant intruders (critical for user trust).</li>
          <li><strong>High Recall</strong> means few good documents were missed (critical for legal discovery and RAG first-stage retrieval).</li>
        </ul>
        <p>Notice the limitation: <code>P@K</code> and <code>R@K</code> ignore <em>order inside the top K</em>. Returning the best doc at rank #10 looks identical to rank #1 — which is why we also use MRR, MAP, and NDCG.</p>
      `
    },

    /* ======================== INTERMEDIATE (7-12) ======================== */
    {
      id: 'tfidf-vector-space', level: 'Intermediate', lab: 'rank',
      title: 'Vector Space Model & TF-IDF Intuition',
      html: `
        <p>Boolean queries only tell you <em>whether</em> a document matches — not <em>how strongly</em> it matches. <strong>TF-IDF</strong> multiplies two signals for each matching term:</p>
        <pre>TF-IDF(t, d) = tf(t, d) × log((N + 1) / (df(t) + 1))</pre>
        <ul>
          <li><strong>Term Frequency (TF):</strong> Words mentioned more often usually reflect the document's topic better.</li>
          <li><strong>Inverse Document Frequency (IDF):</strong> Rare terms like <code>"mvcc"</code> carry far more signal than ubiquitous terms like <code>"data"</code>.</li>
        </ul>
        <div class="callout warn"><strong>Classic flaw:</strong> Raw linear TF rewards keyword stuffing! A spammy page repeating <code>"search"</code> 10× earns 10× the TF score of a clear page mentioning it once.</div>
      `
    },
    {
      id: 'okapi-bm25', level: 'Intermediate', lab: 'rank',
      title: 'Okapi BM25: Term Saturation & Length Normalization',
      html: `
        <p><strong>Okapi BM25</strong> fixes both major weaknesses of raw TF-IDF with two intuitive tuning knobs:</p>
        <pre>BM25(q, d) = Σ IDF(t) · [ tf · (k₁ + 1) ] / [ tf + k₁ · (1 − b + b · |d|/avgdl) ]</pre>
        <ul>
          <li><strong><code>k₁</code> (default <code>1.2</code>) — Term Saturation:</strong> Curves TF toward a hard ceiling of <code>k₁ + 1</code>. Going from 1→2 mentions matters much more than 10→11!</li>
          <li><strong><code>b</code> (default <code>0.75</code>) — Length Normalization:</strong> Penalizes bloated documents longer than <code>avgdl</code> so concise answers win ties. Setting <code>b = 0</code> disables length normalization completely.</li>
        </ul>
        <p>Try searching <code>search index ranking</code> in Lab 3 and inspect <code>DOC-STUFF</code>: TF-IDF falls for the repetition trap, while BM25 saturates cleanly.</p>
      `
    },
    {
      id: 'query-parsing-snippets', level: 'Intermediate', lab: 'query',
      title: 'Query Parsing, Precedence & Positional Snippets',
      html: `
        <p>Real query parsers compile raw user text into an <strong>Abstract Syntax Tree (AST)</strong> respecting standard Boolean precedence: <code>NOT</code> binds tightest, then <code>AND</code> (including implicit adjacent terms), then <code>OR</code>.</p>
        <pre>Input:   bm25 OR "inverted index" AND NOT stuffing
AST:     (bm25 OR ("inverted index" AND (NOT stuffing)))</pre>
        <p>For <code>"inverted index"</code>, positional postings verify that the second word sits at <code>pos(first) + 1</code> inside the same document. Recording exact character offsets during analysis also lets the engine render highlighted match snippets cleanly without re-parsing.</p>
      `
    },
    {
      id: 'edit-distance-dp', level: 'Intermediate', lab: 'fuzzy',
      title: 'Edit Distance: Levenshtein & Damerau-Levenshtein',
      html: `
        <p>Human typos frequently insert, delete, substitute, or swap adjacent letters. <strong>Levenshtein distance</strong> uses dynamic programming to find the minimum number of single-character edits transforming string <code>a</code> into <code>b</code>:</p>
        <pre>lev("kitten", "sitting") = 3   (k→s, e→i, +g)
lev("ca", "ac")          = 2   (two edits without swap)</pre>
        <p><strong>Damerau-Levenshtein</strong> adds a 4th operation — <em>adjacent transposition</em> — costing just 1 edit instead of 2! Because nearly 80% of real typos are single edits/swaps (<code>"teh" → "the"</code>, <code>"indx" → "index"</code>), Damerau-Levenshtein produces dramatically sharper "Did you mean?" rankings.</p>
      `
    },
    {
      id: 'trigram-candidate-filter', level: 'Intermediate', lab: 'fuzzy',
      title: 'N-Gram & Trigram Indexing for Fast Fuzzy Lookup',
      html: `
        <p>Running <code>O(m·n)</code> edit distance against a 5-million-word vocabulary for every keystroke is impossible. Search engines solve this with a <strong>two-stage filter-and-verify</strong> strategy:</p>
        <ol>
          <li>Pad each word with boundary markers: <code>"index" → "$index$"</code>.</li>
          <li>Slice overlapping 3-character trigrams: <code>{$in, ind, nde, dex, ex$}</code>.</li>
          <li>Index trigrams in a secondary inverted index and score overlap using <strong>Jaccard similarity</strong>: <code>|A ∩ B| / |A ∪ B|</code>.</li>
          <li>Run exact Damerau-Levenshtein <em>only</em> on the tiny surviving candidate set!</li>
        </ol>
        <div class="callout ok"><strong>Bonus:</strong> Trigram indexes also accelerate wildcard queries like <code>*search*</code> and regex pre-filtering (famously used in Google Code Search).</div>
      `
    },
    {
      id: 'mrr-and-map', level: 'Intermediate', lab: 'eval',
      title: 'Ranking Metrics: MRR, Average Precision & MAP',
      html: `
        <p>Unlike <code>P@K</code>, rank-aware metrics reward placing relevant results as close to position #1 as possible:</p>
        <ul>
          <li><strong>MRR (Mean Reciprocal Rank):</strong> Averages <code>1 / rank(first relevant doc)</code>. If your first good result drops from rank #1 to #5, MRR plunges from <code>1.000</code> to <code>0.200</code>!</li>
          <li><strong>AP (Average Precision):</strong> Averages <code>Precision@i</code> evaluated at every rank <code>i</code> containing a relevant hit, divided by total relevant docs.</li>
          <li><strong>MAP:</strong> Simply the mean of <code>AP</code> across a benchmark suite of queries — summarizing both ranking order and recall in one number.</li>
        </ul>
      `
    },

    /* ======================== EXPERT (13-18) ======================== */
    {
      id: 'dcg-idcg-ndcg', level: 'Expert', lab: 'eval',
      title: 'Graded Relevance, DCG, IDCG & NDCG@K',
      html: `
        <p>Binary metrics treat a "barely okay" result identically to a "perfect" answer. <strong>NDCG@K</strong> handles graded human judgments (<code>0=Irrelevant, 1=Fair, 2=Good, 3=Perfect</code>) using exponential gain and logarithmic position decay:</p>
        <pre>DCG@K  = Σᵢ₌₁..K  (2^{relᵢ} − 1) / log₂(i + 1)
IDCG@K = DCG@K of the ideal descending sort
NDCG@K = DCG@K / IDCG@K     ∈ [0, 1]</pre>
        <p>A grade-3 document gives gain <code>2³ − 1 = 7</code> vs only <code>1</code> for grade-1, strongly incentivizing rankers to put the single best document right at #1. In Lab 7, swap a top-1 perfect result down to #5 and watch NDCG drop immediately below <code>1.000</code>.</p>
      `
    },
    {
      id: 'dense-hnsw-hybrid', level: 'Expert', lab: 'hybrid',
      title: 'Dense Embeddings, HNSW & Hybrid Search',
      html: `
        <p><strong>Lexical search (BM25)</strong> excels at exact IDs, acronyms, error codes (<code>RFC-9114</code>), and rare domain terms, yet fails completely when a query uses synonyms with zero word overlap.</p>
        <p><strong>Dense vector search</strong> encodes text into continuous embeddings queried via <em>cosine similarity</em> inside an <strong>HNSW</strong> (Hierarchical Navigable Small World) graph. It captures meaning effortlessly, yet can blur rare exact identifiers.</p>
        <div class="callout ok"><strong>Production rule of thumb:</strong> Combining both retrievers in <strong>Hybrid Search</strong> consistently beats either standalone retriever across diverse enterprise &amp; RAG benchmarks.</div>
      `
    },
    {
      id: 'reciprocal-rank-fusion', level: 'Expert', lab: 'hybrid',
      title: 'Reciprocal Rank Fusion (RRF) vs Linear Score Blending',
      html: `
        <p>BM25 outputs unbounded positive scores (e.g., <code>0.0 → 18.4</code>), whereas cosine similarity lives in <code>[−1, 1]</code>. Blending raw scores requires fragile normalization that breaks whenever one query's score distribution shifts.</p>
        <pre>RRF(d) = Σₘ  wₘ / (k + rankₘ(d))     (typically k = 60)</pre>
        <ul>
          <li><strong>Scale-invariant:</strong> Uses only ordinal ranks, never raw scores.</li>
          <li><strong>Smooth damping:</strong> Constant <code>k = 60</code> prevents a single retriever's #1 fluke from overpowering consensus across both retrievers.</li>
          <li><strong>Rewarding agreement:</strong> A doc ranked #2 by BM25 and #2 by Dense beats a doc ranked #1 by one and #8 by the other!</li>
        </ul>
      `
    },
    {
      id: 'pagerank-math', level: 'Expert', lab: 'pagerank',
      title: 'PageRank, Spider Traps & Dangling Node Teleportation',
      html: `
        <p><strong>PageRank</strong> models a random web surfer who follows an outgoing link with probability <code>d</code> (default <code>0.85</code>) or teleports uniformly to any page with probability <code>1 − d</code>:</p>
        <pre>PRₜ₊₁(u) = (1 − d)/N  +  d · [ Σ_{v→u} PRₜ(v)/out(v)  +  Σ_{w∈dangling} PRₜ(w)/N ]</pre>
        <ul>
          <li><strong>Spider Trap:</strong> A closed cycle traps random surfers permanently if <code>d = 1</code>. Teleportation guarantees ergodicity and a unique stationary vector.</li>
          <li><strong>Dangling Node (Dead End):</strong> A page with <code>out-degree = 0</code> leaks probability mass each iteration unless redistributed across all <code>N</code> pages so <code>Σ PR = 1.000</code>.</li>
        </ul>
        <p>Open Lab 5, choose the <strong>Dead End</strong> preset, and toggle dangling-mass redistribution to see mass leak away live!</p>
      `
    },
    {
      id: 'index-compression', level: 'Expert', lab: 'index',
      title: 'Index Compression: Delta Gaps, Varint & Elias Coding',
      html: `
        <p>Storing billions of 32-bit doc IDs uncompressed wastes RAM and disk bandwidth. Because postings lists are sorted ascending, adjacent differences (<strong>d-gaps</strong>) are tiny integers:</p>
        <pre>Doc IDs:     [1002, 1005, 1006, 1019, 1020]
Delta gaps:  [1002,    3,    1,   13,    1]</pre>
        <p>Small gaps compress into just <strong>1 byte via Varint</strong> (7 payload bits + 1 continuation bit) or a few bits via <strong>Elias-Gamma</strong> — cutting memory by 60–85% while letting more of the inverted index stay hot inside OS page cache or SIMD registers (e.g. SIMD-BP128).</p>
      `
    },
    {
      id: 'distributed-scatter-gather', level: 'Expert', lab: 'arch',
      title: 'Distributed Scatter-Gather, Sharding & Trie Autocomplete',
      html: `
        <p>When a single server runs out of RAM or CPU, search engines shard documents horizontally into <code>S</code> partitions, each replicated <code>R</code> times for fault tolerance and read throughput.</p>
        <ul>
          <li><strong>Scatter-Gather:</strong> A stateless coordinator broadcasts queries to one replica of every shard in parallel and merges top-K results. Beware <em>tail-latency amplification</em>: the slowest shard dictates p99 response time!</li>
          <li><strong>Autocomplete Trie:</strong> Serves prefix suggestions in <code>O(|prefix|)</code> steps independent of total query history size, ranking candidates by frequency × exponential recency decay.</li>
          <li><strong>NRT Refresh:</strong> Writes append to an in-memory buffer, flush periodically as immutable Lucene segments, and merge asynchronously in the background.</li>
        </ul>
      `
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
