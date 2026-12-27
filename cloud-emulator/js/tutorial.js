/* ============================================================================
   Cloud & Observability Studio — 18-Lesson Beginner-to-Expert Curriculum
   Note: No leading numbers in title strings; no quizzes.
   ============================================================================ */
(function (global) {
  'use strict';

  global.CLOUD_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'mapper', labLabel: 'Open Cloud Service Mapper',
      title: 'Cloud Computing Fundamentals (IaaS, PaaS, SaaS & Shared Responsibility)',
      body: `
        <p>Cloud computing replaces buying and racking physical servers (CapEx) with elastic, API-driven infrastructure billed by usage (OpEx). Understanding the service tiers helps you avoid over-managing boilerplate—or surrendering control you actually need.</p>
        <h4>Service Models</h4>
        <ul>
          <li><strong>IaaS (Infrastructure as a Service):</strong> Virtual machines, raw storage, VPCs (EC2, Compute Engine, Azure VMs). Maximum OS control, highest patching burden.</li>
          <li><strong>PaaS (Platform as a Service):</strong> Managed runtimes &amp; databases (RDS, Cloud Run, App Service). Provider handles OS patching, failover, and backups.</li>
          <li><strong>SaaS (Software as a Service):</strong> Finished applications (Google Workspace, Datadog, GitHub). You manage users, permissions, and data.</li>
        </ul>
        <pre>Shared Responsibility Model
Security OF the Cloud  → Provider: Data centers, cooling, physical network, hypervisor
Security IN the Cloud  → Customer: IAM policies, Security Groups, encryption, app code</pre>
        <p>Explore the <strong>Cloud Service Mapper</strong> to compare AWS, GCP, Azure, and open-source alternatives across every service tier.</p>`
    },
    {
      id: 2, level: 'Beginner', est: '6 min', labView: 'ha', labLabel: 'Open Multi-Region HA Lab',
      title: 'Regions, Availability Zones & Fault Domains',
      body: `
        <p>Cloud providers organize physical data centers to isolate blast radius while keeping latency low enough for synchronous database replication.</p>
        <ul>
          <li><strong>Region:</strong> A distinct geographic area (e.g., <code>us-east-1</code>, <code>eu-central-1</code>) chosen for user latency, data residency laws, and pricing.</li>
          <li><strong>Availability Zone (AZ):</strong> One or more discrete data centers with independent power, cooling, and networking, connected by high-bandwidth fiber (&lt;2 ms RTT).</li>
          <li><strong>Edge / PoP:</strong> Hundreds of smaller locations worldwide serving DNS, CDN cache hits, TLS termination, and DDoS mitigation close to users.</li>
        </ul>
        <div class="callout warn"><strong>Important:</strong> AZ names are randomized per account in AWS (your <code>us-east-1a</code> may be another customer's <code>us-east-1c</code>). Use Zone IDs (<code>use1-az1</code>) when coordinating across accounts.</div>`
    },
    {
      id: 3, level: 'Beginner', est: '7 min', labView: 'finops', labLabel: 'Open FinOps Estimator',
      title: 'Compute Options: VMs, Containers, Serverless & Edge',
      body: `
        <p>Picking the right compute abstraction balances startup latency, cost at idle, operational effort, and hardware control.</p>
        <ul>
          <li><strong>Virtual Machines (EC2 / GCE / VMs):</strong> Predictable, long-running workloads, custom kernels, GPUs. Eligible for Savings Plans / Reserved discounts (30–55%) and Spot (up to 70–90% off).</li>
          <li><strong>Managed Containers (ECS / EKS / GKE):</strong> Portable microservices with fast scheduling, resource limits, and rich sidecar ecosystems.</li>
          <li><strong>Serverless Functions &amp; Containers (Lambda / Cloud Run):</strong> Pay-per-millisecond and scale to zero for spiky APIs, webhooks, and event workers. Watch cold starts and max execution timeouts.</li>
          <li><strong>Edge Compute (CloudFront Functions / Workers):</strong> Sub-millisecond header rewrites, auth checks, and A/B routing right at the CDN edge.</li>
        </ul>
        <p>Use the <strong>FinOps Cost Estimator</strong> to compare On-Demand vs Reserved vs Spot pricing on live compute workloads.</p>`
    },
    {
      id: 4, level: 'Beginner', est: '8 min', labView: 'vpc', labLabel: 'Open VPC & Routing Designer',
      title: 'Cloud Networking: VPC, Subnets, IGW, NAT & Peering',
      body: `
        <p>A <strong>Virtual Private Cloud (VPC)</strong> is an isolated software-defined network inside a cloud provider. You carve its CIDR block (e.g., <code>10.0.0.0/16</code>) into smaller non-overlapping subnets across Availability Zones.</p>
        <ul>
          <li><strong>Public Subnet:</strong> Route table sends <code>0.0.0.0/0</code> to an <strong>Internet Gateway (IGW)</strong>. Hosts load balancers, bastions, and NAT Gateways.</li>
          <li><strong>Private Subnet:</strong> No direct inbound route from the internet. Outbound downloads traverse a <strong>NAT Gateway</strong> (or free <strong>VPC Endpoint</strong> for S3/DynamoDB).</li>
          <li><strong>Longest-Prefix Match (LPM):</strong> Routers always pick the matching destination CIDR with the largest prefix (<code>/24</code> beats <code>/16</code>, which beats <code>/0</code>).</li>
          <li><strong>Peering vs Transit Gateway:</strong> Peering links two VPCs point-to-point (non-transitive); Transit Gateway acts as a regional hub for dozens of VPCs.</li>
        </ul>
        <p>Trace live packets from the internet through ALB → App → RDS and S3 Gateway Endpoints inside the <strong>VPC Designer</strong>.</p>`
    },
    {
      id: 5, level: 'Intermediate', est: '7 min', labView: 'vpc', labLabel: 'Test SG vs NACL Rules',
      title: 'Security Groups, NACLs & Zero Trust Cloud Perimeter',
      body: `
        <p>Defense-in-depth combines layered virtual firewalls so a single misconfiguration does not expose your database to the public internet.</p>
        <ul>
          <li><strong>Security Group (Stateful):</strong> Attached to a network interface (ENI/instance). Contains <em>Allow</em> rules only. Return traffic for an established flow is automatically permitted—even with restrictive outbound rules.</li>
          <li><strong>Network ACL (Stateless):</strong> Attached to a subnet. Supports both <em>Allow</em> and <em>Deny</em> rules evaluated in ascending rule number order. Return packets require explicit outbound permission to ephemeral ports (<code>1024–65535</code>).</li>
          <li><strong>Zero Trust Shift:</strong> Never trust an IP merely because it sits inside the VPC. Combine network segmentation with mutual TLS (mTLS), short-lived identity tokens, and per-request authorization.</li>
        </ul>`
    },
    {
      id: 6, level: 'Intermediate', est: '9 min', labView: 'iam', labLabel: 'Open IAM Policy Evaluator',
      title: 'IAM Policies, Least Privilege & Federation (OIDC/STS)',
      body: `
        <p>Identity and Access Management (IAM) is the true perimeter of modern cloud infrastructure. Cloud APIs authorize every single call—creating VMs, reading S3 objects, decrypting KMS keys—through JSON policy documents.</p>
        <pre>Exact Evaluation Order (AWS):
1. Default = IMPLICIT DENY
2. If ANY Explicit Deny matches (Identity, SCP, Boundary, Resource) → DENY
3. If an Org SCP or Permissions Boundary is present, it MUST also Allow
4. At least one Identity or Resource policy must explicitly Allow
5. Otherwise → IMPLICIT DENY</pre>
        <ul>
          <li><strong>Least Privilege:</strong> Grant specific actions (<code>s3:GetObject</code>) on scoped ARNs (<code>arn:aws:s3:::prod-app/public/*</code>) rather than <code>*</code>.</li>
          <li><strong>Federation (OIDC / STS):</strong> CI/CD runners and Kubernetes pods exchange signed JWTs for short-lived STS credentials—eliminating static IAM access keys.</li>
        </ul>
        <p>Test real wildcard policies, CIDR IP conditions, and Permissions Boundaries in the <strong>IAM Policy Evaluator</strong>.</p>`
    },
    {
      id: 7, level: 'Beginner', est: '6 min', labView: 'finops', labLabel: 'Inspect Storage Tiers',
      title: 'Cloud Storage: Object, Block, File & Lifecycle Tiers',
      body: `
        <p>Choosing the wrong storage type causes both performance bottlenecks and runaway bills.</p>
        <ul>
          <li><strong>Object Storage (S3 / GCS / Blob):</strong> Flat key/value namespaces over HTTP, virtually infinite scale, 99.999999999% (11 nines) durability. Ideal for media, logs, backups, data lakes.</li>
          <li><strong>Block Storage (EBS / Persistent Disk):</strong> Low-latency virtual disks mounted to a single VM. Ideal for databases and boot volumes.</li>
          <li><strong>File Storage (EFS / Filestore / Azure Files):</strong> POSIX/NFS shared drives mounted by many compute nodes simultaneously.</li>
        </ul>
        <p><strong>Lifecycle Policies:</strong> Automatically transition aging objects from <em>Standard</em> (~$0.023/GB) → <em>Infrequent Access</em> (~$0.0125/GB) → <em>Glacier/Archive</em> (~$0.004/GB) to cut storage spend by 60–80%.</p>`
    },
    {
      id: 8, level: 'Intermediate', est: '7 min', labView: 'mapper', labLabel: 'Compare Managed DBs',
      title: 'Managed Databases, Multi-AZ & Serverless Data',
      body: `
        <p>Running stateful databases on raw VMs forces you to automate patching, WAL archiving, replica promotion, and disk scaling. Managed services offload the operational toil.</p>
        <ul>
          <li><strong>Multi-AZ Standby:</strong> Synchronous replication to a hidden standby in another AZ with automatic DNS failover (~60–120 s). Protects durability and uptime, not read throughput.</li>
          <li><strong>Read Replicas:</strong> Asynchronous replication to offload reporting and read-heavy traffic (accepting small replication lag).</li>
          <li><strong>Cloud-Native / Serverless DBs (Aurora, Spanner, Cosmos, DynamoDB):</strong> Decouple compute from distributed storage, enabling rapid replica spin-up, auto-scaling storage, and pay-per-request bursts.</li>
        </ul>`
    },
    {
      id: 9, level: 'Beginner', est: '6 min', labView: 'traces', labLabel: 'Explore Traces Lab',
      title: 'The Three Pillars of Observability (Logs, Metrics, Traces)',
      body: `
        <p>Traditional <em>monitoring</em> tells you when known failure thresholds trip. <strong>Observability</strong> lets you ask novel questions about unknown failure modes from the outside using telemetry emitted by your services.</p>
        <ul>
          <li><strong>Metrics:</strong> Compact numeric time series (counters, gauges, histograms). Cheap to store and alert on; tell you <em>that</em> something is wrong.</li>
          <li><strong>Logs:</strong> Discrete timestamped event records (ideally structured JSON). Rich payload context; tell you <em>why</em> a specific request failed.</li>
          <li><strong>Traces:</strong> End-to-end causal trees of spans across microservices. Tell you <em>where</em> latency or errors happened inside a distributed flow.</li>
        </ul>
        <p>True leverage comes from <strong>correlation</strong>: attaching <code>trace_id</code> to structured logs and exemplars to metrics so you can jump from a PromQL spike straight to the slow span and error log.</p>`
    },
    {
      id: 10, level: 'Intermediate', est: '7 min', labView: 'promql', labLabel: 'Query Metrics in PromQL',
      title: 'Golden Signals, RED & USE Methodologies',
      body: `
        <p>Instead of graphing hundreds of random server stats, structure dashboards around proven frameworks:</p>
        <ul>
          <li><strong>Four Golden Signals (Google SRE):</strong> <em>Latency</em> (separate success vs error!), <em>Traffic</em>, <em>Errors</em>, and <em>Saturation</em>.</li>
          <li><strong>RED Method (Services &amp; APIs):</strong> <em>Rate</em> (req/s), <em>Errors</em> (failed req/s), <em>Duration</em> (latency histogram).</li>
          <li><strong>USE Method (Infrastructure):</strong> For every resource (CPU, RAM, disk, NIC), measure <em>Utilization</em> (% busy), <em>Saturation</em> (queue length), and <em>Errors</em>.</li>
        </ul>
        <div class="callout ok"><strong>Rule of Thumb:</strong> Pair RED on customer-facing services with USE on the underlying hosts, pods, and databases.</div>`
    },
    {
      id: 11, level: 'Intermediate', est: '9 min', labView: 'promql', labLabel: 'Open PromQL Playground',
      title: 'Metrics, Histograms, Percentiles & PromQL',
      body: `
        <p>Prometheus scrapes numeric samples on an interval and stores them by metric name plus key/value labels. Understanding metric types prevents subtle math bugs.</p>
        <ul>
          <li><strong>Counter:</strong> Only ever increases (resets to 0 on restart). Always query with <code>rate(metric[5m])</code> or <code>increase()</code>.</li>
          <li><strong>Gauge:</strong> Goes up and down (memory usage, queue depth). Query directly or aggregate with <code>avg</code>/<code>max</code>.</li>
          <li><strong>Histogram:</strong> Tracks observations in cumulative <code>le</code> buckets plus <code>_sum</code> and <code>_count</code>. Always sum buckets by <code>(le)</code> <em>before</em> computing <code>histogram_quantile(0.95, ...)</code>—never average pre-computed percentiles!</li>
        </ul>
        <p>Avoid <strong>high-cardinality labels</strong> (such as <code>user_id</code> or <code>request_id</code>) in Prometheus—each unique label combination allocates a new time series in memory.</p>`
    },
    {
      id: 12, level: 'Intermediate', est: '6 min', labView: 'traces', labLabel: 'Inspect Span Events',
      title: 'Structured Logging, Correlation & Log Pipelines',
      body: `
        <p>Free-text logs like <code>Error charging card 123</code> are painful to parse at scale. Structured JSON logs turn every event into queryable fields.</p>
        <pre>{"ts":"2026-04-12T10:15:02Z","level":"error","service":"payment",
 "trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","span_id":"00f067aa0ba902b7",
 "order_id":"ord-8841","code":"gateway_timeout","duration_ms":1502}</pre>
        <ul>
          <li><strong>Log Pipeline:</strong> Agent (Fluent Bit / OTel Collector) → Enrich (K8s metadata, env) → Scrub PII/tokens → Route (hot search for 14d, cheap object storage archive for 1y).</li>
          <li><strong>Cost Control:</strong> Drop verbose <code>DEBUG</code> logs in production and sample repetitive health-check access logs.</li>
        </ul>`
    },
    {
      id: 13, level: 'Advanced', est: '9 min', labView: 'traces', labLabel: 'Open Trace Waterfall Lab',
      title: 'Distributed Tracing & OpenTelemetry (traceparent)',
      body: `
        <p>When a single checkout triggers 8 microservices and a message queue, <strong>OpenTelemetry (OTel)</strong> provides vendor-neutral SDKs and Collectors to stitch every operation into one causal waterfall.</p>
        <pre>W3C traceparent: 00 - 4bf92f3577b34da6a3ce929d0e0e4736 - 00f067aa0ba902b7 - 01
                 ver  trace-id (32 hex, 128-bit)        parent span (16 hex)  sampled</pre>
        <ul>
          <li><strong>Critical Path:</strong> The chain of spans directly responsible for total request latency. Optimizing a parallel span off the critical path yields zero latency improvement.</li>
          <li><strong>Classic Bugs Exposed:</strong> N+1 database queries (dozens of tiny sequential spans), retry storms (fan-out bursts), and slow synchronous downstream timeouts.</li>
          <li><strong>Sampling:</strong> Head sampling decides at entry; tail sampling buffers briefly in the OTel Collector to retain 100% of errors and high-latency outliers.</li>
        </ul>`
    },
    {
      id: 14, level: 'Advanced', est: '8 min', labView: 'alerts', labLabel: 'Open Alerting & SLO Lab',
      title: 'Effective Alerting, SLOs & Avoiding Alert Fatigue',
      body: `
        <p>Every waking page should be <strong>actionable, urgent, and symptom-based</strong>. Static threshold alerts on CPU or 5-minute error spikes flap during harmless deploys and train on-call engineers to ignore real outages.</p>
        <ul>
          <li><strong>SLI (Indicator):</strong> Measured success ratio (e.g., non-5xx requests ÷ total requests).</li>
          <li><strong>SLO (Objective):</strong> Target reliability over a window (e.g., 99.9% over 30 days → 43.2 min error budget).</li>
          <li><strong>Multi-Window Multi-Burn-Rate:</strong> Fire a P1 page only when <em>both</em> a long window (1h) and short window (5m) exceed <code>14.4×</code> burn rate (consuming 2% of monthly budget in an hour).</li>
        </ul>
        <p>Test deploy blips, fast outages, and subtle slow burns in the <strong>Alerting &amp; SLO Lab</strong> to compare noise and time-to-detect.</p>`
    },
    {
      id: 15, level: 'Advanced', est: '8 min', labView: 'ha', labLabel: 'Open Composite SLA Calculator',
      title: 'High Availability, Composite SLAs & Disaster Recovery (RTO/RPO)',
      body: `
        <p>Availability targets compound mathematically depending on whether dependencies sit in <strong>series</strong> or <strong>parallel</strong>:</p>
        <pre>Series (must ALL succeed)     : A_total = A₁ × A₂  (0.999 × 0.999 = 0.998001)
Parallel (failover redundant) : A_total = 1 - (1 - A₁)(1 - A₂)  (= 0.999999)</pre>
        <ul>
          <li><strong>RPO (Recovery Point Objective):</strong> Maximum acceptable <em>data loss</em> measured in time (e.g., 5 min of transactions).</li>
          <li><strong>RTO (Recovery Time Objective):</strong> Maximum acceptable <em>downtime</em> to restore service.</li>
        </ul>
        <p>The four DR tiers trade cost for speed: <strong>Backup &amp; Restore</strong> (hours) → <strong>Pilot Light</strong> (10s of min) → <strong>Warm Standby</strong> (minutes) → <strong>Multi-Site Active-Active</strong> (near zero).</p>`
    },
    {
      id: 16, level: 'Advanced', est: '7 min', labView: 'ha', labLabel: 'Simulate Region Outage',
      title: 'Multi-Region Architectures & Global Traffic Routing',
      body: `
        <p>Scaling beyond a single region introduces hard physics (speed of light) and distributed-state consistency tradeoffs.</p>
        <ul>
          <li><strong>DNS Failover (Route 53 / Cloud DNS):</strong> Health checks detect regional failure and withdraw unhealthy records. Keep TTLs balanced (30–60s) and watch stale client DNS caches.</li>
          <li><strong>Anycast Edge Routing (Global Accelerator / Cloud Armor):</strong> Routes traffic onto the provider's private backbone with instant BGP failover—no client DNS cache wait.</li>
          <li><strong>Data Replication:</strong> Synchronous cross-region writes add 50–150 ms RTT per commit; asynchronous replication keeps writes fast while risking small RPO data loss during hard failures.</li>
        </ul>
        <p>Trigger a simulated <code>us-east-1</code> outage in the <strong>Multi-Region HA Lab</strong> to compare failover behavior across all four DR tiers.</p>`
    },
    {
      id: 17, level: 'Expert', est: '7 min', labView: 'iam', labLabel: 'Audit Guardrail Policy',
      title: 'Cloud Security Posture, Secrets & KMS Encryption',
      body: `
        <p>Mature cloud security automates guardrails so engineering teams can move fast safely without relying on manual ticket reviews.</p>
        <ul>
          <li><strong>Preventive Guardrails:</strong> Organization SCPs and IAM Permissions Boundaries block dangerous actions (disabling CloudTrail, making S3 buckets public, leaving approved regions).</li>
          <li><strong>KMS &amp; Envelope Encryption:</strong> Services generate a fast local Data Key to encrypt payloads and ask KMS to encrypt only the Data Key under a customer-managed key (CMK) with audited rotation.</li>
          <li><strong>Secrets Management:</strong> Store DB passwords and API tokens in Secrets Manager / Vault with automatic rotation and runtime injection—never in Git, Docker layers, or plain env files.</li>
          <li><strong>CSPM &amp; Audit Logs:</strong> Centralize CloudTrail / Audit Logs in an immutable, separate security account with alerting on root usage or IAM escalation.</li>
        </ul>`
    },
    {
      id: 18, level: 'Expert', est: '8 min', labView: 'finops', labLabel: 'Optimize Bill in FinOps Lab',
      title: 'FinOps, Egress Economics & Cost Optimization',
      body: `
        <p><strong>FinOps</strong> aligns engineering, finance, and product teams around unit economics (e.g., cloud cost per 1,000 orders) rather than blindly cutting servers.</p>
        <ul>
          <li><strong>Rate Optimization:</strong> Cover steady baseline compute with 1–3yr Savings Plans / Reserved Instances (30–55% off) and run fault-tolerant batch/stateless workers on Spot (up to 70% off).</li>
          <li><strong>Hidden Egress Traps:</strong> Private instances downloading from S3 through a NAT Gateway incur unnecessary per-GB charges—attach a free <strong>Gateway VPC Endpoint</strong>. Minimize chatty cross-AZ microservice hops and serve static assets through a CDN.</li>
          <li><strong>Storage &amp; Telemetry Hygiene:</strong> Automate S3 lifecycle tiering, delete orphaned disks/snapshots, and control observability ingestion with log filtering and metric cardinality budgets.</li>
        </ul>
        <p>Experiment with live optimization levers inside the <strong>FinOps Cost Estimator</strong> to watch your monthly bill and recommendations update instantly.</p>`
    }
  ];
})(window);
