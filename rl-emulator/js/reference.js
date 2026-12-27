/* ============================================================================
   RL & Game AI Studio — Searchable Reference Cheat Sheet (window.RL_REFERENCE)
   ============================================================================ */
(function (global) {
  'use strict';

  global.RL_REFERENCE = [
    {
      section: 'MDP & Bellman Equations',
      headers: ['Concept', 'Formula', 'Meaning / Notes'],
      rows: [
        ['MDP Tuple', '(S, A, P, R, γ)', 'States, actions, transition kernel P(s′|s,a), reward R, discount γ ∈ [0,1).'],
        ['Discounted Return Gₜ', 'Σₖ₌₀ γᵏ Rₜ₊ₖ₊₁', 'Cumulative future reward; γ < 1 keeps infinite sums bounded.'],
        ['State-Value Vπ(s)', 'Eπ[Gₜ | Sₜ = s]', 'Expected return starting in s and following policy π.'],
        ['Action-Value Qπ(s,a)', 'Eπ[Gₜ | Sₜ = s, Aₜ = a]', 'Expected return taking action a in s, then following π.'],
        ['Bellman Expectation', 'Vπ(s) = Σₐ π(a|s) Σₛ′ P(s′|s,a)[r + γVπ(s′)]', 'Linear system solved by Policy Evaluation.'],
        ['Bellman Optimality (V*)', 'V*(s) = maxₐ Σₛ′ P(s′|s,a)[r + γV*(s′)]', 'Nonlinear fixed-point solved by Value Iteration.'],
        ['Bellman Optimality (Q*)', 'Q*(s,a) = Σₛ′ P(s′|s,a)[r + γ maxₐ′ Q*(s′,a′)]', 'Basis of Q-Learning and DQN.']
      ]
    },
    {
      section: 'Temporal-Difference & Value-Based RL',
      headers: ['Algorithm', 'Update Rule', 'Policy Type', 'Key Property'],
      rows: [
        ['Monte Carlo (MC)', 'V(s) ← V(s) + α[Gₜ − V(s)]', 'Prediction', 'Unbiased, high variance; requires episode end.'],
        ['TD(0)', 'V(s) ← V(s) + α[r + γV(s′) − V(s)]', 'Prediction', 'Bootstraps online; lower variance, slight bias.'],
        ['n-step TD', 'V(s) ← V(s) + α[Gₜ:ₜ₊ₙ − V(s)]', 'Prediction', 'Interpolates smoothly between TD(0) (n=1) and MC (n=∞).'],
        ['SARSA', 'Q(s,a) ← Q(s,a) + α[r + γQ(s′,a′) − Q(s,a)]', 'On-policy', 'Learns value of exploratory behavior; safer near cliffs.'],
        ['Q-Learning', 'Q(s,a) ← Q(s,a) + α[r + γ maxₐ′ Q(s′,a′) − Q(s,a)]', 'Off-policy', 'Learns optimal Q* regardless of ε-greedy exploration.'],
        ['Expected SARSA', 'Q(s,a) ← Q(s,a) + α[r + γ Eπ[Q(s′,A′)] − Q(s,a)]', 'On/Off-policy', 'Removes action-sampling variance of SARSA.'],
        ['Double Q-Learning', 'Decouples argmax selection & value eval', 'Off-policy', 'Fixes maximization bias of standard Q-Learning.']
      ]
    },
    {
      section: 'Multi-Armed Bandits & Exploration',
      headers: ['Strategy', 'Selection Rule', 'Regret Rate', 'Strengths / Trade-offs'],
      rows: [
        ['ε-Greedy', 'Random with prob ε, else argmax Q̂ₐ', 'Linear O(T) if fixed ε', 'Simple default; decays εₜ ∝ 1/t for sublinear regret.'],
        ['Optimistic Init', 'Start Q₀ ≫ max r, act greedily', 'Sublinear (early)', 'Forces initial sweep of all arms with zero extra noise.'],
        ['UCB1', 'argmax [Q̂ₐ + c√(ln t / Nₐ)]', 'O(log T)', 'Deterministic optimism in face of uncertainty.'],
        ['Thompson Sampling', 'Sample θₐ ~ Beta(αₐ, βₐ), pull argmax θₐ', 'O(log T), strong const', 'Bayesian posterior matching; stellar empirical regret.'],
        ['Cumulative Regret', 'L(T) = Σₜ (p* − pₐₜ)', 'Lower is better', 'Measures total expected reward lost vs oracle best arm.']
      ]
    },
    {
      section: 'Game Tree Search & Adversarial AI',
      headers: ['Method', 'Core Rule', 'Complexity', 'Key Insight'],
      rows: [
        ['Minimax', 'MAX picks max child, MIN picks min child', 'O(bᵈ)', 'Exact optimal play in finite zero-sum games.'],
        ['Alpha–Beta Pruning', 'Prune when α ≥ β (sibling irrelevant)', 'O(bᵈ/²) best case', 'Identical root value to Minimax with far fewer nodes.'],
        ['Principal Variation (PV)', 'Sequence of mutually optimal moves', 'Length ≤ d', 'Best line assuming both players play perfectly.'],
        ['MCTS — Selection', 'Descend via argmax [W/N + c√(ln Nₚ / N)]', 'Tree depth', 'Balances winning moves (W/N) with under-explored nodes.'],
        ['MCTS — Expansion', 'Add 1 untried child node to frontier', '+1 node / iter', 'Grows tree asymmetrically toward promising lines.'],
        ['MCTS — Rollout', 'Simulate random playout to terminal reward', 'O(horizon)', 'No hand-crafted heuristic evaluation needed!'],
        ['MCTS — Backprop', 'Increment N += 1, W += z along ancestor path', 'Tree depth', 'Propagates outcome back to root statistics.']
      ]
    },
    {
      section: 'Policy Gradient, Actor–Critic, PPO & RLHF',
      headers: ['Concept', 'Formula', 'Role in Modern RL'],
      rows: [
        ['Softmax Policy', 'π(a|s) = exp(zₐ/τ) / Σⱼ exp(zⱼ/τ)', 'Stochastic differentiable action distribution; τ controls sharpness.'],
        ['Shannon Entropy', 'H(π) = −Σₐ π(a|s) ln π(a|s)', 'Added as β·H(π) bonus to prevent premature policy collapse.'],
        ['Policy Gradient Theorem', '∇J(θ) = E[∇θ log πθ(a|s) · Aπ(s,a)]', 'Increases log-prob of actions with positive advantage A > 0.'],
        ['Advantage Function', 'A(s,a) = Q(s,a) − V(s)', 'Centers rewards via baseline V(s) to slash gradient variance.'],
        ['PPO Ratio', 'rₜ(θ) = πθ(aₜ|sₜ) / πθ_old(aₜ|sₜ)', 'Measures how far the updated policy moved from the rollout policy.'],
        ['PPO Clipped Surrogate', 'Lᶜˡⁱᵖ = min(rₜAₜ, clip(rₜ, 1−ε, 1+ε)Aₜ)', 'Prevents destructively large policy updates in one step.'],
        ['DPO Loss', '−log σ(β[log(πθ/πref)(y⁺) − log(πθ/πref)(y⁻)])', 'Direct preference optimization without a separate reward model.']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
