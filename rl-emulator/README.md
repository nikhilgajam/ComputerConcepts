# RL & Game AI Studio

Interactive, zero-dependency, offline-first studio covering Reinforcement Learning and adversarial Game AI with mathematically exact engines (`file://` compatible).

## Open

Open `index.html` directly in any modern browser (or navigate via `../index.html`).

## 8 Interactive Labs

1. **GridWorld MDP** (`1`) — Value Iteration & Policy Iteration heatmap, optimal policy arrows, stochastic slip probabilities, editable walls/goals/traps, and Bellman Q-value cell inspector.
2. **Cliff-Walking RL** (`2`) — Side-by-side Q-Learning (off-policy) vs SARSA (on-policy) with 4-triangle action-value grids, greedy path overlay, fall counters, and smoothed return curve.
3. **Multi-Armed Bandits** (`3`) — Cumulative regret and optimal-arm % comparing Random, ε-Greedy, Optimistic Initialization, UCB1, and Beta–Bernoulli Thompson Sampling on shared Bernoulli draws.
4. **MC vs TD(0) vs n-Step TD** (`4`) — Random Walk MRP RMS error against exact `(I − γP)⁻¹r` state values, learned-value plot, and step-by-step backup target trace.
5. **Minimax & Alpha–Beta Pruning** (`5`) — Editable 3-ply and 4-ply game trees with step-through `[α, β]` trace, pruned subtree visualization, Principal Variation (PV), and node-savings comparison.
6. **Tic-Tac-Toe AI** (`6`) — Play against unbeatable Alpha–Beta, plain Minimax, Weak, or Random AI with exact score/distance overlays and live evaluated-node comparison.
7. **MCTS Explorer** (`7`) — Step through Selection (UCB1), Expansion, Rollout, and Backpropagation with exact UCB1 tables and optional hidden true win-probability reveal.
8. **Policy Gradient, PPO & RLHF** (`8`) — Exact softmax policy gradients with entropy bonus, interactive PPO clipped surrogate curve, and RLHF (PPO) vs DPO alignment pipeline diagram.

## Extras

- **Tutorial (18)** — 18 structured lessons from Beginner to Expert with local progress tracking and one-click *Open Live Lab*.
- **Quick Reference (`?`)** — Searchable cheat sheet for Bellman equations, TD/control updates, bandits, game search, PPO, and DPO.
- **Command Palette (`Ctrl+K`)** — Keyboard-driven jump across all labs, lessons, and reference entries.
- **Shortcuts** — `1`–`8` switch labs, `?` opens reference, `Ctrl+K` opens palette, `Esc` closes modals.
