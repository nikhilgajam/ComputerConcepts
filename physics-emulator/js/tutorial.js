/* ============================================================================
   Game Engines & 2D Physics Studio — 18-Lesson Curriculum (Beginner → Expert)
   NO leading numbers in title | NO quizzes | Exports: window.PHYSICS_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.PHYSICS_TUTORIAL = [
    {
      id: 'what-is-physics-engine',
      level: 'Beginner',
      est: '5 min',
      lab: 'gameloop',
      title: 'What Is a Game Engine & Physics Pipeline',
      html: `
        <p>A real-time game runs an endless simulation loop dozens or hundreds of times per second: read input, step physics, resolve collisions, update gameplay logic, and draw the next frame.</p>
        <h4>Core Stages of a 2D Physics Tick</h4>
        <ol>
          <li><strong>Force Accumulation:</strong> Apply gravity, springs, wind, and player impulses.</li>
          <li><strong>Broad-Phase Collision:</strong> Quickly eliminate pairs that are far apart using QuadTrees or Spatial Hashing.</li>
          <li><strong>Narrow-Phase Collision:</strong> Test candidate shapes precisely (e.g., SAT) to get contact normals and penetration depth (MTV).</li>
          <li><strong>Constraint &amp; Impulse Solver:</strong> Push overlapping bodies apart and transfer momentum cleanly.</li>
          <li><strong>Numerical Integration:</strong> Advance positions and velocities over timestep <code>dt</code>.</li>
        </ol>
        <div class="callout ok"><strong>Goal:</strong> Physics engines prioritize <em>stability, determinism, and speed</em> at 60+ Hz over infinite scientific precision.</div>
      `
    },
    {
      id: 'vectors-units-dt',
      level: 'Beginner',
      est: '6 min',
      lab: 'collisions',
      title: 'Vectors, Units & Delta Time Fundamentals',
      html: `
        <p>Every position, velocity, acceleration, force, and surface normal in a 2D engine is a 2D vector <code>(x, y)</code>. Mastering just three operations powers almost all physics code:</p>
        <ul>
          <li><strong>Length &amp; Normalization:</strong> <code>|v| = √(x² + y²)</code>, unit direction <code>n = v / |v|</code>.</li>
          <li><strong>Dot Product:</strong> <code>a·b = aₓbₓ + aᵧbᵧ</code> measures alignment and projects vectors onto an axis (crucial for impulses and SAT!).</li>
          <li><strong>2D Cross Product (scalar):</strong> <code>a×b = aₓbᵧ - aᵧbₓ</code> gives perpendicular area, winding order, and 2D torque.</li>
        </ul>
        <p>Multiplying rates by <strong>delta time <code>dt</code></strong> (seconds elapsed) keeps motion independent of frame rate: moving at <code>200 px/s</code> travels <code>200 × (1/60) ≈ 3.33 px</code> per tick on a 60 Hz engine.</p>
      `
    },
    {
      id: 'explicit-euler-instability',
      level: 'Beginner',
      est: '7 min',
      lab: 'integrators',
      title: 'Why Explicit Euler Explodes',
      html: `
        <p><strong>Explicit (Forward) Euler</strong> is the first integrator every beginner writes:</p>
        <pre>x += v * dt;
v += a * dt;</pre>
        <p>It assumes velocity stays constant across the entire timestep — equivalent to shooting straight off the tangent of a circle. On a harmonic oscillator (<code>a = -k·x/m</code>), each step overshoots outward and <strong>injects fake energy</strong> every single frame!</p>
        <div class="callout warn"><strong>Watch it live:</strong> Open the Integration Stability lab, raise <code>dt</code> to <code>0.16 s</code>, and watch the rose Explicit Euler curve spiral straight off the Energy Drift chart while total energy explodes exponentially.</div>
      `
    },
    {
      id: 'symplectic-euler-energy',
      level: 'Beginner',
      est: '6 min',
      lab: 'integrators',
      title: 'Symplectic Euler & Phase-Space Preservation',
      html: `
        <p>Swapping two lines transforms unstable Explicit Euler into rock-solid <strong>Symplectic (Semi-Implicit) Euler</strong>:</p>
        <pre>v += a * dt;   // update velocity FIRST
x += v * dt;   // move using the NEW velocity</pre>
        <p>Because it preserves area in position–velocity phase space, Symplectic Euler does <strong>not</strong> accumulate runaway energy drift. Its energy oscillates gently around the true constant value forever — even over millions of frames.</p>
        <p>This exact one-line trick powers Box2D, Bullet, PhysX, and most production game engines.</p>
      `
    },
    {
      id: 'verlet-and-rk4',
      level: 'Intermediate',
      est: '8 min',
      lab: 'integrators',
      title: 'Velocity Verlet & Classical RK4 Accuracy',
      html: `
        <p>When you need higher accuracy than Symplectic Euler, two classic integrators dominate:</p>
        <ul>
          <li><strong>Velocity Verlet (O(dt²)):</strong> Time-reversible and symplectic. Computes average acceleration <code>½(a(x₀) + a(x₁))</code> across the step, giving tiny bounded energy error with only one extra force evaluation.</li>
          <li><strong>Classical RK4 (O(dt⁴)):</strong> Samples four weighted slopes (<code>k₁, k₂, k₃, k₄</code>) per step. Over a fixed interval its error scales with <code>dt⁴</code> — halving <code>dt</code> cuts error by <strong>16×</strong>!</li>
        </ul>
        <p>In the Integration Stability lab, inspect the error column: RK4 routinely stays below <code>1e-5</code> where Euler diverges to infinity.</p>
      `
    },
    {
      id: 'momentum-and-restitution',
      level: 'Beginner',
      est: '7 min',
      lab: 'collisions',
      title: 'Momentum, Kinetic Energy & Restitution',
      html: `
        <p>Linear momentum <code>P = m·v</code> is <strong>always conserved</strong> in isolated collisions between bodies, whether the collision is bouncy or sticky. Kinetic energy <code>KE = ½m|v|²</code> is only conserved when restitution <code>e = 1</code> (perfectly elastic).</p>
        <ul>
          <li><code>e = 1.0</code> — Elastic (billiard balls, Newton's cradle). Total KE stays constant.</li>
          <li><code>0 &lt; e &lt; 1</code> — Inelastic (rubber ball, basketball). Energy converts to heat/sound.</li>
          <li><code>e = 0.0</code> — Perfectly inelastic (clay lump). Bodies stop separating along the normal.</li>
        </ul>
        <p>Try the <strong>Elastic Head-On</strong> preset in the 2D Rigid-Body lab and verify that both <code>|P|</code> and <code>KE</code> stay locked before and after impact.</p>
      `
    },
    {
      id: 'impulse-derivation',
      level: 'Intermediate',
      est: '8 min',
      lab: 'collisions',
      title: 'Deriving the Rigid-Body Collision Impulse',
      html: `
        <p>Instead of stiff penalty springs that bounce explosively, engines resolve collisions instantaneously with an <strong>impulse scalar <code>j</code></strong> applied along the contact normal <code>n</code>:</p>
        <pre>v_rel = vB - vA
if dot(v_rel, n) &gt; 0: return  // already separating!

j = -(1 + e) * dot(v_rel, n) / (1/mA + 1/mB)
vA -= (j / mA) * n
vB += (j / mB) * n</pre>
        <p>Using <code>invMass = 0</code> naturally represents immovable static walls or floors without branching special cases! Pair the impulse with <strong>Baumgarte positional correction</strong> (slop + percent) so overlapping stacks never sink into each other.</p>
      `
    },
    {
      id: 'sat-separating-axes',
      level: 'Intermediate',
      est: '8 min',
      lab: 'sat',
      title: 'Separating Axis Theorem (SAT) Intuition',
      html: `
        <p>Imagine shining a flashlight past two convex polygons onto a wall behind them. If there is <em>any</em> angle where the two shadows leave a blank gap between them, the shapes cannot possibly be touching!</p>
        <p>For convex polygons in 2D, you do not have to test all 360° — it is mathematically proven that if a separating line exists, at least one <strong>edge normal</strong> of Polygon A or Polygon B will reveal that gap.</p>
        <div class="callout"><strong>Complexity:</strong> Testing a triangle (3 edges) vs a pentagon (5 edges) needs at most <code>3 + 5 = 8</code> axis projections!</div>
      `
    },
    {
      id: 'mtv-and-resolution',
      level: 'Intermediate',
      est: '7 min',
      lab: 'sat',
      title: 'Projections, Overlap & Minimum Translation Vector',
      html: `
        <p>When every candidate axis overlaps, SAT finds the exact <strong>Minimum Translation Vector (MTV)</strong> — the shortest push needed to separate the two polygons cleanly:</p>
        <pre>overlap = min(maxA, maxB) - max(minA, minB)
// Track the axis with the smallest positive overlap
MTV = axisWithMinOverlap * minOverlap</pre>
        <p>Be careful with sign: always flip the MTV normal if needed so it points <em>away</em> from Polygon B when translating Polygon A. Click <strong>Resolve MTV</strong> in the SAT Lab to watch overlapping polygons pop apart along the exact shortest vector.</p>
      `
    },
    {
      id: 'broad-phase-scaling',
      level: 'Beginner',
      est: '6 min',
      lab: 'broadphase',
      title: 'The O(n²) Broad-Phase Wall',
      html: `
        <p>Checking every object against every other object requires <code>n(n - 1) / 2</code> pair tests per frame:</p>
        <ul>
          <li><code>n = 20</code> → <code>190</code> checks (trivial)</li>
          <li><code>n = 200</code> → <code>19,900</code> checks (already heavy for polygons)</li>
          <li><code>n = 400</code> → <code>79,800</code> checks per frame!</li>
          <li><code>n = 2,000</code> → <code>1,999,000</code> checks (stalls real-time FPS)</li>
        </ul>
        <p><strong>Broad-phase partitioning</strong> solves this by cheaply grouping nearby objects so narrow-phase SAT only runs on plausible neighbor pairs — often cutting checks by 95–99%!</p>
      `
    },
    {
      id: 'quadtrees-adaptive',
      level: 'Intermediate',
      est: '8 min',
      lab: 'broadphase',
      title: 'QuadTrees & Adaptive Spatial Subdivision',
      html: `
        <p>A <strong>QuadTree</strong> starts as one bounding rectangle covering the world. Whenever a node holds more than <code>capacity</code> items (and hasn't reached <code>maxDepth</code>), it splits into four equal quadrants (NW, NE, SW, SE).</p>
        <h4>Strengths &amp; Tradeoffs</h4>
        <ul>
          <li><strong>Strength:</strong> Adapts beautifully to clustered scenes and widely varying object sizes.</li>
          <li><strong>Weakness:</strong> Objects straddling split lines must be referenced by multiple children, and rebuilding every frame for fast-moving particles incurs tree-allocation overhead.</li>
        </ul>
        <p>Switch to <strong>QuadTree</strong> in the Broad-Phase lab and watch boxes subdivide densely only where particles cluster.</p>
      `
    },
    {
      id: 'spatial-hashing',
      level: 'Intermediate',
      est: '8 min',
      lab: 'broadphase',
      title: 'Spatial Hash Grids for Uniform Particles',
      html: `
        <p>A <strong>Spatial Hash Grid</strong> divides space into fixed-size square cells of width <code>cellSize</code>. Each particle inserts itself into the cells overlapped by its bounding box using integer division:</p>
        <pre>cellX = floor(x / cellSize)
cellY = floor(y / cellSize)</pre>
        <p>It requires no tree recursion, works over unbounded infinite worlds, and achieves near-<code>O(n)</code> performance when particle radii are roughly uniform. Choose <code>cellSize ≈ 2–4×</code> typical particle diameter for the sweet spot between too many empty cell lookups and overcrowded buckets.</p>
      `
    },
    {
      id: 'verlet-cloth-pbd',
      level: 'Intermediate',
      est: '8 min',
      lab: 'cloth',
      title: 'Position-Based Dynamics & Jakobsen Cloth',
      html: `
        <p>Thomas Jakobsen's <strong>Verlet cloth</strong> algorithm skips explicit velocity altogether! Velocity is encoded implicitly by the previous position <code>x_prev</code>:</p>
        <pre>next = x + (x - x_prev) * damping + a * dt * dt</pre>
        <p>Every frame, each distance stick simply pulls its two endpoints halfway back toward <code>restLength</code>. Running only <strong>1 iteration</strong> makes cloth look rubbery and saggy; running <strong>6–10 iterations</strong> propagates tension across the whole mesh for crisp, stiff fabric.</p>
        <p>Drag, pin, increase wind, or switch to <strong>Snip/Tear</strong> mode in the Verlet Cloth Lab to feel constraint relaxation firsthand.</p>
      `
    },
    {
      id: 'aos-vs-soa-cache',
      level: 'Advanced',
      est: '9 min',
      lab: 'ecs',
      title: 'Data-Oriented Design: AoS vs SoA Memory',
      html: `
        <p>Modern CPUs do not read single floats from RAM — they fetch entire <strong>64-byte cache lines</strong>. In traditional OOP (<strong>Array-of-Structs, AoS</strong>), each entity object bundles hot math fields alongside cold data like <code>Health</code>, <code>RenderMesh</code>, and <code>AIState</code>.</p>
        <p>When your movement system loops over 10,000 entities updating only <code>Position</code> and <code>Velocity</code>, AoS drags ~75–85% <em>unused garbage bytes</em> into the L1 cache! Flipping to <strong>Structure-of-Arrays (SoA)</strong> packs all positions together and all velocities together so every single byte in the cache line is useful work.</p>
      `
    },
    {
      id: 'ecs-archetypes-bitmasks',
      level: 'Advanced',
      est: '8 min',
      lab: 'ecs',
      title: 'ECS Archetypes & Bitmask Queries',
      html: `
        <p>Production <strong>Entity Component Systems (ECS)</strong> like Unity DOTS, Bevy, Flecs, and EnTT group entities that share the exact same component set into contiguous tables called <strong>archetypes</strong>.</p>
        <pre>const POS = 1 &lt;&lt; 0, VEL = 1 &lt;&lt; 1, HP = 1 &lt;&lt; 4;
const match = (arch.mask &amp; required) === required
           &amp;&amp; (arch.mask &amp; excluded) === 0;</pre>
        <p>Testing whether a system should process an entire archetype of 8,000 particles takes literally <strong>one bitwise AND instruction</strong>. Toggle component bits in the ECS Lab to inspect live archetype filtering.</p>
      `
    },
    {
      id: 'fixed-timestep-accumulator',
      level: 'Intermediate',
      est: '9 min',
      lab: 'gameloop',
      title: 'Fixed-Timestep Loop & The Accumulator Pattern',
      html: `
        <p>Passing variable <code>requestAnimationFrame</code> deltas directly into physics causes wildly inconsistent jumps, broken determinism, and <strong>tunneling</strong> straight through walls whenever a lag spike hits.</p>
        <p>Glenn Fiedler's <strong>Fix Your Timestep</strong> pattern decouples rendering from simulation using an accumulator:</p>
        <pre>accumulator += min(frameDt, 0.25); // clamp!
while (accumulator &gt;= fixedDt) {
  prev = curr;
  physicsStep(fixedDt);
  accumulator -= fixedDt;
}
alpha = accumulator / fixedDt;
render(lerp(prev, curr, alpha));</pre>
        <p>Use the <strong>Inject +150ms Spike</strong> button in the Game Loop lab to watch Variable <code>dt</code> tunnel right through the wall while Fixed-Timestep stops dead at the surface.</p>
      `
    },
    {
      id: 'spiral-of-death-interpolation',
      level: 'Advanced',
      est: '7 min',
      lab: 'gameloop',
      title: 'Spiral of Death & Render Interpolation',
      html: `
        <p>What happens if physics takes <code>20 ms</code> to run a <code>16.67 ms</code> step? Next frame the accumulator grows bigger, forcing even <em>more</em> physics steps, making the frame slower still — a catastrophic freeze called the <strong>spiral of death</strong>.</p>
        <ul>
          <li><strong>Clamping <code>maxFrameDt = 0.25</code>:</strong> Caps the worst-case backlog so the engine gracefully slows time instead of hanging forever.</li>
          <li><strong>Interpolation factor <code>α = accumulator / fixedDt</code>:</strong> Always sits in <code>[0, 1)</code>. Blending <code>lerp(prev, curr, α)</code> eliminates micro-stutter on 75 Hz, 120 Hz, and 144 Hz monitors!</li>
        </ul>
      `
    },
    {
      id: 'rollback-netcode-prediction',
      level: 'Expert',
      est: '10 min',
      lab: 'netcode',
      title: 'Rollback Netcode & Client-Side Prediction',
      html: `
        <p>Over the internet, packets routinely take <code>40–150 ms</code> round-trip (<code>RTT</code>). Waiting for remote input before acting (<strong>Input Delay</strong>) makes local controls feel underwater and heavy.</p>
        <h4>How Rollback Netcode Solves Latency</h4>
        <ol>
          <li>Apply your <strong>local input immediately</strong> (zero local delay!).</li>
          <li>Predict missing remote inputs (usually repeating their last known button state).</li>
          <li>Save compact game state snapshots each tick in a ring buffer.</li>
          <li>When the real remote packet arrives and contradicts your prediction, <strong>rewind</strong> to that frame, inject the true input, and <strong>re-simulate</strong> forward to the present tick — all inside a single frame!</li>
        </ol>
        <div class="callout ok"><strong>Prerequisite:</strong> Rollback demands 100% deterministic simulation — bringing together fixed-timestep loops, deterministic math, and snapshot-friendly ECS state!</div>
      `
    }
  ];
})(window);
