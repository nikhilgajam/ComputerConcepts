/* ============================================================================
   Web & Browser Studio — Simulation & Calculation Engines (window.WebEngines)
   100% client-side, zero-dependency, spec-accurate browser/web models.
   ============================================================================ */
(function (global) {
  'use strict';

  /* ==========================================================================
     1. JAVASCRIPT EVENT LOOP VISUALIZER
     Models: Call Stack, Web APIs, Microtask Queue, Macrotask Queue, rAF Queue,
     and Console Output with exact HTML Living Standard ordering.
     ========================================================================== */
  const EVENT_LOOP_PRESETS = [
    {
      id: 'classic',
      name: 'Classic Promise vs setTimeout',
      level: 'Beginner',
      summary: 'Why Promise.then() always beats setTimeout(fn, 0) after synchronous code finishes.',
      code: [
        "console.log('1: script start');",
        '',
        'setTimeout(() => {',
        "  console.log('2: setTimeout (macrotask)');",
        '}, 0);',
        '',
        'Promise.resolve().then(() => {',
        "  console.log('3: promise.then (microtask)');",
        '});',
        '',
        "console.log('4: script end');",
      ],
      expectedConsole: [
        '1: script start',
        '4: script end',
        '3: promise.then (microtask)',
        '2: setTimeout (macrotask)',
      ],
      steps: [
        { line: 1, phase: 'sync', callStack: ['<global>', "console.log('1: script start')"], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['1: script start'], desc: 'Synchronous script begins executing on the Call Stack. console.log logs immediately.' },
        { line: 3, phase: 'webapi', callStack: ['<global>', 'setTimeout(cb, 0)'], webApis: ['Timer(0ms) -> cb'], microtasks: [], macrotasks: [], raf: [], output: ['1: script start'], desc: 'setTimeout delegates its callback to the host Web API timer (clamped to >=0/4ms in HTML spec).' },
        { line: 4, phase: 'macro', callStack: ['<global>'], webApis: [], microtasks: [], macrotasks: ['Timer cb (setTimeout)'], raf: [], output: ['1: script start'], desc: 'Timer expires immediately and enqueues its callback onto the Macrotask (Task) Queue — it CANNOT interrupt the running Call Stack.' },
        { line: 7, phase: 'micro', callStack: ['<global>', 'Promise.resolve().then(cb)'], webApis: [], microtasks: ['Promise.then cb'], macrotasks: ['Timer cb (setTimeout)'], raf: [], output: ['1: script start'], desc: 'Promise.resolve() is already fulfilled, so .then(cb) schedules a reaction job directly onto the Microtask Queue.' },
        { line: 11, phase: 'sync', callStack: ['<global>', "console.log('4: script end')"], webApis: [], microtasks: ['Promise.then cb'], macrotasks: ['Timer cb (setTimeout)'], raf: [], output: ['1: script start', '4: script end'], desc: 'Last synchronous statement runs on the Call Stack before exiting <global>.' },
        { line: 11, phase: 'sync', callStack: [], webApis: [], microtasks: ['Promise.then cb'], macrotasks: ['Timer cb (setTimeout)'], raf: [], output: ['1: script start', '4: script end'], desc: 'Call Stack is now EMPTY. Per the HTML spec, the engine must perform a Microtask Checkpoint BEFORE picking the next Macrotask.' },
        { line: 8, phase: 'micro', callStack: ['Promise.then cb', "console.log('3: promise.then (microtask)')"], webApis: [], microtasks: [], macrotasks: ['Timer cb (setTimeout)'], raf: [], output: ['1: script start', '4: script end', '3: promise.then (microtask)'], desc: 'Event Loop drains the Microtask Queue first: Promise reaction executes and prints "3: promise.then (microtask)".' },
        { line: 4, phase: 'macro', callStack: ['Timer cb', "console.log('2: setTimeout (macrotask)')"], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['1: script start', '4: script end', '3: promise.then (microtask)', '2: setTimeout (macrotask)'], desc: 'Microtask Queue is empty, so the next turn picks one Macrotask from the Task Queue: setTimeout callback logs "2: setTimeout (macrotask)".' },
        { line: 0, phase: 'idle', callStack: [], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['1: script start', '4: script end', '3: promise.then (microtask)', '2: setTimeout (macrotask)'], desc: 'Done! All stacks and queues are empty. Event loop returns to idle waiting for new events.' },
      ],
    },
    {
      id: 'nested_micro',
      name: 'Nested Microtasks (Starvation)',
      level: 'Intermediate',
      summary: 'A microtask that queues another microtask runs in the SAME checkpoint — starving timers & painting!',
      code: [
        "console.log('start');",
        "setTimeout(() => console.log('macro (timer 0ms)'), 0);",
        'queueMicrotask(() => {',
        "  console.log('micro 1');",
        "  queueMicrotask(() => console.log('micro 1.1 (nested)'));",
        '});',
        "Promise.resolve().then(() => console.log('micro 2'));",
        "console.log('end');",
      ],
      expectedConsole: [
        'start',
        'end',
        'micro 1',
        'micro 1.1 (nested)',
        'micro 2',
        'macro (timer 0ms)',
      ],
      steps: [
        { line: 1, phase: 'sync', callStack: ['<global>', 'console.log'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['start'], desc: 'Synchronous script logs "start".' },
        { line: 2, phase: 'macro', callStack: ['<global>', 'setTimeout'], webApis: [], microtasks: [], macrotasks: ['timer cb'], raf: [], output: ['start'], desc: 'setTimeout(0) queues a Macrotask in the Task Queue.' },
        { line: 3, phase: 'micro', callStack: ['<global>', 'queueMicrotask'], webApis: [], microtasks: ['micro 1'], macrotasks: ['timer cb'], raf: [], output: ['start'], desc: 'queueMicrotask pushes "micro 1" to the back of the Microtask Queue.' },
        { line: 7, phase: 'micro', callStack: ['<global>', 'Promise.then'], webApis: [], microtasks: ['micro 1', 'micro 2'], macrotasks: ['timer cb'], raf: [], output: ['start'], desc: 'Promise.then pushes "micro 2" behind "micro 1" in the FIFO Microtask Queue.' },
        { line: 8, phase: 'sync', callStack: [], webApis: [], microtasks: ['micro 1', 'micro 2'], macrotasks: ['timer cb'], raf: [], output: ['start', 'end'], desc: 'Logs "end" and empties the Call Stack. Microtask Checkpoint begins!' },
        { line: 4, phase: 'micro', callStack: ['micro 1'], webApis: [], microtasks: ['micro 2'], macrotasks: ['timer cb'], raf: [], output: ['start', 'end', 'micro 1'], desc: 'Dequeues "micro 1" and logs it.' },
        { line: 5, phase: 'micro', callStack: ['micro 1', 'queueMicrotask'], webApis: [], microtasks: ['micro 2', 'micro 1.1'], macrotasks: ['timer cb'], raf: [], output: ['start', 'end', 'micro 1'], desc: '"micro 1" queues "micro 1.1" onto the Microtask Queue. Watch the FIFO order: it goes AFTER "micro 2" in spec — WAIT! Let us verify exact FIFO order!' },
        { line: 7, phase: 'micro', callStack: ['micro 2'], webApis: [], microtasks: ['micro 1.1'], macrotasks: ['timer cb'], raf: [], output: ['start', 'end', 'micro 1', 'micro 2'], desc: 'FIFO rule: "micro 2" was already queued before "micro 1.1", so "micro 2" executes first!' },
        { line: 5, phase: 'micro', callStack: ['micro 1.1'], webApis: [], microtasks: [], macrotasks: ['timer cb'], raf: [], output: ['start', 'end', 'micro 1', 'micro 2', 'micro 1.1 (nested)'], desc: 'Microtask Checkpoint keeps draining newly added microtasks! "micro 1.1" STILL runs BEFORE the timer (if microtasks recursively queue forever, the page freezes!).' },
        { line: 2, phase: 'macro', callStack: ['timer cb'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['start', 'end', 'micro 1', 'micro 2', 'micro 1.1 (nested)', 'macro (timer 0ms)'], desc: 'Only after the Microtask Queue is 100% empty does the Macrotask timer callback finally execute.' },
      ],
    },
    {
      id: 'async_await',
      name: 'async / await Ordering',
      level: 'Intermediate',
      summary: 'Code inside async fn runs synchronously UP TO await; the rest is a microtask continuation.',
      code: [
        'async function async1() {',
        "  console.log('async1 start');",
        '  await async2();',
        "  console.log('async1 end');",
        '}',
        'async function async2() {',
        "  console.log('async2');",
        '}',
        "console.log('script start');",
        "setTimeout(() => console.log('setTimeout'), 0);",
        'async1();',
        'new Promise((resolve) => {',
        "  console.log('promise1');",
        '  resolve();',
        "}).then(() => console.log('promise2'));",
        "console.log('script end');",
      ],
      expectedConsole: [
        'script start',
        'async1 start',
        'async2',
        'promise1',
        'script end',
        'async1 end',
        'promise2',
        'setTimeout',
      ],
      steps: [
        { line: 9, phase: 'sync', callStack: ['<global>', 'console.log'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['script start'], desc: 'Script starts synchronously and logs "script start".' },
        { line: 10, phase: 'macro', callStack: ['<global>', 'setTimeout'], webApis: [], microtasks: [], macrotasks: ['setTimeout cb'], raf: [], output: ['script start'], desc: 'Schedules setTimeout macrotask.' },
        { line: 2, phase: 'sync', callStack: ['<global>', 'async1()'], webApis: [], microtasks: [], macrotasks: ['setTimeout cb'], raf: [], output: ['script start', 'async1 start'], desc: 'Calling an async function executes its body SYNCHRONOUSLY until the first await!' },
        { line: 7, phase: 'sync', callStack: ['<global>', 'async1()', 'async2()'], webApis: [], microtasks: [], macrotasks: ['setTimeout cb'], raf: [], output: ['script start', 'async1 start', 'async2'], desc: 'async2() runs synchronously, logs "async2", and returns a fulfilled Promise<undefined>.' },
        { line: 3, phase: 'micro', callStack: ['<global>'], webApis: [], microtasks: ['resume async1 (after await)'], macrotasks: ['setTimeout cb'], raf: [], output: ['script start', 'async1 start', 'async2'], desc: 'await suspends async1 and schedules its remainder (line 4) as a Microtask. Control returns to <global>.' },
        { line: 13, phase: 'sync', callStack: ['<global>', 'Promise executor'], webApis: [], microtasks: ['resume async1 (after await)'], macrotasks: ['setTimeout cb'], raf: [], output: ['script start', 'async1 start', 'async2', 'promise1'], desc: 'The Promise executor function runs SYNCHRONOUSLY, logging "promise1" and calling resolve().' },
        { line: 15, phase: 'micro', callStack: ['<global>', '.then()'], webApis: [], microtasks: ['resume async1 (after await)', 'promise2 (.then)'], macrotasks: ['setTimeout cb'], raf: [], output: ['script start', 'async1 start', 'async2', 'promise1'], desc: '.then() queues "promise2" behind async1\'s continuation in the Microtask Queue.' },
        { line: 16, phase: 'sync', callStack: [], webApis: [], microtasks: ['resume async1 (after await)', 'promise2 (.then)'], macrotasks: ['setTimeout cb'], raf: [], output: ['script start', 'async1 start', 'async2', 'promise1', 'script end'], desc: 'Logs "script end". Call Stack is empty — time to drain microtasks!' },
        { line: 4, phase: 'micro', callStack: ['resume async1'], webApis: [], microtasks: ['promise2 (.then)'], macrotasks: ['setTimeout cb'], raf: [], output: ['script start', 'async1 start', 'async2', 'promise1', 'script end', 'async1 end'], desc: 'Microtask #1 resumes async1 after await and logs "async1 end".' },
        { line: 15, phase: 'micro', callStack: ['promise2 cb'], webApis: [], microtasks: [], macrotasks: ['setTimeout cb'], raf: [], output: ['script start', 'async1 start', 'async2', 'promise1', 'script end', 'async1 end', 'promise2'], desc: 'Microtask #2 runs and logs "promise2".' },
        { line: 10, phase: 'macro', callStack: ['setTimeout cb'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['script start', 'async1 start', 'async2', 'promise1', 'script end', 'async1 end', 'promise2', 'setTimeout'], desc: 'All microtasks drained — finally the Macrotask runs and logs "setTimeout".' },
      ],
    },
    {
      id: 'raf_pipeline',
      name: 'rAF + Microtask + Timer',
      level: 'Expert',
      summary: 'Where requestAnimationFrame sits in the browser frame loop vs microtasks and macrotasks.',
      code: [
        "console.log('sync');",
        'requestAnimationFrame(() => {',
        "  console.log('rAF callback (before paint)');",
        '});',
        'setTimeout(() => {',
        "  console.log('setTimeout 0ms');",
        '}, 0);',
        'Promise.resolve().then(() => {',
        "  console.log('microtask 1');",
        "  queueMicrotask(() => console.log('microtask 2'));",
        '});',
      ],
      expectedConsole: [
        'sync',
        'microtask 1',
        'microtask 2',
        'rAF callback (before paint)',
        'setTimeout 0ms',
      ],
      steps: [
        { line: 1, phase: 'sync', callStack: ['<global>', 'console.log'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['sync'], desc: 'Sync code runs first and logs "sync".' },
        { line: 2, phase: 'render', callStack: ['<global>', 'requestAnimationFrame'], webApis: [], microtasks: [], macrotasks: [], raf: ['rAF callback'], output: ['sync'], desc: 'Registers a callback in the Render Opportunity\'s rAF queue (runs right before Style/Layout/Paint).' },
        { line: 5, phase: 'macro', callStack: ['<global>', 'setTimeout'], webApis: [], microtasks: [], macrotasks: ['setTimeout 0ms'], raf: ['rAF callback'], output: ['sync'], desc: 'Schedules a Macrotask in the Task Queue.' },
        { line: 8, phase: 'micro', callStack: ['<global>', 'Promise.then'], webApis: [], microtasks: ['microtask 1'], macrotasks: ['setTimeout 0ms'], raf: ['rAF callback'], output: ['sync'], desc: 'Schedules microtask 1.' },
        { line: 9, phase: 'micro', callStack: ['microtask 1'], webApis: [], microtasks: ['microtask 2'], macrotasks: ['setTimeout 0ms'], raf: ['rAF callback'], output: ['sync', 'microtask 1'], desc: 'Stack emptied → Microtask Checkpoint runs BEFORE rendering! Logs "microtask 1" and queues "microtask 2".' },
        { line: 10, phase: 'micro', callStack: ['microtask 2'], webApis: [], microtasks: [], macrotasks: ['setTimeout 0ms'], raf: ['rAF callback'], output: ['sync', 'microtask 1', 'microtask 2'], desc: '"microtask 2" completes the microtask checkpoint. Browser now checks if a frame render is due.' },
        { line: 3, phase: 'render', callStack: ['rAF callback'], webApis: [], microtasks: [], macrotasks: ['setTimeout 0ms'], raf: [], output: ['sync', 'microtask 1', 'microtask 2', 'rAF callback (before paint)'], desc: 'Assuming a VSync frame opportunity is due (16.6ms @ 60Hz), rAF runs right before Style → Layout → Paint. (Note: if no frame is due yet, setTimeout can fire before rAF.)' },
        { line: 6, phase: 'macro', callStack: ['setTimeout cb'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['sync', 'microtask 1', 'microtask 2', 'rAF callback (before paint)', 'setTimeout 0ms'], desc: 'Next event loop turn executes the Macrotask timer callback.' },
      ],
    },
    {
      id: 'bubbling',
      name: 'Event Bubbling & Microtasks',
      level: 'Expert',
      summary: 'Real user clicks drain microtasks BETWEEN each listener (unlike sync el.click()!).',
      code: [
        "// Real user click on <button id='child'> inside <div id='parent'>",
        "child.addEventListener('click', () => {",
        "  console.log('1: child listener');",
        "  Promise.resolve().then(() => console.log('2: microtask (child)'));",
        '});',
        "parent.addEventListener('click', () => {",
        "  console.log('3: parent listener');",
        "  Promise.resolve().then(() => console.log('4: microtask (parent)'));",
        '});',
        "setTimeout(() => console.log('5: macrotask'), 0);",
      ],
      expectedConsole: [
        '1: child listener',
        '2: microtask (child)',
        '3: parent listener',
        '4: microtask (parent)',
        '5: macrotask',
      ],
      steps: [
        { line: 2, phase: 'macro', callStack: ['dispatch click -> child'], webApis: [], microtasks: [], macrotasks: ['UI click task'], raf: [], output: ['1: child listener'], desc: 'A real browser click starts a Task. The child target listener fires first and logs "1: child listener".' },
        { line: 4, phase: 'micro', callStack: ['dispatch click -> child'], webApis: [], microtasks: ['microtask (child)'], macrotasks: [], raf: [], output: ['1: child listener'], desc: 'Child listener queues a Promise microtask.' },
        { line: 4, phase: 'micro', callStack: ['microtask (child)'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['1: child listener', '2: microtask (child)'], desc: 'Key spec insight! After each listener returns during a real UI event, the JS Call Stack is EMPTY, so the Microtask Checkpoint runs IMMEDIATELY — before bubbling to parent!' },
        { line: 7, phase: 'macro', callStack: ['dispatch click -> parent'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['1: child listener', '2: microtask (child)', '3: parent listener'], desc: 'Click bubbles up to parent. Parent listener runs and logs "3: parent listener".' },
        { line: 8, phase: 'micro', callStack: ['microtask (parent)'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['1: child listener', '2: microtask (child)', '3: parent listener', '4: microtask (parent)'], desc: 'Parent listener returns → empty stack → microtask (parent) drains immediately!' },
        { line: 10, phase: 'macro', callStack: ['setTimeout cb'], webApis: [], microtasks: [], macrotasks: [], raf: [], output: ['1: child listener', '2: microtask (child)', '3: parent listener', '4: microtask (parent)', '5: macrotask'], desc: 'Note: programmatic el.click() runs synchronously so stack is NOT empty — microtasks would wait until BOTH listeners finish!' },
      ],
    },
  ];

  // Fix nested_micro expectedConsole to match exact FIFO HTML spec order
  EVENT_LOOP_PRESETS[1].expectedConsole = [
    'start',
    'end',
    'micro 1',
    'micro 2',
    'micro 1.1 (nested)',
    'macro (timer 0ms)',
  ];
  EVENT_LOOP_PRESETS[1].steps[6].desc =
    '"micro 1" queues "micro 1.1" onto the back of the Microtask Queue (FIFO). It sits right behind "micro 2" — both still run BEFORE any macrotask.';

  function createEventLoopSimulator(presetId) {
    const preset = EVENT_LOOP_PRESETS.find((p) => p.id === presetId) || EVENT_LOOP_PRESETS[0];
    let index = -1;
    return {
      preset,
      get total() { return preset.steps.length; },
      get index() { return index; },
      get done() { return index >= preset.steps.length - 1; },
      get state() {
        if (index < 0) {
          return {
            line: 0, phase: 'idle', callStack: [], webApis: [], microtasks: [], macrotasks: [], raf: [], output: [],
            desc: 'Press Step or Play to trace how the JS engine, Web APIs, Microtask Queue, Macrotask Queue, and rAF interact.',
          };
        }
        return preset.steps[index];
      },
      step() {
        if (index < preset.steps.length - 1) index += 1;
        return this.state;
      },
      back() {
        if (index >= 0) index -= 1;
        return this.state;
      },
      reset() {
        index = -1;
        return this.state;
      },
      runAll() {
        index = preset.steps.length - 1;
        return this.state;
      },
    };
  }

  /* ==========================================================================
     2. BROWSER CRITICAL RENDERING PATH (CRP) & LAYOUT THRASHING
     ========================================================================== */
  const CRP_STAGES = [
    { id: 'url', title: 'URL Parse', sub: 'Scheme, Host, Path', detail: 'Browser parses scheme (https), origin, path, query, and checks HSTS preload list & browser cache.' },
    { id: 'net', title: 'DNS / TLS / HTTP', sub: 'RTTs → HTML bytes', detail: 'DNS resolves IP → TCP 3-way handshake → TLS 1.3 handshake → HTTP GET receives streamed HTML bytes.' },
    { id: 'dom', title: 'DOM Tree', sub: 'Tokenize → Nodes', detail: 'Incremental HTML parser turns bytes → characters → tokens → nodes → DOM tree (paused by classic <script>!).' },
    { id: 'cssom', title: 'CSSOM Tree', sub: 'Render-blocking CSS', detail: 'CSS parser builds the cascade tree. CSS is render-blocking AND script-blocking so JS sees final computed styles.' },
    { id: 'render', title: 'Render Tree', sub: 'DOM + CSSOM', detail: 'Combines visible DOM nodes with computed styles. Excludes <head>, <script>, and display: none (but KEEPS visibility: hidden!).' },
    { id: 'layout', title: 'Layout (Reflow)', sub: 'Exact x, y, w, h', detail: 'Computes exact box geometry (position & dimensions) for every render object relative to viewport & containing blocks.' },
    { id: 'paint', title: 'Paint (Raster)', sub: 'Pixels & Draw Ops', detail: 'Turns layout boxes into display-list draw commands (text, borders, shadows, colors) and rasterizes layers into tiles.' },
    { id: 'composite', title: 'Composite (GPU)', sub: 'Layer Stack → Screen', detail: 'GPU compositor merges tiled layers with transforms, opacity, scroll offsets & filters — blazing fast at 60/120fps!' },
  ];

  const SCRIPT_MODES = {
    blocking: {
      label: '<script src="app.js">',
      badge: 'Parser Blocking',
      tone: 'err',
      bars: [
        { name: 'HTML Parse', segs: [{ start: 0, width: 24, cls: 'html', txt: 'Parse' }, { start: 58, width: 22, cls: 'html', txt: 'Resume' }] },
        { name: 'JS Fetch', segs: [{ start: 24, width: 20, cls: 'fetch', txt: 'Fetch' }] },
        { name: 'JS Execute', segs: [{ start: 44, width: 14, cls: 'exec', txt: 'Exec' }] },
        { name: 'First Paint', segs: [{ start: 80, width: 14, cls: 'paint', txt: 'Paint' }] },
      ],
      dcl: '80% (delayed)',
      execOrder: 'Immediate (in document order)',
      note: 'Classic <script> in <head> STOPS HTML parsing while fetching AND executing. Always prefer defer (or type="module") for app bundles.',
    },
    async: {
      label: '<script async src="app.js">',
      badge: 'Parallel Fetch / Blocks Exec',
      tone: 'warn',
      bars: [
        { name: 'HTML Parse', segs: [{ start: 0, width: 44, cls: 'html', txt: 'Parse' }, { start: 58, width: 22, cls: 'html', txt: 'Resume' }] },
        { name: 'JS Fetch', segs: [{ start: 18, width: 26, cls: 'fetch', txt: 'Async Fetch' }] },
        { name: 'JS Execute', segs: [{ start: 44, width: 14, cls: 'exec', txt: 'Exec!' }] },
        { name: 'First Paint', segs: [{ start: 80, width: 14, cls: 'paint', txt: 'Paint' }] },
      ],
      dcl: 'Independent (race condition!)',
      execOrder: 'Whoever downloads first',
      note: 'Downloads in parallel without blocking parsing, but INTERRUPTS HTML parsing the instant it finishes. Best for independent scripts (analytics, ads).',
    },
    defer: {
      label: '<script defer src="app.js">',
      badge: 'Non-Blocking (Recommended)',
      tone: 'ok',
      bars: [
        { name: 'HTML Parse', segs: [{ start: 0, width: 52, cls: 'html', txt: 'Uninterrupted Parse' }] },
        { name: 'JS Fetch', segs: [{ start: 16, width: 28, cls: 'fetch', txt: 'Parallel Fetch' }] },
        { name: 'JS Execute', segs: [{ start: 52, width: 14, cls: 'exec', txt: 'Exec' }] },
        { name: 'First Paint', segs: [{ start: 66, width: 14, cls: 'paint', txt: 'Paint' }] },
      ],
      dcl: 'Right after defer scripts execute (66%)',
      execOrder: 'Guaranteed document order',
      note: 'Downloads in parallel, never pauses HTML parsing, executes in strict document order right after parsing ends and before DOMContentLoaded!',
    },
    module: {
      label: '<script type="module" src="app.mjs">',
      badge: 'Defer by Default + Strict Mode',
      tone: 'ok',
      bars: [
        { name: 'HTML Parse', segs: [{ start: 0, width: 50, cls: 'html', txt: 'Uninterrupted Parse' }] },
        { name: 'ESM Graph', segs: [{ start: 14, width: 32, cls: 'fetch', txt: 'Parallel Imports' }] },
        { name: 'JS Execute', segs: [{ start: 50, width: 15, cls: 'exec', txt: 'Exec' }] },
        { name: 'First Paint', segs: [{ start: 65, width: 14, cls: 'paint', txt: 'Paint' }] },
      ],
      dcl: 'After module graph evaluates (65%)',
      execOrder: 'Deferred in order (unless async added)',
      note: 'Native ES modules defer automatically, run in strict mode, enforce CORS on cross-origin imports, and can still opt into async.',
    },
  };

  const CSS_PROPERTIES = [
    { prop: 'transform', example: 'transform: translate3d(40px, 0, 0)', layout: false, paint: false, composite: true, cost: 'fast', fps: '60–120 fps', tip: 'Runs on the GPU compositor thread (when promoted to its own layer). Gold standard for animations!' },
    { prop: 'opacity', example: 'opacity: 0.6', layout: false, paint: false, composite: true, cost: 'fast', fps: '60–120 fps', tip: 'Composite-only fade on GPU layers without triggering Layout or Paint.' },
    { prop: 'filter', example: 'filter: blur(4px)', layout: false, paint: false, composite: true, cost: 'medium', fps: 'Usually GPU', tip: 'Often compositor-only on modern engines, though large blur radii can heavily tax GPU fill-rate.' },
    { prop: 'clip-path', example: 'clip-path: inset(0 20% 0 0)', layout: false, paint: true, composite: true, cost: 'medium', fps: 'Paint + Comp', tip: 'Skips Layout, may repaint (Chromium can accelerate simple shapes in some cases).' },
    { prop: 'color', example: 'color: #38bdf8', layout: false, paint: true, composite: true, cost: 'medium', fps: 'Paint + Comp', tip: 'Geometry unchanged, so Layout is skipped. Browser repaints text pixels and re-composites.' },
    { prop: 'background-color', example: 'background-color: #1e293b', layout: false, paint: true, composite: true, cost: 'medium', fps: 'Paint + Comp', tip: 'Repaints layer pixels on main/raster thread; skips expensive Layout.' },
    { prop: 'box-shadow', example: 'box-shadow: 0 12px 32px rgba(0,0,0,.5)', layout: false, paint: true, composite: true, cost: 'medium', fps: 'Heavy Paint', tip: 'Large blurred shadows are expensive to rasterize. Animate opacity on a ::before shadow pseudo-element instead!' },
    { prop: 'border-radius', example: 'border-radius: 16px', layout: false, paint: true, composite: true, cost: 'medium', fps: 'Paint + Comp', tip: 'Does not change box size/flow, only its painted mask.' },
    { prop: 'width', example: 'width: 320px', layout: true, paint: true, composite: true, cost: 'slow', fps: 'Reflow Risk', tip: 'Triggers full Layout (Reflow) of element, siblings & ancestors + Paint + Composite. Use transform: scaleX() if possible.' },
    { prop: 'height', example: 'height: 240px', layout: true, paint: true, composite: true, cost: 'slow', fps: 'Reflow Risk', tip: 'Full Layout + Paint + Composite cascade down the document.' },
    { prop: 'top / left', example: 'left: 40px', layout: true, paint: true, composite: true, cost: 'slow', fps: 'Reflow Risk', tip: 'Animating top/left forces CPU Layout every frame. Replace with transform: translate(x, y)!' },
    { prop: 'margin / padding', example: 'margin-top: 24px', layout: true, paint: true, composite: true, cost: 'slow', fps: 'Reflow Risk', tip: 'Shifts neighboring elements (Layout + Paint + Composite) and can cause CLS!' },
    { prop: 'font-size', example: 'font-size: 20px', layout: true, paint: true, composite: true, cost: 'slow', fps: 'Reflow Risk', tip: 'Re-wraps line boxes and changes container height — full Layout + Paint + Composite.' },
    { prop: 'display', example: 'display: none', layout: true, paint: true, composite: true, cost: 'slow', fps: 'Render Tree', tip: 'Removes/adds nodes in the Render Tree itself, forcing full Layout + Paint + Composite.' },
  ];

  function analyzeCssProperty(propName) {
    return CSS_PROPERTIES.find((p) => p.prop === propName) || CSS_PROPERTIES[0];
  }

  /* ==========================================================================
     3. CSS FLEXBOX & GRID PLAYGROUND
     ========================================================================== */
  const GRID_PRESETS = {
    cards: {
      name: 'Auto-Fit Cards',
      columns: 'repeat(auto-fit, minmax(120px, 1fr))',
      rows: 'auto',
      gap: 10,
      placeItems: 'stretch',
      items: [
        { label: 'Card 1', col: 'auto', row: 'auto' },
        { label: 'Card 2', col: 'auto', row: 'auto' },
        { label: 'Card 3', col: 'auto', row: 'auto' },
        { label: 'Card 4', col: 'auto', row: 'auto' },
        { label: 'Card 5', col: 'auto', row: 'auto' },
        { label: 'Card 6', col: 'auto', row: 'auto' },
      ],
    },
    'holy-grail': {
      name: 'Holy Grail',
      columns: '110px 1fr 100px',
      rows: '42px 1fr 38px',
      gap: 8,
      placeItems: 'stretch',
      items: [
        { label: 'Header', col: '1 / -1', row: '1' },
        { label: 'Nav', col: '1', row: '2' },
        { label: 'Main Content', col: '2', row: '2' },
        { label: 'Aside', col: '3', row: '2' },
        { label: 'Footer', col: '1 / -1', row: '3' },
      ],
    },
    dashboard: {
      name: 'Bento Dashboard',
      columns: 'repeat(4, 1fr)',
      rows: '64px 64px 56px',
      gap: 8,
      placeItems: 'stretch',
      items: [
        { label: 'Hero KPI (2×2)', col: '1 / 3', row: '1 / 3' },
        { label: 'Alerts', col: '3 / 5', row: '1' },
        { label: 'Latency', col: '3', row: '2' },
        { label: 'CPU', col: '4', row: '2' },
        { label: 'Activity Feed', col: '1 / 4', row: '3' },
        { label: 'Logs', col: '4', row: '3' },
      ],
    },
    split: {
      name: '12-Col Split',
      columns: 'repeat(12, 1fr)',
      rows: '60px 60px',
      gap: 8,
      placeItems: 'stretch',
      items: [
        { label: 'span 8', col: 'span 8', row: 'auto' },
        { label: 'span 4', col: 'span 4', row: 'auto' },
        { label: 'span 3', col: 'span 3', row: 'auto' },
        { label: 'span 6', col: 'span 6', row: 'auto' },
        { label: 'span 3', col: 'span 3', row: 'auto' },
      ],
    },
  };

  function generateFlexCSS(cfg) {
    return [
      '.container {',
      '  display: flex;',
      `  flex-direction: ${cfg.direction};`,
      `  justify-content: ${cfg.justify};`,
      `  align-items: ${cfg.align};`,
      `  flex-wrap: ${cfg.wrap};`,
      `  gap: ${cfg.gap}px;`,
      '}',
      '',
      '.item-featured {',
      `  flex-grow: ${cfg.growItem2};`,
      `  align-self: ${cfg.alignSelfItem2};`,
      '}',
    ].join('\n');
  }

  function generateGridCSS(cfg) {
    const lines = [
      '.grid {',
      '  display: grid;',
      `  grid-template-columns: ${cfg.columns};`,
      `  grid-template-rows: ${cfg.rows};`,
      `  gap: ${cfg.gap}px;`,
      `  place-items: ${cfg.placeItems};`,
      '}',
    ];
    if (cfg.preset === 'holy-grail') {
      lines.push('', '.header, .footer { grid-column: 1 / -1; }');
    } else if (cfg.preset === 'dashboard') {
      lines.push('', '.hero-kpi { grid-column: 1 / 3; grid-row: 1 / 3; }', '.alerts { grid-column: 3 / 5; }', '.feed { grid-column: 1 / 4; }');
    }
    return lines.join('\n');
  }

  /* ==========================================================================
     4. DOM EVENTS (CAPTURE -> TARGET -> BUBBLE) & CSS SPECIFICITY CALCULATOR
     ========================================================================== */
  function simulateEventPropagation(targetName, opts) {
    const o = opts || {};
    const chain = ['grandparent', 'parent', 'child'];
    const idx = Math.max(0, chain.indexOf(targetName));
    const path = chain.slice(0, idx + 1);
    const stopAt = o.stopAt || 'none';
    const captureEnabled = o.capture !== false;
    const log = [];
    let stopped = false;

    // 1. Capture Phase (top-down, excluding target)
    for (let i = 0; i < path.length - 1; i++) {
      const node = path[i];
      if (!captureEnabled) continue;
      if (stopped) break;
      log.push({ phase: 'capture', node, label: `${node} (capture)` });
      if (stopAt === `${node}:capture`) {
        log.push({ phase: 'stop', node, label: `stopPropagation() called at ${node} (capture)` });
        stopped = true;
      }
    }

    // 2. Target Phase
    if (!stopped) {
      const target = path[path.length - 1];
      log.push({ phase: 'target', node: target, label: `${target} (target)` });
      if (stopAt === target || stopAt === `${target}:target`) {
        log.push({ phase: 'stop', node: target, label: `stopPropagation() called at ${target} (target)` });
        stopped = true;
      }
    }

    // 3. Bubble Phase (bottom-up, excluding target)
    if (!stopped) {
      for (let i = path.length - 2; i >= 0; i--) {
        const node = path[i];
        log.push({ phase: 'bubble', node, label: `${node} (bubble)` });
        if (stopAt === `${node}:bubble`) {
          log.push({ phase: 'stop', node, label: `stopPropagation() called at ${node} (bubble)` });
          stopped = true;
          break;
        }
      }
    }

    return log;
  }

  function splitSelectorList(str) {
    const parts = [];
    let depth = 0;
    let buf = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) {
        if (buf.trim()) parts.push(buf.trim());
        buf = '';
      } else {
        buf += ch;
      }
    }
    if (buf.trim()) parts.push(buf.trim());
    return parts;
  }

  function readBalancedParens(str, openIdx) {
    let depth = 0;
    for (let i = openIdx; i < str.length; i++) {
      if (str[i] === '(') depth++;
      else if (str[i] === ')') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return str.length - 1;
  }

  function maxSpecificity(listStr) {
    const items = splitSelectorList(listStr);
    let best = { a: 0, b: 0, c: 0 };
    for (const item of items) {
      const sp = calcSingleSelectorSpecificity(item);
      if (compareTuple(sp, best) > 0) best = sp;
    }
    return best;
  }

  function compareTuple(x, y) {
    if (x.a !== y.a) return x.a - y.a;
    if (x.b !== y.b) return x.b - y.b;
    return x.c - y.c;
  }

  const LEGACY_PSEUDO_ELEMENTS = new Set(['before', 'after', 'first-line', 'first-letter']);

  function calcSingleSelectorSpecificity(raw) {
    // Strip CSS comments and quoted strings inside attributes
    let s = raw.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const tokens = [];
    let a = 0;
    let b = 0;
    let c = 0;
    let i = 0;

    while (i < s.length) {
      const ch = s[i];

      // Whitespace or combinators or universal selector or nesting '&'
      if (/[\s>+~*|&]/.test(ch)) {
        i++;
        continue;
      }

      // Attribute selector [...] -> (0, 1, 0)
      if (ch === '[') {
        let j = i + 1;
        while (j < s.length && s[j] !== ']') {
          if (s[j] === '"' || s[j] === "'") {
            const q = s[j++];
            while (j < s.length && s[j] !== q) {
              if (s[j] === '\\') j++;
              j++;
            }
          }
          j++;
        }
        const tok = s.slice(i, j + 1);
        b += 1;
        tokens.push({ token: tok, type: 'attr', weight: '(0,1,0)' });
        i = j + 1;
        continue;
      }

      // ID selector #name -> (1, 0, 0)
      if (ch === '#') {
        const m = s.slice(i + 1).match(/^-?[_a-zA-Z0-9-\\]+/);
        const name = m ? m[0] : '';
        a += 1;
        tokens.push({ token: '#' + name, type: 'id', weight: '(1,0,0)' });
        i += 1 + name.length;
        continue;
      }

      // Class selector .name -> (0, 1, 0)
      if (ch === '.') {
        const m = s.slice(i + 1).match(/^-?[_a-zA-Z0-9-\\]+/);
        const name = m ? m[0] : '';
        b += 1;
        tokens.push({ token: '.' + name, type: 'class', weight: '(0,1,0)' });
        i += 1 + name.length;
        continue;
      }

      // Pseudo-element ::name -> (0, 0, 1)
      if (ch === ':' && s[i + 1] === ':') {
        const m = s.slice(i + 2).match(/^[a-zA-Z-]+/);
        const name = m ? m[0] : '';
        let end = i + 2 + name.length;
        if (s[end] === '(') end = readBalancedParens(s, end) + 1;
        c += 1;
        tokens.push({ token: s.slice(i, end), type: 'pseudo-el', weight: '(0,0,1)' });
        i = end;
        continue;
      }

      // Pseudo-class :name or :fn(...)
      if (ch === ':') {
        const m = s.slice(i + 1).match(/^[a-zA-Z-]+/);
        const name = m ? m[0].toLowerCase() : '';
        const afterName = i + 1 + name.length;

        if (s[afterName] === '(') {
          const closeIdx = readBalancedParens(s, afterName);
          const inner = s.slice(afterName + 1, closeIdx);
          const full = s.slice(i, closeIdx + 1);

          if (name === 'where') {
            tokens.push({ token: full, type: 'where', weight: '(0,0,0)' });
          } else if (name === 'is' || name === 'not' || name === 'has') {
            const innerSp = maxSpecificity(inner);
            a += innerSp.a; b += innerSp.b; c += innerSp.c;
            tokens.push({ token: full, type: name, weight: `(${innerSp.a},${innerSp.b},${innerSp.c})` });
          } else if (name === 'nth-child' || name === 'nth-last-child') {
            b += 1;
            const ofMatch = inner.match(/\bof\s+([\s\S]+)$/i);
            if (ofMatch) {
              const innerSp = maxSpecificity(ofMatch[1]);
              a += innerSp.a; b += innerSp.b; c += innerSp.c;
              tokens.push({ token: full, type: 'pseudo-cls', weight: `(${innerSp.a},${1 + innerSp.b},${innerSp.c})` });
            } else {
              tokens.push({ token: full, type: 'pseudo-cls', weight: '(0,1,0)' });
            }
          } else {
            b += 1;
            tokens.push({ token: full, type: 'pseudo-cls', weight: '(0,1,0)' });
          }
          i = closeIdx + 1;
          continue;
        }

        if (LEGACY_PSEUDO_ELEMENTS.has(name)) {
          c += 1;
          tokens.push({ token: ':' + name, type: 'pseudo-el', weight: '(0,0,1)' });
        } else {
          b += 1;
          tokens.push({ token: ':' + name, type: 'pseudo-cls', weight: '(0,1,0)' });
        }
        i = afterName;
        continue;
      }

      // Type selector (element name) -> (0, 0, 1)
      const m = s.slice(i).match(/^[a-zA-Z_][a-zA-Z0-9_-]*/);
      if (m) {
        c += 1;
        tokens.push({ token: m[0], type: 'element', weight: '(0,0,1)' });
        i += m[0].length;
        continue;
      }

      i++;
    }

    return { a, b, c, tokens, selector: raw.trim(), formatted: `(${a}, ${b}, ${c})` };
  }

  function calculateSpecificity(selectorList) {
    const clean = String(selectorList || '').trim();
    if (!clean) return { a: 0, b: 0, c: 0, tokens: [], selector: '', formatted: '(0, 0, 0)' };
    const list = splitSelectorList(clean);
    if (list.length === 1) return calcSingleSelectorSpecificity(list[0]);
    let best = calcSingleSelectorSpecificity(list[0]);
    for (let i = 1; i < list.length; i++) {
      const sp = calcSingleSelectorSpecificity(list[i]);
      if (compareTuple(sp, best) > 0) best = sp;
    }
    return best;
  }

  function compareSpecificity(selA, selB) {
    const A = calculateSpecificity(selA);
    const B = calculateSpecificity(selB);
    const cmp = compareTuple(A, B);
    return {
      A,
      B,
      cmp,
      winner: cmp > 0 ? 'A' : cmp < 0 ? 'B' : 'tie',
      reason: cmp > 0
        ? `Selector A ${A.formatted} beats Selector B ${B.formatted}.`
        : cmp < 0
          ? `Selector B ${B.formatted} beats Selector A ${A.formatted}.`
          : `Tie at ${A.formatted} — the rule declared LATER in source order wins!`,
    };
  }

  /* ==========================================================================
     5. HTTP, CORS PREFLIGHT, CACHE-CONTROL/ETAG & COOKIE ATTRIBUTES
     ========================================================================== */
  const SAFELISTED_METHODS = new Set(['GET', 'HEAD', 'POST']);
  const SAFELISTED_CONTENT_TYPES = new Set([
    'application/x-www-form-urlencoded',
    'multipart/form-data',
    'text/plain',
  ]);
  const SAFELISTED_HEADERS = new Set([
    'accept',
    'accept-language',
    'content-language',
    'content-type',
    'range',
  ]);

  function evaluateCORS(opts) {
    const origin = (opts.origin || 'https://app.example.com').trim();
    const target = (opts.target || 'https://api.example.com').trim();
    const method = (opts.method || 'GET').toUpperCase();
    const customHeaders = (opts.headers || []).map((h) => h.trim()).filter(Boolean);
    const contentType = (opts.contentType || 'text/plain').toLowerCase();
    const credentials = Boolean(opts.credentials);

    const acao = (opts.acao || '').trim();
    const acam = (opts.acam || '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    const acah = (opts.acah || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const acac = Boolean(opts.acac);

    function extractOrigin(u) {
      try {
        if (typeof URL === 'function') return new URL(u).origin;
      } catch (_) {}
      const m = String(u || '').match(/^(https?:\/\/[^/?#]+)/i);
      return m ? m[1].toLowerCase() : String(u || '').toLowerCase();
    }
    const isSameOrigin = extractOrigin(origin) === extractOrigin(target);

    if (isSameOrigin) {
      return {
        isSameOrigin: true,
        isSimple: true,
        preflightRequired: false,
        preflightReasons: [],
        allowed: true,
        verdict: 'SAME-ORIGIN ALLOWED (No CORS needed)',
        browserError: '',
        preflightRequest: null,
        preflightResponse: null,
        mainRequest: `${method} ${target} HTTP/1.1\nOrigin: ${origin}` + (customHeaders.length ? '\n' + customHeaders.map((h) => `${h}: ...`).join('\n') : ''),
        mainResponse: 'HTTP/1.1 200 OK\nContent-Type: application/json',
      };
    }

    const reasons = [];
    if (!SAFELISTED_METHODS.has(method)) {
      reasons.push(`Method ${method} is not CORS-safelisted (only GET, HEAD, POST).`);
    }
    if ((method === 'POST' || method === 'PUT' || method === 'PATCH') && !SAFELISTED_CONTENT_TYPES.has(contentType)) {
      reasons.push(`Content-Type "${contentType}" triggers preflight (not form/multipart/text/plain).`);
    }
    const nonSimpleHeaders = [];
    for (const h of customHeaders) {
      const low = h.toLowerCase();
      if (!SAFELISTED_HEADERS.has(low)) {
        nonSimpleHeaders.push(h);
        reasons.push(`Custom header "${h}" is not CORS-safelisted.`);
      }
    }

    const preflightRequired = reasons.length > 0;
    const reqHeadersList = nonSimpleHeaders.slice();
    if (!SAFELISTED_CONTENT_TYPES.has(contentType) && !reqHeadersList.some((h) => h.toLowerCase() === 'content-type')) {
      reqHeadersList.push('Content-Type');
    }

    const originMatches = acao === origin || (acao === '*' && !credentials);
    let allowed = true;
    const errors = [];

    if (!acao) {
      allowed = false;
      errors.push(`No 'Access-Control-Allow-Origin' header is present on the requested resource.`);
    } else if (acao === '*' && credentials) {
      allowed = false;
      errors.push(`Wildcard '*' in 'Access-Control-Allow-Origin' is FORBIDDEN when credentials mode is 'include'.`);
    } else if (!originMatches) {
      allowed = false;
      errors.push(`'Access-Control-Allow-Origin' (${acao}) does not match Origin (${origin}).`);
    }

    if (credentials && !acac) {
      allowed = false;
      errors.push(`'Access-Control-Allow-Credentials' header is not 'true' (required for credentials: 'include').`);
    }

    if (preflightRequired && allowed) {
      if (!acam.includes(method) && !acam.includes('*')) {
        allowed = false;
        errors.push(`Method ${method} is not allowed by Access-Control-Allow-Methods (${opts.acam || 'empty'}).`);
      }
      if (credentials && acam.includes('*') && !acam.includes(method)) {
        allowed = false;
        errors.push(`Wildcard '*' in Allow-Methods is invalid when credentials are included.`);
      }
      for (const h of reqHeadersList) {
        const hl = h.toLowerCase();
        if (!acah.includes(hl) && !(acah.includes('*') && !credentials)) {
          allowed = false;
          errors.push(`Request header field ${h} is not allowed by Access-Control-Allow-Headers.`);
        }
      }
    }

    const preflightRequest = preflightRequired
      ? [
          `OPTIONS ${target} HTTP/1.1`,
          `Origin: ${origin}`,
          `Access-Control-Request-Method: ${method}`,
          reqHeadersList.length ? `Access-Control-Request-Headers: ${reqHeadersList.join(', ').toLowerCase()}` : null,
        ].filter(Boolean).join('\n')
      : null;

    const acHeaders = [
      acao ? `Access-Control-Allow-Origin: ${acao}` : null,
      preflightRequired && opts.acam ? `Access-Control-Allow-Methods: ${opts.acam}` : null,
      preflightRequired && opts.acah ? `Access-Control-Allow-Headers: ${opts.acah}` : null,
      acac ? 'Access-Control-Allow-Credentials: true' : null,
    ].filter(Boolean);

    const preflightResponse = preflightRequired
      ? ['HTTP/1.1 204 No Content', ...acHeaders, 'Access-Control-Max-Age: 600'].join('\n')
      : null;

    const mainRequest = [
      `${method} ${target} HTTP/1.1`,
      `Origin: ${origin}`,
      `Content-Type: ${contentType}`,
      credentials ? 'Cookie: session=abc123' : null,
      ...nonSimpleHeaders.map((h) => `${h}: <value>`),
    ].filter(Boolean).join('\n');

    const mainResponse = ['HTTP/1.1 200 OK', ...acHeaders, 'Content-Type: application/json'].join('\n');

    return {
      isSameOrigin: false,
      isSimple: !preflightRequired,
      preflightRequired,
      preflightReasons: reasons,
      allowed,
      verdict: allowed
        ? preflightRequired ? 'ALLOWED (Preflight OPTIONS Passed)' : 'ALLOWED (Simple Request)'
        : 'BLOCKED BY BROWSER CORS POLICY',
      browserError: errors.join(' '),
      preflightRequest,
      preflightResponse,
      mainRequest,
      mainResponse,
    };
  }

  function simulateCacheTimeline(cfg) {
    const maxAge = Number(cfg.maxAge) || 0;
    const sMaxAge = cfg.sMaxAge !== '' && cfg.sMaxAge !== undefined && cfg.sMaxAge !== null ? Number(cfg.sMaxAge) : null;
    const noStore = Boolean(cfg.noStore);
    const noCache = Boolean(cfg.noCache);
    const mustRevalidate = Boolean(cfg.mustRevalidate);
    const immutable = Boolean(cfg.immutable);
    const useEtag = Boolean(cfg.useEtag);
    const originChangedAt = Number(cfg.originChangedAt || 0); // 0 = never changes
    const times = cfg.times || [0, 30, 120];
    const etagV1 = '"v1-a8f3"';
    const etagV2 = '"v2-c91d"';

    const headerParts = [];
    if (noStore) headerParts.push('no-store');
    else {
      if (noCache) headerParts.push('no-cache');
      if (cfg.visibility === 'private') headerParts.push('private');
      else if (cfg.visibility === 'public') headerParts.push('public');
      headerParts.push(`max-age=${maxAge}`);
      if (sMaxAge !== null && !Number.isNaN(sMaxAge)) headerParts.push(`s-maxage=${sMaxAge}`);
      if (mustRevalidate) headerParts.push('must-revalidate');
      if (immutable) headerParts.push('immutable');
    }

    const header = `Cache-Control: ${headerParts.join(', ')}`;
    const events = [];
    let cachedAt = null;
    let cachedEtag = null;

    for (const t of times) {
      const currentEtag = originChangedAt > 0 && t >= originChangedAt ? etagV2 : etagV1;

      if (cachedAt === null || noStore) {
        events.push({
          t,
          status: '200 OK',
          source: 'NETWORK',
          badge: 'err',
          reqHeader: cachedEtag && !noStore && useEtag ? `If-None-Match: ${cachedEtag}` : '(cold cache / no-store)',
          note: noStore
            ? 'no-store forbids storing any copy — browser always fetches full response from origin.'
            : 'Cache empty — fetched full payload from origin and stored with freshness lifetime.',
        });
        if (!noStore) {
          cachedAt = t;
          cachedEtag = useEtag ? currentEtag : null;
        }
        continue;
      }

      const age = t - cachedAt;
      const fresh = !noCache && (immutable || age <= maxAge);

      if (fresh) {
        events.push({
          t,
          status: '200 OK',
          source: 'CACHE HIT',
          badge: 'ok',
          reqHeader: '(no network request sent!)',
          note: immutable && age > maxAge
            ? `Browser considers resource immutable — serves straight from cache (age ${age}s).`
            : `Fresh! age (${age}s) <= max-age (${maxAge}s). Served locally in ~0ms (memory/disk cache).`,
        });
      } else if (useEtag) {
        if (currentEtag === cachedEtag) {
          events.push({
            t,
            status: '304 Not Modified',
            source: 'REVALIDATED',
            badge: 'warn',
            reqHeader: `If-None-Match: ${cachedEtag}`,
            note: `${noCache ? 'no-cache' : `Stale (age ${age}s > ${maxAge}s)`} — sent conditional GET; ETag matched (${currentEtag}), origin returned empty 304 (saves bandwidth!).`,
          });
          cachedAt = t;
        } else {
          events.push({
            t,
            status: '200 OK',
            source: 'NETWORK (Updated)',
            badge: 'err',
            reqHeader: `If-None-Match: ${cachedEtag}`,
            note: `ETag changed on origin (${cachedEtag} → ${currentEtag}). Downloaded new body and updated cache!`,
          });
          cachedAt = t;
          cachedEtag = currentEtag;
        }
      } else {
        events.push({
          t,
          status: '200 OK',
          source: 'NETWORK',
          badge: 'err',
          reqHeader: '(no ETag validator)',
          note: `${mustRevalidate ? 'must-revalidate + stale' : `Stale (age ${age}s > ${maxAge}s)`} with no ETag — must re-download full 200 OK from origin.`,
        });
        cachedAt = t;
      }
    }

    return { header, events };
  }

  function analyzeCookie(cfg) {
    const name = (cfg.name || 'session_id').trim();
    const httpOnly = Boolean(cfg.httpOnly);
    const secure = Boolean(cfg.secure);
    const sameSite = cfg.sameSite || 'Lax';
    const path = (cfg.path || '/').trim();
    const domain = (cfg.domain || '').trim();
    const maxAge = cfg.maxAge === '' || cfg.maxAge === undefined ? '' : String(cfg.maxAge).trim();

    const parts = [`${name}=abc123xyz`];
    if (path) parts.push(`Path=${path}`);
    if (domain) parts.push(`Domain=${domain}`);
    if (maxAge !== '') parts.push(`Max-Age=${maxAge}`);
    if (secure) parts.push('Secure');
    if (httpOnly) parts.push('HttpOnly');
    if (sameSite) parts.push(`SameSite=${sameSite}`);

    const warnings = [];
    let rejectedByBrowser = false;
    if (sameSite === 'None' && !secure) {
      rejectedByBrowser = true;
      warnings.push('SameSite=None REQUIRES Secure! Modern browsers silently reject this cookie.');
    }
    if (!httpOnly) warnings.push('Without HttpOnly, any XSS payload can steal this cookie via document.cookie.');
    if (!secure) warnings.push('Without Secure, cookie may leak over plaintext HTTP (MITM / downgrade attack).');
    if (sameSite === 'None') warnings.push('SameSite=None sends cookie on cross-site requests — protect state-changing routes with CSRF tokens!');

    const sendMatrix = [
      { ctx: 'Same-site request (any)', sent: !rejectedByBrowser, note: rejectedByBrowser ? 'Cookie rejected' : 'Sent' },
      { ctx: 'Cross-site top-level GET link', sent: !rejectedByBrowser && (sameSite === 'Lax' || sameSite === 'None'), note: sameSite === 'Strict' ? 'Blocked by Strict' : rejectedByBrowser ? 'Rejected' : 'Sent (safe nav)' },
      { ctx: 'Cross-site POST <form> (CSRF)', sent: !rejectedByBrowser && sameSite === 'None', note: sameSite === 'None' ? 'SENT — CSRF risk!' : 'Blocked by SameSite' },
      { ctx: 'Cross-site fetch() / <img>', sent: !rejectedByBrowser && sameSite === 'None', note: sameSite === 'None' ? 'Sent (CORS/3rd-party)' : 'Blocked by SameSite' },
    ];

    return {
      header: `Set-Cookie: ${parts.join('; ')}`,
      xssRisk: httpOnly ? 'Protected from JS read' : 'HIGH (readable via document.cookie)',
      csrfRisk: sameSite === 'Strict' ? 'LOW (strict isolation)' : sameSite === 'Lax' ? 'LOW–MED (GET nav only)' : 'HIGH (sent cross-site)',
      httpsOnly: secure ? 'Yes (encrypted only)' : 'No (plaintext HTTP risk)',
      rejectedByBrowser,
      warnings,
      sendMatrix,
    };
  }

  /* ==========================================================================
     6. BROWSER STORAGE & LIFECYCLE COMPARATOR
     ========================================================================== */
  const STORAGE_SPECS = [
    {
      name: 'localStorage',
      capacity: '~5–10 MB / origin',
      persistence: 'Forever (until cleared)',
      scope: 'Same origin (shared tabs)',
      sync: 'Synchronous (blocks main thread)',
      httpSent: 'No',
      workers: 'No',
      xssRisk: 'High (JS-readable)',
      bestFor: 'Theme prefs, non-sensitive UI settings, small offline drafts',
    },
    {
      name: 'sessionStorage',
      capacity: '~5 MB / origin',
      persistence: 'Tab / window lifetime',
      scope: 'Per tab + origin',
      sync: 'Synchronous (blocks main thread)',
      httpSent: 'No',
      workers: 'No',
      xssRisk: 'High (JS-readable)',
      bestFor: 'Multi-step wizard state, per-tab filters, ephemeral drafts',
    },
    {
      name: 'Cookies',
      capacity: '~4 KB / cookie',
      persistence: 'Session or Max-Age/Expires',
      scope: 'Domain + Path (optional cross-site)',
      sync: 'Sync API (if not HttpOnly)',
      httpSent: 'YES (every matching request)',
      workers: 'Cookie Store API',
      xssRisk: 'Safe if HttpOnly',
      bestFor: 'Auth session IDs (HttpOnly + Secure + SameSite), CSRF tokens',
    },
    {
      name: 'IndexedDB',
      capacity: 'Hundreds of MB – GBs (quota)',
      persistence: 'Persistent (until evicted/cleared)',
      scope: 'Same origin (shared tabs & workers)',
      sync: 'Asynchronous (transactional)',
      httpSent: 'No',
      workers: 'Yes (Service & Web Workers)',
      xssRisk: 'High (JS-readable)',
      bestFor: 'Offline-first apps, structured records, blobs, client caches',
    },
    {
      name: 'Cache API',
      capacity: 'Quota-based (GBs)',
      persistence: 'Persistent (SW controlled)',
      scope: 'Same origin',
      sync: 'Asynchronous (Promise)',
      httpSent: 'No',
      workers: 'Yes (Service Workers)',
      xssRisk: 'High (JS-readable)',
      bestFor: 'PWAs: Request/Response pairs for assets & API offline caching',
    },
    {
      name: 'Memory (JS Heap)',
      capacity: 'Tab RAM limit',
      persistence: 'Lost on reload / close',
      scope: 'Current JS realm',
      sync: 'Instant (in-memory)',
      httpSent: 'No',
      workers: 'Separate heap',
      xssRisk: 'Lowest persistence risk',
      bestFor: 'Short-lived access tokens, hot computed caches, app state',
    },
  ];

  /* ==========================================================================
     7. CORE WEB VITALS & PERFORMANCE BUDGET LAB
     Exact Google thresholds (web.dev):
     - LCP: <= 2.5s Good | <= 4.0s Needs Improvement | > 4.0s Poor
     - INP: <= 200ms Good | <= 500ms Needs Improvement | > 500ms Poor
     - CLS: <= 0.1 Good | <= 0.25 Needs Improvement | > 0.25 Poor
     ========================================================================== */
  const VITALS_THRESHOLDS = {
    LCP: { label: 'Largest Contentful Paint', unit: 's', good: 2.5, needs: 4.0, max: 6.5 },
    INP: { label: 'Interaction to Next Paint', unit: 'ms', good: 200, needs: 500, max: 800 },
    CLS: { label: 'Cumulative Layout Shift', unit: '', good: 0.1, needs: 0.25, max: 0.5 },
  };

  function rateVital(metric, value) {
    const t = VITALS_THRESHOLDS[metric];
    if (!t) throw new Error(`Unknown metric: ${metric}`);
    const v = Number(value);
    if (v <= t.good) return { metric, value: v, rating: 'Good', cls: 'ok' };
    if (v <= t.needs) return { metric, value: v, rating: 'Needs Improvement', cls: 'warn' };
    return { metric, value: v, rating: 'Poor', cls: 'err' };
  }

  function calcCLS(impactFraction, distanceFraction) {
    const imp = Math.max(0, Math.min(1, Number(impactFraction) || 0));
    const dist = Math.max(0, Math.min(1, Number(distanceFraction) || 0));
    const score = Number((imp * dist).toFixed(4));
    return {
      impactFraction: imp,
      distanceFraction: dist,
      score,
      ...rateVital('CLS', score),
    };
  }

  const VITALS_FIXES = {
    LCP: [
      'Preload the hero image (<link rel="preload" as="image" fetchpriority="high">) and avoid loading="lazy" on above-the-fold images.',
      'Serve modern formats (AVIF/WebP) with responsive srcset and inline critical CSS.',
      'Cut TTFB via CDN edge caching, compression (Brotli), and HTTP/2 or HTTP/3.',
      'Eliminate render-blocking JS/CSS in <head> (use defer and split non-critical CSS).',
    ],
    INP: [
      'Break up long JS tasks (>50ms) by yielding with scheduler.yield() or setTimeout(0).',
      'Reduce DOM size (<1,500 nodes) and avoid layout thrashing (batch reads before writes).',
      'Defer heavy third-party analytics/tag scripts and debounce rapid input handlers.',
      'Use CSS content-visibility: auto for off-screen sections.',
    ],
    CLS: [
      'Always set explicit width & height attributes (or CSS aspect-ratio) on <img>, <video>, and iframes.',
      'Reserve min-height space for ads, embeds, cookie banners, and dynamically injected content.',
      'Preload web fonts and use font-display: swap (or optional) with size-adjust fallback metrics.',
      'Animate ONLY transform and opacity — never top/left/width/height!',
    ],
  };

  /* ==========================================================================
     8. ACCESSIBILITY (a11y) & WCAG 2.1/2.2 CONTRAST RATIO CALCULATOR
     Formula: L = 0.2126*R + 0.7152*G + 0.0722*B (sRGB linearized @ 0.04045)
              Ratio = (L1 + 0.05) / (L2 + 0.05)
     ========================================================================== */
  function hexToRgb(hex) {
    let h = String(hex || '').trim().replace(/^#/, '');
    if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return { r: 0, g: 0, b: 0 };
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }

  function linearizeChannel(val) {
    const s = val / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function relativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
  }

  function contrastRatio(fgHex, bgHex) {
    const l1 = relativeLuminance(fgHex);
    const l2 = relativeLuminance(bgHex);
    const light = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return (light + 0.05) / (dark + 0.05);
  }

  function evaluateContrast(fgHex, bgHex) {
    const fgLum = relativeLuminance(fgHex);
    const bgLum = relativeLuminance(bgHex);
    const ratio = contrastRatio(fgHex, bgHex);
    return {
      fg: fgHex,
      bg: bgHex,
      fgLum: Number(fgLum.toFixed(4)),
      bgLum: Number(bgLum.toFixed(4)),
      ratio: Number(ratio.toFixed(2)),
      aaNormal: ratio >= 4.5,
      aaLarge: ratio >= 3.0,
      aaaNormal: ratio >= 7.0,
      aaaLarge: ratio >= 4.5,
      uiComponent: ratio >= 3.0,
    };
  }

  const SEMANTIC_EXAMPLES = [
    {
      bad: `<div class="nav">\n  <div class="btn" onclick="go()">Submit</div>\n</div>\n<div class="title">News</div>\n<img src="chart.png">`,
      good: `<nav aria-label="Main">\n  <button type="submit">Submit</button>\n</nav>\n<main>\n  <h1>News</h1>\n  <img src="chart.png" alt="Q4 latency down 32%">\n</main>`,
      why: 'Real <button>, <nav>, <main>, <h1>, and alt text give keyboard focus, Enter/Space activation, screen-reader landmarks, and SEO for FREE!',
    },
  ];

  const ARIA_CHEATSHEET = [
    { role: 'First Rule of ARIA', keys: 'N/A', desc: 'If a native HTML element (<button>, <a>, <dialog>) exists, use it instead of ARIA!' },
    { role: 'button', keys: 'Enter, Space', desc: 'Triggers an action. Native <button> handles focus, Enter, Space & disabled automatically.' },
    { role: 'link (<a>)', keys: 'Enter', desc: 'Navigates to a URL. Never use <a> without href as a button.' },
    { role: 'dialog', keys: 'Esc, Tab trap', desc: 'Native <dialog>.showModal() traps focus, dims backdrop, and closes on Esc.' },
    { role: 'tablist / tab', keys: 'ArrowLeft/Right', desc: 'Use aria-selected="true/false" and aria-controls linking to role="tabpanel".' },
    { role: 'aria-live="polite"', keys: 'N/A', desc: 'Announces toast/status updates to screen readers without stealing focus.' },
  ];

  global.WebEngines = {
    EVENT_LOOP_PRESETS,
    createEventLoopSimulator,
    CRP_STAGES,
    SCRIPT_MODES,
    CSS_PROPERTIES,
    analyzeCssProperty,
    GRID_PRESETS,
    generateFlexCSS,
    generateGridCSS,
    simulateEventPropagation,
    calculateSpecificity,
    compareSpecificity,
    evaluateCORS,
    simulateCacheTimeline,
    analyzeCookie,
    STORAGE_SPECS,
    VITALS_THRESHOLDS,
    rateVital,
    calcCLS,
    VITALS_FIXES,
    hexToRgb,
    relativeLuminance,
    contrastRatio,
    evaluateContrast,
    SEMANTIC_EXAMPLES,
    ARIA_CHEATSHEET,
  };
})(window);
