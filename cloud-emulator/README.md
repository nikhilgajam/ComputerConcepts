# Cloud & Observability Studio

A zero-dependency, 100% offline (`file://`) interactive workbench for learning and practicing modern cloud architecture, IAM security, VPC networking, distributed tracing, PromQL metrics, SLO alerting, disaster recovery, and FinOps.

## Labs Included

1. **IAM Policy JSON Evaluator** — AWS-accurate policy evaluation (`Explicit Deny > Explicit Allow > Implicit Deny`) with `*`/`?` wildcards, ARNs, CIDR IP conditions, MFA checks, and Permissions Boundaries.
2. **VPC, Subnets, Route Tables & SG vs NACL Designer** — Interactive 2-AZ network SVG, CIDR overlap checker, Longest-Prefix Match (LPM) route lookup, packet tracer, and stateful Security Group vs stateless NACL evaluator.
3. **OpenTelemetry Distributed Tracing Waterfall** — Multi-service span waterfall SVG, critical-path highlighting, W3C `traceparent` header decoder, and 4 realistic scenarios (Healthy Checkout, N+1 DB Query, Retry Storm, Slow Timeout).
4. **Prometheus / PromQL Query Playground** — 60-minute in-memory time-series store supporting label matchers (`=`, `!=`, `=~`, `!~`), `rate()`, `irate()`, `increase()`, `sum`/`avg`/`max` with `by()`, `histogram_quantile()`, and ratio arithmetic with live SVG charts.
5. **Alerting, SLO Burn Rate & Alert Fatigue Lab** — Compares noisy static threshold alerts against multi-window multi-burn-rate SLO alerting (`14.4×` fast burn, `6×` medium burn, `3×` ticket) with PagerDuty routing decisions.
6. **Cloud Service Mapper** — Filterable/searchable equivalence matrix across AWS, GCP, Azure, and open-source alternatives with architecture tradeoffs and lock-in ratings.
7. **Multi-Region HA, DR & Failover Simulator** — Backup & Restore, Pilot Light, Warm Standby, and Active-Active comparator with simulated regional outage failover and Series vs Parallel Composite SLA calculator.
8. **Cloud FinOps & Cost Estimator** — Monthly cloud bill calculator covering compute pricing models (On-Demand / RI / Spot), Multi-AZ DBs, object storage tiers, NAT/Cross-AZ/Internet egress traps, load balancers, and log ingestion with live optimization recommendations.

## Curriculum & Quick Tools

- **Tutorial (18 Lessons)** — Beginner-to-expert lessons with `localStorage` progress tracking and one-click "Open Live Lab" buttons.
- **Quick Reference (`?`)** — Searchable cheat sheet covering cloud glossaries, IAM evaluation flow, W3C Trace Context, PromQL, Golden Signals, RED/USE, Well-Architected pillars, Composite SLA math, and egress traps.
- **Quick Jump (`Ctrl+K`)** — Jump directly to any lab, lesson, or reference entry.
- **Keyboard Shortcuts** — `1`–`8` switch labs, `Ctrl+K` Quick Jump, `?` Reference, `Esc` closes modals.

## Usage

Open `index.html` directly in any modern browser—no build step, server, or external network access required.
