/* ============================================================================
   AI & ML Studio — Searchable Reference Cheat Sheet (window.ML_REFERENCE)
   ============================================================================ */
(function (global) {
  'use strict';

  global.ML_REFERENCE = [
    {
      section: 'Activation Functions & Derivatives',
      headers: ['Name', 'Formula f(z)', "Derivative f'(z)", 'Range', 'When to Use'],
      rows: [
        ['ReLU', 'max(0, z)', '1 if z > 0 else 0', '[0, ∞)', 'Default hidden layer in deep nets & CNNs; fast, sparse.'],
        ['Leaky ReLU', 'max(αz, z), α≈0.01', '1 if z > 0 else α', '(−∞, ∞)', 'Prevents "dying ReLU" neurons stuck at zero.'],
        ['GELU', 'z · Φ(z)', 'Φ(z) + z·φ(z)', '(−0.17, ∞)', 'Standard FFN activation in Transformers (BERT, GPT).'],
        ['Sigmoid (σ)', '1 / (1 + e⁻ᶻ)', 'σ(z)(1 − σ(z))', '(0, 1)', 'Binary classification output probability; gates.'],
        ['Tanh', '(eᶻ − e⁻ᶻ)/(eᶻ + e⁻ᶻ)', '1 − tanh²(z)', '(−1, 1)', 'Zero-centered hidden layers (RNNs, small MLPs).'],
        ['Softmax', 'eᶻⁱ / Σⱼ eᶻʲ', 'diag(p) − p pᵀ', '(0, 1), Σ=1', 'Multi-class probability outputs & attention weights.']
      ]
    },
    {
      section: 'Loss Functions',
      headers: ['Loss', 'Formula', 'Task', 'Key Property'],
      rows: [
        ['MSE (L2)', '(1/n) Σ (ŷᵢ − yᵢ)²', 'Regression', 'Smooth, convex; penalizes large outliers quadratically.'],
        ['MAE (L1)', '(1/n) Σ |ŷᵢ − yᵢ|', 'Regression', 'Robust to outliers; constant gradient magnitude ±1.'],
        ['Huber', 'L2 for |e|≤δ, else L1', 'Regression', 'Combines smooth minimum with outlier robustness.'],
        ['Binary Cross-Entropy', '−[y log p + (1−y) log(1−p)]', 'Binary Cls', 'Clean gradient (p − y) when paired with Sigmoid.'],
        ['Categorical CE', '−Σ yᵢ log pᵢ', 'Multi-class / LLM', 'Next-token LLM loss = exp(CE) is perplexity!'],
        ['Hinge Loss', 'max(0, 1 − y·ŷ)', 'Max-Margin (SVM)', 'Zero loss once margin ≥ 1; encourages wide boundary.']
      ]
    },
    {
      section: 'Optimizers',
      headers: ['Optimizer', 'Update Rule Intuition', 'Memory / Param', 'Strengths / Notes'],
      rows: [
        ['SGD', 'θ ← θ − α·g', '0× states', 'Simple, strong generalization with cosine LR decay.'],
        ['Momentum', 'v ← βv + g; θ ← θ − α·v', '1× state', 'Accelerates in steady directions, damps zig-zags.'],
        ['RMSProp', 's ← ρs + (1−ρ)g²; θ ← θ − α·g/√(s+ε)', '1× state', 'Adapts LR per parameter; good for non-stationary valleys.'],
        ['Adam', 'Bias-corrected 1st & 2nd moments (m̂/√v̂)', '2× states', 'Fast, forgiving default for deep nets & playgrounds.'],
        ['AdamW', 'Adam + decoupled weight decay (λθ)', '2× states', 'Industry standard for Transformers & LLM pretraining.']
      ]
    },
    {
      section: 'Evaluation Metrics',
      headers: ['Metric', 'Formula', 'Focus', 'Gotcha'],
      rows: [
        ['Accuracy', '(TP + TN) / Total', 'Overall correctness', 'Misleading on imbalanced classes (e.g., 99% neg = 99% dummy acc).'],
        ['Precision', 'TP / (TP + FP)', 'Low false alarms', 'High precision ignores missed positives (spam filter).'],
        ['Recall (TPR)', 'TP / (TP + FN)', 'Catching positives', 'Always predicting positive gives 100% recall!'],
        ['F1 Score', '2PR / (P + R)', 'Harmonic mean of P & R', 'Weights FP & FN equally via precision/recall balance.'],
        ['Specificity (TNR)', 'TN / (TN + FP)', 'Negative detection', '1 − FPR; forms the x-axis of ROC curves.'],
        ['ROC-AUC', 'Area under TPR vs FPR', 'Ranking quality', 'Threshold-free; PR-AUC is sharper for rare positives.'],
        ['R² (Coeff. of Det.)', '1 − SS_res / SS_tot', 'Variance explained', 'Can be negative on terrible out-of-sample fits!']
      ]
    },
    {
      section: 'Algorithm Comparison',
      headers: ['Algorithm', 'Train Time', 'Strengths', 'Weaknesses'],
      rows: [
        ['Linear / Ridge (OLS)', 'O(nd² + d³)', 'Exact closed-form, fast, interpretable', 'Assumes linear relationship.'],
        ['Logistic Regression', 'O(n·d·iters)', 'Calibrated probabilities, convex loss', 'Linear decision boundary only.'],
        ['KNN', 'O(1) train / O(nd) infer', 'Non-parametric, trivial to implement', 'Slow at scale, sensitive to scaling & curse of dim.'],
        ['Decision Tree (CART)', 'O(n·d·log n)', 'No scaling needed, interpretable splits', 'High variance; overfits deeply without pruning.'],
        ['Random Forest / GBDT', 'O(T·n·d·log n)', 'SOTA on tabular data, robust', 'Less smooth extrapolation; larger model size.'],
        ['K-Means', 'O(n·k·d·iters)', 'Simple, scalable clustering', 'Must pick k; assumes convex spherical clusters.'],
        ['MLP / Neural Net', 'O(E·n·params)', 'Universal approximator, representation learning', 'Needs tuning, data, compute & regularization.'],
        ['Transformer', 'O(L·n²·d + L·n·d²)', 'Parallel training, long-range attention', 'Quadratic attention memory in sequence length n.']
      ]
    },
    {
      section: 'Hyperparameters & Glossary',
      headers: ['Term', 'Typical Range / Rule', 'Meaning'],
      rows: [
        ['Learning Rate (α)', '1e−4 to 1e−1', 'Step size along negative gradient; too high diverges, too low stalls.'],
        ['Batch Size', '32–512 (or tokens)', 'Samples per gradient estimate; trades noise vs throughput.'],
        ['Weight Decay (λ)', '1e−4 to 1e−1', 'L2 shrinkage penalizing large weights to curb overfitting.'],
        ['Dropout', '0.1–0.5', 'Randomly zeros activations during training to prevent co-adaptation.'],
        ['Temperature (T)', '0.0–1.5', 'Divides logits before softmax; lower = sharper/deterministic.'],
        ['Chinchilla Optimal', 'D ≈ 20 × N tokens', 'Compute-optimal pretraining token count for N parameters.'],
        ['KV Cache', '2·L·H_kv·d_h·S·B·bytes', 'Cached Keys & Values avoiding O(n²) recomputation per generated token.'],
        ['Data Leakage', 'Always avoid!', 'Test/future info bleeding into preprocessing or training splits.']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
