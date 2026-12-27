/* ============================================================================
   Cloud & Observability Studio — Searchable Reference Cheat Sheet
   ============================================================================ */
(function (global) {
  'use strict';

  global.CLOUD_REFERENCE = [
    {
      cat: 'Cloud Glossary',
      title: 'IaaS vs PaaS vs SaaS (Shared Responsibility)',
      code: 'On-Prem : You manage Hardware → OS → Runtime → Data\nIaaS    : Cloud manages HW/Hypervisor | You manage OS → App → Data\nPaaS    : Cloud manages HW → Runtime | You manage App & Data\nSaaS    : Cloud manages Stack | You manage Users, Config & Data',
      notes: 'Security OF the cloud belongs to the provider (physical data centers, hypervisors, network fabric). Security IN the cloud (IAM, SG rules, encryption, patching VMs) belongs to you.'
    },
    {
      cat: 'Cloud Glossary',
      title: 'AWS / GCP / Azure Core Terminology',
      code: 'AWS Account      ↔ GCP Project         ↔ Azure Subscription\nAWS IAM Role     ↔ GCP Service Account ↔ Azure Managed Identity\nAWS VPC          ↔ GCP VPC (Global)    ↔ Azure VNet\nAWS S3 Bucket    ↔ GCP Cloud Storage   ↔ Azure Blob Storage\nAWS Route 53     ↔ GCP Cloud DNS       ↔ Azure DNS',
      notes: 'Key architectural quirk: AWS VPCs and Azure VNets are regional, while GCP VPCs are global with regional subnets.'
    },
    {
      cat: 'Cloud Glossary',
      title: 'Availability Zone (AZ) vs Region vs Edge',
      code: 'Region : Geographic cluster of ≥3 isolated Availability Zones\nAZ     : Independent power, cooling, and flood plain (<2 ms RTT)\nEdge   : Global PoP for CDN caching, DNS & DDoS scrubbing',
      notes: 'Single-AZ protects against server failure; Multi-AZ protects against data center failure; Multi-Region protects against regional disasters.'
    },
    {
      cat: 'IAM Flow',
      title: 'IAM Policy Evaluation Order (AWS-Accurate)',
      code: '1. Start with IMPLICIT DENY (default)\n2. Evaluate Explicit Deny in SCP / Boundary / Identity / Resource Policy\n   → If ANY Explicit Deny matches: FINAL = EXPLICIT DENY\n3. Check Org SCP (must Allow if present)\n4. Check Resource-based Policy / Identity Policy (must Allow)\n5. Check Permissions Boundary (must Allow if attached)\n6. Otherwise: FINAL = IMPLICIT DENY',
      notes: 'One single Explicit Deny overrides 100 Allow statements including Action: "*" / Resource: "*".'
    },
    {
      cat: 'IAM Flow',
      title: 'ARN Structure & Wildcards',
      code: 'arn:partition:service:region:account-id:resource-type/resource-id\nExample: arn:aws:s3:::prod-analytics-bucket/logs/*\nWildcards: * matches 0+ chars | ? matches exactly 1 char',
      notes: 'S3 bucket-level actions (ListBucket) need the bucket ARN without /*; object-level actions (GetObject, PutObject) need bucket/*.'
    },
    {
      cat: 'IAM Flow',
      title: 'Workload Federation (STS & OIDC)',
      code: 'GitHub Actions / K8s Pod → Presents signed OIDC JWT\n  → Cloud STS verifies trust policy & audience\n  → Returns short-lived temp creds (15m–1h) instead of static keys',
      notes: 'Never bake long-lived access keys into CI/CD secrets or container images. Prefer IAM Roles + STS AssumeRoleWithWebIdentity.'
    },
    {
      cat: 'Networking',
      title: 'Longest-Prefix Match (LPM) Routing',
      code: '10.0.0.0/16      → local             (VPC intra-traffic)\n10.0.21.0/24     → local             (More specific than /16)\npl-63a5400a (S3) → vpce-0abc123      (Gateway Endpoint, free!)\n0.0.0.0/0        → nat-0def456 / igw (Default route)',
      notes: 'Routers always pick the matching destination CIDR with the highest prefix length (/32 > /24 > /16 > /0).'
    },
    {
      cat: 'Networking',
      title: 'Security Groups vs NACLs',
      code: 'Security Group : ENI/Instance level | STATEFUL  | Allow-only\nNACL           : Subnet level       | STATELESS | Allow + Deny\n                 (Rules evaluated in ascending rule # order)',
      notes: 'Because NACLs are stateless, outbound traffic to ephemeral ports (1024–65535) must be explicitly allowed for response packets.'
    },
    {
      cat: 'Networking',
      title: 'AWS Reserved IPs per Subnet',
      code: '.0   Network address\n.1   VPC router\n.2   DNS server (AmazonProvidedDNS)\n.3   Reserved for future use\n.255 Broadcast (unused in VPC, still reserved)',
      notes: 'A /24 subnet has 256 total IPs, leaving 251 usable IPs in AWS (252 in GCP).'
    },
    {
      cat: 'Trace Context',
      title: 'W3C traceparent Header Format',
      code: 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01\n             │  │                                │                └─ flags (01=sampled)\n             │  │                                └─ parent-id (16 hex = 64-bit)\n             │  └─ trace-id (32 hex = 128-bit, non-zero)\n             └─ version (00)',
      notes: 'Propagate traceparent (and optional tracestate) across HTTP, gRPC, and Kafka message headers to link distributed spans.'
    },
    {
      cat: 'Trace Context',
      title: 'OpenTelemetry Sampling Strategies',
      code: 'Head-based : Decision made at root span (cheap, simple, e.g. 5%)\nTail-based : Buffered in OTel Collector; keep 100% of errors\n             & slow traces (p99+) plus 1% of healthy traffic',
      notes: 'Tail sampling avoids dropping rare 500 errors or high-latency outliers, at the cost of Collector memory.'
    },
    {
      cat: 'PromQL',
      title: 'Counter Rate & Error Ratio',
      code: 'rate(http_requests_total{job="api"}[5m])\nincrease(http_requests_total[1h])\n\n# Error rate %\n100 * sum(rate(http_requests_total{status=~"5.."}[5m]))\n    / sum(rate(http_requests_total[5m]))',
      notes: 'Always apply rate() or irate() to Counters — never plot raw counter totals directly. rate() automatically handles counter resets on pod restart.'
    },
    {
      cat: 'PromQL',
      title: 'Histogram Percentiles (p50 / p95 / p99)',
      code: 'histogram_quantile(\n  0.95,\n  sum by (le) (rate(http_request_duration_seconds_bucket[5m]))\n)',
      notes: 'NEVER average pre-computed percentiles across pods. Always aggregate cumulative _bucket counters with sum by (le) first, then call histogram_quantile().'
    },
    {
      cat: 'PromQL',
      title: 'Aggregation Operators & Label Matching',
      code: '=   Exact match        !=  Not equal\n=~  Regex match (RE2)  !~  Regex not match\nsum by (route) (...)   Keep only route label\navg without (instance) Drop instance label',
      notes: 'High-cardinality labels (user_id, request_id, email) explode TSDB memory — keep those in logs or traces, never in Prometheus labels.'
    },
    {
      cat: 'Observability',
      title: 'Four Golden Signals (Google SRE)',
      code: 'Latency    : Time to serve requests (split success vs error!)\nTraffic    : Demand on the system (req/s, msg/s, bps)\nErrors     : Rate of failed requests (5xx, timeouts, wrong payload)\nSaturation : How full the system is (CPU, RAM, DB conns, queue depth)',
      notes: 'Separate latency for failed requests (fast 500s hide slow timeouts) and watch p95/p99 instead of averages.'
    },
    {
      cat: 'Observability',
      title: 'RED Method vs USE Method',
      code: 'RED (Services / Request-driven) : Rate, Errors, Duration\nUSE (Resources / Infra)         : Utilization, Saturation, Errors',
      notes: 'Use RED for microservices and APIs; use USE for hosts, disks, CPUs, NICs, and thread pools.'
    },
    {
      cat: 'Observability',
      title: 'SLO Multi-Window Multi-Burn-Rate Alerts',
      code: '99.9% SLO (30d) → Error Budget = 0.1% (~43.2 min downtime)\nFast Burn (14.4x) : 1h & 5m > 1.44% err → Page (2% budget/hr)\nMed  Burn (6x)    : 6h & 30m > 0.60% err → Page (5% budget/6h)\nSlow Burn (3x)    : 24h & 6h > 0.30% err → Ticket (no wake-up)',
      notes: 'Short-window gating ensures alerts resolve rapidly once an incident stops, eliminating lingering false-positive pages.'
    },
    {
      cat: 'Well-Architected',
      title: 'Six Well-Architected Pillars',
      code: '1. Operational Excellence : IaC, runbooks, safe deploys, game days\n2. Security               : Least privilege, KMS, zero trust, audit\n3. Reliability            : Multi-AZ, backups, retries + jitter, DR\n4. Performance Efficiency : Caching, right-sizing, CDN, async\n5. Cost Optimization      : FinOps, tagging, RIs/Spot, lifecycle\n6. Sustainability         : Managed services, ARM/Graviton, scale-to-0',
      notes: 'Architecture reviews explicitly weigh tradeoffs across pillars (e.g., Active-Active boosts Reliability while increasing Cost).'
    },
    {
      cat: 'SLA Math',
      title: 'Composite Availability (Series vs Parallel)',
      code: 'Series   : A_total = A1 × A2 × ... × An\n  Example: 99.9% × 99.9% = 99.8001% (~17.5 hrs/yr down!)\nParallel : A_total = 1 - (1 - A1) × (1 - A2)\n  Example: 1 - (0.001 × 0.001) = 99.9999% (~31.5 sec/yr down!)',
      notes: 'Dependent components in a synchronous request chain multiply down. Adding a second independent failover replica multiplies failure probabilities down.'
    },
    {
      cat: 'SLA Math',
      title: 'The Nines Downtime Table',
      code: '99%     (2 nines) : 3.65 days/yr  | 7.31 hrs/mo  | 14.4 min/day\n99.9%   (3 nines) : 8.77 hrs/yr   | 43.8 min/mo  | 86.4 sec/day\n99.95%            : 4.38 hrs/yr   | 21.9 min/mo  | 43.2 sec/day\n99.99%  (4 nines) : 52.6 min/yr   | 4.38 min/mo  | 8.64 sec/day\n99.999% (5 nines) : 5.26 min/yr   | 26.3 sec/mo  | 0.86 sec/day',
      notes: 'Each extra nine costs roughly 3–10× more in engineering complexity, redundancy, and cloud spend.'
    },
    {
      cat: 'Cost Traps',
      title: 'Common Cloud Egress & Billing Traps',
      code: 'NAT Gateway  : ~$0.045/GB processed (S3/DynamoDB! Use VPC Endpoint!)\nCross-AZ     : ~$0.01/GB each direction inside the same region\nInternet Out : ~$0.09/GB (first 10 TB/mo) — CDN cuts this drastically\nIdle EIP/Vol : Unattached GP3/EBS volumes & forgotten NAT GWs bill 24/7\nLog Ingest   : Unfiltered DEBUG logs at $0.50–$2.50/GB can beat compute',
      notes: 'Always add a free S3/DynamoDB Gateway VPC Endpoint in private subnets, pin chatty microservices to AZ-local routing where safe, and set retention + log sampling.'
    }
  ];
})(window);
