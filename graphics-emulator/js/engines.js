/* ============================================================================
   Computer Graphics & Shaders Studio — Pure Mathematical Engines
   Zero DOM dependencies (works in browser file:// and Node.js VM tests).
   Exports: window.GraphicsEngines (and module.exports if CommonJS).
   ============================================================================ */
(function (global) {
  'use strict';

  const PI = Math.PI;
  const DEG = PI / 180;
  const EPS = 1e-6;

  function clamp(x, lo, hi) {
    return x < lo ? lo : (x > hi ? hi : x);
  }
  function mix(a, b, t) {
    return a + (b - a) * t;
  }
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0 || 1e-9), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function fract(x) {
    return x - Math.floor(x);
  }

  /* ==========================================================================
     VEC3 HELPERS
     ========================================================================== */
  const vec3 = {
    create: (x = 0, y = 0, z = 0) => [x, y, z],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    mul: (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ],
    lenSq: (a) => a[0] * a[0] + a[1] * a[1] + a[2] * a[2],
    len: (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]),
    normalize: (a) => {
      const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
      return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0];
    },
    reflect: (I, N) => {
      const d = 2 * (I[0] * N[0] + I[1] * N[1] + I[2] * N[2]);
      return [I[0] - d * N[0], I[1] - d * N[1], I[2] - d * N[2]];
    },
    lerp: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
  };

  /* ==========================================================================
     4×4 MATRIX MATH (Column-major storage, OpenGL convention)
     Element (row r, col c) is stored at m[c * 4 + r]
     ========================================================================== */
  const mat4 = {
    identity() {
      return [
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
      ];
    },
    multiply(a, b) {
      const out = new Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          out[c * 4 + r] =
            a[0 * 4 + r] * b[c * 4 + 0] +
            a[1 * 4 + r] * b[c * 4 + 1] +
            a[2 * 4 + r] * b[c * 4 + 2] +
            a[3 * 4 + r] * b[c * 4 + 3];
        }
      }
      return out;
    },
    transpose(m) {
      return [
        m[0], m[4], m[8], m[12],
        m[1], m[5], m[9], m[13],
        m[2], m[6], m[10], m[14],
        m[3], m[7], m[11], m[15]
      ];
    },
    translate(tx, ty, tz) {
      const m = mat4.identity();
      m[12] = tx; m[13] = ty; m[14] = tz;
      return m;
    },
    scale(sx, sy, sz) {
      const m = mat4.identity();
      m[0] = sx; m[5] = sy; m[10] = sz;
      return m;
    },
    rotateX(rad) {
      const c = Math.cos(rad), s = Math.sin(rad);
      return [
        1, 0, 0, 0,
        0, c, s, 0,
        0, -s, c, 0,
        0, 0, 0, 1
      ];
    },
    rotateY(rad) {
      const c = Math.cos(rad), s = Math.sin(rad);
      return [
        c, 0, -s, 0,
        0, 1, 0, 0,
        s, 0, c, 0,
        0, 0, 0, 1
      ];
    },
    rotateZ(rad) {
      const c = Math.cos(rad), s = Math.sin(rad);
      return [
        c, s, 0, 0,
        -s, c, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
      ];
    },
    lookAt(eye, target, up = [0, 1, 0]) {
      const f = vec3.normalize(vec3.sub(target, eye));
      let s = vec3.normalize(vec3.cross(f, up));
      if (vec3.lenSq(s) < 1e-10) {
        s = vec3.normalize(vec3.cross(f, [0, 0, 1]));
      }
      const u = vec3.cross(s, f);
      return [
        s[0], u[0], -f[0], 0,
        s[1], u[1], -f[1], 0,
        s[2], u[2], -f[2], 0,
        -vec3.dot(s, eye), -vec3.dot(u, eye), vec3.dot(f, eye), 1
      ];
    },
    perspective(fovYRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovYRad * 0.5);
      const nf = 1.0 / (near - far);
      return [
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, (2 * far * near) * nf, 0
      ];
    },
    orthographic(left, right, bottom, top, near, far) {
      const lr = 1 / (left - right);
      const bt = 1 / (bottom - top);
      const nf = 1 / (near - far);
      return [
        -2 * lr, 0, 0, 0,
        0, -2 * bt, 0, 0,
        0, 0, 2 * nf, 0,
        (left + right) * lr, (top + bottom) * bt, (far + near) * nf, 1
      ];
    },
    transformVec4(m, v) {
      const x = v[0], y = v[1], z = v[2], w = v[3] === undefined ? 1 : v[3];
      return [
        m[0] * x + m[4] * y + m[8] * z + m[12] * w,
        m[1] * x + m[5] * y + m[9] * z + m[13] * w,
        m[2] * x + m[6] * y + m[10] * z + m[14] * w,
        m[3] * x + m[7] * y + m[11] * z + m[15] * w
      ];
    },
    invert(m) {
      const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
      const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
      const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
      const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

      const b00 = a00 * a11 - a01 * a10;
      const b01 = a00 * a12 - a02 * a10;
      const b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11;
      const b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30;
      const b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31;
      const b10 = a21 * a33 - a23 * a31;
      const b11 = a22 * a33 - a23 * a32;

      const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (Math.abs(det) < 1e-14) return null;
      const id = 1.0 / det;
      return [
        (a11 * b11 - a12 * b10 + a13 * b09) * id,
        (a02 * b10 - a01 * b11 - a03 * b09) * id,
        (a31 * b05 - a32 * b04 + a33 * b03) * id,
        (a22 * b04 - a21 * b05 - a23 * b03) * id,
        (a12 * b08 - a10 * b11 - a13 * b07) * id,
        (a00 * b11 - a02 * b08 + a03 * b07) * id,
        (a32 * b02 - a30 * b05 - a33 * b01) * id,
        (a20 * b05 - a22 * b02 + a23 * b01) * id,
        (a10 * b10 - a11 * b08 + a13 * b06) * id,
        (a01 * b08 - a00 * b10 - a03 * b06) * id,
        (a30 * b04 - a31 * b02 + a33 * b00) * id,
        (a21 * b02 - a20 * b04 - a23 * b00) * id,
        (a11 * b07 - a10 * b09 - a12 * b06) * id,
        (a00 * b09 - a01 * b07 + a02 * b06) * id,
        (a31 * b01 - a30 * b03 - a32 * b00) * id,
        (a20 * b03 - a21 * b01 + a22 * b00) * id
      ];
    },
    rowMajor(m) {
      const rows = [];
      for (let r = 0; r < 4; r++) {
        rows.push([m[r], m[4 + r], m[8 + r], m[12 + r]]);
      }
      return rows;
    }
  };

  /* ==========================================================================
     1. 3D MESHES & MVP PIPELINE
     ========================================================================== */
  function uniqueEdgesFromTris(tris) {
    const seen = new Set();
    const edges = [];
    for (const [a, b, c] of tris) {
      for (const [i, j] of [[a, b], [b, c], [c, a]]) {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
      }
    }
    return edges;
  }

  function createMesh(kind) {
    if (kind === 'pyramid') {
      const verts = [
        [0, 1.15, 0],
        [-1, -0.85, 1],
        [1, -0.85, 1],
        [1, -0.85, -1],
        [-1, -0.85, -1]
      ];
      // CCW outward winding
      const tris = [
        [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
        [1, 4, 3], [1, 3, 2]
      ];
      return { name: 'Square Pyramid', verts, tris, edges: uniqueEdgesFromTris(tris), color: '#fbbf24' };
    }
    if (kind === 'octahedron') {
      const verts = [
        [0, 1.25, 0], [0, -1.25, 0],
        [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]
      ];
      const tris = [
        [0, 3, 2], [0, 4, 3], [0, 5, 4], [0, 2, 5],
        [1, 2, 3], [1, 3, 4], [1, 4, 5], [1, 5, 2]
      ];
      return { name: 'Octahedron', verts, tris, edges: uniqueEdgesFromTris(tris), color: '#c084fc' };
    }
    if (kind === 'torus') {
      const R = 1.0, r = 0.42, segU = 20, segV = 12;
      const verts = [], tris = [];
      for (let i = 0; i < segU; i++) {
        const u = (i / segU) * PI * 2;
        const cu = Math.cos(u), su = Math.sin(u);
        for (let j = 0; j < segV; j++) {
          const v = (j / segV) * PI * 2;
          const cv = Math.cos(v), sv = Math.sin(v);
          verts.push([(R + r * cv) * cu, r * sv, (R + r * cv) * su]);
        }
      }
      for (let i = 0; i < segU; i++) {
        const inext = (i + 1) % segU;
        for (let j = 0; j < segV; j++) {
          const jnext = (j + 1) % segV;
          const a = i * segV + j;
          const b = inext * segV + j;
          const c = inext * segV + jnext;
          const d = i * segV + jnext;
          tris.push([a, d, c], [a, c, b]);
        }
      }
      return { name: 'Torus', verts, tris, edges: uniqueEdgesFromTris(tris), color: '#34d399' };
    }
    if (kind === 'grid') {
      const verts = [], edges = [], tris = [];
      const n = 8, half = 1.6;
      for (let iz = 0; iz <= n; iz++) {
        for (let ix = 0; ix <= n; ix++) {
          const x = -half + (ix / n) * half * 2;
          const z = -half + (iz / n) * half * 2;
          const y = 0.35 * Math.sin(x * 1.9) * Math.cos(z * 1.9);
          verts.push([x, y, z]);
        }
      }
      const stride = n + 1;
      for (let iz = 0; iz <= n; iz++) {
        for (let ix = 0; ix <= n; ix++) {
          const i = iz * stride + ix;
          if (ix < n) edges.push([i, i + 1]);
          if (iz < n) edges.push([i, i + stride]);
          if (ix < n && iz < n) {
            tris.push([i, i + stride, i + 1], [i + 1, i + stride, i + stride + 1]);
          }
        }
      }
      return { name: 'Wave Grid', verts, tris, edges, color: '#38bdf8', doubleSided: true };
    }
    // Default: Unit Cube
    const verts = [
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]
    ];
    // CCW outward faces
    const tris = [
      [0, 1, 2], [0, 2, 3], // front (+Z)
      [1, 5, 6], [1, 6, 2], // right (+X)
      [5, 4, 7], [5, 7, 6], // back (-Z)
      [4, 0, 3], [4, 3, 7], // left (-X)
      [3, 2, 6], [3, 6, 7], // top (+Y)
      [4, 5, 1], [4, 1, 0]  // bottom (-Y)
    ];
    return { name: 'Unit Cube', verts, tris, edges: uniqueEdgesFromTris(tris), color: '#38bdf8' };
  }

  function buildMVP(params, aspect) {
    const T = mat4.translate(params.tx || 0, params.ty || 0, params.tz || 0);
    const Rx = mat4.rotateX((params.rx || 0) * DEG);
    const Ry = mat4.rotateY((params.ry || 0) * DEG);
    const Rz = mat4.rotateZ((params.rz || 0) * DEG);
    const S = mat4.scale(params.scale || 1, params.scale || 1, params.scale || 1);
    const M = mat4.multiply(T, mat4.multiply(Ry, mat4.multiply(Rx, mat4.multiply(Rz, S))));

    const camDist = params.camDist || 4.8;
    const camYaw = (params.camYaw || 0) * DEG;
    const camPitch = (params.camPitch || 18) * DEG;
    const eye = [
      camDist * Math.cos(camPitch) * Math.sin(camYaw),
      camDist * Math.sin(camPitch),
      camDist * Math.cos(camPitch) * Math.cos(camYaw)
    ];
    const V = mat4.lookAt(eye, [0, 0, 0], [0, 1, 0]);
    const near = params.near || 0.5;
    const far = params.far || 40;
    const P = params.proj === 'ortho'
      ? mat4.orthographic(-2.6 * aspect, 2.6 * aspect, -2.6, 2.6, near, far)
      : mat4.perspective((params.fov || 55) * DEG, aspect, near, far);
    const MV = mat4.multiply(V, M);
    const MVP = mat4.multiply(P, MV);
    return { M, V, P, MV, MVP, eye, near, far };
  }

  function projectVertex(v, mvp, width, height) {
    const clip = mat4.transformVec4(mvp, [v[0], v[1], v[2], 1]);
    const w = Math.abs(clip[3]) < 1e-7 ? (clip[3] < 0 ? -1e-7 : 1e-7) : clip[3];
    const ndc = [clip[0] / w, clip[1] / w, clip[2] / w];
    const sx = (ndc[0] * 0.5 + 0.5) * width;
    const sy = (1 - (ndc[1] * 0.5 + 0.5)) * height;
    const clipped = clip[3] <= 0 || Math.abs(ndc[0]) > 1 || Math.abs(ndc[1]) > 1 || ndc[2] < -1 || ndc[2] > 1;
    return { model: v, clip, ndc, screen: [sx, sy], clipped };
  }

  /* ==========================================================================
     2. 2D RASTERIZATION (Bresenham Line, Midpoint Circle, Barycentric Triangle)
     ========================================================================== */
  function bresenhamLine(x0, y0, x1, y1) {
    x0 = Math.round(x0); y0 = Math.round(y0);
    x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    const pixels = [];
    let step = 0;
    while (true) {
      const e2 = 2 * err;
      pixels.push({ step, x: x0, y: y0, err, e2 });
      if (x0 === x1 && y0 === y1) break;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
      step++;
      if (step > 4096) break;
    }
    return pixels;
  }

  function midpointCircle(cx, cy, r) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, Math.round(r));
    let x = r, y = 0;
    let p = 1 - r;
    const seen = new Set();
    const pixels = [];
    const steps = [];
    const plot8 = (ox, oy) => {
      const pts = [
        [cx + ox, cy + oy], [cx - ox, cy + oy],
        [cx + ox, cy - oy], [cx - ox, cy - oy],
        [cx + oy, cy + ox], [cx - oy, cy + ox],
        [cx + oy, cy - ox], [cx - oy, cy - ox]
      ];
      for (const [px, py] of pts) {
        const k = `${px},${py}`;
        if (!seen.has(k)) { seen.add(k); pixels.push({ x: px, y: py }); }
      }
    };
    let s = 0;
    while (x >= y) {
      steps.push({ step: s++, x, y, p });
      plot8(x, y);
      y++;
      if (p <= 0) {
        p = p + 2 * y + 1;
      } else {
        x--;
        p = p + 2 * (y - x) + 1;
      }
    }
    return { pixels, steps };
  }

  function edgeFunction(ax, ay, bx, by, px, py) {
    return (px - ax) * (by - ay) - (py - ay) * (bx - ax);
  }

  function barycentricCoords(ax, ay, bx, by, cx, cy, px, py) {
    const area2 = edgeFunction(ax, ay, bx, by, cx, cy);
    if (Math.abs(area2) < 1e-9) {
      return { w0: 0, w1: 0, w2: 0, area2: 0, inside: false };
    }
    const e0 = edgeFunction(bx, by, cx, cy, px, py);
    const e1 = edgeFunction(cx, cy, ax, ay, px, py);
    const e2 = edgeFunction(ax, ay, bx, by, px, py);
    const w0 = e0 / area2;
    const w1 = e1 / area2;
    const w2 = e2 / area2;
    const inside = (w0 >= -1e-6 && w1 >= -1e-6 && w2 >= -1e-6);
    return { w0, w1, w2, e0, e1, e2, area2, inside };
  }

  function rasterizeTriangle(v0, v1, v2, gridW, gridH) {
    const minX = Math.max(0, Math.floor(Math.min(v0.x, v1.x, v2.x)));
    const maxX = Math.min(gridW - 1, Math.ceil(Math.max(v0.x, v1.x, v2.x)));
    const minY = Math.max(0, Math.floor(Math.min(v0.y, v1.y, v2.y)));
    const maxY = Math.min(gridH - 1, Math.ceil(Math.max(v0.y, v1.y, v2.y)));
    const c0 = v0.color || [255, 64, 100];
    const c1 = v1.color || [52, 211, 153];
    const c2 = v2.color || [56, 189, 248];
    const pixels = [];
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const b = barycentricCoords(v0.x, v0.y, v1.x, v1.y, v2.x, v2.y, x + 0.5, y + 0.5);
        if (b.inside) {
          const r = clamp(Math.round(b.w0 * c0[0] + b.w1 * c1[0] + b.w2 * c2[0]), 0, 255);
          const g = clamp(Math.round(b.w0 * c0[1] + b.w1 * c1[1] + b.w2 * c2[1]), 0, 255);
          const bl = clamp(Math.round(b.w0 * c0[2] + b.w1 * c1[2] + b.w2 * c2[2]), 0, 255);
          pixels.push({ x, y, r, g, b: bl, w0: b.w0, w1: b.w1, w2: b.w2 });
        }
      }
    }
    return { pixels, bbox: { minX, maxX, minY, maxY }, area2: edgeFunction(v0.x, v0.y, v1.x, v1.y, v2.x, v2.y) };
  }

  /* ==========================================================================
     3. LIVE CPU MINI RAYTRACER
     ========================================================================== */
  const RAY_PRESETS = {
    classic: {
      name: 'Classic Spheres',
      cameraPos: [0, 1.35, 5.2],
      lookAt: [0, 0.7, 0],
      skyTop: [0.06, 0.14, 0.34],
      skyHorizon: [0.36, 0.58, 0.85],
      planeY: 0,
      checkerA: [0.10, 0.13, 0.19],
      checkerB: [0.32, 0.39, 0.50],
      checkerReflect: 0.22,
      spheres: [
        { c: [0, 1.0, 0], r: 1.0, color: [0.85, 0.90, 0.96], reflect: 0.78, shininess: 140, spec: 1.0 },
        { c: [-2.05, 0.72, 0.55], r: 0.72, color: [0.22, 0.74, 0.97], reflect: 0.22, shininess: 56, spec: 0.65 },
        { c: [2.0, 0.82, 0.25], r: 0.82, color: [0.98, 0.44, 0.52], reflect: 0.35, shininess: 80, spec: 0.85 },
        { c: [0.95, 0.38, 1.65], r: 0.38, color: [0.98, 0.75, 0.15], reflect: 0.45, shininess: 96, spec: 0.9 }
      ],
      defaultLight: [4.5, 6.2, 4.5]
    },
    mirror: {
      name: 'Mirror Hall',
      cameraPos: [0, 1.5, 4.9],
      lookAt: [0, 0.95, 0],
      skyTop: [0.04, 0.05, 0.16],
      skyHorizon: [0.18, 0.24, 0.52],
      planeY: 0,
      checkerA: [0.05, 0.07, 0.12],
      checkerB: [0.22, 0.28, 0.42],
      checkerReflect: 0.52,
      spheres: [
        { c: [-1.15, 0.95, -0.35], r: 0.95, color: [0.80, 0.88, 1.0], reflect: 0.92, shininess: 220, spec: 1.0 },
        { c: [1.15, 0.95, -0.35], r: 0.95, color: [0.90, 0.80, 1.0], reflect: 0.92, shininess: 220, spec: 1.0 },
        { c: [0, 0.55, 1.25], r: 0.55, color: [0.20, 0.83, 0.60], reflect: 0.65, shininess: 140, spec: 0.95 },
        { c: [0, 1.75, -1.6], r: 0.75, color: [0.38, 0.55, 0.98], reflect: 0.55, shininess: 120, spec: 0.9 }
      ],
      defaultLight: [0.5, 7.0, 4.0]
    },
    sunset: {
      name: 'Sunset Rim',
      cameraPos: [0.3, 1.25, 5.4],
      lookAt: [0, 0.75, 0],
      skyTop: [0.10, 0.06, 0.22],
      skyHorizon: [0.95, 0.45, 0.24],
      planeY: 0,
      checkerA: [0.14, 0.09, 0.12],
      checkerB: [0.36, 0.24, 0.22],
      checkerReflect: 0.30,
      spheres: [
        { c: [0, 1.1, -0.3], r: 1.1, color: [0.95, 0.62, 0.28], reflect: 0.72, shininess: 160, spec: 1.0 },
        { c: [-2.1, 0.65, 0.7], r: 0.65, color: [0.18, 0.22, 0.35], reflect: 0.85, shininess: 200, spec: 1.0 },
        { c: [1.9, 0.68, 0.9], r: 0.68, color: [0.95, 0.32, 0.45], reflect: 0.38, shininess: 90, spec: 0.85 }
      ],
      defaultLight: [-5.5, 3.0, 2.5]
    }
  };

  function intersectSphere(ro, rd, s) {
    const ocx = ro[0] - s.c[0], ocy = ro[1] - s.c[1], ocz = ro[2] - s.c[2];
    const b = ocx * rd[0] + ocy * rd[1] + ocz * rd[2];
    const c = ocx * ocx + ocy * ocy + ocz * ocz - s.r * s.r;
    const disc = b * b - c;
    if (disc < 0) return -1;
    const sd = Math.sqrt(disc);
    const t0 = -b - sd;
    if (t0 > 0.001) return t0;
    const t1 = -b + sd;
    return t1 > 0.001 ? t1 : -1;
  }

  function intersectScene(ro, rd, scene) {
    let bestT = Infinity;
    let hit = null;
    for (let i = 0; i < scene.spheres.length; i++) {
      const s = scene.spheres[i];
      const t = intersectSphere(ro, rd, s);
      if (t > 0.001 && t < bestT) {
        bestT = t;
        const p = [ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t];
        const n = vec3.scale([p[0] - s.c[0], p[1] - s.c[1], p[2] - s.c[2]], 1 / s.r);
        hit = { t, p, n, color: s.color, reflect: s.reflect, shininess: s.shininess, spec: s.spec, type: 'sphere' };
      }
    }
    if (rd[1] < -1e-5) {
      const tp = (scene.planeY - ro[1]) / rd[1];
      if (tp > 0.001 && tp < bestT && tp < 42) {
        bestT = tp;
        const p = [ro[0] + rd[0] * tp, scene.planeY, ro[2] + rd[2] * tp];
        const check = ((Math.floor(p[0]) + Math.floor(p[2])) & 1) === 0;
        hit = {
          t: tp, p, n: [0, 1, 0],
          color: check ? scene.checkerA : scene.checkerB,
          reflect: scene.checkerReflect,
          shininess: 32, spec: 0.25, type: 'plane'
        };
      }
    }
    return hit;
  }

  function skyColor(rd, scene) {
    const t = clamp(rd[1] * 0.85 + 0.15, 0, 1);
    return vec3.lerp(scene.skyHorizon, scene.skyTop, Math.pow(t, 0.72));
  }

  function traceRay(ro, rd, scene, lightPos, depth, maxDepth, stats) {
    const hit = intersectScene(ro, rd, scene);
    if (!hit) return skyColor(rd, scene);

    const toLight = vec3.sub(lightPos, hit.p);
    const distToLight = vec3.len(toLight);
    const lDir = vec3.scale(toLight, 1 / Math.max(distToLight, 1e-6));

    // Hard shadow ray
    stats.shadowRays++;
    const shadowOrigin = vec3.add(hit.p, vec3.scale(hit.n, 0.002));
    const shadowHit = intersectScene(shadowOrigin, lDir, scene);
    const inShadow = shadowHit !== null && shadowHit.t < distToLight;

    const ambient = 0.16;
    let diffuse = 0;
    let specular = 0;
    if (!inShadow) {
      diffuse = Math.max(0, vec3.dot(hit.n, lDir));
      const viewDir = vec3.scale(rd, -1);
      const h = vec3.normalize(vec3.add(lDir, viewDir));
      specular = Math.pow(Math.max(0, vec3.dot(hit.n, h)), hit.shininess) * hit.spec;
    }

    // Distance fog into horizon
    const fog = clamp(hit.t / 40, 0, 1);
    let col = [
      hit.color[0] * (ambient + diffuse * 0.92) + specular * 0.85,
      hit.color[1] * (ambient + diffuse * 0.90) + specular * 0.85,
      hit.color[2] * (ambient + diffuse * 0.88) + specular * 0.85
    ];

    if (depth < maxDepth && hit.reflect > 0.02) {
      stats.reflectionRays++;
      stats.bounces++;
      const reflDir = vec3.normalize(vec3.reflect(rd, hit.n));
      const reflCol = traceRay(vec3.add(hit.p, vec3.scale(hit.n, 0.002)), reflDir, scene, lightPos, depth + 1, maxDepth, stats);
      // Schlick-like subtle Fresnel boost
      const ndv = Math.max(0, -vec3.dot(rd, hit.n));
      const kR = clamp(hit.reflect + (1 - hit.reflect) * Math.pow(1 - ndv, 4) * 0.35, 0, 0.96);
      col = vec3.lerp(col, reflCol, kR);
    }

    if (fog > 0) {
      col = vec3.lerp(col, scene.skyHorizon, fog * fog * 0.65);
    }
    return col;
  }

  function renderRaytracerScene(opts) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const width = opts.width || 240;
    const height = opts.height || 180;
    const preset = RAY_PRESETS[opts.preset] || RAY_PRESETS.classic;
    const maxDepth = clamp(opts.maxDepth ?? 2, 0, 3);
    const fov = (opts.fov || 52) * DEG;
    const lightPos = opts.lightPos || preset.defaultLight;

    const pixels = opts.buffer || new Uint8ClampedArray(width * height * 4);
    const aspect = width / height;
    const halfH = Math.tan(fov * 0.5);
    const halfW = halfH * aspect;

    const camPos = preset.cameraPos;
    const forward = vec3.normalize(vec3.sub(preset.lookAt, camPos));
    const right = vec3.normalize(vec3.cross(forward, [0, 1, 0]));
    const up = vec3.cross(right, forward);

    const stats = { primaryRays: 0, shadowRays: 0, reflectionRays: 0, bounces: 0, nonBlackPixels: 0 };

    for (let y = 0; y < height; y++) {
      const ny = 1 - 2 * ((y + 0.5) / height);
      for (let x = 0; x < width; x++) {
        const nx = 2 * ((x + 0.5) / width) - 1;
        const rd = vec3.normalize([
          forward[0] + right[0] * nx * halfW + up[0] * ny * halfH,
          forward[1] + right[1] * nx * halfW + up[1] * ny * halfH,
          forward[2] + right[2] * nx * halfW + up[2] * ny * halfH
        ]);
        stats.primaryRays++;
        const col = traceRay(camPos, rd, preset, lightPos, 0, maxDepth, stats);
        // Reinhard tone-map + sRGB output
        const idx = (y * width + x) * 4;
        const r = Math.round(linearToSrgb(col[0] / (1 + col[0] * 0.25)) * 255);
        const g = Math.round(linearToSrgb(col[1] / (1 + col[1] * 0.25)) * 255);
        const b = Math.round(linearToSrgb(col[2] / (1 + col[2] * 0.25)) * 255);
        pixels[idx] = clamp(r, 0, 255);
        pixels[idx + 1] = clamp(g, 0, 255);
        pixels[idx + 2] = clamp(b, 0, 255);
        pixels[idx + 3] = 255;
        if (pixels[idx] + pixels[idx + 1] + pixels[idx + 2] > 5) stats.nonBlackPixels++;
      }
    }

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      pixels,
      width,
      height,
      ms: t1 - t0,
      primaryRays: stats.primaryRays,
      shadowRays: stats.shadowRays,
      reflectionRays: stats.reflectionRays,
      totalRays: stats.primaryRays + stats.shadowRays + stats.reflectionRays,
      bounces: stats.bounces,
      nonBlackPixels: stats.nonBlackPixels
    };
  }

  /* ==========================================================================
     4. PHONG, BLINN-PHONG & PBR (GGX / SCHLICK / SMITH)
     ========================================================================== */
  function fresnelSchlick(cosTheta, F0) {
    const f = Math.pow(clamp(1 - cosTheta, 0, 1), 5);
    return [F0[0] + (1 - F0[0]) * f, F0[1] + (1 - F0[1]) * f, F0[2] + (1 - F0[2]) * f];
  }

  function distributionGGX(NdotH, roughness) {
    const a = roughness * roughness;
    const a2 = a * a;
    const denom = (NdotH * NdotH * (a2 - 1) + 1);
    return a2 / Math.max(PI * denom * denom, 1e-6);
  }

  function geometrySchlickGGX(NdotV, roughness) {
    const r = roughness + 1;
    const k = (r * r) / 8;
    return NdotV / (NdotV * (1 - k) + k + 1e-6);
  }

  function geometrySmith(NdotV, NdotL, roughness) {
    return geometrySchlickGGX(NdotV, roughness) * geometrySchlickGGX(NdotL, roughness);
  }

  function evalLightingModel(mode, n, l, v, opts) {
    const albedo = opts.albedoLinear || [0.22, 0.56, 0.92];
    const shininess = opts.shininess ?? 32;
    const metallic = clamp(opts.metallic ?? 0.25, 0, 1);
    const roughness = clamp(opts.roughness ?? 0.35, 0.05, 1);
    const ambient = 0.06;

    const NdotL = Math.max(0, vec3.dot(n, l));
    const NdotV = Math.max(0, vec3.dot(n, v));
    const h = vec3.normalize(vec3.add(l, v));
    const NdotH = Math.max(0, vec3.dot(n, h));
    const HdotV = Math.max(0, vec3.dot(h, v));

    if (mode === 'lambert') {
      return [
        albedo[0] * (ambient + NdotL),
        albedo[1] * (ambient + NdotL),
        albedo[2] * (ambient + NdotL)
      ];
    }
    if (mode === 'phong') {
      const rVec = vec3.reflect(vec3.scale(l, -1), n);
      const RdotV = Math.max(0, vec3.dot(rVec, v));
      const spec = NdotL > 0 ? Math.pow(RdotV, shininess) * 0.85 : 0;
      return [
        albedo[0] * (ambient + NdotL) + spec,
        albedo[1] * (ambient + NdotL) + spec,
        albedo[2] * (ambient + NdotL) + spec
      ];
    }
    if (mode === 'blinn') {
      const spec = NdotL > 0 ? Math.pow(NdotH, shininess * 2.2) * 0.9 : 0;
      return [
        albedo[0] * (ambient + NdotL) + spec,
        albedo[1] * (ambient + NdotL) + spec,
        albedo[2] * (ambient + NdotL) + spec
      ];
    }
    // Cook-Torrance PBR (GGX + Smith + Schlick)
    const F0 = [
      mix(0.04, albedo[0], metallic),
      mix(0.04, albedo[1], metallic),
      mix(0.04, albedo[2], metallic)
    ];
    const D = distributionGGX(NdotH, roughness);
    const G = geometrySmith(NdotV, NdotL, roughness);
    const F = fresnelSchlick(HdotV, F0);
    const denom = 4 * Math.max(NdotV, 0.001) * Math.max(NdotL, 0.001);
    const lightRad = 2.6;
    const out = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const spec = (D * G * F[i]) / denom;
      const kD = (1 - F[i]) * (1 - metallic);
      out[i] = albedo[i] * ambient + (kD * albedo[i] / PI + spec) * NdotL * lightRad;
      // ACES-like soft rolloff
      out[i] = out[i] / (out[i] + 1);
    }
    return out;
  }

  function computeBrdfLobe(mode, opts) {
    const pts = [];
    const n = [0, 1, 0];
    const l = vec3.normalize([Math.sin(0.55), Math.cos(0.55), 0]); // fixed incoming angle ~31.5°
    const steps = 90;
    let maxVal = 0.001;
    for (let i = 0; i <= steps; i++) {
      const ang = (-88 + (i / steps) * 176) * DEG;
      const v = [Math.sin(ang), Math.cos(ang), 0];
      const h = vec3.normalize(vec3.add(l, v));
      const NdotH = Math.max(0, vec3.dot(n, h));
      const NdotL = Math.max(0, vec3.dot(n, l));
      const NdotV = Math.max(0, vec3.dot(n, v));
      let val = 0;
      if (mode === 'lambert') {
        val = 0.35;
      } else if (mode === 'phong') {
        const r = vec3.reflect(vec3.scale(l, -1), n);
        val = Math.pow(Math.max(0, vec3.dot(r, v)), opts.shininess || 32);
      } else if (mode === 'blinn') {
        val = Math.pow(NdotH, (opts.shininess || 32) * 2.2);
      } else {
        const rough = clamp(opts.roughness ?? 0.35, 0.08, 1);
        val = distributionGGX(NdotH, rough) * geometrySmith(NdotV, NdotL, rough) * 0.25;
      }
      if (val > maxVal) maxVal = val;
      pts.push({ deg: -88 + (i / steps) * 176, rad: ang, val });
    }
    return { pts, maxVal, lightDeg: 31.5 };
  }

  /* ==========================================================================
     5. Z-BUFFER & PORTER-DUFF ALPHA COMPOSITING
     ========================================================================== */
  function getDepthSceneTriangles() {
    // Three mutually overlapping cyclic triangles (impossible for Painter's Algorithm!)
    return [
      {
        name: 'Cyan Blade',
        color: [56, 189, 248],
        v: [
          { x: -0.78, y: 0.42, z: 0.12 },
          { x: 0.72, y: -0.15, z: 0.85 },
          { x: -0.45, y: -0.58, z: 0.18 }
        ]
      },
      {
        name: 'Rose Blade',
        color: [251, 113, 133],
        v: [
          { x: 0.78, y: 0.46, z: 0.16 },
          { x: -0.12, y: -0.68, z: 0.86 },
          { x: 0.50, y: -0.45, z: 0.14 }
        ]
      },
      {
        name: 'Emerald Blade',
        color: [52, 211, 153],
        v: [
          { x: 0.0, y: 0.82, z: 0.84 },
          { x: -0.64, y: -0.22, z: 0.12 },
          { x: 0.64, y: -0.22, z: 0.12 }
        ]
      }
    ];
  }

  function rasterizeDepthScene(opts) {
    const width = opts.width || 360;
    const height = opts.height || 260;
    const useZBuffer = opts.mode !== 'painters';
    const showDepth = !!opts.showDepth;
    const order = opts.order || [0, 1, 2];
    const tris = getDepthSceneTriangles();
    const pixels = opts.buffer || new Uint8ClampedArray(width * height * 4);
    const zbuf = new Float32Array(width * height);
    zbuf.fill(Infinity);

    // Background dark slate
    for (let i = 0; i < width * height; i++) {
      pixels[i * 4] = 9; pixels[i * 4 + 1] = 13; pixels[i * 4 + 2] = 20; pixels[i * 4 + 3] = 255;
    }

    let zTests = 0, zPasses = 0, overdrawPixels = 0;
    const drawCount = new Uint8Array(width * height);

    const toScreen = (v) => ({
      x: (v.x * 0.46 + 0.5) * width,
      y: (0.5 - v.y * 0.46) * height,
      z: v.z
    });

    for (const idx of order) {
      const tri = tris[idx];
      const a = toScreen(tri.v[0]);
      const b = toScreen(tri.v[1]);
      const c = toScreen(tri.v[2]);
      const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
      const maxX = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
      const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
      const maxY = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
      const area2 = edgeFunction(a.x, a.y, b.x, b.y, c.x, c.y);
      if (Math.abs(area2) < 1e-4) continue;

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const w0 = edgeFunction(b.x, b.y, c.x, c.y, x + 0.5, y + 0.5) / area2;
          const w1 = edgeFunction(c.x, c.y, a.x, a.y, x + 0.5, y + 0.5) / area2;
          const w2 = 1 - w0 - w1;
          if (w0 >= 0 && w1 >= 0 && w2 >= 0) {
            const z = w0 * a.z + w1 * b.z + w2 * c.z;
            const pIdx = y * width + x;
            zTests++;
            if (drawCount[pIdx] > 0) overdrawPixels++;
            if (!useZBuffer || z < zbuf[pIdx]) {
              zbuf[pIdx] = z;
              drawCount[pIdx]++;
              zPasses++;
              const o = pIdx * 4;
              if (showDepth) {
                const dNorm = clamp((1 - z) * 1.15, 0, 1);
                const v = Math.round(dNorm * 255);
                pixels[o] = Math.round(v * 0.72);
                pixels[o + 1] = Math.round(v * 0.92);
                pixels[o + 2] = v;
              } else {
                const shade = 0.65 + (1 - z) * 0.48;
                pixels[o] = clamp(Math.round(tri.color[0] * shade), 0, 255);
                pixels[o + 1] = clamp(Math.round(tri.color[1] * shade), 0, 255);
                pixels[o + 2] = clamp(Math.round(tri.color[2] * shade), 0, 255);
              }
              pixels[o + 3] = 255;
            }
          }
        }
      }
    }
    return { pixels, width, height, zTests, zPasses, overdrawPixels };
  }

  function blendPorterDuff(src, dst, mode) {
    // src, dst: { r, g, b, a } with r,g,b in [0,1], a in [0,1] (straight alpha)
    const sa = clamp(src.a, 0, 1), da = clamp(dst.a, 0, 1);
    let r = 0, g = 0, b = 0, a = 1;
    if (mode === 'srcOver') {
      a = sa + da * (1 - sa);
      if (a > 1e-6) {
        r = (src.r * sa + dst.r * da * (1 - sa)) / a;
        g = (src.g * sa + dst.g * da * (1 - sa)) / a;
        b = (src.b * sa + dst.b * da * (1 - sa)) / a;
      }
    } else if (mode === 'multiply') {
      r = mix(dst.r, src.r * dst.r, sa);
      g = mix(dst.g, src.g * dst.g, sa);
      b = mix(dst.b, src.b * dst.b, sa);
      a = Math.max(sa, da);
    } else if (mode === 'screen') {
      r = mix(dst.r, 1 - (1 - src.r) * (1 - dst.r), sa);
      g = mix(dst.g, 1 - (1 - src.g) * (1 - dst.g), sa);
      b = mix(dst.b, 1 - (1 - src.b) * (1 - dst.b), sa);
      a = Math.max(sa, da);
    } else if (mode === 'additive') {
      r = clamp(dst.r + src.r * sa, 0, 1);
      g = clamp(dst.g + src.g * sa, 0, 1);
      b = clamp(dst.b + src.b * sa, 0, 1);
      a = Math.max(sa, da);
    }
    return { r, g, b, a };
  }

  /* ==========================================================================
     6. BÉZIER CURVES & SPLINES (de Casteljau, Bernstein, Catmull-Rom)
     ========================================================================== */
  function lerpPt(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  function deCasteljau(points, t) {
    const levels = [points.map(p => ({ x: p.x, y: p.y }))];
    let cur = levels[0];
    while (cur.length > 1) {
      const next = [];
      for (let i = 0; i < cur.length - 1; i++) {
        next.push(lerpPt(cur[i], cur[i + 1], t));
      }
      levels.push(next);
      cur = next;
    }
    return { point: cur[0], levels };
  }

  function binomial(n, k) {
    let r = 1;
    for (let i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return r;
  }

  function bernsteinBezier(points, t) {
    const n = points.length - 1;
    let x = 0, y = 0;
    const weights = [];
    for (let i = 0; i <= n; i++) {
      const w = binomial(n, i) * Math.pow(1 - t, n - i) * Math.pow(t, i);
      weights.push(w);
      x += w * points[i].x;
      y += w * points[i].y;
    }
    return { x, y, weights };
  }

  function catmullRomPoint(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return {
      x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
    };
  }

  /* ==========================================================================
     7. COLOR SPACES, GAMMA & sRGB (EXACT IEC 61966-2-1 + OKLab/OKLCH)
     ========================================================================== */
  function srgbToLinear(c) {
    const v = clamp(c, 0, 1);
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }
  function linearToSrgb(c) {
    const v = clamp(c, 0, 1);
    return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  }

  function rgbToHex(r, g, b) {
    const h = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
    return `#${h(r)}${h(g)}${h(b)}`;
  }
  function hexToRgb(hex) {
    const m = String(hex).trim().replace(/^#/, '');
    if (m.length === 3) {
      return [parseInt(m[0] + m[0], 16), parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16)];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(m)) return null;
    return [parseInt(m.slice(0, 2), 16), parseInt(m.slice(2, 4), 16), parseInt(m.slice(4, 6), 16)];
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (d !== 0) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
  }

  function hslToRgb(h, s, l) {
    h = (((h % 360) + 360) % 360) / 360;
    s = clamp(s / 100, 0, 1);
    l = clamp(l / 100, 0, 1);
    if (s === 0) {
      const v = Math.round(l * 255);
      return [v, v, v];
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2 = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [Math.round(hue2(h + 1 / 3) * 255), Math.round(hue2(h) * 255), Math.round(hue2(h - 1 / 3) * 255)];
  }

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    const s = max === 0 ? 0 : d / max;
    const v = max;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: h * 360, s: s * 100, v: v * 100 };
  }

  function hsvToRgb(h, s, v) {
    h = (((h % 360) + 360) % 360) / 60;
    s = clamp(s / 100, 0, 1);
    v = clamp(v / 100, 0, 1);
    const i = Math.floor(h);
    const f = h - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);
    const cases = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]];
    const c = cases[i % 6];
    return [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)];
  }

  // Exact Björn Ottosson OKLab / OKLCH matrices
  function linearSrgbToOklab(r, g, b) {
    const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
    const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
    const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

    const l_ = Math.cbrt(l);
    const m_ = Math.cbrt(m);
    const s_ = Math.cbrt(s);

    return {
      L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
      a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
      b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    };
  }

  function oklabToLinearSrgb(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    return [
      +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
  }

  function rgbToOklch(r, g, b) {
    const lr = srgbToLinear(r / 255);
    const lg = srgbToLinear(g / 255);
    const lb = srgbToLinear(b / 255);
    const lab = linearSrgbToOklab(lr, lg, lb);
    const C = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
    let H = Math.atan2(lab.b, lab.a) * (180 / PI);
    if (H < 0) H += 360;
    return { L: lab.L, C, H };
  }

  function oklchToRgb(L, C, H) {
    const rad = H * DEG;
    const a = C * Math.cos(rad);
    const b = C * Math.sin(rad);
    const lin = oklabToLinearSrgb(L, a, b);
    const outOfGamut = lin[0] < -0.001 || lin[0] > 1.001 || lin[1] < -0.001 || lin[1] > 1.001 || lin[2] < -0.001 || lin[2] > 1.001;
    return {
      r: Math.round(linearToSrgb(lin[0]) * 255),
      g: Math.round(linearToSrgb(lin[1]) * 255),
      b: Math.round(linearToSrgb(lin[2]) * 255),
      outOfGamut
    };
  }

  function convertColorFromRgb(r, g, b) {
    r = clamp(Math.round(r), 0, 255);
    g = clamp(Math.round(g), 0, 255);
    b = clamp(Math.round(b), 0, 255);
    const lin = [srgbToLinear(r / 255), srgbToLinear(g / 255), srgbToLinear(b / 255)];
    return {
      rgb: [r, g, b],
      linear: lin,
      hex: rgbToHex(r, g, b),
      hsl: rgbToHsl(r, g, b),
      hsv: rgbToHsv(r, g, b),
      oklch: rgbToOklch(r, g, b)
    };
  }

  function blendGradient(rgbA, rgbB, steps, mode) {
    const out = [];
    for (let i = 0; i < steps; i++) {
      const t = steps === 1 ? 0 : i / (steps - 1);
      if (mode === 'linear') {
        const lr = mix(srgbToLinear(rgbA[0] / 255), srgbToLinear(rgbB[0] / 255), t);
        const lg = mix(srgbToLinear(rgbA[1] / 255), srgbToLinear(rgbB[1] / 255), t);
        const lb = mix(srgbToLinear(rgbA[2] / 255), srgbToLinear(rgbB[2] / 255), t);
        out.push([Math.round(linearToSrgb(lr) * 255), Math.round(linearToSrgb(lg) * 255), Math.round(linearToSrgb(lb) * 255)]);
      } else if (mode === 'oklch') {
        const ca = rgbToOklch(rgbA[0], rgbA[1], rgbA[2]);
        const cb = rgbToOklch(rgbB[0], rgbB[1], rgbB[2]);
        let dh = cb.H - ca.H;
        if (dh > 180) dh -= 360;
        if (dh < -180) dh += 360;
        const c = oklchToRgb(mix(ca.L, cb.L, t), mix(ca.C, cb.C, t), (ca.H + dh * t + 360) % 360);
        out.push([c.r, c.g, c.b]);
      } else {
        out.push([
          Math.round(mix(rgbA[0], rgbB[0], t)),
          Math.round(mix(rgbA[1], rgbB[1], t)),
          Math.round(mix(rgbA[2], rgbB[2], t))
        ]);
      }
    }
    return out;
  }

  /* ==========================================================================
     8. FRAGMENT SHADER SANDBOX
     ========================================================================== */
  function mandelHelper(cx, cy, maxIter) {
    let x = 0, y = 0, i = 0;
    const m = Math.min(maxIter || 40, 80);
    while (x * x + y * y <= 4 && i < m) {
      const xt = x * x - y * y + cx;
      y = 2 * x * y + cy;
      x = xt;
      i++;
    }
    return i === m ? 0 : (i + 1 - Math.log(Math.log(Math.sqrt(x * x + y * y))) / Math.log(2)) / m;
  }

  const SHADER_PRESETS = {
    uv: {
      name: 'UV Gradient',
      code: 'return [u, v, 0.5 + 0.5 * sin(t + u * 3.0)];',
      glsl: `void mainImage(out vec4 fragColor, in vec2 fragCoord) {\n  vec2 uv = fragCoord / iResolution.xy;\n  float b = 0.5 + 0.5 * sin(iTime + uv.x * 3.0);\n  fragColor = vec4(uv.x, uv.y, b, 1.0);\n}`
    },
    plasma: {
      name: 'Plasma Waves',
      code: `const x = (u - 0.5) * 6.28;
const y = (v - 0.5) * 6.28;
const w = sin(x + t) + sin(y - t * 0.8) + sin((x + y) * 0.7 + t) + sin(length(x, y) * 1.4 - t * 1.5);
return [
  0.5 + 0.5 * sin(w + 0.0),
  0.5 + 0.5 * sin(w + 2.094),
  0.5 + 0.5 * sin(w + 4.188)
];`,
      glsl: `void mainImage(out vec4 fragColor, in vec2 fragCoord) {\n  vec2 p = (fragCoord / iResolution.xy - 0.5) * 6.28;\n  float w = sin(p.x + iTime) + sin(p.y - iTime * 0.8) + sin((p.x + p.y) * 0.7 + iTime) + sin(length(p) * 1.4 - iTime * 1.5);\n  fragColor = vec4(0.5 + 0.5 * sin(w + vec3(0.0, 2.094, 4.188)), 1.0);\n}`
    },
    sdfCircle: {
      name: 'SDF Circle + Smoothstep',
      code: `const x = (u - 0.5) * 2.0 * aspect;
const y = (v - 0.5) * 2.0;
const r = 0.55 + 0.1 * sin(t * 2.0);
const d = length(x, y) - r;
const ring = smoothstep(0.03, 0.0, abs(d));
const glow = exp(-abs(d) * 7.0);
const inside = smoothstep(0.015, -0.015, d);
return [
  0.08 + inside * 0.12 + glow * 0.25 + ring * 0.8,
  0.14 + inside * 0.55 + glow * 0.55 + ring * 0.9,
  0.25 + inside * 0.75 + glow * 0.85 + ring * 1.0
];`,
      glsl: `float d = length((uv - 0.5) * vec2(2.0 * aspect, 2.0)) - (0.55 + 0.1 * sin(iTime * 2.0));\nfloat ring = smoothstep(0.03, 0.0, abs(d));\nfloat glow = exp(-abs(d) * 7.0);\nfragColor = vec4(vec3(0.08,0.14,0.25) + glow*vec3(0.25,0.55,0.85) + ring, 1.0);`
    },
    ripple: {
      name: 'Interference Ripple',
      code: `const x = (u - 0.5) * 2.0 * aspect;
const y = (v - 0.5) * 2.0;
const d1 = length(x - 0.5 * cos(t * 0.7), y - 0.3 * sin(t));
const d2 = length(x + 0.5 * cos(t * 0.7), y + 0.3 * sin(t));
const w = 0.5 + 0.5 * sin((d1 - d2) * 18.0 - t * 3.0);
const s = 0.5 + 0.5 * sin((d1 + d2) * 10.0 - t * 2.5);
return [0.06 + w * 0.45, 0.16 + s * 0.65, 0.3 + w * 0.7];`,
      glsl: `float d1 = length(p - vec2(0.5*cos(iTime*0.7), 0.3*sin(iTime)));\nfloat d2 = length(p + vec2(0.5*cos(iTime*0.7), 0.3*sin(iTime)));\nfloat w = 0.5 + 0.5 * sin((d1 - d2) * 18.0 - iTime * 3.0);`
    },
    mandelbrot: {
      name: 'Mandelbrot Fractal',
      code: `const zoom = 1.45 + 0.9 * (0.5 - 0.5 * cos(t * 0.35));
const cx = (u - 0.5) * 2.4 * aspect / zoom - 0.55;
const cy = (v - 0.5) * 2.4 / zoom;
const m = mandel(cx, cy, 42);
if (m === 0) return [0.02, 0.03, 0.06];
return [
  0.5 + 0.5 * sin(m * 12.0 + 0.4),
  0.5 + 0.5 * sin(m * 12.0 + 2.2),
  0.5 + 0.5 * sin(m * 12.0 + 4.1)
];`,
      glsl: `vec2 z = vec2(0.0); int i;\nfor (i = 0; i < 42; i++) {\n  if (dot(z, z) > 4.0) break;\n  z = vec2(z.x*z.x - z.y*z.y, 2.0*z.x*z.y) + c;\n}`
    },
    checker: {
      name: 'Anti-Aliased Checkerboard',
      code: `const scale = 8.0;
const x = u * scale * aspect + t * 0.35;
const y = v * scale + sin(t * 0.6) * 0.3;
const c = (Math.floor(x) + Math.floor(y)) % 2;
const grid = smoothstep(0.02, 0.06, Math.min(fract(x), 1 - fract(x))) *
             smoothstep(0.02, 0.06, Math.min(fract(y), 1 - fract(y)));
const base = Math.abs(c) < 0.5 ? 0.14 : 0.72;
return [base * 0.65 * grid + 0.05, base * 0.9 * grid + 0.06, base * 1.1 * grid + 0.1];`,
      glsl: `float c = mod(floor(uv.x * 8.0) + floor(uv.y * 8.0), 2.0);\nvec3 col = mix(vec3(0.08, 0.11, 0.18), vec3(0.45, 0.72, 0.95), c);`
    }
  };

  const FORBIDDEN_SHADER_TOKENS = /\b(window|document|globalThis|global|process|require|import|export|fetch|XMLHttpRequest|WebSocket|eval|Function|constructor|__proto__|prototype|localStorage|sessionStorage|cookie|alert|prompt|confirm|setTimeout|setInterval|while|do|class|new|this)\b/;

  function compileShader(code) {
    const src = String(code || '').trim();
    if (!src) return { ok: false, error: 'Shader expression is empty.' };
    if (FORBIDDEN_SHADER_TOKENS.test(src)) {
      return { ok: false, error: 'Disallowed identifier in sandboxed shader.' };
    }
    try {
      const fn = new Function(
        'u', 'v', 't', 'aspect',
        'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2',
        'sqrt', 'pow', 'exp', 'log', 'abs', 'floor', 'ceil', 'round',
        'fract', 'min', 'max', 'clamp', 'mix', 'smoothstep', 'step',
        'length', 'sign', 'mandel', 'Math',
        `"use strict";\n${src}`
      );
      // Dry-run one pixel to validate return value & runtime safety
      const test = fn(
        0.5, 0.5, 0.0, 1.33,
        Math.sin, Math.cos, Math.tan, Math.asin, Math.acos, Math.atan, Math.atan2,
        Math.sqrt, Math.pow, Math.exp, Math.log, Math.abs, Math.floor, Math.ceil, Math.round,
        fract, Math.min, Math.max, clamp, mix, smoothstep, (e, x) => x < e ? 0 : 1,
        (x, y) => Math.sqrt(x * x + y * y), Math.sign, mandelHelper, Math
      );
      if (!Array.isArray(test) || test.length < 3) {
        return { ok: false, error: 'Shader must return an [r, g, b] array (values 0..1).' };
      }
      return { ok: true, fn };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  function runShaderFrame(compiledFn, buffer, width, height, t) {
    const aspect = width / height;
    const len2 = (x, y) => Math.sqrt(x * x + y * y);
    const stepFn = (e, x) => x < e ? 0 : 1;
    for (let y = 0; y < height; y++) {
      const v = 1 - (y + 0.5) / height;
      for (let x = 0; x < width; x++) {
        const u = (x + 0.5) / width;
        const rgb = compiledFn(
          u, v, t, aspect,
          Math.sin, Math.cos, Math.tan, Math.asin, Math.acos, Math.atan, Math.atan2,
          Math.sqrt, Math.pow, Math.exp, Math.log, Math.abs, Math.floor, Math.ceil, Math.round,
          fract, Math.min, Math.max, clamp, mix, smoothstep, stepFn,
          len2, Math.sign, mandelHelper, Math
        );
        const idx = (y * width + x) * 4;
        buffer[idx] = clamp(Math.round((rgb[0] || 0) * 255), 0, 255);
        buffer[idx + 1] = clamp(Math.round((rgb[1] || 0) * 255), 0, 255);
        buffer[idx + 2] = clamp(Math.round((rgb[2] || 0) * 255), 0, 255);
        buffer[idx + 3] = 255;
      }
    }
    return buffer;
  }

  /* ==========================================================================
     EXPORT
     ========================================================================== */
  const API = {
    PI, DEG, EPS, clamp, mix, smoothstep, fract,
    vec3, mat4,
    createMesh, buildMVP, projectVertex,
    bresenhamLine, midpointCircle, edgeFunction, barycentricCoords, rasterizeTriangle,
    RAY_PRESETS, renderRaytracerScene,
    fresnelSchlick, distributionGGX, geometrySmith, evalLightingModel, computeBrdfLobe,
    getDepthSceneTriangles, rasterizeDepthScene, blendPorterDuff,
    deCasteljau, bernsteinBezier, catmullRomPoint,
    srgbToLinear, linearToSrgb, rgbToHex, hexToRgb,
    rgbToHsl, hslToRgb, rgbToHsv, hsvToRgb,
    linearSrgbToOklab, oklabToLinearSrgb, rgbToOklch, oklchToRgb,
    convertColorFromRgb, blendGradient,
    SHADER_PRESETS, compileShader, runShaderFrame
  };

  global.GraphicsEngines = API;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  }
})(typeof window !== 'undefined' ? window : globalThis);
