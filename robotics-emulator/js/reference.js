/* ============================================================================
   Robotics, Path Planning & Estimation Studio — Searchable Reference
   Exports: window.ROBOTICS_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.ROBOTICS_REFERENCE = [
    {
      cat: 'Path Planning',
      title: 'A*, Dijkstra & Greedy Best-First',
      code: 'Dijkstra  : f(n) = g(n)            (optimal, blind expansion)\nA*        : f(n) = g(n) + h(n)     (optimal iff h is admissible)\nGreedy BFS: f(n) = h(n)            (fast, NOT guaranteed optimal)',
      notes: 'An admissible heuristic never overestimates true remaining cost to the goal: h(n) <= h*(n).'
    },
    {
      cat: 'Path Planning',
      title: 'Grid Heuristics (4-Way vs 8-Way)',
      code: 'Manhattan : |dx| + |dy|                          (exact for 4-connected)\nEuclidean : sqrt(dx^2 + dy^2)                    (admissible for 4 & 8-way)\nOctile    : (sqrt(2)-1)*min(|dx|,|dy|) + max     (exact for 8-connected)',
      notes: 'Using Manhattan on an 8-connected grid can overestimate diagonal moves and break A* optimality.'
    },
    {
      cat: 'Motion Planning',
      title: 'RRT Algorithm (LaValle 1998)',
      code: 'q_rand = goal if rand() < p_bias else sample_free()\nq_near = argmin_{v in T} ||v - q_rand||\nq_new  = q_near + min(delta, d) * (q_rand - q_near) / d\nif segment_free(q_near, q_new): T.add_edge(q_near, q_new)',
      notes: 'Probabilistically complete in continuous C-space. Biases naturally toward large unexplored Voronoi regions.'
    },
    {
      cat: 'Motion Planning',
      title: 'Segment-AABB Collision (Liang-Barsky)',
      code: 't_x = [(x_min - x0)/dx, (x_max - x0)/dx]\nt_y = [(y_min - y0)/dy, (y_max - y0)/dy]\nhit iff max(t_x0, t_y0, 0) <= min(t_x1, t_y1, 1)',
      notes: 'Exact analytical ray/segment intersection with zero tunneling artifacts, unlike fixed-step marching.'
    },
    {
      cat: 'Potential Fields',
      title: 'Attractive & Repulsive Potentials',
      code: 'U_att(q) = 0.5 * k_att * ||q - q_goal||^2\nU_rep(q) = 0.5 * k_rep * (1/d - 1/d0)^2    if d <= d0 else 0\nF(q)     = -grad(U_att + U_rep)',
      notes: 'Fast and reactive, but susceptible to local minima (e.g. U-shaped traps) where F_att + F_rep = 0.'
    },
    {
      cat: 'Kinematics',
      title: '2-DOF Planar Forward Kinematics (FK)',
      code: 'elbow = (L1 cos t1,                L1 sin t1)\nend   = (L1 cos t1 + L2 cos(t1+t2), L1 sin t1 + L2 sin(t1+t2))',
      notes: 'Workspace is an annulus bounded by r_min = |L1 - L2| and r_max = L1 + L2.'
    },
    {
      cat: 'Kinematics',
      title: '2-DOF Analytical Inverse Kinematics (IK)',
      code: 'cos(t2) = (x^2 + y^2 - L1^2 - L2^2) / (2 * L1 * L2)\nt2      = ±atan2(sqrt(1 - cos^2(t2)), cos(t2))   (elbow up/down)\nt1      = atan2(y, x) - atan2(L2 sin t2, L1 + L2 cos t2)',
      notes: 'Reachable iff |cos(t2)| <= 1. Dual solutions correspond to Elbow-Up and Elbow-Down configurations.'
    },
    {
      cat: 'Kinematics',
      title: 'Manipulator Jacobian & Singularities',
      code: 'det(J) = L1 * L2 * sin(t2)\nSingular when t2 = 0 deg (fully extended) or ±180 deg (fully folded)',
      notes: 'At singularities the arm loses a degree of freedom: radial velocity cannot be generated instantaneously.'
    },
    {
      cat: 'Estimation',
      title: '1D Scalar Kalman Filter Equations',
      code: 'Predict: x_p = x + u*dt,       P_p = P + Q\nGain   : K   = P_p / (P_p + R)\nUpdate : x   = x_p + K*(z - x_p),  P = (1 - K) * P_p',
      notes: 'K -> 0 trusts the motion model (small Q or noisy R); K -> 1 trusts the sensor (large Q or precise R).'
    },
    {
      cat: 'Estimation',
      title: '2D Gaussian Fusion & Joseph Form',
      code: 'S      = P_pred + R\nK      = P_pred * inv(S)\nx_post = x_pred + K * (z - x_pred)\nP_post = (I-K) P_pred (I-K)^T + K R K^T',
      notes: 'Joseph form preserves symmetry and positive semi-definiteness under finite floating-point arithmetic.'
    },
    {
      cat: 'Estimation',
      title: 'Covariance Ellipse & Mahalanobis Distance',
      code: 'lambda_1,2 = (trace ± sqrt((a-c)^2 + 4b^2)) / 2\ntheta      = 0.5 * atan2(2b, a - c)\nd_M        = sqrt(y^T * inv(S) * y)   (scale 2.4477 = 95% in 2D)',
      notes: 'Mahalanobis distance gates outlier measurements by normalizing innovation error in standard deviations.'
    },
    {
      cat: 'Mapping',
      title: 'Log-Odds Occupancy Grid Mapping',
      code: 'l(x)   = log( p(x) / (1 - p(x)) )\nl_t    = clamp(l_{t-1} + l_sensor, l_min, l_max)\np(x)   = 1 - 1 / (1 + exp(l(x)))',
      notes: 'Bayesian updates become simple addition in log-odds space. Bresenham traces free cells along each ray.'
    },
    {
      cat: 'Mobile Robots',
      title: 'Differential-Drive & Exact Arc Odometry',
      code: 'v     = (v_R + v_L) / 2,    omega = (v_R - v_L) / L\nR_icc = v / omega\nx\'    = x + R_icc * (sin(t + w*dt) - sin(t))\ny\'    = y - R_icc * (cos(t + w*dt) - cos(t))',
      notes: 'Exact arc integration eliminates Euler heading discretization drift during curved motion.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
