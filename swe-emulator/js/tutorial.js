/* ============================================================================
   Testing & Software Engineering Studio — 18-Lesson Beginner-to-Expert Guide
   Zero-dependency, 100% offline. Exposed as window.SWE_TUTORIAL.
   NOTE: No leading numbers in title strings; no quizzes.
   ============================================================================ */
(function (global) {
  'use strict';

  global.SWE_TUTORIAL = [
    {
      id: 1, level: 'Beginner', est: '6 min', labView: 'smells', labLabel: 'Open Complexity Analyzer',
      title: 'Writing Clean, Readable Code',
      body: `
        <p>Code is read far more often than it is written. Clean code minimizes the time it takes a teammate (or future you) to understand intent safely without hunting through hidden side effects.</p>
        <h4>High-Leverage Readability Habits</h4>
        <ul>
          <li><strong>Name for intent, not mechanics:</strong> Prefer <code>isEligibleForRefund(order)</code> over <code>check(o)</code>.</li>
          <li><strong>Flatten with guard clauses:</strong> Return early on invalid states so the happy path stays at indentation level 1.</li>
          <li><strong>Eliminate magic literals:</strong> Promote <code>86400</code> or <code>0.85</code> to named constants like <code>SECONDS_PER_DAY</code>.</li>
          <li><strong>Consistent abstraction levels:</strong> Don't mix raw SQL byte-parsing and high-level checkout orchestration in the same function.</li>
        </ul>
        <pre>// Guard clauses flatten deep pyramids cleanly
function discount(order) {
  if (!order.active) return 0;
  if (order.total &lt; 100) return 0;
  return order.total * VIP_RATE;
}</pre>`
    },
    {
      id: 2, level: 'Beginner', est: '7 min', labView: 'solid', labLabel: 'Open SOLID Lab',
      title: 'Modularity, Cohesion & Coupling',
      body: `
        <p>Software stays changeable over years by maximizing <strong>high cohesion</strong> (related code lives together) and minimizing <strong>low coupling</strong> (modules know as little as possible about each other's internals).</p>
        <h4>Practical Signals</h4>
        <ul>
          <li><strong>High Cohesion:</strong> You can summarize what a module owns in one crisp sentence.</li>
          <li><strong>Low Coupling:</strong> Changing Postgres to SQLite or Stripe to Adyen touches one adapter file, not 40 controllers.</li>
          <li><strong>Connascence ladder:</strong> Prefer weak coupling (name/type) over strong coupling (positional argument order or shared mutable timing).</li>
        </ul>
        <p>Compare the tightly coupled vs decoupled versions inside the <strong>SOLID Lab</strong> to see coupling scores drop dramatically.</p>`
    },
    {
      id: 3, level: 'Beginner', est: '6 min', labView: 'adr', labLabel: 'Open PR Review Studio',
      title: 'Core Engineering Laws (DRY, KISS, YAGNI, Boy Scout)',
      body: `
        <p>Engineering principles are heuristics for balancing clarity against premature complexity — never rigid dogma.</p>
        <ul>
          <li><strong>DRY (Don't Repeat Yourself):</strong> Share a single source of truth for business <em>knowledge</em> — but avoid coupling two unrelated snippets that merely look identical today.</li>
          <li><strong>KISS (Keep It Simple):</strong> Favor boring, obvious code over clever one-liners that save 3 characters.</li>
          <li><strong>YAGNI (You Aren't Gonna Need It):</strong> Build for real current requirements, not hypothetical 2030 plug-in frameworks.</li>
          <li><strong>Boy Scout Rule:</strong> Leave the code slightly cleaner than you found it — rename one confusing variable or add one missing guard test.</li>
        </ul>`
    },
    {
      id: 4, level: 'Beginner', est: '7 min', labView: 'smells', labLabel: 'Detect Swallowed Catch',
      title: 'Error Handling & Defensive Design',
      body: `
        <p>Silent failures turn tiny bugs into multi-hour production incidents. Defensive design validates untrusted inputs at boundaries and fails fast with actionable context.</p>
        <h4>Rules of Thumb</h4>
        <ul>
          <li><strong>Never swallow exceptions:</strong> An empty <code>catch (e) {}</code> hides corruption. Log structured context, rethrow, or return an explicit <code>Result</code> object.</li>
          <li><strong>Separate expected vs unexpected errors:</strong> Invalid email (400/validation result) vs dropped DB socket (retry/500 alert).</li>
          <li><strong>Preserve error causes:</strong> Wrap errors with context (<code>new Error('Charge failed for order ' + id, { cause: err })</code>).</li>
          <li><strong>Fail closed for security:</strong> Default permissions to deny when auth lookup fails.</li>
        </ul>`
    },
    {
      id: 5, level: 'Intermediate', est: '8 min', labView: 'solid', labLabel: 'Explore SOLID Lab',
      title: 'SOLID Principles in Practice',
      body: `
        <p>The five SOLID principles guide object and module boundaries so systems remain easy to test and extend safely:</p>
        <ul>
          <li><strong>S — Single Responsibility:</strong> One cohesive reason to change per module.</li>
          <li><strong>O — Open/Closed:</strong> Add behavior via new plugins/strategies rather than reopening battle-tested branches.</li>
          <li><strong>L — Liskov Substitution:</strong> Subtypes honor every promise of their base contract.</li>
          <li><strong>I — Interface Segregation:</strong> Keep interfaces small and role-focused.</li>
          <li><strong>D — Dependency Inversion:</strong> High-level policy depends on abstractions (ports), injected from the outside.</li>
        </ul>
        <p>Inspect all 5 side-by-side diffs and trace Dependency Injection inside the <strong>SOLID Lab</strong>.</p>`
    },
    {
      id: 6, level: 'Intermediate', est: '8 min', labView: 'patterns', labLabel: 'Open Patterns Explorer',
      title: 'Creational & Structural Design Patterns',
      body: `
        <p>Design patterns give teams a shared vocabulary for recurring structural problems — use them to simplify real pain, never to impress reviewers.</p>
        <ul>
          <li><strong>Creational:</strong> <em>Factory Method</em> centralizes construction; <em>Builder</em> replaces unreadable telescoping constructors; <em>Singleton</em> ensures a single shared instance (avoid mutable global state!).</li>
          <li><strong>Structural:</strong> <em>Adapter</em> translates incompatible vendor SDKs; <em>Decorator</em> layers behaviors dynamically without subclass explosion; <em>Facade</em> simplifies a noisy subsystem; <em>Proxy</em> adds caching, auth, or lazy loading behind the same contract.</li>
        </ul>
        <p>Run the live mini-demos for all 7 patterns in the <strong>Design Patterns Explorer</strong>.</p>`
    },
    {
      id: 7, level: 'Intermediate', est: '8 min', labView: 'patterns', labLabel: 'Try Observer & Strategy',
      title: 'Behavioral Design Patterns & Composition',
      body: `
        <p>Behavioral patterns decouple <em>what</em> happens from <em>who</em> triggers it — and prefer object/function composition over brittle deep inheritance trees.</p>
        <ul>
          <li><strong>Observer:</strong> Broadcast events to dynamic subscribers (pub/sub, UI reactivity, webhooks). Remember to unsubscribe to avoid leaks!</li>
          <li><strong>Strategy:</strong> Inject interchangeable algorithms (pricing, sorting, shipping) to eliminate giant <code>if/switch</code> chains.</li>
          <li><strong>Command:</strong> Package actions as <code>{ execute, undo }</code> objects for undo/redo stacks, job queues, and audit logs.</li>
        </ul>`
    },
    {
      id: 8, level: 'Intermediate', est: '7 min', labView: 'pyramid', labLabel: 'Open Test Pyramid Builder',
      title: 'Automated Testing Pyramid & Philosophy',
      body: `
        <p>Automated tests exist to buy <strong>confidence to ship quickly</strong>. Balance fast feedback against production realism:</p>
        <ul>
          <li><strong>Unit (~70%):</strong> Millisecond isolation tests for pure logic, calculations, and edge cases.</li>
          <li><strong>Integration (~20%):</strong> Real database queries, HTTP handlers, serialization, and boundary wiring.</li>
          <li><strong>End-to-End (~10%):</strong> Thin suite of critical revenue/user journeys in a real browser.</li>
        </ul>
        <p>Flipping this ratio creates the notorious <strong>Ice-Cream Cone anti-pattern</strong>: slow CI queues, flaky reruns, and eroded developer trust.</p>`
    },
    {
      id: 9, level: 'Intermediate', est: '8 min', labView: 'pyramid', labLabel: 'Run Mutation Testing',
      title: 'Writing Maintainable Unit & Integration Tests',
      body: `
        <p>Brittle tests fail whenever you refactor internals even though user behavior stayed identical. Test <strong>observable behavior</strong>, not private implementation steps.</p>
        <ul>
          <li><strong>Arrange–Act–Assert (AAA):</strong> Structure every test clearly into setup, single action, and crisp assertions.</li>
          <li><strong>One logical reason to fail:</strong> Descriptive test names explain the contract (<code>rejects negative withdrawals</code>).</li>
          <li><strong>Determinism:</strong> Freeze clocks, seed randomness, and never depend on test execution order.</li>
          <li><strong>Boundary focus:</strong> Test <code>0</code>, <code>-1</code>, exact thresholds (<code>>=</code> vs <code>></code>), empty lists, and Unicode/nulls.</li>
        </ul>`
    },
    {
      id: 10, level: 'Intermediate', est: '7 min', labView: 'solid', labLabel: 'Trace DI Test Doubles',
      title: 'Test Doubles (Stub, Mock, Fake, Spy, Dummy)',
      body: `
        <p>When isolating a unit from slow databases or external payment APIs, pick the lightest double that keeps the test honest:</p>
        <ul>
          <li><strong>Dummy:</strong> Placeholder argument never read during the test.</li>
          <li><strong>Stub:</strong> Returns fixed canned values (e.g., <code>clock.now() → '2026-01-01'</code>).</li>
          <li><strong>Fake:</strong> Working lightweight implementation (in-memory <code>Map</code> repository). Usually the cleanest choice!</li>
          <li><strong>Spy:</strong> Records calls/arguments while delegating to real or stubbed logic.</li>
          <li><strong>Mock:</strong> Asserts strict call sequences — use sparingly so refactors don't break green behavior.</li>
        </ul>`
    },
    {
      id: 11, level: 'Intermediate', est: '8 min', labView: 'tdd', labLabel: 'Open TDD Simulator',
      title: 'TDD (Red–Green–Refactor) & BDD',
      body: `
        <p>Test-Driven Development turns vague requirements into executable design feedback through tight 2-minute loops:</p>
        <ol>
          <li><strong>Red:</strong> Write one small failing test and verify it fails for the expected reason.</li>
          <li><strong>Green:</strong> Write the simplest possible code to make it pass — resist premature polish.</li>
          <li><strong>Refactor:</strong> Improve naming, remove duplication, and simplify structure under the green safety net.</li>
        </ol>
        <p><strong>BDD (Behavior-Driven Development)</strong> pairs TDD with shared <em>Given / When / Then</em> scenarios aligned directly with product stakeholders.</p>`
    },
    {
      id: 12, level: 'Advanced', est: '9 min', labView: 'property', labLabel: 'Open Property Fuzzer',
      title: 'Property-Based, Contract & Mutation Testing',
      body: `
        <p>Example-based tests only check cases you remembered to type. Three advanced techniques find the bugs humans miss:</p>
        <ul>
          <li><strong>Property-Based Testing:</strong> State mathematical invariants (<em>sorted</em>, <em>idempotent</em>, <em>roundtrip</em>) and let a generator fuzz 200+ inputs, automatically <strong>shrinking</strong> failures to the smallest counterexample.</li>
          <li><strong>Mutation Testing:</strong> Deliberately inject small faults (<code>&gt;=</code> → <code>&gt;</code>, <code>&amp;&amp;</code> → <code>||</code>) to expose weak assertions hiding behind 100% line coverage.</li>
          <li><strong>Contract Testing:</strong> Verify producer/consumer API schemas independently so distributed services stay compatible.</li>
        </ul>`
    },
    {
      id: 13, level: 'Advanced', est: '8 min', labView: 'smells', labLabel: 'Analyze Legacy Code',
      title: 'Refactoring Legacy Code Safely',
      body: `
        <p>Michael Feathers defines legacy code simply as <em>code without tests</em>. Never rewrite from scratch in panic — tighten a safety net step by step:</p>
        <ol>
          <li><strong>Characterization tests:</strong> Lock down what the system currently outputs (warts included).</li>
          <li><strong>Find seams:</strong> Introduce minimal injection points for clocks, files, or databases.</li>
          <li><strong>Small atomic commits:</strong> Separate structural refactoring PRs from behavioral feature PRs.</li>
          <li><strong>Strangler Fig pattern:</strong> Route new features through the clean module and migrate old slices gradually.</li>
        </ol>`
    },
    {
      id: 14, level: 'Advanced', est: '7 min', labView: 'smells', labLabel: 'Measure Complexity',
      title: 'Code Smells, Complexity & Technical Debt',
      body: `
        <p>Technical debt isn't always bad — deliberate debt lets startups validate hypotheses quickly, as long as interest is paid down before velocity collapses.</p>
        <h4>High-Signal Smells to Track</h4>
        <ul>
          <li><strong>Cyclomatic Complexity &gt; 10:</strong> Too many branching paths — extract helpers or strategy maps.</li>
          <li><strong>Shotgun Surgery:</strong> One small feature edit forces touches across 12 unrelated files.</li>
          <li><strong>Deep Nesting &amp; Long Parameter Lists:</strong> Replace with guard clauses and cohesive options objects.</li>
          <li><strong>Swallowed Exceptions:</strong> Silent error traps masking production drift.</li>
        </ul>`
    },
    {
      id: 15, level: 'Advanced', est: '7 min', labView: 'adr', labLabel: 'Try PR Review Studio',
      title: 'Effective Code Reviews & Engineering Communication',
      body: `
        <p>Great code reviews elevate the entire team's engineering bar while keeping momentum high.</p>
        <ul>
          <li><strong>Prioritize severity:</strong> Prefix comments with <code>blocker:</code>, <code>suggestion:</code>, <code>nit:</code>, <code>question:</code>, or <code>praise:</code>.</li>
          <li><strong>Focus on risk first:</strong> Correctness, security (injection, auth), data loss, concurrency, and rollback safety beat formatting debates (automate lint/format!).</li>
          <li><strong>Keep PRs small:</strong> Reviewers catch far more real bugs in a 150-line PR than a 1,500-line dump.</li>
        </ul>`
    },
    {
      id: 16, level: 'Expert', est: '9 min', labView: 'arch', labLabel: 'Explore Architecture Lab',
      title: 'Clean, Hexagonal & Modular Monolith Architecture',
      body: `
        <p>Architecture is the art of deferring expensive decisions and protecting core domain rules from volatile infrastructure.</p>
        <ul>
          <li><strong>Layered (N-Tier):</strong> Great simplicity for straightforward CRUD apps.</li>
          <li><strong>Hexagonal / Clean Architecture:</strong> Strict inward Dependency Rule keeps frameworks, ORMs, and HTTP layers replaceable at the outer edge.</li>
          <li><strong>Modular Monolith:</strong> The high-leverage default for most growing companies — ACID transactions and zero network tax while preserving clean module seams for future extraction.</li>
        </ul>`
    },
    {
      id: 17, level: 'Expert', est: '9 min', labView: 'arch', labLabel: 'Run Readiness Scorer',
      title: 'Domain-Driven Design (Bounded Contexts, Aggregates, Events)',
      body: `
        <p>DDD tackles accidental complexity when business language diverges across teams (e.g., "Customer" means different fields to Billing, Shipping, and Support).</p>
        <ul>
          <li><strong>Ubiquitous Language:</strong> Engineers and domain experts share exact vocabulary in docs, types, and tests.</li>
          <li><strong>Bounded Contexts:</strong> Explicit linguistic &amp; model boundaries preventing giant tangled shared schemas.</li>
          <li><strong>Aggregates:</strong> Transactional consistency boundaries enforcing invariants through a single root entity.</li>
          <li><strong>Domain Events:</strong> Immutable past-tense facts (<code>OrderPlaced</code>, <code>PaymentCaptured</code>) decoupling contexts cleanly.</li>
        </ul>`
    },
    {
      id: 18, level: 'Expert', est: '8 min', labView: 'adr', labLabel: 'Open ADR Generator',
      title: 'ADRs, RFCs, Estimation & Staff-Level Technical Strategy',
      body: `
        <p>At Staff/Principal levels, impact shifts from single-file craft to guiding multi-quarter technical decisions transparently.</p>
        <ul>
          <li><strong>ADRs (Architecture Decision Records):</strong> Short 1-page immutable markdown docs recording <em>Context, Options Considered, Decision, and Trade-offs</em> right next to the code.</li>
          <li><strong>RFCs / Design Docs:</strong> Align stakeholders <em>before</em> writing expensive migrations; explicitly list non-goals and rollback plans.</li>
          <li><strong>Honest Estimation:</strong> Quote ranges with confidence levels, surface unknown risks early, and slice work into independently shippable milestones.</li>
        </ul>
        <p>Draft and export a copy-ready Markdown ADR inside the <strong>ADR &amp; PR Review Studio</strong>.</p>`
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
