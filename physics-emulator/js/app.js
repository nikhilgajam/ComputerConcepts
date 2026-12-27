/* ============================================================================
   Game Engines & 2D Physics Studio — Interactive UI & Rendering Controller
   Zero dependencies | 100% offline | Uses window.PhysicsEngines
   ============================================================================ */
(function () {
  'use strict';

  const E = window.PhysicsEngines;
  const TUTORIAL = window.PHYSICS_TUTORIAL || [];
  const REFERENCE = window.PHYSICS_REFERENCE || [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const VIEWS = ['integrators', 'collisions', 'sat', 'broadphase', 'cloth', 'ecs', 'gameloop', 'netcode'];
  let activeView = 'integrators';
  const LAB_LABELS = {
    integrators: 'Integration Stability',
    collisions: '2D Rigid Bodies',
    sat: 'SAT Narrow-Phase',
    broadphase: 'Broad-Phase Spatial',
    cloth: 'Verlet Cloth',
    ecs: 'ECS: AoS vs SoA',
    gameloop: 'Fixed-Timestep Loop',
    netcode: 'Rollback Netcode'
  };

  function toast(msg, kind = '') {
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function setView(view) {
    if (!VIEWS.includes(view)) return;
    activeView = view;
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    if (view === 'sat') renderSAT();
    if (view === 'ecs') renderECS();
    if (view === 'integrators') renderIntegrators();
    if (view === 'broadphase') renderBroadPhase(0);
    if (view === 'gameloop') renderGameLoop();
    if (view === 'netcode') renderNetcode();
  }

  function canvasCoords(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / (rect.width || 1)) * canvas.width,
      y: ((clientY - rect.top) / (rect.height || 1)) * canvas.height
    };
  }

  function svgCoords(svg, clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    return {
      x: ((clientX - rect.left) / (rect.width || 1)) * vb.width,
      y: ((clientY - rect.top) / (rect.height || 1)) * vb.height
    };
  }

  /* ==========================================================================
     LAB 1: INTEGRATION STABILITY (Euler, Symplectic Euler, Verlet, RK4)
     ========================================================================== */
  const intState = {
    playing: true,
    mode: 'harmonic',
    dt: 0.12,
    k: 4,
    m: 1,
    amp: 1.2,
    t: 0,
    accum: 0,
    e0: 1,
    bodies: {},
    history: [] // { t, euler, symplectic, verlet, rk4, exact }
  };

  function intAccel(x) {
    return intState.mode === 'harmonic'
      ? E.IntegratorLab.harmonicAccel(x, intState.k, intState.m)
      : E.IntegratorLab.pendulumAccel(x, 9.81, 1.5);
  }
  function intEnergy(s) {
    return intState.mode === 'harmonic'
      ? E.IntegratorLab.harmonicEnergy(s.x, s.v, intState.k, intState.m)
      : E.IntegratorLab.pendulumEnergy(s.x, s.v, intState.m, 9.81, 1.5);
  }

  function resetIntegrators() {
    intState.t = 0;
    intState.accum = 0;
    const x0 = intState.amp;
    intState.bodies = {
      euler: { x: x0, v: 0 },
      symplectic: { x: x0, v: 0 },
      verlet: { x: x0, v: 0 },
      rk4: { x: x0, v: 0 }
    };
    intState.e0 = intEnergy({ x: x0, v: 0 });
    intState.history = [{
      t: 0,
      euler: intState.e0,
      symplectic: intState.e0,
      verlet: intState.e0,
      rk4: intState.e0
    }];
    renderIntegrators();
  }

  function stepIntegratorsOnce() {
    const dt = intState.dt;
    intState.bodies.euler = E.IntegratorLab.stepEuler(intState.bodies.euler, dt, intAccel);
    intState.bodies.symplectic = E.IntegratorLab.stepSymplecticEuler(intState.bodies.symplectic, dt, intAccel);
    intState.bodies.verlet = E.IntegratorLab.stepVerlet(intState.bodies.verlet, dt, intAccel);
    intState.bodies.rk4 = E.IntegratorLab.stepRK4(intState.bodies.rk4, dt, intAccel);
    intState.t += dt;

    // Cap runaway Euler values so canvas/SVG stay clean
    for (const k of ['euler', 'symplectic', 'verlet', 'rk4']) {
      const b = intState.bodies[k];
      if (!Number.isFinite(b.x) || Math.abs(b.x) > 1e5) { b.x = Math.sign(b.x || 1) * 1e5; b.v = 0; }
    }

    intState.history.push({
      t: intState.t,
      euler: intEnergy(intState.bodies.euler),
      symplectic: intEnergy(intState.bodies.symplectic),
      verlet: intEnergy(intState.bodies.verlet),
      rk4: intEnergy(intState.bodies.rk4)
    });
    if (intState.history.length > 220) intState.history.shift();
  }

  const INT_META = [
    { key: 'euler', label: 'Explicit Euler', color: '#fb7185', chk: 'intShowEuler' },
    { key: 'symplectic', label: 'Symplectic Euler', color: '#fbbf24', chk: 'intShowSymp' },
    { key: 'verlet', label: 'Velocity Verlet', color: '#38bdf8', chk: 'intShowVerlet' },
    { key: 'rk4', label: 'RK4 (4th Order)', color: '#34d399', chk: 'intShowRK4' }
  ];

  function renderIntegrators() {
    const canvas = $('intCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(30,41,59,0.55)';
    ctx.lineWidth = 1;
    for (let gx = 40; gx < w; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    for (let gy = 40; gy < h; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

    const exact = intState.mode === 'harmonic'
      ? E.IntegratorLab.harmonicExact(intState.t, intState.amp, 0, intState.k, intState.m)
      : null;

    if (intState.mode === 'harmonic') {
      const cx = w * 0.5;
      const scale = 115;
      // Equilibrium line
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(cx, 16); ctx.lineTo(cx, h - 16); ctx.stroke();
      ctx.setLineDash([]);

      INT_META.forEach((m, i) => {
        if (!$(m.chk).checked) return;
        const y = 44 + i * 58;
        const xVal = intState.bodies[m.key].x;
        const clampedX = clamp(xVal, -2.55, 2.55);
        const bx = cx + clampedX * scale;
        const clipped = Math.abs(xVal) > 2.55;

        // Anchor & spring coils
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(46, y);
        const coils = 10;
        const span = Math.max(24, bx - 46 - 16);
        for (let c = 1; c < coils; c++) {
          ctx.lineTo(46 + (span * c) / coils, y + (c % 2 === 0 ? -7 : 7));
        }
        ctx.lineTo(bx - 16, y);
        ctx.stroke();

        // Anchor wall
        ctx.fillStyle = '#475569';
        ctx.fillRect(40, y - 16, 6, 32);

        // Exact marker ghost
        if (exact) {
          const ex = cx + exact.x * scale;
          ctx.strokeStyle = 'rgba(241,245,249,0.28)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(ex, y, 16, 0, Math.PI * 2); ctx.stroke();
        }

        // Mass block
        ctx.fillStyle = m.color;
        ctx.globalAlpha = clipped ? 0.65 : 0.92;
        ctx.fillRect(bx - 16, y - 15, 32, 30);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx - 16, y - 15, 32, 30);

        // Label
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(m.label + (clipped ? ' (EXPLODED!)' : ''), 56, y - 21);
      });
    } else {
      const px = w * 0.5;
      const py = 46;
      const len = 175;
      // Vertical ref
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + len + 25); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();

      INT_META.forEach((m) => {
        if (!$(m.chk).checked) return;
        const th = intState.bodies[m.key].x;
        const bx = px + Math.sin(th) * len;
        const by = py + Math.cos(th) * len;
        ctx.strokeStyle = m.color;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
        ctx.fillStyle = m.color;
        ctx.globalAlpha = 0.95;
        ctx.beginPath(); ctx.arc(bx, by, 12, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#0b0f17';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });

      // Legend badge
      ctx.font = 'bold 11px monospace';
      INT_META.forEach((m, i) => {
        ctx.fillStyle = m.color;
        ctx.fillRect(16, 18 + i * 18, 10, 10);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(m.label, 32, 27 + i * 18);
      });
    }

    // Telemetry Table
    $('intTimeTag').textContent = `t = ${intState.t.toFixed(2)} s`;
    $('intE0Tag').textContent = `E₀ = ${intState.e0.toFixed(3)}`;
    $('intTableBody').innerHTML = INT_META.map((m) => {
      const b = intState.bodies[m.key];
      const e = intEnergy(b);
      const driftPct = intState.e0 > 0 ? ((e - intState.e0) / intState.e0) * 100 : 0;
      const err = exact ? Math.abs(b.x - exact.x) : null;
      const driftCls = Math.abs(driftPct) > 5 ? 'text-err' : Math.abs(driftPct) > 0.5 ? 'text-warn' : 'text-ok';
      return `<tr>
        <td><span class="legend-dot" style="background:${m.color};margin-right:6px;"></span>${m.label.split(' ')[0]}</td>
        <td class="num">${Math.abs(b.x) > 999 ? b.x.toExponential(1) : b.x.toFixed(3)}</td>
        <td class="num">${e > 999 ? e.toExponential(1) : e.toFixed(3)}</td>
        <td class="num ${driftCls}">${driftPct >= 0 ? '+' : ''}${Math.abs(driftPct) > 999 ? driftPct.toExponential(0) : driftPct.toFixed(2)}%</td>
        <td class="num">${err === null ? '—' : err < 0.001 ? err.toExponential(1) : err.toFixed(4)}</td>
      </tr>`;
    }).join('');

    // Energy Drift SVG
    const svg = $('intEnergySvg');
    const sw = 820, sh = 210, padL = 56, padR = 18, padT = 18, padB = 28;
    const pw = sw - padL - padR, ph = sh - padT - padB;
    const hist = intState.history;
    const e0 = intState.e0;
    const maxCap = Math.max(e0 * 2.8, 1);
    const t0 = hist[0].t, t1 = Math.max(t0 + 1, hist[hist.length - 1].t);
    const mapX = (t) => padL + ((t - t0) / (t1 - t0)) * pw;
    const mapY = (e) => padT + ph - (clamp(e, 0, maxCap) / maxCap) * ph;

    let out = `<rect x="${padL}" y="${padT}" width="${pw}" height="${ph}" fill="#0b1019" stroke="#1e293b"/>`;
    // Reference E0 dashed line
    const y0 = mapY(e0);
    out += `<line x1="${padL}" y1="${y0}" x2="${padL + pw}" y2="${y0}" stroke="#94a3b8" stroke-dasharray="5,4" stroke-width="1.2"/>`;
    out += `<text x="${padL - 6}" y="${y0 + 4}" text-anchor="end" font-size="10" fill="#cbd5e1" font-family="monospace">E₀=${e0.toFixed(1)}</text>`;
    out += `<text x="${padL - 6}" y="${padT + 10}" text-anchor="end" font-size="10" fill="#64748b" font-family="monospace">${maxCap.toFixed(1)}+</text>`;
    out += `<text x="${padL - 6}" y="${padT + ph}" text-anchor="end" font-size="10" fill="#64748b" font-family="monospace">0.0</text>`;
    out += `<text x="${padL}" y="${sh - 8}" font-size="10" fill="#64748b" font-family="monospace">t=${t0.toFixed(1)}s</text>`;
    out += `<text x="${padL + pw}" y="${sh - 8}" text-anchor="end" font-size="10" fill="#64748b" font-family="monospace">t=${t1.toFixed(1)}s (clamped ceiling = 2.8× E₀)</text>`;

    INT_META.forEach((m) => {
      if (!$(m.chk).checked || hist.length < 2) return;
      const d = hist.map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapX(pt.t).toFixed(1)},${mapY(pt[m.key]).toFixed(1)}`).join(' ');
      out += `<path d="${d}" fill="none" stroke="${m.color}" stroke-width="${m.key === 'rk4' ? 2.6 : 2}" opacity="0.92"/>`;
    });
    svg.innerHTML = out;
  }

  /* ==========================================================================
     LAB 2: 2D RIGID-BODY COLLISIONS & IMPULSE RESPONSE
     ========================================================================== */
  const colState = {
    playing: true,
    bodies: [],
    gravity: 0,
    restitution: 1.0,
    lastImpulse: 0,
    flashContacts: [], // { cx, cy, nx, ny, j, life }
    dragStart: null,
    dragCurr: null,
    nextId: 100
  };

  function loadColPreset(name) {
    const pre = E.RigidBody2D.getPreset(name, 760, 390);
    colState.bodies = pre.bodies;
    colState.gravity = pre.gravity;
    colState.restitution = pre.restitution;
    colState.lastImpulse = 0;
    colState.flashContacts = [];
    $('colGrav').value = pre.gravity;
    $('colGravVal').textContent = pre.gravity;
    $('colRest').value = pre.restitution;
    $('colRestVal').textContent = pre.restitution.toFixed(2);
    renderCollisions();
  }

  function stepCollisions(dt) {
    const events = E.RigidBody2D.stepWorld(colState.bodies, dt, {
      width: 760, height: 390,
      gravity: colState.gravity,
      restitution: colState.restitution
    });
    if (events.length > 0) {
      colState.lastImpulse = events[events.length - 1].j;
      for (const ev of events) {
        colState.flashContacts.push({ ...ev, life: 1.0 });
      }
      if (colState.flashContacts.length > 24) colState.flashContacts.splice(0, colState.flashContacts.length - 24);
    }
    for (const f of colState.flashContacts) f.life -= dt * 2.8;
    colState.flashContacts = colState.flashContacts.filter((f) => f.life > 0);
  }

  function renderCollisions() {
    const canvas = $('colCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(30,41,59,0.45)';
    ctx.lineWidth = 1;
    for (let x = 40; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 40; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    const showVecs = $('colVecs').checked;

    for (const b of colState.bodies) {
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.86;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#06101b';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${b.mass.toFixed(1)}kg`, b.x, b.y + 3.5);

      if (showVecs && (Math.abs(b.vx) > 2 || Math.abs(b.vy) > 2)) {
        const vx = b.x + b.vx * 0.24;
        const vy = b.y + b.vy * 0.24;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(vx, vy); ctx.stroke();
      }
    }
    ctx.textAlign = 'left';

    if (showVecs) {
      for (const f of colState.flashContacts) {
        ctx.strokeStyle = `rgba(52,211,153,${f.life.toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(f.cx - f.nx * 14, f.cy - f.ny * 14);
        ctx.lineTo(f.cx + f.nx * 14, f.cy + f.ny * 14);
        ctx.stroke();
        ctx.fillStyle = `rgba(251,191,36,${f.life.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(f.cx, f.cy, 4, 0, Math.PI * 2); ctx.fill();
      }
    }

    if (colState.dragStart && colState.dragCurr) {
      const ds = colState.dragStart, dc = colState.dragCurr;
      const mass = Number($('colMass').value);
      const r = 12 + mass * 2.8;
      ctx.strokeStyle = '#38bdf8';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ds.x, ds.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#fbbf24';
      ctx.beginPath(); ctx.moveTo(ds.x, ds.y); ctx.lineTo(dc.x, dc.y); ctx.stroke();
    }

    const totals = E.RigidBody2D.computeTotals(colState.bodies, colState.gravity, h);
    $('colKpiCount').textContent = colState.bodies.length;
    $('colKpiP').textContent = totals.pMag.toFixed(1);
    $('colKpiPVec').textContent = `px=${totals.px.toFixed(0)}, py=${totals.py.toFixed(0)}`;
    $('colKpiKE').textContent = (totals.ke / 1000).toFixed(2) + ' kJ';
    $('colKpiTotalE').textContent = `Total E=${(totals.totalE / 1000).toFixed(2)} kJ`;
    $('colKpiJ').textContent = colState.lastImpulse.toFixed(1);
  }

  /* ==========================================================================
     LAB 3: SAT (Separating Axis Theorem) Narrow-Phase Lab
     ========================================================================== */
  const satState = {
    a: { shape: 'square', x: 245, y: 195, r: 58, rot: 18 },
    b: { shape: 'pentagon', x: 390, y: 205, r: 62, rot: -12 },
    selectedAxisIdx: null,
    dragging: null,
    dragOffset: { x: 0, y: 0 }
  };

  function getSatPolys() {
    return {
      polyA: E.SAT.makePolygon(satState.a.shape, satState.a.x, satState.a.y, satState.a.r, satState.a.rot),
      polyB: E.SAT.makePolygon(satState.b.shape, satState.b.x, satState.b.y, satState.b.r, satState.b.rot)
    };
  }

  function renderSAT() {
    const { polyA, polyB } = getSatPolys();
    const res = E.SAT.testPolygons(polyA, polyB);
    const svg = $('satSvg');
    const sw = 640, sh = 400;

    // Pick displayed axis: user-selected, else separating axis, else MTV axis
    let dispIdx = satState.selectedAxisIdx;
    if (dispIdx === null || dispIdx >= res.axes.length) {
      if (res.separatingAxis) dispIdx = res.axes.indexOf(res.separatingAxis);
      else dispIdx = res.axes.findIndex((ax) => ax.isMTV);
    }
    const dispAxis = res.axes[Math.max(0, dispIdx)];

    const ptsStr = (poly) => poly.map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`).join(' ');
    let out = `<defs><marker id="mtvArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#fbbf24"/></marker></defs>`;

    // Subtle grid
    for (let x = 40; x < sw; x += 40) out += `<line x1="${x}" y1="0" x2="${x}" y2="${sh}" stroke="#111827"/>`;
    for (let y = 40; y < sh; y += 40) out += `<line x1="0" y1="${y}" x2="${sw}" y2="${y}" stroke="#111827"/>`;

    // Projection axis line passing through center (320, 200)
    if (dispAxis) {
      const ox = 320, oy = 352; // clean baseline shifted off bottom
      const cx = 320, cy = 200;
      const axX = dispAxis.nx, axY = dispAxis.ny;
      const perpX = -axY, perpY = axX;

      // Full axis line through viewport shifted along perpendicular
      const pRef = cx * axX + cy * axY;
      const baseX = cx + perpX * 145;
      const baseY = cy + perpY * 145;

      // Draw projection baseline passing near corner
      const lineDist = 155;
      // Compute line origin closest to screen center shifted toward edge
      const px0 = 320 + axX * -240 - perpX * 0;
      const py0 = 200 + axY * -240 - perpY * 0;
      const lineOffX = perpX * lineDist * (perpY > -0.1 ? 1 : -1);
      const lineOffY = perpY * lineDist * (perpY > -0.1 ? 1 : -1);
      const lcx = 320 + lineOffX, lcy = 200 + lineOffY;

      out += `<line x1="${lcx - axX * 420}" y1="${lcy - axY * 420}" x2="${lcx + axX * 420}" y2="${lcy + axY * 420}" stroke="${dispAxis.isSeparating ? '#34d399' : '#fbbf24'}" stroke-width="1.5" stroke-dasharray="5,4" opacity="0.7"/>`;

      // Project helper onto that visual axis line
      const projPoint = (d) => {
        const s = d - pRef;
        return { x: lcx + axX * s, y: lcy + axY * s };
      };
      const a0 = projPoint(dispAxis.projA.min), a1 = projPoint(dispAxis.projA.max);
      const b0 = projPoint(dispAxis.projB.min), b1 = projPoint(dispAxis.projB.max);

      // Shadow drop lines from polygon centroids
      const cA = E.SAT.polygonCentroid(polyA);
      const cB = E.SAT.polygonCentroid(polyB);
      const aMid = projPoint((dispAxis.projA.min + dispAxis.projA.max) * 0.5);
      const bMid = projPoint((dispAxis.projB.min + dispAxis.projB.max) * 0.5);
      out += `<line x1="${cA.x}" y1="${cA.y}" x2="${aMid.x}" y2="${aMid.y}" stroke="#38bdf8" stroke-dasharray="3,4" opacity="0.35"/>`;
      out += `<line x1="${cB.x}" y1="${cB.y}" x2="${bMid.x}" y2="${bMid.y}" stroke="#fb7185" stroke-dasharray="3,4" opacity="0.35"/>`;

      // Thick interval bars on the axis line
      out += `<line x1="${a0.x}" y1="${a0.y}" x2="${a1.x}" y2="${a1.y}" stroke="#38bdf8" stroke-width="8" stroke-linecap="round" opacity="0.88"/>`;
      out += `<line x1="${b0.x + perpX * 10}" y1="${b0.y + perpY * 10}" x2="${b1.x + perpX * 10}" y2="${b1.y + perpY * 10}" stroke="#fb7185" stroke-width="8" stroke-linecap="round" opacity="0.88"/>`;

      // Normal indicator on source edge
      out += `<line x1="${dispAxis.mx}" y1="${dispAxis.my}" x2="${dispAxis.mx + axX * 36}" y2="${dispAxis.my + axY * 36}" stroke="#fbbf24" stroke-width="2.4" marker-end="url(#mtvArrow)"/>`;
      void ox; void oy; void px0; void py0;
    }

    // Polygons
    const fillA = res.colliding ? 'rgba(251,113,133,0.28)' : 'rgba(56,189,248,0.28)';
    const fillB = res.colliding ? 'rgba(251,113,133,0.22)' : 'rgba(192,132,252,0.25)';
    out += `<polygon id="satPolyA" class="sat-poly" points="${ptsStr(polyA)}" fill="${fillA}" stroke="#38bdf8" stroke-width="2.4"/>`;
    out += `<polygon id="satPolyB" class="sat-poly" points="${ptsStr(polyB)}" fill="${fillB}" stroke="#fb7185" stroke-width="2.4"/>`;
    out += `<text x="${satState.a.x}" y="${satState.a.y + 5}" text-anchor="middle" fill="#e0f2fe" font-family="monospace" font-weight="700" font-size="14" pointer-events="none">A</text>`;
    out += `<text x="${satState.b.x}" y="${satState.b.y + 5}" text-anchor="middle" fill="#ffe4e6" font-family="monospace" font-weight="700" font-size="14" pointer-events="none">B</text>`;

    // MTV vector arrow on collision
    if (res.colliding && res.mtv) {
      out += `<line x1="${satState.a.x}" y1="${satState.a.y}" x2="${satState.a.x + res.mtv.x}" y2="${satState.a.y + res.mtv.y}" stroke="#fbbf24" stroke-width="3.2" marker-end="url(#mtvArrow)"/>`;
      out += `<text x="${satState.a.x + res.mtv.x * 0.5}" y="${satState.a.y + res.mtv.y * 0.5 - 10}" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="11" font-weight="700">MTV ${res.mtv.magnitude.toFixed(1)}px</text>`;
    }

    svg.innerHTML = out;

    // Status & summary
    const tag = $('satStatusTag');
    if (res.colliding) {
      tag.className = 'tag err';
      tag.textContent = `COLLIDING (MTV ${res.minOverlap.toFixed(1)} px)`;
      $('satSummary').innerHTML = `No separating axis exists! Minimum Translation Vector pushes <strong>Polygon A</strong> by <code>(${res.mtv.x.toFixed(1)}, ${res.mtv.y.toFixed(1)})</code> along normal from <strong>${res.mtv.source} edge ${res.mtv.edgeIndex}</strong>.`;
    } else {
      tag.className = 'tag ok';
      tag.textContent = `SEPARATED (Gap ${res.maxGap.toFixed(1)} px)`;
      $('satSummary').innerHTML = `Separating axis found on <strong>${res.separatingAxis.source} edge ${res.separatingAxis.edgeIndex}</strong> with clean gap <code>${res.separatingAxis.gap.toFixed(1)} px</code> — early exit!`;
    }

    // Axis table
    $('satAxisCount').textContent = `${res.axes.length} axes`;
    $('satAxisTable').innerHTML = res.axes.map((ax, i) => {
      const cls = i === dispIdx ? 'axis-row-active' : ax.isSeparating ? 'axis-row-sep' : ax.isMTV ? 'axis-row-mtv' : '';
      const badge = ax.isSeparating
        ? `<span class="tag ok">GAP ${ax.gap.toFixed(1)}</span>`
        : ax.isMTV
          ? `<span class="tag warn">MTV</span>`
          : `<span class="tag err">OVLP</span>`;
      return `<tr class="${cls}" data-axis="${i}" style="cursor:pointer;">
        <td>${ax.source}·E${ax.edgeIndex}</td>
        <td class="num">(${ax.nx.toFixed(2)}, ${ax.ny.toFixed(2)})</td>
        <td class="num">${ax.isSeparating ? '-' + ax.gap.toFixed(1) : ax.overlap.toFixed(1)}</td>
        <td>${badge}</td>
      </tr>`;
    }).join('');
    $('satAxisTable').querySelectorAll('tr').forEach((tr) => {
      tr.addEventListener('click', () => {
        satState.selectedAxisIdx = Number(tr.dataset.axis);
        renderSAT();
      });
    });
  }

  /* ==========================================================================
     LAB 4: BROAD-PHASE (Brute Force vs QuadTree vs Spatial Hash)
     ========================================================================== */
  const bpState = {
    playing: true,
    mode: 'quadtree',
    count: 220,
    cellSize: 36,
    capacity: 6,
    particles: [],
    fpsAvg: 60
  };

  function respawnBroadPhase() {
    bpState.particles = E.BroadPhase.spawnParticles(bpState.count, 680, 370, Math.floor(Math.random() * 99999) + 1);
  }

  function renderBroadPhase(dt) {
    if (dt > 0 && bpState.playing) {
      E.BroadPhase.stepParticles(bpState.particles, dt, 680, 370);
      bpState.fpsAvg = bpState.fpsAvg * 0.9 + (1 / Math.max(dt, 0.001)) * 0.1;
    }

    const t0 = performance.now();
    const resBrute = E.BroadPhase.bruteForce(bpState.particles);
    const tBrute = performance.now() - t0;

    const t1 = performance.now();
    const resQT = E.BroadPhase.runQuadTree(bpState.particles, 680, 370, bpState.capacity, 6);
    const tQT = performance.now() - t1;

    const t2 = performance.now();
    const resHash = E.BroadPhase.runSpatialHash(bpState.particles, bpState.cellSize);
    const tHash = performance.now() - t2;

    const active = bpState.mode === 'brute' ? resBrute : bpState.mode === 'quadtree' ? resQT : resHash;
    const activeMs = bpState.mode === 'brute' ? tBrute : bpState.mode === 'quadtree' ? tQT : tHash;

    // Mark colliding particles
    const hitSet = new Set();
    for (const [a, b] of active.pairs) { hitSet.add(a); hitSet.add(b); }

    const canvas = $('bpCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, w, h);

    if ($('bpDrawOverlay').checked) {
      if (bpState.mode === 'quadtree') {
        ctx.strokeStyle = 'rgba(56,189,248,0.34)';
        ctx.lineWidth = 1;
        for (const box of resQT.boxes) {
          ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
        }
      } else if (bpState.mode === 'hash') {
        const cs = bpState.cellSize;
        ctx.strokeStyle = 'rgba(30,41,59,0.55)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += cs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = 0; y <= h; y += cs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        for (const cell of resHash.cells) {
          const alpha = clamp(0.06 + cell.count * 0.065, 0.06, 0.42);
          ctx.fillStyle = cell.count >= 2 ? `rgba(52,211,153,${alpha.toFixed(2)})` : `rgba(56,189,248,${(alpha * 0.5).toFixed(2)})`;
          ctx.fillRect(cell.cx * cs + 1, cell.cy * cs + 1, cs - 2, cs - 2);
        }
      }
    }

    // Draw particles
    for (const p of bpState.particles) {
      ctx.fillStyle = hitSet.has(p.id) ? '#fb7185' : '#38bdf8';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }

    // Parity verification
    const qtMatch = resQT.pairKeys.join(',') === resBrute.pairKeys.join(',');
    const hashMatch = resHash.pairKeys.join(',') === resBrute.pairKeys.join(',');
    const allMatch = qtMatch && hashMatch;
    const savedPct = resBrute.checks > 0 ? ((1 - active.checks / resBrute.checks) * 100) : 0;

    $('bpModeTag').textContent = bpState.mode === 'brute' ? 'Brute Force' : bpState.mode === 'quadtree' ? 'QuadTree' : 'Spatial Hash';
    $('bpKpiActive').textContent = active.checks.toLocaleString();
    $('bpKpiSaving').textContent = `${savedPct.toFixed(1)}% saved vs brute`;
    $('bpKpiBrute').textContent = resBrute.checks.toLocaleString();
    $('bpKpiHits').textContent = active.pairs.length;
    $('bpKpiVerify').textContent = allMatch ? '100% parity verified' : 'Mismatch detected!';
    $('bpKpiFps').textContent = Math.round(bpState.fpsAvg);
    $('bpKpiMs').textContent = `${activeMs.toFixed(2)} ms query`;

    const maxC = Math.max(1, resBrute.checks);
    const bar = (lbl, val, cls) => `
      <div class="bar-row">
        <span class="bar-label">${lbl}</span>
        <div class="bar-track"><div class="bar-fill ${cls}" style="width:${clamp((val / maxC) * 100, 1.5, 100).toFixed(1)}%"></div></div>
        <span class="bar-val">${val.toLocaleString()}</span>
      </div>`;
    $('bpBars').innerHTML =
      bar('Brute Force', resBrute.checks, 'err') +
      bar('QuadTree', resQT.checks, 'accent') +
      bar('Spatial Hash', resHash.checks, 'ok') +
      `<div class="kv-list mt-12">
        <div><span>QuadTree boxes</span><code>${resQT.boxes.length} (depth ${resQT.maxDepthUsed})</code></div>
        <div><span>Hash buckets used</span><code>${resHash.cells.length} cells (${bpState.cellSize}px)</code></div>
        <div><span>Query speedups</span><code>QT ${(resBrute.checks / Math.max(1, resQT.checks)).toFixed(1)}× | Hash ${(resBrute.checks / Math.max(1, resHash.checks)).toFixed(1)}×</code></div>
      </div>`;
  }

  /* ==========================================================================
     LAB 5: VERLET CLOTH & DISTANCE CONSTRAINTS
     ========================================================================== */
  const clState = {
    cloth: null,
    mode: 'drag', // 'drag' | 'tear'
    preset: 'corners',
    iters: 5,
    grav: 680,
    wind: 55,
    autoTear: false,
    dragParticle: null,
    isPointerDown: false,
    activeSticks: 0,
    maxStrain: 0
  };

  function rebuildCloth() {
    const startX = clState.preset === 'left' ? 140 : 185;
    clState.cloth = E.VerletCloth.createCloth({
      cols: 17, rows: 11, spacing: 24,
      startX, startY: 42,
      pinMode: clState.preset
    });
    clState.dragParticle = null;
  }

  function renderCloth(dt) {
    if (!clState.cloth) rebuildCloth();
    const res = E.VerletCloth.stepCloth(clState.cloth, dt, {
      gravity: clState.grav,
      wind: clState.wind,
      iterations: clState.iters,
      tearFactor: clState.autoTear ? 1.85 : 0,
      width: 760, height: 390
    });
    clState.activeSticks = res.activeSticks;
    clState.maxStrain = res.maxStrain;

    const canvas = $('clCanvas');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw sticks colored by strain
    ctx.lineWidth = 2;
    for (const s of clState.cloth.sticks) {
      if (!s.active) continue;
      const a = clState.cloth.particles[s.a];
      const b = clState.cloth.particles[s.b];
      const t = clamp(s.strain * 3.2, 0, 1);
      ctx.strokeStyle = t < 0.45 ? '#38bdf8' : t < 0.78 ? '#fbbf24' : '#fb7185';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // Draw particles
    for (const p of clState.cloth.particles) {
      ctx.fillStyle = p.pinned ? '#34d399' : '#e2e8f0';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.pinned ? 5 : 2.3, 0, Math.PI * 2); ctx.fill();
    }

    $('clSticksTag').textContent = `${clState.activeSticks} sticks`;
    $('clStrainTag').textContent = `Max Strain ${(clState.maxStrain * 100).toFixed(0)}%`;
  }

  /* ==========================================================================
     LAB 6: ECS (Entity Component System): AoS vs SoA Memory Layout
     ========================================================================== */
  const ecsState = {
    entityCount: 10000,
    enabledIds: ['pos', 'vel', 'col', 'ren', 'hp', 'ai'],
    hotIds: ['pos', 'vel'],
    queryFilter: { pos: 1, vel: 1, col: 0, ren: 0, hp: 0, ai: 0 } // 0=ignore, 1=require, -1=exclude
  };

  function renderCacheLineList(containerId, lines) {
    $(containerId).innerHTML = lines.map((line, i) => {
      const segs = line.map((seg) => {
        const pct = (seg.bytes / 64) * 100;
        const lbl = seg.bytes >= 8 ? `${seg.short}${seg.entity}` : '';
        return `<div class="cache-seg ${seg.hot ? 'hot' : 'cold'}" style="width:${pct.toFixed(2)}%;background:${seg.color};" title="${seg.short}[entity ${seg.entity}] · ${seg.bytes} B (${seg.hot ? 'HOT' : 'WASTED COLD'})">${lbl}</div>`;
      }).join('');
      return `<div class="cache-line-row"><span class="cache-line-lbl">CL #${i}</span><div class="cache-line-track">${segs}</div></div>`;
    }).join('');
  }

  function renderECS() {
    const comps = E.ECSMemory.components;
    // Component toggles
    $('ecsCompToggles').innerHTML = comps.map((c) => {
      const on = ecsState.enabledIds.includes(c.id);
      return `<button class="bit-toggle ${on ? 'on' : ''}" data-comp="${c.id}" title="${c.desc}">${c.short} (${c.bytes}B)</button>`;
    }).join('');
    $('ecsCompToggles').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.comp;
        if (ecsState.enabledIds.includes(id)) {
          if (ecsState.enabledIds.length <= 1) return;
          ecsState.enabledIds = ecsState.enabledIds.filter((x) => x !== id);
        } else {
          ecsState.enabledIds.push(id);
        }
        renderECS();
      });
    });

    // Hot toggles
    $('ecsHotToggles').innerHTML = comps.map((c) => {
      const on = ecsState.hotIds.includes(c.id);
      return `<button class="bit-toggle ${on ? 'on' : ''}" data-hot="${c.id}">${c.short}</button>`;
    }).join('');
    $('ecsHotToggles').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.hot;
        if (ecsState.hotIds.includes(id)) {
          if (ecsState.hotIds.length <= 1) return;
          ecsState.hotIds = ecsState.hotIds.filter((x) => x !== id);
        } else {
          ecsState.hotIds.push(id);
        }
        renderECS();
      });
    });

    const stats = E.ECSMemory.analyzeLayout({
      entityCount: ecsState.entityCount,
      enabledIds: ecsState.enabledIds,
      hotIds: ecsState.hotIds,
      cacheLineBytes: 64
    });
    const viz = E.ECSMemory.buildCacheLines({
      enabledIds: ecsState.enabledIds,
      hotIds: ecsState.hotIds,
      cacheLineBytes: 64,
      lineCount: 4
    });

    $('ecsKpiAosEff').textContent = `${stats.aosEfficiency.toFixed(1)}%`;
    $('ecsKpiAosLines').textContent = `${stats.aosCacheLines.toLocaleString()} cache lines`;
    $('ecsKpiSoaEff').textContent = `${stats.soaEfficiency.toFixed(1)}%`;
    $('ecsKpiSoaLines').textContent = `${stats.soaCacheLines.toLocaleString()} cache lines`;
    $('ecsKpiWaste').textContent = `${(stats.wastedBytesAoS / 1024).toFixed(0)} KB`;
    $('ecsKpiSpeedup').textContent = `${stats.speedupEst.toFixed(1)}×`;
    $('ecsAosStride').textContent = `Stride ${stats.aosStride} B`;
    $('ecsSoaStride').textContent = `Hot ${stats.hotBytesPerEntity} B packed`;

    renderCacheLineList('ecsAosViz', viz.aosLines);
    renderCacheLineList('ecsSoaViz', viz.soaLines);

    // Archetype bitmask query filter
    let reqMask = 0, exclMask = 0;
    $('ecsQueryToggles').innerHTML = comps.map((c) => {
      const state = ecsState.queryFilter[c.id] || 0;
      if (state === 1) reqMask |= c.bit;
      if (state === -1) exclMask |= c.bit;
      const cls = state === 1 ? 'on' : state === -1 ? 'excl' : '';
      const prefix = state === 1 ? '+ ' : state === -1 ? '− ' : '';
      return `<button class="bit-toggle ${cls}" data-q="${c.id}">${prefix}${c.short}</button>`;
    }).join('');
    $('ecsQueryToggles').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.q;
        const cur = ecsState.queryFilter[id] || 0;
        ecsState.queryFilter[id] = cur === 0 ? 1 : cur === 1 ? -1 : 0;
        renderECS();
      });
    });

    $('ecsMaskTag').textContent = `req=${E.ECSMemory.formatMask(reqMask)}  excl=${E.ECSMemory.formatMask(exclMask)}`;
    const matched = E.ECSMemory.queryArchetypes(reqMask, exclMask);
    $('ecsArchTable').innerHTML = matched.map((a) => `
      <tr style="${a.matched ? 'background:rgba(52,211,153,0.08);' : 'opacity:0.55;'}">
        <td><strong>${a.name}</strong></td>
        <td>${a.desc}</td>
        <td><code>${E.ECSMemory.formatMask(a.mask)}</code></td>
        <td class="num">${a.count.toLocaleString()}</td>
        <td>${a.matched ? '<span class="tag ok">MATCH</span>' : '<span class="tag">SKIP</span>'}</td>
      </tr>`).join('');
  }

  /* ==========================================================================
     LAB 7: FIXED-TIMESTEP GAME LOOP & ACCUMULATOR
     ========================================================================== */
  const glState = {
    playing: true,
    fixedDt: 1 / 60,
    avgFrameMs: 22,
    maxFrameDt: 0.25,
    loop: null,
    pendingSpike: 0,
    varX: 30,
    fixedX: 30,
    prevFixedX: 30,
    wallX: 470,
    wallW: 12,
    speed: 190,
    varTunneled: false,
    fixedBlocked: false,
    timer: 0,
    timeline: []
  };

  function resetGameLoop() {
    glState.loop = E.FixedTimestep.createLoopState({ fixedDt: glState.fixedDt, maxFrameDt: glState.maxFrameDt });
    glState.varX = 30;
    glState.fixedX = 30;
    glState.prevFixedX = 30;
    glState.varTunneled = false;
    glState.fixedBlocked = false;
    glState.timeline = [];
    glState.pendingSpike = 0;
    renderGameLoop();
  }

  function stepGameLoopFrame(rawDt) {
    // Variable dt update
    if (!glState.varTunneled) {
      const next = glState.varX + glState.speed * rawDt;
      if (glState.varX < glState.wallX && next > glState.wallX + glState.wallW) {
        glState.varTunneled = true;
        glState.varX = next;
      } else if (next >= glState.wallX && next <= glState.wallX + glState.wallW) {
        glState.varX = glState.wallX;
      } else {
        glState.varX = next;
      }
    } else {
      glState.varX += glState.speed * rawDt;
    }

    // Auto-loop back if both reach past right wall
    if (glState.varX > 730) {
      glState.varX = 30; glState.fixedX = 30; glState.prevFixedX = 30;
      glState.varTunneled = false; glState.fixedBlocked = false;
    }

    const entry = E.FixedTimestep.advanceLoop(glState.loop, rawDt, (sdt) => {
      glState.prevFixedX = glState.fixedX;
      if (!glState.fixedBlocked) {
        const next = glState.fixedX + glState.speed * sdt;
        if (next >= glState.wallX) {
          glState.fixedX = glState.wallX;
          glState.fixedBlocked = true;
        } else {
          glState.fixedX = next;
        }
      }
    });

    glState.timeline.push({ ...entry });
    if (glState.timeline.length > 26) glState.timeline.shift();
  }

  function renderGameLoop() {
    if (!glState.loop) resetGameLoop();
    const useInterp = $('glInterp').checked;
    const drawFixedX = useInterp
      ? glState.prevFixedX * (1 - glState.loop.alpha) + glState.fixedX * glState.loop.alpha
      : glState.fixedX;

    const canvas = $('glCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, w, h);

    // Track dividers
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    // Thin wall across both lanes
    ctx.fillStyle = '#475569';
    ctx.fillRect(glState.wallX, 16, glState.wallW, h - 32);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('THIN WALL (12px)', glState.wallX - 42, 13);

    // Lane 1: Variable dt
    ctx.fillStyle = '#fb7185';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('Variable dt (unsafe!)', 14, 24);
    ctx.fillStyle = glState.varTunneled ? '#fb7185' : '#fbbf24';
    ctx.beginPath(); ctx.arc(clamp(glState.varX, 16, w - 16), 58, 12, 0, Math.PI * 2); ctx.fill();
    if (glState.varTunneled) {
      ctx.fillStyle = '#fecdd3';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('TUNNELED THROUGH WALL!', glState.wallX + 26, 62);
    }

    // Lane 2: Fixed timestep
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`Fixed-Timestep Accumulator (${Math.round(1 / glState.fixedDt)} Hz)`, 14, 124);
    ctx.fillStyle = '#34d399';
    ctx.beginPath(); ctx.arc(clamp(drawFixedX, 16, w - 16), 156, 12, 0, Math.PI * 2); ctx.fill();
    if (glState.fixedBlocked) {
      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('STOPPED CLEANLY AT WALL', glState.wallX + 26, 160);
    }

    $('glKpiSteps').textContent = glState.loop.totalSteps;
    $('glKpiSimT').textContent = `simTime = ${glState.loop.simTime.toFixed(2)} s`;
    $('glKpiAcc').textContent = `${(glState.loop.accumulator * 1000).toFixed(1)} ms`;
    $('glKpiAlpha').textContent = `α = ${glState.loop.alpha.toFixed(2)}`;
    const vw = $('glKpiVarWall');
    vw.textContent = glState.varTunneled ? 'TUNNELED!' : glState.varX >= glState.wallX - 2 ? 'STOPPED' : 'MOVING';
    vw.className = `kpi-value ${glState.varTunneled ? 'err' : 'warn'}`;
    $('glKpiFixWall').textContent = glState.fixedBlocked ? 'STOPPED OK' : 'MOVING';

    // Frame Timeline SVG
    const svg = $('glTimelineSvg');
    const sw = 820, sh = 220, padL = 44, padR = 16, padT = 22, padB = 30;
    const pw = sw - padL - padR, ph = sh - padT - padB;
    const colW = pw / 26;
    const maxSteps = Math.max(4, ...glState.timeline.map((e) => e.stepsThisFrame));

    let out = `<rect x="${padL}" y="${padT}" width="${pw}" height="${ph}" fill="#0b1019" stroke="#1e293b"/>`;
    out += `<text x="${padL}" y="14" font-size="10.5" fill="#94a3b8" font-family="monospace">Each column = 1 render frame | Blocks = fixed physics sub-steps executed (amber = spike, rose = clamped)</text>`;
    glState.timeline.forEach((e, i) => {
      const x = padL + i * colW + 3;
      const bw = Math.max(6, colW - 6);
      const blockH = Math.min(20, (ph - 22) / Math.max(1, maxSteps));
      for (let s = 0; s < e.stepsThisFrame; s++) {
        const y = padT + ph - 16 - (s + 1) * (blockH + 2);
        const col = e.wasClamped ? '#fb7185' : e.stepsThisFrame >= 3 ? '#fbbf24' : '#34d399';
        out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${blockH.toFixed(1)}" rx="2" fill="${col}"/>`;
      }
      out += `<text x="${(x + bw * 0.5).toFixed(1)}" y="${padT + ph - 4}" text-anchor="middle" font-size="8.5" fill="#64748b" font-family="monospace">${(e.rawFrameDt * 1000).toFixed(0)}</text>`;
    });
    out += `<text x="${padL + pw}" y="${sh - 8}" text-anchor="end" font-size="10" fill="#64748b" font-family="monospace">raw frame dt (ms)</text>`;
    svg.innerHTML = out;
  }

  /* ==========================================================================
     LAB 8: ROLLBACK NETCODE & CLIENT-SIDE PREDICTION
     ========================================================================== */
  const netState = {
    playing: true,
    sim: null,
    auto: true,
    p1ManualDir: 0,
    p2FlipDir: 1,
    timer: 0
  };

  function resetNetcode() {
    netState.sim = E.RollbackNetcode.createSim({
      rttMs: Number($('netRtt').value),
      packetLoss: Number($('netLoss').value) / 100,
      mode: document.querySelector('.net-mode.active')?.dataset.mode || 'rollback',
      inputDelay: 2
    });
    renderNetcode();
  }

  function stepNetcode() {
    const sim = netState.sim;
    if (!sim) return;
    sim.rttMs = Number($('netRtt').value);
    sim.packetLoss = Number($('netLoss').value) / 100;
    const p1Dir = netState.auto ? (Math.sin(sim.tick * 0.09) > 0.1 ? 1 : -1) : netState.p1ManualDir;
    const p2Dir = netState.auto
      ? ((Math.floor(sim.tick / 18) % 2 === 0 ? 1 : -1) * netState.p2FlipDir)
      : netState.p2FlipDir;
    E.RollbackNetcode.stepTick(sim, p1Dir, p2Dir);
  }

  function renderNetcode() {
    const sim = netState.sim;
    if (!sim) return;
    const canvas = $('netCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, w, h);

    // Arena floor
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, 128); ctx.lineTo(w - 20, 128); ctx.stroke();

    // True P2 Ghost (dashed)
    ctx.strokeStyle = '#fb7185';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 2;
    ctx.strokeRect(sim.p2Auth.x - 16, 86, 32, 42);
    ctx.setLineDash([]);
    ctx.fillStyle = '#fda4af';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TRUE P2', sim.p2Auth.x, 78);

    // Predicted/Delayed P2
    ctx.fillStyle = 'rgba(251,113,133,0.72)';
    ctx.fillRect(sim.p2Pred.x - 16, 86, 32, 42);
    ctx.fillStyle = '#fff';
    ctx.fillText('P2', sim.p2Pred.x, 111);

    // P1 Local
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(sim.p1.x - 16, 86, 32, 42);
    ctx.fillStyle = '#06101b';
    ctx.fillText('P1', sim.p1.x, 111);
    ctx.textAlign = 'left';

    // Error bridge line
    const err = Math.abs(sim.p2Pred.x - sim.p2Auth.x);
    if (err > 1) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sim.p2Pred.x, 62); ctx.lineTo(sim.p2Auth.x, 62); ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`Δ=${err.toFixed(1)}px`, (sim.p2Pred.x + sim.p2Auth.x) * 0.5 - 18, 55);
    }

    // KPIs
    $('netKpiTick').textContent = `T${sim.tick}`;
    $('netKpiDelay').textContent = `${sim.oneWayTicks} frames one-way`;
    $('netKpiRollbacks').textContent = sim.rollbackCount;
    $('netKpiResim').textContent = `${sim.totalReSimTicks} ticks re-simulated`;
    $('netKpiErr').textContent = `${err.toFixed(1)} px`;
    $('netKpiFeel').textContent = sim.mode === 'rollback' ? '0f Instant' : `${Math.max(sim.inputDelay, sim.oneWayTicks)}f Delayed`;
    $('netKpiFeel').className = `kpi-value ${sim.mode === 'rollback' ? 'ok' : 'warn'}`;
    $('netModeTag').textContent = sim.mode === 'rollback' ? 'ROLLBACK' : 'INPUT DELAY';
    $('netModeTag').className = `tag ${sim.mode === 'rollback' ? 'ok' : 'warn'}`;

    $('netLog').innerHTML = sim.logs.length
      ? sim.logs.map((l) => `<div>${esc(l)}</div>`).join('')
      : `<div class="muted">Waiting for remote input misprediction...</div>`;

    // Timeline SVG
    const svg = $('netTimelineSvg');
    const sw = 760, sh = 175, padL = 56, padR = 14, padT = 22, padB = 26;
    const pw = sw - padL - padR;
    const cellW = pw / 36;
    let out = `<rect x="${padL}" y="${padT}" width="${pw}" height="122" fill="#0b1019" stroke="#1e293b"/>`;
    out += `<text x="${padL - 6}" y="52" text-anchor="end" font-size="10" fill="#38bdf8" font-family="monospace">P1 Local</text>`;
    out += `<text x="${padL - 6}" y="88" text-anchor="end" font-size="10" fill="#fb7185" font-family="monospace">P2 True</text>`;
    out += `<text x="${padL - 6}" y="124" text-anchor="end" font-size="10" fill="#fbbf24" font-family="monospace">Status</text>`;

    sim.events.forEach((ev, i) => {
      const x = padL + i * cellW + 2;
      const cw = Math.max(5, cellW - 4);
      out += `<rect x="${x.toFixed(1)}" y="36" width="${cw.toFixed(1)}" height="24" rx="2" fill="${ev.p1Dir > 0 ? '#38bdf8' : ev.p1Dir < 0 ? '#818cf8' : '#334155'}"/>`;
      out += `<rect x="${x.toFixed(1)}" y="72" width="${cw.toFixed(1)}" height="24" rx="2" fill="${ev.p2TrueDir > 0 ? '#fb7185' : ev.p2TrueDir < 0 ? '#c084fc' : '#334155'}"/>`;
      const stCol = ev.type === 'rollback' ? '#fbbf24' : ev.type === 'predict' ? '#1e3a5f' : ev.type === 'delay' ? '#64748b' : '#34d399';
      out += `<rect x="${x.toFixed(1)}" y="108" width="${cw.toFixed(1)}" height="24" rx="2" fill="${stCol}"/>`;
      if (ev.type === 'rollback') {
        out += `<text x="${(x + cw * 0.5).toFixed(1)}" y="124" text-anchor="middle" font-size="9" font-weight="700" fill="#06101b" font-family="monospace">R</text>`;
      }
      if (i % 4 === 0) {
        out += `<text x="${(x + cw * 0.5).toFixed(1)}" y="162" text-anchor="middle" font-size="9" fill="#64748b" font-family="monospace">${ev.tick}</text>`;
      }
    });
    out += `<text x="${padL}" y="14" font-size="9.5" fill="#94a3b8" font-family="monospace">Green=Confirmed  Blue=Predicted  Amber(R)=Rollback Rewind &amp; Re-simulate  Gray=Input Delay</text>`;
    svg.innerHTML = out;
  }

  /* ==========================================================================
     MODALS: TUTORIAL (18), REFERENCE, COMMAND PALETTE
     ========================================================================== */
  const TUT_STORAGE = 'physics-studio-tut-done-v1';
  let tutIndex = 0;
  let tutDone = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(TUT_STORAGE) || '[]');
    if (Array.isArray(saved)) tutDone = new Set(saved);
  } catch { /* ignore */ }

  function saveTutDone() {
    try { localStorage.setItem(TUT_STORAGE, JSON.stringify([...tutDone])); } catch { /* ignore */ }
  }

  function renderTutorial() {
    const total = TUTORIAL.length;
    const item = TUTORIAL[tutIndex];
    const pct = total ? (tutDone.size / total) * 100 : 0;
    $('tutProgFill').style.width = `${pct.toFixed(0)}%`;
    $('tutProgText').textContent = `${tutDone.size} / ${total} done`;
    $('tutMeta').textContent = `${tutIndex + 1} / ${total}`;

    $('tutNavList').innerHTML = TUTORIAL.map((t, i) => `
      <button class="tut-nav-item ${i === tutIndex ? 'active' : ''}" data-idx="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(t.title)}${tutDone.has(t.id) ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(t.level)} · ${esc(t.est)}</span>
      </button>`).join('');
    $('tutNavList').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { tutIndex = Number(b.dataset.idx); renderTutorial(); });
    });

    const isDone = tutDone.has(item.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8"><span class="tag">${esc(item.level)}</span><span class="tag indigo">${esc(item.est)}</span><span class="tag ok">${esc(LAB_LABELS[item.lab] || item.lab)}</span></div>
      <h3>${esc(item.title)}</h3>
      ${item.html}
      <div class="tut-done-bar">
        <label class="tut-check-row"><input type="checkbox" id="tutMarkDone" ${isDone ? 'checked' : ''} /> Mark lesson as completed</label>
        <span class="small muted">Saved locally in browser</span>
      </div>`;
    $('tutMarkDone').addEventListener('change', (ev) => {
      if (ev.target.checked) tutDone.add(item.id);
      else tutDone.delete(item.id);
      saveTutDone();
      renderTutorial();
    });
    $('tutPrev').disabled = tutIndex <= 0;
    $('tutNext').disabled = tutIndex >= total - 1;
  }

  function renderReference(query = '') {
    const q = query.trim().toLowerCase();
    const filtered = REFERENCE.filter((r) =>
      !q || r.cat.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || r.code.toLowerCase().includes(q) || r.notes.toLowerCase().includes(q)
    );
    $('refCount').textContent = `${filtered.length} / ${REFERENCE.length} items`;
    const grouped = {};
    filtered.forEach((r) => { (grouped[r.cat] = grouped[r.cat] || []).push(r); });
    $('refBody').innerHTML = Object.entries(grouped).map(([cat, list]) => `
      <div>
        <div class="ref-section-title">${esc(cat)}</div>
        ${list.map((r) => `<div class="card mb-8"><div class="card-head"><span>${esc(r.title)}</span></div><div class="card-body tight"><pre class="code-block" style="margin:0 0 6px;">${esc(r.code)}</pre><p class="small muted" style="margin:0;">${esc(r.notes)}</p></div></div>`).join('')}
      </div>`).join('') || `<p class="muted">No reference entries match "${esc(query)}".</p>`;
  }

  function getPaletteItems() {
    const items = [];
    VIEWS.forEach((v, i) => items.push({ cat: 'LAB', label: `${i + 1}. ${LAB_LABELS[v]}`, action: () => setView(v) }));
    TUTORIAL.forEach((t, i) => items.push({ cat: 'LESSON', label: t.title, action: () => { tutIndex = i; renderTutorial(); openModal('tutModal'); } }));
    REFERENCE.forEach((r) => items.push({ cat: 'REF', label: `${r.cat}: ${r.title}`, action: () => { $('refSearch').value = r.title; renderReference(r.title); openModal('refModal'); } }));
    return items;
  }

  function renderPalette(query = '') {
    const q = query.trim().toLowerCase();
    const list = getPaletteItems().filter((it) => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q)).slice(0, 24);
    $('palList').innerHTML = list.map((it, i) => `<button class="pal-item ${i === 0 ? 'active' : ''}" data-i="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${it.cat}</span></button>`).join('');
    $('palList').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => {
        closeModals();
        list[Number(b.dataset.i)].action();
      });
    });
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
    if (id === 'palModal') { $('palInput').value = ''; renderPalette(''); $('palInput').focus({ preventScroll: true }); }
    if (id === 'refModal') { renderReference($('refSearch').value); $('refSearch').focus({ preventScroll: true }); }
    if (id === 'tutModal') { renderTutorial(); }
  }
  function closeModals() {
    ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
  }

  /* ==========================================================================
     EVENT BINDINGS
     ========================================================================== */
  function bindEvents() {
    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));
    $('btnTutorial').addEventListener('click', () => openModal('tutModal'));
    $('btnRef').addEventListener('click', () => openModal('refModal'));
    $('btnPalette').addEventListener('click', () => openModal('palModal'));
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeModals));
    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => { if (e.target.id === id) closeModals(); });
    });

    $('tutPrev').addEventListener('click', () => { if (tutIndex > 0) { tutIndex--; renderTutorial(); } });
    $('tutNext').addEventListener('click', () => { if (tutIndex < TUTORIAL.length - 1) { tutIndex++; renderTutorial(); } });
    $('tutOpenLab').addEventListener('click', () => { const lab = TUTORIAL[tutIndex].lab; closeModals(); setView(lab); });
    $('tutResetProg').addEventListener('click', () => { tutDone.clear(); saveTutDone(); renderTutorial(); toast('Tutorial progress reset', 'warn'); });
    $('refSearch').addEventListener('input', (e) => renderReference(e.target.value));
    $('palInput').addEventListener('input', (e) => renderPalette(e.target.value));
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const first = $('palList').querySelector('button'); if (first) first.click(); }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); openModal('palModal'); return;
      }
      if (e.key === 'Escape') { closeModals(); return; }
      if (inInput) return;
      if (e.key === '?') { e.preventDefault(); openModal('refModal'); return; }
      const n = Number(e.key);
      if (n >= 1 && n <= VIEWS.length) setView(VIEWS[n - 1]);
    });

    // Lab 1: Integrators
    $('intPlay').addEventListener('click', () => {
      intState.playing = !intState.playing;
      $('intPlay').innerHTML = intState.playing ? '&#9208; Pause' : '&#9654; Play';
    });
    $('intStep').addEventListener('click', () => { stepIntegratorsOnce(); renderIntegrators(); });
    $('intReset').addEventListener('click', resetIntegrators);
    $('intMode').addEventListener('change', (e) => { intState.mode = e.target.value; resetIntegrators(); });
    const bindRange = (id, lblId, fmt, fn) => {
      $(id).addEventListener('input', (e) => {
        const v = Number(e.target.value);
        $(lblId).textContent = fmt(v);
        fn(v);
      });
    };
    bindRange('intDt', 'intDtVal', (v) => `${v.toFixed(2)} s`, (v) => { intState.dt = v; resetIntegrators(); });
    bindRange('intK', 'intKVal', (v) => v.toFixed(1), (v) => { intState.k = v; resetIntegrators(); });
    bindRange('intM', 'intMVal', (v) => v.toFixed(2), (v) => { intState.m = v; resetIntegrators(); });
    bindRange('intAmp', 'intAmpVal', (v) => v.toFixed(2), (v) => { intState.amp = v; resetIntegrators(); });
    ['intShowEuler', 'intShowSymp', 'intShowVerlet', 'intShowRK4'].forEach((id) => $(id).addEventListener('change', renderIntegrators));

    // Lab 2: Rigid bodies
    $('colPlay').addEventListener('click', () => {
      colState.playing = !colState.playing;
      $('colPlay').innerHTML = colState.playing ? '&#9208; Pause' : '&#9654; Play';
    });
    $('colClear').addEventListener('click', () => { colState.bodies = []; colState.lastImpulse = 0; renderCollisions(); });
    document.querySelectorAll('.col-pre').forEach((b) => b.addEventListener('click', () => loadColPreset(b.dataset.pre)));
    bindRange('colRest', 'colRestVal', (v) => v.toFixed(2), (v) => { colState.restitution = v; });
    bindRange('colGrav', 'colGravVal', (v) => String(v), (v) => { colState.gravity = v; });
    bindRange('colMass', 'colMassVal', (v) => v.toFixed(1), () => {});

    const colCanvas = $('colCanvas');
    colCanvas.addEventListener('pointerdown', (e) => {
      const pt = canvasCoords(colCanvas, e.clientX, e.clientY);
      colState.dragStart = pt; colState.dragCurr = pt;
      colCanvas.setPointerCapture(e.pointerId);
    });
    colCanvas.addEventListener('pointermove', (e) => {
      if (!colState.dragStart) return;
      colState.dragCurr = canvasCoords(colCanvas, e.clientX, e.clientY);
    });
    colCanvas.addEventListener('pointerup', () => {
      if (!colState.dragStart) return;
      const ds = colState.dragStart, dc = colState.dragCurr || ds;
      const mass = Number($('colMass').value);
      const r = 12 + mass * 2.8;
      colState.bodies.push(E.RigidBody2D.createBody({
        id: colState.nextId++,
        x: clamp(ds.x, r, colCanvas.width - r),
        y: clamp(ds.y, r, colCanvas.height - r),
        vx: (dc.x - ds.x) * 3.0,
        vy: (dc.y - ds.y) * 3.0,
        r, mass, e: colState.restitution
      }));
      colState.dragStart = null; colState.dragCurr = null;
      renderCollisions();
    });

    // Lab 3: SAT
    const satSvg = $('satSvg');
    satSvg.addEventListener('pointerdown', (e) => {
      const pt = svgCoords(satSvg, e.clientX, e.clientY);
      const { polyA, polyB } = getSatPolys();
      if (E.SAT.pointInPoly(pt.x, pt.y, polyA)) {
        satState.dragging = 'a';
        satState.dragOffset = { x: pt.x - satState.a.x, y: pt.y - satState.a.y };
        satSvg.setPointerCapture(e.pointerId);
      } else if (E.SAT.pointInPoly(pt.x, pt.y, polyB)) {
        satState.dragging = 'b';
        satState.dragOffset = { x: pt.x - satState.b.x, y: pt.y - satState.b.y };
        satSvg.setPointerCapture(e.pointerId);
      }
    });
    satSvg.addEventListener('pointermove', (e) => {
      if (!satState.dragging) return;
      const pt = svgCoords(satSvg, e.clientX, e.clientY);
      satState[satState.dragging].x = clamp(pt.x - satState.dragOffset.x, 40, 600);
      satState[satState.dragging].y = clamp(pt.y - satState.dragOffset.y, 40, 360);
      satState.selectedAxisIdx = null;
      renderSAT();
    });
    satSvg.addEventListener('pointerup', () => { satState.dragging = null; });
    $('satShapeA').addEventListener('change', (e) => { satState.a.shape = e.target.value; satState.selectedAxisIdx = null; renderSAT(); });
    $('satShapeB').addEventListener('change', (e) => { satState.b.shape = e.target.value; satState.selectedAxisIdx = null; renderSAT(); });
    bindRange('satRotA', 'satRotAVal', (v) => `${v}°`, (v) => { satState.a.rot = v; renderSAT(); });
    bindRange('satRotB', 'satRotBVal', (v) => `${v}°`, (v) => { satState.b.rot = v; renderSAT(); });
    $('satResolve').addEventListener('click', () => {
      const { polyA, polyB } = getSatPolys();
      const res = E.SAT.testPolygons(polyA, polyB);
      if (res.colliding && res.mtv) {
        satState.a.x += res.mtv.x;
        satState.a.y += res.mtv.y;
        toast(`Resolved overlap via MTV (${res.mtv.x.toFixed(1)}, ${res.mtv.y.toFixed(1)})`, 'ok');
        renderSAT();
      } else {
        toast('Polygons are already separated', 'warn');
      }
    });
    $('satReset').addEventListener('click', () => {
      satState.a = { shape: 'square', x: 245, y: 195, r: 58, rot: 18 };
      satState.b = { shape: 'pentagon', x: 390, y: 205, r: 62, rot: -12 };
      satState.selectedAxisIdx = null;
      $('satShapeA').value = 'square'; $('satShapeB').value = 'pentagon';
      $('satRotA').value = 18; $('satRotAVal').textContent = '18°';
      $('satRotB').value = -12; $('satRotBVal').textContent = '-12°';
      renderSAT();
    });

    // Lab 4: Broad-phase
    $('bpPlay').addEventListener('click', () => {
      bpState.playing = !bpState.playing;
      $('bpPlay').innerHTML = bpState.playing ? '&#9208; Pause' : '&#9654; Play';
    });
    $('bpRespawn').addEventListener('click', () => { respawnBroadPhase(); renderBroadPhase(0); });
    document.querySelectorAll('.bp-mode').forEach((b) => {
      b.addEventListener('click', () => {
        document.querySelectorAll('.bp-mode').forEach((x) => x.classList.toggle('active', x === b));
        bpState.mode = b.dataset.mode;
        renderBroadPhase(0);
      });
    });
    bindRange('bpCount', 'bpCountVal', (v) => String(v), (v) => { bpState.count = v; respawnBroadPhase(); renderBroadPhase(0); });
    bindRange('bpCell', 'bpCellVal', (v) => String(v), (v) => { bpState.cellSize = v; renderBroadPhase(0); });
    bindRange('bpCap', 'bpCapVal', (v) => String(v), (v) => { bpState.capacity = v; renderBroadPhase(0); });

    // Lab 5: Verlet Cloth
    $('clModeDrag').addEventListener('click', () => { clState.mode = 'drag'; $('clCanvas').classList.add('grab'); $('clCanvas').classList.remove('interactive'); });
    $('clModeTear').addEventListener('click', () => { clState.mode = 'tear'; $('clCanvas').classList.add('interactive'); $('clCanvas').classList.remove('grab'); });
    $('clReset').addEventListener('click', rebuildCloth);
    $('clPreset').addEventListener('change', (e) => { clState.preset = e.target.value; rebuildCloth(); });
    bindRange('clIters', 'clItersVal', (v) => String(v), (v) => { clState.iters = v; });
    bindRange('clGrav', 'clGravVal', (v) => String(v), (v) => { clState.grav = v; });
    bindRange('clWind', 'clWindVal', (v) => String(v), (v) => { clState.wind = v; });
    $('clAutoTear').addEventListener('change', (e) => { clState.autoTear = e.target.checked; });

    const clCanvas = $('clCanvas');
    clCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
    clCanvas.addEventListener('pointerdown', (e) => {
      const pt = canvasCoords(clCanvas, e.clientX, e.clientY);
      clState.isPointerDown = true;
      if (e.shiftKey) {
        const p = E.VerletCloth.findNearestParticle(clState.cloth, pt.x, pt.y, 24);
        if (p) { p.pinned = !p.pinned; return; }
      }
      if (clState.mode === 'tear' || e.button === 2) {
        E.VerletCloth.tearNear(clState.cloth, pt.x, pt.y, 18);
      } else {
        clState.dragParticle = E.VerletCloth.findNearestParticle(clState.cloth, pt.x, pt.y, 28);
      }
      clCanvas.setPointerCapture(e.pointerId);
    });
    clCanvas.addEventListener('pointermove', (e) => {
      if (!clState.isPointerDown) return;
      const pt = canvasCoords(clCanvas, e.clientX, e.clientY);
      if (clState.mode === 'tear' || e.buttons === 2) {
        E.VerletCloth.tearNear(clState.cloth, pt.x, pt.y, 18);
      } else if (clState.dragParticle) {
        clState.dragParticle.x = pt.x;
        clState.dragParticle.y = pt.y;
        clState.dragParticle.ox = pt.x;
        clState.dragParticle.oy = pt.y;
      }
    });
    clCanvas.addEventListener('pointerup', () => { clState.isPointerDown = false; clState.dragParticle = null; });

    // Lab 6: ECS
    bindRange('ecsCount', 'ecsCountVal', (v) => v.toLocaleString(), (v) => { ecsState.entityCount = v; renderECS(); });

    // Lab 7: Fixed Timestep
    $('glPlay').addEventListener('click', () => {
      glState.playing = !glState.playing;
      $('glPlay').innerHTML = glState.playing ? '&#9208; Pause' : '&#9654; Play';
    });
    $('glSpike150').addEventListener('click', () => { glState.pendingSpike = 0.15; toast('Injected +150ms lag spike!', 'warn'); });
    $('glSpike300').addEventListener('click', () => { glState.pendingSpike = 0.30; toast('Injected +300ms lag spike!', 'err'); });
    $('glReset').addEventListener('click', resetGameLoop);
    $('glHz').addEventListener('change', (e) => { glState.fixedDt = 1 / Number(e.target.value); resetGameLoop(); });
    bindRange('glFrameMs', 'glFrameMsVal', (v) => `${v} ms`, (v) => { glState.avgFrameMs = v; });
    bindRange('glClamp', 'glClampVal', (v) => `${v.toFixed(2)} s`, (v) => { glState.maxFrameDt = v; if (glState.loop) glState.loop.maxFrameDt = v; });

    // Lab 8: Rollback Netcode
    $('netPlay').addEventListener('click', () => {
      netState.playing = !netState.playing;
      $('netPlay').innerHTML = netState.playing ? '&#9208; Pause' : '&#9654; Play';
    });
    $('netBurst').addEventListener('click', () => { netState.p2FlipDir *= -1; toast('P2 suddenly reversed direction!', 'warn'); });
    $('netReset').addEventListener('click', resetNetcode);
    document.querySelectorAll('.net-mode').forEach((b) => {
      b.addEventListener('click', () => {
        document.querySelectorAll('.net-mode').forEach((x) => x.classList.toggle('active', x === b));
        resetNetcode();
      });
    });
    bindRange('netRtt', 'netRttVal', (v) => `${v} ms`, () => {});
    bindRange('netLoss', 'netLossVal', (v) => `${v}%`, () => {});
    $('netAuto').addEventListener('change', (e) => { netState.auto = e.target.checked; });
    const holdBtn = (id, dir) => {
      const el = $(id);
      el.addEventListener('pointerdown', () => { netState.auto = false; $('netAuto').checked = false; netState.p1ManualDir = dir; });
      el.addEventListener('pointerup', () => { netState.p1ManualDir = 0; });
      el.addEventListener('pointerleave', () => { netState.p1ManualDir = 0; });
    };
    holdBtn('netP1Left', -1);
    holdBtn('netP1Right', 1);
  }

  /* ==========================================================================
     MAIN ANIMATION LOOP
     ========================================================================== */
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;

    if (activeView === 'integrators') {
      if (intState.playing) {
        intState.accum += dt;
        const visualStep = 0.06;
        while (intState.accum >= visualStep) {
          stepIntegratorsOnce();
          intState.accum -= visualStep;
        }
        renderIntegrators();
      }
    } else if (activeView === 'collisions') {
      if (colState.playing) stepCollisions(dt);
      renderCollisions();
    } else if (activeView === 'broadphase') {
      renderBroadPhase(dt);
    } else if (activeView === 'cloth') {
      renderCloth(1 / 60);
    } else if (activeView === 'gameloop') {
      if (glState.playing) {
        glState.timer += dt;
        const interval = glState.avgFrameMs / 1000;
        if (glState.timer >= interval) {
          glState.timer = 0;
          const jitter = (Math.random() - 0.5) * 0.004;
          const rawDt = Math.max(0.004, interval + jitter) + glState.pendingSpike;
          glState.pendingSpike = 0;
          stepGameLoopFrame(rawDt);
          renderGameLoop();
        }
      }
    } else if (activeView === 'netcode') {
      if (netState.playing) {
        netState.timer += dt;
        if (netState.timer >= 0.09) {
          netState.timer = 0;
          stepNetcode();
          renderNetcode();
        }
      }
    }

    requestAnimationFrame(frame);
  }

  /* ==========================================================================
     INIT
     ========================================================================== */
  bindEvents();
  resetIntegrators();
  loadColPreset('elastic-headon');
  respawnBroadPhase();
  rebuildCloth();
  renderSAT();
  renderECS();
  resetGameLoop();
  resetNetcode();
  requestAnimationFrame(frame);
})();
