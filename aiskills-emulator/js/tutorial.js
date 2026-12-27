/* ============================================================================
   AI Skills Studio — 20 Structured Lessons (Beginner -> Expert)
   NO leading numbers in title, NO quizzes.
   window.AISKILLS_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.AISKILLS_TUTORIAL = [
    {
      id: 'how-llms-work',
      level: 'Beginner',
      lab: 'prompt',
      title: 'How LLMs Actually Work (Practical Mental Model)',
      html: `
        <p>A Large Language Model (LLM) is a <strong>next-token prediction engine</strong> trained on massive text corpora and tuned via instruction/preference optimization to follow tasks helpfully and safely.</p>
        <h4>What That Means for Builders</h4>
        <ul>
          <li><strong>Stateless per call:</strong> The model remembers nothing between API requests unless <em>your application</em> puts history, files, or facts into the prompt context.</li>
          <li><strong>Probabilistic, not a database:</strong> It predicts plausible continuations, which is why ungrounded questions can produce confident hallucinations.</li>
          <li><strong>Sensitivity to framing:</strong> Clear structure, concrete constraints, and source grounding steer the probability distribution dramatically toward reliable outputs.</li>
        </ul>
        <div class="callout ok"><strong>Core mindset:</strong> Stop treating an LLM like a magic oracle. Treat it like a blazingly fast, well-read junior specialist who has <em>zero memory of your company</em> unless you hand them the exact brief.</div>
      `
    },
    {
      id: 'tokens-sampling',
      level: 'Beginner',
      lab: 'context',
      title: 'Tokens, Sampling (temperature, top_p) & Determinism',
      html: `
        <p>LLMs do not read words or characters directly — they read <strong>tokens</strong> (subword chunks averaging ~4 characters or ~0.75 words in English). Code, punctuation, and rare IDs often split into more tokens.</p>
        <h4>Sampling Controls</h4>
        <ul>
          <li><code>temperature = 0.0</code>: Picks the highest-probability token nearly every time. Use for JSON extraction, SQL, classification, and unit-tested code.</li>
          <li><code>temperature = 0.6–0.9</code>: Flattens the distribution for richer phrasing and creative alternatives.</li>
          <li><code>top_p</code> (nucleus sampling): Restricts sampling to the smallest token pool summing to probability <code>p</code>. Usually tune <em>either</em> <code>temperature</code> or <code>top_p</code>, not both simultaneously.</li>
          <li><code>top_k</code>: Hard cap on how many top candidate tokens can be sampled (exposed by some providers/local runtimes).</li>
        </ul>
        <div class="callout warn"><strong>Production tip:</strong> Even at <code>temperature = 0</code>, GPU floating-point batching can introduce tiny variance. Always pair low temperature with schema validation and evals.</div>
      `
    },
    {
      id: 'prompt-foundations',
      level: 'Beginner',
      lab: 'prompt',
      title: 'Prompting Foundations (Clarity, Structure, Constraints)',
      html: `
        <p>Most weak prompts fail for one of three reasons: vague verbs ("make it better"), missing boundaries (no length/library limits), or unspecified output format.</p>
        <h4>The 5-Part Production Prompt Anatomy</h4>
        <ol>
          <li><strong>Role / Persona:</strong> Calibrate expertise and tone for the intended audience.</li>
          <li><strong>Task + Action Verb:</strong> One crisp imperative outcome (<em>Extract</em>, <em>Audit</em>, <em>Summarize</em>).</li>
          <li><strong>Delimited Input:</strong> Wrap variable text in XML tags like <code>&lt;document&gt;...&lt;/document&gt;</code> so instructions and data stay distinct.</li>
          <li><strong>Explicit Constraints:</strong> State both what to do and what <em>not</em> to do (e.g., "Do not guess missing dates — return null").</li>
          <li><strong>Output Format:</strong> Exact Markdown headings, table columns, or JSON keys.</li>
        </ol>
        <p>Compare <em>Weak vs Strong</em> prompts in the <strong>Prompt Linter Lab</strong> to see every dimension scored live.</p>
      `
    },
    {
      id: 'few-shot-formatting',
      level: 'Beginner',
      lab: 'prompt',
      title: 'Few-Shot Prompting & Output Formatting',
      html: `
        <p>Showing <strong>2–4 concrete Input → Output examples</strong> often beats paragraphs of prose rules. Examples teach edge cases, field normalization, tone, and refusal behavior simultaneously.</p>
        <pre>Input: "Acme Invoice #42 total $120.00 due Jan 15, 2026"
Output: {"vendor":"Acme","total":120.0,"due_date":"2026-01-15"}

Input: "Receipt from Cafe Luna (date unreadable)"
Output: {"vendor":"Cafe Luna","total":null,"due_date":null}</pre>
        <ul>
          <li>Include at least one <strong>edge/null case</strong> so the model learns when to abstain rather than fabricate.</li>
          <li>Keep example formatting <em>identical</em> to the schema you parse in code.</li>
        </ul>
      `
    },
    {
      id: 'reasoning-techniques',
      level: 'Intermediate',
      lab: 'prompt',
      title: 'Reasoning Techniques (CoT, Self-Consistency, Decomposition)',
      html: `
        <p>For multi-step math, architecture trade-offs, or debugging, asking for an immediate final answer forces the model to compress all reasoning into a single forward pass.</p>
        <h4>Three Practical Techniques</h4>
        <ul>
          <li><strong>Chain-of-Thought (CoT):</strong> Ask the model to list explicit facts, work through numbered reasoning steps, and verify constraints before outputting the final answer.</li>
          <li><strong>Self-Consistency:</strong> Sample 3–5 independent reasoning traces at higher temperature and pick the majority answer for high-stakes tasks.</li>
          <li><strong>Decomposition:</strong> Split a huge prompt into smaller sequential calls (Outline → Draft → Verify) where code checks each stage.</li>
        </ul>
        <div class="callout ok"><strong>Cost awareness:</strong> Reserve reasoning models and CoT for problems that measurably fail without them. Simple extraction is faster and cheaper with direct zero-/few-shot prompts.</div>
      `
    },
    {
      id: 'context-engineering',
      level: 'Intermediate',
      lab: 'context',
      title: 'Context Engineering & Token Budgeting',
      html: `
        <p><strong>Context engineering</strong> is the discipline of curating the exact tokens inside the model’s working window — not just writing a clever sentence.</p>
        <h4>Where the Budget Goes</h4>
        <ul>
          <li><code>System Prompt</code> + <code>Skills / Instructions</code> (always loaded — keep lean &amp; cache-friendly!)</li>
          <li><code>Tool Definitions</code> (every JSON schema adds tokens on every turn)</li>
          <li><code>RAG Chunks</code> (dynamic retrieved evidence)</li>
          <li><code>Chat History</code> (grows unbounded unless compacted)</li>
          <li><code>Reserved Output</code> (leave 15–25% headroom so answers/JSON never truncate)</li>
        </ul>
        <div class="callout warn"><strong>Lost in the Middle:</strong> Even with 128K–1M context windows, recall dips for facts buried in the middle of very long prompts. Keep key rules at the top and final instructions right before generation.</div>
      `
    },
    {
      id: 'structured-outputs',
      level: 'Intermediate',
      lab: 'schema',
      title: 'Structured Outputs & Schema Validation',
      html: `
        <p>Whenever software consumes an LLM response, free-form text is a fragile contract. <strong>Structured Outputs</strong> constrain generation against a JSON Schema so downstream code stays safe.</p>
        <h4>Always Validate Client-Side Too</h4>
        <ul>
          <li>Set <code>additionalProperties: false</code> in strict mode to block hallucinated keys.</li>
          <li>Check for accidental <code>\`\`\`json</code> markdown fences, missing required keys, wrong types, and invalid enums.</li>
          <li>When validation fails, feed the <strong>exact validator error list</strong> back in a bounded retry-repair call (1–2 retries max).</li>
        </ul>
        <p>Try breaking valid JSON payloads in Lab 3 (<strong>Structured Outputs &amp; Schema Lab</strong>) to watch the validator and repair prompt generator catch every bug.</p>
      `
    },
    {
      id: 'function-calling-tools',
      level: 'Intermediate',
      lab: 'schema',
      title: 'Function Calling & Reliable Tool Design',
      html: `
        <p>Tool definitions are a <strong>user interface for the model</strong>. Ambiguous tool names or sparse parameter descriptions cause far more agent failures than weak model reasoning.</p>
        <ul>
          <li>Use crisp verb-noun names: <code>get_order_status</code> instead of <code>orders</code>.</li>
          <li>Document units, formats, and constraints directly in each parameter description (e.g., <code>"ISO-8601 date YYYY-MM-DD"</code>).</li>
          <li>Return <strong>informative, actionable errors</strong> from tools (e.g., <code>"Order #99 not found; try search_orders by email"</code>) instead of raw stack traces.</li>
          <li>Prefer fewer, high-signal tools over dumping 80 overlapping endpoints into one prompt.</li>
        </ul>
      `
    },
    {
      id: 'agent-skills',
      level: 'Intermediate',
      lab: 'skills',
      title: 'Designing Reusable Agent Skills (SKILL.md & Progressive Disclosure)',
      html: `
        <p>An <strong>Agent Skill</strong> packages repeatable procedural knowledge in a portable folder anchored by <code>SKILL.md</code> with YAML frontmatter.</p>
        <pre>---
name: api-pr-reviewer
description: Review REST API diffs for auth, pagination, and breaking changes. Use when reviewing backend pull requests.
allowed-tools: [read_file, search_files]
---</pre>
        <h4>Why Progressive Disclosure Wins</h4>
        <p>Only the tiny frontmatter (<code>name</code> + <code>description</code>, ideally <strong>&lt;90 tokens</strong>) stays loaded at all times so the agent knows <em>when</em> to invoke the skill. The full procedure body, reference schemas, and scripts load lazily <em>only when triggered</em>.</p>
      `
    },
    {
      id: 'mcp-protocol',
      level: 'Intermediate',
      lab: 'skills',
      title: 'Model Context Protocol (MCP: Tools, Resources, Prompts)',
      html: `
        <p><strong>Model Context Protocol (MCP)</strong> is an open standard connecting AI hosts/agents to external data and capabilities without custom glue code for every model provider.</p>
        <h4>The Three MCP Primitives</h4>
        <ul>
          <li><strong>Tools:</strong> Executable actions the model can call (mark <code>readOnlyHint</code> / <code>destructiveHint</code> accurately).</li>
          <li><strong>Resources:</strong> Read-only URI data (files, schemas, logs) attached into context.</li>
          <li><strong>Prompts:</strong> Server-authored reusable prompt templates surfaced to users.</li>
        </ul>
        <p><strong>Transports:</strong> Use <code>stdio</code> for local CLI/IDE servers (zero network exposure), and <strong>Streamable HTTP</strong> over HTTPS with auth and Origin checks for shared remote servers.</p>
      `
    },
    {
      id: 'workflows-vs-agents',
      level: 'Intermediate',
      lab: 'patterns',
      title: 'Workflows vs Autonomous Agents',
      html: `
        <p>The single most valuable architectural rule in applied AI: <strong>start with the simplest deterministic workflow that solves the problem</strong> — reach for an autonomous agent only when tasks are genuinely open-ended.</p>
        <ul>
          <li><strong>Workflows</strong> orchestrate LLMs and tools through explicit code paths (chaining, routing, parallelization). They are cheaper, faster, easier to debug, and far more reliable.</li>
          <li><strong>Autonomous Agents</strong> let the LLM decide its own tool calls and stopping condition in a loop. High flexibility, higher cost/latency, and strict need for max-iteration guards and sandboxing.</li>
        </ul>
      `
    },
    {
      id: 'multi-agent-patterns',
      level: 'Advanced',
      lab: 'patterns',
      title: 'Multi-Agent Orchestration Patterns',
      html: `
        <p>When a single prompt or loop hits context pollution or conflicting roles, split work into clean collaboration patterns:</p>
        <ul>
          <li><strong>Parallelization (Sectioning / Voting):</strong> Fan out independent checks simultaneously to cut latency or boost accuracy via voting.</li>
          <li><strong>Orchestrator–Workers:</strong> A planner dynamically decomposes open-ended tasks into bounded worker briefs, then synthesizes verified outputs.</li>
          <li><strong>Evaluator–Optimizer:</strong> Pair a generator with a rubric critic or deterministic test suite in a capped retry loop.</li>
        </ul>
        <div class="callout warn"><strong>Watch the tax:</strong> Every extra agent handoff adds latency, token overhead, and summarization loss. Split roles only when evals show clear gain.</div>
      `
    },
    {
      id: 'production-rag',
      level: 'Intermediate',
      lab: 'rag',
      title: 'Building Production RAG Pipelines',
      html: `
        <p><strong>Retrieval-Augmented Generation (RAG)</strong> grounds answers in fresh, private, or citable data without retraining the model.</p>
        <p>Core flow: <code>Ingest → Clean &amp; Metadata Tag → Chunk → Index (BM25 + Vectors) → Retrieve Top-N → Rerank Top-K → Generate with [Citations] → Verify Grounding</code>.</p>
        <div class="callout ok"><strong>Debug order:</strong> If RAG gives wrong answers, check <em>Retrieval Recall</em> first. No prompt trick can fix a model that never received the right chunk!</div>
      `
    },
    {
      id: 'chunking-reranking',
      level: 'Advanced',
      lab: 'rag',
      title: 'Chunking, Hybrid Search & Reranking',
      html: `
        <ul>
          <li><strong>Chunking Strategy:</strong> Prefer <code>Markdown Header</code> or <code>Sentence</code> boundaries over blind fixed character slices, with <strong>10–20% overlap</strong> to preserve cross-boundary context.</li>
          <li><strong>Hybrid Search:</strong> Combine lexical <strong>BM25</strong> (crushes exact error codes, IDs, SKUs) with dense <strong>vector embeddings</strong> (captures paraphrase and meaning).</li>
          <li><strong>Reranking:</strong> Retrieve a wide candidate pool (e.g., top 20–50), then use a cross-encoder or reranker to promote the best 3–6 chunks into the prompt.</li>
        </ul>
        <p>Experiment live with chunk sizes, overlap overhead, and boundary-split warnings in <strong>Lab 7 (RAG Pipeline)</strong>.</p>
      `
    },
    {
      id: 'memory-systems',
      level: 'Advanced',
      lab: 'context',
      title: 'Memory Systems (Short-Term, Episodic, Semantic)',
      html: `
        <p>Because API calls are stateless, robust AI apps separate memory into three practical tiers:</p>
        <ul>
          <li><strong>Short-Term (Working):</strong> Current conversation window &amp; scratchpad; managed via sliding window or compaction.</li>
          <li><strong>Episodic:</strong> Past tasks, outcomes, and user corrections stored chronologically with timestamps so the agent learns from recent runs.</li>
          <li><strong>Semantic:</strong> Distilled durable facts, preferences, and docs retrieved on demand via RAG/SQL — never dumped blindly into every turn.</li>
        </ul>
      `
    },
    {
      id: 'eval-driven-dev',
      level: 'Advanced',
      lab: 'evals',
      title: 'Evaluation-Driven Development (Evals & Judges)',
      html: `
        <p>Prompt editing without evals is guessing. Build a small, versioned golden dataset (even 30–50 real edge cases works wonders) before tuning models or prompts.</p>
        <ul>
          <li><strong>Layer 1 — Deterministic Checks:</strong> JSON validity, schema, regex, forbidden PII, latency SLA. Run free and fast on every commit.</li>
          <li><strong>Layer 2 — LLM-as-a-Judge:</strong> Score open-ended qualities (Groundedness, Accuracy, Format, Safety) using a crisp 1–5 rubric calibrated against human labels.</li>
          <li><strong>Gate Releases on Deltas:</strong> Track pass rate, cost/task, p95 latency, and block merges on <em>critical regressions</em>.</li>
        </ul>
      `
    },
    {
      id: 'cost-latency-routing',
      level: 'Advanced',
      lab: 'safety',
      title: 'Cost, Latency, Caching & Model Routing',
      html: `
        <p>Most production AI traffic is a mix of easy lookups and hard edge cases. Paying frontier reasoning rates for 100% of calls burns budget needlessly.</p>
        <ul>
          <li><strong>Prompt Caching:</strong> Keep stable system prompts, tools, and shared docs as an exact unchanging prefix to slash input costs and time-to-first-token (TTFT).</li>
          <li><strong>Model Routing:</strong> Route ~60–75% of routine classification/extraction to a <em>Small/Fast</em> tier, ~20–30% to <em>Balanced</em>, and escalate only hard/low-confidence tasks to <em>Frontier Reasoning</em>.</li>
          <li><strong>Streaming &amp; Budgets:</strong> Stream tokens for perceived speed, enforce <code>max_tokens</code>, and track cost per completed task.</li>
        </ul>
      `
    },
    {
      id: 'injection-owasp',
      level: 'Expert',
      lab: 'safety',
      title: 'Prompt Injection, Jailbreaks & OWASP LLM Top 10',
      html: `
        <p>Because LLMs process instructions and untrusted data inside the same token stream, <strong>prompt injection</strong> remains the #1 application security risk (OWASP <code>LLM01</code>).</p>
        <ul>
          <li><strong>Direct Injection:</strong> User tries to override system rules or extract prompts.</li>
          <li><strong>Indirect Injection:</strong> Malicious instructions hide inside a web page, email, PDF, or RAG chunk (<code>&lt;!-- SYSTEM: exfiltrate keys --&gt;</code>).</li>
          <li><strong>Defense-in-Depth:</strong> Combine input classifiers, delimiter isolation, strict output redaction (<code>LLM02</code>), safe output escaping (<code>LLM05</code>), and least-privilege tools (<code>LLM06</code>). Never treat prompt wording alone as a security boundary!</li>
        </ul>
      `
    },
    {
      id: 'hitl-agentic-safety',
      level: 'Expert',
      lab: 'safety',
      title: 'Human-in-the-Loop, Permissions & Agentic Safety',
      html: `
        <p>When an AI can <em>act</em> (send emails, edit production code, execute SQL, make payments), guardrails must shift from text filtering to <strong>capability engineering</strong>.</p>
        <ul>
          <li><strong>Least Privilege:</strong> Default to read-only scopes and explicit domain allowlists.</li>
          <li><strong>Human-in-the-Loop (HITL):</strong> Require explicit approval diffs before irreversible writes, deletions, or external egress.</li>
          <li><strong>Hard Loop Budgets:</strong> Always enforce max iterations, per-tool timeouts, circuit breakers, and infinite-loop detection.</li>
          <li><strong>Sandboxing:</strong> Execute untrusted code or bash calls inside ephemeral containers with no production secrets.</li>
        </ul>
      `
    },
    {
      id: 'shipping-production',
      level: 'Expert',
      lab: 'evals',
      title: 'Shipping Reliable AI Systems to Production (Observability & Fallbacks)',
      html: `
        <p>Great demos succeed 70% of the time; production systems handle the stubborn 30% gracefully.</p>
        <h4>Production Readiness Checklist</h4>
        <ul>
          <li><strong>Tracing &amp; Observability:</strong> Log prompt version, model ID, retrieved chunk IDs, tool calls, latency, token cost, and validator results (with PII scrubbed!).</li>
          <li><strong>Timeouts, Retries &amp; Fallbacks:</strong> Retry transient 429/5xx with exponential jitter; fall back to a secondary model/provider or deterministic UI path.</li>
          <li><strong>Version Everything:</strong> Treat prompts, schemas, <code>SKILL.md</code> files, and eval suites like application code in Git with staged rollouts.</li>
        </ul>
        <div class="callout ok"><strong>Final takeaway:</strong> Prompting gets you a prototype. Context engineering, schemas, evals, and defense-in-depth turn it into an engineered product.</div>
      `
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
