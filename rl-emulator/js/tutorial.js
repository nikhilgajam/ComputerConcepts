/* ============================================================================
   RL & Game AI Studio — 18 Structured Lessons (Beginner → Expert)
   NOTE: Titles intentionally have NO leading "1. " prefix to avoid double numbering.
   NO quizzes. Clean HTML cards with Open Live Lab hooks.
   ============================================================================ */
(function (global) {
  'use strict';

  global.RL_TUTORIAL = [
    {
      id: 'agent-env-loop', level: 'Beginner', lab: 'gridworld',
      title: 'The Agent–Environment Feedback Loop',
      html: `
        <p><strong>Reinforcement Learning (RL)</strong> is learning how to make sequential decisions through trial and error. At every discrete step <code>t</code>, an <strong>agent</strong> observes a state <code>Sₜ</code>, chooses an action <code>Aₜ</code>, receives a scalar reward <code>Rₜ₊₁</code>, and transitions to a new state <code>Sₜ₊₁</code>.</p>
        <h4>How RL Differs from Supervised &amp; Unsupervised Learning</h4>
        <ul>
          <li><strong>No Teacher Labels:</strong> Nobody tells the agent the "right" move; it only gets delayed feedback (wins, points, penalties).</li>
          <li><strong>Sequential Consequences:</strong> Today's action changes tomorrow's states and rewards — credit assignment is the central puzzle.</li>
          <li><strong>Active Data Collection:</strong> The agent influences the data distribution it learns from through exploration.</li>
        </ul>
        <div class="callout ok"><strong>Reward Hypothesis:</strong> Every goal — winning chess, walking a robot, aligning an LLM — can be framed as maximizing expected cumulative reward.</div>
      `
    },
    {
      id: 'mdp-formalism', level: 'Beginner', lab: 'gridworld',
      title: 'Markov Decision Processes & Discount Factor γ',
      html: `
        <p>An <strong>MDP</strong> formalizes sequential decision making as a 5-tuple <code>(S, A, P, R, γ)</code>:</p>
        <ul>
          <li><code>S</code>: Set of states (e.g., grid cells, board configurations).</li>
          <li><code>A</code>: Set of available actions (e.g., <code>↑ ↓ ← →</code>).</li>
          <li><code>P(s′|s,a)</code>: Transition probabilities (models slip, randomness, or physics).</li>
          <li><code>R(s,a,s′)</code>: Reward signal (including living cost per step!).</li>
          <li><code>γ ∈ [0,1)</code>: Discount factor weighting immediate vs future rewards.</li>
        </ul>
        <pre>Return:  Gₜ = Rₜ₊₁ + γ Rₜ₊₂ + γ² Rₜ₊₃ + … = Σₖ₌₀ γᵏ Rₜ₊ₖ₊₁</pre>
        <p><strong>Markov Property:</strong> The future depends <em>only</em> on the present state <code>Sₜ</code> and action <code>Aₜ</code>, not on the full history that led there. Try sliding <strong>Discount γ</strong> in the <em>GridWorld MDP</em> lab to see how low <code>γ</code> makes agents myopic while high <code>γ</code> makes them plan long detours!</p>
      `
    },
    {
      id: 'bellman-equations', level: 'Beginner', lab: 'gridworld',
      title: 'Value Functions & Bellman Optimality Equations',
      html: `
        <p>A <strong>state-value function</strong> <code>Vπ(s)</code> measures how good it is to be in state <code>s</code> under policy <code>π</code>. An <strong>action-value function</strong> <code>Qπ(s,a)</code> measures how good it is to take action <code>a</code> in <code>s</code> first, then follow <code>π</code>.</p>
        <pre>V*(s) = maxₐ Σₛ′ P(s′|s,a) [ r + γ V*(s′) ]
Q*(s,a) = Σₛ′ P(s′|s,a) [ r + γ maxₐ′ Q*(s′,a′) ]</pre>
        <p>The Bellman equation breaks a multi-step planning problem into a <strong>1-step lookahead</strong> plus the value of the next state. Because it is a contraction mapping for <code>γ &lt; 1</code>, repeatedly applying this backup is <em>mathematically guaranteed</em> to converge to the unique optimal <code>V*</code>!</p>
        <div class="callout"><strong>Inspect live:</strong> Click any cell in the <em>GridWorld MDP</em> lab to inspect the exact Bellman Q-values for all four directions including perpendicular slip probabilities.</div>
      `
    },
    {
      id: 'value-vs-policy-iteration', level: 'Intermediate', lab: 'gridworld',
      title: 'Value Iteration vs Policy Iteration (Dynamic Programming)',
      html: `
        <p>When you know the MDP model <code>(P, R)</code>, <strong>Dynamic Programming</strong> solves for the optimal policy exactly:</p>
        <ul>
          <li><strong>Value Iteration (VI):</strong> Directly applies the Bellman <em>optimality</em> backup (with <code>maxₐ</code>) at every sweep until <code>‖Vₖ₊₁ − Vₖ‖∞ &lt; ε</code>. Each sweep is cheap; it may take many sweeps for values to settle.</li>
          <li><strong>Policy Iteration (PI):</strong> Alternates two steps: (1) <em>Policy Evaluation</em> computes exact <code>Vπ</code> for the current fixed policy; (2) <em>Policy Improvement</em> acts greedily w.r.t. <code>Vπ</code>. Once no action changes, the policy is guaranteed optimal!</li>
        </ul>
        <div class="callout ok"><strong>Watch the difference:</strong> In GridWorld, notice how Policy Iteration typically stabilizes in just <strong>3–6 outer iterations</strong>, while Value Iteration needs dozens of sweeps to match the exact same values.</div>
      `
    },
    {
      id: 'explore-exploit-bandits', level: 'Beginner', lab: 'bandit',
      title: 'Exploration vs Exploitation & Multi-Armed Bandits',
      html: `
        <p>Strip away state transitions and you get the purest dilemma in RL: the <strong>K-armed Bandit</strong>. Each arm has an unknown win probability <code>pₐ</code>. Every pull forces a trade-off:</p>
        <ul>
          <li><strong>Exploit:</strong> Pull the arm with the highest estimated reward so far to earn points now.</li>
          <li><strong>Explore:</strong> Pull an uncertain arm in case it is secretly even better.</li>
        </ul>
        <pre>Cumulative Regret:  L(T) = Σₜ₌₁ᵀ (p* − pₐₜ)</pre>
        <p><strong>ε-Greedy</strong> explores randomly with probability <code>ε</code>, which wastes pulls forever (linear regret). <strong>Optimistic Initial Values</strong> start <code>Q₀</code> high so a purely greedy agent naturally tries every arm at least once early on.</p>
      `
    },
    {
      id: 'ucb1-thompson', level: 'Intermediate', lab: 'bandit',
      title: 'UCB1 & Thompson Sampling: Achieving Logarithmic Regret',
      html: `
        <p>Smart bandit algorithms shrink exploration as certainty grows, achieving optimal <strong>O(log T)</strong> cumulative regret:</p>
        <ul>
          <li><strong>UCB1 (Upper Confidence Bound):</strong> Chooses <code>argmax [Q̂ₐ + c·√(ln t / Nₐ)]</code>. This is <em>optimism in the face of uncertainty</em>: rarely pulled arms get a wide bonus that shrinks as <code>1/√Nₐ</code>.</li>
          <li><strong>Thompson Sampling (Beta–Bernoulli):</strong> Maintains a posterior <code>Beta(αₐ, βₐ)</code> per arm (<code>α</code> = wins+1, <code>β</code> = losses+1). On each pull, it draws one random sample from every posterior and pulls the winner.</li>
        </ul>
        <div class="callout ok"><strong>Try the Bandit Lab:</strong> Switch to the <em>Close Arms (Hard)</em> preset and watch Thompson Sampling and UCB1 dramatically bend the regret curve flat while Random and fixed ε-Greedy climb straight upward!</div>
      `
    },
    {
      id: 'mc-vs-td', level: 'Intermediate', lab: 'tdmc',
      title: 'Monte Carlo vs TD(0): Bootstrapping & Bias–Variance',
      html: `
        <p>When the environment model <code>P(s′|s,a)</code> is unknown, agents must learn directly from sampled experience:</p>
        <pre>Monte Carlo target:  Gₜ  (must wait until episode ends!)
TD(0) target:        rₜ₊₁ + γ V(Sₜ₊₁)  (updates immediately on next step!)</pre>
        <ul>
          <li><strong>Monte Carlo (MC):</strong> Uses the true realized return <code>Gₜ</code>. Zero bias, but <em>high variance</em> because a single random detour affects every earlier state.</li>
          <li><strong>TD(0):</strong> <em>Bootstraps</em> off its own current estimate <code>V(Sₜ₊₁)</code>. Slight initial bias, much <em>lower variance</em>, and works on continuing (non-episodic) tasks.</li>
        </ul>
        <p>On the classic Random Walk chain in Lab 4, TD(0) typically achieves far lower RMS error than MC after the same number of episodes.</p>
      `
    },
    {
      id: 'nstep-td-lambda', level: 'Advanced', lab: 'tdmc',
      title: 'n-Step TD Returns & Bridging TD(0) to Monte Carlo',
      html: `
        <p>TD(0) and Monte Carlo are not opposites — they are the two endpoints of a continuous spectrum parameterized by backup depth <code>n</code>:</p>
        <pre>Gₜ:ₜ₊ₙ = Rₜ₊₁ + γRₜ₊₂ + … + γⁿ⁻¹Rₜ₊ₙ + γⁿ V(Sₜ₊ₙ)</pre>
        <ul>
          <li>When <code>n = 1</code>: exact <strong>TD(0)</strong> (lowest variance, highest bootstrap bias).</li>
          <li>When <code>n = 3–5</code>: often the <strong>sweet spot</strong>, spreading real rewards several steps back without waiting for full-episode noise.</li>
          <li>When <code>n → ∞</code>: exact <strong>Monte Carlo</strong> (unbiased, highest variance).</li>
        </ul>
        <div class="callout"><strong>In practice:</strong> Modern algorithms like <code>GAE(λ)</code> (Generalized Advantage Estimation) take an exponentially weighted average across <em>all</em> <code>n</code>-step returns simultaneously.</div>
      `
    },
    {
      id: 'q-learning-offpolicy', level: 'Intermediate', lab: 'cliff',
      title: 'Q-Learning: Off-Policy Optimal Control',
      html: `
        <p><strong>Q-Learning</strong> learns the optimal action-value function <code>Q*(s,a)</code> directly from experience without needing transition probabilities:</p>
        <pre>Q(s,a) ← Q(s,a) + α [ r + γ maxₐ′ Q(s′,a′) − Q(s,a) ]</pre>
        <p>It is called <strong>off-policy</strong> because the agent behaves using an exploratory policy (e.g., <code>ε-greedy</code>), yet the update target assumes the <em>strictly greedy</em> optimal action <code>maxₐ′ Q(s′,a′)</code> at the next state.</p>
        <p>In Cliff Walking, Q-Learning therefore discovers the <strong>shortest path right along the cliff edge</strong> — even though occasional <code>ε</code>-random moves knock it off for <code>−100</code> reward during training!</p>
      `
    },
    {
      id: 'sarsa-cliff-walking', level: 'Intermediate', lab: 'cliff',
      title: 'SARSA vs Q-Learning on Cliff Walking',
      html: `
        <p><strong>SARSA</strong> (State–Action–Reward–State–Action) looks almost identical to Q-Learning, changing only one term — the next action in the target:</p>
        <pre>SARSA:      Q(s,a) ← Q(s,a) + α [ r + γ Q(s′, a′) − Q(s,a) ]
Q-Learning: Q(s,a) ← Q(s,a) + α [ r + γ max Q(s′, ·) − Q(s,a) ]</pre>
        <p>Because SARSA is <strong>on-policy</strong>, it prices in the real risk that its own <code>ε-greedy</code> exploration will step off the cliff. Therefore, during training with <code>ε &gt; 0</code>, SARSA learns the <strong>safe upper path</strong> and achieves a <em>higher average training return</em> than Q-Learning!</p>
        <div class="callout warn"><strong>Classic insight:</strong> If you turn <code>ε → 0</code> at deployment time, Q-Learning's cliff-hugging path is technically optimal (return <code>−13</code>), whereas SARSA pays a small safety tax (<code>−17</code>).</div>
      `
    },
    {
      id: 'minimax-zero-sum', level: 'Beginner', lab: 'minimax',
      title: 'Adversarial Search & the Minimax Algorithm',
      html: `
        <p>In two-player, deterministic, zero-sum games (like Tic-Tac-Toe, Checkers, and Chess), one player's gain is the opponent's exact loss. <strong>Minimax</strong> models both players playing optimally:</p>
        <ul>
          <li><strong>MAX nodes (our turn):</strong> Pick the child with the <em>highest</em> backed-up score.</li>
          <li><strong>MIN nodes (opponent's turn):</strong> Assume the opponent picks the child with the <em>lowest</em> score.</li>
        </ul>
        <pre>V(s) = max(children)  if MAX turn
V(s) = min(children)  if MIN turn
V(leaf) = utility(s)</pre>
        <p>The optimal sequence of alternating moves is called the <strong>Principal Variation (PV)</strong>. Minimax's only drawback is exponential tree size <code>O(bᵈ)</code>.</p>
      `
    },
    {
      id: 'alpha-beta-pruning', level: 'Intermediate', lab: 'minimax',
      title: 'Alpha–Beta Pruning: Exact Optimality at Half the Depth Cost',
      html: `
        <p><strong>Alpha–Beta Pruning</strong> skips branches that cannot possibly influence the root decision — returning the <em>exact same value</em> as full Minimax:</p>
        <ul>
          <li><code>α</code>: Best (highest) value MAX is already guaranteed along the path to the root.</li>
          <li><code>β</code>: Best (lowest) value MIN is already guaranteed along the path to the root.</li>
          <li><strong>Cutoff Rule:</strong> Whenever <code>α ≥ β</code>, stop evaluating remaining children immediately!</li>
        </ul>
        <div class="callout ok"><strong>Massive speedup:</strong> With random move ordering, pruning cuts work sharply; with <em>optimal move ordering</em> (best moves first), complexity drops from <code>O(bᵈ)</code> to <code>O(bᵈ/²)</code> — doubling reachable search depth!</div>
        <p>Compare the <strong>Worst Ordering</strong> vs <strong>Best Ordering</strong> presets in Lab 5 to see this dramatically.</p>
      `
    },
    {
      id: 'tictactoe-search-tricks', level: 'Intermediate', lab: 'ttt',
      title: 'Game-Playing AI: Depth Scoring & Unbeatable Tic-Tac-Toe',
      html: `
        <p>Tic-Tac-Toe has only <code>9! = 362,880</code> worst-case move permutations (and far fewer reachable legal states), so full Minimax/Alpha–Beta can solve every position exactly to terminal states (<code>+1</code> win, <code>0</code> draw, <code>−1</code> loss).</p>
        <h4>Subtle Engineering Detail: Win-Distance Tie-Breaking</h4>
        <ul>
          <li>A win in 1 move and a win in 5 moves both have score <code>+1</code>. By breaking ties toward <strong>shorter wins</strong> and <strong>longer losses</strong>, the AI plays decisively and resists as long as possible.</li>
          <li>Notice in Lab 6 that <code>αβ</code> evaluates strictly fewer nodes than plain Minimax while outputting identical evaluation overlays on every legal square.</li>
        </ul>
        <div class="callout"><strong>Challenge yourself:</strong> Try to beat <em>Unbeatable Alpha–Beta</em> in Lab 6. The best mathematically achievable result against optimal play is a draw!</div>
      `
    },
    {
      id: 'mcts-four-phases', level: 'Advanced', lab: 'mcts',
      title: 'Monte Carlo Tree Search (MCTS): Four Repeating Phases',
      html: `
        <p>Games like Go have branching factors around <code>250</code>, making brute-force Alpha–Beta hopeless. <strong>MCTS</strong> revolutionized game AI (AlphaGo, KataGo) by focusing compute asymmetrically using four repeating phases:</p>
        <ol>
          <li><strong>Selection:</strong> Walk down the existing tree choosing the child maximizing <code>UCB1 = W/N + c√(ln Nₚ / N)</code>.</li>
          <li><strong>Expansion:</strong> When reaching a node with untried actions, add one new child to the tree.</li>
          <li><strong>Simulation (Rollout):</strong> Play out randomly from the new node to a terminal win/loss outcome <code>z ∈ {0, 1}</code>.</li>
          <li><strong>Backpropagation:</strong> Walk back up to the root incrementing <code>N ← N + 1</code> and <code>W ← W + z</code> at every ancestor.</li>
        </ol>
        <p>Step through each iteration in Lab 7 to watch exact <code>UCB1</code> scores dynamically shift attention toward the highest-value subtree!</p>
      `
    },
    {
      id: 'function-approx-dqn', level: 'Advanced', lab: 'cliff',
      title: 'From Tabular Q-Tables to Deep Q-Networks (DQN)',
      html: `
        <p>Tabular Q-Learning stores one entry per <code>(state, action)</code> pair — great for a 4×12 grid, impossible for Atari pixels or robotics. <strong>Deep Q-Networks (DQN)</strong> replace the table with a neural network <code>Qθ(s, a)</code>.</p>
        <h4>Two Key Stabilizers That Made DQN Work</h4>
        <ul>
          <li><strong>Experience Replay Buffer:</strong> Store transitions <code>(s,a,r,s′)</code> and sample random mini-batches to break temporal correlation between consecutive frames.</li>
          <li><strong>Target Network <code>Qθ⁻</code>:</strong> Freeze a lagged copy of weights when computing TD targets <code>r + γ max Qθ⁻(s′,a′)</code> so the target isn't constantly chasing itself!</li>
        </ul>
        <div class="callout"><strong>Next leap:</strong> Combining DQN + Double Q-Learning + Dueling value/advantage streams + Prioritized Replay creates Rainbow DQN.</div>
      `
    },
    {
      id: 'policy-gradients-entropy', level: 'Advanced', lab: 'pg',
      title: 'Policy Gradients, Softmax Policies & Entropy Bonus',
      html: `
        <p>Instead of learning values and taking <code>argmax</code>, <strong>Policy Gradient</strong> methods directly parameterize a stochastic policy <code>πθ(a|s) = softmax(z/τ)</code> and climb expected reward:</p>
        <pre>∇θ J(θ) = E[ ∇θ log πθ(a|s) · A(s,a) ]</pre>
        <ul>
          <li><strong>Advantage <code>A(s,a) = Q(s,a) − V(s)</code>:</strong> Positive advantage pushes action probability <em>up</em>; negative pushes it <em>down</em>.</li>
          <li><strong>Entropy Bonus <code>β·H(π)</code>:</strong> Discourages policies from collapsing prematurely to 100% on one action before exploring alternatives.</li>
        </ul>
        <p>In Lab 8, adjust logits, temperature <code>τ</code>, and advantages, then click <strong>Gradient Ascent Step</strong> to watch probability mass shift exactly according to the policy gradient theorem.</p>
      `
    },
    {
      id: 'actor-critic-ppo', level: 'Expert', lab: 'pg',
      title: 'Actor–Critic Architecture & PPO Clipped Surrogate Objective',
      html: `
        <p><strong>Actor–Critic</strong> pairs two neural networks: the <strong>Actor</strong> chooses actions <code>πθ(a|s)</code>, while the <strong>Critic</strong> estimates state value <code>Vφ(s)</code> to compute low-variance advantages <code>Aₜ ≈ rₜ + γV(sₜ₊₁) − V(sₜ)</code>.</p>
        <h4>Why PPO (Proximal Policy Optimization) Dominates</h4>
        <p>If one policy gradient step moves <code>πθ</code> too far away from <code>πθ_old</code>, training collapses irreversibly. PPO prevents this with a remarkably simple clipped objective:</p>
        <pre>rₜ(θ) = πθ(aₜ|sₜ) / πθ_old(aₜ|sₜ)
Lᶜˡⁱᵖ(θ) = min( rₜ(θ)·Aₜ ,  clip(rₜ(θ), 1−ε, 1+ε)·Aₜ )</pre>
        <p>When <code>A &gt; 0</code>, the incentive to push ratio <code>r</code> past <code>1 + ε</code> flattens to zero. When <code>A &lt; 0</code>, the incentive to push <code>r</code> below <code>1 − ε</code> flattens to zero — creating a safe trust region! Explore this curve live in Lab 8.</p>
      `
    },
    {
      id: 'rlhf-dpo-alignment', level: 'Expert', lab: 'pg',
      title: 'Modern Alignment: RLHF (PPO) vs Direct Preference Optimization (DPO)',
      html: `
        <p>Reinforcement Learning is the secret ingredient turning raw next-token predictors into helpful assistants like ChatGPT, Gemini, and Claude.</p>
        <h4>Classic 3-Stage RLHF Pipeline</h4>
        <ol>
          <li><strong>SFT (Supervised Fine-Tuning):</strong> Imitate curated human demonstrations.</li>
          <li><strong>Reward Model (RM):</strong> Train a scorer on human preference pairs <code>(y_chosen ≻ y_rejected)</code> via Bradley–Terry loss.</li>
          <li><strong>PPO Optimization:</strong> Maximize reward minus a KL-divergence penalty <code>−β·KL(πθ ‖ πref)</code> to prevent reward hacking.</li>
        </ol>
        <h4>Direct Preference Optimization (DPO)</h4>
        <p>DPO algebraically solves the optimal KL-constrained RL policy in closed form and eliminates the separate Reward Model and PPO loop entirely:</p>
        <pre>L_DPO = −log σ( β [ log(πθ/πref)(y⁺|x) − log(πθ/πref)(y⁻|x) ] )</pre>
        <div class="callout ok"><strong>Full circle:</strong> Everything from Bellman backups and UCB1 exploration to softmax policy gradients culminates in aligning frontier reasoning models.</div>
      `
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
