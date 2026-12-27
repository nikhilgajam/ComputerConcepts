/* ============================================================================
   Game Engines & 2D Physics Studio — Searchable Quick Reference
   Exports: window.PHYSICS_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.PHYSICS_REFERENCE = [
    {
      cat: 'Integration',
      title: 'Explicit (Forward) Euler — O(h) Unstable',
      code: 'x(t + dt) = x(t) + v(t) * dt\nv(t + dt) = v(t) + a(x, v) * dt',
      notes: 'Uses old velocity to advance position. Injects artificial energy into oscillatory/orbital systems and explodes as dt grows.'
    },
    {
      cat: 'Integration',
      title: 'Symplectic (Semi-Implicit) Euler — O(h) Energy-Bounded',
      code: 'v(t + dt) = v(t) + a(x) * dt\nx(t + dt) = x(t) + v(t + dt) * dt',
      notes: 'Single-line swap from Explicit Euler! Preserves phase-space area (symplectic), keeping energy bounded indefinitely. Default for most game rigid bodies.'
    },
    {
      cat: 'Integration',
      title: 'Velocity Verlet & Standard Verlet — O(h²)',
      code: '// Standard (position-based)\nx_next = 2*x - x_prev + a * dt*dt\n\n// Velocity Verlet\nx_next = x + v*dt + 0.5*a(x)*dt*dt\nv_next = v + 0.5*(a(x) + a(x_next))*dt',
      notes: 'Time-reversible and symplectic. Position Verlet shines for cloth, ropes, and ragdolls because constraint fixes automatically adjust velocity.'
    },
    {
      cat: 'Integration',
      title: 'Classical Runge-Kutta (RK4) — O(h⁴)',
      code: 'k1 = f(y);              k2 = f(y + 0.5*dt*k1)\nk3 = f(y + 0.5*dt*k2);  k4 = f(y + dt*k3)\ny_next = y + (dt/6)*(k1 + 2*k2 + 2*k3 + k4)',
      notes: 'Evaluates 4 slopes per step. Local error O(dt⁵), global error O(dt⁴). Best for smooth ODEs, trajectories, and reference curves (4× cost per step).'
    },
    {
      cat: 'Rigid Bodies',
      title: 'Normal Impulse Resolution',
      code: 'v_rel = vB - vA\nj = -(1 + e) * dot(v_rel, n) / (1/mA + 1/mB)\nvA -= (j / mA) * n\nvB += (j / mB) * n',
      notes: 'e = 1 is perfectly elastic (conserves kinetic energy); e = 0 is perfectly inelastic (sticks along normal). Always check dot(v_rel, n) < 0 first.'
    },
    {
      cat: 'Rigid Bodies',
      title: 'Positional Correction (Prevent Sinking)',
      code: 'corr = max(overlap - slop, 0) / (invMA + invMB) * percent\nposA -= corr * invMA * n\nposB += corr * invMB * n',
      notes: 'Typical slop = 0.01, percent = 0.2 to 0.85. Stops resting bodies from slowly drifting into each other due to floating-point error.'
    },
    {
      cat: 'Collision Geometry',
      title: 'Separating Axis Theorem (SAT)',
      code: 'for each edge normal n of polygon A and polygon B:\n  [minA, maxA] = project(A, n)\n  [minB, maxB] = project(B, n)\n  if (maxA < minB || maxB < minA) return NO_COLLISION\nMTV = normal with smallest overlap * minOverlap',
      notes: 'Two convex polygons intersect iff NO separating axis exists among their edge normals. Works for any convex shape; concave shapes must be decomposed.'
    },
    {
      cat: 'Broad-Phase',
      title: 'Brute Force vs Spatial Hash vs QuadTree',
      code: 'Brute Force  : N*(N-1)/2 checks → O(N²)\nSpatial Hash : cell = floor(pos / cellSize) → ~O(N) uniform sizes\nQuadTree     : 4-way recursive split → O(N log N) varied sizes',
      notes: 'For N = 400 particles, brute force checks 79,800 pairs every frame; Spatial Hash with cellSize ≈ 2× max diameter checks only a few hundred.'
    },
    {
      cat: 'Constraints',
      title: 'Jakobsen / PBD Distance Constraint',
      code: 'delta = p2 - p1;  dist = length(delta)\ndiff  = (dist - restLen) / dist\np1   += delta * 0.5 * diff\np2   -= delta * 0.5 * diff',
      notes: 'Repeat 1–10 solver iterations per frame. More iterations make cloth/ropes stiffer and reduce sag. Pinned vertices have invMass = 0.'
    },
    {
      cat: 'Architecture',
      title: 'ECS: AoS vs SoA & 64-Byte Cache Lines',
      code: 'AoS (OOP) : [{pos, vel, mesh, ai, hp}, {pos, vel, ...}]\nSoA (ECS) : { pos: [..], vel: [..], mesh: [..], hp: [..] }',
      notes: 'Modern CPUs fetch 64-byte cache lines from RAM. Iterating Position+Velocity in AoS wastes bandwidth on cold AI/Render/HP bytes; SoA packs 100% hot data.'
    },
    {
      cat: 'Architecture',
      title: 'Archetype Bitmask Query',
      code: 'const POS = 1 << 0, VEL = 1 << 1, REN = 1 << 3;\nconst queryMask = POS | VEL;\nconst matches = (arch.mask & queryMask) === queryMask;',
      notes: 'Single bitwise AND checks whether an archetype contains every required component in O(1) time. Add excludeMask with (arch.mask & exclude) === 0.'
    },
    {
      cat: 'Game Loop',
      title: 'Glenn Fiedler Fixed-Timestep Accumulator',
      code: 'frameDt = min(rawFrameDt, 0.25) // spiral-of-death clamp\naccumulator += frameDt\nwhile (accumulator >= fixedDt) {\n  prevState = currState\n  stepPhysics(fixedDt)\n  accumulator -= fixedDt\n}\nalpha = accumulator / fixedDt\nrenderState = lerp(prevState, currState, alpha)',
      notes: 'Guarantees deterministic physics across 60Hz, 144Hz, and lag-spiking devices. Linearly interpolates prev → curr by alpha for silky-smooth rendering.'
    },
    {
      cat: 'Netcode',
      title: 'Rollback Netcode Cycle',
      code: '1. Apply local input immediately (0-frame lag)\n2. Predict missing remote input (repeat last)\n3. Save snapshot of state[tick]\n4. On late remote packet mismatch:\n     rewind to mismatchTick → re-simulate to currentTick',
      notes: 'Requires deterministic simulation (fixed dt, consistent math, seeded RNG). Ideal for fighting games and fast-paced arena multiplayer.'
    },
    {
      cat: 'Netcode',
      title: 'Input Delay vs Rollback Tradeoff',
      code: 'Input Delay: Wait RTT/2 before applying local input (sluggish, no snaps)\nRollback   : Instant local feel + occasional tiny visual correction',
      notes: 'Many AAA games combine a small 1–2 frame input delay with rollback to hide most 1-frame mispredictions while keeping controls snappy.'
    }
  ];
})(window);
