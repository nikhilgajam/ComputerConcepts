/* ============================================================================
   Compiler Studio — UI Controller & SVG Visualizers
   Connects all 8 labs, Tutorial (18), Reference, Command Palette & shortcuts.
   ============================================================================ */
(function () {
  "use strict";

  const E = window.CMP_ENGINES;
  const REF = window.CMP_REFERENCE || [];
  const LESSONS = window.CMP_TUTORIAL || [];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const VIEW_ORDER = ["lexer", "parser", "tac", "cfg", "dfa", "pda", "turing", "codegen"];
  let activeView = "lexer";
  let lastOptimizedTac = [];

  function toast(msg, kind = "ok") {
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = msg;
    $("toastWrap").appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function switchView(view) {
    if (!VIEW_ORDER.includes(view)) return;
    activeView = view;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
    $("stage").scrollTop = 0;
  }

  document.querySelectorAll(".nav-item").forEach((b) => {
    b.onclick = () => switchView(b.dataset.view);
  });
  $("btnToggleNav").onclick = () => $("sidebar").classList.toggle("is-collapsed");

  /* --------------------------------------------------------------------------
     LAB 1: LEXER & REGEX
     -------------------------------------------------------------------------- */
  const LEX_PRESETS = {
    minic: `// Mini-C function sample\nint compute(int count, float rate) {\n  let mask = 0x1A4;\n  let label = "ok\\n";\n  return count * rate + mask;\n}`,
    arith: `let result = (alpha * 2.5) + (0xFF - beta) / 4;\n/* scientific notation */\nlet eps = 1.5e-3;`,
    flow: `fn maxOf(a, b) {\n  if (a >= b && a != 0) {\n    return a;\n  } else {\n    return b;\n  }\n}`,
    err: `let valid = 42;\nlet badHex = 0xZZZ;\nlet badNum = 123abc;\nlet sym = @#;\nlet unclosed = "oops`
  };

  function renderLexer() {
    const res = E.tokenize($("lexInput").value);
    const errCount = res.errors.length;
    $("lexTag").textContent = `${res.tokens.length} tokens${errCount ? ` • ${errCount} error${errCount > 1 ? "s" : ""}` : ""}`;
    $("lexTag").className = `tag ${errCount ? "err" : "ok"}`;

    if (errCount) {
      $("lexErrBanner").classList.remove("hidden");
      $("lexErrBanner").innerHTML = `<strong>Lexical Errors (${errCount}):</strong> ` +
        res.errors.map((e) => `${esc(e.msg)} at <code>${e.line}:${e.col}</code>`).join(" &bull; ");
    } else {
      $("lexErrBanner").classList.add("hidden");
    }

    $("lexOut").innerHTML = res.tokens.map((t) =>
      `<span class="tok-badge tok-${t.type}" title="${esc(t.msg || `${t.type} at line ${t.line}, col ${t.col}`)}">` +
      `<span class="tk-type">${t.type}</span><span>${esc(t.value)}</span><span class="tk-loc">${t.line}:${t.col}</span></span>`
    ).join("") || `<span class="small muted">No tokens</span>`;

    $("lexSymBody").innerHTML = res.symbols.map((s) =>
      `<tr><td style="color:#7dd3fc">${esc(s.name)}</td><td>${esc(s.kind)}</td><td>${esc(s.type)}</td><td>${s.firstLine}:${s.firstCol}</td><td class="num">${s.count}</td></tr>`
    ).join("") || `<tr><td colspan="5" class="muted">No identifiers found</td></tr>`;
  }

  function renderRegex() {
    const pat = $("rxPat").value;
    const flags = ($("rxFlagG").checked ? "g" : "") + ($("rxFlagI").checked ? "i" : "") + ($("rxFlagM").checked ? "m" : "");
    const text = $("rxText").value;
    const res = E.runRegexTest(pat, flags, text);
    if (!res.ok) {
      $("rxTag").textContent = "Regex Error";
      $("rxTag").className = "tag err";
      $("rxPreview").innerHTML = `<span class="text-err">${esc(res.error)}</span>`;
      $("rxMatches").textContent = res.error;
      return;
    }
    $("rxTag").textContent = `${res.matches.length} match${res.matches.length === 1 ? "" : "es"}`;
    $("rxTag").className = `tag ${res.matches.length ? "ok" : "warn"}`;

    // Safe highlighted preview
    let html = "", last = 0;
    for (const m of res.matches) {
      if (m.index < last) continue;
      html += esc(text.slice(last, m.index));
      html += `<span class="rx-hit" title="pos ${m.index}..${m.end}">${esc(m.match)}</span>`;
      last = m.end;
    }
    html += esc(text.slice(last));
    $("rxPreview").innerHTML = html || `<span class="muted">(empty input)</span>`;

    $("rxMatches").innerHTML = res.matches.length
      ? res.matches.map((m, idx) => {
          const grps = m.groups.length
            ? ` | groups: [${m.groups.map((g, gi) => `$${gi + 1}=${g === undefined ? "∅" : `"${esc(g)}"`}`).join(", ")}]`
            : "";
          return `<div><span class="text-ok">#${idx + 1}</span> <strong>${esc(m.match)}</strong> <span class="muted">@ [${m.index}, ${m.end})${grps}</span></div>`;
        }).join("")
      : `<span class="muted">No matches</span>`;
  }

  $("btnLex").onclick = renderLexer;
  document.querySelectorAll(".lex-pre").forEach((b) => {
    b.onclick = () => { $("lexInput").value = LEX_PRESETS[b.dataset.pre] || ""; renderLexer(); };
  });
  ["rxPat", "rxText"].forEach((id) => $(id).addEventListener("input", renderRegex));
  ["rxFlagG", "rxFlagI", "rxFlagM"].forEach((id) => $(id).addEventListener("change", renderRegex));
  document.querySelectorAll(".rx-pre").forEach((b) => {
    b.onclick = () => { $("rxPat").value = b.dataset.p; renderRegex(); };
  });

  /* --------------------------------------------------------------------------
     LAB 2: PARSER, AST & LL(1) GRAMMAR ANALYZER
     -------------------------------------------------------------------------- */
  function renderAstSvg(root) {
    const svg = $("astSvg");
    if (!root) { svg.innerHTML = `<text x="270" y="140" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="12">No AST</text>`; return; }

    // Assign x positions via in-order leaf counting
    let nextX = 0;
    const nodeList = [];
    const edges = [];

    function layout(n, depth) {
      const children = n.kind === "binop" ? [n.left, n.right]
        : n.kind === "unary" ? [n.arg]
        : n.kind === "call" ? n.args : [];
      const childInfos = children.map((c) => layout(c, depth + 1));
      let x;
      if (!childInfos.length) {
        x = nextX++;
      } else {
        x = childInfos.reduce((s, ci) => s + ci.x, 0) / childInfos.length;
      }
      const label = n.kind === "num" ? n.raw
        : n.kind === "ident" ? n.name
        : n.kind === "call" ? `${n.name}()`
        : n.kind === "unary" ? `u${n.op}` : n.op;
      const color = n.kind === "binop" ? "#fbbf24"
        : n.kind === "unary" ? "#fb7185"
        : n.kind === "call" ? "#c084fc"
        : n.kind === "num" ? "#34d399" : "#38bdf8";
      const info = { label, color, x, depth };
      nodeList.push(info);
      childInfos.forEach((ci) => edges.push([info, ci]));
      return info;
    }

    layout(root, 0);
    const maxX = Math.max(1, nextX - 1);
    const maxD = Math.max(1, ...nodeList.map((n) => n.depth));
    const W = 540, H = 280, padX = 44, padY = 34;
    const sx = (v) => maxX === 0 ? W / 2 : padX + (v / maxX) * (W - padX * 2);
    const sy = (d) => padY + (d / maxD) * (H - padY * 2);

    let out = "";
    edges.forEach(([p, c]) => {
      out += `<line x1="${sx(p.x)}" y1="${sy(p.depth)}" x2="${sx(c.x)}" y2="${sy(c.depth)}" stroke="#475569" stroke-width="2"/>`;
    });
    nodeList.forEach((n) => {
      const cx = sx(n.x), cy = sy(n.depth);
      const rx = Math.max(18, n.label.length * 4.8 + 10);
      out += `<rect x="${cx - rx}" y="${cy - 14}" width="${rx * 2}" height="28" rx="14" fill="#101622" stroke="${n.color}" stroke-width="2"/>`;
      out += `<text x="${cx}" y="${cy + 4.5}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11.5" font-weight="700">${esc(n.label)}</text>`;
    });
    svg.innerHTML = out;
  }

  function renderParser() {
    const src = $("parseInput").value;
    const res = E.parseExpression(src);
    if (!res.ok) {
      $("parseStatus").textContent = "SYNTAX ERROR";
      $("parseStatus").className = "tag err";
      $("parseErr").classList.remove("hidden");
      $("parseErr").innerHTML = `<strong>Error at column ${res.error.col}:</strong> ${esc(res.error.message)}<pre class="code-block" style="margin:6px 0 0">${esc(res.source || src)}\n${esc(res.error.pointer || "^")}</pre>`;
      $("parseVal").textContent = "ERR";
      $("parseVal").className = "kpi-value err";
      $("parseRpn").textContent = "—";
      $("parsePrefix").textContent = "—";
      renderAstSvg(null);
      return;
    }
    $("parseStatus").textContent = "VALID AST";
    $("parseStatus").className = "tag ok";
    $("parseErr").classList.add("hidden");
    $("parseRpn").textContent = res.rpn;
    $("parsePrefix").textContent = res.prefix;
    renderAstSvg(res.ast);

    const env = E.parseEnvString($("parseEnv").value);
    try {
      const val = E.evalAst(res.ast, env);
      $("parseVal").textContent = Number.isInteger(val) ? String(val) : Number(val.toPrecision(10)).toString();
      $("parseVal").className = "kpi-value ok";
    } catch (e) {
      $("parseVal").textContent = "N/A";
      $("parseVal").className = "kpi-value warn";
      $("parseVal").title = e.message;
    }
  }

  $("btnParse").onclick = renderParser;
  document.querySelectorAll(".parse-pre").forEach((b) => {
    b.onclick = () => { $("parseInput").value = b.dataset.e; renderParser(); };
  });

  // LL(1) Analyzer
  let lastLL1 = null;
  function loadLL1Preset(key) {
    const p = E.LL1_PRESETS[key] || E.LL1_PRESETS.expr;
    $("ll1Grammar").value = p.grammar;
    $("ll1Input").value = p.sample;
    renderLL1();
  }

  function renderLL1() {
    const res = E.analyzeLL1($("ll1Grammar").value);
    lastLL1 = res;
    if (!res.ok) {
      $("ll1Status").textContent = "INVALID";
      $("ll1Status").className = "tag err";
      $("ll1FirstFollow").innerHTML = `<div class="callout err">${esc(res.error)}</div>`;
      $("ll1TableWrap").innerHTML = "";
      return;
    }
    $("ll1Status").textContent = res.isLL1 ? "STRICT LL(1)" : `${res.conflicts.length} CONFLICT${res.conflicts.length > 1 ? "S" : ""}`;
    $("ll1Status").className = `tag ${res.isLL1 ? "ok" : "warn"}`;

    $("ll1FirstFollow").innerHTML = `<table class="mono-table"><thead><tr><th>Non-Term</th><th>FIRST</th><th>FOLLOW</th></tr></thead><tbody>` +
      res.nonTerminals.map((nt) =>
        `<tr><td style="color:#fbbf24;font-weight:700">${esc(nt)}</td><td>{ ${[...res.first[nt]].map(esc).join(", ")} }</td><td>{ ${[...res.follow[nt]].map(esc).join(", ")} }</td></tr>`
      ).join("") + `</tbody></table>`;

    const hdr = `<tr><th>NT \\ Lookahead</th>${res.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr>`;
    const rows = res.nonTerminals.map((nt) => {
      const cells = res.cols.map((c) => {
        const list = res.table[nt][c];
        if (!list.length) return `<td class="muted">&mdash;</td>`;
        const cls = list.length > 1 ? "ll1-conflict" : "";
        return `<td class="${cls}">${list.map((p) => `${esc(p.lhs)}→${esc(p.rhs.join(" "))}`).join("<br>")}</td>`;
      }).join("");
      return `<tr><td style="color:#fbbf24;font-weight:700">${esc(nt)}</td>${cells}</tr>`;
    }).join("");
    $("ll1TableWrap").innerHTML = `<table class="mono-table"><thead>${hdr}</thead><tbody>${rows}</tbody></table>`;
    renderLL1Trace();
  }

  function renderLL1Trace() {
    const tr = E.traceLL1Parse(lastLL1, $("ll1Input").value);
    $("ll1TraceStatus").textContent = tr.accepted ? "ACCEPTED" : "REJECTED";
    $("ll1TraceStatus").className = `tag ${tr.accepted ? "ok" : "err"}`;
    $("ll1TraceBody").innerHTML = tr.steps.map((s) => {
      const color = s.status === "ok" ? "#34d399" : s.status === "err" ? "#fb7185" : s.status === "warn" ? "#fbbf24" : "#bae6fd";
      return `<tr><td>${s.step}</td><td>${esc(s.stack)}</td><td>${esc(s.input)}</td><td style="color:${color}">${esc(s.action)}</td></tr>`;
    }).join("");
  }

  $("ll1Preset").onchange = () => loadLL1Preset($("ll1Preset").value);
  $("btnAnalyzeLL1").onclick = renderLL1;
  $("btnTraceLL1").onclick = renderLL1Trace;

  /* --------------------------------------------------------------------------
     LAB 3: 3-ADDRESS CODE (TAC) & OPTIMIZATION PASSES
     -------------------------------------------------------------------------- */
  const TAC_PRESETS = {
    multi: `x = 2 * 3 + 0;\ny = a + b;\nz = (a + b) * 1 + x;\ndead = 99 * 4;\nreturn z;`,
    cse: `p = a + b;\nq = (a + b) * 1 + 0;\nr = p - p;\nunused = c * 0;\nreturn q + r;`,
    fold: `k = 2 + 3 * 4;\nm = k * 2 - 5;\nn = m / 1 + 0;\nreturn n;`
  };

  function renderTac() {
    const gen = E.generateTAC($("tacInput").value);
    if (!gen.instrs.length) {
      $("tacBefore").textContent = gen.errors.join("\n") || "(no instructions)";
      $("tacAfter").textContent = "";
      $("tacDiff").innerHTML = "";
      $("tacOptLog").textContent = "";
      $("tacStatsTag").textContent = "0 instrs";
      return;
    }
    const opts = {
      fold: $("optFold").checked,
      prop: $("optProp").checked,
      algebra: $("optAlg").checked,
      cse: $("optCse").checked,
      dce: $("optDce").checked
    };
    const opt = E.optimizeTAC(gen.instrs, opts);
    lastOptimizedTac = opt.afterLines;
    const pct = opt.beforeLines.length ? Math.round((opt.reduction / opt.beforeLines.length) * 100) : 0;
    $("tacStatsTag").textContent = `${opt.beforeLines.length} → ${opt.afterLines.length} instrs (${opt.reduction >= 0 ? `-${pct}%` : `+${-pct}%`})`;
    $("tacStatsTag").className = `tag ${opt.reduction > 0 ? "ok" : "warn"}`;

    $("tacBefore").textContent = opt.beforeLines.map((l, i) => `${String(i + 1).padStart(2, " ")}: ${l}`).join("\n");
    $("tacAfter").textContent = opt.after.map((ins, i) => `${String(i + 1).padStart(2, " ")}: ${E.formatTacInstr(ins)}${ins.note ? `   ; [${ins.note}]` : ""}`).join("\n");
    $("tacDiff").innerHTML = opt.diff.map((d) => {
      const pref = d.kind === "add" ? "+ " : d.kind === "del" ? "- " : "  ";
      return `<div class="diff-line diff-${d.kind}">${pref}${esc(d.text)}</div>`;
    }).join("");
    $("tacOptLog").innerHTML = opt.log.length
      ? opt.log.map((l) => `<div>${esc(l)}</div>`).join("")
      : `<span class="muted">No transformations triggered with current passes.</span>`;
  }

  $("btnTac").onclick = renderTac;
  ["optFold", "optProp", "optAlg", "optCse", "optDce"].forEach((id) => $(id).addEventListener("change", renderTac));
  document.querySelectorAll(".tac-pre").forEach((b) => {
    b.onclick = () => { $("tacInput").value = TAC_PRESETS[b.dataset.t] || ""; renderTac(); };
  });
  $("btnSyncToCfg").onclick = () => {
    if (!lastOptimizedTac.length) renderTac();
    $("cfgInput").value = lastOptimizedTac.join("\n");
    switchView("cfg");
    renderCfg();
    toast("Loaded optimized TAC into CFG & RegAlloc lab");
  };
  $("btnSyncToCg").onclick = () => {
    if (!lastOptimizedTac.length) renderTac();
    $("cgTacInput").value = lastOptimizedTac.join("\n");
    switchView("codegen");
    buildCodegen();
    toast("Loaded optimized TAC into Codegen & Stack VM");
  };

  /* --------------------------------------------------------------------------
     LAB 4: CFG, LIVENESS & GRAPH-COLORING REGISTER ALLOCATION
     -------------------------------------------------------------------------- */
  const REG_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#c084fc", "#fb923c", "#818cf8", "#2dd4bf", "#f472b6"];

  function drawCfgSvg(res) {
    const svg = $("cfgSvg");
    const blocks = res.blocks;
    if (!blocks.length) { svg.innerHTML = ""; return; }
    const W = 640, padY = 20;
    const cols = blocks.length <= 3 ? 1 : 2;
    const bw = cols === 1 ? 260 : 230;
    const positions = blocks.map((b, i) => {
      const h = Math.max(58, 28 + b.stmts.length * 16);
      const col = cols === 1 ? 0 : (i === 0 || i === blocks.length - 1 ? -1 : i % 2);
      let x;
      if (col === -1) x = (W - bw) / 2;
      else if (cols === 1) x = (W - bw) / 2;
      else x = col === 1 ? 48 : W - bw - 48;
      return { x, y: 0, w: bw, h };
    });

    // Stack rows neatly
    let curY = padY;
    for (let i = 0; i < blocks.length; i++) {
      if (cols === 2 && i > 0 && i < blocks.length - 1 && i % 2 === 0) {
        // share row with previous block
        positions[i].y = positions[i - 1].y;
        curY = Math.max(curY, positions[i].y + positions[i].h + 32);
      } else {
        positions[i].y = curY;
        if (cols === 2 && i > 0 && i < blocks.length - 1 && i % 2 === 1 && i + 1 < blocks.length - 1) {
          // wait for sibling
        } else {
          curY += positions[i].h + 34;
        }
      }
    }
    const H = Math.max(260, curY + 12);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    let edges = `<defs><marker id="cfgArr" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#64748b"/></marker></defs>`;
    blocks.forEach((b, i) => {
      const p1 = positions[i];
      b.succ.forEach((si) => {
        const p2 = positions[si];
        if (!p2) return;
        const x1 = p1.x + p1.w / 2, y1 = p1.y + p1.h;
        const x2 = p2.x + p2.w / 2, y2 = p2.y;
        if (si <= i) {
          // Back-edge curved to the right
          const rx = Math.max(p1.x + p1.w, p2.x + p2.w) + 52;
          edges += `<path d="M ${p1.x + p1.w} ${p1.y + p1.h / 2} C ${rx} ${p1.y + p1.h / 2}, ${rx} ${p2.y + p2.h / 2}, ${p2.x + p2.w} ${p2.y + p2.h / 2}" fill="none" stroke="#fbbf24" stroke-width="2" stroke-dasharray="5,3" marker-end="url(#cfgArr)"/>`;
        } else {
          edges += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2 - 2}" stroke="#64748b" stroke-width="2" marker-end="url(#cfgArr)"/>`;
        }
      });
    });

    let nodes = "";
    blocks.forEach((b, i) => {
      const p = positions[i];
      nodes += `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="7" fill="#101622" stroke="#38bdf8" stroke-width="1.6"/>`;
      nodes += `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="21" rx="7" fill="#162235"/>`;
      nodes += `<text x="${p.x + 10}" y="${p.y + 14.5}" fill="#7dd3fc" font-family="monospace" font-size="11" font-weight="700">${b.id}${b.label ? ` (${esc(b.label)})` : ""}</text>`;
      b.stmts.forEach((s, si) => {
        nodes += `<text x="${p.x + 10}" y="${p.y + 36 + si * 15.5}" fill="#e2e8f0" font-family="monospace" font-size="11">${esc(s.raw)}</text>`;
      });
    });
    svg.innerHTML = edges + nodes;
  }

  function drawInterferenceSvg(res) {
    const svg = $("regSvg");
    const vars = res.vars;
    const W = 460, H = 250;
    if (!vars.length) { svg.innerHTML = ""; return; }
    const cx = W / 2, cy = H / 2, r = Math.min(92, Math.max(55, vars.length * 10));
    const pos = {};
    vars.forEach((v, i) => {
      const ang = (Math.PI * 2 * i) / vars.length - Math.PI / 2;
      pos[v] = [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
    });
    let s = "";
    res.edges.forEach(([u, v]) => {
      const [x1, y1] = pos[u], [x2, y2] = pos[v];
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#475569" stroke-width="1.6"/>`;
    });
    vars.forEach((v) => {
      const [x, y] = pos[v];
      const cIdx = res.assignment[v];
      const stroke = cIdx >= 0 ? REG_COLORS[cIdx % REG_COLORS.length] : "#fb7185";
      const fill = cIdx >= 0 ? "#101622" : "rgba(251,113,133,0.2)";
      const lbl = cIdx >= 0 ? `R${cIdx}` : "SP";
      s += `<circle cx="${x}" cy="${y}" r="20" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`;
      s += `<text x="${x}" y="${y - 1}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="700">${esc(v)}</text>`;
      s += `<text x="${x}" y="${y + 11}" text-anchor="middle" fill="${stroke}" font-family="monospace" font-size="9" font-weight="700">${lbl}</text>`;
    });
    svg.innerHTML = s;
  }

  function renderCfg() {
    const k = parseInt($("cfgK").value, 10) || 3;
    const res = E.analyzeCFG($("cfgInput").value, k);
    if (!res.ok) {
      $("cfgMetaTag").textContent = "Error";
      $("cfgMetaTag").className = "tag err";
      $("cfgSvg").innerHTML = `<text x="320" y="150" text-anchor="middle" fill="#fb7185" font-family="monospace">${esc(res.error)}</text>`;
      return;
    }
    $("cfgMetaTag").textContent = `${res.blocks.length} blocks • ${res.iterations} liveness iters • ${res.spills.length} spill${res.spills.length === 1 ? "" : "s"}`;
    $("cfgMetaTag").className = `tag ${res.spills.length ? "warn" : "ok"}`;

    drawCfgSvg(res);
    drawInterferenceSvg(res);

    const fmtSet = (s) => s.size ? `{ ${[...s].sort().join(", ")} }` : "∅";
    $("cfgLiveBody").innerHTML = res.blocks.map((b) =>
      `<tr><td style="color:#7dd3fc;font-weight:700">${b.id}${b.label ? `:${esc(b.label)}` : ""}</td><td>${esc(fmtSet(b.use))}</td><td>${esc(fmtSet(b.def))}</td><td style="color:#a7f3d0">${esc(fmtSet(b.in))}</td><td style="color:#fde68a">${esc(fmtSet(b.out))}</td></tr>`
    ).join("");

    $("regTableBody").innerHTML = res.vars.map((v) => {
      const c = res.assignment[v];
      const deg = res.adj[v].size;
      const badge = c >= 0 ? `<span class="tag ok" style="color:${REG_COLORS[c % REG_COLORS.length]}">R${c}</span>` : `<span class="tag err">SPILL</span>`;
      return `<tr><td style="color:#f8fafc">${esc(v)}</td><td>${badge}</td><td>${deg}</td><td>${c >= 0 ? "Register" : "Stack slot"}</td></tr>`;
    }).join("");

    $("regOrderOut").textContent = `Kempe Select Order: ` + res.selectOrder.map((o) => `${o.v}→${o.reg}${o.optimistic ? "*" : ""}`).join("  |  ");
  }

  $("cfgPreset").onchange = () => { $("cfgInput").value = E.CFG_PRESETS[$("cfgPreset").value]; renderCfg(); };
  $("btnRunCfg").onclick = renderCfg;
  $("cfgK").onchange = renderCfg;
  $("cfgInput").value = E.CFG_PRESETS.loop;

  /* --------------------------------------------------------------------------
     LAB 5: DFA & NFA SIMULATOR + SUBSET CONSTRUCTION
     -------------------------------------------------------------------------- */
  let dfaSim = null, dfaIdx = 0, dfaTimer = null;

  function stopDfaPlay() {
    if (dfaTimer) { clearInterval(dfaTimer); dfaTimer = null; }
    $("btnDfaPlay").innerHTML = "&#9654; Play";
  }

  function initDfa() {
    stopDfaPlay();
    const key = $("dfaPreset").value;
    dfaSim = E.runDfaSimulation(key, $("dfaInput").value);
    dfaIdx = 0;
    $("dfaDesc").textContent = `${dfaSim.dfa.name} — ${dfaSim.dfa.desc}`;
    renderDfaStep();
  }

  function drawDfaSvg(sim, stepIdx) {
    const svg = $("dfaSvg");
    const dfa = sim.dfa;
    const states = Object.keys(dfa.trans);
    const curStep = sim.steps[stepIdx];
    const activeState = curStep.to;
    const activeFrom = curStep.from;
    const activeChar = curStep.char;
    const isFinal = stepIdx === sim.steps.length - 1;

    let defs = `<defs>
      <marker id="faArr" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#64748b"/></marker>
      <marker id="faArrHi" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" fill="#fbbf24"/></marker>
    </defs>`;

    // Group edges by (from, to) to merge labels
    const edgeMap = new Map();
    for (const s of states) {
      for (const ch of dfa.alphabet) {
        const tgt = dfa.trans[s][ch];
        const k = `${s}->${tgt}`;
        if (!edgeMap.has(k)) edgeMap.set(k, { from: s, to: tgt, labels: [] });
        edgeMap.get(k).labels.push(ch);
      }
    }

    let edgeSvg = "";
    const R = 25;
    for (const e of edgeMap.values()) {
      const [x1, y1] = dfa.pos[e.from];
      const [x2, y2] = dfa.pos[e.to];
      const isHi = e.from === activeFrom && e.to === activeState && e.labels.includes(activeChar);
      const stroke = isHi ? "#fbbf24" : "#475569";
      const marker = isHi ? "url(#faArrHi)" : "url(#faArr)";
      const lbl = e.labels.join(",");

      if (e.from === e.to) {
        const lx = x1, ly = y1 - R - 28;
        edgeSvg += `<path d="M ${x1 - 12} ${y1 - R + 2} C ${x1 - 24} ${y1 - R - 34}, ${x1 + 24} ${y1 - R - 34}, ${x1 + 12} ${y1 - R + 2}" fill="none" stroke="${stroke}" stroke-width="${isHi ? 2.6 : 1.7}" marker-end="${marker}"/>`;
        edgeSvg += `<text x="${lx}" y="${ly}" text-anchor="middle" fill="${isHi ? "#fef3c7" : "#94a3b8"}" font-family="monospace" font-size="11" font-weight="700">${lbl}</text>`;
      } else {
        const dx = x2 - x1, dy = y2 - y1;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist, uy = dy / dist;
        const reverseExists = edgeMap.has(`${e.to}->${e.from}`);
        const curve = reverseExists ? 28 : 0;
        const nx = -uy * curve, ny = ux * curve;
        const sx = x1 + ux * R, sy = y1 + uy * R;
        const ex = x2 - ux * (R + 2), ey = y2 - uy * (R + 2);
        const mx = (x1 + x2) / 2 + nx, my = (y1 + y2) / 2 + ny;
        edgeSvg += `<path d="M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}" fill="none" stroke="${stroke}" stroke-width="${isHi ? 2.6 : 1.7}" marker-end="${marker}"/>`;
        const tx = (sx + 2 * mx + ex) / 4;
        const ty = (sy + 2 * my + ey) / 4 - 5;
        edgeSvg += `<text x="${tx}" y="${ty}" text-anchor="middle" fill="${isHi ? "#fef3c7" : "#cbd5e1"}" font-family="monospace" font-size="11" font-weight="700">${lbl}</text>`;
      }
    }

    // Start arrow
    const [stX, stY] = dfa.pos[dfa.start];
    edgeSvg += `<line x1="${stX - 58}" y1="${stY}" x2="${stX - R - 4}" y2="${stY}" stroke="#34d399" stroke-width="2" marker-end="url(#faArr)"/>`;

    let nodeSvg = "";
    for (const s of states) {
      const [x, y] = dfa.pos[s];
      const isAcc = dfa.accept.includes(s);
      const isCur = s === activeState;
      const stroke = isCur ? (isFinal ? (isAcc ? "#34d399" : "#fb7185") : "#fbbf24") : "#38bdf8";
      const fill = isCur ? (isFinal ? (isAcc ? "#064e3b" : "#4c0519") : "#422006") : "#101622";
      if (isAcc) nodeSvg += `<circle cx="${x}" cy="${y}" r="${R + 5}" fill="none" stroke="${stroke}" stroke-width="1.5"/>`;
      nodeSvg += `<circle cx="${x}" cy="${y}" r="${R}" fill="${fill}" stroke="${stroke}" stroke-width="${isCur ? 3 : 2}"/>`;
      nodeSvg += `<text x="${x}" y="${y + 4}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="700">${esc(s)}</text>`;
    }

    svg.innerHTML = defs + edgeSvg + nodeSvg;
  }

  function renderDfaStep() {
    if (!dfaSim) return;
    const isFinal = dfaIdx >= dfaSim.steps.length - 1;
    const cur = dfaSim.steps[dfaIdx];
    const tag = $("dfaTag");
    if (isFinal) {
      tag.textContent = dfaSim.accepted ? `ACCEPTED @ ${dfaSim.finalState}` : `REJECTED @ ${dfaSim.finalState}`;
      tag.className = `tag ${dfaSim.accepted ? "ok" : "err"}`;
    } else {
      tag.textContent = `Step ${dfaIdx}/${dfaSim.steps.length - 1} • State ${cur.to}`;
      tag.className = "tag warn";
    }

    const chars = dfaSim.input.split("");
    $("dfaTapeStrip").innerHTML = chars.length
      ? chars.map((c, i) => `<div class="tape-cell${i < cur.index ? " done" : ""}${i === cur.index ? " head" : ""}"><span>${c}</span><span class="tape-idx">${i}</span></div>`).join("")
      : `<span class="small muted">ε (empty string)</span>`;

    drawDfaSvg(dfaSim, dfaIdx);
    $("dfaTraceBody").innerHTML = dfaSim.steps.map((s, i) =>
      `<tr class="${i === dfaIdx ? "row-active" : ""}"><td>${s.step}</td><td>${s.from || "—"}</td><td>${s.char || "start"}</td><td style="color:#7dd3fc">${s.to}</td><td class="muted">${s.remaining || "ε"}</td></tr>`
    ).join("");
  }

  function renderNfaSubset() {
    const res = E.subsetConstruction($("nfaPreset").value);
    const cols = res.nfa.alphabet;
    $("nfaTableWrap").innerHTML = `<table class="mono-table"><thead><tr><th>DFA State</th><th>NFA Subset</th>${cols.map((c) => `<th>on '${c}'</th>`).join("")}<th>Accept?</th></tr></thead><tbody>` +
      res.states.map((st) =>
        `<tr><td style="color:#7dd3fc;font-weight:700">${st.id}</td><td>${esc(st.label)}</td>${cols.map((c) => `<td>${st.trans[c]}</td>`).join("")}<td>${st.accept ? `<span class="tag ok">YES</span>` : `<span class="muted">no</span>`}</td></tr>`
      ).join("") + `</tbody></table>`;
    $("nfaSteps").innerHTML = res.steps.map((l) => `<div>${esc(l)}</div>`).join("");
  }

  $("dfaPreset").onchange = () => {
    $("dfaInput").value = E.DFA_PRESETS[$("dfaPreset").value].defaultInput;
    initDfa();
  };
  $("dfaInput").oninput = initDfa;
  $("btnDfaReset").onclick = initDfa;
  $("btnDfaStep").onclick = () => {
    stopDfaPlay();
    if (!dfaSim) initDfa();
    if (dfaIdx < dfaSim.steps.length - 1) { dfaIdx++; renderDfaStep(); }
  };
  $("btnDfaPlay").onclick = () => {
    if (dfaTimer) { stopDfaPlay(); return; }
    if (!dfaSim || dfaIdx >= dfaSim.steps.length - 1) { dfaIdx = 0; renderDfaStep(); }
    $("btnDfaPlay").textContent = "Pause";
    dfaTimer = setInterval(() => {
      if (dfaIdx < dfaSim.steps.length - 1) { dfaIdx++; renderDfaStep(); }
      else stopDfaPlay();
    }, 480);
  };
  $("nfaPreset").onchange = renderNfaSubset;

  /* --------------------------------------------------------------------------
     LAB 6: PUSHDOWN AUTOMATON (PDA) LAB
     -------------------------------------------------------------------------- */
  let pdaSim = null, pdaIdx = 0, pdaTimer = null;

  function stopPdaPlay() {
    if (pdaTimer) { clearInterval(pdaTimer); pdaTimer = null; }
    $("btnPdaPlay").innerHTML = "&#9654; Play";
  }

  function initPda() {
    stopPdaPlay();
    const key = $("pdaPreset").value;
    $("pdaHint").textContent = E.PDA_PRESETS[key].alphabetHint;
    pdaSim = E.runPdaSimulation(key, $("pdaInput").value);
    pdaIdx = 0;
    renderPdaStep();
  }

  function renderPdaStep() {
    if (!pdaSim) return;
    const cur = pdaSim.steps[pdaIdx];
    const isFinal = pdaIdx >= pdaSim.steps.length - 1;
    const tag = $("pdaTag");
    if (isFinal) {
      tag.textContent = pdaSim.accepted ? "ACCEPTED" : "REJECTED";
      tag.className = `tag ${pdaSim.accepted ? "ok" : "err"}`;
      $("pdaReason").className = `callout mb-12 ${pdaSim.accepted ? "ok" : "err"}`;
      $("pdaReason").innerHTML = `<strong>${pdaSim.accepted ? "Accepted:" : "Rejected:"}</strong> ${esc(pdaSim.reason)}`;
    } else {
      tag.textContent = `Step ${pdaIdx}/${pdaSim.steps.length - 1} • ${cur.state}`;
      tag.className = "tag warn";
      $("pdaReason").className = "callout mb-12";
      $("pdaReason").innerHTML = `<strong>Active Transition:</strong> <code>${esc(cur.rule)}</code>`;
    }

    const chars = pdaSim.input.split("");
    $("pdaTapeStrip").innerHTML = chars.length
      ? chars.map((c, i) => `<div class="tape-cell${i < cur.index ? " done" : ""}${i === cur.index ? " head" : ""}"><span>${esc(c)}</span><span class="tape-idx">${i}</span></div>`).join("")
      : `<span class="small muted">ε (empty string)</span>`;

    $("pdaStackCol").innerHTML = cur.stack.map((sym, i) => {
      const cls = i === 0 ? "base" : (i === cur.stack.length - 1 ? "top" : "");
      return `<div class="stack-item ${cls}">${esc(sym)}${i === cur.stack.length - 1 ? " ←" : ""}</div>`;
    }).join("");

    $("pdaTraceBody").innerHTML = pdaSim.steps.map((s, i) =>
      `<tr class="${i === pdaIdx ? "row-active" : ""}"><td>${s.step}</td><td style="color:#c084fc">${esc(s.state)}</td><td>${esc(s.char)}</td><td class="muted">${esc(s.remaining || "ε")}</td><td>${esc(s.rule)}</td></tr>`
    ).join("");
  }

  $("pdaPreset").onchange = () => {
    $("pdaInput").value = E.PDA_PRESETS[$("pdaPreset").value].defaultInput;
    initPda();
  };
  $("pdaInput").oninput = initPda;
  $("btnPdaReset").onclick = initPda;
  $("btnPdaStep").onclick = () => {
    stopPdaPlay();
    if (!pdaSim) initPda();
    if (pdaIdx < pdaSim.steps.length - 1) { pdaIdx++; renderPdaStep(); }
  };
  $("btnPdaPlay").onclick = () => {
    if (pdaTimer) { stopPdaPlay(); return; }
    if (!pdaSim || pdaIdx >= pdaSim.steps.length - 1) { pdaIdx = 0; renderPdaStep(); }
    $("btnPdaPlay").textContent = "Pause";
    pdaTimer = setInterval(() => {
      if (pdaIdx < pdaSim.steps.length - 1) { pdaIdx++; renderPdaStep(); }
      else stopPdaPlay();
    }, 480);
  };

  /* --------------------------------------------------------------------------
     LAB 7: TURING MACHINE STUDIO
     -------------------------------------------------------------------------- */
  let tm = null, tmTimer = null;

  function stopTmPlay() {
    if (tmTimer) { clearInterval(tmTimer); tmTimer = null; }
    $("btnTmPlay").innerHTML = "&#9654; Run";
  }

  function initTm() {
    stopTmPlay();
    const key = $("tmPreset").value;
    tm = E.createTmMachine(key, $("tmInput").value);
    $("tmDesc").textContent = `${tm.prog.name} — ${tm.prog.desc}`;
    renderTm();
  }

  function renderTm() {
    if (!tm) return;
    $("tmStateTag").textContent = `State: ${tm.state}`;
    $("tmStepsTag").textContent = `Steps: ${tm.steps}`;
    $("tmStatusTag").textContent = tm.status;
    $("tmStatusTag").className = `tag ${tm.status === "REJECT" || tm.status === "LIMIT" ? "err" : tm.halted ? "ok" : "warn"}`;

    $("tmTapeStrip").innerHTML = tm.tape.map((ch, i) =>
      `<div class="tape-cell${i === tm.head ? " head" : ""}"><span>${ch === E.TM_BLANK ? "␣" : esc(ch)}</span><span class="tape-idx">${i}</span></div>`
    ).join("");

    $("tmRuleBody").innerHTML = tm.prog.rules.map((r, i) =>
      `<tr class="${i === tm.lastRuleIdx ? "row-active" : ""}"><td>${esc(r.state)}</td><td>${r.read === "_" ? "␣" : esc(r.read)}</td><td>${r.write === "_" ? "␣" : esc(r.write)}</td><td>${r.move}</td><td style="color:#7dd3fc">${esc(r.next)}</td></tr>`
    ).join("");

    const logEl = $("tmLog");
    logEl.innerHTML = tm.log.slice(-60).map((l) => `<div>${esc(l)}</div>`).join("");
    logEl.scrollTop = logEl.scrollHeight;
  }

  $("tmPreset").onchange = () => {
    $("tmInput").value = E.TM_PROGRAMS[$("tmPreset").value].defaultInput;
    initTm();
  };
  $("btnTmReset").onclick = initTm;
  $("btnTmStep").onclick = () => { stopTmPlay(); if (!tm) initTm(); E.stepTm(tm); renderTm(); };
  $("btnTmPlay").onclick = () => {
    if (tmTimer) { stopTmPlay(); return; }
    if (!tm || tm.halted) initTm();
    $("btnTmPlay").textContent = "Pause";
    const ms = parseInt($("tmSpeed").value, 10) || 220;
    tmTimer = setInterval(() => {
      if (tm.halted) { stopTmPlay(); return; }
      E.stepTm(tm);
      renderTm();
    }, ms);
  };
  $("btnTmRunAll").onclick = () => {
    stopTmPlay();
    if (!tm || tm.halted) initTm();
    let guard = 0;
    while (!tm.halted && guard++ < 500) E.stepTm(tm);
    renderTm();
  };

  /* --------------------------------------------------------------------------
     LAB 8: CODEGEN, STACK VM, CHOMSKY & COMPLEXITY
     -------------------------------------------------------------------------- */
  let cgBytecode = [], vmResult = null, vmStepIdx = 0;

  function buildCodegen() {
    const gen = E.generateTAC($("cgTacInput").value);
    const tgt = E.lowerTacToTargets(gen.instrs);
    cgBytecode = tgt.bytecode;
    $("cgAsmOut").textContent = tgt.asm.join("\n") || "; (empty)";
    $("cgVmOut").textContent = tgt.bytecode.map((l, i) => `${String(i).padStart(2, "0")}: ${l}`).join("\n");
    const env = E.parseEnvString($("cgEnv").value);
    vmResult = E.runStackVM(cgBytecode, env);
    vmStepIdx = vmResult.trace.length ? vmResult.trace.length - 1 : 0;
    renderVmStep();
  }

  function renderVmStep() {
    if (!vmResult || !vmResult.trace.length) {
      $("vmTraceBody").innerHTML = "";
      $("vmStackStrip").innerHTML = "";
      $("vmMemOut").textContent = "—";
      $("vmTag").textContent = "Empty";
      return;
    }
    const idx = Math.max(0, Math.min(vmResult.trace.length - 1, vmStepIdx));
    const cur = vmResult.trace[idx];
    const done = idx === vmResult.trace.length - 1;
    $("vmTag").textContent = vmResult.error ? "ERROR" : (done ? `Returned: ${vmResult.returnVal}` : `Step ${idx + 1}/${vmResult.trace.length}`);
    $("vmTag").className = `tag ${vmResult.error ? "err" : done ? "ok" : "warn"}`;

    $("vmTraceBody").innerHTML = vmResult.trace.map((t, i) =>
      `<tr class="${i === idx ? "row-active" : ""}"><td>${t.pc}</td><td>${esc(t.instr)}</td><td class="muted">[${t.stack.join(", ")}]</td><td>${esc(t.note)}</td></tr>`
    ).join("");

    $("vmStackStrip").innerHTML = cur.stack.length
      ? cur.stack.map((v, i) => `<div class="stack-item${i === cur.stack.length - 1 ? " top" : ""}">${esc(v)}</div>`).join("")
      : `<span class="small muted">(empty stack)</span>`;

    $("vmMemOut").innerHTML = vmResult.error
      ? `<span class="text-err">${esc(vmResult.error)}</span>`
      : `<strong>Final Mem:</strong> ` + Object.entries(vmResult.mem).map(([k, v]) => `<code>${esc(k)}=${esc(v)}</code>`).join(" ");
  }

  $("btnCgBuild").onclick = buildCodegen;
  $("btnSyncFromTac").onclick = () => {
    if (!lastOptimizedTac.length) renderTac();
    $("cgTacInput").value = lastOptimizedTac.join("\n");
    buildCodegen();
    toast("Synced optimized TAC from Lab 3");
  };
  $("btnVmReset").onclick = () => { vmStepIdx = 0; renderVmStep(); };
  $("btnVmStep").onclick = () => {
    if (!vmResult) buildCodegen();
    if (vmStepIdx < vmResult.trace.length - 1) vmStepIdx++;
    renderVmStep();
  };
  $("btnVmRun").onclick = () => {
    if (!vmResult) buildCodegen();
    vmStepIdx = Math.max(0, vmResult.trace.length - 1);
    renderVmStep();
  };

  function renderTheoryExplorer() {
    $("chomskyCards").innerHTML = E.CHOMSKY_LEVELS.map((c) => `
      <div class="card chomsky-card" style="border-top-color:${c.color}">
        <div class="card-head"><span>${esc(c.type)}</span><span class="tag" style="color:${c.color}">${esc(c.name.split(" ")[0])}</span></div>
        <div class="card-body small">
          <div style="font-weight:700;color:#f8fafc;margin-bottom:4px">${esc(c.name)}</div>
          <div class="mb-8"><span class="muted">Automaton:</span> ${esc(c.automaton)}</div>
          <div class="mb-8"><span class="muted">Rule:</span> <code>${esc(c.grammar)}</code></div>
          <div class="mb-8"><span class="muted">Memory:</span> ${esc(c.memory)}</div>
          <div class="mb-8"><span class="muted">Examples:</span> ${esc(c.examples)}</div>
          <div class="muted">${esc(c.decidable)}</div>
        </div>
      </div>`).join("");

    // Complexity inclusion SVG
    $("compSvg").innerHTML = `
      <ellipse cx="180" cy="125" rx="166" ry="112" fill="rgba(251,113,133,0.08)" stroke="#fb7185" stroke-width="1.8" stroke-dasharray="6,4"/>
      <text x="180" y="30" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="11" font-weight="700">Undecidable (Halting, Rice's Thm)</text>
      <ellipse cx="180" cy="134" rx="138" ry="86" fill="rgba(192,132,252,0.08)" stroke="#c084fc" stroke-width="1.8"/>
      <text x="180" y="64" text-anchor="middle" fill="#e9d5ff" font-family="monospace" font-size="10.5" font-weight="700">RE / Semi-Decidable (A_TM)</text>
      <ellipse cx="180" cy="142" rx="110" ry="64" fill="rgba(129,140,248,0.1)" stroke="#818cf8" stroke-width="1.8"/>
      <text x="180" y="94" text-anchor="middle" fill="#c7d2fe" font-family="monospace" font-size="10.5" font-weight="700">Decidable (Recursive)</text>
      <ellipse cx="176" cy="152" rx="80" ry="43" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="2"/>
      <text x="176" y="124" text-anchor="middle" fill="#7dd3fc" font-family="monospace" font-size="10.5" font-weight="700">NP</text>
      <ellipse cx="145" cy="160" rx="34" ry="22" fill="rgba(52,211,153,0.2)" stroke="#34d399" stroke-width="2"/>
      <text x="145" y="164" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="11" font-weight="700">P</text>
      <ellipse cx="215" cy="160" rx="31" ry="20" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" stroke-width="2"/>
      <text x="215" y="164" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="10.5" font-weight="700">NP-C</text>`;

    let selComp = "P";
    const paintComp = () => {
      $("compCards").innerHTML = E.COMPLEXITY_CLASSES.map((cc) =>
        `<div class="card comp-card${cc.id === selComp ? " active" : ""}" data-id="${cc.id}" style="padding:9px 11px;border-left:3px solid ${cc.color}">` +
        `<div class="mono small" style="color:${cc.color};font-weight:700">${esc(cc.id)}</div><div class="small" style="color:#f8fafc">${esc(cc.title.split("—")[1] || cc.title)}</div></div>`
      ).join("");
      const active = E.COMPLEXITY_CLASSES.find((x) => x.id === selComp) || E.COMPLEXITY_CLASSES[0];
      $("compDetail").innerHTML = `<strong>${esc(active.title)}:</strong> ${esc(active.summary)}<br><span class="muted small">Examples: ${esc(active.examples)}</span>`;
      $("compCards").querySelectorAll(".comp-card").forEach((el) => {
        el.onclick = () => { selComp = el.dataset.id; paintComp(); };
      });
    };
    paintComp();
  }

  /* --------------------------------------------------------------------------
     TUTORIAL MODAL (18 Lessons, localStorage persisted)
     -------------------------------------------------------------------------- */
  const TUT_KEY = "cmp_studio_v2_done";
  let tutIdx = 0;
  const tutDone = new Set(JSON.parse(localStorage.getItem(TUT_KEY) || "[]"));

  function saveTut() { localStorage.setItem(TUT_KEY, JSON.stringify([...tutDone])); }

  function renderTut(i = tutIdx) {
    tutIdx = Math.max(0, Math.min(LESSONS.length - 1, i));
    const l = LESSONS[tutIdx];
    const pct = Math.round((tutDone.size / LESSONS.length) * 100);
    $("tutProgFill").style.width = `${pct}%`;
    $("tutProgPct").textContent = `${pct}% (${tutDone.size}/${LESSONS.length})`;
    $("tutProgress").textContent = `${tutIdx + 1} / ${LESSONS.length}`;

    $("tutSidebar").innerHTML = LESSONS.map((x, k) =>
      `<button class="tut-nav-item${k === tutIdx ? " active" : ""}" data-i="${k}">` +
      `<span class="tut-nav-title">${esc(x.title)}${tutDone.has(k) ? '<span class="tut-done-dot">&#10003;</span>' : ""}</span>` +
      `<span class="tut-nav-badge">${esc(x.level)} &bull; ${esc(x.badge)}</span></button>`
    ).join("");

    $("tutContent").innerHTML =
      `<div class="row-gap"><span class="tag">${esc(l.level)}</span><span class="tag indigo">${esc(l.badge)}</span></div>` +
      `<h3>${esc(l.title)}</h3>${l.html}` +
      `<div class="tut-done-bar">` +
      `<label class="opt-chk"><input id="chkTutDone" type="checkbox"${tutDone.has(tutIdx) ? " checked" : ""} /> Mark lesson complete</label>` +
      `<button id="btnTutOpenLab" class="btn btn-accent btn-xs">${esc(l.labLabel || "Open Live Lab")} &rarr;</button>` +
      `</div>`;

    $("chkTutDone").onchange = (ev) => {
      if (ev.target.checked) tutDone.add(tutIdx); else tutDone.delete(tutIdx);
      saveTut();
      renderTut(tutIdx);
    };
    $("btnTutOpenLab").onclick = () => {
      $("tutModal").classList.add("hidden");
      switchView(l.labView);
    };
    $("tutSidebar").querySelectorAll(".tut-nav-item").forEach((b) => {
      b.onclick = () => renderTut(Number(b.dataset.i));
    });
  }

  $("btnTutorial").onclick = () => { $("tutModal").classList.remove("hidden"); renderTut(); };
  $("btnCloseTut").onclick = () => $("tutModal").classList.add("hidden");
  $("btnTutPrev").onclick = () => renderTut(tutIdx - 1);
  $("btnTutNext").onclick = () => renderTut(tutIdx + 1);
  $("btnResetTut").onclick = () => { tutDone.clear(); localStorage.removeItem(TUT_KEY); renderTut(0); toast("Tutorial progress reset", "warn"); };

  /* --------------------------------------------------------------------------
     REFERENCE MODAL (Searchable)
     -------------------------------------------------------------------------- */
  const REF_CATS = [
    ["all", "All"], ["pipeline", "Pipeline"], ["tokens", "Tokens"], ["ast", "AST/CST"],
    ["opt", "Optimizations"], ["ll1", "FIRST/FOLLOW"], ["parsing", "LL vs LR"], ["theory", "Automata/Chomsky"]
  ];
  let refCat = "all";

  function renderRef() {
    $("refCats").innerHTML = REF_CATS.map(([k, lbl]) =>
      `<button class="subtab-btn${refCat === k ? " active" : ""}" data-cat="${k}">${lbl}</button>`
    ).join("");
    $("refCats").querySelectorAll("button").forEach((b) => {
      b.onclick = () => { refCat = b.dataset.cat; renderRef(); };
    });

    const q = $("refSearch").value.trim().toLowerCase();
    const items = REF.filter((r) =>
      (refCat === "all" || r.cat === refCat) &&
      (!q || `${r.group} ${r.syntax} ${r.desc} ${r.tag}`.toLowerCase().includes(q))
    );
    const groups = new Map();
    items.forEach((it) => {
      if (!groups.has(it.group)) groups.set(it.group, []);
      groups.get(it.group).push(it);
    });
    $("refBody").innerHTML = groups.size
      ? [...groups.entries()].map(([g, list]) =>
          `<div><h4 class="ref-section-title">${esc(g)}</h4><table class="mono-table"><tbody>` +
          list.map((x) => `<tr><td style="width:240px;color:#7dd3fc;font-weight:600">${esc(x.syntax)}</td><td>${esc(x.desc)}</td><td style="width:90px;text-align:right"><span class="tag">${esc(x.tag)}</span></td></tr>`).join("") +
          `</tbody></table></div>`
        ).join("")
      : `<div class="muted small">No reference items match "${esc(q)}".</div>`;
  }

  $("btnReference").onclick = () => { $("refModal").classList.remove("hidden"); renderRef(); $("refSearch").focus(); };
  $("btnCloseRef").onclick = () => $("refModal").classList.add("hidden");
  $("refSearch").oninput = renderRef;

  /* --------------------------------------------------------------------------
     COMMAND PALETTE (Ctrl+K)
     -------------------------------------------------------------------------- */
  const PAL_ITEMS = [
    ...VIEW_ORDER.map((v, i) => ({ cat: `Lab ${i + 1}`, label: document.querySelector(`.nav-item[data-view="${v}"] .nav-label`).textContent, run: () => switchView(v) })),
    { cat: "Modal", label: "Open Tutorial (18 Lessons)", run: () => { $("tutModal").classList.remove("hidden"); renderTut(); } },
    { cat: "Modal", label: "Open Searchable Reference", run: () => { $("refModal").classList.remove("hidden"); renderRef(); } },
    { cat: "Preset", label: "Lexer: Error demo", run: () => { switchView("lexer"); $("lexInput").value = LEX_PRESETS.err; renderLexer(); } },
    { cat: "Preset", label: "LL(1): Arithmetic grammar", run: () => { switchView("parser"); $("ll1Preset").value = "expr"; loadLL1Preset("expr"); } },
    { cat: "Preset", label: "LL(1): Ambiguous if/else conflict", run: () => { switchView("parser"); $("ll1Preset").value = "ambig"; loadLL1Preset("ambig"); } },
    { cat: "Preset", label: "CFG: Register spill demo (K=3)", run: () => { switchView("cfg"); $("cfgPreset").value = "spill"; $("cfgInput").value = E.CFG_PRESETS.spill; renderCfg(); } },
    { cat: "Preset", label: "DFA: Binary divisible by 3", run: () => { switchView("dfa"); $("dfaPreset").value = "mod3"; $("dfaInput").value = "110"; initDfa(); } },
    { cat: "Preset", label: "PDA: Balanced parentheses () / []", run: () => { switchView("pda"); $("pdaPreset").value = "parens"; $("pdaInput").value = "(()[()])"; initPda(); } },
    { cat: "Preset", label: "TM: 0ⁿ 1ⁿ Recognizer", run: () => { switchView("turing"); $("tmPreset").value = "0n1n"; $("tmInput").value = "000111"; initTm(); } },
    { cat: "Preset", label: "TM: Binary Palindrome Checker", run: () => { switchView("turing"); $("tmPreset").value = "pal"; $("tmInput").value = "1001001"; initTm(); } },
    ...LESSONS.map((l, k) => ({ cat: "Lesson", label: l.title, run: () => { $("tutModal").classList.remove("hidden"); renderTut(k); } }))
  ];

  function openPalette() {
    $("palModal").classList.remove("hidden");
    $("palInput").value = "";
    renderPalette();
    $("palInput").focus();
  }

  function renderPalette() {
    const q = $("palInput").value.trim().toLowerCase();
    const list = PAL_ITEMS.filter((it) => !q || `${it.cat} ${it.label}`.toLowerCase().includes(q)).slice(0, 24);
    $("palList").innerHTML = list.map((it, i) =>
      `<button class="pal-item${i === 0 ? " active" : ""}" data-i="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`
    ).join("") || `<div class="muted small" style="padding:10px">No matches</div>`;
    $("palList").querySelectorAll(".pal-item").forEach((b) => {
      b.onclick = () => { $("palModal").classList.add("hidden"); list[Number(b.dataset.i)].run(); };
    });
  }

  $("btnPalette").onclick = openPalette;
  $("btnClosePal").onclick = () => $("palModal").classList.add("hidden");
  $("palInput").oninput = renderPalette;
  $("palInput").onkeydown = (e) => {
    if (e.key === "Enter") {
      const first = $("palList").querySelector(".pal-item");
      if (first) first.click();
    }
  };

  /* --------------------------------------------------------------------------
     GLOBAL KEYBOARD SHORTCUTS (1-8, Ctrl+K, Esc) & BACKDROP CLOSE
     -------------------------------------------------------------------------- */
  ["tutModal", "refModal", "palModal"].forEach((id) => {
    $(id).addEventListener("click", (e) => { if (e.target.id === id) $(id).classList.add("hidden"); });
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openPalette();
      return;
    }
    if (e.key === "Escape") {
      ["tutModal", "refModal", "palModal"].forEach((id) => $(id).classList.add("hidden"));
      return;
    }
    const tag = (document.activeElement && document.activeElement.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.key >= "1" && e.key <= "8" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      switchView(VIEW_ORDER[Number(e.key) - 1]);
    }
  });

  /* --------------------------------------------------------------------------
     INITIAL BOOT
     -------------------------------------------------------------------------- */
  renderLexer();
  renderRegex();
  renderParser();
  loadLL1Preset("expr");
  renderTac();
  renderCfg();
  initDfa();
  renderNfaSubset();
  initPda();
  initTm();
  buildCodegen();
  renderTheoryExplorer();
})();
