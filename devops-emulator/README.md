# Linux & DevOps Studio

A zero-dependency, 100% offline (`file://`) interactive studio covering Linux systems, Docker, Kubernetes, CI/CD, Nginx reverse proxies, Cron scheduling, permissions/`umask`, and SRE reliability math.

## 8 Interactive Labs

1. **Linux & Docker CLI** — Stateful terminal (`Tab` autocomplete, `↑`/`↓` history) supporting `docker`, `kubectl`, `systemctl`, `journalctl`, `df -h`, `free -h`, `ps aux`, `ss -tulpn`, `chmod`, `cat`, and `env`, synced live with container/pod tables.
2. **Dockerfile Analyzer** — Editable Dockerfile with 4 presets (Node naive vs multi-stage, Python FastAPI, Go distroless), layer cache invalidation simulation, image size estimator, and real best-practice linter.
3. **Kubernetes Lab** — Interactive cluster SVG (Control Plane + 3 Worker Nodes). Toggle node failure to watch pod rescheduling, scale replicas, step through Rolling Updates, and validate Deployment YAML manifests.
4. **CI/CD & Deployment Strategies** — Pipeline DAG SVG (`GitHub Actions` / `GitLab CI`) with cache, parallelism, and failure injection, plus interactive comparisons of Recreate, Rolling, Blue/Green, and Canary (10% → 50% → 100%).
5. **Permissions & `umask`** — Bidirectional 3×3 `rwx` matrix synced with octal & symbolic notation, SUID/SGID/Sticky toggles with security analysis, and true bitwise `base & ~umask` calculator.
6. **Cron Scheduler** — Real 5-field Cron parser (`*`, `*/step`, ranges, lists, named months/weekdays) with plain-English explanation and exact next 8 execution timestamps.
7. **Nginx Proxy & TLS** — Request-routing simulator accurately implementing Nginx location precedence (`=` > `^~` > `~`/`~*` > longest prefix), TLS/HSTS, rate limiting, gzip, CORS, and upstream failover.
8. **SRE & Error Budgets** — SLO downtime & failed-request budget calculator (`99%`–`99.999%`), multi-window burn rate detector (`14.4×` fast / `6×` slow), MTBF/MTTR availability math, and copyable blameless postmortem template.

## Built-in Learning Tools

- **18-Lesson Academy (`Tutorial (18)`)** — Beginner-to-expert curriculum with `localStorage` progress tracking, completion checkboxes, and direct "Open Live Lab" links.
- **Searchable Reference (`? Ref`)** — Linux, Docker, `kubectl`, `systemd`, Nginx precedence, Unix exit codes (`0`, `126`, `127`, `130`, `137`, `143`), Terraform/Ansible, and SRE formulas.
- **Keyboard Shortcuts** — `1`–`8` switch labs, `Ctrl+K` opens Quick Jump palette, `Esc` closes modals.

## Usage

Open `index.html` directly in any modern browser — no build step, server, or internet connection required.
