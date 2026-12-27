/* ============================================================================
   Distributed Data & Big Data Studio — 18-Lesson Curriculum
   Note: NO leading numbers in title; NO quizzes.
   ============================================================================ */
(function (global) {
  'use strict';

  global.BIGDATA_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'mapreduce', labLabel: 'Open MapReduce Lab',
      title: 'Why Single-Node Databases Hit a Wall',
      body: `
        <p>When datasets grow from gigabytes to terabytes and petabytes, vertical scaling (buying a bigger CPU, more RAM, faster NVMe) hits hard physical and economic ceilings. Distributed data systems solve this by <strong>scaling out</strong> across clusters of commodity machines.</p>
        <h4>Core Shift: Move Compute to Data</h4>
        <ul>
          <li><strong>Network is slow, local disk/RAM is fast:</strong> Pulling petabytes into a single SQL server saturates links instantly.</li>
          <li><strong>Partitioning (Sharding):</strong> Split input files into fixed blocks (e.g., 128 MB chunks) stored across many nodes so tasks run in parallel.</li>
          <li><strong>Partial Failures are Normal:</strong> With 1,000 servers, hardware fails daily. Frameworks automatically re-run failed tasks using immutable inputs and lineage.</li>
        </ul>
        <pre>Single Node : 10 TB / 100 MB/s ≈ 28 hours (if it even fits in memory)
100 Nodes   : 100 GB per node ≈ 17 minutes (plus shuffle overhead)</pre>`
    },
    {
      id: 2, level: 'Beginner', est: '7 min', labView: 'mapreduce', labLabel: 'Open MapReduce Lab',
      title: 'MapReduce Fundamentals: Input Splits, Map & Reduce',
      body: `
        <p>Google's MapReduce paper popularized a remarkably simple parallel programming model: express computation as two pure functions — <strong>Map</strong> (transform/filter each record into <code>&lt;key, value&gt;</code> pairs) and <strong>Reduce</strong> (aggregate all values sharing the same key).</p>
        <ol>
          <li><strong>Input Splits:</strong> Divide documents or log files so each mapper processes a local chunk independently.</li>
          <li><strong>Map Phase:</strong> Emit intermediate pairs like <code>("spark", 1)</code> or <code>("parquet", "doc1")</code>.</li>
          <li><strong>Shuffle &amp; Sort:</strong> Route identical keys to the same reducer via <code>hash(key) % R</code> and sort keys inside each partition.</li>
          <li><strong>Reduce Phase:</strong> Fold each key's list of values into the final output.</li>
        </ol>
        <p>Try switching between <strong>Word Count</strong>, <strong>Inverted Index</strong>, and <strong>Log Status Counts</strong> in the MapReduce lab and stepping through every phase.</p>`
    },
    {
      id: 3, level: 'Beginner', est: '6 min', labView: 'mapreduce', labLabel: 'Try Combiner Toggle',
      title: 'Combiners & Cutting Network Shuffle Traffic',
      body: `
        <p>In distributed batch jobs, the <strong>Shuffle</strong> phase (serializing, writing to disk, sending over TCP, deserializing, sorting) is almost always the slowest bottleneck.</p>
        <p>A <strong>Combiner</strong> acts as a mini-reducer that runs locally on each mapper's output <em>before</em> data crosses the network.</p>
        <ul>
          <li>If mapper M0 sees <code>"200"</code> 500 times, a Combiner emits <strong>1 pair</strong> <code>("200", 500)</code> instead of 500 separate <code>("200", 1)</code> records.</li>
          <li><strong>Safety rule:</strong> Combiners only work for <strong>associative and commutative</strong> operations (SUM, COUNT, MIN, MAX, set union). Never apply a naive Combiner to AVG — emit <code>(sum, count)</code> tuples instead.</li>
        </ul>
        <div class="callout ok"><strong>Experiment:</strong> In Lab 1, toggle the Combiner OFF and ON with the Log Status preset to watch exact shuffle bytes drop sharply.</div>`
    },
    {
      id: 4, level: 'Beginner', est: '7 min', labView: 'spark', labLabel: 'Open Spark DAG Lab',
      title: 'From Disk-Heavy MapReduce to Apache Spark',
      body: `
        <p>Classic Hadoop MapReduce persisted every intermediate stage back to HDFS disk, making iterative ML algorithms and multi-step SQL pipelines painfully slow. <strong>Apache Spark</strong> keeps working sets in memory and represents jobs as a <strong>Directed Acyclic Graph (DAG)</strong>.</p>
        <ul>
          <li><strong>Lazy Evaluation:</strong> Transformations (<code>map</code>, <code>filter</code>, <code>join</code>) record lineage instead of executing immediately.</li>
          <li><strong>Whole-Stage Optimization:</strong> Actions (<code>count</code>, <code>collect</code>, <code>write</code>) trigger Catalyst/Tungsten to fuse operators and prune unused columns before reading a single byte.</li>
          <li><strong>Fault Tolerance via Lineage:</strong> If a partition dies in memory, Spark recomputes only that lost partition from its parent RDD/DataFrame recipe.</li>
        </ul>`
    },
    {
      id: 5, level: 'Intermediate', est: '8 min', labView: 'spark', labLabel: 'Inspect Narrow vs Wide',
      title: 'Narrow vs Wide Transformations & Stage Boundaries',
      body: `
        <p>Every Spark transformation falls into one of two dependency categories, which directly determines your job's physical execution plan:</p>
        <ul>
          <li><strong>Narrow Dependency (<code>map</code>, <code>filter</code>, <code>flatMap</code>):</strong> Each child partition depends on <em>one</em> parent partition. Spark pipelines them together inside a single <strong>Stage</strong> with zero network shuffle.</li>
          <li><strong>Wide Dependency (<code>reduceByKey</code>, <code>groupByKey</code>, <code>join</code>, <code>repartition</code>):</strong> Each child partition needs records from <em>many</em> parent partitions. Spark inserts a <strong>Stage Boundary</strong> and executes a disk-spilling network Shuffle.</li>
        </ul>
        <pre>Stage 0: textFile → flatMap → filter → map   (pipelined in CPU!)
            ═══ SHUFFLE BOUNDARY ═══
Stage 1: reduceByKey → mapValues → write</pre>`
    },
    {
      id: 6, level: 'Intermediate', est: '8 min', labView: 'spark', labLabel: 'Compare groupByKey vs reduceByKey',
      title: 'Shuffle Optimization, Data Skew & Salting Stragglers',
      body: `
        <p>Two of the most common production Spark outages come from unnecessary shuffling and skewed keys:</p>
        <ul>
          <li><strong><code>groupByKey</code> vs <code>reduceByKey</code>:</strong> <code>groupByKey</code> ships every raw record across the network and buffers full lists in reducer RAM (hello OOM!). <code>reduceByKey</code> performs map-side partial aggregation first, often shrinking network bytes by 5×–50×.</li>
          <li><strong>Data Skew &amp; Stragglers:</strong> If 45% of orders share a single hot key (e.g., <code>null</code> or a giant merchant), 1 task runs for 20 minutes while 99 executors sit idle.</li>
          <li><strong>Key Salting:</strong> Append a random bucket suffix <code>k + "_" + rand(0..S-1)</code> for stage 1 partial aggregation, then strip the salt and run final aggregation in stage 2.</li>
        </ul>`
    },
    {
      id: 7, level: 'Beginner', est: '6 min', labView: 'columnar', labLabel: 'Open Columnar Storage Lab',
      title: 'Row-Oriented vs Columnar Storage Formats',
      body: `
        <p>Transactional databases (OLTP) store rows contiguously so inserting or fetching one customer record takes one disk seek. Analytical warehouses (OLAP) scan millions of rows across only a few columns — which makes row storage brutally wasteful.</p>
        <ul>
          <li><strong>Row Formats (CSV, JSON, Avro):</strong> Every analytical query reads <em>every column</em> and parses repeated field names (in JSON).</li>
          <li><strong>Columnar Formats (Parquet, ORC):</strong> Store all <code>region</code> values together, all <code>amount</code> values together, etc. Queries read only the columns listed in <code>SELECT</code> and <code>WHERE</code> (<strong>Column Pruning</strong>).</li>
        </ul>
        <p>Open Lab 3 and uncheck columns — watch CSV/JSON stay flat while Parquet and ORC scan bytes collapse.</p>`
    },
    {
      id: 8, level: 'Intermediate', est: '7 min', labView: 'columnar', labLabel: 'Test Predicate Pushdown',
      title: 'Predicate Pushdown, Zone Maps & Compression',
      body: `
        <p>Modern Parquet and ORC files are not raw column dumps — they are self-describing mini-databases divided into <strong>Row Groups / Stripes</strong> (typically 128–512 MB).</p>
        <ul>
          <li><strong>Zone-Map Min/Max Skipping:</strong> The file footer stores <code>min</code> and <code>max</code> per column inside each row group. If your query asks <code>WHERE date &gt;= '2026-03-01'</code> and Row Group 0 has <code>max = '2026-01-25'</code>, the engine skips reading it completely!</li>
          <li><strong>Dictionary Encoding:</strong> Replace repeated strings like <code>"COMPLETED"</code> with tiny integer IDs.</li>
          <li><strong>Run-Length Encoding (RLE):</strong> Store 60 consecutive <code>"COMPLETED"</code> rows as <code>(value="COMPLETED", run=60)</code>.</li>
        </ul>
        <div class="callout warn"><strong>Pro Tip:</strong> Zone maps only skip effectively when data is <em>sorted</em> or clustered by the filter column (e.g., event date).</div>`
    },
    {
      id: 9, level: 'Intermediate', est: '6 min', labView: 'hll', labLabel: 'Open HyperLogLog Lab',
      title: 'Exact vs Probabilistic Big Data Algorithms',
      body: `
        <p>Counting exact unique visitors across 5 billion daily events using a HashSet requires tens of gigabytes of RAM — per metric, per slice, per day. Streaming platforms trade a tiny, mathematically bounded error (e.g., ±1–2%) for <strong>orders-of-magnitude less memory</strong>.</p>
        <ul>
          <li><strong>HyperLogLog (HLL):</strong> Distinct count (<code>COUNT(DISTINCT user_id)</code>) in kilobytes.</li>
          <li><strong>Count-Min Sketch (CMS):</strong> Item frequency &amp; heavy hitters with guaranteed no-undercount bound.</li>
          <li><strong>Bloom Filters:</strong> Fast probabilistic set membership ("definitely not present" vs "maybe present").</li>
          <li><strong>MinHash / LSH:</strong> Near-duplicate detection across billions of documents in <code>O(k)</code> signatures.</li>
        </ul>`
    },
    {
      id: 10, level: 'Intermediate', est: '8 min', labView: 'hll', labLabel: 'Experiment with Precision p',
      title: 'HyperLogLog: Leading Zeros, Registers & Bias Correction',
      body: `
        <p>HyperLogLog relies on a delightful coin-flip intuition: if you see a uniform hash starting with <code>k</code> leading zeros, you have probably observed roughly <code>2^(k+1)</code> distinct items.</p>
        <p>One lucky hash would wildly distort the estimate, so HLL splits the hash into:</p>
        <ul>
          <li><strong>Bucket Index <code>j</code> (first <code>p</code> bits):</strong> Selects one of <code>m = 2^p</code> registers.</li>
          <li><strong>Rank <code>ρ</code> (remaining bits):</strong> Stores the maximum position of the first <code>1</code> bit seen in bucket <code>j</code>.</li>
          <li><strong>Harmonic Mean:</strong> Combines all <code>m</code> registers with <code>α_m · m² / Σ 2^(-M[j])</code>, suppressing outlier spikes.</li>
          <li><strong>Small-Range Linear Counting:</strong> When many registers are still zero (<code>E ≤ 2.5m</code>), switch to <code>m · ln(m / V)</code> for accurate low cardinalities.</li>
        </ul>
        <p>Standard error scales as <strong><code>1.04 / √m</code></strong>: at <code>p = 14</code> (16,384 registers ≈ 12 KB), error is just ~0.81% even for billions of items!</p>`
    },
    {
      id: 11, level: 'Intermediate', est: '8 min', labView: 'cms', labLabel: 'Open Count-Min Sketch Lab',
      title: 'Count-Min Sketch: Heavy Hitters & One-Sided Error',
      body: `
        <p>A <strong>Count-Min Sketch (CMS)</strong> estimates item frequencies using a fixed <code>d × w</code> matrix of integer counters and <code>d</code> independent hash functions.</p>
        <ol>
          <li><strong>Increment(x):</strong> For each row <code>r ∈ [0, d)</code>, compute <code>c = h_r(x) % w</code> and increment <code>table[r][c] += 1</code>.</li>
          <li><strong>Query(x):</strong> Read the <code>d</code> hashed cells and return their <strong>minimum</strong>.</li>
        </ol>
        <div class="callout ok"><strong>Key Guarantee:</strong> Collisions can only <em>add</em> counts from other items — never subtract. Therefore CMS <strong>never undercounts</strong>: <code>true(x) ≤ est(x) ≤ true(x) + ε·N</code> with probability <code>≥ 1 − δ</code>, where <code>ε = e/w</code> and <code>δ = e^(-d)</code>.</div>
        <p>In Lab 5, stream Zipfian API logs and click items to inspect the exact highlighted cells and verify which row holds the minimum estimate.</p>`
    },
    {
      id: 12, level: 'Advanced', est: '8 min', labView: 'minhash', labLabel: 'Open MinHash & LSH Lab',
      title: 'MinHash Signatures & Exact Jaccard Intuition',
      body: `
        <p>How do search engines detect near-duplicate web pages across billions of documents without comparing every pair (<code>O(N²)</code>)? They convert each document into a set of overlapping <strong>shingles</strong> (n-grams) and measure <strong>Jaccard Similarity</strong>: <code>J(A, B) = |A ∩ B| / |A ∪ B|</code>.</p>
        <p><strong>MinHash Miracle:</strong> Pick a random hash function <code>h</code> and record the <em>minimum</em> hash value across all shingles in a document. The probability that two documents share the exact same minimum hash equals their exact Jaccard similarity:</p>
        <pre>Pr[ min(h(A)) == min(h(B)) ]  =  |A ∩ B| / |A ∪ B|  =  J(A, B)</pre>
        <p>Repeating with <code>k</code> independent hash functions produces a compact <code>k</code>-integer signature whose matching fraction estimates <code>J(A, B)</code>.</p>`
    },
    {
      id: 13, level: 'Advanced', est: '8 min', labView: 'minhash', labLabel: 'Inspect LSH S-Curve',
      title: 'Locality-Sensitive Hashing (LSH) Banding',
      body: `
        <p>Even with compact MinHash signatures, checking every document against every other document is quadratic. <strong>LSH Banding</strong> slices each <code>k</code>-length signature into <code>b</code> bands of <code>r</code> rows (<code>k = b · r</code>).</p>
        <ul>
          <li>Hash each band separately into a bucket. Two documents become a <strong>candidate pair</strong> if they match identically in <em>at least one</em> band.</li>
          <li>The probability of becoming a candidate follows a sharp S-curve: <strong><code>P(s) = 1 − (1 − s^r)^b</code></strong>.</li>
          <li>The threshold inflection sits near <strong><code>t ≈ (1 / b)^(1 / r)</code></strong> — pairs above <code>t</code> almost always collide; pairs below <code>t</code> rarely waste CPU!</li>
        </ul>
        <p>Use Lab 6 to change <code>b</code> and <code>r</code> and watch the S-curve steepen around the threshold in real time.</p>`
    },
    {
      id: 14, level: 'Intermediate', est: '7 min', labView: 'streaming', labLabel: 'Open Streaming Lab',
      title: 'Batch vs Stream Processing: Event Time vs Processing Time',
      body: `
        <p>Real-world streams arrive out of order due to mobile offline queues, network retries, and multi-region brokers. Mixing up two clocks causes silent analytics corruption:</p>
        <ul>
          <li><strong>Event Time:</strong> When the action actually happened on the user's device.</li>
          <li><strong>Processing Time:</strong> When your Flink/Kafka Streams worker finally observed the record.</li>
        </ul>
        <p>Grouping by processing time is simple, but a 10-minute Kafka backlog shoves old purchases into the wrong hour's revenue report. Production streaming engines window on <strong>Event Time</strong>.</p>`
    },
    {
      id: 15, level: 'Advanced', est: '8 min', labView: 'streaming', labLabel: 'Test Windows & Watermarks',
      title: 'Windows, Watermarks & Late-Arriving Events',
      body: `
        <p>Because streams are unbounded, aggregations slice time into finite windows:</p>
        <ul>
          <li><strong>Tumbling Window:</strong> Fixed, non-overlapping buckets (e.g., every 10s).</li>
          <li><strong>Sliding Window:</strong> Overlapping moving windows (size <code>W</code>, slide <code>S</code>).</li>
          <li><strong>Session Window:</strong> Dynamic bursts closed after an inactivity gap <code>G</code>.</li>
        </ul>
        <p>A <strong>Watermark</strong> declares: <em>"I assume no more events older than <code>t</code> will arrive."</em> Set <code>watermark = maxEventTimeSeen − slack</code>. When an event arrives after its window closes:</p>
        <ul>
          <li>Within <strong>Allowed Lateness</strong> → retrigger / update the emitted window result.</li>
          <li>Past Allowed Lateness → <strong>Drop</strong> or route to a <strong>Side Output / DLQ</strong> for backfill.</li>
        </ul>`
    },
    {
      id: 16, level: 'Intermediate', est: '7 min', labView: 'lakehouse', labLabel: 'Compare Architectures',
      title: 'Lambda vs Kappa Architecture Trade-offs',
      body: `
        <p>Teams building real-time + historical analytics historically chose between two canonical patterns:</p>
        <ul>
          <li><strong>Lambda Architecture:</strong> Run a <em>Batch Layer</em> (Spark/MapReduce for complete accuracy) alongside a <em>Speed Layer</em> (Flink/Storm for low latency), then merge both inside a Serving Layer. Downside: <strong>two codebases</strong>, subtle metric drift, painful debugging.</li>
          <li><strong>Kappa Architecture:</strong> Remove the batch layer. Keep one immutable, long-retention event log (Kafka/Pulsar) and run a <strong>single streaming job</strong>. Backfills simply replay the log from an earlier offset.</li>
        </ul>
        <p>Click between Lambda, Kappa, and Lakehouse diagrams in Lab 8 to compare component count, latency, and operational complexity.</p>`
    },
    {
      id: 17, level: 'Advanced', est: '8 min', labView: 'lakehouse', labLabel: 'Explore Time Travel',
      title: 'The Modern Medallion Lakehouse (Iceberg & Delta)',
      body: `
        <p>Data lakes offered cheap object storage (S3/GCS/ADLS) but lacked ACID transactions, schema enforcement, and safe deletes. Open table formats like <strong>Apache Iceberg</strong>, <strong>Delta Lake</strong>, and <strong>Apache Hudi</strong> layer a lightweight transaction log / manifest tree on top of immutable Parquet files.</p>
        <ul>
          <li><strong>Bronze (Raw):</strong> Immutable, append-only ingestion preserving source payloads for replay.</li>
          <li><strong>Silver (Conformed):</strong> Deduplicated, typed, ACID-merged tables supporting GDPR deletes &amp; schema evolution.</li>
          <li><strong>Gold (Business / BI):</strong> Curated aggregates and feature tables optimized for dashboards and ML.</li>
          <li><strong>Time Travel:</strong> Because commits swap metadata pointers instead of overwriting files in place, you can query <code>SELECT * FROM tbl VERSION AS OF v2</code> or roll back a bad job instantly!</li>
        </ul>`
    },
    {
      id: 18, level: 'Expert', est: '8 min', labView: 'lakehouse', labLabel: 'Open Partitioning Calculator',
      title: 'Partitioning Strategy & Fixing the Small-Files Problem',
      body: `
        <p>The #1 silent killer of cloud lakehouse query performance isn't compute — it's <strong>over-partitioning</strong> that generates millions of kilobyte-sized Parquet files.</p>
        <ul>
          <li><strong>Golden File Size:</strong> Aim for <strong>128 MB – 512 MB</strong> per file so columnar compression, S3 throughput, and task scheduling all hit peak efficiency.</li>
          <li><strong>Anti-Pattern:</strong> Partitioning by <code>date + hour + region + customer_id</code> creates hundreds of thousands of tiny files. Planning and <code>LIST</code> calls take longer than reading data!</li>
          <li><strong>Modern Fixes:</strong> Use Iceberg <strong>hidden partitioning</strong> (day/month transforms without extra columns), run scheduled <strong>compaction</strong> (<code>OPTIMIZE</code> / bin-pack), and apply Z-Order or liquid clustering on high-cardinality filter keys.</li>
        </ul>
        <div class="callout ok"><strong>Try It:</strong> Open Lab 8 and switch time granularity from Daily to Hourly while raising extra cardinality — watch the Small-Files verdict trigger immediately.</div>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
