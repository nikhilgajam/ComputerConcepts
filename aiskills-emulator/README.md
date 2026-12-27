# AI Skills Studio

A zero-dependency, 100% offline interactive handbook & engineering sandbox for **Applied AI Engineering** — covering Prompting, Context Engineering, Structured Tool Calling, Agent Skills (`SKILL.md`), Model Context Protocol (MCP), ReAct Loops, Multi-Agent Patterns, RAG Chunking, Evals, Safety Guardrails, and Model Routing.

## Features — 9 Interactive Labs

1. **Prompt Engineering & Quality Linter** — Weak vs Strong side-by-side comparisons across 6 real tasks, static scoring linter with ambiguity warnings, and a copy-ready template builder (Zero-Shot, Few-Shot, CoT, Structured Rubric).
2. **Context Engineering & Token Budget Visualizer** — Interactive SVG allocation bar across `8K`–`1M` windows, Lost-in-the-Middle warning zone, real text token estimator, and `FIFO` / `Sliding Window` / `Summarize Old` compaction simulation.
3. **Structured Outputs & JSON Schema Tool Builder** — Emit OpenAI, Anthropic, Gemini, or Raw JSON schemas, plus a live client-side validator catching markdown fences, missing fields, hallucinated keys, wrong types, and bad enums with retry-repair prompts.
4. **Agentic Loop & ReAct Trace Simulator** — Step-through `Thought → Action → Observation → Final` execution traces with Max-Iteration Guard, Tool Timeout, Malformed JSON Retry, and Infinite-Loop Detection.
5. **AI Skills (`SKILL.md`) & MCP Server Designer** — Build progressive-disclosure `SKILL.md` files and MCP manifests (`stdio` / `Streamable HTTP`) with live metadata bloat, trigger precision, and least-privilege linting.
6. **Workflow & Multi-Agent Patterns Explorer** — Interactive SVG flow diagrams for Prompt Chaining, Routing, Parallelization, Orchestrator–Workers, Evaluator–Optimizer, and Autonomous Agent, plus a Workflow-vs-Agent Decision Advisor.
7. **RAG Pipeline Designer & Chunking Simulator** — Live `Markdown Header`, `Sentence`, and `Fixed` chunking with overlap highlighting, mid-word split warnings, hybrid BM25 + rerank simulation, and citation grounding checks.
8. **AI Evals, Rubrics & Regression Matrix** — Compare Prompt/Model A vs B across deterministic assertions (toggleable live) and 1–5 LLM-as-a-Judge rubrics with pass-rate deltas and release regression alerts.
9. **Safety, Guardrails & Model Router Lab** — Test 6 attack payloads against 5 toggleable Defense-in-Depth layers, plus a monthly Model Router & prompt caching cost calculator.

## Included Reference & Academy

- **20 Structured Lessons** (`Tutorial` modal) with `localStorage` progress tracking and one-click *Open Live Lab* links.
- **Searchable Quick Reference** (`? Ref`) covering Prompt Patterns, Context Rules, MCP & Skills Spec, Agent Patterns Matrix, RAG Checklist, Eval Metric Types, OWASP LLM Top 10 (2025), and Sampling (`temperature`, `top_p`, `top_k`).
- **Quick Jump Palette** (`Ctrl+K`) and keyboard shortcuts `1`–`9` to switch labs instantly.

## Running Locally

Open `index.html` directly in any modern browser (`file://` works out of the box) or serve via GitHub Pages. No build step, no external URLs, no dependencies.
