/* ============================================================================
   AI Skills Studio — Searchable Reference Cheat Sheet
   window.AISKILLS_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.AISKILLS_REFERENCE = [
    {
      section: 'Prompt Patterns',
      headers: ['Pattern', 'Best For', 'Core Structure', 'Pitfall to Avoid'],
      rows: [
        ['Zero-Shot Structured', 'Clear, well-known tasks (translation, summary)', 'Role + Task + Delimiters + Output Format', 'Vague verbs ("make it nice") with no format.'],
        ['Few-Shot', 'Consistent tone, JSON extraction, edge cases', '2–5 diverse Input → Output pairs before query', 'Showing only easy happy-path examples.'],
        ['Chain-of-Thought (CoT)', 'Multi-step math, debugging, trade-off analysis', 'Break into numbered reasoning steps before answer', 'Using CoT on trivial lookups (wastes tokens/latency).'],
        ['Self-Consistency', 'High-stakes reasoning or classification', 'Sample N reasoning paths & majority vote', 'Expensive N× cost without verifiable answer format.'],
        ['Delimiter Isolation', 'Summarizing or processing untrusted documents', 'Wrap data in <document>…</document> tags', 'Concatenating raw user/RAG text into system instructions.'],
        ['Rubric / Critic Prompt', 'Review, grading, editing, compliance checks', 'Explicit 1–5 criteria + require quoted evidence', 'Scoring without requiring evidence snippets.']
      ]
    },
    {
      section: 'Context Engineering Rules',
      headers: ['Rule', 'Target / Guideline', 'Why It Matters'],
      rows: [
        ['Reserve Output Headroom', 'Keep 15–25% of context free', 'Prevents truncated JSON / tool calls and reasoning cutoffs.'],
        ['Avoid "Lost in the Middle"', 'Put critical rules at start & end', 'Models recall beginning and end strongly; middle chunks fade.'],
        ['Progressive Disclosure', 'Keep always-loaded metadata <90 tok/skill', '20 skills × 500 tok burns 10K tokens on every turn.'],
        ['Cache-Friendly Prefix', 'Stable System + Tools + Docs first', 'Prefix prompt caching cuts input cost up to ~90% & lowers TTFT.'],
        ['Compaction Strategy', 'Summarize old history; pin decisions', 'FIFO drops early constraints; summarize preserves key facts.'],
        ['Prune Tool Definitions', 'Load only relevant tool schemas (≤15–25)', 'Huge tool lists confuse selection and bloat every turn.']
      ]
    },
    {
      section: 'MCP & Skills Spec Quick Ref',
      headers: ['Concept', 'Location / Field', 'Purpose / Best Practice'],
      rows: [
        ['Agent Skill File', 'SKILL.md (YAML + Markdown)', 'Portable procedural knowledge loaded on demand.'],
        ['Skill Frontmatter', 'name, description, allowed-tools', 'Always loaded for routing; description must say "Use when…".'],
        ['Progressive Disclosure', 'SKILL.md → references/ & scripts/', 'Load deep docs/schemas only when the task activates the skill.'],
        ['MCP Tools', 'capabilities.tools', 'Executable functions invoked by the model (mark readOnlyHint/destructiveHint).'],
        ['MCP Resources', 'capabilities.resources', 'Read-only data URIs (files, logs, DB schemas) attached as context.'],
        ['MCP Prompts', 'capabilities.prompts', 'Reusable server-provided prompt templates surfaced to users.'],
        ['Transport: stdio', 'Local child process stdin/stdout', 'Zero network surface; ideal for local IDE & CLI tools.'],
        ['Transport: Streamable HTTP', 'HTTPS endpoint (+ OAuth / Origin check)', 'Remote/shared enterprise MCP servers; never expose plaintext HTTP.']
      ]
    },
    {
      section: 'Agent Patterns Matrix',
      headers: ['Pattern', 'Determinism', 'Cost / Latency', 'Typical Use Case'],
      rows: [
        ['Prompt Chaining', 'Very High', 'Low / Low–Med', 'Multi-stage doc pipeline (Extract → Validate → Format).'],
        ['Routing', 'High', 'Very Low / Low', 'Classify intent → specialized prompt or cheaper model tier.'],
        ['Parallelization', 'High', 'Med–High / Very Low', 'Concurrent guardrails, section reviews, or consensus voting.'],
        ['Orchestrator–Workers', 'Medium', 'High / High', 'Dynamic multi-file refactor or deep research fan-out.'],
        ['Evaluator–Optimizer', 'Med–High', 'Med–High / Med–High', 'Code + test loop, rubric-guided writing polish.'],
        ['Autonomous Agent', 'Low', 'Very High / High', 'Open-ended sandbox debugging with strict max-iteration guard.']
      ]
    },
    {
      section: 'RAG Checklist',
      headers: ['Stage', 'Engineering Check', 'Common Failure Mode'],
      rows: [
        ['Chunking', 'Respect headings/sentences; 10–20% overlap', 'Fixed char cuts slicing mid-sentence or mid-code-block.'],
        ['Metadata', 'Store doc title, section, date, ACL group', 'Leaking private docs or retrieving stale v1 specs.'],
        ['Hybrid Search', 'Combine BM25 lexical + dense embeddings', 'Pure vector search misses exact IDs, SKUs & error codes.'],
        ['Reranking', 'Fetch top 20–50 → cross-encoder rerank top 3–8', 'Stuffing 25 noisy chunks causes Lost-in-the-Middle errors.'],
        ['Grounding & Citations', 'Require [chunk_id] citations + abstain rule', 'Plausible fluent answers unsupported by retrieved context.'],
        ['Eval', 'Measure Recall@K + Groundedness + Answer Acc', 'Tuning prompts when retrieval recall is actually 40%.']
      ]
    },
    {
      section: 'Eval Metric Types',
      headers: ['Category', 'Examples', 'Speed / Cost', 'When to Rely On It'],
      rows: [
        ['Deterministic Checks', 'JSON.parse, Schema, Regex, Contains, No PII', 'Instant / Free', 'Run on 100% of CI commits before any LLM judge.'],
        ['Latency & Cost SLAs', 'p50/p95 ms, TTFT, $/task, token count', 'Instant / Free', 'Catch bloated prompts or accidental model-tier upgrades.'],
        ['Retrieval Metrics', 'Recall@K, MRR, NDCG, Context Precision', 'Fast / Low', 'Diagnose RAG failures separately from generation.'],
        ['LLM-as-a-Judge', 'Groundedness, Relevance, Tone, Rubric 1–5', 'Med / Low–Med', 'Scalable grading of open-ended quality (calibrate vs humans!).'],
        ['Human Review', 'Blind A/B preference, edge-case audit', 'Slow / High', 'Golden set creation & judge calibration (~50–100 items).']
      ]
    },
    {
      section: 'OWASP LLM Top 10 (2025)',
      headers: ['ID', 'Risk', 'Primary Mitigation'],
      rows: [
        ['LLM01', 'Prompt Injection (Direct & Indirect)', 'Delimiter isolation, input filtering, least-privilege tools.'],
        ['LLM02', 'Sensitive Information Disclosure', 'Output PII/secret redaction, ACL-filtered RAG, data minimization.'],
        ['LLM03', 'Supply Chain Vulnerabilities', 'Pin model/MCP versions, verify signed artifacts & packages.'],
        ['LLM04', 'Data and Model Poisoning', 'Validate RAG/fine-tune ingestion sources & audit trails.'],
        ['LLM05', 'Improper Output Handling', 'Never eval()/innerHTML raw LLM output; validate schemas & escape.'],
        ['LLM06', 'Excessive Agency', 'Minimal tool scopes, HITL approvals for writes/egress, sandboxing.'],
        ['LLM07', 'System Prompt Leakage', 'Never store secrets inside system prompts; treat prompts as non-secret.'],
        ['LLM08', 'Vector and Embedding Weaknesses', 'Tenant-scoped vector ACLs, encrypt sensitive indexes, re-check perms.'],
        ['LLM09', 'Misinformation', 'RAG grounding, inline citations, evals, abstention ("I don’t know").'],
        ['LLM10', 'Unbounded Consumption', 'Rate limits, max_tokens, max-iteration guards, per-tenant cost caps.']
      ]
    },
    {
      section: 'Model Selection & Temperature/Sampling Guide',
      headers: ['Parameter / Tier', 'Typical Setting', 'Effect & Use Case'],
      rows: [
        ['temperature', '0.0 – 0.2', 'Sharp, deterministic logits — JSON extraction, SQL, classification, code edits.'],
        ['temperature', '0.6 – 0.9', 'Balanced variety — brainstorming, conversational copy, draft explanations.'],
        ['top_p (nucleus)', '0.85 – 1.0', 'Sample from smallest token set summing to probability p. Usually tune temperature OR top_p, not both.'],
        ['top_k', '1 – 40', 'Restrict sampling to top K highest-probability tokens (where supported).'],
        ['Small / Fast Tier', 'Routing, tagging, extraction', 'Lowest cost (~$0.15–$0.60/1M) and sub-500ms latency. Default workhorse.'],
        ['Balanced Tier', 'Coding, RAG synthesis, agents', 'Strong accuracy-to-cost ratio (~$3–$15/1M); default production tier.'],
        ['Frontier Reasoning', 'Hard debugging, planning, audits', 'Highest capability & cost (~$15–$75/1M); reserve for escalated tasks.']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
