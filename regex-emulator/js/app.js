/* ============================================================================
   Regex, Text & Unicode Studio — Interactive UI Controller
   100% offline, zero external dependencies.
   ============================================================================ */
(function () {
  "use strict";

  const E = window.RegexEngines;
  const REF = window.REGEX_REFERENCE || [];
  const TUT = window.REGEX_TUTORIAL || [];
  const TUT_STORE_KEY = "regexStudio.tutDone.v1";

  const $ = (id) => document.getElementById(id);
  const esc = (s) => E.escapeHTML(String(s === null || s === undefined ? "" : s));

  function toast(msg, kind) {
    const wrap = $("toastWrap");
    const el = document.createElement("div");
    el.className = "toast " + (kind || "ok");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 2400);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast((label || "Copied") + " to clipboard", "ok"),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); toast((label || "Copied") + " to clipboard", "ok"); }
    catch (_) { toast("Copy failed", "err"); }
    ta.remove();
  }

  // --------------------------------------------------------------------------
  // NAVIGATION & SHORTCUTS
  // --------------------------------------------------------------------------
  const VIEW_ORDER = ["tester", "nfa", "redos", "unicode", "diff", "glob", "jsonpath", "normalize"];
  let currentView = "tester";

  function switchView(name) {
    if (!VIEW_ORDER.includes(name)) return;
    currentView = name;
    document.querySelectorAll(".nav-item").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === name);
    });
    document.querySelectorAll(".view").forEach((v) => {
      v.classList.toggle("active", v.id === "view-" + name);
    });
    const stage = $("stage");
    if (stage) stage.scrollTop = 0;
  }

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  $("btnToggleNav").addEventListener("click", () => {
    $("sidebar").classList.toggle("is-collapsed");
  });

  // --------------------------------------------------------------------------
  // LAB 1: REGEX TESTER, CAPTURE GROUPS & HIGHLIGHTER
  // --------------------------------------------------------------------------
  const RX_PRESETS = [
    {
      label: "Log Line",
      pattern: "^(?<ts>\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z) \\[(?<level>INFO|WARN|ERROR)\\] (?<svc>[\\w-]+): (?<msg>.+)$",
      flags: "gm",
      replace: "[$<level>] $<svc> @ $<ts> → $<msg>",
      text: "2026-12-27T04:10:02Z [INFO] auth-svc: Token issued for user_42\n2026-12-27T04:10:09Z [WARN] api-gw: Latency 412ms on /v2/search\n2026-12-27T04:10:15Z [ERROR] billing: Upstream timeout after 3000ms"
    },
    {
      label: "Email",
      pattern: "(?<user>[a-zA-Z0-9._%+-]+)@(?<domain>[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})",
      flags: "gi",
      replace: "$<user> [at] $<domain>",
      text: "Contact ada.lovelace@example.org, grace@navy.mil, or bad@@domain. for details."
    },
    {
      label: "IPv4",
      pattern: "\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b",
      flags: "g",
      replace: "[$&]",
      text: "Valid: 127.0.0.1, 192.168.10.254, 10.0.0.5\nInvalid: 256.1.2.3, 999.0.0.1"
    },
    {
      label: "ISO Date",
      pattern: "(?<y>\\d{4})-(?<m>0[1-9]|1[0-2])-(?<d>0[1-9]|[12]\\d|3[01])",
      flags: "g",
      replace: "$<d>/$<m>/$<y>",
      text: "Milestones: 2026-01-15 kickoff, 2026-06-30 beta, 2026-12-27 GA release."
    },
    {
      label: "SemVer",
      pattern: "\\bv?(?<major>0|[1-9]\\d*)\\.(?<minor>0|[1-9]\\d*)\\.(?<patch>0|[1-9]\\d*)(?:-(?<pre>[0-9A-Za-z.-]+))?",
      flags: "gm",
      replace: "v$<major>.$<minor>.$<patch>",
      text: "Deps: react@18.3.1, vite@5.4.0-beta.2, node@22.11.0, bad@01.2.3"
    },
    {
      label: "URL",
      pattern: "(?<proto>https?)://(?<host>[\\w.-]+)(?::(?<port>\\d+))?(?<path>/[^\\s?#]*)?(?:\\?(?<query>[^\\s#]*))?",
      flags: "gi",
      replace: "$<host>$<path>",
      text: "Endpoints:\nhttps://api.example.com:8443/v1/users?limit=25\nhttp://localhost:3000/health"
    }
  ];

  const rxFlags = new Set(["g", "m", "u"]);

  function initRxTester() {
    const host = $("rxPresets");
    RX_PRESETS.forEach((p, idx) => {
      const b = document.createElement("button");
      b.className = "chip muted";
      b.textContent = p.label;
      b.addEventListener("click", () => {
        $("rxPattern").value = p.pattern;
        $("rxText").value = p.text;
        $("rxReplace").value = p.replace;
        rxFlags.clear();
        for (const f of p.flags) rxFlags.add(f);
        syncFlagButtons();
        renderRxTester();
      });
      host.appendChild(b);
      if (idx === 0) {
        $("rxPattern").value = p.pattern;
        $("rxText").value = p.text;
        $("rxReplace").value = p.replace;
      }
    });

    document.querySelectorAll("#rxFlagBar .flag-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const f = btn.dataset.flag;
        if (rxFlags.has(f)) rxFlags.delete(f);
        else rxFlags.add(f);
        syncFlagButtons();
        renderRxTester();
      });
    });

    ["rxPattern", "rxText", "rxReplace"].forEach((id) => {
      $(id).addEventListener("input", renderRxTester);
    });
    $("btnRxCopyRep").addEventListener("click", () => copyText($("rxReplaced").textContent, "Replacement output"));
    syncFlagButtons();
    renderRxTester();
  }

  function syncFlagButtons() {
    document.querySelectorAll("#rxFlagBar .flag-btn").forEach((b) => {
      b.classList.toggle("active", rxFlags.has(b.dataset.flag));
    });
  }

  function renderRxTester() {
    const pattern = $("rxPattern").value;
    const text = $("rxText").value;
    const replace = $("rxReplace").value;
    const flags = [...rxFlags].join("");
    const res = E.runRegexTest(pattern, flags, text, replace);

    const errBox = $("rxError");
    if (!res.ok) {
      errBox.textContent = "Regex Error: " + res.error;
      errBox.classList.remove("hidden");
      $("rxHighlight").innerHTML = esc(text);
      $("rxGroupBody").innerHTML = "";
      $("rxMatchTag").textContent = "Error";
      $("rxMatchTag").className = "tag err";
      $("rxKpis").innerHTML = kpiHtml([
        ["Status", "Invalid", "err", res.error.slice(0, 32)],
        ["Flags", "/" + (flags || "—"), "accent", "active"],
        ["Input Length", text.length, "", "UTF-16 units"]
      ]);
      return;
    }

    errBox.classList.add("hidden");
    const mCount = res.matches.length;
    $("rxMatchTag").textContent = mCount + (mCount === 1 ? " match" : " matches") + (res.truncated ? "+" : "");
    $("rxMatchTag").className = "tag " + (mCount > 0 ? "ok" : "warn");

    let namedCount = 0;
    let groupCount = 0;
    res.matches.forEach((m) => {
      groupCount = Math.max(groupCount, m.groups.length);
      if (m.named) namedCount = Math.max(namedCount, Object.keys(m.named).length);
    });

    $("rxKpis").innerHTML = kpiHtml([
      ["Matches", mCount + (res.truncated ? "+" : ""), mCount > 0 ? "ok" : "warn", res.flags.includes("g") ? "global scan" : "first match only"],
      ["Capture Groups", groupCount, "accent", "numbered $1..$" + groupCount],
      ["Named Groups", namedCount, "", namedCount ? "(?<name>...)" : "none"],
      ["Flags", "/" + (res.flags || "—"), "", "active modifiers"],
      ["Input Length", text.length, "", "UTF-16 code units"]
    ]);

    // Highlight matches safely
    let html = "";
    let cursor = 0;
    res.matches.forEach((m, i) => {
      if (m.index < cursor) return;
      html += esc(text.slice(cursor, m.index));
      if (m.match.length === 0) {
        html += '<span class="rx-zero" title="Zero-length match at index ' + m.index + '"></span>';
      } else {
        html += '<span class="rx-m' + (i % 4) + '" title="Match #' + (i + 1) + ' [' + m.index + '..' + m.end + ')">' + esc(m.match) + "</span>";
      }
      cursor = m.end;
    });
    html += esc(text.slice(cursor));
    $("rxHighlight").innerHTML = html || '<span class="muted">(empty input)</span>';

    // Capture groups table
    if (res.matches.length === 0) {
      $("rxGroupBody").innerHTML = '<tr><td colspan="5" class="muted">No matches found for <code>/' + esc(pattern) + "/" + esc(flags) + "</code>.</td></tr>";
    } else {
      $("rxGroupBody").innerHTML = res.matches.slice(0, 120).map((m, i) => {
        const gTxt = m.groups.length
          ? m.groups.map((g, gi) => "<code>$" + (gi + 1) + "</code>=" + (g === null ? '<span class="muted">undef</span>' : esc(JSON.stringify(g)))).join(" &bull; ")
          : '<span class="muted">—</span>';
        const nTxt = m.named && Object.keys(m.named).length
          ? Object.entries(m.named).map(([k, v]) => "<code>" + esc(k) + "</code>=" + (v === undefined ? '<span class="muted">undef</span>' : esc(JSON.stringify(v)))).join(" &bull; ")
          : '<span class="muted">—</span>';
        return "<tr><td>" + (i + 1) + "</td><td>[" + m.index + "," + m.end + ")</td><td>" + esc(m.match === "" ? '""' : m.match) + "</td><td>" + gTxt + "</td><td>" + nTxt + "</td></tr>";
      }).join("");
    }

    $("rxReplaced").textContent = res.replaced;
  }

  // --------------------------------------------------------------------------
  // LAB 2: NFA REGEX ENGINE & BACKTRACKING VISUALIZER
  // --------------------------------------------------------------------------
  const NFA_PRESETS = [
    { label: "(a|b)*abb", pattern: "(a|b)*abb", input: "aabb" },
    { label: "a(b|c)+d?", pattern: "a(b|c)+d?", input: "abcbd" },
    { label: "[a-z]+@\\w+", pattern: "[a-z]+@\\w+", input: "dev@lab" },
    { label: "(a|aa)+b", pattern: "(a|aa)+b", input: "aaaab" },
    { label: "(a+)+b", pattern: "(a+)+b", input: "aaaaa!" }
  ];

  let nfaState = { nfa: null, lock: null, bt: null, stepIdx: 0, timer: null };

  function initNfaLab() {
    const host = $("nfaPresets");
    NFA_PRESETS.forEach((p, idx) => {
      const b = document.createElement("button");
      b.className = "chip muted";
      b.textContent = p.label;
      b.addEventListener("click", () => {
        $("nfaPattern").value = p.pattern;
        $("nfaInput").value = p.input;
        compileAndRenderNfa();
      });
      host.appendChild(b);
      if (idx === 0) {
        $("nfaPattern").value = p.pattern;
        $("nfaInput").value = p.input;
      }
    });

    $("btnNfaCompile").addEventListener("click", compileAndRenderNfa);
    $("nfaPattern").addEventListener("change", compileAndRenderNfa);
    $("nfaInput").addEventListener("input", compileAndRenderNfa);
    $("btnNfaReset").addEventListener("click", () => { stopNfaPlay(); nfaState.stepIdx = 0; renderNfaStep(); });
    $("btnNfaPrev").addEventListener("click", () => { stopNfaPlay(); if (nfaState.stepIdx > 0) nfaState.stepIdx--; renderNfaStep(); });
    $("btnNfaNext").addEventListener("click", () => {
      stopNfaPlay();
      if (nfaState.lock && nfaState.stepIdx < nfaState.lock.steps.length - 1) nfaState.stepIdx++;
      renderNfaStep();
    });
    $("btnNfaPlay").addEventListener("click", toggleNfaPlay);

    compileAndRenderNfa();
  }

  function stopNfaPlay() {
    if (nfaState.timer) { clearInterval(nfaState.timer); nfaState.timer = null; }
    $("btnNfaPlay").textContent = "Play";
  }

  function toggleNfaPlay() {
    if (nfaState.timer) { stopNfaPlay(); return; }
    if (!nfaState.lock) return;
    if (nfaState.stepIdx >= nfaState.lock.steps.length - 1) nfaState.stepIdx = 0;
    $("btnNfaPlay").textContent = "Pause";
    nfaState.timer = setInterval(() => {
      if (nfaState.stepIdx < nfaState.lock.steps.length - 1) {
        nfaState.stepIdx++;
        renderNfaStep();
      } else {
        stopNfaPlay();
      }
    }, 650);
  }

  function compileAndRenderNfa() {
    stopNfaPlay();
    const pattern = $("nfaPattern").value;
    const input = $("nfaInput").value;
    const errBox = $("nfaError");
    try {
      const nfa = E.compileThompsonNFA(pattern);
      const lock = E.simulateNFASteps(nfa, input);
      const bt = E.runBacktrackAST(nfa.ast, input, { maxSteps: 20000, recordTrace: true, maxTrace: 120, fullMatch: true, anchoredStart: true });
      nfaState.nfa = nfa;
      nfaState.lock = lock;
      nfaState.bt = bt;
      nfaState.stepIdx = 0;
      errBox.classList.add("hidden");

      $("nfaKpis").innerHTML = kpiHtml([
        ["NFA States", nfa.states.length, "accent", nfa.transitions.length + " transitions"],
        ["Full Match", lock.accepted ? "ACCEPTED" : "REJECTED", lock.accepted ? "ok" : "err", "input \"" + input + "\""],
        ["Lock-Step Ops", lock.steps.length, "ok", "O(n·m), 0 backtracks"],
        ["DFS Steps", bt.steps + (bt.capped ? "+" : ""), bt.capped ? "err" : "warn", bt.backtracks + " backtracks"],
        ["Accept State", "q" + nfa.accept, "", "start: q" + nfa.start]
      ]);

      $("nfaBtBadge").textContent = bt.backtracks + " backtrack" + (bt.backtracks === 1 ? "" : "s") + (bt.capped ? " (capped)" : "");
      $("nfaBtBadge").className = "tag " + (bt.backtracks > 10 ? "err" : bt.backtracks > 0 ? "warn" : "ok");

      renderNfaStep();
    } catch (e) {
      errBox.textContent = "NFA Compile Error: " + e.message;
      errBox.classList.remove("hidden");
    }
  }

  function renderNfaStep() {
    const { nfa, lock, bt, stepIdx } = nfaState;
    if (!nfa || !lock) return;
    const step = lock.steps[stepIdx] || lock.steps[0];
    $("nfaStepNote").innerHTML = "<strong>Step " + stepIdx + " / " + (lock.steps.length - 1) + ":</strong> " + esc(step.note);

    $("nfaLockTrace").innerHTML = lock.steps.map((s, idx) => {
      const cls = idx === stepIdx ? "trace-row bt" : (s.active.length ? "trace-row ok" : "trace-row fail");
      return '<div class="' + cls + '">[' + idx + "] " + esc(s.note) + "</div>";
    }).join("");

    $("nfaBtTrace").innerHTML = bt.trace.length
      ? bt.trace.map((t) => '<div class="trace-row ' + t.status + '">s=' + t.step + " pos=" + t.pos + " | " + esc(t.label) + "</div>").join("")
      : '<div class="trace-row muted">(empty trace)</div>';

    drawNfaSvg(nfa, new Set(step.active));
  }

  function drawNfaSvg(nfa, activeSet) {
    const svg = $("nfaSvg");
    const n = nfa.states.length;
    if (n === 0) { svg.innerHTML = ""; return; }

    // BFS layering from start state (ignoring back edges)
    const dist = new Array(n).fill(-1);
    dist[nfa.start] = 0;
    const q = [nfa.start];
    while (q.length) {
      const u = q.shift();
      for (const t of nfa.states[u].trans) {
        if (dist[t.to] === -1) {
          dist[t.to] = dist[u] + 1;
          q.push(t.to);
        }
      }
    }
    const maxL = Math.max(0, ...dist.map((d) => (d < 0 ? 0 : d)));
    for (let i = 0; i < n; i++) if (dist[i] < 0) dist[i] = maxL;

    const layers = Array.from({ length: maxL + 1 }, () => []);
    for (let i = 0; i < n; i++) layers[dist[i]].push(i);
    const maxRows = Math.max(1, ...layers.map((l) => l.length));

    const gapX = 96;
    const gapY = 74;
    const padX = 72;
    const padY = 56;
    const W = Math.max(760, padX * 2 + maxL * gapX);
    const H = Math.max(220, padY * 2 + (maxRows - 1) * gapY + 40);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);

    const pos = {};
    layers.forEach((col, lx) => {
      const colH = (col.length - 1) * gapY;
      const startY = (H - colH) / 2;
      col.forEach((sid, rIdx) => {
        pos[sid] = { x: padX + lx * gapX, y: startY + rIdx * gapY };
      });
    });

    const R = 19;
    let out = `<defs>
      <marker id="nfaArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/></marker>
      <marker id="nfaArrEps" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/></marker>
    </defs>`;

    // Start arrow
    const sp = pos[nfa.start];
    out += `<line x1="${sp.x - 48}" y1="${sp.y}" x2="${sp.x - R - 4}" y2="${sp.y}" stroke="#34d399" stroke-width="2" marker-end="url(#nfaArr)"/>`;
    out += `<text x="${sp.x - 52}" y="${sp.y - 6}" font-family="monospace" font-size="10" fill="#34d399" text-anchor="end">start</text>`;

    // Edges
    nfa.transitions.forEach((tr) => {
      const a = pos[tr.from];
      const b = pos[tr.to];
      const isEps = tr.kind === "eps";
      const backEdge = b.x < a.x || (b.x === a.x && b.y < a.y);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const sx = a.x + (dx / d) * R;
      const sy = a.y + (dy / d) * R;
      const ex = b.x - (dx / d) * (R + 3);
      const ey = b.y - (dy / d) * (R + 3);
      const color = isEps ? "#64748b" : "#38bdf8";
      const dash = isEps ? ' stroke-dasharray="4 3"' : "";
      const marker = isEps ? "url(#nfaArrEps)" : "url(#nfaArr)";

      let pathD, lx, ly;
      if (backEdge || Math.abs(dx) > gapX * 1.4) {
        const arc = backEdge ? -46 : -36;
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2 + arc;
        pathD = `M ${a.x} ${a.y - R} Q ${cx} ${cy} ${b.x} ${b.y - R - 2}`;
        lx = cx;
        ly = (cy + Math.min(a.y, b.y) - R) / 2 + 2;
      } else {
        pathD = `M ${sx} ${sy} L ${ex} ${ey}`;
        lx = (sx + ex) / 2;
        ly = (sy + ey) / 2 - 6;
      }
      out += `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="${isEps ? 1.4 : 1.9}"${dash} marker-end="${marker}"/>`;
      out += `<text x="${lx}" y="${ly}" font-family="monospace" font-size="11" font-weight="${isEps ? 500 : 700}" fill="${isEps ? "#94a3b8" : "#fde68a"}" text-anchor="middle">${esc(tr.label)}</text>`;
    });

    // Nodes
    nfa.states.forEach((st) => {
      const p = pos[st.id];
      const active = activeSet.has(st.id);
      const isAcc = st.id === nfa.accept;
      const fill = active ? "rgba(251,191,36,0.28)" : isAcc ? "rgba(52,211,153,0.16)" : "#0f141d";
      const stroke = active ? "#fbbf24" : isAcc ? "#34d399" : "#3b4c68";
      out += `<circle cx="${p.x}" cy="${p.y}" r="${R}" fill="${fill}" stroke="${stroke}" stroke-width="${active ? 2.5 : 1.8}"/>`;
      if (isAcc) {
        out += `<circle cx="${p.x}" cy="${p.y}" r="${R - 4}" fill="none" stroke="${active ? "#fbbf24" : "#34d399"}" stroke-width="1.3"/>`;
      }
      out += `<text x="${p.x}" y="${p.y + 4}" font-family="monospace" font-size="11" font-weight="700" fill="${active ? "#fef3c7" : "#e2e8f0"}" text-anchor="middle">q${st.id}</text>`;
    });

    svg.innerHTML = out;
  }

  // --------------------------------------------------------------------------
  // LAB 3: ReDoS ANALYZER
  // --------------------------------------------------------------------------
  const REDOS_PRESETS = [
    { label: "(a+)+$", evil: "^(a+)+$", safe: "^a+$", ch: "a", suffix: "!", maxN: 18 },
    { label: "(a|aa)+$", evil: "^(a|aa)+$", safe: "^a+$", ch: "a", suffix: "!", maxN: 18 },
    { label: "([a-z]+)*$", evil: "^([a-z]+)*$", safe: "^[a-z]+$", ch: "a", suffix: "!", maxN: 18 },
    { label: ".*.*=$", evil: "^.*.*=$", safe: "^[^=]*=$", ch: "a", suffix: "!", maxN: 20 },
    { label: "Email ReDoS", evil: "^([a-z0-9._-]+)+@", safe: "^[a-z0-9._-]+@", ch: "a", suffix: "!", maxN: 18 }
  ];

  function initRedosLab() {
    const host = $("redosPresets");
    REDOS_PRESETS.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "chip muted";
      b.textContent = p.label;
      b.addEventListener("click", () => {
        $("redosEvil").value = p.evil;
        $("redosSafe").value = p.safe;
        $("redosChar").value = p.ch;
        $("redosSuffix").value = p.suffix;
        $("redosMaxN").value = p.maxN;
        $("redosMaxNVal").textContent = p.maxN;
        runRedosLab();
      });
      host.appendChild(b);
      if (i === 0) {
        $("redosEvil").value = p.evil;
        $("redosSafe").value = p.safe;
        $("redosChar").value = p.ch;
        $("redosSuffix").value = p.suffix;
        $("redosMaxN").value = p.maxN;
        $("redosMaxNVal").textContent = p.maxN;
      }
    });

    $("redosMaxN").addEventListener("input", () => {
      $("redosMaxNVal").textContent = $("redosMaxN").value;
    });
    $("btnRedosRun").addEventListener("click", runRedosLab);
    runRedosLab();
  }

  function runRedosLab() {
    const evil = $("redosEvil").value;
    const safe = $("redosSafe").value;
    const ch = $("redosChar").value || "a";
    const sfx = $("redosSuffix").value;
    const maxN = parseInt($("redosMaxN").value, 10) || 16;
    const errBox = $("redosError");

    try {
      const res = E.analyzeReDoS(evil, safe, ch, sfx, maxN, 80000);
      errBox.classList.add("hidden");
      const last = res.rows[res.rows.length - 1];
      const cappedAt = res.rows.find((r) => r.evilCapped);
      const ratio = last.safeSteps ? Math.round(last.evilSteps / last.safeSteps) : 1;

      $("redosKpis").innerHTML = kpiHtml([
        ["Evil @ n=" + maxN, last.evilSteps.toLocaleString() + (last.evilCapped ? "+" : ""), last.evilSteps > 1000 ? "err" : "warn", last.evilCapped ? "hit safety cap" : "steps"],
        ["Safe @ n=" + maxN, last.safeSteps !== null ? last.safeSteps.toLocaleString() : "—", "ok", "linear O(n)"],
        ["Slowdown Ratio", ratio.toLocaleString() + "×", ratio > 20 ? "err" : "ok", "evil / safe"],
        ["Cap Triggered", cappedAt ? "n = " + cappedAt.n : "None", cappedAt ? "err" : "ok", "cap = 80,000"],
        ["AST Findings", res.warnings.length, res.warnings.some((w) => w.severity === "high") ? "err" : "ok", "static audit"]
      ]);

      drawRedosSvg(res.rows, res.cap);

      $("redosLint").innerHTML = res.warnings.map((w) => {
        const cls = w.severity === "high" ? "callout err mb-8" : w.severity === "medium" ? "callout warn mb-8" : "callout ok mb-8";
        return `<div class="${cls}"><strong>${esc(w.rule)}</strong><br/>${esc(w.detail)}<br/><span class="small muted"><strong>Fix:</strong> ${esc(w.fix)}</span></div>`;
      }).join("");

      $("redosBody").innerHTML = res.rows.map((r) => {
        const preview = ch.repeat(Math.min(r.n, 14)) + (r.n > 14 ? "…" : "") + sfx;
        const ratioCell = r.safeSteps ? (r.evilSteps / r.safeSteps).toFixed(1) + "×" : "—";
        const evilTxt = r.evilSteps.toLocaleString() + (r.evilCapped ? " (CAP)" : "");
        return `<tr>
          <td>${r.n}</td>
          <td><code>${esc(preview)}</code></td>
          <td class="num ${r.evilCapped || r.evilSteps > 5000 ? "text-err" : ""}">${evilTxt}</td>
          <td class="num">${r.evilBacktracks.toLocaleString()}</td>
          <td class="num text-ok">${r.safeSteps !== null ? r.safeSteps.toLocaleString() : "—"}</td>
          <td class="num">${ratioCell}</td>
        </tr>`;
      }).join("");
    } catch (e) {
      errBox.textContent = "ReDoS Analysis Error: " + e.message;
      errBox.classList.remove("hidden");
    }
  }

  function drawRedosSvg(rows, cap) {
    const svg = $("redosSvg");
    const W = 640, H = 270, padL = 62, padR = 24, padT = 26, padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxY = Math.max(100, ...rows.map((r) => Math.max(r.evilSteps, r.safeSteps || 0)));
    const minN = rows[0].n, maxN = rows[rows.length - 1].n;
    const xOf = (n) => padL + ((n - minN) / Math.max(1, maxN - minN)) * plotW;
    const yOf = (v) => padT + plotH - (v / maxY) * plotH;

    let out = "";
    // Grid lines
    for (let i = 0; i <= 4; i++) {
      const val = Math.round((maxY * i) / 4);
      const y = yOf(val);
      out += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1e293b" stroke-width="1"/>`;
      out += `<text x="${padL - 8}" y="${y + 4}" font-family="monospace" font-size="10" fill="#94a3b8" text-anchor="end">${val.toLocaleString()}</text>`;
    }
    // Cap line if reached
    if (rows.some((r) => r.evilCapped)) {
      const cy = yOf(cap);
      out += `<line x1="${padL}" y1="${cy}" x2="${W - padR}" y2="${cy}" stroke="#fbbf24" stroke-dasharray="5 4" stroke-width="1.2"/>`;
      out += `<text x="${W - padR}" y="${cy - 5}" font-family="monospace" font-size="10" fill="#fbbf24" text-anchor="end">Safety Cap (${cap.toLocaleString()})</text>`;
    }
    // X axis labels
    const xStep = Math.max(1, Math.ceil(rows.length / 10));
    rows.forEach((r, i) => {
      if (i % xStep === 0 || i === rows.length - 1) {
        out += `<text x="${xOf(r.n)}" y="${H - padB + 16}" font-family="monospace" font-size="10" fill="#94a3b8" text-anchor="middle">${r.n}</text>`;
      }
    });
    out += `<text x="${padL + plotW / 2}" y="${H - 8}" font-family="sans-serif" font-size="11" fill="#cbd5e1" text-anchor="middle">Input Length (n)</text>`;

    // Safe polyline
    if (rows[0].safeSteps !== null) {
      const ptsSafe = rows.map((r) => xOf(r.n).toFixed(1) + "," + yOf(r.safeSteps).toFixed(1)).join(" ");
      out += `<polyline fill="none" stroke="#34d399" stroke-width="2.4" points="${ptsSafe}"/>`;
    }
    // Evil polyline + points
    const ptsEvil = rows.map((r) => xOf(r.n).toFixed(1) + "," + yOf(r.evilSteps).toFixed(1)).join(" ");
    out += `<polyline fill="none" stroke="#fb7185" stroke-width="2.6" points="${ptsEvil}"/>`;
    rows.forEach((r) => {
      out += `<circle cx="${xOf(r.n).toFixed(1)}" cy="${yOf(r.evilSteps).toFixed(1)}" r="3.2" fill="${r.evilCapped ? "#fbbf24" : "#fb7185"}"/>`;
    });

    // Legend
    out += `<rect x="${padL + 10}" y="${padT + 4}" width="10" height="10" rx="2" fill="#fb7185"/><text x="${padL + 25}" y="${padT + 13}" font-size="11" fill="#fecdd3">Vulnerable (Evil)</text>`;
    out += `<rect x="${padL + 145}" y="${padT + 4}" width="10" height="10" rx="2" fill="#34d399"/><text x="${padL + 160}" y="${padT + 13}" font-size="11" fill="#a7f3d0">Safe Linear Fix</text>`;
    svg.innerHTML = out;
  }

  // --------------------------------------------------------------------------
  // LAB 4: UNICODE, UTF-8 / UTF-16 / UTF-32 ENCODER
  // --------------------------------------------------------------------------
  const UNI_PRESETS = [
    { label: "Aé中🚀", val: "Aé中🚀" },
    { label: "Family ZWJ", val: "👨‍👩‍👧‍👦" },
    { label: "US Flag", val: "🇺🇸" },
    { label: "e + U+0301", val: "e\u0301" },
    { label: "Hello 🌍!", val: "Hello 🌍!" }
  ];

  function initUnicodeLab() {
    const host = $("uniPresets");
    UNI_PRESETS.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "chip muted";
      b.textContent = p.label;
      b.addEventListener("click", () => { $("uniInput").value = p.val; renderUnicodeLab(); });
      host.appendChild(b);
      if (i === 0) $("uniInput").value = p.val;
    });
    $("uniInput").addEventListener("input", renderUnicodeLab);
    renderUnicodeLab();
  }

  function renderUnicodeLab() {
    const info = E.inspectUnicode($("uniInput").value);
    $("uniKpis").innerHTML = kpiHtml([
      ["Grapheme Clusters", info.graphemeCount, "ok", "user-perceived chars"],
      ["Code Points", info.codePointCount, "accent", "Unicode scalars"],
      ["JS .length", info.jsLength, info.jsLength !== info.graphemeCount ? "warn" : "ok", "UTF-16 code units"],
      ["UTF-8 Bytes", info.utf8ByteCount, "", "RFC 3629"],
      ["UTF-32 Bytes", info.utf32ByteCount, "", "4 bytes / code point"]
    ]);

    $("uniGraphemeTag").textContent = info.graphemeCount + " cluster" + (info.graphemeCount === 1 ? "" : "s");
    $("uniGraphemes").innerHTML = info.graphemes.length
      ? info.graphemes.map((g, i) => `<div class="g-chip"><span>${esc(g === " " ? "␣" : g)}</span><span class="gi">#${i + 1}</span></div>`).join("")
      : '<span class="muted small">(empty string)</span>';

    const maxB = Math.max(1, info.utf8ByteCount, info.utf16ByteCount, info.utf32ByteCount);
    $("uniBars").innerHTML = [
      ["UTF-8", info.utf8ByteCount, "ok"],
      ["UTF-16", info.utf16ByteCount, ""],
      ["UTF-32", info.utf32ByteCount, "warn"]
    ].map(([lbl, bytes, cls]) => `
      <div class="bar-row">
        <span class="bar-label">${lbl}</span>
        <div class="bar-track"><div class="bar-fill ${cls}" style="width:${(bytes / maxB) * 100}%"></div></div>
        <span class="bar-val">${bytes} B</span>
      </div>`).join("");

    $("uniBody").innerHTML = info.codePoints.map((c) => {
      const displayGlyph = c.cp === 0x200d ? "ZWJ" : c.cp === 0xfe0f ? "VS16" : c.cp === 0x20 ? "␣" : c.char;
      const u8Html = c.utf8Bits.map((b, i) =>
        `<span class="byte-pill ${i === 0 ? "lead" : "cont"}"><span class="hex">0x${b.hex}</span><span><span class="bit-pfx">${b.prefix}</span><span class="bit-pay">${b.payload}</span></span></span>`
      ).join(" ");
      const u16Html = c.utf16Hex.map((h, i) =>
        `<span class="byte-pill ${c.isSurrogatePair ? "surr" : ""}"><span class="hex">0x${h}</span><span class="muted">${c.isSurrogatePair ? (i === 0 ? "HIGH" : "LOW") : "BMP"}</span></span>`
      ).join(" ");
      return `<tr>
        <td style="font-size:16px">${esc(displayGlyph)}</td>
        <td><code>${c.codePointHex}</code><div class="small muted">dec ${c.decimal}</div></td>
        <td>${esc(c.block)}<div class="small muted">${c.plane}</div></td>
        <td><div class="row-gap">${u8Html}</div></td>
        <td><div class="row-gap">${u16Html}</div></td>
        <td><code>0x${c.utf32Hex}</code></td>
      </tr>`;
    }).join("") || '<tr><td colspan="6" class="muted">Type any text above to inspect encodings.</td></tr>';
  }

  // --------------------------------------------------------------------------
  // LAB 5: MYERS / LCS DIFF VISUALIZER
  // --------------------------------------------------------------------------
  const DIFF_PRESETS = [
    {
      label: "Code Refactor",
      left: "function greet(name) {\n  var msg = 'Hello, ' + name;\n  console.log(msg);\n  return msg;\n}",
      right: "function greet(name = 'world') {\n  const msg = `Hello, ${name}!`;\n  logger.info(msg);\n  return msg;\n}"
    },
    {
      label: "Config Change",
      left: "host: 127.0.0.1\nport: 8080\nlog_level: debug\ntimeout_ms: 1000\nretries: 1",
      right: "host: 0.0.0.0\nport: 8443\ntls_enabled: true\nlog_level: info\ntimeout_ms: 3000\nretries: 3"
    },
    {
      label: "Prose Edit",
      left: "The quick brown fox\njumps over the lazy dog.\nIt was a sunny day.",
      right: "The fast brown fox\nleaps over the sleepy dog.\nIt was a sunny day.\nEveryone applauded."
    }
  ];

  let diffState = { algo: "myers", mode: "split" };

  function initDiffLab() {
    const host = $("diffPresets");
    DIFF_PRESETS.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "chip muted";
      b.textContent = p.label;
      b.addEventListener("click", () => {
        $("diffLeft").value = p.left;
        $("diffRight").value = p.right;
        renderDiffLab();
      });
      host.appendChild(b);
      if (i === 0) {
        $("diffLeft").value = p.left;
        $("diffRight").value = p.right;
      }
    });

    document.querySelectorAll("[data-diff-algo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        diffState.algo = btn.dataset.diffAlgo;
        document.querySelectorAll("[data-diff-algo]").forEach((b) => b.classList.toggle("active", b === btn));
        renderDiffLab();
      });
    });
    document.querySelectorAll("[data-diff-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        diffState.mode = btn.dataset.diffMode;
        document.querySelectorAll("[data-diff-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        renderDiffLab();
      });
    });
    ["diffLeft", "diffRight"].forEach((id) => $(id).addEventListener("input", renderDiffLab));
    $("btnDiffCopyPatch").addEventListener("click", () => copyText($("diffPatch").textContent, "Unified patch"));
    renderDiffLab();
  }

  function renderInline(inlineOps, fallbackVal, side) {
    if (!inlineOps) return esc(fallbackVal);
    return inlineOps.map((c) => {
      if (c.type === "eq") return esc(c.value);
      const cls = side === "del" ? "diff-inl-del" : "diff-inl-add";
      return `<span class="${cls}">${esc(c.value)}</span>`;
    }).join("");
  }

  function renderDiffLab() {
    const res = E.computeDiff($("diffLeft").value, $("diffRight").value, diffState.algo);
    $("diffKpis").innerHTML = kpiHtml([
      ["Additions", "+" + res.adds, "ok", "lines inserted"],
      ["Deletions", "-" + res.dels, "err", "lines removed"],
      ["Unchanged", res.eqs, "", "context lines"],
      ["Edit Distance D", res.distance, "accent", diffState.algo.toUpperCase()],
      ["Similarity", res.similarity + "%", res.similarity > 70 ? "ok" : "warn", "overlap ratio"]
    ]);

    $("diffPatch").textContent = res.patch;

    if (diffState.mode === "unified") {
      let aLn = 0, bLn = 0;
      $("diffVisual").innerHTML = res.ops.map((o) => {
        if (o.type === "eq") { aLn++; bLn++; return `<div class="diff-line diff-ctx"><span class="diff-ln">${aLn}</span><span class="diff-ln">${bLn}</span>  ${esc(o.value)}</div>`; }
        if (o.type === "del") { aLn++; return `<div class="diff-line diff-del"><span class="diff-ln">${aLn}</span><span class="diff-ln"></span>- ${renderInline(o.inline, o.value, "del")}</div>`; }
        bLn++; return `<div class="diff-line diff-add"><span class="diff-ln"></span><span class="diff-ln">${bLn}</span>+ ${renderInline(o.inline, o.value, "add")}</div>`;
      }).join("") || '<div class="diff-line muted">(both texts are empty)</div>';
      return;
    }

    // Side-by-side paired rendering
    let aLn = 0, bLn = 0;
    let html = '<div class="diff-grid">';
    let i = 0;
    while (i < res.ops.length) {
      const o = res.ops[i];
      if (o.type === "eq") {
        aLn++; bLn++;
        html += `<div class="diff-cell diff-ctx"><span class="diff-ln">${aLn}</span>${esc(o.value)}</div>`;
        html += `<div class="diff-cell diff-ctx"><span class="diff-ln">${bLn}</span>${esc(o.value)}</div>`;
        i++;
      } else {
        const dels = [], adds = [];
        while (i < res.ops.length && res.ops[i].type === "del") dels.push(res.ops[i++]);
        while (i < res.ops.length && res.ops[i].type === "add") adds.push(res.ops[i++]);
        const rows = Math.max(dels.length, adds.length);
        for (let r = 0; r < rows; r++) {
          if (dels[r]) { aLn++; html += `<div class="diff-cell diff-del"><span class="diff-ln">${aLn}</span>- ${renderInline(dels[r].inline, dels[r].value, "del")}</div>`; }
          else { html += `<div class="diff-cell diff-empty"></div>`; }
          if (adds[r]) { bLn++; html += `<div class="diff-cell diff-add"><span class="diff-ln">${bLn}</span>+ ${renderInline(adds[r].inline, adds[r].value, "add")}</div>`; }
          else { html += `<div class="diff-cell diff-empty"></div>`; }
        }
      }
    }
    html += "</div>";
    $("diffVisual").innerHTML = html;
  }

  // --------------------------------------------------------------------------
  // LAB 6: GLOB & .gitignore MATCHER
  // --------------------------------------------------------------------------
  const PROJECT_TREE = [
    { path: ".env", dir: false },
    { path: ".env.example", dir: false },
    { path: "package.json", dir: false },
    { path: "README.md", dir: false },
    { path: "debug.log", dir: false },
    { path: "src/index.ts", dir: false },
    { path: "src/app.ts", dir: false },
    { path: "src/utils/regex.ts", dir: false },
    { path: "src/components/Header.tsx", dir: false },
    { path: "src/legacy/helper.js", dir: false },
    { path: "tests/regex.test.ts", dir: false },
    { path: "tests/unicode.spec.ts", dir: false },
    { path: "dist", dir: true },
    { path: "dist/bundle.js", dir: false },
    { path: "dist/bundle.js.map", dir: false },
    { path: "dist/public.d.ts", dir: false },
    { path: "node_modules/pkg/index.js", dir: false },
    { path: "docs/guide.md", dir: false },
    { path: "docs/logs/build.log", dir: false },
    { path: "build/output.bin", dir: false },
    { path: "coverage/lcov.info", dir: false }
  ];

  const GLOB_PRESETS = [
    { label: "Node .gitignore", rules: "# Dependencies & build\nnode_modules/\ndist/**\n!dist/public.d.ts\n*.log\n.env\n!.env.example\ncoverage/" },
    { label: "TS Sources", rules: "src/**/*.ts\nsrc/**/*.tsx\n!src/legacy/**" },
    { label: "Test Files", rules: "**/*.{test,spec}.ts" },
    { label: "Char Class", rules: "src/[a-i]*.ts\ndocs/*.md" }
  ];

  function initGlobLab() {
    const host = $("globPresets");
    GLOB_PRESETS.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "chip muted";
      b.textContent = p.label;
      b.addEventListener("click", () => { $("globRules").value = p.rules; renderGlobLab(); });
      host.appendChild(b);
      if (i === 0) $("globRules").value = p.rules;
    });
    $("globRules").addEventListener("input", renderGlobLab);
    $("globCustomPath").addEventListener("input", renderGlobLab);
    renderGlobLab();
  }

  function renderGlobLab() {
    const rulesText = $("globRules").value;
    const { rules, results } = E.matchGitignore(rulesText, PROJECT_TREE);
    const ignoredCount = results.filter((r) => r.status === "matched").length;
    const negCount = results.filter((r) => r.status === "negated").length;

    $("globKpis").innerHTML = kpiHtml([
      ["Active Rules", rules.length, "accent", "compiled patterns"],
      ["Matched / Ignored", ignoredCount, ignoredCount ? "err" : "", "of " + results.length + " paths"],
      ["Negated (Kept)", negCount, negCount ? "ok" : "", "! override rules"],
      ["Unmatched", results.length - ignoredCount - negCount, "", "untouched"]
    ]);

    $("globRegexList").innerHTML = rules.map((r) => `
      <div class="tree-row">
        <span class="tag ${r.negated ? "ok" : "err"}">${esc(r.raw)}</span>
        <code class="small muted">${esc(r.regexStr)}</code>
      </div>`).join("") || '<div class="tree-row muted">No active rules</div>';

    $("globTree").innerHTML = results.map((r) => {
      const badge = r.status === "matched"
        ? `<span class="tag err">MATCH: ${esc(r.matchedRule)}</span>`
        : r.status === "negated"
          ? `<span class="tag ok">NEGATED: ${esc(r.matchedRule)}</span>`
          : `<span class="tag">keep</span>`;
      return `<div class="tree-row ${r.status === "matched" ? "ignored" : r.status === "negated" ? "negated" : ""}">
        <span>${r.isDir ? "📁 " : "📄 "}${esc(r.path)}</span>${badge}
      </div>`;
    }).join("");

    const custom = $("globCustomPath").value.trim();
    const badgeEl = $("globCustomResult");
    if (!custom) {
      badgeEl.textContent = "Enter path";
      badgeEl.className = "tag";
    } else {
      const cRes = E.matchGitignore(rulesText, [custom]).results[0];
      badgeEl.textContent = cRes.status === "matched" ? "IGNORED (" + cRes.matchedRule + ")" : cRes.status === "negated" ? "KEPT (!" + cRes.matchedRule.slice(1) + ")" : "UNMATCHED";
      badgeEl.className = "tag " + (cRes.status === "matched" ? "err" : cRes.status === "negated" ? "ok" : "");
    }
  }

  // --------------------------------------------------------------------------
  // LAB 7: JSONPATH & QUERY EXTRACTOR
  // --------------------------------------------------------------------------
  const JP_PRESETS = [
    {
      label: "Bookstore",
      query: "$.store.book[?(@.price < 20)].title",
      chips: ["$.store.book[*].author", "$..price", "$.store.book[0:2].title", "$.store.book[-1]", "$..book[?(@.price < 20)]", "$..book[?(@.isbn)]"],
      json: JSON.stringify({
        store: {
          book: [
            { category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 },
            { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 },
            { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 },
            { category: "fiction", author: "J. R. R. Tolkien", title: "The Lord of the Rings", isbn: "0-395-19395-8", price: 22.99 }
          ],
          bicycle: { color: "red", price: 19.95 }
        }
      }, null, 2)
    },
    {
      label: "API Logs",
      query: "$.events[?(@.status >= 400)].path",
      chips: ["$.events[*].service", "$.events[0:2]", "$.events[?(@.status >= 400)]", "$..latencyMs"],
      json: JSON.stringify({
        service: "gateway",
        events: [
          { service: "auth", path: "/login", status: 200, latencyMs: 42 },
          { service: "search", path: "/api/query", status: 500, latencyMs: 1280 },
          { service: "billing", path: "/charges", status: 429, latencyMs: 95 },
          { service: "users", path: "/profile", status: 200, latencyMs: 18 }
        ]
      }, null, 2)
    }
  ];

  function initJsonPathLab() {
    const host = $("jpPresets");
    JP_PRESETS.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "chip muted";
      b.textContent = p.label;
      b.addEventListener("click", () => loadJpPreset(p));
      host.appendChild(b);
      if (i === 0) loadJpPreset(p);
    });
    $("jpQuery").addEventListener("input", renderJsonPathLab);
    $("jpJson").addEventListener("input", renderJsonPathLab);
  }

  function loadJpPreset(p) {
    $("jpQuery").value = p.query;
    $("jpJson").value = p.json;
    const chips = $("jpChips");
    chips.innerHTML = "";
    p.chips.forEach((q) => {
      const c = document.createElement("button");
      c.className = "chip";
      c.textContent = q;
      c.addEventListener("click", () => { $("jpQuery").value = q; renderJsonPathLab(); });
      chips.appendChild(c);
    });
    renderJsonPathLab();
  }

  function renderJsonPathLab() {
    const errBox = $("jpError");
    let data;
    try {
      data = JSON.parse($("jpJson").value);
    } catch (e) {
      errBox.textContent = "Invalid JSON: " + e.message;
      errBox.classList.remove("hidden");
      $("jpCountTag").textContent = "JSON Error";
      $("jpCountTag").className = "tag err";
      return;
    }

    try {
      const res = E.evalJSONPath(data, $("jpQuery").value);
      errBox.classList.add("hidden");
      $("jpCountTag").textContent = res.count + (res.count === 1 ? " match" : " matches");
      $("jpCountTag").className = "tag " + (res.count ? "ok" : "warn");
      $("jpValues").textContent = JSON.stringify(res.values, null, 2);
      $("jpPaths").innerHTML = res.paths.map((p) => `<div class="tree-row"><code>${esc(p)}</code></div>`).join("") || '<div class="tree-row muted">(no matches)</div>';
    } catch (e) {
      errBox.textContent = "JSONPath Error: " + e.message;
      errBox.classList.remove("hidden");
      $("jpCountTag").textContent = "Query Error";
      $("jpCountTag").className = "tag err";
    }
  }

  // --------------------------------------------------------------------------
  // LAB 8: NORMALIZATION, ESCAPING & ENCODING INSPECTOR
  // --------------------------------------------------------------------------
  const NORM_PRESETS = [
    { label: "NFC vs NFD (café)", a: "caf\u00e9", b: "cafe\u0301" },
    { label: "Ligature ﬁ & ²", a: "\ufb01le²", b: "file2" },
    { label: "Fullwidth ＡＢＣ", a: "\uff21\uff22\uff23", b: "ABC" },
    { label: "Homoglyph", a: "p\u0430yp\u0430l.com", b: "paypal.com" },
    { label: "Invisibles", a: "admin\u200b\u202euser", b: "adminuser" },
    { label: "CRLF vs LF", a: "line1\r\nline2\r\n", b: "line1\nline2\n" }
  ];

  function initNormLab() {
    const host = $("normPresets");
    NORM_PRESETS.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "chip muted";
      b.textContent = p.label;
      b.addEventListener("click", () => {
        $("normInput").value = p.a;
        $("normCompare").value = p.b;
        renderNormLab();
      });
      host.appendChild(b);
      if (i === 0) {
        $("normInput").value = p.a;
        $("normCompare").value = p.b;
      }
    });
    $("normInput").addEventListener("input", renderNormLab);
    $("normCompare").addEventListener("input", renderNormLab);
    $("btnEolLF").addEventListener("click", () => {
      $("normInput").value = $("normInput").value.replace(/\r\n|\r/g, "\n");
      renderNormLab();
      toast("Converted to LF (\\n)", "ok");
    });
    $("btnEolCRLF").addEventListener("click", () => {
      $("normInput").value = $("normInput").value.replace(/\r\n|\r|\n/g, "\r\n");
      renderNormLab();
      toast("Converted to CRLF (\\r\\n)", "ok");
    });
    renderNormLab();
  }

  function renderNormLab() {
    const a = $("normInput").value;
    const b = $("normCompare").value;
    const info = E.inspectNormalization(a);

    const rawEq = a === b;
    const nfcEq = a.normalize("NFC") === b.normalize("NFC");
    const nfkcEq = a.normalize("NFKC") === b.normalize("NFKC");
    const banner = $("normEqBanner");
    banner.className = "callout " + (rawEq ? "ok" : nfcEq ? "warn" : "err");
    banner.innerHTML =
      `<strong>Raw <code>a === b</code>:</strong> ${rawEq ? "✅ true" : "❌ false"} &nbsp;&bull;&nbsp; ` +
      `<strong>NFC Equal:</strong> ${nfcEq ? "✅ true" : "❌ false"} &nbsp;&bull;&nbsp; ` +
      `<strong>NFKC Equal:</strong> ${nfkcEq ? "✅ true" : "❌ false"}`;

    $("normForms").innerHTML = info.forms.map((f) => `
      <div class="norm-card ${f.sameAsInput ? "" : "diff"}">
        <div class="row-gap" style="justify-content:space-between">
          <strong>${f.form}</strong>
          <span class="tag ${f.sameAsInput ? "ok" : "warn"}">${f.sameAsInput ? "same" : "changed"}</span>
        </div>
        <div class="mono mt-8" style="font-size:15px">${esc(f.value)}</div>
        <div class="small muted mt-8">${f.codePointCount} cp &bull; ${f.jsLength} UTF-16 &bull; ${f.utf8Bytes} B UTF-8</div>
        <div class="mono small mt-8" style="color:#7dd3fc;word-break:break-all">${f.codePoints.join(" ")}</div>
      </div>`).join("");

    // Security Audit
    const totalIssues = info.invisibles.length + info.homoglyphs.length;
    $("normSecTag").textContent = totalIssues ? totalIssues + " alert" + (totalIssues === 1 ? "" : "s") : "Clean";
    $("normSecTag").className = "tag " + (totalIssues ? "err" : "ok");
    let secHtml = "";
    info.invisibles.forEach((inv) => {
      secHtml += `<div class="callout warn mb-8"><strong>Invisible Char @ #${inv.index}:</strong> <code>${inv.cpHex}</code> &mdash; ${esc(inv.name)}</div>`;
    });
    info.homoglyphs.forEach((hg) => {
      secHtml += `<div class="callout err mb-8"><strong>Homoglyph @ #${hg.index}:</strong> <code>${esc(hg.char)}</code> (<code>${hg.cpHex}</code>) looks like Latin <code>${hg.looksLike}</code> &mdash; ${esc(hg.name)}</div>`;
    });
    $("normSecurity").innerHTML = secHtml || '<div class="callout ok">No invisible control characters or known Cyrillic/Greek homoglyphs detected.</div>';

    // Line Endings
    $("normEolTag").textContent = info.eol.type;
    $("normEolInfo").innerHTML =
      `<div><span>Detected Type</span><code>${esc(info.eol.type)}</code></div>` +
      `<div><span>CRLF (\\r\\n)</span><code>${info.eol.crlf}</code></div>` +
      `<div><span>LF (\\n)</span><code>${info.eol.lf}</code></div>` +
      `<div><span>CR (\\r)</span><code>${info.eol.cr}</code></div>`;

    // Escaping workbench
    let b64 = "";
    try { b64 = E.toBase64UTF8(a); } catch (_) { b64 = "(error)"; }
    const escRows = [
      ["HTML Entities", E.escapeHTML(a)],
      ["JSON String", JSON.stringify(a)],
      ["URL Component", encodeURIComponent(a)],
      ["RegExp Escaped", E.escapeRegex(a)],
      ["Base64 (UTF-8)", b64]
    ];
    $("normEscBody").innerHTML = escRows.map(([fmt, val], idx) => `
      <tr>
        <td><strong>${fmt}</strong></td>
        <td><code style="word-break:break-all">${esc(val)}</code></td>
        <td><button class="btn btn-ghost btn-xs" data-esc-copy="${idx}">Copy</button></td>
      </tr>`).join("");
    $("normEscBody").querySelectorAll("[data-esc-copy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pair = escRows[Number(btn.dataset.escCopy)];
        copyText(pair[1], pair[0]);
      });
    });
  }

  // --------------------------------------------------------------------------
  // TUTORIAL MODAL (18 Lessons + localStorage progress)
  // --------------------------------------------------------------------------
  let tutIdx = 0;
  let tutDone = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(TUT_STORE_KEY) || "[]");
    if (Array.isArray(saved)) tutDone = new Set(saved);
  } catch (_) {}

  function saveTut() {
    try { localStorage.setItem(TUT_STORE_KEY, JSON.stringify([...tutDone])); } catch (_) {}
  }

  function openTut(index) {
    if (typeof index === "number") tutIdx = Math.max(0, Math.min(TUT.length - 1, index));
    $("tutModal").classList.remove("hidden");
    renderTut();
  }

  function renderTut() {
    const pct = Math.round((tutDone.size / Math.max(1, TUT.length)) * 100);
    $("tutProgress").textContent = (tutIdx + 1) + " / " + TUT.length;
    $("tutProgFill").style.width = pct + "%";
    $("tutProgPct").textContent = pct + "% (" + tutDone.size + "/" + TUT.length + ")";

    $("tutSidebar").innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === tutIdx ? "active" : ""}" data-tut="${i}">
        <span class="tut-nav-title">${esc(l.title)}${tutDone.has(i) ? '<span class="tut-done-dot">●</span>' : ""}</span>
        <span class="tut-nav-badge">${esc(l.level)} &bull; ${esc(l.badge)}</span>
      </button>`).join("");

    $("tutSidebar").querySelectorAll("[data-tut]").forEach((b) => {
      b.addEventListener("click", () => { tutIdx = Number(b.dataset.tut); renderTut(); });
    });

    const lesson = TUT[tutIdx];
    const checked = tutDone.has(tutIdx) ? "checked" : "";
    $("tutContent").innerHTML = `
      <div class="row-gap">
        <span class="tag">${esc(lesson.level)}</span>
        <span class="tag indigo">${esc(lesson.badge)}</span>
      </div>
      <h3>${esc(lesson.title)}</h3>
      ${lesson.html}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer">
          <input type="checkbox" id="tutDoneChk" ${checked} style="accent-color:var(--green)" />
          <span>Mark lesson completed</span>
        </label>
        <button id="btnTutOpenLab" class="btn btn-accent btn-sm">${esc(lesson.labLabel)} &rarr;</button>
      </div>`;

    $("tutDoneChk").addEventListener("change", (e) => {
      if (e.target.checked) tutDone.add(tutIdx);
      else tutDone.delete(tutIdx);
      saveTut();
      renderTut();
    });
    $("btnTutOpenLab").addEventListener("click", () => {
      $("tutModal").classList.add("hidden");
      switchView(lesson.labView);
    });
    $("btnTutPrev").disabled = tutIdx === 0;
    $("btnTutNext").disabled = tutIdx === TUT.length - 1;
  }

  $("btnTutorial").addEventListener("click", () => openTut());
  $("btnCloseTut").addEventListener("click", () => $("tutModal").classList.add("hidden"));
  $("btnTutPrev").addEventListener("click", () => { if (tutIdx > 0) { tutIdx--; renderTut(); } });
  $("btnTutNext").addEventListener("click", () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTut(); } });
  $("btnResetTut").addEventListener("click", () => { tutDone.clear(); saveTut(); renderTut(); toast("Tutorial progress reset", "warn"); });

  // --------------------------------------------------------------------------
  // REFERENCE MODAL
  // --------------------------------------------------------------------------
  let refCat = "all";

  function openRef() {
    $("refModal").classList.remove("hidden");
    renderRefCats();
    renderRefBody();
    $("refSearch").focus({ preventScroll: true });
  }

  function renderRefCats() {
    const cats = [["all", "All"], ["regex", "Regex"], ["quant", "Flags/Engines"], ["redos", "ReDoS"], ["unicode", "Unicode"], ["tools", "Diff/Glob/JP"], ["norm", "Normalization"]];
    $("refCats").innerHTML = cats.map(([k, lbl]) => `<button class="btn btn-xs ${refCat === k ? "btn-accent" : "btn-ghost"}" data-rcat="${k}">${lbl}</button>`).join("");
    $("refCats").querySelectorAll("[data-rcat]").forEach((b) => {
      b.addEventListener("click", () => { refCat = b.dataset.rcat; renderRefCats(); renderRefBody(); });
    });
  }

  function renderRefBody() {
    const q = $("refSearch").value.trim().toLowerCase();
    const filtered = REF.filter((r) => {
      if (refCat !== "all" && r.cat !== refCat) return false;
      if (!q) return true;
      return (r.syntax + " " + r.desc + " " + r.group + " " + r.tag).toLowerCase().includes(q);
    });
    const groups = new Map();
    filtered.forEach((r) => {
      if (!groups.has(r.group)) groups.set(r.group, []);
      groups.get(r.group).push(r);
    });
    let html = "";
    groups.forEach((items, title) => {
      html += `<div><div class="ref-section-title">${esc(title)}</div><table class="mono-table"><tbody>` +
        items.map((it) => `<tr><td style="width:230px"><code>${esc(it.syntax)}</code></td><td>${esc(it.desc)}</td><td style="width:90px"><span class="tag">${esc(it.tag)}</span></td></tr>`).join("") +
        `</tbody></table></div>`;
    });
    $("refBody").innerHTML = html || '<div class="muted">No matching reference entries.</div>';
  }

  $("btnReference").addEventListener("click", openRef);
  $("btnCloseRef").addEventListener("click", () => $("refModal").classList.add("hidden"));
  $("refSearch").addEventListener("input", renderRefBody);

  // --------------------------------------------------------------------------
  // COMMAND PALETTE (Ctrl+K)
  // --------------------------------------------------------------------------
  const PAL_ITEMS = [
    { cat: "Lab", label: "Regex Tester, Capture Groups & Highlighter", run: () => switchView("tester") },
    { cat: "Lab", label: "NFA Regex Engine & Backtracking Visualizer", run: () => switchView("nfa") },
    { cat: "Lab", label: "ReDoS (Catastrophic Backtracking) Analyzer", run: () => switchView("redos") },
    { cat: "Lab", label: "Unicode, UTF-8 / UTF-16 / UTF-32 Byte Encoder", run: () => switchView("unicode") },
    { cat: "Lab", label: "Myers / LCS Diff Visualizer", run: () => switchView("diff") },
    { cat: "Lab", label: "Glob, Wildcard & .gitignore Matcher", run: () => switchView("glob") },
    { cat: "Lab", label: "JSONPath & Query Extractor", run: () => switchView("jsonpath") },
    { cat: "Lab", label: "Text Normalization, Escaping & Homoglyphs", run: () => switchView("normalize") },
    { cat: "Modal", label: "Open Reference Guide (? Ref)", run: () => openRef() },
    { cat: "Modal", label: "Open Tutorial Academy (18 Lessons)", run: () => openTut() }
  ];
  TUT.forEach((l, i) => PAL_ITEMS.push({ cat: "Lesson", label: l.title, run: () => openTut(i) }));

  function openPalette() {
    $("palModal").classList.remove("hidden");
    $("palInput").value = "";
    renderPalette();
    $("palInput").focus({ preventScroll: true });
  }

  function renderPalette() {
    const q = $("palInput").value.trim().toLowerCase();
    const hits = PAL_ITEMS.filter((it) => !q || (it.cat + " " + it.label).toLowerCase().includes(q)).slice(0, 18);
    $("palList").innerHTML = hits.map((it, idx) =>
      `<button class="pal-item ${idx === 0 ? "active" : ""}" data-pal="${idx}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`
    ).join("") || '<div class="muted small" style="padding:10px">No matches</div>';
    $("palList").querySelectorAll("[data-pal]").forEach((btn, i) => {
      btn.addEventListener("click", () => {
        $("palModal").classList.add("hidden");
        hits[i].run();
      });
    });
  }

  $("btnPalette").addEventListener("click", openPalette);
  $("btnClosePal").addEventListener("click", () => $("palModal").classList.add("hidden"));
  $("palInput").addEventListener("input", renderPalette);
  $("palInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const first = $("palList").querySelector(".pal-item");
      if (first) first.click();
    }
  });

  // Backdrop click close
  ["tutModal", "refModal", "palModal"].forEach((id) => {
    $(id).addEventListener("click", (e) => {
      if (e.target.id === id) $(id).classList.add("hidden");
    });
  });

  // Global keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === "Escape") {
      $("tutModal").classList.add("hidden");
      $("refModal").classList.add("hidden");
      $("palModal").classList.add("hidden");
      return;
    }
    const tag = (document.activeElement && document.activeElement.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    const digit = parseInt(e.key, 10);
    if (digit >= 1 && digit <= 8) switchView(VIEW_ORDER[digit - 1]);
  });

  // Helper: KPI cards HTML
  function kpiHtml(items) {
    return items.map(([label, value, cls, sub]) => `
      <div class="kpi-card">
        <span class="kpi-label">${esc(label)}</span>
        <span class="kpi-value ${cls || ""}">${esc(value)}</span>
        <span class="kpi-sub">${esc(sub || "")}</span>
      </div>`).join("");
  }

  // Boot all 8 labs
  initRxTester();
  initNfaLab();
  initRedosLab();
  initUnicodeLab();
  initDiffLab();
  initGlobLab();
  initJsonPathLab();
  initNormLab();
})();
