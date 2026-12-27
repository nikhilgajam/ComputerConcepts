# System Design Studio — Distributed Systems & Cloud Architecture Lab

A zero-dependency, offline-first interactive workbench for learning distributed systems and cloud architecture from beginner fundamentals to expert consensus and resilience. Opens directly via `file://` (`index.html`).

## 9 Interactive Labs
1. **Capacity Estimator** — Back-of-the-envelope QPS, bandwidth (MB/s & Gbps), daily/annual/retention storage, 80/20 cache RAM, and server fleet sizing with 5 presets (`URL Shortener`, `X/Twitter Feed`, `WhatsApp Chat`, `YouTube Video`, `Uber Location`).
2. **Consistent Hashing Ring** — Adjustable virtual nodes (`1–16`), add/remove servers and custom keys, exact `% keys moved` vs naive `hash % N`, and load-skew metrics.
3. **Rate Limiter Lab (5 Algorithms)** — Interactive Token Bucket, Leaky Bucket, Fixed Window Counter, Sliding Window Log, and Sliding Window Counter with live `200 OK` vs `429` timeline chart and trade-off matrix.
4. **Load Balancer & Health Check Lab** — Round Robin, Smooth Weighted Round Robin, Least Connections, and IP Hash with editable client IP, server weight tuning, draining, and live failover toggles.
5. **Caching Strategies & Eviction Lab** — LRU & LFU simulator (capacity `3–6`) plus interactive flow stepper for `Cache-Aside`, `Read-Through`, `Write-Through`, and `Write-Back`, with stampede mitigation notes.
6. **Event Streaming & Kafka Topic Lab** — 3/4-partition topic, key-hashed or round-robin publishing, consumer group rebalancing, offset/lag tracking, and poison-message Dead Letter Queue (DLQ) routing.
7. **CAP, PACELC & Raft Quorum Lab** — 5-node interactive cluster with crash toggles, leader elections, `2 vs 3` network partition (split-brain protection), and Dynamo-style `N / W / R` quorum calculator.
8. **Resilience: Circuit Breaker & Backoff Lab** — Interactive `CLOSED → OPEN → HALF-OPEN` state machine SVG plus Exponential Backoff + Full Jitter scatter/bar comparison across 5 concurrent retrying clients.
9. **Real-World Architecture Blueprints** — 6 custom SVG case studies (`URL Shortener`, `Distributed Rate Limiter`, `Real-Time Chat`, `News Feed`, `Payments Saga`, `Search Typeahead`).

## Modals & Shortcuts
- **`Ctrl+K` Quick Jump** — Search labs, blueprints, reference sheet, and tutorial lessons.
- **`? Ref`** — Searchable Latency Numbers, SLA table, Storage Matrix, API Protocols, and Patterns Glossary.
- **`Tutorial (18)`** — 18 beginner-to-expert lessons with `localStorage`-persisted progress tracking and direct "Open Live Lab" buttons.
- **Keys `1`–`9`** switch labs; **`Esc`** closes any open modal.

## Architecture
- `index.html` — Workspace shell, 9 lab views, and modals (reuses `../dbms-emulator/css/styles.css`).
- `js/engines.js` — Pure simulation engines (`window.SysEngines`).
- `js/reference.js` — Searchable reference database (`window.SYS_REFERENCE`).
- `js/tutorial.js` — 18-lesson curriculum (`window.SYS_TUTORIAL`).
- `js/app.js` — UI wiring, dynamic SVG renderers, modals, and keyboard shortcuts.
