# Discrete Math & Linear Algebra Studio

A zero-dependency, 100% offline (`file://`) interactive studio covering core Discrete Mathematics, Probability, and Linear Algebra — built to give beginners instant visual intuition and give CS/ML/graphics practitioners exact calculators.

## Labs (Shortcuts `1`–`8`)

1. **Logic & Truth Tables (`1`)** — Recursive-descent parser supporting `¬`/`!`, `∧`/`&`/`&&`, `∨`/`|`/`||`, `⊕`/`^`, `→`/`->`, `↔`/`<->`, parentheses, and constants. Generates full truth tables, classifies Tautology / Contradiction / Contingency, computes CNF & DNF, checks logical equivalence `A ≡ B` with counterexamples, and verifies 8 classic inference rules.
2. **Sets, Venn & Relations (`2`)** — Interactive 2-set & 3-set SVG Venn diagrams highlighting `A ∪ B`, `A ∩ B`, `A \ B`, `A △ B`, `Aᶜ`, `A ∩ B ∩ C`, and `A ∪ B ∪ C`. Verifies Inclusion–Exclusion and power set cardinality `2^|A|`. Includes a Binary Relation checker testing Reflexive, Irreflexive, Symmetric, Antisymmetric, Asymmetric, and Transitive properties (identifying Equivalence Relations & Partial Orders with matrix view).
3. **Combinatorics & Birthday Paradox (`3`)** — Exact `BigInt` calculators for `n!`, `P(n,r)`, `C(n,r)`, Stars & Bars (empty/non-empty bins), Derangements `!n`, clickable Pascal's Triangle SVG (with row sums `2^n`), Pigeonhole guarantee, and the Birthday Paradox curve (`n = 1..80`, confirming `n = 23 → 50.73%`).
4. **Number Theory & CRT (`4`)** — Prime factorization, Euler's Totient `φ(n)` with coprime residues, Euclidean `gcd`/`lcm` + Bézout identity (`ax + by = gcd`) + modular inverse, Sieve of Eratosthenes color grid, and step-by-step Chinese Remainder Theorem (CRT) solver.
5. **Probability & Bayes (`5`)** — Interactive Bayes' Theorem calculator with a **1,000-dot natural frequency grid** (40×25) to visualize the base-rate fallacy instantly, plus a live Distribution Plotter SVG for Binomial `B(n,p)`, Poisson `Pois(λ)`, and Normal `N(μ,σ²)` with exact mean, variance, std dev, and shaded range probability.
6. **2D Vectors & Linear Transforms (`6`)** — Animated 2D Cartesian plane showing the transformed grid, unit square (signed area = `det`), basis vectors `î`/`ĵ`, vector `u → Au`, dot product, angle, 2D cross product, and orthogonal projection `proj_v(u)`.
7. **Matrix Lab: RREF, Inverse & Eigenvalues (`7`)** — Editable `2×2` and `3×3` matrices using exact rational Gaussian elimination to RREF with a step-by-step row-operation log, determinant, rank, nullity, transpose, `A·B`, verified inverse (`A·A⁻¹ = I`), and exact `2×2` eigenvalues/eigenvectors plotted directly on the plane.
8. **Graph Theory Explorer (`8`)** — Presets (`K₅`, `K₃,₃`, `C₅`, Petersen, Tree, Eulerian Path, Disconnected) or custom edge lists. Computes vertex degrees, Handshaking Lemma (`Σdeg = 2|E|`), connected components, bipartite 2-coloring, Eulerian circuit/path test, tree check, adjacency matrix, and adjacency list.

## Built-in Learning Tools

- **Tutorial (`18 Lessons`)**: Beginner-to-expert curriculum with `localStorage` completion tracking, progress bar, checkboxes, and **Open Live Lab** buttons.
- **Quick Reference (`?`)**: Searchable cheat sheet organized by category (Logic, Sets & Relations, Combinatorics, Number Theory, Probability, Linear Algebra, Graph Theory).
- **Quick Jump (`Ctrl+K`)**: Fuzzy command palette across all labs, lessons, and reference topics.

## Running

Open `index.html` directly in any modern browser — no build step, server, or external CDN required.
