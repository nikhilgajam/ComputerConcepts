/* ============================================================================
   Testing & Software Engineering Studio — Core Interactive Engines
   Zero-dependency, 100% offline. Exposed as window.SWEEngines.
   ============================================================================ */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     1. DESIGN PATTERNS (10 GoF + Modern Patterns)
     ------------------------------------------------------------------------ */
  const DESIGN_PATTERNS = [
    {
      id: 'factory', name: 'Factory Method', category: 'Creational',
      tagline: 'Create objects without binding callers to concrete classes.',
      problem: 'Callers scatter `new StripeClient()`, `new PayPalClient()`, and `if/else` setup logic across dozens of files. Adding a provider forces edits everywhere.',
      solution: 'Centralize instantiation behind a factory function or creator interface. Callers depend only on the shared contract (`charge(amount)`).',
      whenNot: 'Skip when there is only one implementation and no realistic plan for variants — a plain constructor or object literal is simpler (YAGNI).',
      umlSvg: `<svg viewBox="0 0 540 165" class="svg-box">
        <defs><marker id="arrF" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 L10 5 L0 9 z" fill="#38bdf8"/></marker></defs>
        <rect x="20" y="20" width="160" height="58" rx="6" fill="#131c2b" stroke="#38bdf8"/>
        <text x="100" y="40" text-anchor="middle" fill="#7dd3fc" font-size="11" font-family="monospace">&lt;&lt;creator&gt;&gt;</text>
        <text x="100" y="56" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">PaymentFactory</text>
        <text x="100" y="70" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">+ create(provider)</text>
        <line x1="180" y1="49" x2="250" y2="49" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="4 3" marker-end="url(#arrF)"/>
        <text x="215" y="42" text-anchor="middle" fill="#94a3b8" font-size="9.5">creates</text>
        <rect x="255" y="18" width="175" height="56" rx="6" fill="#131c2b" stroke="#34d399"/>
        <text x="342" y="36" text-anchor="middle" fill="#6ee7b7" font-size="10.5" font-family="monospace">&lt;&lt;interface&gt;&gt;</text>
        <text x="342" y="51" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">PaymentGateway</text>
        <text x="342" y="65" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">+ charge(cents)</text>
        <rect x="195" y="106" width="135" height="44" rx="5" fill="#0b0f17" stroke="#818cf8"/>
        <text x="262" y="126" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="600">StripeGateway</text>
        <text x="262" y="140" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">fee: 2.9% + 30¢</text>
        <rect x="355" y="106" width="150" height="44" rx="5" fill="#0b0f17" stroke="#818cf8"/>
        <text x="430" y="126" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="600">BankTransfer</text>
        <text x="430" y="140" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">fee: flat 50¢</text>
        <path d="M262 106 L310 74 M430 106 L375 74" stroke="#34d399" stroke-width="1.4" stroke-dasharray="3 3"/>
      </svg>`,
      before: `// Tightly coupled to concrete constructors
function checkout(kind, cents) {
  if (kind === 'stripe') {
    const gw = new StripeGateway(process.env.STRIPE_KEY);
    return gw.chargeCard(cents);
  } else if (kind === 'paypal') {
    const gw = new PayPalGateway(process.env.PP_ID);
    return gw.sendPayment(cents);
  }
  throw new Error('Unknown');
}`,
      after: `const REGISTRY = {
  stripe: () => ({ name: 'Stripe', fee: c => Math.round(c * 0.029) + 30 }),
  paypal: () => ({ name: 'PayPal', fee: c => Math.round(c * 0.034) + 49 }),
  ach:    () => ({ name: 'ACH Bank', fee: () => 50 }),
};
function createGateway(kind) {
  const make = REGISTRY[kind];
  if (!make) throw new Error('Unsupported provider: ' + kind);
  return make();
}`,
      demoType: 'factory'
    },
    {
      id: 'builder', name: 'Builder', category: 'Creational',
      tagline: 'Construct complex objects step-by-step with readable defaults.',
      problem: 'Telescoping constructors like `new Query("users", null, true, 50, 0, ["id"], "DESC")` are unreadable and invite silent parameter-order bugs.',
      solution: 'Expose fluent chained methods that configure optional fields cleanly, validate invariants once, and return an immutable object from `.build()`.',
      whenNot: 'For simple DTOs with 2–4 fields, a plain JS options object `{ limit: 50, offset: 0 }` is much cleaner than a Builder class.',
      umlSvg: `<svg viewBox="0 0 540 155" class="svg-box">
        <defs><marker id="arrB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 L10 5 L0 9 z" fill="#38bdf8"/></marker></defs>
        <rect x="24" y="25" width="210" height="105" rx="6" fill="#131c2b" stroke="#38bdf8"/>
        <text x="129" y="45" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">HttpRequestBuilder</text>
        <line x1="24" y1="53" x2="234" y2="53" stroke="#1e293b"/>
        <text x="36" y="70" fill="#cbd5e1" font-size="10.5" font-family="monospace">+ method(m): this</text>
        <text x="36" y="86" fill="#cbd5e1" font-size="10.5" font-family="monospace">+ header(k, v): this</text>
        <text x="36" y="102" fill="#cbd5e1" font-size="10.5" font-family="monospace">+ retry(n): this</text>
        <text x="36" y="118" fill="#6ee7b7" font-size="10.5" font-family="monospace">+ build(): Request</text>
        <line x1="234" y1="78" x2="318" y2="78" stroke="#38bdf8" stroke-width="1.6" marker-end="url(#arrB)"/>
        <text x="276" y="70" text-anchor="middle" fill="#94a3b8" font-size="9.5">validates &amp; freezes</text>
        <rect x="322" y="38" width="190" height="80" rx="6" fill="#0b0f17" stroke="#34d399"/>
        <text x="417" y="58" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">HttpRequest</text>
        <text x="417" y="74" text-anchor="middle" fill="#6ee7b7" font-size="10" font-family="monospace">(immutable product)</text>
        <text x="417" y="92" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">method, url, headers,</text>
        <text x="417" y="106" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">timeoutMs, retries</text>
      </svg>`,
      before: `// Telescoping positional arguments — impossible to read!
const req = createRequest(
  'POST', '/api/orders',
  { 'Content-Type': 'application/json' },
  null, true, 3000, 3, true
);`,
      after: `const req = new RequestBuilder('/api/orders')
  .method('POST')
  .header('Content-Type', 'application/json')
  .timeout(3000)
  .retries(3)
  .idempotent(true)
  .build(); // Object.freeze(result)`,
      demoType: 'builder'
    },
    {
      id: 'singleton', name: 'Singleton', category: 'Creational',
      tagline: 'Guarantee a single shared instance with controlled access.',
      problem: 'Multiple modules accidentally open separate database pools or duplicate global config caches, exhausting connections and drifting out of sync.',
      solution: 'Guard creation behind a module-level or static accessor that returns the exact same instance on every call (in JS/Node, ES modules are naturally singletons).',
      whenNot: 'Avoid for mutable business state! Global singletons hide dependencies, break parallel unit tests, and create ordering bugs. Prefer Dependency Injection.',
      umlSvg: `<svg viewBox="0 0 540 145" class="svg-box">
        <rect x="36" y="45" width="120" height="50" rx="6" fill="#0b0f17" stroke="#818cf8"/>
        <text x="96" y="74" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="600">Service A &amp; B</text>
        <path d="M156 62 L248 62 M156 78 L248 78" stroke="#38bdf8" stroke-width="1.5"/>
        <rect x="252" y="22" width="235" height="98" rx="6" fill="#131c2b" stroke="#fbbf24"/>
        <text x="370" y="43" text-anchor="middle" fill="#fde68a" font-size="12" font-weight="700">ConfigRegistry (Singleton)</text>
        <line x1="252" y1="51" x2="487" y2="51" stroke="#1e293b"/>
        <text x="266" y="69" fill="#94a3b8" font-size="10.5" font-family="monospace">- static instance = null</text>
        <text x="266" y="86" fill="#6ee7b7" font-size="10.5" font-family="monospace">+ static getInstance()</text>
        <text x="266" y="103" fill="#cbd5e1" font-size="10" font-family="monospace">returns identical ref (===)</text>
      </svg>`,
      before: `// Every caller allocates a brand-new pool
class ConnectionPool {
  constructor() { this.id = Math.random(); }
}
const a = new ConnectionPool();
const b = new ConnectionPool();
console.log(a === b); // false (leaked pool!)`,
      after: `class ConnectionPool {
  static #instance = null;
  static getInstance() {
    if (!this.#instance) {
      this.#instance = new ConnectionPool();
    }
    return this.#instance;
  }
}
ConnectionPool.getInstance() === ConnectionPool.getInstance(); // true`,
      demoType: 'singleton'
    },
    {
      id: 'adapter', name: 'Adapter', category: 'Structural',
      tagline: 'Translate an incompatible API into the interface your app expects.',
      problem: 'A legacy billing SDK expects `make_txn(total_usd, user_code)` and returns `{ ok: 1 }`, while your domain expects `charge(cents, customerId) → { success }`.',
      solution: 'Wrap the third-party SDK inside a tiny Adapter class that maps parameters and return shapes cleanly, keeping vendor quirks isolated.',
      whenNot: 'If you own both sides of the API and can change them directly, refactor the interface instead of adding translation layers.',
      umlSvg: `<svg viewBox="0 0 540 140" class="svg-box">
        <rect x="20" y="42" width="118" height="54" rx="6" fill="#0b0f17" stroke="#818cf8"/>
        <text x="79" y="67" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="600">Checkout</text>
        <text x="79" y="83" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="monospace">charge(cents)</text>
        <line x1="138" y1="69" x2="188" y2="69" stroke="#38bdf8" stroke-width="1.6"/>
        <rect x="190" y="30" width="160" height="78" rx="6" fill="#131c2b" stroke="#38bdf8"/>
        <text x="270" y="50" text-anchor="middle" fill="#7dd3fc" font-size="10.5" font-family="monospace">&lt;&lt;adapter&gt;&gt;</text>
        <text x="270" y="68" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">LegacyPayAdapter</text>
        <text x="270" y="86" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="monospace">cents → dollars, ok → bool</text>
        <line x1="350" y1="69" x2="395" y2="69" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="4 3"/>
        <rect x="398" y="42" width="122" height="54" rx="6" fill="#0b0f17" stroke="#fbbf24"/>
        <text x="459" y="66" text-anchor="middle" fill="#fde68a" font-size="11.5" font-weight="600">LegacySDK</text>
        <text x="459" y="82" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="monospace">make_txn(usd)</text>
      </svg>`,
      before: `// Vendor API leaks everywhere into domain logic
const res = legacySdk.make_txn(amountCents / 100, 'USD');
if (res.code === 200 && res.ok === 1) {
  markPaid(res.ref_no);
}`,
      after: `class LegacyPayAdapter {
  constructor(sdk) { this.sdk = sdk; }
  charge(cents) {
    const r = this.sdk.make_txn(cents / 100, 'USD');
    return { ok: r.ok === 1, txId: r.ref_no };
  }
}`,
      demoType: 'adapter'
    },
    {
      id: 'decorator', name: 'Decorator', category: 'Structural',
      tagline: 'Stack composable behaviors dynamically without subclass explosion.',
      problem: 'Adding logging, retry, caching, and compression via inheritance explodes into `CachedCompressedLoggedFetcher`, `RetriedLoggedFetcher`, etc.',
      solution: 'Wrap an object in middleware/decorator layers that share the exact same interface, delegating and enhancing calls at runtime.',
      whenNot: 'Deep stacks of 8+ decorators make stack traces harder to debug; keep pipelines shallow and document execution order.',
      umlSvg: `<svg viewBox="0 0 540 140" class="svg-box">
        <rect x="20" y="20" width="498" height="100" rx="10" fill="rgba(56,189,248,0.06)" stroke="#38bdf8" stroke-dasharray="5 3"/>
        <text x="36" y="39" fill="#7dd3fc" font-size="11" font-family="monospace">TimingDecorator</text>
        <rect x="65" y="46" width="415" height="62" rx="8" fill="rgba(129,140,248,0.08)" stroke="#818cf8"/>
        <text x="80" y="63" fill="#c7d2fe" font-size="11" font-family="monospace">CacheDecorator</text>
        <rect x="125" y="69" width="310" height="30" rx="6" fill="#0b0f17" stroke="#34d399"/>
        <text x="280" y="88" text-anchor="middle" fill="#6ee7b7" font-size="11" font-family="monospace">Core Notifier / DataSource</text>
      </svg>`,
      before: `class EmailWithLogAndRetry extends EmailWithRetry {
  // Exponential subclass explosion for every combo!
}`,
      after: `// Compose any combination at runtime
let price = baseItem;
price = withDiscount(price, 0.10);
price = withTax(price, 0.08);
price = withGiftWrap(price, 4.99);
price.cost();`,
      demoType: 'decorator'
    },
    {
      id: 'facade', name: 'Facade', category: 'Structural',
      tagline: 'Provide one clean entry point over a noisy multi-service subsystem.',
      problem: 'Starting a video export requires calling `Demuxer`, `Codec`, `AudioMixer`, `BitrateScaler`, and `Muxer` in the exact right sequence.',
      solution: 'Expose a single `OrderFacade.placeOrder()` or `VideoConverter.convert()` method that orchestrates subsystem internals cleanly.',
      whenNot: 'Guard against turning a Facade into a "God Object" that accumulates unrelated business rules instead of delegating.',
      umlSvg: `<svg viewBox="0 0 540 150" class="svg-box">
        <rect x="20" y="52" width="102" height="44" rx="6" fill="#0b0f17" stroke="#818cf8"/>
        <text x="71" y="78" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="600">Client</text>
        <line x1="122" y1="74" x2="178" y2="74" stroke="#38bdf8" stroke-width="1.8"/>
        <rect x="180" y="42" width="146" height="64" rx="6" fill="#131c2b" stroke="#38bdf8"/>
        <text x="253" y="69" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">OrderFacade</text>
        <text x="253" y="87" text-anchor="middle" fill="#6ee7b7" font-size="10" font-family="monospace">+ placeOrder()</text>
        <path d="M326 60 L386 34 M326 74 L386 74 M326 88 L386 114" stroke="#94a3b8" stroke-width="1.4"/>
        <rect x="388" y="18" width="128" height="30" rx="5" fill="#0b0f17" stroke="#34d399"/>
        <text x="452" y="37" text-anchor="middle" fill="#cbd5e1" font-size="11">InventoryService</text>
        <rect x="388" y="59" width="128" height="30" rx="5" fill="#0b0f17" stroke="#fbbf24"/>
        <text x="452" y="78" text-anchor="middle" fill="#cbd5e1" font-size="11">PaymentService</text>
        <rect x="388" y="100" width="128" height="30" rx="5" fill="#0b0f17" stroke="#c084fc"/>
        <text x="452" y="119" text-anchor="middle" fill="#cbd5e1" font-size="11">EmailNotifier</text>
      </svg>`,
      before: `// Caller coordinates 4 subsystems manually
inventory.reserve(sku, qty);
const auth = billing.charge(user, total);
warehouse.schedule(auth.id, address);
mailer.sendReceipt(user.email, auth.id);`,
      after: `// Single cohesive entry point
const receipt = orderFacade.placeOrder({
  user, sku, qty, address
});`,
      demoType: 'facade'
    },
    {
      id: 'proxy', name: 'Proxy', category: 'Structural',
      tagline: 'Control access, caching, rate limits, or lazy loading transparently.',
      problem: 'Repeatedly querying the same slow API key wastes quota and latency, or sensitive methods lack an authorization gate.',
      solution: 'Place a surrogate with the same interface in front of the real subject to intercept calls (cache hit, auth check, lazy init, audit log).',
      whenNot: 'Avoid hiding surprising network calls or heavy side effects inside property-access proxies; prefer explicit methods.',
      umlSvg: `<svg viewBox="0 0 540 140" class="svg-box">
        <rect x="24" y="45" width="96" height="48" rx="6" fill="#0b0f17" stroke="#818cf8"/>
        <text x="72" y="73" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="600">Caller</text>
        <line x1="120" y1="69" x2="180" y2="69" stroke="#38bdf8" stroke-width="1.6"/>
        <rect x="182" y="30" width="158" height="78" rx="6" fill="#131c2b" stroke="#c084fc"/>
        <text x="261" y="52" text-anchor="middle" fill="#e9d5ff" font-size="12" font-weight="700">CachingProxy</text>
        <text x="261" y="70" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">if (cache.has(k))</text>
        <text x="261" y="85" text-anchor="middle" fill="#6ee7b7" font-size="10" font-family="monospace">  return cache.get(k)</text>
        <line x1="340" y1="69" x2="395" y2="69" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="4 3"/>
        <text x="367" y="61" text-anchor="middle" fill="#94a3b8" font-size="9">miss</text>
        <rect x="398" y="45" width="120" height="48" rx="6" fill="#0b0f17" stroke="#34d399"/>
        <text x="458" y="73" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="600">RealAPI</text>
      </svg>`,
      before: `// No caching or guardrails
const user = await api.fetchUser(id);`,
      after: `function createCachingProxy(target) {
  const cache = new Map();
  return {
    get(key) {
      if (cache.has(key)) return { val: cache.get(key), hit: true };
      const val = target.get(key);
      cache.set(key, val);
      return { val, hit: false };
    }
  };
}`,
      demoType: 'proxy'
    },
    {
      id: 'observer', name: 'Observer', category: 'Behavioral',
      tagline: 'Broadcast state changes to decoupled subscribers dynamically.',
      problem: 'Whenever an order ships, the Order class directly imports Email, SMS, Slack, and Analytics — adding a listener means editing Order.',
      solution: 'The Subject maintains a subscriber list and emits events (`notify(event)`). Listeners attach and detach independently at runtime.',
      whenNot: 'Unbounded or deeply chained observers cause cascading updates and memory leaks if subscribers forget to unsubscribe.',
      umlSvg: `<svg viewBox="0 0 540 155" class="svg-box">
        <rect x="26" y="38" width="166" height="78" rx="6" fill="#131c2b" stroke="#38bdf8"/>
        <text x="109" y="60" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">EventBus (Subject)</text>
        <text x="109" y="79" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">+ subscribe(fn)</text>
        <text x="109" y="95" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">+ emit(event)</text>
        <path d="M192 60 L328 32 M192 77 L328 77 M192 94 L328 122" stroke="#34d399" stroke-width="1.5"/>
        <text x="262" y="29" fill="#6ee7b7" font-size="9.5">notify()</text>
        <rect x="330" y="16" width="175" height="32" rx="5" fill="#0b0f17" stroke="#818cf8"/>
        <text x="417" y="36" text-anchor="middle" fill="#cbd5e1" font-size="11">EmailSubscriber</text>
        <rect x="330" y="61" width="175" height="32" rx="5" fill="#0b0f17" stroke="#fbbf24"/>
        <text x="417" y="81" text-anchor="middle" fill="#cbd5e1" font-size="11">SlackSubscriber</text>
        <rect x="330" y="106" width="175" height="32" rx="5" fill="#0b0f17" stroke="#c084fc"/>
        <text x="417" y="126" text-anchor="middle" fill="#cbd5e1" font-size="11">MetricsSubscriber</text>
      </svg>`,
      before: `function publishOrder(order) {
  emailService.send(order);
  slackBot.notify(order);
  analytics.track('order', order);
}`,
      after: `class EventBus {
  #subs = new Map();
  on(id, fn) { this.#subs.set(id, fn); }
  off(id)    { this.#subs.delete(id); }
  emit(evt)  { this.#subs.forEach(fn => fn(evt)); }
}`,
      demoType: 'observer'
    },
    {
      id: 'strategy', name: 'Strategy', category: 'Behavioral',
      tagline: 'Swap algorithms cleanly at runtime without giant if/switch chains.',
      problem: 'A shipping calculator accumulates nested `if (mode === "express") ... else if (mode === "overnight") ...` branches that violate Open/Closed.',
      solution: 'Encapsulate each algorithm behind a common function signature and pass the chosen strategy into the Context object.',
      whenNot: 'For 2 trivial one-line branches that rarely change, a plain `if/else` or ternary is clearer than creating strategy objects.',
      umlSvg: `<svg viewBox="0 0 540 150" class="svg-box">
        <rect x="24" y="42" width="160" height="62" rx="6" fill="#131c2b" stroke="#38bdf8"/>
        <text x="104" y="66" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">ShippingCalc</text>
        <text x="104" y="84" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">strategy.quote(kg, km)</text>
        <line x1="184" y1="73" x2="245" y2="73" stroke="#34d399" stroke-width="1.6"/>
        <rect x="248" y="18" width="265" height="32" rx="5" fill="#0b0f17" stroke="#34d399"/>
        <text x="380" y="38" text-anchor="middle" fill="#6ee7b7" font-size="11" font-family="monospace">Standard: $5 + $1.20/kg</text>
        <rect x="248" y="59" width="265" height="32" rx="5" fill="#0b0f17" stroke="#fbbf24"/>
        <text x="380" y="79" text-anchor="middle" fill="#fde68a" font-size="11" font-family="monospace">Express:  $12 + $2.80/kg</text>
        <rect x="248" y="100" width="265" height="32" rx="5" fill="#0b0f17" stroke="#fb7185"/>
        <text x="380" y="120" text-anchor="middle" fill="#fecdd3" font-size="11" font-family="monospace">Freight:  $25 + $0.90/kg + km</text>
      </svg>`,
      before: `function quote(mode, kg, km) {
  if (mode === 'standard') return 5 + kg * 1.2;
  if (mode === 'express')  return 12 + kg * 2.8;
  if (mode === 'freight')  return 25 + kg * 0.9 + km * 0.08;
}`,
      after: `const STRATEGIES = {
  standard: (kg)     => 5 + kg * 1.2,
  express:  (kg)     => 12 + kg * 2.8,
  freight:  (kg, km) => 25 + kg * 0.9 + km * 0.08,
};
const quote = (fn, kg, km) => fn(kg, km);`,
      demoType: 'strategy'
    },
    {
      id: 'command', name: 'Command', category: 'Behavioral',
      tagline: 'Turn actions into objects to support Undo/Redo, queues, and logs.',
      problem: 'Direct mutations like `text += "hi"` throw away history, making Undo/Redo, job queueing, or macro replay painful.',
      solution: 'Represent each operation as `{ execute(), undo() }` and push executed commands onto a history stack (with a parallel redo stack).',
      whenNot: 'Skip for simple fire-and-forget CRUD where undo, queueing, or auditing is never needed — it adds boilerplate.',
      umlSvg: `<svg viewBox="0 0 540 145" class="svg-box">
        <rect x="22" y="38" width="142" height="68" rx="6" fill="#131c2b" stroke="#38bdf8"/>
        <text x="93" y="61" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">CommandBus</text>
        <text x="93" y="79" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">history[], redo[]</text>
        <text x="93" y="94" text-anchor="middle" fill="#6ee7b7" font-size="10" font-family="monospace">run / undo / redo</text>
        <line x1="164" y1="72" x2="218" y2="72" stroke="#38bdf8" stroke-width="1.6"/>
        <rect x="220" y="32" width="150" height="80" rx="6" fill="#0b0f17" stroke="#c084fc"/>
        <text x="295" y="52" text-anchor="middle" fill="#e9d5ff" font-size="10.5" font-family="monospace">&lt;&lt;command&gt;&gt;</text>
        <text x="295" y="70" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">Add / Multiply</text>
        <text x="295" y="88" text-anchor="middle" fill="#6ee7b7" font-size="10" font-family="monospace">+ execute(state)</text>
        <text x="295" y="102" text-anchor="middle" fill="#fda4af" font-size="10" font-family="monospace">+ undo(state)</text>
        <line x1="370" y1="72" x2="412" y2="72" stroke="#34d399" stroke-width="1.6"/>
        <rect x="414" y="46" width="102" height="52" rx="6" fill="#0b0f17" stroke="#34d399"/>
        <text x="465" y="76" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="600">Receiver</text>
      </svg>`,
      before: `// Mutation destroys previous state
let balance = 100;
balance += 50; // cannot cleanly undo if chained`,
      after: `class CommandManager {
  undoStack = []; redoStack = [];
  exec(cmd) { cmd.do(); this.undoStack.push(cmd); this.redoStack = []; }
  undo() { const c = this.undoStack.pop(); if (c) { c.undo(); this.redoStack.push(c); } }
  redo() { const c = this.redoStack.pop(); if (c) { c.do(); this.undoStack.push(c); } }
}`,
      demoType: 'command'
    }
  ];

  /* ------------------------------------------------------------------------
     2. SOLID PRINCIPLES
     ------------------------------------------------------------------------ */
  const SOLID_PRINCIPLES = [
    {
      id: 'SRP', name: 'Single Responsibility', letter: 'S',
      motto: 'A module should have one, and only one, reason to change.',
      couplingBefore: 82, testabilityBefore: 28,
      couplingAfter: 22, testabilityAfter: 94,
      beforeLabel: 'God Class: UserManager',
      before: `class UserManager {
  register(email, pass) {
    if (!email.includes('@')) throw new Error('Bad email');
    const hash = bcryptHash(pass);
    db.query('INSERT INTO users VALUES (?,?)', [email, hash]);
    smtp.send(email, 'Welcome!');
    logger.writeFile('/var/log/app.log', 'Registered ' + email);
  }
}`,
      afterLabel: 'Focused Collaborators',
      after: `class RegistrationService {
  constructor(repo, hasher, mailer) {
    this.repo = repo; this.hasher = hasher; this.mailer = mailer;
  }
  register(email, pass) {
    assertValidEmail(email);            // Validation
    const hash = this.hasher.hash(pass);// Security
    const user = this.repo.save(email, hash); // Persistence
    this.mailer.sendWelcome(user);      // Notification
    return user;
  }
}`,
      impact: 'Changing SMTP templates, swapping databases, or editing password rules now touches exactly ONE small file instead of risking every concern.'
    },
    {
      id: 'OCP', name: 'Open / Closed', letter: 'O',
      motto: 'Open for extension, closed for modification.',
      couplingBefore: 76, testabilityBefore: 40,
      couplingAfter: 20, testabilityAfter: 92,
      beforeLabel: 'Modified on Every New Tier',
      before: `function calcDiscount(price, tier) {
  if (tier === 'silver') return price * 0.95;
  if (tier === 'gold')   return price * 0.85;
  // Every new promo forces editing tested code!
  if (tier === 'vip')    return price * 0.75;
  return price;
}`,
      afterLabel: 'Extensible Policy Registry',
      after: `const DISCOUNT_POLICIES = new Map([
  ['silver', p => p * 0.95],
  ['gold',   p => p * 0.85],
]);
function registerPolicy(name, fn) { DISCOUNT_POLICIES.set(name, fn); }
function calcDiscount(price, tier) {
  return (DISCOUNT_POLICIES.get(tier) || (p => p))(price);
}`,
      impact: 'New discount strategies are added as new entries/modules without reopening core checkout math or risking regressions in existing tiers.'
    },
    {
      id: 'LSP', name: 'Liskov Substitution', letter: 'L',
      motto: 'Subtypes must be safely substitutable for their base type.',
      couplingBefore: 74, testabilityBefore: 35,
      couplingAfter: 18, testabilityAfter: 95,
      beforeLabel: 'Broken Subclass Contract',
      before: `class Rectangle {
  setWidth(w) { this.w = w; }
  setHeight(h) { this.h = h; }
  area() { return this.w * this.h; }
}
class Square extends Rectangle {
  setWidth(w)  { this.w = this.h = w; } // violates caller expectation!
  setHeight(h) { this.w = this.h = h; }
}
// Caller test fails for Square: setWidth(5); setHeight(4); area() !== 20`,
      afterLabel: 'Honest Shared Contract',
      after: `// Separate immutable shapes sharing Shape { area() }
class Rectangle {
  constructor(w, h) { this.w = w; this.h = h; }
  area() { return this.w * this.h; }
}
class Square {
  constructor(side) { this.side = side; }
  area() { return this.side * this.side; }
}`,
      impact: 'Callers never need `if (x instanceof Square)` defensive checks. No surprise thrown exceptions or mutated invariants in subclasses.'
    },
    {
      id: 'ISP', name: 'Interface Segregation', letter: 'I',
      motto: 'Clients should not be forced to depend on methods they do not use.',
      couplingBefore: 79, testabilityBefore: 38,
      couplingAfter: 24, testabilityAfter: 93,
      beforeLabel: 'Bloated Fat Interface',
      before: `class Machine {
  print(doc) {}
  scan(doc) {}
  fax(doc) {}
}
class CheapPrinter extends Machine {
  print(doc) { return 'printed'; }
  scan() { throw new Error('Unsupported!'); }
  fax()  { throw new Error('Unsupported!'); }
}`,
      afterLabel: 'Role-Sized Interfaces',
      after: `// Compose only the capabilities a device actually implements
class BasicPrinter {
  print(doc) { return 'printed ' + doc; }
}
class OfficeMFP {
  print(doc) { return 'printed ' + doc; }
  scan(doc)  { return 'scanned ' + doc; }
  fax(doc)   { return 'faxed ' + doc; }
}`,
      impact: 'Mocks in unit tests only stub the 1–2 methods a caller genuinely uses — eliminating brittle boilerplate and surprise NotImplementedError crashes.'
    },
    {
      id: 'DIP', name: 'Dependency Inversion', letter: 'D',
      motto: 'Depend on abstractions, not concrete low-level details.',
      couplingBefore: 88, testabilityBefore: 22,
      couplingAfter: 16, testabilityAfter: 97,
      beforeLabel: 'Hard-Coded Concrete Imports',
      before: `import { PostgresRepo } from './postgres';
import { SendGrid } from './sendgrid';
class OrderService {
  complete(order) {
    new PostgresRepo().save(order); // Impossible to unit test offline!
    new SendGrid().send(order.email);
  }
}`,
      afterLabel: 'Injected Ports / Interfaces',
      after: `class OrderService {
  constructor({ repo, mailer }) { // Injected!
    this.repo = repo; this.mailer = mailer;
  }
  complete(order) {
    this.repo.save(order);
    this.mailer.send(order.email);
  }
}
// Prod: new OrderService({ repo: pgRepo, mailer: sendGrid })
// Test: new OrderService({ repo: inMemRepo, mailer: fakeMailer })`,
      impact: 'Unit tests run in <1ms using in-memory fakes with zero Docker/DB needed, and swapping vendors becomes a 1-line wiring change at startup.'
    }
  ];

  /* ------------------------------------------------------------------------
     3. TEST PYRAMID & MUTATION TESTING ENGINE
     ------------------------------------------------------------------------ */
  function evaluatePyramid(cfg) {
    const unit = Math.max(0, Number(cfg.unit) || 0);
    const integ = Math.max(0, Number(cfg.integration) || 0);
    const e2e = Math.max(0, Number(cfg.e2e) || 0);
    const unitMs = Math.max(1, Number(cfg.unitMs) || 8);
    const integMs = Math.max(10, Number(cfg.integMs) || 450);
    const e2eMs = Math.max(500, Number(cfg.e2eMs) || 12000);
    const flakiness = Math.max(0, Math.min(25, Number(cfg.flakiness) || 4)); // % per E2E

    const total = unit + integ + e2e || 1;
    const uPct = (unit / total) * 100;
    const iPct = (integ / total) * 100;
    const ePct = (e2e / total) * 100;

    // Feedback runtime (parallel factor assumes 4 CI workers for unit/int, 2 for e2e)
    const ciSeconds = (unit * unitMs / 4000) + (integ * integMs / 4000) + (e2e * e2eMs / 2000);
    // Probability entire suite fails spuriously from E2E flake
    const flakeProb = (1 - Math.pow(1 - flakiness / 100, e2e)) * 100;

    // Confidence balances breadth of unit, realism of integration, and key E2E paths
    const rawConf =
      Math.min(45, (unit / 120) * 45) +
      Math.min(35, (integ / 30) * 35) +
      Math.min(20, (e2e / 8) * 20);
    const confidence = Math.round(Math.max(0, Math.min(100, rawConf - flakeProb * 0.25)));

    let shape = 'Balanced Test Pyramid';
    let severity = 'ok';
    let advice = 'Healthy shape: fast unit feedback, realistic integration layer, and a thin, high-signal E2E layer.';

    if (ePct > 35 && ePct >= uPct) {
      shape = 'Anti-Pattern: Ice-Cream Cone';
      severity = 'err';
      advice = 'Too many slow, flaky E2E tests! Push logic assertions down into Unit tests and API contract checks into Integration tests.';
    } else if (iPct > 55) {
      shape = 'Testing Trophy (Integration-Heavy)';
      severity = 'warn';
      advice = 'Good real-world confidence for CRUD/API services — watch CI runtime and keep pure business rules fast in unit tests.';
    } else if (e2e === 0 && integ === 0 && unit > 0) {
      shape = 'Unit-Only (Hourglass Gap)';
      severity = 'warn';
      advice = 'Fast, but blind to wiring bugs, SQL queries, and real browser flows. Add targeted integration and critical-path E2E tests.';
    } else if (uPct < 45 && ePct > 20) {
      shape = 'Inverted / Diamond Drift';
      severity = 'warn';
      advice = 'High E2E share risks slow merges and flake fatigue. Aim roughly for ~70% unit / ~20% integration / ~10% E2E.';
    }

    return {
      total: unit + integ + e2e,
      uPct: Number(uPct.toFixed(1)),
      iPct: Number(iPct.toFixed(1)),
      ePct: Number(ePct.toFixed(1)),
      ciSeconds: Number(ciSeconds.toFixed(1)),
      flakeProb: Number(flakeProb.toFixed(1)),
      confidence,
      shape, severity, advice
    };
  }

  const MUTATION_SUITES = {
    withdraw: {
      name: 'canWithdraw(balance, amount)',
      source: [
        'function canWithdraw(balance, amount) {',
        '  if (amount <= 0) return false;',
        '  if (balance >= amount) {',
        '    return true;',
        '  }',
        '  return false;',
        '}'
      ].join('\n'),
      original: (balance, amount) => {
        if (amount <= 0) return false;
        if (balance >= amount) return true;
        return false;
      },
      mutants: [
        { id: 'M1', line: 2, op: 'Boundary', desc: 'amount <= 0  →  amount < 0', fn: (b, a) => { if (a < 0) return false; if (b >= a) return true; return false; } },
        { id: 'M2', line: 2, op: 'Relational', desc: 'amount <= 0  →  amount == 0', fn: (b, a) => { if (a == 0) return false; if (b >= a) return true; return false; } },
        { id: 'M3', line: 2, op: 'Return Flip', desc: 'return false  →  return true (line 2)', fn: (b, a) => { if (a <= 0) return true; if (b >= a) return true; return false; } },
        { id: 'M4', line: 3, op: 'Boundary', desc: 'balance >= amount  →  balance > amount', fn: (b, a) => { if (a <= 0) return false; if (b > a) return true; return false; } },
        { id: 'M5', line: 3, op: 'Relational', desc: 'balance >= amount  →  balance <= amount', fn: (b, a) => { if (a <= 0) return false; if (b <= a) return true; return false; } },
        { id: 'M6', line: 4, op: 'Return Flip', desc: 'return true  →  return false (line 4)', fn: (b, a) => { if (a <= 0) return false; if (b >= a) return false; return false; } },
        { id: 'M7', line: 6, op: 'Return Flip', desc: 'return false  →  return true (line 6)', fn: (b, a) => { if (a <= 0) return false; if (b >= a) return true; return true; } },
        { id: 'M8', line: 3, op: 'Arithmetic', desc: 'balance >= amount  →  balance - 1 >= amount', fn: (b, a) => { if (a <= 0) return false; if (b - 1 >= a) return true; return false; } }
      ],
      tests: [
        { id: 'T1', label: 'Normal withdrawal: canWithdraw(100, 40) === true', defaultOn: true, args: [100, 40], expected: true, covers: [1, 2, 3, 4, 5, 7] },
        { id: 'T2', label: 'Overdraft rejected: canWithdraw(50, 80) === false', defaultOn: true, args: [50, 80], expected: false, covers: [1, 2, 3, 5, 6, 7] },
        { id: 'T3', label: 'Negative amount: canWithdraw(100, -10) === false', defaultOn: true, args: [100, -10], expected: false, covers: [1, 2, 7] },
        { id: 'T4', label: 'Exact balance edge: canWithdraw(100, 100) === true', defaultOn: false, args: [100, 100], expected: true, covers: [1, 2, 3, 4, 7] },
        { id: 'T5', label: 'Zero amount edge: canWithdraw(100, 0) === false', defaultOn: false, args: [100, 0], expected: false, covers: [1, 2, 7] }
      ]
    },
    discount: {
      name: 'discount(price, tier)',
      source: [
        'function discount(price, tier) {',
        '  if (price <= 0) return 0;',
        '  if (tier === "gold" && price >= 100) {',
        '    return Math.round(price * 0.8);',
        '  }',
        '  if (tier === "silver" || price >= 200) {',
        '    return Math.round(price * 0.9);',
        '  }',
        '  return price;',
        '}'
      ].join('\n'),
      original: (p, t) => {
        if (p <= 0) return 0;
        if (t === 'gold' && p >= 100) return Math.round(p * 0.8);
        if (t === 'silver' || p >= 200) return Math.round(p * 0.9);
        return p;
      },
      mutants: [
        { id: 'M1', line: 2, op: 'Boundary', desc: 'price <= 0  →  price < -10', fn: (p, t) => { if (p < -10) return 0; if (t === 'gold' && p >= 100) return Math.round(p * 0.8); if (t === 'silver' || p >= 200) return Math.round(p * 0.9); return p; } },
        { id: 'M2', line: 3, op: 'Logical', desc: '&&  →  || (gold check)', fn: (p, t) => { if (p <= 0) return 0; if (t === 'gold' || p >= 100) return Math.round(p * 0.8); if (t === 'silver' || p >= 200) return Math.round(p * 0.9); return p; } },
        { id: 'M3', line: 3, op: 'Boundary', desc: 'price >= 100  →  price > 100', fn: (p, t) => { if (p <= 0) return 0; if (t === 'gold' && p > 100) return Math.round(p * 0.8); if (t === 'silver' || p >= 200) return Math.round(p * 0.9); return p; } },
        { id: 'M4', line: 4, op: 'Constant', desc: '0.8  →  0.85 (gold multiplier)', fn: (p, t) => { if (p <= 0) return 0; if (t === 'gold' && p >= 100) return Math.round(p * 0.85); if (t === 'silver' || p >= 200) return Math.round(p * 0.9); return p; } },
        { id: 'M5', line: 6, op: 'Logical', desc: '||  →  && (silver check)', fn: (p, t) => { if (p <= 0) return 0; if (t === 'gold' && p >= 100) return Math.round(p * 0.8); if (t === 'silver' && p >= 200) return Math.round(p * 0.9); return p; } },
        { id: 'M6', line: 6, op: 'Boundary', desc: 'price >= 200  →  price > 200', fn: (p, t) => { if (p <= 0) return 0; if (t === 'gold' && p >= 100) return Math.round(p * 0.8); if (t === 'silver' || p > 200) return Math.round(p * 0.9); return p; } },
        { id: 'M7', line: 7, op: 'Constant', desc: '0.9  →  0.95 (silver multiplier)', fn: (p, t) => { if (p <= 0) return 0; if (t === 'gold' && p >= 100) return Math.round(p * 0.8); if (t === 'silver' || p >= 200) return Math.round(p * 0.95); return p; } },
        { id: 'M8', line: 9, op: 'Return', desc: 'return price  →  return 0', fn: (p, t) => { if (p <= 0) return 0; if (t === 'gold' && p >= 100) return Math.round(p * 0.8); if (t === 'silver' || p >= 200) return Math.round(p * 0.9); return 0; } }
      ],
      tests: [
        { id: 'T1', label: 'Gold big order: discount(150, "gold") === 120', defaultOn: true, args: [150, 'gold'], expected: 120, covers: [1, 2, 3, 4, 5, 10] },
        { id: 'T2', label: 'Silver big order: discount(250, "silver") === 225', defaultOn: true, args: [250, 'silver'], expected: 225, covers: [1, 2, 3, 5, 6, 7, 8, 10] },
        { id: 'T3', label: 'Basic small order: discount(50, "basic") === 50', defaultOn: true, args: [50, 'basic'], expected: 50, covers: [1, 2, 3, 5, 6, 8, 9, 10] },
        { id: 'T4', label: 'Negative price: discount(-10, "gold") === 0', defaultOn: true, args: [-10, 'gold'], expected: 0, covers: [1, 2, 10] },
        { id: 'T5', label: 'Gold boundary: discount(100, "gold") === 80', defaultOn: false, args: [100, 'gold'], expected: 80, covers: [1, 2, 3, 4, 10] },
        { id: 'T6', label: 'Gold small order: discount(50, "gold") === 50', defaultOn: false, args: [50, 'gold'], expected: 50, covers: [1, 2, 3, 6, 9, 10] },
        { id: 'T7', label: 'Silver small order: discount(80, "silver") === 72', defaultOn: false, args: [80, 'silver'], expected: 72, covers: [1, 2, 3, 6, 7, 10] },
        { id: 'T8', label: 'Bulk basic edge: discount(200, "basic") === 180', defaultOn: false, args: [200, 'basic'], expected: 180, covers: [1, 2, 3, 6, 7, 10] },
        { id: 'T9', label: 'Zero price edge: discount(0, "silver") === 0', defaultOn: false, args: [0, 'silver'], expected: 0, covers: [1, 2, 10] }
      ]
    },
    leapyear: {
      name: 'isLeapYear(year)',
      source: [
        'function isLeapYear(year) {',
        '  if (year % 400 === 0) return true;',
        '  if (year % 100 === 0) return false;',
        '  if (year % 4 === 0) return true;',
        '  return false;',
        '}'
      ].join('\n'),
      original: (y) => {
        if (y % 400 === 0) return true;
        if (y % 100 === 0) return false;
        if (y % 4 === 0) return true;
        return false;
      },
      mutants: [
        { id: 'M1', line: 2, op: 'Return Flip', desc: '400 rule: return true  →  return false', fn: (y) => { if (y % 400 === 0) return false; if (y % 100 === 0) return false; if (y % 4 === 0) return true; return false; } },
        { id: 'M2', line: 2, op: 'Constant', desc: 'year % 400  →  year % 40', fn: (y) => { if (y % 40 === 0) return true; if (y % 100 === 0) return false; if (y % 4 === 0) return true; return false; } },
        { id: 'M3', line: 3, op: 'Return Flip', desc: '100 rule: return false  →  return true', fn: (y) => { if (y % 400 === 0) return true; if (y % 100 === 0) return true; if (y % 4 === 0) return true; return false; } },
        { id: 'M4', line: 3, op: 'Constant', desc: 'year % 100  →  year % 200', fn: (y) => { if (y % 400 === 0) return true; if (y % 200 === 0) return false; if (y % 4 === 0) return true; return false; } },
        { id: 'M5', line: 4, op: 'Return Flip', desc: '4 rule: return true  →  return false', fn: (y) => { if (y % 400 === 0) return true; if (y % 100 === 0) return false; if (y % 4 === 0) return false; return false; } },
        { id: 'M6', line: 4, op: 'Constant', desc: 'year % 4  →  year % 2', fn: (y) => { if (y % 400 === 0) return true; if (y % 100 === 0) return false; if (y % 2 === 0) return true; return false; } },
        { id: 'M7', line: 5, op: 'Return Flip', desc: 'default return false  →  return true', fn: (y) => { if (y % 400 === 0) return true; if (y % 100 === 0) return false; if (y % 4 === 0) return true; return true; } },
        { id: 'M8', line: 2, op: 'Arithmetic', desc: 'year % 400 === 0  →  year % 400 === 1', fn: (y) => { if (y % 400 === 1) return true; if (y % 100 === 0) return false; if (y % 4 === 0) return true; return false; } }
      ],
      tests: [
        { id: 'T1', label: 'Regular leap year: isLeapYear(2024) === true', defaultOn: true, args: [2024], expected: true, covers: [1, 2, 3, 4, 6] },
        { id: 'T2', label: 'Common year: isLeapYear(2023) === false', defaultOn: true, args: [2023], expected: false, covers: [1, 2, 3, 4, 5, 6] },
        { id: 'T3', label: 'Century non-leap: isLeapYear(1900) === false', defaultOn: true, args: [1900], expected: false, covers: [1, 2, 3, 6] },
        { id: 'T4', label: '400-year leap: isLeapYear(2000) === true', defaultOn: false, args: [2000], expected: true, covers: [1, 2, 6] },
        { id: 'T5', label: 'Even non-leap: isLeapYear(2022) === false', defaultOn: false, args: [2022], expected: false, covers: [1, 2, 3, 4, 5, 6] },
        { id: 'T6', label: 'Century % 40 trap: isLeapYear(2200) === false', defaultOn: false, args: [2200], expected: false, covers: [1, 2, 3, 6] }
      ]
    }
  };

  function runMutationSuite(suiteKey, activeTestIds) {
    const suite = MUTATION_SUITES[suiteKey];
    if (!suite) throw new Error('Unknown mutation suite: ' + suiteKey);
    const activeTests = suite.tests.filter(t => activeTestIds.includes(t.id));
    const totalLines = suite.source.split('\n').length;
    const coveredSet = new Set();
    activeTests.forEach(t => t.covers.forEach(l => coveredSet.add(l)));
    const lineCoverage = Math.round((coveredSet.size / totalLines) * 100);

    const results = suite.mutants.map(m => {
      let killedBy = null;
      for (const t of activeTests) {
        let actual;
        try { actual = m.fn.apply(null, t.args); } catch (_) { actual = '__THROW__'; }
        if (actual !== t.expected) { killedBy = t.id; break; }
      }
      return { id: m.id, line: m.line, op: m.op, desc: m.desc, killed: !!killedBy, killedBy };
    });
    const killedCount = results.filter(r => r.killed).length;
    const mutationScore = Math.round((killedCount / results.length) * 100);
    return {
      suiteName: suite.name,
      source: suite.source,
      lineCoverage,
      coveredLines: Array.from(coveredSet).sort((a, b) => a - b),
      totalLines,
      killedCount,
      totalMutants: results.length,
      survivedCount: results.length - killedCount,
      mutationScore,
      mutants: results
    };
  }

  /* ------------------------------------------------------------------------
     4. PROPERTY-BASED TESTING & FUZZING ENGINE (with shrinking!)
     ------------------------------------------------------------------------ */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const PBT_TARGETS = {
    correctSort: {
      name: 'Correct Numeric Sort',
      kind: 'array',
      code: 'arr => [...arr].sort((a, b) => a - b)',
      defaultProps: ['length', 'sorted', 'elements', 'idempotent'],
      fn: arr => [...arr].sort((a, b) => a - b)
    },
    buggySort: {
      name: 'Buggy Sort (JS default .sort()!)',
      kind: 'array',
      code: 'arr => [...arr].sort() // lexicographic bug: [10, 2]!',
      defaultProps: ['length', 'sorted', 'elements', 'idempotent'],
      fn: arr => [...arr].sort()
    },
    reverse: {
      name: 'Array Reverse',
      kind: 'array',
      code: 'arr => [...arr].reverse()',
      defaultProps: ['length', 'elements', 'roundtrip'],
      fn: arr => [...arr].reverse()
    },
    emailNorm: {
      name: 'Email Normalizer (trim + lower)',
      kind: 'email',
      code: 's => s.trim().toLowerCase()',
      defaultProps: ['idempotent', 'containsAt'],
      fn: s => s.trim().toLowerCase()
    },
    dateRange: {
      name: 'Date Range Builder (buggy swap)',
      kind: 'range',
      code: '([a, b]) => [a, b] // forgets to normalize if a > b!',
      defaultProps: ['ordered', 'length'],
      fn: ([a, b]) => [a, b]
    }
  };

  function multisetKey(arr) {
    return [...arr].sort((a, b) => a - b).join(',');
  }

  const PBT_PROPERTIES = {
    length: {
      label: 'Length preserved',
      check: (target, input, out) => Array.isArray(out) && out.length === input.length
    },
    sorted: {
      label: 'Monotonically sorted (a[i] <= a[i+1])',
      check: (target, input, out) => {
        if (!Array.isArray(out)) return false;
        for (let i = 1; i < out.length; i++) if (out[i - 1] > out[i]) return false;
        return true;
      }
    },
    elements: {
      label: 'Exact elements preserved (no lost/added items)',
      check: (target, input, out) => Array.isArray(out) && multisetKey(out) === multisetKey(input)
    },
    idempotent: {
      label: 'Idempotent: f(f(x)) === f(x)',
      check: (target, input, out) => JSON.stringify(target.fn(out)) === JSON.stringify(out)
    },
    roundtrip: {
      label: 'Roundtrip: f(f(x)) === x',
      check: (target, input, out) => JSON.stringify(target.fn(out)) === JSON.stringify(input)
    },
    containsAt: {
      label: 'Preserves @ separator & trims whitespace',
      check: (target, input, out) => typeof out === 'string' && out === out.trim() && (input.includes('@') === out.includes('@'))
    },
    ordered: {
      label: 'Start <= End (valid interval)',
      check: (target, input, out) => Array.isArray(out) && out[0] <= out[1]
    }
  };

  function shrinkArray(failingInput, predicate, preserveLength) {
    let best = [...failingInput];
    let steps = 0;
    let improved = true;
    while (improved && steps < 120) {
      improved = false;
      // 1. Try removing one element (unless tuple length must be preserved)
      if (!preserveLength) {
        for (let i = 0; i < best.length; i++) {
          if (best.length <= 1) break;
          const cand = best.slice(0, i).concat(best.slice(i + 1));
          steps++;
          if (!predicate(cand)) { best = cand; improved = true; break; }
        }
        if (improved) continue;
      }
      // 2. Try shrinking numeric magnitudes toward 0
      for (let i = 0; i < best.length; i++) {
        const val = best[i];
        const trials = [];
        if (val > 0) trials.push(0, Math.floor(val / 2), val - 1);
        else if (val < 0) trials.push(0, Math.ceil(val / 2), val + 1);
        for (const t of trials) {
          if (t === val) continue;
          const cand = [...best];
          cand[i] = t;
          steps++;
          if (!predicate(cand)) { best = cand; improved = true; break; }
        }
        if (improved) break;
      }
    }
    return { shrunk: best, shrinkSteps: steps };
  }

  function runPropertyTest(targetKey, propKeys, runs, seed) {
    const target = PBT_TARGETS[targetKey];
    if (!target) throw new Error('Unknown PBT target: ' + targetKey);
    const totalRuns = Math.max(10, Math.min(1000, Number(runs) || 200));
    const rand = mulberry32(Number(seed) || 42);
    const activeProps = propKeys.filter(k => PBT_PROPERTIES[k]);

    const genInput = (idx) => {
      if (target.kind === 'array') {
        if (idx === 0) return [];
        if (idx === 1) return [0];
        if (idx === 2) return [1, 1, 1];
        const len = Math.floor(rand() * 14);
        const arr = [];
        for (let i = 0; i < len; i++) arr.push(Math.floor(rand() * 60) - 20);
        return arr;
      }
      if (target.kind === 'email') {
        const locals = ['Ada', ' bob ', 'DEV.OPS', 'user+tag', 'Qa_1'];
        const doms = ['EXAMPLE.COM', 'test.io ', ' sub.domain.org'];
        return '  ' + locals[Math.floor(rand() * locals.length)] + '@' + doms[Math.floor(rand() * doms.length)] + '  ';
      }
      const a = Math.floor(rand() * 30) + 1;
      const b = Math.floor(rand() * 30) + 1;
      return [a, b];
    };

    for (let i = 0; i < totalRuns; i++) {
      const input = genInput(i);
      const out = target.fn(input);
      for (const pk of activeProps) {
        const prop = PBT_PROPERTIES[pk];
        if (!prop.check(target, input, out)) {
          let shrunk = input;
          let shrinkSteps = 0;
          if (target.kind === 'array' || target.kind === 'range') {
            const pred = (cand) => prop.check(target, cand, target.fn(cand));
            const res = shrinkArray(input, pred, target.kind === 'range');
            shrunk = res.shrunk;
            shrinkSteps = res.shrinkSteps;
          }
          return {
            passed: false,
            runsExecuted: i + 1,
            totalRuns,
            failedProperty: pk,
            failedPropertyLabel: prop.label,
            originalInput: input,
            originalOutput: out,
            shrunkInput: shrunk,
            shrunkOutput: target.fn(shrunk),
            shrinkSteps
          };
        }
      }
    }
    return { passed: true, runsExecuted: totalRuns, totalRuns, propertiesChecked: activeProps.length };
  }

  /* ------------------------------------------------------------------------
     5. TDD RED–GREEN–REFACTOR SIMULATOR
     ------------------------------------------------------------------------ */
  const TDD_KATAS = {
    fizzbuzz: {
      name: 'FizzBuzz Kata',
      desc: 'Return "Fizz" for multiples of 3, "Buzz" for multiples of 5, "FizzBuzz" for both, otherwise the number as a string.',
      tests: [
        { id: 'fb1', label: 'fizzbuzz(1) === "1"', args: [1], expected: '1' },
        { id: 'fb2', label: 'fizzbuzz(2) === "2"', args: [2], expected: '2' },
        { id: 'fb3', label: 'fizzbuzz(3) === "Fizz"', args: [3], expected: 'Fizz' },
        { id: 'fb4', label: 'fizzbuzz(5) === "Buzz"', args: [5], expected: 'Buzz' },
        { id: 'fb5', label: 'fizzbuzz(15) === "FizzBuzz"', args: [15], expected: 'FizzBuzz' }
      ],
      steps: [
        { phase: 'RED', title: 'Write failing test for 1', note: 'Start with the smallest possible stub returning undefined — watch every test fail for the right reason.', code: 'function fizzbuzz(n) {\n  // TODO: implement\n}', fn: () => undefined },
        { phase: 'GREEN', title: 'Minimal code to return String(n)', note: 'Make the simplest tests pass (1 and 2) without jumping ahead to 3 or 5 yet.', code: 'function fizzbuzz(n) {\n  return String(n);\n}', fn: n => String(n) },
        { phase: 'RED', title: 'Add requirement for multiples of 3', note: 'Test fizzbuzz(3) === "Fizz" exposes missing divisibility rule.', code: 'function fizzbuzz(n) {\n  return String(n); // fails for n = 3\n}', fn: n => String(n) },
        { phase: 'GREEN', title: 'Handle multiples of 3', note: 'Minimal branch makes 1, 2, and 3 green!', code: 'function fizzbuzz(n) {\n  if (n % 3 === 0) return "Fizz";\n  return String(n);\n}', fn: n => (n % 3 === 0 ? 'Fizz' : String(n)) },
        { phase: 'GREEN', title: 'Handle multiples of 5', note: 'Now 1, 2, 3, and 5 pass — only 15 ("FizzBuzz") remains red!', code: 'function fizzbuzz(n) {\n  if (n % 3 === 0) return "Fizz";\n  if (n % 5 === 0) return "Buzz";\n  return String(n);\n}', fn: n => (n % 3 === 0 ? 'Fizz' : n % 5 === 0 ? 'Buzz' : String(n)) },
        { phase: 'GREEN', title: 'Handle 15 (3 && 5)', note: 'Adding the combined check turns the whole suite GREEN.', code: 'function fizzbuzz(n) {\n  if (n % 15 === 0) return "FizzBuzz";\n  if (n % 3 === 0) return "Fizz";\n  if (n % 5 === 0) return "Buzz";\n  return String(n);\n}', fn: n => (n % 15 === 0 ? 'FizzBuzz' : n % 3 === 0 ? 'Fizz' : n % 5 === 0 ? 'Buzz' : String(n)) },
        { phase: 'REFACTOR', title: 'Compose cleanly with zero duplication', note: 'With a green safety net, refactor for readability & extensibility — every test stays green!', code: 'function fizzbuzz(n) {\n  let out = "";\n  if (n % 3 === 0) out += "Fizz";\n  if (n % 5 === 0) out += "Buzz";\n  return out || String(n);\n}', fn: n => { let out = ''; if (n % 3 === 0) out += 'Fizz'; if (n % 5 === 0) out += 'Buzz'; return out || String(n); } }
      ]
    },
    password: {
      name: 'Password Validator Kata',
      desc: 'Validate passwords: length >= 8, at least one uppercase letter, at least one digit, and no whitespace.',
      tests: [
        { id: 'pw1', label: 'Reject short: validate("Ab1") === false', args: ['Ab1'], expected: false },
        { id: 'pw2', label: 'Accept strong: validate("Strong1Pass") === true', args: ['Strong1Pass'], expected: true },
        { id: 'pw3', label: 'Reject no digit: validate("NoDigitsHere") === false', args: ['NoDigitsHere'], expected: false },
        { id: 'pw4', label: 'Reject no uppercase: validate("alllower123") === false', args: ['alllower123'], expected: false },
        { id: 'pw5', label: 'Reject spaces: validate("Bad Pass1") === false', args: ['Bad Pass1'], expected: false }
      ],
      steps: [
        { phase: 'RED', title: 'Stub validator returns false', note: 'Strong password test fails immediately — confirms the test harness catches regressions.', code: 'function validate(pw) {\n  return false;\n}', fn: () => false },
        { phase: 'GREEN', title: 'Check minimum length >= 8', note: 'Length passes, but weak passwords without digits/uppercase/no-spaces still slip through.', code: 'function validate(pw) {\n  return pw.length >= 8;\n}', fn: p => p.length >= 8 },
        { phase: 'GREEN', title: 'Require at least one digit', note: 'Rejects "NoDigitsHere" while keeping valid strong password green.', code: 'function validate(pw) {\n  return pw.length >= 8 && /\\d/.test(pw);\n}', fn: p => p.length >= 8 && /\d/.test(p) },
        { phase: 'GREEN', title: 'Require uppercase letter', note: 'Now only the whitespace case remains red.', code: 'function validate(pw) {\n  return pw.length >= 8 && /\\d/.test(pw) && /[A-Z]/.test(pw);\n}', fn: p => p.length >= 8 && /\d/.test(p) && /[A-Z]/.test(p) },
        { phase: 'GREEN', title: 'Reject whitespace', note: 'All 5 tests pass!', code: 'function validate(pw) {\n  return pw.length >= 8 && /\\d/.test(pw) && /[A-Z]/.test(pw) && !/\\s/.test(pw);\n}', fn: p => p.length >= 8 && /\d/.test(p) && /[A-Z]/.test(p) && !/\s/.test(p) },
        { phase: 'REFACTOR', title: 'Extract declarative rules array', note: 'Easy to read, easy to add rules (symbols, breach check) without tangling one boolean expression.', code: 'const RULES = [\n  p => p.length >= 8,\n  p => /[A-Z]/.test(p),\n  p => /\\d/.test(p),\n  p => !/\\s/.test(p),\n];\nconst validate = p => RULES.every(rule => rule(p));', fn: p => [x => x.length >= 8, x => /[A-Z]/.test(x), x => /\d/.test(x), x => !/\s/.test(x)].every(r => r(p)) }
      ]
    }
  };

  function runTddStep(kataKey, stepIndex) {
    const kata = TDD_KATAS[kataKey];
    if (!kata) throw new Error('Unknown kata: ' + kataKey);
    const idx = Math.max(0, Math.min(kata.steps.length - 1, stepIndex));
    const step = kata.steps[idx];
    const results = kata.tests.map(t => {
      let actual;
      try { actual = step.fn.apply(null, t.args); } catch (e) { actual = 'ERROR: ' + e.message; }
      return { id: t.id, label: t.label, expected: t.expected, actual, pass: actual === t.expected };
    });
    const passed = results.filter(r => r.pass).length;
    return {
      kataName: kata.name, stepIndex: idx, totalSteps: kata.steps.length,
      phase: step.phase, title: step.title, note: step.note, code: step.code,
      passed, total: results.length, allGreen: passed === results.length, results
    };
  }

  /* ------------------------------------------------------------------------
     6. CODE SMELLS & CYCLOMATIC COMPLEXITY ANALYZER
     ------------------------------------------------------------------------ */
  const SMELL_PRESETS = {
    clean: `function calculateTotal(items, taxRate = 0.08) {\n  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);\n  return Math.round(subtotal * (1 + taxRate) * 100) / 100;\n}`,
    spaghetti: `function processOrder(order, user, promo) {\n  var total = 0;\n  if (order) {\n    if (user && user.active) {\n      for (var i = 0; i < order.items.length; i++) {\n        if (order.items[i].qty > 0) {\n          if (order.items[i].price > 500 || promo === 'VIP') {\n            total += order.items[i].price * 0.85;\n          } else {\n            total += order.items[i].price * 1.07;\n          }\n        }\n      }\n    }\n  }\n  try {\n    save(total);\n  } catch (e) {}\n  return total;\n}`,
    god: `function handleCheckout(user, cart, addr, card, coupon, giftWrap, locale) {\n  var sum = 0;\n  if (!user) return null;\n  if (cart.length === 0) return 0;\n  for (let i = 0; i < cart.length; i++) {\n    const p = cart[i].price;\n    if (p > 100) sum += p * 0.92;\n    else if (p > 50) sum += p * 0.95;\n    else sum += p;\n  }\n  switch (coupon) {\n    case 'SAVE10': sum -= 10; break;\n    case 'SAVE20': sum -= 20; break;\n    case 'HALF': sum *= 0.5; break;\n  }\n  if (giftWrap) sum += 7.5;\n  if (locale === 'EU' || locale === 'UK') sum *= 1.2;\n  else if (locale === 'US') sum *= 1.08;\n  if (sum < 0) sum = 0;\n  const tax = sum > 250 ? 18 : 6;\n  try { charge(card, sum + tax); } catch (err) { }\n  return sum + tax;\n}`,
    params: `function createUser(first, last, email, phone, role, dept, country, timezone, active) {\n  if (role === 'admin' && active) {\n    return first + ' ' + last + ' (ADMIN)';\n  }\n  return first + ' ' + last;\n}`
  };

  function stripCommentsAndStrings(src) {
    return src
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\/\/[^\n]*/g, ' ')
      .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '""');
  }

  function analyzeCode(code) {
    const raw = String(code || '');
    const lines = raw.split('\n');
    const nonEmptyLines = lines.filter(l => l.trim().length > 0).length;
    const stripped = stripCommentsAndStrings(raw);

    // Exact Cyclomatic Complexity: M = 1 + decision points
    const countMatches = (re) => (stripped.match(re) || []).length;
    const ifs = countMatches(/\bif\s*\(/g);
    const fors = countMatches(/\bfor\s*\(/g);
    const whiles = countMatches(/\bwhile\s*\(/g);
    const cases = countMatches(/\bcase\b/g);
    const catches = countMatches(/\bcatch\s*\(/g);
    const ands = countMatches(/&&/g);
    const ors = countMatches(/\|\|/g);
    const ternaries = countMatches(/(^|[^?])\?(?!\?|\.|:)/g);

    const complexity = 1 + ifs + fors + whiles + cases + catches + ands + ors + ternaries;

    // Max nesting depth of braces (excluding outer function block)
    let depth = 0;
    let maxDepth = 0;
    for (const ch of stripped) {
      if (ch === '{') { depth++; if (depth > maxDepth) maxDepth = depth; }
      else if (ch === '}') { depth = Math.max(0, depth - 1); }
    }
    const maxNesting = Math.max(0, maxDepth - 1);

    // Parameter count of first function signature
    let paramCount = 0;
    const fnMatch = stripped.match(/function\s*\w*\s*\(([^)]*)\)/) || stripped.match(/\(([^)]*)\)\s*=>/);
    if (fnMatch && fnMatch[1].trim()) {
      paramCount = fnMatch[1].split(',').filter(p => p.trim().length > 0).length;
    }

    // Code smells detection
    const smells = [];
    if (complexity >= 11) smells.push({ sev: 'err', name: 'High Cyclomatic Complexity', fix: 'Extract cohesive helper functions or replace conditionals with a Strategy map.' });
    else if (complexity >= 7) smells.push({ sev: 'warn', name: 'Moderate Complexity', fix: 'Consider guard clauses (early returns) to flatten branches.' });
    if (maxNesting >= 4) smells.push({ sev: 'err', name: `Deep Nesting (${maxNesting} levels)`, fix: 'Invert conditions and return early to eliminate arrow-head code.' });
    else if (maxNesting === 3) smells.push({ sev: 'warn', name: 'Nested Blocks (3 levels)', fix: 'Extract inner loop body into a named helper.' });
    if (paramCount >= 5) smells.push({ sev: 'warn', name: `Long Parameter List (${paramCount} params)`, fix: 'Group related parameters into a single options/DTO object.' });
    if (/\bvar\b/.test(stripped)) smells.push({ sev: 'warn', name: 'Legacy `var` Declaration', fix: 'Use `const` by default and `let` only when reassigning.' });
    if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(stripped)) smells.push({ sev: 'err', name: 'Swallowed Exception (Empty catch)', fix: 'Log with context, rethrow, or return an explicit Result error.' });
    if (nonEmptyLines >= 28) smells.push({ sev: 'warn', name: `Long Function (${nonEmptyLines} LOC)`, fix: 'Split orchestration from calculation so each unit fits on one screen.' });
    const magicNums = (stripped.match(/\b(?!0\b|1\b|2\b|100\b)\d+(?:\.\d+)?\b/g) || []);
    if (magicNums.length >= 3) smells.push({ sev: 'warn', name: `Magic Numbers (${magicNums.length} found)`, fix: 'Promote literals like 0.85 or 500 to descriptive UPPER_SNAKE_CASE constants.' });

    // Grade A-F
    let score = 100;
    score -= Math.max(0, complexity - 2) * 5;
    score -= Math.max(0, maxNesting - 1) * 10;
    score -= smells.filter(s => s.sev === 'err').length * 10;
    score -= smells.filter(s => s.sev === 'warn').length * 4;
    score = Math.max(0, Math.min(100, Math.round(score)));
    const grade = score >= 90 ? 'A' : score >= 78 ? 'B' : score >= 62 ? 'C' : score >= 45 ? 'D' : 'F';

    return {
      complexity,
      breakdown: { ifs, fors, whiles, cases, catches, ands, ors, ternaries },
      maxNesting,
      loc: nonEmptyLines,
      paramCount,
      score,
      grade,
      smells
    };
  }

  /* ------------------------------------------------------------------------
     7. ARCHITECTURE STYLES & MICROSERVICES READINESS SCORER
     ------------------------------------------------------------------------ */
  const ARCH_STYLES = [
    {
      id: 'layered', name: 'Layered (N-Tier)', bestFor: 'Standard CRUD apps, admin portals, small teams.',
      pros: ['Simple mental model', 'Fast onboarding', 'Easy to match MVC/ORM conventions'],
      cons: ['Database leaks upward into business logic', 'Easy to drift into "sinkhole" passthrough layers'],
      svg: `<svg viewBox="0 0 520 190" class="svg-box">
        <rect x="70" y="16" width="380" height="32" rx="5" fill="#131c2b" stroke="#38bdf8"/><text x="260" y="36" text-anchor="middle" fill="#7dd3fc" font-size="12" font-weight="600">Presentation (Controllers / UI)</text>
        <rect x="70" y="60" width="380" height="32" rx="5" fill="#131c2b" stroke="#818cf8"/><text x="260" y="80" text-anchor="middle" fill="#c7d2fe" font-size="12" font-weight="600">Business / Service Layer</text>
        <rect x="70" y="104" width="380" height="32" rx="5" fill="#131c2b" stroke="#34d399"/><text x="260" y="124" text-anchor="middle" fill="#6ee7b7" font-size="12" font-weight="600">Persistence / Repository Layer</text>
        <rect x="70" y="148" width="380" height="28" rx="5" fill="#0b0f17" stroke="#fbbf24"/><text x="260" y="166" text-anchor="middle" fill="#fde68a" font-size="11.5" font-weight="600">Database (SQL / NoSQL)</text>
        <path d="M260 48v12M260 92v12M260 136v12" stroke="#94a3b8" stroke-width="1.8"/>
      </svg>`
    },
    {
      id: 'hexagonal', name: 'Hexagonal (Ports & Adapters)', bestFor: 'Core domains integrating many external APIs, CLIs, queues & DBs.',
      pros: ['Domain is 100% isolated from frameworks/DBs', 'Effortless unit testing with in-memory adapters', 'Swap vendors cleanly'],
      cons: ['More interfaces/wiring boilerplate', 'Overkill for tiny CRUD microservices'],
      svg: `<svg viewBox="0 0 520 190" class="svg-box">
        <polygon points="260,30 330,68 330,124 260,162 190,124 190,68" fill="rgba(52,211,153,0.12)" stroke="#34d399" stroke-width="2"/>
        <text x="260" y="92" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700">Domain Core</text>
        <text x="260" y="108" text-anchor="middle" fill="#6ee7b7" font-size="10" font-family="monospace">Pure Rules + Ports</text>
        <rect x="24" y="34" width="115" height="32" rx="5" fill="#131c2b" stroke="#38bdf8"/><text x="81" y="54" text-anchor="middle" fill="#7dd3fc" font-size="11">REST Adapter</text>
        <rect x="24" y="122" width="115" height="32" rx="5" fill="#131c2b" stroke="#38bdf8"/><text x="81" y="142" text-anchor="middle" fill="#7dd3fc" font-size="11">CLI / gRPC</text>
        <rect x="381" y="34" width="115" height="32" rx="5" fill="#131c2b" stroke="#fbbf24"/><text x="438" y="54" text-anchor="middle" fill="#fde68a" font-size="11">Postgres Adapter</text>
        <rect x="381" y="122" width="115" height="32" rx="5" fill="#131c2b" stroke="#fbbf24"/><text x="438" y="142" text-anchor="middle" fill="#fde68a" font-size="11">Stripe Adapter</text>
        <path d="M139 50 L190 76 M139 138 L190 116 M381 50 L330 76 M381 138 L330 116" stroke="#94a3b8" stroke-width="1.6"/>
      </svg>`
    },
    {
      id: 'clean', name: 'Clean / Onion Architecture', bestFor: 'Long-lived enterprise domains where business rules outlive frameworks.',
      pros: ['Strict Dependency Rule: arrows always point inward', 'Zero framework lock-in in entities/use cases'],
      cons: ['High ceremony if strictly enforced on every simple query', 'DTO mapping across rings'],
      svg: `<svg viewBox="0 0 520 190" class="svg-box">
        <circle cx="260" cy="95" r="82" fill="rgba(251,191,36,0.06)" stroke="#fbbf24"/>
        <text x="260" y="29" text-anchor="middle" fill="#fde68a" font-size="10">Frameworks &amp; Drivers (Web, DB, UI)</text>
        <circle cx="260" cy="95" r="60" fill="rgba(56,189,248,0.08)" stroke="#38bdf8"/>
        <text x="260" y="51" text-anchor="middle" fill="#7dd3fc" font-size="10">Interface Adapters</text>
        <circle cx="260" cy="95" r="39" fill="rgba(129,140,248,0.12)" stroke="#818cf8"/>
        <text x="260" y="73" text-anchor="middle" fill="#c7d2fe" font-size="9.5">Use Cases</text>
        <circle cx="260" cy="95" r="20" fill="rgba(52,211,153,0.22)" stroke="#34d399"/>
        <text x="260" y="99" text-anchor="middle" fill="#f8fafc" font-size="9.5" font-weight="700">Entities</text>
      </svg>`
    },
    {
      id: 'modular', name: 'Modular Monolith', bestFor: 'Default sweet spot for 90% of growing startups & scale-ups!',
      pros: ['One deployable, ACID transactions, zero network latency', 'Clean module boundaries let you split later only when needed'],
      cons: ['Requires discipline (lint rules) to prevent cross-module DB joins'],
      svg: `<svg viewBox="0 0 520 190" class="svg-box">
        <rect x="44" y="20" width="432" height="150" rx="9" fill="#0d131d" stroke="#38bdf8" stroke-width="1.8"/>
        <text x="260" y="40" text-anchor="middle" fill="#7dd3fc" font-size="11.5" font-weight="700">Single Deployable Process</text>
        <rect x="66" y="56" width="118" height="62" rx="6" fill="#131c2b" stroke="#34d399"/><text x="125" y="90" text-anchor="middle" fill="#6ee7b7" font-size="11.5" font-weight="600">Billing</text>
        <rect x="201" y="56" width="118" height="62" rx="6" fill="#131c2b" stroke="#818cf8"/><text x="260" y="90" text-anchor="middle" fill="#c7d2fe" font-size="11.5" font-weight="600">Orders</text>
        <rect x="336" y="56" width="118" height="62" rx="6" fill="#131c2b" stroke="#c084fc"/><text x="395" y="90" text-anchor="middle" fill="#e9d5ff" font-size="11.5" font-weight="600">Catalog</text>
        <rect x="66" y="132" width="388" height="24" rx="4" fill="#0b0f17" stroke="#fbbf24"/><text x="260" y="148" text-anchor="middle" fill="#fde68a" font-size="10.5">Shared DB with separate module schemas / strict public APIs</text>
      </svg>`
    },
    {
      id: 'event', name: 'Event-Driven', bestFor: 'Async workflows, notifications, audit trails, high write spikes.',
      pros: ['Temporal decoupling & burst buffering', 'Easy to attach new consumers without editing producers'],
      cons: ['Eventual consistency & duplicate delivery (idempotency required)', 'Harder end-to-end debugging'],
      svg: `<svg viewBox="0 0 520 190" class="svg-box">
        <rect x="24" y="70" width="110" height="46" rx="6" fill="#131c2b" stroke="#38bdf8"/><text x="79" y="97" text-anchor="middle" fill="#f8fafc" font-size="11">Order Producer</text>
        <rect x="190" y="64" width="140" height="58" rx="6" fill="#131c2b" stroke="#fbbf24" stroke-width="2"/><text x="260" y="89" text-anchor="middle" fill="#fde68a" font-size="12" font-weight="700">Event Broker</text><text x="260" y="106" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="monospace">Kafka / SQS</text>
        <rect x="386" y="24" width="112" height="36" rx="5" fill="#0b0f17" stroke="#34d399"/><text x="442" y="46" text-anchor="middle" fill="#6ee7b7" font-size="11">Email Worker</text>
        <rect x="386" y="75" width="112" height="36" rx="5" fill="#0b0f17" stroke="#818cf8"/><text x="442" y="97" text-anchor="middle" fill="#c7d2fe" font-size="11">Inventory</text>
        <rect x="386" y="126" width="112" height="36" rx="5" fill="#0b0f17" stroke="#c084fc"/><text x="442" y="148" text-anchor="middle" fill="#e9d5ff" font-size="11">Analytics</text>
        <path d="M134 93 L190 93 M330 82 L386 42 M330 93 L386 93 M330 104 L386 144" stroke="#94a3b8" stroke-width="1.6"/>
      </svg>`
    },
    {
      id: 'micro', name: 'Microservices', bestFor: 'Large orgs (50+ devs) needing independent team deploys & scaling.',
      pros: ['Independent deploy cadence & fault isolation', 'Polyglot runtimes & targeted scaling'],
      cons: ['Distributed tracing, network failures, Sagas, high ops tax', 'Premature split kills velocity'],
      svg: `<svg viewBox="0 0 520 190" class="svg-box">
        <rect x="200" y="16" width="120" height="30" rx="5" fill="#131c2b" stroke="#38bdf8"/><text x="260" y="35" text-anchor="middle" fill="#7dd3fc" font-size="11" font-weight="600">API Gateway</text>
        <rect x="30" y="76" width="130" height="84" rx="6" fill="#131c2b" stroke="#34d399"/><text x="95" y="102" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="600">Auth Svc</text><rect x="52" y="118" width="86" height="28" rx="4" fill="#0b0f17" stroke="#34d399"/><text x="95" y="136" text-anchor="middle" fill="#6ee7b7" font-size="10">Own DB</text>
        <rect x="195" y="76" width="130" height="84" rx="6" fill="#131c2b" stroke="#818cf8"/><text x="260" y="102" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="600">Order Svc</text><rect x="217" y="118" width="86" height="28" rx="4" fill="#0b0f17" stroke="#818cf8"/><text x="260" y="136" text-anchor="middle" fill="#c7d2fe" font-size="10">Own DB</text>
        <rect x="360" y="76" width="130" height="84" rx="6" fill="#131c2b" stroke="#fb7185"/><text x="425" y="102" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="600">Search Svc</text><rect x="382" y="118" width="86" height="28" rx="4" fill="#0b0f17" stroke="#fb7185"/><text x="425" y="136" text-anchor="middle" fill="#fecdd3" font-size="10">Own Index</text>
        <path d="M235 46 L95 76 M260 46 L260 76 M285 46 L425 76" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>
      </svg>`
    }
  ];

  function scoreMicroservicesReadiness(inputs) {
    let score = 0;
    const devs = Number(inputs.devs) || 6;
    const bounded = !!inputs.boundedContexts;
    const ci = !!inputs.matureCi;
    const obs = !!inputs.observability;
    const scaling = !!inputs.independentScaling;
    const sharedDb = !!inputs.sharedDbRisk;

    if (devs >= 40) score += 28;
    else if (devs >= 18) score += 16;
    else score += 4;
    if (bounded) score += 22;
    if (ci) score += 18;
    if (obs) score += 18;
    if (scaling) score += 14;
    if (sharedDb) score -= 22;

    score = Math.max(0, Math.min(100, score));
    let verdict = 'Stay on a Modular Monolith';
    let tone = 'warn';
    if (score >= 72) { verdict = 'Ready for Selective Microservices'; tone = 'ok'; }
    else if (score < 45) { verdict = 'Do NOT Split Yet (Distributed Monolith Risk!)'; tone = 'err'; }
    return { score, verdict, tone };
  }

  /* ------------------------------------------------------------------------
     8. ADR MARKDOWN GENERATOR & PR CODE REVIEW SIMULATOR
     ------------------------------------------------------------------------ */
  function generateAdrMarkdown(data) {
    const num = String(data.number || '001').padStart(3, '0');
    const title = (data.title || 'Untitled Decision').trim();
    const status = data.status || 'Proposed';
    const date = data.date || '2026-12-27';
    const context = (data.context || '').trim() || 'Describe the problem and constraints.';
    const options = (data.options || '').trim() || '- Option A\n- Option B';
    const decision = (data.decision || '').trim() || 'State the chosen approach clearly.';
    const positive = (data.positive || '').trim() || '- Clearer ownership';
    const negative = (data.negative || '').trim() || '- Added migration effort';

    return [
      `# ADR-${num}: ${title}`,
      '',
      `- **Status:** ${status}`,
      `- **Date:** ${date}`,
      '',
      '## Context',
      context,
      '',
      '## Options Considered',
      options,
      '',
      '## Decision',
      decision,
      '',
      '## Consequences',
      '### Positive',
      positive,
      '',
      '### Negative / Trade-offs',
      negative
    ].join('\n');
  }

  const PR_REVIEWS = [
    {
      id: 'pr1', title: 'PR #412: Add User Profile Lookup', file: 'api/users.js',
      diff: [
        { type: 'ctx', text: 'app.get("/users/:id", async (req, res) => {' },
        { type: 'add', text: '  const sql = `SELECT id, name, password_hash FROM users WHERE id = ${req.params.id}`;' },
        { type: 'add', text: '  const rows = await db.query(sql);' },
        { type: 'add', text: '  res.json(rows[0]);' },
        { type: 'ctx', text: '});' }
      ],
      choices: [
        { id: 'sqli', label: 'Critical: SQL Injection + leaks password_hash', correct: true },
        { id: 'style', label: 'Nit: Rename `rows` to `result`', correct: false },
        { id: 'perf', label: 'Minor: Add array destructuring', correct: false }
      ],
      feedback: 'Two blockers! (1) Interpolating `req.params.id` directly enables SQL injection — use parameterized queries (`$1`). (2) Never select or return `password_hash` over HTTP, and handle missing user with 404.'
    },
    {
      id: 'pr2', title: 'PR #419: Send Invoices to Active Customers', file: 'jobs/invoicing.js',
      diff: [
        { type: 'ctx', text: 'async function sendAll(customerIds) {' },
        { type: 'add', text: '  for (const id of customerIds) {' },
        { type: 'add', text: '    const cust = await db.customers.findById(id);' },
        { type: 'add', text: '    const inv = await db.invoices.findLatest(id);' },
        { type: 'add', text: '    await mailer.send(cust.email, inv);' },
        { type: 'add', text: '  }' },
        { type: 'ctx', text: '}' }
      ],
      choices: [
        { id: 'nplus1', label: 'Performance & Reliability: N+1 DB queries + no error isolation', correct: true },
        { id: 'const', label: 'Nit: Use `var id` instead of `const id`', correct: false },
        { id: 'ok', label: 'LGTM! Ship it straight to prod', correct: false }
      ],
      feedback: 'For 10,000 customers this executes 20,000 sequential round-trips and crashes the whole batch on one bad email! Batch-fetch customers/invoices (`WHERE id = ANY($1)`), isolate failures per customer, and make sends idempotent.'
    },
    {
      id: 'pr3', title: 'PR #425: Retry Payment Charge on Timeout', file: 'services/pay.js',
      diff: [
        { type: 'ctx', text: 'async function chargeOrder(orderId, cents) {' },
        { type: 'add', text: '  for (let i = 0; i < 3; i++) {' },
        { type: 'add', text: '    try { return await stripe.charge({ amount: cents }); }' },
        { type: 'add', text: '    catch (e) { /* retry */ }' },
        { type: 'add', text: '  }' },
        { type: 'ctx', text: '}' }
      ],
      choices: [
        { id: 'idemp', label: 'Blocker: Missing idempotency key → double charges!', correct: true },
        { id: 'loop', label: 'Nit: Use while loop instead of for loop', correct: false },
        { id: 'lint', label: 'Minor: Add semicolon after catch', correct: false }
      ],
      feedback: 'If the network timed out *after* Stripe charged the card, retrying without an `Idempotency-Key` tied to `orderId` charges the customer up to 3×! Also add exponential backoff, log the final error, and throw if all retries fail.'
    },
    {
      id: 'pr4', title: 'PR #431: Compute Order Total Helper', file: 'domain/cart.js',
      diff: [
        { type: 'ctx', text: 'function calcTotal(items) {' },
        { type: 'del', text: '  var t = 0; for (var i=0;i<items.length;i++) t += items[i].p;' },
        { type: 'add', text: '  const cents = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);' },
        { type: 'add', text: '  if (cents < 0) throw new RangeError("Negative cart total");' },
        { type: 'add', text: '  return cents;' },
        { type: 'ctx', text: '}' }
      ],
      choices: [
        { id: 'lgtm', label: 'Approve (LGTM): Integer cents, clear name, invariant guard!', correct: true },
        { id: 'float', label: 'Blocker: Convert cents to IEEE-754 floats instead', correct: false },
        { id: 'rewrite', label: 'Blocker: Wrap this 3-line pure function in an AbstractFactory', correct: false }
      ],
      feedback: 'Staff-level approval! Uses integer cents (avoiding `0.1 + 0.2 === 0.30000000000000004`), clean pure reduce, explicit error on impossible negative total, and no speculative over-abstraction.'
    }
  ];

  global.SWEEngines = {
    DESIGN_PATTERNS,
    SOLID_PRINCIPLES,
    evaluatePyramid,
    MUTATION_SUITES,
    runMutationSuite,
    PBT_TARGETS,
    PBT_PROPERTIES,
    runPropertyTest,
    TDD_KATAS,
    runTddStep,
    SMELL_PRESETS,
    analyzeCode,
    ARCH_STYLES,
    scoreMicroservicesReadiness,
    generateAdrMarkdown,
    PR_REVIEWS
  };
})(typeof window !== 'undefined' ? window : globalThis);
