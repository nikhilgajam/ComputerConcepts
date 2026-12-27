/* ============================================================================
   Computer Vision & Image Processing Studio — Interactive UI Controller
   100% offline, zero external dependencies, reuses window.CVEngines.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.CVEngines;
  const REF = window.CV_REFERENCE || [];
  const TUT = window.CV_TUTORIAL || [];

  const W = 240;
  const H = 180;
  const MORPH_W = 32;
  const MORPH_H = 24;
  const VIEWS = ['convolution', 'canny', 'histogram', 'morphology', 'transforms', 'detection', 'harris', 'cnnvsvit'];
  const VIEW_LABELS = {
    convolution: 'Convolution Kernel & Spatial Filter',
    canny: 'Canny Edge Detection Pipeline',
    histogram: 'Histogram, Equalization & Otsu',
    morphology: 'Morphology & Connected Components',
    transforms: 'Geometric Transforms & Interpolation',
    detection: 'Object Detection: IoU & NMS',
    harris: 'Feature Detection: Harris Corners',
    cnnvsvit: 'CNN Pooling vs ViT Patch Splitting'
  };

  const PROG_KEY = 'cv_studio_tut_done_v1';
  const CCL_COLORS = [
    '#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#c084fc',
    '#fb923c', '#818cf8', '#2dd4bf', '#f472b6', '#a3e635'
  ];

  // Shared App State
  const state = {
    view: 'convolution',
    sceneName: 'shapes',
    uploadedImage: null, // { width, height, data, name }
    source: null,        // active { width, height, data }
    // Lab 1: Convolution
    convPreset: 'sharpen',
    convKernel: [...E.KERNELS.sharpen.matrix],
    convNormalize: true,
    convAbsMode: false,
    convBias: 0,
    convBorder: 'clamp',
    convInspect: { x: 105, y: 54, locked: false },
    convLastOut: null,
    // Lab 2: Canny
    cannyLow: 35,
    cannyHigh: 95,
    cannyStage: 'edges',
    cannyCache: null,
    // Lab 3: Histogram & Otsu
    histMode: 'equalize',
    histThresh: 128,
    histShowRGB: true,
    histOtsuT: 128,
    // Lab 4: Morphology
    morphGrid: E.makeMorphScene('noisy', MORPH_W, MORPH_H),
    morphOp: 'open',
    morphSE: 'square3',
    morphConn: 8,
    morphShowBoxes: true,
    morphLastOut: null,
    morphPainting: false,
    morphPaintVal: 1,
    // Lab 5: Transforms
    tfParams: { angleDeg: 18, sx: 1, sy: 1, shx: 0, shy: 0, tx: 0, ty: 0, perspX: 0, perspY: 0 },
    tfLoupe: { x: 120, y: 90 },
    tfNearestData: null,
    tfBilinearData: null,
    // Lab 6: Detection
    detBoxes: cloneBoxes(E.DETECTION_PRESETS.street.boxes),
    detConf: 0.25,
    detIou: 0.45,
    detNextId: 0,
    detDrag: null,
    // Lab 7: Harris
    harrisK: 0.04,
    harrisThresh: 0.04,
    harrisRad: 6,
    harrisShowMarkers: true,
    // Lab 8: CNN & ViT
    poolMode: 'max',
    poolSize: 2,
    poolStride: 2,
    poolGrid: makePoolGrid(1),
    poolSeed: 1,
    poolActive: [0, 0],
    cnnArch: 'vgg',
    vitImgSize: 224,
    vitPatchSize: 16,
    vitEmbed: 768,
    // Tutorial & Palette
    tutIdx: 0,
    tutDone: loadDone(),
    palActive: 0,
    palItems: []
  };

  function cloneBoxes(boxes) {
    return boxes.map(b => ({ ...b }));
  }

  function $(id) { return document.getElementById(id); }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadDone() {
    try {
      const raw = localStorage.getItem(PROG_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) { return new Set(); }
  }

  function saveDone() {
    try {
      localStorage.setItem(PROG_KEY, JSON.stringify([...state.tutDone]));
    } catch (_) { /* ignore file:// storage restrictions */ }
  }

  function toast(msg, kind) {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2600);
  }

  function putRGBA(canvas, data, w, h) {
    if (!canvas) return;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    img.data.set(data);
    ctx.putImageData(img, 0, 0);
  }

  function canvasCoord(canvas, ev) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((ev.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width);
    const y = Math.floor(((ev.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height);
    return { x: E.clamp(x, 0, canvas.width - 1), y: E.clamp(y, 0, canvas.height - 1) };
  }

  function ensureSource() {
    if (state.uploadedImage) {
      state.source = state.uploadedImage;
    } else {
      state.source = E.generateScene(state.sceneName, W, H);
    }
    return state.source;
  }

  function setScene(name) {
    state.uploadedImage = null;
    state.sceneName = name;
    $('globalScene').value = name;
    $('uploadBadge').classList.add('hidden');
    state.cannyCache = null;
    ensureSource();
    renderActiveView();
  }

  function handleUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const off = document.createElement('canvas');
        off.width = W;
        off.height = H;
        const ctx = off.getContext('2d');
        ctx.fillStyle = '#070a0f';
        ctx.fillRect(0, 0, W, H);
        const scale = Math.min(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        const data = ctx.getImageData(0, 0, W, H).data;
        state.uploadedImage = { width: W, height: H, data: new Uint8ClampedArray(data), name: file.name };
        state.source = state.uploadedImage;
        state.cannyCache = null;
        const badge = $('uploadBadge');
        badge.textContent = 'Local: ' + (file.name.length > 18 ? file.name.slice(0, 15) + '…' : file.name);
        badge.classList.remove('hidden');
        toast('Loaded local image offline (' + W + '×' + H + ')', 'ok');
        renderActiveView();
      };
      img.onerror = function () { toast('Could not decode image file.', 'err'); };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function switchView(view) {
    if (!VIEWS.includes(view)) return;
    state.view = view;
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.view').forEach(sec => {
      sec.classList.toggle('active', sec.id === 'view-' + view);
    });
    renderActiveView();
  }

  function renderActiveView() {
    ensureSource();
    switch (state.view) {
      case 'convolution': renderConvolution(); break;
      case 'canny': renderCanny(); break;
      case 'histogram': renderHistogram(); break;
      case 'morphology': renderMorphology(); break;
      case 'transforms': renderTransforms(); break;
      case 'detection': renderDetection(); break;
      case 'harris': renderHarris(); break;
      case 'cnnvsvit': renderCnnVsVit(); break;
    }
  }

  // ---------------------------------------------------------------------------
  // LAB 1: Convolution Kernel & Spatial Filter
  // ---------------------------------------------------------------------------
  function initConvolution() {
    const presetSel = $('convPreset');
    Object.keys(E.KERNELS).forEach(key => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = E.KERNELS[key].label;
      presetSel.appendChild(opt);
    });
    presetSel.value = state.convPreset;

    const grid = $('convMatrixInputs');
    for (let i = 0; i < 9; i++) {
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.step = 'any';
      inp.value = String(state.convKernel[i]);
      inp.dataset.idx = String(i);
      inp.setAttribute('aria-label', 'Kernel weight ' + i);
      inp.addEventListener('input', () => {
        const val = parseFloat(inp.value);
        state.convKernel[i] = Number.isFinite(val) ? val : 0;
        renderConvolution();
      });
      grid.appendChild(inp);
    }

    presetSel.addEventListener('change', () => applyConvPreset(presetSel.value));
    $('convNormalize').addEventListener('change', (e) => { state.convNormalize = e.target.checked; renderConvolution(); });
    $('convAbsMode').addEventListener('change', (e) => { state.convAbsMode = e.target.checked; renderConvolution(); });
    $('convBias').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      state.convBias = Number.isFinite(v) ? v : 0;
      renderConvolution();
    });
    $('convBorder').addEventListener('change', (e) => { state.convBorder = e.target.value; renderConvolution(); });
    $('convResetBtn').addEventListener('click', () => applyConvPreset('identity'));

    const onMove = (ev) => {
      if (state.convInspect.locked) return;
      const pt = canvasCoord(ev.currentTarget, ev);
      state.convInspect.x = pt.x;
      state.convInspect.y = pt.y;
      renderConvInspect();
      drawConvCrosshairs();
    };
    const onClick = (ev) => {
      const pt = canvasCoord(ev.currentTarget, ev);
      state.convInspect.x = pt.x;
      state.convInspect.y = pt.y;
      state.convInspect.locked = !state.convInspect.locked;
      $('convLockTag').textContent = state.convInspect.locked ? 'Locked (click to unlock)' : 'Hover';
      renderConvInspect();
      drawConvCrosshairs();
    };
    [$('convInCanvas'), $('convOutCanvas')].forEach(c => {
      c.addEventListener('mousemove', onMove);
      c.addEventListener('click', onClick);
    });
  }

  function applyConvPreset(key) {
    const p = E.KERNELS[key] || E.KERNELS.identity;
    state.convPreset = key;
    state.convKernel = [...p.matrix];
    state.convNormalize = Boolean(p.normalize);
    state.convAbsMode = Boolean(p.absMode);
    state.convBias = Number(p.bias || 0);
    $('convPreset').value = key;
    $('convNormalize').checked = state.convNormalize;
    $('convAbsMode').checked = state.convAbsMode;
    $('convBias').value = String(state.convBias);
    document.querySelectorAll('#convMatrixInputs input').forEach((inp, i) => {
      inp.value = String(state.convKernel[i]);
    });
    renderConvolution();
  }

  function drawConvCrosshairs() {
    const src = state.source;
    if (!src || !state.convLastOut) return;
    putRGBA($('convInCanvas'), src.data, src.width, src.height);
    putRGBA($('convOutCanvas'), state.convLastOut.data, src.width, src.height);
    const { x, y } = state.convInspect;
    [$('convInCanvas'), $('convOutCanvas')].forEach(c => {
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.strokeStyle = state.convInspect.locked ? '#fbbf24' : '#38bdf8';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 1.5, y - 1.5, 3, 3);
      ctx.restore();
    });
  }

  function renderConvInspect() {
    const src = state.source;
    if (!src) return;
    const { x, y } = state.convInspect;
    const info = E.inspectNeighborhood(src.data, src.width, src.height, x, y, state.convKernel, {
      normalize: state.convNormalize,
      bias: state.convBias,
      absMode: state.convAbsMode,
      borderMode: state.convBorder
    });
    const io = (y * src.width + x) * 4;
    $('convCoordTag').textContent = `Inspecting (${x}, ${y}) — ${state.convInspect.locked ? 'Locked' : 'Hover'}`;
    $('convInPx').textContent = `RGB(${src.data[io]}, ${src.data[io + 1]}, ${src.data[io + 2]})`;
    $('convOutPx').textContent = `RGB(${info.outRGB[0]}, ${info.outRGB[1]}, ${info.outRGB[2]})`;

    const patch = $('convPatchGrid');
    patch.innerHTML = info.cells.map(c => {
      if (c.oob) {
        return `<div class="patch-cell oob"><div class="pv">0</div><div class="pw">&times;${c.weight}</div><div>pad</div></div>`;
      }
      const bg = `rgb(${c.r},${c.g},${c.b})`;
      const fg = c.luma > 135 ? '#070a0f' : '#f8fafc';
      const wtBg = c.kx === 0 && c.ky === 0 ? 'outline:2px solid #38bdf8;' : '';
      return `<div class="patch-cell" style="background:${bg};color:${fg};${wtBg}">
        <div class="pv">${Math.round(c.luma)}</div>
        <div class="pw" style="color:${c.luma > 135 ? '#92400e' : '#fde68a'};">&times;${c.weight}</div>
        <div>=${c.prodLuma.toFixed(0)}</div>
      </div>`;
    }).join('');

    const rawSum = info.cells.reduce((a, c) => a + c.prodLuma, 0);
    const terms = info.cells
      .filter(c => c.weight !== 0)
      .map(c => `${Math.round(c.luma)}·${c.weight < 0 ? '(' + c.weight + ')' : c.weight}`)
      .join(' + ');
    const absTxt = info.absMode ? ` |${info.rawL.toFixed(1)}|` : ` ${info.rawL.toFixed(1)}`;
    $('convFormulaBox').textContent =
      `Luma Σ = ${terms || '0'} = ${rawSum.toFixed(1)}\n` +
      `÷ D(${info.divisor}) →${absTxt} + bias(${info.bias}) → clamp = ${info.outL}`;
  }

  function renderConvolution() {
    const src = ensureSource();
    const res = E.convolveRGBA(src.data, src.width, src.height, state.convKernel, {
      normalize: state.convNormalize,
      bias: state.convBias,
      absMode: state.convAbsMode,
      borderMode: state.convBorder
    });
    state.convLastOut = res;
    $('convKernelTag').textContent = `Sum: ${+res.sum.toFixed(2)} • ÷${+res.divisor.toFixed(2)}`;
    const presetInfo = E.KERNELS[state.convPreset];
    $('convDescBox').innerHTML = `<strong>${esc(presetInfo ? presetInfo.label : 'Custom Kernel')}:</strong> ${esc(presetInfo ? presetInfo.desc : 'Editable 3×3 matrix.')} Border mode: <code>${esc(state.convBorder)}</code>${state.convAbsMode ? ', taking <code>|response|</code>.' : '.'}`;
    drawConvCrosshairs();
    renderConvInspect();
  }

  // ---------------------------------------------------------------------------
  // LAB 2: Canny Edge Detection Pipeline
  // ---------------------------------------------------------------------------
  function initCanny() {
    const update = () => {
      let lo = Number($('cannyLow').value);
      let hi = Number($('cannyHigh').value);
      if (lo > hi) {
        hi = Math.min(250, lo + 5);
        $('cannyHigh').value = String(hi);
      }
      state.cannyLow = lo;
      state.cannyHigh = hi;
      $('cannyLowVal').textContent = String(lo);
      $('cannyHighVal').textContent = String(hi);
      renderCanny();
    };
    $('cannyLow').addEventListener('input', update);
    $('cannyHigh').addEventListener('input', update);

    $('cannyPresetCrisp').addEventListener('click', () => setCannyThresholds(35, 95));
    $('cannyPresetStrict').addEventListener('click', () => setCannyThresholds(75, 160));
    $('cannyPresetLoose').addEventListener('click', () => setCannyThresholds(15, 50));

    document.querySelectorAll('#view-canny .stage-card').forEach(card => {
      card.addEventListener('click', () => {
        state.cannyStage = card.dataset.stage;
        document.querySelectorAll('#view-canny .stage-card').forEach(c => c.classList.toggle('active', c === card));
        renderCannyZoom();
      });
    });
  }

  function setCannyThresholds(lo, hi) {
    state.cannyLow = lo;
    state.cannyHigh = hi;
    $('cannyLow').value = String(lo);
    $('cannyHigh').value = String(hi);
    $('cannyLowVal').textContent = String(lo);
    $('cannyHighVal').textContent = String(hi);
    renderCanny();
  }

  function renderCannyZoom() {
    const c = state.cannyCache;
    if (!c) return;
    const map = {
      gray: { data: c.grayRgba, title: 'STAGE 1: GRAYSCALE (LUMA)', meta: 'Y = 0.299R + 0.587G + 0.114B', desc: '<strong>Grayscale Conversion:</strong> Collapses 3 RGB channels into perceptual luminance so gradients measure brightness transitions cleanly.' },
      smooth: { data: c.smoothRgba, title: 'STAGE 2: 5×5 GAUSSIAN SMOOTH', meta: 'Kernel sum = 159', desc: '<strong>Gaussian Smoothing:</strong> Suppresses single-pixel sensor noise before taking derivatives, preventing false edge speckles.' },
      grad: { data: c.gradRgba, title: 'STAGE 3: SOBEL MAGNITUDE & ANGLE', meta: 'max |∇I| = ' + c.maxMag.toFixed(1), desc: '<strong>Gradient Magnitude &amp; Orientation:</strong> Brightness encodes edge strength √(Gx² + Gy²); hue encodes perpendicular direction θ = atan2(Gy, Gx).' },
      nms: { data: c.nmsRgba, title: 'STAGE 4: NON-MAXIMUM SUPPRESSION', meta: '4 quantized axes', desc: '<strong>Edge Thinning (NMS):</strong> Keeps each pixel only if its magnitude beats both neighbors along θ, shrinking thick ridges into crisp 1-pixel contours.' },
      edges: { data: c.edgesRgba, title: 'STAGE 5: HYSTERESIS EDGES', meta: `T_low=${c.low}, T_high=${c.high}`, desc: `<strong>Hysteresis BFS:</strong> <strong>${c.stats.strongCount}</strong> strong pixels (cyan) always survive and rescued <strong>${c.stats.weakLinkedCount}</strong> connected weak pixels (amber), dropping <strong>${c.stats.weakDroppedCount}</strong> isolated weak pixels (rose).` }
    };
    const info = map[state.cannyStage] || map.edges;
    putRGBA($('cannyZoomOut'), info.data, c.width, c.height);
    $('cannyZoomTitle').textContent = info.title;
    $('cannyZoomMeta').textContent = info.meta;
    $('cannyExplain').innerHTML = info.desc;
  }

  function renderCanny() {
    const src = ensureSource();
    const res = E.cannyPipeline(src.data, src.width, src.height, state.cannyLow, state.cannyHigh);
    state.cannyCache = res;
    putRGBA($('cannyGray'), res.grayRgba, res.width, res.height);
    putRGBA($('cannySmooth'), res.smoothRgba, res.width, res.height);
    putRGBA($('cannyGrad'), res.gradRgba, res.width, res.height);
    putRGBA($('cannyNms'), res.nmsRgba, res.width, res.height);
    putRGBA($('cannyEdges'), res.edgesRgba, res.width, res.height);

    const pct = ((res.stats.totalEdges / (res.width * res.height)) * 100).toFixed(2);
    $('cannyKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Strong Edges</span><span class="kpi-value accent">${res.stats.strongCount}</span><span class="kpi-sub">|∇I| &ge; ${res.high}</span></div>
      <div class="kpi-card"><span class="kpi-label">Rescued Weak</span><span class="kpi-value warn">${res.stats.weakLinkedCount}</span><span class="kpi-sub">8-connected via BFS</span></div>
      <div class="kpi-card"><span class="kpi-label">Dropped Weak</span><span class="kpi-value err">${res.stats.weakDroppedCount}</span><span class="kpi-sub">Disconnected noise</span></div>
      <div class="kpi-card"><span class="kpi-label">Final Edge Density</span><span class="kpi-value ok">${pct}%</span><span class="kpi-sub">${res.stats.totalEdges} total px</span></div>
    `;
    renderCannyZoom();
  }

  // ---------------------------------------------------------------------------
  // LAB 3: Histogram, Equalization & Exact Otsu
  // ---------------------------------------------------------------------------
  function initHistogram() {
    document.querySelectorAll('#histModeGroup button').forEach(btn => {
      btn.addEventListener('click', () => {
        state.histMode = btn.dataset.mode;
        document.querySelectorAll('#histModeGroup button').forEach(b => b.classList.toggle('active', b === btn));
        renderHistogram();
      });
    });
    $('histShowRGB').addEventListener('change', (e) => { state.histShowRGB = e.target.checked; renderHistogram(); });
    $('histThresh').addEventListener('input', (e) => {
      state.histThresh = Number(e.target.value);
      $('histThreshVal').textContent = String(state.histThresh);
      if (state.histMode !== 'threshold') {
        state.histMode = 'threshold';
        document.querySelectorAll('#histModeGroup button').forEach(b => b.classList.toggle('active', b.dataset.mode === 'threshold'));
      }
      renderHistogram();
    });
    $('histSnapOtsu').addEventListener('click', () => {
      state.histThresh = state.histOtsuT;
      $('histThresh').value = String(state.histOtsuT);
      $('histThreshVal').textContent = String(state.histOtsuT);
      state.histMode = 'threshold';
      document.querySelectorAll('#histModeGroup button').forEach(b => b.classList.toggle('active', b.dataset.mode === 'threshold'));
      renderHistogram();
      toast('Snapped threshold to exact Otsu T* = ' + state.histOtsuT, 'ok');
    });
    $('histLoadBimodal').addEventListener('click', () => setScene('bimodal'));
    $('histLoadHaze').addEventListener('click', () => setScene('lowcontrast'));
  }

  function renderHistogram() {
    const src = ensureSource();
    const hist = E.computeHistogram(src.data, src.width, src.height);
    const otsu = E.computeOtsu(hist.gray, hist.total);
    state.histOtsuT = otsu.threshold;
    const eq = E.histogramEqualize(src.data, src.width, src.height);

    putRGBA($('histInCanvas'), src.data, src.width, src.height);
    $('histSrcRange').textContent = `[${hist.min}, ${hist.max}] • μ=${hist.mean.toFixed(1)}`;

    let outData = src.data;
    let outLabel = 'ORIGINAL';
    let outMeta = `σ=${hist.std.toFixed(1)}`;
    if (state.histMode === 'stretch') {
      const s = E.contrastStretch(src.data, src.width, src.height);
      outData = s.data; outLabel = 'CONTRAST STRETCHED'; outMeta = `${s.min}..${s.max} → 0..255`;
    } else if (state.histMode === 'equalize') {
      outData = eq.data; outLabel = 'EQUALIZED (CDF)'; outMeta = 'Global contrast flattened';
    } else if (state.histMode === 'threshold') {
      const th = E.applyThreshold(src.data, src.width, src.height, state.histThresh);
      outData = th.data; outLabel = `BINARY (T=${state.histThresh})`; outMeta = `FG ${(th.fgRatio * 100).toFixed(1)}%`;
    }
    putRGBA($('histOutCanvas'), outData, src.width, src.height);
    $('histModeTag').textContent = state.histMode.toUpperCase();
    $('histOutLabel').textContent = outLabel;
    $('histOutMeta').textContent = outMeta;

    const outHist = E.computeHistogram(outData, src.width, src.height);
    $('histKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Otsu Optimal T*</span><span class="kpi-value warn">${otsu.threshold}</span><span class="kpi-sub">σ²_b = ${otsu.maxVariance.toFixed(1)}</span></div>
      <div class="kpi-card"><span class="kpi-label">Class Means (μ₀ / μ₁)</span><span class="kpi-value accent">${otsu.mu0.toFixed(0)} / ${otsu.mu1.toFixed(0)}</span><span class="kpi-sub">ω₀=${(otsu.omega0 * 100).toFixed(0)}% / ω₁=${(otsu.omega1 * 100).toFixed(0)}%</span></div>
      <div class="kpi-card"><span class="kpi-label">Source Mean / Std</span><span class="kpi-value">${hist.mean.toFixed(1)} / ${hist.std.toFixed(1)}</span><span class="kpi-sub">Range [${hist.min}, ${hist.max}]</span></div>
      <div class="kpi-card"><span class="kpi-label">Output Std Dev</span><span class="kpi-value ok">${outHist.std.toFixed(1)}</span><span class="kpi-sub">Range [${outHist.min}, ${outHist.max}]</span></div>
    `;

    // Render Histogram + CDF SVG
    const svg = $('histSvg');
    const pw = 492, ph = 186, ox = 16, oy = 14;
    let maxBin = 1;
    for (let i = 0; i < 256; i++) {
      if (outHist.gray[i] > maxBin) maxBin = outHist.gray[i];
      if (state.histShowRGB && state.histMode !== 'threshold') {
        if (outHist.r[i] > maxBin) maxBin = outHist.r[i];
        if (outHist.g[i] > maxBin) maxBin = outHist.g[i];
        if (outHist.b[i] > maxBin) maxBin = outHist.b[i];
      }
    }
    const xOf = (v) => ox + (v / 255) * pw;
    const yOf = (c) => oy + ph - (c / maxBin) * ph;

    let bars = '';
    for (let i = 0; i < 256; i++) {
      const h = (outHist.gray[i] / maxBin) * ph;
      bars += `<rect x="${xOf(i).toFixed(1)}" y="${(oy + ph - h).toFixed(1)}" width="${(pw / 256 + 0.5).toFixed(2)}" height="${h.toFixed(1)}" fill="rgba(148,163,184,0.48)"/>`;
    }
    let rgbPaths = '';
    if (state.histShowRGB && state.histMode !== 'threshold') {
      const mkLine = (arr, color) => {
        let d = '';
        for (let i = 0; i < 256; i += 2) {
          d += (i === 0 ? 'M' : 'L') + xOf(i).toFixed(1) + ',' + yOf(arr[i]).toFixed(1);
        }
        return `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.3" opacity="0.85"/>`;
      };
      rgbPaths = mkLine(outHist.r, '#fb7185') + mkLine(outHist.g, '#34d399') + mkLine(outHist.b, '#38bdf8');
    }
    let cdfPath = '';
    for (let i = 0; i < 256; i += 2) {
      const y = oy + ph - eq.cdf[i] * ph;
      cdfPath += (i === 0 ? 'M' : 'L') + xOf(i).toFixed(1) + ',' + y.toFixed(1);
    }
    const tx = xOf(otsu.threshold).toFixed(1);
    const mx = xOf(state.histThresh).toFixed(1);
    svg.innerHTML = `
      <line x1="${ox}" y1="${oy + ph}" x2="${ox + pw}" y2="${oy + ph}" stroke="#2d3d57"/>
      <line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy + ph}" stroke="#2d3d57"/>
      ${bars}${rgbPaths}
      <path d="${cdfPath}" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-dasharray="4,2" opacity="0.9"/>
      <line x1="${tx}" y1="${oy}" x2="${tx}" y2="${oy + ph}" stroke="#fbbf24" stroke-width="2" stroke-dasharray="5,3"/>
      <text x="${tx}" y="${oy + 10}" fill="#fbbf24" font-size="10" font-family="monospace" text-anchor="${otsu.threshold > 210 ? 'end' : 'start'}" dx="${otsu.threshold > 210 ? -3 : 3}">T*=${otsu.threshold}</text>
      ${state.histMode === 'threshold' ? `<line x1="${mx}" y1="${oy}" x2="${mx}" y2="${oy + ph}" stroke="#34d399" stroke-width="1.8"/>` : ''}
      <text x="${ox}" y="213" fill="#94a3b8" font-size="10" font-family="monospace">0</text>
      <text x="${ox + pw / 2}" y="213" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">128</text>
      <text x="${ox + pw}" y="213" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="end">255</text>
    `;

    // Render Otsu Variance Curve SVG
    $('otsuSummaryTag').textContent = `Peak T* = ${otsu.threshold} (max σ²_b = ${otsu.maxVariance.toFixed(1)})`;
    const osvg = $('otsuSvg');
    const opw = 860, oph = 136, oox = 40, ooy = 18;
    const maxV = Math.max(1e-6, otsu.maxVariance);
    let area = `M${oox},${ooy + oph}`;
    let line = '';
    for (let t = 0; t < 256; t++) {
      const x = oox + (t / 255) * opw;
      const y = ooy + oph - (otsu.variances[t] / maxV) * oph;
      area += `L${x.toFixed(1)},${y.toFixed(1)}`;
      line += (t === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
    }
    area += `L${oox + opw},${ooy + oph}Z`;
    const pkX = (oox + (otsu.threshold / 255) * opw).toFixed(1);
    const manX = (oox + (state.histThresh / 255) * opw).toFixed(1);
    osvg.innerHTML = `
      <line x1="${oox}" y1="${ooy + oph}" x2="${oox + opw}" y2="${ooy + oph}" stroke="#2d3d57"/>
      <line x1="${oox}" y1="${ooy}" x2="${oox}" y2="${ooy + oph}" stroke="#2d3d57"/>
      <path d="${area}" fill="rgba(251,191,36,0.16)"/>
      <path d="${line}" fill="none" stroke="#fbbf24" stroke-width="2"/>
      <line x1="${pkX}" y1="${ooy}" x2="${pkX}" y2="${ooy + oph}" stroke="#fbbf24" stroke-dasharray="4,3" stroke-width="1.6"/>
      <circle cx="${pkX}" cy="${ooy}" r="4.5" fill="#fbbf24" stroke="#070a0f" stroke-width="1.5"/>
      <text x="${pkX}" y="${ooy + 12}" fill="#fde68a" font-size="11" font-family="monospace" dx="${otsu.threshold > 215 ? -6 : 6}" text-anchor="${otsu.threshold > 215 ? 'end' : 'start'}">Otsu T* = ${otsu.threshold}</text>
      <line x1="${manX}" y1="${ooy}" x2="${manX}" y2="${ooy + oph}" stroke="#34d399" stroke-width="1.6" opacity="0.85"/>
      <text x="${oox - 6}" y="${ooy + 6}" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="end">${Math.round(maxV)}</text>
      <text x="${oox - 6}" y="${ooy + oph}" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="end">0</text>
      <text x="${oox}" y="176" fill="#94a3b8" font-size="10" font-family="monospace">0</text>
      <text x="${oox + opw / 2}" y="176" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">Threshold t (0..255)</text>
      <text x="${oox + opw}" y="176" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="end">255</text>
    `;
  }

  // ---------------------------------------------------------------------------
  // LAB 4: Morphology & Connected Components
  // ---------------------------------------------------------------------------
  function initMorphology() {
    document.querySelectorAll('#morphOpGroup button').forEach(btn => {
      btn.addEventListener('click', () => {
        state.morphOp = btn.dataset.op;
        document.querySelectorAll('#morphOpGroup button').forEach(b => b.classList.toggle('active', b === btn));
        renderMorphology();
      });
    });
    $('morphSE').addEventListener('change', (e) => { state.morphSE = e.target.value; renderMorphology(); });
    $('morphConn').addEventListener('change', (e) => { state.morphConn = Number(e.target.value); renderMorphology(); });
    $('morphShowBoxes').addEventListener('change', (e) => { state.morphShowBoxes = e.target.checked; renderMorphology(); });
    $('morphClear').addEventListener('click', () => {
      state.morphGrid = new Uint8Array(MORPH_W * MORPH_H);
      renderMorphology();
    });
    $('morphApplyToIn').addEventListener('click', () => {
      if (state.morphLastOut) {
        state.morphGrid = new Uint8Array(state.morphLastOut);
        renderMorphology();
        toast('Committed output mask back to input', 'ok');
      }
    });
    document.querySelectorAll('[data-morph-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.morphGrid = E.makeMorphScene(btn.dataset.morphPreset, MORPH_W, MORPH_H);
        renderMorphology();
      });
    });

    const inC = $('morphInCanvas');
    const getCell = (ev) => {
      const rect = inC.getBoundingClientRect();
      const x = E.clamp(Math.floor(((ev.clientX - rect.left) / Math.max(1, rect.width)) * MORPH_W), 0, MORPH_W - 1);
      const y = E.clamp(Math.floor(((ev.clientY - rect.top) / Math.max(1, rect.height)) * MORPH_H), 0, MORPH_H - 1);
      return [x, y];
    };
    inC.addEventListener('pointerdown', (ev) => {
      const [x, y] = getCell(ev);
      state.morphPainting = true;
      state.morphPaintVal = state.morphGrid[y * MORPH_W + x] ? 0 : 1;
      state.morphGrid[y * MORPH_W + x] = state.morphPaintVal;
      renderMorphology();
    });
    window.addEventListener('pointermove', (ev) => {
      if (!state.morphPainting || state.view !== 'morphology') return;
      const [x, y] = getCell(ev);
      if (state.morphGrid[y * MORPH_W + x] !== state.morphPaintVal) {
        state.morphGrid[y * MORPH_W + x] = state.morphPaintVal;
        renderMorphology();
      }
    });
    window.addEventListener('pointerup', () => { state.morphPainting = false; });
  }

  function renderSePreview() {
    const se = E.STRUCT_ELEMENTS[state.morphSE] || E.STRUCT_ELEMENTS.square3;
    const sz = se.size;
    const half = Math.floor(sz / 2);
    const hit = new Set(se.offsets.map(([dx, dy]) => `${dx},${dy}`));
    const el = $('morphSePreview');
    el.style.gridTemplateColumns = `repeat(${sz}, 10px)`;
    let html = '';
    for (let y = -half; y <= half; y++) {
      for (let x = -half; x <= half; x++) {
        html += `<div class="se-dot ${hit.has(`${x},${y}`) ? 'on' : ''}"></div>`;
      }
    }
    el.innerHTML = html;
  }

  function drawMorphCanvas(canvas, grid, labels, stats) {
    const ctx = canvas.getContext('2d');
    const cw = canvas.width / MORPH_W;
    const ch = canvas.height / MORPH_H;
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < MORPH_H; y++) {
      for (let x = 0; x < MORPH_W; x++) {
        const idx = y * MORPH_W + x;
        if (grid[idx]) {
          if (labels) {
            const cid = labels[idx];
            ctx.fillStyle = CCL_COLORS[(cid - 1) % CCL_COLORS.length];
          } else {
            ctx.fillStyle = '#e2e8f0';
          }
          ctx.fillRect(x * cw + 1, y * ch + 1, cw - 2, ch - 2);
        } else {
          ctx.fillStyle = '#0d1420';
          ctx.fillRect(x * cw + 1, y * ch + 1, cw - 2, ch - 2);
        }
      }
    }

    if (stats && state.morphShowBoxes) {
      ctx.font = 'bold 11px monospace';
      stats.forEach(st => {
        const col = CCL_COLORS[(st.id - 1) % CCL_COLORS.length];
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(st.minX * cw, st.minY * ch, (st.maxX - st.minX + 1) * cw, (st.maxY - st.minY + 1) * ch);
        const cx = (st.cx + 0.5) * cw;
        const cy = (st.cy + 0.5) * ch;
        ctx.fillStyle = '#070a0f';
        ctx.fillRect(cx - 8, cy - 8, 16, 16);
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(st.id), cx, cy);
      });
    }
  }

  function renderMorphology() {
    renderSePreview();
    let out = new Uint8Array(state.morphGrid);
    switch (state.morphOp) {
      case 'erode': out = E.binaryErode(state.morphGrid, MORPH_W, MORPH_H, state.morphSE); break;
      case 'dilate': out = E.binaryDilate(state.morphGrid, MORPH_W, MORPH_H, state.morphSE); break;
      case 'open': out = E.binaryOpen(state.morphGrid, MORPH_W, MORPH_H, state.morphSE); break;
      case 'close': out = E.binaryClose(state.morphGrid, MORPH_W, MORPH_H, state.morphSE); break;
      case 'gradient': out = E.binaryGradient(state.morphGrid, MORPH_W, MORPH_H, state.morphSE); break;
    }
    state.morphLastOut = out;
    const inCcl = E.connectedComponents(state.morphGrid, MORPH_W, MORPH_H, state.morphConn);
    const outCcl = E.connectedComponents(out, MORPH_W, MORPH_H, state.morphConn);
    const inFg = state.morphGrid.reduce((a, b) => a + b, 0);
    const outFg = out.reduce((a, b) => a + b, 0);

    drawMorphCanvas($('morphInCanvas'), state.morphGrid, null, null);
    drawMorphCanvas($('morphOutCanvas'), out, outCcl.labels, outCcl.stats);

    $('morphOpTag').textContent = state.morphOp.toUpperCase() + ' • ' + state.morphSE;
    $('morphConnTag').textContent = `${state.morphConn}-connected Union-Find • ${outCcl.count} component(s)`;
    $('morphKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Input FG Pixels</span><span class="kpi-value">${inFg}</span><span class="kpi-sub">${inCcl.count} raw blobs</span></div>
      <div class="kpi-card"><span class="kpi-label">Output FG Pixels</span><span class="kpi-value accent">${outFg}</span><span class="kpi-sub">Δ ${outFg - inFg >= 0 ? '+' : ''}${outFg - inFg} px</span></div>
      <div class="kpi-card"><span class="kpi-label">Output Components</span><span class="kpi-value ok">${outCcl.count}</span><span class="kpi-sub">${state.morphConn}-connected CCL</span></div>
      <div class="kpi-card"><span class="kpi-label">Largest Blob</span><span class="kpi-value warn">${outCcl.stats.length ? Math.max(...outCcl.stats.map(s => s.area)) : 0}</span><span class="kpi-sub">pixels area</span></div>
    `;

    const tbody = $('morphStatsBody');
    if (!outCcl.stats.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="muted">No foreground pixels in output mask.</td></tr>';
    } else {
      tbody.innerHTML = outCcl.stats.map(st => {
        const col = CCL_COLORS[(st.id - 1) % CCL_COLORS.length];
        return `<tr>
          <td><span class="chip" style="border-color:${col};color:${col};padding:1px 7px;">#${st.id}</span></td>
          <td class="num">${st.area}</td>
          <td>(${st.minX}, ${st.minY}) &rarr; (${st.maxX}, ${st.maxY})</td>
          <td class="num">(${st.cx.toFixed(1)}, ${st.cy.toFixed(1)})</td>
        </tr>`;
      }).join('');
    }
  }

  // ---------------------------------------------------------------------------
  // LAB 5: Geometric Transforms & Interpolation
  // ---------------------------------------------------------------------------
  function initTransforms() {
    const bind = (id, key, fmt) => {
      $(id).addEventListener('input', (e) => {
        const v = Number(e.target.value);
        state.tfParams[key] = v;
        $(id + 'Val').textContent = fmt(v);
        renderTransforms();
      });
    };
    bind('tfRot', 'angleDeg', v => `${v}°`);
    bind('tfSx', 'sx', v => v.toFixed(2));
    bind('tfSy', 'sy', v => v.toFixed(2));
    bind('tfShx', 'shx', v => v.toFixed(2));
    bind('tfShy', 'shy', v => v.toFixed(2));
    bind('tfTx', 'tx', v => String(v));
    bind('tfTy', 'ty', v => String(v));
    bind('tfPx', 'perspX', v => v.toFixed(4));
    bind('tfPy', 'perspY', v => v.toFixed(4));

    const applyTfPreset = (p) => {
      state.tfParams = { angleDeg: 0, sx: 1, sy: 1, shx: 0, shy: 0, tx: 0, ty: 0, perspX: 0, perspY: 0, ...p };
      $('tfRot').value = state.tfParams.angleDeg; $('tfRotVal').textContent = `${state.tfParams.angleDeg}°`;
      $('tfSx').value = state.tfParams.sx; $('tfSxVal').textContent = state.tfParams.sx.toFixed(2);
      $('tfSy').value = state.tfParams.sy; $('tfSyVal').textContent = state.tfParams.sy.toFixed(2);
      $('tfShx').value = state.tfParams.shx; $('tfShxVal').textContent = state.tfParams.shx.toFixed(2);
      $('tfShy').value = state.tfParams.shy; $('tfShyVal').textContent = state.tfParams.shy.toFixed(2);
      $('tfTx').value = state.tfParams.tx; $('tfTxVal').textContent = String(state.tfParams.tx);
      $('tfTy').value = state.tfParams.ty; $('tfTyVal').textContent = String(state.tfParams.ty);
      $('tfPx').value = state.tfParams.perspX; $('tfPxVal').textContent = state.tfParams.perspX.toFixed(4);
      $('tfPy').value = state.tfParams.perspY; $('tfPyVal').textContent = state.tfParams.perspY.toFixed(4);
      renderTransforms();
    };
    $('tfPresetRotate').addEventListener('click', () => applyTfPreset({ angleDeg: 18 }));
    $('tfPresetShear').addEventListener('click', () => applyTfPreset({ shx: 0.35, shy: -0.1, sx: 0.9, sy: 0.9 }));
    $('tfPresetPersp').addEventListener('click', () => applyTfPreset({ perspX: 0.0014, perspY: 0.001, sx: 0.85, sy: 0.85 }));
    $('tfPresetReset').addEventListener('click', () => applyTfPreset({}));

    [$('tfNearestCanvas'), $('tfBilinearCanvas')].forEach(c => {
      c.addEventListener('click', (ev) => {
        const pt = canvasCoord(c, ev);
        state.tfLoupe = pt;
        renderTfLoupe();
      });
    });
  }

  function renderTfLoupe() {
    if (!state.tfNearestData || !state.tfBilinearData) return;
    const w = W, h = H, half = 12, sz = 24;
    const cx = E.clamp(state.tfLoupe.x, half, w - half);
    const cy = E.clamp(state.tfLoupe.y, half, h - half);
    $('tfLoupeCoord').textContent = `Loupe: (${cx}, ${cy})`;

    const extract = (srcData, canvas) => {
      const patch = new Uint8ClampedArray(sz * sz * 4);
      for (let py = 0; py < sz; py++) {
        for (let px = 0; px < sz; px++) {
          const sx = cx - half + px;
          const sy = cy - half + py;
          const so = (sy * w + sx) * 4;
          const d = (py * sz + px) * 4;
          patch[d] = srcData[so]; patch[d + 1] = srcData[so + 1]; patch[d + 2] = srcData[so + 2]; patch[d + 3] = 255;
        }
      }
      putRGBA(canvas, patch, sz, sz);
    };
    extract(state.tfNearestData, $('tfLoupeNearest'));
    extract(state.tfBilinearData, $('tfLoupeBilinear'));

    putRGBA($('tfNearestCanvas'), state.tfNearestData, w, h);
    putRGBA($('tfBilinearCanvas'), state.tfBilinearData, w, h);
    [$('tfNearestCanvas'), $('tfBilinearCanvas')].forEach(c => {
      const ctx = c.getContext('2d');
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx - half, cy - half, sz, sz);
    });
  }

  function renderTransforms() {
    const src = ensureSource();
    const resN = E.warpImage(src.data, src.width, src.height, state.tfParams, 'nearest');
    const resB = E.warpImage(src.data, src.width, src.height, state.tfParams, 'bilinear');
    state.tfNearestData = resN.data;
    state.tfBilinearData = resB.data;
    renderTfLoupe();

    const fmtMat = (m) => m.map(v => `<div>${Math.abs(v) < 0.01 && v !== 0 ? v.toExponential(1) : v.toFixed(3)}</div>`).join('');
    $('tfMatFwd').innerHTML = fmtMat(resN.forward);
    $('tfMatInv').innerHTML = fmtMat(resN.inverse);
  }

  // ---------------------------------------------------------------------------
  // LAB 6: Object Detection — Draggable IoU & NMS
  // ---------------------------------------------------------------------------
  function initDetection() {
    $('detConf').addEventListener('input', (e) => {
      state.detConf = Number(e.target.value);
      $('detConfVal').textContent = state.detConf.toFixed(2);
      renderDetection();
    });
    $('detIou').addEventListener('input', (e) => {
      state.detIou = Number(e.target.value);
      $('detIouVal').textContent = state.detIou.toFixed(2);
      renderDetection();
    });
    $('detPresetStreet').addEventListener('click', () => {
      state.detBoxes = cloneBoxes(E.DETECTION_PRESETS.street.boxes);
      renderDetection();
    });
    $('detPresetCrowd').addEventListener('click', () => {
      state.detBoxes = cloneBoxes(E.DETECTION_PRESETS.crowd.boxes);
      renderDetection();
    });
    $('detAddBox').addEventListener('click', () => {
      const code = String.fromCharCode(65 + ((state.detBoxes.length + state.detNextId++) % 26));
      const palette = ['#38bdf8', '#34d399', '#fbbf24', '#c084fc', '#fb7185'];
      state.detBoxes.push({
        id: code + (state.detBoxes.length >= 26 ? state.detNextId : ''),
        label: 'obj',
        score: +(0.45 + (state.detBoxes.length * 0.13) % 0.5).toFixed(2),
        x: 150 + (state.detBoxes.length * 22) % 240,
        y: 65 + (state.detBoxes.length * 18) % 140,
        w: 130,
        h: 110,
        color: palette[state.detBoxes.length % palette.length]
      });
      renderDetection();
    });

    const svg = $('detSvg');
    const svgPt = (ev) => {
      const rect = svg.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 600,
        y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 360
      };
    };
    svg.addEventListener('pointerdown', (ev) => {
      const target = ev.target.closest('[data-det-idx]');
      if (!target) return;
      const idx = Number(target.dataset.detIdx);
      const mode = target.dataset.detMode || 'move';
      const box = state.detBoxes[idx];
      if (!box) return;
      const pt = svgPt(ev);
      state.detDrag = { idx, mode, startX: pt.x, startY: pt.y, orig: { ...box } };
      svg.setPointerCapture && svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!state.detDrag) return;
      const d = state.detDrag;
      const box = state.detBoxes[d.idx];
      const pt = svgPt(ev);
      const dx = pt.x - d.startX;
      const dy = pt.y - d.startY;
      if (d.mode === 'move') {
        box.x = Math.round(E.clamp(d.orig.x + dx, 0, 600 - box.w));
        box.y = Math.round(E.clamp(d.orig.y + dy, 0, 360 - box.h));
      } else {
        box.w = Math.round(E.clamp(d.orig.w + dx, 28, 600 - box.x));
        box.h = Math.round(E.clamp(d.orig.h + dy, 28, 360 - box.y));
      }
      renderDetection();
    });
    const endDrag = () => { state.detDrag = null; };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);
  }

  function renderDetection() {
    const res = E.runNMS(state.detBoxes, state.detConf, state.detIou);
    $('detKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Total Proposals</span><span class="kpi-value">${state.detBoxes.length}</span><span class="kpi-sub">Drag to test IoU</span></div>
      <div class="kpi-card"><span class="kpi-label">Kept by NMS</span><span class="kpi-value ok">${res.kept.length}</span><span class="kpi-sub">Unique detections</span></div>
      <div class="kpi-card"><span class="kpi-label">NMS Suppressed</span><span class="kpi-value err">${res.suppressedNMS.length}</span><span class="kpi-sub">IoU &ge; ${state.detIou.toFixed(2)}</span></div>
      <div class="kpi-card"><span class="kpi-label">Below T_conf</span><span class="kpi-value warn">${res.suppressedConf.length}</span><span class="kpi-sub">score &lt; ${state.detConf.toFixed(2)}</span></div>
    `;

    // Render SVG boxes on subtle grid
    let grid = '';
    for (let x = 0; x <= 600; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="360" stroke="#111827" stroke-width="1"/>`;
    for (let y = 0; y <= 360; y += 40) grid += `<line x1="0" y1="${y}" x2="600" y2="${y}" stroke="#111827" stroke-width="1"/>`;

    const boxesSvg = res.results.map(b => {
      const kept = b.status === 'kept';
      const nms = b.status === 'nms_suppressed';
      const dash = nms ? 'stroke-dasharray="7,4"' : (b.status === 'low_conf' ? 'stroke-dasharray="3,4"' : '');
      const opacity = kept ? 1 : (nms ? 0.68 : 0.35);
      const fillOp = kept ? '0.16' : '0.05';
      const strokeW = kept ? 2.6 : 1.7;
      const strokeCol = nms ? '#fb7185' : b.color;
      return `<g class="det-box-grp" data-det-idx="${b.idx}" data-det-mode="move" opacity="${opacity}">
        <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="3" fill="${strokeCol}" fill-opacity="${fillOp}" stroke="${strokeCol}" stroke-width="${strokeW}" ${dash}/>
        <rect x="${b.x}" y="${Math.max(0, b.y - 19)}" width="94" height="19" rx="3" fill="${strokeCol}"/>
        <text x="${b.x + 5}" y="${Math.max(13, b.y - 6)}" fill="#070a0f" font-family="monospace" font-size="11" font-weight="700">${esc(b.id)}: ${esc(b.label)} ${b.score.toFixed(2)}</text>
        <circle class="det-resize" data-det-idx="${b.idx}" data-det-mode="resize" cx="${b.x + b.w}" cy="${b.y + b.h}" r="7" fill="${strokeCol}" stroke="#070a0f" stroke-width="2"/>
      </g>`;
    }).join('');
    $('detSvg').innerHTML = grid + boxesSvg;

    // NMS Trace Table (sorted by confidence descending)
    const tbody = $('detTableBody');
    tbody.innerHTML = res.order.map(idx => {
      const b = res.results[idx];
      let badge = '<span class="tag ok">KEPT</span>';
      if (b.status === 'low_conf') badge = '<span class="tag warn">LOW CONF</span>';
      else if (b.status === 'nms_suppressed') {
        const killer = res.results[b.suppressedBy];
        badge = `<span class="tag err">DROP (${esc(killer.id)}: ${res.iouMatrix[idx][b.suppressedBy].toFixed(2)})</span>`;
      }
      return `<tr>
        <td><strong>${esc(b.id)}</strong></td>
        <td>${esc(b.label)}</td>
        <td class="num">${b.score.toFixed(2)}</td>
        <td>${badge}</td>
        <td><button class="btn btn-xs btn-ghost" data-det-del="${idx}" title="Remove box">&times;</button></td>
      </tr>`;
    }).join('');
    tbody.querySelectorAll('[data-det-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.detDel);
        state.detBoxes.splice(idx, 1);
        renderDetection();
      });
    });

    // Pairwise IoU Matrix
    const n = state.detBoxes.length;
    if (!n) {
      $('detMatrixWrap').innerHTML = '<div class="muted small">Add a bounding box to compute pairwise IoU.</div>';
      return;
    }
    let html = '<table class="iou-tbl"><thead><tr><th>IoU</th>' + state.detBoxes.map(b => `<th>${esc(b.id)}</th>`).join('') + '</tr></thead><tbody>';
    for (let i = 0; i < n; i++) {
      html += `<tr><th>${esc(state.detBoxes[i].id)}</th>`;
      for (let j = 0; j < n; j++) {
        const v = res.iouMatrix[i][j];
        const bg = i === j
          ? 'background:#101622;color:#64748b;'
          : (v >= state.detIou ? 'background:rgba(251,113,133,0.22);color:#fecdd3;font-weight:700;' : (v > 0 ? 'background:rgba(56,189,248,0.12);color:#bae6fd;' : 'color:#475569;'));
        html += `<td style="${bg}">${v.toFixed(2)}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table>';
    $('detMatrixWrap').innerHTML = html;
  }

  // ---------------------------------------------------------------------------
  // LAB 7: Harris Corner Response
  // ---------------------------------------------------------------------------
  function initHarris() {
    $('harrisK').addEventListener('input', (e) => {
      state.harrisK = Number(e.target.value);
      $('harrisKVal').textContent = state.harrisK.toFixed(3).replace(/0$/, '');
      renderHarris();
    });
    $('harrisThresh').addEventListener('input', (e) => {
      state.harrisThresh = Number(e.target.value);
      $('harrisThreshVal').textContent = state.harrisThresh.toFixed(3).replace(/0$/, '');
      renderHarris();
    });
    $('harrisRad').addEventListener('input', (e) => {
      state.harrisRad = Number(e.target.value);
      $('harrisRadVal').textContent = String(state.harrisRad);
      renderHarris();
    });
    $('harrisShowMarkers').addEventListener('change', (e) => { state.harrisShowMarkers = e.target.checked; renderHarris(); });
    $('harrisSceneHouse').addEventListener('click', () => setScene('house'));
    $('harrisSceneCheck').addEventListener('click', () => setScene('checkerboard'));
    $('harrisSceneShapes').addEventListener('click', () => setScene('shapes'));
  }

  function renderHarris() {
    const src = ensureSource();
    const res = E.harrisDetector(src.data, src.width, src.height, {
      k: state.harrisK,
      threshRatio: state.harrisThresh,
      suppressRadius: state.harrisRad
    });

    putRGBA($('harrisHeatCanvas'), res.heatRgba, res.width, res.height);
    const ov = $('harrisOverlayCanvas');
    putRGBA(ov, src.data, src.width, src.height);
    if (state.harrisShowMarkers) {
      const ctx = ov.getContext('2d');
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.4;
      res.corners.forEach(c => {
        ctx.beginPath();
        ctx.arc(c.x, c.y, 3.5, 0, Math.PI * 2);
        ctx.moveTo(c.x - 5.5, c.y); ctx.lineTo(c.x + 5.5, c.y);
        ctx.moveTo(c.x, c.y - 5.5); ctx.lineTo(c.x, c.y + 5.5);
        ctx.stroke();
      });
    }

    $('harrisCountTag').textContent = `${res.stats.cornerCount} corners`;
    $('harrisKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Detected Corners</span><span class="kpi-value ok">${res.stats.cornerCount}</span><span class="kpi-sub">After ${state.harrisRad}px NMS</span></div>
      <div class="kpi-card"><span class="kpi-label">Corner Pixels (R &gt; T)</span><span class="kpi-value warn">${res.stats.cornerPxCount}</span><span class="kpi-sub">T = ${res.thresh.toFixed(0)}</span></div>
      <div class="kpi-card"><span class="kpi-label">Edge Pixels (R &lt; 0)</span><span class="kpi-value accent">${res.stats.edgeCount}</span><span class="kpi-sub">1 large eigenvalue</span></div>
      <div class="kpi-card"><span class="kpi-label">Peak Response (max R)</span><span class="kpi-value">${res.maxR.toFixed(0)}</span><span class="kpi-sub">k = ${state.harrisK.toFixed(3)}</span></div>
    `;

    const top = res.corners.slice(0, 12);
    $('harrisTopBody').innerHTML = top.length
      ? top.map((c, i) => `<tr>
          <td>${i + 1}</td>
          <td class="num">${c.x}</td>
          <td class="num">${c.y}</td>
          <td class="num">${c.r.toFixed(1)}</td>
          <td class="num">${((c.r / Math.max(1e-6, res.maxR)) * 100).toFixed(1)}%</td>
        </tr>`).join('')
      : '<tr><td colspan="5" class="muted">No corners above threshold. Lower Threshold Ratio.</td></tr>';
  }

  // ---------------------------------------------------------------------------
  // LAB 8: CNN Pooling, Receptive Fields & ViT Patch Splitting
  // ---------------------------------------------------------------------------
  function makePoolGrid(seed) {
    let s = (seed * 1664525 + 1013904223) >>> 0;
    const grid = [];
    for (let y = 0; y < 8; y++) {
      const row = [];
      for (let x = 0; x < 8; x++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        row.push((s >>> 28) % 10); // 0..9 crisp integers
      }
      grid.push(row);
    }
    return grid;
  }

  const CNN_PRESETS = {
    vgg: [
      { name: 'Conv1 3×3', type: 'conv', k: 3, s: 1, p: 1, channels: 64 },
      { name: 'Conv2 3×3', type: 'conv', k: 3, s: 1, p: 1, channels: 64 },
      { name: 'MaxPool 2×2', type: 'pool', k: 2, s: 2, p: 0 },
      { name: 'Conv3 3×3', type: 'conv', k: 3, s: 1, p: 1, channels: 128 },
      { name: 'Conv4 3×3', type: 'conv', k: 3, s: 1, p: 1, channels: 128 },
      { name: 'MaxPool 2×2', type: 'pool', k: 2, s: 2, p: 0 },
      { name: 'Conv5 3×3', type: 'conv', k: 3, s: 1, p: 1, channels: 256 }
    ],
    alex: [
      { name: 'Conv1 7×7 s2', type: 'conv', k: 7, s: 2, p: 3, channels: 64 },
      { name: 'MaxPool 3×3 s2', type: 'pool', k: 3, s: 2, p: 1 },
      { name: 'Conv2 5×5', type: 'conv', k: 5, s: 1, p: 2, channels: 192 },
      { name: 'MaxPool 2×2', type: 'pool', k: 2, s: 2, p: 0 },
      { name: 'Conv3 3×3', type: 'conv', k: 3, s: 1, p: 1, channels: 256 }
    ],
    tiny: [
      { name: 'Conv1 3×3', type: 'conv', k: 3, s: 1, p: 1, channels: 16 },
      { name: 'MaxPool 2×2', type: 'pool', k: 2, s: 2, p: 0 },
      { name: 'Conv2 3×3', type: 'conv', k: 3, s: 1, p: 1, channels: 32 },
      { name: 'MaxPool 2×2', type: 'pool', k: 2, s: 2, p: 0 }
    ]
  };

  function initCnnVsVit() {
    $('poolMode').addEventListener('change', (e) => { state.poolMode = e.target.value; renderCnnVsVit(); });
    $('poolSize').addEventListener('change', (e) => { state.poolSize = Number(e.target.value); state.poolActive = [0, 0]; renderCnnVsVit(); });
    $('poolStride').addEventListener('change', (e) => { state.poolStride = Number(e.target.value); state.poolActive = [0, 0]; renderCnnVsVit(); });
    $('poolRandomBtn').addEventListener('click', () => { state.poolSeed++; state.poolGrid = makePoolGrid(state.poolSeed); renderCnnVsVit(); });
    $('cnnArchPreset').addEventListener('change', (e) => { state.cnnArch = e.target.value; renderCnnVsVit(); });
    $('vitImgSize').addEventListener('change', (e) => { state.vitImgSize = Number(e.target.value); renderCnnVsVit(); });
    $('vitPatchSize').addEventListener('change', (e) => { state.vitPatchSize = Number(e.target.value); renderCnnVsVit(); });
    $('vitEmbed').addEventListener('change', (e) => { state.vitEmbed = Number(e.target.value); renderCnnVsVit(); });
  }

  function renderCnnVsVit() {
    // 1. Interactive 2D Pooling
    const pooled = E.applyPooling2D(state.poolGrid, 8, state.poolSize, state.poolStride, state.poolMode);
    const ay = E.clamp(state.poolActive[0], 0, pooled.outSize - 1);
    const ax = E.clamp(state.poolActive[1], 0, pooled.outSize - 1);
    state.poolActive = [ay, ax];
    const activeCell = pooled.data[ay][ax];

    const inEl = $('poolInGrid');
    inEl.style.gridTemplateColumns = 'repeat(8, 32px)';
    let inHtml = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const inWin = y >= activeCell.srcY && y < activeCell.srcY + state.poolSize && x >= activeCell.srcX && x < activeCell.srcX + state.poolSize;
        const isMax = state.poolMode === 'max' && activeCell.maxPos[0] === y && activeCell.maxPos[1] === x;
        const cls = isMax ? 'hi-max' : (inWin ? 'hi' : '');
        inHtml += `<div class="pool-cell ${cls}">${state.poolGrid[y][x]}</div>`;
      }
    }
    inEl.innerHTML = inHtml;

    $('poolOutLabel').textContent = `Output ${pooled.outSize}×${pooled.outSize}`;
    const outEl = $('poolOutGrid');
    outEl.style.gridTemplateColumns = `repeat(${pooled.outSize}, 42px)`;
    let outHtml = '';
    for (let oy = 0; oy < pooled.outSize; oy++) {
      for (let ox = 0; ox < pooled.outSize; ox++) {
        const isAct = oy === ay && ox === ax;
        outHtml += `<div class="pool-cell out ${isAct ? 'active' : ''}" data-py="${oy}" data-px="${ox}">${pooled.data[oy][ox].value}</div>`;
      }
    }
    outEl.innerHTML = outHtml;
    outEl.querySelectorAll('.pool-cell.out').forEach(cell => {
      const sel = () => {
        state.poolActive = [Number(cell.dataset.py), Number(cell.dataset.px)];
        renderCnnVsVit();
      };
      cell.addEventListener('mouseenter', sel);
      cell.addEventListener('click', sel);
    });
    const opName = state.poolMode === 'max' ? 'max' : 'avg';
    $('poolFormulaNote').innerHTML = `<strong>${state.poolMode.toUpperCase()}Pool(${state.poolSize}×${state.poolSize}, s=${state.poolStride}):</strong> Output <code>[${ay},${ax}]</code> = ${opName}(window starting at <code>(${activeCell.srcY},${activeCell.srcX})</code>) = <strong>${activeCell.value}</strong>. Output size <code>⌊(8−${state.poolSize})/${state.poolStride}⌋+1 = ${pooled.outSize}</code>.`;

    // 2. CNN Stack Receptive Field Table
    const stack = E.computeCNNStack(224, CNN_PRESETS[state.cnnArch] || CNN_PRESETS.vgg);
    $('cnnTraceBody').innerHTML = stack.trace.map(r => `<tr>
      <td>${esc(r.name)}</td>
      <td class="muted">${r.k}/${r.s}/${r.p}</td>
      <td class="num">${r.outSize}×${r.outSize}×${r.channels}</td>
      <td class="num"><strong>${r.rf}</strong></td>
      <td class="num">${r.jump}</td>
      <td class="num">${r.params ? r.params.toLocaleString() : '—'}</td>
    </tr>`).join('');
    $('cnnSummaryFoot').textContent = `Final spatial: ${stack.finalSize}×${stack.finalSize} • Receptive Field: ${stack.finalRF}×${stack.finalRF} px • Total Conv Params: ${(stack.totalParams / 1e6).toFixed(2)}M`;

    // 3. ViT Patch Tokenization Visualizer
    const heads = state.vitEmbed === 384 ? 6 : (state.vitEmbed === 1024 ? 16 : 12);
    const vit = E.computeViTMetrics({
      imageSize: state.vitImgSize,
      patchSize: state.vitPatchSize,
      channels: 3,
      embedDim: state.vitEmbed,
      numHeads: heads,
      depth: 12
    });
    $('vitTag').textContent = `${vit.gridSide}×${vit.gridSide} = ${vit.numPatches} patches`;
    $('vitKpis').innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Patch Count (N)</span><span class="kpi-value accent">${vit.numPatches}</span><span class="kpi-sub">${vit.gridSide}×${vit.gridSide} grid (${vit.tokensWithCls} w/ [CLS])</span></div>
      <div class="kpi-card"><span class="kpi-label">Flattened Patch Dim</span><span class="kpi-value">${vit.patchDim}</span><span class="kpi-sub">${vit.patchSize}×${vit.patchSize}×3 RGB floats</span></div>
      <div class="kpi-card"><span class="kpi-label">Attention Pairs (T²)</span><span class="kpi-value warn">${vit.attnPairs.toLocaleString()}</span><span class="kpi-sub">Per head per layer O(N²)</span></div>
      <div class="kpi-card"><span class="kpi-label">Est. Encoder Params</span><span class="kpi-value ok">${(vit.totalParams / 1e6).toFixed(1)}M</span><span class="kpi-sub">12 layers, D=${vit.embedDim}</span></div>
    `;

    // Draw Patch Grid + Token Sequence SVG
    const gs = Math.min(vit.gridSide, 16);
    const boxSz = 160;
    const cellSz = boxSz / gs;
    let patches = '';
    const colors = ['#38bdf8', '#818cf8', '#34d399', '#fbbf24', '#fb7185', '#c084fc'];
    for (let r = 0; r < gs; r++) {
      for (let c = 0; c < gs; c++) {
        const col = colors[(r + c * 2) % colors.length];
        patches += `<rect x="${(24 + c * cellSz).toFixed(1)}" y="${(46 + r * cellSz).toFixed(1)}" width="${(cellSz - 1).toFixed(1)}" height="${(cellSz - 1).toFixed(1)}" fill="${col}" fill-opacity="0.28" stroke="${col}" stroke-width="0.8"/>`;
      }
    }
    let tokens = `<rect x="240" y="96" width="38" height="26" rx="4" fill="#fbbf24" fill-opacity="0.25" stroke="#fbbf24"/>
      <text x="259" y="113" fill="#fde68a" font-size="9.5" font-family="monospace" text-anchor="middle">[CLS]</text>`;
    const shownTok = Math.min(6, vit.numPatches);
    for (let i = 0; i < shownTok; i++) {
      const tx = 286 + i * 32;
      const col = colors[i % colors.length];
      tokens += `<rect x="${tx}" y="96" width="26" height="26" rx="4" fill="${col}" fill-opacity="0.22" stroke="${col}"/>
        <text x="${tx + 13}" y="113" fill="#f8fafc" font-size="9.5" font-family="monospace" text-anchor="middle">p${i + 1}</text>`;
    }
    tokens += `<text x="488" y="113" fill="#94a3b8" font-size="11" font-family="monospace">…p${vit.numPatches}</text>`;
    let arcs = '';
    for (let i = 0; i < shownTok; i++) {
      const tx = 299 + i * 32;
      arcs += `<path d="M259,96 Q${(259 + tx) / 2},${72 - i * 6} ${tx},96" fill="none" stroke="#38bdf8" stroke-width="1" opacity="0.55"/>`;
    }
    $('vitSvg').innerHTML = `
      <text x="24" y="30" fill="#cbd5e1" font-size="11.5" font-family="monospace">${vit.imageSize}×${vit.imageSize} Image → ${vit.gridSide}×${vit.gridSide} Patches${vit.gridSide > 16 ? ' (16×16 preview)' : ''}</text>
      ${patches}
      <text x="196" y="116" fill="#94a3b8" font-size="16" font-family="monospace">→</text>
      <text x="240" y="30" fill="#cbd5e1" font-size="11.5" font-family="monospace">Linear Projection (D=${vit.embedDim}) + Global Self-Attention</text>
      ${arcs}${tokens}
      <rect x="240" y="148" width="276" height="44" rx="6" fill="#101622" stroke="#2d3d57"/>
      <text x="378" y="166" fill="#a7f3d0" font-size="11" font-family="monospace" text-anchor="middle">N = (${vit.imageSize}/${vit.patchSize})² = ${vit.numPatches} tokens</text>
      <text x="378" y="182" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">Every patch attends to all ${vit.tokensWithCls} tokens from Layer 1</text>
    `;

    // O(N²) Attention Cost Comparison Chart across Patch Sizes [32, 16, 14, 8]
    const pSizes = [32, 16, 14, 8];
    const items = pSizes.map(p => {
      const m = E.computeViTMetrics({ imageSize: vit.imageSize, patchSize: p, embedDim: vit.embedDim, numHeads: heads, depth: 12 });
      return { p, pairs: m.attnPairs, patches: m.numPatches };
    });
    const maxP = Math.max(...items.map(it => it.pairs));
    const bars = items.map((it, idx) => {
      const y = 52 + idx * 44;
      const bw = Math.max(8, (it.pairs / maxP) * 250);
      const active = it.p === vit.patchSize;
      const fill = active ? '#c084fc' : '#38bdf8';
      return `<text x="16" y="${y + 16}" fill="${active ? '#f8fafc' : '#94a3b8'}" font-size="11" font-family="monospace">P=${it.p}</text>
        <rect x="64" y="${y}" width="${bw.toFixed(1)}" height="24" rx="4" fill="${fill}" fill-opacity="${active ? 0.9 : 0.45}"/>
        <text x="${(72 + bw).toFixed(1)}" y="${y + 16}" fill="#e2e8f0" font-size="10.5" font-family="monospace">${it.patches} tok • ${it.pairs.toLocaleString()}</text>`;
    }).join('');
    $('vitCostSvg').innerHTML = `
      <text x="16" y="28" fill="#cbd5e1" font-size="11.5" font-family="monospace">Quadratic O(N²) Self-Attention Pairs (${vit.imageSize}×${vit.imageSize})</text>
      ${bars}
      <text x="16" y="236" fill="#94a3b8" font-size="10" font-family="monospace">Halving patch size P quadruples tokens N → 16× attention cost!</text>
    `;
  }

  // ---------------------------------------------------------------------------
  // Modals: Tutorial (18), Quick Reference, Command Palette (Ctrl+K)
  // ---------------------------------------------------------------------------
  function openModal(id) {
    $(id).classList.remove('hidden');
  }
  function closeModal(id) {
    $(id).classList.add('hidden');
  }
  function closeAllModals() {
    ['tutModal', 'refModal', 'palModal'].forEach(closeModal);
  }

  function renderTutProgress() {
    const done = state.tutDone.size;
    const total = TUT.length || 1;
    $('tutProgFill').style.width = ((done / total) * 100).toFixed(1) + '%';
    $('tutProgText').textContent = `${done} / ${TUT.length} done`;
  }

  function renderTutNav() {
    $('tutNavList').innerHTML = TUT.map((t, i) => `
      <button class="tut-nav-item ${i === state.tutIdx ? 'active' : ''}" data-tut-idx="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(t.title)}${state.tutDone.has(t.id) ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(t.level)} &bull; ${esc(t.lab)}</span>
      </button>
    `).join('');
    $('tutNavList').querySelectorAll('[data-tut-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.tutIdx = Number(btn.dataset.tutIdx);
        renderTutorial();
      });
    });
  }

  function renderTutorial() {
    const t = TUT[state.tutIdx];
    if (!t) return;
    $('tutMeta').textContent = `${state.tutIdx + 1} / ${TUT.length}`;
    const isDone = state.tutDone.has(t.id);
    $('tutContent').innerHTML = `
      <span class="tag indigo">${esc(t.level)}</span>
      <h3>${esc(t.title)}</h3>
      ${t.html}
      <div class="tut-done-bar">
        <span class="small muted">${isDone ? 'Lesson completed.' : 'Finished reading this lesson?'}</span>
        <button class="btn btn-sm ${isDone ? 'btn-run' : 'btn-accent'}" id="tutToggleDone">${isDone ? '&#10003; Completed' : 'Mark Complete'}</button>
      </div>
    `;
    $('tutToggleDone').addEventListener('click', () => {
      if (state.tutDone.has(t.id)) state.tutDone.delete(t.id);
      else state.tutDone.add(t.id);
      saveDone();
      renderTutorial();
    });
    $('tutPrev').disabled = state.tutIdx <= 0;
    $('tutNext').disabled = state.tutIdx >= TUT.length - 1;
    renderTutProgress();
    renderTutNav();
  }

  function renderRef(query) {
    const q = (query || '').trim().toLowerCase();
    let count = 0;
    let html = '';
    REF.forEach(sec => {
      const items = sec.items.filter(it =>
        !q || (sec.section + ' ' + it.name + ' ' + it.formula + ' ' + it.note).toLowerCase().includes(q)
      );
      if (!items.length) return;
      count += items.length;
      html += `<div>
        <h3 class="ref-section-title">${esc(sec.section)}</h3>
        <div class="table-wrap"><table class="mono-table">
          <thead><tr><th style="width:26%;">Concept</th><th style="width:36%;">Formula</th><th>Notes</th></tr></thead>
          <tbody>${items.map(it => `<tr><td><strong>${esc(it.name)}</strong></td><td class="text-accent">${esc(it.formula)}</td><td class="muted">${esc(it.note)}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>`;
    });
    $('refCount').textContent = `${count} items`;
    $('refBody').innerHTML = html || '<div class="muted">No matching reference entries.</div>';
  }

  function buildPaletteItems(query) {
    const q = (query || '').trim().toLowerCase();
    const all = [];
    VIEWS.forEach((v, i) => all.push({ cat: 'Lab ' + (i + 1), label: VIEW_LABELS[v], act: () => switchView(v) }));
    TUT.forEach((t, i) => all.push({ cat: 'Lesson ' + (i + 1), label: t.title, act: () => { state.tutIdx = i; openModal('tutModal'); renderTutorial(); } }));
    REF.forEach(sec => sec.items.forEach(it => all.push({ cat: 'Ref', label: it.name + ' — ' + it.formula, act: () => { openModal('refModal'); $('refSearch').value = it.name; renderRef(it.name); } })));
    return all.filter(it => !q || (it.cat + ' ' + it.label).toLowerCase().includes(q)).slice(0, 30);
  }

  function renderPalette() {
    const q = $('palInput').value;
    state.palItems = buildPaletteItems(q);
    state.palActive = Math.min(state.palActive, Math.max(0, state.palItems.length - 1));
    $('palList').innerHTML = state.palItems.map((it, i) => `
      <button class="pal-item ${i === state.palActive ? 'active' : ''}" data-pal-idx="${i}">
        <span>${esc(it.label)}</span>
        <span class="pal-cat">${esc(it.cat)}</span>
      </button>
    `).join('') || '<div class="muted small" style="padding:10px;">No matches.</div>';
    $('palList').querySelectorAll('[data-pal-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const it = state.palItems[Number(btn.dataset.palIdx)];
        closeModal('palModal');
        if (it) it.act();
      });
    });
  }

  function initModalsAndShortcuts() {
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnTutorial').addEventListener('click', () => { openModal('tutModal'); renderTutorial(); });
    $('btnRef').addEventListener('click', () => {
      openModal('refModal');
      renderRef($('refSearch').value);
      $('refSearch').focus({ preventScroll: true });
    });
    $('btnPalette').addEventListener('click', () => {
      openModal('palModal');
      $('palInput').value = '';
      state.palActive = 0;
      renderPalette();
      $('palInput').focus({ preventScroll: true });
    });

    $('tutPrev').addEventListener('click', () => { if (state.tutIdx > 0) { state.tutIdx--; renderTutorial(); } });
    $('tutNext').addEventListener('click', () => { if (state.tutIdx < TUT.length - 1) { state.tutIdx++; renderTutorial(); } });
    $('tutOpenLab').addEventListener('click', () => {
      const t = TUT[state.tutIdx];
      closeModal('tutModal');
      if (t && t.lab) switchView(t.lab);
    });
    $('tutResetProg').addEventListener('click', () => {
      state.tutDone.clear();
      saveDone();
      renderTutorial();
    });
    $('refSearch').addEventListener('input', (e) => renderRef(e.target.value));
    $('palInput').addEventListener('input', () => { state.palActive = 0; renderPalette(); });
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); state.palActive = Math.min(state.palItems.length - 1, state.palActive + 1); renderPalette(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); state.palActive = Math.max(0, state.palActive - 1); renderPalette(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const it = state.palItems[state.palActive];
        closeModal('palModal');
        if (it) it.act();
      }
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach(bd => {
      bd.addEventListener('click', (e) => { if (e.target === bd) closeModal(bd.id); });
    });

    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openModal('palModal');
        $('palInput').value = '';
        state.palActive = 0;
        renderPalette();
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (e.key === 'Escape') {
        closeAllModals();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') {
        e.preventDefault();
        openModal('refModal');
        renderRef($('refSearch').value);
        $('refSearch').focus({ preventScroll: true });
        return;
      }
      if (e.key >= '1' && e.key <= '8') {
        switchView(VIEWS[Number(e.key) - 1]);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------
  function init() {
    const sceneSel = $('globalScene');
    E.SCENE_LIST.forEach(sc => {
      const opt = document.createElement('option');
      opt.value = sc.id;
      opt.textContent = sc.label;
      sceneSel.appendChild(opt);
    });
    sceneSel.value = state.sceneName;
    sceneSel.addEventListener('change', (e) => setScene(e.target.value));
    $('globalUpload').addEventListener('change', (e) => handleUpload(e.target.files && e.target.files[0]));

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    initConvolution();
    initCanny();
    initHistogram();
    initMorphology();
    initTransforms();
    initDetection();
    initHarris();
    initCnnVsVit();
    initModalsAndShortcuts();

    ensureSource();
    renderActiveView();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
