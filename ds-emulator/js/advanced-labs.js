/* ============================================================================
   DS Studio — Advanced Labs Module
   Dynamic Programming · Segment Tree · Bloom Filter · Big-O Estimator
   ============================================================================ */
(function (global) {
  "use strict";

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let toastFn = () => {};
  const toast = (msg, kind = "info") => toastFn(msg, kind);

  // ===========================================================================
  // 10. DYNAMIC PROGRAMMING LAB
  // ===========================================================================
  const dpState = {
    algo: "knapsack",
    steps: [],
    stepIdx: -1,
    playing: false,
    rows: 0,
    cols: 0,
    rowHeaders: [],
    colHeaders: [],
    table: [],
    backtrackPath: new Set(),
    answerText: "",
    // Inputs
    ksItems: [
      { name: "Watch", wt: 2, val: 6 },
      { name: "Camera", wt: 3, val: 10 },
      { name: "Laptop", wt: 4, val: 12 },
      { name: "Guitar", wt: 5, val: 15 }
    ],
    ksCap: 8,
    lcsA: "ABCBDAB",
    lcsB: "BDCAB",
    coinList: "1, 3, 4",
    coinTarget: 10,
    editA: "KITTEN",
    editB: "SITTING"
  };

  function keyRC(r, c) { return `${r},${c}`; }

  function renderDpControls() {
    const box = document.getElementById("dpControls");
    const title = document.getElementById("dpTitle");
    const formula = document.getElementById("dpFormula");
    if (dpState.algo === "knapsack") {
      title.textContent = "0/1 Knapsack Problem";
      formula.innerHTML = `dp[i][w] = max(dp[i-1][w], &nbsp;val[i] + dp[i-1][w - wt[i]]) &nbsp;if w &ge; wt[i] &nbsp;else dp[i-1][w]`;
      box.innerHTML = `
        <span class="tab-meta">Items: ${dpState.ksItems.map((it) => `${it.name}(w=${it.wt},$${it.val})`).join(" · ")}</span>
        <label class="inline-lbl">Capacity W: <input id="dpKsCap" type="number" min="4" max="12" value="${dpState.ksCap}" class="num-input sm" /></label>
        <button id="btnDpApply" class="btn btn-ghost btn-xs">Apply</button>
      `;
      document.getElementById("btnDpApply").addEventListener("click", () => {
        dpState.ksCap = Math.max(4, Math.min(12, parseInt(document.getElementById("dpKsCap").value, 10) || 8));
        buildDpProblem();
      });
    } else if (dpState.algo === "lcs") {
      title.textContent = "Longest Common Subsequence (LCS)";
      formula.innerHTML = `if A[i-1] == B[j-1]: dp[i][j] = 1 + dp[i-1][j-1] &nbsp;&nbsp;else: max(dp[i-1][j], dp[i][j-1])`;
      box.innerHTML = `
        <label class="inline-lbl">A: <input id="dpLcsA" type="text" maxlength="9" value="${esc(dpState.lcsA)}" style="width:110px;font-family:var(--font-mono)" /></label>
        <label class="inline-lbl">B: <input id="dpLcsB" type="text" maxlength="9" value="${esc(dpState.lcsB)}" style="width:110px;font-family:var(--font-mono)" /></label>
        <button id="btnDpApply" class="btn btn-ghost btn-xs">Apply</button>
      `;
      document.getElementById("btnDpApply").addEventListener("click", () => {
        dpState.lcsA = (document.getElementById("dpLcsA").value || "ABC").toUpperCase().slice(0, 9);
        dpState.lcsB = (document.getElementById("dpLcsB").value || "AC").toUpperCase().slice(0, 9);
        buildDpProblem();
      });
    } else if (dpState.algo === "coin") {
      title.textContent = "Coin Change (Minimum Coins)";
      formula.innerHTML = `dp[a] = min<sub>c &isin; coins, c &le; a</sub> (1 + dp[a - c]), &nbsp;dp[0] = 0`;
      box.innerHTML = `
        <label class="inline-lbl">Coins: <input id="dpCoins" type="text" value="${esc(dpState.coinList)}" style="width:120px;font-family:var(--font-mono)" /></label>
        <label class="inline-lbl">Target: <input id="dpCoinTarget" type="number" min="1" max="18" value="${dpState.coinTarget}" class="num-input sm" /></label>
        <button id="btnDpApply" class="btn btn-ghost btn-xs">Apply</button>
      `;
      document.getElementById("btnDpApply").addEventListener("click", () => {
        dpState.coinList = document.getElementById("dpCoins").value || "1, 3, 4";
        dpState.coinTarget = Math.max(1, Math.min(18, parseInt(document.getElementById("dpCoinTarget").value, 10) || 10));
        buildDpProblem();
      });
    } else {
      title.textContent = "Edit Distance (Levenshtein)";
      formula.innerHTML = `if A[i-1] == B[j-1]: dp[i-1][j-1] &nbsp;else: 1 + min(dp[i-1][j] del, dp[i][j-1] ins, dp[i-1][j-1] rep)`;
      box.innerHTML = `
        <label class="inline-lbl">From: <input id="dpEditA" type="text" maxlength="9" value="${esc(dpState.editA)}" style="width:110px;font-family:var(--font-mono)" /></label>
        <label class="inline-lbl">To: <input id="dpEditB" type="text" maxlength="9" value="${esc(dpState.editB)}" style="width:110px;font-family:var(--font-mono)" /></label>
        <button id="btnDpApply" class="btn btn-ghost btn-xs">Apply</button>
      `;
      document.getElementById("btnDpApply").addEventListener("click", () => {
        dpState.editA = (document.getElementById("dpEditA").value || "CAT").toUpperCase().slice(0, 9);
        dpState.editB = (document.getElementById("dpEditB").value || "CUT").toUpperCase().slice(0, 9);
        buildDpProblem();
      });
    }
  }

  function buildDpProblem() {
    dpState.playing = false;
    dpState.steps = [];
    dpState.stepIdx = -1;
    dpState.backtrackPath = new Set();
    dpState.answerText = "";

    if (dpState.algo === "knapsack") {
      const items = dpState.ksItems, W = dpState.ksCap, n = items.length;
      const dp = Array.from({ length: n + 1 }, () => Array(W + 1).fill(0));
      dpState.rows = n + 1; dpState.cols = W + 1;
      dpState.rowHeaders = ["∅", ...items.map((it) => `${it.name} (${it.wt},$${it.val})`)];
      dpState.colHeaders = Array.from({ length: W + 1 }, (_, w) => `w=${w}`);
      for (let i = 1; i <= n; i++) {
        const it = items[i - 1];
        for (let w = 0; w <= W; w++) {
          const skip = dp[i - 1][w];
          const take = w >= it.wt ? it.val + dp[i - 1][w - it.wt] : -1;
          dp[i][w] = Math.max(skip, take);
          const deps = [keyRC(i - 1, w)];
          if (w >= it.wt) deps.push(keyRC(i - 1, w - it.wt));
          dpState.steps.push({
            r: i, c: w, val: dp[i][w], deps,
            msg: take > skip
              ? `dp[${i}][${w}] = TAKE ${it.name}: $${it.val} + dp[${i - 1}][${w - it.wt}](${dp[i - 1][w - it.wt]}) = $${dp[i][w]} (vs skip $${skip})`
              : `dp[${i}][${w}] = SKIP ${it.name}: keep dp[${i - 1}][${w}] = $${skip}${w >= it.wt ? ` (vs take $${take})` : " (too heavy)"}`
          });
        }
      }
      // Backtrack
      let w = W; const picked = [];
      for (let i = n; i >= 0; i--) {
        dpState.backtrackPath.add(keyRC(i, w));
        if (i > 0 && dp[i][w] !== dp[i - 1][w]) {
          picked.push(items[i - 1].name);
          w -= items[i - 1].wt;
        }
      }
      picked.reverse();
      dpState.table = Array.from({ length: n + 1 }, (_, r) => Array.from({ length: W + 1 }, (_, c) => (r === 0 ? 0 : null)));
      dpState.answerText = `Optimal Max Value = $${dp[n][W]} · Selected Items: [${picked.join(", ") || "none"}]`;
    } else if (dpState.algo === "lcs") {
      const A = dpState.lcsA, B = dpState.lcsB, m = A.length, n = B.length;
      const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
      dpState.rows = m + 1; dpState.cols = n + 1;
      dpState.rowHeaders = ["∅", ...A.split("")];
      dpState.colHeaders = ["∅", ...B.split("")];
      for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
          if (A[i - 1] === B[j - 1]) {
            dp[i][j] = 1 + dp[i - 1][j - 1];
            dpState.steps.push({
              r: i, c: j, val: dp[i][j], deps: [keyRC(i - 1, j - 1)],
              msg: `Match '${A[i - 1]}' == '${B[j - 1]}': dp[${i}][${j}] = 1 + diag(${dp[i - 1][j - 1]}) = ${dp[i][j]}`
            });
          } else {
            dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
            dpState.steps.push({
              r: i, c: j, val: dp[i][j], deps: [keyRC(i - 1, j), keyRC(i, j - 1)],
              msg: `Mismatch '${A[i - 1]}' != '${B[j - 1]}': max(up=${dp[i - 1][j]}, left=${dp[i][j - 1]}) = ${dp[i][j]}`
            });
          }
        }
      }
      let r = m, c = n; const chars = [];
      while (r > 0 || c > 0) {
        dpState.backtrackPath.add(keyRC(r, c));
        if (r > 0 && c > 0 && A[r - 1] === B[c - 1]) { chars.push(A[r - 1]); r--; c--; }
        else if (r > 0 && (c === 0 || dp[r - 1][c] >= dp[r][c - 1])) r--;
        else c--;
      }
      dpState.backtrackPath.add(keyRC(0, 0));
      chars.reverse();
      dpState.table = Array.from({ length: m + 1 }, (_, rr) => Array.from({ length: n + 1 }, (_, cc) => (rr === 0 || cc === 0 ? 0 : null)));
      dpState.answerText = `LCS Length = ${dp[m][n]} · Reconstructed Subsequence: "${chars.join("") || "(empty)"}"`;
    } else if (dpState.algo === "coin") {
      const coins = dpState.coinList.split(",").map((x) => parseInt(x.trim(), 10)).filter((x) => x > 0 && x <= 50);
      const safeCoins = coins.length ? [...new Set(coins)].sort((a, b) => a - b) : [1, 3, 4];
      const T = dpState.coinTarget;
      const INF = 1e9;
      const dp = Array(T + 1).fill(INF);
      const choice = Array(T + 1).fill(-1);
      dp[0] = 0;
      dpState.rows = 2; dpState.cols = T + 1;
      dpState.rowHeaders = ["Min Coins", "Coin Used"];
      dpState.colHeaders = Array.from({ length: T + 1 }, (_, a) => `${a}`);
      for (let a = 1; a <= T; a++) {
        const deps = [];
        let bestCoin = -1;
        for (const c of safeCoins) {
          if (c <= a) {
            deps.push(keyRC(0, a - c));
            if (dp[a - c] + 1 < dp[a]) {
              dp[a] = dp[a - c] + 1;
              bestCoin = c;
            }
          }
        }
        choice[a] = bestCoin;
        dpState.steps.push({
          r: 0, c: a, val: dp[a] >= INF ? "∞" : dp[a], extraRow1: bestCoin === -1 ? "–" : `+${bestCoin}`, deps,
          msg: bestCoin === -1
            ? `Amount ${a}: unreachable with [${safeCoins.join(", ")}]`
            : `dp[${a}] = ${dp[a]} coins (use coin ${bestCoin} + dp[${a - bestCoin}])`
        });
      }
      if (dp[T] < INF) {
        let cur = T; const used = [];
        while (cur > 0 && choice[cur] > 0) {
          dpState.backtrackPath.add(keyRC(0, cur));
          dpState.backtrackPath.add(keyRC(1, cur));
          used.push(choice[cur]);
          cur -= choice[cur];
        }
        dpState.backtrackPath.add(keyRC(0, 0));
        dpState.answerText = `Min Coins for ${T} = ${dp[T]} · Coins Used: [${used.join(" + ")}]`;
      } else {
        dpState.answerText = `Amount ${T} cannot be formed using coins [${safeCoins.join(", ")}].`;
      }
      dpState.table = [
        Array.from({ length: T + 1 }, (_, a) => (a === 0 ? 0 : null)),
        Array.from({ length: T + 1 }, (_, a) => (a === 0 ? "start" : null))
      ];
    } else {
      const A = dpState.editA, B = dpState.editB, m = A.length, n = B.length;
      const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
      dpState.rows = m + 1; dpState.cols = n + 1;
      dpState.rowHeaders = ["∅", ...A.split("")];
      dpState.colHeaders = ["∅", ...B.split("")];
      for (let i = 0; i <= m; i++) dp[i][0] = i;
      for (let j = 0; j <= n; j++) dp[0][j] = j;
      for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
          if (A[i - 1] === B[j - 1]) {
            dp[i][j] = dp[i - 1][j - 1];
            dpState.steps.push({
              r: i, c: j, val: dp[i][j], deps: [keyRC(i - 1, j - 1)],
              msg: `Same '${A[i - 1]}' == '${B[j - 1]}': cost 0 + diag(${dp[i - 1][j - 1]}) = ${dp[i][j]}`
            });
          } else {
            const del = dp[i - 1][j], ins = dp[i][j - 1], rep = dp[i - 1][j - 1];
            dp[i][j] = 1 + Math.min(del, ins, rep);
            dpState.steps.push({
              r: i, c: j, val: dp[i][j], deps: [keyRC(i - 1, j), keyRC(i, j - 1), keyRC(i - 1, j - 1)],
              msg: `'${A[i - 1]}' -> '${B[j - 1]}': 1 + min(del=${del}, ins=${ins}, rep=${rep}) = ${dp[i][j]}`
            });
          }
        }
      }
      let r = m, c = n; const ops = [];
      while (r > 0 || c > 0) {
        dpState.backtrackPath.add(keyRC(r, c));
        if (r > 0 && c > 0 && A[r - 1] === B[c - 1]) { r--; c--; }
        else if (r > 0 && c > 0 && dp[r][c] === 1 + dp[r - 1][c - 1]) { ops.push(`replace ${A[r - 1]}→${B[c - 1]}`); r--; c--; }
        else if (r > 0 && dp[r][c] === 1 + dp[r - 1][c]) { ops.push(`delete ${A[r - 1]}`); r--; }
        else { ops.push(`insert ${B[c - 1]}`); c--; }
      }
      dpState.backtrackPath.add(keyRC(0, 0));
      ops.reverse();
      dpState.table = Array.from({ length: m + 1 }, (_, rr) => Array.from({ length: n + 1 }, (_, cc) => (rr === 0 ? cc : cc === 0 ? rr : null)));
      dpState.answerText = `Edit Distance = ${dp[m][n]} · Operations: ${ops.join(", ") || "none (identical)"}`;
    }

    renderDpControls();
    renderDpTable(false);
    document.getElementById("dpTrace").textContent = "Ready. Step through cells one by one, animate, or solve & backtrack!";
  }

  function renderDpTable(showPath) {
    const tbl = document.getElementById("dpTable");
    const step = dpState.stepIdx >= 0 ? dpState.steps[dpState.stepIdx] : null;
    const deps = new Set(step ? step.deps : []);
    let html = `<thead><tr><th></th>${dpState.colHeaders.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>`;
    for (let r = 0; r < dpState.rows; r++) {
      html += `<tr><th>${esc(dpState.rowHeaders[r])}</th>`;
      for (let c = 0; c < dpState.cols; c++) {
        const v = dpState.table[r][c];
        const k = keyRC(r, c);
        let cls = v === null ? "empty" : "filled";
        if (showPath && dpState.backtrackPath.has(k)) cls = "path";
        else if (step && step.r === r && step.c === c) cls = "cur";
        else if (step && deps.has(k)) cls = "dep";
        html += `<td class="${cls}">${v === null ? "·" : esc(v)}</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody>`;
    tbl.innerHTML = html;
  }

  function stepDp() {
    if (dpState.stepIdx + 1 >= dpState.steps.length) {
      renderDpTable(true);
      document.getElementById("dpTrace").innerHTML = `<span style="color:#34d399">&#10003; COMPLETE!</span> ${esc(dpState.answerText)}`;
      return false;
    }
    dpState.stepIdx++;
    const s = dpState.steps[dpState.stepIdx];
    dpState.table[s.r][s.c] = s.val;
    if (s.extraRow1 !== undefined) dpState.table[1][s.c] = s.extraRow1;
    const done = dpState.stepIdx === dpState.steps.length - 1;
    renderDpTable(done);
    document.getElementById("dpTrace").innerHTML = done
      ? `${esc(s.msg)}<br><span style="color:#34d399">&#10003; BACKTRACKED:</span> ${esc(dpState.answerText)}`
      : `Step ${dpState.stepIdx + 1}/${dpState.steps.length}: ${esc(s.msg)}`;
    return !done;
  }

  function solveAllDp() {
    dpState.playing = false;
    while (dpState.stepIdx + 1 < dpState.steps.length) {
      dpState.stepIdx++;
      const s = dpState.steps[dpState.stepIdx];
      dpState.table[s.r][s.c] = s.val;
      if (s.extraRow1 !== undefined) dpState.table[1][s.c] = s.extraRow1;
    }
    renderDpTable(true);
    document.getElementById("dpTrace").innerHTML = `<span style="color:#34d399">&#10003; SOLVED &amp; BACKTRACKED:</span> ${esc(dpState.answerText)}`;
    toast("DP table solved & optimal path highlighted!", "ok");
  }

  // ===========================================================================
  // 11A. SEGMENT TREE SVG
  // ===========================================================================
  const segState = {
    mode: "sum",
    base: [3, 8, 6, 4, 2, 7, 5, 9],
    arr: [3, 8, 6, 4, 2, 7, 5, 9],
    tree: [],
    colors: {}
  };
  const segComb = (a, b) => (segState.mode === "sum" ? a + b : Math.min(a, b));
  const segId = () => (segState.mode === "sum" ? 0 : Infinity);

  function buildSegTree() {
    const n = segState.arr.length;
    segState.tree = Array(4 * n).fill(0);
    const build = (idx, l, r) => {
      if (l === r) { segState.tree[idx] = segState.arr[l]; return; }
      const m = (l + r) >> 1;
      build(idx * 2, l, m);
      build(idx * 2 + 1, m + 1, r);
      segState.tree[idx] = segComb(segState.tree[idx * 2], segState.tree[idx * 2 + 1]);
    };
    build(1, 0, n - 1);
  }

  function renderSegTree() {
    const svg = document.getElementById("segSvg");
    const n = segState.arr.length;
    let edges = "", nodes = "";
    const draw = (idx, l, r, x, y, sp) => {
      const m = (l + r) >> 1;
      if (l < r) {
        edges += `<line x1="${x}" y1="${y}" x2="${x - sp}" y2="${y + 62}" stroke="#334155" stroke-width="2"/>`;
        edges += `<line x1="${x}" y1="${y}" x2="${x + sp}" y2="${y + 62}" stroke="#334155" stroke-width="2"/>`;
        draw(idx * 2, l, m, x - sp, y + 62, sp * 0.5);
        draw(idx * 2 + 1, m + 1, r, x + sp, y + 62, sp * 0.5);
      }
      const st = segState.colors[idx];
      const stroke = st === "full" ? "#34d399" : st === "part" ? "#fbbf24" : "#38bdf8";
      const fill = st === "full" ? "#0d3b2e" : st === "part" ? "#3b2c0a" : "#111827";
      const w = l === r ? 46 : 56;
      nodes += `<rect x="${x - w / 2}" y="${y - 19}" width="${w}" height="38" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${st ? 2.6 : 1.7}"/>`;
      nodes += `<text x="${x}" y="${y - 1}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="13" font-weight="800">${segState.tree[idx]}</text>`;
      nodes += `<text x="${x}" y="${y + 13}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">[${l},${r}]</text>`;
    };
    draw(1, 0, n - 1, 390, 32, 190);
    svg.innerHTML = edges + nodes;
  }

  function querySeg(ql, qr) {
    segState.colors = {};
    const visited = [];
    const n = segState.arr.length;
    const go = (idx, l, r) => {
      if (qr < l || r < ql) return segId();
      if (ql <= l && r <= qr) {
        segState.colors[idx] = "full";
        visited.push(`[${l},${r}]=${segState.tree[idx]}`);
        return segState.tree[idx];
      }
      segState.colors[idx] = "part";
      const m = (l + r) >> 1;
      return segComb(go(idx * 2, l, m), go(idx * 2 + 1, m + 1, r));
    };
    const ans = go(1, 0, n - 1);
    renderSegTree();
    document.getElementById("segTrace").innerHTML =
      `${segState.mode.toUpperCase()}[${ql}..${qr}] = <strong style="color:#34d399">${ans}</strong> · Contributing O(log n) segments (${visited.length}): <code>${visited.join(" , ")}</code> (vs scanning ${qr - ql + 1} array cells).`;
  }

  function updateSeg(pos, val) {
    segState.colors = {};
    const n = segState.arr.length;
    segState.arr[pos] = val;
    const path = [];
    const go = (idx, l, r) => {
      path.push(`[${l},${r}]`);
      if (l === r) {
        segState.tree[idx] = val;
        segState.colors[idx] = "full";
        return;
      }
      segState.colors[idx] = "part";
      const m = (l + r) >> 1;
      if (pos <= m) go(idx * 2, l, m); else go(idx * 2 + 1, m + 1, r);
      segState.tree[idx] = segComb(segState.tree[idx * 2], segState.tree[idx * 2 + 1]);
    };
    go(1, 0, n - 1);
    renderSegTree();
    document.getElementById("segTrace").innerHTML =
      `Point Update: <code>arr[${pos}] = ${val}</code> · Updated ${path.length} nodes along O(log n) path: <code>${path.join(" → ")}</code>`;
  }

  // ===========================================================================
  // 11B. BLOOM FILTER (k = 3)
  // ===========================================================================
  const bloomState = { m: 32, bits: [], truth: new Set(), lastIdx: [], lastKind: "" };

  function bloomHashes(str, m) {
    let h1 = 5381, h2 = 2166136261, h3 = 7;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = ((h1 << 5) + h1 + c) >>> 0;
      h2 = Math.imul(h2 ^ c, 16777619) >>> 0;
      h3 = (h3 * 31 + c * (i + 3)) >>> 0;
    }
    return [h1 % m, h2 % m, ((h1 + h2 + h3) >>> 0) % m];
  }

  function resetBloom() {
    bloomState.m = parseInt(document.getElementById("bloomSize").value, 10) || 32;
    bloomState.bits = Array(bloomState.m).fill(0);
    bloomState.truth.clear();
    bloomState.lastIdx = [];
    bloomState.lastKind = "";
    renderBloom();
    document.getElementById("bloomTrace").textContent = "Bloom filter cleared. Insert keys or click 'Insert Sample Keys'.";
  }

  function renderBloom() {
    const m = bloomState.m, n = bloomState.truth.size, k = 3;
    const setCount = bloomState.bits.reduce((a, b) => a + b, 0);
    const fpp = n === 0 ? 0 : Math.pow(1 - Math.exp((-k * n) / m), k);
    document.getElementById("bloomN").textContent = String(n);
    document.getElementById("bloomSet").textContent = `${setCount} / ${m}`;
    document.getElementById("bloomFpp").textContent = `${(fpp * 100).toFixed(2)}%`;

    const hiSet = new Set(bloomState.lastIdx);
    document.getElementById("bloomBits").innerHTML = bloomState.bits.map((b, i) => {
      let cls = b ? "on" : "";
      if (hiSet.has(i)) cls = bloomState.lastKind === "miss" ? "miss" : "hit";
      return `<div class="bloom-bit ${cls}"><div class="bval">${b}</div><div class="bidx">${i}</div></div>`;
    }).join("");
  }

  // ===========================================================================
  // 12. ENRICHED BIG-O CURVES & WALL-CLOCK ESTIMATOR
  // ===========================================================================
  let bigOScale = "linear";

  function fmtOps(x) {
    if (!Number.isFinite(x) || x > 1e30) return "> 10³⁰";
    if (x >= 1e12) return x.toExponential(2);
    if (x >= 1e6) return (x / 1e6).toFixed(2) + "M";
    if (x >= 1e3) return Math.round(x).toLocaleString();
    return x < 10 && !Number.isInteger(x) ? x.toFixed(1) : String(Math.round(x));
  }

  function fmtTime(ops) {
    const sec = ops / 1e8;
    if (!Number.isFinite(sec) || sec > 3.15e17) return "> age of universe";
    if (sec >= 3.15e7) return `${(sec / 3.15e7).toExponential(1)} yrs`;
    if (sec >= 86400) return `${(sec / 86400).toFixed(1)} days`;
    if (sec >= 3600) return `${(sec / 3600).toFixed(1)} hrs`;
    if (sec >= 60) return `${(sec / 60).toFixed(1)} min`;
    if (sec >= 1) return `${sec.toFixed(2)} s`;
    if (sec >= 1e-3) return `${(sec * 1e3).toFixed(2)} ms`;
    if (sec >= 1e-6) return `${(sec * 1e6).toFixed(2)} µs`;
    return `${(sec * 1e9).toFixed(0)} ns`;
  }

  function renderBigO() {
    const svg = document.getElementById("bigOSvg");
    const w = 635, h = 215, ox = 52, oy = 32;
    const curves = [
      { label: "O(1)", color: "#34d399", fn: () => 1, ex: "Array index, Stack push/pop" },
      { label: "O(log n)", color: "#22d3ee", fn: (n) => Math.max(1, Math.log2(n)), ex: "Binary search, AVL, SegTree" },
      { label: "O(n)", color: "#38bdf8", fn: (n) => n, ex: "Linear scan, Sliding window" },
      { label: "O(n log n)", color: "#fbbf24", fn: (n) => Math.max(1, n * Math.log2(Math.max(1, n))), ex: "Merge, Quick, Heap Sort" },
      { label: "O(n²)", color: "#fb7185", fn: (n) => n * n, ex: "Bubble/Selection/Insertion" },
      { label: "O(2ⁿ)", color: "#a78bfa", fn: (n) => Math.pow(2, n), ex: "Subsets, naive Fibonacci" }
    ];

    const maxY = bigOScale === "log" ? Math.log10(Math.pow(2, 20)) : 200;
    const mapY = (val) => {
      if (bigOScale === "log") {
        const lv = Math.log10(Math.max(1, val));
        return oy + h - (Math.min(maxY, lv) / maxY) * h;
      }
      return oy + h - (Math.min(maxY, val) / maxY) * h;
    };

    let s = "";
    // Horizontal grid lines
    for (let g = 0; g <= 4; g++) {
      const gy = oy + (g / 4) * h;
      s += `<line x1="${ox}" y1="${gy}" x2="${ox + w}" y2="${gy}" stroke="#1e293b" stroke-dasharray="3,4"/>`;
    }
    s += `<line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy + h}" stroke="#475569"/>`;
    s += `<line x1="${ox}" y1="${oy + h}" x2="${ox + w}" y2="${oy + h}" stroke="#475569"/>`;
    s += `<text x="${ox + w / 2}" y="${oy + h + 26}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="11">Input size N (1 → 20) · ${bigOScale === "log" ? "Log₁₀ Y-axis" : "Capped linear Y-axis (max 200 ops)"}</text>`;

    curves.forEach((c, ci) => {
      const pts = [];
      for (let n = 1; n <= 20; n++) {
        pts.push(`${(ox + ((n - 1) / 19) * w).toFixed(1)},${mapY(c.fn(n)).toFixed(1)}`);
      }
      s += `<polyline points="${pts.join(" ")}" fill="none" stroke="${c.color}" stroke-width="2.4"/>`;
      s += `<text x="${ox + 8 + ci * 106}" y="18" fill="${c.color}" font-family="monospace" font-size="11" font-weight="700">● ${c.label}</text>`;
    });

    // Current N marker (if <= 20)
    const sliderN = parseInt(document.getElementById("bigOSlider").value, 10) || 20;
    if (sliderN <= 20) {
      const mx = ox + ((sliderN - 1) / 19) * w;
      s += `<line x1="${mx}" y1="${oy}" x2="${mx}" y2="${oy + h}" stroke="#f8fafc" stroke-width="1" stroke-dasharray="3,3" opacity="0.5"/>`;
    }
    svg.innerHTML = s;

    document.getElementById("bigONVal").textContent = String(sliderN);
    document.getElementById("bigOTableBody").innerHTML = curves.map((c) => {
      const ops = c.fn(sliderN);
      return `<tr>
        <td><strong style="color:${c.color}">${c.label}</strong></td>
        <td><code>${fmtOps(ops)}</code></td>
        <td>${fmtTime(ops)}</td>
        <td class="tab-meta">${esc(c.ex)}</td>
      </tr>`;
    }).join("");
  }

  // ===========================================================================
  // INIT & BINDINGS
  // ===========================================================================
  function init(toastCallback) {
    if (toastCallback) toastFn = toastCallback;

    // DP Lab
    document.querySelectorAll("#dpAlgoToggle button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#dpAlgoToggle button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        dpState.algo = b.dataset.dp;
        buildDpProblem();
      });
    });
    document.getElementById("btnDpStep").addEventListener("click", () => { dpState.playing = false; stepDp(); });
    document.getElementById("btnDpPlay").addEventListener("click", async () => {
      if (dpState.playing) { dpState.playing = false; return; }
      if (dpState.stepIdx + 1 >= dpState.steps.length) buildDpProblem();
      dpState.playing = true;
      while (dpState.playing && stepDp()) {
        await sleep(dpState.steps.length > 40 ? 45 : 140);
      }
      dpState.playing = false;
    });
    document.getElementById("btnDpAll").addEventListener("click", solveAllDp);
    document.getElementById("btnDpReset").addEventListener("click", buildDpProblem);
    buildDpProblem();

    // Segment Tree
    document.querySelectorAll("#segModeToggle button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#segModeToggle button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        segState.mode = b.dataset.mode;
        segState.colors = {};
        buildSegTree();
        renderSegTree();
        document.getElementById("segTrace").textContent = `Switched to Range ${segState.mode.toUpperCase()} segment tree.`;
      });
    });
    document.getElementById("btnSegQuery").addEventListener("click", () => {
      let l = Math.max(0, Math.min(7, parseInt(document.getElementById("segL").value, 10) || 0));
      let r = Math.max(0, Math.min(7, parseInt(document.getElementById("segR").value, 10) || 0));
      if (l > r) [l, r] = [r, l];
      querySeg(l, r);
    });
    document.getElementById("btnSegUpdate").addEventListener("click", () => {
      const idx = Math.max(0, Math.min(7, parseInt(document.getElementById("segUpdIdx").value, 10) || 0));
      const val = parseInt(document.getElementById("segUpdVal").value, 10) || 0;
      updateSeg(idx, val);
    });
    document.getElementById("btnSegReset").addEventListener("click", () => {
      segState.arr = [...segState.base];
      segState.colors = {};
      buildSegTree();
      renderSegTree();
      document.getElementById("segTrace").textContent = "Segment tree reset to [3, 8, 6, 4, 2, 7, 5, 9].";
    });
    buildSegTree();
    renderSegTree();

    // Bloom Filter
    document.getElementById("bloomSize").addEventListener("change", resetBloom);
    document.getElementById("btnBloomReset").addEventListener("click", resetBloom);
    document.getElementById("btnBloomIns").addEventListener("click", () => {
      const key = document.getElementById("bloomInput").value.trim().toLowerCase();
      if (!key) return;
      const idx = bloomHashes(key, bloomState.m);
      idx.forEach((p) => { bloomState.bits[p] = 1; });
      bloomState.truth.add(key);
      bloomState.lastIdx = idx;
      bloomState.lastKind = "hit";
      renderBloom();
      document.getElementById("bloomTrace").innerHTML = `Inserted <code>${esc(key)}</code> → set bits <code>[${idx.join(", ")}]</code> to 1.`;
      toast(`Inserted '${key}' into Bloom Filter`, "ok");
    });
    document.getElementById("btnBloomCheck").addEventListener("click", () => {
      const key = document.getElementById("bloomInput").value.trim().toLowerCase();
      if (!key) return;
      const idx = bloomHashes(key, bloomState.m);
      const allOne = idx.every((p) => bloomState.bits[p] === 1);
      bloomState.lastIdx = idx;
      if (!allOne) {
        bloomState.lastKind = "miss";
        renderBloom();
        document.getElementById("bloomTrace").innerHTML =
          `Check <code>${esc(key)}</code> → hashes <code>[${idx.join(", ")}]</code>: at least one bit is <strong>0</strong> ⇒ <span style="color:#fb7185">DEFINITELY NOT PRESENT</span> (100% certain).`;
      } else {
        bloomState.lastKind = "hit";
        renderBloom();
        const real = bloomState.truth.has(key);
        document.getElementById("bloomTrace").innerHTML = real
          ? `Check <code>${esc(key)}</code> → hashes <code>[${idx.join(", ")}]</code>: all bits are 1 ⇒ <span style="color:#34d399">MAYBE PRESENT</span> (actual true positive!).`
          : `Check <code>${esc(key)}</code> → hashes <code>[${idx.join(", ")}]</code>: all bits are 1 ⇒ <span style="color:#fbbf24">FALSE POSITIVE!</span> Key was never inserted, bits collided!`;
      }
    });
    document.getElementById("btnBloomDemo").addEventListener("click", () => {
      ["redis", "kafka", "nginx", "docker", "sqlite", "tcp", "dns"].forEach((k) => {
        bloomHashes(k, bloomState.m).forEach((p) => { bloomState.bits[p] = 1; });
        bloomState.truth.add(k);
      });
      bloomState.lastIdx = [];
      renderBloom();
      document.getElementById("bloomTrace").textContent = "Inserted 7 sample keys (redis, kafka, nginx, docker, sqlite, tcp, dns). Now try checking unseen words to hunt for a false positive!";
    });
    resetBloom();

    // Big-O
    document.querySelectorAll("#bigOScaleToggle button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#bigOScaleToggle button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        bigOScale = b.dataset.scale;
        renderBigO();
      });
    });
    document.getElementById("bigOSlider").addEventListener("input", renderBigO);
    renderBigO();
  }

  global.DSAdvanced = {
    init,
    renderDp: () => renderDpTable(dpState.stepIdx >= dpState.steps.length - 1),
    renderSegBloom: () => { renderSegTree(); renderBloom(); },
    renderBigO
  };
})(window);
