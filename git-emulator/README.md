# Git Studio — Version Control Internals, CLI & Workflows Lab

A zero-dependency, offline-ready (`file://`) interactive Git workbench built with vanilla HTML, CSS, and JavaScript.

## 8 Interactive Labs
1. **Live CLI & Multi-Lane Commit DAG** — In-memory Git repo with authentic pure-JS **SHA-1** content hashing, `Tab` autocomplete, `↑`/`↓` command history, clickable SVG commit graph with merge bezier curves, and commit inspector.
2. **Three Areas & Remote** — Live **Working Directory → Staging Area (Index) → Local Repo (`HEAD`) → Remote (`origin`)** visualizer with one-click Edit, Stage, Unstage, Discard, Commit, Fetch, Pull, Push, and simulated teammate pushes.
3. **Merge Strategies & Conflict Resolver** — Visual DAG comparisons (**Fast-Forward**, **3-Way `--no-ff`**, **Squash**, **Rebase**) plus 3 interactive conflict scenarios (`app.js`, `config.json`, `auth.py`).
4. **Internals: `.git/objects` Browser** — Browse real `blob`, `tree`, `commit`, and `tag` objects directly from the live repo store, follow parent/tree/blob SHAs, and inspect `.git/refs/*` and `.git/HEAD`.
5. **Undo, Recovery & Reflog** — Decision wizard, runnable disaster-recovery scenarios (recover lost commit after `reset --hard`, rescue a detached `HEAD`), and `--soft` / `--mixed` / `--hard` matrix.
6. **Workflows & Conventional Commits** — SVG diagrams & trade-off matrix for **Trunk-Based**, **GitHub Flow**, **GitFlow**, and **Release Branches**, plus a live Conventional Commits builder/SemVer linter.
7. **Advanced Git** — Interactive **`git bisect` Bug Hunter** (`O(log n)` binary search), **`git rebase -i` Planner**, and Client/Server **Git Hooks Lifecycle**.
8. **Blame, Patch & Releases** — Clickable line-by-line **`git blame`** forensics inspector, interactive hunk staging (**`git add -p`** `y`/`n`), and **SemVer Tag & Changelog Builder** driven by Conventional Commits.

## Included Resources
- **18-Lesson Tutorial** (`js/tutorial.js`) with `localStorage`-persisted progress bar, completion checkboxes, and **Open Live Lab** buttons.
- **Searchable Reference Modal** (`? Ref`) covering commands by tier, revision syntax, `.git/` directory map, and `.gitconfig` tips.
- **Quick Jump Palette** (`Ctrl+K`) and keyboard shortcuts (`1`–`8` labs, `Esc` close modals).

## Structure
- `index.html` — Workspace shell, 8 labs, and modals (reuses `../dbms-emulator/css/styles.css`).
- `js/engines.js` — Pure-JS SHA-1, `GitRepo` simulator engine, CLI interpreter, and lab datasets.
- `js/reference.js` — Searchable command & internals reference data.
- `js/tutorial.js` — 18 beginner-to-expert lessons.
- `js/app.js` — DOM/SVG rendering, terminal, modals, and event wiring.

Open `index.html` directly in any modern browser.
