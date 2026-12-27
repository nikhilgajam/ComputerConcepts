# Computer Vision & Image Processing Studio

Interactive, zero-dependency, 100% offline (`file://` & GitHub Pages ready) Computer Vision & Image Processing workbench with **real pixel-level `<canvas>` processing**, procedural test scenes, local image upload support, and **18 structured Beginner → Expert lessons**.

## 8 Interactive Labs

1. **Convolution Kernel & Spatial Filter** — Live 2D convolution on `<canvas>` with 9 presets (`Identity`, `Box Blur`, `Gaussian Blur`, `Sharpen`, `Laplacian`, `Sobel X`, `Sobel Y`, `Emboss`, `Unsharp Mask`), editable 3×3 kernel matrix, normalization/bias/border-mode controls, and click/hover zoomed 3×3 weighted-sum math readout.
2. **Canny Edge Detection Pipeline** — Step-through visual comparison of all 5 real Canny stages (`Grayscale → 5×5 Gaussian Smooth → Sobel Magnitude & Angle → Non-Maximum Suppression → Hysteresis Double-Threshold`) with adjustable Low/High threshold sliders and color-coded strong/rescued/dropped edge telemetry.
3. **Histogram, Equalization & Otsu Thresholding** — Live Grayscale/RGB histogram SVG, Min–Max Contrast Stretch, Histogram Equalization with CDF mapping curve SVG, Manual Threshold, and exact Otsu's between-class variance `σ²_b(t)` maximization plot.
4. **Morphological Operations & Connected Components** — Clickable binary pixel grid + noisy/pinhole/touching presets running real `Erosion`, `Dilation`, `Opening`, `Closing`, and `Morphological Gradient` with `3×3 Cross`, `3×3 Square`, and `5×5 Disk` structuring elements plus Union-Find Connected Component Labeling (4- or 8-connected).
5. **Geometric Transforms & Interpolation** — Real inverse-mapped 2D Affine + Perspective Homography `<canvas>` warp comparing Nearest-Neighbor vs Bilinear interpolation side-by-side with zoomed sample inspection and live 3×3 forward/inverse matrices.
6. **Object Detection: IoU & Non-Maximum Suppression (NMS)** — Draggable bounding-box SVG playground with live confidence/NMS threshold sliders, exact `IoU = Area(A∩B) / Area(A∪B)` matrix, and real-time greedy NMS suppression.
7. **Feature Detection: Harris Corner Response** — Real Harris detector (`R = det(M) − k·trace(M)²`) on procedural scenes (House, Checkerboard, Shapes) or uploaded images, rendering both the response heatmap and detected corner markers.
8. **CNN Feature Maps vs ViT Patch Visualizer** — Interactive CNN receptive field, spatial size, and `MaxPool`/`AvgPool` calculator alongside a Vision Transformer (ViT) patch-splitting SVG showing exact patch counts, flattened dimensions, and quadratic `O(N²)` self-attention cost.

## Local Architecture

- `index.html` — 8-lab studio shell reusing `../dbms-emulator/css/styles.css` (unmodified)
- `favicon.svg` — Custom camera aperture & detection reticle icon
- `js/engines.js` — Pure, zero-DOM CV algorithms (`window.CVEngines`)
- `js/reference.js` — Searchable formulas & quick reference (`window.CV_REFERENCE`)
- `js/tutorial.js` — 18 Beginner → Expert lessons (`window.CV_TUTORIAL`)
- `js/app.js` — UI wiring, procedural scenes, local image upload, Ctrl+K palette, modals

## Zero External Dependencies

All sample images are generated procedurally on-device, and the **Upload Image** option processes local files purely client-side via `FileReader` and `<canvas>` — no network calls or external assets.
