/* ============================================================================
   AppSec & Defensive CTF Studio — UI Wiring, Live Test Suites & Modals
   100% offline, deterministic, non-executing previews via textContent.
   ============================================================================ */
(function () {
  "use strict";

  const E = window.CTFEngines;
  const TUTORIAL = window.CTF_TUTORIAL || [];
  const REFERENCE = window.CTF_REFERENCE || [];

  const STORE_STATE = "ctf_studio_state_v1";
  const STORE_TUT = "ctf_studio_tut_v1";

  const LABS = [
    { id: "sqli", num: "1", short: "SQLi", name: "SQLi Defense" },
    { id: "xss",  num: "2", short: "XSS",  name: "XSS 4-Context" },
    { id: "jwt",  num: "3", short: "JWT",  name: "JWT Audit" },
    { id: "path", num: "4", short: "Path", name: "Path Traversal" },
    { id: "ssrf", num: "5", short: "SSRF", name: "SSRF Guard" },
    { id: "idor", num: "6", short: "IDOR", name: "IDOR / RBAC" },
    { id: "cors", num: "7", short: "CORS", name: "CORS / CSRF" },
    { id: "cmdi", num: "8", short: "CMDi", name: "Command Injection" }
  ];

  const VULN_DEFAULTS = {
    sqli: { mode: "concat" },
    xss:  { html: "none", attr: "none", js: "none", href: "none" },
    jwt:  { allowlistAlg: false, verifySignature: false, rejectWeakSecret: false, checkExp: false, checkAudIss: false },
    path: { mode: "vulnerable" },
    ssrf: { mode: "weak" },
    idor: { requireAuth: false, checkOwnership: false, checkAdminRole: false, ignoreClientRole: false },
    cors: { corsPolicy: "reflect", credentials: true, sameSite: "None", csrfToken: false },
    cmdi: { mode: "shellConcat" }
  };

  const PATCH_DEFAULTS = {
    sqli: { mode: "param" },
    xss:  { html: "htmlStrict", attr: "htmlStrict", js: "jsEscape", href: "urlAllowlist" },
    jwt:  { allowlistAlg: true, verifySignature: true, rejectWeakSecret: true, checkExp: true, checkAudIss: true },
    path: { mode: "canonical" },
    ssrf: { mode: "strict" },
    idor: { requireAuth: true, checkOwnership: true, checkAdminRole: true, ignoreClientRole: true },
    cors: { corsPolicy: "exact", credentials: true, sameSite: "Lax", csrfToken: true },
    cmdi: { mode: "safeArgv" }
  };

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function $(id) { return document.getElementById(id); }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }
  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  let state = (function () {
    const saved = loadJson(STORE_STATE, null);
    const base = clone(VULN_DEFAULTS);
    if (saved && typeof saved === "object") {
      LABS.forEach(function (lab) {
        if (saved[lab.id] && typeof saved[lab.id] === "object") {
          Object.assign(base[lab.id], saved[lab.id]);
        }
      });
    }
    return base;
  })();

  let activeView = "sqli";
  let jwtSampleId = "alg_none";
  let tutIndex = 0;
  let tutDone = loadJson(STORE_TUT, {});
  if (!tutDone || typeof tutDone !== "object") tutDone = {};
  let refCategory = "all";
  let palItems = [];
  let palActive = 0;
  const latestResults = {};

  function persistState() { saveJson(STORE_STATE, state); }

  /* ── Toasts ────────────────────────────────────────────────────────────── */
  function toast(msg, kind) {
    const wrap = $("toastWrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast" + (kind ? " " + kind : "");
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2800);
  }

  /* ── Shared Test Suite & Scorecard Rendering ──────────────────────────── */
  function statusFor(res) {
    if (res.allPassed) return "patched";
    if (res.secPassed > 0) return "partial";
    return "vuln";
  }

  function renderTestSuite(labId, res) {
    latestResults[labId] = res;
    const st = statusFor(res);

    const badge = $("status-" + labId);
    if (badge) {
      badge.className = "status-badge " + (st === "patched" ? "" : (st === "partial" ? "warn" : "err"));
      badge.textContent = st === "patched" ? "PATCHED" : (st === "partial" ? "PARTIAL" : "VULNERABLE");
    }

    const dot = $("navDot-" + labId);
    if (dot) dot.className = "nav-status" + (st === "patched" ? " patched" : (st === "partial" ? " partial" : ""));

    const summary = $("summary-" + labId);
    if (summary) {
      summary.textContent = "";
      const totalTag = document.createElement("span");
      totalTag.className = "tag " + (res.allPassed ? "ok" : (res.secPassed > 0 ? "warn" : "err"));
      totalTag.textContent = res.passed + " / " + res.total + " PASS";
      const funcTag = document.createElement("span");
      funcTag.className = "tag " + (res.funcPassed === res.funcTotal ? "ok" : "err");
      funcTag.textContent = "FUNC " + res.funcPassed + "/" + res.funcTotal;
      const secTag = document.createElement("span");
      secTag.className = "tag " + (res.secPassed === res.secTotal ? "ok" : (res.secPassed > 0 ? "warn" : "err"));
      secTag.textContent = "SEC " + res.secPassed + "/" + res.secTotal;
      summary.appendChild(totalTag);
      summary.appendChild(funcTag);
      summary.appendChild(secTag);
    }

    const list = $("tests-" + labId);
    if (list) {
      list.textContent = "";
      res.results.forEach(function (t) {
        const row = document.createElement("div");
        row.className = "test-row " + (t.pass ? "pass" : "fail");

        const b = document.createElement("span");
        b.className = "test-badge " + (t.pass ? "pass" : "fail");
        b.textContent = t.pass ? "PASS" : "FAIL";

        const k = document.createElement("span");
        k.className = "test-kind";
        k.textContent = t.kind === "func" ? "FUNC" : "SEC";

        const body = document.createElement("div");
        const lbl = document.createElement("div");
        lbl.className = "test-label";
        lbl.textContent = t.label;
        const det = document.createElement("div");
        det.className = "test-detail";
        det.textContent = t.detail;
        body.appendChild(lbl);
        body.appendChild(det);

        row.appendChild(b);
        row.appendChild(k);
        row.appendChild(body);
        list.appendChild(row);
      });
    }

    updateScorecard();
  }

  function updateScorecard() {
    let patchedCount = 0;
    const pillsWrap = $("scorecardPills");
    if (pillsWrap) pillsWrap.textContent = "";

    LABS.forEach(function (lab) {
      const res = latestResults[lab.id];
      const st = res ? statusFor(res) : "vuln";
      if (st === "patched") patchedCount++;

      if (pillsWrap) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sc-pill" + (st === "patched" ? " patched" : (st === "partial" ? " partial" : "")) + (lab.id === activeView ? " current" : "");
        const dot = document.createElement("span");
        dot.className = "sc-dot";
        const txt = document.createElement("span");
        txt.textContent = lab.num + " " + lab.short;
        btn.appendChild(dot);
        btn.appendChild(txt);
        btn.addEventListener("click", function () { switchView(lab.id); });
        pillsWrap.appendChild(btn);
      }
    });

    const pct = Math.round((patchedCount / LABS.length) * 100);
    const countText = patchedCount + " / " + LABS.length + " Labs Patched";
    const scText = $("scorecardText");
    if (scText) {
      scText.textContent = countText;
      scText.className = "scorecard-count" + (patchedCount === LABS.length ? " all" : "");
    }
    const scFill = $("scorecardFill");
    if (scFill) scFill.style.width = pct + "%";
    const scSub = $("scorecardSub");
    if (scSub) {
      scSub.textContent = patchedCount === LABS.length
        ? "All 8 defensive labs verified! Every functional & security test passes."
        : "Configure each lab so all functional & security tests pass (saved in localStorage).";
    }
    const topBadge = $("scoreBadge");
    if (topBadge) {
      topBadge.textContent = patchedCount + " / " + LABS.length + " PATCHED";
      topBadge.className = "status-badge " + (patchedCount === LABS.length ? "" : (patchedCount > 0 ? "warn" : "err"));
    }
  }

  function highlightOptionCards(containerSelector) {
    const labels = document.querySelectorAll(containerSelector + " .opt-item");
    labels.forEach(function (lbl) {
      const inp = lbl.querySelector("input");
      if (inp) lbl.classList.toggle("active", Boolean(inp.checked));
    });
  }

  /* ── View Navigation ──────────────────────────────────────────────────── */
  function switchView(id) {
    if (!LABS.some(function (l) { return l.id === id; })) return;
    activeView = id;
    document.querySelectorAll(".view").forEach(function (v) { v.classList.toggle("active", v.id === "view-" + id); });
    document.querySelectorAll(".nav-item").forEach(function (n) { n.classList.toggle("active", n.dataset.view === id); });
    const stage = $("stage");
    if (stage) stage.scrollTop = 0;
    updateScorecard();
  }

  /* ── 1. SQLi Lab ──────────────────────────────────────────────────────── */
  function renderSqli() {
    const mode = state.sqli.mode;
    const input = $("sqliInput").value;
    document.querySelectorAll("input[name='sqliMode']").forEach(function (r) { r.checked = r.value === mode; });
    highlightOptionCards("#sqliModes");

    const r = E.analyzeSql(input, mode);
    $("sqliAstTag").textContent = mode.toUpperCase();
    $("sqliAstTag").className = "tag " + (mode === "param" ? "ok" : (mode === "naive" ? "warn" : "err"));
    $("sqliQueryBox").textContent = r.query + (r.params.length ? "\nPARAMS: " + JSON.stringify(r.params) : "");

    const astBox = $("sqliAstBox");
    astBox.textContent = "";
    r.ast.forEach(function (tok) {
      const s = document.createElement("span");
      s.className = "ast-tok " + tok.kind;
      s.textContent = tok.kind + ": " + tok.text;
      astBox.appendChild(s);
    });

    const verdict = $("sqliVerdict");
    verdict.className = "callout mb-12 " + (mode === "param" ? "ok" : (r.injected ? "err" : "warn"));
    verdict.textContent = r.verdict;

    const tbody = $("sqliRowsBody");
    tbody.textContent = "";
    if (!r.rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 5;
      td.className = "muted";
      td.textContent = "(0 rows returned)";
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else {
      r.rows.forEach(function (u) {
        const tr = document.createElement("tr");
        [u.id, u.username, u.role, u.dept, u.email].forEach(function (val) {
          const td = document.createElement("td");
          td.textContent = String(val);
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
    }

    renderTestSuite("sqli", E.runSqliTests(mode));
  }

  /* ── 2. XSS 4-Context Lab ─────────────────────────────────────────────── */
  function renderXss() {
    const val = $("xssProbe").value;
    ["html", "attr", "js", "href"].forEach(function (ctx) {
      const sel = $("xssPolicy-" + ctx);
      sel.value = state.xss[ctx];
      const r = E.applyXssPolicy(val, ctx, state.xss[ctx]);

      const card = $("xssCard-" + ctx);
      card.className = "xss-card " + (r.safe ? "safe" : "unsafe");
      const st = $("xssStatus-" + ctx);
      st.className = "tag " + (r.safe ? "ok" : "err");
      st.textContent = r.safe ? "SAFE" : "UNSAFE";

      // Strictly non-executing preview via textContent
      $("xssPreview-" + ctx).textContent = r.rendered;
      $("xssReason-" + ctx).textContent = r.reason;
    });

    renderTestSuite("xss", E.runXssTests(state.xss));
  }

  /* ── 3. JWT Audit Lab ─────────────────────────────────────────────────── */
  function buildJwtSampleList() {
    const wrap = $("jwtSampleList");
    wrap.textContent = "";
    Object.keys(E.JWT_SAMPLES).forEach(function (key) {
      const s = E.JWT_SAMPLES[key];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "jwt-sample-btn" + (key === jwtSampleId ? " active" : "");
      const lbl = document.createElement("span");
      lbl.textContent = s.label;
      const tag = document.createElement("span");
      tag.className = "tag " + (s.expectedValid ? "ok" : "err");
      tag.textContent = s.expectedValid ? "VALID" : "FORGED";
      btn.appendChild(lbl);
      btn.appendChild(tag);
      btn.addEventListener("click", function () { jwtSampleId = key; renderJwt(); });
      wrap.appendChild(btn);
    });
  }

  function renderJwt() {
    const ruleKeys = ["allowlistAlg", "verifySignature", "rejectWeakSecret", "checkExp", "checkAudIss"];
    ruleKeys.forEach(function (k) { $("jwtRule-" + k).checked = Boolean(state.jwt[k]); });
    highlightOptionCards("#jwtRules");
    buildJwtSampleList();

    $("jwtClockTag").textContent = "NOW=" + E.JWT_NOW;
    $("jwtExpIss").textContent = E.JWT_EXPECTED_ISS;
    $("jwtExpAud").textContent = E.JWT_EXPECTED_AUD;

    const sample = E.JWT_SAMPLES[jwtSampleId] || E.JWT_SAMPLES.valid;
    const parts = sample.token.split(".");
    const rawBox = $("jwtRawBox");
    rawBox.textContent = "";
    const spH = document.createElement("span"); spH.className = "jwt-h"; spH.textContent = parts[0] || "";
    const spP = document.createElement("span"); spP.className = "jwt-p"; spP.textContent = parts[1] || "";
    const spS = document.createElement("span"); spS.className = "jwt-s"; spS.textContent = parts[2] || "(empty)";
    rawBox.appendChild(spH);
    rawBox.appendChild(document.createTextNode("."));
    rawBox.appendChild(spP);
    rawBox.appendChild(document.createTextNode("."));
    rawBox.appendChild(spS);

    const v = E.verifyJwt(sample.token, state.jwt);
    $("jwtHeaderBox").textContent = v.decoded ? JSON.stringify(v.decoded.header, null, 2) : "(decode error)";
    $("jwtPayloadBox").textContent = v.decoded ? JSON.stringify(v.decoded.payload, null, 2) : "(decode error)";

    const verdict = $("jwtVerdict");
    const matchedExpectation = (sample.expectedValid && v.valid) || (!sample.expectedValid && !v.valid);
    verdict.className = "callout " + (matchedExpectation ? "ok" : "err");
    verdict.textContent = (v.valid ? "ACCEPTED: " : "REJECTED: ") + (v.reasons.length ? v.reasons.join(" | ") : sample.note);

    renderTestSuite("jwt", E.runJwtTests(state.jwt));
  }

  /* ── 4. Path Traversal Lab ────────────────────────────────────────────── */
  function renderPath() {
    const mode = state.path.mode;
    const input = $("pathInput").value;
    document.querySelectorAll("input[name='pathMode']").forEach(function (r) { r.checked = r.value === mode; });
    highlightOptionCards("#pathModes");

    const r = E.evaluatePath(input, mode);
    $("pathResolved").textContent = r.resolved;
    $("pathDecision").textContent = r.blocked ? "BLOCKED (403)" : (r.escaped ? "ESCAPED!" : "ALLOWED");

    const verdict = $("pathVerdict");
    verdict.className = "callout mb-12 " + (r.blocked || (!r.escaped && mode === "canonical") ? "ok" : (r.escaped ? "err" : "warn"));
    verdict.textContent = r.reason;

    $("pathContent").textContent = r.content != null ? r.content : (r.blocked ? "(access denied before filesystem read)" : "(no file at resolved path)");
    renderTestSuite("path", E.runPathTests(mode));
  }

  /* ── 5. SSRF Guard Lab ────────────────────────────────────────────────── */
  function renderSsrf() {
    const mode = state.ssrf.mode;
    const input = $("ssrfInput").value;
    document.querySelectorAll("input[name='ssrfMode']").forEach(function (r) { r.checked = r.value === mode; });
    highlightOptionCards("#ssrfModes");

    const r = E.evaluateSsrf(input, mode);
    const p = r.parsed || {};
    $("ssrfScheme").textContent = p.ok ? p.scheme : "(invalid)";
    $("ssrfHost").textContent = p.ok ? p.hostname : "(invalid)";
    $("ssrfUserinfo").textContent = p.ok ? (p.hasUserinfo ? "YES (@ detected)" : "No") : "N/A";

    const verdict = $("ssrfVerdict");
    verdict.className = "callout " + (mode === "strict" ? (r.allowed ? "ok" : "warn") : "err");
    verdict.textContent = (r.allowed ? "ALLOW: " : "BLOCK: ") + r.reason;

    renderTestSuite("ssrf", E.runSsrfTests(mode));
  }

  /* ── 6. IDOR / RBAC Lab ───────────────────────────────────────────────── */
  function renderIdor() {
    const keys = ["requireAuth", "checkOwnership", "checkAdminRole", "ignoreClientRole"];
    keys.forEach(function (k) { $("idorPol-" + k).checked = Boolean(state.idor[k]); });
    highlightOptionCards("#view-idor");

    const ep = $("idorEndpoint").value;
    $("idorInvWrap").style.opacity = ep === "/admin/audit" ? "0.45" : "1";
    $("idorInvoice").disabled = ep === "/admin/audit";

    const req = {
      actor: $("idorActor").value,
      endpoint: ep,
      invoiceId: $("idorInvoice").value,
      spoofRole: $("idorSpoof").value || undefined
    };
    const r = E.evaluateIdorRequest(req, state.idor);
    const httpTag = $("idorHttpTag");
    httpTag.textContent = "HTTP " + r.status;
    httpTag.className = "tag " + (r.status === 200 && r.reason.indexOf("BYPASSED") === -1 && r.reason.indexOf("EXPOSED") === -1 ? "ok" : (r.status === 401 || r.status === 403 ? "warn" : "err"));

    const verdict = $("idorVerdict");
    const isLeak = r.reason.indexOf("BYPASSED") !== -1 || r.reason.indexOf("EXPOSED") !== -1;
    verdict.className = "callout mb-12 " + (isLeak ? "err" : "ok");
    verdict.textContent = r.reason;

    $("idorResponseBox").textContent = JSON.stringify({ status: r.status, allowed: r.allowed, data: r.data }, null, 2);
    renderTestSuite("idor", E.runIdorTests(state.idor));
  }

  /* ── 7. CORS / CSRF Lab ───────────────────────────────────────────────── */
  function renderCors() {
    $("corsPolicy").value = state.cors.corsPolicy;
    $("corsSameSite").value = state.cors.sameSite;
    $("corsCredentials").checked = Boolean(state.cors.credentials);
    $("corsCsrfToken").checked = Boolean(state.cors.csrfToken);
    highlightOptionCards("#view-cors");

    const origin = $("corsOrigin").value;
    const rc = E.evaluateCors(origin, state.cors);
    const rf = E.evaluateCsrf({ crossSite: true, method: "POST", hasValidToken: false }, state.cors);

    $("corsAcao").textContent = rc.acao || "(omitted — blocked)";
    $("corsAcac").textContent = rc.acac || "(omitted)";
    $("csrfSimResult").textContent = rf.blocked ? "BLOCKED" : "EXPOSED";

    const verdict = $("corsVerdict");
    const safeCfg = state.cors.corsPolicy === "exact" && rf.blocked;
    verdict.className = "callout " + (safeCfg ? "ok" : "err");
    verdict.textContent = "CORS: " + rc.reason + " | CSRF: " + rf.reason;

    renderTestSuite("cors", E.runCorsCsrfTests(state.cors));
  }

  /* ── 8. Command Injection Lab ─────────────────────────────────────────── */
  function renderCmdi() {
    const mode = state.cmdi.mode;
    const input = $("cmdiInput").value;
    document.querySelectorAll("input[name='cmdiMode']").forEach(function (r) { r.checked = r.value === mode; });
    highlightOptionCards("#cmdiModes");

    const r = E.evaluateCmd(input, mode);
    const shellTag = $("cmdiShellTag");
    shellTag.textContent = r.shellInvoked ? "SHELL: TRUE" : "SHELL: FALSE";
    shellTag.className = "tag " + (r.shellInvoked ? "err" : "ok");

    $("cmdiCmdBox").textContent = r.command;
    const verdict = $("cmdiVerdict");
    verdict.className = "callout " + (!r.shellInvoked ? "ok" : (r.injected ? "err" : "warn"));
    verdict.textContent = r.reason;

    renderTestSuite("cmdi", E.runCmdiTests(mode));
  }

  const RENDERERS = {
    sqli: renderSqli, xss: renderXss, jwt: renderJwt, path: renderPath,
    ssrf: renderSsrf, idor: renderIdor, cors: renderCors, cmdi: renderCmdi
  };

  function renderAll() {
    Object.keys(RENDERERS).forEach(function (k) { RENDERERS[k](); });
  }

  /* ── Apply Reference Fix / Reset Helpers ──────────────────────────────── */
  function applyPatch(labId) {
    state[labId] = clone(PATCH_DEFAULTS[labId]);
    persistState();
    RENDERERS[labId]();
    toast("Reference defensive fix applied for " + labId.toUpperCase() + ".", "ok");
  }
  function resetLab(labId) {
    state[labId] = clone(VULN_DEFAULTS[labId]);
    persistState();
    RENDERERS[labId]();
    toast("Reset " + labId.toUpperCase() + " to vulnerable baseline.", "warn");
  }
  function resetAll() {
    state = clone(VULN_DEFAULTS);
    persistState();
    renderAll();
    toast("All 8 labs reset to vulnerable baseline.", "warn");
  }

  /* ── Tutorial Modal (18 Lessons) ──────────────────────────────────────── */
  function updateTutProgress() {
    const doneCount = TUTORIAL.filter(function (l) { return Boolean(tutDone[l.id]); }).length;
    const pct = TUTORIAL.length ? Math.round((doneCount / TUTORIAL.length) * 100) : 0;
    $("tutProgFill").style.width = pct + "%";
    $("tutProgLabel").textContent = doneCount + " / " + TUTORIAL.length + " Completed";
  }

  function renderTutorial() {
    if (!TUTORIAL.length) return;
    if (tutIndex < 0) tutIndex = 0;
    if (tutIndex >= TUTORIAL.length) tutIndex = TUTORIAL.length - 1;
    const lesson = TUTORIAL[tutIndex];

    $("tutHeaderMeta").textContent = "Lesson " + (tutIndex + 1) + " of " + TUTORIAL.length + " · " + lesson.level;
    $("tutBody").innerHTML = lesson.html;
    $("tutBody").scrollTop = 0;
    $("tutPrevBtn").disabled = tutIndex === 0;
    $("tutNextBtn").disabled = tutIndex === TUTORIAL.length - 1;
    $("tutDoneBtn").textContent = tutDone[lesson.id] ? "Completed ✓ (Undo)" : "Mark Complete";
    $("tutDoneBtn").className = "btn btn-sm " + (tutDone[lesson.id] ? "btn-ghost" : "btn-run");

    const nav = $("tutNavList");
    nav.textContent = "";
    TUTORIAL.forEach(function (l, i) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tut-nav-item" + (i === tutIndex ? " active" : "");
      const title = document.createElement("div");
      title.className = "tut-nav-title";
      title.textContent = l.title;
      if (tutDone[l.id]) {
        const dot = document.createElement("span");
        dot.className = "tut-done-dot";
        dot.textContent = "✓";
        title.appendChild(dot);
      }
      const badge = document.createElement("div");
      badge.className = "tut-nav-badge";
      badge.textContent = l.level + " · " + l.lab.toUpperCase();
      btn.appendChild(title);
      btn.appendChild(badge);
      btn.addEventListener("click", function () { tutIndex = i; renderTutorial(); });
      nav.appendChild(btn);
    });
    updateTutProgress();
  }

  function openTutorial(idx) {
    if (typeof idx === "number") tutIndex = idx;
    renderTutorial();
    $("tutorialModal").classList.remove("hidden");
    $("btnCloseTutorial").focus({ preventScroll: true });
  }

  /* ── Quick Reference Modal ────────────────────────────────────────────── */
  function buildRefChips() {
    const wrap = $("refFilterChips");
    wrap.textContent = "";
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "chip " + (refCategory === "all" ? "" : "muted");
    allBtn.textContent = "All";
    allBtn.addEventListener("click", function () { refCategory = "all"; renderReference(); });
    wrap.appendChild(allBtn);

    REFERENCE.forEach(function (sec) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip " + (refCategory === sec.id ? "" : "muted");
      b.textContent = sec.id.toUpperCase();
      b.addEventListener("click", function () { refCategory = sec.id; renderReference(); });
      wrap.appendChild(b);
    });
  }

  function renderReference() {
    buildRefChips();
    const q = ($("refSearch").value || "").trim().toLowerCase();
    const body = $("refBody");
    body.textContent = "";

    REFERENCE.forEach(function (sec) {
      if (refCategory !== "all" && refCategory !== sec.id) return;
      const rows = sec.rows.filter(function (row) {
        if (!q) return true;
        return sec.title.toLowerCase().indexOf(q) !== -1 || row.some(function (cell) { return String(cell).toLowerCase().indexOf(q) !== -1; });
      });
      if (!rows.length) return;

      const wrap = document.createElement("div");
      const h = document.createElement("div");
      h.className = "ref-section-title";
      h.textContent = sec.title;
      wrap.appendChild(h);

      const tblWrap = document.createElement("div");
      tblWrap.className = "table-wrap";
      const tbl = document.createElement("table");
      tbl.className = "mono-table";
      const thead = document.createElement("thead");
      const htr = document.createElement("tr");
      sec.columns.forEach(function (c) {
        const th = document.createElement("th");
        th.textContent = c;
        htr.appendChild(th);
      });
      thead.appendChild(htr);
      tbl.appendChild(thead);

      const tbody = document.createElement("tbody");
      rows.forEach(function (row) {
        const tr = document.createElement("tr");
        row.forEach(function (cell) {
          const td = document.createElement("td");
          td.textContent = String(cell);
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tblWrap.appendChild(tbl);
      wrap.appendChild(tblWrap);
      body.appendChild(wrap);
    });

    if (!body.children.length) {
      const empty = document.createElement("div");
      empty.className = "muted small";
      empty.textContent = "No matching reference entries.";
      body.appendChild(empty);
    }
  }

  function openReference() {
    renderReference();
    $("refModal").classList.remove("hidden");
    $("refSearch").focus({ preventScroll: true });
  }

  /* ── Command Palette Modal (Ctrl+K) ───────────────────────────────────── */
  function getAllPaletteItems() {
    const items = [];
    LABS.forEach(function (l) {
      items.push({ label: l.num + ". " + l.name, cat: "LAB", run: function () { switchView(l.id); } });
    });
    items.push({ label: "Open Quick Reference (? Ref)", cat: "MODAL", run: openReference });
    items.push({ label: "Open Tutorial (18 Lessons)", cat: "MODAL", run: function () { openTutorial(tutIndex); } });
    items.push({ label: "Apply Reference Fix to Current Lab", cat: "ACTION", run: function () { applyPatch(activeView); } });
    items.push({ label: "Reset Current Lab to Vulnerable", cat: "ACTION", run: function () { resetLab(activeView); } });
    items.push({ label: "Reset All 8 Labs", cat: "ACTION", run: resetAll });
    TUTORIAL.forEach(function (l, i) {
      items.push({ label: l.title, cat: "LESSON", run: function () { openTutorial(i); } });
    });
    return items;
  }

  function renderPalette() {
    const q = ($("palInput").value || "").trim().toLowerCase();
    const all = getAllPaletteItems();
    palItems = all.filter(function (it) { return !q || it.label.toLowerCase().indexOf(q) !== -1 || it.cat.toLowerCase().indexOf(q) !== -1; });
    if (palActive >= palItems.length) palActive = 0;

    const list = $("palList");
    list.textContent = "";
    palItems.slice(0, 30).forEach(function (it, idx) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pal-item" + (idx === palActive ? " active" : "");
      const lbl = document.createElement("span");
      lbl.textContent = it.label;
      const cat = document.createElement("span");
      cat.className = "pal-cat";
      cat.textContent = it.cat;
      btn.appendChild(lbl);
      btn.appendChild(cat);
      btn.addEventListener("click", function () { closeModals(); it.run(); });
      list.appendChild(btn);
    });
  }

  function openPalette() {
    $("palInput").value = "";
    palActive = 0;
    renderPalette();
    $("paletteModal").classList.remove("hidden");
    $("palInput").focus({ preventScroll: true });
  }

  function closeModals() {
    $("tutorialModal").classList.add("hidden");
    $("refModal").classList.add("hidden");
    $("paletteModal").classList.add("hidden");
  }

  function anyModalOpen() {
    return !$("tutorialModal").classList.contains("hidden") ||
           !$("refModal").classList.contains("hidden") ||
           !$("paletteModal").classList.contains("hidden");
  }

  /* ── Event Binding ────────────────────────────────────────────────────── */
  function bindEvents() {
    $("btnToggleNav").addEventListener("click", function () {
      $("sidebar").classList.toggle("is-collapsed");
    });
    $("btnResetAll").addEventListener("click", resetAll);
    $("btnPalette").addEventListener("click", openPalette);
    $("btnRef").addEventListener("click", openReference);
    $("btnTutorial").addEventListener("click", function () { openTutorial(tutIndex); });

    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () { switchView(btn.dataset.view); });
    });

    document.querySelectorAll("[data-hint]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const panel = $("hint-" + btn.dataset.hint);
        if (panel) panel.classList.toggle("open");
      });
    });
    document.querySelectorAll("[data-patch]").forEach(function (btn) {
      btn.addEventListener("click", function () { applyPatch(btn.dataset.patch); });
    });
    document.querySelectorAll("[data-reset]").forEach(function (btn) {
      btn.addEventListener("click", function () { resetLab(btn.dataset.reset); });
    });

    // SQLi
    $("sqliInput").addEventListener("input", renderSqli);
    document.querySelectorAll("input[name='sqliMode']").forEach(function (r) {
      r.addEventListener("change", function () { state.sqli.mode = r.value; persistState(); renderSqli(); });
    });
    document.querySelectorAll("[data-sqli-preset]").forEach(function (b) {
      b.addEventListener("click", function () { $("sqliInput").value = b.dataset.sqliPreset; renderSqli(); });
    });

    // XSS
    $("xssProbe").addEventListener("input", renderXss);
    document.querySelectorAll("[data-xss-preset]").forEach(function (b) {
      b.addEventListener("click", function () { $("xssProbe").value = b.dataset.xssPreset; renderXss(); });
    });
    ["html", "attr", "js", "href"].forEach(function (ctx) {
      $("xssPolicy-" + ctx).addEventListener("change", function (e) {
        state.xss[ctx] = e.target.value; persistState(); renderXss();
      });
    });

    // JWT
    ["allowlistAlg", "verifySignature", "rejectWeakSecret", "checkExp", "checkAudIss"].forEach(function (k) {
      $("jwtRule-" + k).addEventListener("change", function (e) {
        state.jwt[k] = e.target.checked; persistState(); renderJwt();
      });
    });

    // Path
    $("pathInput").addEventListener("input", renderPath);
    document.querySelectorAll("input[name='pathMode']").forEach(function (r) {
      r.addEventListener("change", function () { state.path.mode = r.value; persistState(); renderPath(); });
    });
    document.querySelectorAll("[data-path-preset]").forEach(function (b) {
      b.addEventListener("click", function () { $("pathInput").value = b.dataset.pathPreset; renderPath(); });
    });

    // SSRF
    $("ssrfInput").addEventListener("input", renderSsrf);
    document.querySelectorAll("input[name='ssrfMode']").forEach(function (r) {
      r.addEventListener("change", function () { state.ssrf.mode = r.value; persistState(); renderSsrf(); });
    });
    document.querySelectorAll("[data-ssrf-preset]").forEach(function (b) {
      b.addEventListener("click", function () { $("ssrfInput").value = b.dataset.ssrfPreset; renderSsrf(); });
    });

    // IDOR
    ["idorActor", "idorEndpoint", "idorInvoice", "idorSpoof"].forEach(function (id) {
      $(id).addEventListener("change", renderIdor);
    });
    ["requireAuth", "checkOwnership", "checkAdminRole", "ignoreClientRole"].forEach(function (k) {
      $("idorPol-" + k).addEventListener("change", function (e) {
        state.idor[k] = e.target.checked; persistState(); renderIdor();
      });
    });

    // CORS / CSRF
    $("corsOrigin").addEventListener("input", renderCors);
    document.querySelectorAll("[data-cors-preset]").forEach(function (b) {
      b.addEventListener("click", function () { $("corsOrigin").value = b.dataset.corsPreset; renderCors(); });
    });
    $("corsPolicy").addEventListener("change", function (e) { state.cors.corsPolicy = e.target.value; persistState(); renderCors(); });
    $("corsSameSite").addEventListener("change", function (e) { state.cors.sameSite = e.target.value; persistState(); renderCors(); });
    $("corsCredentials").addEventListener("change", function (e) { state.cors.credentials = e.target.checked; persistState(); renderCors(); });
    $("corsCsrfToken").addEventListener("change", function (e) { state.cors.csrfToken = e.target.checked; persistState(); renderCors(); });

    // CMDi
    $("cmdiInput").addEventListener("input", renderCmdi);
    document.querySelectorAll("input[name='cmdiMode']").forEach(function (r) {
      r.addEventListener("change", function () { state.cmdi.mode = r.value; persistState(); renderCmdi(); });
    });
    document.querySelectorAll("[data-cmdi-preset]").forEach(function (b) {
      b.addEventListener("click", function () { $("cmdiInput").value = b.dataset.cmdiPreset; renderCmdi(); });
    });

    // Modals
    $("btnCloseTutorial").addEventListener("click", closeModals);
    $("btnCloseRef").addEventListener("click", closeModals);
    ["tutorialModal", "refModal", "paletteModal"].forEach(function (id) {
      $(id).addEventListener("click", function (e) { if (e.target.id === id) closeModals(); });
    });

    $("tutPrevBtn").addEventListener("click", function () { tutIndex--; renderTutorial(); });
    $("tutNextBtn").addEventListener("click", function () { tutIndex++; renderTutorial(); });
    $("tutDoneBtn").addEventListener("click", function () {
      const lesson = TUTORIAL[tutIndex];
      if (!lesson) return;
      tutDone[lesson.id] = !tutDone[lesson.id];
      saveJson(STORE_TUT, tutDone);
      renderTutorial();
    });
    $("tutOpenLabBtn").addEventListener("click", function () {
      const lesson = TUTORIAL[tutIndex];
      closeModals();
      if (lesson && lesson.lab) switchView(lesson.lab);
    });
    $("tutResetProgBtn").addEventListener("click", function () {
      tutDone = {};
      saveJson(STORE_TUT, tutDone);
      renderTutorial();
      toast("Tutorial progress cleared.", "warn");
    });

    $("refSearch").addEventListener("input", renderReference);

    $("palInput").addEventListener("input", function () { palActive = 0; renderPalette(); });
    $("palInput").addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); palActive = (palActive + 1) % Math.max(1, Math.min(30, palItems.length)); renderPalette(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); palActive = (palActive - 1 + Math.max(1, Math.min(30, palItems.length))) % Math.max(1, Math.min(30, palItems.length)); renderPalette(); }
      else if (e.key === "Enter" && palItems[palActive]) { e.preventDefault(); const fn = palItems[palActive].run; closeModals(); fn(); }
    });

    // Global Keyboard Shortcuts
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if ($("paletteModal").classList.contains("hidden")) openPalette();
        else closeModals();
        return;
      }
      if (e.key === "Escape") {
        if (anyModalOpen()) closeModals();
        return;
      }
      if (anyModalOpen()) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 8 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const match = LABS[n - 1];
        if (match) switchView(match.id);
      }
    });
  }

  /* ── Init ─────────────────────────────────────────────────────────────── */
  bindEvents();
  renderAll();
  switchView("sqli");
})();
