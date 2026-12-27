# AI & ML Studio

A zero-dependency, 100% offline (`file://`) interactive Machine Learning & AI lab suite matching the ComputerConcepts dark engineering theme. Open [`index.html`](index.html) directly in any browser — no server, bundler, or internet connection required.

## 9 Interactive Labs

1. **Gradient Descent & Loss Landscapes** — Live 1D (`x²`, non-convex `x⁴ − 3x² + x`) and 2D contour (`x² + 4y²`, scaled Rosenbrock valley) comparing **SGD**, **Momentum**, **RMSProp**, and **Adam** with exact analytical gradients, divergence detection, and log-scale loss curves.
2. **Linear & Logistic Regression** — Click-to-place 2D datasets (Clean, Noisy, Outlier, Separable, Overlapping, XOR). Compares closed-form **OLS** (`R²`, `RMSE`, `MSE`) vs live **Gradient Descent**, and **Sigmoid Logistic Regression** with probability heatmap & Binary Cross-Entropy loss.
3. **Neural Network Backprop Playground** — Live `2 → H → 1` MLP (`H = 2..6`, `Tanh` / `ReLU` / `Sigmoid`) trained directly in the browser using exact analytical backpropagation + Adam on **XOR**, **Circle**, **Two Spirals**, **AND**, and **OR**. Includes live decision boundary heatmap, weight-colored network graph SVG, and BCE loss curve.
4. **Classification & Clustering (KNN, K-Means & CART)** — Interactive 2D canvas for **KNN** (`Euclidean` / `Manhattan`, `K=1..15`), step-by-step **K-Means** (Assign → Update + WCSS elbow curve), and **Decision Tree (CART)** with exact **Gini Impurity** / **Entropy & Information Gain** splits.
5. **Evaluation Metrics & ROC-AUC** — Editable `TP, FP, FN, TN` confusion matrix + threshold scrubber over balanced vs **1% fraud imbalanced** score distributions, exact **ROC Curve + trapezoidal AUC**, and **Precision–Recall Curve**.
6. **Bias–Variance & Regularization (L2 Ridge)** — Fits degree `1–11` polynomials using exact Ridge normal equations `(XᵀX + λI')w = Xᵀy` (unpenalized intercept) with live **Train vs Validation U-curve**.
7. **Embeddings Visualizer, Semantic Search & Tokenizer** — Interactive **28-concept 10D embedding space** with **Real PCA** (covariance eigenvectors & Explained Variance %), **Custom Axis Pair** slicing, clickable SVG dots, **10D dimension barcode inspector**, live **k-NN / RAG retrieval** (`Cosine`, `Dot`, `Euclidean L2`, `Manhattan L1`), **10D custom query mixer sliders**, **sentence mean-pooling**, **similarity matrix heatmap**, analogy solver (`king − man + woman ≈ queen`), and BPE-style subword tokenizer.
8. **Transformer Self-Attention Explorer** — Live exact `Attention(Q, K, V) = softmax(QKᵀ / √dₖ) · V` with editable sentence presets, **Causal Mask** toggle (GPT decoder vs BERT encoder), attention heatmap, token-to-token flow arcs, and numeric step readout (`Row Σ = 1.000`).
9. **LLM Scaling & Algorithm Advisor** — Estimates model weights VRAM (`FP32`/`FP16`/`BF16`/`INT8`/`INT4`), **KV-cache growth**, Chinchilla optimal tokens (`20×N`), training FLOPs (`6ND`), H100 BF16 hours, plus an interactive algorithm selector.

## Included Learning Tools

- **AI & ML Academy (`Tutorial (21)`)** — 21 progressive Beginner → Expert lessons (including dedicated lessons on One-Hot/TF-IDF vs Dense Embeddings, PCA/t-SNE/UMAP geometry, Contextual/Contrastive Sentence Encoders, and Vector DBs/RAG) with `localStorage` progress tracking and one-click **Open Live Lab** buttons.
- **Searchable Quick Reference (`?`)** — Activations & derivatives, loss functions, optimizers, metrics, algorithm complexity table, and glossary.
- **Command Palette (`Ctrl+K`)** & keyboard shortcuts **`1`–`9`**, **`?`**, **`Esc`**.

## Files

- `favicon.svg` — Neural-network app icon.
- `index.html` — 9-lab workspace and modals (reuses `../dbms-emulator/css/styles.css`).
- `js/engines.js` — Pure client-side mathematical ML engines (`window.MLEngines`).
- `js/reference.js` — Searchable reference tables (`window.ML_REFERENCE`).
- `js/tutorial.js` — 21 structured tutorial lessons (`window.ML_TUTORIAL`).
- `js/app.js` — Canvas heatmaps, SVG visualizations, animation loops, and UI wiring.
