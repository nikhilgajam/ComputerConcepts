/* ============================================================================
   Testing & Software Engineering Studio — Searchable Reference Cheat Sheet
   Zero-dependency, 100% offline. Exposed as window.SWE_REFERENCE.
   ============================================================================ */
(function (global) {
  'use strict';

  global.SWE_REFERENCE = [
    // GoF Patterns Index
    {
      cat: 'GoF Patterns',
      title: 'Creational: Factory Method, Builder & Singleton',
      code: 'Factory   : Hide concrete construction behind a shared contract\nBuilder   : Step-by-step fluent setup for optional/validated fields\nSingleton : One shared instance (use DI instead for mutable state!)',
      notes: 'Reach for Factory when callers vary implementations; Builder when constructors exceed 4 args.'
    },
    {
      cat: 'GoF Patterns',
      title: 'Structural: Adapter, Decorator, Facade & Proxy',
      code: 'Adapter   : Translate an incompatible vendor/legacy API\nDecorator : Wrap objects to stack composable behaviors dynamically\nFacade    : Clean entry point over a complex subsystem\nProxy     : Same interface controlling access, cache, or lazy init',
      notes: 'All four wrap collaborators — the difference is *intent*: translate vs extend vs simplify vs guard.'
    },
    {
      cat: 'GoF Patterns',
      title: 'Behavioral: Observer, Strategy & Command',
      code: 'Observer  : Broadcast events to loosely coupled subscribers\nStrategy  : Swap interchangeable algorithms without switch chains\nCommand   : Reify actions as { execute, undo } objects for queues/history',
      notes: 'In JS/TS/Python, Strategy and Command are often cleaner as plain functions than full classes.'
    },
    // SOLID Summary
    {
      cat: 'SOLID',
      title: 'SRP & OCP — Cohesion & Extension',
      code: 'SRP (Single Responsibility): One reason to change per module\nOCP (Open/Closed): Extend behavior via registries/plugins, not edits',
      notes: 'Do not over-split prematurely — group code that changes together for the same stakeholder.'
    },
    {
      cat: 'SOLID',
      title: 'LSP, ISP & DIP — Contracts & Boundaries',
      code: 'LSP (Liskov)   : Subtypes honor base invariants (no surprise throws)\nISP (Interface): Keep contracts role-sized; avoid fat base classes\nDIP (Inversion): High-level policy depends on ports, not concrete DBs',
      notes: 'DIP is the single biggest enabler of fast, deterministic offline unit tests.'
    },
    // Testing Types Matrix
    {
      cat: 'Testing Matrix',
      title: 'Core Layers: Unit, Integration & E2E',
      code: 'Unit        : <10ms | Pure logic, mocked boundaries | ~70%\nIntegration : 50ms-2s | Real DB/HTTP/contracts        | ~20%\nE2E         : 3-30s | Critical user flows in browser  | ~10%',
      notes: 'Classic pyramid optimizes speed & signal; CRUD apps often lean toward a "Testing Trophy".'
    },
    {
      cat: 'Testing Matrix',
      title: 'Verification Specialties: Contract, Smoke, Load & Chaos',
      code: 'Contract : Consumer-driven API schemas (e.g. Pact / OpenAPI)\nSmoke    : Tiny post-deploy sanity check (is prod alive?)\nLoad     : Throughput/p99 latency under realistic peak traffic\nChaos    : Inject faults (latency, pod kill) to verify resilience',
      notes: 'Use Contract tests to catch breaking microservice API drift without spinning up every service.'
    },
    {
      cat: 'Testing Matrix',
      title: 'Advanced Verification: Property-Based & Mutation',
      code: 'Property : Generate 100s of random inputs + shrink failing case\nMutation : Inject bugs (>, >=, &&, ||) to score test effectiveness',
      notes: 'Line coverage measures *execution*. Mutation score measures *assertion strength*.'
    },
    // Test Doubles
    {
      cat: 'Test Doubles',
      title: 'Dummy, Stub, Fake, Spy & Mock',
      code: 'Dummy : Passed to satisfy signature, never actually used\nStub  : Returns canned answers for indirect inputs\nFake  : Working shortcut (in-memory Map repo instead of Postgres)\nSpy   : Records calls/args while delegating behavior\nMock  : Pre-programmed expectations verified strictly',
      notes: 'Prefer real code and Fakes over heavy Mocks — over-mocking couples tests to implementation details.'
    },
    // Code Smells & Refactoring Moves
    {
      cat: 'Code Smells',
      title: 'Bloaters: Long Function, Long Params & God Class',
      code: 'Long Function  → Extract Function / Pipeline helpers\nLong Params    → Introduce Parameter Object (DTO)\nGod Class      → Extract Class by cohesive responsibility',
      notes: 'Aim for functions that fit on one screen and explain intent at one level of abstraction.'
    },
    {
      cat: 'Code Smells',
      title: 'Control Flow & Coupling Smells',
      code: 'Deep Nesting      → Replace Nested Conditional with Guard Clauses\nMagic Numbers     → Extract Named Constant (UPPER_SNAKE_CASE)\nSwallowed Catch   → Log context, rethrow, or return explicit Result\nFeature Envy      → Move Method to the object owning the data\nShotgun Surgery   → Co-locate tightly related change logic',
      notes: 'Refactor only while tests are green; keep behavior-preserving moves separate from feature PRs.'
    },
    // Complexity & Coupling Metrics
    {
      cat: 'Metrics',
      title: 'Cyclomatic Complexity (McCabe)',
      code: 'M = 1 + (# if/for/while/case/catch/&&/||/ternary)\n1–5   : Simple, low risk (ideal)\n6–10  : Moderate, add branch tests\n11–20 : Complex, strong refactor candidate\n21+   : Very high defect risk',
      notes: 'Cyclomatic complexity also equals the upper bound of linearly independent test paths.'
    },
    {
      cat: 'Metrics',
      title: 'Connascence, Fan-In & Fan-Out',
      code: 'Fan-In      : Modules depending on X (high = stable core)\nFan-Out     : Modules X depends on (high = fragile orchestrator)\nConnascence : Strength of coupling (Name < Type < Meaning < Position < Execution)',
      notes: 'Convert strong connascence (positional args, magic strings) into weak connascence (named types).'
    },
    // PR & Review Etiquette
    {
      cat: 'PR & Review',
      title: 'Conventional Comments & Review Etiquette',
      code: 'blocker:    Must fix (bug, security, data loss, broken contract)\nsuggestion: Optional improvement with concrete rationale\nnit:        Tiny style preference — never blocks merge\nquestion:   Seeking context, not assuming a mistake\npraise:     Call out clean tests, clarity, or smart trade-offs!',
      notes: 'Critique the code, never the author. Keep PRs small (<300–400 diff lines) for deep reviews.'
    },
    {
      cat: 'PR & Review',
      title: 'HTTP Status & API Contract Checklist',
      code: '200 OK / 201 Created / 204 No Content\n400 Bad Request | 401 Unauth | 403 Forbidden | 404 Not Found\n409 Conflict    | 422 Validation | 429 Rate Limit\n500 Server Err  | 503 Unavailable (retry w/ backoff)',
      notes: 'Always use Idempotency-Key headers on retryable non-idempotent POST operations like payments.'
    },
    // Software Engineering Glossary
    {
      cat: 'Glossary',
      title: 'DRY, KISS & YAGNI',
      code: 'DRY   : Don’t Repeat Yourself (single source of *knowledge*)\nKISS  : Keep It Simple — avoid cleverness over clarity\nYAGNI : You Aren’t Gonna Need It (defer speculative hooks)',
      notes: 'Duplication is often cheaper than the *wrong* abstraction (Sandi Metz).'
    },
    {
      cat: 'Glossary',
      title: 'Law of Demeter & Postel’s Law',
      code: 'Law of Demeter : Talk only to immediate friends (avoid a.b().c().d())\nPostel’s Law   : Be conservative in what you send, liberal in what you accept',
      notes: 'Modern API note: validate strictly at boundaries so invalid data fails fast and loudly.'
    },
    {
      cat: 'Glossary',
      title: 'Conway’s Law & Hyrum’s Law',
      code: 'Conway’s Law : Architecture mirrors org communication structure\nHyrum’s Law  : With enough users, every observable behavior becomes depended on',
      notes: 'Use the Inverse Conway Maneuver to shape teams around bounded domain contexts.'
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
