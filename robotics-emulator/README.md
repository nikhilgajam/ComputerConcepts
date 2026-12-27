# Robotics, Path Planning & Estimation Studio

Zero-dependency, 100% offline (`file://` and GitHub Pages ready) interactive studio covering classic robotics algorithms with exact mathematical engines.

## Interactive Labs

1. **Grid Path Planning (`A*`, Dijkstra, Greedy BFS)** — Paint walls on a `24×14` grid, move Start/Goal, test Maze/U-Trap/Narrow Door/Open Field presets, switch Manhattan/Euclidean/Octile heuristics and 4-way/8-way connectivity, animate expansion waves, and verify optimality against Dijkstra.
2. **RRT Motion Planner** — Watch Rapidly-Exploring Random Trees sample continuous 2D space, steer by step size `δ`, run exact Liang-Barsky segment-AABB collision checks, bias toward Goal, and apply greedy path shortcutting/smoothing.
3. **Artificial Potential Fields & Local Minima** — Drag obstacles directly across the `-∇U` vector field and load the U-Shaped Local Minimum Trap to see why gradient-descent planners can stall.
4. **2-DOF Robotic Arm (FK & Analytical IK)** — Switch between Forward Kinematics joint sliders and click/drag Inverse Kinematics using Law-of-Cosines, toggle Elbow-Up vs Elbow-Down, inspect the reachable workspace annulus (`|L1 − L2| ≤ r ≤ L1 + L2`), and detect singularities via `det(J) = L1·L2·sin(θ2)`.
5. **1D Kalman Filter** — Recursive Predict ↔ Update estimator with tunable Process Noise `Q` and Measurement Noise `R`, plotting True State, Noisy Sensor, Kalman Estimate, `±2σ` uncertainty band, and Kalman Gain `K` converging to steady-state Riccati `K_ss`.
6. **2D Covariance Ellipse & Sensor Fusion** — Exact `2×2` Joseph-form Gaussian update fusing odometry prediction with GPS/landmark measurements, visualizing principal-axis shrinkage and Mahalanobis outlier gating.
7. **Lidar Raycasting & Log-Odds Occupancy Grid** — Drag/rotate a robot inside a room with obstacles to cast `N` simulated laser beams and update a `30×20` Bayesian log-odds occupancy grid via Bresenham traversal.
8. **Differential-Drive Odometry & Unicycle Kinematics** — Exact circular-arc integration for `(v_L, v_R)` wheel commands and wheelbase `L`, with Straight/Circle/Figure-8/Square presets and real-time wheel-slip drift comparison.

## Curriculum & Reference

- **18-lesson beginner-to-expert tutorial** with persistent `localStorage` progress checkboxes and direct lab links.
- **Searchable cheat sheet** (`? Ref`) and **Quick Jump palette** (`Ctrl+K`).
- Zero external dependencies or network requests.

## Files

- `index.html` — Studio UI shell and all 8 lab views (reuses `../dbms-emulator/css/styles.css`).
- `js/engines.js` — Exact, deterministic, Node-testable robotics math engines (`window.RoboticsEngines`).
- `js/reference.js` — Searchable reference sheet (`window.ROBOTICS_REFERENCE`).
- `js/tutorial.js` — 18-lesson curriculum (`window.ROBOTICS_TUTORIAL`).
- `js/app.js` — Interactive SVG renderers, pointer drag handlers, animations, modals, and shortcuts.
- `favicon.svg` — Custom robotic-arm studio icon.
