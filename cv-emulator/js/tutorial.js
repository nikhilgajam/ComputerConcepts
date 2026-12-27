/* ============================================================================
   Computer Vision & Image Processing Studio — 18 Structured Lessons
   Beginner → Intermediate → Advanced → Expert
   NOTE: Titles intentionally have NO leading numbers ("1. ") to avoid double numbering.
   NO quizzes. Exports: window.CV_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.CV_TUTORIAL = [
    {
      id: 'digital-images-pixels', level: 'Beginner', lab: 'convolution',
      title: 'Digital Images as Numerical Arrays',
      html: `
        <p>To a computer, a photograph is not colors or shapes — it is a <strong>3D tensor of integers</strong> with shape <code>(height, width, channels)</code>. Standard 8-bit sRGB images store each Red, Green, and Blue intensity from <code>0</code> (black) to <code>255</code> (full brightness).</p>
        <h4>Luminance Grayscale Conversion</h4>
        <p>Many classical computer vision algorithms operate on a single intensity channel. Because the human eye has far more green-sensitive cones than blue ones, we use perceptual weights instead of a flat average:</p>
        <pre>Y = 0.299 · R + 0.587 · G + 0.114 · B</pre>
        <div class="callout ok"><strong>Try it live:</strong> Open the <strong>Convolution Lab</strong> and click any pixel on the input canvas to inspect its exact RGB values and perceptual luminance inside a 3×3 neighborhood.</div>
      `
    },
    {
      id: 'spatial-convolution-basics', level: 'Beginner', lab: 'convolution',
      title: 'Spatial Filtering & 2D Convolution',
      html: `
        <p>A <strong>convolution kernel</strong> (or filter) is a small weight matrix — commonly <code>3×3</code> or <code>5×5</code> — slid over every pixel of an image. At each location, we compute a weighted sum of the neighborhood to produce the output pixel.</p>
        <pre>G(x, y) = (1 / D) · Σᵢ Σⱼ I(x + i, y + j) · K(i, j) + bias</pre>
        <h4>Three Essential Details</h4>
        <ul>
          <li><strong>Normalization (D):</strong> Smoothing kernels divide by the sum of weights (e.g. <code>÷9</code> for Box Blur, <code>÷16</code> for Gaussian) so overall brightness stays constant.</li>
          <li><strong>Bias:</strong> Zero-sum filters like Emboss add <code>+128</code> so negative responses appear dark gray and positive responses appear light gray.</li>
          <li><strong>Border Handling:</strong> At edge pixels where the kernel steps outside the image, engines choose <em>clamp/replicate</em>, <em>mirror/reflect</em>, or <em>zero-padding</em>.</li>
        </ul>
      `
    },
    {
      id: 'smoothing-blur-sharpen', level: 'Beginner', lab: 'convolution',
      title: 'Smoothing, Gaussian Blur & Sharpening',
      html: `
        <p>Different kernel weights sculpt the spatial frequency content of an image:</p>
        <ul>
          <li><strong>Box Blur (all 1s ÷ 9):</strong> Averages equally, which suppresses noise quickly but introduces slight blocky ringing.</li>
          <li><strong>Gaussian Blur ([1,2,1; 2,4,2; 1,2,1] ÷ 16):</strong> Weights the center highest and falls off smoothly, producing natural isotropic blur.</li>
          <li><strong>Sharpen ([0,-1,0; -1,5,-1; 0,-1,0]):</strong> Equals <code>Identity + Laplacian</code>, boosting the center relative to its 4-neighbors.</li>
          <li><strong>Unsharp Mask:</strong> Subtracts a blurred copy to isolate high-frequency detail, then adds a scaled fraction back to the original.</li>
        </ul>
        <div class="callout warn"><strong>Tradeoff:</strong> Sharpening cannot distinguish genuine texture from sensor noise — applying it to noisy photos amplifies grain.</div>
      `
    },
    {
      id: 'image-gradients-sobel', level: 'Beginner', lab: 'convolution',
      title: 'Image Gradients & Sobel Derivatives',
      html: `
        <p>An <strong>edge</strong> occurs wherever brightness changes sharply. Measuring that change horizontally and vertically approximates the image gradient vector <code>∇I = (∂I/∂x, ∂I/∂y)</code>.</p>
        <pre>Sobel X (vertical edges)       Sobel Y (horizontal edges)
[ -1   0  +1 ]                 [ -1  -2  -1 ]
[ -2   0  +2 ]                 [  0   0   0 ]
[ -1   0  +1 ]                 [ +1  +2  +1 ]</pre>
        <p>Why does Sobel weight the middle row/column by <code>2</code>? Because it combines a <strong>central difference</strong> (<code>[-1, 0, +1]</code>) with a <strong>1D Gaussian smooth</strong> (<code>[1, 2, 1]</code>) perpendicular to the derivative, making it far more noise-resilient than raw pixel differences.</p>
      `
    },
    {
      id: 'canny-edge-pipeline', level: 'Intermediate', lab: 'canny',
      title: 'The Five-Stage Canny Edge Detector',
      html: `
        <p>Raw Sobel output produces thick, blurry edge ridges riddled with noise. John Canny (1986) formulated three optimality criteria — <em>low error rate, sharp localization, and single response per edge</em> — yielding the classic 5-stage pipeline:</p>
        <ol>
          <li><strong>Grayscale Conversion:</strong> Collapse RGB into intensity luminance.</li>
          <li><strong>Gaussian Smoothing (5×5):</strong> Suppress high-frequency noise before taking derivatives.</li>
          <li><strong>Sobel Gradient Magnitude &amp; Angle:</strong> Compute <code>|∇I| = √(Gx² + Gy²)</code> and orientation <code>θ = atan2(Gy, Gx)</code>.</li>
          <li><strong>Non-Maximum Suppression (NMS):</strong> Thin wide gradient ridges down to crisp 1-pixel contours.</li>
          <li><strong>Hysteresis Double-Thresholding:</strong> Keep weak edges <em>only</em> if connected to strong edges.</li>
        </ol>
      `
    },
    {
      id: 'nms-hysteresis-edges', level: 'Intermediate', lab: 'canny',
      title: 'Edge Thinning & Hysteresis Linking',
      html: `
        <p>Two clever post-processing steps give Canny edges their unmistakable vector-like crispness:</p>
        <h4>Non-Maximum Suppression Along Gradient Angle</h4>
        <p>Each pixel's angle <code>θ</code> is snapped to one of four axes (<code>0°</code>, <code>45°</code>, <code>90°</code>, <code>135°</code>). If a pixel's magnitude is smaller than <em>either</em> immediate neighbor along that axis, it is zeroed out — leaving only the peak crest of each edge ridge.</p>
        <h4>Hysteresis Double-Threshold (T_low, T_high)</h4>
        <ul>
          <li><code>M ≥ T_high</code> → <strong>Strong edge</strong> (guaranteed kept, rendered bright cyan).</li>
          <li><code>T_low ≤ M &lt; T_high</code> → <strong>Weak edge</strong> (kept in amber <em>only</em> if connected to a strong edge via BFS/DFS).</li>
          <li><code>M &lt; T_low</code> → <strong>Suppressed</strong> (background noise).</li>
        </ul>
      `
    },
    {
      id: 'histograms-contrast-stretch', level: 'Beginner', lab: 'histogram',
      title: 'Image Histograms & Contrast Stretching',
      html: `
        <p>A <strong>histogram</strong> counts how many pixels fall into each brightness bin <code>0..255</code>. It immediately diagnoses exposure problems: pixels jammed left indicate underexposure, pixels jammed right indicate clipped highlights, and a narrow central hump signals low contrast haze.</p>
        <h4>Linear Contrast Stretch</h4>
        <pre>I_out = 255 · (I_in − I_min) / (I_max − I_min)</pre>
        <p>Stretching rescales the narrow range <code>[I_min, I_max]</code> across the full 8-bit dynamic range while preserving the <em>shape</em> of the histogram. Try switching the scene to <strong>Low-Contrast Haze</strong> in the Histogram Lab and compare raw vs stretched.</p>
      `
    },
    {
      id: 'histogram-equalization-cdf', level: 'Intermediate', lab: 'histogram',
      title: 'Histogram Equalization & the CDF Curve',
      html: `
        <p>Unlike linear stretching, <strong>Histogram Equalization</strong> applies a <em>nonlinear</em> lookup table derived from the <strong>Cumulative Distribution Function (CDF)</strong>:</p>
        <pre>LUT[v] = round(255 · (CDF(v) − CDF_min) / (N − CDF_min))</pre>
        <p>Where the histogram has a tall peak (many pixels packed into similar grays), the CDF climbs steeply — spreading those crowded intensities apart. Where few pixels exist, the CDF is flat — compressing unused gaps. The result maximizes global visual contrast, though in extreme cases it can amplify flat-region background noise (solved in practice by <em>CLAHE</em>, tile-based adaptive equalization).</p>
      `
    },
    {
      id: 'otsu-thresholding', level: 'Intermediate', lab: 'histogram',
      title: "Otsu's Automatic Thresholding",
      html: `
        <p>Hard-coding a threshold like <code>T = 128</code> fails whenever lighting shifts. Nobuyuki Otsu (1979) solved optimal automatic binarization by searching every possible split <code>t ∈ [0, 255]</code> to maximize <strong>between-class variance</strong>:</p>
        <pre>σ²_b(t) = ω₀(t) · ω₁(t) · (μ₀(t) − μ₁(t))²</pre>
        <p>Here <code>ω₀, ω₁</code> are the fractions of background and foreground pixels, and <code>μ₀, μ₁</code> are their mean intensities. Maximizing <code>σ²_b(t)</code> is mathematically equivalent to minimizing within-class variance — clustering dark pixels together and bright pixels together cleanly in <strong>O(256)</strong> time after computing the histogram!</p>
      `
    },
    {
      id: 'morphology-erosion-dilation', level: 'Intermediate', lab: 'morphology',
      title: 'Binary Morphology: Erosion & Dilation',
      html: `
        <p>Morphological operations probe a binary mask with a small template called a <strong>structuring element</strong> (cross, square, or disk) to reshape geometry directly:</p>
        <ul>
          <li><strong>Erosion (A ⊖ B):</strong> Output pixel is <code>1</code> only if the <em>entire</em> structuring element fits inside foreground pixels. Shrinks objects and wipes out isolated salt noise.</li>
          <li><strong>Dilation (A ⊕ B):</strong> Output pixel is <code>1</code> if <em>any</em> pixel under the structuring element hits foreground. Expands objects and bridges narrow cracks.</li>
        </ul>
        <div class="callout ok"><strong>Duality:</strong> Eroding foreground is equivalent to dilating the background. Always check whether your structuring element is <code>3×3 Cross</code> (4-connected) or <code>3×3 Square</code> (8-connected).</div>
      `
    },
    {
      id: 'opening-closing-ccl', level: 'Intermediate', lab: 'morphology',
      title: 'Opening, Closing & Connected Components',
      html: `
        <p>Chaining erosion and dilation produces size-preserving cleanup filters:</p>
        <ul>
          <li><strong>Opening = Dilate(Erode(A)):</strong> Deletes small bright specks and severs hairline bridges without permanently shrinking larger objects.</li>
          <li><strong>Closing = Erode(Dilate(A)):</strong> Seals interior pinholes and tiny cracks without inflating outer boundaries.</li>
          <li><strong>Morphological Gradient = Dilate(A) − Erode(A):</strong> Isolates exact object outlines.</li>
        </ul>
        <h4>Connected Component Labeling (CCL)</h4>
        <p>After cleanup, two-pass CCL with a <strong>Union-Find (Disjoint Set)</strong> structure scans the mask and assigns each separate object a unique ID, area, bounding box, and centroid — letting you literally count cells, coins, or defects.</p>
      `
    },
    {
      id: 'affine-homography-warps', level: 'Intermediate', lab: 'transforms',
      title: 'Geometric Transforms: Affine & Homography',
      html: `
        <p>In homogeneous 2D coordinates <code>[x, y, 1]ᵀ</code>, every linear + translation warp fits cleanly inside a single <code>3×3</code> matrix:</p>
        <ul>
          <li><strong>Affine (6 DoF):</strong> Combines translation, rotation, scaling, and shear. Bottom row is always <code>[0, 0, 1]</code>, so parallel lines stay parallel.</li>
          <li><strong>Homography / Projective (8 DoF):</strong> Allows nonzero bottom-row perspective terms <code>[h₆, h₇, 1]</code>, modeling a flat plane viewed from any camera angle (document scanning, AR posters, stitching panoramas).</li>
        </ul>
        <div class="callout warn"><strong>Always warp inversely!</strong> Iterating over <em>source</em> pixels leaves black holes in the output. Production engines iterate over every <em>destination</em> pixel and apply <code>M⁻¹</code> to look up the source coordinate.</div>
      `
    },
    {
      id: 'interpolation-nearest-bilinear', level: 'Intermediate', lab: 'transforms',
      title: 'Resampling & Interpolation Quality',
      html: `
        <p>When inverse mapping lands on a fractional coordinate like <code>(42.7, 18.2)</code>, we must reconstruct a color from the discrete input grid:</p>
        <ul>
          <li><strong>Nearest-Neighbor:</strong> Rounds to the single closest pixel. Ultra-fast and preserves hard pixel art edges, but produces jagged "staircase" diagonals and shimmering moiré under rotation.</li>
          <li><strong>Bilinear Interpolation:</strong> Computes a smooth weighted average of the 4 surrounding pixels using fractional offsets <code>fx, fy ∈ [0, 1)</code>:</li>
        </ul>
        <pre>P = (1−fx)(1−fy)·P₀₀ + fx(1−fy)·P₁₀ + (1−fx)fy·P₀₁ + fx·fy·P₁₁</pre>
        <p>Zoom in inside the <strong>Geometric Transforms Lab</strong> with a slight rotation to see the dramatic difference along checkerboard diagonals.</p>
      `
    },
    {
      id: 'iou-object-detection', level: 'Advanced', lab: 'detection',
      title: 'Bounding Boxes & Intersection over Union',
      html: `
        <p>Object detectors localize instances with axis-aligned rectangles <code>(x, y, w, h)</code> paired with a class label and confidence score. Measuring how well two boxes agree uses <strong>Intersection over Union (IoU)</strong>:</p>
        <pre>IoU(A, B) = Area(A ∩ B) / Area(A ∪ B)
Area(A ∪ B) = Area(A) + Area(B) − Area(A ∩ B)</pre>
        <ul>
          <li><code>IoU = 0.0</code> — Completely disjoint boxes.</li>
          <li><code>IoU = 0.333</code> — Two equal squares overlapping by half their width.</li>
          <li><code>IoU = 0.50</code> — Standard Pascal VOC / COCO@50 "correct detection" threshold.</li>
          <li><code>IoU = 1.0</code> — Perfect exact match.</li>
        </ul>
      `
    },
    {
      id: 'nms-algorithm-tradeoffs', level: 'Advanced', lab: 'detection',
      title: 'Non-Maximum Suppression (NMS) Deep Dive',
      html: `
        <p>Modern detectors (YOLO, Faster R-CNN, SSD) evaluate thousands of overlapping anchor/grid locations and routinely emit 5–20 duplicate boxes around a single car or person. <strong>Greedy NMS</strong> cleans them up:</p>
        <ol>
          <li>Discard all boxes below the confidence threshold <code>T_conf</code>.</li>
          <li>Sort remaining boxes by confidence score descending.</li>
          <li>Pick the highest-scoring box, add it to <code>kept</code>, and suppress any remaining box whose <code>IoU ≥ T_nms</code> with it.</li>
          <li>Repeat until no boxes remain.</li>
        </ol>
        <div class="callout warn"><strong>Classic failure mode:</strong> In dense crowds where two real people overlap heavily, aggressive NMS (low <code>T_nms</code>) deletes the second person! Drag boxes together in the Detection Lab to watch it happen live.</div>
      `
    },
    {
      id: 'harris-corner-detector', level: 'Advanced', lab: 'harris',
      title: 'Structure Tensor & Harris Corner Response',
      html: `
        <p>Why are <strong>corners</strong> prized for panoramic stitching, SLAM, and tracking? On a flat patch, shifting a window in any direction changes nothing. Along an edge, shifting parallel to the edge changes nothing (the <em>aperture problem</em>). At a corner, shifting in <em>any</em> direction causes a large intensity change!</p>
        <h4>Harris Measure Without Eigenvalues</h4>
        <pre>M = Σ w · [ Ix²    Ix·Iy ]
          [ Ix·Iy   Iy²  ]
R = det(M) − k · trace(M)²    (k ≈ 0.04 – 0.06)</pre>
        <p>Because <code>det(M) = λ₁λ₂</code> and <code>trace(M) = λ₁ + λ₂</code>, Harris cleanly distinguishes all three regimes: <code>R &gt;&gt; 0</code> means a <strong>corner</strong>, <code>R &lt;&lt; 0</code> means an <strong>edge</strong>, and <code>|R| ≈ 0</code> means a <strong>flat region</strong>.</p>
      `
    },
    {
      id: 'cnn-receptive-field-pooling', level: 'Expert', lab: 'cnnvsvit',
      title: 'CNNs, Spatial Pooling & Receptive Fields',
      html: `
        <p>Instead of hand-crafting Sobel or Harris kernels, <strong>Convolutional Neural Networks (CNNs)</strong> learn millions of filter weights directly from data via backpropagation. Each spatial layer shrinks or preserves dimensions according to:</p>
        <pre>O = ⌊(W + 2·p − k) / s⌋ + 1</pre>
        <h4>Receptive Field Growth</h4>
        <p>A single neuron deep in the network indirectly sees a large region of the original image called its <strong>receptive field (RF)</strong>:</p>
        <pre>RF_l = RF_{l−1} + (k_l − 1) · jump_{l−1},    jump_l = jump_{l−1} · s_l</pre>
        <p>That is why VGG and ResNet stack multiple small <code>3×3</code> convolutions instead of wide <code>7×7</code> filters: two <code>3×3</code> layers achieve the same <code>5×5</code> receptive field with 28% fewer parameters and an extra nonlinearity.</p>
      `
    },
    {
      id: 'vision-transformers-vit', level: 'Expert', lab: 'cnnvsvit',
      title: 'Vision Transformers (ViT) & Patch Attention',
      html: `
        <p>The <strong>Vision Transformer (ViT)</strong> abandons spatial convolutions as its backbone and feeds images straight into a standard Transformer encoder by slicing them into non-overlapping square patches:</p>
        <pre>N_patches = (H / P) · (W / P)     e.g. 224/16 → 14 × 14 = 196 patches
Patch Vector Dim = P · P · C      e.g. 16 × 16 × 3 = 768 floats</pre>
        <h4>Inductive Bias vs Global Context</h4>
        <ul>
          <li><strong>CNNs:</strong> Built-in translation equivariance and locality → excel on small datasets and high-resolution dense tasks, scaling linearly <code>O(N)</code> in pixels.</li>
          <li><strong>ViTs:</strong> Every patch attends directly to every other patch from Layer 1 (instant global receptive field!), but self-attention scales <strong>quadratically <code>O(N²)</code></strong> in token count — cutting patch size from <code>32</code> to <code>16</code> quadruples tokens and increases attention compute by <strong>16×</strong>!</li>
        </ul>
      `
    }
  ];
})(window);
