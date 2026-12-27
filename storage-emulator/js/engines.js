/* ============================================================================
   Distributed Storage & File Systems Studio — Pure Simulation Engines
   Zero DOM dependencies; deterministic math testable in Node VM.
   Exposes: window.StorageEngines (and module.exports in Node if present)
   ============================================================================ */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------------
     Utility: Deterministic 32-bit FNV-1a Hash & Hex formatting
     ------------------------------------------------------------------------ */
  function fnv1a32(str) {
    let h = 0x811c9dc5;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function hex8(n) {
    return (n >>> 0).toString(16).padStart(8, '0');
  }

  /* ========================================================================
     LAB 1: Erasure Coding (k+m) vs Replication Durability + GF(2^8) RS Codec
     ======================================================================== */
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d; // AES/Reed-Solomon primitive polynomial x^8+x^4+x^3+x^2+1
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }
  function gfDiv(a, b) {
    if (b === 0) throw new Error('GF division by zero');
    if (a === 0) return 0;
    return GF_EXP[(GF_LOG[a] + 255 - GF_LOG[b]) % 255];
  }
  function gfInv(a) {
    if (a === 0) throw new Error('GF inverse of zero');
    return GF_EXP[255 - GF_LOG[a]];
  }

  // Systematic Cauchy-style encoding matrix of size (k + m) x k over GF(2^8):
  // Top k rows = Identity, bottom m rows = Cauchy matrix 1 / (x_i ^ y_j)
  // Every k x k submatrix of a systematic Cauchy RS matrix is guaranteed invertible!
  function buildRSMatrix(k, m) {
    const n = k + m;
    const mat = [];
    for (let r = 0; r < k; r++) {
      const row = new Uint8Array(k);
      row[r] = 1;
      mat.push(row);
    }
    for (let r = 0; r < m; r++) {
      const row = new Uint8Array(k);
      const xr = k + r;
      for (let c = 0; c < k; c++) {
        row[c] = gfInv(xr ^ c);
      }
      mat.push(row);
    }
    return mat;
  }

  function invertMatrixGF(mat) {
    const k = mat.length;
    const aug = mat.map((row, i) => {
      const a = new Uint8Array(k * 2);
      a.set(row, 0);
      a[k + i] = 1;
      return a;
    });
    for (let col = 0; col < k; col++) {
      let pivot = col;
      while (pivot < k && aug[pivot][col] === 0) pivot++;
      if (pivot === k) throw new Error('Singular GF matrix');
      if (pivot !== col) {
        const tmp = aug[col];
        aug[col] = aug[pivot];
        aug[pivot] = tmp;
      }
      const inv = gfInv(aug[col][col]);
      for (let j = 0; j < k * 2; j++) aug[col][j] = gfMul(aug[col][j], inv);
      for (let r = 0; r < k; r++) {
        if (r === col || aug[r][col] === 0) continue;
        const factor = aug[r][col];
        for (let j = 0; j < k * 2; j++) {
          aug[r][j] ^= gfMul(factor, aug[col][j]);
        }
      }
    }
    return aug.map((row) => row.slice(k));
  }

  function encodeRSStripe(k, m, dataChunks) {
    const n = k + m;
    const mat = buildRSMatrix(k, m);
    const len = dataChunks[0].length;
    const shards = [];
    for (let r = 0; r < n; r++) {
      const out = new Uint8Array(len);
      for (let b = 0; b < len; b++) {
        let acc = 0;
        for (let c = 0; c < k; c++) {
          acc ^= gfMul(mat[r][c], dataChunks[c][b]);
        }
        out[b] = acc;
      }
      shards.push(out);
    }
    return shards;
  }

  function reconstructRSStripe(k, m, shards, failedIndices) {
    const failSet = new Set(failedIndices);
    if (failSet.size > m) {
      return { ok: false, error: `Cannot reconstruct: ${failSet.size} failures exceed parity tolerance m=${m}.`, shards: null };
    }
    const mat = buildRSMatrix(k, m);
    const keepIdx = [];
    for (let i = 0; i < k + m && keepIdx.length < k; i++) {
      if (!failSet.has(i)) keepIdx.push(i);
    }
    const subMat = keepIdx.map((idx) => mat[idx]);
    const inv = invertMatrixGF(subMat);
    const len = shards[keepIdx[0]].length;

    const recoveredData = [];
    for (let c = 0; c < k; c++) {
      const out = new Uint8Array(len);
      for (let b = 0; b < len; b++) {
        let acc = 0;
        for (let j = 0; j < k; j++) {
          acc ^= gfMul(inv[c][j], shards[keepIdx[j]][b]);
        }
        out[b] = acc;
      }
      recoveredData.push(out);
    }
    const fullRecovered = encodeRSStripe(k, m, recoveredData);
    return {
      ok: true,
      usedIndices: keepIdx,
      failedIndices: Array.from(failSet).sort((a, b) => a - b),
      recoveredData,
      shards: fullRecovered
    };
  }

  function stringToStripeChunks(text, k, chunkLen) {
    const clean = String(text || 'STORAGE_STUDIO');
    const bytes = new Uint8Array(k * chunkLen);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = i < clean.length ? clean.charCodeAt(i) & 0xff : 0x20;
    }
    const chunks = [];
    for (let c = 0; c < k; c++) {
      chunks.push(bytes.slice(c * chunkLen, (c + 1) * chunkLen));
    }
    return chunks;
  }

  function bytesToHex(u8) {
    let out = '';
    for (let i = 0; i < u8.length; i++) out += u8[i].toString(16).padStart(2, '0');
    return out.toUpperCase();
  }

  // Exact Birth-Death Markov Chain MTTF for a stripe of n = k + m disks
  // States 0..m = number of failed disks; state m+1 = absorbing data-loss state.
  // Forward rate a_i = (n - i) * λ; parallel rebuild rate b_i = i * μ (or single μ).
  function markovSchemeMetrics(k, m, afrPct, rebuildHours, clusterDisks, parallelRebuild) {
    const n = k + m;
    const afr = Math.max(0.0001, Math.min(0.99, afrPct / 100));
    const lambda = -Math.log(1 - afr); // Exact annual failure hazard rate per disk
    const mu = 8760 / Math.max(0.1, rebuildHours); // Annual repair rate per rebuild stream

    // Exact expected hitting-time increments D_i = E_i - E_{i+1}
    const D = new Array(m + 1);
    D[0] = 1 / (n * lambda);
    for (let i = 1; i <= m; i++) {
      const a_i = (n - i) * lambda;
      const b_i = parallelRebuild ? i * mu : mu;
      D[i] = (1 + b_i * D[i - 1]) / a_i;
    }
    let mttfYears = 0;
    for (let i = 0; i <= m; i++) mttfYears += D[i];

    const annualRatePerStripe = 1 / mttfYears;
    const pLossYearStripe = annualRatePerStripe < 1e-12
      ? annualRatePerStripe
      : 1 - Math.exp(-annualRatePerStripe);

    const ninesStripe = pLossYearStripe > 0 ? Math.min(30, -Math.log10(pLossYearStripe)) : 30;
    const durabilityPct = pLossYearStripe >= 1e-12
      ? ((1 - pLossYearStripe) * 100)
      : 100;

    // Binomial single-rebuild-window failure probability (sanity/comparison metric)
    // Given 1 disk just failed, probability >= m of remaining (n-1) disks fail during rebuildHours
    const pFailWin = 1 - Math.exp(-lambda * (rebuildHours / 8760));
    let binomLossDuringRebuild = 0;
    const rem = n - 1;
    function nCr(N, R) {
      let res = 1;
      for (let i = 1; i <= R; i++) res = (res * (N - R + i)) / i;
      return res;
    }
    for (let j = m; j <= rem; j++) {
      binomLossDuringRebuild += nCr(rem, j) * Math.pow(pFailWin, j) * Math.pow(1 - pFailWin, rem - j);
    }

    const stripes = Math.max(1, Math.floor(Math.max(n, clusterDisks) / n));
    const clusterRate = stripes / mttfYears;
    const pLossYearCluster = clusterRate < 1e-12 ? clusterRate : 1 - Math.exp(-clusterRate);
    const ninesCluster = pLossYearCluster > 0 ? Math.min(30, -Math.log10(pLossYearCluster)) : 30;

    return {
      k, m, n,
      overheadFactor: n / k,
      overheadPct: ((n - k) / k) * 100,
      efficiencyPct: (k / n) * 100,
      faultTolerance: m,
      lambdaPerYear: lambda,
      muPerYear: mu,
      mttfYears,
      pLossYearStripe,
      ninesStripe,
      durabilityPct,
      binomLossDuringRebuild,
      stripes,
      pLossYearCluster,
      ninesCluster
    };
  }

  function compareErasureVsReplication(opts) {
    const k = Math.max(1, Math.min(20, opts.k | 0));
    const m = Math.max(1, Math.min(8, opts.m | 0));
    const afrPct = Number(opts.afrPct) || 2.0;
    const rebuildHours = Number(opts.rebuildHours) || 12;
    const clusterDisks = Math.max(k + m, opts.clusterDisks | 0 || 1000);
    const parallel = opts.parallelRebuild !== false;

    return {
      ec: markovSchemeMetrics(k, m, afrPct, rebuildHours, clusterDisks, parallel),
      rep2: markovSchemeMetrics(1, 1, afrPct, rebuildHours, clusterDisks, parallel),
      rep3: markovSchemeMetrics(1, 2, afrPct, rebuildHours, clusterDisks, parallel),
      params: { k, m, afrPct, rebuildHours, clusterDisks, parallel }
    };
  }

  /* ========================================================================
     LAB 2: Copy-on-Write (CoW) File System & Snapshots (ZFS / Btrfs)
     ======================================================================== */
  class CowFileSystem {
    constructor(logicalCount = 6, blockSizeKB = 4) {
      this.logicalCount = logicalCount;
      this.blockSizeKB = blockSizeKB;
      this.nextPid = 1;
      this.txg = 0;
      this.blocks = new Map(); // pid -> { pid, data, checksum, mirrorData, corrupted, createdTxg, label }
      this.roots = []; // history of live root versions (optional trace)
      this.snapshots = []; // { id, name, txg, rootHash, ptrs: [pid...] }
      this.events = [];
      this.reset();
    }

    _allocBlock(data, logicalIdx) {
      const pid = this.nextPid++;
      const checksum = hex8(fnv1a32(`${logicalIdx}:${data}`));
      this.blocks.set(pid, {
        pid,
        data,
        mirrorData: data,
        checksum,
        corrupted: false,
        createdTxg: this.txg,
        originLogical: logicalIdx
      });
      return pid;
    }

    _computeRootHash(ptrs) {
      const leaves = ptrs.map((pid) => {
        const b = this.blocks.get(pid);
        return b ? b.checksum : '00000000';
      });
      return hex8(fnv1a32(leaves.join('|')));
    }

    _computeActualRootHash(ptrs) {
      const leaves = ptrs.map((pid, idx) => {
        const b = this.blocks.get(pid);
        return b ? hex8(fnv1a32(`${b.originLogical}:${b.data}`)) : '00000000';
      });
      return hex8(fnv1a32(leaves.join('|')));
    }

    _reachableSet() {
      const live = new Set(this.livePtrs);
      const snapSet = new Set();
      for (const s of this.snapshots) {
        for (const pid of s.ptrs) snapSet.add(pid);
      }
      const all = new Set([...live, ...snapSet]);
      return { live, snapSet, all };
    }

    _gcUnreferenced() {
      const { all } = this._reachableSet();
      const freed = [];
      for (const pid of Array.from(this.blocks.keys())) {
        if (!all.has(pid)) {
          this.blocks.delete(pid);
          freed.push(pid);
        }
      }
      return freed;
    }

    reset() {
      this.nextPid = 1;
      this.txg = 1;
      this.blocks.clear();
      this.snapshots = [];
      this.events = [];
      const defaults = ['HDR:v1', 'DIR:app', 'CFG:prd', 'ROW:101', 'ROW:102', 'LOG:001'];
      this.livePtrs = [];
      for (let i = 0; i < this.logicalCount; i++) {
        this.livePtrs.push(this._allocBlock(defaults[i] || `BLK:${i}`, i));
      }
      this.roots = [{ txg: this.txg, rootHash: this._computeRootHash(this.livePtrs) }];
      this.events.push(`TXG ${this.txg}: Created volume with ${this.logicalCount} blocks (${this.logicalCount * this.blockSizeKB} KB).`);
    }

    writeBlock(logicalIdx, newData) {
      if (logicalIdx < 0 || logicalIdx >= this.logicalCount) return null;
      this.txg++;
      const oldPid = this.livePtrs[logicalIdx];
      const newPid = this._allocBlock(String(newData), logicalIdx);
      const nextPtrs = this.livePtrs.slice();
      nextPtrs[logicalIdx] = newPid;
      this.livePtrs = nextPtrs;
      const freed = this._gcUnreferenced();
      const rootHash = this._computeRootHash(this.livePtrs);
      this.roots.push({ txg: this.txg, rootHash });
      const msg = freed.length
        ? `TXG ${this.txg}: CoW overwrite L${logicalIdx} → P${newPid} (unreferenced P${freed.join(', P')} freed immediately).`
        : `TXG ${this.txg}: CoW overwrite L${logicalIdx} → P${newPid} (old P${oldPid} retained by snapshot!).`;
      this.events.unshift(msg);
      return { newPid, oldPid, freed, txg: this.txg, rootHash };
    }

    takeSnapshot(name) {
      const snapId = `snap-${this.snapshots.length + 1}-${this.txg}`;
      const label = (name && name.trim()) ? name.trim() : `@snap${this.snapshots.length + 1}`;
      const snap = {
        id: snapId,
        name: label,
        txg: this.txg,
        rootHash: this._computeRootHash(this.livePtrs),
        ptrs: this.livePtrs.slice()
      };
      this.snapshots.push(snap);
      this.events.unshift(`Snapshot "${label}" created at TXG ${this.txg} (0 KB copied; shares all ${this.logicalCount} blocks).`);
      return snap;
    }

    deleteSnapshot(id) {
      const idx = this.snapshots.findIndex((s) => s.id === id);
      if (idx === -1) return { deleted: null, freed: [] };
      const [removed] = this.snapshots.splice(idx, 1);
      const freed = this._gcUnreferenced();
      this.events.unshift(
        freed.length
          ? `Deleted snapshot "${removed.name}" → freed ${freed.length} unshared block(s): P${freed.join(', P')}.`
          : `Deleted snapshot "${removed.name}" → 0 blocks freed (all still shared with live/other snapshots).`
      );
      return { deleted: removed, freed };
    }

    injectBitRot(pid) {
      const b = this.blocks.get(pid);
      if (!b) return false;
      const flipped = b.data.split('').map((ch, i) => i === 0 ? (ch === 'X' ? 'Z' : 'X') : ch).join('');
      b.data = flipped;
      b.corrupted = true;
      this.events.unshift(`Silent bit-rot injected on physical block P${pid}! Stored checksum ${b.checksum} no longer matches computed hash.`);
      return true;
    }

    scrubAndHeal() {
      const healed = [];
      const bad = [];
      for (const b of this.blocks.values()) {
        const computed = hex8(fnv1a32(`${b.originLogical}:${b.data}`));
        if (computed !== b.checksum) {
          bad.push(b.pid);
          b.data = b.mirrorData;
          b.corrupted = false;
          healed.push(b.pid);
        }
      }
      if (healed.length) {
        this.events.unshift(`ZFS Scrub: Detected checksum mismatch on P${bad.join(', P')} → self-healed from healthy mirror copy!`);
      } else {
        this.events.unshift(`ZFS Scrub: All ${this.blocks.size} blocks verified clean (0 checksum errors).`);
      }
      return { detected: bad, healed };
    }

    getRefCounts() {
      const counts = {};
      for (const pid of this.blocks.keys()) counts[pid] = 0;
      for (const pid of this.livePtrs) counts[pid] = (counts[pid] || 0) + 1;
      for (const s of this.snapshots) {
        for (const pid of s.ptrs) counts[pid] = (counts[pid] || 0) + 1;
      }
      return counts;
    }

    getStats() {
      const { live, snapSet, all } = this._reachableSet();
      const totalLogicalIfNaive = (1 + this.snapshots.length) * this.logicalCount;
      let sharedCount = 0;
      let snapOnlyCount = 0;
      for (const pid of all) {
        if (live.has(pid) && snapSet.has(pid)) sharedCount++;
        else if (!live.has(pid) && snapSet.has(pid)) snapOnlyCount++;
      }
      let corruptedCount = 0;
      for (const b of this.blocks.values()) {
        if (hex8(fnv1a32(`${b.originLogical}:${b.data}`)) !== b.checksum) corruptedCount++;
      }
      const liveRootHash = this._computeRootHash(this.livePtrs);
      const actualRootHash = this._computeActualRootHash(this.livePtrs);
      return {
        txg: this.txg,
        blockSizeKB: this.blockSizeKB,
        uniquePhysicalBlocks: all.size,
        uniquePhysicalKB: all.size * this.blockSizeKB,
        liveLogicalKB: this.logicalCount * this.blockSizeKB,
        sharedBlocks: sharedCount,
        snapOnlyBlocks: snapOnlyCount,
        snapExclusiveKB: snapOnlyCount * this.blockSizeKB,
        naiveCopyKB: totalLogicalIfNaive * this.blockSizeKB,
        savedByCowKB: (totalLogicalIfNaive - all.size) * this.blockSizeKB,
        snapshotCount: this.snapshots.length,
        corruptedCount,
        liveRootHash,
        actualRootHash,
        rootHealthy: liveRootHash === actualRootHash
      };
    }
  }

  /* ========================================================================
     LAB 3: SSD / NVMe Flash Translation Layer (FTL), Wear Leveling & TRIM
     ======================================================================== */
  class FTLEngine {
    constructor(numBlocks = 6, pagesPerBlock = 4, numLbas = 12) {
      this.numBlocks = numBlocks;
      this.pagesPerBlock = pagesPerBlock;
      this.numLbas = numLbas;
      this.trimEnabled = true;
      this.gcStrategy = 'greedy'; // 'greedy' | 'wear'
      this.reset();
    }

    reset() {
      this.blocks = [];
      for (let b = 0; b < this.numBlocks; b++) {
        this.blocks.push({
          id: b,
          eraseCount: 0,
          pages: Array.from({ length: this.pagesPerBlock }, (_, p) => ({
            page: p,
            state: 'free', // 'free' | 'valid' | 'invalid'
            lba: null,
            val: null,
            osDeleted: false
          }))
        });
      }
      this.l2p = {}; // lba -> { block, page }
      this.activeBlock = 0;
      this.hostWrites = 0;
      this.flashWrites = 0;
      this.gcCopies = 0;
      this.gcRuns = 0;
      this.trimOps = 0;
      this.hostDeletes = 0;
      this.erasesTotal = 0;
      this.events = ['Initialized empty NVMe NAND die: 6 blocks × 4 pages (24 physical pages).'];
    }

    _findFreeSlot(excludeBlock = -1) {
      // Prefer activeBlock if it has free pages and isn't excluded
      const tryBlock = (bId) => {
        if (bId === excludeBlock || bId < 0 || bId >= this.numBlocks) return null;
        const idx = this.blocks[bId].pages.findIndex((pg) => pg.state === 'free');
        return idx >= 0 ? { block: bId, page: idx } : null;
      };
      const cur = tryBlock(this.activeBlock);
      if (cur) return cur;

      // Wear-aware: choose block with free pages and lowest eraseCount
      const candidates = this.blocks
        .filter((blk) => blk.id !== excludeBlock && blk.pages.some((pg) => pg.state === 'free'))
        .sort((a, b) => a.eraseCount - b.eraseCount || a.id - b.id);
      if (!candidates.length) return null;
      this.activeBlock = candidates[0].id;
      return tryBlock(candidates[0].id);
    }

    write(lba, val) {
      if (lba < 0 || lba >= this.numLbas) return { ok: false, reason: 'Invalid LBA' };
      let slot = this._findFreeSlot();
      if (!slot) {
        const gcRes = this.runGC(this.gcStrategy);
        if (!gcRes.ok) return { ok: false, reason: 'Flash completely full (no invalid pages to reclaim!).' };
        slot = this._findFreeSlot();
        if (!slot) return { ok: false, reason: 'No free space even after GC.' };
      }
      // Invalidate previous mapping if overwriting
      if (this.l2p[lba]) {
        const prev = this.l2p[lba];
        const prevPg = this.blocks[prev.block].pages[prev.page];
        prevPg.state = 'invalid';
        prevPg.osDeleted = false;
      }
      const pg = this.blocks[slot.block].pages[slot.page];
      pg.state = 'valid';
      pg.lba = lba;
      pg.val = val || `v${this.hostWrites + 1}`;
      pg.osDeleted = false;
      this.l2p[lba] = { block: slot.block, page: slot.page };
      this.hostWrites++;
      this.flashWrites++;
      this.events.unshift(`HOST WRITE LBA ${lba} ("${pg.val}") → B${slot.block}:P${slot.page} (host=${this.hostWrites}, flash=${this.flashWrites}).`);
      return { ok: true, slot };
    }

    deleteLba(lba) {
      const mapping = this.l2p[lba];
      if (!mapping) return { ok: false, reason: `LBA ${lba} not currently mapped.` };
      this.hostDeletes++;
      const pg = this.blocks[mapping.block].pages[mapping.page];
      if (this.trimEnabled) {
        pg.state = 'invalid';
        pg.osDeleted = true;
        delete this.l2p[lba];
        this.trimOps++;
        this.events.unshift(`TRIM LBA ${lba} → marked B${mapping.block}:P${mapping.page} INVALID (will NOT be copied by GC!).`);
        return { ok: true, trimmed: true };
      }
      // TRIM off: OS thinks it's deleted, SSD controller still sees VALID page!
      pg.osDeleted = true;
      this.events.unshift(`DELETE LBA ${lba} (TRIM OFF) → B${mapping.block}:P${mapping.page} stays VALID in FTL (dead data causes extra GC WAF!).`);
      return { ok: true, trimmed: false };
    }

    _pickVictimBlock(strategy) {
      const fullBlocks = this.blocks.filter((blk) => blk.pages.every((pg) => pg.state !== 'free'));
      const pool = fullBlocks.length ? fullBlocks : this.blocks.filter((blk) => blk.pages.some((pg) => pg.state === 'invalid'));
      if (!pool.length) return null;

      if (strategy === 'wear') {
        return pool.slice().sort((a, b) => {
          const invA = a.pages.filter((p) => p.state === 'invalid').length;
          const invB = b.pages.filter((p) => p.state === 'invalid').length;
          return a.eraseCount - b.eraseCount || invB - invA;
        })[0];
      }
      // Greedy: most invalid pages (break ties by lowest erase count)
      return pool.slice().sort((a, b) => {
        const invA = a.pages.filter((p) => p.state === 'invalid').length;
        const invB = b.pages.filter((p) => p.state === 'invalid').length;
        return invB - invA || a.eraseCount - b.eraseCount;
      })[0];
    }

    runGC(strategy) {
      const mode = strategy || this.gcStrategy;
      const victim = this._pickVictimBlock(mode);
      if (!victim) {
        this.events.unshift('GC skipped: no eligible full block or block with invalid pages.');
        return { ok: false, reason: 'No eligible victim block.' };
      }
      const validPages = victim.pages.filter((pg) => pg.state === 'valid');
      const freeOther = this.blocks.reduce((sum, blk) => {
        if (blk.id === victim.id) return sum;
        return sum + blk.pages.filter((p) => p.state === 'free').length;
      }, 0);
      if (freeOther < validPages.length) {
        this.events.unshift(`GC blocked: victim B${victim.id} has ${validPages.length} valid page(s), only ${freeOther} free slot(s) elsewhere.`);
        return { ok: false, reason: 'Insufficient free pages in other blocks for GC copy-back.' };
      }

      let copied = 0;
      const invalidCount = victim.pages.filter((p) => p.state === 'invalid').length;
      for (const vp of validPages) {
        const dst = this._findFreeSlot(victim.id);
        const dstPg = this.blocks[dst.block].pages[dst.page];
        dstPg.state = 'valid';
        dstPg.lba = vp.lba;
        dstPg.val = vp.val;
        dstPg.osDeleted = vp.osDeleted;
        this.l2p[vp.lba] = { block: dst.block, page: dst.page };
        this.flashWrites++;
        this.gcCopies++;
        copied++;
      }

      // Erase entire victim block
      victim.eraseCount++;
      this.erasesTotal++;
      this.gcRuns++;
      for (const pg of victim.pages) {
        pg.state = 'free';
        pg.lba = null;
        pg.val = null;
        pg.osDeleted = false;
      }

      const msg = `GC (${mode}) erased B${victim.id}: copied ${copied} valid page(s), reclaimed ${invalidCount} invalid page(s) → ${this.pagesPerBlock} free. Erase #${victim.eraseCount}.`;
      this.events.unshift(msg);
      return { ok: true, victimBlock: victim.id, copied, reclaimed: invalidCount, eraseCount: victim.eraseCount };
    }

    getStats() {
      let free = 0, valid = 0, invalid = 0, osDeadButValid = 0;
      let minE = Infinity, maxE = 0;
      for (const blk of this.blocks) {
        if (blk.eraseCount < minE) minE = blk.eraseCount;
        if (blk.eraseCount > maxE) maxE = blk.eraseCount;
        for (const pg of blk.pages) {
          if (pg.state === 'free') free++;
          else if (pg.state === 'valid') {
            valid++;
            if (pg.osDeleted) osDeadButValid++;
          } else invalid++;
        }
      }
      const totalPages = this.numBlocks * this.pagesPerBlock;
      const waf = this.hostWrites > 0 ? this.flashWrites / this.hostWrites : 1.0;
      return {
        totalPages,
        free, valid, invalid, osDeadButValid,
        hostWrites: this.hostWrites,
        flashWrites: this.flashWrites,
        gcCopies: this.gcCopies,
        gcRuns: this.gcRuns,
        trimOps: this.trimOps,
        erasesTotal: this.erasesTotal,
        waf,
        minErase: minE === Infinity ? 0 : minE,
        maxErase: maxE,
        wearDelta: (minE === Infinity ? 0 : maxE - minE),
        overProvisionPct: ((totalPages - this.numLbas) / this.numLbas) * 100
      };
    }
  }

  /* ========================================================================
     LAB 4: Object Storage (S3) Prefix Partitioning, Multipart & Lifecycle
     ======================================================================== */
  function objectPartition(key, numPartitions = 8) {
    const clean = String(key || '');
    const slash = clean.indexOf('/');
    const prefix = slash > 0 ? clean.slice(0, slash + 1) : clean.slice(0, 4);
    const hash = fnv1a32(clean);
    const prefixHash = fnv1a32(prefix);
    return {
      key: clean,
      prefix,
      hashHex: hex8(hash),
      prefixPartition: prefixHash % numPartitions,
      hashedPartition: hash % numPartitions,
      numPartitions
    };
  }

  function planMultipartUpload(fileSizeMB, partSizeMB, concurrency, failedPartIndices) {
    const size = Math.max(5, Number(fileSizeMB) || 100);
    const clampedPart = Math.max(5, Math.min(5120, Number(partSizeMB) || 16)); // S3 5MB..5GB
    const rawParts = Math.ceil(size / clampedPart);
    const valid = rawParts <= 10000;
    const parts = [];
    let remaining = size;
    const failSet = new Set(failedPartIndices || []);
    for (let i = 0; i < Math.min(rawParts, 48); i++) {
      const sz = Math.min(clampedPart, remaining);
      remaining -= sz;
      parts.push({
        partNumber: i + 1,
        sizeMB: Number(sz.toFixed(2)),
        etag: hex8(fnv1a32(`part:${i + 1}:${sz}`)),
        failedOnce: failSet.has(i + 1)
      });
    }
    const retriedMB = parts.filter((p) => p.failedOnce).reduce((a, b) => a + b.sizeMB, 0);
    const conc = Math.max(1, Math.min(32, Number(concurrency) || 4));
    const rounds = Math.ceil(rawParts / conc) + (retriedMB > 0 ? 1 : 0);
    return {
      fileSizeMB: size,
      partSizeMB: clampedPart,
      totalParts: rawParts,
      validS3: valid,
      previewParts: parts,
      truncatedPreview: rawParts > 48,
      retriedMB,
      monolithicRetryWasteMB: retriedMB > 0 ? size : 0,
      bytesSavedOnRetryMB: retriedMB > 0 ? Math.max(0, size - retriedMB) : 0,
      concurrency: conc,
      uploadRounds: rounds
    };
  }

  const S3_TIERS = [
    { id: 'standard', name: 'S3 Standard', perGBMonth: 0.023, retrievalPerGB: 0.0, minDays: 0, latencyMs: 15, color: '#38bdf8' },
    { id: 'ia', name: 'Standard-IA', perGBMonth: 0.0125, retrievalPerGB: 0.01, minDays: 30, latencyMs: 25, color: '#818cf8' },
    { id: 'glacier_ir', name: 'Glacier Instant', perGBMonth: 0.004, retrievalPerGB: 0.03, minDays: 90, latencyMs: 50, color: '#34d399' },
    { id: 'glacier_flex', name: 'Glacier Flexible', perGBMonth: 0.0036, retrievalPerGB: 0.01, minDays: 90, latencyMs: 180000, color: '#fbbf24' },
    { id: 'deep_archive', name: 'Deep Archive', perGBMonth: 0.00099, retrievalPerGB: 0.02, minDays: 180, latencyMs: 43200000, color: '#c084fc' }
  ];

  function calcLifecycleCost(opts) {
    const totalGB = Math.max(1, Number(opts.totalTB || 100) * 1000);
    const hotPct = Math.max(0, Number(opts.hotPct ?? 15));
    const warmPct = Math.max(0, Number(opts.warmPct ?? 25));
    const coldPct = Math.max(0, Number(opts.coldPct ?? 30));
    const archivePct = Math.max(0, 100 - hotPct - warmPct - coldPct);
    const monthlyRetrievalGB = Math.max(0, Number(opts.monthlyRetrievalGB ?? 500));

    const allStandardMonthly = totalGB * S3_TIERS[0].perGBMonth;
    const hotGB = (totalGB * hotPct) / 100;
    const warmGB = (totalGB * warmPct) / 100;
    const coldGB = (totalGB * coldPct) / 100;
    const archGB = (totalGB * archivePct) / 100;

    const tieredStorage =
      hotGB * S3_TIERS[0].perGBMonth +
      warmGB * S3_TIERS[1].perGBMonth +
      coldGB * S3_TIERS[2].perGBMonth +
      archGB * S3_TIERS[4].perGBMonth;
    const tieredRetrieval =
      monthlyRetrievalGB * 0.5 * S3_TIERS[1].retrievalPerGB +
      monthlyRetrievalGB * 0.35 * S3_TIERS[2].retrievalPerGB +
      monthlyRetrievalGB * 0.15 * S3_TIERS[4].retrievalPerGB;

    const tieredMonthly = tieredStorage + tieredRetrieval;
    const savingsMonthly = allStandardMonthly - tieredMonthly;
    const savingsPct = allStandardMonthly > 0 ? (savingsMonthly / allStandardMonthly) * 100 : 0;

    return {
      totalGB,
      breakdown: [
        { tier: 'Standard (Hot)', gb: hotGB, cost: hotGB * S3_TIERS[0].perGBMonth, color: S3_TIERS[0].color },
        { tier: 'Standard-IA (Warm)', gb: warmGB, cost: warmGB * S3_TIERS[1].perGBMonth, color: S3_TIERS[1].color },
        { tier: 'Glacier Instant (Cold)', gb: coldGB, cost: coldGB * S3_TIERS[2].perGBMonth, color: S3_TIERS[2].color },
        { tier: 'Deep Archive', gb: archGB, cost: archGB * S3_TIERS[4].perGBMonth, color: S3_TIERS[4].color },
        { tier: 'Retrieval Fees', gb: monthlyRetrievalGB, cost: tieredRetrieval, color: '#fb7185' }
      ],
      allStandardMonthly,
      tieredMonthly,
      savingsMonthly,
      savingsAnnual: savingsMonthly * 12,
      savingsPct
    };
  }

  /* ========================================================================
     LAB 5: Dynamo-Style Sloppy Quorum, Hinted Handoff & Merkle Anti-Entropy
     ======================================================================== */
  class DynamoRing {
    constructor(nodeCount = 5, N = 3, W = 2, R = 2) {
      this.nodeCount = nodeCount;
      this.N = N;
      this.W = W;
      this.R = R;
      this.buckets = 4; // 4-leaf Merkle tree
      this.clock = 0;
      this.reset();
    }

    reset() {
      this.clock = 0;
      this.nodes = Array.from({ length: this.nodeCount }, (_, i) => ({
        id: i,
        name: `N${i}`,
        angle: Math.round((i * 360) / this.nodeCount),
        up: true,
        store: {}, // key -> { val, ver }
        hints: []  // { targetId, key, val, ver }
      }));
      this.events = ['Initialized 5-node consistent-hashing ring (N=3, W=2, R=2).'];
      // Seed a few keys so Merkle anti-entropy has rich initial state
      const seeds = [
        ['user:alice', 'gold'],
        ['user:bob', 'silver'],
        ['cart:42', 'items:2'],
        ['session:9', 'active']
      ];
      for (const [k, v] of seeds) this.put(k, v, true);
      this.events.unshift('Seeded 4 replicated keys across the ring.');
    }

    keyAngle(key) {
      return fnv1a32(key) % 360;
    }

    getPrimaryList(key) {
      const angle = this.keyAngle(key);
      // First node clockwise >= angle
      let start = 0;
      for (let i = 0; i < this.nodeCount; i++) {
        if (this.nodes[i].angle >= angle) {
          start = i;
          break;
        }
      }
      const list = [];
      for (let i = 0; i < this.N; i++) {
        list.push((start + i) % this.nodeCount);
      }
      return { angle, primary: list };
    }

    put(key, val, silent = false) {
      this.clock++;
      const ver = this.clock;
      const { primary } = this.getPrimaryList(key);
      const primarySet = new Set(primary);
      const writtenPrimary = [];
      const hintedTo = [];
      const missingTargets = [];

      // First try primary nodes
      for (const nid of primary) {
        const node = this.nodes[nid];
        if (node.up) {
          node.store[key] = { val, ver };
          writtenPrimary.push(nid);
        } else {
          missingTargets.push(nid);
        }
      }

      // Sloppy quorum: store hinted handoff on next healthy node outside primary list
      if (missingTargets.length > 0) {
        const fallbackCandidates = [];
        for (let i = 0; i < this.nodeCount; i++) {
          const nid = (primary[primary.length - 1] + 1 + i) % this.nodeCount;
          if (!primarySet.has(nid) && this.nodes[nid].up) fallbackCandidates.push(nid);
        }
        for (let t = 0; t < missingTargets.length && t < fallbackCandidates.length; t++) {
          const targetId = missingTargets[t];
          const fbId = fallbackCandidates[t];
          this.nodes[fbId].hints.push({ targetId, key, val, ver });
          hintedTo.push({ fallbackId: fbId, targetId });
        }
      }

      const totalAcks = writtenPrimary.length + hintedTo.length;
      const ok = totalAcks >= this.W;
      if (!silent) {
        const hintMsg = hintedTo.length
          ? ` | Hinted Handoff: ${hintedTo.map((h) => `N${h.fallbackId} holds hint for N${h.targetId}`).join(', ')}`
          : '';
        this.events.unshift(
          `PUT("${key}"="${val}", v${ver}): ${ok ? 'OK' : 'FAILED'} (${totalAcks}/${this.W} acks; primary=[${writtenPrimary.map((i) => 'N' + i).join(',')}]${hintMsg}).`
        );
      }
      return { ok, ver, primary, writtenPrimary, hintedTo, totalAcks };
    }

    get(key) {
      const { primary } = this.getPrimaryList(key);
      const responses = [];
      for (const nid of primary) {
        const node = this.nodes[nid];
        if (!node.up) continue;
        const rec = node.store[key] || null;
        responses.push({ nodeId: nid, record: rec, isHint: false });
      }
      // Also check hints if fewer than R direct responses
      if (responses.length < this.R) {
        for (const node of this.nodes) {
          if (!node.up) continue;
          const match = node.hints.filter((h) => h.key === key).sort((a, b) => b.ver - a.ver)[0];
          if (match) responses.push({ nodeId: node.id, record: { val: match.val, ver: match.ver }, isHint: true });
        }
      }
      const ok = responses.length >= this.R;
      const sorted = responses.filter((r) => r.record).sort((a, b) => b.record.ver - a.record.ver);
      const winner = sorted[0] ? sorted[0].record : null;
      const uniqueVals = new Set(sorted.map((r) => `${r.record.val}@v${r.record.ver}`));
      const divergent = uniqueVals.size > 1;
      this.events.unshift(
        `GET("${key}"): ${ok ? 'OK' : 'QUORUM FAIL'} (${responses.length}/${this.R} acks) → ${winner ? `"${winner.val}" (v${winner.ver})` : 'NOT FOUND'}${divergent ? ' [DIVERGENT REPLICAS!]' : ''}.`
      );
      return { ok, primary, responses, winner, divergent };
    }

    setNodeUp(nodeId, up) {
      const node = this.nodes[nodeId];
      if (!node) return null;
      node.up = !!up;
      this.events.unshift(`Node N${nodeId} transitioned to ${node.up ? 'UP' : 'DOWN'}.`);
      return node.up;
    }

    replayHints(targetNodeId) {
      const replayed = [];
      for (const node of this.nodes) {
        if (!node.up) continue;
        const keep = [];
        for (const h of node.hints) {
          const dest = this.nodes[h.targetId];
          const shouldDeliver = (targetNodeId === undefined || targetNodeId === null || h.targetId === targetNodeId) && dest && dest.up;
          if (shouldDeliver) {
            const cur = dest.store[h.key];
            if (!cur || h.ver >= cur.ver) dest.store[h.key] = { val: h.val, ver: h.ver };
            replayed.push({ from: node.id, to: dest.id, key: h.key, val: h.val, ver: h.ver });
          } else {
            keep.push(h);
          }
        }
        node.hints = keep;
      }
      if (replayed.length) {
        this.events.unshift(`Hinted Handoff Replay: delivered ${replayed.length} hint(s) (${replayed.map((r) => `N${r.from}→N${r.to}:${r.key}`).join(', ')}).`);
      } else {
        this.events.unshift('Hinted Handoff Replay: no deliverable hints waiting for UP nodes.');
      }
      return replayed;
    }

    injectDivergence(nodeId, key, staleVal) {
      const node = this.nodes[nodeId];
      if (!node) return false;
      node.store[key] = { val: staleVal, ver: 0 };
      this.events.unshift(`Injected stale replica divergence on N${nodeId}: "${key}"="${staleVal}" (v0). Run Merkle Anti-Entropy!`);
      return true;
    }

    bucketOfKey(key) {
      return fnv1a32(key) % this.buckets;
    }

    buildMerkleTree(nodeId) {
      const node = this.nodes[nodeId];
      const bucketData = Array.from({ length: this.buckets }, () => []);
      for (const key of Object.keys(node.store).sort()) {
        const b = this.bucketOfKey(key);
        const rec = node.store[key];
        bucketData[b].push(`${key}=${rec.val}@v${rec.ver}`);
      }
      const leaves = bucketData.map((entries, i) => ({
        idx: i,
        entries,
        hash: hex8(fnv1a32(entries.join('|') || 'EMPTY'))
      }));
      // Build 2-level binary tree (4 leaves -> 2 internal -> 1 root)
      const internal = [
        { idx: 0, left: 0, right: 1, hash: hex8(fnv1a32(leaves[0].hash + leaves[1].hash)) },
        { idx: 1, left: 2, right: 3, hash: hex8(fnv1a32(leaves[2].hash + leaves[3].hash)) }
      ];
      const rootHash = hex8(fnv1a32(internal[0].hash + internal[1].hash));
      return { nodeId, rootHash, internal, leaves };
    }

    diffMerkleTrees(nodeA, nodeB) {
      const tA = this.buildMerkleTree(nodeA);
      const tB = this.buildMerkleTree(nodeB);
      let comparisons = 1; // root comparison
      const divergentInternal = [];
      const divergentLeaves = [];
      if (tA.rootHash !== tB.rootHash) {
        for (let i = 0; i < 2; i++) {
          comparisons++;
          if (tA.internal[i].hash !== tB.internal[i].hash) {
            divergentInternal.push(i);
            for (const li of [tA.internal[i].left, tA.internal[i].right]) {
              comparisons++;
              if (tA.leaves[li].hash !== tB.leaves[li].hash) divergentLeaves.push(li);
            }
          }
        }
      }
      const divergentKeys = [];
      for (const li of divergentLeaves) {
        const keys = new Set();
        for (const k of Object.keys(this.nodes[nodeA].store)) if (this.bucketOfKey(k) === li) keys.add(k);
        for (const k of Object.keys(this.nodes[nodeB].store)) if (this.bucketOfKey(k) === li) keys.add(k);
        for (const k of keys) {
          const rA = this.nodes[nodeA].store[k];
          const rB = this.nodes[nodeB].store[k];
          if (!rA || !rB || rA.val !== rB.val || rA.ver !== rB.ver) {
            divergentKeys.push({ bucket: li, key: k, a: rA || null, b: rB || null });
          }
        }
      }
      return {
        nodeA, nodeB,
        inSync: tA.rootHash === tB.rootHash,
        treeA: tA, treeB: tB,
        comparisons,
        divergentInternal,
        divergentLeaves,
        divergentKeys
      };
    }

    syncAntiEntropy(nodeA, nodeB) {
      const diff = this.diffMerkleTrees(nodeA, nodeB);
      let repaired = 0;
      for (const dk of diff.divergentKeys) {
        const winner = (!dk.b || (dk.a && dk.a.ver >= dk.b.ver)) ? dk.a : dk.b;
        if (winner) {
          this.nodes[nodeA].store[dk.key] = { ...winner };
          this.nodes[nodeB].store[dk.key] = { ...winner };
          repaired++;
        }
      }
      this.events.unshift(
        diff.inSync
          ? `Merkle Anti-Entropy N${nodeA}↔N${nodeB}: already in sync (1 root hash compare).`
          : `Merkle Anti-Entropy N${nodeA}↔N${nodeB}: found leaf bucket(s) [${diff.divergentLeaves.join(',')}] in ${diff.comparisons} comparisons; repaired ${repaired} key(s)!`
      );
      return { diff, repaired };
    }
  }

  /* ========================================================================
     LAB 6: Ext4 / XFS Extents, Inodes & Journaling Crash Lab
     ======================================================================== */
  function compareInodeVsExtents(fileSizeKB, blockSizeKB, fragments) {
    const bs = Math.max(1, Number(blockSizeKB) || 4);
    const totalBlocks = Math.max(1, Math.ceil(Math.max(1, Number(fileSizeKB) || 4096) / bs));
    const frags = Math.max(1, Math.min(totalBlocks, Math.floor(Number(fragments) || 1)));
    const ptrsPerBlock = Math.floor((bs * 1024) / 4); // 4-byte block pointers

    // Classic Ext2/3: 12 direct + single + double + triple indirect
    const direct = Math.min(12, totalBlocks);
    let rem = totalBlocks - direct;
    let singlePtrs = 0, doublePtrs = 0, triplePtrs = 0;
    let indirectMetaBlocks = 0;
    let classicDepth = 0;
    if (rem > 0) {
      classicDepth = 1;
      singlePtrs = Math.min(ptrsPerBlock, rem);
      indirectMetaBlocks += 1;
      rem -= singlePtrs;
    }
    if (rem > 0) {
      classicDepth = 2;
      doublePtrs = Math.min(ptrsPerBlock * ptrsPerBlock, rem);
      indirectMetaBlocks += 1 + Math.ceil(doublePtrs / ptrsPerBlock);
      rem -= doublePtrs;
    }
    if (rem > 0) {
      classicDepth = 3;
      triplePtrs = rem;
      const lvl2 = Math.ceil(triplePtrs / ptrsPerBlock);
      indirectMetaBlocks += 1 + lvl2 + Math.ceil(lvl2 / ptrsPerBlock);
    }
    const classicMetaBytes = (totalBlocks * 4) + (indirectMetaBlocks * bs * 1024);

    // Ext4 / XFS Extents: each extent = 12 bytes (logicalStart 4B, length 2B, physicalStart 6B)
    // Inline in inode holds up to 4 extents (depth 0)! Max length per extent = 32768 blocks (128MB @ 4KB).
    const maxLen = 32768;
    const extentsNeeded = Math.max(frags, Math.ceil(totalBlocks / maxLen));
    const extentBytes = extentsNeeded * 12;
    const extPerBlock = Math.floor((bs * 1024 - 12) / 12);
    const extentDepth = extentsNeeded <= 4 ? 0 : (extentsNeeded <= 4 * extPerBlock ? 1 : 2);
    const extentMetaBlocks = extentDepth === 0 ? 0 : Math.ceil(extentsNeeded / extPerBlock) + (extentDepth === 2 ? 1 : 0);

    // Build sample extent descriptors for visualization (up to 8)
    const sampleExtents = [];
    const perFrag = Math.floor(totalBlocks / frags);
    let logStart = 0;
    for (let i = 0; i < Math.min(frags, 8); i++) {
      const len = i === frags - 1 ? Math.max(1, totalBlocks - logStart) : Math.max(1, perFrag);
      const physStart = 1024 + i * (perFrag + 73); // deterministic gap
      sampleExtents.push({ logical: logStart, length: len, physical: physStart });
      logStart += len;
    }

    return {
      fileSizeKB: Number(fileSizeKB) || 4096,
      blockSizeKB: bs,
      totalBlocks,
      fragments: frags,
      ptrsPerBlock,
      classic: {
        direct, singlePtrs, doublePtrs, triplePtrs,
        indirectMetaBlocks,
        pointerBytesOnly: totalBlocks * 4,
        totalMetaBytes: classicMetaBytes,
        depth: classicDepth,
        lookupReads: 1 + classicDepth
      },
      extents: {
        extentsNeeded,
        extentBytes,
        extentMetaBlocks,
        depth: extentDepth,
        lookupReads: 1 + extentDepth,
        sampleExtents
      },
      savingsRatio: classicMetaBytes > 0 ? classicMetaBytes / Math.max(12, extentBytes) : 1
    };
  }

  function simulateJournalCrash(mode, crashStep) {
    // Steps: 0=Start, 1=Write Data/Journal, 2=Journal Metadata, 3=Commit Block, 4=Checkpoint to Main FS
    const modes = {
      journal: {
        name: 'data=journal (Full Data + Metadata)',
        steps: [
          { title: 'Log TXN Start', desc: 'Begin journal transaction for inode #42 append.' },
          { title: 'Write Data + Metadata to Journal', desc: 'Both raw file blocks AND updated inode/extent blocks written sequentially to journal.' },
          { title: 'Write Commit Block', desc: 'Atomic commit marker written to journal tail (durable point of no return).' },
          { title: 'Checkpoint to Final Location', desc: 'Copy committed data + metadata to permanent filesystem blocks.' },
          { title: 'Free Journal Space', desc: 'Mark transaction complete; safe to reuse journal ring.' }
        ],
        outcomes: [
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Clean Rollback: No data or metadata touched; pre-write file intact.' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Uncommitted TXN Discarded: Journal lacks commit block → file cleanly remains at v1 (zero corruption).' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Atomic Replay! Commit block exists → reboot replays BOTH new data AND metadata from journal → v2 complete.' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Atomic Replay! Any partial checkpoint is overwritten safely from the complete journal copy → v2 complete.' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Fully Checkpointed: No replay needed; v2 durable on disk.' }
        ],
        writeAmp: '2× (data written twice: journal + main disk)'
      },
      ordered: {
        name: 'data=ordered (Default Ext4)',
        steps: [
          { title: 'Log TXN Start', desc: 'Begin transaction; inode #42 appended.' },
          { title: 'Flush Data Blocks to Disk FIRST', desc: 'New file data written directly to allocated physical blocks BEFORE metadata commits.' },
          { title: 'Write Metadata + Commit to Journal', desc: 'Updated inode size & extent pointer committed atomically to journal.' },
          { title: 'Checkpoint Metadata', desc: 'Write inode/extent block to main metadata region.' },
          { title: 'Free Journal Space', desc: 'Transaction closed.' }
        ],
        outcomes: [
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Clean Pre-Write State: File remains v1.' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Safe Orphan Data: Unreferenced data blocks stay unlinked (metadata never pointed to them) → v1 intact.' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Guaranteed Safe! Data was ALREADY on disk before commit → reboot replays metadata → v2 intact, no stale bytes!' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Consistent Replay: Journal overwrites partial metadata checkpoint → v2 intact.' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Fully Checkpointed: v2 durable on disk.' }
        ],
        writeAmp: '1× data + tiny metadata journal'
      },
      writeback: {
        name: 'data=writeback (Fastest, Riskiest)',
        steps: [
          { title: 'Log TXN Start', desc: 'Begin transaction without ordering constraint.' },
          { title: 'Write Metadata + Commit to Journal', desc: 'Metadata can commit BEFORE new data reaches platters!' },
          { title: 'Delayed Data Write (Async)', desc: 'Dirty page cache waits to flush user data blocks later.' },
          { title: 'Checkpoint Metadata', desc: 'Main inode updated.' },
          { title: 'Free Journal Space', desc: 'Transaction closed.' }
        ],
        outcomes: [
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Clean Pre-Write State: File remains v1.' },
          { consistent: true, dataOk: false, status: 'err', verdict: 'FS Consistent, DATA EXPOSED! Metadata committed before data flushed → file now points to zeros or OLD deleted data from another user!' },
          { consistent: true, dataOk: false, status: 'warn', verdict: 'Partial Data Risk: Some blocks flushed, others still stale/zeroed until writeback finishes.' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Metadata + Data both landed before crash → v2 intact.' },
          { consistent: true, dataOk: true, status: 'ok', verdict: 'Fully Checkpointed: v2 durable on disk.' }
        ],
        writeAmp: '1× (lowest overhead, highest data-exposure risk)'
      }
    };
    const m = modes[mode] || modes.ordered;
    const step = Math.max(0, Math.min(4, crashStep | 0));
    return { mode, ...m, crashStep: step, outcome: m.outcomes[step] };
  }

  /* ========================================================================
     LAB 7: Backup Strategy (3-2-1-1-0), GFS Retention & RPO/RTO Optimizer
     ======================================================================== */
  function calculateBackupPlan(opts) {
    const sourceTB = Math.max(0.1, Number(opts.sourceTB) || 10);
    const dailyChangePct = Math.max(0.1, Math.min(100, Number(opts.dailyChangePct) || 5));
    const dedupRatio = Math.max(1, Number(opts.dedupRatio) || 3);
    const compRatio = Math.max(1, Number(opts.compRatio) || 1.5);
    const efficiency = dedupRatio * compRatio;

    const daily = Math.max(0, opts.daily | 0);
    const weekly = Math.max(0, opts.weekly | 0);
    const monthly = Math.max(0, opts.monthly | 0);
    const yearly = Math.max(0, opts.yearly | 0);
    const totalPoints = daily + weekly + monthly + yearly;

    const fullTB = sourceTB / efficiency;
    const incTB = (sourceTB * (dailyChangePct / 100)) / efficiency;

    const scheme = opts.scheme || 'weekly-full-inc';
    let fulls = 1, incs = 0, diffs = 0, restoreChain = 1, storedTB = 0;

    if (scheme === 'forever-incremental') {
      fulls = 1;
      incs = Math.max(0, totalPoints - 1);
      // GFS synthetic fulls collapse older points; typical chain length bounded by daily+weekly or full depth
      storedTB = fullTB + incs * incTB;
      restoreChain = 1 + Math.min(30, Math.max(0, daily - 1));
    } else if (scheme === 'weekly-full-inc') {
      fulls = Math.max(1, weekly + monthly + yearly);
      incs = Math.max(0, daily);
      storedTB = fulls * fullTB + incs * incTB;
      restoreChain = 1 + Math.min(6, daily);
    } else if (scheme === 'monthly-full-inc') {
      fulls = Math.max(1, monthly + yearly);
      incs = daily + weekly;
      storedTB = fulls * fullTB + incs * incTB;
      restoreChain = 1 + Math.min(29, daily + weekly);
    } else {
      // differential: weekly full + daily differential growing linearly each day
      fulls = Math.max(1, weekly + monthly + yearly);
      diffs = daily;
      const avgDiffMult = (Math.min(6, daily) + 1) / 2;
      storedTB = fulls * fullTB + diffs * incTB * avgDiffMult;
      restoreChain = daily > 0 ? 2 : 1; // Always 1 Full + 1 latest Differential!
    }

    const restoreThroughputMBs = Math.max(10, Number(opts.restoreMBs) || 500);
    const dataToRestoreGB = sourceTB * 1000;
    const restoreMinutes = (dataToRestoreGB * 1024) / (restoreThroughputMBs * 60);
    const rtoMin = Math.max(1, Number(opts.rtoMin) || 120);
    const rpoMin = Math.max(1, Number(opts.rpoMin) || 60);

    // 3-2-1-1-0 verification
    const copies = Number(opts.copies) || 0;
    const mediaTypes = Number(opts.mediaTypes) || 0;
    const offsite = !!opts.offsite;
    const immutable = !!opts.immutable;
    const verifiedZeroErr = !!opts.verifiedZeroErr;

    const checks = [
      { rule: '3 Copies', ok: copies >= 3, detail: `${copies} copy/copies (1 production + ${Math.max(0, copies - 1)} backup)` },
      { rule: '2 Media Types', ok: mediaTypes >= 2, detail: `${mediaTypes} distinct media type(s) (e.g., NVMe + Object/Tape)` },
      { rule: '1 Offsite Copy', ok: offsite, detail: offsite ? 'Geo-redundant region / vault configured' : 'Missing offsite location (fire/site risk!)' },
      { rule: '1 Immutable / Air-Gapped', ok: immutable, detail: immutable ? 'WORM Object Lock / air-gap protects vs ransomware' : 'Vulnerable to ransomware deletion!' },
      { rule: '0 Restore Errors', ok: verifiedZeroErr, detail: verifiedZeroErr ? 'Automated restore drill passed' : 'Untested backup = Schrödinger’s backup!' }
    ];

    return {
      fullTB, incTB, fulls, incs, diffs,
      totalPoints,
      storedTB,
      effectiveRatio: storedTB > 0 ? (sourceTB * Math.max(1, totalPoints)) / storedTB : 1,
      restoreChain,
      restoreMinutes,
      meetsRto: restoreMinutes <= rtoMin,
      rtoMin, rpoMin,
      checks,
      compliant32110: checks.every((c) => c.ok),
      score: checks.filter((c) => c.ok).length
    };
  }

  /* ========================================================================
     LAB 8: Storage Media Hierarchy, Spec Comparator & RAID Calculator
     ======================================================================== */
  const MEDIA_SPECS = [
    { id: 'l1', name: 'CPU L1 Cache', latencyNs: 1, iops: 1000000000, seqMBs: 2000000, costPerTB: 1500000, dwpd: Infinity, volatile: true, color: '#fb7185', note: 'On-die SRAM, 32–64 KB/core' },
    { id: 'dram', name: 'DRAM (DDR5)', latencyNs: 80, iops: 50000000, seqMBs: 70000, costPerTB: 3500, dwpd: Infinity, volatile: true, color: '#fb923c', note: 'Main memory, byte-addressable' },
    { id: 'optane', name: 'Optane / SCM', latencyNs: 10000, iops: 550000, seqMBs: 2500, costPerTB: 1400, dwpd: 60, volatile: false, color: '#fbbf24', note: 'Ultra-low latency persistent media' },
    { id: 'nvme5', name: 'NVMe Gen5 SSD', latencyNs: 60000, iops: 1500000, seqMBs: 14000, costPerTB: 130, dwpd: 1, volatile: false, color: '#38bdf8', note: 'PCIe 5.0 enterprise/pro flash' },
    { id: 'sata', name: 'SATA SSD', latencyNs: 150000, iops: 95000, seqMBs: 550, costPerTB: 75, dwpd: 0.6, volatile: false, color: '#818cf8', note: 'Legacy AHCI queue limit (32)' },
    { id: 'hdd', name: '7200 RPM HDD', latencyNs: 9000000, iops: 120, seqMBs: 220, costPerTB: 18, dwpd: Infinity, volatile: false, color: '#34d399', note: 'Seek-bound spinning platter' },
    { id: 'tape', name: 'LTO-9 Tape', latencyNs: 45000000000, iops: 0.02, seqMBs: 400, costPerTB: 5, dwpd: Infinity, volatile: false, color: '#c084fc', note: 'Cold archival, 18 TB native/cartridge' }
  ];

  function scoreMediaForWorkload(weights) {
    const wLat = Number(weights.latency ?? 3);
    const wIops = Number(weights.iops ?? 3);
    const wCost = Number(weights.cost ?? 3);
    const wSeq = Number(weights.throughput ?? 2);
    const mustPersist = !!weights.persistent;

    const results = MEDIA_SPECS
      .filter((m) => !mustPersist || !m.volatile)
      .map((m) => {
        // Log-normalized 0..100 sub-scores
        const latScore = Math.max(0, Math.min(100, (12 - Math.log10(m.latencyNs)) / 12 * 100));
        const iopsScore = Math.max(0, Math.min(100, (Math.log10(Math.max(0.01, m.iops)) + 2) / 11 * 100));
        const costScore = Math.max(0, Math.min(100, (6.5 - Math.log10(m.costPerTB)) / 5.8 * 100));
        const seqScore = Math.max(0, Math.min(100, (Math.log10(m.seqMBs) - 2) / 4.3 * 100));
        const totalW = Math.max(1, wLat + wIops + wCost + wSeq);
        const total = (latScore * wLat + iopsScore * wIops + costScore * wCost + seqScore * wSeq) / totalW;
        return { ...m, latScore, iopsScore, costScore, seqScore, score: total };
      })
      .sort((a, b) => b.score - a.score);
    return results;
  }

  function calcRaidSpec(level, disks, diskTB) {
    const n = Math.max(2, disks | 0);
    const sz = Math.max(0.5, Number(diskTB) || 4);
    const rawTB = n * sz;
    switch (level) {
      case 'RAID0':
        return { level, usableTB: rawTB, efficiencyPct: 100, faultTolerance: '0 disks', writePenalty: 1, readGain: `${n}×`, note: 'Striping only; any single disk failure loses ALL data.' };
      case 'RAID1':
        return { level, usableTB: sz, efficiencyPct: (1 / n) * 100, faultTolerance: `${n - 1} disks`, writePenalty: n, readGain: `${n}×`, note: 'Full mirror across all disks; simple, fast recovery.' };
      case 'RAID5': {
        const eff = Math.max(0, (n - 1) / n);
        return { level, usableTB: n >= 3 ? (n - 1) * sz : 0, efficiencyPct: n >= 3 ? eff * 100 : 0, faultTolerance: '1 disk', writePenalty: 4, readGain: `${n - 1}×`, note: 'Single parity (min 3 disks). High rebuild risk on large HDDs (URE!).' };
      }
      case 'RAID6': {
        const eff = Math.max(0, (n - 2) / n);
        return { level, usableTB: n >= 4 ? (n - 2) * sz : 0, efficiencyPct: n >= 4 ? eff * 100 : 0, faultTolerance: '2 disks', writePenalty: 6, readGain: `${n - 2}×`, note: 'Dual parity (min 4 disks). Survives second failure during rebuild.' };
      }
      case 'RAID10':
      default: {
        const even = Math.floor(n / 2) * 2;
        return { level: 'RAID10', usableTB: (even / 2) * sz, efficiencyPct: (even / (2 * n)) * 100, faultTolerance: '1 per mirror pair', writePenalty: 2, readGain: `${even}×`, note: 'Mirrored stripes (min 4 even disks). Best random-write DB performance.' };
      }
    }
  }

  const API = {
    fnv1a32, hex8, bytesToHex,
    gfMul, gfDiv, gfInv,
    encodeRSStripe, reconstructRSStripe, stringToStripeChunks,
    markovSchemeMetrics, compareErasureVsReplication,
    CowFileSystem,
    FTLEngine,
    objectPartition, planMultipartUpload, S3_TIERS, calcLifecycleCost,
    DynamoRing,
    compareInodeVsExtents, simulateJournalCrash,
    calculateBackupPlan,
    MEDIA_SPECS, scoreMediaForWorkload, calcRaidSpec
  };

  global.StorageEngines = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
