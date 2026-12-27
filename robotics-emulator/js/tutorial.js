/* ============================================================================
   Robotics, Path Planning & Estimation Studio — 18-Lesson Curriculum
   NO leading numbers in titles, NO quizzes, localStorage progress supported.
   Exports: window.ROBOTICS_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.ROBOTICS_TUTORIAL = [
    {
      id: 1,
      level: 'Beginner',
      est: '5 min',
      labView: 'grid',
      labLabel: 'Open Grid Path Planning Lab',
      title: 'Configuration Space & Grid Discretization',
      body: `
        <p>Before a robot plans a path, continuous geometry is converted into <strong>Configuration Space (C-space)</strong> where the robot is shrunk to a point and obstacles are inflated by the robot radius.</p>
        <p>A 2D occupancy grid splits the world into uniform cells marked <em>free</em> or <em>blocked</em>. Click and drag on the 24×14 grid to sculpt walls and watch how every search algorithm adapts immediately.</p>`
    },
    {
      id: 2,
      level: 'Beginner',
      est: '6 min',
      labView: 'grid',
      labLabel: 'Compare Dijkstra vs Greedy BFS',
      title: 'Dijkstra Algorithm vs Greedy Best-First Search',
      body: `
        <p>Two classic extremes frame graph search:</p>
        <pre>Dijkstra   : f(n) = g(n)   (cost so far — guaranteed optimal)
Greedy BFS : f(n) = h(n)   (heuristic guess — fast but blind to cost)</pre>
        <p>Try the <strong>U-Trap</strong> preset with <strong>Greedy BFS</strong>: it rushes straight into the dead-end pocket before escaping and can return a suboptimal path, whereas <strong>Dijkstra</strong> expands symmetrically like a ripple and guarantees the shortest path.</p>`
    },
    {
      id: 3,
      level: 'Intermediate',
      est: '7 min',
      labView: 'grid',
      labLabel: 'Run A* With Heuristics',
      title: 'A* Search & Heuristic Admissibility',
      body: `
        <p><strong>A*</strong> combines actual cost-so-far with an optimistic estimate of remaining cost:</p>
        <pre>f(n) = g(n) + h(n)</pre>
        <p>Whenever <code>h(n) ≤ h*(n)</code> (admissible), A* is mathematically guaranteed to return the <strong>exact same optimal path length</strong> as Dijkstra while expanding dramatically fewer nodes. Toggle between <code>Manhattan</code>, <code>Euclidean</code>, and <code>Octile</code> heuristics in 4-way and 8-way grids to see the difference.</p>`
    },
    {
      id: 4,
      level: 'Intermediate',
      est: '6 min',
      labView: 'rrt',
      labLabel: 'Open RRT Motion Planner',
      title: 'Sampling-Based Planning & Voronoi Bias',
      body: `
        <p>Grids explode exponentially in high dimensions (like a 6-DOF robot arm). <strong>Rapidly-Exploring Random Trees (RRT)</strong> skip discretization and sample continuous space directly.</p>
        <p>Because each random sample pulls the nearest existing tree node toward it, nodes bordering large unexplored regions get picked most often — a natural <strong>Voronoi bias</strong> that rapidly fills free space.</p>`
    },
    {
      id: 5,
      level: 'Intermediate',
      est: '6 min',
      labView: 'rrt',
      labLabel: 'Tune RRT Step Size & Goal Bias',
      title: 'RRT Steering, Goal Bias & Collision Checking',
      body: `
        <p>At each iteration RRT picks a random target (or the <strong>Goal</strong> with probability <code>p_bias</code>), steers from the nearest node by step size <code>δ</code>, and runs an exact <strong>Liang-Barsky segment-AABB</strong> intersection test.</p>
        <ul>
          <li>Small <code>δ</code> threads narrow corridors cleanly but needs more iterations.</li>
          <li>High <code>goalBias</code> speeds up open fields but can stall behind U-shaped walls.</li>
        </ul>`
    },
    {
      id: 6,
      level: 'Advanced',
      est: '6 min',
      labView: 'rrt',
      labLabel: 'Toggle Path Shortcutting',
      title: 'Path Shortcutting & Post-Processing',
      body: `
        <p>Raw RRT paths are jagged because they follow random samples. Turning on <strong>Path Shortcutting</strong> repeatedly tests straight-line visibility between non-adjacent waypoints and prunes detours whenever the shortcut segment is collision-free.</p>
        <p>Compare <em>Raw Length</em> vs <em>Smoothed Length</em> in the KPI bar — shortcutting routinely trims 20–40% of wasted travel distance.</p>`
    },
    {
      id: 7,
      level: 'Beginner',
      est: '5 min',
      labView: 'apf',
      labLabel: 'Open Potential Fields Lab',
      title: 'Artificial Potential Fields & Gradient Descent',
      body: `
        <p>Imagine the goal as a low-energy valley pulling the robot downhill, and obstacles as steep mountains pushing it away:</p>
        <pre>F(q) = −∇U_att(q) − ∇U_rep(q)</pre>
        <p>Drag obstacles on the canvas to watch the vector arrows reshape instantly in real time without re-running a global graph search.</p>`
    },
    {
      id: 8,
      level: 'Intermediate',
      est: '6 min',
      labView: 'apf',
      labLabel: 'Load U-Shaped Trap Preset',
      title: 'Local Minima & Saddle Points in APF',
      body: `
        <p>The fatal weakness of Artificial Potential Fields is <strong>local minima</strong>: spots where attractive and repulsive forces cancel exactly (<code>F_att + F_rep = 0</code>) away from the goal.</p>
        <p>Load the <strong>U-Shaped Local Minimum Trap</strong> and notice how the robot marches right into the pocket and stalls! Load <strong>Twin Pillars Gate</strong> to see how high repulsion can even block a wide doorway.</p>`
    },
    {
      id: 9,
      level: 'Beginner',
      est: '6 min',
      labView: 'arm',
      labLabel: 'Open 2-DOF Arm FK Lab',
      title: 'Planar 2-DOF Forward Kinematics',
      body: `
        <p>Forward Kinematics (FK) maps joint angles <code>(θ1, θ2)</code> to the end-effector position <code>(x, y)</code> using trigonometry:</p>
        <pre>x = L1·cos(θ1) + L2·cos(θ1 + θ2)
y = L1·sin(θ1) + L2·sin(θ1 + θ2)</pre>
        <p>Switch to <strong>FK Mode</strong> and sweep <code>θ1</code> and <code>θ2</code> to verify how the dashed <strong>workspace annulus</strong> spans radii from <code>|L1 − L2|</code> to <code>L1 + L2</code>.</p>`
    },
    {
      id: 10,
      level: 'Intermediate',
      est: '8 min',
      labView: 'arm',
      labLabel: 'Drag Target in IK Mode',
      title: 'Analytical Inverse Kinematics & Law of Cosines',
      body: `
        <p>Inverse Kinematics (IK) solves the harder reverse question: <em>which joint angles place the hand at target (x, y)?</em> Applying the Law of Cosines yields a closed-form solution:</p>
        <pre>cos(θ2) = (x² + y² − L1² − L2²) / (2·L1·L2)</pre>
        <p>When <code>|cos(θ2)| ≤ 1</code>, there are generally <strong>two distinct solutions</strong> — toggle <strong>Elbow-Up</strong> vs <strong>Elbow-Down</strong> while hovering any reachable target!</p>`
    },
    {
      id: 11,
      level: 'Advanced',
      est: '7 min',
      labView: 'arm',
      labLabel: 'Test Singularity & Out-of-Reach',
      title: 'Workspace Boundaries & Jacobian Singularities',
      body: `
        <p>Drag the target beyond <code>L1 + L2</code> (or inside <code>|L1 − L2|</code> when <code>L1 ≠ L2</code>) to trigger an <strong>Out-of-Reach</strong> warning.</p>
        <p>Near the boundary, <code>θ2 → 0°</code> or <code>±180°</code> and the manipulator Jacobian determinant <code>det(J) = L1·L2·sin(θ2) → 0</code>. At a <strong>singularity</strong>, infinitesimal joint changes cannot produce radial motion.</p>`
    },
    {
      id: 12,
      level: 'Beginner',
      est: '7 min',
      labView: 'kalman',
      labLabel: 'Open 1D Kalman Filter Lab',
      title: 'Bayes Filtering & Predict–Update Rhythm',
      body: `
        <p>Sensors are noisy and motion models drift. The <strong>Kalman Filter</strong> fuses both recursively in two crisp steps:</p>
        <pre>Predict: x̂⁻ = x̂ + u·dt,        P⁻ = P + Q
Update : K  = P⁻ / (P⁻ + R),   x̂  = x̂⁻ + K·(z − x̂⁻)</pre>
        <p>Watch the <strong>±2σ uncertainty band</strong> grow during prediction and shrink with every sensor update.</p>`
    },
    {
      id: 13,
      level: 'Intermediate',
      est: '7 min',
      labView: 'kalman',
      labLabel: 'Sweep Process Q & Sensor R',
      title: 'Tuning Process Noise Q, Sensor R & Kalman Gain',
      body: `
        <p>The <strong>Kalman Gain <code>K ∈ [0, 1]</code></strong> decides who to trust more:</p>
        <ul>
          <li>Small <code>Q</code> / large <code>R</code> → low <code>K</code> (smooth estimate trusting the motion model).</li>
          <li>Large <code>Q</code> / small <code>R</code> → high <code>K</code> (agile estimate tracking noisy measurements closely).</li>
        </ul>
        <p>Compare the dashed theoretical steady-state gain <code>K_ss</code> against the live curve — it converges within seconds.</p>`
    },
    {
      id: 14,
      level: 'Intermediate',
      est: '7 min',
      labView: 'cov2d',
      labLabel: 'Open 2D Covariance Fusion Lab',
      title: 'Multivariate Covariance Ellipses & Principal Axes',
      body: `
        <p>In 2D, uncertainty is described by a symmetric positive-definite <strong>2×2 covariance matrix <code>P</code></strong>. Its eigenvalues determine the squared lengths of the ellipse semi-axes, and its eigenvectors determine the tilt angle.</p>
        <p>Try the <strong>Crossed Uncertainty</strong> preset: fusing two elongated ellipses oriented 90° apart collapses uncertainty into a tiny sharp posterior!</p>`
    },
    {
      id: 15,
      level: 'Advanced',
      est: '7 min',
      labView: 'cov2d',
      labLabel: 'Inspect Mahalanobis Outlier Preset',
      title: 'Information Gain, Joseph Form & Mahalanobis Gating',
      body: `
        <p>Real SLAM pipelines guard against false data associations using the <strong>Mahalanobis distance</strong>:</p>
        <pre>d_M = sqrt( (z − x̂⁻)ᵀ · (P⁻ + R)⁻¹ · (z − x̂⁻) )</pre>
        <p>In 2D, roughly 95% of valid innovations lie inside <code>d_M ≤ 2.45</code>. Load the <strong>High-Innovation Outlier</strong> preset to see how <code>d_M</code> flags suspicious measurements before they corrupt pose state.</p>`
    },
    {
      id: 16,
      level: 'Beginner',
      est: '6 min',
      labView: 'lidar',
      labLabel: 'Open Lidar & Occupancy Lab',
      title: 'Simulated 2D Lidar Raycasting',
      body: `
        <p>A scanning 2D Lidar sweeps <code>N</code> laser beams across a field of view and measures time-of-flight range to the nearest surface. Drag the robot or rotate its heading arrow to watch exact ray-obstacle hits update live.</p>
        <p>Toggle measurement noise <code>σ_range</code> to see how real laser jitter blurs thin walls and corners.</p>`
    },
    {
      id: 17,
      level: 'Intermediate',
      est: '7 min',
      labView: 'lidar',
      labLabel: 'Accumulate Log-Odds Map',
      title: 'Log-Odds Occupancy Grid Mapping',
      body: `
        <p>Multiplying Bayesian probabilities directly underflows quickly. Robotics maps store <strong>log-odds</strong> instead so each ray update is pure addition:</p>
        <pre>l_t = clamp( l_{t−1} + l_sensor,  l_min,  l_max )</pre>
        <p>Walk the robot around the room with multiple <strong>Stamp Scan</strong> clicks — free rays carve open corridors (dark slate) while hit endpoints solidify walls (bright amber).</p>`
    },
    {
      id: 18,
      level: 'Intermediate',
      est: '7 min',
      labView: 'diff',
      labLabel: 'Open Differential-Drive Lab',
      title: 'Differential-Drive Kinematics, Exact Arcs & Drift',
      body: `
        <p>A two-wheeled differential-drive robot converts left/right wheel speeds <code>(v_L, v_R)</code> and wheelbase <code>L</code> into unicycle velocities:</p>
        <pre>v = (v_R + v_L) / 2,    ω = (v_R − v_L) / L,    R_turn = v / ω</pre>
        <p>Our engine uses exact circular-arc integration (no Euler drift). Add a tiny <strong>Wheel Slip</strong> or <strong>Radius Bias</strong> and watch dead-reckoning odometry diverge from the true pose over distance — the exact reason robots need Kalman filters and Lidar localization!</p>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
