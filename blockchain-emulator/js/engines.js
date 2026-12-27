/* ============================================================================
   Blockchain & Web3 Internals Studio — Pure-JS Cryptographic & Protocol Engines
   Zero dependencies, 100% offline (file:// & Node VM compatible)
   Educational CS focus — NOT for production keys or real financial assets.
   ============================================================================ */
(function () {
  "use strict";

  const enc = new TextEncoder();

  /* ── Encoding & Safety Helpers ──────────────────────────────────────────── */
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function bytesToHex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i++) {
      out += bytes[i].toString(16).padStart(2, "0");
    }
    return out;
  }

  function hexToBytes(hex) {
    const clean = String(hex || "").replace(/^0x/i, "").replace(/[^0-9a-fA-F]/g, "");
    if (clean.length % 2 !== 0) throw new Error("Hex string must have even length.");
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }

  function shortHash(hex, front = 8, back = 6) {
    const s = String(hex || "");
    if (s.length <= front + back + 3) return s;
    return s.slice(0, front) + "…" + s.slice(-back);
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  /* ── Pure-JS FIPS 180-4 SHA-256 ─────────────────────────────────────────── */
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Bytes(inputBytes) {
    const len = inputBytes.length;
    const bitLen = len * 8;
    const padLen = (len + 9 + 63) & ~63;
    const buf = new Uint8Array(padLen);
    buf.set(inputBytes);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(padLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

    const w = new Uint32Array(64);
    for (let offset = 0; offset < padLen; offset += 64) {
      for (let i = 0; i < 16; i++) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, h0, false); outView.setUint32(4, h1, false);
    outView.setUint32(8, h2, false); outView.setUint32(12, h3, false);
    outView.setUint32(16, h4, false); outView.setUint32(20, h5, false);
    outView.setUint32(24, h6, false); outView.setUint32(28, h7, false);
    return out;
  }

  function sha256Hex(input) {
    const bytes = input instanceof Uint8Array ? input : enc.encode(String(input));
    return bytesToHex(sha256Bytes(bytes));
  }

  function doubleSha256Hex(input) {
    const bytes = input instanceof Uint8Array ? input : enc.encode(String(input));
    return bytesToHex(sha256Bytes(sha256Bytes(bytes)));
  }

  function nowMs() {
    return typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();
  }

  /* ==========================================================================
     LAB 1: Hash-Linked Blockchain & Proof-of-Work Engine
     ========================================================================== */
  const GENESIS_PREV = "0".repeat(64);

  function computeBlockHash(block) {
    const payload = `${block.index}|${block.timestamp}|${block.data}|${block.prevHash}|${block.nonce}`;
    return sha256Hex(payload);
  }

  function mineBlock(block, difficulty = 2, maxIterations = 2500000) {
    const diff = Math.max(1, Math.min(4, Number(difficulty) || 2));
    const target = "0".repeat(diff);
    const t0 = nowMs();
    let nonce = 0;
    let hash = "";
    const basePrefix = `${block.index}|${block.timestamp}|${block.data}|${block.prevHash}|`;

    while (nonce < maxIterations) {
      hash = sha256Hex(basePrefix + nonce);
      if (hash.startsWith(target)) {
        const elapsedMs = Math.max(0, nowMs() - t0);
        block.nonce = nonce;
        block.hash = hash;
        block.attempts = nonce + 1;
        block.mineMs = elapsedMs;
        block.difficulty = diff;
        return { mined: true, nonce, hash, attempts: nonce + 1, elapsedMs, difficulty: diff };
      }
      nonce++;
    }
    return { mined: false, nonce, hash, attempts: nonce, elapsedMs: nowMs() - t0, difficulty: diff };
  }

  function createBlock(index, data, prevHash, difficulty = 2, timestamp = null) {
    const block = {
      index,
      timestamp: timestamp || new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      data: String(data),
      prevHash: prevHash || GENESIS_PREV,
      nonce: 0,
      hash: "",
      attempts: 0,
      mineMs: 0,
      difficulty
    };
    mineBlock(block, difficulty);
    return block;
  }

  function createSampleChain(difficulty = 2) {
    const b0 = createBlock(0, "Genesis Block | Coinbase: 50.00 -> Satoshi", GENESIS_PREV, difficulty, "2026-01-01T00:00:00Z");
    const b1 = createBlock(1, "Alice -> Bob: 12.50 | Fee: 0.002", b0.hash, difficulty, "2026-01-01T00:10:00Z");
    const b2 = createBlock(2, "Bob -> Carol: 4.25 | Carol -> Dave: 1.00", b1.hash, difficulty, "2026-01-01T00:20:00Z");
    const b3 = createBlock(3, "Dave -> Eve: 0.75 | SmartContract::init()", b2.hash, difficulty, "2026-01-01T00:30:00Z");
    return [b0, b1, b2, b3];
  }

  function validateChain(chain, difficulty = 2) {
    const diff = Math.max(1, Math.min(4, Number(difficulty) || 2));
    const target = "0".repeat(diff);
    let downstreamBroken = false;
    let firstInvalidIndex = -1;
    const results = [];

    for (let i = 0; i < chain.length; i++) {
      const b = chain[i];
      const recomputed = computeBlockHash(b);
      const hashMatches = b.hash === recomputed;
      const powValid = b.hash.startsWith(target);
      const expectedPrev = i === 0 ? GENESIS_PREV : chain[i - 1].hash;
      const prevMatches = b.prevHash === expectedPrev;
      const ownValid = hashMatches && powValid && prevMatches;

      if (!ownValid && firstInvalidIndex === -1) firstInvalidIndex = i;
      if (!ownValid) downstreamBroken = true;

      const reasons = [];
      if (!hashMatches) reasons.push("stored hash ≠ SHA-256(block contents)");
      if (!prevMatches) reasons.push("prevHash ≠ previous block hash");
      if (!powValid) reasons.push(`hash lacks ${diff} leading zero(s)`);
      if (ownValid && downstreamBroken) reasons.push("ancestor block is invalid");

      results.push({
        index: i,
        recomputed,
        hashMatches,
        prevMatches,
        powValid,
        ownValid,
        chainValid: !downstreamBroken,
        reasons
      });
    }

    return {
      valid: !downstreamBroken,
      firstInvalidIndex,
      difficulty: diff,
      results
    };
  }

  function reMineFrom(chain, startIdx, difficulty = 2) {
    const start = Math.max(0, startIdx);
    const stats = [];
    for (let i = start; i < chain.length; i++) {
      chain[i].prevHash = i === 0 ? GENESIS_PREV : chain[i - 1].hash;
      stats.push({ index: i, ...mineBlock(chain[i], difficulty) });
    }
    return stats;
  }

  /* ==========================================================================
     LAB 2: Binary Merkle Tree & SPV Inclusion Proof Engine
     Odd-leaf duplication rule (Bitcoin-style pair-hash).
     ========================================================================== */
  function buildMerkleTree(transactions) {
    const txs = transactions.map((t) => String(t).trim()).filter(Boolean);
    if (txs.length === 0) throw new Error("Provide at least 1 transaction.");

    const leafHashes = txs.map((tx) => sha256Hex("TX:" + tx));
    const levels = [leafHashes.slice()];
    const duplicatedFlags = [txs.length > 1 && txs.length % 2 === 1];

    let current = leafHashes.slice();
    while (current.length > 1) {
      const next = [];
      for (let i = 0; i < current.length; i += 2) {
        const left = current[i];
        const right = i + 1 < current.length ? current[i + 1] : current[i];
        next.push(sha256Hex(left + right));
      }
      levels.push(next);
      duplicatedFlags.push(next.length > 1 && next.length % 2 === 1);
      current = next;
    }

    return {
      transactions: txs,
      leafHashes,
      levels, // levels[0] = leaves, levels[last] = [root]
      duplicatedFlags,
      root: current[0],
      height: levels.length - 1
    };
  }

  function generateMerkleProof(tree, txIndex) {
    if (!tree || txIndex < 0 || txIndex >= tree.transactions.length) {
      throw new Error("Transaction index out of range.");
    }
    const proof = [];
    let idx = txIndex;

    for (let lvl = 0; lvl < tree.levels.length - 1; lvl++) {
      const nodes = tree.levels[lvl];
      const isRight = idx % 2 === 1;
      const siblingIdx = isRight ? idx - 1 : idx + 1;
      const duplicated = !isRight && siblingIdx >= nodes.length;
      const siblingHash = duplicated ? nodes[idx] : nodes[siblingIdx];
      const side = isRight ? "L" : "R"; // side of sibling relative to current hash
      const left = isRight ? siblingHash : nodes[idx];
      const right = isRight ? nodes[idx] : siblingHash;
      const parentHash = sha256Hex(left + right);

      proof.push({
        level: lvl,
        nodeIndex: idx,
        siblingIndex: duplicated ? idx : siblingIdx,
        side,
        duplicated,
        currentHash: nodes[idx],
        siblingHash,
        parentHash
      });
      idx = Math.floor(idx / 2);
    }

    return {
      txIndex,
      tx: tree.transactions[txIndex],
      leafHash: tree.leafHashes[txIndex],
      root: tree.root,
      proof
    };
  }

  function verifyMerkleProof(txText, proof, expectedRoot) {
    let computed = sha256Hex("TX:" + String(txText).trim());
    const steps = [];
    for (let i = 0; i < proof.length; i++) {
      const step = proof[i];
      const left = step.side === "L" ? step.siblingHash : computed;
      const right = step.side === "L" ? computed : step.siblingHash;
      const next = sha256Hex(left + right);
      steps.push({
        level: step.level,
        side: step.side,
        duplicated: !!step.duplicated,
        inputHash: computed,
        siblingHash: step.siblingHash,
        outputHash: next,
        matchesExpectedParent: next === step.parentHash
      });
      computed = next;
    }
    return {
      valid: computed === expectedRoot,
      computedRoot: computed,
      expectedRoot,
      steps
    };
  }

  /* ==========================================================================
     LAB 3: UTXO vs Account State Model Engine
     ========================================================================== */
  function createLedgerState() {
    const utxos = [
      { id: "utxo_01:0", owner: "Alice", amount: 50, spent: false, spentBy: null, origin: "Coinbase #0" },
      { id: "utxo_02:0", owner: "Alice", amount: 20, spent: false, spentBy: null, origin: "Faucet #1" },
      { id: "utxo_03:0", owner: "Bob", amount: 30, spent: false, spentBy: null, origin: "Coinbase #1" },
      { id: "utxo_04:0", owner: "Carol", amount: 15, spent: false, spentBy: null, origin: "Transfer #2" }
    ];
    const accounts = {
      Alice: { balance: 70, nonce: 0 },
      Bob: { balance: 30, nonce: 0 },
      Carol: { balance: 15, nonce: 0 },
      Miner: { balance: 0, nonce: 0 }
    };
    return {
      utxos,
      utxoNextIdx: 5,
      utxoFees: 0,
      utxoTxLog: [],
      lastUtxoTx: null,
      accounts,
      accountFees: 0,
      accountTxLog: [],
      lastAccountNonceBySender: {}
    };
  }

  function getUtxoTotals(state) {
    const balances = { Alice: 0, Bob: 0, Carol: 0, Miner: state.utxoFees };
    let unspentTotal = 0;
    for (const u of state.utxos) {
      if (!u.spent) {
        balances[u.owner] = (balances[u.owner] || 0) + u.amount;
        unspentTotal += u.amount;
      }
    }
    return {
      balances,
      unspentTotal,
      fees: state.utxoFees,
      totalSupply: unspentTotal + state.utxoFees
    };
  }

  function getAccountTotals(state) {
    let total = 0;
    const snapshot = {};
    for (const [k, v] of Object.entries(state.accounts)) {
      snapshot[k] = { ...v };
      total += v.balance;
    }
    return { accounts: snapshot, fees: state.accountFees, totalSupply: total };
  }

  function sendUtxoTx(state, sender, recipient, amount, fee = 1) {
    const amt = Number(amount);
    const f = Math.max(0, Number(fee) || 0);
    if (sender === recipient) return { ok: false, error: "Sender and recipient must differ." };
    if (!Number.isFinite(amt) || amt <= 0) return { ok: false, error: "Amount must be > 0." };

    const needed = amt + f;
    const available = state.utxos
      .filter((u) => !u.spent && u.owner === sender)
      .sort((a, b) => a.amount - b.amount);

    const selected = [];
    let sumIn = 0;
    for (const u of available) {
      selected.push(u);
      sumIn += u.amount;
      if (sumIn >= needed) break;
    }

    if (sumIn < needed) {
      return {
        ok: false,
        error: `Insufficient unspent UTXOs for ${sender}: need ${needed} (amount ${amt} + fee ${f}), have ${sumIn}.`
      };
    }

    const txid = "tx_" + shortHash(sha256Hex(`utxo|${state.utxoNextIdx}|${sender}|${recipient}|${amt}|${f}`), 8, 0);
    for (const u of selected) {
      u.spent = true;
      u.spentBy = txid;
    }

    const outputs = [];
    const recipUtxo = {
      id: `utxo_${String(state.utxoNextIdx).padStart(2, "0")}:0`,
      owner: recipient,
      amount: amt,
      spent: false,
      spentBy: null,
      origin: txid
    };
    state.utxos.push(recipUtxo);
    outputs.push(recipUtxo);

    const change = Math.round((sumIn - amt - f) * 1000) / 1000;
    if (change > 0) {
      const changeUtxo = {
        id: `utxo_${String(state.utxoNextIdx).padStart(2, "0")}:1`,
        owner: sender,
        amount: change,
        spent: false,
        spentBy: null,
        origin: txid + " (change)"
      };
      state.utxos.push(changeUtxo);
      outputs.push(changeUtxo);
    }

    state.utxoNextIdx++;
    state.utxoFees = Math.round((state.utxoFees + f) * 1000) / 1000;
    const sumOut = outputs.reduce((acc, o) => acc + o.amount, 0);
    const tx = {
      txid,
      sender,
      recipient,
      amount: amt,
      fee: f,
      inputs: selected.map((u) => ({ id: u.id, amount: u.amount, owner: u.owner })),
      outputs: outputs.map((o) => ({ id: o.id, amount: o.amount, owner: o.owner })),
      sumIn,
      sumOut,
      conserved: Math.abs(sumIn - (sumOut + f)) < 1e-6
    };
    state.utxoTxLog.unshift(tx);
    state.lastUtxoTx = tx;
    return { ok: true, tx };
  }

  function attemptDoubleSpendUtxo(state, utxoId) {
    const target = state.utxos.find((u) => u.id === utxoId) || state.utxos.find((u) => u.spent);
    if (!target) {
      return { ok: false, rejected: true, error: "No spent UTXO exists yet — send a transaction first." };
    }
    if (target.spent) {
      return {
        ok: false,
        rejected: true,
        utxoId: target.id,
        error: `DOUBLE-SPEND REJECTED: ${target.id} (${target.amount} coins) was already consumed by ${target.spentBy}.`
      };
    }
    return { ok: false, rejected: false, error: `${target.id} is still unspent.` };
  }

  function sendAccountTx(state, sender, recipient, amount, fee = 1, explicitNonce = null) {
    const amt = Number(amount);
    const f = Math.max(0, Number(fee) || 0);
    if (sender === recipient) return { ok: false, error: "Sender and recipient must differ." };
    if (!Number.isFinite(amt) || amt <= 0) return { ok: false, error: "Amount must be > 0." };
    const sAcc = state.accounts[sender];
    const rAcc = state.accounts[recipient];
    if (!sAcc || !rAcc) return { ok: false, error: "Unknown account." };

    const nonce = explicitNonce == null ? sAcc.nonce : Number(explicitNonce);
    if (nonce !== sAcc.nonce) {
      return {
        ok: false,
        rejected: true,
        reason: "nonce",
        error: `REPLAY / NONCE REJECTED: tx nonce ${nonce} ≠ expected account nonce ${sAcc.nonce} for ${sender}.`
      };
    }
    if (sAcc.balance < amt + f) {
      return {
        ok: false,
        rejected: true,
        reason: "balance",
        error: `Insufficient balance for ${sender}: need ${amt + f}, have ${sAcc.balance}.`
      };
    }

    sAcc.balance = Math.round((sAcc.balance - amt - f) * 1000) / 1000;
    rAcc.balance = Math.round((rAcc.balance + amt) * 1000) / 1000;
    state.accounts.Miner.balance = Math.round((state.accounts.Miner.balance + f) * 1000) / 1000;
    state.accountFees = Math.round((state.accountFees + f) * 1000) / 1000;
    sAcc.nonce += 1;
    state.lastAccountNonceBySender[sender] = nonce;

    const txid = "0x" + shortHash(sha256Hex(`acct|${sender}|${recipient}|${amt}|${f}|${nonce}`), 8, 0);
    const tx = { txid, sender, recipient, amount: amt, fee: f, nonceUsed: nonce, nextNonce: sAcc.nonce };
    state.accountTxLog.unshift(tx);
    return { ok: true, tx };
  }

  function attemptReplayAccountTx(state, sender) {
    const prevNonce = state.lastAccountNonceBySender[sender];
    if (prevNonce == null) {
      return { ok: false, rejected: true, error: `No previous tx from ${sender} to replay yet — send one first.` };
    }
    return sendAccountTx(state, sender, "Carol" === sender ? "Bob" : "Carol", 1, 0, prevNonce);
  }

  /* ==========================================================================
     LAB 4: P2P Gossip & Longest-Chain Fork Resolution Engine
     6-node network with partition split, mining, gossip hops, healing & orphans.
     ========================================================================== */
  function createP2PNetwork() {
    const genesis = {
      id: "b0",
      height: 0,
      parentId: null,
      miner: "GENESIS",
      txs: ["genesis:50"],
      hash: sha256Hex("P2P|0|null|GENESIS|genesis:50"),
      color: "#38bdf8"
    };
    const positions = [
      { id: "N0", group: "A", x: 110, y: 80 },
      { id: "N1", group: "A", x: 225, y: 170 },
      { id: "N2", group: "A", x: 110, y: 260 },
      { id: "N3", group: "B", x: 550, y: 80 },
      { id: "N4", group: "B", x: 435, y: 170 },
      { id: "N5", group: "B", x: 550, y: 260 }
    ];
    const baseEdges = [
      ["N0", "N1"], ["N1", "N2"], ["N0", "N2"],
      ["N3", "N4"], ["N4", "N5"], ["N3", "N5"],
      ["N1", "N4"], ["N0", "N3"], ["N2", "N5"]
    ];
    const nodes = positions.map((p) => ({
      ...p,
      blocks: { [genesis.id]: { ...genesis } },
      tipId: genesis.id,
      chain: [genesis.id],
      orphans: [],
      mempool: [`tx_${p.id}_a`, `tx_${p.id}_b`],
      lastEvent: "Synced at genesis #0"
    }));
    return {
      nodes,
      edges: baseEdges,
      partitioned: false,
      blockCounter: 1,
      hopCount: 0,
      events: ["Network initialized with 6 nodes at genesis block b0."],
      allBlocks: { [genesis.id]: { ...genesis } }
    };
  }

  function isEdgeActive(net, aId, bId) {
    if (!net.partitioned) return true;
    const a = net.nodes.find((n) => n.id === aId);
    const b = net.nodes.find((n) => n.id === bId);
    return a && b && a.group === b.group;
  }

  function buildChainArray(blocksMap, tipId) {
    const chain = [];
    let cur = blocksMap[tipId];
    while (cur) {
      chain.unshift(cur.id);
      cur = cur.parentId ? blocksMap[cur.parentId] : null;
    }
    return chain;
  }

  function chooseBestTip(blocksMap) {
    const list = Object.values(blocksMap);
    list.sort((a, b) => {
      if (b.height !== a.height) return b.height - a.height;
      return a.hash < b.hash ? -1 : a.hash > b.hash ? 1 : 0; // deterministic tie-break
    });
    return list[0].id;
  }

  function applyChainSelection(node) {
    const prevChainSet = new Set(node.chain);
    const prevTip = node.tipId;
    const newTip = chooseBestTip(node.blocks);
    const newChain = buildChainArray(node.blocks, newTip);
    const newChainSet = new Set(newChain);

    const orphanedIds = [];
    for (const id of Object.keys(node.blocks)) {
      if (!newChainSet.has(id)) {
        orphanedIds.push(id);
        if (prevChainSet.has(id) && id !== "b0") {
          // Return orphaned block's unique txs back to mempool
          const b = node.blocks[id];
          for (const tx of b.txs || []) {
            if (!node.mempool.includes(tx)) node.mempool.push(tx);
          }
        }
      }
    }

    // Remove newly confirmed txs from mempool
    const confirmedTxs = new Set();
    for (const id of newChain) {
      for (const tx of (node.blocks[id].txs || [])) confirmedTxs.add(tx);
    }
    node.mempool = node.mempool.filter((tx) => !confirmedTxs.has(tx));

    node.tipId = newTip;
    node.chain = newChain;
    node.orphans = orphanedIds;
    return { reorged: prevTip !== newTip && !newChainSet.has(prevTip), prevTip, newTip };
  }

  function mineOnNode(net, nodeId, label = null) {
    const node = net.nodes.find((n) => n.id === nodeId);
    if (!node) throw new Error("Unknown node.");
    const parent = node.blocks[node.tipId];
    const bId = "b" + net.blockCounter++;
    const txLabel = label || `tx_${bId}_${nodeId}`;
    const block = {
      id: bId,
      height: parent.height + 1,
      parentId: parent.id,
      miner: nodeId,
      txs: [txLabel],
      hash: sha256Hex(`P2P|${parent.height + 1}|${parent.id}|${nodeId}|${txLabel}`),
      color: node.group === "A" ? "#38bdf8" : "#fbbf24"
    };
    node.blocks[bId] = block;
    net.allBlocks[bId] = { ...block };
    applyChainSelection(node);
    node.lastEvent = `Mined ${bId} (height ${block.height})`;
    net.events.unshift(`${nodeId} mined ${bId} on top of ${parent.id} (new height ${block.height}).`);
    return block;
  }

  function gossipStep(net) {
    // Synchronous 1-hop broadcast of current block inventories across active edges
    const incoming = {};
    for (const n of net.nodes) incoming[n.id] = [];

    for (const [aId, bId] of net.edges) {
      if (!isEdgeActive(net, aId, bId)) continue;
      const a = net.nodes.find((n) => n.id === aId);
      const b = net.nodes.find((n) => n.id === bId);
      for (const blk of Object.values(a.blocks)) {
        if (!b.blocks[blk.id]) incoming[bId].push({ from: aId, blk });
      }
      for (const blk of Object.values(b.blocks)) {
        if (!a.blocks[blk.id]) incoming[aId].push({ from: bId, blk });
      }
    }

    let transferred = 0;
    let reorgs = 0;
    for (const n of net.nodes) {
      const msgs = incoming[n.id];
      if (msgs.length === 0) continue;
      const added = new Set();
      for (const { blk } of msgs) {
        if (!n.blocks[blk.id]) {
          n.blocks[blk.id] = { ...blk };
          added.add(blk.id);
          transferred++;
        }
      }
      if (added.size > 0) {
        const res = applyChainSelection(n);
        if (res.reorged) {
          reorgs++;
          n.lastEvent = `Reorged ${res.prevTip} → ${res.newTip} (orphan returned to mempool)`;
          net.events.unshift(`${n.id} switched to longer chain ${res.newTip} (orphaned ${res.prevTip}).`);
        } else {
          n.lastEvent = `Received ${Array.from(added).join(", ")}`;
        }
      }
    }
    net.hopCount++;
    if (transferred === 0) {
      net.events.unshift(`Hop #${net.hopCount}: No new blocks propagated (network steady).`);
    } else {
      net.events.unshift(`Hop #${net.hopCount}: Propagated ${transferred} block copy/copies (${reorgs} reorg(s)).`);
    }
    return { transferred, reorgs, hop: net.hopCount };
  }

  function setPartition(net, partitioned) {
    net.partitioned = !!partitioned;
    net.events.unshift(
      net.partitioned
        ? "PARTITION ACTIVE: {N0, N1, N2} isolated from {N3, N4, N5}."
        : "PARTITION HEALED: Cross-cluster gossip links restored."
    );
  }

  function healPartition(net) {
    setPartition(net, false);
    let totalTransferred = 0;
    let totalReorgs = 0;
    let hops = 0;
    for (let i = 0; i < 6; i++) {
      const res = gossipStep(net);
      totalTransferred += res.transferred;
      totalReorgs += res.reorgs;
      hops++;
      if (res.transferred === 0) break;
    }
    return { hops, totalTransferred, totalReorgs };
  }

  function getNetworkSummary(net) {
    const tips = new Set(net.nodes.map((n) => n.tipId));
    const orphanCount = net.nodes.reduce((acc, n) => acc + n.orphans.length, 0);
    return {
      converged: tips.size === 1,
      uniqueTips: Array.from(tips),
      partitioned: net.partitioned,
      maxHeight: Math.max(...net.nodes.map((n) => n.blocks[n.tipId].height)),
      totalOrphanRefs: orphanCount
    };
  }

  /* ==========================================================================
     LAB 5: Mempool, Fees & Block Builder Engine
     ========================================================================== */
  function createSampleMempool() {
    const raw = [
      { id: "tx_a1", from: "Alice", vsize: 140, feeSats: 11200, arrival: 1 },
      { id: "tx_b2", from: "Bob", vsize: 250, feeSats: 2000, arrival: 2 },
      { id: "tx_c3", from: "Carol", vsize: 180, feeSats: 9000, arrival: 3 },
      { id: "tx_d4", from: "Dave", vsize: 420, feeSats: 3360, arrival: 4 },
      { id: "tx_e5", from: "Eve", vsize: 220, feeSats: 15400, arrival: 5 },
      { id: "tx_f6", from: "Frank", vsize: 310, feeSats: 4650, arrival: 6 },
      { id: "tx_g7", from: "Grace", vsize: 150, feeSats: 18000, arrival: 7 },
      { id: "tx_h8", from: "Heidi", vsize: 260, feeSats: 6500, arrival: 8 },
      { id: "tx_i9", from: "Ivan", vsize: 520, feeSats: 10400, arrival: 9 },
      { id: "tx_j0", from: "Judy", vsize: 190, feeSats: 17100, arrival: 10 },
      { id: "tx_k1", from: "Karl", vsize: 280, feeSats: 1400, arrival: 11 },
      { id: "tx_l2", from: "Lina", vsize: 165, feeSats: 10725, arrival: 12 }
    ];
    return raw.map((t) => ({
      ...t,
      feeRate: Math.round((t.feeSats / t.vsize) * 10) / 10
    }));
  }

  function buildBlockFromMempool(mempool, maxVsize = 1000, strategy = "feeRate") {
    const cap = Math.max(200, Number(maxVsize) || 1000);
    const list = mempool.map((t) => ({
      ...t,
      feeRate: Math.round((t.feeSats / t.vsize) * 10) / 10
    }));

    const ordered = list.slice().sort((a, b) => {
      if (strategy === "fifo") return a.arrival - b.arrival;
      if (b.feeRate !== a.feeRate) return b.feeRate - a.feeRate;
      return a.arrival - b.arrival;
    });

    const included = [];
    const deferred = [];
    let usedVsize = 0;
    let totalFees = 0;

    for (const tx of ordered) {
      if (usedVsize + tx.vsize <= cap) {
        included.push({ ...tx, eta: "1 block (~10m)" });
        usedVsize += tx.vsize;
        totalFees += tx.feeSats;
      } else {
        deferred.push(tx);
      }
    }

    // Estimate confirmation block for deferred txs
    let cumVsize = 0;
    for (const tx of deferred) {
      cumVsize += tx.vsize;
      const blocksAhead = Math.ceil(cumVsize / cap) + 1;
      tx.eta = `${blocksAhead} blocks (~${blocksAhead * 10}m)`;
    }

    return {
      strategy,
      maxVsize: cap,
      usedVsize,
      utilizationPct: Math.round((usedVsize / cap) * 1000) / 10,
      totalFees,
      included,
      deferred
    };
  }

  /* ==========================================================================
     LAB 6: Smart Contract Reentrancy & EIP-1559 Engine
     ========================================================================== */
  function simulateReentrancy(options = {}) {
    const mode = options.mode === "fixed" ? "fixed" : "vulnerable";
    const bankInitial = Math.max(1, Number(options.bankInitial) || 10);
    const attackerDeposit = Math.max(1, Math.min(bankInitial, Number(options.attackerDeposit) || 2));
    const maxDepth = Math.max(1, Math.min(8, Number(options.maxDepth) || 5));

    let bankBal = bankInitial;
    let victimCredit = bankInitial - attackerDeposit;
    let attackerCredit = attackerDeposit;
    let attackerWallet = 0;
    let locked = false;
    let step = 0;
    const trace = [];

    function push(depth, caller, action, note, severity = "info") {
      trace.push({
        step: step++,
        depth,
        caller,
        action,
        note,
        severity,
        bankBal,
        attackerCredit,
        attackerWallet,
        locked
      });
    }

    push(0, "State", "init", `Vault holds ${bankBal} ETH (Honest users: ${victimCredit} ETH, Attacker deposit: ${attackerDeposit} ETH).`, "info");

    function withdrawCall(depth) {
      const who = depth === 0 ? "Attacker.attack()" : `Attacker.receive() [re-entry #${depth}]`;
      push(depth, who, "Vault.withdraw()", `Enters withdraw(). balances[attacker] = ${attackerCredit} ETH, locked = ${locked}.`, depth > 0 ? "warn" : "info");

      if (mode === "fixed") {
        // ReentrancyGuard mutex check
        if (locked) {
          push(depth, "ReentrancyGuard", "REVERT!", "nonReentrant mutex blocked nested call (locked == true). Attack stopped!", "ok");
          return;
        }
        locked = true;
        push(depth, "Vault", "CHECK + LOCK", `Check balances[attacker] > 0 (${attackerCredit > 0}). Set locked = true.`, "ok");
        const amt = attackerCredit;
        if (amt <= 0) {
          locked = false;
          push(depth, "Vault", "REVERT", "Nothing to withdraw (balance already 0).", "ok");
          return;
        }
        // EFFECTS before INTERACTIONS
        attackerCredit = 0;
        push(depth, "Vault", "EFFECT (state update)", `Set balances[attacker] = 0 BEFORE external call!`, "ok");

        // INTERACTION
        bankBal -= amt;
        attackerWallet += amt;
        push(depth, "Vault", `CALL send(${amt} ETH)`, `External call sends ${amt} ETH to attacker. Vault balance: ${bankBal} ETH.`, "info");

        if (depth < maxDepth) {
          withdrawCall(depth + 1);
        }
        locked = false;
        push(depth, "Vault", "UNLOCK", "Set locked = false; frame returns safely.", "ok");
        return;
      }

      // VULNERABLE: External call BEFORE state update!
      if (attackerCredit <= 0) {
        push(depth, "Vault", "require(bal > 0) FAIL", "Balance already 0.", "info");
        return;
      }
      push(depth, "Vault", "CHECK", `balances[attacker] (${attackerCredit}) > 0 passes (state NOT zeroed yet!).`, "warn");

      const sendAmt = Math.min(attackerDeposit, bankBal);
      if (sendAmt <= 0) {
        push(depth, "Vault", "CALL FAIL", "Vault is completely empty (0 ETH left)!", "err");
        return;
      }
      bankBal -= sendAmt;
      attackerWallet += sendAmt;
      push(
        depth,
        "Vault",
        `CALL send(${sendAmt} ETH)`,
        `BUG: External call BEFORE balances[attacker] = 0! Sent ${sendAmt} ETH; Vault now has ${bankBal} ETH.`,
        "err"
      );

      if (depth < maxDepth && bankBal > 0) {
        withdrawCall(depth + 1);
      }

      attackerCredit = 0;
      push(depth, "Vault", "LATE EFFECT", `Unwinding frame #${depth}: sets balances[attacker] = 0 too late!`, "warn");
    }

    withdrawCall(0);
    const stolen = Math.max(0, attackerWallet - attackerDeposit);
    return {
      mode,
      bankInitial,
      attackerDeposit,
      finalBankBal: bankBal,
      finalAttackerWallet: attackerWallet,
      stolen,
      drained: stolen > 0,
      trace
    };
  }

  function calcEip1559Gas(params = {}) {
    const baseFeeGwei = Math.max(0, Number(params.baseFeeGwei) || 0);
    const priorityFeeGwei = Math.max(0, Number(params.priorityFeeGwei) || 0);
    const maxFeeGwei = Math.max(0, Number(params.maxFeeGwei) || 0);
    const gasUsed = Math.max(21000, Number(params.gasUsed) || 21000);
    const parentGasUsed = Math.max(0, Number(params.parentGasUsed) || 15000000);
    const parentGasTarget = Math.max(1000000, Number(params.parentGasTarget) || 15000000);

    const included = maxFeeGwei >= baseFeeGwei;
    const effectivePriority = included ? Math.min(priorityFeeGwei, maxFeeGwei - baseFeeGwei) : 0;
    const effectiveGasPrice = included ? baseFeeGwei + effectivePriority : 0;

    const burnedGwei = included ? baseFeeGwei * gasUsed : 0;
    const tipGwei = included ? effectivePriority * gasUsed : 0;
    const totalGwei = burnedGwei + tipGwei;
    const refundGwei = included ? Math.max(0, maxFeeGwei - effectiveGasPrice) * gasUsed : 0;

    // Next-block EIP-1559 base fee elasticity (max +/- 12.5% per block)
    const gasDelta = parentGasUsed - parentGasTarget;
    const deltaFraction = Math.max(-1, Math.min(1, gasDelta / parentGasTarget));
    const nextBaseFeeGwei = Math.max(1, baseFeeGwei * (1 + deltaFraction * 0.125));

    return {
      included,
      baseFeeGwei,
      priorityFeeGwei,
      maxFeeGwei,
      effectivePriority,
      effectiveGasPrice,
      gasUsed,
      burnedEth: burnedGwei / 1e9,
      tipEth: tipGwei / 1e9,
      totalEth: totalGwei / 1e9,
      refundEth: refundGwei / 1e9,
      parentGasUsed,
      parentGasTarget,
      nextBaseFeeGwei: Math.round(nextBaseFeeGwei * 100) / 100,
      nextBaseFeeChangePct: Math.round((deltaFraction * 12.5) * 100) / 100
    };
  }

  /* ==========================================================================
     LAB 7: Consensus Mechanisms Comparator, PoW Risk Curve & PoS Finality
     ========================================================================== */
  const CONSENSUS_DATA = [
    {
      id: "pow",
      name: "Proof of Work (Nakamoto)",
      example: "Bitcoin, Litecoin",
      sybil: "Hashrate / Energy",
      finality: "Probabilistic (~60 min / 6 confs)",
      faultTolerance: "< 50% hashrate",
      tps: "~7 TPS (L1)",
      energy: "Very High (ASIC work)",
      scoreEnergy: 12,
      scoreFinality: 35,
      scoreThroughput: 20,
      scoreDecent: 95
    },
    {
      id: "pos",
      name: "Proof of Stake (Gasper / Casper FFG)",
      example: "Ethereum (PoS)",
      sybil: "Staked Capital + Slashing",
      finality: "Economic Finality (~12.8 min / 2 epochs)",
      faultTolerance: "< 33.3% stake (safety), < 50% (liveness)",
      tps: "~15–30 TPS (L1) + Rollups",
      energy: "Very Low (~99.95% lower)",
      scoreEnergy: 96,
      scoreFinality: 72,
      scoreThroughput: 52,
      scoreDecent: 85
    },
    {
      id: "bft",
      name: "Classical BFT (Tendermint / HotStuff)",
      example: "Cosmos, Aptos, Hyperledger",
      sybil: "Bonded Validators (permissioned/DPoS)",
      finality: "Instant Deterministic (~1–3 s)",
      faultTolerance: "< 33.3% (f < n/3 Byzantine)",
      tps: "1,000–10,000+ TPS",
      energy: "Very Low (message rounds)",
      scoreEnergy: 97,
      scoreFinality: 99,
      scoreThroughput: 92,
      scoreDecent: 58
    }
  ];

  // Bitcoin Whitepaper Section 11 exact formula for attacker success probability
  function powConfirmationRisk(q = 0.1, z = 6) {
    const qa = Math.max(0.01, Math.min(0.49, Number(q) || 0.1));
    const p = 1 - qa;
    const blocks = Math.max(0, Math.min(20, Math.floor(Number(z) || 0)));
    const lambda = blocks * (qa / p);
    let sum = 1.0;
    let poisson = Math.exp(-lambda);

    for (let k = 0; k <= blocks; k++) {
      if (k > 0) poisson *= lambda / k;
      const catchUp = 1 - Math.pow(qa / p, blocks - k);
      sum -= poisson * catchUp;
    }
    return Math.max(0, Math.min(1, sum));
  }

  function simulatePosRound(validators) {
    // Each validator: { id, name, stake, status: 'honest' | 'offline' | 'doubleSign' }
    let totalStake = 0;
    let honestStake = 0;
    let offlineStake = 0;
    let slashedStake = 0;
    const details = [];

    for (const v of validators) {
      const s = Math.max(0, Number(v.stake) || 0);
      totalStake += s;
      if (v.status === "honest") {
        honestStake += s;
        details.push({ ...v, vote: "ATTEST", penalty: 0, reward: Math.round(s * 0.002 * 100) / 100 });
      } else if (v.status === "offline") {
        offlineStake += s;
        const leak = Math.round(s * 0.003 * 100) / 100;
        details.push({ ...v, vote: "MISSED", penalty: leak, reward: 0 });
      } else {
        // Double-signing (equivocation): base slashing penalty (1/32 stake minimum, scaled up with correlation)
        const basePenalty = s / 32;
        slashedStake += s;
        details.push({ ...v, vote: "EQUIVOCATED", penalty: Math.round(basePenalty * 100) / 100, reward: 0 });
      }
    }

    // Correlation multiplier: if multiple validators double-sign in same window, penalty increases up to 100%
    const slashRatio = totalStake > 0 ? slashedStake / totalStake : 0;
    const corrFactor = Math.min(1, slashRatio * 3);
    let totalPenalty = 0;
    for (const d of details) {
      if (d.status === "doubleSign") {
        d.penalty = Math.round(Math.min(d.stake, (d.stake / 32) + d.stake * corrFactor * 0.5) * 100) / 100;
      }
      totalPenalty += d.penalty;
    }

    const attestPct = totalStake > 0 ? (honestStake / totalStake) * 100 : 0;
    const finalized = totalStake > 0 && honestStake * 3 >= totalStake * 2; // exact >= 2/3 supermajority
    const safetyRisk = totalStake > 0 && slashedStake * 3 >= totalStake; // exact >= 1/3 Byzantine threshold

    return {
      totalStake,
      honestStake,
      offlineStake,
      slashedStake,
      attestPct: Math.round(attestPct * 100) / 100,
      thresholdPct: 66.67,
      finalized,
      safetyRisk,
      totalPenalty: Math.round(totalPenalty * 100) / 100,
      details
    };
  }

  /* ==========================================================================
     LAB 8: Genuine ECDSA (secp256k1, BigInt) Keypair, Address & Signature Flow
     Educational ONLY — JS BigInt is NOT constant-time; do NOT use for real funds.
     ========================================================================== */
  const SECP_P = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2Fn;
  const SECP_N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141n;
  const SECP_GX = 0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798n;
  const SECP_GY = 0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8n;
  const SECP_G = { x: SECP_GX, y: SECP_GY };

  function mod(a, m) {
    const r = a % m;
    return r >= 0n ? r : r + m;
  }

  function modInv(a, m) {
    let oldR = mod(a, m), r = m;
    let oldS = 1n, s = 0n;
    while (r !== 0n) {
      const q = oldR / r;
      [oldR, r] = [r, oldR - q * r];
      [oldS, s] = [s, oldS - q * s];
    }
    if (oldR !== 1n) throw new Error("Modular inverse does not exist.");
    return mod(oldS, m);
  }

  function pointAdd(p1, p2) {
    if (!p1) return p2;
    if (!p2) return p1;
    if (p1.x === p2.x) {
      if (mod(p1.y + p2.y, SECP_P) === 0n) return null; // point at infinity
      const lam = mod(3n * p1.x * p1.x * modInv(2n * p1.y, SECP_P), SECP_P);
      const x3 = mod(lam * lam - 2n * p1.x, SECP_P);
      const y3 = mod(lam * (p1.x - x3) - p1.y, SECP_P);
      return { x: x3, y: y3 };
    }
    const lam = mod((p2.y - p1.y) * modInv(p2.x - p1.x, SECP_P), SECP_P);
    const x3 = mod(lam * lam - p1.x - p2.x, SECP_P);
    const y3 = mod(lam * (p1.x - x3) - p1.y, SECP_P);
    return { x: x3, y: y3 };
  }

  function scalarMul(k, point = SECP_G) {
    let n = mod(k, SECP_N);
    let result = null;
    let addend = point;
    while (n > 0n) {
      if (n & 1n) result = pointAdd(result, addend);
      addend = pointAdd(addend, addend);
      n >>= 1n;
    }
    return result;
  }

  function toHex64(big) {
    return big.toString(16).padStart(64, "0");
  }

  function normalizePrivKey(seedOrHex) {
    const raw = String(seedOrHex || "computer-concepts-edu-key").trim();
    const hexCandidate = raw.replace(/^0x/i, "");
    if (/^[0-9a-fA-F]{64}$/.test(hexCandidate)) {
      const parsed = BigInt("0x" + hexCandidate);
      if (parsed >= 1n && parsed < SECP_N) return parsed;
      return mod(parsed, SECP_N - 1n) + 1n;
    }
    const hashed = BigInt("0x" + sha256Hex("EDU-KEY:" + raw));
    return mod(hashed, SECP_N - 1n) + 1n;
  }

  function toChecksumAddress(hex40) {
    const lower = hex40.toLowerCase();
    const hash = sha256Hex(lower);
    let out = "0x";
    for (let i = 0; i < lower.length; i++) {
      const ch = lower[i];
      if (ch >= "a" && ch <= "f") {
        out += parseInt(hash[i], 16) >= 8 ? ch.toUpperCase() : ch;
      } else {
        out += ch;
      }
    }
    return out;
  }

  function deriveEducationalKeypair(seedOrHex) {
    const d = normalizePrivKey(seedOrHex);
    const Q = scalarMul(d, SECP_G);
    const privHex = toHex64(d);
    const pubX = toHex64(Q.x);
    const pubY = toHex64(Q.y);
    const compressedPrefix = (Q.y & 1n) === 0n ? "02" : "03";
    const pubCompressed = compressedPrefix + pubX;
    const pubHash = sha256Hex(pubX + pubY); // Educational SHA-256 address step (Ethereum uses Keccak-256)
    const rawAddr = pubHash.slice(-40);
    const checksumAddress = toChecksumAddress(rawAddr);
    return {
      curve: "secp256k1 (y² = x³ + 7 mod p)",
      privHex,
      pubX,
      pubY,
      pubCompressed,
      pubUncompressed: "04" + pubX + pubY,
      pubHash,
      rawAddr: "0x" + rawAddr,
      address: checksumAddress
    };
  }

  function signEducationalTx(privHex, txMessage) {
    const d = normalizePrivKey(privHex);
    const zHex = sha256Hex(String(txMessage));
    const z = BigInt("0x" + zHex);
    // Deterministic RFC-6979-inspired nonce (educational)
    const kHex = sha256Hex("EDU-NONCE:" + toHex64(d) + ":" + zHex);
    const k = mod(BigInt("0x" + kHex), SECP_N - 1n) + 1n;
    const R = scalarMul(k, SECP_G);
    const r = mod(R.x, SECP_N);
    if (r === 0n) throw new Error("Degenerate nonce r=0; try another message.");
    let s = mod(modInv(k, SECP_N) * (z + r * d), SECP_N);
    // Low-S canonicalization (BIP-62 / EIP-2)
    if (s > SECP_N / 2n) s = SECP_N - s;
    return {
      message: String(txMessage),
      digestHex: zHex,
      rHex: toHex64(r),
      sHex: toHex64(s),
      nonceTag: shortHash(kHex, 10, 6)
    };
  }

  function verifyEducationalTx(pubXHex, pubYHex, txMessage, rHex, sHex) {
    try {
      const Q = {
        x: BigInt("0x" + String(pubXHex).replace(/^0x/i, "")),
        y: BigInt("0x" + String(pubYHex).replace(/^0x/i, ""))
      };
      const r = BigInt("0x" + String(rHex).replace(/^0x/i, ""));
      const s = BigInt("0x" + String(sHex).replace(/^0x/i, ""));
      if (r <= 0n || r >= SECP_N || s <= 0n || s >= SECP_N) {
        return { valid: false, reason: "Signature scalars (r, s) out of valid curve range [1, n-1]." };
      }
      const zHex = sha256Hex(String(txMessage));
      const z = BigInt("0x" + zHex);
      const w = modInv(s, SECP_N);
      const u1 = mod(z * w, SECP_N);
      const u2 = mod(r * w, SECP_N);
      const P = pointAdd(scalarMul(u1, SECP_G), scalarMul(u2, Q));
      if (!P) return { valid: false, reason: "Resulting EC point is at infinity." };
      const v = mod(P.x, SECP_N);
      const valid = v === r;
      return {
        valid,
        digestHex: zHex,
        vHex: toHex64(v),
        rHex: toHex64(r),
        reason: valid
          ? "ECDSA equation holds: (u1·G + u2·Q).x mod n == r"
          : "MISMATCH: (u1·G + u2·Q).x mod n ≠ r (message or signature was altered!)"
      };
    } catch (err) {
      return { valid: false, reason: "Verification error: " + (err && err.message ? err.message : String(err)) };
    }
  }

  /* ── Public API ─────────────────────────────────────────────────────────── */
  window.ChainEngines = {
    escapeHtml,
    bytesToHex,
    hexToBytes,
    shortHash,
    constantTimeEqual,
    sha256Bytes,
    sha256Hex,
    doubleSha256Hex,
    GENESIS_PREV,
    // Lab 1
    computeBlockHash,
    mineBlock,
    createBlock,
    createSampleChain,
    validateChain,
    reMineFrom,
    // Lab 2
    buildMerkleTree,
    generateMerkleProof,
    verifyMerkleProof,
    // Lab 3
    createLedgerState,
    getUtxoTotals,
    getAccountTotals,
    sendUtxoTx,
    attemptDoubleSpendUtxo,
    sendAccountTx,
    attemptReplayAccountTx,
    // Lab 4
    createP2PNetwork,
    isEdgeActive,
    mineOnNode,
    gossipStep,
    setPartition,
    healPartition,
    getNetworkSummary,
    // Lab 5
    createSampleMempool,
    buildBlockFromMempool,
    // Lab 6
    simulateReentrancy,
    calcEip1559Gas,
    // Lab 7
    CONSENSUS_DATA,
    powConfirmationRisk,
    simulatePosRound,
    // Lab 8
    deriveEducationalKeypair,
    signEducationalTx,
    verifyEducationalTx
  };
})();
