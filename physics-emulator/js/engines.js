/* ============================================================================
   Game Engines & 2D Physics Studio — Exact Math & Simulation Kernels
   Zero dependencies | 100% offline | Exports: window.PhysicsEngines
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     1. Numerical Integration Stability (Euler, Symplectic Euler, Verlet, RK4)
     -------------------------------------------------------------------------- */
  const IntegratorLab = {
    harmonicAccel(x, k, m) {
      return -(k / m) * x;
    },
    harmonicEnergy(x, v, k, m) {
      return 0.5 * m * v * v + 0.5 * k * x * x;
    },
    harmonicExact(t, x0, v0, k, m) {
      const w = Math.sqrt(k / m);
      const c = Math.cos(w * t);
      const s = Math.sin(w * t);
      return {
        x: x0 * c + (v0 / w) * s,
        v: -x0 * w * s + v0 * c
      };
    },
    pendulumAccel(theta, g, L) {
      return -(g / L) * Math.sin(theta);
    },
    pendulumEnergy(theta, omega, m, g, L) {
      return 0.5 * m * L * L * omega * omega + m * g * L * (1 - Math.cos(theta));
    },

    stepEuler(state, dt, accelFn) {
      const a = accelFn(state.x, state.v);
      return {
        x: state.x + state.v * dt,
        v: state.v + a * dt
      };
    },

    stepSymplecticEuler(state, dt, accelFn) {
      const a = accelFn(state.x, state.v);
      const v = state.v + a * dt;
      return {
        x: state.x + v * dt,
        v
      };
    },

    stepVerlet(state, dt, accelFn) {
      const a0 = accelFn(state.x, state.v);
      const x1 = state.x + state.v * dt + 0.5 * a0 * dt * dt;
      const a1 = accelFn(x1, state.v + a0 * dt);
      const v1 = state.v + 0.5 * (a0 + a1) * dt;
      return { x: x1, v: v1 };
    },

    stepRK4(state, dt, accelFn) {
      const { x, v } = state;
      const k1x = v;
      const k1v = accelFn(x, v);

      const x2 = x + 0.5 * dt * k1x;
      const v2 = v + 0.5 * dt * k1v;
      const k2x = v2;
      const k2v = accelFn(x2, v2);

      const x3 = x + 0.5 * dt * k2x;
      const v3 = v + 0.5 * dt * k2v;
      const k3x = v3;
      const k3v = accelFn(x3, v3);

      const x4 = x + dt * k3x;
      const v4 = v + dt * k3v;
      const k4x = v4;
      const k4v = accelFn(x4, v4);

      return {
        x: x + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x),
        v: v + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v)
      };
    },

    simulateHarmonic({ k = 4, m = 1, x0 = 1, v0 = 0, dt = 0.1, steps = 200 } = {}) {
      const accel = (x) => this.harmonicAccel(x, k, m);
      const e0 = this.harmonicEnergy(x0, v0, k, m);
      const methods = ['euler', 'symplectic', 'verlet', 'rk4'];
      const states = {
        euler: { x: x0, v: v0 },
        symplectic: { x: x0, v: v0 },
        verlet: { x: x0, v: v0 },
        rk4: { x: x0, v: v0 }
      };
      const series = {
        t: [0],
        exact: [{ x: x0, v: v0, e: e0 }],
        euler: [{ x: x0, v: v0, e: e0, err: 0 }],
        symplectic: [{ x: x0, v: v0, e: e0, err: 0 }],
        verlet: [{ x: x0, v: v0, e: e0, err: 0 }],
        rk4: [{ x: x0, v: v0, e: e0, err: 0 }]
      };
      const stepMap = {
        euler: (s) => this.stepEuler(s, dt, accel),
        symplectic: (s) => this.stepSymplecticEuler(s, dt, accel),
        verlet: (s) => this.stepVerlet(s, dt, accel),
        rk4: (s) => this.stepRK4(s, dt, accel)
      };

      for (let i = 1; i <= steps; i++) {
        const t = i * dt;
        series.t.push(t);
        const ex = this.harmonicExact(t, x0, v0, k, m);
        series.exact.push({ x: ex.x, v: ex.v, e: e0 });
        for (const name of methods) {
          states[name] = stepMap[name](states[name]);
          const s = states[name];
          const e = this.harmonicEnergy(s.x, s.v, k, m);
          series[name].push({ x: s.x, v: s.v, e, err: Math.abs(s.x - ex.x) });
        }
      }
      return { e0, omega: Math.sqrt(k / m), series };
    },

    simulatePendulum({ g = 9.81, L = 1.5, m = 1, theta0 = 1.4, omega0 = 0, dt = 0.08, steps = 200 } = {}) {
      const accel = (th) => this.pendulumAccel(th, g, L);
      const e0 = this.pendulumEnergy(theta0, omega0, m, g, L);
      const methods = ['euler', 'symplectic', 'verlet', 'rk4'];
      const states = {
        euler: { x: theta0, v: omega0 },
        symplectic: { x: theta0, v: omega0 },
        verlet: { x: theta0, v: omega0 },
        rk4: { x: theta0, v: omega0 }
      };
      const series = {
        t: [0],
        euler: [{ x: theta0, v: omega0, e: e0 }],
        symplectic: [{ x: theta0, v: omega0, e: e0 }],
        verlet: [{ x: theta0, v: omega0, e: e0 }],
        rk4: [{ x: theta0, v: omega0, e: e0 }]
      };
      const stepMap = {
        euler: (s) => this.stepEuler(s, dt, accel),
        symplectic: (s) => this.stepSymplecticEuler(s, dt, accel),
        verlet: (s) => this.stepVerlet(s, dt, accel),
        rk4: (s) => this.stepRK4(s, dt, accel)
      };
      for (let i = 1; i <= steps; i++) {
        series.t.push(i * dt);
        for (const name of methods) {
          states[name] = stepMap[name](states[name]);
          const s = states[name];
          series[name].push({ x: s.x, v: s.v, e: this.pendulumEnergy(s.x, s.v, m, g, L) });
        }
      }
      return { e0, series };
    }
  };

  /* --------------------------------------------------------------------------
     2. 2D Rigid-Body Collisions & Impulse Response
     -------------------------------------------------------------------------- */
  const BODY_COLORS = ['#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#c084fc', '#818cf8', '#fb923c', '#22d3ee'];

  const RigidBody2D = {
    createBody(opts) {
      const r = opts.r != null ? opts.r : 18;
      const mass = opts.mass != null ? opts.mass : Math.max(0.5, (r * r) / 300);
      return {
        id: opts.id,
        x: opts.x,
        y: opts.y,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        r,
        mass,
        invMass: mass === 0 ? 0 : 1 / mass,
        e: opts.e != null ? opts.e : 0.9,
        color: opts.color || BODY_COLORS[(opts.id || 0) % BODY_COLORS.length]
      };
    },

    resolveCirclePair(a, b, overrideE) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      const rSum = a.r + b.r;
      if (distSq >= rSum * rSum) return { collided: false, j: 0, nx: 0, ny: 0, overlap: 0 };

      const dist = Math.sqrt(distSq);
      let nx, ny;
      if (dist > 1e-9) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        nx = 1;
        ny = 0;
      }
      const overlap = rSum - dist;
      const invMassSum = a.invMass + b.invMass;
      if (invMassSum === 0) return { collided: false, j: 0, nx, ny, overlap };

      // Positional correction (prevents sinking)
      const slop = 0.01;
      const percent = 0.85;
      const corrMag = Math.max(overlap - slop, 0) / invMassSum * percent;
      a.x -= corrMag * a.invMass * nx;
      a.y -= corrMag * a.invMass * ny;
      b.x += corrMag * b.invMass * nx;
      b.y += corrMag * b.invMass * ny;

      // Relative velocity along normal (vB - vA)
      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const velAlongNormal = rvx * nx + rvy * ny;
      if (velAlongNormal > 0) {
        return { collided: true, j: 0, nx, ny, overlap, cx: a.x + nx * a.r, cy: a.y + ny * a.r };
      }

      const e = overrideE != null ? overrideE : Math.min(a.e, b.e);
      const j = -(1 + e) * velAlongNormal / invMassSum;
      const ix = j * nx;
      const iy = j * ny;

      a.vx -= ix * a.invMass;
      a.vy -= iy * a.invMass;
      b.vx += ix * b.invMass;
      b.vy += iy * b.invMass;

      return {
        collided: true,
        j,
        nx,
        ny,
        overlap,
        cx: a.x + nx * a.r,
        cy: a.y + ny * a.r
      };
    },

    computeTotals(bodies, gravity = 0, worldH = 400) {
      let px = 0, py = 0, ke = 0, pe = 0;
      for (const b of bodies) {
        px += b.mass * b.vx;
        py += b.mass * b.vy;
        ke += 0.5 * b.mass * (b.vx * b.vx + b.vy * b.vy);
        if (gravity !== 0) {
          const h = Math.max(0, worldH - b.r - b.y);
          pe += b.mass * Math.abs(gravity) * h;
        }
      }
      return { px, py, pMag: Math.hypot(px, py), ke, pe, totalE: ke + pe };
    },

    stepWorld(bodies, dt, { width = 680, height = 380, gravity = 0, restitution = null, wallBounce = true } = {}) {
      const substeps = 2;
      const sdt = dt / substeps;
      const events = [];
      for (let s = 0; s < substeps; s++) {
        for (const b of bodies) {
          if (b.invMass === 0) continue;
          b.vy += gravity * sdt;
          b.x += b.vx * sdt;
          b.y += b.vy * sdt;
        }

        if (wallBounce) {
          for (const b of bodies) {
            const e = restitution != null ? restitution : b.e;
            if (b.x - b.r < 0) { b.x = b.r; if (b.vx < 0) b.vx = -b.vx * e; }
            else if (b.x + b.r > width) { b.x = width - b.r; if (b.vx > 0) b.vx = -b.vx * e; }
            if (b.y - b.r < 0) { b.y = b.r; if (b.vy < 0) b.vy = -b.vy * e; }
            else if (b.y + b.r > height) { b.y = height - b.r; if (b.vy > 0) b.vy = -b.vy * e; }
          }
        }

        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const res = this.resolveCirclePair(bodies[i], bodies[j], restitution);
            if (res.collided && res.j > 1) {
              events.push(res);
            }
          }
        }
      }
      return events;
    },

    getPreset(name, w = 680, h = 380) {
      let id = 1;
      const mk = (x, y, vx, vy, r, mass, e, color) =>
        this.createBody({ id: id++, x, y, vx, vy, r, mass, e, color });

      if (name === 'elastic-headon') {
        return {
          gravity: 0, restitution: 1.0,
          bodies: [
            mk(w * 0.25, h * 0.5, 190, 0, 26, 2.0, 1.0, '#38bdf8'),
            mk(w * 0.72, h * 0.5, -140, 0, 32, 4.0, 1.0, '#fb7185')
          ]
        };
      }
      if (name === 'newton') {
        const cy = h * 0.5;
        const r = 22;
        return {
          gravity: 0, restitution: 1.0,
          bodies: [
            mk(w * 0.20, cy, 240, 0, r, 1, 1, '#38bdf8'),
            mk(w * 0.45, cy, 0, 0, r, 1, 1, '#34d399'),
            mk(w * 0.45 + r * 2.02, cy, 0, 0, r, 1, 1, '#fbbf24'),
            mk(w * 0.45 + r * 4.04, cy, 0, 0, r, 1, 1, '#c084fc'),
            mk(w * 0.45 + r * 6.06, cy, 0, 0, r, 1, 1, '#fb7185')
          ]
        };
      }
      if (name === 'billiard') {
        const bodies = [mk(w * 0.2, h * 0.5, 310, 10, 16, 1.2, 0.96, '#f8fafc')];
        const rx = w * 0.62, ry = h * 0.5, r = 16, gap = 33.5;
        let idx = 0;
        for (let col = 0; col < 4; col++) {
          for (let row = 0; row <= col; row++) {
            const x = rx + col * (gap * 0.87);
            const y = ry + (row - col * 0.5) * gap;
            bodies.push(mk(x, y, 0, 0, r, 1.0, 0.96, BODY_COLORS[idx++ % BODY_COLORS.length]));
          }
        }
        return { gravity: 0, restitution: 0.96, bodies };
      }
      if (name === 'pile') {
        const bodies = [];
        for (let i = 0; i < 12; i++) {
          const r = 15 + (i % 3) * 6;
          bodies.push(mk(
            w * 0.22 + (i % 4) * 95 + (Math.floor(i / 4) % 2) * 28,
            60 + Math.floor(i / 4) * 62,
            ((i * 37) % 100) - 50,
            0, r, (r * r) / 250, 0.68
          ));
        }
        return { gravity: 420, restitution: 0.68, bodies };
      }
      // 'zero-g'
      const bodies = [];
      for (let i = 0; i < 10; i++) {
        const r = 14 + (i % 4) * 5;
        const ang = (i / 10) * Math.PI * 2;
        bodies.push(mk(
          w * 0.5 + Math.cos(ang) * 140,
          h * 0.5 + Math.sin(ang) * 95,
          Math.cos(ang + 2.2) * 130,
          Math.sin(ang + 2.2) * 130,
          r, (r * r) / 250, 1.0
        ));
      }
      return { gravity: 0, restitution: 1.0, bodies };
    }
  };

  /* --------------------------------------------------------------------------
     3. SAT (Separating Axis Theorem) Narrow-Phase Geometry
     -------------------------------------------------------------------------- */
  const SAT = {
    makePolygon(shape, cx, cy, radius = 58, angleDeg = 0) {
      const rad = (angleDeg * Math.PI) / 180;
      const verts = [];
      if (shape === 'box' || shape === 'rect') {
        const hw = radius * 1.15;
        const hh = radius * 0.72;
        const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
        for (const [lx, ly] of local) {
          verts.push({
            x: cx + lx * Math.cos(rad) - ly * Math.sin(rad),
            y: cy + lx * Math.sin(rad) + ly * Math.cos(rad)
          });
        }
        return verts;
      }
      const sides = shape === 'triangle' ? 3 : shape === 'square' ? 4 : shape === 'pentagon' ? 5 : 6;
      const offset = sides === 4 ? Math.PI / 4 : -Math.PI / 2;
      for (let i = 0; i < sides; i++) {
        const a = rad + offset + (i * 2 * Math.PI) / sides;
        verts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
      }
      return verts;
    },

    polygonCentroid(poly) {
      let x = 0, y = 0;
      for (const p of poly) { x += p.x; y += p.y; }
      return { x: x / poly.length, y: y / poly.length };
    },

    getAxes(poly, source = 'A') {
      const axes = [];
      for (let i = 0; i < poly.length; i++) {
        const p1 = poly[i];
        const p2 = poly[(i + 1) % poly.length];
        const ex = p2.x - p1.x;
        const ey = p2.y - p1.y;
        const len = Math.hypot(ex, ey) || 1;
        // Outward normal for clockwise screen-space winding (y down): (ey, -ex)
        axes.push({
          nx: ey / len,
          ny: -ex / len,
          source,
          edgeIndex: i,
          mx: (p1.x + p2.x) * 0.5,
          my: (p1.y + p2.y) * 0.5
        });
      }
      return axes;
    },

    project(poly, axis) {
      let min = Infinity;
      let max = -Infinity;
      for (const v of poly) {
        const d = v.x * axis.nx + v.y * axis.ny;
        if (d < min) min = d;
        if (d > max) max = d;
      }
      return { min, max };
    },

    testPolygons(polyA, polyB) {
      const axesA = this.getAxes(polyA, 'A');
      const axesB = this.getAxes(polyB, 'B');
      const allAxes = axesA.concat(axesB);
      const centerA = this.polygonCentroid(polyA);
      const centerB = this.polygonCentroid(polyB);
      const abx = centerB.x - centerA.x;
      const aby = centerB.y - centerA.y;

      let colliding = true;
      let minOverlap = Infinity;
      let mtvAxis = null;
      let bestSepAxis = null;
      let maxGap = -Infinity;
      const results = [];

      for (const axis of allAxes) {
        const projA = this.project(polyA, axis);
        const projB = this.project(polyB, axis);
        const overlap = Math.min(projA.max, projB.max) - Math.max(projA.min, projB.min);
        const gap = -overlap;
        const isSeparating = gap > 1e-6;

        const entry = {
          nx: axis.nx,
          ny: axis.ny,
          source: axis.source,
          edgeIndex: axis.edgeIndex,
          mx: axis.mx,
          my: axis.my,
          projA,
          projB,
          overlap: Math.max(0, overlap),
          gap: Math.max(0, gap),
          signedOverlap: overlap,
          isSeparating,
          isMTV: false
        };
        results.push(entry);

        if (isSeparating) {
          colliding = false;
          if (gap > maxGap) {
            maxGap = gap;
            bestSepAxis = entry;
          }
        } else if (overlap < minOverlap) {
          minOverlap = overlap;
          mtvAxis = entry;
        }
      }

      let mtv = null;
      if (colliding && mtvAxis) {
        mtvAxis.isMTV = true;
        // Direction pushes A away from B
        let nx = mtvAxis.nx;
        let ny = mtvAxis.ny;
        if (abx * nx + aby * ny > 0) {
          nx = -nx;
          ny = -ny;
        }
        mtv = {
          x: nx * minOverlap,
          y: ny * minOverlap,
          nx,
          ny,
          magnitude: minOverlap,
          source: mtvAxis.source,
          edgeIndex: mtvAxis.edgeIndex
        };
      }

      return {
        colliding,
        separatingAxis: colliding ? null : bestSepAxis,
        mtv,
        minOverlap: colliding ? minOverlap : 0,
        maxGap: colliding ? 0 : maxGap,
        axes: results
      };
    },

    translatePoly(poly, dx, dy) {
      return poly.map((v) => ({ x: v.x + dx, y: v.y + dy }));
    },

    pointInPoly(px, py, poly) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i].x, yi = poly[i].y;
        const xj = poly[j].x, yj = poly[j].y;
        const intersect = ((yi > py) !== (yj > py)) &&
          (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    }
  };

  /* --------------------------------------------------------------------------
     4. Broad-Phase Collision Detection (Brute Force, QuadTree, Spatial Hash)
     -------------------------------------------------------------------------- */
  function pairKey(i, j) {
    return i < j ? `${i}:${j}` : `${j}:${i}`;
  }

  function makeSeededRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class QuadTreeNode {
    constructor(x, y, w, h, capacity = 6, maxDepth = 6, depth = 0) {
      this.x = x; this.y = y; this.w = w; this.h = h;
      this.capacity = capacity;
      this.maxDepth = maxDepth;
      this.depth = depth;
      this.items = [];
      this.children = null;
    }

    subdivide() {
      const hw = this.w * 0.5;
      const hh = this.h * 0.5;
      const d = this.depth + 1;
      this.children = [
        new QuadTreeNode(this.x, this.y, hw, hh, this.capacity, this.maxDepth, d),
        new QuadTreeNode(this.x + hw, this.y, hw, hh, this.capacity, this.maxDepth, d),
        new QuadTreeNode(this.x, this.y + hh, hw, hh, this.capacity, this.maxDepth, d),
        new QuadTreeNode(this.x + hw, this.y + hh, hw, hh, this.capacity, this.maxDepth, d)
      ];
      // Push existing items down if they overlap children
      const old = this.items;
      this.items = [];
      for (const p of old) {
        for (const c of this.children) {
          if (c.intersectsCircle(p)) c.insert(p);
        }
      }
    }

    intersectsCircle(p) {
      const cx = Math.max(this.x, Math.min(p.x, this.x + this.w));
      const cy = Math.max(this.y, Math.min(p.y, this.y + this.h));
      const dx = p.x - cx;
      const dy = p.y - cy;
      return dx * dx + dy * dy <= p.r * p.r;
    }

    intersectsRect(rx, ry, rw, rh) {
      return !(rx > this.x + this.w || rx + rw < this.x || ry > this.y + this.h || ry + rh < this.y);
    }

    insert(p) {
      if (!this.intersectsCircle(p)) return false;
      if (this.children) {
        for (const c of this.children) c.insert(p);
        return true;
      }
      this.items.push(p);
      if (this.items.length > this.capacity && this.depth < this.maxDepth) {
        this.subdivide();
      }
      return true;
    }

    queryRect(rx, ry, rw, rh, found) {
      if (!this.intersectsRect(rx, ry, rw, rh)) return;
      if (this.children) {
        for (const c of this.children) c.queryRect(rx, ry, rw, rh, found);
        return;
      }
      for (const p of this.items) {
        if (p.x + p.r >= rx && p.x - p.r <= rx + rw && p.y + p.r >= ry && p.y - p.r <= ry + rh) {
          found.push(p);
        }
      }
    }

    collectBoxes(out) {
      out.push({ x: this.x, y: this.y, w: this.w, h: this.h, depth: this.depth, count: this.items.length });
      if (this.children) {
        for (const c of this.children) c.collectBoxes(out);
      }
    }
  }

  const BroadPhase = {
    spawnParticles(count = 160, width = 680, height = 380, seed = 42) {
      const rng = makeSeededRng(seed);
      const list = [];
      for (let i = 0; i < count; i++) {
        const r = 4 + rng() * 4.5;
        const speed = 35 + rng() * 75;
        const angle = rng() * Math.PI * 2;
        list.push({
          id: i,
          x: r + 8 + rng() * (width - 2 * r - 16),
          y: r + 8 + rng() * (height - 2 * r - 16),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r,
          colliding: false
        });
      }
      return list;
    },

    stepParticles(particles, dt, width = 680, height = 380) {
      for (const p of particles) {
        p.colliding = false;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x - p.r < 0) { p.x = p.r; p.vx = Math.abs(p.vx); }
        else if (p.x + p.r > width) { p.x = width - p.r; p.vx = -Math.abs(p.vx); }
        if (p.y - p.r < 0) { p.y = p.r; p.vy = Math.abs(p.vy); }
        else if (p.y + p.r > height) { p.y = height - p.r; p.vy = -Math.abs(p.vy); }
      }
    },

    bruteForce(particles) {
      let checks = 0;
      const pairs = [];
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          checks++;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const rSum = a.r + b.r;
          if (dx * dx + dy * dy <= rSum * rSum) {
            pairs.push([a.id, b.id]);
          }
        }
      }
      return { checks, pairs, pairKeys: pairs.map(([a, b]) => pairKey(a, b)).sort() };
    },

    runQuadTree(particles, width = 680, height = 380, capacity = 6, maxDepth = 6) {
      const tree = new QuadTreeNode(0, 0, width, height, capacity, maxDepth, 0);
      for (const p of particles) tree.insert(p);

      const seen = new Set();
      const pairs = [];
      let checks = 0;
      const candidates = [];

      for (const a of particles) {
        candidates.length = 0;
        tree.queryRect(a.x - a.r, a.y - a.r, a.r * 2, a.r * 2, candidates);
        for (const b of candidates) {
          if (b.id <= a.id) continue;
          const key = pairKey(a.id, b.id);
          if (seen.has(key)) continue;
          seen.add(key);
          checks++;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const rSum = a.r + b.r;
          if (dx * dx + dy * dy <= rSum * rSum) {
            pairs.push([a.id, b.id]);
          }
        }
      }

      const boxes = [];
      tree.collectBoxes(boxes);
      const maxDepthUsed = boxes.reduce((m, b) => Math.max(m, b.depth), 0);
      return { checks, pairs, pairKeys: pairs.map(([a, b]) => pairKey(a, b)).sort(), boxes, maxDepthUsed };
    },

    runSpatialHash(particles, cellSize = 36) {
      const grid = new Map();
      const keyOf = (cx, cy) => `${cx},${cy}`;

      for (const p of particles) {
        const minX = Math.floor((p.x - p.r) / cellSize);
        const maxX = Math.floor((p.x + p.r) / cellSize);
        const minY = Math.floor((p.y - p.r) / cellSize);
        const maxY = Math.floor((p.y + p.r) / cellSize);
        for (let cy = minY; cy <= maxY; cy++) {
          for (let cx = minX; cx <= maxX; cx++) {
            const k = keyOf(cx, cy);
            let bucket = grid.get(k);
            if (!bucket) { bucket = []; grid.set(k, bucket); }
            bucket.push(p);
          }
        }
      }

      const seen = new Set();
      const pairs = [];
      let checks = 0;
      const cells = [];

      for (const [k, bucket] of grid.entries()) {
        const [cx, cy] = k.split(',').map(Number);
        cells.push({ cx, cy, count: bucket.length });
        for (let i = 0; i < bucket.length; i++) {
          const a = bucket[i];
          for (let j = i + 1; j < bucket.length; j++) {
            const b = bucket[j];
            const pk = pairKey(a.id, b.id);
            if (seen.has(pk)) continue;
            seen.add(pk);
            checks++;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const rSum = a.r + b.r;
            if (dx * dx + dy * dy <= rSum * rSum) {
              pairs.push([a.id, b.id]);
            }
          }
        }
      }

      return { checks, pairs, pairKeys: pairs.map(([a, b]) => pairKey(a, b)).sort(), cells, cellSize };
    }
  };

  /* --------------------------------------------------------------------------
     5. Verlet Cloth & Jakobsen / PBD Distance Constraints
     -------------------------------------------------------------------------- */
  const VerletCloth = {
    createCloth({ cols = 16, rows = 10, spacing = 26, startX = 135, startY = 42, pinMode = 'corners' } = {}) {
      const particles = [];
      const sticks = [];
      const idx = (r, c) => r * cols + c;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = startX + c * spacing;
          const y = startY + r * spacing;
          let pinned = false;
          if (pinMode === 'corners') {
            pinned = r === 0 && (c === 0 || c === cols - 1 || c === Math.floor(cols / 2));
          } else if (pinMode === 'top') {
            pinned = r === 0 && (c % 2 === 0 || c === cols - 1);
          } else if (pinMode === 'left') {
            pinned = c === 0 && (r === 0 || r === rows - 1 || r === Math.floor(rows / 2));
          } else if (pinMode === 'bridge') {
            pinned = (c === 0 || c === cols - 1) && r <= 1;
          }
          particles.push({ x, y, ox: x, oy: y, pinned, row: r, col: c });
        }
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (c < cols - 1) {
            sticks.push({ a: idx(r, c), b: idx(r, c + 1), len: spacing, active: true, strain: 0 });
          }
          if (r < rows - 1) {
            sticks.push({ a: idx(r, c), b: idx(r + 1, c), len: spacing, active: true, strain: 0 });
          }
        }
      }

      return { cols, rows, spacing, particles, sticks, time: 0 };
    },

    stepCloth(cloth, dt, { gravity = 680, wind = 45, damping = 0.99, iterations = 5, tearFactor = 0, width = 680, height = 380 } = {}) {
      cloth.time += dt;
      const dt2 = dt * dt;

      for (const p of cloth.particles) {
        if (p.pinned) continue;
        const vx = (p.x - p.ox) * damping;
        const vy = (p.y - p.oy) * damping;
        p.ox = p.x;
        p.oy = p.y;
        const gust = wind * (0.65 + 0.55 * Math.sin(cloth.time * 3.1 + p.y * 0.04 + p.x * 0.02));
        p.x += vx + gust * dt2;
        p.y += vy + gravity * dt2;
      }

      let activeSticks = 0;
      let maxStrain = 0;
      for (let it = 0; it < iterations; it++) {
        activeSticks = 0;
        for (const s of cloth.sticks) {
          if (!s.active) continue;
          const a = cloth.particles[s.a];
          const b = cloth.particles[s.b];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 1e-6;
          const ratio = dist / s.len;
          const strain = Math.abs(ratio - 1);
          s.strain = strain;

          if (tearFactor > 0 && ratio > tearFactor && !a.pinned && !b.pinned) {
            s.active = false;
            continue;
          }
          if (strain > maxStrain) maxStrain = strain;
          activeSticks++;

          const diff = (s.len - dist) / dist;
          if (!a.pinned && !b.pinned) {
            const ox = dx * 0.5 * diff;
            const oy = dy * 0.5 * diff;
            a.x -= ox; a.y -= oy;
            b.x += ox; b.y += oy;
          } else if (a.pinned && !b.pinned) {
            b.x += dx * diff; b.y += dy * diff;
          } else if (!a.pinned && b.pinned) {
            a.x -= dx * diff; a.y -= dy * diff;
          }
        }

        // Keep particles inside floor/walls
        for (const p of cloth.particles) {
          if (p.pinned) continue;
          if (p.x < 8) p.x = 8;
          if (p.x > width - 8) p.x = width - 8;
          if (p.y < 8) p.y = 8;
          if (p.y > height - 8) p.y = height - 8;
        }
      }
      return { activeSticks, maxStrain };
    },

    tearNear(cloth, x, y, radius = 14) {
      let torn = 0;
      const r2 = radius * radius;
      for (const s of cloth.sticks) {
        if (!s.active) continue;
        const a = cloth.particles[s.a];
        const b = cloth.particles[s.b];
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        if ((mx - x) * (mx - x) + (my - y) * (my - y) <= r2) {
          s.active = false;
          torn++;
        }
      }
      return torn;
    },

    findNearestParticle(cloth, x, y, maxDist = 24) {
      let best = null;
      let bestD2 = maxDist * maxDist;
      for (const p of cloth.particles) {
        const d2 = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d2 < bestD2) { bestD2 = d2; best = p; }
      }
      return best;
    }
  };

  /* --------------------------------------------------------------------------
     6. ECS (Entity Component System): AoS vs SoA Memory Layout & Bitmasks
     -------------------------------------------------------------------------- */
  const ECS_COMPONENTS = [
    { id: 'pos', label: 'Position', short: 'Pos', bytes: 8, hot: true, bit: 1 << 0, color: '#38bdf8', desc: 'float x, y (8 B)' },
    { id: 'vel', label: 'Velocity', short: 'Vel', bytes: 8, hot: true, bit: 1 << 1, color: '#34d399', desc: 'float vx, vy (8 B)' },
    { id: 'col', label: 'Collider', short: 'Col', bytes: 16, hot: false, bit: 1 << 2, color: '#fbbf24', desc: 'AABB min/max (16 B)' },
    { id: 'ren', label: 'RenderMesh', short: 'Ren', bytes: 16, hot: false, bit: 1 << 3, color: '#c084fc', desc: 'meshId, texPtr, tint (16 B)' },
    { id: 'hp', label: 'Health', short: 'HP', bytes: 8, hot: false, bit: 1 << 4, color: '#fb7185', desc: 'int hp, maxHp (8 B)' },
    { id: 'ai', label: 'AIState', short: 'AI', bytes: 16, hot: false, bit: 1 << 5, color: '#fb923c', desc: 'fsm, target, timer (16 B)' }
  ];

  const ECS_ARCHETYPES = [
    { name: 'Particle', mask: (1 << 0) | (1 << 1), count: 8000, desc: 'Fast VFX spark / raindrop' },
    { name: 'Projectile', mask: (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3), count: 1200, desc: 'Moving bullet with hit-box' },
    { name: 'EnemyUnit', mask: (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 4) | (1 << 5), count: 450, desc: 'Full combat actor' },
    { name: 'StaticProp', mask: (1 << 0) | (1 << 2) | (1 << 3), count: 2400, desc: 'Wall / rock / crate' },
    { name: 'Destructible', mask: (1 << 0) | (1 << 2) | (1 << 3) | (1 << 4), count: 350, desc: 'Barrel / glass pane' },
    { name: 'TriggerZone', mask: (1 << 0) | (1 << 2), count: 120, desc: 'Invisible checkpoint / trap' }
  ];

  const ECSMemory = {
    components: ECS_COMPONENTS,
    archetypes: ECS_ARCHETYPES,

    analyzeLayout({ entityCount = 10000, enabledIds = ['pos', 'vel', 'col', 'ren', 'hp', 'ai'], hotIds = ['pos', 'vel'], cacheLineBytes = 64 } = {}) {
      const enabled = ECS_COMPONENTS.filter((c) => enabledIds.includes(c.id));
      const hotSet = new Set(hotIds);
      const hotComps = enabled.filter((c) => hotSet.has(c.id));
      const aosStride = Math.max(8, enabled.reduce((s, c) => s + c.bytes, 0));
      const hotBytesPerEntity = hotComps.reduce((s, c) => s + c.bytes, 0);

      const aosTotalBytes = entityCount * aosStride;
      const aosCacheLines = Math.ceil(aosTotalBytes / cacheLineBytes);
      const usefulBytes = entityCount * hotBytesPerEntity;

      // In SoA, hot component arrays are packed tightly with zero cold padding
      const soaCacheLines = hotBytesPerEntity > 0 ? Math.ceil(usefulBytes / cacheLineBytes) : 0;
      const soaBytesRead = soaCacheLines * cacheLineBytes;
      const aosBytesRead = aosCacheLines * cacheLineBytes;

      const aosEfficiency = aosBytesRead > 0 ? (usefulBytes / aosBytesRead) * 100 : 0;
      const soaEfficiency = soaBytesRead > 0 ? (usefulBytes / soaBytesRead) * 100 : 0;
      const speedupEst = soaCacheLines > 0 ? aosCacheLines / soaCacheLines : 1;

      return {
        entityCount,
        cacheLineBytes,
        enabled,
        hotComps,
        aosStride,
        hotBytesPerEntity,
        aosTotalBytes,
        aosCacheLines,
        aosBytesRead,
        soaCacheLines,
        soaBytesRead,
        usefulBytes,
        aosEfficiency,
        soaEfficiency,
        wastedBytesAoS: Math.max(0, aosBytesRead - usefulBytes),
        speedupEst
      };
    },

    buildCacheLines({ enabledIds = ['pos', 'vel', 'col', 'ren', 'hp', 'ai'], hotIds = ['pos', 'vel'], cacheLineBytes = 64, lineCount = 4 } = {}) {
      const enabled = ECS_COMPONENTS.filter((c) => enabledIds.includes(c.id));
      const hotSet = new Set(hotIds);

      // Build AoS stream of fields
      const aosLines = [];
      let curLine = [];
      let used = 0;
      let entityIdx = 0;
      const maxEntities = 64;
      while (aosLines.length < lineCount && entityIdx < maxEntities) {
        for (const c of enabled) {
          let rem = c.bytes;
          while (rem > 0 && aosLines.length < lineCount) {
            const take = Math.min(rem, cacheLineBytes - used);
            curLine.push({
              comp: c.id, short: c.short, entity: entityIdx, bytes: take,
              hot: hotSet.has(c.id), color: c.color
            });
            used += take;
            rem -= take;
            if (used >= cacheLineBytes) {
              aosLines.push(curLine);
              curLine = [];
              used = 0;
            }
          }
        }
        entityIdx++;
      }

      // Build SoA stream (packed hot arrays first)
      const hotComps = enabled.filter((c) => hotSet.has(c.id));
      const soaLines = [];
      if (hotComps.length > 0) {
        // Show first 2 lines for first hot component, next 2 for second (if present)
        const linesPerComp = Math.max(1, Math.floor(lineCount / hotComps.length));
        for (const c of hotComps) {
          for (let l = 0; l < linesPerComp && soaLines.length < lineCount; l++) {
            const line = [];
            let u = 0;
            let e = l * Math.floor(cacheLineBytes / c.bytes);
            while (u < cacheLineBytes) {
              const take = Math.min(c.bytes, cacheLineBytes - u);
              line.push({ comp: c.id, short: c.short, entity: e++, bytes: take, hot: true, color: c.color });
              u += take;
            }
            soaLines.push(line);
          }
        }
      }

      return { aosLines, soaLines };
    },

    formatMask(mask, bits = 6) {
      return '0b' + (mask >>> 0).toString(2).padStart(bits, '0');
    },

    queryArchetypes(requiredMask, excludedMask = 0) {
      return ECS_ARCHETYPES.map((a) => {
        const hasAll = (a.mask & requiredMask) === requiredMask;
        const hasNone = (a.mask & excludedMask) === 0;
        return { ...a, matched: hasAll && hasNone };
      });
    }
  };

  /* --------------------------------------------------------------------------
     7. Fixed-Timestep Game Loop & Glenn Fiedler's Accumulator
     -------------------------------------------------------------------------- */
  const FixedTimestep = {
    createLoopState({ fixedDt = 1 / 60, maxFrameDt = 0.25 } = {}) {
      return {
        fixedDt,
        maxFrameDt,
        accumulator: 0,
        totalSteps: 0,
        simTime: 0,
        realTime: 0,
        alpha: 0,
        clampedCount: 0,
        history: []
      };
    },

    advanceLoop(state, rawFrameDt, stepFn) {
      const clampedDt = Math.min(Math.max(rawFrameDt, 0), state.maxFrameDt);
      const wasClamped = rawFrameDt > state.maxFrameDt;
      if (wasClamped) state.clampedCount++;

      state.realTime += clampedDt;
      state.accumulator += clampedDt;
      let stepsThisFrame = 0;

      while (state.accumulator >= state.fixedDt - 1e-12) {
        if (stepFn) stepFn(state.fixedDt, state.totalSteps);
        state.accumulator = Math.max(0, state.accumulator - state.fixedDt);
        state.totalSteps++;
        state.simTime += state.fixedDt;
        stepsThisFrame++;
      }

      state.alpha = state.accumulator / state.fixedDt;
      const entry = {
        rawFrameDt,
        clampedDt,
        wasClamped,
        stepsThisFrame,
        accumulator: state.accumulator,
        alpha: state.alpha,
        totalSteps: state.totalSteps,
        simTime: state.simTime
      };
      state.history.push(entry);
      if (state.history.length > 60) state.history.shift();
      return entry;
    },

    simulateComparison({ frameTimes, fixedDt = 1 / 60, maxFrameDt = 0.25, speed = 260, wallX = 180, wallWidth = 10, startX = 20 } = {}) {
      const loop = this.createLoopState({ fixedDt, maxFrameDt });
      let fixedX = startX;
      let prevFixedX = startX;
      let fixedBlocked = false;

      let varX = startX;
      let varBlocked = false;
      let varTunneled = false;
      let fixedTunneled = false;

      const timeline = [];
      for (let i = 0; i < frameTimes.length; i++) {
        const rawDt = frameTimes[i];

        // Variable dt update (single giant step on lag spike!)
        if (!varBlocked && !varTunneled) {
          const nextX = varX + speed * rawDt;
          if (varX < wallX && nextX > wallX + wallWidth) {
            varTunneled = true;
            varX = nextX;
          } else if (nextX >= wallX && nextX <= wallX + wallWidth) {
            varX = wallX;
            varBlocked = true;
          } else {
            varX = nextX;
          }
        } else if (varTunneled) {
          varX += speed * rawDt;
        }

        // Fixed timestep accumulator
        const entry = this.advanceLoop(loop, rawDt, (sdt) => {
          prevFixedX = fixedX;
          if (!fixedBlocked && !fixedTunneled) {
            const nextX = fixedX + speed * sdt;
            if (fixedX < wallX && nextX > wallX + wallWidth) {
              fixedTunneled = true;
              fixedX = nextX;
            } else if (nextX >= wallX && nextX <= wallX + wallWidth) {
              fixedX = wallX;
              fixedBlocked = true;
            } else {
              fixedX = nextX;
            }
          }
        });

        const renderFixedX = prevFixedX * (1 - entry.alpha) + fixedX * entry.alpha;
        timeline.push({
          frame: i + 1,
          rawDt,
          clampedDt: entry.clampedDt,
          wasClamped: entry.wasClamped,
          stepsThisFrame: entry.stepsThisFrame,
          alpha: entry.alpha,
          varX,
          fixedX: renderFixedX,
          varTunneled,
          fixedTunneled,
          fixedBlocked
        });
      }

      return {
        totalSteps: loop.totalSteps,
        simTime: loop.simTime,
        realTime: loop.realTime,
        leftoverAccumulator: loop.accumulator,
        alpha: loop.alpha,
        varTunneled,
        fixedTunneled,
        fixedBlocked,
        timeline
      };
    }
  };

  /* --------------------------------------------------------------------------
     8. Rollback Netcode & Client-Side Prediction (vs Input Delay)
     -------------------------------------------------------------------------- */
  const RollbackNetcode = {
    createSim({ rttMs = 120, packetLoss = 0, mode = 'rollback', inputDelay = 2 } = {}) {
      return {
        tick: 0,
        rttMs,
        packetLoss,
        mode, // 'rollback' | 'delay'
        inputDelay,
        oneWayTicks: Math.max(0, Math.round((rttMs * 0.5) / (1000 / 60))),
        p1: { x: 140, vx: 0 },
        p2Pred: { x: 520, vx: 0 },
        p2Auth: { x: 520, vx: 0 },
        p2Delayed: { x: 520, vx: 0 },
        localInputs: [],    // indexed by tick
        remoteTrueInputs: [], // true P2 inputs indexed by tick
        remoteRecvInputs: [], // inputs known to P1 indexed by tick (null = missing)
        inFlight: [],       // { deliverTick, fromTick, input }
        stateHistory: [],   // { tick, p1x, p2x }
        rollbackCount: 0,
        totalReSimTicks: 0,
        mispredictions: 0,
        lastRollback: null,
        events: [],         // recent timeline blocks for SVG
        logs: []
      };
    },

    stepPhysics1D(posX, inputDir, speed = 4.2, minX = 28, maxX = 652) {
      const next = posX + inputDir * speed;
      return Math.max(minX, Math.min(maxX, next));
    },

    stepTick(sim, p1Dir, p2TrueDir) {
      const t = sim.tick;
      sim.oneWayTicks = Math.max(0, Math.round((sim.rttMs * 0.5) / (1000 / 60)));
      sim.localInputs[t] = p1Dir;
      sim.remoteTrueInputs[t] = p2TrueDir;

      // Queue P2 packet to P1 (simulate latency & packet loss + resend)
      const lost = Math.random() < sim.packetLoss;
      const delay = sim.oneWayTicks + (lost ? Math.max(3, Math.round(sim.oneWayTicks * 0.9) + 2) : 0);
      sim.inFlight.push({
        deliverTick: t + delay,
        fromTick: t,
        input: p2TrueDir,
        wasLost: lost
      });

      // Deliver packets arriving on tick t
      const arrived = [];
      const remaining = [];
      for (const pkt of sim.inFlight) {
        if (pkt.deliverTick <= t) arrived.push(pkt);
        else remaining.push(pkt);
      }
      sim.inFlight = remaining;

      // Track true authoritative P2 position
      sim.p2Auth.x = this.stepPhysics1D(sim.p2Auth.x, p2TrueDir);

      let eventType = 'ok'; // 'ok' | 'predict' | 'rollback' | 'delay'
      let rewoundTo = null;
      let resimmed = 0;

      if (sim.mode === 'rollback') {
        // Save state before tick t
        sim.stateHistory[t] = { p1x: sim.p1.x, p2x: sim.p2Pred.x };

        // P1 responds immediately (0 frames local delay!)
        sim.p1.x = this.stepPhysics1D(sim.p1.x, p1Dir);

        // Check if newly arrived P2 packets contradict previous predictions
        let earliestMismatch = null;
        for (const pkt of arrived) {
          const prevKnown = sim.remoteRecvInputs[pkt.fromTick];
          sim.remoteRecvInputs[pkt.fromTick] = pkt.input;
          if (pkt.fromTick < t && prevKnown !== undefined && prevKnown !== pkt.input) {
            if (earliestMismatch === null || pkt.fromTick < earliestMismatch) {
              earliestMismatch = pkt.fromTick;
            }
          }
        }

        if (earliestMismatch !== null && sim.stateHistory[earliestMismatch]) {
          // ROLLBACK! Rewind to earliestMismatch and deterministically re-simulate to t
          rewoundTo = earliestMismatch;
          let rx = sim.stateHistory[earliestMismatch].p2x;
          for (let k = earliestMismatch; k < t; k++) {
            sim.stateHistory[k].p2x = rx;
            const inp = sim.remoteRecvInputs[k] !== undefined ? sim.remoteRecvInputs[k] : (k > 0 ? (sim.remoteRecvInputs[k - 1] || 0) : 0);
            rx = this.stepPhysics1D(rx, inp);
            resimmed++;
          }
          const delta = Math.abs(rx - sim.p2Pred.x);
          sim.p2Pred.x = rx;
          sim.rollbackCount++;
          sim.mispredictions++;
          sim.totalReSimTicks += resimmed;
          sim.lastRollback = { tick: t, rewoundTo, resimmed, delta };
          eventType = 'rollback';
          sim.logs.unshift(`T${t}: Rollback → T${rewoundTo} (re-sim ${resimmed}t, Δ=${delta.toFixed(1)}px)`);
          if (sim.logs.length > 24) sim.logs.pop();
        }

        // Advance tick t for P2 using known input or repeat-last prediction
        if (sim.remoteRecvInputs[t] === undefined) {
          let pred = 0;
          for (let k = t - 1; k >= 0; k--) {
            if (sim.remoteRecvInputs[k] !== undefined) { pred = sim.remoteRecvInputs[k]; break; }
          }
          sim.remoteRecvInputs[t] = pred;
          if (eventType === 'ok') eventType = 'predict';
        }
        sim.p2Pred.x = this.stepPhysics1D(sim.p2Pred.x, sim.remoteRecvInputs[t]);
      } else {
        // Input Delay mode: both local and remote wait for buffered input
        for (const pkt of arrived) {
          sim.remoteRecvInputs[pkt.fromTick] = pkt.input;
        }
        const execTick = Math.max(0, t - Math.max(sim.inputDelay, sim.oneWayTicks));
        const localExec = sim.localInputs[execTick] || 0;
        const remoteExec = sim.remoteRecvInputs[execTick] !== undefined ? sim.remoteRecvInputs[execTick] : 0;
        sim.p1.x = this.stepPhysics1D(sim.p1.x, localExec);
        sim.p2Delayed.x = this.stepPhysics1D(sim.p2Delayed.x, remoteExec);
        sim.p2Pred.x = sim.p2Delayed.x;
        eventType = 'delay';
      }

      sim.events.push({
        tick: t,
        type: eventType,
        p1Dir,
        p2TrueDir,
        p2PredDir: sim.remoteRecvInputs[t] || 0,
        rewoundTo,
        resimmed,
        hasLostPacket: arrived.some((p) => p.wasLost)
      });
      if (sim.events.length > 36) sim.events.shift();
      sim.tick++;
      return { tick: t, eventType, rewoundTo, resimmed };
    }
  };

  global.PhysicsEngines = {
    IntegratorLab,
    RigidBody2D,
    SAT,
    BroadPhase,
    VerletCloth,
    ECSMemory,
    FixedTimestep,
    RollbackNetcode
  };
})(window);
