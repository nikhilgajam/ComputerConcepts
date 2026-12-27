/* ============================================================================
   Web & Browser Studio — 18-Lesson Interactive Curriculum (window.WEB_TUTORIAL)
   Note: Titles intentionally have NO leading "1. " prefix (UI displays index).
   ============================================================================ */
(function (global) {
  'use strict';

  const LESSONS = [
    {
      id: 1, level: 'Beginner', readTime: '4 min', labView: 'crp', labLabel: 'CRP & Reflow',
      title: 'How the Web Works (URL → Pixels)',
      body: `
        <p>Every time you press Enter in a browser address bar, a remarkably coordinated pipeline turns a URL string into glowing pixels at 60–120 frames per second:</p>
        <ol>
          <li><strong>URL Parsing &amp; Cache Check:</strong> Browser extracts scheme (<code>https</code>), host, path, and checks HSTS + HTTP cache.</li>
          <li><strong>DNS → TCP → TLS 1.3:</strong> Resolves domain to an IP address, completes the TCP handshake, and negotiates encrypted TLS keys.</li>
          <li><strong>HTTP Request / Response:</strong> Server streams HTML bytes back to the browser.</li>
          <li><strong>Parse &amp; Build Trees:</strong> HTML builds the <strong>DOM</strong>; CSS builds the <strong>CSSOM</strong>.</li>
          <li><strong>Render → Layout → Paint → Composite:</strong> Compute boxes, rasterize pixels, and hand tiled layers to the GPU compositor.</li>
        </ol>
        <p>Jump into the <strong>CRP &amp; Reflow</strong> lab to step through every single stage interactively.</p>
      `,
    },
    {
      id: 2, level: 'Beginner', readTime: '4 min', labView: 'a11y', labLabel: 'a11y & Contrast',
      title: 'Semantic HTML & Accessibility',
      body: `
        <p>HTML is not just boxes for CSS — it defines meaning, landmarks, keyboard interaction, and assistive-technology contracts for free.</p>
        <ul>
          <li>Use <code>&lt;header&gt;</code>, <code>&lt;nav&gt;</code>, <code>&lt;main&gt;</code>, <code>&lt;article&gt;</code>, <code>&lt;section&gt;</code>, and <code>&lt;footer&gt;</code> so screen readers can jump directly between landmarks.</li>
          <li>Use <code>&lt;button&gt;</code> for actions and <code>&lt;a href="..."&gt;</code> for navigation — never clickable <code>&lt;div&gt;</code>s!</li>
          <li>Always provide meaningful <code>alt</code> text for informative images and <code>alt=""</code> for purely decorative ones.</li>
          <li>Ensure text contrast hits <strong>WCAG AA (&ge; 4.5:1)</strong> for normal text and <strong>&ge; 3.0:1</strong> for large text and UI controls.</li>
        </ul>
      `,
    },
    {
      id: 3, level: 'Beginner', readTime: '5 min', labView: 'dom', labLabel: 'DOM & Specificity',
      title: 'CSS Cascade, Specificity & Box Model',
      body: `
        <p>When multiple CSS rules target the same element, the browser resolves conflicts using the <strong>Cascade</strong>:</p>
        <ol>
          <li><strong>Origin &amp; <code>!important</code></strong> (user-agent vs author styles)</li>
          <li><strong>Cascade Layers</strong> (<code>@layer reset, base, ui;</code> — earlier layers lose even with higher specificity!)</li>
          <li><strong>Specificity tuple <code>(a, b, c)</code></strong>: IDs (<code>a</code>), Classes/Attributes/Pseudo-classes (<code>b</code>), Elements/Pseudo-elements (<code>c</code>).</li>
          <li><strong>Source Order</strong>: If tied, the later rule wins.</li>
        </ol>
        <pre>/* Always prefer border-box sizing */
*, *::before, *::after { box-sizing: border-box; }</pre>
        <p>Remember modern Selectors Level 4: <code>:where(...)</code> has <strong>zero</strong> specificity <code>(0,0,0)</code>, while <code>:is()</code> and <code>:not()</code> adopt their most specific argument!</p>
      `,
    },
    {
      id: 4, level: 'Beginner', readTime: '5 min', labView: 'layout', labLabel: 'Flexbox & Grid',
      title: 'Flexbox & CSS Grid Mastery',
      body: `
        <p>Modern CSS layout relies on two complementary tools:</p>
        <ul>
          <li><strong>Flexbox (1-Dimensional):</strong> Aligns items along a single axis (row or column). <code>justify-content</code> controls the <em>main axis</em>; <code>align-items</code> controls the <em>cross axis</em>.</li>
          <li><strong>CSS Grid (2-Dimensional):</strong> Controls rows and columns simultaneously — perfect for page skeletons, dashboards, and intrinsic card grids.</li>
        </ul>
        <pre>/* Responsive card grid with ZERO media queries */
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}</pre>
      `,
    },
    {
      id: 5, level: 'Beginner', readTime: '5 min', labView: 'eventloop', labLabel: 'Event Loop',
      title: 'Modern JavaScript Essentials & Scope/Closures',
      body: `
        <p>JavaScript uses <strong>lexical scoping</strong>: a function remembers the variables from where it was <em>defined</em>, not where it is called. That mechanism is a <strong>closure</strong>.</p>
        <pre>function makeCounter(start = 0) {
  let count = start;          // private state in closure
  return () => ++count;
}
const next = makeCounter(10);
next(); // 11
next(); // 12</pre>
        <ul>
          <li><code>let</code> &amp; <code>const</code> are block-scoped with a Temporal Dead Zone (TDZ) before initialization.</li>
          <li>Prefer <code>===</code> over <code>==</code> to avoid surprising type coercion (<code>"" == 0</code> is <code>true</code>!).</li>
          <li>Use <code>??</code> (nullish coalescing) instead of <code>||</code> when <code>0</code>, <code>false</code>, or <code>""</code> are valid values.</li>
        </ul>
      `,
    },
    {
      id: 6, level: 'Intermediate', readTime: '5 min', labView: 'eventloop', labLabel: 'Event Loop',
      title: 'Prototypes, this & Modules (ESM)',
      body: `
        <p>Every JavaScript object has an internal <code>[[Prototype]]</code> link. ES6 <code>class</code> syntax is clean sugar over prototype delegation.</p>
        <p><strong>How <code>this</code> is bound (priority order):</strong></p>
        <ol>
          <li><code>new Fn()</code> → the newly constructed instance.</li>
          <li><code>fn.call(ctx)</code> / <code>apply</code> / <code>bind</code> → explicit <code>ctx</code>.</li>
          <li><code>obj.fn()</code> → the object before the dot (<code>obj</code>).</li>
          <li>Bare <code>fn()</code> → <code>undefined</code> in strict mode / ES modules.</li>
          <li><strong>Arrow functions</strong> ignore all four rules and capture lexical <code>this</code> from their enclosing scope.</li>
        </ol>
        <p>Native ES Modules (<code>import</code>/<code>export</code>) are static, tree-shakeable, strict-mode by default, and deferred automatically in browsers.</p>
      `,
    },
    {
      id: 7, level: 'Intermediate', readTime: '5 min', labView: 'eventloop', labLabel: 'Event Loop',
      title: 'Async JS: Promises, async/await & Error Handling',
      body: `
        <p>A <code>Promise</code> is a state machine transitioning once from <em>pending</em> to either <em>fulfilled</em> or <em>rejected</em>.</p>
        <pre>async function loadUser(id, signal) {
  const res = await fetch(\`/api/users/\${id}\`, { signal });
  if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
  return res.json();
}</pre>
        <ul>
          <li><code>fetch()</code> only rejects on network failures — HTTP <code>404</code> or <code>500</code> still resolves! Always check <code>res.ok</code>.</li>
          <li>Use <code>Promise.all()</code> for parallel independent work, and <code>Promise.allSettled()</code> when partial failures should not abort the rest.</li>
          <li>Pass an <code>AbortController.signal</code> to cancel stale in-flight requests cleanly.</li>
        </ul>
      `,
    },
    {
      id: 8, level: 'Intermediate', readTime: '6 min', labView: 'eventloop', labLabel: 'Event Loop',
      title: 'The JavaScript Event Loop Deep Dive',
      body: `
        <p>Browser JS runs on a single main thread coordinated by the <strong>Event Loop</strong>:</p>
        <ol>
          <li>Run synchronous code until the <strong>Call Stack</strong> is empty.</li>
          <li><strong>Microtask Checkpoint:</strong> Drain <em>every</em> microtask (<code>Promise.then</code>, <code>await</code> continuations, <code>queueMicrotask</code>) — including newly queued ones!</li>
          <li>If a VSync frame opportunity is due (~16.6ms @ 60Hz), run <code>requestAnimationFrame</code> → Style → Layout → Paint → Composite.</li>
          <li>Pick <strong>one</strong> Macrotask (<code>setTimeout</code>, I/O, UI event) from the Task Queue and repeat.</li>
        </ol>
        <p>Try all 5 presets in the <strong>Event Loop</strong> lab — especially <em>Nested Microtasks</em> and <em>Event Bubbling</em>!</p>
      `,
    },
    {
      id: 9, level: 'Intermediate', readTime: '5 min', labView: 'dom', labLabel: 'DOM & Specificity',
      title: 'DOM Manipulation & Event Propagation',
      body: `
        <p>When a user clicks a nested button, the event travels in <strong>three phases</strong>:</p>
        <ol>
          <li><strong>Capture (Trickling):</strong> <code>window → document → html → parent → ...</code></li>
          <li><strong>Target:</strong> fires on the actual element clicked (<code>e.target</code>).</li>
          <li><strong>Bubble:</strong> travels back up to <code>window</code> unless stopped by <code>e.stopPropagation()</code>.</li>
        </ol>
        <p><strong>Event Delegation:</strong> Attach <em>one</em> listener to a parent list instead of 1,000 listeners on child rows, then check <code>e.target.closest('button[data-id]')</code>. Less memory and works automatically for dynamically inserted elements!</p>
      `,
    },
    {
      id: 10, level: 'Intermediate', readTime: '5 min', labView: 'crp', labLabel: 'CRP & Reflow',
      title: 'Browser Critical Rendering Path & Reflow',
      body: `
        <p>CSS is <strong>render-blocking</strong> (prevents Flash of Unstyled Content). Classic <code>&lt;script&gt;</code> is <strong>parser-blocking</strong>. Use <code>defer</code> or <code>type="module"</code> to download in parallel and keep HTML parsing flying.</p>
        <ul>
          <li><strong>Composite-only (Fast):</strong> <code>transform</code>, <code>opacity</code> → GPU thread, 60–120fps.</li>
          <li><strong>Paint + Composite (Medium):</strong> <code>color</code>, <code>background-color</code>, <code>box-shadow</code>.</li>
          <li><strong>Layout + Paint + Composite (Slow):</strong> <code>width</code>, <code>height</code>, <code>top</code>, <code>left</code>, <code>margin</code>.</li>
        </ul>
        <p><strong>Layout Thrashing:</strong> Reading <code>offsetHeight</code> right after mutating <code>style.width</code> inside a loop forces synchronous reflow on every iteration. Always <em>batch reads first, then writes</em>.</p>
      `,
    },
    {
      id: 11, level: 'Intermediate', readTime: '5 min', labView: 'http', labLabel: 'HTTP & CORS',
      title: 'HTTP/HTTPS, Methods & Status Codes',
      body: `
        <p>HTTP/1.1 limits browsers to ~6 TCP connections per origin (head-of-line blocking). HTTP/2 multiplexes streams over one TCP connection. HTTP/3 runs over QUIC (UDP) eliminating TCP HOL blocking across packets.</p>
        <ul>
          <li><strong>Safe &amp; Idempotent:</strong> <code>GET</code>, <code>HEAD</code>, <code>OPTIONS</code>.</li>
          <li><strong>Idempotent (retries safe):</strong> <code>PUT</code>, <code>DELETE</code>.</li>
          <li><strong>Non-idempotent:</strong> <code>POST</code> (use idempotency keys for payments!).</li>
          <li><strong>Status ranges:</strong> <code>2xx</code> success, <code>3xx</code> redirect/cache (<code>304</code>), <code>4xx</code> client error (<code>401</code> vs <code>403</code>), <code>5xx</code> server error.</li>
        </ul>
      `,
    },
    {
      id: 12, level: 'Advanced', readTime: '6 min', labView: 'http', labLabel: 'HTTP & CORS',
      title: 'Same-Origin Policy, CORS & CSRF',
      body: `
        <p>An <strong>origin</strong> is the exact tuple <code>(scheme, host, port)</code>. The <strong>Same-Origin Policy</strong> prevents scripts on <code>evil.com</code> from reading responses from <code>bank.com</code>.</p>
        <p><strong>CORS</strong> lets a server explicitly relax that rule using <code>Access-Control-Allow-*</code> headers. Non-simple requests (e.g., <code>PUT</code>, <code>DELETE</code>, <code>Authorization</code> header, or <code>application/json</code>) trigger an automatic <code>OPTIONS</code> preflight first.</p>
        <ul>
          <li><strong>Critical rule:</strong> Never combine <code>Access-Control-Allow-Origin: *</code> with <code>Allow-Credentials: true</code> — browsers reject it!</li>
          <li><strong>CSRF defense:</strong> Use <code>SameSite=Lax</code> or <code>Strict</code> cookies plus anti-CSRF tokens on state-changing routes.</li>
        </ul>
      `,
    },
    {
      id: 13, level: 'Advanced', readTime: '5 min', labView: 'storage', labLabel: 'Storage Lab',
      title: 'Cookies, Sessions, Storage & Service Workers',
      body: `
        <p>Choosing the right browser storage prevents security bugs and jank:</p>
        <ul>
          <li><strong>Auth Session IDs:</strong> Always use <code>HttpOnly; Secure; SameSite=Lax</code> cookies (invisible to XSS scripts!). Never put long-lived secrets in <code>localStorage</code>.</li>
          <li><strong>UI Preferences:</strong> <code>localStorage</code> (~5 MB, synchronous, per origin).</li>
          <li><strong>Large Structured Data / Offline Blobs:</strong> <code>IndexedDB</code> (async, transactional, works inside Workers).</li>
          <li><strong>Network Response Caching (PWA):</strong> <code>Cache API</code> paired with a <strong>Service Worker</strong>.</li>
        </ul>
      `,
    },
    {
      id: 14, level: 'Advanced', readTime: '5 min', labView: 'http', labLabel: 'HTTP & CORS',
      title: 'Web Security Basics (XSS, CSP, Trusted Types)',
      body: `
        <p>The #1 browser security rule: <strong>never trust user input rendered into the DOM</strong>.</p>
        <ul>
          <li><strong>XSS Defense:</strong> Use <code>textContent</code> instead of <code>innerHTML</code>, escape HTML on output, and sanitize rich markup with strict allowlists.</li>
          <li><strong>CSP (Content-Security-Policy):</strong> Whitelists allowed script/style/connect origins and disables inline scripts via nonces/hashes.</li>
          <li><strong>Trusted Types:</strong> Forces dangerous DOM sinks (<code>innerHTML</code>, <code>eval</code>) to accept only typed, policy-verified objects.</li>
          <li><strong>Extra headers:</strong> <code>Strict-Transport-Security</code> (HSTS), <code>X-Content-Type-Options: nosniff</code>, <code>frame-ancestors 'none'</code>.</li>
        </ul>
      `,
    },
    {
      id: 15, level: 'Intermediate', readTime: '4 min', labView: 'a11y', labLabel: 'a11y & Contrast',
      title: 'Forms, Validation & State Management',
      body: `
        <p>HTML5 gives you accessible validation primitives before writing a line of JS: <code>required</code>, <code>type="email"</code>, <code>minlength</code>, <code>pattern</code>, and <code>inputmode="numeric"</code> for mobile keypads.</p>
        <ul>
          <li>Always validate again on the <strong>server</strong> — client validation is UX, never security!</li>
          <li>Pair every input with a visible <code>&lt;label&gt;</code>, connect errors with <code>aria-describedby</code>, and mark invalid inputs with <code>aria-invalid="true"</code>.</li>
          <li>Treat URL query params as the single source of truth for shareable filters, search, and pagination state.</li>
        </ul>
      `,
    },
    {
      id: 16, level: 'Advanced', readTime: '5 min', labView: 'vitals', labLabel: 'Web Vitals',
      title: 'Core Web Vitals & Performance Engineering',
      body: `
        <p>Google measures real-user web experience with three Core Web Vitals (at the 75th percentile of field loads):</p>
        <ul>
          <li><strong>LCP (Largest Contentful Paint):</strong> Loading speed. Good <code>&le; 2.5s</code>, Poor <code>&gt; 4.0s</code>.</li>
          <li><strong>INP (Interaction to Next Paint):</strong> Input responsiveness. Good <code>&le; 200ms</code>, Poor <code>&gt; 500ms</code>.</li>
          <li><strong>CLS (Cumulative Layout Shift):</strong> Visual stability. Good <code>&le; 0.1</code>, Poor <code>&gt; 0.25</code>.</li>
        </ul>
        <p>Open the <strong>Web Vitals</strong> lab to interactively tune all three gauges and calculate CLS shift scores.</p>
      `,
    },
    {
      id: 17, level: 'Expert', readTime: '6 min', labView: 'crp', labLabel: 'CRP & Reflow',
      title: 'Web Components, Shadow DOM & Rendering Patterns',
      body: `
        <p><strong>Web Components</strong> combine three browser standards: Custom Elements (<code>customElements.define</code>), Shadow DOM (scoped CSS &amp; DOM encapsulation), and <code>&lt;template&gt;</code>/<code>&lt;slot&gt;</code>.</p>
        <p><strong>Choosing a Rendering Architecture:</strong></p>
        <ul>
          <li><strong>CSR (Client-Side Rendering):</strong> Fast rich apps behind auth; slower initial LCP &amp; heavier JS.</li>
          <li><strong>SSR (Server-Side Rendering):</strong> Fresh HTML per request; great SEO &amp; FCP, needs server compute.</li>
          <li><strong>SSG (Static Site Generation):</strong> Prebuilt HTML served from CDN edge — unbeatable TTFB.</li>
          <li><strong>ISR / Streaming SSR:</strong> Best of both worlds: cached static shell + incremental revalidation / React Suspense streaming.</li>
        </ul>
      `,
    },
    {
      id: 18, level: 'Expert', readTime: '5 min', labView: 'storage', labLabel: 'Storage Lab',
      title: 'Progressive Web Apps, Offline-First & WebAssembly',
      body: `
        <p><strong>PWAs</strong> upgrade web apps with installability (Web App Manifest), HTTPS, and a <strong>Service Worker</strong> that intercepts <code>fetch</code> events to enable caching strategies:</p>
        <ul>
          <li><strong>Cache-First:</strong> Best for content-hashed JS/CSS/fonts.</li>
          <li><strong>Network-First:</strong> Best for fresh API data with offline fallback.</li>
          <li><strong>Stale-While-Revalidate:</strong> Serve instant cache while updating in the background.</li>
        </ul>
        <p><strong>WebAssembly (WASM)</strong> executes near-native binary modules compiled from Rust/C++/Go inside the browser sandbox — ideal for video encoding, CAD, crypto, SQLite-in-browser, and audio DSP while JS drives the DOM.</p>
      `,
    },
  ];

  global.WEB_TUTORIAL = { LESSONS };
})(window);
