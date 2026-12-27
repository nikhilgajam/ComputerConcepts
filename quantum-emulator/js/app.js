/* ============================================================================
   Quantum Computing Studio — Interactive UI & Visualization Controller
   Zero external dependencies. Exact double-precision complex statevector labs.
   ============================================================================ */
(function () {
  'use strict';

  const QE = window.QuantumEngines;
  const REF = window.QUANTUM_REFERENCE || [];
  const TUT = window.QUANTUM_TUTORIAL || [];
  const LS_TUT_DONE = 'qc_studio_tut_done_v1';

  const VIEWS = ['bloch', 'circuit', 'entangle', 'grover', 'dj', 'teleport', 'qec', 'qft'];
  const VIEW_LABELS = {
    bloch: 'Bloch Sphere & Gates',
    circuit: 'Circuit Composer',
    entangle: 'Entanglement & Purity',
    grover: 'Grover’s Search',
    dj: 'Deutsch–Jozsa Algorithm',
    teleport: 'Quantum Teleportation',
    qec: 'Error Correction & T1/T2',
    qft: 'QFT & Shor’s Demo'
  };

  // --- Helpers ---
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  function phaseColor(rad) {
    const deg = ((rad * 180) / Math.PI + 360) % 360;
    return `hsl(${Math.round(deg)}, 78%, 62%)`;
  }

  function toast(msg, kind = 'ok') {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s';
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  function copyText(text, label = 'Copied to clipboard') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(label, 'ok')).catch(() => toast('Copy unavailable', 'warn'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        toast(label, 'ok');
      } catch {
        toast('Copy unavailable', 'warn');
      }
      ta.remove();
    }
  }

  // --- Global App State ---
  const state = {
    view: 'bloch',
    bloch: {
      alpha: QE.c(1, 0),
      beta: QE.c(0, 0),
      history: [],
      undo: [],
      lastGate: 'I',
      lastAngle: Math.PI / 2,
      camAz: -36, // degrees
      camEl: 22   // degrees
    },
    circuit: {
      n: 3,
      cols: [],
      step: 0,
      tool: 'H',
      pending: [], // [{col, q}] for multi-qubit gate placement
      shots: null
    },
    entangle: {
      preset: 'phi-plus',
      n: 2,
      sv: null,
      baseSv: null,
      meta: null,
      collapsed: null
    },
    grover: {
      n: 3,
      target: 5,
      iter: 0,
      maxIters: 6,
      showOracle: false
    },
    dj: {
      n: 3,
      oracle: 'balanced-x0',
      step: 3
    },
    teleport: {
      thetaDeg: 60,
      phiDeg: 45,
      branchIdx: 0
    },
    qec: {
      thetaDeg: 65,
      phiDeg: 30,
      errors: [],
      T1: 60,
      T2: 80
    },
    qft: {
      preset: 'ket0',
      inverse: false,
      shorN: 15,
      shorA: 7
    },
    tut: {
      idx: 0,
      done: loadTutDone()
    },
    ref: {
      cat: 'All',
      q: ''
    },
    pal: {
      items: [],
      sel: 0
    }
  };

  function loadTutDone() {
    try {
      const raw = localStorage.getItem(LS_TUT_DONE);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  function saveTutDone() {
    try {
      localStorage.setItem(LS_TUT_DONE, JSON.stringify([...state.tut.done]));
    } catch {
      // ignore storage errors
    }
  }

  // --- Navigation ---
  function switchView(name) {
    if (!VIEWS.includes(name)) return;
    state.view = name;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === name);
    });
    document.querySelectorAll('.view').forEach((el) => {
      el.classList.toggle('active', el.id === `view-${name}`);
    });
    const stage = $('stage');
    if (stage) stage.scrollTop = 0;
    renderActiveView();
  }

  function renderActiveView() {
    switch (state.view) {
      case 'bloch': renderBloch(); break;
      case 'circuit': renderCircuit(); break;
      case 'entangle': renderEntangle(); break;
      case 'grover': renderGrover(); break;
      case 'dj': renderDJ(); break;
      case 'teleport': renderTeleport(); break;
      case 'qec': renderQEC(); break;
      case 'qft': renderQFT(); break;
    }
  }

  // --- Reusable 3D-Projected SVG Bloch Sphere Renderer ---
  function makeBlochProjector(cx, cy, R, azDeg, elDeg) {
    const az = (azDeg * Math.PI) / 180;
    const el = (elDeg * Math.PI) / 180;
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    const ce = Math.cos(el);
    const se = Math.sin(el);
    // Physics convention: x toward front-left, y toward front-right, z straight up
    return (x, y, z) => {
      const rx = -x * sa + y * ca;
      const ry = x * ca + y * sa;
      const sy = ry * se + z * ce;
      const depth = ry * ce - z * se;
      return {
        px: cx + rx * R,
        py: cy - sy * R,
        depth
      };
    };
  }

  function buildBlochSvgMarkup(vec, opts = {}) {
    const w = opts.width || 460;
    const h = opts.height || 360;
    const cx = w / 2;
    const cy = h / 2 + 4;
    const R = opts.radius || Math.min(w, h) * 0.36;
    const azDeg = opts.azDeg ?? -36;
    const elDeg = opts.elDeg ?? 22;
    const compact = !!opts.compact;
    const proj = makeBlochProjector(cx, cy, R, azDeg, elDeg);

    const parts = [];
    const uid = opts.uid || 'bs';
    parts.push(`<defs>
      <radialGradient id="${uid}_grad" cx="38%" cy="32%" r="65%">
        <stop offset="0%" stop-color="rgba(56,189,248,0.16)"/>
        <stop offset="70%" stop-color="rgba(15,23,42,0.18)"/>
        <stop offset="100%" stop-color="rgba(9,13,20,0.45)"/>
      </radialGradient>
    </defs>`);

    // Outer sphere silhouette
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${uid}_grad)" stroke="rgba(148,163,184,0.34)" stroke-width="${compact ? 1.1 : 1.5}"/>`);

    // Draw great circles (equator + XZ + YZ meridians) with front/back depth styling
    const drawCircle = (ptFn, strokeFront, strokeBack) => {
      const segs = 64;
      let backD = '';
      let frontD = '';
      let prev = null;
      for (let i = 0; i <= segs; i++) {
        const a = (2 * Math.PI * i) / segs;
        const p3 = ptFn(a);
        const p = proj(p3[0], p3[1], p3[2]);
        if (prev) {
          const midD = (prev.depth + p.depth) * 0.5;
          const seg = `M${prev.px.toFixed(1)},${prev.py.toFixed(1)}L${p.px.toFixed(1)},${p.py.toFixed(1)}`;
          if (midD >= 0) frontD += seg;
          else backD += seg;
        }
        prev = p;
      }
      if (backD) parts.push(`<path d="${backD}" fill="none" stroke="${strokeBack}" stroke-width="${compact ? 0.9 : 1.1}" stroke-dasharray="3 3"/>`);
      if (frontD) parts.push(`<path d="${frontD}" fill="none" stroke="${strokeFront}" stroke-width="${compact ? 1.0 : 1.35}"/>`);
    };

    drawCircle((a) => [Math.cos(a), Math.sin(a), 0], 'rgba(56,189,248,0.46)', 'rgba(56,189,248,0.18)');
    drawCircle((a) => [Math.cos(a), 0, Math.sin(a)], 'rgba(148,163,184,0.28)', 'rgba(148,163,184,0.11)');
    drawCircle((a) => [0, Math.cos(a), Math.sin(a)], 'rgba(148,163,184,0.24)', 'rgba(148,163,184,0.10)');

    // Axes lines
    const axes = [
      { a: [-1, 0, 0], b: [1, 0, 0], lp: '|+⟩', ln: '|−⟩', col: '#38bdf8' },
      { a: [0, -1, 0], b: [0, 1, 0], lp: '|+i⟩', ln: '|−i⟩', col: '#c084fc' },
      { a: [0, 0, -1], b: [0, 0, 1], lp: '|0⟩', ln: '|1⟩', col: '#94a3b8' }
    ];
    axes.forEach((ax) => {
      const p1 = proj(...ax.a);
      const p2 = proj(...ax.b);
      parts.push(`<line x1="${p1.px.toFixed(1)}" y1="${p1.py.toFixed(1)}" x2="${p2.px.toFixed(1)}" y2="${p2.py.toFixed(1)}" stroke="rgba(148,163,184,0.34)" stroke-width="1" stroke-dasharray="2.5 3"/>`);
      if (!compact) {
        const lpos = proj(ax.b[0] * 1.18, ax.b[1] * 1.18, ax.b[2] * 1.16);
        const lneg = proj(ax.a[0] * 1.18, ax.a[1] * 1.18, ax.a[2] * 1.16);
        parts.push(`<text x="${lpos.px.toFixed(1)}" y="${(lpos.py + 4).toFixed(1)}" text-anchor="middle" fill="${ax.col}" font-family="var(--font-mono)" font-size="12" font-weight="700">${ax.lp}</text>`);
        parts.push(`<text x="${lneg.px.toFixed(1)}" y="${(lneg.py + 4).toFixed(1)}" text-anchor="middle" fill="rgba(148,163,184,0.78)" font-family="var(--font-mono)" font-size="11">${ax.ln}</text>`);
      } else {
        const z0 = proj(0, 0, 1.24);
        const z1 = proj(0, 0, -1.24);
        const xp = proj(1.24, 0, 0);
        if (ax.lp === '|0⟩') {
          parts.push(`<text x="${z0.px.toFixed(1)}" y="${(z0.py + 3).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="10">|0⟩</text>`);
          parts.push(`<text x="${z1.px.toFixed(1)}" y="${(z1.py + 3).toFixed(1)}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">|1⟩</text>`);
        }
        if (ax.lp === '|+⟩') {
          parts.push(`<text x="${xp.px.toFixed(1)}" y="${(xp.py + 3).toFixed(1)}" text-anchor="middle" fill="#7dd3fc" font-family="var(--font-mono)" font-size="9.5">|+⟩</text>`);
        }
      }
    });

    // Projection arcs (theta & phi) when not compact and vector is non-trivial
    const rLen = Math.hypot(vec.x, vec.y, vec.z);
    const origin = proj(0, 0, 0);
    const tip = proj(vec.x, vec.y, vec.z);
    const xyProj = proj(vec.x, vec.y, 0);

    if (rLen > 0.05) {
      const xyLen = Math.hypot(vec.x, vec.y);
      if (xyLen > 0.04) {
        parts.push(`<line x1="${tip.px.toFixed(1)}" y1="${tip.py.toFixed(1)}" x2="${xyProj.px.toFixed(1)}" y2="${xyProj.py.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 2.5"/>`);
        parts.push(`<line x1="${origin.px.toFixed(1)}" y1="${origin.py.toFixed(1)}" x2="${xyProj.px.toFixed(1)}" y2="${xyProj.py.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 2.5"/>`);
        if (!compact) {
          const phi = Math.atan2(vec.y, vec.x);
          const phiNorm = phi < 0 ? phi + 2 * Math.PI : phi;
          if (phiNorm > 0.05) {
            let arcD = '';
            const steps = 20;
            for (let i = 0; i <= steps; i++) {
              const a = (phiNorm * i) / steps;
              const p = proj(0.32 * Math.cos(a), 0.32 * Math.sin(a), 0);
              arcD += (i === 0 ? 'M' : 'L') + `${p.px.toFixed(1)},${p.py.toFixed(1)}`;
            }
            parts.push(`<path d="${arcD}" fill="none" stroke="#c084fc" stroke-width="1.5" opacity="0.85"/>`);
          }
          const theta = Math.acos(Math.max(-1, Math.min(1, vec.z / rLen)));
          if (theta > 0.08) {
            const ux = vec.x / xyLen;
            const uy = vec.y / xyLen;
            let tArc = '';
            const steps = 16;
            for (let i = 0; i <= steps; i++) {
              const t = (theta * i) / steps;
              const p = proj(0.36 * Math.sin(t) * ux, 0.36 * Math.sin(t) * uy, 0.36 * Math.cos(t));
              tArc += (i === 0 ? 'M' : 'L') + `${p.px.toFixed(1)},${p.py.toFixed(1)}`;
            }
            parts.push(`<path d="${tArc}" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity="0.85"/>`);
          }
        }
      }

      // Main state vector arrow
      const vColor = opts.color || '#34d399';
      parts.push(`<line x1="${origin.px.toFixed(1)}" y1="${origin.py.toFixed(1)}" x2="${tip.px.toFixed(1)}" y2="${tip.py.toFixed(1)}" stroke="${vColor}" stroke-width="${compact ? 2.4 : 3.2}" stroke-linecap="round"/>`);
      parts.push(`<circle cx="${tip.px.toFixed(1)}" cy="${tip.py.toFixed(1)}" r="${compact ? 4.2 : 5.8}" fill="${vColor}" stroke="#070a0f" stroke-width="1.4"/>`);
      if (!compact) {
        parts.push(`<circle cx="${tip.px.toFixed(1)}" cy="${tip.py.toFixed(1)}" r="10" fill="${vColor}" opacity="0.18"/>`);
      }
    } else {
      // Maximally mixed center glow
      parts.push(`<circle cx="${origin.px.toFixed(1)}" cy="${origin.py.toFixed(1)}" r="9" fill="#fbbf24" opacity="0.25"/>`);
      parts.push(`<circle cx="${origin.px.toFixed(1)}" cy="${origin.py.toFixed(1)}" r="4.5" fill="#fbbf24"/>`);
    }

    parts.push(`<circle cx="${origin.px.toFixed(1)}" cy="${origin.py.toFixed(1)}" r="${compact ? 2.2 : 3}" fill="#e2e8f0"/>`);
    return parts.join('');
  }

  // --- Shared SVG Circuit Diagram Renderer ---
  function renderCircuitSvg(svgEl, n, cols, opts = {}) {
    if (!svgEl) return;
    const interactive = !!opts.interactive;
    const activeCol = opts.activeCol ?? -1; // column just executed
    const pending = opts.pending || [];
    const labelW = 54;
    const colW = opts.colW || 62;
    const rowH = opts.rowH || 46;
    const padY = 26;
    const totalCols = cols.length;
    const width = Math.max(interactive ? 420 : 280, labelW + totalCols * colW + 30);
    const height = padY * 2 + (n - 1) * rowH + 14;
    svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const wireY = (q) => padY + q * rowH;
    const colX = (c) => labelW + c * colW + colW / 2;

    const parts = [];

    // Active step highlight column
    if (activeCol >= 0 && activeCol < totalCols) {
      const hx = labelW + activeCol * colW + 4;
      parts.push(`<rect x="${hx}" y="6" width="${colW - 8}" height="${height - 12}" rx="6" fill="rgba(56,189,248,0.09)" stroke="rgba(56,189,248,0.4)" stroke-dasharray="3 2"/>`);
    }

    // Wires & labels
    for (let q = 0; q < n; q++) {
      const y = wireY(q);
      const qLabel = opts.wireLabels ? opts.wireLabels[q] : `q${q}`;
      parts.push(`<text x="10" y="${y + 4}" fill="#94a3b8" font-family="var(--font-mono)" font-size="12" font-weight="700">${esc(qLabel)}</text>`);
      parts.push(`<line x1="${labelW}" y1="${y}" x2="${width - 14}" y2="${y}" stroke="#2d3d57" stroke-width="2"/>`);
    }

    // Column index labels
    if (interactive) {
      for (let c = 0; c < totalCols; c++) {
        parts.push(`<text x="${colX(c)}" y="15" text-anchor="middle" fill="${c === activeCol ? '#7dd3fc' : '#64748b'}" font-family="var(--font-mono)" font-size="10">${c + 1}</text>`);
      }
    }

    // Hit slots for interactive mode
    if (interactive) {
      for (let c = 0; c < totalCols; c++) {
        for (let q = 0; q < n; q++) {
          const x = colX(c) - 20;
          const y = wireY(q) - 18;
          const isPend = pending.some((p) => p.col === c && p.q === q);
          parts.push(`<g class="circuit-cell" data-col="${c}" data-q="${q}">
            <rect class="cell-hit" x="${x}" y="${y}" width="40" height="36" rx="5" fill="${isPend ? 'rgba(52,211,153,0.2)' : 'transparent'}" stroke="${isPend ? '#34d399' : 'transparent'}" stroke-width="1.3"/>
          </g>`);
        }
      }
    }

    // Gate palette colors
    const gateColor = (g) => {
      if (g === 'H' || g === 'CH') return { bg: '#0c2438', stroke: '#38bdf8', text: '#7dd3fc' };
      if (['X', 'Y', 'Z'].includes(g)) return { bg: '#2b131d', stroke: '#fb7185', text: '#fda4af' };
      if (['S', 'Sdg', 'T', 'Tdg'].includes(g)) return { bg: '#231635', stroke: '#c084fc', text: '#e9d5ff' };
      if (['Rx', 'Ry', 'Rz'].includes(g)) return { bg: '#281e0c', stroke: '#fbbf24', text: '#fde68a' };
      return { bg: '#0c241c', stroke: '#34d399', text: '#6ee7b7' };
    };

    const gateDisplay = (op) => {
      const map = { Sdg: 'S†', Tdg: 'T†' };
      if (map[op.gate]) return map[op.gate];
      if (['Rx', 'Ry', 'Rz'].includes(op.gate)) return `${op.gate}`;
      if (op.gate === 'CH') return 'H';
      return op.gate;
    };

    // Draw gates
    for (let c = 0; c < totalCols; c++) {
      const col = Array.isArray(cols[c]) ? cols[c] : (cols[c] ? [cols[c]] : []);
      const x = colX(c);
      col.forEach((op) => {
        if (!op) return;
        const clickAttr = interactive ? ` style="pointer-events:none"` : '';
        if (op.gate === 'CNOT') {
          const yc = wireY(op.control);
          const yt = wireY(op.target);
          parts.push(`<g${clickAttr}>
            <line x1="${x}" y1="${yc}" x2="${x}" y2="${yt}" stroke="#34d399" stroke-width="2"/>
            <circle cx="${x}" cy="${yc}" r="5.5" fill="#34d399"/>
            <circle cx="${x}" cy="${yt}" r="12" fill="#090d14" stroke="#34d399" stroke-width="2"/>
            <line x1="${x - 7}" y1="${yt}" x2="${x + 7}" y2="${yt}" stroke="#34d399" stroke-width="2"/>
            <line x1="${x}" y1="${yt - 7}" x2="${x}" y2="${yt + 7}" stroke="#34d399" stroke-width="2"/>
          </g>`);
        } else if (op.gate === 'CZ') {
          const yc = wireY(op.control);
          const yt = wireY(op.target);
          parts.push(`<g${clickAttr}>
            <line x1="${x}" y1="${yc}" x2="${x}" y2="${yt}" stroke="#34d399" stroke-width="2"/>
            <circle cx="${x}" cy="${yc}" r="5.5" fill="#34d399"/>
            <circle cx="${x}" cy="${yt}" r="5.5" fill="#34d399"/>
          </g>`);
        } else if (op.gate === 'SWAP') {
          const y1 = wireY(op.control);
          const y2 = wireY(op.target);
          const drawX = (yy) => `<line x1="${x - 6}" y1="${yy - 6}" x2="${x + 6}" y2="${yy + 6}" stroke="#38bdf8" stroke-width="2.2"/><line x1="${x - 6}" y1="${yy + 6}" x2="${x + 6}" y2="${yy - 6}" stroke="#38bdf8" stroke-width="2.2"/>`;
          parts.push(`<g${clickAttr}>
            <line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#38bdf8" stroke-width="2"/>
            ${drawX(y1)}${drawX(y2)}
          </g>`);
        } else if (op.gate === 'CCX') {
          const y1 = wireY(op.control);
          const y2 = wireY(op.control2);
          const yt = wireY(op.target);
          const minY = Math.min(y1, y2, yt);
          const maxY = Math.max(y1, y2, yt);
          parts.push(`<g${clickAttr}>
            <line x1="${x}" y1="${minY}" x2="${x}" y2="${maxY}" stroke="#34d399" stroke-width="2"/>
            <circle cx="${x}" cy="${y1}" r="5.2" fill="#34d399"/>
            <circle cx="${x}" cy="${y2}" r="5.2" fill="#34d399"/>
            <circle cx="${x}" cy="${yt}" r="12" fill="#090d14" stroke="#34d399" stroke-width="2"/>
            <line x1="${x - 7}" y1="${yt}" x2="${x + 7}" y2="${yt}" stroke="#34d399" stroke-width="2"/>
            <line x1="${x}" y1="${yt - 7}" x2="${x}" y2="${yt + 7}" stroke="#34d399" stroke-width="2"/>
          </g>`);
        } else if (op.gate === 'CH') {
          const yc = wireY(op.control);
          const yt = wireY(op.target);
          const st = gateColor('CH');
          parts.push(`<g${clickAttr}>
            <line x1="${x}" y1="${yc}" x2="${x}" y2="${yt}" stroke="#38bdf8" stroke-width="2"/>
            <circle cx="${x}" cy="${yc}" r="5.2" fill="#38bdf8"/>
            <rect x="${x - 15}" y="${yt - 14}" width="30" height="28" rx="4" fill="${st.bg}" stroke="${st.stroke}" stroke-width="1.8"/>
            <text x="${x}" y="${yt + 4.5}" text-anchor="middle" fill="${st.text}" font-family="var(--font-mono)" font-size="12.5" font-weight="700">H</text>
          </g>`);
        } else {
          const yt = wireY(op.target);
          const st = gateColor(op.gate);
          const sub = ['Rx', 'Ry', 'Rz'].includes(op.gate) ? QE.fmtAngleRad(op.angle ?? Math.PI / 2).replace(/\s*\(.*/, '') : '';
          parts.push(`<g${clickAttr}>
            <rect x="${x - 17}" y="${yt - 15}" width="34" height="30" rx="4" fill="${st.bg}" stroke="${st.stroke}" stroke-width="1.8"/>
            <text x="${x}" y="${yt + (sub ? -1 : 4.5)}" text-anchor="middle" fill="${st.text}" font-family="var(--font-mono)" font-size="${sub ? 10.5 : 12.5}" font-weight="700">${esc(gateDisplay(op))}</text>
            ${sub ? `<text x="${x}" y="${yt + 10.5}" text-anchor="middle" fill="${st.text}" font-family="var(--font-mono)" font-size="8.5" opacity="0.88">${esc(sub)}</text>` : ''}
          </g>`);
        }
      });
    }

    svgEl.innerHTML = parts.join('');
  }

  // =========================================================================
  // LAB 1: BLOCH SPHERE & SINGLE-QUBIT GATES
  // =========================================================================
  function renderBloch() {
    const b = state.bloch;
    const info = QE.blochFromState(b.alpha, b.beta);
    const thetaDeg = Math.round((info.theta * 180) / Math.PI);
    const phiDeg = Math.round((info.phi * 180) / Math.PI) % 360;

    $('blochKpiP0').textContent = QE.fmtNum(info.p0, 3);
    $('blochKpiP1').textContent = QE.fmtNum(info.p1, 3);
    $('blochKpiTheta').textContent = QE.fmtAngleRad(info.theta).replace(/\s*\(.*/, '');
    $('blochKpiThetaDeg').textContent = `${thetaDeg}° from +Z`;
    $('blochKpiPhi').textContent = QE.fmtAngleRad(info.phi).replace(/\s*\(.*/, '');
    $('blochKpiPhiDeg').textContent = `${phiDeg}° from +X`;
    $('blochKpiNorm').textContent = QE.fmtNum(info.p0 + info.p1, 4);

    $('blochTheta').value = String(thetaDeg);
    $('blochThetaVal').textContent = `${thetaDeg}°`;
    $('blochPhi').value = String(phiDeg);
    $('blochPhiVal').textContent = `${phiDeg}°`;
    $('blochRotAngleVal').textContent = QE.fmtAngleRad(b.lastAngle);

    // SVG Bloch Sphere
    $('blochSvg').innerHTML = buildBlochSvgMarkup(
      { x: info.x, y: info.y, z: info.z },
      { width: 460, height: 360, radius: 132, azDeg: b.camAz, elDeg: b.camEl, uid: 'mainBloch' }
    );

    // Dirac readout
    $('blochDirac').textContent = `|ψ⟩ = (${QE.fmtComplex(info.alpha, 3)})|0⟩ + (${QE.fmtComplex(info.beta, 3)})|1⟩`;
    $('blochXYZ').textContent = `(${QE.fmtNum(info.x, 3)}, ${QE.fmtNum(info.y, 3)}, ${QE.fmtNum(info.z, 3)})`;
    const [sa, sb] = QE.stripGlobalPhase(info.alpha, info.beta);
    $('blochStripped').textContent = `α = ${QE.fmtComplex(sa, 3)}, β = ${QE.fmtComplex(sb, 3)}`;

    // Last gate unitary matrix
    const mat = QE.singleGateMatrix(b.lastGate, b.lastAngle);
    const gateTitle = ['Rx', 'Ry', 'Rz'].includes(b.lastGate)
      ? `${b.lastGate}(${QE.fmtAngleRad(b.lastAngle)})`
      : b.lastGate.replace('dg', '†');
    $('blochLastGateName').textContent = gateTitle;
    const fmtCell = (z, cls) => `<span class="${QE.cAbs(z) < 1e-9 ? 'zero' : cls}">${esc(QE.fmtComplex(z, 3))}</span>`;
    $('blochLastMatrix').innerHTML = `<div class="matrix-2x2">
      ${fmtCell(mat[0][0], 'diag')}${fmtCell(mat[0][1], 'off')}
      ${fmtCell(mat[1][0], 'off')}${fmtCell(mat[1][1], 'diag')}
    </div>`;

    // History strip
    $('blochHistory').innerHTML = b.history.length
      ? b.history.map((h) => `<span class="hist-chip${h.meas ? ' meas' : ''}">${esc(h.label)}</span>`).join('')
      : '<span class="muted small">Initial state |0⟩ — click a gate above.</span>';

    // Basis projections (Z, X, Y)
    const pPlus = (1 + info.x) / 2;
    const pMinus = (1 - info.x) / 2;
    const pPlusI = (1 + info.y) / 2;
    const pMinusI = (1 - info.y) / 2;
    const bars = [
      { lbl: 'Z: |0⟩ / |1⟩', p: info.p0, val: `${(info.p0 * 100).toFixed(1)}% / ${(info.p1 * 100).toFixed(1)}%`, cls: '' },
      { lbl: 'X: |+⟩ / |−⟩', p: pPlus, val: `${(pPlus * 100).toFixed(1)}% / ${(pMinus * 100).toFixed(1)}%`, cls: 'ok' },
      { lbl: 'Y: |+i⟩ / |−i⟩', p: pPlusI, val: `${(pPlusI * 100).toFixed(1)}% / ${(pMinusI * 100).toFixed(1)}%`, cls: 'warn' }
    ];
    $('blochBasisBars').innerHTML = bars.map((r) => `
      <div class="bar-row">
        <span class="bar-label" style="width:105px;">${r.lbl}</span>
        <div class="bar-track"><div class="bar-fill ${r.cls}" style="width:${(r.p * 100).toFixed(1)}%"></div></div>
        <span class="bar-val" style="width:106px;">${r.val}</span>
      </div>`).join('');
  }

  function applyBlochGate(gateName) {
    const b = state.bloch;
    b.undo.push({ alpha: QE.c(b.alpha.re, b.alpha.im), beta: QE.c(b.beta.re, b.beta.im), history: b.history.slice(), lastGate: b.lastGate });
    const U = QE.singleGateMatrix(gateName, b.lastAngle);
    const [na, nb] = QE.applyGate2([b.alpha, b.beta], U);
    b.alpha = na;
    b.beta = nb;
    b.lastGate = gateName;
    const lbl = ['Rx', 'Ry', 'Rz'].includes(gateName)
      ? `${gateName}(${QE.fmtAngleRad(b.lastAngle).replace(/\s*\(.*/, '')})`
      : gateName.replace('dg', '†');
    b.history.push({ label: lbl, meas: false });
    if (b.history.length > 24) b.history.shift();
    renderBloch();
  }

  function setBlochPreset(key) {
    const b = state.bloch;
    b.undo.push({ alpha: QE.c(b.alpha.re, b.alpha.im), beta: QE.c(b.beta.re, b.beta.im), history: b.history.slice(), lastGate: b.lastGate });
    const map = {
      '0': [0, 0, '|0⟩'],
      '1': [Math.PI, 0, '|1⟩'],
      plus: [Math.PI / 2, 0, '|+⟩'],
      minus: [Math.PI / 2, Math.PI, '|−⟩'],
      plusi: [Math.PI / 2, Math.PI / 2, '|+i⟩'],
      minusi: [Math.PI / 2, (3 * Math.PI) / 2, '|−i⟩']
    };
    const [th, ph, label] = map[key] || map['0'];
    const [a, bt] = QE.stateFromBloch(th, ph);
    b.alpha = a;
    b.beta = bt;
    b.history = [{ label, meas: false }];
    renderBloch();
  }

  function bindBlochEvents() {
    document.querySelectorAll('[data-bloch-preset]').forEach((btn) => {
      btn.addEventListener('click', () => setBlochPreset(btn.dataset.blochPreset));
    });
    document.querySelectorAll('[data-bloch-gate]').forEach((btn) => {
      btn.addEventListener('click', () => applyBlochGate(btn.dataset.blochGate));
    });
    $('blochTheta').addEventListener('input', (e) => {
      const th = (Number(e.target.value) * Math.PI) / 180;
      const ph = (Number($('blochPhi').value) * Math.PI) / 180;
      [state.bloch.alpha, state.bloch.beta] = QE.stateFromBloch(th, ph);
      renderBloch();
    });
    $('blochPhi').addEventListener('input', (e) => {
      const th = (Number($('blochTheta').value) * Math.PI) / 180;
      const ph = (Number(e.target.value) * Math.PI) / 180;
      [state.bloch.alpha, state.bloch.beta] = QE.stateFromBloch(th, ph);
      renderBloch();
    });
    $('blochRotAngle').addEventListener('input', (e) => {
      state.bloch.lastAngle = (Number(e.target.value) * Math.PI) / 180;
      $('blochRotAngleVal').textContent = QE.fmtAngleRad(state.bloch.lastAngle);
      renderBloch();
    });
    $('btnBlochUndo').addEventListener('click', () => {
      const prev = state.bloch.undo.pop();
      if (!prev) return toast('Nothing to undo', 'warn');
      state.bloch.alpha = prev.alpha;
      state.bloch.beta = prev.beta;
      state.bloch.history = prev.history;
      state.bloch.lastGate = prev.lastGate;
      renderBloch();
    });
    $('btnBlochReset').addEventListener('click', () => {
      state.bloch.alpha = QE.c(1, 0);
      state.bloch.beta = QE.c(0, 0);
      state.bloch.history = [];
      state.bloch.undo = [];
      state.bloch.lastGate = 'I';
      renderBloch();
    });
    $('btnBlochResetView').addEventListener('click', () => {
      state.bloch.camAz = -36;
      state.bloch.camEl = 22;
      renderBloch();
    });
    $('btnBlochMeasure').addEventListener('click', () => {
      const b = state.bloch;
      b.undo.push({ alpha: QE.c(b.alpha.re, b.alpha.im), beta: QE.c(b.beta.re, b.beta.im), history: b.history.slice(), lastGate: b.lastGate });
      const res = QE.measureSingleQubit([b.alpha, b.beta], 1, 0);
      b.alpha = res.collapsed[0];
      b.beta = res.collapsed[1];
      b.history.push({ label: `M(Z)→|${res.outcome}⟩`, meas: true });
      toast(`Measured |${res.outcome}⟩ (P = ${(res.prob * 100).toFixed(1)}%)`, 'warn');
      renderBloch();
    });
    $('btnBlochCopy').addEventListener('click', () => copyText($('blochDirac').textContent, 'Copied Dirac state'));

    // Mouse/pointer drag to orbit 3D Bloch sphere
    const svg = $('blochSvg');
    let dragging = false;
    let sx = 0;
    let sy = 0;
    let startAz = 0;
    let startEl = 0;
    svg.addEventListener('pointerdown', (e) => {
      dragging = true;
      sx = e.clientX;
      sy = e.clientY;
      startAz = state.bloch.camAz;
      startEl = state.bloch.camEl;
      if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      state.bloch.camAz = startAz + (e.clientX - sx) * 0.6;
      state.bloch.camEl = Math.max(-80, Math.min(80, startEl + (e.clientY - sy) * 0.45));
      const info = QE.blochFromState(state.bloch.alpha, state.bloch.beta);
      svg.innerHTML = buildBlochSvgMarkup(
        { x: info.x, y: info.y, z: info.z },
        { width: 460, height: 360, radius: 132, azDeg: state.bloch.camAz, elDeg: state.bloch.camEl, uid: 'mainBloch' }
      );
    });
    const endDrag = () => { dragging = false; };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);
  }

  // =========================================================================
  // LAB 2: MULTI-QUBIT CIRCUIT COMPOSER
  // =========================================================================
  function loadCircuitPreset(name) {
    const sc = state.circuit;
    sc.pending = [];
    sc.shots = null;
    if (name === 'bell') {
      sc.n = 2;
      sc.cols = [[{ gate: 'H', target: 0 }], [{ gate: 'CNOT', control: 0, target: 1 }], [], [], [], []];
      sc.step = 2;
    } else if (name === 'ghz') {
      sc.n = 3;
      sc.cols = [[{ gate: 'H', target: 0 }], [{ gate: 'CNOT', control: 0, target: 1 }], [{ gate: 'CNOT', control: 0, target: 2 }], [], [], []];
      sc.step = 3;
    } else if (name === 'superpos') {
      const col0 = [];
      for (let q = 0; q < sc.n; q++) col0.push({ gate: 'H', target: q });
      sc.cols = [col0, [], [], [], [], []];
      sc.step = 1;
    } else if (name === 'kickback') {
      sc.n = 2;
      sc.cols = [
        [{ gate: 'X', target: 1 }],
        [{ gate: 'H', target: 0 }, { gate: 'H', target: 1 }],
        [{ gate: 'CNOT', control: 0, target: 1 }],
        [{ gate: 'H', target: 0 }],
        [], []
      ];
      sc.step = 4;
    } else if (name === 'swap3') {
      sc.n = 2;
      sc.cols = [
        [{ gate: 'X', target: 0 }],
        [{ gate: 'CNOT', control: 0, target: 1 }],
        [{ gate: 'CNOT', control: 1, target: 0 }],
        [{ gate: 'CNOT', control: 0, target: 1 }],
        [], []
      ];
      sc.step = 4;
    } else if (name === 'toffoli') {
      sc.n = 3;
      sc.cols = [
        [{ gate: 'H', target: 0 }, { gate: 'H', target: 1 }],
        [{ gate: 'CCX', control: 0, control2: 1, target: 2 }],
        [], [], [], []
      ];
      sc.step = 2;
    } else if (name === 'cliffordt') {
      sc.n = 2;
      sc.cols = [
        [{ gate: 'H', target: 0 }],
        [{ gate: 'T', target: 0 }],
        [{ gate: 'H', target: 0 }],
        [{ gate: 'CNOT', control: 0, target: 1 }],
        [{ gate: 'S', target: 1 }],
        []
      ];
      sc.step = 5;
    } else {
      sc.cols = [[], [], [], [], [], [], []];
      sc.step = 0;
    }
    $('circQubits').value = String(sc.n);
    renderCircuit();
  }

  function opTouchesQubit(op, q) {
    return op.target === q || op.control === q || op.control2 === q;
  }

  function removeConflictingOps(colArr, qubits) {
    for (let i = colArr.length - 1; i >= 0; i--) {
      if (qubits.some((q) => opTouchesQubit(colArr[i], q))) colArr.splice(i, 1);
    }
  }

  function updateCircToolHint() {
    const t = state.circuit.tool;
    const p = state.circuit.pending;
    let msg = `Tool <strong>${esc(t.replace('dg', '†'))}</strong>: click any wire slot to place a gate.`;
    if (t === 'ERASE') msg = 'Tool <strong>Erase</strong>: click any wire slot to remove its gate.';
    else if (t === 'CNOT' || t === 'CZ' || t === 'SWAP') {
      msg = p.length === 0
        ? `Tool <strong>${t}</strong>: click the <strong>${t === 'SWAP' ? 'first' : 'control'}</strong> qubit wire.`
        : `Tool <strong>${t}</strong>: control set at col ${p[0].col + 1}, q${p[0].q} — now click the <strong>target</strong> wire in column ${p[0].col + 1}.`;
    } else if (t === 'CCX') {
      if (p.length === 0) msg = 'Tool <strong>CCX (Toffoli)</strong>: click the <strong>1st control</strong> qubit.';
      else if (p.length === 1) msg = `Tool <strong>CCX</strong>: c1 = q${p[0].q} (col ${p[0].col + 1}) — click the <strong>2nd control</strong> in col ${p[0].col + 1}.`;
      else msg = `Tool <strong>CCX</strong>: c1 = q${p[0].q}, c2 = q${p[1].q} — click the <strong>target</strong> wire in col ${p[0].col + 1}.`;
    }
    $('circToolHint').innerHTML = msg;
  }

  function handleCircuitCellClick(colIdx, q) {
    const sc = state.circuit;
    const t = sc.tool;
    const colArr = sc.cols[colIdx];
    sc.shots = null;

    if (t === 'ERASE') {
      removeConflictingOps(colArr, [q]);
      sc.pending = [];
      renderCircuit();
      return;
    }

    if (['CNOT', 'CZ', 'SWAP'].includes(t)) {
      if (sc.pending.length === 0 || sc.pending[0].col !== colIdx) {
        sc.pending = [{ col: colIdx, q }];
        updateCircToolHint();
        renderCircuit();
        return;
      }
      const cQ = sc.pending[0].q;
      if (cQ === q) {
        sc.pending = [];
        renderCircuit();
        return;
      }
      removeConflictingOps(colArr, [cQ, q]);
      colArr.push({ gate: t, control: cQ, target: q });
      sc.pending = [];
      sc.step = Math.max(sc.step, colIdx + 1);
      renderCircuit();
      return;
    }

    if (t === 'CCX') {
      if (sc.n < 3) {
        toast('Toffoli (CCX) requires at least 3 qubits', 'warn');
        return;
      }
      if (sc.pending.length === 0 || sc.pending[0].col !== colIdx) {
        sc.pending = [{ col: colIdx, q }];
        renderCircuit();
        return;
      }
      if (sc.pending.some((p) => p.q === q)) return;
      sc.pending.push({ col: colIdx, q });
      if (sc.pending.length === 3) {
        const [p1, p2, p3] = sc.pending;
        removeConflictingOps(colArr, [p1.q, p2.q, p3.q]);
        colArr.push({ gate: 'CCX', control: p1.q, control2: p2.q, target: p3.q });
        sc.pending = [];
        sc.step = Math.max(sc.step, colIdx + 1);
      }
      renderCircuit();
      return;
    }

    // Single-qubit gate
    sc.pending = [];
    removeConflictingOps(colArr, [q]);
    const op = { gate: t, target: q };
    if (['Rx', 'Ry', 'Rz'].includes(t)) op.angle = Number($('circRotAngle').value);
    colArr.push(op);
    sc.step = Math.max(sc.step, colIdx + 1);
    renderCircuit();
  }

  function renderCircuit() {
    const sc = state.circuit;
    sc.step = Math.max(0, Math.min(sc.cols.length, sc.step));
    const sim = QE.simulateCircuit(sc.n, sc.cols, sc.step);
    const totalGates = sc.cols.reduce((acc, col) => acc + col.length, 0);

    $('circKpiDim').textContent = String(1 << sc.n);
    $('circKpiCols').textContent = String(sc.cols.length);
    $('circKpiStep').textContent = `Step ${sc.step} / ${sc.cols.length}`;
    $('circStepBadge').textContent = `Step ${sc.step} / ${sc.cols.length}`;
    $('circKpiGates').textContent = String(totalGates);
    $('circKpiNorm').textContent = QE.fmtNum(sim.norm2, 4);
    $('circKpiShots').textContent = sc.shots ? String(sc.shots.shots) : '0';

    updateCircToolHint();
    renderCircuitSvg($('circSvg'), sc.n, sc.cols, {
      interactive: true,
      activeCol: sc.step - 1,
      pending: sc.pending,
      colW: 64,
      rowH: 48
    });

    // Bind cell click handlers
    $('circSvg').querySelectorAll('.circuit-cell').forEach((cell) => {
      cell.addEventListener('click', () => {
        handleCircuitCellClick(Number(cell.dataset.col), Number(cell.dataset.q));
      });
    });

    // Histogram SVG
    const histSvg = $('circHistSvg');
    const N = 1 << sc.n;
    const w = 560;
    const h = 250;
    const padL = 42;
    const padR = 14;
    const padT = 18;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const barSlot = plotW / N;
    const bw = Math.max(8, barSlot * 0.68);
    const hp = [];
    // Grid lines
    for (let g = 0; g <= 4; g++) {
      const frac = g / 4;
      const y = padT + plotH * (1 - frac);
      hp.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="${g === 0 ? '' : '3 3'}"/>`);
      hp.push(`<text x="${padL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${Math.round(frac * 100)}%</text>`);
    }
    for (let i = 0; i < N; i++) {
      const p = sim.probs[i];
      const cx = padL + i * barSlot + barSlot / 2;
      const bh = p * plotH;
      const y = padT + plotH - bh;
      hp.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="rgba(56,189,248,0.52)" stroke="#38bdf8" stroke-width="1"/>`);
      if (sc.shots) {
        const ep = sc.shots.counts[i] / sc.shots.shots;
        const eh = ep * plotH;
        const ey = padT + plotH - eh;
        const ew = Math.max(4, bw * 0.54);
        hp.push(`<rect x="${(cx - ew / 2).toFixed(1)}" y="${ey.toFixed(1)}" width="${ew.toFixed(1)}" height="${eh.toFixed(1)}" rx="1.5" fill="rgba(52,211,153,0.82)"/>`);
      }
      if (N <= 8 || i % 2 === 0 || p > 0.05) {
        const lbl = i.toString(2).padStart(sc.n, '0');
        hp.push(`<text x="${cx.toFixed(1)}" y="${h - 22}" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="${N > 8 ? 9 : 10.5}">${lbl}</text>`);
      }
      if (p > 0.02 && N <= 16) {
        hp.push(`<text x="${cx.toFixed(1)}" y="${Math.max(12, y - 4).toFixed(1)}" text-anchor="middle" fill="#7dd3fc" font-family="var(--font-mono)" font-size="${N > 8 ? 8.5 : 9.5}">${(p * 100).toFixed(0)}%</text>`);
      }
    }
    histSvg.innerHTML = hp.join('');

    // Statevector table
    const tbody = $('circStateTable').querySelector('tbody');
    tbody.innerHTML = sim.state.map((amp, i) => {
      const mag = QE.cAbs(amp);
      const prob = sim.probs[i];
      const ang = QE.cArg(amp);
      const shotVal = sc.shots ? sc.shots.counts[i] : '—';
      const rowCls = prob > 0.01 ? 'row-hi' : '';
      return `<tr class="${rowCls}">
        <td>${QE.fmtKetLabel(i, sc.n)}</td>
        <td>${esc(QE.fmtComplex(amp, 3))}</td>
        <td class="num">${QE.fmtNum(mag, 3)}</td>
        <td class="num"><span class="phase-dot" style="background:${mag > 1e-6 ? phaseColor(ang) : '#1e293b'}"></span>${mag > 1e-6 ? esc(QE.fmtAngleRad(ang).replace(/\s*\(.*/, '')) : '—'}</td>
        <td class="num">${(prob * 100).toFixed(2)}%</td>
        <td class="num">${shotVal}</td>
      </tr>`;
    }).join('');

    // Per-qubit reduced purity strip
    const pHtml = [];
    for (let q = 0; q < sc.n; q++) {
      const rho = QE.reducedDensityMatrix(sim.state, sc.n, q);
      const pur = QE.purity2x2(rho);
      const ent = QE.vonNeumannEntropy2x2(rho);
      const bv = QE.blochFromDensity2x2(rho);
      const status = pur < 0.99 ? '<span class="tag purple">Entangled</span>' : '<span class="tag ok">Separable</span>';
      pHtml.push(`<div class="kpi-card" style="min-width:190px; flex:1;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="kpi-label">Qubit q${q}</span>${status}
        </div>
        <div class="mono small mt-8">Purity Tr(ρ²): <strong>${QE.fmtNum(pur, 4)}</strong></div>
        <div class="mono small muted">Entropy S(ρ): ${QE.fmtNum(ent, 3)} bits</div>
        <div class="mono small muted">⟨X,Y,Z⟩ = (${QE.fmtNum(bv.x, 2)}, ${QE.fmtNum(bv.y, 2)}, ${QE.fmtNum(bv.z, 2)})</div>
      </div>`);
    }
    $('circPurityRow').innerHTML = `<div style="display:flex; flex-wrap:wrap; gap:10px;">${pHtml.join('')}</div>`;
  }

  function bindCircuitEvents() {
    $('circQubits').addEventListener('change', (e) => {
      const n = Number(e.target.value);
      state.circuit.n = n;
      state.circuit.cols = state.circuit.cols.map((col) =>
        col.filter((op) => op.target < n && (op.control === undefined || op.control < n) && (op.control2 === undefined || op.control2 < n))
      );
      state.circuit.pending = [];
      state.circuit.shots = null;
      renderCircuit();
    });
    $('circPreset').addEventListener('change', (e) => loadCircuitPreset(e.target.value));
    document.querySelectorAll('[data-circ-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.circuit.tool = btn.dataset.circTool;
        state.circuit.pending = [];
        document.querySelectorAll('[data-circ-tool]').forEach((b) => b.classList.toggle('active', b === btn));
        updateCircToolHint();
        renderCircuit();
      });
    });
    $('btnCircStepStart').addEventListener('click', () => { state.circuit.step = 0; state.circuit.shots = null; renderCircuit(); });
    $('btnCircStepPrev').addEventListener('click', () => { state.circuit.step = Math.max(0, state.circuit.step - 1); state.circuit.shots = null; renderCircuit(); });
    $('btnCircStepNext').addEventListener('click', () => { state.circuit.step = Math.min(state.circuit.cols.length, state.circuit.step + 1); state.circuit.shots = null; renderCircuit(); });
    $('btnCircStepEnd').addEventListener('click', () => { state.circuit.step = state.circuit.cols.length; state.circuit.shots = null; renderCircuit(); });
    $('btnCircAddCol').addEventListener('click', () => {
      if (state.circuit.cols.length >= 14) return toast('Max 14 columns', 'warn');
      state.circuit.cols.push([]);
      renderCircuit();
    });
    $('btnCircTrimCol').addEventListener('click', () => {
      if (state.circuit.cols.length <= 2) return;
      state.circuit.cols.pop();
      state.circuit.step = Math.min(state.circuit.step, state.circuit.cols.length);
      state.circuit.shots = null;
      renderCircuit();
    });
    $('btnCircClear').addEventListener('click', () => {
      state.circuit.cols = [[], [], [], [], [], []];
      state.circuit.step = 0;
      state.circuit.pending = [];
      state.circuit.shots = null;
      renderCircuit();
    });
    document.querySelectorAll('[data-circ-sample]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shots = Number(btn.dataset.circSample);
        const sim = QE.simulateCircuit(state.circuit.n, state.circuit.cols, state.circuit.step);
        state.circuit.shots = QE.sampleMeasurements(sim.state, shots);
        renderCircuit();
        toast(`Sampled ${shots} Born-rule shots`, 'ok');
      });
    });
    $('btnCircClearShots').addEventListener('click', () => {
      state.circuit.shots = null;
      renderCircuit();
    });
  }

  // =========================================================================
  // LAB 3: ENTANGLEMENT, BELL / GHZ / W & PURITY
  // =========================================================================
  function loadEntanglePreset(key) {
    const data = QE.entanglementPreset(key);
    state.entangle.preset = key;
    state.entangle.n = data.n;
    state.entangle.baseSv = QE.cloneState(data.state);
    state.entangle.sv = QE.cloneState(data.state);
    state.entangle.meta = data;
    state.entangle.collapsed = null;
    document.querySelectorAll('[data-ent-preset]').forEach((b) => {
      b.classList.toggle('active', b.dataset.entPreset === key);
    });
    renderEntangle();
  }

  function renderEntangle() {
    const en = state.entangle;
    if (!en.meta) {
      loadEntanglePreset(en.preset);
      return;
    }
    const sv = en.sv;
    const n = en.n;
    const norm = QE.stateNorm2(sv);
    const rho0 = QE.reducedDensityMatrix(sv, n, 0);
    const pur0 = QE.purity2x2(rho0);
    const ent0 = QE.vonNeumannEntropy2x2(rho0);
    const conc = n === 2 ? QE.concurrence2Q(sv) : null;

    $('entKpiLabel').textContent = en.meta.label.split(' ')[0];
    $('entKpiFormula').textContent = en.meta.formula;
    $('entKpiNorm').textContent = QE.fmtNum(norm, 4);
    $('entKpiPurity').textContent = QE.fmtNum(pur0, 4);
    $('entKpiPurity').className = `kpi-value ${pur0 < 0.7 ? 'warn' : 'ok'}`;
    $('entKpiEntropy').textContent = QE.fmtNum(ent0, 3);
    $('entKpiConc').textContent = conc !== null ? QE.fmtNum(conc, 4) : 'Multipartite';
    $('entKpiConcSub').textContent = conc !== null ? '0 separable · 1 Bell' : (en.preset === 'w3' ? 'Robust to 1 loss' : 'Fragile to 1 loss');
    $('entNote').innerHTML = `<strong>${esc(en.meta.label)}:</strong> ${esc(en.meta.note)}`;

    // Reduced Bloch spheres for each qubit
    const bCards = [];
    const densHtml = [];
    for (let q = 0; q < n; q++) {
      const rho = QE.reducedDensityMatrix(sv, n, q);
      const bv = QE.blochFromDensity2x2(rho);
      const pur = QE.purity2x2(rho);
      const rLen = Math.hypot(bv.x, bv.y, bv.z);
      bCards.push(`<div class="bloch-mini-card">
        <div class="mono small"><strong>q${q}</strong> · |r| = ${QE.fmtNum(rLen, 3)}</div>
        <svg viewBox="0 0 180 160" width="180" height="160">${buildBlochSvgMarkup(bv, { width: 180, height: 160, radius: 58, compact: true, color: rLen < 0.2 ? '#fbbf24' : '#34d399', uid: `entB${q}` })}</svg>
        <div class="mono" style="font-size:10.5px; color:var(--text-muted)">Purity = ${QE.fmtNum(pur, 3)}</div>
      </div>`);

      densHtml.push(`<div style="display:flex; flex-direction:column; gap:5px; min-width:170px;">
        <div class="mono small"><strong>ρ<sub>q${q}</sub></strong> (Tr = ${QE.fmtNum(rho[0][0].re + rho[1][1].re, 2)}, P = ${QE.fmtNum(pur, 3)})</div>
        <div class="matrix-2x2">
          <span class="diag">${esc(QE.fmtComplex(rho[0][0], 3))}</span><span class="${QE.cAbs(rho[0][1]) < 1e-6 ? 'zero' : 'off'}">${esc(QE.fmtComplex(rho[0][1], 3))}</span>
          <span class="${QE.cAbs(rho[1][0]) < 1e-6 ? 'zero' : 'off'}">${esc(QE.fmtComplex(rho[1][0], 3))}</span><span class="diag">${esc(QE.fmtComplex(rho[1][1], 3))}</span>
        </div>
      </div>`);
    }
    $('entBlochGrid').innerHTML = bCards.join('');
    $('entDensityWrap').innerHTML = densHtml.join('');

    // Preparation circuit (column per op)
    const opsCols = en.meta.ops.map((op) => [op]);
    renderCircuitSvg($('entCircSvg'), n, opsCols, { colW: 54, rowH: 40 });

    // Collapse status box
    if (en.collapsed) {
      $('entCollapseOut').innerHTML = `Measured <strong>q0 = ${en.collapsed.outcome}</strong> (P = ${(en.collapsed.prob * 100).toFixed(1)}%).\nRemaining qubits collapsed immediately — notice reduced purity jumped to 1.0000!`;
    } else {
      $('entCollapseOut').textContent = 'Unmeasured state ready. Measure q0 to observe instantaneous collapse of correlated partner qubits.';
    }

    // Joint probabilities bar chart
    const bars = [];
    for (let i = 0; i < sv.length; i++) {
      const p = QE.cAbs2(sv[i]);
      const amp = sv[i];
      if (p < 1e-6 && sv.length > 4) continue;
      bars.push(`<div class="bar-row">
        <span class="bar-label" style="width:128px;">${QE.fmtKetLabel(i, n)} <span class="muted">${esc(QE.fmtComplex(amp, 2))}</span></span>
        <div class="bar-track"><div class="bar-fill ${p > 0.01 ? 'ok' : ''}" style="width:${(p * 100).toFixed(1)}%"></div></div>
        <span class="bar-val">${(p * 100).toFixed(1)}%</span>
      </div>`);
    }
    $('entStateBars').innerHTML = bars.join('') || '<div class="muted small">Zero state.</div>';
  }

  function measureEntQ0(forced = null) {
    const en = state.entangle;
    const res = QE.measureSingleQubit(en.sv, en.n, 0, forced);
    if (res.prob < 1e-8) return toast(`Outcome q0=${forced} has 0 probability in this state`, 'warn');
    en.sv = res.collapsed;
    en.collapsed = res;
    renderEntangle();
    toast(`Collapsed q0 → |${res.outcome}⟩`, 'ok');
  }

  function bindEntangleEvents() {
    document.querySelectorAll('[data-ent-preset]').forEach((btn) => {
      btn.addEventListener('click', () => loadEntanglePreset(btn.dataset.entPreset));
    });
    $('btnEntMeasQ0Rand').addEventListener('click', () => measureEntQ0(null));
    $('btnEntMeasQ0_0').addEventListener('click', () => measureEntQ0(0));
    $('btnEntMeasQ0_1').addEventListener('click', () => measureEntQ0(1));
    $('btnEntResetCollapse').addEventListener('click', () => {
      if (!state.entangle.baseSv) return;
      state.entangle.sv = QE.cloneState(state.entangle.baseSv);
      state.entangle.collapsed = null;
      renderEntangle();
    });
    $('btnEntSample').addEventListener('click', () => {
      const sample = QE.sampleMeasurements(state.entangle.sv, 1000);
      const top = sample.counts
        .map((c, i) => ({ ket: QE.fmtKetLabel(i, state.entangle.n), c }))
        .filter((x) => x.c > 0)
        .map((x) => `${x.ket}: ${x.c}`)
        .join('  ');
      toast(`1000 shots → ${top}`, 'ok');
    });
  }

  // =========================================================================
  // LAB 4: GROVER'S SEARCH
  // =========================================================================
  function populateGroverTargets() {
    const n = state.grover.n;
    const N = 1 << n;
    if (state.grover.target >= N) state.grover.target = N - 1;
    const sel = $('groverTarget');
    sel.innerHTML = '';
    for (let i = 0; i < N; i++) {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = `${QE.fmtKetLabel(i, n)} (${i})`;
      if (i === state.grover.target) opt.selected = true;
      sel.appendChild(opt);
    }
  }

  function renderGrover() {
    const g = state.grover;
    const run = QE.groverRun(g.n, g.target, g.maxIters);
    g.iter = Math.max(0, Math.min(g.maxIters, g.iter));
    const step = run.steps[g.iter];
    const showPostOracle = g.showOracle && g.iter > 0 && step.afterOracle;
    const vec = showPostOracle ? step.afterOracle : step.state;
    const probs = vec.map(QE.cAbs2);
    const optStep = run.steps[Math.min(run.optimal, run.steps.length - 1)];

    $('groverKpiN').textContent = String(run.N);
    $('groverKpiIter').textContent = `${g.iter} / ${g.maxIters}`;
    $('groverKpiPhase').textContent = showPostOracle ? `Iter ${g.iter}: Post-Oracle Flip` : step.phase;
    $('groverKpiProb').textContent = `${(probs[run.targetIdx] * 100).toFixed(1)}%`;
    $('groverKpiTarget').textContent = QE.fmtKetLabel(run.targetIdx, g.n);
    $('groverKpiOpt').textContent = String(run.optimal);
    $('groverKpiOptProb').textContent = `Peak ≈ ${(optStep.targetProb * 100).toFixed(1)}%`;
    $('groverKpiClass').textContent = (run.N / 2).toFixed(1);

    // Signed Amplitude Bar Chart + Mean Line
    const amps = vec.map((z) => z.re);
    const mean = amps.reduce((a, b) => a + b, 0) / run.N;
    const w = 760;
    const h = 270;
    const padL = 48;
    const padR = 20;
    const padT = 22;
    const padB = 38;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const zeroY = padT + plotH * 0.55;
    const scaleY = plotH * 0.45;
    const slot = plotW / run.N;
    const bw = Math.max(12, slot * 0.64);
    const ap = [];

    // Axis ticks
    [-1, -0.5, 0, 0.5, 1].forEach((v) => {
      const y = zeroY - v * scaleY;
      ap.push(`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="${v === 0 ? '#475569' : 'rgba(148,163,184,0.16)'}" stroke-width="${v === 0 ? 1.4 : 1}" stroke-dasharray="${v === 0 ? '' : '3 3'}"/>`);
      ap.push(`<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${v.toFixed(1)}</text>`);
    });

    // Mean line
    const meanY = zeroY - mean * scaleY;
    ap.push(`<line x1="${padL}" y1="${meanY.toFixed(1)}" x2="${w - padR}" y2="${meanY.toFixed(1)}" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="6 4"/>`);
    ap.push(`<text x="${w - padR - 4}" y="${(meanY - 5).toFixed(1)}" text-anchor="end" fill="#fde68a" font-family="var(--font-mono)" font-size="10">μ = ${mean.toFixed(3)}</text>`);

    for (let i = 0; i < run.N; i++) {
      const val = amps[i];
      const cx = padL + i * slot + slot / 2;
      const yTop = val >= 0 ? zeroY - val * scaleY : zeroY;
      const bh = Math.abs(val) * scaleY;
      const isT = i === run.targetIdx;
      const fill = isT ? (val < 0 ? 'rgba(251,113,133,0.78)' : 'rgba(52,211,153,0.82)') : 'rgba(56,189,248,0.52)';
      const stroke = isT ? (val < 0 ? '#fb7185' : '#34d399') : '#38bdf8';
      ap.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1.1"/>`);
      ap.push(`<text x="${cx.toFixed(1)}" y="${h - 14}" text-anchor="middle" fill="${isT ? '#6ee7b7' : '#cbd5e1'}" font-family="var(--font-mono)" font-size="${run.N > 8 ? 9 : 10.5}" font-weight="${isT ? 700 : 400}">${i.toString(2).padStart(g.n, '0')}</text>`);
      if (run.N <= 8 || isT) {
        const ly = val >= 0 ? yTop - 5 : yTop + bh + 12;
        ap.push(`<text x="${cx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="${isT ? '#a7f3d0' : '#94a3b8'}" font-family="var(--font-mono)" font-size="9.5">${val.toFixed(2)}</text>`);
      }
    }
    $('groverAmpSvg').innerHTML = ap.join('');

    // 2D Grover Rotation Geometry SVG
    const gw = 360;
    const gh = 240;
    const ox = 72;
    const oy = 194;
    const rad = 148;
    const gp = [];
    gp.push(`<path d="M${ox + rad},${oy} A${rad},${rad} 0 0 0 ${ox},${oy - rad}" fill="none" stroke="rgba(148,163,184,0.28)" stroke-dasharray="3 3"/>`);
    gp.push(`<line x1="${ox - 12}" y1="${oy}" x2="${ox + rad + 26}" y2="${oy}" stroke="#475569" stroke-width="1.4"/>`);
    gp.push(`<line x1="${ox}" y1="${oy + 12}" x2="${ox}" y2="${oy - rad - 18}" stroke="#475569" stroke-width="1.4"/>`);
    gp.push(`<text x="${ox + rad + 30}" y="${oy + 4}" fill="#7dd3fc" font-family="var(--font-mono)" font-size="11">|s⊥⟩</text>`);
    gp.push(`<text x="${ox}" y="${oy - rad - 24}" text-anchor="middle" fill="#6ee7b7" font-family="var(--font-mono)" font-size="11">|w⟩</text>`);
    // Initial vector |s⟩
    const a0 = run.halfAngle;
    gp.push(`<line x1="${ox}" y1="${oy}" x2="${(ox + rad * Math.cos(a0)).toFixed(1)}" y2="${(oy - rad * Math.sin(a0)).toFixed(1)}" stroke="rgba(148,163,184,0.55)" stroke-width="1.5" stroke-dasharray="4 3"/>`);
    gp.push(`<text x="${(ox + rad * Math.cos(a0) + 6).toFixed(1)}" y="${(oy - rad * Math.sin(a0) + 4).toFixed(1)}" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">|s⟩ (${Math.round((a0 * 180) / Math.PI)}°)</text>`);
    // Current state vector
    const curAng = showPostOracle ? -step.angle : step.angle;
    const tx = ox + rad * Math.cos(curAng);
    const ty = oy - rad * Math.sin(curAng);
    gp.push(`<line x1="${ox}" y1="${oy}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${showPostOracle ? '#fb7185' : '#34d399'}" stroke-width="2.8" stroke-linecap="round"/>`);
    gp.push(`<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="5" fill="${showPostOracle ? '#fb7185' : '#34d399'}"/>`);
    gp.push(`<text x="${gw - 16}" y="28" text-anchor="end" fill="#cbd5e1" font-family="var(--font-mono)" font-size="10.5">Angle = ${Math.round((curAng * 180) / Math.PI)}°</text>`);
    gp.push(`<text x="${gw - 16}" y="44" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">Step = 2·θ₀ = ${Math.round((2 * a0 * 180) / Math.PI)}°</text>`);
    $('groverGeomSvg').innerHTML = gp.join('');

    // Success Probability vs Iteration Curve
    const cw = 460;
    const ch = 240;
    const cpL = 44;
    const cpR = 18;
    const cpT = 22;
    const cpB = 34;
    const cpW = cw - cpL - cpR;
    const cpH = ch - cpT - cpB;
    const cp = [];
    for (let t = 0; t <= 4; t++) {
      const f = t / 4;
      const y = cpT + cpH * (1 - f);
      cp.push(`<line x1="${cpL}" y1="${y.toFixed(1)}" x2="${cw - cpR}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="${t === 0 ? '' : '3 3'}"/>`);
      cp.push(`<text x="${cpL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${Math.round(f * 100)}%</text>`);
    }
    let poly = '';
    run.steps.forEach((s, idx) => {
      const x = cpL + (cpW * idx) / g.maxIters;
      const y = cpT + cpH * (1 - s.targetProb);
      poly += (idx === 0 ? 'M' : 'L') + `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    cp.push(`<path d="${poly}" fill="none" stroke="#38bdf8" stroke-width="2.2"/>`);
    run.steps.forEach((s, idx) => {
      const x = cpL + (cpW * idx) / g.maxIters;
      const y = cpT + cpH * (1 - s.targetProb);
      const isCur = idx === g.iter;
      const isOpt = idx === run.optimal;
      cp.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isCur ? 6 : 4}" fill="${isOpt ? '#34d399' : isCur ? '#fbbf24' : '#38bdf8'}" stroke="#070a0f" stroke-width="1.3"/>`);
      cp.push(`<text x="${x.toFixed(1)}" y="${ch - 14}" text-anchor="middle" fill="${isOpt ? '#6ee7b7' : '#94a3b8'}" font-family="var(--font-mono)" font-size="10">${idx}${isOpt ? '*' : ''}</text>`);
    });
    $('groverCurveSvg').innerHTML = cp.join('');
  }

  function bindGroverEvents() {
    populateGroverTargets();
    $('groverN').addEventListener('change', (e) => {
      state.grover.n = Number(e.target.value);
      state.grover.iter = 0;
      state.grover.maxIters = state.grover.n === 4 ? 8 : 6;
      populateGroverTargets();
      renderGrover();
    });
    $('groverTarget').addEventListener('change', (e) => {
      state.grover.target = Number(e.target.value);
      renderGrover();
    });
    $('groverShowOracle').addEventListener('change', (e) => {
      state.grover.showOracle = e.target.checked;
      renderGrover();
    });
    $('btnGroverStart').addEventListener('click', () => { state.grover.iter = 0; renderGrover(); });
    $('btnGroverPrev').addEventListener('click', () => { state.grover.iter = Math.max(0, state.grover.iter - 1); renderGrover(); });
    $('btnGroverNext').addEventListener('click', () => { state.grover.iter = Math.min(state.grover.maxIters, state.grover.iter + 1); renderGrover(); });
    $('btnGroverOpt').addEventListener('click', () => {
      const opt = Math.max(1, Math.floor((Math.PI / 4) * Math.sqrt(1 << state.grover.n)));
      state.grover.iter = Math.min(state.grover.maxIters, opt);
      renderGrover();
    });
  }

  // =========================================================================
  // LAB 5: DEUTSCH–JOZSA ALGORITHM
  // =========================================================================
  function renderDJ() {
    const dj = state.dj;
    const res = QE.runDeutschJozsa(dj.n, dj.oracle);
    $('djKpiVerdict').textContent = res.verdict;
    $('djKpiVerdict').className = `kpi-value ${res.verdict === 'Constant' ? 'ok' : 'accent'}`;
    $('djKpiP0').textContent = QE.fmtNum(res.probAllZero, 4);
    $('djKpiQ').textContent = String(res.queriesUsed);
    $('djKpiC').textContent = String(res.classicalWorstCase);

    document.querySelectorAll('[data-dj-step]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.djStep) === dj.step);
    });

    const stepNotes = [
      '<strong>Step 0 — Init:</strong> Input qubits start in |0…0⟩ and the ancilla qubit is flipped to |1⟩ via X.',
      '<strong>Step 1 — H⊗(n+1):</strong> Inputs enter equal superposition while ancilla becomes |−⟩ = (|0⟩ − |1⟩)/√2, priming phase kickback.',
      '<strong>Step 2 — Single Oracle Call U_f:</strong> Each basis amplitude |x⟩ acquires a phase factor (−1)^f(x) without altering the ancilla!',
      `<strong>Step 3 — H⊗n on Inputs:</strong> Interference resolves the global property: P(|0…0⟩) = <strong>${QE.fmtNum(res.probAllZero, 4)}</strong> ⇒ <strong>${res.verdict}</strong>.`
    ];
    $('djStepNote').innerHTML = stepNotes[dj.step];

    // Schematic SVG circuit for DJ
    const n = dj.n;
    const total = n + 1;
    const w = 580;
    const rowH = 38;
    const padY = 26;
    const h = padY * 2 + (total - 1) * rowH + 14;
    const yq = (q) => padY + q * rowH;
    const svg = $('djCircSvg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const colsX = [90, 175, 290, 415];
    const hiX = colsX[dj.step];
    const dp = [];
    dp.push(`<rect x="${hiX - 38}" y="6" width="76" height="${h - 12}" rx="6" fill="rgba(56,189,248,0.09)" stroke="rgba(56,189,248,0.42)" stroke-dasharray="3 2"/>`);
    for (let q = 0; q < total; q++) {
      const y = yq(q);
      const lbl = q < n ? `x${q} |0⟩` : 'y |0⟩';
      dp.push(`<text x="8" y="${y + 4}" fill="#94a3b8" font-family="var(--font-mono)" font-size="11">${lbl}</text>`);
      dp.push(`<line x1="56" y1="${y}" x2="${w - 18}" y2="${y}" stroke="#2d3d57" stroke-width="2"/>`);
    }
    // Step 0: X on ancilla
    dp.push(`<rect x="${colsX[0] - 15}" y="${yq(n) - 14}" width="30" height="28" rx="4" fill="#2b131d" stroke="#fb7185" stroke-width="1.8"/><text x="${colsX[0]}" y="${yq(n) + 4}" text-anchor="middle" fill="#fda4af" font-family="var(--font-mono)" font-size="12" font-weight="700">X</text>`);
    // Step 1: H on all
    for (let q = 0; q < total; q++) {
      dp.push(`<rect x="${colsX[1] - 15}" y="${yq(q) - 14}" width="30" height="28" rx="4" fill="#0c2438" stroke="#38bdf8" stroke-width="1.8"/><text x="${colsX[1]}" y="${yq(q) + 4}" text-anchor="middle" fill="#7dd3fc" font-family="var(--font-mono)" font-size="12" font-weight="700">H</text>`);
    }
    // Step 2: Oracle U_f box spanning all wires
    dp.push(`<rect x="${colsX[2] - 32}" y="${yq(0) - 16}" width="64" height="${yq(n) - yq(0) + 32}" rx="6" fill="#231635" stroke="#c084fc" stroke-width="2"/><text x="${colsX[2]}" y="${(yq(0) + yq(n)) / 2 + 4}" text-anchor="middle" fill="#e9d5ff" font-family="var(--font-mono)" font-size="14" font-weight="700">U_f</text>`);
    // Step 3: H on inputs only
    for (let q = 0; q < n; q++) {
      dp.push(`<rect x="${colsX[3] - 15}" y="${yq(q) - 14}" width="30" height="28" rx="4" fill="#0c2438" stroke="#38bdf8" stroke-width="1.8"/><text x="${colsX[3]}" y="${yq(q) + 4}" text-anchor="middle" fill="#7dd3fc" font-family="var(--font-mono)" font-size="12" font-weight="700">H</text>`);
    }
    // Measure symbol
    for (let q = 0; q < n; q++) {
      dp.push(`<rect x="492" y="${yq(q) - 13}" width="34" height="26" rx="4" fill="#141b27" stroke="#34d399" stroke-width="1.6"/><text x="509" y="${yq(q) + 4}" text-anchor="middle" fill="#6ee7b7" font-family="var(--font-mono)" font-size="11" font-weight="700">M</text>`);
    }
    svg.innerHTML = dp.join('');

    // Marginal probabilities SVG
    const N = 1 << dj.n;
    const pw = 500;
    const ph = 230;
    const pL = 42;
    const pR = 14;
    const pT = 18;
    const pB = 34;
    const plotW = pw - pL - pR;
    const plotH = ph - pT - pB;
    const slot = plotW / N;
    const bw = Math.max(10, slot * 0.62);
    const bp = [];
    [0, 0.5, 1].forEach((v) => {
      const y = pT + plotH * (1 - v);
      bp.push(`<line x1="${pL}" y1="${y}" x2="${pw - pR}" y2="${y}" stroke="rgba(148,163,184,0.18)" stroke-dasharray="${v === 0 ? '' : '3 3'}"/>`);
      bp.push(`<text x="${pL - 6}" y="${y + 4}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${Math.round(v * 100)}%</text>`);
    });
    res.inputProbs.forEach((p, i) => {
      const cx = pL + i * slot + slot / 2;
      const bh = p * plotH;
      const y = pT + plotH - bh;
      const isZero = i === 0;
      bp.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${isZero ? 'rgba(52,211,153,0.82)' : 'rgba(56,189,248,0.68)'}" stroke="${isZero ? '#34d399' : '#38bdf8'}"/>`);
      if (N <= 8 || i % 2 === 0 || p > 0.05) {
        bp.push(`<text x="${cx.toFixed(1)}" y="${ph - 13}" text-anchor="middle" fill="${isZero ? '#6ee7b7' : '#cbd5e1'}" font-family="var(--font-mono)" font-size="${N > 8 ? 8.5 : 10}">${i.toString(2).padStart(dj.n, '0')}</text>`);
      }
      if (p > 0.02) {
        bp.push(`<text x="${cx.toFixed(1)}" y="${Math.max(12, y - 5).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-family="var(--font-mono)" font-size="10">${(p * 100).toFixed(0)}%</text>`);
      }
    });
    $('djProbSvg').innerHTML = bp.join('');

    // Truth table
    $('djTruthTable').querySelector('tbody').innerHTML = res.oracleTable.map((row) => `
      <tr class="${row.fx === 1 ? 'row-hi' : ''}">
        <td>|${row.bits}⟩</td>
        <td class="num">${row.x}</td>
        <td class="num">${row.fx}</td>
        <td class="num">${row.fx === 0 ? '+1' : '−1'}</td>
      </tr>`).join('');
  }

  function bindDJEvents() {
    $('djN').addEventListener('change', (e) => { state.dj.n = Number(e.target.value); renderDJ(); });
    $('djOracle').addEventListener('change', (e) => { state.dj.oracle = e.target.value; renderDJ(); });
    document.querySelectorAll('[data-dj-step]').forEach((b) => {
      b.addEventListener('click', () => { state.dj.step = Number(b.dataset.djStep); renderDJ(); });
    });
  }

  // =========================================================================
  // LAB 6: QUANTUM TELEPORTATION
  // =========================================================================
  function renderTeleport() {
    const tp = state.teleport;
    const th = (tp.thetaDeg * Math.PI) / 180;
    const ph = (tp.phiDeg * Math.PI) / 180;
    const res = QE.runTeleportation(th, ph);
    const br = res.branches[tp.branchIdx] || res.branches[0];

    $('tpTheta').value = String(tp.thetaDeg);
    $('tpThetaVal').textContent = `${tp.thetaDeg}°`;
    $('tpPhi').value = String(tp.phiDeg);
    $('tpPhiVal').textContent = `${tp.phiDeg}°`;

    $('tpKpiInput').textContent = `θ=${tp.thetaDeg}°, φ=${tp.phiDeg}°`;
    $('tpKpiBits').textContent = br.bits;
    $('tpKpiCorr').textContent = br.correction;
    $('tpKpiFidBefore').textContent = QE.fmtNum(br.fidelityBefore, 4);
    $('tpKpiFidAfter').textContent = QE.fmtNum(br.fidelityAfter, 4);

    document.querySelectorAll('[data-tp-branch]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.tpBranch) === tp.branchIdx);
    });

    // Teleportation circuit schematic
    const svg = $('tpCircSvg');
    svg.setAttribute('viewBox', '0 0 660 165');
    const y = [38, 86, 134];
    const lbls = ['q0 (Alice |ψ⟩)', 'q1 (Alice EPR)', 'q2 (Bob EPR)'];
    const p = [];
    lbls.forEach((l, i) => {
      p.push(`<text x="8" y="${y[i] + 4}" fill="#94a3b8" font-family="var(--font-mono)" font-size="11" font-weight="700">${l}</text>`);
      p.push(`<line x1="112" y1="${y[i]}" x2="${i < 2 ? 390 : 630}" y2="${y[i]}" stroke="#2d3d57" stroke-width="2"/>`);
    });
    // Classical double wires after measurement
    p.push(`<line x1="420" y1="${y[0] - 2}" x2="545" y2="${y[0] - 2}" stroke="#fbbf24" stroke-width="1.2"/><line x1="420" y1="${y[0] + 2}" x2="545" y2="${y[0] + 2}" stroke="#fbbf24" stroke-width="1.2"/>`);
    p.push(`<line x1="545" y1="${y[0]}" x2="545" y2="${y[2] - 16}" stroke="#fbbf24" stroke-width="1.3" stroke-dasharray="3 2"/>`);
    p.push(`<line x1="420" y1="${y[1] - 2}" x2="490" y2="${y[1] - 2}" stroke="#fbbf24" stroke-width="1.2"/><line x1="420" y1="${y[1] + 2}" x2="490" y2="${y[1] + 2}" stroke="#fbbf24" stroke-width="1.2"/>`);
    p.push(`<line x1="490" y1="${y[1]}" x2="490" y2="${y[2] - 16}" stroke="#fbbf24" stroke-width="1.3" stroke-dasharray="3 2"/>`);
    // Bell pair creation on q1, q2
    p.push(`<rect x="145" y="${y[1] - 14}" width="30" height="28" rx="4" fill="#0c2438" stroke="#38bdf8" stroke-width="1.8"/><text x="160" y="${y[1] + 4}" text-anchor="middle" fill="#7dd3fc" font-family="var(--font-mono)" font-size="12" font-weight="700">H</text>`);
    p.push(`<line x1="210" y1="${y[1]}" x2="210" y2="${y[2]}" stroke="#34d399" stroke-width="2"/><circle cx="210" cy="${y[1]}" r="5" fill="#34d399"/><circle cx="210" cy="${y[2]}" r="11" fill="#090d14" stroke="#34d399" stroke-width="2"/><line x1="203" y1="${y[2]}" x2="217" y2="${y[2]}" stroke="#34d399" stroke-width="2"/><line x1="210" y1="${y[2] - 7}" x2="210" y2="${y[2] + 7}" stroke="#34d399" stroke-width="2"/>`);
    // Alice entangling CNOT(q0,q1) + H(q0)
    p.push(`<line x1="280" y1="${y[0]}" x2="280" y2="${y[1]}" stroke="#34d399" stroke-width="2"/><circle cx="280" cy="${y[0]}" r="5" fill="#34d399"/><circle cx="280" cy="${y[1]}" r="11" fill="#090d14" stroke="#34d399" stroke-width="2"/><line x1="273" y1="${y[1]}" x2="287" y2="${y[1]}" stroke="#34d399" stroke-width="2"/><line x1="280" y1="${y[1] - 7}" x2="280" y2="${y[1] + 7}" stroke="#34d399" stroke-width="2"/>`);
    p.push(`<rect x="320" y="${y[0] - 14}" width="30" height="28" rx="4" fill="#0c2438" stroke="#38bdf8" stroke-width="1.8"/><text x="335" y="${y[0] + 4}" text-anchor="middle" fill="#7dd3fc" font-family="var(--font-mono)" font-size="12" font-weight="700">H</text>`);
    // Measurements
    p.push(`<rect x="386" y="${y[0] - 14}" width="38" height="28" rx="4" fill="#141b27" stroke="#fbbf24" stroke-width="1.6"/><text x="405" y="${y[0] + 4}" text-anchor="middle" fill="#fde68a" font-family="var(--font-mono)" font-size="11" font-weight="700">m0=${br.m0}</text>`);
    p.push(`<rect x="386" y="${y[1] - 14}" width="38" height="28" rx="4" fill="#141b27" stroke="#fbbf24" stroke-width="1.6"/><text x="405" y="${y[1] + 4}" text-anchor="middle" fill="#fde68a" font-family="var(--font-mono)" font-size="11" font-weight="700">m1=${br.m1}</text>`);
    // Bob conditional X and Z
    const xOn = br.m1 === 1;
    const zOn = br.m0 === 1;
    p.push(`<rect x="470" y="${y[2] - 15}" width="40" height="30" rx="4" fill="${xOn ? '#2b131d' : '#101622'}" stroke="${xOn ? '#fb7185' : '#334155'}" stroke-width="1.8"/><text x="490" y="${y[2] + 4}" text-anchor="middle" fill="${xOn ? '#fda4af' : '#64748b'}" font-family="var(--font-mono)" font-size="11" font-weight="700">X^${br.m1}</text>`);
    p.push(`<rect x="525" y="${y[2] - 15}" width="40" height="30" rx="4" fill="${zOn ? '#2b131d' : '#101622'}" stroke="${zOn ? '#fb7185' : '#334155'}" stroke-width="1.8"/><text x="545" y="${y[2] + 4}" text-anchor="middle" fill="${zOn ? '#fda4af' : '#64748b'}" font-family="var(--font-mono)" font-size="11" font-weight="700">Z^${br.m0}</text>`);
    p.push(`<text x="580" y="${y[2] + 4}" fill="#6ee7b7" font-family="var(--font-mono)" font-size="11.5" font-weight="700">= |ψ⟩ ✓</text>`);
    svg.innerHTML = p.join('');

    // Three Bloch spheres
    const cards = [
      { title: 'Alice Input |ψ⟩', vec: res.inputBloch, col: '#38bdf8', sub: `F = 1.0000`, uid: 'tpIn' },
      { title: `Bob Before (${br.bits})`, vec: br.blochBefore, col: br.fidelityBefore > 0.99 ? '#34d399' : '#fb7185', sub: `F = ${QE.fmtNum(br.fidelityBefore, 4)}`, uid: 'tpBef' },
      { title: `Bob After (${br.correction})`, vec: br.blochAfter, col: '#34d399', sub: `F = ${QE.fmtNum(br.fidelityAfter, 4)}`, uid: 'tpAft' }
    ];
    $('tpBlochGrid').innerHTML = cards.map((c) => `
      <div class="bloch-mini-card">
        <div class="mono small"><strong>${esc(c.title)}</strong></div>
        <svg viewBox="0 0 180 160" width="180" height="160">${buildBlochSvgMarkup(c.vec, { width: 180, height: 160, radius: 58, compact: true, color: c.col, uid: c.uid })}</svg>
        <div class="mono small" style="color:${c.col}; font-weight:700;">${c.sub}</div>
      </div>`).join('');

    // Branch table
    $('tpBranchTable').querySelector('tbody').innerHTML = res.branches.map((b, i) => `
      <tr class="${i === tp.branchIdx ? 'row-hi' : ''}">
        <td><strong>${b.bits}</strong></td>
        <td class="num">${QE.fmtNum(b.prob, 4)}</td>
        <td>(${esc(QE.fmtComplex(b.bobBefore[0], 2))})|0⟩ + (${esc(QE.fmtComplex(b.bobBefore[1], 2))})|1⟩</td>
        <td>${esc(b.correction)}</td>
        <td class="num">${QE.fmtNum(b.fidelityBefore, 4)}</td>
        <td class="num text-ok"><strong>${QE.fmtNum(b.fidelityAfter, 4)}</strong></td>
      </tr>`).join('');
  }

  function bindTeleportEvents() {
    $('tpTheta').addEventListener('input', (e) => { state.teleport.thetaDeg = Number(e.target.value); renderTeleport(); });
    $('tpPhi').addEventListener('input', (e) => { state.teleport.phiDeg = Number(e.target.value); renderTeleport(); });
    document.querySelectorAll('[data-tp-branch]').forEach((b) => {
      b.addEventListener('click', () => { state.teleport.branchIdx = Number(b.dataset.tpBranch); renderTeleport(); });
    });
    document.querySelectorAll('[data-tp-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.tpPreset;
        if (k === 'plus') { state.teleport.thetaDeg = 90; state.teleport.phiDeg = 0; }
        else if (k === 'plusi') { state.teleport.thetaDeg = 90; state.teleport.phiDeg = 90; }
        else { state.teleport.thetaDeg = 60; state.teleport.phiDeg = 45; }
        renderTeleport();
      });
    });
    $('btnTpRandom').addEventListener('click', () => {
      state.teleport.branchIdx = Math.floor(Math.random() * 4);
      renderTeleport();
      toast(`Alice measured branch ${['00', '01', '10', '11'][state.teleport.branchIdx]}`, 'ok');
    });
  }

  // =========================================================================
  // LAB 7: 3-QUBIT BIT-FLIP QEC & T1/T2 DECOHERENCE
  // =========================================================================
  function renderQEC() {
    const qec = state.qec;
    const th = (qec.thetaDeg * Math.PI) / 180;
    const ph = (qec.phiDeg * Math.PI) / 180;
    const res = QE.runBitFlipCode(th, ph, qec.errors);

    $('qecThetaVal').textContent = `${qec.thetaDeg}°`;
    $('qecPhiVal').textContent = `${qec.phiDeg}°`;
    $('qecKpiZ01').textContent = res.z0z1;
    $('qecKpiZ12').textContent = res.z1z2;
    $('qecKpiSyn').textContent = res.syndrome;
    $('qecKpiFix').textContent = res.fixLabel;
    $('qecKpiFid').textContent = QE.fmtNum(res.fidelity, 4);
    $('qecKpiFid').className = `kpi-value ${res.succeeded ? 'ok' : 'err'}`;
    $('qecKpiStatus').textContent = res.succeeded ? 'Exact recovery' : 'Logical X error!';

    [0, 1, 2].forEach((q) => {
      $(`btnErrQ${q}`).classList.toggle('active', qec.errors.includes(q));
    });

    if (res.succeeded) {
      $('qecCallout').className = 'callout ok mt-12 small';
      $('qecCallout').innerHTML = `<strong>Success:</strong> Syndrome <code>${res.syndrome}</code> uniquely diagnosed ${res.errors.length ? `X error on <code>q${res.errors[0]}</code>` : 'no error'}. Recovery returned the logical qubit to exact fidelity <strong>${QE.fmtNum(res.fidelity, 4)}</strong>.`;
    } else {
      $('qecCallout').className = 'callout err mt-12 small';
      $('qecCallout').innerHTML = `<strong>Distance-3 Failure Threshold Exceeded:</strong> With ${res.errors.length} bit-flip errors (${res.errors.map((q) => 'q' + q).join(', ')}), syndrome <code>${res.syndrome}</code> misleads majority vote and flips the wrong qubit, causing a logical error (fidelity <strong>${QE.fmtNum(res.fidelity, 4)}</strong>).`;
    }

    // Circuit schematic
    const cols = [
      [{ gate: 'CNOT', control: 0, target: 1 }],
      [{ gate: 'CNOT', control: 0, target: 2 }],
      res.errors.map((q) => ({ gate: 'X', target: q })),
      res.fixQubit !== null ? [{ gate: 'X', target: res.fixQubit }] : [],
      [{ gate: 'CNOT', control: 0, target: 2 }],
      [{ gate: 'CNOT', control: 0, target: 1 }]
    ];
    renderCircuitSvg($('qecCircSvg'), 3, cols, { colW: 66, rowH: 42, wireLabels: ['q0 |ψ⟩', 'q1 |0⟩', 'q2 |0⟩'] });

    // Steps table
    $('qecStepsTable').querySelector('tbody').innerHTML = res.steps.map((st) => {
      const terms = [];
      st.state.forEach((amp, i) => {
        if (QE.cAbs(amp) > 1e-4) terms.push(`(${QE.fmtComplex(amp, 2)})${QE.fmtKetLabel(i, 3)}`);
      });
      return `<tr><td><strong>${esc(st.name)}</strong></td><td>${esc(terms.join(' + '))}</td></tr>`;
    }).join('');

    // T1 / T2 Decoherence SVG
    const dec = QE.decoherenceCurve(qec.T1, qec.T2, 150, 60);
    $('qecT1Val').textContent = `${qec.T1} μs`;
    $('qecT2Val').textContent = `${qec.T2} μs${dec.clamped ? ` (→${dec.T2eff})` : ''}`;
    $('qecT2Badge').className = `tag ${dec.clamped ? 'warn' : 'ok'}`;
    $('qecT2Badge').textContent = dec.clamped ? `Clamped: T2 = 2·T1 = ${dec.T2eff} μs` : `T2 = ${dec.T2eff} ≤ 2·T1`;

    const w = 480;
    const h = 215;
    const pL = 40;
    const pR = 16;
    const pT = 18;
    const pB = 30;
    const plotW = w - pL - pR;
    const plotH = h - pT - pB;
    const dp = [];
    [0, 0.5, 1].forEach((v) => {
      const y = pT + plotH * (1 - v);
      dp.push(`<line x1="${pL}" y1="${y}" x2="${w - pR}" y2="${y}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="${v === 0 ? '' : '3 3'}"/>`);
      dp.push(`<text x="${pL - 6}" y="${y + 4}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${v.toFixed(1)}</text>`);
    });
    [0, 50, 100, 150].forEach((t) => {
      const x = pL + (plotW * t) / dec.tMax;
      dp.push(`<text x="${x}" y="${h - 10}" text-anchor="middle" fill="#94a3b8" font-family="var(--font-mono)" font-size="10">${t}μs</text>`);
    });
    const curvePath = (key, color, dash = '') => {
      let d = '';
      dec.data.forEach((pt, idx) => {
        const x = pL + (plotW * pt.t) / dec.tMax;
        const y = pT + plotH * (1 - Math.max(0, Math.min(1, pt[key])));
        d += (idx === 0 ? 'M' : 'L') + `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.1" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
    };
    dp.push(curvePath('pop1', '#38bdf8'));
    dp.push(curvePath('coherence', '#34d399'));
    dp.push(curvePath('dephasing', '#fbbf24', '5 3'));
    // Legend
    dp.push(`<text x="${w - 16}" y="28" text-anchor="end" fill="#38bdf8" font-family="var(--font-mono)" font-size="10">— P(|1⟩) = e^(−t/T1)</text>`);
    dp.push(`<text x="${w - 16}" y="42" text-anchor="end" fill="#34d399" font-family="var(--font-mono)" font-size="10">— Coherence e^(−t/T2)</text>`);
    dp.push(`<text x="${w - 16}" y="56" text-anchor="end" fill="#fbbf24" font-family="var(--font-mono)" font-size="10">-- Pure dephasing</text>`);
    $('qecDecaySvg').innerHTML = dp.join('');
  }

  function bindQECEvents() {
    $('qecTheta').addEventListener('input', (e) => { state.qec.thetaDeg = Number(e.target.value); renderQEC(); });
    $('qecPhi').addEventListener('input', (e) => { state.qec.phiDeg = Number(e.target.value); renderQEC(); });
    document.querySelectorAll('[data-qec-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = Number(btn.dataset.qecQ);
        const idx = state.qec.errors.indexOf(q);
        if (idx >= 0) state.qec.errors.splice(idx, 1);
        else state.qec.errors.push(q);
        renderQEC();
      });
    });
    document.querySelectorAll('[data-qec-err]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.qecErr;
        state.qec.errors = raw ? raw.split(',').map(Number) : [];
        renderQEC();
      });
    });
    $('qecT1').addEventListener('input', (e) => { state.qec.T1 = Number(e.target.value); renderQEC(); });
    $('qecT2').addEventListener('input', (e) => { state.qec.T2 = Number(e.target.value); renderQEC(); });
  }

  // =========================================================================
  // LAB 8: 3-QUBIT QFT & SHOR'S PERIOD-FINDING
  // =========================================================================
  const SHOR_BASES = {
    15: [2, 4, 7, 8, 11, 13, 14],
    21: [2, 4, 5, 8, 10, 11, 13, 16],
    33: [2, 4, 5, 7, 8, 10, 13, 14],
    35: [2, 3, 4, 6, 8, 9, 11, 12]
  };

  function populateShorBases() {
    const N = state.qft.shorN;
    const list = SHOR_BASES[N] || [2, 3, 4, 5, 7];
    if (!list.includes(state.qft.shorA)) state.qft.shorA = list[0];
    const sel = $('shorA');
    sel.innerHTML = list.map((a) => `<option value="${a}"${a === state.qft.shorA ? ' selected' : ''}>a = ${a}</option>`).join('');
  }

  function renderQFT() {
    const q = state.qft;
    const preset = QE.qftPresetState(q.preset);
    const out = QE.applyQFT(preset.state, 3, q.inverse);
    const rt = QE.applyQFT(out, 3, !q.inverse);
    const fid = QE.stateOverlapFidelity(preset.state, rt);

    $('btnQftDir').textContent = q.inverse ? 'Mode: QFT† (Inverse)' : 'Mode: QFT (Forward)';
    $('qftRoundtripBadge').textContent = `QFT†·QFT Fidelity = ${QE.fmtNum(fid, 4)}`;

    // QFT Amplitude & Phase Dial SVG
    const w = 540;
    const h = 230;
    const slot = (w - 48) / 8;
    const p = [];
    for (let i = 0; i < 8; i++) {
      const cx = 24 + i * slot + slot / 2;
      const inMag = QE.cAbs(preset.state[i]);
      const outMag = QE.cAbs(out[i]);
      const outAng = QE.cArg(out[i]);
      // Input mini bar (blue)
      const inH = inMag * 95;
      p.push(`<rect x="${(cx - 16).toFixed(1)}" y="${(142 - inH).toFixed(1)}" width="13" height="${inH.toFixed(1)}" rx="2" fill="rgba(56,189,248,0.45)" stroke="#38bdf8"/>`);
      // Output mag bar (green)
      const outH = outMag * 95;
      p.push(`<rect x="${(cx + 3).toFixed(1)}" y="${(142 - outH).toFixed(1)}" width="13" height="${outH.toFixed(1)}" rx="2" fill="rgba(52,211,153,0.68)" stroke="#34d399"/>`);
      // Phase dial
      const dy = 182;
      const dr = 14;
      p.push(`<circle cx="${cx.toFixed(1)}" cy="${dy}" r="${dr}" fill="#0b0f17" stroke="${outMag > 1e-4 ? phaseColor(outAng) : '#334155'}" stroke-width="1.6"/>`);
      if (outMag > 1e-4) {
        const px = cx + dr * Math.cos(outAng);
        const py = dy - dr * Math.sin(outAng);
        p.push(`<line x1="${cx.toFixed(1)}" y1="${dy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${phaseColor(outAng)}" stroke-width="2" stroke-linecap="round"/>`);
      }
      p.push(`<text x="${cx.toFixed(1)}" y="216" text-anchor="middle" fill="#cbd5e1" font-family="var(--font-mono)" font-size="10">${i.toString(2).padStart(3, '0')}</text>`);
    }
    p.push(`<line x1="16" y1="142" x2="${w - 16}" y2="142" stroke="#334155" stroke-width="1.2"/>`);
    p.push(`<text x="20" y="18" fill="#7dd3fc" font-family="var(--font-mono)" font-size="10">■ Input |c|</text>`);
    p.push(`<text x="112" y="18" fill="#6ee7b7" font-family="var(--font-mono)" font-size="10">■ Output |c| &amp; phase dial</text>`);
    $('qftSvg').innerHTML = p.join('');

    // QFT Table
    $('qftTable').querySelector('tbody').innerHTML = out.map((z, i) => {
      const mag = QE.cAbs(z);
      const prob = mag * mag;
      const ang = QE.cArg(z);
      return `<tr class="${prob > 0.05 ? 'row-hi' : ''}">
        <td>${QE.fmtKetLabel(i, 3)}</td>
        <td>${esc(QE.fmtComplex(preset.state[i], 2))}</td>
        <td>${esc(QE.fmtComplex(z, 3))}</td>
        <td class="num">${mag > 1e-5 ? esc(QE.fmtAngleRad(ang).replace(/\s*\(.*/, '')) : '—'}</td>
        <td class="num">${(prob * 100).toFixed(1)}%</td>
      </tr>`;
    }).join('');

    // Shor's Period-Finding Demo
    const sh = QE.shorPeriodDemo(q.shorN, q.shorA);
    $('shorKpiGcd').textContent = String(sh.gcdInitial);
    $('shorKpiR').textContent = sh.r !== null ? String(sh.r) : '—';
    $('shorKpiEven').textContent = sh.evenR ? 'Yes' : 'No';
    $('shorKpiEven').className = `kpi-value ${sh.evenR ? 'ok' : 'warn'}`;
    $('shorKpiHalf').textContent = sh.halfPow !== null ? String(sh.halfPow) : '—';
    $('shorKpiFactors').textContent = sh.success ? `${sh.f1} × ${sh.f2}` : 'Retry a';
    $('shorKpiFactors').className = `kpi-value ${sh.success ? 'ok' : 'warn'}`;

    $('shorSeqStrip').innerHTML = sh.seq.slice(0, 18).map((item) => {
      const cls = sh.r && item.x > 0 && item.x % sh.r === 0 ? ' period' : (sh.evenR && item.x === sh.r / 2 ? ' half' : '');
      return `<span class="seq-pill${cls}"><span class="sx">x=${item.x}</span><span class="sv">${item.val}</span></span>`;
    }).join('');

    // 64-bin QFT Spectrum SVG
    const sw = 760;
    const shH = 210;
    const sL = 40;
    const sR = 14;
    const sT = 18;
    const sB = 30;
    const sW = sw - sL - sR;
    const sPlotH = shH - sT - sB;
    const maxP = Math.max(0.05, ...sh.spectrum);
    const sp = [];
    sp.push(`<line x1="${sL}" y1="${sT + sPlotH}" x2="${sw - sR}" y2="${sT + sPlotH}" stroke="#334155"/>`);
    const binW = sW / sh.M;
    sh.spectrum.forEach((prob, k) => {
      const bh = (prob / maxP) * sPlotH;
      const x = sL + k * binW;
      const isPeak = prob > maxP * 0.45;
      sp.push(`<rect x="${(x + 1).toFixed(1)}" y="${(sT + sPlotH - bh).toFixed(1)}" width="${Math.max(3, binW - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="1" fill="${isPeak ? 'rgba(52,211,153,0.85)' : 'rgba(56,189,248,0.45)'}"/>`);
      if (k % 8 === 0 || (isPeak && sh.M / (sh.r || 1) >= 4)) {
        sp.push(`<text x="${(x + binW / 2).toFixed(1)}" y="${shH - 12}" text-anchor="middle" fill="${isPeak ? '#6ee7b7' : '#94a3b8'}" font-family="var(--font-mono)" font-size="9.5">${k}</text>`);
      }
    });
    sp.push(`<text x="${sL - 6}" y="${sT + 8}" text-anchor="end" fill="#94a3b8" font-family="var(--font-mono)" font-size="9.5">${(maxP * 100).toFixed(0)}%</text>`);
    $('shorSpecSvg').innerHTML = sp.join('');

    if (sh.success) {
      $('shorVerdict').className = 'callout ok mt-12 small';
      $('shorVerdict').innerHTML = sh.trivial
        ? `<strong>Lucky GCD:</strong> gcd(${sh.a}, ${sh.N}) = ${sh.f1} immediately splits ${sh.N} = <strong>${sh.f1} × ${sh.f2}</strong>.`
        : `<strong>Factored!</strong> Period <code>r = ${sh.r}</code> (even) gives <code>${sh.a}^(${sh.r / 2}) ≡ ${sh.halfPow} (mod ${sh.N})</code>. Thus <code>gcd(${sh.halfPow}−1, ${sh.N}) = ${sh.f1}</code> and <code>gcd(${sh.halfPow}+1, ${sh.N}) = ${sh.f2}</code> ⇒ <strong>${sh.N} = ${sh.f1} × ${sh.f2}</strong>.`;
    } else {
      $('shorVerdict').className = 'callout warn mt-12 small';
      const why = !sh.evenR ? `period r = ${sh.r} is odd` : `${sh.a}^(${sh.r / 2}) ≡ −1 (mod ${sh.N}) is a trivial square root`;
      $('shorVerdict').innerHTML = `<strong>Retry with another base a:</strong> For a = ${sh.a}, ${why}. Shor’s algorithm simply picks a new random base and repeats.`;
    }
  }

  function bindQFTEvents() {
    populateShorBases();
    $('qftPreset').addEventListener('change', (e) => { state.qft.preset = e.target.value; renderQFT(); });
    $('btnQftDir').addEventListener('click', () => { state.qft.inverse = !state.qft.inverse; renderQFT(); });
    $('shorN').addEventListener('change', (e) => { state.qft.shorN = Number(e.target.value); populateShorBases(); renderQFT(); });
    $('shorA').addEventListener('change', (e) => { state.qft.shorA = Number(e.target.value); renderQFT(); });
  }

  // =========================================================================
  // MODALS: TUTORIAL (18), QUICK REFERENCE, COMMAND PALETTE (CTRL+K)
  // =========================================================================
  function openModal(id, focusEl) {
    $(id).classList.remove('hidden');
    if (focusEl) focusEl.focus({ preventScroll: true });
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  function anyModalOpen() {
    return !($('tutModal').classList.contains('hidden') && $('refModal').classList.contains('hidden') && $('palModal').classList.contains('hidden'));
  }

  function closeAllModals() {
    closeModal('tutModal');
    closeModal('refModal');
    closeModal('palModal');
  }

  // Tutorial Modal
  function renderTutorial() {
    const lesson = TUT[state.tut.idx] || TUT[0];
    if (!lesson) return;
    const doneCount = state.tut.done.size;
    const pct = Math.round((doneCount / TUT.length) * 100);
    $('tutProgressTag').textContent = `${doneCount} / ${TUT.length} Done`;
    $('tutProgFill').style.width = `${pct}%`;
    $('tutProgPct').textContent = `${pct}%`;

    $('tutNavList').innerHTML = TUT.map((t, i) => `
      <button class="tut-nav-item${i === state.tut.idx ? ' active' : ''}" data-tut-idx="${i}">
        <span class="tut-nav-title">${esc(t.title)}${state.tut.done.has(t.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(t.level)} · ${esc(t.est)}</span>
      </button>`).join('');
    $('tutNavList').querySelectorAll('[data-tut-idx]').forEach((b) => {
      b.addEventListener('click', () => { state.tut.idx = Number(b.dataset.tutIdx); renderTutorial(); });
    });

    const isDone = state.tut.done.has(lesson.id);
    $('tutBody').innerHTML = `
      <div class="row-gap mb-8">
        <span class="tag ${lesson.level === 'Beginner' ? 'ok' : lesson.level === 'Intermediate' ? 'indigo' : 'purple'}">${esc(lesson.level)}</span>
        <span class="tab-meta">${esc(lesson.est)}</span>
      </div>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.body}
      <div class="tut-done-bar">
        <span class="small muted">${isDone ? 'Completed in your local progress tracker.' : 'Try the Live Lab alongside this lesson.'}</span>
        <button class="btn btn-xs btn-accent" id="tutInlineLaunch">${esc(lesson.labLabel || 'Open Lab')}</button>
      </div>`;
    $('tutBody').scrollTop = 0;
    const inlineBtn = $('tutInlineLaunch');
    if (inlineBtn) inlineBtn.addEventListener('click', () => { closeModal('tutModal'); switchView(lesson.labView); });

    $('btnTutDone').textContent = isDone ? 'Completed ✓' : 'Mark Completed';
    $('btnTutLaunchLab').textContent = lesson.labLabel || 'Open Live Lab';
    $('btnTutPrev').disabled = state.tut.idx === 0;
    $('btnTutNext').disabled = state.tut.idx === TUT.length - 1;
  }

  function bindTutorialModal() {
    $('btnTutorial').addEventListener('click', () => { renderTutorial(); openModal('tutModal', $('btnTutClose')); });
    $('btnTutClose').addEventListener('click', () => closeModal('tutModal'));
    $('tutModal').addEventListener('click', (e) => { if (e.target === $('tutModal')) closeModal('tutModal'); });
    $('btnTutPrev').addEventListener('click', () => { if (state.tut.idx > 0) { state.tut.idx--; renderTutorial(); } });
    $('btnTutNext').addEventListener('click', () => { if (state.tut.idx < TUT.length - 1) { state.tut.idx++; renderTutorial(); } });
    $('btnTutDone').addEventListener('click', () => {
      const lesson = TUT[state.tut.idx];
      if (!lesson) return;
      if (state.tut.done.has(lesson.id)) state.tut.done.delete(lesson.id);
      else state.tut.done.add(lesson.id);
      saveTutDone();
      renderTutorial();
    });
    $('btnTutLaunchLab').addEventListener('click', () => {
      const lesson = TUT[state.tut.idx];
      closeModal('tutModal');
      if (lesson && lesson.labView) switchView(lesson.labView);
    });
  }

  // Reference Modal
  function renderReference() {
    const cats = ['All', ...new Set(REF.map((r) => r.cat))];
    $('refCats').innerHTML = cats.map((cat) => `<button class="btn btn-xs btn-seg${state.ref.cat === cat ? ' active' : ''}" data-ref-cat="${esc(cat)}">${esc(cat)}</button>`).join('');
    $('refCats').querySelectorAll('[data-ref-cat]').forEach((b) => {
      b.addEventListener('click', () => { state.ref.cat = b.dataset.refCat; renderReference(); });
    });

    const q = state.ref.q.trim().toLowerCase();
    const filtered = REF.filter((r) => {
      if (state.ref.cat !== 'All' && r.cat !== state.ref.cat) return false;
      if (!q) return true;
      return `${r.cat} ${r.title} ${r.code} ${r.notes}`.toLowerCase().includes(q);
    });

    if (!filtered.length) {
      $('refBody').innerHTML = '<div class="muted">No matching reference entries.</div>';
      return;
    }

    const grouped = {};
    filtered.forEach((r) => { (grouped[r.cat] = grouped[r.cat] || []).push(r); });
    $('refBody').innerHTML = Object.entries(grouped).map(([cat, items]) => `
      <div>
        <h3 class="ref-section-title">${esc(cat)}</h3>
        <div class="grid-2">
          ${items.map((item) => `
            <div class="card">
              <div class="card-head">
                <span>${esc(item.title)}</span>
                <button class="btn btn-xs btn-ghost" data-ref-copy="${esc(item.code)}">Copy</button>
              </div>
              <div class="card-body">
                <pre class="code-block mt-0">${esc(item.code)}</pre>
                <div class="small muted">${esc(item.notes)}</div>
              </div>
            </div>`).join('')}
        </div>
      </div>`).join('');
    $('refBody').querySelectorAll('[data-ref-copy]').forEach((b) => {
      b.addEventListener('click', () => copyText(b.dataset.refCopy, 'Formula copied'));
    });
  }

  function bindRefModal() {
    $('btnRef').addEventListener('click', () => { renderReference(); openModal('refModal', $('refSearch')); });
    $('btnRefClose').addEventListener('click', () => closeModal('refModal'));
    $('refModal').addEventListener('click', (e) => { if (e.target === $('refModal')) closeModal('refModal'); });
    $('refSearch').addEventListener('input', (e) => { state.ref.q = e.target.value; renderReference(); });
  }

  // Command Palette Modal
  function buildPaletteItems() {
    const items = [];
    VIEWS.forEach((v, i) => items.push({ cat: 'Lab', title: `${i + 1}. ${VIEW_LABELS[v]}`, action: () => switchView(v) }));
    ['phi-plus', 'phi-minus', 'psi-plus', 'psi-minus', 'ghz3', 'w3', 'separable'].forEach((p) => {
      items.push({ cat: 'Entangle', title: `Load preset: ${p}`, action: () => { switchView('entangle'); loadEntanglePreset(p); } });
    });
    TUT.forEach((t, i) => items.push({ cat: 'Lesson', title: t.title, action: () => { state.tut.idx = i; renderTutorial(); openModal('tutModal', $('btnTutClose')); } }));
    items.push({ cat: 'Modal', title: 'Open Quick Reference (? Ref)', action: () => { renderReference(); openModal('refModal', $('refSearch')); } });
    return items;
  }

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const all = buildPaletteItems();
    const filtered = all.filter((it) => !q || `${it.cat} ${it.title}`.toLowerCase().includes(q)).slice(0, 30);
    state.pal.items = filtered;
    state.pal.sel = Math.min(state.pal.sel, Math.max(0, filtered.length - 1));
    $('palList').innerHTML = filtered.length
      ? filtered.map((it, i) => `<button class="pal-item${i === state.pal.sel ? ' active' : ''}" data-pal-idx="${i}"><span>${esc(it.title)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`).join('')
      : '<div class="muted small" style="padding:12px">No matches.</div>';
    $('palList').querySelectorAll('[data-pal-idx]').forEach((b) => {
      b.addEventListener('click', () => {
        const it = state.pal.items[Number(b.dataset.palIdx)];
        closeModal('palModal');
        if (it) it.action();
      });
    });
  }

  function bindPaletteModal() {
    const open = () => {
      $('palInput').value = '';
      state.pal.sel = 0;
      renderPalette();
      openModal('palModal', $('palInput'));
    };
    $('btnPalette').addEventListener('click', open);
    $('palModal').addEventListener('click', (e) => { if (e.target === $('palModal')) closeModal('palModal'); });
    $('palInput').addEventListener('input', () => { state.pal.sel = 0; renderPalette(); });
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.pal.sel = Math.min(state.pal.items.length - 1, state.pal.sel + 1);
        renderPalette();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.pal.sel = Math.max(0, state.pal.sel - 1);
        renderPalette();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const it = state.pal.items[state.pal.sel];
        closeModal('palModal');
        if (it) it.action();
      }
    });
    return open;
  }

  // --- Initialization ---
  function init() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => {
      $('sidebar').classList.toggle('is-collapsed');
    });

    bindBlochEvents();
    bindCircuitEvents();
    bindEntangleEvents();
    bindGroverEvents();
    bindDJEvents();
    bindTeleportEvents();
    bindQECEvents();
    bindQFTEvents();
    bindTutorialModal();
    bindRefModal();
    const openPalette = bindPaletteModal();

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (anyModalOpen()) {
          e.preventDefault();
          closeAllModals();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
        return;
      }
      const tag = (e.target && e.target.tagName) || '';
      if (anyModalOpen() || ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if (e.key >= '1' && e.key <= '8') {
        switchView(VIEWS[Number(e.key) - 1]);
      }
    });

    // Seed initial states
    loadCircuitPreset('ghz');
    loadEntanglePreset('phi-plus');
    renderActiveView();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
