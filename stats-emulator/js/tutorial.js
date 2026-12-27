/* ============================================================================
   Queueing Theory, Experimentation & Metrics Studio — 18-Lesson Curriculum
   Zero quizzes, no leading numbers in titles, localStorage progress supported.
   Exports: window.STATS_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.STATS_TUTORIAL = [
    {
      id: 1,
      level: 'Beginner',
      est: '5 min',
      labView: 'queue',
      labLabel: 'Open Queueing Theory Lab',
      title: 'Kendall Notation & Queue Anatomy',
      body: `
        <p>Every latency bottleneck in APIs, databases, checkout lanes, and thread pools is a queue. Engineers describe queues using <strong>Kendall notation</strong> <code>A / S / c</code>:</p>
        <ul>
          <li><strong>A (Arrivals):</strong> <code>M</code> = Markovian/Poisson (memoryless), <code>D</code> = Deterministic (evenly spaced), <code>G</code> = General.</li>
          <li><strong>S (Service time):</strong> Distribution of time a server spends handling one job.</li>
          <li><strong>c (Servers):</strong> Number of parallel workers drawing from the shared queue.</li>
        </ul>
        <p>In the lab, arrival rate is <code>λ</code> (requests/sec), per-server capacity is <code>μ</code> (requests/sec), and system <strong>utilization</strong> is <code>ρ = λ / (c · μ)</code>. Stability strictly requires <code>ρ &lt; 1</code>.</p>`
    },
    {
      id: 2,
      level: 'Beginner',
      est: '6 min',
      labView: 'queue',
      labLabel: 'Verify Little’s Law Live',
      title: "Little's Law: The Universal Conservation Rule",
      body: `
        <p>John Little proved one of the most useful theorems in computer systems engineering — it works regardless of arrival burstiness, service time distribution, or scheduling order:</p>
        <pre>L  = λ · W
Lq = λ · Wq</pre>
        <ul>
          <li><code>L</code> = average total requests in the system (waiting + running).</li>
          <li><code>λ</code> = average arrival rate (throughput when stable).</li>
          <li><code>W</code> = average total time a request spends in the system.</li>
        </ul>
        <p>Check the classic example: set <code>λ = 8, μ = 10, c = 1</code>. You get <code>W = 0.50 s</code> and <code>L = 8 × 0.50 = 4.00</code> requests in the system — exact to floating-point precision!</p>`
    },
    {
      id: 3,
      level: 'Beginner',
      est: '7 min',
      labView: 'queue',
      labLabel: 'Inspect the Hockey-Stick Curve',
      title: 'Why Latency Explodes Past Eighty Percent Utilization',
      body: `
        <p>For a single-server <code>M/M/1</code> queue, total latency grows inversely with leftover headroom:</p>
        <pre>W  = 1 / (μ − λ) = (1 / μ) · 1 / (1 − ρ)
Lq = ρ² / (1 − ρ)</pre>
        <p>Look at the multiplier <code>1 / (1 − ρ)</code>:</p>
        <ul>
          <li>At <code>ρ = 50%</code> → latency is <strong>2×</strong> bare service time.</li>
          <li>At <code>ρ = 80%</code> → latency is <strong>5×</strong> bare service time.</li>
          <li>At <code>ρ = 95%</code> → latency is <strong>20×</strong> bare service time!</li>
        </ul>
        <p>Running servers at "95% efficiency" looks cheap on a cloud bill, yet it destroys p95/p99 latency and triggers cascading retries.</p>`
    },
    {
      id: 4,
      level: 'Intermediate',
      est: '8 min',
      labView: 'queue',
      labLabel: 'Compare c=1 vs c=4 Servers',
      title: 'Multi-Server Pooling & the Erlang-C Formula',
      body: `
        <p>What happens when you scale horizontally from <code>c = 1</code> server to <code>c = 4</code> servers handling the same utilization <code>ρ = 80%</code>? The <strong>Erlang-C formula</strong> computes the exact probability that an arriving request must wait:</p>
        <pre>Lq = C(c, λ/μ) · ρ / (1 − ρ)
Wq = Lq / λ,    W = Wq + 1/μ</pre>
        <p>Because a single queue shares idle capacity across all workers, <strong>4 servers at 80% utilization</strong> have dramatically lower <code>P(wait)</code> and shorter wait times than 1 server (or 4 separate sharded queues) at 80%.</p>`
    },
    {
      id: 5,
      level: 'Intermediate',
      est: '7 min',
      labView: 'sim',
      labLabel: 'Open Discrete-Event Simulator',
      title: 'Smooth vs Bursty Traffic & Tail Drops',
      body: `
        <p>Real traffic never arrives like a metronome. Even when two workloads share the <em>exact same average</em> arrival rate <code>λ</code>, a bursty workload creates temporary spikes where <code>ρ &gt; 1</code>.</p>
        <p>In the simulator, switch between <strong>Poisson</strong> and <strong>Bursty</strong> arrivals with the same <code>λ, μ</code> and watch the queue depth, p95/p99 latency, and finite-buffer <strong>drop count</strong> jump dramatically.</p>`
    },
    {
      id: 6,
      level: 'Expert',
      est: '8 min',
      labView: 'sim',
      labLabel: 'Compare M/M/1 vs M/D/1',
      title: 'Variance Hurts: M/M/1 vs M/D/1 & Kingman',
      body: `
        <p>The <strong>Pollaczek–Khinchine</strong> theorem reveals a surprising secret: randomness itself creates waiting lines. Compare constant service times (<code>M/D/1</code>) with exponential service times (<code>M/M/1</code>):</p>
        <pre>M/D/1 : Lq = ρ² / (2 · (1 − ρ))   (exactly 50% of M/M/1!)
Kingman: Wq ≈ (ρ / (1−ρ)) · ((Ca² + Cs²) / 2) · (1/μ)</pre>
        <p>Try toggling Service Time from <strong>Exponential</strong> to <strong>Constant (D)</strong> in the simulator. Making slow operations more predictable cuts queueing delay in half — zero extra hardware required.</p>`
    },
    {
      id: 7,
      level: 'Beginner',
      est: '6 min',
      labView: 'ab',
      labLabel: 'Open A/B Test Calculator',
      title: 'Null Hypotheses, Z-Scores & P-Values',
      body: `
        <p>An A/B test asks: <em>"If Treatment truly had zero effect, how surprising would the observed conversion difference be?"</em></p>
        <pre>Z = (p₂ − p₁) / √[ p_pool(1 − p_pool)(1/n₁ + 1/n₂) ]
p-value (two-sided) = 2 · (1 − Φ(|Z|))</pre>
        <p>Remember what a p-value <strong>is not</strong>: it is <em>not</em> the probability that Treatment is worse or that H₀ is true. It is strictly the probability of seeing data at least this extreme assuming no real effect exists.</p>`
    },
    {
      id: 8,
      level: 'Intermediate',
      est: '6 min',
      labView: 'ab',
      labLabel: 'Inspect Confidence Intervals',
      title: 'Confidence Intervals, Lift & Practical Significance',
      body: `
        <p>With millions of users, even a tiny <code>+0.02%</code> conversion wobble can achieve <code>p &lt; 0.001</code>. That is <em>statistical</em> significance, not necessarily business value.</p>
        <p>Always read the <strong>95% confidence interval</strong> for the lift:</p>
        <ul>
          <li>Width shrinks with <code>1 / √n</code>.</li>
          <li>If the lower bound clears your minimum worthwhile ROI, ship confidently.</li>
          <li>If the CI spans both negative loss and huge gain, the test is <strong>underpowered</strong> — gather more data.</li>
        </ul>`
    },
    {
      id: 9,
      level: 'Expert',
      est: '7 min',
      labView: 'ab',
      labLabel: 'Test SRM Detection (5200 vs 4800)',
      title: 'Sample Ratio Mismatch: The Silent Bug Detector',
      body: `
        <p>Before ever celebrating a winning lift, check whether traffic split matches your configured ratio (e.g., 50/50). The <strong>SRM Chi-Square test</strong> flags broken experiments:</p>
        <pre>χ² = (n₁ − E₁)² / E₁ + (n₂ − E₂)² / E₂    (alert if p &lt; 0.001)</pre>
        <p>Try entering <code>n₁ = 5200, n₂ = 4800</code> in the A/B lab: <code>χ² = 16.0</code>, <code>p = 0.000063</code>! A mismatch that extreme occurs by chance less than 1 in 15,000 tests — usually caused by redirect drops, bot filtering, or logging bugs.</p>`
    },
    {
      id: 10,
      level: 'Intermediate',
      est: '7 min',
      labView: 'size',
      labLabel: 'Open Sample Size Planner',
      title: 'Statistical Power & Minimum Detectable Effect',
      body: `
        <p>Two errors threaten every experiment:</p>
        <ul>
          <li><strong>Type I Error (α):</strong> False positive — shipping a no-op change (usually 5%).</li>
          <li><strong>Type II Error (β):</strong> False negative — missing a real win (usually 20%, so <strong>Power = 1 − β = 80%</strong>).</li>
        </ul>
        <p><strong>MDE</strong> is the smallest relative lift you can reliably detect. Trying to detect a tiny 2% lift takes enormously more traffic than detecting a bold 20% redesign.</p>`
    },
    {
      id: 11,
      level: 'Intermediate',
      est: '6 min',
      labView: 'size',
      labLabel: 'Explore the MDE Curve',
      title: 'The Inverse-Square Law of Experiment Sizing',
      body: `
        <p>Look closely at the denominator of the sample size formula:</p>
        <pre>n ∝ 1 / (p₂ − p₁)²</pre>
        <p>Halving your MDE (say from <strong>10% → 5%</strong> relative lift) multiplies required sample size — and runtime in days — by roughly <strong>4×</strong>! That is why small startups test bold changes while high-traffic platforms optimize subtle 1% gains.</p>`
    },
    {
      id: 12,
      level: 'Expert',
      est: '8 min',
      labView: 'peek',
      labLabel: 'Run 200 A/A Peeking Tests',
      title: 'The Peeking Problem & Optional Stopping',
      body: `
        <p>Stopping an A/B test the moment its dashboard flashes green ("p &lt; 0.05!") silently breaks your math. Even when Treatment and Control are <strong>identical (A/A test, true effect = 0)</strong>, random walks wander across the significance line.</p>
        <p>Run the Peeking Simulator: checking every day for 21 days inflates your false-positive rate from the advertised <strong>5%</strong> up to <strong>25–35%+</strong>! Every extra peek gives noise another chance to fool you.</p>`
    },
    {
      id: 13,
      level: 'Expert',
      est: '7 min',
      labView: 'peek',
      labLabel: 'Compare Bonferroni & BH FDR',
      title: 'Multiple Testing: Bonferroni & Benjamini–Hochberg',
      body: `
        <p>When you test <code>M</code> metrics, segments, or repeated peeks simultaneously, the probability of at least one false positive explodes:</p>
        <pre>FWER = 1 − (1 − α)^M</pre>
        <p>Two classic defenses keep error rates honest:</p>
        <ul>
          <li><strong>Bonferroni:</strong> Strict threshold <code>α / M</code>. Very safe against any false alarm, though conservative (lower power).</li>
          <li><strong>Benjamini–Hochberg (FDR):</strong> Controls the expected <em>proportion</em> of false discoveries among rejected tests — ideal for exploratory metric suites.</li>
        </ul>`
    },
    {
      id: 14,
      level: 'Beginner',
      est: '6 min',
      labView: 'funnel',
      labLabel: 'Open Funnel & Cohort Lab',
      title: 'Funnel Economics & Multiplicative Leverage',
      body: `
        <p>A product funnel multiplies step-by-step conversion rates together:</p>
        <pre>Revenue = Visitors × Conv₁ × Conv₂ × … × Conv₅ × ARPU</pre>
        <p>Notice the leverage insight: improving a leaky <strong>20% step by +5pp</strong> (to 25%) lifts final revenue by <strong>+25%</strong>, whereas improving an already strong 80% step by +5pp only lifts revenue by <strong>+6.25%</strong>. Always prioritize fixing the lowest-converting critical step first.</p>`
    },
    {
      id: 15,
      level: 'Intermediate',
      est: '7 min',
      labView: 'funnel',
      labLabel: 'Inspect Retention Heatmaps',
      title: 'Cohort Retention Curves & Product-Market Fit',
      body: `
        <p>Aggregate active-user charts hide leaky buckets when marketing spend grows. A <strong>cohort heatmap</strong> groups users by signup week and tracks what fraction returns in Weeks 1 through 8.</p>
        <p>Switch between the <strong>B2B SaaS</strong>, <strong>Consumer Social</strong>, and <strong>Mobile Gaming</strong> presets. Look for two signals: whether newer cohorts (bottom rows) beat older ones, and whether the curve <em>flattens</em> above zero instead of dropping continuously.</p>`
    },
    {
      id: 16,
      level: 'Intermediate',
      est: '7 min',
      labView: 'mc',
      labLabel: 'Run Monte Carlo Simulations',
      title: 'Monte Carlo Estimation & Convergence Rate',
      body: `
        <p>When an analytical formula is hard or impossible, <strong>Monte Carlo simulation</strong> solves it with repeated random sampling. In the π estimator, we throw points into a square and measure the fraction landing inside the unit circle:</p>
        <pre>π ≈ 4 × (hits inside circle / total throws)</pre>
        <p>Because sampling error decreases as <code>1 / √N</code>, gaining one extra decimal digit of accuracy requires roughly <strong>100× more trials</strong>.</p>`
    },
    {
      id: 17,
      level: 'Expert',
      est: '8 min',
      labView: 'mc',
      labLabel: 'Forecast Project Delivery & Ruin',
      title: 'Forecasting Uncertainty: P85 Delivery & Risk of Ruin',
      body: `
        <p>Project schedules slip because estimates are <strong>right-skewed</strong>: a task can finish slightly early, or 3× late. Summing "most likely" task modes creates a plan that often misses on more than half of runs.</p>
        <p>Run the <strong>Project Delivery</strong> tab to see your true <strong>P50, P85, and P95</strong> forecast — and which task contributes the most variance. Then switch to <strong>Gambler's Ruin</strong> to watch how even a tiny negative edge compounds into ruin over time.</p>`
    },
    {
      id: 18,
      level: 'Expert',
      est: '8 min',
      labView: 'paradox',
      labLabel: "Explore Outliers & Simpson's Paradox",
      title: "Why Averages Lie & Simpson's Paradox",
      body: `
        <p>Two statistical illusions fool even senior engineers every week:</p>
        <ul>
          <li><strong>Heavy-Tailed Latency:</strong> Under skewed response times, the average looks calm while <code>p99</code> users suffer timeouts. Track <code>p50 / p95 / p99</code> and Tukey IQR outliers instead of bare means.</li>
          <li><strong>Simpson's Paradox:</strong> Treatment can beat Control inside <em>both</em> Mobile and Desktop yet <strong>lose overall</strong> when imbalanced traffic mixes segments unfairly.</li>
        </ul>
        <p>Inspect the post-stratified comparison in Lab 8 to see how weighting segments consistently reverses the illusion immediately.</p>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
