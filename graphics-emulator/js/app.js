/* ============================================================================
   Computer Graphics & Shaders Studio — Interactive Controller
   Depends only on window.GraphicsEngines, window.GFX_REFERENCE, window.GFX_TUTORIAL.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.GraphicsEngines;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, d = 2) => Number.isFinite(v) ? v.toFixed(d) : 'NaN';

  const LAB_IDS = ['mvp', 'raster', 'raytracer', 'lighting', 'depth', 'bezier', 'color', 'shader'];
  const LAB_NAMES = {
    mvp: '3D MVP Pipeline & Wireframe Renderer',
    raster: '2D Rasterization (Bresenham, Circle, Barycentric)',
    raytracer: 'Live Mini CPU Raytracer',
    lighting: 'Phong vs Blinn-Phong & PBR BRDF',
    depth: 'Z-Buffer & Porter–Duff Alpha Blending',
    bezier: 'Bézier Curves & Splines Editor',
    color: 'Color Spaces, Gamma & sRGB',
    shader: 'Fragment Shader Sandbox'
  };

  let activeView = 'mvp';

  function toast(msg, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    $('toastWrap').appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  function canvasCoords(canvas, ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / Math.max(1, rect.width)),
      y: (ev.clientY - rect.top) * (canvas.height / Math.max(1, rect.height))
    };
  }

  function stopAllAnimations() {
    mvpStop();
    bezStop();
    shStop();
  }

  function switchView(view) {
    if (!LAB_IDS.includes(view)) return;
    stopAllAnimations();
    activeView = view;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
    if (view === 'mvp') renderMVP();
    if (view === 'raster') renderRaster();
    if (view === 'raytracer') renderRaytracer();
    if (view === 'lighting') renderLighting();
    if (view === 'depth') { renderDepth(); renderBlend(); }
    if (view === 'bezier') renderBezier();
    if (view === 'color') renderColor();
    if (view === 'shader') { shStart(); }
  }

  /* ==========================================================================
     LAB 1: 3D MVP PIPELINE & SOFTWARE WIREFRAME RENDERER
     ========================================================================== */
  let mvpMatMode = 'MVP';
  let mvpRaf = null;
  let mvpLastTime = 0;

  function mvpStop() {
    if (mvpRaf) { cancelAnimationFrame(mvpRaf); mvpRaf = null; }
    $('mvpSpin').innerHTML = '&#9654; Auto-Rotate';
  }

  function mvpToggleSpin() {
    if (mvpRaf) { mvpStop(); return; }
    $('mvpSpin').innerHTML = '&#10074;&#10074; Pause';
    mvpLastTime = performance.now();
    const tick = (now) => {
      const dt = (now - mvpLastTime) / 1000;
      mvpLastTime = now;
      let ry = Number($('mvpRy').value) + dt * 42;
      if (ry > 180) ry -= 360;
      $('mvpRy').value = Math.round(ry);
      renderMVP();
      mvpRaf = requestAnimationFrame(tick);
    };
    mvpRaf = requestAnimationFrame(tick);
  }

  function renderMVP() {
    const canvas = $('mvpCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const meshKind = $('mvpMesh').value;
    const mesh = E.createMesh(meshKind);
    const params = {
      proj: $('mvpProj').value,
      fov: Number($('mvpFov').value),
      camDist: Number($('mvpCamDist').value),
      camYaw: Number($('mvpYaw').value),
      camPitch: Number($('mvpPitch').value),
      rx: Number($('mvpRx').value),
      ry: Number($('mvpRy').value),
      rz: Number($('mvpRz').value),
      tx: Number($('mvpTx').value),
      ty: Number($('mvpTy').value),
      tz: 0,
      scale: Number($('mvpScale').value)
    };
    const cull = $('mvpCull').checked && !mesh.doubleSided;
    const fillFaces = $('mvpFill').checked;
    const showLabels = $('mvpLabels').checked;

    $('mvpFovVal').textContent = `${params.fov}°`;
    $('mvpCamDistVal').textContent = params.camDist.toFixed(1);
    $('mvpRxVal').textContent = `${params.rx}°`;
    $('mvpRyVal').textContent = `${params.ry}°`;
    $('mvpRzVal').textContent = `${params.rz}°`;
    $('mvpScaleVal').textContent = params.scale.toFixed(2);
    $('mvpYawVal').textContent = `${params.camYaw}°`;
    $('mvpPitchVal').textContent = `${params.camPitch}°`;
    $('mvpTxVal').textContent = params.tx.toFixed(1);
    $('mvpTyVal').textContent = params.ty.toFixed(1);

    const { M, V, P, MVP, eye } = E.buildMVP(params, w / h);

    // Background + subtle vignette grid
    ctx.fillStyle = '#060a11';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Draw world axes via MVP
    const axisLen = 1.65;
    const originP = E.projectVertex([0, 0, 0], MVP, w, h);
    const axes = [
      { to: [axisLen, 0, 0], col: '#fb7185', lbl: '+X' },
      { to: [0, axisLen, 0], col: '#34d399', lbl: '+Y' },
      { to: [0, 0, axisLen], col: '#38bdf8', lbl: '+Z' }
    ];
    for (const ax of axes) {
      const tip = E.projectVertex(ax.to, MVP, w, h);
      if (originP.clip[3] > 0 && tip.clip[3] > 0) {
        ctx.strokeStyle = ax.col;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(originP.screen[0], originP.screen[1]);
        ctx.lineTo(tip.screen[0], tip.screen[1]);
        ctx.stroke();
        ctx.fillStyle = ax.col;
        ctx.font = 'bold 11px monospace';
        ctx.fillText(ax.lbl, tip.screen[0] + 4, tip.screen[1] + 4);
        ctx.globalAlpha = 1;
      }
    }

    // Project mesh vertices
    const proj = mesh.verts.map(v => E.projectVertex(v, MVP, w, h));
    const worldPos = mesh.verts.map(v => E.mat4.transformVec4(M, [v[0], v[1], v[2], 1]));

    // Build visible triangles sorted back-to-front by NDC z
    const lightDir = E.vec3.normalize([0.55, 0.78, 0.62]);
    let culledCount = 0;
    const visibleTris = [];
    for (const [i0, i1, i2] of mesh.tris) {
      const p0 = proj[i0], p1 = proj[i1], p2 = proj[i2];
      if (p0.clip[3] <= 0.05 || p1.clip[3] <= 0.05 || p2.clip[3] <= 0.05) { culledCount++; continue; }
      // Screen-space signed area (Y points down, so CCW front face has negative screen area)
      const area2 = (p1.screen[0] - p0.screen[0]) * (p2.screen[1] - p0.screen[1]) - (p2.screen[0] - p0.screen[0]) * (p1.screen[1] - p0.screen[1]);
      if (cull && area2 >= 0) { culledCount++; continue; }
      const w0 = worldPos[i0], w1 = worldPos[i1], w2 = worldPos[i2];
      const e1 = E.vec3.sub(w1, w0), e2 = E.vec3.sub(w2, w0);
      let n = E.vec3.normalize(E.vec3.cross(e1, e2));
      const viewDir = E.vec3.normalize(E.vec3.sub(eye, w0));
      if (mesh.doubleSided && E.vec3.dot(n, viewDir) < 0) n = E.vec3.scale(n, -1);
      const diff = Math.max(0.12, E.vec3.dot(n, lightDir));
      const avgZ = (p0.ndc[2] + p1.ndc[2] + p2.ndc[2]) / 3;
      visibleTris.push({ p0, p1, p2, avgZ, diff });
    }
    visibleTris.sort((a, b) => b.avgZ - a.avgZ);

    for (const t of visibleTris) {
      ctx.beginPath();
      ctx.moveTo(t.p0.screen[0], t.p0.screen[1]);
      ctx.lineTo(t.p1.screen[0], t.p1.screen[1]);
      ctx.lineTo(t.p2.screen[0], t.p2.screen[1]);
      ctx.closePath();
      if (fillFaces) {
        ctx.fillStyle = mesh.color;
        ctx.globalAlpha = 0.08 + t.diff * 0.28;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = mesh.color;
      ctx.globalAlpha = fillFaces ? (0.45 + t.diff * 0.5) : 0.85;
      ctx.lineWidth = meshKind === 'torus' ? 1.0 : 1.7;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Wireframe crisp dots & labels (only for low-poly meshes)
    if (mesh.verts.length <= 24) {
      for (let i = 0; i < proj.length; i++) {
        const p = proj[i];
        if (p.clip[3] <= 0.05) continue;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(p.screen[0], p.screen[1], 3.2, 0, Math.PI * 2);
        ctx.fill();
        if (showLabels) {
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 11px monospace';
          ctx.fillText(`v${i}`, p.screen[0] + 6, p.screen[1] - 5);
        }
      }
    }

    $('mvpStatsTag').textContent = `${visibleTris.length} drawn · ${culledCount} culled · ${mesh.verts.length}v`;

    // Matrix readout (row-major visual)
    const matMap = { M, V, P, MVP };
    const mat = matMap[mvpMatMode] || MVP;
    const rows = E.mat4.rowMajor(mat);
    let mh = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const cls = r === c ? 'diag' : (c === 3 || r === 3 ? 'trans' : '');
        mh += `<div class="mat4-cell ${cls}">${rows[r][c].toFixed(2)}</div>`;
      }
    }
    $('mvpMatrixGrid').innerHTML = mh;

    // Vertex trace table (first 6 vertices)
    const count = Math.min(6, mesh.verts.length);
    let th = '<thead><tr><th>V</th><th>Local (x,y,z)</th><th>Clip (x,y,z,w)</th><th>NDC (x,y,z)</th><th>Screen (px)</th></tr></thead><tbody>';
    for (let i = 0; i < count; i++) {
      const p = proj[i];
      th += `<tr>
        <td class="text-accent">v${i}</td>
        <td>(${fmt(p.model[0], 1)}, ${fmt(p.model[1], 1)}, ${fmt(p.model[2], 1)})</td>
        <td>(${fmt(p.clip[0], 2)}, ${fmt(p.clip[1], 2)}, ${fmt(p.clip[2], 2)}, ${fmt(p.clip[3], 2)})</td>
        <td>(${fmt(p.ndc[0], 2)}, ${fmt(p.ndc[1], 2)}, ${fmt(p.ndc[2], 2)})</td>
        <td>(${Math.round(p.screen[0])}, ${Math.round(p.screen[1])})</td>
      </tr>`;
    }
    th += '</tbody>';
    $('mvpTraceTable').innerHTML = th;
  }

  /* ==========================================================================
     LAB 2: 2D RASTERIZATION (BRESENHAM, CIRCLE, BARYCENTRIC TRIANGLE)
     ========================================================================== */
  const RAS_W = 32, RAS_H = 24;
  let rasMode = 'line';
  let rasDrag = null;
  let rasState = {
    line: [{ x: 3, y: 4 }, { x: 27, y: 18 }],
    circleCenter: { x: 16, y: 12 },
    radius: 8,
    tri: [
      { x: 16, y: 3, color: [251, 113, 133], name: 'A' },
      { x: 4, y: 20, color: [52, 211, 153], name: 'B' },
      { x: 28, y: 18, color: [56, 189, 248], name: 'C' }
    ]
  };

  function rasResetState() {
    rasState.line = [{ x: 3, y: 4 }, { x: 27, y: 18 }];
    rasState.circleCenter = { x: 16, y: 12 };
    rasState.radius = 8;
    $('rasRadius').value = 8;
    rasState.tri = [
      { x: 16, y: 3, color: [251, 113, 133], name: 'A' },
      { x: 4, y: 20, color: [52, 211, 153], name: 'B' },
      { x: 28, y: 18, color: [56, 189, 248], name: 'C' }
    ];
    renderRaster();
  }

  function renderRaster() {
    const canvas = $('rasCanvas');
    const ctx = canvas.getContext('2d');
    const cw = canvas.width / RAS_W, ch = canvas.height / RAS_H;

    // Background grid
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    $('rasCircleCard').style.display = rasMode === 'circle' ? '' : 'none';

    if (rasMode === 'line') {
      const [p0, p1] = rasState.line;
      const pts = E.bresenhamLine(p0.x, p0.y, p1.x, p1.y);
      $('rasTitle').textContent = `Bresenham Integer Line — (${p0.x},${p0.y}) → (${p1.x},${p1.y})`;
      $('rasCountTag').textContent = `${pts.length} px`;
      $('rasExtraTag').textContent = `Δx=${Math.abs(p1.x - p0.x)}, Δy=${Math.abs(p1.y - p0.y)}`;
      $('rasHint').textContent = 'Drag the cyan (start) or rose (end) pixel to see how the integer error term updates.';

      for (const p of pts) {
        if (p.x < 0 || p.y < 0 || p.x >= RAS_W || p.y >= RAS_H) continue;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.fillRect(p.x * cw + 1, p.y * ch + 1, cw - 2, ch - 2);
      }
      // Ideal continuous line overlay
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo((p0.x + 0.5) * cw, (p0.y + 0.5) * ch);
      ctx.lineTo((p1.x + 0.5) * cw, (p1.y + 0.5) * ch);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoints
      const drawHandle = (p, col, lbl) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc((p.x + 0.5) * cw, (p.y + 0.5) * ch, cw * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#060a11'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(lbl, (p.x + 0.5) * cw, (p.y + 0.5) * ch + 0.5);
      };
      drawHandle(p0, '#38bdf8', '0');
      drawHandle(p1, '#fb7185', '1');
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

      $('rasInfoBox').innerHTML = '<strong>Pure Integer Arithmetic:</strong> At each step <code>e2 = 2·err</code> decides horizontal vs vertical step with zero floating-point division.';
      let th = '<thead><tr><th>Step</th><th>(x, y)</th><th>err</th><th>2·err</th></tr></thead><tbody>';
      for (const p of pts.slice(0, 60)) {
        th += `<tr><td>${p.step}</td><td class="text-accent">(${p.x}, ${p.y})</td><td>${p.err}</td><td>${p.e2}</td></tr>`;
      }
      th += '</tbody>';
      $('rasTable').innerHTML = th;
    } else if (rasMode === 'circle') {
      const c = rasState.circleCenter;
      const r = Number($('rasRadius').value);
      rasState.radius = r;
      $('rasRadiusVal').textContent = r;
      $('rasRadiusTag').textContent = `r = ${r}`;
      const { pixels, steps } = E.midpointCircle(c.x, c.y, r);
      $('rasTitle').textContent = `Midpoint Circle — center (${c.x},${c.y}), r=${r}`;
      $('rasCountTag').textContent = `${pixels.length} px (8-way sym)`;
      $('rasExtraTag').textContent = `${steps.length} octant steps`;
      $('rasHint').textContent = 'Drag the amber center dot anywhere on the grid or adjust the radius slider.';

      for (const p of pixels) {
        if (p.x < 0 || p.y < 0 || p.x >= RAS_W || p.y >= RAS_H) continue;
        ctx.fillStyle = 'rgba(192, 132, 252, 0.72)';
        ctx.fillRect(p.x * cw + 1, p.y * ch + 1, cw - 2, ch - 2);
      }
      // Highlight first octant pixels
      for (const s of steps) {
        const ox = c.x + s.x, oy = c.y + s.y;
        if (ox >= 0 && oy >= 0 && ox < RAS_W && oy < RAS_H) {
          ctx.fillStyle = 'rgba(52, 211, 153, 0.9)';
          ctx.fillRect(ox * cw + 1, oy * ch + 1, cw - 2, ch - 2);
        }
      }
      // Ideal circle ring
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc((c.x + 0.5) * cw, (c.y + 0.5) * ch, r * cw, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc((c.x + 0.5) * cw, (c.y + 0.5) * ch, cw * 0.4, 0, Math.PI * 2); ctx.fill();

      $('rasInfoBox').innerHTML = '<strong>8-Way Octant Symmetry:</strong> Green pixels show the single computed octant; purple pixels are mirrored free via (±x, ±y) and (±y, ±x).';
      let th = '<thead><tr><th>Step</th><th>Offset (x, y)</th><th>Decision p</th></tr></thead><tbody>';
      for (const s of steps) {
        th += `<tr><td>${s.step}</td><td class="text-ok">(${s.x}, ${s.y})</td><td>${s.p}</td></tr>`;
      }
      th += '</tbody>';
      $('rasTable').innerHTML = th;
    } else {
      const [v0, v1, v2] = rasState.tri;
      const res = E.rasterizeTriangle(v0, v1, v2, RAS_W, RAS_H);
      $('rasTitle').textContent = 'Triangle Barycentric Rasterizer';
      $('rasCountTag').textContent = `${res.pixels.length} px inside`;
      $('rasExtraTag').textContent = `area×2 = ${res.area2.toFixed(1)}`;
      $('rasHint').textContent = 'Drag triangle vertices A (rose), B (emerald), or C (cyan). Colors interpolate via exact barycentric weights (w0, w1, w2).';

      // Draw bounding box
      const bb = res.bbox;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(bb.minX * cw, bb.minY * ch, (bb.maxX - bb.minX + 1) * cw, (bb.maxY - bb.minY + 1) * ch);
      ctx.setLineDash([]);

      for (const p of res.pixels) {
        ctx.fillStyle = `rgb(${p.r},${p.g},${p.b})`;
        ctx.fillRect(p.x * cw + 1, p.y * ch + 1, cw - 2, ch - 2);
      }

      // Triangle outline
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(v0.x * cw, v0.y * ch);
      ctx.lineTo(v1.x * cw, v1.y * ch);
      ctx.lineTo(v2.x * cw, v2.y * ch);
      ctx.closePath();
      ctx.stroke();

      for (const v of [v0, v1, v2]) {
        ctx.fillStyle = `rgb(${v.color[0]},${v.color[1]},${v.color[2]})`;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(v.x * cw, v.y * ch, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#060a11'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(v.name, v.x * cw, v.y * ch + 0.5);
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

      $('rasInfoBox').innerHTML = '<strong>Exact Edge-Function Test:</strong> Pixel center inside iff <code>w₀ ≥ 0, w₁ ≥ 0, w₂ ≥ 0</code> and <code>w₀+w₁+w₂ = 1</code>. Yellow box = raster bounding box.';
      let th = '<thead><tr><th>Pixel</th><th>(w₀, w₁, w₂)</th><th>RGB</th></tr></thead><tbody>';
      for (const p of res.pixels.slice(0, 45)) {
        th += `<tr><td>(${p.x},${p.y})</td><td>(${p.w0.toFixed(2)}, ${p.w1.toFixed(2)}, ${p.w2.toFixed(2)})</td><td style="color:rgb(${p.r},${p.g},${p.b})">${p.r},${p.g},${p.b}</td></tr>`;
      }
      th += '</tbody>';
      $('rasTable').innerHTML = th;
    }

    // Draw subtle grid lines
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= RAS_W; x++) { ctx.beginPath(); ctx.moveTo(x * cw, 0); ctx.lineTo(x * cw, canvas.height); ctx.stroke(); }
    for (let y = 0; y <= RAS_H; y++) { ctx.beginPath(); ctx.moveTo(0, y * ch); ctx.lineTo(canvas.width, y * ch); ctx.stroke(); }
  }

  function rasPointerDown(ev) {
    const canvas = $('rasCanvas');
    const pt = canvasCoords(canvas, ev);
    const gx = pt.x / (canvas.width / RAS_W);
    const gy = pt.y / (canvas.height / RAS_H);
    const dist = (a, b) => Math.hypot(a.x - gx, a.y - gy);
    if (rasMode === 'line') {
      const d0 = dist(rasState.line[0]), d1 = dist(rasState.line[1]);
      rasDrag = d0 < d1 ? { type: 'line', idx: 0 } : { type: 'line', idx: 1 };
    } else if (rasMode === 'circle') {
      rasDrag = { type: 'circle' };
    } else {
      let best = 0, bestD = Infinity;
      rasState.tri.forEach((v, i) => { const d = dist(v); if (d < bestD) { bestD = d; best = i; } });
      rasDrag = { type: 'tri', idx: best };
    }
    rasPointerMove(ev);
  }

  function rasPointerMove(ev) {
    if (!rasDrag) return;
    const canvas = $('rasCanvas');
    const pt = canvasCoords(canvas, ev);
    const gx = E.clamp(Math.floor(pt.x / (canvas.width / RAS_W)), 0, RAS_W - 1);
    const gy = E.clamp(Math.floor(pt.y / (canvas.height / RAS_H)), 0, RAS_H - 1);
    if (rasDrag.type === 'line') {
      rasState.line[rasDrag.idx] = { x: gx, y: gy };
    } else if (rasDrag.type === 'circle') {
      rasState.circleCenter = { x: gx, y: gy };
    } else {
      rasState.tri[rasDrag.idx].x = gx + 0.5;
      rasState.tri[rasDrag.idx].y = gy + 0.5;
    }
    renderRaster();
  }

  /* ==========================================================================
     LAB 3: LIVE CPU MINI RAYTRACER
     ========================================================================== */
  function renderRaytracer() {
    const presetId = $('rayPreset').value;
    const preset = E.RAY_PRESETS[presetId] || E.RAY_PRESETS.classic;
    const [rw, rh] = $('rayRes').value.split('x').map(Number);
    const maxDepth = Number($('rayDepth').value);
    const fov = Number($('rayFov').value);
    const lx = Number($('rayLx').value);
    const ly = Number($('rayLy').value);
    const lz = Number($('rayLz').value);

    $('rayDepthVal').textContent = maxDepth;
    $('rayFovVal').textContent = `${fov}°`;
    $('rayLxVal').textContent = lx.toFixed(1);
    $('rayLyVal').textContent = ly.toFixed(1);
    $('rayLzVal').textContent = lz.toFixed(1);
    $('raySceneTitle').textContent = `${preset.name} (${rw}×${rh})`;

    const canvas = $('rayCanvas');
    if (canvas.width !== rw || canvas.height !== rh) {
      canvas.width = rw;
      canvas.height = rh;
    }
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(rw, rh);
    const res = E.renderRaytracerScene({
      preset: presetId, width: rw, height: rh, maxDepth, fov,
      lightPos: [lx, ly, lz], buffer: img.data
    });
    ctx.putImageData(img, 0, 0);

    $('rayTimeTag').textContent = `${res.ms.toFixed(1)} ms`;
    $('rayKpiMs').textContent = `${res.ms.toFixed(1)} ms`;
    $('rayKpiTotal').textContent = res.totalRays.toLocaleString();
    $('rayKpiPrim').textContent = res.primaryRays.toLocaleString();
    $('rayKpiBounces').textContent = res.bounces.toLocaleString();
  }

  /* ==========================================================================
     LAB 4: PHONG, BLINN-PHONG & PBR LIGHTING
     ========================================================================== */
  let lightMode = 'pbr';

  function renderLighting() {
    const hex = $('lightAlbedo').value;
    const rgb = E.hexToRgb(hex) || [56, 142, 248];
    const albedoLinear = [E.srgbToLinear(rgb[0] / 255), E.srgbToLinear(rgb[1] / 255), E.srgbToLinear(rgb[2] / 255)];
    const az = Number($('lightAz').value) * E.DEG;
    const el = Number($('lightEl').value) * E.DEG;
    const shininess = Number($('lightShin').value);
    const roughness = Number($('lightRough').value);
    const metallic = Number($('lightMetal').value);

    $('lightAzVal').textContent = `${$('lightAz').value}°`;
    $('lightElVal').textContent = `${$('lightEl').value}°`;
    $('lightShinVal').textContent = shininess;
    $('lightRoughVal').textContent = roughness.toFixed(2);
    $('lightMetalVal').textContent = metallic.toFixed(2);

    const names = {
      lambert: 'Lambertian Diffuse Sphere',
      phong: 'Phong Specular Sphere (R·V)',
      blinn: 'Blinn-Phong Specular Sphere (N·H)',
      pbr: 'Cook-Torrance PBR Sphere (GGX / Smith / Schlick)'
    };
    const eqs = {
      lambert: '<code>L = albedo · (ambient + max(0, N·L))</code>',
      phong: '<code>L = albedo · (a + N·L) + max(0, R·V)^shininess</code>',
      blinn: '<code>H = normalize(L+V); L = albedo·(a+N·L) + max(0, N·H)^(2.2s)</code>',
      pbr: '<code>f = kD·(albedo/π) + (D·G·F) / (4·(N·L)·(N·V))</code>'
    };
    $('lightTitle').textContent = names[lightMode];
    $('lightEqNote').innerHTML = eqs[lightMode];

    const F0r = E.mix(0.04, albedoLinear[0], metallic);
    const F0g = E.mix(0.04, albedoLinear[1], metallic);
    const F0b = E.mix(0.04, albedoLinear[2], metallic);
    $('lightF0Tag').textContent = `F₀ = (${F0r.toFixed(2)}, ${F0g.toFixed(2)}, ${F0b.toFixed(2)})`;

    const l = E.vec3.normalize([Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)]);
    const v = [0, 0, 1];
    const opts = { albedoLinear, shininess, roughness, metallic };

    const canvas = $('lightCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const img = ctx.createImageData(w, h);
    const cx = w * 0.5, cy = h * 0.5, rad = Math.min(w, h) * 0.42;

    for (let y = 0; y < h; y++) {
      const dy = -(y - cy) / rad;
      for (let x = 0; x < w; x++) {
        const dx = (x - cx) / rad;
        const r2 = dx * dx + dy * dy;
        const idx = (y * w + x) * 4;
        if (r2 <= 1.0) {
          const dz = Math.sqrt(1 - r2);
          const n = [dx, dy, dz];
          const col = E.evalLightingModel(lightMode, n, l, v, opts);
          img.data[idx] = Math.round(E.linearToSrgb(col[0]) * 255);
          img.data[idx + 1] = Math.round(E.linearToSrgb(col[1]) * 255);
          img.data[idx + 2] = Math.round(E.linearToSrgb(col[2]) * 255);
          img.data[idx + 3] = 255;
        } else {
          // subtle radial halo background
          const g = Math.max(0, 1 - Math.sqrt(r2) * 0.65);
          img.data[idx] = Math.round(8 + g * 12);
          img.data[idx + 1] = Math.round(12 + g * 18);
          img.data[idx + 2] = Math.round(18 + g * 28);
          img.data[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Draw BRDF polar lobe SVG
    const lobe = E.computeBrdfLobe(lightMode, opts);
    const sx = 190, sy = 165, maxR = 132;
    let svg = `<line x1="25" y1="${sy}" x2="355" y2="${sy}" stroke="#334155" stroke-width="1.5"/>`;
    // Polar arcs
    for (const f of [0.33, 0.66, 1.0]) {
      svg += `<path d="M ${sx - maxR * f} ${sy} A ${maxR * f} ${maxR * f} 0 0 1 ${sx + maxR * f} ${sy}" fill="none" stroke="#1e293b" stroke-dasharray="3 3"/>`;
    }
    // Normal vector N
    svg += `<line x1="${sx}" y1="${sy}" x2="${sx}" y2="${sy - maxR - 6}" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    svg += `<text x="${sx + 4}" y="${sy - maxR + 4}" fill="#94a3b8" font-size="10" font-family="monospace">N</text>`;
    // Light vector L (+31.5 deg)
    const lr = lobe.lightDeg * E.DEG;
    svg += `<line x1="${sx}" y1="${sy}" x2="${sx + Math.sin(lr) * (maxR + 6)}" y2="${sy - Math.cos(lr) * (maxR + 6)}" stroke="#fbbf24" stroke-width="2"/>`;
    svg += `<text x="${sx + Math.sin(lr) * (maxR + 10) + 2}" y="${sy - Math.cos(lr) * (maxR + 10)}" fill="#fbbf24" font-size="10" font-family="monospace">L</text>`;
    // Lobe curve
    const poly = lobe.pts.map(p => {
      const rNorm = (p.val / lobe.maxVal) * (maxR - 8);
      return `${(sx + Math.sin(p.rad) * rNorm).toFixed(1)},${(sy - Math.cos(p.rad) * rNorm).toFixed(1)}`;
    }).join(' ');
    svg += `<polygon points="${sx},${sy} ${poly} ${sx},${sy}" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2"/>`;
    $('brdfSvg').innerHTML = svg;
  }

  /* ==========================================================================
     LAB 5: Z-BUFFER & PORTER-DUFF ALPHA BLENDING
     ========================================================================== */
  let depthMode = 'zbuffer';
  let depthOrders = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
  let depthOrderIdx = 0;
  let blendMode = 'srcOver';

  function renderDepth() {
    const showDepth = $('depthShowMap').checked;
    const order = depthOrders[depthOrderIdx];
    const canvas = $('depthCanvas');
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(canvas.width, canvas.height);
    const res = E.rasterizeDepthScene({
      width: canvas.width, height: canvas.height,
      mode: depthMode, showDepth, order, buffer: img.data
    });
    ctx.putImageData(img, 0, 0);

    $('depthTitle').textContent = showDepth
      ? 'Depth Buffer Visualization (Brighter = Closer)'
      : (depthMode === 'zbuffer' ? 'Cyclic Triad — Z-Buffer Active (Exact)' : "Cyclic Triad — Painter's Algorithm (Broken!)");
    $('depthOrderTag').textContent = `Order: ${order.join(' → ')}`;
    $('depthStats').textContent = `${res.zTests.toLocaleString()} tests · ${res.zPasses.toLocaleString()} writes · ${res.overdrawPixels.toLocaleString()} overdraw px`;
  }

  function renderBlend() {
    const sRgb = E.hexToRgb($('blendSrcCol').value) || [56, 189, 248];
    const dRgb = E.hexToRgb($('blendDstCol').value) || [251, 113, 133];
    const sa = Number($('blendSrcA').value);
    const da = Number($('blendDstA').value);
    $('blendSrcAVal').textContent = sa.toFixed(2);
    $('blendDstAVal').textContent = da.toFixed(2);

    const src = { r: sRgb[0] / 255, g: sRgb[1] / 255, b: sRgb[2] / 255, a: sa };
    const dst = { r: dRgb[0] / 255, g: dRgb[1] / 255, b: dRgb[2] / 255, a: da };
    const out = E.blendPorterDuff(src, dst, blendMode);

    $('blendDstBox').style.background = `rgba(${dRgb[0]},${dRgb[1]},${dRgb[2]},${da})`;
    $('blendSrcBox').style.background = `rgba(${sRgb[0]},${sRgb[1]},${sRgb[2]},${sa})`;
    $('blendOutBox').style.background = `rgba(${Math.round(out.r * 255)},${Math.round(out.g * 255)},${Math.round(out.b * 255)},${out.a})`;
    $('blendModeTag').textContent = blendMode;

    const formulas = {
      srcOver: `a_out = α_s + α_d(1 − α_s) = ${out.a.toFixed(3)}\nC_out = (C_s·α_s + C_d·α_d(1 − α_s)) / a_out`,
      multiply: `C_out = mix(C_d, C_s · C_d, α_s)   (darkens shadows / tinting)`,
      screen: `C_out = mix(C_d, 1 − (1−C_s)(1−C_d), α_s)   (soft glow / brighten)`,
      additive: `C_out = min(1, C_d + C_s · α_s)   (sparks, lasers, fire, bloom)`
    };
    $('blendFormulaBox').textContent = `${formulas[blendMode]}\nResult RGBA: (${Math.round(out.r * 255)}, ${Math.round(out.g * 255)}, ${Math.round(out.b * 255)}, ${out.a.toFixed(2)})`;
  }

  /* ==========================================================================
     LAB 6: BÉZIER CURVES & SPLINES EDITOR
     ========================================================================== */
  let bezMode = 'cubic';
  let bezPts = [
    { x: 75, y: 315 },
    { x: 180, y: 60 },
    { x: 465, y: 70 },
    { x: 565, y: 315 }
  ];
  let bezDragIdx = -1;
  let bezAnim = null;
  let bezDir = 1;

  function bezStop() {
    if (bezAnim) { cancelAnimationFrame(bezAnim); bezAnim = null; }
    $('bezPlay').innerHTML = '&#9654; Animate t';
  }

  function bezTogglePlay() {
    if (bezAnim) { bezStop(); return; }
    $('bezPlay').innerHTML = '&#10074;&#10074; Pause';
    let last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      let t = Number($('bezT').value) + bezDir * dt * 0.36;
      if (t >= 1) { t = 1; bezDir = -1; }
      if (t <= 0) { t = 0; bezDir = 1; }
      $('bezT').value = t.toFixed(3);
      renderBezier();
      bezAnim = requestAnimationFrame(tick);
    };
    bezAnim = requestAnimationFrame(tick);
  }

  function renderBezier() {
    const t = Number($('bezT').value);
    $('bezTVal').textContent = t.toFixed(2);
    $('bezTTag').textContent = `t = ${t.toFixed(2)}`;

    const pts = bezMode === 'quad' ? bezPts.slice(0, 3) : bezPts;
    const titles = {
      quad: 'Quadratic Bézier — 3 Control Points',
      cubic: 'Cubic Bézier — de Casteljau Construction',
      catmull: 'Catmull-Rom Spline (Passes Through P1 & P2)'
    };
    $('bezTitle').textContent = titles[bezMode];

    let svg = '';
    // Subtle grid
    for (let x = 40; x < 640; x += 40) svg += `<line x1="${x}" y1="0" x2="${x}" y2="390" stroke="#131b27" stroke-width="1"/>`;
    for (let y = 40; y < 390; y += 40) svg += `<line x1="0" y1="${y}" x2="640" y2="${y}" stroke="#131b27" stroke-width="1"/>`;

    // Control polygon
    const polyPts = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    svg += `<polyline points="${polyPts}" fill="none" stroke="#475569" stroke-width="1.5" stroke-dasharray="5 4"/>`;

    // Sample full curve
    const samples = [];
    for (let i = 0; i <= 80; i++) {
      const u = i / 80;
      const p = bezMode === 'catmull'
        ? E.catmullRomPoint(pts[0], pts[1], pts[2], pts[3], u)
        : E.bernsteinBezier(pts, u);
      samples.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    svg += `<polyline points="${samples.join(' ')}" fill="none" stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round"/>`;

    let activePt = null;
    if (bezMode === 'catmull') {
      activePt = E.catmullRomPoint(pts[0], pts[1], pts[2], pts[3], t);
      svg += `<circle cx="${activePt.x}" cy="${activePt.y}" r="7" fill="#fbbf24" stroke="#fff" stroke-width="2"/>`;
    } else {
      const dc = E.deCasteljau(pts, t);
      activePt = dc.point;
      const levelCols = ['#475569', '#34d399', '#c084fc', '#fbbf24'];
      for (let li = 1; li < dc.levels.length; li++) {
        const lvl = dc.levels[li];
        const col = levelCols[li % levelCols.length];
        if (lvl.length > 1) {
          svg += `<polyline points="${lvl.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="1.8" opacity="0.9"/>`;
        }
        for (const p of lvl) {
          const isFinal = li === dc.levels.length - 1;
          svg += `<circle cx="${p.x}" cy="${p.y}" r="${isFinal ? 7.5 : 4}" fill="${col}" ${isFinal ? 'stroke="#fff" stroke-width="2"' : ''}/>`;
        }
      }
    }

    // Draggable handles
    const hCols = ['#38bdf8', '#fb7185', '#34d399', '#c084fc'];
    pts.forEach((p, i) => {
      svg += `<g class="bez-handle" data-idx="${i}">
        <circle cx="${p.x}" cy="${p.y}" r="11" fill="#0b1220" stroke="${hCols[i]}" stroke-width="2.6"/>
        <text x="${p.x}" y="${p.y + 4}" text-anchor="middle" fill="#f8fafc" font-size="10.5" font-weight="700" font-family="monospace">P${i}</text>
      </g>`;
    });
    $('bezSvg').innerHTML = svg;

    // Bernstein weights bars
    if (bezMode !== 'catmull') {
      const b = E.bernsteinBezier(pts, t);
      $('bezWeights').innerHTML = b.weights.map((w, i) => `
        <div class="bar-row">
          <span class="bar-label" style="width:46px;color:${hCols[i]}">B${i}(t)</span>
          <div class="bar-track"><div class="bar-fill" style="width:${(w * 100).toFixed(1)}%;background:${hCols[i]}"></div></div>
          <span class="bar-val" style="width:58px">${w.toFixed(3)}</span>
        </div>`).join('');
    } else {
      $('bezWeights').innerHTML = '<p class="small muted" style="margin:0;">Catmull-Rom interpolates directly between <strong>P1</strong> (t=0) and <strong>P2</strong> (t=1), using P0 and P3 to define smooth entry/exit tangents.</p>';
    }

    // Coordinates table
    let th = '<thead><tr><th>Point</th><th>X</th><th>Y</th></tr></thead><tbody>';
    pts.forEach((p, i) => {
      th += `<tr><td style="color:${hCols[i]}">P${i}</td><td>${Math.round(p.x)}</td><td>${Math.round(p.y)}</td></tr>`;
    });
    th += `<tr><td class="text-warn"><strong>B(${t.toFixed(2)})</strong></td><td><strong>${activePt.x.toFixed(1)}</strong></td><td><strong>${activePt.y.toFixed(1)}</strong></td></tr>`;
    th += '</tbody>';
    $('bezTable').innerHTML = th;
  }

  /* ==========================================================================
     LAB 7: COLOR SPACES, GAMMA & sRGB
     ========================================================================== */
  function renderColor() {
    const r = E.clamp(Math.round(Number($('colR').value) || 0), 0, 255);
    const g = E.clamp(Math.round(Number($('colG').value) || 0), 0, 255);
    const b = E.clamp(Math.round(Number($('colB').value) || 0), 0, 255);
    const c = E.convertColorFromRgb(r, g, b);

    $('colHex').value = c.hex;
    $('colPicker').value = c.hex;
    $('colSwatch').style.background = c.hex;

    const roundTrip = E.oklchToRgb(c.oklch.L, c.oklch.C, c.oklch.H);
    $('colGamutTag').textContent = roundTrip.outOfGamut ? 'Clipped to sRGB' : 'In sRGB Gamut';

    $('colReadouts').innerHTML = `
      <div><span>HEX</span><code>${c.hex.toUpperCase()}</code></div>
      <div><span>sRGB (0..255)</span><code>rgb(${c.rgb.join(', ')})</code></div>
      <div><span>Linear RGB (0..1)</span><code>(${c.linear.map(v => v.toFixed(4)).join(', ')})</code></div>
      <div><span>HSL</span><code>hsl(${c.hsl.h.toFixed(1)}°, ${c.hsl.s.toFixed(1)}%, ${c.hsl.l.toFixed(1)}%)</code></div>
      <div><span>HSV</span><code>hsv(${c.hsv.h.toFixed(1)}°, ${c.hsv.s.toFixed(1)}%, ${c.hsv.v.toFixed(1)}%)</code></div>
      <div><span>OKLCH</span><code>oklch(${(c.oklch.L * 100).toFixed(1)}% ${c.oklch.C.toFixed(4)} ${c.oklch.H.toFixed(1)}°)</code></div>
    `;

    // Gamma curve SVG
    const padL = 38, padB = 26, padT = 16, padR = 16;
    const gw = 420 - padL - padR, gh = 230 - padT - padB;
    const px = (x) => padL + x * gw;
    const py = (y) => padT + (1 - y) * gh;

    let gSvg = '';
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      gSvg += `<line x1="${px(f)}" y1="${py(0)}" x2="${px(f)}" y2="${py(1)}" stroke="#1e293b" stroke-width="1"/>`;
      gSvg += `<line x1="${px(0)}" y1="${py(f)}" x2="${px(1)}" y2="${py(f)}" stroke="#1e293b" stroke-width="1"/>`;
      gSvg += `<text x="${px(f)}" y="${py(0) + 15}" text-anchor="middle" fill="#64748b" font-size="9.5" font-family="monospace">${f}</text>`;
      gSvg += `<text x="${px(0) - 6}" y="${py(f) + 3}" text-anchor="end" fill="#64748b" font-size="9.5" font-family="monospace">${f}</text>`;
    }
    // Linear identity line
    gSvg += `<line x1="${px(0)}" y1="${py(0)}" x2="${px(1)}" y2="${py(1)}" stroke="#64748b" stroke-dasharray="4 4" stroke-width="1.4"/>`;
    // x^2.2 approx curve
    const powPts = [], iecPts = [];
    for (let i = 0; i <= 60; i++) {
      const x = i / 60;
      powPts.push(`${px(x).toFixed(1)},${py(Math.pow(x, 2.2)).toFixed(1)}`);
      iecPts.push(`${px(x).toFixed(1)},${py(E.srgbToLinear(x)).toFixed(1)}`);
    }
    gSvg += `<polyline points="${powPts.join(' ')}" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="5 3"/>`;
    gSvg += `<polyline points="${iecPts.join(' ')}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`;
    // Highlight 0.5 -> 0.214
    const midY = E.srgbToLinear(0.5);
    gSvg += `<line x1="${px(0.5)}" y1="${py(0)}" x2="${px(0.5)}" y2="${py(midY)}" stroke="#fb7185" stroke-dasharray="3 2"/>`;
    gSvg += `<line x1="${px(0)}" y1="${py(midY)}" x2="${px(0.5)}" y2="${py(midY)}" stroke="#fb7185" stroke-dasharray="3 2"/>`;
    gSvg += `<circle cx="${px(0.5)}" cy="${py(midY)}" r="4.5" fill="#fb7185"/>`;
    gSvg += `<text x="${px(0.5) + 7}" y="${py(midY) + 4}" fill="#fda4af" font-size="10" font-family="monospace">(0.5, ${midY.toFixed(3)})</text>`;
    gSvg += `<text x="${padL + 8}" y="${padT + 14}" fill="#38bdf8" font-size="10" font-family="monospace">— IEC 61966-2-1</text>`;
    gSvg += `<text x="${padL + 8}" y="${padT + 27}" fill="#fbbf24" font-size="10" font-family="monospace">-- x^2.2 approx</text>`;
    $('gammaSvg').innerHTML = gSvg;

    // Gradient strips
    const rgbA = E.hexToRgb($('gradA').value) || [255, 34, 34];
    const rgbB = E.hexToRgb($('gradB').value) || [0, 238, 85];
    const drawStrip = (elId, mode) => {
      const cols = E.blendGradient(rgbA, rgbB, 32, mode);
      $(elId).innerHTML = cols.map(p => `<div style="background:rgb(${p[0]},${p[1]},${p[2]})"></div>`).join('');
    };
    drawStrip('gradSrgb', 'srgb');
    drawStrip('gradLinear', 'linear');
    drawStrip('gradOklch', 'oklch');
  }

  /* ==========================================================================
     LAB 8: FRAGMENT SHADER SANDBOX
     ========================================================================== */
  let shCompiled = null;
  let shRaf = null;
  let shPlaying = true;
  let shTime = 0;
  let shLastFrame = 0;
  let shImgData = null;

  function shLoadPreset(id) {
    const p = E.SHADER_PRESETS[id] || E.SHADER_PRESETS.plasma;
    $('shTitle').textContent = p.name;
    $('shEditor').value = p.code;
    $('shGlsl').textContent = p.glsl;
    shCompileAndApply();
  }

  function shCompileAndApply() {
    const res = E.compileShader($('shEditor').value);
    if (!res.ok) {
      $('shStatus').innerHTML = `<span class="text-err">Compile Error: ${esc(res.error)}</span>`;
      toast(`Shader error: ${res.error}`, 'err');
      return false;
    }
    shCompiled = res.fn;
    $('shStatus').innerHTML = '<span class="text-ok">Compiled OK — running live per pixel.</span>';
    shRenderOnce();
    return true;
  }

  function shRenderOnce() {
    if (!shCompiled) return;
    const canvas = $('shCanvas');
    const ctx = canvas.getContext('2d');
    if (!shImgData || shImgData.width !== canvas.width || shImgData.height !== canvas.height) {
      shImgData = ctx.createImageData(canvas.width, canvas.height);
    }
    try {
      E.runShaderFrame(shCompiled, shImgData.data, canvas.width, canvas.height, shTime);
      ctx.putImageData(shImgData, 0, 0);
    } catch (err) {
      $('shStatus').innerHTML = `<span class="text-err">Runtime Error: ${esc(err.message)}</span>`;
      shStop();
    }
  }

  function shStop() {
    if (shRaf) { cancelAnimationFrame(shRaf); shRaf = null; }
    shPlaying = false;
    $('shPlay').innerHTML = '&#9654; Play';
  }

  function shStart() {
    if (shRaf) return;
    if (!shCompiled) shLoadPreset($('shPreset').value);
    shPlaying = true;
    $('shPlay').innerHTML = '&#10074;&#10074; Pause';
    shLastFrame = performance.now();
    let fpsAccum = 0, fpsFrames = 0;
    const tick = (now) => {
      if (activeView !== 'shader') { shStop(); return; }
      const dt = Math.min(0.08, (now - shLastFrame) / 1000);
      shLastFrame = now;
      shTime += dt;
      shRenderOnce();
      fpsAccum += dt; fpsFrames++;
      if (fpsAccum >= 0.45) {
        $('shFpsTag').textContent = `${Math.round(fpsFrames / fpsAccum)} FPS`;
        fpsAccum = 0; fpsFrames = 0;
      }
      shRaf = requestAnimationFrame(tick);
    };
    shRaf = requestAnimationFrame(tick);
  }

  /* ==========================================================================
     MODALS: TUTORIAL, REFERENCE & COMMAND PALETTE
     ========================================================================== */
  const TUT_STORAGE_KEY = 'gfx_studio_tut_done_v1';
  let tutIdx = 0;
  let tutDone = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(TUT_STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) tutDone = new Set(saved);
  } catch (_) {}

  function saveTutDone() {
    try { localStorage.setItem(TUT_STORAGE_KEY, JSON.stringify([...tutDone])); } catch (_) {}
  }

  function renderTut() {
    const list = window.GFX_TUTORIAL || [];
    const lesson = list[tutIdx] || list[0];
    if (!lesson) return;
    $('tutMeta').textContent = `${tutIdx + 1} / ${list.length}`;
    const pct = Math.round((tutDone.size / Math.max(1, list.length)) * 100);
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgText').textContent = `${tutDone.size} / ${list.length} done`;

    $('tutNavList').innerHTML = list.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-tut="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(l.title)}${tutDone.has(l.id) ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)}</span>
      </button>`).join('');

    const checked = tutDone.has(lesson.id) ? 'checked' : '';
    $('tutContent').innerHTML = `
      <span class="tag ${lesson.level === 'Beginner' ? 'ok' : (lesson.level === 'Intermediate' ? 'indigo' : 'purple')}">${esc(lesson.level)}</span>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.html}
      <div class="tut-done-bar">
        <label class="check-row"><input type="checkbox" id="tutMarkDone" ${checked} /> Mark lesson complete</label>
        <span class="small muted">Lab: <code>${esc(LAB_NAMES[lesson.lab] || lesson.lab)}</code></span>
      </div>`;
    $('tutContent').scrollTop = 0;

    $('tutMarkDone').addEventListener('change', (ev) => {
      if (ev.target.checked) tutDone.add(lesson.id); else tutDone.delete(lesson.id);
      saveTutDone();
      renderTut();
    });
    $('tutPrev').disabled = tutIdx === 0;
    $('tutNext').disabled = tutIdx === list.length - 1;
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
  }
  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  function renderRef(query = '') {
    const q = query.trim().toLowerCase();
    const sections = window.GFX_REFERENCE || [];
    let html = '', totalRows = 0;
    for (const sec of sections) {
      const matched = sec.rows.filter(r => !q || sec.section.toLowerCase().includes(q) || r.some(c => c.toLowerCase().includes(q)));
      if (!matched.length) continue;
      totalRows += matched.length;
      html += `<div><h3 class="ref-section-title">${esc(sec.section)}</h3>
        <div class="table-wrap"><table class="mono-table">
          <thead><tr>${sec.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${matched.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div></div>`;
    }
    $('refBody').innerHTML = html || '<p class="muted">No matching entries.</p>';
    $('refCount').textContent = `${totalRows} entries`;
  }

  function renderPalette(query = '') {
    const q = query.trim().toLowerCase();
    const items = [
      ...LAB_IDS.map((id, i) => ({ cat: `LAB ${i + 1}`, label: LAB_NAMES[id], action: () => switchView(id) })),
      { cat: 'MODAL', label: 'Open Quick Reference (? Ref)', action: () => { openModal('refModal'); renderRef(); $('refSearch').focus({ preventScroll: true }); } },
      ...(window.GFX_TUTORIAL || []).map((l, i) => ({ cat: `LESSON ${i + 1}`, label: l.title, action: () => { tutIdx = i; renderTut(); openModal('tutModal'); } }))
    ];
    const filtered = items.filter(it => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q));
    $('palList').innerHTML = filtered.slice(0, 24).map((it, i) => `
      <button class="pal-item ${i === 0 ? 'active' : ''}" data-pal="${i}">
        <span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span>
      </button>`).join('');
    $('palList').querySelectorAll('[data-pal]').forEach((btn, i) => {
      btn.addEventListener('click', () => { closeModal('palModal'); filtered[i].action(); });
    });
  }

  /* ==========================================================================
     EVENT WIRING
     ========================================================================== */
  function bindEvents() {
    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

    // Topbar modals
    $('btnTutorial').addEventListener('click', () => { renderTut(); openModal('tutModal'); });
    $('btnRef').addEventListener('click', () => { renderRef(); openModal('refModal'); $('refSearch').focus({ preventScroll: true }); });
    $('btnPalette').addEventListener('click', () => { $('palInput').value = ''; renderPalette(''); openModal('palModal'); $('palInput').focus({ preventScroll: true }); });

    document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => closeModal(btn.dataset.close)));
    document.querySelectorAll('.modal-backdrop').forEach(bd => bd.addEventListener('click', (ev) => { if (ev.target === bd) bd.classList.add('hidden'); }));

    // Tutorial controls
    $('tutNavList').addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-tut]');
      if (!btn) return;
      tutIdx = Number(btn.dataset.tut);
      renderTut();
    });
    $('tutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTut(); } });
    $('tutNext').addEventListener('click', () => { if (tutIdx < (window.GFX_TUTORIAL.length - 1)) { tutIdx++; renderTut(); } });
    $('tutOpenLab').addEventListener('click', () => {
      const l = window.GFX_TUTORIAL[tutIdx];
      closeModal('tutModal');
      if (l && l.lab) switchView(l.lab);
    });
    $('tutResetProg').addEventListener('click', () => { tutDone.clear(); saveTutDone(); renderTut(); toast('Tutorial progress reset', 'warn'); });

    $('refSearch').addEventListener('input', (ev) => renderRef(ev.target.value));
    $('palInput').addEventListener('input', (ev) => renderPalette(ev.target.value));

    // Lab 1: MVP
    ['mvpMesh', 'mvpProj', 'mvpCull', 'mvpFill', 'mvpLabels', 'mvpFov', 'mvpCamDist', 'mvpRx', 'mvpRy', 'mvpRz', 'mvpScale', 'mvpYaw', 'mvpPitch', 'mvpTx', 'mvpTy'].forEach(id => {
      $(id).addEventListener('input', renderMVP);
      $(id).addEventListener('change', renderMVP);
    });
    document.querySelectorAll('[data-mat]').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('[data-mat]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mvpMatMode = btn.dataset.mat;
      renderMVP();
    }));
    $('mvpSpin').addEventListener('click', mvpToggleSpin);
    $('mvpReset').addEventListener('click', () => {
      mvpStop();
      $('mvpMesh').value = 'cube'; $('mvpProj').value = 'perspective';
      $('mvpFov').value = 55; $('mvpCamDist').value = 4.8;
      $('mvpRx').value = 20; $('mvpRy').value = 35; $('mvpRz').value = 0; $('mvpScale').value = 1;
      $('mvpYaw').value = 0; $('mvpPitch').value = 18; $('mvpTx').value = 0; $('mvpTy').value = 0;
      renderMVP();
    });

    // Lab 2: Rasterization
    document.querySelectorAll('[data-ras]').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('[data-ras]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      rasMode = btn.dataset.ras;
      renderRaster();
    }));
    $('rasRadius').addEventListener('input', renderRaster);
    $('rasReset').addEventListener('click', rasResetState);
    $('rasCanvas').addEventListener('pointerdown', rasPointerDown);
    window.addEventListener('pointermove', rasPointerMove);
    window.addEventListener('pointerup', () => { rasDrag = null; });

    // Lab 3: Raytracer
    $('rayPreset').addEventListener('change', () => {
      const p = E.RAY_PRESETS[$('rayPreset').value] || E.RAY_PRESETS.classic;
      $('rayLx').value = p.defaultLight[0];
      $('rayLy').value = p.defaultLight[1];
      $('rayLz').value = p.defaultLight[2];
      renderRaytracer();
    });
    ['rayRes', 'rayDepth', 'rayFov', 'rayLx', 'rayLy', 'rayLz'].forEach(id => {
      $(id).addEventListener('change', renderRaytracer);
    });
    $('rayRenderBtn').addEventListener('click', () => { renderRaytracer(); toast('Raytraced frame updated'); });

    // Lab 4: Lighting
    document.querySelectorAll('[data-lmode]').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('[data-lmode]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      lightMode = btn.dataset.lmode;
      renderLighting();
    }));
    ['lightAlbedo', 'lightAz', 'lightEl', 'lightShin', 'lightRough', 'lightMetal'].forEach(id => $(id).addEventListener('input', renderLighting));
    $('matGold').addEventListener('click', () => { $('lightAlbedo').value = '#f5c542'; $('lightMetal').value = 1.0; $('lightRough').value = 0.22; renderLighting(); });
    $('matChrome').addEventListener('click', () => { $('lightAlbedo').value = '#dbe4ee'; $('lightMetal').value = 1.0; $('lightRough').value = 0.12; renderLighting(); });
    $('matPlastic').addEventListener('click', () => { $('lightAlbedo').value = '#38bdf8'; $('lightMetal').value = 0.0; $('lightRough').value = 0.34; renderLighting(); });
    $('matRubber').addEventListener('click', () => { $('lightAlbedo').value = '#fb7185'; $('lightMetal').value = 0.0; $('lightRough').value = 0.86; renderLighting(); });

    // Lab 5: Depth & Blending
    document.querySelectorAll('[data-dmode]').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('[data-dmode]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      depthMode = btn.dataset.dmode;
      renderDepth();
    }));
    $('depthShowMap').addEventListener('change', renderDepth);
    $('depthCycleBtn').addEventListener('click', () => {
      depthOrderIdx = (depthOrderIdx + 1) % depthOrders.length;
      renderDepth();
    });
    document.querySelectorAll('[data-bmode]').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('[data-bmode]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      blendMode = btn.dataset.bmode;
      renderBlend();
    }));
    ['blendSrcCol', 'blendSrcA', 'blendDstCol', 'blendDstA'].forEach(id => $(id).addEventListener('input', renderBlend));

    // Lab 6: Bézier
    document.querySelectorAll('[data-bez]').forEach(btn => btn.addEventListener('click', () => {
      document.querySelectorAll('[data-bez]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      bezMode = btn.dataset.bez;
      renderBezier();
    }));
    $('bezT').addEventListener('input', renderBezier);
    $('bezPlay').addEventListener('click', bezTogglePlay);
    $('bezReset').addEventListener('click', () => {
      bezStop();
      bezPts = [{ x: 75, y: 315 }, { x: 180, y: 60 }, { x: 465, y: 70 }, { x: 565, y: 315 }];
      $('bezT').value = 0.5;
      renderBezier();
    });
    const bezSvg = $('bezSvg');
    bezSvg.addEventListener('pointerdown', (ev) => {
      const h = ev.target.closest('.bez-handle');
      if (!h) return;
      bezDragIdx = Number(h.dataset.idx);
      bezSvg.setPointerCapture?.(ev.pointerId);
    });
    bezSvg.addEventListener('pointermove', (ev) => {
      if (bezDragIdx < 0) return;
      const rect = bezSvg.getBoundingClientRect();
      const x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 640;
      const y = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 390;
      bezPts[bezDragIdx] = { x: E.clamp(x, 18, 622), y: E.clamp(y, 18, 372) };
      renderBezier();
    });
    window.addEventListener('pointerup', () => { bezDragIdx = -1; });

    // Lab 7: Color
    ['colR', 'colG', 'colB'].forEach(id => $(id).addEventListener('input', renderColor));
    $('colPicker').addEventListener('input', (ev) => {
      const rgb = E.hexToRgb(ev.target.value);
      if (rgb) { $('colR').value = rgb[0]; $('colG').value = rgb[1]; $('colB').value = rgb[2]; renderColor(); }
    });
    $('colHex').addEventListener('change', (ev) => {
      const rgb = E.hexToRgb(ev.target.value);
      if (rgb) { $('colR').value = rgb[0]; $('colG').value = rgb[1]; $('colB').value = rgb[2]; renderColor(); }
    });
    ['gradA', 'gradB'].forEach(id => $(id).addEventListener('input', renderColor));

    // Lab 8: Shader
    $('shPreset').addEventListener('change', () => shLoadPreset($('shPreset').value));
    $('shApply').addEventListener('click', () => { if (shCompileAndApply()) toast('Shader compiled & running'); });
    $('shPlay').addEventListener('click', () => { if (shPlaying) shStop(); else shStart(); });

    // Global keyboard shortcuts
    window.addEventListener('keydown', (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        $('palInput').value = '';
        renderPalette('');
        openModal('palModal');
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (ev.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach(closeModal);
        return;
      }
      const tag = (ev.target && ev.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (ev.key === '?') {
        openModal('refModal');
        renderRef();
        $('refSearch').focus({ preventScroll: true });
        return;
      }
      const num = Number(ev.key);
      if (num >= 1 && num <= 8) {
        switchView(LAB_IDS[num - 1]);
      }
    });
  }

  /* ==========================================================================
     INIT
     ========================================================================== */
  bindEvents();
  renderMVP();
  shLoadPreset('plasma');
  shStop(); // only animate when user opens Shader tab
})();
