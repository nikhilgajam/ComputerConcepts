/* ============================================================================
   Web & Browser Studio — Searchable Reference Cheat Sheet (window.WEB_REFERENCE)
   ============================================================================ */
(function (global) {
  'use strict';

  const ITEMS = [
    // HTTP Methods & Status Codes
    { cat: 'HTTP', tier: 'Beginner', key: 'GET / HEAD / POST / PUT / PATCH / DELETE', desc: 'GET & HEAD are safe + idempotent. PUT & DELETE are idempotent. POST is neither. PATCH is partial update.' },
    { cat: 'HTTP', tier: 'Beginner', key: 'OPTIONS', desc: 'Used by browsers for CORS preflight requests to verify allowed methods/headers.' },
    { cat: 'HTTP', tier: 'Beginner', key: '200 / 201 / 204', desc: '200 OK, 201 Created (+ Location header), 204 No Content (common for DELETE & CORS preflight).' },
    { cat: 'HTTP', tier: 'Beginner', key: '301 / 302 / 304 / 307 / 308', desc: '301/308 Permanent (308 preserves method). 302/307 Temp (307 preserves method). 304 Not Modified (cache hit).' },
    { cat: 'HTTP', tier: 'Intermediate', key: '400 / 401 / 403 / 404 / 409 / 422 / 429', desc: '401 Unauthenticated, 403 Forbidden, 409 Conflict, 422 Unprocessable Entity, 429 Too Many Requests (+ Retry-After).' },
    { cat: 'HTTP', tier: 'Intermediate', key: '500 / 502 / 503 / 504', desc: '500 Internal Error, 502 Bad Gateway, 503 Service Unavailable, 504 Gateway Timeout.' },

    // CORS Headers
    { cat: 'CORS', tier: 'Intermediate', key: 'Access-Control-Allow-Origin', desc: 'Echo exact origin (e.g. https://app.com) or * (NEVER * with credentials: true!).' },
    { cat: 'CORS', tier: 'Intermediate', key: 'Access-Control-Allow-Methods', desc: 'Comma-separated methods permitted on cross-origin requests (e.g. GET, POST, PUT, DELETE).' },
    { cat: 'CORS', tier: 'Intermediate', key: 'Access-Control-Allow-Headers', desc: 'Allowed non-safelisted request headers such as Authorization, Content-Type, X-Request-Id.' },
    { cat: 'CORS', tier: 'Advanced', key: 'Access-Control-Allow-Credentials: true', desc: 'Allows cookies/TLS client certs on cross-origin fetch with credentials: "include".' },
    { cat: 'CORS', tier: 'Advanced', key: 'Access-Control-Max-Age: 600', desc: 'Caches the OPTIONS preflight response for N seconds (browsers cap max ~2h–24h).' },
    { cat: 'CORS', tier: 'Expert', key: 'Vary: Origin', desc: 'Required when dynamically echoing Origin so CDNs/proxies never serve wrong cached ACAO headers!' },

    // Cache-Control Directives
    { cat: 'Caching', tier: 'Intermediate', key: 'max-age=N', desc: 'Response stays fresh for N seconds in browser & shared caches.' },
    { cat: 'Caching', tier: 'Advanced', key: 's-maxage=N', desc: 'Overrides max-age for shared caches (CDNs/proxies) only.' },
    { cat: 'Caching', tier: 'Intermediate', key: 'no-store', desc: 'Never write response to ANY cache (use for sensitive auth/banking data).' },
    { cat: 'Caching', tier: 'Intermediate', key: 'no-cache', desc: 'May store response, but MUST revalidate with origin (ETag/304) before reusing.' },
    { cat: 'Caching', tier: 'Advanced', key: 'must-revalidate', desc: 'Once stale, caches MUST NOT serve response without successful origin revalidation.' },
    { cat: 'Caching', tier: 'Advanced', key: 'immutable', desc: 'Tells browser hashed static assets (app.a8f3.js) will never change — skips reload revalidation.' },
    { cat: 'Caching', tier: 'Expert', key: 'stale-while-revalidate=N', desc: 'Serve stale instantly while silently refreshing in the background for up to N seconds.' },
    { cat: 'Caching', tier: 'Intermediate', key: 'ETag / If-None-Match', desc: 'Strong/weak validator hash. Matching ETag returns 304 Not Modified with zero body bytes.' },

    // Semantic HTML5
    { cat: 'HTML', tier: 'Beginner', key: '<header> / <nav> / <main> / <footer>', desc: 'Page landmarks exposed directly to screen readers & accessibility trees.' },
    { cat: 'HTML', tier: 'Beginner', key: '<article> vs <section>', desc: '<article> is self-contained & syndicatable (blog post/card). <section> groups thematic content.' },
    { cat: 'HTML', tier: 'Beginner', key: '<button> vs <a href>', desc: '<button> triggers actions (JS/form). <a href> navigates to a URL. Never swap them!' },
    { cat: 'HTML', tier: 'Intermediate', key: '<dialog> / <details> / <summary>', desc: 'Native accessible modal dialog (focus trap + Esc) and zero-JS accordion disclosure widgets.' },
    { cat: 'HTML', tier: 'Intermediate', key: '<label for="id"> + <fieldset>', desc: 'Programmatically associates form labels & radio/checkbox groups with controls.' },
    { cat: 'HTML', tier: 'Advanced', key: 'loading="lazy" / fetchpriority="high"', desc: 'Lazy-load below-the-fold images; prioritize LCP hero images with fetchpriority="high".' },

    // CSS Units, Flex, Grid & Cascade
    { cat: 'CSS', tier: 'Beginner', key: 'rem vs em vs px', desc: 'rem scales from root <html> font-size (respects user zoom/a11y prefs). em scales from parent font-size.' },
    { cat: 'CSS', tier: 'Intermediate', key: 'dvh / svh / lvh', desc: 'Dynamic/small/large viewport heights — solve mobile URL-bar jump bugs caused by 100vh.' },
    { cat: 'CSS', tier: 'Intermediate', key: 'clamp(min, preferred, max)', desc: 'Fluid responsive sizing without media queries, e.g. font-size: clamp(1rem, 2vw + 0.5rem, 2rem).' },
    { cat: 'CSS', tier: 'Beginner', key: 'Flexbox: justify-content vs align-items', desc: 'justify-content aligns along MAIN axis (flex-direction). align-items aligns along CROSS axis.' },
    { cat: 'CSS', tier: 'Intermediate', key: 'Grid: repeat(auto-fit, minmax(240px, 1fr))', desc: 'Responsive intrinsic card grid with zero media queries! auto-fill keeps empty tracks.' },
    { cat: 'CSS', tier: 'Advanced', key: ':where() vs :is() vs :has()', desc: ':where() adds (0,0,0) specificity! :is() and :has() take the highest specificity argument.' },
    { cat: 'CSS', tier: 'Expert', key: '@layer reset, base, components;', desc: 'Cascade Layers control priority cleanly BEFORE specificity is even compared!' },
    { cat: 'CSS', tier: 'Advanced', key: 'transform / opacity (GPU)', desc: 'Avoid Layout & Paint on animation frames. Prefer transform & opacity over top/left/width/height.' },

    // Web APIs
    { cat: 'Web APIs', tier: 'Intermediate', key: 'fetch() + AbortController', desc: 'Cancel stale requests cleanly on unmount/search typing via { signal: controller.signal }.' },
    { cat: 'Web APIs', tier: 'Intermediate', key: 'IntersectionObserver', desc: 'Detect element viewport visibility asynchronously (lazy loading, infinite scroll, sticky headers).' },
    { cat: 'Web APIs', tier: 'Advanced', key: 'ResizeObserver / MutationObserver', desc: 'React to container dimension changes or DOM tree mutations without polling.' },
    { cat: 'Web APIs', tier: 'Advanced', key: 'Web Workers / Service Workers', desc: 'Web Workers offload heavy CPU JS off the main thread. Service Workers act as programmable network proxies.' },
    { cat: 'Web APIs', tier: 'Expert', key: 'BroadcastChannel / SharedArrayBuffer', desc: 'Cross-tab messaging (same origin). SharedArrayBuffer requires COOP + COEP cross-origin isolation.' },
    { cat: 'Web APIs', tier: 'Intermediate', key: 'queueMicrotask() / structuredClone()', desc: 'Schedule a microtask directly; deep-clone complex JS objects (incl. Map/Set/Date) natively.' },

    // Core Web Vitals
    { cat: 'Vitals', tier: 'Intermediate', key: 'LCP (Largest Contentful Paint)', desc: 'Loading speed. Good <= 2.5s | Needs Improvement <= 4.0s | Poor > 4.0s.' },
    { cat: 'Vitals', tier: 'Intermediate', key: 'INP (Interaction to Next Paint)', desc: 'Responsiveness (replaced FID in 2024). Good <= 200ms | Needs Improvement <= 500ms | Poor > 500ms.' },
    { cat: 'Vitals', tier: 'Intermediate', key: 'CLS (Cumulative Layout Shift)', desc: 'Visual stability = impactFraction × distanceFraction. Good <= 0.1 | Needs <= 0.25 | Poor > 0.25.' },
    { cat: 'Vitals', tier: 'Advanced', key: 'FCP & TTFB', desc: 'First Contentful Paint (<=1.8s good) and Time to First Byte (<=800ms good).' },

    // Accessibility (WCAG)
    { cat: 'a11y', tier: 'Beginner', key: 'WCAG AA Contrast Ratio', desc: 'Normal text >= 4.5:1. Large text (>=18pt or 14pt bold) >= 3.0:1. UI components >= 3.0:1.' },
    { cat: 'a11y', tier: 'Intermediate', key: 'WCAG AAA Contrast Ratio', desc: 'Enhanced readability: Normal text >= 7.0:1. Large text >= 4.5:1.' },
    { cat: 'a11y', tier: 'Beginner', key: 'Focus Visible (:focus-visible)', desc: 'NEVER remove outline without a visible replacement. :focus-visible keeps keyboard focus rings crisp.' },
    { cat: 'a11y', tier: 'Intermediate', key: 'prefers-reduced-motion', desc: 'Respect user motion sensitivities by turning off parallax/heavy animations when set to reduce.' },

    // JavaScript Quirks & Core Semantics
    { cat: 'JS Quirks', tier: 'Beginner', key: '== vs === vs Object.is()', desc: '== coerces types ("5"==5 is true). === checks type+value (NaN===NaN is false). Object.is(NaN, NaN) is true!' },
    { cat: 'JS Quirks', tier: 'Intermediate', key: 'Closures & Lexical Scope', desc: 'Inner functions retain live references to outer variables even after the outer call returns.' },
    { cat: 'JS Quirks', tier: 'Intermediate', key: 'this Binding Rules', desc: 'new > explicit (call/apply/bind) > implicit (obj.fn()) > default (undefined in strict mode). Arrow fns capture lexical this!' },
    { cat: 'JS Quirks', tier: 'Advanced', key: 'Event Loop Priority', desc: '1. Call Stack (sync) -> 2. ALL Microtasks (Promises, queueMicrotask) -> 3. Render/rAF -> 4. Next Macrotask (setTimeout).' },
    { cat: 'JS Quirks', tier: 'Advanced', key: 'var vs let / const (TDZ)', desc: 'var is function-scoped & hoisted as undefined. let/const are block-scoped with a Temporal Dead Zone before declaration.' },
    { cat: 'JS Quirks', tier: 'Expert', key: 'Prototype Chain & Nullish ??', desc: 'obj.prop walks [[Prototype]] up to null. ?? falls back only on null/undefined (unlike || which triggers on 0, "", false).' },
  ];

  global.WEB_REFERENCE = { ITEMS };
})(window);
