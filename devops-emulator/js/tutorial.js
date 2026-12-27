/* ============================================================================
   Linux & DevOps Studio — 18-Lesson Beginner-to-Expert Curriculum
   NOTE: Titles omit leading lesson numbers (the UI renders index numbers).
   ============================================================================ */
(function (global) {
  'use strict';

  const LESSONS = [
    {
      id: 1, level: 'Beginner', readTime: '4 min', labView: 'cli', labLabel: 'Linux & Docker CLI',
      title: 'Linux Basics & Filesystem Hierarchy (FHS)',
      body: `
        <p>Almost every production server, container, and Kubernetes node runs Linux. Unlike Windows drive letters, Linux uses a single rooted tree starting at <code>/</code> defined by the <strong>Filesystem Hierarchy Standard (FHS)</strong>.</p>
        <ul>
          <li><code>/etc</code> — System &amp; service configuration (<code>nginx.conf</code>, <code>fstab</code>, <code>passwd</code>).</li>
          <li><code>/var</code> — Variable runtime data: logs (<code>/var/log</code>), databases, container layers (<code>/var/lib/docker</code>).</li>
          <li><code>/usr/bin</code> &amp; <code>/usr/local/bin</code> — Installed user and admin binaries.</li>
          <li><code>/proc</code> &amp; <code>/sys</code> — Virtual kernel filesystems exposing live CPU, PIDs, memory, and tunables.</li>
          <li><code>/tmp</code> — Ephemeral scratch space (sticky bit <code>1777</code> prevents deleting others' files).</li>
        </ul>
        <pre>ls -la /etc/nginx
df -h                 # mounted filesystems &amp; usage
free -h               # memory, buffers/cache &amp; swap</pre>
      `,
    },
    {
      id: 2, level: 'Beginner', readTime: '5 min', labView: 'cli', labLabel: 'Linux & Docker CLI',
      title: 'Shell Scripting & Exit Codes',
      body: `
        <p>Automation begins with defensive shell scripting. Every command exits with an integer status code stored in <code>$?</code>: <strong>0 means success</strong>, and non-zero (1–255) signals failure.</p>
        <pre>#!/usr/bin/env bash
set -euo pipefail   # exit on err, unset vars, failed pipes

config="/etc/nginx/nginx.conf"
if [[ ! -r "$config" ]]; then
  echo "Missing config: $config" >&amp;2
  exit 1
fi</pre>
        <ul>
          <li><strong>Exit 126 / 127:</strong> Not executable (missing <code>+x</code>) / command not found in <code>$PATH</code>.</li>
          <li><strong>Exit 137 (128+9):</strong> Killed by <code>SIGKILL</code> — in containers/K8s, suspect the <strong>OOMKiller</strong> first!</li>
          <li><strong>Exit 143 (128+15):</strong> Graceful <code>SIGTERM</code> shutdown request from <code>docker stop</code> or pod eviction.</li>
        </ul>
      `,
    },
    {
      id: 3, level: 'Beginner', readTime: '5 min', labView: 'perms', labLabel: 'Permissions & umask',
      title: 'Users, Permissions (chmod, umask & SUID)',
      body: `
        <p>Linux access control assigns every file an <strong>owner</strong>, a <strong>group</strong>, and <strong>other</strong>, each with <code>r</code> (4), <code>w</code> (2), and <code>x</code> (1) bits. Octal notation sums those bits per triad — e.g. <code>0755</code> is <code>rwxr-xr-x</code>.</p>
        <ul>
          <li><strong>Special bits (4th leading digit):</strong> <code>SUID (4)</code> executes as the file's owner (e.g. <code>/usr/bin/passwd</code>), <code>SGID (2)</code> inherits group on directories, <code>Sticky (1)</code> lets only the owner delete files in shared folders like <code>/tmp</code>.</li>
          <li><strong>Bitwise <code>umask</code>:</strong> New files start from base <code>0666</code> (no execute by default) and directories from <code>0777</code>. Effective permissions are calculated with <strong>bitwise AND NOT</strong>: <code>base &amp; ~umask</code> — <em>not</em> subtraction! For example, <code>umask 0033</code> yields files <code>0644</code> (<code>666 &amp; ~033 = 644</code>), not <code>633</code>!</li>
        </ul>
        <p>Try toggling bits and testing <code>umask 0022</code>, <code>0027</code>, and <code>0033</code> live in the <strong>Permissions &amp; umask</strong> lab.</p>
      `,
    },
    {
      id: 4, level: 'Beginner', readTime: '5 min', labView: 'cli', labLabel: 'Linux & Docker CLI',
      title: 'Processes, systemd & journalctl',
      body: `
        <p>On modern Linux distributions, <strong>systemd (PID 1)</strong> manages services, sockets, timers, and boot ordering. Unit files live in <code>/etc/systemd/system/</code> and define restart policies, dependencies, and resource limits.</p>
        <pre>systemctl status nginx
systemctl reload nginx            # graceful config reload
journalctl -u nginx -f --since "5 min ago"
ps aux --sort=-%cpu | head -n 10</pre>
        <ul>
          <li>Prefer <code>reload</code> (sends <code>SIGHUP</code>) over <code>restart</code> when changing nginx configs to avoid dropping active client connections.</li>
          <li>Use <code>systemd-analyze blame</code> to pinpoint slow startup services and <code>systemctl list-units --failed</code> during incident triage.</li>
        </ul>
      `,
    },
    {
      id: 5, level: 'Intermediate', readTime: '5 min', labView: 'nginx', labLabel: 'Nginx Proxy Lab',
      title: 'SSH, Reverse Proxies & Nginx',
      body: `
        <p>Production servers rarely expose app runtimes (Node, Python, Go) directly to the internet. An <strong>Nginx reverse proxy</strong> terminates TLS, buffers slow clients, serves static assets, applies rate limits, and load-balances across healthy upstreams.</p>
        <p><strong>Crucial Nginx <code>location</code> precedence:</strong></p>
        <ol>
          <li>Exact match <code>=</code> (fastest, stops immediately).</li>
          <li>Longest prefix match with <code>^~</code> (stops, skips regex!).</li>
          <li>Regex matches <code>~</code> (case-sensitive) and <code>~*</code> (insensitive) in <em>config file order</em>.</li>
          <li>Longest ordinary prefix match (e.g. <code>/api/</code> beats <code>/</code>).</li>
        </ol>
        <p>Always validate configs with <code>nginx -t</code> before running <code>nginx -s reload</code>.</p>
      `,
    },
    {
      id: 6, level: 'Intermediate', readTime: '4 min', labView: 'nginx', labLabel: 'Nginx Proxy Lab',
      title: 'DNS, TLS & Automated Certbot',
      body: `
        <p>Every HTTPS request resolves a hostname via DNS (<code>A</code>/<code>AAAA</code>/<code>CNAME</code>), opens a TCP/QUIC connection, and performs a <strong>TLS 1.3 handshake</strong> to verify the server's X.509 certificate and encrypt traffic.</p>
        <ul>
          <li><strong>TTL planning:</strong> Lower DNS record TTLs (e.g. 300s → 60s) 24 hours before migrating load balancers so clients switch over fast.</li>
          <li><strong>Let's Encrypt / Certbot:</strong> Uses the ACME protocol (HTTP-01 or DNS-01 challenge) to issue free 90-day certs and renew them automatically via systemd timer or cron.</li>
          <li><strong>HSTS header:</strong> <code>Strict-Transport-Security: max-age=31536000; includeSubDomains</code> prevents SSL-stripping downgrade attacks.</li>
        </ul>
      `,
    },
    {
      id: 7, level: 'Intermediate', readTime: '5 min', labView: 'cicd', labLabel: 'CI/CD Pipeline',
      title: 'Infrastructure as Code (Terraform & Ansible)',
      body: `
        <p>Clicking inside cloud consoles creates undocumented "snowflake" infrastructure. <strong>IaC</strong> declares servers, networks, databases, and IAM policies as version-controlled code.</p>
        <ul>
          <li><strong>Terraform / OpenTofu (Provisioning):</strong> Declarative desired-state engine that computes a diff (<code>plan</code>) against a remote state file (S3 + DynamoDB lock) and converges cloud APIs.</li>
          <li><strong>Ansible (Configuration):</strong> Agentless SSH-based tool for OS patching, packages, and service configuration using idempotent YAML playbooks.</li>
          <li><strong>Drift detection:</strong> Schedule periodic <code>terraform plan -detailed-exitcode</code> jobs in CI to catch out-of-band console edits.</li>
        </ul>
      `,
    },
    {
      id: 8, level: 'Intermediate', readTime: '5 min', labView: 'cli', labLabel: 'Linux & Docker CLI',
      title: 'Docker Fundamentals & Linux Namespaces',
      body: `
        <p>A container is <strong>not a lightweight VM</strong> — it is an ordinary Linux process sharing the host kernel, isolated using three kernel primitives:</p>
        <ul>
          <li><strong>Namespaces:</strong> Virtualize PIDs, network interfaces, mounts, IPC, UTS hostname, and user IDs so the process believes it owns the host.</li>
          <li><strong>cgroups v2:</strong> Enforce hard/soft CPU, memory, and I/O quotas (exceeding memory triggers exit <code>137</code> OOMKilled).</li>
          <li><strong>OverlayFS:</strong> Stacks read-only image layers beneath a thin writable copy-on-write container layer.</li>
        </ul>
        <pre>docker run -d --name api -p 8080:3000 --memory=256m node:20-alpine
docker logs -f api
docker exec -it api sh</pre>
      `,
    },
    {
      id: 9, level: 'Intermediate', readTime: '6 min', labView: 'docker', labLabel: 'Dockerfile Analyzer',
      title: 'Dockerfiles, Layer Caching & Multi-Stage Builds',
      body: `
        <p>Each <code>RUN</code>, <code>COPY</code>, and <code>ADD</code> creates a cached layer. The moment one layer changes, <strong>every layer below it is invalidated</strong> and rebuilt from scratch.</p>
        <ul>
          <li><strong>Order from least-to-most volatile:</strong> Copy <code>package.json</code> / <code>package-lock.json</code> and run <code>npm ci</code> <em>before</em> <code>COPY . .</code> so source edits reuse the cached dependency layer!</li>
          <li><strong>Multi-stage builds:</strong> Compile in a full SDK image (<code>node:20</code> or <code>golang:1.22</code>) and copy only the runtime artifacts into <code>node:20-alpine</code>, <code>gcr.io/distroless</code>, or <code>scratch</code> — cutting image size by 80–95% and shrinking attack surface.</li>
          <li><strong>Hardening:</strong> Pin image versions (never <code>:latest</code>), run as a non-root <code>USER</code>, clean apt caches in the same <code>RUN</code> layer, and define a <code>HEALTHCHECK</code>.</li>
        </ul>
      `,
    },
    {
      id: 10, level: 'Intermediate', readTime: '4 min', labView: 'docker', labLabel: 'Dockerfile Analyzer',
      title: 'Docker Compose & Container Networking',
      body: `
        <p><strong>Docker Compose</strong> wires multi-container stacks (web, API, Postgres, Redis) with a single declarative <code>compose.yaml</code>. Compose creates an isolated bridge network where containers resolve each other automatically by <strong>service name</strong> via Docker's embedded DNS (<code>127.0.0.11</code>).</p>
        <pre>services:
  api:
    build: .
    ports: ["8080:3000"]
    depends_on:
      db: { condition: service_healthy }
  db:
    image: postgres:16-alpine
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]</pre>
        <p>Remember: named volumes persist data across container rebuilds; container writable layers do not!</p>
      `,
    },
    {
      id: 11, level: 'Intermediate', readTime: '5 min', labView: 'cicd', labLabel: 'CI/CD Pipeline',
      title: 'CI/CD Pipelines & Artifact Security',
      body: `
        <p><strong>Continuous Integration (CI)</strong> validates every pull request automatically (lint, unit/integration tests, build, security scan). <strong>Continuous Delivery (CD)</strong> ships verified, immutable artifacts through staging into production.</p>
        <ul>
          <li><strong>Build once, promote everywhere:</strong> Tag container images by immutable Git SHA (e.g. <code>api:a1b2c3d</code>) — never rebuild separately for prod!</li>
          <li><strong>Speed via parallelism &amp; caching:</strong> Run linting, tests, and SAST in parallel; cache dependency directories and Docker BuildKit layers.</li>
          <li><strong>Security gates:</strong> Scan images for CVEs (Trivy/Grype), check secrets (gitleaks), and sign artifacts (Sigstore Cosign) before promoting.</li>
        </ul>
      `,
    },
    {
      id: 12, level: 'Advanced', readTime: '5 min', labView: 'cicd', labLabel: 'Deployment Strategies',
      title: 'Deployment Strategies: Blue/Green, Canary & Flags',
      body: `
        <p>Shipping code safely is about <strong>minimizing blast radius</strong> and keeping rollback instant:</p>
        <ul>
          <li><strong>Recreate:</strong> Stop all v1 pods, then start v2. Causes downtime — fine only for dev or stateful single-writer migrations.</li>
          <li><strong>Rolling Update:</strong> Replace pods incrementally (<code>maxSurge</code> / <code>maxUnavailable</code>). Zero downtime, low extra cost, but v1 &amp; v2 briefly coexist (API/DB must be backward-compatible!).</li>
          <li><strong>Blue/Green:</strong> Run a full duplicate Green fleet, smoke-test it, then flip the load balancer atomically. Instant rollback, 2× peak compute cost.</li>
          <li><strong>Canary:</strong> Route 5–10% → 50% → 100% of real traffic while watching SLO error rates and p99 latency.</li>
        </ul>
      `,
    },
    {
      id: 13, level: 'Advanced', readTime: '6 min', labView: 'k8s', labLabel: 'Kubernetes Lab',
      title: 'Kubernetes Architecture & Core Objects',
      body: `
        <p>Kubernetes orchestrates containers declaratively through a <strong>reconciliation loop</strong>: controllers continuously drive actual cluster state toward your YAML desired state.</p>
        <ul>
          <li><strong>Control Plane:</strong> <code>kube-apiserver</code> (single REST front door), <code>etcd</code> (Raft-backed KV store of cluster state), <code>kube-scheduler</code> (assigns pods to nodes), and <code>kube-controller-manager</code>.</li>
          <li><strong>Worker Nodes:</strong> <code>kubelet</code> (runs pods via containerd), <code>kube-proxy</code> (maintains Service iptables/IPVS rules), and pods (one or more tightly coupled containers sharing network/IP).</li>
          <li><strong>Workload hierarchy:</strong> <code>Deployment</code> → manages <code>ReplicaSet</code>s → manages ephemeral <code>Pod</code>s.</li>
        </ul>
      `,
    },
    {
      id: 14, level: 'Advanced', readTime: '5 min', labView: 'k8s', labLabel: 'Kubernetes Lab',
      title: 'K8s Services, Ingress, ConfigMaps & Secrets',
      body: `
        <p>Pod IPs change every time a pod restarts. Kubernetes decouples networking and configuration with stable abstractions:</p>
        <ul>
          <li><strong>Services:</strong> <code>ClusterIP</code> (internal virtual IP), <code>NodePort</code> (static port on every node), and <code>LoadBalancer</code> (provisions cloud L4 LB). Services match pods strictly by <strong>label selectors</strong> — a typo yields zero endpoints!</li>
          <li><strong>Ingress / Gateway API:</strong> L7 HTTP(S) routing by hostname, path, and TLS termination.</li>
          <li><strong>ConfigMaps &amp; Secrets:</strong> Decouple config from container images. Remember: K8s Secrets are only <em>base64-encoded</em> by default — enable etcd encryption at rest or use External Secrets / Vault!</li>
        </ul>
      `,
    },
    {
      id: 15, level: 'Advanced', readTime: '6 min', labView: 'k8s', labLabel: 'Kubernetes Lab',
      title: 'K8s Scheduling, Probes & Autoscaling (HPA)',
      body: `
        <p>Reliable cluster scheduling relies on accurate resource sizing and health probes:</p>
        <ul>
          <li><strong>Requests vs Limits:</strong> <code>requests</code> guide the scheduler; exceeding CPU <code>limits</code> throttles the container, while exceeding memory <code>limits</code> kills it (<code>OOMKilled</code> / exit 137).</li>
          <li><strong>Three Probes:</strong> <code>startupProbe</code> (protects slow booting apps), <code>readinessProbe</code> (removes pod from Service endpoints when unhealthy), and <code>livenessProbe</code> (restarts deadlocked containers).</li>
          <li><strong>HPA &amp; Affinity:</strong> Horizontal Pod Autoscaler scales replicas using CPU/RAM/custom metrics; use <code>topologySpreadConstraints</code> so replicas span multiple Availability Zones.</li>
        </ul>
      `,
    },
    {
      id: 16, level: 'Advanced', readTime: '5 min', labView: 'sre', labLabel: 'SRE & SLO Lab',
      title: 'Observability: Metrics, Logs & Distributed Traces',
      body: `
        <p>Monitoring asks <em>"is it broken?"</em>; <strong>observability</strong> lets you ask arbitrary new questions about <em>why</em> an unfamiliar failure occurred using three correlated pillars:</p>
        <ul>
          <li><strong>Metrics (Prometheus + Grafana):</strong> Low-cardinality time-series counters, gauges, and histograms (p50/p95/p99). Ideal for dashboards and alerting (RED: Rate, Errors, Duration).</li>
          <li><strong>Logs (Loki / ELK):</strong> Structured JSON events with <code>trace_id</code>, <code>user_id</code>, and severity for deep root-cause inspection.</li>
          <li><strong>Traces (OpenTelemetry / Jaeger):</strong> End-to-end waterfall spans tracking a single request across microservices, caches, and SQL queries.</li>
        </ul>
      `,
    },
    {
      id: 17, level: 'Expert', readTime: '6 min', labView: 'sre', labLabel: 'SRE & SLO Lab',
      title: 'SRE, SLOs, Error Budgets & On-Call Alerting',
      body: `
        <p><strong>Site Reliability Engineering</strong> turns reliability from a vague wish into measurable engineering math:</p>
        <ul>
          <li><strong>SLI:</strong> Measured ratio of good events over valid events (e.g. HTTP 2xx–4xx under 250ms).</li>
          <li><strong>SLO:</strong> Target over a rolling window (e.g. <strong>99.9% over 30 days</strong> = <strong>43.2 min</strong> error budget). 100% is the wrong target because it prevents shipping change!</li>
          <li><strong>Multi-Window Burn Rate Alerts:</strong> Page immediately on <code>14.4×</code> burn (consumes 2% of 30d budget in 1h) confirmed over a short window (5m) to eliminate alert fatigue.</li>
          <li><strong>Blameless Postmortems:</strong> Focus on systemic fixes, detection gaps, and runbooks — never individual blame.</li>
        </ul>
      `,
    },
    {
      id: 18, level: 'Expert', readTime: '5 min', labView: 'cron', labLabel: 'Cron Scheduler Lab',
      title: 'DevSecOps, Supply Chain & Cloud FinOps',
      body: `
        <p>Senior DevOps engineers protect both <strong>security posture</strong> and <strong>cloud unit economics</strong> by shifting checks left into CI/CD and automation:</p>
        <ul>
          <li><strong>Supply Chain Security:</strong> Generate SBOMs (CycloneDX/SPDX), pin GitHub Actions to full commit SHAs, enforce SLSA provenance, and run containers read-only with dropped Linux capabilities (<code>ALL</code>).</li>
          <li><strong>Zero-Trust &amp; Least Privilege:</strong> Short-lived OIDC tokens instead of static long-lived cloud keys; automated secret rotation; network policies blocking unneeded east-west traffic.</li>
          <li><strong>FinOps &amp; Scheduled Hygiene:</strong> Right-size K8s requests/limits, use Spot/Preemptible nodes for stateless jobs, and schedule automated cleanup/scale-down cron jobs for non-prod environments overnight!</li>
        </ul>
      `,
    },
  ];

  global.DEVOPS_TUTORIAL = { LESSONS };
})(window);
