/* ============================================================================
   DS Studio — Interactive Data Structures & Algorithms Visualizer Engine
   Zero-dependency · Offline-ready · Beginner to Expert
   ============================================================================ */
(function () {
  "use strict";

  const state = {
    view: "array",
    // 1. Array & Sliding Window
    arr: [12, 25, 33, 42, 58, 67, 81, 94],
    arrHi: -1, arrMid: -1, arrLin: -1,
    winArr: [4, 2, 1, 7, 8, 1, 2, 8, 1, 0],
    winIdx: -1, winBestStart: -1, winBestSum: -Infinity, winPlaying: false,
    // 2. Linked List & Floyd's
    ll: [10, 20, 30, 40, 50], llMode: "singly", llHi: -1, llCycleTo: -1,
    llSlow: -1, llFast: -1, llMeet: -1, llEntry: -1, llFloydBusy: false,
    // 3. Stack & Queue
    stack: [10, 20, 30], queue: [15, 25, 35],
    // 4. BST + AVL
    bstRoot: null, bstHi: null, avlMode: false, avlLog: [],
    // 5. Min/Max Heap
    heap: [5, 12, 9, 20, 15, 18], heapMode: "min",
    // 6. Hash Table
    hashMode: "chaining", hashCap: 7,
    hashBuckets: [[7, 21], [15], [], [10], [18], [], []],
    hashSlots: [], // for linear probing: null | number | "DEL"
    // 8. Sorting
    sortArr: [], sorting: false, sortPaused: false, sortAbort: false,
    // 9. Trie & DSU
    trieRoot: { ch: {}, end: false },
    ufParent: [0, 1, 2, 3, 4, 5, 6, 7],
    ufRank: [0, 0, 0, 0, 0, 0, 0, 0],
    // Modals & Tutorial
    tutIndex: 0,
    refTab: "bigo",
    completedLessons: new Set(JSON.parse(localStorage.getItem("dsStudioDone") || "[]"))
  };

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function toast(msg, kind = "info") {
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = msg;
    document.getElementById("toastWrap").appendChild(el);
    setTimeout(() => el.remove(), 3100);
  }

  // ---- Navigation ----
  const VIEWS = ["array", "linkedlist", "stackqueue", "bst", "heap", "hashmap", "graph", "sorting", "trie", "dp", "advanced", "bigo"];
  function switchView(v) {
    if (!VIEWS.includes(v)) return;
    state.view = v;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
    document.querySelectorAll(".view").forEach((el) => el.classList.toggle("active", el.id === `view-${v}`));
    if (v === "array") { renderArray(); renderWindow(); }
    if (v === "linkedlist") renderLL();
    if (v === "stackqueue") { renderStack(); renderQueue(); }
    if (v === "bst") renderBST();
    if (v === "heap") renderHeap();
    if (v === "hashmap") renderHash();
    if (v === "graph") renderGraph();
    if (v === "sorting") renderSortBars();
    if (v === "trie") { renderTrie(); renderUF(); }
    if (v === "dp" && window.DSAdvanced) window.DSAdvanced.renderDp();
    if (v === "advanced" && window.DSAdvanced) window.DSAdvanced.renderSegBloom();
    if (v === "bigo" && window.DSAdvanced) window.DSAdvanced.renderBigO();
  }
  document.querySelectorAll(".nav-item").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.view)));
  document.getElementById("btnToggleNav").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("is-collapsed"));

  // ===========================================================================
  // 1. ARRAYS, SEARCH RACE & SLIDING WINDOW
  // ===========================================================================
  function renderArray() {
    document.getElementById("arrMeta").textContent = `Length: ${state.arr.length}`;
    document.getElementById("arrayVisual").innerHTML = state.arr.map((v, i) => `
      <div class="ds-cell${i === state.arrHi ? " hi" : ""}${i === state.arrMid ? " mid" : ""}${i === state.arrLin ? " win" : ""}">
        <div class="val">${v}</div>
        <div class="idx">[${i}]</div>
      </div>
    `).join("") || `<span class="tab-meta">(empty array)</span>`;
  }
  document.getElementById("btnArrPush").addEventListener("click", () => {
    const v = parseInt(document.getElementById("arrVal").value, 10) || 0;
    state.arr.push(v); state.arrHi = state.arr.length - 1; state.arrMid = -1; state.arrLin = -1;
    document.getElementById("arrTrace").textContent = `Push(${v}) at index [${state.arr.length - 1}] — O(1) amortized.`;
    renderArray();
  });
  document.getElementById("btnArrPop").addEventListener("click", () => {
    if (!state.arr.length) { toast("Array is empty!", "err"); return; }
    const v = state.arr.pop(); state.arrHi = -1; state.arrMid = -1; state.arrLin = -1;
    document.getElementById("arrTrace").textContent = `Popped ${v} — O(1).`;
    renderArray();
  });
  document.getElementById("btnArrSort").addEventListener("click", () => {
    state.arr.sort((a, b) => a - b); state.arrHi = -1; state.arrMid = -1; state.arrLin = -1;
    document.getElementById("arrTrace").textContent = "Sorted ascending — ready for O(log n) Binary Search!";
    renderArray();
  });
  document.getElementById("btnArrRev").addEventListener("click", () => {
    state.arr.reverse(); state.arrHi = -1; state.arrMid = -1; state.arrLin = -1;
    document.getElementById("arrTrace").textContent = "Reversed array in-place using two pointers — O(n) time, O(1) space.";
    renderArray();
  });
  document.getElementById("btnArrBinSearch").addEventListener("click", async () => {
    const target = parseInt(document.getElementById("arrVal").value, 10) || 0;
    state.arr.sort((a, b) => a - b);
    let lo = 0, hi = state.arr.length - 1, steps = 0;
    const log = [`Binary Search for ${target} on sorted array:`];
    state.arrHi = -1; state.arrLin = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      steps++;
      state.arrMid = mid; renderArray();
      log.push(`  Step ${steps}: lo=${lo}, hi=${hi}, mid=${mid} -> arr[${mid}]=${state.arr[mid]}`);
      document.getElementById("arrTrace").innerHTML = log.map(esc).join("<br>");
      await sleep(280);
      if (state.arr[mid] === target) {
        state.arrHi = mid; state.arrMid = -1; renderArray();
        log.push(`✔ FOUND ${target} at index [${mid}] in ${steps} step(s)!`);
        document.getElementById("arrTrace").innerHTML = log.map(esc).join("<br>");
        document.getElementById("statBinSteps").textContent = String(steps);
        toast(`Found ${target} in ${steps} step(s)`, "ok");
        return;
      }
      if (state.arr[mid] < target) lo = mid + 1; else hi = mid - 1;
    }
    state.arrMid = -1; renderArray();
    document.getElementById("statBinSteps").textContent = String(steps);
    log.push(`✘ ${target} not found after ${steps} step(s).`);
    document.getElementById("arrTrace").innerHTML = log.map(esc).join("<br>");
    toast(`${target} not found`, "err");
  });

  document.getElementById("btnArrCompare").addEventListener("click", async () => {
    const target = parseInt(document.getElementById("arrVal").value, 10) || 0;
    state.arr.sort((a, b) => a - b);
    state.arrHi = -1; state.arrMid = -1; state.arrLin = -1;
    // Linear search
    let linSteps = 0, linIdx = -1;
    for (let i = 0; i < state.arr.length; i++) {
      linSteps++;
      state.arrLin = i; renderArray();
      await sleep(110);
      if (state.arr[i] === target) { linIdx = i; break; }
    }
    state.arrLin = -1;
    // Binary search
    let lo = 0, hi = state.arr.length - 1, binSteps = 0, binIdx = -1;
    while (lo <= hi) {
      binSteps++;
      const mid = (lo + hi) >> 1;
      state.arrMid = mid; renderArray();
      await sleep(220);
      if (state.arr[mid] === target) { binIdx = mid; break; }
      if (state.arr[mid] < target) lo = mid + 1; else hi = mid - 1;
    }
    state.arrMid = -1; state.arrHi = binIdx; renderArray();
    document.getElementById("statLinSteps").textContent = `${linSteps} ${linIdx >= 0 ? "✔" : "✘"}`;
    document.getElementById("statBinSteps").textContent = `${binSteps} ${binIdx >= 0 ? "✔" : "✘"}`;
    const ratio = binSteps ? (linSteps / binSteps).toFixed(2) + "×" : "–";
    document.getElementById("statSearchSpeedup").textContent = ratio;
    document.getElementById("arrTrace").innerHTML =
      `<strong>Race Result for ${target}:</strong> Linear = <code>${linSteps}</code> comparison(s) vs Binary = <code>${binSteps}</code> comparison(s) (${ratio} fewer!). On N = 1,000,000 items, Binary checks at most 20 elements!`;
    toast(`Race complete: Linear ${linSteps} vs Binary ${binSteps}`, "ok");
  });

  // Sliding Window
  function renderWindow() {
    const k = Math.max(1, Math.min(state.winArr.length, parseInt(document.getElementById("winK").value, 10) || 3));
    document.getElementById("winVisual").innerHTML = state.winArr.map((v, i) => {
      const inCur = state.winIdx >= 0 && i >= state.winIdx && i < state.winIdx + k;
      const inBest = state.winBestStart >= 0 && i >= state.winBestStart && i < state.winBestStart + k && state.winIdx < 0;
      return `<div class="ds-cell${inCur ? " win" : ""}${inBest ? " best" : ""}"><div class="val">${v}</div><div class="idx">[${i}]</div></div>`;
    }).join("");
  }
  function stepWindow() {
    const k = Math.max(1, Math.min(state.winArr.length, parseInt(document.getElementById("winK").value, 10) || 3));
    if (state.winIdx + 1 > state.winArr.length - k) {
      state.winIdx = -1;
      renderWindow();
      document.getElementById("winTrace").innerHTML =
        `<span style="color:#34d399">&#10003; DONE!</span> Best subarray [${state.winBestStart}..${state.winBestStart + k - 1}] = sum <strong>${state.winBestSum}</strong> in O(n).`;
      return false;
    }
    state.winIdx++;
    let sum = 0;
    for (let i = state.winIdx; i < state.winIdx + k; i++) sum += state.winArr[i];
    const improved = sum > state.winBestSum;
    if (improved) { state.winBestSum = sum; state.winBestStart = state.winIdx; }
    document.getElementById("winRange").textContent = `[${state.winIdx}..${state.winIdx + k - 1}]`;
    document.getElementById("winCurSum").textContent = String(sum);
    document.getElementById("winBestSum").textContent = `${state.winBestSum} @ [${state.winBestStart}]`;
    document.getElementById("winTrace").textContent =
      `Window [${state.winIdx}..${state.winIdx + k - 1}] sum = ${sum}${improved ? " ★ NEW BEST!" : ""}` +
      (state.winIdx > 0 ? ` (prev - arr[${state.winIdx - 1}](${state.winArr[state.winIdx - 1]}) + arr[${state.winIdx + k - 1}](${state.winArr[state.winIdx + k - 1]}))` : "");
    renderWindow();
    return true;
  }
  function resetWindow() {
    state.winPlaying = false; state.winIdx = -1; state.winBestStart = -1; state.winBestSum = -Infinity;
    document.getElementById("winRange").textContent = "–";
    document.getElementById("winCurSum").textContent = "–";
    document.getElementById("winBestSum").textContent = "–";
    document.getElementById("winTrace").textContent = "Reset. Click Step or Run Window to slide across the array in O(n).";
    renderWindow();
  }
  document.getElementById("btnWinStep").addEventListener("click", stepWindow);
  document.getElementById("btnWinReset").addEventListener("click", resetWindow);
  document.getElementById("winK").addEventListener("change", resetWindow);
  document.getElementById("btnWinPlay").addEventListener("click", async () => {
    if (state.winPlaying) return;
    resetWindow(); state.winPlaying = true;
    while (state.winPlaying && stepWindow()) await sleep(360);
    state.winPlaying = false;
  });

  // ===========================================================================
  // 2. LINKED LIST (SINGLY / DOUBLY / CIRCULAR) + FLOYD'S CYCLE DETECTION
  // ===========================================================================
  function renderLL() {
    const n = state.ll.length;
    document.getElementById("llMeta").textContent = `Size: ${n}${state.llCycleTo >= 0 || state.llMode === "circular" ? " · CYCLIC" : ""}`;
    const modeName = state.llMode === "singly" ? "Singly Linked: HEAD → Nodes → NULL"
      : state.llMode === "doubly" ? "Doubly Linked: NULL ⇄ prev|data|next ⇄ NULL"
        : "Circular Linked: HEAD → Nodes → back to HEAD";
    document.getElementById("llModeLabel").textContent = modeName;
    const targetCycle = state.llMode === "circular" && n > 0 ? 0 : (state.llCycleTo >= 0 && state.llCycleTo < n ? state.llCycleTo : -1);

    let html = state.ll.map((v, i) => {
      const badges = [];
      if (i === 0) badges.push(`<span class="ptr-badge head">HEAD</span>`);
      if (i === state.llMeet) badges.push(`<span class="ptr-badge meet">MEET</span>`);
      else {
        if (i === state.llSlow) badges.push(`<span class="ptr-badge slow">S</span>`);
        if (i === state.llFast) badges.push(`<span class="ptr-badge fast">F</span>`);
      }
      const arrow = i < n - 1 ? (state.llMode === "doubly" ? "⇄" : "→") : "";
      const isEntry = i === state.llEntry || (targetCycle === i && targetCycle >= 0);
      return `
        <div class="ll-node-wrap">
          <div class="ll-ptrs">${badges.join("")}</div>
          <div class="ll-node${i === state.llHi ? " hi" : ""}${isEntry ? " cycle-entry" : ""}">
            ${state.llMode === "doubly" ? `<span class="ll-prev">prev</span>` : ""}
            <span class="ll-data">${v}</span>
            <span class="ll-ptr">next</span>
          </div>
          <div class="ll-idx">[${i}]</div>
        </div>
        ${arrow ? `<span class="ll-arrow">${arrow}</span>` : ""}
      `;
    }).join("");

    if (targetCycle >= 0 && n > 0) {
      html += `<span class="ll-arrow">→</span><span class="ll-loop-tag">↺ back to [${targetCycle}] (${state.ll[targetCycle]})</span>`;
    } else {
      html += `<span class="ll-arrow">→</span><span class="ll-null">NULL</span>`;
    }
    document.getElementById("llVisual").innerHTML = html;
  }
  function clearLloydPtrs() { state.llSlow = -1; state.llFast = -1; state.llMeet = -1; state.llEntry = -1; }
  document.querySelectorAll("#llModeToggle button").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#llModeToggle button").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      state.llMode = b.dataset.mode;
      clearLloydPtrs();
      if (state.llMode !== "circular" && state.llCycleTo === 0) state.llCycleTo = -1;
      renderLL();
    });
  });
  document.getElementById("btnLlHead").addEventListener("click", () => {
    const v = parseInt(document.getElementById("llVal").value, 10) || 0;
    state.ll.unshift(v); state.llHi = 0; clearLloydPtrs();
    if (state.llCycleTo >= 0) state.llCycleTo++;
    renderLL();
    document.getElementById("llTrace").textContent = `Inserted ${v} at HEAD — O(1) pointer update.`;
  });
  document.getElementById("btnLlTail").addEventListener("click", () => {
    const v = parseInt(document.getElementById("llVal").value, 10) || 0;
    state.ll.push(v); state.llHi = state.ll.length - 1; clearLloydPtrs(); renderLL();
    document.getElementById("llTrace").textContent = `Appended ${v} at TAIL — O(1) with tail pointer.`;
  });
  document.getElementById("btnLlDel").addEventListener("click", () => {
    const v = parseInt(document.getElementById("llVal").value, 10) || 0;
    const idx = state.ll.indexOf(v);
    if (idx === -1) { toast(`${v} not in list`, "err"); return; }
    state.ll.splice(idx, 1); state.llHi = -1; clearLloydPtrs();
    if (state.llCycleTo >= state.ll.length) state.llCycleTo = -1;
    renderLL();
    document.getElementById("llTrace").textContent = `Deleted node ${v} at position ${idx}.`;
  });
  document.getElementById("btnLlRev").addEventListener("click", () => {
    state.ll.reverse(); state.llHi = -1; clearLloydPtrs(); renderLL();
    document.getElementById("llTrace").textContent = "Reversed all links in-place — O(n) time, O(1) space.";
  });
  document.getElementById("btnLlSearch").addEventListener("click", () => {
    const v = parseInt(document.getElementById("llVal").value, 10) || 0;
    const idx = state.ll.indexOf(v);
    state.llHi = idx; renderLL();
    document.getElementById("llTrace").textContent = idx !== -1 ? `Found ${v} at node [${idx}] (O(n) traversal).` : `${v} not found.`;
  });
  document.getElementById("btnLlMakeCycle").addEventListener("click", () => {
    if (state.ll.length < 2) { toast("Need at least 2 nodes", "err"); return; }
    const idx = Math.max(0, Math.min(state.ll.length - 1, parseInt(document.getElementById("llCycleIdx").value, 10) || 0));
    state.llCycleTo = idx; clearLloydPtrs(); renderLL();
    document.getElementById("llFloydTrace").textContent = `Cycle created: tail [${state.ll.length - 1}] → node [${idx}] (${state.ll[idx]}). Click Run Tortoise & Hare!`;
  });
  document.getElementById("btnLlBreakCycle").addEventListener("click", () => {
    state.llCycleTo = -1; if (state.llMode === "circular") { state.llMode = "singly"; document.querySelectorAll("#llModeToggle button").forEach((x) => x.classList.toggle("active", x.dataset.mode === "singly")); }
    clearLloydPtrs(); renderLL();
    document.getElementById("llFloydTrace").textContent = "Cycle removed — tail now points to NULL.";
  });
  document.getElementById("btnLlFloyd").addEventListener("click", async () => {
    if (state.llFloydBusy || !state.ll.length) return;
    state.llFloydBusy = true; clearLloydPtrs();
    const n = state.ll.length;
    const cyc = state.llMode === "circular" ? 0 : (state.llCycleTo >= 0 && state.llCycleTo < n ? state.llCycleTo : -1);
    const nextOf = (i) => { if (i < 0) return -1; if (i + 1 < n) return i + 1; return cyc; };
    let slow = 0, fast = 0, step = 0;
    const log = [`Starting Floyd's Tortoise (S) & Hare (F) at HEAD [0]:`];
    state.llSlow = slow; state.llFast = fast; renderLL();
    await sleep(420);
    let met = false;
    while (fast !== -1 && nextOf(fast) !== -1 && step < 40) {
      step++;
      slow = nextOf(slow);
      fast = nextOf(nextOf(fast));
      state.llSlow = slow; state.llFast = fast; renderLL();
      log.push(`Step ${step}: slow=[${slow}], fast=[${fast === -1 ? "NULL" : fast}]`);
      document.getElementById("llFloydTrace").innerHTML = log.map(esc).join("<br>");
      await sleep(420);
      if (slow === fast && slow !== -1) { met = true; break; }
    }
    if (met) {
      state.llMeet = slow;
      let p1 = 0, p2 = slow;
      while (p1 !== p2) { p1 = nextOf(p1); p2 = nextOf(p2); }
      state.llEntry = p1;
      renderLL();
      log.push(`✔ CYCLE DETECTED! Met at node [${slow}], Cycle Entry = [${p1}] (${state.ll[p1]}).`);
      toast(`Cycle detected! Entry at [${p1}]`, "ok");
    } else {
      log.push(`✔ NO CYCLE — fast pointer reached NULL in ${step} steps.`);
      toast("No cycle found", "info");
    }
    document.getElementById("llFloydTrace").innerHTML = log.map(esc).join("<br>");
    state.llFloydBusy = false;
  });

  // ===========================================================================
  // 3. STACK, QUEUE, BALANCED BRACKETS & SHUNTING-YARD
  // ===========================================================================
  function renderStack() {
    document.getElementById("stkVisual").innerHTML = state.stack.map((v, i) =>
      `<div class="stack-item${i === state.stack.length - 1 ? " top" : ""}">${v}${i === state.stack.length - 1 ? " ← TOP" : ""}</div>`
    ).join("") || `<span class="tab-meta">(empty stack)</span>`;
  }
  function renderQueue() {
    document.getElementById("queVisual").innerHTML = state.queue.map((v, i) =>
      `<div class="ds-cell${i === 0 ? " hi" : ""}"><div class="val">${v}</div><div class="idx">${i === 0 ? "FRONT" : i === state.queue.length - 1 ? "REAR" : i}</div></div>`
    ).join("") || `<span class="tab-meta">(empty queue)</span>`;
  }
  document.getElementById("btnStkPush").addEventListener("click", () => { state.stack.push(parseInt(document.getElementById("stkVal").value, 10) || 0); renderStack(); });
  document.getElementById("btnStkPop").addEventListener("click", () => { if (!state.stack.length) { toast("Stack Underflow!", "err"); return; } toast(`Popped ${state.stack.pop()}`, "info"); renderStack(); });
  document.getElementById("btnStkPeek").addEventListener("click", () => toast(state.stack.length ? `TOP = ${state.stack[state.stack.length - 1]}` : "Stack is empty", "ok"));
  document.getElementById("btnQueEnq").addEventListener("click", () => { state.queue.push(parseInt(document.getElementById("queVal").value, 10) || 0); renderQueue(); });
  document.getElementById("btnQueDeq").addEventListener("click", () => { if (!state.queue.length) { toast("Queue Underflow!", "err"); return; } toast(`Dequeued ${state.queue.shift()}`, "info"); renderQueue(); });
  document.getElementById("btnQueFront").addEventListener("click", () => toast(state.queue.length ? `FRONT = ${state.queue[0]}` : "Queue is empty", "ok"));

  // Balanced Brackets
  document.getElementById("btnBrkRun").addEventListener("click", async () => {
    const expr = document.getElementById("brkInput").value;
    const match = { ")": "(", "]": "[", "}": "{" };
    const st = [], log = [];
    const status = document.getElementById("brkStatus");
    const drawSt = (errTok = null) => {
      document.getElementById("brkStack").innerHTML = st.map((c) => `<span class="tok-chip">${esc(c)}</span>`).join("") +
        (errTok ? `<span class="tok-chip err">!${esc(errTok)}</span>` : "") || `<span class="tab-meta">(empty stack)</span>`;
    };
    for (let i = 0; i < expr.length; i++) {
      const ch = expr[i];
      if ("([{".includes(ch)) { st.push(ch); log.push(`i=${i} '${ch}': push → [${st.join("")}]`); }
      else if (")]}".includes(ch)) {
        if (!st.length || st[st.length - 1] !== match[ch]) {
          drawSt(ch);
          log.push(`✘ i=${i} '${ch}': MISMATCH (top='${st[st.length - 1] || "empty"}')`);
          status.textContent = "INVALID"; status.className = "tag err";
          document.getElementById("brkTrace").innerHTML = log.map(esc).join("<br>");
          return;
        }
        st.pop(); log.push(`i=${i} '${ch}': match & pop → [${st.join("")}]`);
      }
      drawSt();
      document.getElementById("brkTrace").innerHTML = log.map(esc).join("<br>");
      await sleep(160);
    }
    const ok = st.length === 0;
    status.textContent = ok ? "BALANCED" : "UNCLOSED";
    status.className = `tag ${ok ? "ok" : "err"}`;
    log.push(ok ? "✔ Expression is BALANCED (stack empty)." : `✘ Unclosed opener(s) remaining: [${st.join("")}]`);
    document.getElementById("brkTrace").innerHTML = log.map(esc).join("<br>");
  });

  // Shunting-Yard (Infix -> Postfix)
  document.getElementById("btnSyRun").addEventListener("click", async () => {
    const raw = document.getElementById("syInput").value;
    const tokens = raw.match(/[A-Za-z0-9]+|[+\-*/^()]/g) || [];
    const prec = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 };
    const rightAssoc = { "^": true };
    const out = [], ops = [], log = [];
    const draw = () => {
      document.getElementById("syOutput").innerHTML = out.map((t) => `<span class="tok-chip out">${esc(t)}</span>`).join("") || `<span class="tab-meta">(empty)</span>`;
      document.getElementById("syOpStack").innerHTML = ops.map((t) => `<span class="tok-chip op">${esc(t)}</span>`).join("") || `<span class="tab-meta">(empty)</span>`;
    };
    for (const t of tokens) {
      if (/^[A-Za-z0-9]+$/.test(t)) { out.push(t); log.push(`operand '${t}' → output`); }
      else if (t === "(") { ops.push(t); log.push(`'(' → push op stack`); }
      else if (t === ")") {
        while (ops.length && ops[ops.length - 1] !== "(") out.push(ops.pop());
        ops.pop(); log.push(`')' → pop ops until '('`);
      } else {
        while (ops.length && ops[ops.length - 1] !== "(" &&
          ((rightAssoc[t] && prec[ops[ops.length - 1]] > prec[t]) ||
           (!rightAssoc[t] && prec[ops[ops.length - 1]] >= prec[t]))) {
          out.push(ops.pop());
        }
        ops.push(t); log.push(`op '${t}' (prec ${prec[t]}) → stack`);
      }
      draw();
      document.getElementById("syTrace").innerHTML = log.map(esc).join("<br>");
      await sleep(170);
    }
    while (ops.length) out.push(ops.pop());
    draw();
    log.push(`✔ Postfix (RPN): ${out.join(" ")}`);
    document.getElementById("syStatus").textContent = "DONE";
    document.getElementById("syTrace").innerHTML = log.map(esc).join("<br>");
  });

  // ===========================================================================
  // 4. BST + AVL SELF-BALANCING TREE
  // ===========================================================================
  const hOf = (n) => (n ? n.h : 0);
  const updH = (n) => { if (n) n.h = 1 + Math.max(hOf(n.left), hOf(n.right)); return n; };
  const bfOf = (n) => (n ? hOf(n.left) - hOf(n.right) : 0);
  function rotRight(y) {
    const x = y.left, t2 = x.right;
    x.right = y; y.left = t2;
    updH(y); updH(x);
    return x;
  }
  function rotLeft(x) {
    const y = x.right, t2 = y.left;
    y.left = x; x.right = t2;
    updH(x); updH(y);
    return y;
  }
  function avlRebalance(node, log = null) {
    if (!node) return node;
    updH(node);
    const bf = bfOf(node);
    if (bf > 1) {
      if (bfOf(node.left) < 0) {
        if (log) log.push(`LR Rotation at node ${node.val} (left child ${node.left.val} left-rot, then ${node.val} right-rot)`);
        node.left = rotLeft(node.left);
        return rotRight(node);
      }
      if (log) log.push(`LL Rotation (Right Rotate) at node ${node.val} (BF=${bf})`);
      return rotRight(node);
    }
    if (bf < -1) {
      if (bfOf(node.right) > 0) {
        if (log) log.push(`RL Rotation at node ${node.val} (right child ${node.right.val} right-rot, then ${node.val} left-rot)`);
        node.right = rotRight(node.right);
        return rotLeft(node);
      }
      if (log) log.push(`RR Rotation (Left Rotate) at node ${node.val} (BF=${bf})`);
      return rotLeft(node);
    }
    return node;
  }
  function bstInsert(node, val, balance = false, log = null) {
    if (!node) return { val, left: null, right: null, h: 1 };
    if (val < node.val) node.left = bstInsert(node.left, val, balance, log);
    else if (val > node.val) node.right = bstInsert(node.right, val, balance, log);
    else return node;
    return balance ? avlRebalance(node, log) : updH(node);
  }
  function bstMin(node) { while (node.left) node = node.left; return node; }
  function bstDelete(node, val, balance = false, log = null) {
    if (!node) return null;
    if (val < node.val) node.left = bstDelete(node.left, val, balance, log);
    else if (val > node.val) node.right = bstDelete(node.right, val, balance, log);
    else {
      if (!node.left) return node.right;
      if (!node.right) return node.left;
      const succ = bstMin(node.right);
      node.val = succ.val;
      node.right = bstDelete(node.right, succ.val, balance, log);
    }
    return balance ? avlRebalance(node, log) : updH(node);
  }
  function rebuildAvl(root) {
    const vals = [];
    const ino = (n) => { if (!n) return; ino(n.left); vals.push(n.val); ino(n.right); };
    ino(root);
    let r = null; const log = [];
    vals.forEach((v) => { r = bstInsert(r, v, true, log); });
    return { r, log };
  }
  function resetBST() {
    state.bstRoot = null; state.bstHi = null; state.avlLog = [];
    [50, 30, 70, 20, 40, 60, 80].forEach((v) => { state.bstRoot = bstInsert(state.bstRoot, v, state.avlMode, state.avlLog); });
  }
  resetBST();

  function renderBST() {
    const svg = document.getElementById("bstSvg");
    const h = hOf(state.bstRoot);
    document.getElementById("bstStats").textContent = `Height: ${h}${state.avlMode ? " · AVL ON" : ""}`;
    if (!state.bstRoot) { svg.innerHTML = ""; return; }
    let edges = "", nodes = "";
    const draw = (node, x, y, spread) => {
      if (!node) return;
      if (node.left) {
        edges += `<line x1="${x}" y1="${y}" x2="${x - spread}" y2="${y + 62}" stroke="#334155" stroke-width="2"/>`;
        draw(node.left, x - spread, y + 62, Math.max(24, spread * 0.52));
      }
      if (node.right) {
        edges += `<line x1="${x}" y1="${y}" x2="${x + spread}" y2="${y + 62}" stroke="#334155" stroke-width="2"/>`;
        draw(node.right, x + spread, y + 62, Math.max(24, spread * 0.52));
      }
      const hi = node.val === state.bstHi;
      const bf = bfOf(node);
      const unbalanced = Math.abs(bf) > 1;
      nodes += `<circle cx="${x}" cy="${y}" r="20" fill="${hi ? "#134e4a" : "#141b27"}" stroke="${hi ? "#34d399" : unbalanced && state.avlMode ? "#fb7185" : "#38bdf8"}" stroke-width="${hi ? 3 : 2}"/>`;
      nodes += `<text x="${x}" y="${y + 5}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="700">${node.val}</text>`;
      if (state.avlMode) {
        const bfTxt = bf > 0 ? `+${bf}` : `${bf}`;
        nodes += `<rect x="${x + 12}" y="${y - 26}" width="26" height="14" rx="3" fill="${unbalanced ? "#881337" : "#0b1120"}" stroke="${unbalanced ? "#fb7185" : "#334155"}"/>`;
        nodes += `<text x="${x + 25}" y="${y - 16}" text-anchor="middle" fill="${unbalanced ? "#fda4af" : "#7dd3fc"}" font-family="monospace" font-size="9" font-weight="700">${bfTxt}</text>`;
      }
    };
    draw(state.bstRoot, 390, 38, 178);
    svg.innerHTML = edges + nodes;
  }

  document.getElementById("btnAvlToggle").addEventListener("click", (e) => {
    state.avlMode = !state.avlMode;
    e.currentTarget.textContent = `AVL Mode: ${state.avlMode ? "ON" : "OFF"}`;
    e.currentTarget.classList.toggle("active", state.avlMode);
    if (state.avlMode) {
      const res = rebuildAvl(state.bstRoot);
      state.bstRoot = res.r; state.avlLog = res.log;
      document.getElementById("avlInfo").innerHTML = res.log.length
        ? `<strong>AVL Rebalanced!</strong><br>${res.log.map(esc).join("<br>")}`
        : "AVL Mode ON — every node shows its Balance Factor (BF = hL - hR). Tree is already balanced!";
    } else {
      document.getElementById("avlInfo").textContent = "AVL Mode OFF — standard unbalanced BST insertions enabled.";
    }
    renderBST();
  });
  document.getElementById("btnBstInsert").addEventListener("click", () => {
    const v = parseInt(document.getElementById("bstVal").value, 10) || 0;
    const rots = [];
    state.bstRoot = bstInsert(state.bstRoot, v, state.avlMode, rots);
    state.bstHi = v; renderBST();
    document.getElementById("bstTrace").textContent = `Inserted ${v}${state.avlMode ? " (AVL balanced)" : ""}.`;
    if (rots.length) {
      state.avlLog = [...rots, ...state.avlLog].slice(0, 8);
      document.getElementById("avlInfo").innerHTML = state.avlLog.map(esc).join("<br>");
      toast(rots[0], "ok");
    }
  });
  document.getElementById("btnBstDelete").addEventListener("click", () => {
    const v = parseInt(document.getElementById("bstVal").value, 10) || 0;
    const rots = [];
    state.bstRoot = bstDelete(state.bstRoot, v, state.avlMode, rots);
    state.bstHi = null; renderBST();
    document.getElementById("bstTrace").textContent = `Deleted ${v} (handled 0/1/2 child cases via inorder successor).`;
    if (rots.length) {
      state.avlLog = [...rots, ...state.avlLog].slice(0, 8);
      document.getElementById("avlInfo").innerHTML = state.avlLog.map(esc).join("<br>");
    }
  });
  document.getElementById("btnBstSearch").addEventListener("click", async () => {
    const target = parseInt(document.getElementById("bstVal").value, 10) || 0;
    let cur = state.bstRoot; const path = [];
    while (cur) {
      path.push(cur.val); state.bstHi = cur.val; renderBST();
      await sleep(260);
      if (target === cur.val) { document.getElementById("bstTrace").textContent = `✔ Found ${target}! Path: ${path.join(" → ")}`; return; }
      cur = target < cur.val ? cur.left : cur.right;
    }
    state.bstHi = null; renderBST();
    document.getElementById("bstTrace").textContent = `✘ ${target} not found. Visited: ${path.join(" → ")}`;
  });
  document.getElementById("btnBstReset").addEventListener("click", () => { resetBST(); renderBST(); document.getElementById("bstTrace").textContent = "Tree reset to [50, 30, 70, 20, 40, 60, 80]."; });

  document.querySelectorAll(".bst-trav").forEach((b) => b.addEventListener("click", async () => {
    const t = b.dataset.t, out = [];
    const dfs = (n) => { if (!n) return; if (t === "pre") out.push(n.val); dfs(n.left); if (t === "in") out.push(n.val); dfs(n.right); if (t === "post") out.push(n.val); };
    if (t === "bfs") {
      const q = state.bstRoot ? [state.bstRoot] : [];
      while (q.length) { const n = q.shift(); out.push(n.val); if (n.left) q.push(n.left); if (n.right) q.push(n.right); }
    } else dfs(state.bstRoot);
    for (let i = 0; i < out.length; i++) {
      state.bstHi = out[i]; renderBST();
      document.getElementById("bstTrace").textContent = `${t.toUpperCase()} Traversal: ${out.slice(0, i + 1).join(" → ")}`;
      await sleep(240);
    }
  }));

  const AVL_DEMO = {
    LL: { seq: [30, 20, 10], msg: "LL Case (30, 20, 10) → Single RIGHT Rotate makes 20 the root (L=10, R=30)." },
    RR: { seq: [10, 20, 30], msg: "RR Case (10, 20, 30) → Single LEFT Rotate makes 20 the root (L=10, R=30)." },
    LR: { seq: [30, 10, 20], msg: "LR Case (30, 10, 20) → LEFT rotate 10, then RIGHT rotate 30 → 20 becomes root." },
    RL: { seq: [10, 30, 20], msg: "RL Case (10, 30, 20) → RIGHT rotate 30, then LEFT rotate 10 → 20 becomes root." }
  };
  document.querySelectorAll(".avl-btn").forEach((b) => b.addEventListener("click", async () => {
    const d = AVL_DEMO[b.dataset.rot];
    if (!d) return;
    state.avlMode = true;
    const toggle = document.getElementById("btnAvlToggle");
    toggle.textContent = "AVL Mode: ON"; toggle.classList.add("active");
    state.bstRoot = null; state.bstHi = null; const logs = [];
    for (const v of d.seq) {
      state.bstRoot = bstInsert(state.bstRoot, v, false);
      state.bstHi = v; renderBST();
      await sleep(360);
    }
    document.getElementById("avlInfo").textContent = `${d.msg} Rebalancing...`;
    await sleep(500);
    state.bstRoot = null;
    d.seq.forEach((v) => { state.bstRoot = bstInsert(state.bstRoot, v, true, logs); });
    state.bstHi = state.bstRoot.val; renderBST();
    document.getElementById("avlInfo").innerHTML = `${esc(d.msg)}<br><code>${logs.map(esc).join(" | ")}</code>`;
  }));

  // ===========================================================================
  // 5. MIN-HEAP / MAX-HEAP & O(n) HEAPIFY
  // ===========================================================================
  const heapCmp = (a, b) => (state.heapMode === "min" ? a < b : a > b);
  function siftDown(h, n, i) {
    let swaps = 0;
    while (true) {
      let l = 2 * i + 1, r = 2 * i + 2, best = i;
      if (l < n && heapCmp(h[l], h[best])) best = l;
      if (r < n && heapCmp(h[r], h[best])) best = r;
      if (best === i) break;
      [h[i], h[best]] = [h[best], h[i]]; i = best; swaps++;
    }
    return swaps;
  }
  function heapifyAll(arr) {
    const h = [...arr]; let totalSwaps = 0;
    for (let i = Math.floor(h.length / 2) - 1; i >= 0; i--) totalSwaps += siftDown(h, h.length, i);
    state.heap = h;
    return totalSwaps;
  }
  function heapPush(val) {
    const h = state.heap; h.push(val);
    let i = h.length - 1, swaps = 0;
    while (i > 0) {
      const p = Math.floor((i - 1) / 2);
      if (!heapCmp(h[i], h[p])) break;
      [h[p], h[i]] = [h[i], h[p]]; i = p; swaps++;
    }
    return swaps;
  }
  function heapPop() {
    const h = state.heap; if (!h.length) return null;
    const root = h[0], last = h.pop();
    if (h.length) { h[0] = last; siftDown(h, h.length, 0); }
    return root;
  }
  function renderHeap() {
    const h = state.heap, lbl = state.heapMode === "min" ? "Min" : "Max";
    document.getElementById("heapMeta").textContent = h.length ? `${lbl}: ${h[0]} | Size: ${h.length}` : "Empty";
    document.getElementById("btnHeapPop").textContent = `Extract ${lbl}`;
    const svg = document.getElementById("heapSvg");
    let edges = "", nodes = "";
    const pos = (i, x, y, sp) => {
      if (i >= h.length) return;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < h.length) { edges += `<line x1="${x}" y1="${y}" x2="${x - sp}" y2="${y + 62}" stroke="#334155" stroke-width="2"/>`; pos(l, x - sp, y + 62, Math.max(24, sp * 0.52)); }
      if (r < h.length) { edges += `<line x1="${x}" y1="${y}" x2="${x + sp}" y2="${y + 62}" stroke="#334155" stroke-width="2"/>`; pos(r, x + sp, y + 62, Math.max(24, sp * 0.52)); }
      nodes += `<circle cx="${x}" cy="${y}" r="19" fill="#141b27" stroke="${i === 0 ? "#34d399" : state.heapMode === "min" ? "#818cf8" : "#fb7185"}" stroke-width="${i === 0 ? 3 : 2}"/>`;
      nodes += `<text x="${x}" y="${y + 5}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="700">${h[i]}</text>`;
    };
    pos(0, 380, 32, 165);
    svg.innerHTML = edges + nodes;
    document.getElementById("heapArrVisual").innerHTML = h.map((v, i) => `<div class="ds-cell${i === 0 ? " hi" : ""}"><div class="val">${v}</div><div class="idx">[${i}]</div></div>`).join("");
  }
  document.querySelectorAll("#heapModeToggle button").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#heapModeToggle button").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      state.heapMode = b.dataset.mode;
      const swaps = heapifyAll(state.heap);
      renderHeap();
      document.getElementById("heapTrace").textContent = `Switched to ${state.heapMode.toUpperCase()}-HEAP and re-heapified in ${swaps} swap(s).`;
    });
  });
  document.getElementById("btnHeapPush").addEventListener("click", () => {
    const v = parseInt(document.getElementById("heapVal").value, 10) || 0;
    const sw = heapPush(v); renderHeap();
    document.getElementById("heapTrace").textContent = `Inserted ${v} — bubbled up ${sw} level(s) in O(log n).`;
  });
  document.getElementById("btnHeapPop").addEventListener("click", () => {
    const m = heapPop();
    toast(m !== null ? `Extracted ${state.heapMode === "min" ? "Min" : "Max"}: ${m}` : "Heap is empty", m !== null ? "ok" : "err");
    renderHeap();
  });
  document.getElementById("btnHeapReset").addEventListener("click", () => {
    heapifyAll([5, 12, 9, 20, 15, 18]); renderHeap();
    document.getElementById("heapTrace").textContent = "Heap reset.";
  });
  document.getElementById("btnHeapify").addEventListener("click", () => {
    const nums = document.getElementById("heapArrInput").value.split(",").map((x) => parseInt(x.trim(), 10)).filter((x) => !Number.isNaN(x)).slice(0, 15);
    if (!nums.length) { toast("Enter comma-separated numbers", "err"); return; }
    const swaps = heapifyAll(nums); renderHeap();
    document.getElementById("heapTrace").textContent = `Floyd's O(n) Build-Heap on [${nums.join(", ")}] → ${swaps} total sift-down swap(s)!`;
    toast(`Heapified ${nums.length} items in ${swaps} swap(s)`, "ok");
  });

  // ===========================================================================
  // 6. HASH TABLE (CHAINING + LINEAR PROBING + AUTO-REHASH)
  // ===========================================================================
  const PRIMES = [7, 17, 37, 79];
  const hashFn = (k, cap = state.hashCap) => ((k % cap) + cap) % cap;
  function getAllHashKeys() {
    if (state.hashMode === "chaining") return state.hashBuckets.flat();
    return state.hashSlots.filter((x) => typeof x === "number");
  }
  function initHashStorage(cap, keys = []) {
    state.hashCap = cap;
    state.hashBuckets = Array.from({ length: cap }, () => []);
    state.hashSlots = Array(cap).fill(null);
    keys.forEach((k) => insertKeyNoRehash(k));
  }
  function insertKeyNoRehash(k) {
    const idx = hashFn(k);
    if (state.hashMode === "chaining") {
      if (!state.hashBuckets[idx].includes(k)) state.hashBuckets[idx].push(k);
      return `bucket [${idx}]`;
    }
    let probes = 0, firstDel = -1;
    while (probes < state.hashCap) {
      const p = (idx + probes) % state.hashCap;
      if (state.hashSlots[p] === k) return `slot [${p}] (exists)`;
      if (state.hashSlots[p] === "DEL" && firstDel === -1) firstDel = p;
      if (state.hashSlots[p] === null) {
        const dst = firstDel !== -1 ? firstDel : p;
        state.hashSlots[dst] = k;
        return `slot [${dst}] (${probes + 1} probe${probes ? "s" : ""})`;
      }
      probes++;
    }
    if (firstDel !== -1) { state.hashSlots[firstDel] = k; return `tombstone slot [${firstDel}]`; }
    return "table full";
  }
  function maybeRehash(logPrefix = "") {
    const n = getAllHashKeys().length;
    if (n / state.hashCap > 0.75) {
      const nextCap = PRIMES.find((p) => p > state.hashCap) || state.hashCap * 2 + 1;
      const keys = getAllHashKeys();
      const oldCap = state.hashCap;
      initHashStorage(nextCap, keys);
      const msg = `⚡ AUTO-REHASH triggered (α > 0.75)! Resized ${oldCap} → ${nextCap}, re-inserted ${keys.length} keys.`;
      document.getElementById("hashTrace").textContent = `${logPrefix}${msg}`;
      toast(`Rehashed table: ${oldCap} → ${nextCap}`, "ok");
    }
  }
  function renderHash(hiKey = null) {
    const total = getAllHashKeys().length;
    const alpha = total / state.hashCap;
    const tag = document.getElementById("hashLoadTag");
    tag.textContent = `Load α = ${alpha.toFixed(2)} (${total}/${state.hashCap})`;
    tag.className = `tag ${alpha > 0.75 ? "err" : alpha > 0.55 ? "warn" : "ok"}`;
    document.getElementById("hashCapLabel").textContent =
      `Buckets (mod ${state.hashCap}) — ${state.hashMode === "chaining" ? "Separate Chaining" : "Open Addressing (Linear Probing)"}`;
    if (state.hashMode === "chaining") {
      document.getElementById("hashVisual").innerHTML = state.hashBuckets.map((b, i) => `
        <div class="hash-bucket">
          <span class="hash-idx">[${i}]</span>
          ${b.length ? b.map((k) => `<span class="hash-chip${k === hiKey ? " hi" : ""}">${k}</span>`).join("<span>&rarr;</span>") : `<span class="tab-meta">empty</span>`}
        </div>
      `).join("");
    } else {
      document.getElementById("hashVisual").innerHTML = `<div class="probe-grid">` +
        state.hashSlots.map((s, i) => {
          if (s === null) return `<div class="ds-cell dim"><div class="val">–</div><div class="idx">[${i}]</div></div>`;
          if (s === "DEL") return `<div class="ds-cell tomb"><div class="val">&lt;DEL&gt;</div><div class="idx">[${i}]</div></div>`;
          return `<div class="ds-cell${s === hiKey ? " hi" : ""}"><div class="val">${s}</div><div class="idx">[${i}] h=${hashFn(s)}</div></div>`;
        }).join("") + `</div>`;
    }
  }
  document.querySelectorAll("#hashModeToggle button").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#hashModeToggle button").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      const keys = getAllHashKeys();
      state.hashMode = b.dataset.mode;
      initHashStorage(state.hashCap, keys);
      renderHash();
      document.getElementById("hashTrace").textContent = `Switched to ${state.hashMode === "chaining" ? "Separate Chaining" : "Linear Probing (tombstone deletes enabled)"}.`;
    });
  });
  document.getElementById("btnHashIns").addEventListener("click", () => {
    const k = parseInt(document.getElementById("hashVal").value, 10) || 0;
    const where = insertKeyNoRehash(k);
    document.getElementById("hashTrace").textContent = `hash(${k}) = ${hashFn(k)} → inserted at ${where}.`;
    maybeRehash(`${document.getElementById("hashTrace").textContent} | `);
    renderHash(k);
  });
  document.getElementById("btnHashFind").addEventListener("click", () => {
    const k = parseInt(document.getElementById("hashVal").value, 10) || 0;
    const idx = hashFn(k);
    if (state.hashMode === "chaining") {
      const ok = state.hashBuckets[idx].includes(k);
      renderHash(ok ? k : null);
      document.getElementById("hashTrace").textContent = ok ? `✔ Found ${k} in bucket [${idx}].` : `✘ ${k} not in bucket [${idx}].`;
    } else {
      let probes = 0, found = -1; const seq = [];
      while (probes < state.hashCap) {
        const p = (idx + probes) % state.hashCap; seq.push(p);
        if (state.hashSlots[p] === null) break;
        if (state.hashSlots[p] === k) { found = p; break; }
        probes++;
      }
      renderHash(found >= 0 ? k : null);
      document.getElementById("hashTrace").textContent = found >= 0
        ? `✔ Found ${k} at slot [${found}] (probe sequence: ${seq.join(" → ")}).`
        : `✘ ${k} not found (probed: ${seq.join(" → ")}).`;
    }
  });
  document.getElementById("btnHashDel").addEventListener("click", () => {
    const k = parseInt(document.getElementById("hashVal").value, 10) || 0;
    const idx = hashFn(k);
    if (state.hashMode === "chaining") {
      state.hashBuckets[idx] = state.hashBuckets[idx].filter((x) => x !== k);
    } else {
      let probes = 0;
      while (probes < state.hashCap) {
        const p = (idx + probes) % state.hashCap;
        if (state.hashSlots[p] === null) break;
        if (state.hashSlots[p] === k) { state.hashSlots[p] = "DEL"; break; }
        probes++;
      }
    }
    renderHash();
    document.getElementById("hashTrace").textContent = `Deleted ${k}${state.hashMode === "probing" ? " (replaced with <DEL> tombstone so probe chains stay intact)." : "."}`;
  });
  document.getElementById("btnHashBurst").addEventListener("click", () => {
    const sample = [11, 29, 44, 53];
    sample.forEach((k) => { insertKeyNoRehash(k); maybeRehash(); });
    renderHash();
  });
  document.getElementById("btnHashReset").addEventListener("click", () => {
    initHashStorage(7, [7, 21, 15, 10, 18]);
    renderHash();
    document.getElementById("hashTrace").textContent = "Hash table reset to prime capacity 7.";
  });
  initHashStorage(7, [7, 21, 15, 10, 18]);

  // ===========================================================================
  // 7. GRAPHS (BFS, DFS, DIJKSTRA, PRIM MST, KRUSKAL MST, TOPO SORT)
  // ===========================================================================
  const GN = { A: [75, 132], B: [215, 50], C: [215, 214], D: [380, 50], E: [380, 214], F: [520, 132] };
  const GE = [["A","B",4],["A","C",2],["B","C",1],["B","D",5],["C","D",3],["C","E",8],["D","E",2],["D","F",6],["E","F",3]];
  const DAG_NODES = { A: [75, 70], B: [75, 195], C: [230, 132], D: [375, 65], E: [375, 200], F: [525, 132] };
  const DAG_EDGES = [["A","C"],["B","C"],["C","D"],["C","E"],["D","F"],["E","F"]];
  const edgeKey = (u, v) => (u < v ? `${u}-${v}` : `${v}-${u}`);

  function renderGraph(hiNodes = [], hiEdges = new Set(), isDag = false, startNode = null) {
    const N = isDag ? DAG_NODES : GN;
    document.getElementById("gTopoLabel").textContent = isDag ? "Directed Acyclic Graph (DAG) — Kahn's Topological Sort" : "Weighted Undirected Graph Topology";
    let s = `<defs><marker id="arr" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/></marker></defs>`;
    if (isDag) {
      DAG_EDGES.forEach(([u, v]) => {
        const [x1, y1] = N[u], [x2, y2] = N[v];
        const on = hiEdges.has(`${u}->${v}`);
        s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${on ? "#34d399" : "#475569"}" stroke-width="${on ? 3 : 2}" marker-end="url(#arr)"/>`;
      });
    } else {
      GE.forEach(([u, v, w]) => {
        const [x1, y1] = N[u], [x2, y2] = N[v];
        const on = hiEdges.has(edgeKey(u, v));
        s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${on ? "#34d399" : "#334155"}" stroke-width="${on ? 4 : 2}"/>`;
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        s += `<rect x="${mx - 10}" y="${my - 9}" width="20" height="17" rx="4" fill="#070a0f"/>`;
        s += `<text x="${mx}" y="${my + 4}" text-anchor="middle" fill="${on ? "#6ee7b7" : "#94a3b8"}" font-family="monospace" font-size="11" font-weight="700">${w}</text>`;
      });
    }
    Object.entries(N).forEach(([id, [x, y]]) => {
      const isStart = id === startNode;
      const on = hiNodes.includes(id);
      s += `<circle cx="${x}" cy="${y}" r="22" fill="${on ? "#0d3b2e" : "#0f141d"}" stroke="${isStart ? "#fbbf24" : on ? "#34d399" : "#38bdf8"}" stroke-width="${on || isStart ? 3 : 2}"/>`;
      s += `<text x="${x}" y="${y + 5}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="14" font-weight="700">${id}</text>`;
    });
    document.getElementById("graphSvg").innerHTML = s;
  }
  const adjMap = () => { const m = {}; Object.keys(GN).forEach((k) => { m[k] = []; }); GE.forEach(([u, v, w]) => { m[u].push({ to: v, w }); m[v].push({ to: u, w }); }); return m; };

  document.getElementById("btnGraphBfs").addEventListener("click", () => {
    const start = document.getElementById("gStart").value, adj = adjMap(), vis = new Set([start]), q = [start], order = [], eSet = new Set();
    while (q.length) { const u = q.shift(); order.push(u); adj[u].forEach(({ to }) => { if (!vis.has(to)) { vis.add(to); q.push(to); eSet.add(edgeKey(u, to)); } }); }
    renderGraph(order, eSet, false, start); document.getElementById("gResultTag").textContent = "BFS";
    document.getElementById("graphTrace").textContent = `BFS Order (Queue) from ${start}: ${order.join(" → ")}`;
  });
  document.getElementById("btnGraphDfs").addEventListener("click", () => {
    const start = document.getElementById("gStart").value, adj = adjMap(), vis = new Set(), order = [], eSet = new Set();
    const dfs = (u) => { vis.add(u); order.push(u); adj[u].forEach(({ to }) => { if (!vis.has(to)) { eSet.add(edgeKey(u, to)); dfs(to); } }); };
    dfs(start); renderGraph(order, eSet, false, start); document.getElementById("gResultTag").textContent = "DFS";
    document.getElementById("graphTrace").textContent = `DFS Order (Stack/Recursion) from ${start}: ${order.join(" → ")}`;
  });
  document.getElementById("btnGraphDijk").addEventListener("click", () => {
    const start = document.getElementById("gStart").value, end = document.getElementById("gEnd").value;
    const adj = adjMap(), dist = {}, prev = {}, unv = new Set(Object.keys(GN));
    unv.forEach((k) => { dist[k] = Infinity; prev[k] = null; }); dist[start] = 0;
    while (unv.size) {
      let u = null, best = Infinity; unv.forEach((k) => { if (dist[k] < best) { best = dist[k]; u = k; } });
      unv.delete(u); adj[u].forEach(({ to, w }) => { if (dist[u] + w < dist[to]) { dist[to] = dist[u] + w; prev[to] = u; } });
    }
    const path = []; let c = end; while (c) { path.unshift(c); c = prev[c]; }
    const eSet = new Set(); for (let i = 0; i < path.length - 1; i++) eSet.add(edgeKey(path[i], path[i + 1]));
    renderGraph(path, eSet, false, start);
    document.getElementById("gResultTag").textContent = `Shortest: ${dist[end]}`;
    document.getElementById("graphTrace").textContent = `Dijkstra Shortest Path ${start}→${end}: ${path.join(" → ")} (total cost ${dist[end]})`;
  });
  document.getElementById("btnGraphPrim").addEventListener("click", () => {
    const start = document.getElementById("gStart").value, adj = adjMap(), inMst = new Set([start]), eSet = new Set(), picked = [];
    let total = 0;
    while (inMst.size < Object.keys(GN).length) {
      let best = null;
      inMst.forEach((u) => adj[u].forEach(({ to, w }) => { if (!inMst.has(to) && (!best || w < best.w)) best = { u, v: to, w }; }));
      if (!best) break;
      inMst.add(best.v); eSet.add(edgeKey(best.u, best.v)); total += best.w; picked.push(`${best.u}-${best.v}(${best.w})`);
    }
    renderGraph([...inMst], eSet, false, start);
    document.getElementById("gResultTag").textContent = `Prim MST: ${total}`;
    document.getElementById("graphTrace").textContent = `Prim's MST from ${start} (total cost ${total}): ${picked.join(", ")}`;
  });
  document.getElementById("btnGraphKruskal").addEventListener("click", () => {
    const parent = {}; Object.keys(GN).forEach((k) => { parent[k] = k; });
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const sorted = [...GE].sort((a, b) => a[2] - b[2]);
    const eSet = new Set(), picked = [], nodes = new Set(); let total = 0;
    for (const [u, v, w] of sorted) {
      const ru = find(u), rv = find(v);
      if (ru !== rv) { parent[rv] = ru; eSet.add(edgeKey(u, v)); nodes.add(u); nodes.add(v); total += w; picked.push(`${u}-${v}(${w})`); }
    }
    renderGraph([...nodes], eSet, false);
    document.getElementById("gResultTag").textContent = `Kruskal MST: ${total}`;
    document.getElementById("graphTrace").textContent = `Kruskal's MST with DSU (total cost ${total}): ${picked.join(", ")}`;
  });
  document.getElementById("btnGraphTopo").addEventListener("click", () => {
    const indeg = {}, adj = {};
    Object.keys(DAG_NODES).forEach((k) => { indeg[k] = 0; adj[k] = []; });
    DAG_EDGES.forEach(([u, v]) => { adj[u].push(v); indeg[v]++; });
    const q = Object.keys(DAG_NODES).filter((k) => indeg[k] === 0);
    const order = [], eSet = new Set();
    while (q.length) {
      const u = q.shift(); order.push(u);
      adj[u].forEach((v) => { eSet.add(`${u}->${v}`); if (--indeg[v] === 0) q.push(v); });
    }
    renderGraph(order, eSet, true);
    document.getElementById("gResultTag").textContent = "Kahn's Topo";
    document.getElementById("graphTrace").textContent = `Topological Order (in-degree 0 BFS): ${order.join(" → ")}`;
  });

  // ===========================================================================
  // 8. SORTING STUDIO (ALL 8 ALGORITHMS + PAUSE / SPEED / SIZE / DISTRIBUTIONS)
  // ===========================================================================
  const SORT_META = {
    bubble:    { best: "O(n)", avg: "O(n²)", worst: "O(n²)", space: "O(1)", stable: "Stable" },
    selection: { best: "O(n²)", avg: "O(n²)", worst: "O(n²)", space: "O(1)", stable: "Unstable" },
    insertion: { best: "O(n)", avg: "O(n²)", worst: "O(n²)", space: "O(1)", stable: "Stable" },
    shell:     { best: "O(n log n)", avg: "O(n^1.3)", worst: "O(n²)", space: "O(1)", stable: "Unstable" },
    merge:     { best: "O(n log n)", avg: "O(n log n)", worst: "O(n log n)", space: "O(n)", stable: "Stable" },
    quick:     { best: "O(n log n)", avg: "O(n log n)", worst: "O(n²)", space: "O(log n)", stable: "Unstable" },
    heap:      { best: "O(n log n)", avg: "O(n log n)", worst: "O(n log n)", space: "O(1)", stable: "Unstable" },
    radix:     { best: "O(nk)", avg: "O(nk)", worst: "O(nk)", space: "O(n+k)", stable: "Stable" }
  };
  function updateSortBadges() {
    const m = SORT_META[document.getElementById("sortAlgo").value];
    document.getElementById("sortMetaBadges").innerHTML =
      `<span class="tag ok">Best: ${m.best}</span><span class="tag">Avg: ${m.avg}</span><span class="tag warn">Worst: ${m.worst}</span><span class="tag purple">Space: ${m.space}</span><span class="tag ${m.stable === "Stable" ? "ok" : "err"}">${m.stable}</span>`;
  }
  function generateSortArr() {
    const n = parseInt(document.getElementById("sortSize").value, 10) || 20;
    const dist = document.getElementById("sortDist").value;
    let a = [];
    if (dist === "random") a = Array.from({ length: n }, () => Math.floor(Math.random() * 90) + 10);
    else if (dist === "nearly") {
      a = Array.from({ length: n }, (_, i) => Math.round(12 + (i / n) * 84));
      for (let k = 0; k < Math.max(2, Math.floor(n / 6)); k++) { const x = Math.floor(Math.random() * n), y = Math.floor(Math.random() * n); [a[x], a[y]] = [a[y], a[x]]; }
    } else if (dist === "reversed") a = Array.from({ length: n }, (_, i) => Math.round(96 - (i / n) * 84));
    else a = Array.from({ length: n }, () => [20, 42, 66, 88][Math.floor(Math.random() * 4)]);
    state.sortArr = a;
    document.getElementById("sortStats").textContent = "Cmp: 0 | Swp: 0 | Writes: 0";
    renderSortBars();
  }
  function renderSortBars(cmp = [], swp = [], piv = -1, doneAll = false) {
    const max = Math.max(10, ...state.sortArr);
    const hideLbl = state.sortArr.length > 26;
    document.getElementById("sortBars").innerHTML = state.sortArr.map((v, i) => {
      const cls = doneAll ? "done" : i === piv ? "piv" : swp.includes(i) ? "swp" : cmp.includes(i) ? "cmp" : "";
      return `<div class="sort-bar ${cls}${hideLbl ? " hide-lbl" : ""}" style="height:${(v / max) * 100}%">${v}</div>`;
    }).join("");
  }
  async function waitSortTick() {
    while (state.sortPaused && !state.sortAbort) await sleep(60);
    if (state.sortAbort) throw new Error("ABORT");
    const spd = parseInt(document.getElementById("sortSpeed").value, 10) || 65;
    await sleep(Math.max(4, Math.round(190 - spd * 1.84)));
  }
  document.getElementById("sortAlgo").addEventListener("change", updateSortBadges);
  document.getElementById("sortDist").addEventListener("change", () => { if (!state.sorting) generateSortArr(); });
  document.getElementById("sortSize").addEventListener("input", (e) => {
    document.getElementById("sortSizeVal").textContent = e.target.value;
    if (!state.sorting) generateSortArr();
  });
  document.getElementById("sortSpeed").addEventListener("input", (e) => {
    const v = +e.target.value;
    document.getElementById("sortSpeedVal").textContent = v > 78 ? "Fast" : v > 38 ? "Med" : "Slow";
  });
  document.getElementById("btnSortShuffle").addEventListener("click", () => { if (!state.sorting) generateSortArr(); });
  document.getElementById("btnSortPause").addEventListener("click", (e) => {
    if (!state.sorting) return;
    state.sortPaused = !state.sortPaused;
    e.currentTarget.textContent = state.sortPaused ? "Resume" : "Pause";
  });
  document.getElementById("btnSortStop").addEventListener("click", () => { state.sortAbort = true; state.sortPaused = false; });

  document.getElementById("btnSortRun").addEventListener("click", async () => {
    if (state.sorting) return;
    state.sorting = true; state.sortPaused = false; state.sortAbort = false;
    document.getElementById("btnSortPause").disabled = false;
    document.getElementById("btnSortPause").textContent = "Pause";
    document.getElementById("btnSortStop").disabled = false;
    const algo = document.getElementById("sortAlgo").value;
    const a = state.sortArr;
    let cmp = 0, swp = 0, wr = 0;
    const upd = async (c = [], s = [], p = -1) => {
      document.getElementById("sortStats").textContent = `Cmp: ${cmp} | Swp: ${swp} | Writes: ${wr}`;
      renderSortBars(c, s, p, false);
      await waitSortTick();
    };
    const swap = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; swp++; wr += 2; };

    try {
      if (algo === "bubble") {
        for (let i = 0; i < a.length; i++) {
          let swapped = false;
          for (let j = 0; j < a.length - i - 1; j++) {
            cmp++;
            if (a[j] > a[j + 1]) { swap(j, j + 1); swapped = true; await upd([], [j, j + 1]); }
            else await upd([j, j + 1]);
          }
          if (!swapped) break;
        }
      } else if (algo === "selection") {
        for (let i = 0; i < a.length; i++) {
          let min = i;
          for (let j = i + 1; j < a.length; j++) { cmp++; if (a[j] < a[min]) min = j; await upd([min, j]); }
          if (min !== i) { swap(i, min); await upd([], [i, min]); }
        }
      } else if (algo === "insertion") {
        for (let i = 1; i < a.length; i++) {
          let j = i;
          while (j > 0) {
            cmp++;
            if (a[j - 1] > a[j]) { swap(j - 1, j); await upd([], [j - 1, j]); j--; }
            else { await upd([j - 1, j]); break; }
          }
        }
      } else if (algo === "shell") {
        for (let gap = Math.floor(a.length / 2); gap > 0; gap = Math.floor(gap / 2)) {
          for (let i = gap; i < a.length; i++) {
            let j = i;
            while (j >= gap) {
              cmp++;
              if (a[j - gap] > a[j]) { swap(j - gap, j); await upd([], [j - gap, j]); j -= gap; }
              else { await upd([j - gap, j]); break; }
            }
          }
        }
      } else if (algo === "merge") {
        const ms = async (l, r) => {
          if (l >= r) return;
          const m = (l + r) >> 1; await ms(l, m); await ms(m + 1, r);
          const tmp = []; let i = l, j = m + 1;
          while (i <= m && j <= r) { cmp++; if (a[i] <= a[j]) tmp.push(a[i++]); else tmp.push(a[j++]); }
          while (i <= m) tmp.push(a[i++]); while (j <= r) tmp.push(a[j++]);
          for (let k = 0; k < tmp.length; k++) { a[l + k] = tmp[k]; wr++; await upd([], [l + k]); }
        };
        await ms(0, a.length - 1);
      } else if (algo === "heap") {
        const hf = async (n, i) => {
          let largest = i, l = 2 * i + 1, r = 2 * i + 2;
          if (l < n) { cmp++; if (a[l] > a[largest]) largest = l; }
          if (r < n) { cmp++; if (a[r] > a[largest]) largest = r; }
          if (largest !== i) { swap(i, largest); await upd([], [i, largest]); await hf(n, largest); }
        };
        for (let i = Math.floor(a.length / 2) - 1; i >= 0; i--) await hf(a.length, i);
        for (let i = a.length - 1; i > 0; i--) { swap(0, i); await upd([], [0, i]); await hf(i, 0); }
      } else if (algo === "radix") {
        const maxVal = Math.max(...a);
        for (let exp = 1; Math.floor(maxVal / exp) > 0; exp *= 10) {
          const out = Array(a.length).fill(0), cnt = Array(10).fill(0);
          for (const v of a) cnt[Math.floor(v / exp) % 10]++;
          for (let d = 1; d < 10; d++) cnt[d] += cnt[d - 1];
          for (let i = a.length - 1; i >= 0; i--) {
            const d = Math.floor(a[i] / exp) % 10;
            out[--cnt[d]] = a[i];
          }
          for (let i = 0; i < a.length; i++) { a[i] = out[i]; wr++; await upd([], [i]); }
        }
      } else {
        const qs = async (l, r) => {
          if (l >= r) return;
          let p = l; const piv = a[r];
          for (let i = l; i < r; i++) {
            cmp++;
            if (a[i] < piv) { swap(i, p); await upd([], [i, p], r); p++; }
            else await upd([i], [], r);
          }
          swap(p, r); await upd([], [p, r], p);
          await qs(l, p - 1); await qs(p + 1, r);
        };
        await qs(0, a.length - 1);
      }
      renderSortBars([], [], -1, true);
      toast(`${algo.toUpperCase()} complete (${cmp} cmp, ${swp} swp, ${wr} writes)`, "ok");
    } catch (e) {
      renderSortBars();
      toast("Sorting stopped", "info");
    }
    state.sorting = false; state.sortPaused = false; state.sortAbort = false;
    document.getElementById("btnSortPause").disabled = true;
    document.getElementById("btnSortStop").disabled = true;
  });
  updateSortBadges();
  generateSortArr();

  // ===========================================================================
  // 9. REAL SVG TRIE TREE & REAL SVG DSU FOREST
  // ===========================================================================
  function trieInsert(word) {
    let cur = state.trieRoot;
    for (const c of word) { if (!cur.ch[c]) cur.ch[c] = { ch: {}, end: false }; cur = cur.ch[c]; }
    cur.end = true;
  }
  function trieDelete(word) {
    const del = (node, i) => {
      if (i === word.length) {
        if (!node.end) return false;
        node.end = false;
        return Object.keys(node.ch).length === 0;
      }
      const c = word[i];
      if (!node.ch[c]) return false;
      const shouldPrune = del(node.ch[c], i + 1);
      if (shouldPrune) { delete node.ch[c]; return !node.end && Object.keys(node.ch).length === 0; }
      return false;
    };
    del(state.trieRoot, 0);
  }
  function trieCollect(node, pfx, out) {
    if (node.end) out.push(pfx);
    Object.keys(node.ch).sort().forEach((c) => trieCollect(node.ch[c], pfx + c, out));
  }
  ["art", "arc", "area", "bst", "bin", "cat", "car", "set", "sort", "stack", "tree", "trie"].forEach(trieInsert);

  function renderTrie() {
    const allWords = []; trieCollect(state.trieRoot, "", allWords);
    document.getElementById("trieCountTag").textContent = `Words: ${allWords.length}`;
    const pfx = document.getElementById("triePrefixInput").value.trim().toLowerCase();
    // Match list & active prefix node set
    const activeNodes = new Set([state.trieRoot]);
    let cur = state.trieRoot, pfxValid = true;
    for (const c of pfx) {
      if (!cur.ch[c]) { pfxValid = false; break; }
      cur = cur.ch[c]; activeNodes.add(cur);
    }
    const hits = [];
    if (pfxValid) trieCollect(cur, pfx, hits);
    document.getElementById("trieResults").innerHTML = hits.length
      ? `Matches (${hits.length}) in O(${Math.max(1, pfx.length)}): <span style="color:#34d399">${hits.map(esc).join(", ")}</span>`
      : `No words starting with '${esc(pfx)}'.`;

    // Real SVG Trie layout (leaf-width allocation)
    const countLeaves = (n) => {
      const keys = Object.keys(n.ch);
      if (!keys.length) return 1;
      return keys.reduce((s, k) => s + countLeaves(n.ch[k]), 0);
    };
    let edges = "", nodes = "";
    const draw = (node, label, xMin, xMax, y) => {
      const x = (xMin + xMax) / 2;
      const keys = Object.keys(node.ch).sort();
      const total = Math.max(1, countLeaves(node));
      let curX = xMin;
      keys.forEach((k) => {
        const child = node.ch[k];
        const w = (countLeaves(child) / total) * (xMax - xMin);
        const cx = curX + w / 2;
        const on = activeNodes.has(node) && activeNodes.has(child);
        edges += `<line x1="${x}" y1="${y}" x2="${cx}" y2="${y + 44}" stroke="${on ? "#34d399" : "#334155"}" stroke-width="${on ? 2.6 : 1.5}"/>`;
        draw(child, k, curX, curX + w, y + 44);
        curX += w;
      });
      const on = activeNodes.has(node);
      const fill = node.end ? "#0d3b2e" : "#111827";
      const stroke = on ? "#34d399" : node.end ? "#fbbf24" : "#38bdf8";
      nodes += `<circle cx="${x}" cy="${y}" r="11.5" fill="${fill}" stroke="${stroke}" stroke-width="${on ? 2.5 : 1.6}"/>`;
      nodes += `<text x="${x}" y="${y + 4}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="10.5" font-weight="700">${label === "ROOT" ? "●" : esc(label)}</text>`;
    };
    draw(state.trieRoot, "ROOT", 12, 508, 22);
    document.getElementById("trieSvg").innerHTML = edges + nodes;
  }
  document.getElementById("triePrefixInput").addEventListener("input", renderTrie);
  document.getElementById("btnTrieAdd").addEventListener("click", () => {
    const w = document.getElementById("trieWordInput").value.trim().toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return;
    trieInsert(w.slice(0, 8));
    document.getElementById("trieWordInput").value = "";
    renderTrie(); toast(`Inserted '${w.slice(0, 8)}' into Trie`, "ok");
  });
  document.getElementById("btnTrieDel").addEventListener("click", () => {
    const w = document.getElementById("trieWordInput").value.trim().toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return;
    trieDelete(w);
    document.getElementById("trieWordInput").value = "";
    renderTrie(); toast(`Deleted '${w}' (unused branches pruned)`, "info");
  });

  // Real SVG DSU Forest (Union by Rank + Path Compression)
  function ufFindRaw(x) { while (state.ufParent[x] !== x) x = state.ufParent[x]; return x; }
  function ufFindCompress(x) {
    const steps = [];
    const root = ufFindRaw(x);
    let cur = x;
    while (state.ufParent[cur] !== root) {
      const next = state.ufParent[cur];
      steps.push(`${cur}: p ${next}→${root}`);
      state.ufParent[cur] = root;
      cur = next;
    }
    return { root, steps };
  }
  function renderUF() {
    const roots = [];
    for (let i = 0; i < 8; i++) if (state.ufParent[i] === i) roots.push(i);
    document.getElementById("ufCompTag").textContent = `Sets: ${roots.length}`;
    document.getElementById("ufVisual").innerHTML = state.ufParent.map((p, i) => `
      <div class="ds-cell${p === i ? " hi" : ""}" style="min-width:50px;padding:5px 7px">
        <div class="val" style="font-size:13px">${i}</div>
        <div class="idx">p=${p} r=${state.ufRank[i]}</div>
      </div>
    `).join("");

    // Build children map and draw SVG forest
    const ch = Array.from({ length: 8 }, () => []);
    for (let i = 0; i < 8; i++) if (state.ufParent[i] !== i) ch[state.ufParent[i]].push(i);
    const leaves = (u) => (ch[u].length ? ch[u].reduce((s, v) => s + leaves(v), 0) : 1);
    const totalW = Math.max(1, roots.reduce((s, r) => s + leaves(r), 0));
    let edges = "", nodes = "", xCur = 16;
    const drawTree = (u, xMin, xMax, y) => {
      const x = (xMin + xMax) / 2;
      const tot = Math.max(1, leaves(u));
      let cx = xMin;
      ch[u].forEach((v) => {
        const w = (leaves(v) / tot) * (xMax - xMin);
        edges += `<line x1="${x}" y1="${y}" x2="${cx + w / 2}" y2="${y + 46}" stroke="#475569" stroke-width="2"/>`;
        drawTree(v, cx, cx + w, y + 46);
        cx += w;
      });
      const isRoot = state.ufParent[u] === u;
      nodes += `<circle cx="${x}" cy="${y}" r="16" fill="${isRoot ? "#0d3b2e" : "#111827"}" stroke="${isRoot ? "#34d399" : "#38bdf8"}" stroke-width="${isRoot ? 2.6 : 1.8}"/>`;
      nodes += `<text x="${x}" y="${y + 5}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="700">${u}</text>`;
    };
    roots.forEach((r) => {
      const w = (leaves(r) / totalW) * 488;
      drawTree(r, xCur, xCur + w, 30);
      xCur += w;
    });
    document.getElementById("ufSvg").innerHTML = edges + nodes;
  }
  document.getElementById("btnUfUnion").addEventListener("click", () => {
    const a = Math.max(0, Math.min(7, parseInt(document.getElementById("ufA").value, 10) || 0));
    const b = Math.max(0, Math.min(7, parseInt(document.getElementById("ufB").value, 10) || 0));
    const fa = ufFindCompress(a), fb = ufFindCompress(b);
    if (fa.root === fb.root) {
      renderUF();
      document.getElementById("ufTrace").textContent = `${a} and ${b} are already in the same set (root ${fa.root}).`;
      return;
    }
    if (state.ufRank[fa.root] < state.ufRank[fb.root]) state.ufParent[fa.root] = fb.root;
    else if (state.ufRank[fa.root] > state.ufRank[fb.root]) state.ufParent[fb.root] = fa.root;
    else { state.ufParent[fb.root] = fa.root; state.ufRank[fa.root]++; }
    renderUF();
    document.getElementById("ufTrace").textContent = `Union by Rank(${a}, ${b}) → merged roots ${fa.root} & ${fb.root}. Path compressions: ${fa.steps.length + fb.steps.length}.`;
  });
  document.getElementById("btnUfFind").addEventListener("click", () => {
    const a = Math.max(0, Math.min(7, parseInt(document.getElementById("ufA").value, 10) || 0));
    const res = ufFindCompress(a);
    renderUF();
    document.getElementById("ufTrace").textContent = res.steps.length
      ? `Find(${a}) = root ${res.root} · FLATTENED: ${res.steps.join(", ")}`
      : `Find(${a}) = root ${res.root} (already directly attached — depth ≤ 1!).`;
  });
  document.getElementById("btnUfChain").addEventListener("click", () => {
    state.ufParent = [0, 0, 1, 2, 3, 5, 5, 6];
    state.ufRank = [4, 3, 2, 1, 0, 2, 1, 0];
    document.getElementById("ufA").value = "4";
    renderUF();
    document.getElementById("ufTrace").textContent = "Created deep chain 4→3→2→1→0! Click 'Find(a) / Compress' to watch node 4 flatten straight to root 0!";
  });
  document.getElementById("btnUfReset").addEventListener("click", () => {
    state.ufParent = [0, 1, 2, 3, 4, 5, 6, 7]; state.ufRank = [0, 0, 0, 0, 0, 0, 0, 0];
    renderUF(); document.getElementById("ufTrace").textContent = "DSU reset to 8 singleton sets.";
  });

  // ===========================================================================
  // TUTORIAL MODAL (20 LESSONS)
  // ===========================================================================
  function renderTutorial(idx = state.tutIndex) {
    const list = DS_TUTORIAL;
    state.tutIndex = Math.max(0, Math.min(list.length - 1, idx));
    const l = list[state.tutIndex];
    const pct = Math.round((state.completedLessons.size / list.length) * 100);
    document.getElementById("tutProgFill").style.width = `${pct}%`;
    document.getElementById("tutProgPct").textContent = `${pct}% (${state.completedLessons.size}/${list.length})`;
    document.getElementById("tutProgress").textContent = `Lesson ${state.tutIndex + 1} / ${list.length}`;
    document.getElementById("btnTutPrev").disabled = state.tutIndex === 0;
    document.getElementById("btnTutNext").disabled = state.tutIndex === list.length - 1;
    document.getElementById("tutSidebar").innerHTML = list.map((it, i) => `
      <button class="tut-nav-item${i === state.tutIndex ? " active" : ""}" data-idx="${i}">
        <span class="tut-nav-title">${esc(it.title)}${state.completedLessons.has(it.id) ? '<span class="tut-done-dot">&#10003;</span>' : ""}</span>
        <span class="tut-nav-badge">${esc(it.badge)}</span>
      </button>
    `).join("");
    const done = state.completedLessons.has(l.id);
    document.getElementById("tutContent").innerHTML = `
      <span class="tag">${esc(l.badge)}</span>
      <h3 class="tut-lesson-title">${esc(l.title)}</h3>
      <p class="tut-lesson-summary">${esc(l.summary)}</p>
      ${l.body}
      <div class="tut-done-bar">
        <span class="tab-meta">${done ? "Lesson completed!" : "Finished reading this lesson?"}</span>
        <button id="btnMarkDone" class="btn ${done ? "btn-run" : "btn-accent"} btn-xs">${done ? "&#10003; Completed" : "Mark Complete"}</button>
      </div>
    `;
    document.getElementById("btnMarkDone").addEventListener("click", () => {
      state.completedLessons.add(l.id);
      localStorage.setItem("dsStudioDone", JSON.stringify([...state.completedLessons]));
      toast(`Completed: ${l.title}`, "ok"); renderTutorial(state.tutIndex);
    });
  }
  document.getElementById("btnTutorial").addEventListener("click", () => { document.getElementById("tutModal").classList.remove("hidden"); renderTutorial(state.tutIndex); });
  document.getElementById("btnCloseTut").addEventListener("click", () => document.getElementById("tutModal").classList.add("hidden"));
  document.getElementById("tutModal").addEventListener("click", (e) => { if (e.target.id === "tutModal") e.target.classList.add("hidden"); });
  document.getElementById("tutSidebar").addEventListener("click", (e) => { const b = e.target.closest(".tut-nav-item"); if (b) renderTutorial(parseInt(b.dataset.idx, 10)); });
  document.getElementById("btnTutPrev").addEventListener("click", () => renderTutorial(state.tutIndex - 1));
  document.getElementById("btnTutNext").addEventListener("click", () => renderTutorial(state.tutIndex + 1));
  document.getElementById("btnResetTutProg").addEventListener("click", () => { state.completedLessons.clear(); localStorage.removeItem("dsStudioDone"); renderTutorial(state.tutIndex); });
  document.getElementById("btnTutTry").addEventListener("click", () => { const l = DS_TUTORIAL[state.tutIndex]; document.getElementById("tutModal").classList.add("hidden"); if (l && l.lab) switchView(l.lab); });

  // ===========================================================================
  // BIG-O & INTERVIEW PATTERNS REFERENCE MODAL
  // ===========================================================================
  function renderRef() {
    const q = document.getElementById("refSearch").value.trim().toLowerCase();
    if (state.refTab === "bigo") {
      const rows = DS_REFERENCE.filter((r) => !q || r.name.toLowerCase().includes(q) || r.note.toLowerCase().includes(q) || r.time.toLowerCase().includes(q));
      document.getElementById("refContent").innerHTML = rows.map((r) => `
        <div class="ref-row"><strong>${esc(r.name)}</strong><code>Time: ${esc(r.time)}</code><code>Space: ${esc(r.space)}</code><span class="tab-meta">${esc(r.note)}</span></div>
      `).join("") || `<div class="tab-meta">No matches.</div>`;
    } else {
      const pats = (window.DS_PATTERNS || []).filter((p) => !q || p.name.toLowerCase().includes(q) || p.when.toLowerCase().includes(q) || p.problems.toLowerCase().includes(q) || p.idea.toLowerCase().includes(q));
      document.getElementById("refContent").innerHTML = `<div class="pattern-grid">` + pats.map((p) => `
        <div class="pattern-card">
          <h4>${esc(p.name)} <span class="tag ok">${esc(p.complexity)}</span></h4>
          <p><strong>When:</strong> ${esc(p.when)}</p>
          <p>${esc(p.idea)}</p>
          <p class="tab-meta"><strong>Classic:</strong> ${esc(p.problems)}</p>
          <pre>${esc(p.template)}</pre>
        </div>
      `).join("") + `</div>` || `<div class="tab-meta">No matching patterns.</div>`;
    }
  }
  document.querySelectorAll("#refTabToggle button").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#refTabToggle button").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      state.refTab = b.dataset.tab;
      renderRef();
    });
  });
  document.getElementById("btnReference").addEventListener("click", () => { document.getElementById("refModal").classList.remove("hidden"); renderRef(); });
  document.getElementById("btnCloseRef").addEventListener("click", () => document.getElementById("refModal").classList.add("hidden"));
  document.getElementById("refModal").addEventListener("click", (e) => { if (e.target.id === "refModal") e.target.classList.add("hidden"); });
  document.getElementById("refSearch").addEventListener("input", renderRef);

  // ===========================================================================
  // CTRL+K PALETTE & KEYBOARD SHORTCUTS (1–9 + Ctrl+K + Esc)
  // ===========================================================================
  const LAB_LABELS = {
    array: "Arrays, Search Race & Sliding Window",
    linkedlist: "Linked List & Floyd's Cycle Detection",
    stackqueue: "Stack, Queue, Brackets & Shunting-Yard",
    bst: "BST + AVL Self-Balancing Tree",
    heap: "Min / Max Heap & O(n) Heapify",
    hashmap: "Hash Table (Chaining / Probing / Rehash)",
    graph: "Graphs (BFS, DFS, Dijkstra, MST, Topo)",
    sorting: "Sorting Studio (8 Algorithms)",
    trie: "Real SVG Trie & DSU Forest",
    dp: "Dynamic Programming Lab (Knapsack/LCS/Coin/Edit)",
    advanced: "Segment Tree & Bloom Filter Lab",
    bigo: "Big-O Curves & Wall-Clock Estimator"
  };
  const PALETTE = [
    ...VIEWS.map((v, i) => ({ label: `Lab: ${LAB_LABELS[v]}`, tag: i < 9 ? String(i + 1) : "Go", run: () => switchView(v) })),
    { label: "Open Tutorial Academy (20 Lessons)", tag: "Learn", run: () => { document.getElementById("tutModal").classList.remove("hidden"); renderTutorial(state.tutIndex); } },
    { label: "Open Big-O Cheat Sheet", tag: "Ref", run: () => { state.refTab = "bigo"; document.getElementById("refModal").classList.remove("hidden"); renderRef(); } },
    { label: "Open Coding Interview Patterns (12)", tag: "Patterns", run: () => { state.refTab = "patterns"; document.querySelectorAll("#refTabToggle button").forEach((x) => x.classList.toggle("active", x.dataset.tab === "patterns")); document.getElementById("refModal").classList.remove("hidden"); renderRef(); } }
  ];
  function openPalette() {
    document.getElementById("paletteModal").classList.remove("hidden");
    const inp = document.getElementById("paletteInput");
    inp.value = ""; renderPalette(""); inp.focus();
  }
  function renderPalette(q) {
    const list = PALETTE.filter((it) => !q || it.label.toLowerCase().includes(q.toLowerCase()));
    const el = document.getElementById("paletteList");
    el.innerHTML = list.map((it, i) => `<button class="palette-item" data-pi="${i}"><span>${esc(it.label)}</span><code>${it.tag}</code></button>`).join("");
    el.querySelectorAll(".palette-item").forEach((b) => b.addEventListener("click", () => {
      document.getElementById("paletteModal").classList.add("hidden");
      list[+b.dataset.pi].run();
    }));
  }
  document.getElementById("btnPalette").addEventListener("click", openPalette);
  document.getElementById("paletteModal").addEventListener("click", (e) => { if (e.target.id === "paletteModal") e.target.classList.add("hidden"); });
  document.getElementById("paletteInput").addEventListener("input", (e) => renderPalette(e.target.value));

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); return; }
    if (e.key === "Escape") { ["tutModal", "refModal", "paletteModal"].forEach((id) => document.getElementById(id).classList.add("hidden")); return; }
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < 9) switchView(VIEWS[idx]);
    }
  });

  // ---- Boot ----
  if (window.DSAdvanced) window.DSAdvanced.init(toast);
  renderArray();
  renderWindow();
  renderGraph();
})();
