# Game Engines & 2D Physics Studio

Zero-dependency, 100% offline (`file://` & GitHub Pages ready) interactive studio covering game-engine architecture and mathematically exact 2D physics simulation — from beginner intuition to production-grade algorithms.

## 8 Interactive Labs

1. **Integration Stability (Euler vs Symplectic Euler vs Verlet vs RK4)**
   Live Harmonic Oscillator (`a = -k·x / m`) and nonlinear pendulum with real-time SVG Energy Drift plot (`E = ½mv² + ½kx²`). Watch Explicit Euler explode, Symplectic Euler stay energy-bounded, Verlet excel for constraints, and RK4 stay razor-accurate.
2. **2D Rigid-Body Collisions & Impulse Response**
   Click & drag to launch circles with configurable mass, restitution `e`, and gravity. Resolves impacts using exact normal impulse `j = -(1+e)(v_rel·n) / (1/m₁ + 1/m₂)` and positional correction, with live Momentum `|P|` and Kinetic Energy `KE` telemetry.
3. **SAT (Separating Axis Theorem) Narrow-Phase Lab**
   Drag and rotate two convex polygons (Triangle, Square, Pentagon, Rectangle) inside an interactive SVG. Projects vertices onto every face normal live and highlights the exact Separating Axis (`gap > 0`) or Minimum Translation Vector (`MTV`) with one-click resolution.
4. **Broad-Phase: QuadTree vs Spatial Hash vs Brute Force**
   Simulate 50–400 moving particles with live subdivision boxes and hash buckets. Compares exact pair-check counts on the same frame with parity verification against brute force.
5. **Verlet Cloth & Distance Constraints (PBD / Jakobsen)**
   Interactive mesh with pinned presets (Corners, Curtain, Flag, Bridge), particle dragging, snip/tear mode, gravity/wind controls, strain coloring, and `1–10` iterative solver passes.
6. **ECS (Entity Component System): AoS vs SoA Memory Layout**
   Visualizes 64-byte CPU cache lines comparing OOP Array-of-Structs (`AoS`) against data-oriented Structure-of-Arrays (`SoA`), plus live component archetype bitmask query filtering.
7. **Fixed-Timestep Game Loop & Accumulator**
   Side-by-side wall-tunneling comparison and frame timeline SVG contrasting Variable `dt` against Glenn Fiedler's Fixed-Timestep Accumulator (`dt = 1/60s` + render interpolation `α` + `maxFrameDt` spiral-of-death clamp) with injectable `+150ms` / `+300ms` lag spikes.
8. **Rollback Netcode & Client-Side Prediction**
   Interactive 2-player arena and tick timeline comparing Rollback Netcode vs Input Delay under configurable RTT latency (`0–250 ms`) and packet loss (`0–40%`), with live rewind & re-simulation log.

## Included Learning Tools

- **18-Lesson Academy** (`Tutorial (18)`) — Beginner to Expert curriculum with `localStorage` completion checkboxes and direct **Open Live Lab** buttons.
- **Searchable Quick Reference** (`? Ref`) — Formulas, invariants, complexity tradeoffs, and pseudocode.
- **Quick Jump Command Palette** (`Ctrl+K`) — Instant access to any lab, lesson, or reference card.
- **Keyboard Shortcuts**: `1`–`8` switch labs, `Ctrl+K` Quick Jump, `?` Reference, `Esc` closes modals.

## Files

```text
physics-emulator/
├── favicon.svg        # Custom vector favicon
├── index.html         # Shell, 8 labs & modals (reuses ../dbms-emulator/css/styles.css)
├── js/
│   ├── engines.js     # Pure math kernels (window.PhysicsEngines)
│   ├── reference.js   # Cheat-sheet data (window.PHYSICS_REFERENCE)
│   ├── tutorial.js    # 18-lesson curriculum (window.PHYSICS_TUTORIAL)
│   └── app.js         # UI controllers, canvas/SVG renderers & animation loop
└── README.md
```

## Verification

Open `index.html` directly in any modern browser (no build step, server, or external network access required).
