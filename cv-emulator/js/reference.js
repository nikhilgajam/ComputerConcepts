/* ============================================================================
   Computer Vision & Image Processing Studio — Searchable Quick Reference
   Exports: window.CV_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.CV_REFERENCE = [
    {
      section: 'Spatial Filtering & Convolution',
      items: [
        { name: '2D Convolution / Cross-Correlation', formula: 'G(x,y) = (1/D) · ΣΣ I(x+i, y+j) · K(i,j) + b', note: 'In deep learning and most CV libraries, the operation is technically cross-correlation (no 180° kernel flip).' },
        { name: 'Identity Kernel', formula: '[0,0,0; 0,1,0; 0,0,0]', note: 'Preserves pixels exactly; sum = 1, bias = 0.' },
        { name: 'Box / Gaussian Blur', formula: 'Box: all 1s ÷9 | Gauss: [1,2,1; 2,4,2; 1,2,1] ÷16', note: 'Low-pass filters that suppress high-frequency noise; Gaussian minimizes ringing.' },
        { name: 'Sharpen & Unsharp Mask', formula: 'Sharpen = I + (I − Blur) = [0,-1,0; -1,5,-1; 0,-1,0]', note: 'High-boost filters that enhance local contrast near edges.' },
        { name: 'Sobel X / Y Derivatives', formula: 'Gx = [-1,0,1; -2,0,2; -1,0,1], Gy = Gxᵀ', note: 'Approximates ∂I/∂x and ∂I/∂y with built-in Gaussian smoothing perpendicular to edge.' },
        { name: 'Laplacian (2nd Derivative)', formula: '[-1,-1,-1; -1,8,-1; -1,-1,-1]', note: 'Isotropic edge detector. Zero-sum kernel; sensitive to noise without pre-blurring.' },
        { name: 'Border Padding Modes', formula: 'Replicate/Clamp | Mirror/Reflect | Zero-Pad', note: 'Zero-padding creates dark halos at image borders; replicate/mirror avoid artificial edges.' }
      ]
    },
    {
      section: 'Canny Edge Detection Pipeline',
      items: [
        { name: 'Stage 1–2: Gray & Gaussian', formula: 'Y = 0.299R + 0.587G + 0.114B → 5×5 G(σ)', note: 'Luminance conversion followed by Gaussian smoothing to kill single-pixel gradient spikes.' },
        { name: 'Stage 3: Gradient Magnitude & Angle', formula: '|∇I| = √(Gx² + Gy²),  θ = atan2(Gy, Gx)', note: 'Measures edge strength and direction perpendicular to the boundary.' },
        { name: 'Stage 4: Non-Maximum Suppression', formula: 'Keep |∇I| iff ≥ both neighbors along θ', note: 'Thins thick gradient ridges into crisp 1-pixel-wide edge chains (0°, 45°, 90°, 135°).' },
        { name: 'Stage 5: Hysteresis Thresholding', formula: 'Strong ≥ T_high | Weak ∈ [T_low, T_high)', note: 'Strong edges always survive; weak edges survive only if 8-connected to a strong edge.' }
      ]
    },
    {
      section: 'Histograms, Equalization & Otsu',
      items: [
        { name: 'Min–Max Contrast Stretch', formula: 'I′ = 255 · (I − I_min) / (I_max − I_min)', note: 'Linearly expands dynamic range to fill [0, 255]. Sensitive to single outlier pixels.' },
        { name: 'Histogram Equalization (CDF)', formula: 'LUT[v] = round(255 · (CDF(v) − CDF_min) / (N − CDF_min))', note: 'Flattens cumulative intensity distribution for maximum global contrast.' },
        { name: 'Otsu Between-Class Variance', formula: 'σ²_b(t) = ω₀(t)·ω₁(t)·(μ₀(t) − μ₁(t))²', note: 'Finds threshold t* maximizing separation between dark and bright pixel classes. Ideal for bimodal histograms.' },
        { name: 'Equivalence to Intra-Class Min', formula: 'σ²_total = σ²_w(t) + σ²_b(t)', note: 'Maximizing σ²_b(t) is mathematically identical to minimizing within-class variance σ²_w(t).' }
      ]
    },
    {
      section: 'Morphology & Connected Components',
      items: [
        { name: 'Erosion (A ⊖ B)', formula: '1 iff B shifted to (x,y) fits completely inside A', note: 'Shrinks foreground objects, breaks thin bridges, eliminates small salt noise.' },
        { name: 'Dilation (A ⊕ B)', formula: '1 iff B shifted to (x,y) hits at least one pixel in A', note: 'Expands foreground objects, bridges narrow gaps, fills tiny pinholes.' },
        { name: 'Opening & Closing', formula: 'Open: (A ⊖ B) ⊕ B | Close: (A ⊕ B) ⊖ B', note: 'Opening removes bright specks preserving size; Closing fills dark holes preserving size.' },
        { name: 'Morphological Gradient', formula: '(A ⊕ B) − (A ⊖ B)', note: 'Extracts outer/inner morphological boundary contours of binary shapes.' },
        { name: 'Two-Pass CCL (Union-Find)', formula: '4-connected (cross) vs 8-connected (box)', note: 'Assigns unique integer IDs to each disjoint foreground blob in near-linear O(N·α(N)) time.' }
      ]
    },
    {
      section: 'Geometric Transforms & Interpolation',
      items: [
        { name: '2D Affine Matrix (3×3)', formula: '[a b tx; c d ty; 0 0 1]', note: 'Encodes translation, rotation, scale, and shear. Preserves parallel lines.' },
        { name: '2D Homography (Projective)', formula: '[h0 h1 h2; h3 h4 h5; h6 h7 1]', note: '8 degrees of freedom; maps straight lines to straight lines with perspective tilt.' },
        { name: 'Inverse Mapping', formula: '(x_src, y_src) = M⁻¹ · (x_dst, y_dst)', note: 'Always sample source for every destination pixel to prevent empty holes/cracks.' },
        { name: 'Nearest vs Bilinear', formula: 'Bilinear blends 4 neighbors by (1−fx)(1−fy)...', note: 'Nearest is crisp/blocky (fast, jagged diagonals); Bilinear is smooth with slight softening.' }
      ]
    },
    {
      section: 'Object Detection (IoU & NMS)',
      items: [
        { name: 'Intersection over Union (IoU)', formula: 'IoU = Area(A ∩ B) / Area(A ∪ B)', note: '0 = disjoint, 1 = identical boxes, half-width overlap of equal squares = 1/3 ≈ 0.333.' },
        { name: 'Greedy NMS Algorithm', formula: 'Sort by score desc → keep top → drop IoU ≥ T_nms', note: 'Suppresses redundant overlapping proposals predicting the same object.' },
        { name: 'Confidence Threshold', formula: 'Discard box if score < T_conf', note: 'High T_conf boosts Precision; lower T_conf boosts Recall.' },
        { name: 'mAP@50 & mAP@50:95', formula: 'Area under Precision–Recall curve averaged across IoU', note: 'Standard COCO detection metric sweeping IoU thresholds 0.50 → 0.95.' }
      ]
    },
    {
      section: 'Harris Corners, CNNs & ViT',
      items: [
        { name: 'Structure Tensor M', formula: 'M = Σ w · [Ix²  IxIy; IxIy  Iy²]', note: 'Eigenvalues (λ₁, λ₂): both small = flat; one large = edge; both large = corner.' },
        { name: 'Harris Corner Response', formula: 'R = det(M) − k · trace(M)²,  k ∈ [0.04, 0.06]', note: 'R >> 0: corner | R << 0: edge | |R| small: flat region. Avoids expensive eigendecomposition.' },
        { name: 'Conv Output Spatial Size', formula: 'O = ⌊(W + 2p − k) / s⌋ + 1', note: 'Padding p preserves size when k=3, p=1, s=1. Stride s=2 halves spatial resolution.' },
        { name: 'Receptive Field Recurrence', formula: 'RF_l = RF_{l−1} + (k_l − 1) · j_{l−1},  j_l = j_{l−1} · s_l', note: 'Two stacked 3×3 convs give RF=5 with fewer params (18C²) than one 5×5 conv (25C²).' },
        { name: 'ViT Patch Tokenization', formula: 'N = (H / P) · (W / P),  D_patch = P² · C', note: '224×224 with 16×16 patches → 196 patches (+1 [CLS] = 197 tokens). Self-attention costs O(N²).' }
      ]
    }
  ];
})(window);
