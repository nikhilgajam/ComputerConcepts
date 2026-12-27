/* ============================================================================
   Queueing Theory, Experimentation & Metrics Studio — Quick Reference
   Exports: window.STATS_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.STATS_REFERENCE = [
    {
      cat: 'Queueing Theory',
      title: "Little's Law (Universal Conservation Law)",
      code: 'L  = λ · W     (total jobs in system = arrival rate × total time)\nLq = λ · Wq    (jobs in queue = arrival rate × wait time)\nW  = Wq + 1/μ  (total time = wait time + mean service time)',
      notes: 'Holds for ANY stable queueing discipline, arrival process, or service distribution (G/G/c, bursts, retries) as long as the system does not grow without bound.'
    },
    {
      cat: 'Queueing Theory',
      title: 'M/M/1 Queue (Single Server, Poisson + Exp)',
      code: 'ρ  = λ / μ        (stability requires ρ < 1)\nP₀ = 1 − ρ        (probability server is idle)\nL  = ρ / (1 − ρ)\nLq = ρ² / (1 − ρ)\nW  = 1 / (μ − λ)\nWq = ρ / (μ − λ)',
      notes: 'At ρ = 0.80, average wait is 4× service time; at ρ = 0.95, it jumps to 19× service time — the classic hockey-stick latency explosion.'
    },
    {
      cat: 'Queueing Theory',
      title: 'M/M/c Queue (Erlang-C Formula)',
      code: 'a  = λ / μ,   ρ = λ / (c · μ) < 1\nP₀ = [ Σ_{k=0}^{c-1} (a^k / k!) + (a^c / c!) · 1/(1 − ρ) ]⁻¹\nC(c, a) = P(wait > 0) = (a^c / c!) · 1/(1 − ρ) · P₀\nLq = C(c, a) · ρ / (1 − ρ)\nWq = Lq / λ,   W = Wq + 1/μ',
      notes: 'Pooling servers drastically lowers tail latency and queueing probability compared to c isolated M/M/1 queues handling λ/c each.'
    },
    {
      cat: 'Queueing Theory',
      title: 'Pollaczek–Khinchine (M/D/1 vs M/M/1)',
      code: 'M/G/1 : Lq = (λ² · (σ² + 1/μ²)) / (2 · (1 − ρ))\nM/D/1 : σ² = 0  ⇒  Lq = ρ² / (2 · (1 − ρ))   (exactly HALF of M/M/1!)\nKingman: E[Wq] ≈ (ρ / (1−ρ)) · ((Ca² + Cs²) / 2) · (1/μ)',
      notes: 'Reducing service-time variance (Cs²) or arrival burstiness (Ca²) cuts queueing delay linearly — even without adding extra servers!'
    },
    {
      cat: 'A/B Testing',
      title: 'Two-Proportion Z-Test & Confidence Interval',
      code: 'p₁ = c₁/n₁,   p₂ = c₂/n₂,   p_pool = (c₁+c₂)/(n₁+n₂)\nSE_pool     = √[ p_pool(1 − p_pool) · (1/n₁ + 1/n₂) ]\nZ           = (p₂ − p₁) / SE_pool\np-value(2s) = 2 · (1 − Φ(|Z|))\n95% CI      = (p₂ − p₁) ± z_{α/2} · √[ p₁(1−p₁)/n₁ + p₂(1−p₂)/n₂ ]',
      notes: 'Use pooled variance for the hypothesis test under H₀ (p₁ = p₂), and unpooled variance for the confidence interval around the effect size.'
    },
    {
      cat: 'A/B Testing',
      title: 'Sample Ratio Mismatch (SRM) Detector',
      code: 'E₁ = (n₁ + n₂) · r,   E₂ = (n₁ + n₂) · (1 − r)\nχ² = (n₁ − E₁)² / E₁ + (n₂ − E₂)² / E₂    (df = 1)\np  = 1 − erf(√(χ² / 2))    (alert if p < 0.001)',
      notes: 'SRM is the #1 bug detector in online experimentation. It catches bot filtering bias, redirect drops, logging loss, and broken hashing before you ship a bad result.'
    },
    {
      cat: 'Power & Planning',
      title: 'Sample Size per Variant (Two-Sided)',
      code: 'p̄ = (p₁ + p₂) / 2,   δ = |p₂ − p₁|\nn = [ z_{1−α/2}√(2p̄(1−p̄)) + z_{1−β}√(p₁(1−p₁) + p₂(1−p₂)) ]² / δ²\nDays = ceil( (n · variants) / daily_traffic )',
      notes: 'Sample size scales as 1 / MDE²! Cutting your target lift in half (e.g., 10% → 5%) requires roughly 4× more users and 4× longer run time.'
    },
    {
      cat: 'Peeking & Multiple Tests',
      title: 'Family-Wise Error Rate & Peeking Inflation',
      code: 'FWER(M tests) = 1 − (1 − α)^M\nBonferroni    : reject iff p_i < α / M\nBenjamini–Hochberg (FDR):\n  Sort p_(1) ≤ … ≤ p_(M); find largest k with p_(k) ≤ (k/M)·α;\n  Reject hypotheses 1..k',
      notes: 'Checking an A/B test every day at α = 0.05 creates correlated looks that still inflate false positives from 5% to 20–35%+. Pre-commit sample size or use sequential testing.'
    },
    {
      cat: 'Product Metrics',
      title: 'Funnel Conversion & Leverage Math',
      code: 'Step conv_i   = users_i / users_{i−1}\nOverall conv  = Π step_conv_i = users_last / users_first\nLeverage rule : +r% relative gain at ANY step raises final\n                conversions & revenue by +r% (multiplicative chain!)',
      notes: 'Raising a 20% step by +5pp (to 25%) is a +25% relative lift — far higher leverage than raising an 80% step by +5pp (+6.25% relative).'
    },
    {
      cat: 'Product Metrics',
      title: 'Cohort Retention Matrix Benchmarks',
      code: 'Retention(c, w) = active_users(cohort c, week w) / cohort_size(c)\nFlatten check   : Product-Market Fit exists when retention\n                  curves flatten above zero instead of decaying to 0%.',
      notes: 'Always segment cohorts by signup date to separate true product improvements from seasonal acquisition spikes.'
    },
    {
      cat: 'Monte Carlo',
      title: 'Triangular Distribution & P85 Delivery Forecast',
      code: 'U ~ Uniform(0,1),   F(c) = (mode − min) / (max − min)\nIf U < F(c): min + √(U·(max−min)·(mode−min))\nElse       : max − √((1−U)·(max−min)·(max−mode))\nMC Error   : SE ∝ 1 / √N  (100× samples → 10× tighter estimate)',
      notes: 'Deterministic sums of "most likely" task estimates systematically underestimate delivery dates because task overruns are right-skewed.'
    },
    {
      cat: 'Monte Carlo',
      title: "Gambler's Ruin Closed-Form Probability",
      code: 'Start = s, Target = T, win prob = p, q = 1 − p:\nIf p = 0.5 : P(ruin) = 1 − s / T\nIf p ≠ 0.5 : P(ruin) = ((q/p)^s − (q/p)^T) / (1 − (q/p)^T)',
      notes: 'Even a tiny negative edge (p = 0.48 vs 0.50) compounds dramatically over hundreds of bets, driving ruin probability close to 100%.'
    },
    {
      cat: 'Descriptive Stats',
      title: 'Percentiles, Tukey Fences & Heavy Tails',
      code: 'IQR      = Q3 − Q1 = p75 − p25\nOutliers : x < Q1 − 1.5·IQR  or  x > Q3 + 1.5·IQR\nTail Ratio: p99 / p50   (≈ 1.3 for Normal; 5×–50× for API latency)',
      notes: 'With 10 independent downstream RPCs per page load, even a 1% slow RPC hits 1 − 0.99¹⁰ ≈ 9.6% of user requests!'
    },
    {
      cat: 'Causal Traps',
      title: "Simpson's Paradox & Post-Stratification",
      code: 'Aggregate rate = w₁ · p(A|G₁) + w₂ · p(A|G₂)\nParadox occurs when Treatment beats Control in BOTH G₁ and G₂\nyet loses overall because w₁(T) ≠ w₁(C) (confounded mix!)\nFix: Compare using identical segment weights (stratified estimator).',
      notes: 'Always check key segment splits (platform, region, browser, new vs returning) when traffic shares differ between arms or over time.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
