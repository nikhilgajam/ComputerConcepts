/* ============================================================================
   Blockchain & Web3 Internals Studio — UI Controller, SVG Visualizers & Modals
   ============================================================================ */
(function () {
  "use strict";

  const E = window.ChainEngines;
  const REF = window.CHAIN_REFERENCE || [];
  const TUT = window.CHAIN_TUTORIAL || [];
  const $ = (id) => document.getElementById(id);
  const esc = E.escapeHtml;

  const STORAGE_TUT = "chain_studio_tut_done_v1";

  const VIEWS = [
    { id: "chain", label: "Hash-Linked Chain", key: "1" },
    { id: "merkle", label: "Merkle Tree & SPV", key: "2" },
    { id: "utxo", label: "UTXO vs Account", key: "3" },
    { id: "p2p", label: "Gossip & Fork Lab", key: "4" },
    { id: "mempool", label: "Mempool & Fees", key: "5" },
    { id: "contract", label: "Gas & Reentrancy", key: "6" },
    { id: "consensus", label: "Consensus & Finality", key: "7" },
    { id: "keys", label: "ECDSA Keys & Sign", key: "8" }
  ];

  const DEFAULT_TXS = [
    "Alice -> Bob: 1.50 BTC",
    "Carol -> Dave: 0.42 BTC",
    "Eve -> Frank: 2.10 BTC",
    "Grace -> Heidi: 0.08 BTC",
    "Ivan -> Judy: 0.75 BTC",
    "Karl -> Lina: 3.00 BTC",
    "Mallory -> Oscar: 0.12 BTC",
    "Niaj -> Peggy: 1.25 BTC"
  ];

  const INITIAL_VALIDATORS = [
    { id: "V1", name: "Validator Alpha", stake: 32, status: "honest" },
    { id: "V2", name: "Validator Beta", stake: 32, status: "honest" },
    { id: "V3", name: "Validator Gamma", stake: 32, status: "honest" },
    { id: "V4", name: "Validator Delta", stake: 32, status: "honest" },
    { id: "V5", name: "Validator Epsilon", stake: 32, status: "honest" },
    { id: "V6", name: "Validator Zeta", stake: 32, status: "honest" }
  ];

  const state = {
    view: "chain",
    chainDiff: 2,
    chain: [],
    merkleTxs: DEFAULT_TXS.slice(0, 5),
    merkleTree: null,
    merkleSelIdx: 2,
    merkleProofObj: null,
    merkleShownSteps: 99,
    ledger: E.createLedgerState(),
    p2p: E.createP2PNetwork(),
    mempool: E.createSampleMempool(),
    mpSeq: 13,
    reMode: "vulnerable",
    reSim: null,
    reShownSteps: 99,
    validators: INITIAL_VALIDATORS.map((v) => ({ ...v })),
    keypair: null,
    lastSig: null,
    tutIdx: 0,
    tutDone: loadSet(STORAGE_TUT),
    palIdx: 0,
    palItems: []
  };

  function loadSet(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "[]");
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveSet(key, set) {
    try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (_) {}
  }

  function toast(msg, cls = "") {
    const el = document.createElement("div");
    el.className = "toast" + (cls ? " " + cls : "");
    el.textContent = msg;
    $("toastWrap").appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  /* ── Navigation ─────────────────────────────────────────────────────────── */
  function switchView(id) {
    if (!VIEWS.some((v) => v.id === id)) return;
    state.view = id;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === id));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + id));
    $("stage").scrollTop = 0;
  }

  /* ==========================================================================
     LAB 1: Hash-Linked Blockchain & Tamper Lab
     ========================================================================== */
  function initChain(diff = 2) {
    state.chainDiff = diff;
    state.chain = E.createSampleChain(diff);
    renderChain();
  }

  function renderChain() {
    const val = E.validateChain(state.chain, state.chainDiff);
    const totalAttempts = state.chain.reduce((s, b) => s + (b.attempts || 0), 0);
    const totalMs = state.chain.reduce((s, b) => s + (b.mineMs || 0), 0);

    const statusEl = $("chainKpiStatus");
    if (val.valid) {
      statusEl.textContent = "VALID";
      statusEl.className = "kpi-value ok";
      $("chainKpiSub").textContent = "All links & PoW targets intact";
    } else {
      statusEl.textContent = `INVALID (#${val.firstInvalidIndex}..#${state.chain.length - 1})`;
      statusEl.className = "kpi-value err";
      $("chainKpiSub").textContent = `Broken starting at block #${val.firstInvalidIndex}`;
    }
    $("chainKpiCount").textContent = String(state.chain.length);
    $("chainKpiTarget").textContent = "0".repeat(state.chainDiff) + "…";
    $("chainKpiAttempts").textContent = totalAttempts.toLocaleString();
    $("chainKpiTime").textContent = `${totalMs.toFixed(1)} ms mined`;

    const container = $("chainContainer");
    container.innerHTML = state.chain.map((b, i) => {
      const r = val.results[i];
      const ok = r.chainValid;
      const badge = ok
        ? `<span class="tag ok">VALID</span>`
        : `<span class="tag err">INVALID</span>`;
      const reasonLine = !ok
        ? `<div class="small text-err">${esc(r.reasons.join(" · "))}</div>`
        : `<div class="small muted">Nonce: <code>${b.nonce}</code> (${b.attempts} tries, ${Number(b.mineMs || 0).toFixed(1)} ms)</div>`;

      return `
        <div class="block-card ${ok ? "" : "invalid"}" data-block="${i}">
          <div class="block-head">
            <span>Block #${b.index}${i === 0 ? " (Genesis)" : ""}</span>
            <div class="row-gap">${badge}<button class="btn btn-xs btn-accent" data-mine="${i}">Mine</button></div>
          </div>
          <div class="block-body">
            <div class="field"><label>Timestamp</label><span class="mono small muted">${esc(b.timestamp)}</span></div>
            <div class="field">
              <label for="blkData-${i}">Block Data (edit to tamper!)</label>
              <textarea id="blkData-${i}" data-bdata="${i}" rows="2">${esc(b.data)}</textarea>
            </div>
            <div class="field">
              <label>prevHash</label>
              <div class="hash-pill ${r.prevMatches ? "" : "err"}" title="${esc(b.prevHash)}">${esc(E.shortHash(b.prevHash, 14, 10))}</div>
            </div>
            <div class="field">
              <label>hash (SHA-256)</label>
              <div class="hash-pill ${r.hashMatches && r.powValid ? "ok" : "err"}" title="${esc(b.hash)}">${esc(E.shortHash(b.hash, 14, 10))}</div>
            </div>
            ${reasonLine}
          </div>
        </div>`;
    }).join("");

    container.querySelectorAll("textarea[data-bdata]").forEach((ta) => {
      ta.addEventListener("input", () => {
        const idx = Number(ta.dataset.bdata);
        state.chain[idx].data = ta.value;
        // Do NOT auto-update hash — that makes tamper immediately visible!
        updateChainValidationOnly();
      });
    });

    container.querySelectorAll("button[data-mine]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.mine);
        const b = state.chain[idx];
        if (idx > 0) b.prevHash = state.chain[idx - 1].hash;
        const res = E.mineBlock(b, state.chainDiff);
        toast(res.mined ? `Block #${idx} mined in ${res.attempts} tries (${res.elapsedMs.toFixed(1)} ms)` : `Max tries reached`, res.mined ? "ok" : "warn");
        renderChain();
      });
    });
  }

  function updateChainValidationOnly() {
    const val = E.validateChain(state.chain, state.chainDiff);
    const statusEl = $("chainKpiStatus");
    if (val.valid) {
      statusEl.textContent = "VALID";
      statusEl.className = "kpi-value ok";
      $("chainKpiSub").textContent = "All links & PoW targets intact";
    } else {
      statusEl.textContent = `INVALID (#${val.firstInvalidIndex}..#${state.chain.length - 1})`;
      statusEl.className = "kpi-value err";
      $("chainKpiSub").textContent = `Broken starting at block #${val.firstInvalidIndex}`;
    }
    state.chain.forEach((b, i) => {
      const card = document.querySelector(`.block-card[data-block="${i}"]`);
      if (!card) return;
      const r = val.results[i];
      card.classList.toggle("invalid", !r.chainValid);
      const tag = card.querySelector(".block-head .tag");
      if (tag) {
        tag.className = "tag " + (r.chainValid ? "ok" : "err");
        tag.textContent = r.chainValid ? "VALID" : "INVALID";
      }
      const pills = card.querySelectorAll(".hash-pill");
      if (pills[0]) pills[0].className = "hash-pill " + (r.prevMatches ? "" : "err");
      if (pills[1]) pills[1].className = "hash-pill " + (r.hashMatches && r.powValid ? "ok" : "err");
    });
  }

  /* ==========================================================================
     LAB 2: Merkle Tree & SPV Inclusion Proof Verifier
     ========================================================================== */
  function rebuildMerkle(resetInput = true) {
    state.merkleTree = E.buildMerkleTree(state.merkleTxs);
    if (state.merkleSelIdx >= state.merkleTxs.length) state.merkleSelIdx = 0;
    state.merkleProofObj = E.generateMerkleProof(state.merkleTree, state.merkleSelIdx);
    state.merkleShownSteps = state.merkleProofObj.proof.length;
    if (resetInput) $("merkleVerifyInput").value = state.merkleTxs[state.merkleSelIdx];
    renderMerkle();
  }

  function renderMerkle() {
    const tree = state.merkleTree;
    const proofObj = state.merkleProofObj;
    const inputText = $("merkleVerifyInput").value;
    const ver = E.verifyMerkleProof(inputText, proofObj.proof, tree.root);

    $("merkleKpiN").textContent = String(tree.transactions.length);
    $("merkleKpiH").textContent = String(tree.height);
    $("merkleKpiProofLen").textContent = `${proofObj.proof.length} hash${proofObj.proof.length === 1 ? "" : "es"}`;
    const vEl = $("merkleKpiVerify");
    vEl.textContent = ver.valid ? "MATCH" : "FAILED";
    vEl.className = "kpi-value " + (ver.valid ? "ok" : "err");
    $("merkleKpiRootShort").textContent = "Root: " + E.shortHash(tree.root, 8, 6);

    const pBadge = $("merkleProofBadge");
    pBadge.textContent = ver.valid ? "VERIFIED" : "ROOT MISMATCH";
    pBadge.className = "tag " + (ver.valid ? "ok" : "err");

    // Tx selector buttons
    $("merkleTxList").innerHTML = tree.transactions.map((tx, i) => `
      <button class="tx-btn ${i === state.merkleSelIdx ? "active" : ""}" data-mtx="${i}">
        <span>tx[${i}]: ${esc(tx)}</span>
        <span class="muted">${esc(E.shortHash(tree.leafHashes[i], 6, 4))}</span>
      </button>
    `).join("");
    $("merkleTxList").querySelectorAll("button[data-mtx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.merkleSelIdx = Number(btn.dataset.mtx);
        state.merkleProofObj = E.generateMerkleProof(state.merkleTree, state.merkleSelIdx);
        state.merkleShownSteps = state.merkleProofObj.proof.length;
        $("merkleVerifyInput").value = state.merkleTxs[state.merkleSelIdx];
        renderMerkle();
      });
    });

    // Step list text
    const lines = [];
    lines.push(`Leaf input: "${inputText}"`);
    lines.push(`H(leaf)   = ${E.shortHash(E.sha256Hex("TX:" + inputText.trim()), 12, 8)}`);
    lines.push("");
    const limit = Math.min(state.merkleShownSteps, ver.steps.length);
    for (let i = 0; i < limit; i++) {
      const s = ver.steps[i];
      const dupNote = s.duplicated ? " [DUP ODD]" : "";
      lines.push(`Step ${i + 1} (lvl ${s.level} → ${s.level + 1}): sibling on ${s.side}${dupNote}`);
      lines.push(`  sibling = ${E.shortHash(s.siblingHash, 12, 8)}`);
      lines.push(`  parent  = ${E.shortHash(s.outputHash, 12, 8)} ${s.matchesExpectedParent ? "✓" : "✗"}`);
    }
    if (limit === ver.steps.length) {
      lines.push("");
      lines.push(`Expected root: ${E.shortHash(ver.expectedRoot, 14, 10)}`);
      lines.push(`Computed root: ${E.shortHash(ver.computedRoot, 14, 10)}`);
      lines.push(ver.valid ? "RESULT: SPV PROOF VALID ✓" : "RESULT: TAMPER DETECTED — PROOF REJECTED ✗");
    } else {
      lines.push(`\n(${ver.steps.length - limit} step(s) remaining — click Step Verify)`);
    }
    $("merkleProofSteps").textContent = lines.join("\n");

    renderMerkleSvg(tree, proofObj, ver.valid);
  }

  function renderMerkleSvg(tree, proofObj, isValid) {
    const svg = $("merkleSvg");
    const W = 860, H = 320;
    const levels = tree.levels;
    const numLvls = levels.length;
    const pathSet = new Set();
    const sibSet = new Set();
    const dupSet = new Set();

    let cur = proofObj.txIndex;
    for (let lvl = 0; lvl < numLvls; lvl++) {
      pathSet.add(`${lvl}:${cur}`);
      cur = Math.floor(cur / 2);
    }
    proofObj.proof.forEach((p) => {
      sibSet.add(`${p.level}:${p.siblingIndex}`);
      if (p.duplicated) dupSet.add(`${p.level}:${p.siblingIndex}`);
    });

    const coords = levels.map((arr, lvl) => {
      const y = H - 46 - (lvl * (H - 96)) / Math.max(1, numLvls - 1);
      return arr.map((_, i) => ({
        x: ((i + 0.5) * (W - 60)) / arr.length + 30,
        y
      }));
    });

    let out = "";
    // Edges
    for (let lvl = 0; lvl < numLvls - 1; lvl++) {
      const arr = levels[lvl];
      for (let i = 0; i < arr.length; i++) {
        const pIdx = Math.floor(i / 2);
        const a = coords[lvl][i];
        const b = coords[lvl + 1][pIdx];
        const isPath = pathSet.has(`${lvl}:${i}`);
        const isSib = sibSet.has(`${lvl}:${i}`);
        const isOddDup = i === arr.length - 1 && arr.length % 2 === 1;
        const stroke = isPath ? (isValid ? "#34d399" : "#fb7185") : isSib ? "#fbbf24" : "#2d3d57";
        const sw = isPath || isSib ? 2.4 : 1.3;
        out += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${stroke}" stroke-width="${sw}" />`;
        if (isOddDup) {
          out += `<path d="M ${a.x + 28} ${a.y} Q ${a.x + 56} ${a.y - 26} ${b.x + 12} ${b.y + 8}" fill="none" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="4 3"/>`;
          out += `<text x="${a.x + 48}" y="${a.y - 16}" fill="#c084fc" font-size="9.5" font-family="monospace">dup</text>`;
        }
      }
    }

    // Nodes
    for (let lvl = 0; lvl < numLvls; lvl++) {
      const arr = levels[lvl];
      for (let i = 0; i < arr.length; i++) {
        const { x, y } = coords[lvl][i];
        const key = `${lvl}:${i}`;
        const isRoot = lvl === numLvls - 1;
        const isPath = pathSet.has(key);
        const isSib = sibSet.has(key);
        const isDup = dupSet.has(key);
        const fill = isPath
          ? (isValid ? "#0f2e25" : "#35141c")
          : isSib ? "#31250a"
          : "#111827";
        const stroke = isPath
          ? (isValid ? "#34d399" : "#fb7185")
          : isSib ? "#fbbf24"
          : isDup ? "#c084fc"
          : "#334155";
        const label = isRoot ? "ROOT" : lvl === 0 ? `H(tx${i})` : `H${lvl}.${i}`;
        const rw = isRoot ? 96 : 82;
        const rh = 34;
        out += `<g>`;
        out += `<rect x="${x - rw / 2}" y="${y - rh / 2}" width="${rw}" height="${rh}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="${isPath || isSib ? 2 : 1.3}" />`;
        out += `<text x="${x}" y="${y - 3}" text-anchor="middle" fill="#e2e8f0" font-size="10" font-weight="700" font-family="monospace">${label}</text>`;
        out += `<text x="${x}" y="${y + 10}" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="monospace">${E.shortHash(arr[i], 4, 3)}</text>`;
        out += `</g>`;
      }
    }
    svg.innerHTML = out;
  }

  /* ==========================================================================
     LAB 3: UTXO vs Account State Model
     ========================================================================== */
  function renderLedger() {
    const uTot = E.getUtxoTotals(state.ledger);
    const aTot = E.getAccountTotals(state.ledger);
    const conserved = Math.abs(uTot.totalSupply - 115) < 1e-6 && Math.abs(aTot.totalSupply - 115) < 1e-6;

    $("ledgerInvariantTag").textContent = conserved ? `SUPPLY CONSERVED: ${uTot.totalSupply}` : `MISMATCH: ${uTot.totalSupply}`;
    $("ledgerInvariantTag").className = "tag " + (conserved ? "ok" : "err");
    $("utxoSupplyTag").textContent = `Supply: ${uTot.totalSupply} (fees ${uTot.fees})`;
    $("acctSupplyTag").textContent = `Supply: ${aTot.totalSupply} (fees ${aTot.fees})`;

    $("utxoBalances").innerHTML = Object.entries(uTot.balances).map(([who, amt]) =>
      `<span class="chip ${who === "Miner" ? "warn" : "ok"}">${esc(who)}: ${amt}</span>`
    ).join("");

    $("utxoPool").innerHTML = state.ledger.utxos.map((u) => `
      <div class="utxo-pill ${u.spent ? "spent" : ""}" title="${esc(u.origin)}">
        <strong>${esc(u.id)}</strong>
        <span>${esc(u.owner)} · ${u.amount}</span>
        <span class="muted">${u.spent ? "spent by " + esc(u.spentBy) : "UNSPENT"}</span>
      </div>
    `).join("");

    const last = state.ledger.lastUtxoTx;
    $("utxoLastTx").textContent = last
      ? `${last.txid}: ${last.sender} -> ${last.recipient} (${last.amount}, fee ${last.fee})\n` +
        `  Inputs (${last.inputs.length}):  ${last.inputs.map((x) => `${x.id}[${x.amount}]`).join(" + ")} = ${last.sumIn}\n` +
        `  Outputs (${last.outputs.length}): ${last.outputs.map((x) => `${x.owner}:${x.amount}`).join(" + ")} = ${last.sumOut}\n` +
        `  Invariant: ${last.sumIn} == ${last.sumOut} + ${last.fee}  [${last.conserved ? "OK" : "ERR"}]`
      : "No transactions dispatched yet.";

    $("acctTableBody").innerHTML = Object.entries(aTot.accounts).map(([who, info]) =>
      `<tr><td>${esc(who)}</td><td class="num">${info.balance}</td><td class="num">${info.nonce}</td></tr>`
    ).join("");

    $("acctTxLog").textContent = state.ledger.accountTxLog.length
      ? state.ledger.accountTxLog.map((t) =>
          `${t.txid} | nonce=${t.nonceUsed} | ${t.sender} -> ${t.recipient}: ${t.amount} (fee ${t.fee}) | nextNonce=${t.nextNonce}`
        ).join("\n")
      : "No account transactions dispatched yet.";
  }

  /* ==========================================================================
     LAB 4: P2P Gossip & Longest-Chain Fork Resolution
     ========================================================================== */
  function renderP2P() {
    const net = state.p2p;
    const sum = E.getNetworkSummary(net);

    $("p2pKpiTopo").textContent = sum.partitioned ? "PARTITIONED" : "CONNECTED";
    $("p2pKpiTopo").className = "kpi-value " + (sum.partitioned ? "err" : "ok");
    $("p2pKpiConv").textContent = sum.converged ? "CONVERGED" : "FORKED";
    $("p2pKpiConv").className = "kpi-value " + (sum.converged ? "ok" : "warn");
    $("p2pKpiTips").textContent = "Tips: " + sum.uniqueTips.join(", ");
    $("p2pKpiHeight").textContent = String(sum.maxHeight);
    $("p2pKpiHops").textContent = String(net.hopCount);
    $("p2pKpiOrphans").textContent = `${sum.totalOrphanRefs} orphan refs`;

    $("btnP2PPartition").textContent = sum.partitioned ? "Partition: ON" : "Toggle Partition";

    // SVG graph
    const svg = $("p2pSvg");
    let out = "";
    if (sum.partitioned) {
      out += `<line x1="330" y1="20" x2="330" y2="320" stroke="#fb7185" stroke-width="2" stroke-dasharray="8 6"/>`;
      out += `<text x="330" y="18" text-anchor="middle" fill="#fb7185" font-size="11" font-family="monospace" font-weight="700">NETWORK PARTITION</text>`;
    }
    for (const [aId, bId] of net.edges) {
      const a = net.nodes.find((n) => n.id === aId);
      const b = net.nodes.find((n) => n.id === bId);
      const active = E.isEdgeActive(net, aId, bId);
      out += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${active ? "#334155" : "#4c1d27"}" stroke-width="${active ? 2 : 1.3}" ${active ? "" : 'stroke-dasharray="4 5"'}/>`;
    }
    for (const n of net.nodes) {
      const tipBlk = n.blocks[n.tipId];
      const stroke = tipBlk ? tipBlk.color : "#38bdf8";
      out += `<g>`;
      out += `<circle cx="${n.x}" cy="${n.y}" r="28" fill="#0f172a" stroke="${stroke}" stroke-width="3"/>`;
      out += `<text x="${n.x}" y="${n.y - 4}" text-anchor="middle" fill="#f8fafc" font-size="12" font-weight="700" font-family="monospace">${n.id}</text>`;
      out += `<text x="${n.x}" y="${n.y + 11}" text-anchor="middle" fill="${stroke}" font-size="10.5" font-family="monospace">${n.tipId} (h${tipBlk.height})</text>`;
      out += `<text x="${n.x}" y="${n.y + 42}" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="monospace">Cluster ${n.group}</text>`;
      out += `</g>`;
    }
    svg.innerHTML = out;

    $("p2pNodeTable").innerHTML = net.nodes.map((n) => `
      <tr>
        <td><strong>${n.id}</strong> <span class="muted">(${n.group})</span></td>
        <td><code>${esc(n.tipId)}</code></td>
        <td class="small">${esc(n.chain.join("→"))}</td>
        <td class="small ${n.orphans.length ? "text-warn" : "muted"}">${n.orphans.length ? esc(n.orphans.join(", ")) : "—"}</td>
        <td class="small">${n.mempool.length} tx</td>
      </tr>
    `).join("");

    $("p2pEvents").textContent = net.events.slice(0, 18).join("\n");
  }

  /* ==========================================================================
     LAB 5: Mempool, Fees & Block Builder
     ========================================================================== */
  function renderMempool() {
    const cap = Number($("mpLimit").value);
    const strat = $("mpStrategy").value;
    $("mpLimitLbl").textContent = `${cap} vB`;

    const greedy = E.buildBlockFromMempool(state.mempool, cap, "feeRate");
    const fifo = E.buildBlockFromMempool(state.mempool, cap, "fifo");
    const cur = strat === "feeRate" ? greedy : fifo;
    const other = strat === "feeRate" ? fifo : greedy;
    const delta = cur.totalFees - other.totalFees;

    $("mpKpiFees").textContent = `${cur.totalFees.toLocaleString()} sats`;
    $("mpKpiDelta").textContent = `${delta >= 0 ? "+" : ""}${delta.toLocaleString()} vs ${strat === "feeRate" ? "FIFO" : "Greedy"}`;
    $("mpKpiUtil").textContent = `${cur.utilizationPct}%`;
    $("mpKpiVsize").textContent = `${cur.usedVsize} / ${cap} vB`;
    $("mpKpiInc").textContent = String(cur.included.length);
    $("mpKpiDef").textContent = String(cur.deferred.length);

    const maxFee = Math.max(1, greedy.totalFees, fifo.totalFees);
    $("mpBarGreedy").style.width = `${Math.round((greedy.totalFees / maxFee) * 100)}%`;
    $("mpBarFifo").style.width = `${Math.round((fifo.totalFees / maxFee) * 100)}%`;
    $("mpValGreedy").textContent = `${greedy.totalFees.toLocaleString()} sats`;
    $("mpValFifo").textContent = `${fifo.totalFees.toLocaleString()} sats`;

    const rows = [
      ...cur.included.map((t) => ({ ...t, included: true })),
      ...cur.deferred.map((t) => ({ ...t, included: false }))
    ];
    $("mpTableBody").innerHTML = rows.map((t) => `
      <tr>
        <td><code>${esc(t.id)}</code></td>
        <td>${esc(t.from)}</td>
        <td class="num">#${t.arrival}</td>
        <td class="num">${t.vsize} vB</td>
        <td class="num">${t.feeSats.toLocaleString()}</td>
        <td class="num"><strong>${t.feeRate.toFixed(1)}</strong> sat/vB</td>
        <td>${t.included ? `<span class="tag ok">INCLUDED</span>` : `<span class="tag warn">DEFERRED</span>`}</td>
        <td class="small">${esc(t.eta)}</td>
      </tr>
    `).join("");
  }

  /* ==========================================================================
     LAB 6: Smart Contract Reentrancy & EIP-1559
     ========================================================================== */
  function runReentrancy(showAll = false) {
    state.reSim = E.simulateReentrancy({ mode: state.reMode, bankInitial: 10, attackerDeposit: 2, maxDepth: 5 });
    state.reShownSteps = showAll ? state.reSim.trace.length : Math.min(state.reSim.trace.length, 2);
    renderReentrancy();
  }

  function renderReentrancy() {
    const sim = state.reSim;
    const isVuln = state.reMode === "vulnerable";
    $("btnReentVuln").classList.toggle("active", isVuln);
    $("btnReentFixed").classList.toggle("active", !isVuln);
    $("reModeBadge").textContent = isVuln ? "VULNERABLE" : "CEI + GUARD";
    $("reModeBadge").className = "tag " + (isVuln ? "err" : "ok");

    const shown = sim.trace.slice(0, state.reShownSteps);
    const last = shown[shown.length - 1] || sim.trace[0];
    const stolenNow = Math.max(0, last.attackerWallet - sim.attackerDeposit);

    $("reKpiBank").textContent = `${last.bankBal} ETH`;
    $("reKpiBank").className = "kpi-value " + (last.bankBal < 8 && isVuln ? "err" : "ok");
    $("reKpiAtk").textContent = `${last.attackerWallet} ETH`;
    $("reKpiStolen").textContent = `${stolenNow} ETH`;
    $("reKpiStolen").className = "kpi-value " + (stolenNow > 0 ? "err" : "ok");
    $("reKpiStatus").textContent = stolenNow > 0 ? "Vault drained!" : isVuln ? "Keep stepping…" : "Attack blocked!";
    $("reKpiStep").textContent = `${shown.length} / ${sim.trace.length}`;

    $("reTraceBox").innerHTML = shown.map((t) => {
      const indent = "&nbsp;".repeat(t.depth * 3);
      return `
        <div class="trace-row ${t.severity}">
          <span class="muted">#${t.step}</span>
          <div>
            <div>${indent}<strong>${esc(t.caller)}</strong> &rarr; <code>${esc(t.action)}</code> <span class="muted">[bank:${t.bankBal}, atk:${t.attackerWallet}${t.locked ? ", LOCKED" : ""}]</span></div>
            <div class="small muted">${indent}${esc(t.note)}</div>
          </div>
        </div>`;
    }).join("");

    $("reCodeBox").textContent = isVuln
      ? `// VULNERABLE (DAO-style bug)
function withdraw() external {
  uint amt = balances[msg.sender];
  require(amt > 0);
  // BUG: external CALL before state update!
  (bool ok,) = msg.sender.call{value: amt}("");
  require(ok);
  balances[msg.sender] = 0; // TOO LATE!
}`
      : `// FIXED: CEI + ReentrancyGuard
function withdraw() external nonReentrant {
  uint amt = balances[msg.sender];
  require(amt > 0);              // 1. CHECK
  balances[msg.sender] = 0;      // 2. EFFECT
  (bool ok,) = msg.sender.call{value: amt}(""); // 3. INTERACT
  require(ok);
}`;
  }

  function renderEip1559() {
    const res = E.calcEip1559Gas({
      baseFeeGwei: $("eipBase").value,
      priorityFeeGwei: $("eipTip").value,
      maxFeeGwei: $("eipMax").value,
      gasUsed: $("eipGas").value,
      parentGasUsed: Number($("eipParent").value) * 1e6,
      parentGasTarget: 15e6
    });
    const dir = res.nextBaseFeeChangePct >= 0 ? "+" : "";
    $("eipResultRow").innerHTML = `
      <div class="kpi-card"><span class="kpi-label">Tx Status</span><span class="kpi-value ${res.included ? "ok" : "err"}">${res.included ? "INCLUDED" : "PENDING"}</span><span class="kpi-sub">Eff. ${res.effectiveGasPrice} Gwei</span></div>
      <div class="kpi-card"><span class="kpi-label">Base Fee Burned</span><span class="kpi-value err">${res.burnedEth.toFixed(6)} ETH</span><span class="kpi-sub">Removed from supply</span></div>
      <div class="kpi-card"><span class="kpi-label">Validator Tip</span><span class="kpi-value ok">${res.tipEth.toFixed(6)} ETH</span><span class="kpi-sub">${res.effectivePriority} Gwei/gas</span></div>
      <div class="kpi-card"><span class="kpi-label">User Refund</span><span class="kpi-value accent">${res.refundEth.toFixed(6)} ETH</span><span class="kpi-sub">Total paid: ${res.totalEth.toFixed(6)} ETH</span></div>
      <div class="kpi-card"><span class="kpi-label">Next Base Fee</span><span class="kpi-value warn">${res.nextBaseFeeGwei} Gwei</span><span class="kpi-sub">${dir}${res.nextBaseFeeChangePct}% vs parent</span></div>
    `;
  }

  /* ==========================================================================
     LAB 7: Consensus Mechanisms Comparator, PoW Risk Curve & PoS Finality
     ========================================================================== */
  function renderConsensusTable() {
    $("consTableBody").innerHTML = E.CONSENSUS_DATA.map((c) => `
      <tr>
        <td><strong>${esc(c.name)}</strong><div class="small muted">${esc(c.example)}</div></td>
        <td class="small">${esc(c.sybil)}</td>
        <td class="small">${esc(c.finality)}</td>
        <td class="small">${esc(c.faultTolerance)}</td>
        <td class="small">${esc(c.tps)}</td>
        <td style="min-width:165px">
          <div class="small muted">Energy efficiency (${c.scoreEnergy})</div>
          <div class="bar-mini mb-8"><div style="width:${c.scoreEnergy}%;background:var(--green)"></div></div>
          <div class="small muted">Finality speed (${c.scoreFinality})</div>
          <div class="bar-mini"><div style="width:${c.scoreFinality}%;background:var(--accent)"></div></div>
        </td>
      </tr>
    `).join("");
  }

  function renderPowCurve() {
    const q = Number($("powQ").value);
    const zSel = Number($("powZ").value);
    $("powQLbl").textContent = q.toFixed(2);
    $("powZLbl").textContent = String(zSel);

    const probs = [];
    for (let z = 1; z <= 12; z++) probs.push({ z, p: E.powConfirmationRisk(q, z) });
    const sel = probs.find((x) => x.z === zSel);
    const pct = (sel.p * 100);
    const tag = $("powRiskTag");
    tag.textContent = `P(${zSel} conf) = ${pct < 0.01 ? pct.toFixed(4) : pct.toFixed(2)}%`;
    tag.className = "tag " + (pct < 1 ? "ok" : pct < 15 ? "warn" : "err");
    $("powNote").textContent = `With ${(q * 100).toFixed(0)}% attacker hashrate and ${zSel} confirmations, double-spend catch-up probability is ${pct.toFixed(4)}%.`;

    const svg = $("powSvg");
    const W = 480, H = 210, padL = 44, padR = 16, padT = 16, padB = 28;
    const xOf = (z) => padL + ((z - 1) / 11) * (W - padL - padR);
    const yOf = (p) => padT + (1 - p) * (H - padT - padB);

    let out = "";
    [0, 0.25, 0.5, 0.75, 1].forEach((tick) => {
      const y = yOf(tick);
      out += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1e293b" stroke-width="1"/>`;
      out += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="9.5" font-family="monospace">${Math.round(tick * 100)}%</text>`;
    });
    const d = probs.map((pt, i) => `${i === 0 ? "M" : "L"} ${xOf(pt.z).toFixed(1)} ${yOf(pt.p).toFixed(1)}`).join(" ");
    out += `<path d="${d}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`;
    probs.forEach((pt) => {
      const cx = xOf(pt.z), cy = yOf(pt.p);
      const isSel = pt.z === zSel;
      out += `<circle cx="${cx}" cy="${cy}" r="${isSel ? 5.5 : 3}" fill="${isSel ? "#fbbf24" : "#38bdf8"}" stroke="#0b0f17" stroke-width="1.5"/>`;
      out += `<text x="${cx}" y="${H - 8}" text-anchor="middle" fill="${isSel ? "#fbbf24" : "#64748b"}" font-size="9.5" font-family="monospace">${pt.z}</text>`;
    });
    svg.innerHTML = out;
  }

  function renderPos() {
    const res = E.simulatePosRound(state.validators);
    const pctEl = $("posPct");
    pctEl.textContent = `${res.attestPct.toFixed(1)}%`;
    pctEl.className = "kpi-value " + (res.finalized ? "ok" : "err");
    $("posPenalty").textContent = `${res.totalPenalty.toFixed(2)} ETH`;
    $("posSafety").textContent = res.safetyRisk ? "≥1/3 equivocating: SAFETY VIOLATION!" : res.finalized ? "Finality achieved (≥2/3)" : "Finality stalled (<2/3)";
    const ft = $("posFinalTag");
    ft.textContent = res.finalized ? "FINALIZED" : "STALLED";
    ft.className = "tag " + (res.finalized ? "ok" : "err");

    $("posValidators").innerHTML = res.details.map((v, i) => `
      <div class="row-gap" style="justify-content:space-between;padding:6px 9px;background:#0b0f17;border:1px solid var(--border);border-radius:6px">
        <div class="small"><strong>${esc(v.id)}</strong> ${esc(v.name)} <span class="muted">(${v.stake} ETH)</span>
          ${v.penalty > 0 ? `<span class="text-err mono">-${v.penalty.toFixed(2)} ETH</span>` : `<span class="text-ok mono">+${v.reward.toFixed(3)} ETH</span>`}
        </div>
        <div class="row-gap">
          <button class="val-btn honest ${v.status === "honest" ? "active" : ""}" data-vi="${i}" data-vs="honest">Honest</button>
          <button class="val-btn offline ${v.status === "offline" ? "active" : ""}" data-vi="${i}" data-vs="offline">Offline</button>
          <button class="val-btn doubleSign ${v.status === "doubleSign" ? "active" : ""}" data-vi="${i}" data-vs="doubleSign">Double-Sign</button>
        </div>
      </div>
    `).join("");

    $("posValidators").querySelectorAll("button[data-vi]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.validators[Number(btn.dataset.vi)].status = btn.dataset.vs;
        renderPos();
      });
    });
  }

  /* ==========================================================================
     LAB 8: ECDSA Keys, Addresses & Signature Flow (secp256k1 BigInt)
     ========================================================================== */
  function runDeriveKey() {
    const seed = $("keySeed").value;
    state.keypair = E.deriveEducationalKeypair(seed);
    const kp = state.keypair;
    $("keyPipeline").innerHTML = `
      <div class="pipe-step"><span class="tag err">1. Private Key (secret)</span><span class="mono small" style="word-break:break-all">${esc(kp.privHex)}</span></div>
      <div class="pipe-step"><span class="tag">2. Public Key (Q = d·G)</span><span class="mono small" style="word-break:break-all">${esc(kp.pubCompressed)}</span></div>
      <div class="pipe-step"><span class="tag purple">3. SHA-256(PubKey)</span><span class="mono small" style="word-break:break-all">${esc(kp.pubHash)}</span></div>
      <div class="pipe-step"><span class="tag ok">4. Checksummed Address</span><span class="mono small" style="word-break:break-all"><strong>${esc(kp.address)}</strong></span></div>
    `;
    runSignTx();
  }

  function runSignTx() {
    if (!state.keypair) return;
    const msg = $("sigMsg").value;
    state.lastSig = E.signEducationalTx(state.keypair.privHex, msg);
    const s = state.lastSig;
    $("sigOut").textContent =
      `Curve:  secp256k1 (y² = x³ + 7 mod p)\n` +
      `Digest: ${s.digestHex}\n` +
      `Nonce:  deterministic (${s.nonceTag})\n` +
      `r:      ${s.rHex}\n` +
      `s:      ${s.sHex}`;
    $("verifyMsg").value = msg;
    runVerifyTx();
  }

  function runVerifyTx() {
    if (!state.keypair || !state.lastSig) return;
    const msg = $("verifyMsg").value;
    const res = E.verifyEducationalTx(state.keypair.pubX, state.keypair.pubY, msg, state.lastSig.rHex, state.lastSig.sHex);
    const badge = $("verifyBadge");
    badge.textContent = res.valid ? "SIGNATURE VALID" : "INVALID / TAMPERED";
    badge.className = "tag " + (res.valid ? "ok" : "err");
    $("verifyOut").textContent =
      `Status: ${res.valid ? "PASS ✓" : "FAIL ✗"}\n` +
      `Digest: ${res.digestHex || "—"}\n` +
      `v.x:    ${res.vHex || "—"}\n` +
      `r:      ${res.rHex || state.lastSig.rHex}\n` +
      `Reason: ${res.reason}`;
  }

  /* ==========================================================================
     Modals: Tutorial (18 lessons), Reference, Quick Jump Palette
     ========================================================================== */
  function renderTutorialSidebar() {
    const done = state.tutDone.size;
    const pct = Math.round((done / Math.max(1, TUT.length)) * 100);
    $("tutProgFill").style.width = `${pct}%`;
    $("tutProgPct").textContent = `${pct}% complete (${done}/${TUT.length})`;
    $("tutSidebar").innerHTML = TUT.map((l, i) => `
      <button class="tut-nav-item ${i === state.tutIdx ? "active" : ""}" data-tidx="${i}">
        <span class="tut-nav-title">${esc(l.title)}${state.tutDone.has(l.id) ? '<span class="tut-done-dot">✓</span>' : ""}</span>
        <span class="tut-nav-badge">${esc(l.level)}</span>
      </button>
    `).join("");
    $("tutSidebar").querySelectorAll("button[data-tidx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tutIdx = Number(btn.dataset.tidx);
        renderTutorial();
      });
    });
  }

  function renderTutorial() {
    const l = TUT[state.tutIdx];
    if (!l) return;
    renderTutorialSidebar();
    $("tutProgress").textContent = `${state.tutIdx + 1} / ${TUT.length}`;
    const checked = state.tutDone.has(l.id) ? "checked" : "";
    $("tutContent").innerHTML = `
      <span class="tag">${esc(l.level)}</span>
      ${l.html}
      <div class="tut-done-bar">
        <label class="tut-check"><input type="checkbox" id="tutDoneChk" ${checked}/> Mark lesson complete</label>
        <button id="tutInlineLab" class="btn btn-run btn-xs">Open Live Lab &rarr;</button>
      </div>
    `;
    $("tutContent").scrollTop = 0;
    $("tutDoneChk").addEventListener("change", (e) => {
      if (e.target.checked) state.tutDone.add(l.id);
      else state.tutDone.delete(l.id);
      saveSet(STORAGE_TUT, state.tutDone);
      renderTutorialSidebar();
    });
    $("tutInlineLab").addEventListener("click", () => {
      $("tutModal").classList.add("hidden");
      switchView(l.lab);
    });
    $("btnTutPrev").disabled = state.tutIdx === 0;
    $("btnTutNext").disabled = state.tutIdx === TUT.length - 1;
  }

  function renderRef() {
    const q = $("refSearch").value.trim().toLowerCase();
    let totalRows = 0;
    const html = REF.map((sec) => {
      const rows = sec.rows.filter((r) => !q || r.some((cell) => String(cell).toLowerCase().includes(q)) || sec.title.toLowerCase().includes(q));
      if (!rows.length) return "";
      totalRows += rows.length;
      return `
        <div>
          <h3 class="ref-section-title">${esc(sec.title)}</h3>
          <div class="table-wrap"><table class="mono-table">
            <thead><tr>${sec.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
            <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
          </table></div>
        </div>
      `;
    }).join("");
    $("refBody").innerHTML = html || `<div class="muted small">No matching reference entries found.</div>`;
    $("refCount").textContent = `${totalRows} entries`;
  }

  function buildPaletteItems() {
    return [
      ...VIEWS.map((v) => ({ cat: "LAB", label: v.label, hint: `Key ${v.key}`, action: () => switchView(v.id) })),
      ...TUT.map((l, i) => ({
        cat: "LESSON",
        label: l.title,
        hint: l.level,
        action: () => {
          state.tutIdx = i;
          renderTutorial();
          $("tutModal").classList.remove("hidden");
        }
      }))
    ];
  }

  function renderPalette() {
    const q = $("palInput").value.trim().toLowerCase();
    state.palItems = buildPaletteItems().filter((it) => !q || it.label.toLowerCase().includes(q) || it.cat.toLowerCase().includes(q));
    if (state.palIdx >= state.palItems.length) state.palIdx = 0;
    $("palList").innerHTML = state.palItems.map((it, i) => `
      <button class="pal-item ${i === state.palIdx ? "active" : ""}" data-pi="${i}">
        <span>${esc(it.label)}</span>
        <span class="pal-cat">${esc(it.cat)} · ${esc(it.hint)}</span>
      </button>
    `).join("");
    $("palList").querySelectorAll("button[data-pi]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = state.palItems[Number(btn.dataset.pi)];
        $("palModal").classList.add("hidden");
        if (item) item.action();
      });
    });
  }

  function closeAllModals() {
    $("tutModal").classList.add("hidden");
    $("refModal").classList.add("hidden");
    $("palModal").classList.add("hidden");
  }

  /* ── Event Wiring ───────────────────────────────────────────────────────── */
  function bindEvents() {
    document.querySelectorAll(".nav-item").forEach((b) => {
      b.addEventListener("click", () => switchView(b.dataset.view));
    });
    $("btnToggleNav").addEventListener("click", () => $("sidebar").classList.toggle("is-collapsed"));

    // Lab 1
    $("chainDiff").addEventListener("change", (e) => {
      state.chainDiff = Number(e.target.value);
      updateChainValidationOnly();
      $("chainKpiTarget").textContent = "0".repeat(state.chainDiff) + "…";
      toast(`Difficulty set to ${state.chainDiff} leading zero(s) — click Re-Mine Broken to satisfy new target.`, "warn");
    });
    $("btnAddBlock").addEventListener("click", () => {
      const idx = state.chain.length;
      const prev = state.chain[idx - 1].hash;
      const sample = ["Tx batch: Eve -> Frank: 3.10", "Tx batch: Grace -> Heidi: 0.90", "Contract call: mint(42)", "Tx batch: Ivan -> Judy: 6.40"];
      const blk = E.createBlock(idx, sample[idx % sample.length], prev, state.chainDiff);
      state.chain.push(blk);
      toast(`Mined Block #${idx} (${blk.attempts} tries, ${blk.mineMs.toFixed(1)} ms)`, "ok");
      renderChain();
    });
    $("btnRemineAll").addEventListener("click", () => {
      const val = E.validateChain(state.chain, state.chainDiff);
      const start = val.firstInvalidIndex === -1 ? 0 : val.firstInvalidIndex;
      const stats = E.reMineFrom(state.chain, start, state.chainDiff);
      const tries = stats.reduce((s, x) => s + x.attempts, 0);
      toast(`Re-mined ${stats.length} block(s) in ${tries.toLocaleString()} tries.`, "ok");
      renderChain();
    });
    $("btnResetChain").addEventListener("click", () => initChain(Number($("chainDiff").value)));

    // Lab 2
    $("merklePreset").addEventListener("change", () => {
      state.merkleTxs = DEFAULT_TXS.slice(0, Number($("merklePreset").value));
      rebuildMerkle(true);
    });
    $("btnMerkleBuild").addEventListener("click", () => rebuildMerkle(true));
    $("btnMerkleReset").addEventListener("click", () => {
      $("merklePreset").value = "5";
      state.merkleTxs = DEFAULT_TXS.slice(0, 5);
      state.merkleSelIdx = 2;
      rebuildMerkle(true);
    });
    $("merkleVerifyInput").addEventListener("input", () => renderMerkle());
    $("btnMerkleTamper").addEventListener("click", () => {
      const cur = $("merkleVerifyInput").value;
      $("merkleVerifyInput").value = cur.includes("1") ? cur.replace("1", "9") : cur + "!";
      renderMerkle();
    });
    $("btnMerkleRestoreTx").addEventListener("click", () => {
      $("merkleVerifyInput").value = state.merkleTxs[state.merkleSelIdx];
      renderMerkle();
    });
    $("btnMerkleStep").addEventListener("click", () => {
      const maxSteps = state.merkleProofObj.proof.length;
      state.merkleShownSteps = state.merkleShownSteps >= maxSteps ? 1 : state.merkleShownSteps + 1;
      renderMerkle();
    });
    $("btnMerkleShowAll").addEventListener("click", () => {
      state.merkleShownSteps = state.merkleProofObj.proof.length;
      renderMerkle();
    });

    // Lab 3
    $("btnSendBoth").addEventListener("click", () => {
      const s = $("txSender").value, r = $("txRecipient").value;
      const amt = Number($("txAmount").value), fee = Number($("txFee").value);
      const uRes = E.sendUtxoTx(state.ledger, s, r, amt, fee);
      const aRes = E.sendAccountTx(state.ledger, s, r, amt, fee);
      const box = $("ledgerAlert");
      if (uRes.ok && aRes.ok) {
        box.className = "callout ok mt-12";
        box.textContent = `Confirmed on both ledgers: ${s} -> ${r} (${amt}, fee ${fee}). UTXO consumed ${uRes.tx.inputs.length} input(s) & emitted ${uRes.tx.outputs.length} output(s). Account nonce incremented to ${aRes.tx.nextNonce}.`;
      } else {
        box.className = "callout err mt-12";
        box.textContent = uRes.error || aRes.error;
      }
      renderLedger();
    });
    $("btnDoubleSpend").addEventListener("click", () => {
      const res = E.attemptDoubleSpendUtxo(state.ledger);
      $("ledgerAlert").className = "callout err mt-12";
      $("ledgerAlert").textContent = res.error;
      toast("Double-spend rejected!", "err");
    });
    $("btnReplayNonce").addEventListener("click", () => {
      const res = E.attemptReplayAccountTx(state.ledger, $("txSender").value);
      $("ledgerAlert").className = "callout warn mt-12";
      $("ledgerAlert").textContent = res.error;
      toast("Replay nonce rejected!", "warn");
    });
    $("btnResetLedger").addEventListener("click", () => {
      state.ledger = E.createLedgerState();
      $("ledgerAlert").className = "callout mt-12";
      $("ledgerAlert").textContent = "Both ledgers reset to initial state (total supply: 115).";
      renderLedger();
    });

    // Lab 4
    $("btnP2PPartition").addEventListener("click", () => {
      E.setPartition(state.p2p, !state.p2p.partitioned);
      renderP2P();
    });
    $("btnP2PMineA").addEventListener("click", () => {
      const b = E.mineOnNode(state.p2p, "N0");
      toast(`Cluster A mined ${b.id} on N0`, "ok");
      renderP2P();
    });
    $("btnP2PMineB").addEventListener("click", () => {
      const b = E.mineOnNode(state.p2p, "N5");
      toast(`Cluster B mined ${b.id} on N5`, "warn");
      renderP2P();
    });
    $("btnP2PGossip").addEventListener("click", () => {
      E.gossipStep(state.p2p);
      renderP2P();
    });
    $("btnP2PHeal").addEventListener("click", () => {
      const res = E.healPartition(state.p2p);
      toast(`Healed & converged in ${res.hops} hop(s) (${res.totalReorgs} reorg(s))`, "ok");
      renderP2P();
    });
    $("btnP2PReset").addEventListener("click", () => {
      state.p2p = E.createP2PNetwork();
      renderP2P();
    });

    // Lab 5
    $("mpStrategy").addEventListener("change", renderMempool);
    $("mpLimit").addEventListener("input", renderMempool);
    $("btnMpAddTx").addEventListener("click", () => {
      const names = ["Mona", "Nate", "Omar", "Pia", "Quinn", "Rosa"];
      const vsize = 130 + ((state.mpSeq * 73) % 380);
      const rate = 6 + ((state.mpSeq * 47) % 115);
      state.mempool.push({
        id: `tx_n${state.mpSeq}`,
        from: names[state.mpSeq % names.length],
        vsize,
        feeSats: vsize * rate,
        feeRate: rate,
        arrival: state.mpSeq++
      });
      renderMempool();
    });
    $("btnMpReset").addEventListener("click", () => {
      state.mempool = E.createSampleMempool();
      state.mpSeq = 13;
      renderMempool();
    });

    // Lab 6
    $("btnReentVuln").addEventListener("click", () => { state.reMode = "vulnerable"; runReentrancy(false); });
    $("btnReentFixed").addEventListener("click", () => { state.reMode = "fixed"; runReentrancy(false); });
    $("btnReentStep").addEventListener("click", () => {
      if (state.reShownSteps < state.reSim.trace.length) state.reShownSteps++;
      renderReentrancy();
    });
    $("btnReentAll").addEventListener("click", () => {
      state.reShownSteps = state.reSim.trace.length;
      renderReentrancy();
    });
    $("btnReentReset").addEventListener("click", () => runReentrancy(false));
    ["eipBase", "eipTip", "eipMax", "eipGas", "eipParent"].forEach((id) => {
      $(id).addEventListener("input", renderEip1559);
    });

    // Lab 7
    $("powQ").addEventListener("input", renderPowCurve);
    $("powZ").addEventListener("input", renderPowCurve);

    // Lab 8
    $("btnDeriveKey").addEventListener("click", runDeriveKey);
    $("btnGenRandomKey").addEventListener("click", () => {
      const randHex = Array.from({ length: 8 }, () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, "0")).join("");
      $("keySeed").value = randHex;
      runDeriveKey();
      toast("Generated new educational keypair (do NOT use for real funds).", "warn");
    });
    $("btnSignTx").addEventListener("click", runSignTx);
    $("btnVerifyTx").addEventListener("click", runVerifyTx);
    $("btnTamperTx").addEventListener("click", () => {
      const cur = $("verifyMsg").value;
      $("verifyMsg").value = cur.includes("1.500") ? cur.replace("1.500", "9.500") : cur + " ";
      runVerifyTx();
    });
    $("btnRestoreTx").addEventListener("click", () => {
      $("verifyMsg").value = $("sigMsg").value;
      runVerifyTx();
    });

    // Tutorial Modal
    $("btnTutorial").addEventListener("click", () => {
      renderTutorial();
      $("tutModal").classList.remove("hidden");
    });
    $("btnCloseTut").addEventListener("click", closeAllModals);
    $("btnTutPrev").addEventListener("click", () => {
      if (state.tutIdx > 0) { state.tutIdx--; renderTutorial(); }
    });
    $("btnTutNext").addEventListener("click", () => {
      if (state.tutIdx < TUT.length - 1) { state.tutIdx++; renderTutorial(); }
    });
    $("btnTutOpenLab").addEventListener("click", () => {
      const l = TUT[state.tutIdx];
      closeAllModals();
      if (l) switchView(l.lab);
    });
    $("btnResetTut").addEventListener("click", () => {
      state.tutDone.clear();
      saveSet(STORAGE_TUT, state.tutDone);
      renderTutorial();
    });

    // Reference Modal
    $("btnRef").addEventListener("click", () => {
      renderRef();
      $("refModal").classList.remove("hidden");
      $("refSearch").focus({ preventScroll: true });
    });
    $("btnCloseRef").addEventListener("click", closeAllModals);
    $("refSearch").addEventListener("input", renderRef);

    // Command Palette
    $("btnPalette").addEventListener("click", () => {
      $("palInput").value = "";
      state.palIdx = 0;
      renderPalette();
      $("palModal").classList.remove("hidden");
      $("palInput").focus({ preventScroll: true });
    });
    $("palInput").addEventListener("input", () => { state.palIdx = 0; renderPalette(); });
    $("palInput").addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        state.palIdx = (state.palIdx + 1) % Math.max(1, state.palItems.length);
        renderPalette();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        state.palIdx = (state.palIdx - 1 + Math.max(1, state.palItems.length)) % Math.max(1, state.palItems.length);
        renderPalette();
      } else if (e.key === "Enter" && state.palItems[state.palIdx]) {
        e.preventDefault();
        const item = state.palItems[state.palIdx];
        closeAllModals();
        item.action();
      }
    });

    // Backdrop clicks
    ["tutModal", "refModal", "palModal"].forEach((id) => {
      $(id).addEventListener("click", (e) => {
        if (e.target.id === id) closeAllModals();
      });
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        $("palInput").value = "";
        state.palIdx = 0;
        renderPalette();
        $("palModal").classList.remove("hidden");
        $("palInput").focus({ preventScroll: true });
        return;
      }
      if (e.key === "Escape") {
        closeAllModals();
        return;
      }
      const tag = (e.target && e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (!$("tutModal").classList.contains("hidden") || !$("refModal").classList.contains("hidden") || !$("palModal").classList.contains("hidden")) return;
      const v = VIEWS.find((x) => x.key === e.key);
      if (v) switchView(v.id);
    });
  }

  /* ── Init ───────────────────────────────────────────────────────────────── */
  function init() {
    initChain(2);
    rebuildMerkle(true);
    renderLedger();
    renderP2P();
    renderMempool();
    runReentrancy(false);
    renderEip1559();
    renderConsensusTable();
    renderPowCurve();
    renderPos();
    runDeriveKey();
    bindEvents();
  }

  init();
})();
