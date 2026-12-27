/* ============================================================================
   AI & ML Studio — 21 Structured Lessons (Beginner → Expert)
   NOTE: Titles intentionally have NO leading "1. " prefix to avoid double numbering.
   ============================================================================ */
(function (global) {
  'use strict';

  global.ML_TUTORIAL = [
    {
      id: 'ai-ml-dl', level: 'Beginner', lab: 'scale',
      title: 'What Are AI, Machine Learning & Deep Learning?',
      html: `
        <p><strong>Artificial Intelligence (AI)</strong> is the broad goal of making software perform tasks that typically require human intelligence. <strong>Machine Learning (ML)</strong> is the subfield where computers <em>learn patterns from data</em> instead of following hand-coded rules. <strong>Deep Learning (DL)</strong> uses multi-layer neural networks to automatically learn rich representations from raw text, images, and audio.</p>
        <h4>The Three Core Learning Paradigms</h4>
        <ul>
          <li><strong>Supervised Learning:</strong> Learn a mapping <code>x → y</code> from labeled examples (regression for numbers, classification for categories).</li>
          <li><strong>Unsupervised Learning:</strong> Discover structure in unlabeled data (clustering with K-Means, dimensionality reduction with PCA).</li>
          <li><strong>Reinforcement Learning:</strong> Learn a policy via trial-and-error rewards in an environment (robotics, game playing, RLHF).</li>
        </ul>
        <div class="callout ok"><strong>Key mental model:</strong> Traditional programming takes <code>Rules + Data → Answers</code>. Machine learning flips it: <code>Data + Answers → Learned Rules (Model)</code>.</div>
      `
    },
    {
      id: 'data-splits-leakage', level: 'Beginner', lab: 'poly',
      title: 'Data Preparation, Train/Val/Test Splits & Leakage',
      html: `
        <p>Before training any model, discipline around your data determines whether your accuracy is real or an illusion. Most real-world ML failures stem from messy data or leakage rather than the wrong algorithm.</p>
        <h4>The Golden Split</h4>
        <ul>
          <li><strong>Train Set (~70–80%):</strong> Used to fit model parameters (weights, splits).</li>
          <li><strong>Validation Set (~10–15%):</strong> Used to tune hyperparameters (learning rate, depth, degree, regularization).</li>
          <li><strong>Test Set (~10–15%):</strong> Touched <em>once at the very end</em> to estimate unbiased generalization performance.</li>
        </ul>
        <pre># WRONG: fitting scaler on ALL data leaks test mean/std into training!
scaler.fit(X_all)

# RIGHT: fit ONLY on training split, then transform val/test
scaler.fit(X_train)
X_train_s = scaler.transform(X_train)
X_val_s   = scaler.transform(X_val)</pre>
        <div class="callout warn"><strong>Watch for leakage:</strong> Time-series data must split chronologically (never randomly shuffle future rows into train!). Group related records (same user/patient) into the same split.</div>
      `
    },
    {
      id: 'math-intuition', level: 'Beginner', lab: 'gd',
      title: 'Linear Algebra & Calculus Intuition for ML',
      html: `
        <p>You don't need a PhD in math to understand ML — just three core geometric ideas:</p>
        <ul>
          <li><strong>Vectors &amp; Dot Products:</strong> A feature row is a point/arrow <code>x ∈ ℝᵈ</code>. The dot product <code>w·x + b</code> measures how strongly input <code>x</code> aligns with learned weight direction <code>w</code>.</li>
          <li><strong>Matrices:</strong> Stacking rows into matrix <code>X</code> lets GPUs compute millions of dot products in parallel via <code>XW + b</code>.</li>
          <li><strong>Gradients:</strong> The gradient <code>∇L(θ)</code> points uphill toward <em>higher</em> loss. Stepping in the opposite direction (<code>θ ← θ − α∇L</code>) walks downhill to reduce error!</li>
        </ul>
        <p>Try the <strong>Gradient Descent Lab</strong> to watch how step size <code>α</code> controls whether optimization glides smoothly to the minimum, oscillates, or explodes.</p>
      `
    },
    {
      id: 'linear-regression', level: 'Beginner', lab: 'reg',
      title: 'Linear Regression, Closed-Form OLS & MSE',
      html: `
        <p>Linear regression predicts a continuous target with a straight line: <code>ŷ = w·x + b</code>. It minimizes <strong>Mean Squared Error (MSE)</strong>:</p>
        <pre>MSE = (1/n) Σ (ŷᵢ − yᵢ)²     RMSE = √MSE     R² = 1 − SS_res / SS_tot</pre>
        <h4>Two Ways to Find the Best Line</h4>
        <ul>
          <li><strong>Closed-Form OLS (Ordinary Least Squares):</strong> Exact analytical slope <code>w = Cov(x,y) / Var(x)</code> and intercept <code>b = ȳ − w·x̄</code>. Fast when feature count <code>d</code> is small.</li>
          <li><strong>Gradient Descent:</strong> Iteratively nudges <code>w</code> and <code>b</code> using derivatives <code>∂MSE/∂w = (2/n)Σ(ŷ−y)x</code>. Scales to billions of parameters!</li>
        </ul>
        <div class="callout"><strong>Try it live:</strong> Open the <em>Regression Lab</em> and pick the <strong>Outlier</strong> preset. Notice how a single extreme point dramatically pulls the OLS line because MSE squares errors!</div>
      `
    },
    {
      id: 'logistic-regression', level: 'Beginner', lab: 'reg',
      title: 'Logistic Regression, Sigmoid & Cross-Entropy',
      html: `
        <p>Despite its name, Logistic Regression is a <strong>classification</strong> algorithm. It passes a linear score <code>z = wᵀx + b</code> through the Sigmoid function <code>σ(z) = 1 / (1 + e⁻ᶻ)</code> to produce a calibrated probability in <code>(0, 1)</code>.</p>
        <h4>Why Binary Cross-Entropy Instead of MSE?</h4>
        <p>Pairing Sigmoid with MSE creates a non-convex wavy loss surface with flat vanishing gradients. Pairing it with <strong>Binary Cross-Entropy (Log Loss)</strong> gives a convex loss and an extraordinarily clean gradient:</p>
        <pre>L = −[y log(p) + (1−y) log(1−p)]     ⇒     ∂L/∂z = p − y</pre>
        <p>Its decision boundary is the line where <code>p = 0.5</code> (i.e., <code>wᵀx + b = 0</code>). Try the <strong>XOR</strong> preset in the Regression Lab to see why a single straight line can never separate XOR!</p>
      `
    },
    {
      id: 'eval-metrics', level: 'Intermediate', lab: 'metrics',
      title: 'Evaluation Metrics: Precision, Recall, F1 & ROC-AUC',
      html: `
        <p>A model that always predicts "Not Fraud" achieves <strong>99.0% accuracy</strong> on a dataset with 1% fraud — and catches <em>zero</em> scammers. Accuracy hides class imbalance.</p>
        <ul>
          <li><strong>Precision = TP / (TP + FP):</strong> When the model cries wolf, how often is it right? (Critical for spam filters, recommendations.)</li>
          <li><strong>Recall (TPR) = TP / (TP + FN):</strong> Out of all true positives, how many did we catch? (Critical for cancer screening, fraud.)</li>
          <li><strong>F1 = 2PR / (P + R):</strong> Harmonic mean penalizing extreme imbalance between P and R.</li>
          <li><strong>ROC-AUC:</strong> Area under TPR vs FPR across every threshold. Threshold-free ranking quality (0.5 = random, 1.0 = perfect).</li>
        </ul>
        <div class="callout ok"><strong>Lab insight:</strong> Load the <strong>Imbalanced Fraud (1%)</strong> preset in Lab 5 and drag the threshold slider. Watch Precision collapse while ROC-AUC stays deceptively optimistic compared to PR-AUC!</div>
      `
    },
    {
      id: 'bias-variance-reg', level: 'Intermediate', lab: 'poly',
      title: 'Bias–Variance Tradeoff & Regularization (L1 / L2)',
      html: `
        <p>Every model balances two competing sources of error:</p>
        <ul>
          <li><strong>High Bias (Underfitting):</strong> Model is too simple (e.g., degree-1 line on a sine wave). Both train and validation error are high.</li>
          <li><strong>High Variance (Overfitting):</strong> Model memorizes training noise (e.g., degree-11 polynomial oscillating wildly). Train error ≈ 0, validation error explodes!</li>
        </ul>
        <h4>Regularization Tames Variance</h4>
        <pre>Ridge (L2):  Loss + λ Σ wⱼ²    → shrinks weights smoothly (closed form: (XᵀX + λI)⁻¹Xᵀy)
Lasso (L1):  Loss + λ Σ |wⱼ|   → drives irrelevant weights exactly to 0 (feature selection)</pre>
        <p>Open Lab 6 to plot the classic <strong>Train vs Validation U-Curve</strong> and crank up <code>λ</code> to rescue a degree-11 polynomial from overfitting.</p>
      `
    },
    {
      id: 'trees-ensembles', level: 'Intermediate', lab: 'cls',
      title: 'Decision Trees, Random Forests & Gradient Boosting',
      html: `
        <p><strong>Decision Trees (CART)</strong> recursively slice feature space with axis-aligned rules (e.g. <code>x ≤ 0.25</code>) to maximize node purity using <strong>Gini Impurity</strong> (<code>1 − Σpᵢ²</code>) or <strong>Entropy / Information Gain</strong> (<code>−Σpᵢ log₂ pᵢ</code>).</p>
        <h4>Why Ensembles Dominate Tabular Data</h4>
        <ul>
          <li><strong>Random Forest (Bagging):</strong> Train hundreds of deep trees on bootstrapped subsets + random feature subsets and average them → slashes variance!</li>
          <li><strong>XGBoost / LightGBM (Boosting):</strong> Train shallow trees <em>sequentially</em>, where each new tree predicts the residual errors of the previous ensemble → slashes bias!</li>
        </ul>
        <p>Switch to the <strong>Decision Tree</strong> subtab in Lab 4 to inspect exact Gini &amp; Entropy splits and watch depth-6 trees carve noisy islands.</p>
      `
    },
    {
      id: 'knn-svm-distances', level: 'Intermediate', lab: 'cls',
      title: 'KNN, SVM & Distance Metrics',
      html: `
        <p>Instance-based and margin methods rely directly on the geometry of distances:</p>
        <ul>
          <li><strong>K-Nearest Neighbors (KNN):</strong> Zero training phase. To classify a query point, find its <code>K</code> closest neighbors and take a majority vote. Small <code>K</code> overfits noise; large <code>K</code> over-smooths boundaries.</li>
          <li><strong>Euclidean (L2) vs Manhattan (L1):</strong> Straight-line distance <code>√(Δx²+Δy²)</code> vs grid-walking distance <code>|Δx|+|Δy|</code>.</li>
          <li><strong>Support Vector Machines (SVM):</strong> Find the hyperplane that maximizes the <em>margin</em> to the closest points (support vectors). Kernel tricks (RBF) lift data to higher dimensions for curved boundaries.</li>
        </ul>
        <div class="callout warn"><strong>Always standardize features</strong> before KNN or SVM! If income is in dollars (0–200,000) and age is in years (0–100), income dominates every distance calculation.</div>
      `
    },
    {
      id: 'unsupervised-kmeans-pca', level: 'Intermediate', lab: 'cls',
      title: 'Unsupervised Learning: K-Means & PCA',
      html: `
        <p>When labels don't exist, unsupervised algorithms uncover hidden structure.</p>
        <h4>K-Means Clustering (Lloyd's Algorithm)</h4>
        <ol>
          <li>Pick <code>K</code> initial centroids.</li>
          <li><strong>Assign</strong> each point to its nearest centroid (minimizes squared distance).</li>
          <li><strong>Update</strong> each centroid to the mean of its assigned points.</li>
          <li>Repeat until assignments stop changing!</li>
        </ol>
        <p>How do you choose <code>K</code>? Plot total within-cluster squared distance (<strong>Inertia / WCSS</strong>) against <code>K</code> and look for the <strong>elbow</strong> where marginal improvement flattens.</p>
        <p><strong>PCA (Principal Component Analysis)</strong> projects high-dimensional correlated features onto orthogonal directions of maximum variance — ideal for visualization, compression, and denoising.</p>
      `
    },
    {
      id: 'neural-networks-act', level: 'Intermediate', lab: 'nn',
      title: 'Neural Networks & Nonlinear Activation Functions',
      html: `
        <p>A single linear layer <code>W₂(W₁x)</code> collapses algebraically into one matrix <code>(W₂W₁)x</code> — no matter how many layers you stack! <strong>Nonlinear activations</strong> unlock universal function approximation.</p>
        <ul>
          <li><strong>ReLU (max(0, z)):</strong> Cheap, avoids vanishing gradients for positive values, standard default in modern networks.</li>
          <li><strong>Tanh:</strong> Zero-centered <code>(−1, 1)</code>; works nicely on small continuous toy problems like XOR and spirals.</li>
          <li><strong>Sigmoid:</strong> Squashes to <code>(0, 1)</code>; great for output probabilities, prone to saturation in deep hidden layers.</li>
          <li><strong>GELU / SwiGLU:</strong> Smooth variants preferred in modern Transformer feed-forward blocks.</li>
        </ul>
        <p>Try Lab 3 (Neural Network Playground) on <strong>XOR</strong> with just <code>H=2</code> vs <code>H=4</code> neurons — watch hidden units fold 2D space so the output becomes linearly separable!</p>
      `
    },
    {
      id: 'backpropagation', level: 'Advanced', lab: 'nn',
      title: 'Backpropagation & the Chain Rule',
      html: `
        <p>Backpropagation is simply <strong>reverse-mode automatic differentiation</strong> — the calculus chain rule applied systematically from output loss backward through every layer while reusing cached forward activations.</p>
        <pre>Forward:  z₁ = W₁x + b₁  →  a₁ = σ(z₁)  →  z₂ = W₂a₁ + b₂  →  ŷ = sigmoid(z₂)
Backward: dz₂ = ŷ − y
          dW₂ = dz₂ · a₁ᵀ                 (weight gradient)
          da₁ = W₂ᵀ · dz₂                 (error flowing back)
          dz₁ = da₁ ⊙ σ'(z₁)              (local activation slope)
          dW₁ = dz₁ · xᵀ</pre>
        <p>Because each layer reuses <code>dz</code> from the layer ahead of it, computing <em>all</em> million gradients costs only ~2× the work of a single forward pass — instead of a million separate finite-difference evaluations!</p>
      `
    },
    {
      id: 'optimizers-norm', level: 'Advanced', lab: 'gd',
      title: 'Optimizers (SGD, Momentum, Adam) & Normalization',
      html: `
        <p>Real neural network loss landscapes are high-dimensional ravines, plateaus, and saddle points.</p>
        <ul>
          <li><strong>SGD + Momentum:</strong> Accumulates an exponential moving average of gradients (a heavy ball rolling downhill) to cross flat spots and damp zig-zags.</li>
          <li><strong>RMSProp / Adam:</strong> Tracks per-parameter squared gradients so steep directions take smaller steps and gentle directions keep moving.</li>
          <li><strong>AdamW:</strong> Decouples weight decay from adaptive scaling — standard for Transformers.</li>
          <li><strong>LayerNorm / RMSNorm &amp; BatchNorm:</strong> Keep activation scales well-behaved across depth, dramatically stabilizing gradients and allowing higher learning rates.</li>
        </ul>
        <p>Run the <strong>Rosenbrock Valley</strong> preset in Lab 1 to compare all 4 optimizers stepping side by side in real time.</p>
      `
    },
    {
      id: 'cnns-vision', level: 'Advanced', lab: 'nn',
      title: 'Convolutional Neural Networks (CNNs) & Vision',
      html: `
        <p>A dense MLP on a <code>1024×1024×3</code> image would need 3+ million weights <em>per single neuron</em> and ignore pixel locality! <strong>CNNs</strong> solve this with two inductive biases:</p>
        <ul>
          <li><strong>Local Receptive Fields:</strong> Small <code>3×3</code> filters slide across the image detecting edges, corners, textures, and eventually objects.</li>
          <li><strong>Weight Sharing:</strong> The exact same filter detects a horizontal edge whether it appears in the top-left or bottom-right (translation equivariance).</li>
        </ul>
        <p>Modern architectures add <strong>Residual Skip Connections</strong> (ResNet: <code>y = F(x) + x</code>) so gradients flow unimpeded through 100+ layers, while <strong>Vision Transformers (ViT)</strong> split images into patches and apply self-attention directly.</p>
      `
    },
    {
      id: 'rnns-to-attention', level: 'Advanced', lab: 'attn',
      title: 'From Sequence Models (RNN/LSTM) to Attention',
      html: `
        <p>Language and audio are variable-length sequences. <strong>RNNs</strong> process tokens one step at a time, updating a hidden state <code>hₜ = tanh(Wₕhₜ₋₁ + Wₓxₜ)</code>. While elegant, two bottlenecks crippled them:</p>
        <ol>
          <li><strong>Sequential bottleneck:</strong> Token 100 cannot run until token 99 finishes, starving parallel GPUs.</li>
          <li><strong>Information bottleneck:</strong> Compressing an entire paragraph into a single fixed-size vector causes long-range forgetting (even with LSTM/GRU gates).</li>
        </ol>
        <p><strong>Self-Attention</strong> removes the middleman: every token attends directly to every other token in a single parallel matrix multiply — making long-range dependencies length-O(1) hops apart!</p>
      `
    },
    {
      id: 'transformers-qkv', level: 'Expert', lab: 'attn',
      title: 'Transformers: Q/K/V, Positional Encoding & Masks',
      html: `
        <p>Each Transformer block computes <strong>Scaled Dot-Product Attention</strong>:</p>
        <pre>Attention(Q, K, V) = softmax( (Q · Kᵀ) / √dₖ + Mask ) · V</pre>
        <ul>
          <li><strong>Q (Query):</strong> "What context am I looking for?"</li>
          <li><strong>K (Key):</strong> "What label do I advertise to others?"</li>
          <li><strong>V (Value):</strong> "What information do I pass along if attended to?"</li>
          <li><strong>Scaling by 1/√dₖ:</strong> Prevents huge dot products from saturating softmax into near-zero gradients.</li>
          <li><strong>Causal Mask:</strong> Decoder models (GPT) set future entries (<code>j &gt; i</code>) to <code>−∞</code> so tokens cannot peek ahead. Encoders (BERT) leave attention bidirectional!</li>
        </ul>
        <p>Open Lab 8 to edit sentences, toggle <strong>Causal Mask</strong>, and verify every softmax row sums exactly to <code>1.000</code>.</p>
      `
    },
    {
      id: 'word-rep-onehot-tfidf', level: 'Beginner', lab: 'emb',
      title: 'Word Representations: One-Hot, TF-IDF & Dense Embeddings',
      html: `
        <p>Neural networks only multiply numbers — they cannot read raw strings like <code>"cat"</code> or <code>"neural"</code>. How we turn words into numbers determines how well a model understands meaning.</p>
        <h4>1. One-Hot Encoding (Sparse &amp; Blind)</h4>
        <p>With a 50,000-word vocabulary, each word gets a 50,000-length vector with a single <code>1</code> and 49,999 <code>0</code>s. Two huge flaws: enormous memory waste and <strong>zero similarity</strong> — <code>"cat"</code> is just as orthogonal to <code>"kitten"</code> as it is to <code>"matrix"</code> (dot product = 0)!</p>
        <h4>2. Bag-of-Words &amp; TF-IDF</h4>
        <p>Weights words by how frequently they appear in a document (<strong>TF</strong>) while down-weighting common filler words like <em>"the"</em> across the corpus (<strong>IDF = log(N / df)</strong>). Fast and surprisingly strong for keyword search and small text classifiers, but ignores word order and synonyms (<em>"car"</em> ≠ <em>"automobile"</em>).</p>
        <h4>3. Dense Learned Embeddings</h4>
        <p>Instead of 50,000 zeros, each word gets a compact list of <em>meaning coordinates</em> (e.g., 10D in our lab, or 768D–3,072D in real LLMs) learned from massive text corpora using the <strong>Distributional Hypothesis</strong>: <em>"You shall know a word by the company it keeps."</em></p>
        <pre>One-hot:  "cat" = [0, 0, 1, 0, 0, ...]   "kitten" = [0, 0, 0, 1, 0, ...]   cos = 0.00
Dense:    "cat" = [0.05, ..., 0.96, 0.35] "kitten" = [0.02, ..., 0.92, 0.50] cos = 0.89</pre>
        <div class="callout ok"><strong>Try it live:</strong> Open <strong>Lab 7 (Embeddings Visualizer)</strong> and compare the 10D feature barcode bars for <code>cat</code> vs <code>kitten</code> vs <code>gpu</code>!</div>
      `
    },
    {
      id: 'embedding-geometry-pca', level: 'Intermediate', lab: 'emb',
      title: 'Embedding Geometry: PCA, t-SNE & UMAP Projections',
      html: `
        <p>Humans can only see 2D or 3D plots — yet production embeddings live in <strong>384D, 768D, 1,536D, or 3,072D</strong>! Visualizing them requires dimensionality reduction, and choosing the right method prevents misreading clusters.</p>
        <ul>
          <li><strong>PCA (Principal Component Analysis):</strong> Linear orthogonal projection maximizing global variance. Computes eigenvectors of the covariance matrix <code>Σ = (1/(n−1)) XᵀX</code>. Deterministic, fast, and shows exact <strong>Explained Variance %</strong> — great for spotting dominant axes!</li>
          <li><strong>t-SNE:</strong> Nonlinear probability matching preserving <em>local neighborhoods</em>. Produces crisp cluster islands, but <strong>cluster sizes and far-away distances are NOT meaningful</strong> (and it's slow &amp; non-deterministic).</li>
          <li><strong>UMAP:</strong> Faster manifold method balancing local &amp; global structure better than t-SNE; widely used in modern embedding explorers.</li>
          <li><strong>Direct Cosine / Dot Inspection:</strong> Always verify similarity in the <em>original high-D space</em> — every 2D projection drops information!</li>
        </ul>
        <div class="callout warn"><strong>Try it live:</strong> In <strong>Lab 7</strong>, switch the Projection toggle between <strong>Interpretable 2D</strong>, <strong>Real PCA (2 PCs)</strong> (check the Explained Variance %), and <strong>Custom Axis Pair</strong>!</div>
      `
    },
    {
      id: 'contextual-contrastive-emb', level: 'Advanced', lab: 'emb',
      title: 'Contextual Embeddings, Contrastive Loss & Sentence Encoders',
      html: `
        <p>Early embeddings like <strong>Word2Vec (Skip-Gram / CBOW)</strong> and <strong>GloVe</strong> assign <em>one fixed vector per word</em>. That means <code>"bank"</code> gets the exact same vector in <em>"river bank"</em> and <em>"bank account"</em>!</p>
        <h4>Contextual Embeddings (BERT / RoBERTa / LLMs)</h4>
        <p>Transformer encoders run Self-Attention across the entire sentence, producing a <em>context-dependent vector</em> for every token. Homonyms naturally split apart in space based on surrounding words.</p>
        <h4>Contrastive Training (Bi-Encoders &amp; CLIP)</h4>
        <p>Modern embedding models (OpenAI <code>text-embedding-3</code>, BGE, E5, CLIP) train with <strong>InfoNCE / Contrastive Loss</strong>: pull matching pairs <code>(query, relevant doc)</code> or <code>(image, caption)</code> close together while pushing non-matching <em>in-batch negatives</em> apart:</p>
        <pre>L = −log( exp(cos(q, d⁺) / τ) / Σⱼ exp(cos(q, dⱼ) / τ) )</pre>
        <ul>
          <li><strong>Mean Pooling / CLS Pooling:</strong> Turns variable-length token vectors into one fixed-size sentence vector for semantic search.</li>
          <li><strong>Matryoshka Embeddings (MRL):</strong> Train so even the first 256 or 512 dims remain accurate, slashing vector DB RAM!</li>
          <li><strong>Multimodal Alignment:</strong> CLIP puts text and images into the <em>same</em> vector space for zero-shot retrieval and generation.</li>
        </ul>
      `
    },
    {
      id: 'embeddings-rag', level: 'Expert', lab: 'emb',
      title: 'Embeddings, Vector Databases & RAG',
      html: `
        <p>Dense <strong>embeddings</strong> power modern semantic search and <strong>Retrieval-Augmented Generation (RAG)</strong>. Unlike keyword lookup, embeddings match <em>intent and paraphrases</em> even when zero exact words overlap.</p>
        <h4>Production RAG Pipeline</h4>
        <ol>
          <li><strong>Chunking:</strong> Split long docs into overlapping semantic chunks (e.g., 256–512 tokens, ~10–20% overlap) with metadata (source, date, tenant).</li>
          <li><strong>Vector Indexing:</strong> Store embeddings in an Approximate Nearest Neighbor index — <strong>HNSW</strong> (fast graph traversal, high recall), <strong>IVF</strong> (inverted clusters), or quantized <strong>PQ / SQ / Binary</strong> for RAM savings.</li>
          <li><strong>Hybrid Retrieval + RRF:</strong> Combine dense cosine search with sparse <strong>BM25</strong> keyword search using Reciprocal Rank Fusion so exact IDs/acronyms and conceptual queries both shine!</li>
          <li><strong>Cross-Encoder Reranking:</strong> Re-score top-50 candidates jointly with a slower, sharper reranker and feed the top-5 into the LLM with source citations.</li>
        </ol>
        <div class="callout ok"><strong>Try it live:</strong> In <strong>Lab 7</strong>, type a phrase into the <strong>Sentence Pooling</strong> box or tune the <strong>10D Vector Mixer sliders</strong> to watch the <code>★ query</code> star retrieve nearest neighbors live under Cosine, Dot, L2 &amp; L1 metrics!</div>
      `
    },
    {
      id: 'llm-scaling-safety', level: 'Expert', lab: 'scale',
      title: 'LLM Scaling, Fine-Tuning, Quantization & Safety',
      html: `
        <p>Shipping production LLMs blends systems engineering with alignment science:</p>
        <ul>
          <li><strong>Chinchilla Scaling:</strong> Compute-optimal pretraining uses roughly <code>D ≈ 20 × N</code> tokens and <code>6ND</code> FLOPs.</li>
          <li><strong>Inference Memory:</strong> <code>Weights + KV Cache + Overhead</code>. A 7B model takes ~14 GB in FP16, ~7 GB in INT8, or ~3.5 GB in INT4 quantization!</li>
          <li><strong>PEFT / LoRA:</strong> Freeze base weights and train tiny low-rank adapter matrices (often &lt;1% of parameters) to specialize models cheaply.</li>
          <li><strong>Alignment &amp; Safety:</strong> Pretraining predicts internet text; <strong>SFT</strong> teaches instruction following; <strong>RLHF / DPO</strong> steers helpfulness &amp; harmlessness. Pair with evals, prompt-injection defense, and grounded citations.</li>
        </ul>
        <p>Use <strong>Lab 9</strong> to model VRAM, KV-cache growth with context length, H100 training hours, and pick the right algorithm for any ML problem.</p>
      `
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
