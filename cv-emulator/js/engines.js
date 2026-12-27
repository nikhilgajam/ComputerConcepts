/* ============================================================================
   Computer Vision & Image Processing Studio — Pure Algorithmic Engines
   Zero dependencies, 100% offline, deterministic & Node-VM testable.
   Exports: window.CVEngines (also globalThis.CVEngines)
   ============================================================================ */
(function (global) {
  'use strict';

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function clampByte(v) { return v < 0 ? 0 : (v > 255 ? 255 : Math.round(v)); }

  // Deterministic PRNG (Mulberry32) so procedural scenes are crisp & reproducible
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------------------
  // Grayscale & RGBA Helpers
  // ---------------------------------------------------------------------------
  function toGrayscale(rgba, w, h) {
    const out = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      out[i] = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
    }
    return out;
  }

  function grayToRgba(gray, w, h, gain, bias) {
    const g = gain === undefined ? 1 : gain;
    const b = bias === undefined ? 0 : bias;
    const out = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const v = clampByte(gray[i] * g + b);
      const o = i * 4;
      out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = 255;
    }
    return out;
  }

  function setPx(data, w, h, x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const o = (y * w + x) * 4;
    if (a === undefined || a >= 255) {
      data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
    } else {
      const t = a / 255;
      data[o] = Math.round(data[o] * (1 - t) + r * t);
      data[o + 1] = Math.round(data[o + 1] * (1 - t) + g * t);
      data[o + 2] = Math.round(data[o + 2] * (1 - t) + b * t);
      data[o + 3] = 255;
    }
  }

  function fillRect(data, w, h, x0, y0, rw, rh, r, g, b) {
    const xa = Math.max(0, Math.floor(x0));
    const ya = Math.max(0, Math.floor(y0));
    const xb = Math.min(w, Math.floor(x0 + rw));
    const yb = Math.min(h, Math.floor(y0 + rh));
    for (let y = ya; y < yb; y++) {
      for (let x = xa; x < xb; x++) setPx(data, w, h, x, y, r, g, b);
    }
  }

  function fillCircle(data, w, h, cx, cy, rad, r, g, b) {
    const r2 = rad * rad;
    const xa = Math.max(0, Math.floor(cx - rad - 1));
    const xb = Math.min(w - 1, Math.ceil(cx + rad + 1));
    const ya = Math.max(0, Math.floor(cy - rad - 1));
    const yb = Math.min(h - 1, Math.ceil(cy + rad + 1));
    for (let y = ya; y <= yb; y++) {
      for (let x = xa; x <= xb; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) {
          const edge = rad - Math.sqrt(d2);
          const a = edge < 1 ? Math.round(clamp(edge, 0, 1) * 255) : 255;
          setPx(data, w, h, x, y, r, g, b, a);
        }
      }
    }
  }

  function fillTriangle(data, w, h, x0, y0, x1, y1, x2, y2, r, g, b) {
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)));
    const denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(denom) < 1e-6) return;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const l1 = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / denom;
        const l2 = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / denom;
        const l3 = 1 - l1 - l2;
        if (l1 >= 0 && l2 >= 0 && l3 >= 0) setPx(data, w, h, x, y, r, g, b);
      }
    }
  }

  function drawLine(data, w, h, x0, y0, x1, y1, r, g, b, thickness) {
    const th = thickness || 1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      if (th <= 1) setPx(data, w, h, Math.round(px), Math.round(py), r, g, b);
      else fillCircle(data, w, h, px, py, th * 0.5, r, g, b);
    }
  }

  // ---------------------------------------------------------------------------
  // Procedural Test Scenes (100% offline, crisp geometry & rich CV properties)
  // ---------------------------------------------------------------------------
  const SCENE_LIST = [
    { id: 'shapes', label: 'Geometric Test Scene' },
    { id: 'house', label: 'House & L-Shapes (Corners)' },
    { id: 'checkerboard', label: 'Checkerboard Grid' },
    { id: 'bimodal', label: 'Bimodal Objects (Otsu)' },
    { id: 'lowcontrast', label: 'Low-Contrast Haze (Eq)' }
  ];

  function generateScene(name, w, h) {
    const width = w || 240;
    const height = h || 180;
    const data = new Uint8ClampedArray(width * height * 4);
    const rng = mulberry32(4219);

    if (name === 'checkerboard') {
      const sq = Math.max(8, Math.floor(Math.min(width, height) / 8));
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const cx = Math.floor(x / sq);
          const cy = Math.floor(y / sq);
          const isLight = (cx + cy) % 2 === 0;
          const border = (x % sq === 0 || y % sq === 0);
          const v = border ? 120 : (isLight ? 232 : 24);
          const tintB = isLight ? 245 : 38;
          setPx(data, width, height, x, y, v, isLight ? 236 : 30, tintB);
        }
      }
      // Add central diamond to show diagonal edges
      fillTriangle(data, width, height, width * 0.5, height * 0.25, width * 0.68, height * 0.5, width * 0.5, height * 0.75, 56, 189, 248);
      fillTriangle(data, width, height, width * 0.5, height * 0.25, width * 0.32, height * 0.5, width * 0.5, height * 0.75, 14, 116, 144);
      fillCircle(data, width, height, width * 0.5, height * 0.5, Math.min(width, height) * 0.09, 251, 191, 36);
      return { width, height, data };
    }

    if (name === 'house') {
      // Smooth twilight sky gradient
      for (let y = 0; y < height; y++) {
        const t = y / height;
        const sr = Math.round(18 + 38 * t);
        const sg = Math.round(28 + 64 * t);
        const sb = Math.round(52 + 86 * t);
        for (let x = 0; x < width; x++) setPx(data, width, height, x, y, sr, sg, sb);
      }
      // Moon
      fillCircle(data, width, height, width * 0.82, height * 0.2, Math.min(width, height) * 0.085, 248, 250, 224);
      // Ground
      fillRect(data, width, height, 0, height * 0.72, width, height * 0.28, 30, 62, 54);
      // House body
      const hx = width * 0.24, hy = height * 0.38, hw = width * 0.52, hh = height * 0.38;
      fillRect(data, width, height, hx, hy, hw, hh, 214, 211, 209);
      // Roof
      fillTriangle(data, width, height, hx - 12, hy + 2, hx + hw * 0.5, height * 0.14, hx + hw + 12, hy + 2, 185, 62, 74);
      // Chimney
      fillRect(data, width, height, hx + hw * 0.7, height * 0.17, hw * 0.1, height * 0.16, 120, 48, 56);
      // Door
      fillRect(data, width, height, hx + hw * 0.42, hy + hh * 0.46, hw * 0.16, hh * 0.54, 71, 52, 42);
      fillCircle(data, width, height, hx + hw * 0.54, hy + hh * 0.74, 2.2, 251, 191, 36);
      // Windows (sharp L-corners!)
      const wy = hy + hh * 0.2, ww = hw * 0.2, wh = hh * 0.26;
      const drawWin = (wx) => {
        fillRect(data, width, height, wx, wy, ww, wh, 56, 189, 248);
        fillRect(data, width, height, wx + ww * 0.46, wy, ww * 0.08, wh, 15, 23, 42);
        fillRect(data, width, height, wx, wy + wh * 0.46, ww, wh * 0.08, 15, 23, 42);
      };
      drawWin(hx + hw * 0.1);
      drawWin(hx + hw * 0.7);
      // L-shaped walkway & picket fence
      fillRect(data, width, height, width * 0.06, height * 0.61, 6, height * 0.15, 241, 245, 249);
      fillRect(data, width, height, width * 0.11, height * 0.61, 6, height * 0.15, 241, 245, 249);
      fillRect(data, width, height, width * 0.16, height * 0.61, 6, height * 0.15, 241, 245, 249);
      fillRect(data, width, height, width * 0.04, height * 0.66, width * 0.18, 4, 226, 232, 240);
      // Right tree
      fillRect(data, width, height, width * 0.85, height * 0.56, width * 0.04, height * 0.19, 92, 64, 51);
      fillCircle(data, width, height, width * 0.87, height * 0.5, width * 0.075, 45, 165, 120);
      return { width, height, data };
    }

    if (name === 'bimodal') {
      // Dark background cluster around ~42 + subtle noise
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const n = (rng() - 0.5) * 28;
          const grad = (x / width) * 18;
          const v = clampByte(38 + grad + n);
          setPx(data, width, height, x, y, v, clampByte(v + 4), clampByte(v + 12));
        }
      }
      // Bright foreground cluster around ~212 + subtle noise
      const objs = [
        () => fillCircle(data, width, height, width * 0.25, height * 0.36, Math.min(width, height) * 0.16, 218, 222, 228),
        () => fillRect(data, width, height, width * 0.54, height * 0.18, width * 0.28, height * 0.30, 208, 215, 224),
        () => fillTriangle(data, width, height, width * 0.32, height * 0.86, width * 0.50, height * 0.54, width * 0.66, height * 0.86, 226, 220, 210),
        () => fillCircle(data, width, height, width * 0.80, height * 0.72, Math.min(width, height) * 0.11, 215, 228, 236)
      ];
      objs.forEach(fn => fn());
      // Add light noise across whole frame for realistic histogram spread
      for (let i = 0; i < width * height; i++) {
        const o = i * 4;
        if (data[o] > 150) {
          const n = (rng() - 0.5) * 26;
          data[o] = clampByte(data[o] + n);
          data[o + 1] = clampByte(data[o + 1] + n);
          data[o + 2] = clampByte(data[o + 2] + n);
        }
      }
      return { width, height, data };
    }

    if (name === 'lowcontrast') {
      // Render geometric scene then compress dynamic range into [78, 152]
      const base = generateScene('shapes', width, height);
      for (let i = 0; i < base.data.length; i += 4) {
        base.data[i] = clampByte(82 + base.data[i] * 0.27);
        base.data[i + 1] = clampByte(86 + base.data[i + 1] * 0.26);
        base.data[i + 2] = clampByte(92 + base.data[i + 2] * 0.25);
      }
      return base;
    }

    // Default: 'shapes' — crisp multi-object CV test bench
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const bg = 16 + Math.round((y / height) * 22);
        const stripe = ((x + y) % 36 < 2) ? 10 : 0;
        setPx(data, width, height, x, y, bg + stripe, bg + 5 + stripe, bg + 16 + stripe);
      }
    }
    // Vertical high-contrast bars (great for Sobel X & convolution!)
    for (let i = 0; i < 4; i++) {
      fillRect(data, width, height, width * 0.06 + i * (width * 0.045), height * 0.1, width * 0.022, height * 0.36, 238, 244, 250);
    }
    // Bright cyan circle
    fillCircle(data, width, height, width * 0.44, height * 0.30, Math.min(width, height) * 0.16, 56, 189, 248);
    fillCircle(data, width, height, width * 0.44, height * 0.30, Math.min(width, height) * 0.07, 15, 23, 42);
    // Amber square with inner cross
    fillRect(data, width, height, width * 0.66, height * 0.12, width * 0.24, height * 0.32, 251, 191, 36);
    fillRect(data, width, height, width * 0.72, height * 0.20, width * 0.12, height * 0.16, 30, 41, 59);
    // Horizontal bars (great for Sobel Y!)
    for (let i = 0; i < 4; i++) {
      fillRect(data, width, height, width * 0.06, height * 0.58 + i * (height * 0.08), width * 0.24, height * 0.036, 52, 211, 153);
    }
    // Rose triangle (diagonal edges!)
    fillTriangle(data, width, height, width * 0.38, height * 0.88, width * 0.54, height * 0.52, width * 0.70, height * 0.88, 251, 113, 133);
    // Crisp white diagonal lines & dot cluster (great for sharpening/blur!)
    drawLine(data, width, height, width * 0.74, height * 0.56, width * 0.94, height * 0.86, 248, 250, 252, 2.5);
    drawLine(data, width, height, width * 0.94, height * 0.56, width * 0.74, height * 0.86, 192, 132, 252, 2.5);
    fillCircle(data, width, height, width * 0.84, height * 0.71, 4, 255, 255, 255);
    return { width, height, data };
  }

  // ---------------------------------------------------------------------------
  // LAB 1: 2D Convolution Kernel & Spatial Filter
  // ---------------------------------------------------------------------------
  const KERNELS = {
    identity: {
      label: 'Identity', matrix: [0, 0, 0, 0, 1, 0, 0, 0, 0], normalize: true, bias: 0, absMode: false,
      desc: 'Leaves every pixel unchanged. Center weight = 1, neighbors = 0.'
    },
    boxBlur: {
      label: 'Box Blur (3×3)', matrix: [1, 1, 1, 1, 1, 1, 1, 1, 1], normalize: true, bias: 0, absMode: false,
      desc: 'Uniform mean filter (÷9). Smooths noise equally in all directions.'
    },
    gaussianBlur: {
      label: 'Gaussian Blur', matrix: [1, 2, 1, 2, 4, 2, 1, 2, 1], normalize: true, bias: 0, absMode: false,
      desc: 'Weighted bell-curve blur (÷16). Preserves edges better than box blur.'
    },
    sharpen: {
      label: 'Sharpen', matrix: [0, -1, 0, -1, 5, -1, 0, -1, 0], normalize: true, bias: 0, absMode: false,
      desc: 'Amplifies center minus its 4-neighbors (Identity + Laplacian).'
    },
    laplacian: {
      label: 'Edge Detect (Laplacian)', matrix: [-1, -1, -1, -1, 8, -1, -1, -1, -1], normalize: false, bias: 0, absMode: true,
      desc: 'Isotropic 2nd-derivative filter. Sums to 0; peaks on intensity edges.'
    },
    sobelX: {
      label: 'Sobel X (Vertical Edges)', matrix: [-1, 0, 1, -2, 0, 2, -1, 0, 1], normalize: false, bias: 0, absMode: true,
      desc: 'Horizontal derivative ∂I/∂x. Responds strongly to vertical edges.'
    },
    sobelY: {
      label: 'Sobel Y (Horizontal Edges)', matrix: [-1, -2, -1, 0, 0, 0, 1, 2, 1], normalize: false, bias: 0, absMode: true,
      desc: 'Vertical derivative ∂I/∂y. Responds strongly to horizontal edges.'
    },
    emboss: {
      label: 'Emboss', matrix: [-2, -1, 0, -1, 1, 1, 0, 1, 2], normalize: false, bias: 128, absMode: false,
      desc: 'Directional relief effect shifted to mid-gray (+128 bias).'
    },
    unsharpMask: {
      label: 'Unsharp Mask', matrix: [-1, -2, -1, -2, 28, -2, -1, -2, -1], normalize: true, bias: 0, absMode: false,
      desc: 'Classic photographic sharpening: Original + k·(Original − Blur).'
    }
  };

  function sampleCoord(idx, len, mode) {
    if (idx >= 0 && idx < len) return idx;
    if (mode === 'zero') return -1;
    if (mode === 'mirror') {
      let i = idx;
      if (i < 0) i = -i;
      if (i >= len) i = 2 * len - 2 - i;
      return clamp(i, 0, len - 1);
    }
    return clamp(idx, 0, len - 1); // clamp / replicate
  }

  function kernelDivisor(kernel, normalize) {
    const sum = kernel.reduce((a, b) => a + b, 0);
    if (!normalize) return { sum, divisor: 1 };
    return { sum, divisor: Math.abs(sum) > 1e-9 ? sum : 1 };
  }

  function convolveRGBA(rgba, w, h, kernel, options) {
    const opts = options || {};
    const normalize = Boolean(opts.normalize);
    const bias = Number(opts.bias || 0);
    const absMode = Boolean(opts.absMode);
    const borderMode = opts.borderMode || 'clamp';
    const { sum, divisor } = kernelDivisor(kernel, normalize);
    const out = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let rr = 0, gg = 0, bb = 0;
        for (let ky = -1; ky <= 1; ky++) {
          const sy = sampleCoord(y + ky, h, borderMode);
          for (let kx = -1; kx <= 1; kx++) {
            const wt = kernel[(ky + 1) * 3 + (kx + 1)];
            if (wt === 0) continue;
            const sx = sampleCoord(x + kx, w, borderMode);
            if (sx < 0 || sy < 0) continue;
            const o = (sy * w + sx) * 4;
            rr += rgba[o] * wt;
            gg += rgba[o + 1] * wt;
            bb += rgba[o + 2] * wt;
          }
        }
        rr = rr / divisor; gg = gg / divisor; bb = bb / divisor;
        if (absMode) { rr = Math.abs(rr); gg = Math.abs(gg); bb = Math.abs(bb); }
        const idx = (y * w + x) * 4;
        out[idx] = clampByte(rr + bias);
        out[idx + 1] = clampByte(gg + bias);
        out[idx + 2] = clampByte(bb + bias);
        out[idx + 3] = 255;
      }
    }
    return { data: out, width: w, height: h, sum, divisor };
  }

  function convolveGray(gray, w, h, kernel, options) {
    const opts = options || {};
    const normalize = Boolean(opts.normalize);
    const borderMode = opts.borderMode || 'clamp';
    const { divisor } = kernelDivisor(kernel, normalize);
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let acc = 0;
        for (let ky = -1; ky <= 1; ky++) {
          const sy = sampleCoord(y + ky, h, borderMode);
          for (let kx = -1; kx <= 1; kx++) {
            const sx = sampleCoord(x + kx, w, borderMode);
            if (sx < 0 || sy < 0) continue;
            acc += gray[sy * w + sx] * kernel[(ky + 1) * 3 + (kx + 1)];
          }
        }
        out[y * w + x] = acc / divisor;
      }
    }
    return out;
  }

  function inspectNeighborhood(rgba, w, h, cx, cy, kernel, options) {
    const opts = options || {};
    const { sum, divisor } = kernelDivisor(kernel, Boolean(opts.normalize));
    const bias = Number(opts.bias || 0);
    const absMode = Boolean(opts.absMode);
    const borderMode = opts.borderMode || 'clamp';
    const cells = [];
    let accR = 0, accG = 0, accB = 0, accL = 0;
    for (let ky = -1; ky <= 1; ky++) {
      for (let kx = -1; kx <= 1; kx++) {
        const sy = sampleCoord(cy + ky, h, borderMode);
        const sx = sampleCoord(cx + kx, w, borderMode);
        const wt = kernel[(ky + 1) * 3 + (kx + 1)];
        let r = 0, g = 0, b = 0, oob = false;
        if (sx < 0 || sy < 0) { oob = true; }
        else {
          const o = (sy * w + sx) * 4;
          r = rgba[o]; g = rgba[o + 1]; b = rgba[o + 2];
        }
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        accR += r * wt; accG += g * wt; accB += b * wt; accL += luma * wt;
        cells.push({ kx, ky, sx, sy, oob, r, g, b, luma, weight: wt, prodLuma: luma * wt });
      }
    }
    const rawR = accR / divisor, rawG = accG / divisor, rawB = accB / divisor, rawL = accL / divisor;
    const outR = clampByte((absMode ? Math.abs(rawR) : rawR) + bias);
    const outG = clampByte((absMode ? Math.abs(rawG) : rawG) + bias);
    const outB = clampByte((absMode ? Math.abs(rawB) : rawB) + bias);
    const outL = clampByte((absMode ? Math.abs(rawL) : rawL) + bias);
    return { cx, cy, cells, sum, divisor, bias, absMode, rawL, outL, outRGB: [outR, outG, outB] };
  }

  // ---------------------------------------------------------------------------
  // LAB 2: Canny Edge Detection Pipeline (5 Real Stages)
  // ---------------------------------------------------------------------------
  function gaussianSmooth5(gray, w, h) {
    const k = [
      2, 4, 5, 4, 2,
      4, 9, 12, 9, 4,
      5, 12, 15, 12, 5,
      4, 9, 12, 9, 4,
      2, 4, 5, 4, 2
    ];
    const div = 159;
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let acc = 0;
        for (let ky = -2; ky <= 2; ky++) {
          const sy = clamp(y + ky, 0, h - 1);
          for (let kx = -2; kx <= 2; kx++) {
            const sx = clamp(x + kx, 0, w - 1);
            acc += gray[sy * w + sx] * k[(ky + 2) * 5 + (kx + 2)];
          }
        }
        out[y * w + x] = acc / div;
      }
    }
    return out;
  }

  function angleToColor(angleRad, magNorm) {
    // Map gradient orientation [0, pi) onto crisp cyan/amber/emerald/rose hues
    let a = ((angleRad % Math.PI) + Math.PI) % Math.PI;
    const deg = a * 180 / Math.PI;
    let r = 0, g = 0, b = 0;
    if (deg < 45) { const t = deg / 45; r = 56 + 195 * t; g = 189; b = 248 * (1 - t) + 60 * t; }
    else if (deg < 90) { const t = (deg - 45) / 45; r = 251; g = 189 - 76 * t; b = 60 + 73 * t; }
    else if (deg < 135) { const t = (deg - 90) / 45; r = 251 - 199 * t; g = 113 + 98 * t; b = 133 + 20 * t; }
    else { const t = (deg - 135) / 45; r = 52 + 4 * t; g = 211 - 22 * t; b = 153 + 95 * t; }
    return [clampByte(r * magNorm), clampByte(g * magNorm), clampByte(b * magNorm)];
  }

  function cannyPipeline(rgba, w, h, lowThresh, highThresh) {
    const low = clamp(Number(lowThresh === undefined ? 35 : lowThresh), 1, 254);
    const high = clamp(Number(highThresh === undefined ? 95 : highThresh), low, 255);

    // Stage 1: Grayscale
    const gray = toGrayscale(rgba, w, h);

    // Stage 2: 5×5 Gaussian Smooth
    const smooth = gaussianSmooth5(gray, w, h);

    // Stage 3: Sobel Gradient Magnitude & Angle
    const mag = new Float32Array(w * h);
    const angle = new Float32Array(w * h);
    const gradRgba = new Uint8ClampedArray(w * h * 4);
    let maxMag = 1e-6;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const tl = smooth[(y - 1) * w + (x - 1)];
        const tc = smooth[(y - 1) * w + x];
        const tr = smooth[(y - 1) * w + (x + 1)];
        const ml = smooth[y * w + (x - 1)];
        const mr = smooth[y * w + (x + 1)];
        const bl = smooth[(y + 1) * w + (x - 1)];
        const bc = smooth[(y + 1) * w + x];
        const br = smooth[(y + 1) * w + (x + 1)];
        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const m = Math.hypot(gx, gy);
        mag[idx] = m;
        angle[idx] = Math.atan2(gy, gx);
        if (m > maxMag) maxMag = m;
      }
    }
    for (let i = 0; i < w * h; i++) {
      const mNorm = clamp(mag[i] / Math.max(120, maxMag * 0.72), 0, 1);
      const [r, g, b] = angleToColor(angle[i], mNorm);
      const o = i * 4;
      gradRgba[o] = r; gradRgba[o + 1] = g; gradRgba[o + 2] = b; gradRgba[o + 3] = 255;
    }

    // Stage 4: Non-Maximum Suppression (4 quantized directions)
    const nms = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const m = mag[idx];
        if (m === 0) continue;
        let deg = angle[idx] * 180 / Math.PI;
        if (deg < 0) deg += 180;
        let n1 = 0, n2 = 0;
        if (deg < 22.5 || deg >= 157.5) {
          n1 = mag[idx - 1]; n2 = mag[idx + 1];
        } else if (deg < 67.5) {
          n1 = mag[(y - 1) * w + (x + 1)]; n2 = mag[(y + 1) * w + (x - 1)];
        } else if (deg < 112.5) {
          n1 = mag[(y - 1) * w + x]; n2 = mag[(y + 1) * w + x];
        } else {
          n1 = mag[(y - 1) * w + (x - 1)]; n2 = mag[(y + 1) * w + (x + 1)];
        }
        if (m >= n1 && m >= n2) nms[idx] = m;
      }
    }

    // Normalize NMS to 0..255 scale relative to a sensible max
    const scale = maxMag > 1e-6 ? 255 / maxMag : 1;
    const nmsScaled = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) nmsScaled[i] = nms[i] * scale;

    // Stage 5: Hysteresis Double-Threshold BFS
    // state: 0 = suppressed, 1 = weak, 2 = strong/kept-edge
    const state = new Uint8Array(w * h);
    const queue = [];
    let strongCount = 0, weakTotal = 0;
    for (let i = 0; i < w * h; i++) {
      const v = nmsScaled[i];
      if (v >= high) { state[i] = 2; queue.push(i); strongCount++; }
      else if (v >= low) { state[i] = 1; weakTotal++; }
    }
    const keptWeak = new Uint8Array(w * h);
    let weakLinkedCount = 0;
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const cy = Math.floor(cur / w);
      const cx = cur - cy * w;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = cy + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = cx + dx;
          if (nx < 0 || nx >= w) continue;
          const ni = ny * w + nx;
          if (state[ni] === 1) {
            state[ni] = 2;
            keptWeak[ni] = 1;
            weakLinkedCount++;
            queue.push(ni);
          }
        }
      }
    }

    const edgesRgba = new Uint8ClampedArray(w * h * 4);
    const edgesBinary = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      if (state[i] === 2) {
        edgesBinary[i] = 1;
        if (keptWeak[i]) { // Weak edge rescued by hysteresis (amber)
          edgesRgba[o] = 251; edgesRgba[o + 1] = 191; edgesRgba[o + 2] = 36; edgesRgba[o + 3] = 255;
        } else { // Strong edge (bright cyan/white)
          edgesRgba[o] = 224; edgesRgba[o + 1] = 247; edgesRgba[o + 2] = 255; edgesRgba[o + 3] = 255;
        }
      } else if (state[i] === 1) {
        // Dropped weak edge (faint rose tint for educational visibility)
        edgesRgba[o] = 90; edgesRgba[o + 1] = 30; edgesRgba[o + 2] = 45; edgesRgba[o + 3] = 255;
      } else {
        edgesRgba[o] = 6; edgesRgba[o + 1] = 9; edgesRgba[o + 2] = 15; edgesRgba[o + 3] = 255;
      }
    }

    return {
      width: w, height: h,
      low, high, maxMag,
      grayRgba: grayToRgba(gray, w, h),
      smoothRgba: grayToRgba(smooth, w, h),
      gradRgba,
      nmsRgba: grayToRgba(nmsScaled, w, h),
      edgesRgba,
      edgesBinary,
      stats: {
        strongCount,
        weakTotal,
        weakLinkedCount,
        weakDroppedCount: weakTotal - weakLinkedCount,
        totalEdges: strongCount + weakLinkedCount
      }
    };
  }

  // ---------------------------------------------------------------------------
  // LAB 3: Histogram, Equalization & EXACT Otsu Thresholding
  // ---------------------------------------------------------------------------
  function computeHistogram(rgba, w, h) {
    const gray = new Uint32Array(256);
    const r = new Uint32Array(256);
    const g = new Uint32Array(256);
    const b = new Uint32Array(256);
    const total = w * h;
    let sum = 0, min = 255, max = 0;
    for (let i = 0; i < total; i++) {
      const o = i * 4;
      const rv = rgba[o], gv = rgba[o + 1], bv = rgba[o + 2];
      const lv = clampByte(0.299 * rv + 0.587 * gv + 0.114 * bv);
      r[rv]++; g[gv]++; b[bv]++; gray[lv]++;
      sum += lv;
      if (lv < min) min = lv;
      if (lv > max) max = lv;
    }
    const mean = total > 0 ? sum / total : 0;
    let varSum = 0;
    for (let v = 0; v < 256; v++) {
      const d = v - mean;
      varSum += gray[v] * d * d;
    }
    const std = total > 0 ? Math.sqrt(varSum / total) : 0;
    return { gray, r, g, b, total, min, max, mean, std };
  }

  function contrastStretch(rgba, w, h) {
    const hist = computeHistogram(rgba, w, h);
    const range = Math.max(1, hist.max - hist.min);
    const out = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h * 4; i += 4) {
      out[i] = clampByte(((rgba[i] - hist.min) / range) * 255);
      out[i + 1] = clampByte(((rgba[i + 1] - hist.min) / range) * 255);
      out[i + 2] = clampByte(((rgba[i + 2] - hist.min) / range) * 255);
      out[i + 3] = 255;
    }
    return { data: out, min: hist.min, max: hist.max };
  }

  function histogramEqualize(rgba, w, h) {
    const hist = computeHistogram(rgba, w, h);
    const total = Math.max(1, hist.total);
    const cdf = new Float64Array(256);
    const lut = new Uint8ClampedArray(256);
    let acc = 0;
    let cdfMin = -1;
    for (let i = 0; i < 256; i++) {
      acc += hist.gray[i];
      cdf[i] = acc / total;
      if (cdfMin < 0 && acc > 0) cdfMin = acc;
    }
    const denom = Math.max(1, total - (cdfMin > 0 ? cdfMin : 0));
    let running = 0;
    for (let i = 0; i < 256; i++) {
      running += hist.gray[i];
      lut[i] = running <= (cdfMin > 0 ? cdfMin : 0) ? 0 : clampByte(((running - cdfMin) / denom) * 255);
    }
    const out = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      const rv = rgba[o], gv = rgba[o + 1], bv = rgba[o + 2];
      const y = clampByte(0.299 * rv + 0.587 * gv + 0.114 * bv);
      const yNew = lut[y];
      const ratio = y > 0 ? yNew / y : 1;
      if (y === 0) {
        out[o] = yNew; out[o + 1] = yNew; out[o + 2] = yNew;
      } else {
        out[o] = clampByte(rv * ratio);
        out[o + 1] = clampByte(gv * ratio);
        out[o + 2] = clampByte(bv * ratio);
      }
      out[o + 3] = 255;
    }
    return { data: out, cdf, lut };
  }

  function computeOtsu(grayHist, total) {
    const N = total || grayHist.reduce((a, b) => a + b, 0);
    const variances = new Float64Array(256);
    if (N <= 0) return { threshold: 128, maxVariance: 0, variances, omega0: 0, omega1: 0, mu0: 0, mu1: 0 };

    let sumTotal = 0;
    for (let t = 0; t < 256; t++) sumTotal += t * grayHist[t];

    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    let bestT = 0;
    let bestW0 = 0, bestW1 = 0, bestM0 = 0, bestM1 = 0;

    for (let t = 0; t < 256; t++) {
      wB += grayHist[t];
      if (wB === 0) continue;
      const wF = N - wB;
      if (wF === 0) break;
      sumB += t * grayHist[t];
      const mB = sumB / wB;
      const mF = (sumTotal - sumB) / wF;
      const omega0 = wB / N;
      const omega1 = wF / N;
      const between = omega0 * omega1 * (mB - mF) * (mB - mF);
      variances[t] = between;
      if (between > maxVar) {
        maxVar = between;
        bestT = t;
        bestW0 = omega0; bestW1 = omega1; bestM0 = mB; bestM1 = mF;
      }
    }
    return {
      threshold: bestT,
      maxVariance: maxVar < 0 ? 0 : maxVar,
      variances,
      omega0: bestW0, omega1: bestW1,
      mu0: bestM0, mu1: bestM1
    };
  }

  function applyThreshold(rgba, w, h, threshold) {
    const t = Number(threshold);
    const out = new Uint8ClampedArray(w * h * 4);
    let fgCount = 0;
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      const luma = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
      const on = luma > t;
      if (on) fgCount++;
      const v = on ? 255 : 0;
      out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = 255;
    }
    return { data: out, fgCount, fgRatio: w * h > 0 ? fgCount / (w * h) : 0 };
  }

  // ---------------------------------------------------------------------------
  // LAB 4: Morphological Operations & Connected Component Labeling (Union-Find)
  // ---------------------------------------------------------------------------
  function buildDiskOffsets(radius) {
    const pts = [];
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius + 0.25) pts.push([dx, dy]);
      }
    }
    return pts;
  }

  const STRUCT_ELEMENTS = {
    cross3: {
      label: '3×3 Cross', size: 3,
      offsets: [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]
    },
    square3: {
      label: '3×3 Square', size: 3,
      offsets: [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
    },
    disk5: {
      label: '5×5 Disk', size: 5,
      offsets: buildDiskOffsets(2)
    }
  };

  function getOffsets(se) {
    if (typeof se === 'string') return (STRUCT_ELEMENTS[se] || STRUCT_ELEMENTS.square3).offsets;
    if (Array.isArray(se)) return se;
    return (se && se.offsets) ? se.offsets : STRUCT_ELEMENTS.square3.offsets;
  }

  function binaryErode(grid, w, h, se) {
    const offsets = getOffsets(se);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let keep = 1;
        for (let i = 0; i < offsets.length; i++) {
          const nx = x + offsets[i][0];
          const ny = y + offsets[i][1];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || grid[ny * w + nx] === 0) {
            keep = 0; break;
          }
        }
        out[y * w + x] = keep;
      }
    }
    return out;
  }

  function binaryDilate(grid, w, h, se) {
    const offsets = getOffsets(se);
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let hit = 0;
        for (let i = 0; i < offsets.length; i++) {
          const nx = x + offsets[i][0];
          const ny = y + offsets[i][1];
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && grid[ny * w + nx] !== 0) {
            hit = 1; break;
          }
        }
        out[y * w + x] = hit;
      }
    }
    return out;
  }

  function binaryOpen(grid, w, h, se) {
    return binaryDilate(binaryErode(grid, w, h, se), w, h, se);
  }

  function binaryClose(grid, w, h, se) {
    return binaryErode(binaryDilate(grid, w, h, se), w, h, se);
  }

  function binaryGradient(grid, w, h, se) {
    const dil = binaryDilate(grid, w, h, se);
    const ero = binaryErode(grid, w, h, se);
    const out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) out[i] = (dil[i] && !ero[i]) ? 1 : 0;
    return out;
  }

  function connectedComponents(grid, w, h, connectivity) {
    const use8 = connectivity === 8;
    const labels = new Int32Array(w * h);
    const parent = [0];
    function find(a) {
      while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
      return a;
    }
    function union(a, b) {
      const ra = find(a), rb = find(b);
      if (ra === rb) return;
      if (ra < rb) parent[rb] = ra; else parent[ra] = rb;
    }

    let nextLabel = 1;
    const neighbors = use8 ? [[-1, -1], [0, -1], [1, -1], [-1, 0]] : [[0, -1], [-1, 0]];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (!grid[idx]) continue;
        const found = [];
        for (let k = 0; k < neighbors.length; k++) {
          const nx = x + neighbors[k][0];
          const ny = y + neighbors[k][1];
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) {
            const l = labels[ny * w + nx];
            if (l > 0) found.push(l);
          }
        }
        if (found.length === 0) {
          labels[idx] = nextLabel;
          parent.push(nextLabel);
          nextLabel++;
        } else {
          let minL = found[0];
          for (let k = 1; k < found.length; k++) if (found[k] < minL) minL = found[k];
          labels[idx] = minL;
          for (let k = 0; k < found.length; k++) union(minL, found[k]);
        }
      }
    }

    const remap = new Map();
    const stats = [];
    let count = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (!labels[idx]) continue;
        const root = find(labels[idx]);
        let cid = remap.get(root);
        if (!cid) {
          count++;
          cid = count;
          remap.set(root, cid);
          stats.push({ id: cid, area: 0, minX: x, maxX: x, minY: y, maxY: y, sumX: 0, sumY: 0 });
        }
        labels[idx] = cid;
        const st = stats[cid - 1];
        st.area++;
        if (x < st.minX) st.minX = x;
        if (x > st.maxX) st.maxX = x;
        if (y < st.minY) st.minY = y;
        if (y > st.maxY) st.maxY = y;
        st.sumX += x; st.sumY += y;
      }
    }
    stats.forEach(st => {
      st.cx = st.sumX / st.area;
      st.cy = st.sumY / st.area;
      delete st.sumX; delete st.sumY;
    });
    return { labels, count, stats };
  }

  function makeMorphScene(preset, w, h) {
    const grid = new Uint8Array(w * h);
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) grid[y * w + x] = v; };
    const fillRectG = (x0, y0, rw, rh) => {
      for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) set(x, y, 1);
    };
    const fillDiskG = (cx, cy, rad) => {
      for (let y = cy - rad; y <= cy + rad; y++)
        for (let x = cx - rad; x <= cx + rad; x++)
          if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= rad * rad + 0.4) set(x, y, 1);
    };

    if (preset === 'pinholes') {
      fillRectG(4, 4, 10, 9);
      fillDiskG(22, 8, 4);
      fillRectG(9, 16, 12, 6);
      // Punch tiny holes (perfect for Closing!)
      set(7, 7, 0); set(10, 9, 0); set(22, 8, 0); set(13, 18, 0); set(17, 19, 0);
      // Crack inside bottom bar
      set(15, 16, 0); set(15, 17, 0); set(15, 18, 0); set(15, 19, 0);
      return grid;
    }

    if (preset === 'touching') {
      fillDiskG(8, 12, 4);
      fillDiskG(16, 12, 4);
      set(12, 12, 1); // thin bridge (Opening breaks it!)
      fillDiskG(25, 8, 3);
      fillRectG(20, 17, 7, 5);
      // Noise specks
      set(2, 3, 1); set(14, 3, 1); set(3, 21, 1);
      return grid;
    }

    // Default: 'noisy' — 4 distinct shapes + salt specks + 1-px holes
    fillRectG(3, 3, 8, 7);
    fillDiskG(22, 7, 4);
    fillRectG(4, 15, 9, 6);
    fillDiskG(23, 18, 4);
    // Punch pinholes
    set(6, 6, 0); set(22, 7, 0); set(8, 18, 0);
    // Scatter isolated noise specks (Opening removes them!)
    const specks = [[14, 4], [16, 11], [28, 2], [29, 12], [1, 12], [17, 19], [14, 22], [28, 22]];
    specks.forEach(([x, y]) => set(x, y, 1));
    return grid;
  }

  // ---------------------------------------------------------------------------
  // LAB 5: Geometric Transforms (Affine & Homography) & Interpolation
  // ---------------------------------------------------------------------------
  function multiply3x3(a, b) {
    const out = new Array(9).fill(0);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        out[r * 3 + c] =
          a[r * 3] * b[c] +
          a[r * 3 + 1] * b[3 + c] +
          a[r * 3 + 2] * b[6 + c];
      }
    }
    return out;
  }

  function invert3x3(m) {
    const [a, b, c, d, e, f, g, h, i] = m;
    const A = e * i - f * h;
    const B = -(d * i - f * g);
    const C = d * h - e * g;
    const D = -(b * i - c * h);
    const E = a * i - c * g;
    const F = -(a * h - b * g);
    const G = b * f - c * e;
    const H = -(a * f - c * d);
    const I = a * e - b * d;
    const det = a * A + b * B + c * C;
    if (Math.abs(det) < 1e-10) return null;
    const inv = 1 / det;
    return [A * inv, D * inv, G * inv, B * inv, E * inv, H * inv, C * inv, F * inv, I * inv];
  }

  function applyMat3(m, x, y) {
    const w = m[6] * x + m[7] * y + m[8];
    const iw = Math.abs(w) < 1e-9 ? 1 : 1 / w;
    return [(m[0] * x + m[1] * y + m[2]) * iw, (m[3] * x + m[4] * y + m[5]) * iw];
  }

  function buildTransformMatrix(params) {
    const cx = params.cx || 0;
    const cy = params.cy || 0;
    const tx = params.tx || 0;
    const ty = params.ty || 0;
    const rad = ((params.angleDeg || 0) * Math.PI) / 180;
    const sx = params.sx === undefined ? 1 : params.sx;
    const sy = params.sy === undefined ? 1 : params.sy;
    const shx = params.shx || 0;
    const shy = params.shy || 0;
    const px = params.perspX || 0;
    const py = params.perspY || 0;

    const Tback = [1, 0, -cx, 0, 1, -cy, 0, 0, 1];
    const S = [sx, 0, 0, 0, sy, 0, 0, 0, 1];
    const Sh = [1, shx, 0, shy, 1, 0, 0, 0, 1];
    const c = Math.cos(rad), s = Math.sin(rad);
    const R = [c, -s, 0, s, c, 0, 0, 0, 1];
    const P = [1, 0, 0, 0, 1, 0, px, py, 1];
    const Tfwd = [1, 0, cx + tx, 0, 1, cy + ty, 0, 0, 1];

    let M = multiply3x3(S, Tback);
    M = multiply3x3(Sh, M);
    M = multiply3x3(R, M);
    M = multiply3x3(P, M);
    M = multiply3x3(Tfwd, M);
    return { forward: M, inverse: invert3x3(M) || [1, 0, 0, 0, 1, 0, 0, 0, 1] };
  }

  function sampleNearest(rgba, w, h, sx, sy) {
    const ix = Math.round(sx);
    const iy = Math.round(sy);
    if (ix < 0 || iy < 0 || ix >= w || iy >= h) return [8, 12, 20, 255];
    const o = (iy * w + ix) * 4;
    return [rgba[o], rgba[o + 1], rgba[o + 2], 255];
  }

  function sampleBilinear(rgba, w, h, sx, sy) {
    if (sx < -0.5 || sy < -0.5 || sx > w - 0.5 || sy > h - 0.5) return [8, 12, 20, 255];
    const x0 = clamp(Math.floor(sx), 0, w - 1);
    const y0 = clamp(Math.floor(sy), 0, h - 1);
    const x1 = clamp(x0 + 1, 0, w - 1);
    const y1 = clamp(y0 + 1, 0, h - 1);
    const fx = clamp(sx - x0, 0, 1);
    const fy = clamp(sy - y0, 0, 1);
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    const o00 = (y0 * w + x0) * 4;
    const o10 = (y0 * w + x1) * 4;
    const o01 = (y1 * w + x0) * 4;
    const o11 = (y1 * w + x1) * 4;
    return [
      clampByte(rgba[o00] * w00 + rgba[o10] * w10 + rgba[o01] * w01 + rgba[o11] * w11),
      clampByte(rgba[o00 + 1] * w00 + rgba[o10 + 1] * w10 + rgba[o01 + 1] * w01 + rgba[o11 + 1] * w11),
      clampByte(rgba[o00 + 2] * w00 + rgba[o10 + 2] * w10 + rgba[o01 + 2] * w01 + rgba[o11 + 2] * w11),
      255
    ];
  }

  function warpImage(rgba, w, h, params, interpMode) {
    const { forward, inverse } = buildTransformMatrix({ ...params, cx: w * 0.5, cy: h * 0.5 });
    const out = new Uint8ClampedArray(w * h * 4);
    const useBilinear = interpMode !== 'nearest';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [sx, sy] = applyMat3(inverse, x, y);
        const px = useBilinear ? sampleBilinear(rgba, w, h, sx, sy) : sampleNearest(rgba, w, h, sx, sy);
        const o = (y * w + x) * 4;
        out[o] = px[0]; out[o + 1] = px[1]; out[o + 2] = px[2]; out[o + 3] = 255;
      }
    }
    return { data: out, width: w, height: h, forward, inverse };
  }

  // ---------------------------------------------------------------------------
  // LAB 6: Object Detection — Exact IoU & Greedy Non-Maximum Suppression (NMS)
  // ---------------------------------------------------------------------------
  function computeIoU(a, b) {
    const x1 = Math.max(a.x, b.x);
    const y1 = Math.max(a.y, b.y);
    const x2 = Math.min(a.x + a.w, b.x + b.w);
    const y2 = Math.min(a.y + a.h, b.y + b.h);
    const iw = Math.max(0, x2 - x1);
    const ih = Math.max(0, y2 - y1);
    const inter = iw * ih;
    const areaA = Math.max(0, a.w) * Math.max(0, a.h);
    const areaB = Math.max(0, b.w) * Math.max(0, b.h);
    const union = areaA + areaB - inter;
    return union > 0 ? inter / union : 0;
  }

  function runNMS(boxes, confThreshold, iouThreshold) {
    const confT = confThreshold === undefined ? 0.25 : Number(confThreshold);
    const iouT = iouThreshold === undefined ? 0.45 : Number(iouThreshold);

    const iouMatrix = boxes.map((a) => boxes.map((b) => computeIoU(a, b)));
    const status = new Array(boxes.length).fill('kept');
    const suppressedBy = new Array(boxes.length).fill(null);

    const order = boxes
      .map((box, idx) => ({ idx, score: box.score }))
      .sort((a, b) => b.score - a.score || a.idx - b.idx)
      .map(item => item.idx);

    const kept = [];
    const suppressedConf = [];
    const suppressedNMS = [];

    for (let i = 0; i < order.length; i++) {
      const idx = order[i];
      const box = boxes[idx];
      if (box.score < confT) {
        status[idx] = 'low_conf';
        suppressedConf.push(idx);
        continue;
      }
      let killer = null;
      for (let k = 0; k < kept.length; k++) {
        const kIdx = kept[k];
        if (iouMatrix[idx][kIdx] >= iouT) {
          killer = kIdx;
          break;
        }
      }
      if (killer !== null) {
        status[idx] = 'nms_suppressed';
        suppressedBy[idx] = killer;
        suppressedNMS.push(idx);
      } else {
        status[idx] = 'kept';
        kept.push(idx);
      }
    }

    const results = boxes.map((b, idx) => ({
      ...b,
      idx,
      status: status[idx],
      suppressedBy: suppressedBy[idx]
    }));
    return { kept, suppressedConf, suppressedNMS, results, iouMatrix, order };
  }

  const DETECTION_PRESETS = {
    street: {
      label: 'Street Car & Pedestrians',
      boxes: [
        { id: 'A', label: 'car', score: 0.94, x: 90, y: 120, w: 185, h: 115, color: '#38bdf8' },
        { id: 'B', label: 'car', score: 0.81, x: 112, y: 132, w: 178, h: 108, color: '#38bdf8' },
        { id: 'C', label: 'car', score: 0.56, x: 76, y: 108, w: 196, h: 128, color: '#38bdf8' },
        { id: 'D', label: 'person', score: 0.89, x: 350, y: 80, w: 86, h: 195, color: '#34d399' },
        { id: 'E', label: 'person', score: 0.67, x: 368, y: 92, w: 82, h: 186, color: '#34d399' },
        { id: 'F', label: 'person', score: 0.31, x: 472, y: 102, w: 72, h: 165, color: '#fbbf24' }
      ]
    },
    crowd: {
      label: 'Close Neighbors (Tuning Test)',
      boxes: [
        { id: 'A', label: 'dog', score: 0.92, x: 100, y: 95, w: 150, h: 165, color: '#c084fc' },
        { id: 'B', label: 'dog', score: 0.84, x: 195, y: 100, w: 150, h: 160, color: '#38bdf8' },
        { id: 'C', label: 'dog', score: 0.62, x: 118, y: 110, w: 146, h: 152, color: '#c084fc' },
        { id: 'D', label: 'cat', score: 0.78, x: 390, y: 125, w: 125, h: 135, color: '#fb7185' },
        { id: 'E', label: 'cat', score: 0.42, x: 406, y: 134, w: 120, h: 128, color: '#fb7185' }
      ]
    }
  };

  // ---------------------------------------------------------------------------
  // LAB 7: Feature Detection — Harris Corner Response
  // R = det(M) - k * trace(M)^2
  // ---------------------------------------------------------------------------
  function harrisDetector(rgba, w, h, options) {
    const opts = options || {};
    const k = opts.k === undefined ? 0.04 : Number(opts.k);
    const threshRatio = opts.threshRatio === undefined ? 0.04 : Number(opts.threshRatio);
    const suppressRadius = opts.suppressRadius === undefined ? 6 : Number(opts.suppressRadius);

    const gray = toGrayscale(rgba, w, h);
    const ixx = new Float32Array(w * h);
    const iyy = new Float32Array(w * h);
    const ixy = new Float32Array(w * h);

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const tl = gray[(y - 1) * w + (x - 1)], tc = gray[(y - 1) * w + x], tr = gray[(y - 1) * w + (x + 1)];
        const ml = gray[y * w + (x - 1)], mr = gray[y * w + (x + 1)];
        const bl = gray[(y + 1) * w + (x - 1)], bc = gray[(y + 1) * w + x], br = gray[(y + 1) * w + (x + 1)];
        const ix = (-tl + tr - 2 * ml + 2 * mr - bl + br) / 8;
        const iy = (-tl - 2 * tc - tr + bl + 2 * bc + br) / 8;
        const idx = y * w + x;
        ixx[idx] = ix * ix;
        iyy[idx] = iy * iy;
        ixy[idx] = ix * iy;
      }
    }

    // 3×3 Gaussian window smoothing (1,2,1; 2,4,2; 1,2,1)/16
    const gk = [1, 2, 1, 2, 4, 2, 1, 2, 1];
    const sxx = convolveGray(ixx, w, h, gk, { normalize: true });
    const syy = convolveGray(iyy, w, h, gk, { normalize: true });
    const sxy = convolveGray(ixy, w, h, gk, { normalize: true });

    const response = new Float32Array(w * h);
    let maxR = -Infinity, minR = Infinity;
    for (let i = 0; i < w * h; i++) {
      const a = sxx[i], b = syy[i], c = sxy[i];
      const det = a * b - c * c;
      const trace = a + b;
      const r = det - k * trace * trace;
      response[i] = r;
      if (r > maxR) maxR = r;
      if (r < minR) minR = r;
    }

    const thresh = Math.max(1e-3, maxR * threshRatio);
    let edgeCount = 0, flatCount = 0, cornerPxCount = 0;
    const candidates = [];

    // Heatmap visualization: negative (edge) = indigo/cyan, near-zero (flat) = dark, positive (corner) = amber/rose
    const heatRgba = new Uint8ClampedArray(w * h * 4);
    const posScale = maxR > 1e-6 ? 1 / Math.sqrt(maxR) : 1;
    const negScale = minR < -1e-6 ? 1 / Math.sqrt(-minR) : 1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const r = response[idx];
        const o = idx * 4;
        if (r > thresh) {
          cornerPxCount++;
          const t = clamp(Math.sqrt(r) * posScale, 0, 1);
          heatRgba[o] = clampByte(255 * Math.min(1, t * 1.4));
          heatRgba[o + 1] = clampByte(190 * (1 - t * 0.45) + 40);
          heatRgba[o + 2] = clampByte(40 * (1 - t));
          heatRgba[o + 3] = 255;
          candidates.push({ x, y, r });
        } else if (r < -thresh * 0.5) {
          edgeCount++;
          const t = clamp(Math.sqrt(-r) * negScale, 0, 1);
          heatRgba[o] = clampByte(30 * t);
          heatRgba[o + 1] = clampByte(120 + 95 * t);
          heatRgba[o + 2] = clampByte(180 + 75 * t);
          heatRgba[o + 3] = 255;
        } else {
          flatCount++;
          const g = clampByte(gray[idx] * 0.22);
          heatRgba[o] = g; heatRgba[o + 1] = g + 3; heatRgba[o + 2] = g + 8; heatRgba[o + 3] = 255;
        }
      }
    }

    // Spatial non-maximum suppression for clean corner markers
    candidates.sort((a, b) => b.r - a.r);
    const corners = [];
    const r2 = suppressRadius * suppressRadius;
    for (let i = 0; i < candidates.length && corners.length < 180; i++) {
      const c = candidates[i];
      if (c.x < 2 || c.y < 2 || c.x >= w - 2 || c.y >= h - 2) continue;
      let tooClose = false;
      for (let j = 0; j < corners.length; j++) {
        const dx = c.x - corners[j].x;
        const dy = c.y - corners[j].y;
        if (dx * dx + dy * dy < r2) { tooClose = true; break; }
      }
      if (!tooClose) corners.push(c);
    }

    return {
      width: w, height: h,
      k, thresh, maxR, minR,
      response, heatRgba, corners,
      stats: { cornerCount: corners.length, cornerPxCount, edgeCount, flatCount }
    };
  }

  // ---------------------------------------------------------------------------
  // LAB 8: CNN Receptive Field, Pooling & ViT Patch Math
  // ---------------------------------------------------------------------------
  function applyPooling2D(grid, size, poolSize, stride, mode) {
    const p = Math.max(1, poolSize | 0);
    const s = Math.max(1, stride | 0);
    const outSize = Math.floor((size - p) / s) + 1;
    const out = [];
    for (let oy = 0; oy < outSize; oy++) {
      const row = [];
      for (let ox = 0; ox < outSize; ox++) {
        let acc = mode === 'avg' ? 0 : -Infinity;
        let maxPos = [oy * s, ox * s];
        for (let ky = 0; ky < p; ky++) {
          for (let kx = 0; kx < p; kx++) {
            const ry = oy * s + ky;
            const rx = ox * s + kx;
            const val = grid[ry][rx];
            if (mode === 'avg') acc += val;
            else if (val > acc) { acc = val; maxPos = [ry, rx]; }
          }
        }
        row.push({ value: mode === 'avg' ? +(acc / (p * p)).toFixed(2) : acc, srcY: oy * s, srcX: ox * s, maxPos });
      }
      out.push(row);
    }
    return { outSize, data: out };
  }

  function computeCNNStack(inputSize, layers) {
    let n = inputSize;
    let rf = 1;
    let jump = 1;
    let inCh = 3;
    let totalParams = 0;
    const trace = [{
      name: 'Input Image', type: 'input', k: '-', s: '-', p: '-',
      outSize: n, channels: inCh, rf, jump, params: 0
    }];
    layers.forEach((layer) => {
      const k = layer.k || 3;
      const s = layer.s || 1;
      const p = layer.p || 0;
      const outCh = layer.type === 'pool' ? inCh : (layer.channels || inCh);
      const outSize = Math.max(1, Math.floor((n + 2 * p - k) / s) + 1);
      rf = rf + (k - 1) * jump;
      jump = jump * s;
      const params = layer.type === 'pool' ? 0 : (k * k * inCh * outCh + outCh);
      totalParams += params;
      trace.push({
        name: layer.name, type: layer.type, k, s, p,
        outSize, channels: outCh, rf, jump, params
      });
      n = outSize;
      inCh = outCh;
    });
    return { trace, finalSize: n, finalRF: rf, totalParams };
  }

  function computeViTMetrics(opts) {
    const o = opts || {};
    const imageSize = Number(o.imageSize || 224);
    const patchSize = Number(o.patchSize || 16);
    const channels = Number(o.channels || 3);
    const embedDim = Number(o.embedDim || 768);
    const numHeads = Number(o.numHeads || 12);
    const depth = Number(o.depth || 12);

    const gridSide = Math.floor(imageSize / patchSize);
    const numPatches = gridSide * gridSide;
    const patchDim = patchSize * patchSize * channels;
    const tokensWithCls = numPatches + 1;
    const attnPairs = tokensWithCls * tokensWithCls;
    const attnMatrixAllLayers = attnPairs * numHeads * depth;
    const projParams = patchDim * embedDim + embedDim;
    const blockAttnParams = 4 * embedDim * embedDim;
    const blockMlpParams = 8 * embedDim * embedDim; // 4x expansion
    const totalParams = projParams + tokensWithCls * embedDim + depth * (blockAttnParams + blockMlpParams);

    return {
      imageSize, patchSize, channels, embedDim, numHeads, depth,
      gridSide, numPatches, patchDim, tokensWithCls,
      attnPairs, attnMatrixAllLayers,
      projParams, totalParams
    };
  }

  global.CVEngines = {
    clamp, clampByte,
    toGrayscale, grayToRgba,
    SCENE_LIST, generateScene,
    KERNELS, sampleCoord, kernelDivisor, convolveRGBA, convolveGray, inspectNeighborhood,
    cannyPipeline,
    computeHistogram, contrastStretch, histogramEqualize, computeOtsu, applyThreshold,
    STRUCT_ELEMENTS, binaryErode, binaryDilate, binaryOpen, binaryClose, binaryGradient, connectedComponents, makeMorphScene,
    multiply3x3, invert3x3, applyMat3, buildTransformMatrix, sampleNearest, sampleBilinear, warpImage,
    computeIoU, runNMS, DETECTION_PRESETS,
    harrisDetector,
    applyPooling2D, computeCNNStack, computeViTMetrics
  };
})(typeof window !== 'undefined' ? window : globalThis);
