/* ============================================================================
   COA Studio — Pure, Mathematically Accurate Simulation Engines
   Zero external dependencies. Exposed as window.COAEngines
   ============================================================================ */
(function (root) {
  'use strict';

  /* ---------- Helpers ---------- */
  function toBin(n, bits) {
    const mask = bits >= 32 ? 0xFFFFFFFF : ((1 << bits) - 1);
    return ((n & mask) >>> 0).toString(2).padStart(bits, '0').slice(-bits);
  }
  function log2Int(n) { return Math.round(Math.log2(n)); }
  function signExtend(val, bits) {
    const shift = 32 - bits;
    return (val << shift) >> shift;
  }

  /* ==========================================================================
     1. 5-STAGE RISC PIPELINE & 2-BIT BRANCH PREDICTOR
     ========================================================================== */
  const PIPE_PRESETS = {
    loaduse: [
      'LW R1, 0(R2)',
      'ADD R3, R1, R4',
      'SUB R5, R3, R6',
      'OR R7, R5, R1',
      'SW R7, 8(R2)'
    ].join('\n'),
    raw: [
      'ADD R1, R2, R3',
      'SUB R4, R1, R5',
      'AND R6, R4, R1',
      'OR R7, R6, R4',
      'XOR R8, R7, R1'
    ].join('\n'),
    branch: [
      'ADD R1, R2, R3',
      'BEQ R1, R4, target',
      'SUB R5, R6, R7',
      'OR R8, R9, R10',
      'target: ADD R11, R1, R2'
    ].join('\n'),
    independent: [
      'ADD R1, R2, R3',
      'SUB R4, R5, R6',
      'AND R7, R8, R9',
      'OR R10, R11, R12',
      'XOR R13, R14, R15'
    ].join('\n')
  };

  function parseRiscProgram(text) {
    const lines = String(text || '').split(/\r?\n/);
    const insts = [];
    const labels = {};
    for (const raw of lines) {
      let line = raw.replace(/[#;].*$/, '').trim();
      if (!line) continue;
      if (line.includes(':')) {
        const parts = line.split(':');
        const lbl = parts[0].trim();
        if (lbl) labels[lbl] = insts.length;
        line = parts.slice(1).join(':').trim();
        if (!line) continue;
      }
      const m = line.match(/^([A-Za-z]+)\s*(.*)$/);
      if (!m) continue;
      const op = m[1].toUpperCase();
      const rest = m[2].trim();
      const args = rest ? rest.split(',').map(s => s.trim()).filter(Boolean) : [];
      const normReg = r => {
        if (!r) return null;
        const rm = r.toUpperCase().match(/^(R\d+|X\d+|ZERO|SP|RA)$/);
        if (!rm) return null;
        if (rm[1] === 'R0' || rm[1] === 'X0' || rm[1] === 'ZERO') return null;
        return rm[1];
      };
      let dest = null, srcs = [], isLoad = false, isBranch = false, target = null;
      if (['ADD', 'SUB', 'AND', 'OR', 'XOR', 'SLT'].includes(op)) {
        dest = normReg(args[0]);
        srcs = [normReg(args[1]), normReg(args[2])].filter(Boolean);
      } else if (op === 'ADDI' || op === 'ANDI' || op === 'ORI') {
        dest = normReg(args[0]);
        srcs = [normReg(args[1])].filter(Boolean);
      } else if (op === 'LW') {
        dest = normReg(args[0]);
        const mm = (args[1] || '').match(/\(([^)]+)\)/);
        if (mm) srcs = [normReg(mm[1])].filter(Boolean);
        isLoad = true;
      } else if (op === 'SW') {
        srcs = [normReg(args[0])].filter(Boolean);
        const mm = (args[1] || '').match(/\(([^)]+)\)/);
        if (mm) srcs.push(normReg(mm[1]));
        srcs = srcs.filter(Boolean);
      } else if (op === 'BEQ' || op === 'BNE') {
        srcs = [normReg(args[0]), normReg(args[1])].filter(Boolean);
        target = args[2] || null;
        isBranch = true;
      }
      insts.push({ raw: line, op, dest, srcs, isLoad, isBranch, target });
    }
    return { insts, labels };
  }

  function simulatePipeline(text, opts = {}) {
    const forwarding = opts.forwarding !== false;
    const branchTaken = opts.branchTaken !== false;
    const { insts, labels } = parseRiscProgram(text);
    const hazards = [];
    const rows = [];
    let stalledTotal = 0;
    let flushedCount = 0;
    let prevStart = 0;
    let maxCycle = 0;
    let skipUntil = -1;

    for (let i = 0; i < insts.length; i++) {
      const ins = insts[i];
      if (i < skipUntil) {
        // Flushed instruction (speculatively fetched after taken branch)
        const fStart = Math.max(prevStart + 1, 1);
        const stages = [{ cyc: fStart, stg: 'FLUSH' }];
        rows.push({ idx: i, raw: ins.raw, stages, start: fStart, flushed: true });
        prevStart = fStart;
        flushedCount++;
        maxCycle = Math.max(maxCycle, fStart);
        continue;
      }

      // Start cycle of IF ideally = previous instruction's IF + 1
      let ifCyc = i === 0 ? 1 : prevStart + 1;
      let idCyc = ifCyc + 1;
      let stallCyc = 0;

      // Check RAW hazards against already scheduled, non-flushed instructions
      for (let j = i - 1; j >= 0 && j >= i - 2; j--) {
        const prevRow = rows[j];
        if (!prevRow || prevRow.flushed) continue;
        const prev = insts[j];
        if (!prev.dest) continue;
        const shared = ins.srcs.filter(s => s === prev.dest);
        if (!shared.length) continue;

        const prevEX = prevRow.exCyc;
        const prevMEM = prevRow.memCyc;
        const prevWB = prevRow.wbCyc;
        const reg = shared[0];

        if (forwarding) {
          // Load-use hazard: data ready after MEM, consumer needs it at EX (idCyc + 1)
          if (prev.isLoad && idCyc + 1 <= prevMEM) {
            const need = prevMEM - idCyc; // stall so EX starts at prevMEM + 1
            if (need > stallCyc) {
              stallCyc = need;
              hazards.push({ type: 'Load-Use', reg, from: j + 1, to: i + 1, stalls: need, note: `Forward MEM->EX after ${need} bubble(s)` });
            }
          } else {
            hazards.push({ type: 'RAW (Fwd)', reg, from: j + 1, to: i + 1, stalls: 0, note: `Resolved via EX/MEM->EX bypass` });
          }
        } else {
          // No forwarding: consumer ID must wait until producer WB finishes (can read at WB cycle for split-cycle regfile)
          const minEx = prevWB + 1;
          const minId = minEx - 1;
          if (idCyc < minId) {
            const need = minId - idCyc;
            if (need > stallCyc) {
              stallCyc = need;
              hazards.push({ type: 'RAW Stall', reg, from: j + 1, to: i + 1, stalls: need, note: `No forwarding: wait for WB (C${prevWB})` });
            }
          }
        }
      }

      const stages = [{ cyc: ifCyc, stg: 'IF' }];
      for (let s = 0; s < stallCyc; s++) {
        stages.push({ cyc: idCyc + s, stg: 'STALL' });
      }
      idCyc += stallCyc;
      const exCyc = idCyc + 1;
      const memCyc = exCyc + 1;
      const wbCyc = memCyc + 1;

      stages.push({ cyc: idCyc, stg: 'ID' });
      stages.push({ cyc: exCyc, stg: 'EX' });
      stages.push({ cyc: memCyc, stg: 'MEM' });
      stages.push({ cyc: wbCyc, stg: 'WB' });

      rows.push({ idx: i, raw: ins.raw, stages, start: ifCyc, idCyc, exCyc, memCyc, wbCyc, flushed: false, stalls: stallCyc });
      stalledTotal += stallCyc;
      prevStart = ifCyc + stallCyc; // next IF is delayed by stalls
      maxCycle = Math.max(maxCycle, wbCyc);

      // Control hazard: BEQ/BNE resolved in EX (classic 2-cycle penalty for predict-not-taken)
      if (ins.isBranch && branchTaken && ins.target && labels[ins.target] !== undefined && labels[ins.target] > i) {
        const tgtIdx = labels[ins.target];
        if (tgtIdx > i + 1) {
          hazards.push({
            type: 'Control',
            reg: ins.target,
            from: i + 1,
            to: tgtIdx + 1,
            stalls: tgtIdx - (i + 1),
            note: `Taken branch flushes ${tgtIdx - (i + 1)} instruction(s)`
          });
          skipUntil = tgtIdx;
        }
      }
    }

    const executed = rows.filter(r => !r.flushed).length;
    const cpi = executed > 0 ? maxCycle / executed : 0;
    const nonPipe = executed * 5;
    const speedup = maxCycle > 0 ? nonPipe / maxCycle : 0;

    return { rows, hazards, maxCycle, executed, stalledTotal, flushedCount, cpi, speedup, forwarding, branchTaken };
  }

  function createBranchPredictor() {
    const NAMES = ['SNT', 'WNT', 'WT', 'ST'];
    const FULL = ['Strongly Not Taken', 'Weakly Not Taken', 'Weakly Taken', 'Strongly Taken'];
    let state = 1; // WNT
    let total = 0, correct = 0;
    let history = [];
    return {
      getState: () => ({ state, code: NAMES[state], name: FULL[state], pred: state >= 2, total, correct, acc: total ? (correct / total) * 100 : 0, history }),
      step(actualTaken) {
        const pred = state >= 2;
        const ok = pred === actualTaken;
        const prev = NAMES[state];
        if (actualTaken) state = Math.min(3, state + 1);
        else state = Math.max(0, state - 1);
        total++;
        if (ok) correct++;
        history.unshift({ n: total, prev, pred, actual: actualTaken, ok, next: NAMES[state] });
        if (history.length > 24) history.pop();
        return this.getState();
      },
      reset() { state = 1; total = 0; correct = 0; history = []; return this.getState(); }
    };
  }

  /* ==========================================================================
     2. CACHE & MEMORY HIERARCHY ENGINE
     ========================================================================== */
  function simulateCache(addressText, cfg) {
    const lines = Math.max(2, Number(cfg.lines) || 4);
    const assoc = cfg.assoc === 'full' ? lines : Math.max(1, Math.min(lines, Number(cfg.assoc) || 1));
    const sets = Math.max(1, lines / assoc);
    const blockSize = Math.max(1, Number(cfg.blockSize) || 4);
    const addrBits = Math.max(8, Number(cfg.addrBits) || 12);
    const repl = cfg.repl === 'FIFO' ? 'FIFO' : 'LRU';

    const offsetBits = log2Int(blockSize);
    const indexBits = log2Int(sets);
    const tagBits = Math.max(1, addrBits - indexBits - offsetBits);

    const addrs = String(addressText || '')
      .split(/[\s,;]+/)
      .map(s => s.trim())
      .filter(Boolean)
      .map(s => s.startsWith('0x') || s.startsWith('0X') ? parseInt(s, 16) : parseInt(s, 10))
      .filter(n => Number.isFinite(n) && n >= 0);

    const cache = Array.from({ length: sets }, () => []);
    // Shadow structures for exact 3 C's classification
    const seenBlocks = new Set();
    const faShadow = []; // fully associative LRU of size `lines`

    let hits = 0, misses = 0, compMiss = 0, confMiss = 0, capMiss = 0;
    const trace = [];

    addrs.forEach((addr, step) => {
      const masked = addr & (addrBits >= 32 ? 0xFFFFFFFF : ((1 << addrBits) - 1));
      const offset = masked & (blockSize - 1);
      const blockAddr = Math.floor(masked / blockSize);
      const setIdx = blockAddr % sets;
      const tag = Math.floor(blockAddr / sets);

      const bin = toBin(masked, addrBits);
      const tagBin = bin.slice(0, tagBits);
      const idxBin = indexBits > 0 ? bin.slice(tagBits, tagBits + indexBits) : '';
      const offBin = offsetBits > 0 ? bin.slice(tagBits + indexBits) : '';

      const setArr = cache[setIdx];
      let wayIdx = setArr.findIndex(e => e.tag === tag);
      let result = 'HIT', missType = '', evicted = null;

      // Shadow FA LRU check for Capacity vs Conflict
      const faIdx = faShadow.indexOf(blockAddr);
      const faHit = faIdx !== -1;
      if (faHit) { faShadow.splice(faIdx, 1); faShadow.push(blockAddr); }
      else { if (faShadow.length >= lines) faShadow.shift(); faShadow.push(blockAddr); }

      if (wayIdx !== -1) {
        hits++;
        setArr[wayIdx].lastUsed = step;
      } else {
        misses++;
        result = 'MISS';
        if (!seenBlocks.has(blockAddr)) {
          missType = 'Compulsory';
          compMiss++;
          seenBlocks.add(blockAddr);
        } else if (!faHit) {
          missType = 'Capacity';
          capMiss++;
        } else {
          missType = 'Conflict';
          confMiss++;
        }

        if (setArr.length >= assoc) {
          let victim = 0;
          if (repl === 'LRU') {
            for (let k = 1; k < setArr.length; k++) {
              if (setArr[k].lastUsed < setArr[victim].lastUsed) victim = k;
            }
          } else {
            for (let k = 1; k < setArr.length; k++) {
              if (setArr[k].inserted < setArr[victim].inserted) victim = k;
            }
          }
          evicted = setArr[victim].tag;
          setArr.splice(victim, 1);
        }
        setArr.push({ tag, blockAddr, inserted: step, lastUsed: step });
      }

      trace.push({
        step: step + 1, addr: masked, blockAddr, tag, setIdx, offset,
        tagBin, idxBin, offBin, result, missType, evicted
      });
    });

    const total = hits + misses;
    return {
      trace, cache, sets, assoc, lines, blockSize, addrBits,
      offsetBits, indexBits, tagBits, repl,
      hits, misses, compMiss, confMiss, capMiss,
      hitRate: total ? (hits / total) * 100 : 0
    };
  }

  function computeAMAT(p) {
    const l1T = Number(p.l1T) || 1;
    const l1M = 1 - Math.min(1, Math.max(0, Number(p.l1H) / 100));
    const l2T = Number(p.l2T) || 0;
    const l2M = 1 - Math.min(1, Math.max(0, Number(p.l2H) / 100));
    const l3T = Number(p.l3T) || 0;
    const l3M = 1 - Math.min(1, Math.max(0, Number(p.l3H) / 100));
    const ramT = Number(p.ramT) || 100;

    const amatL3 = l3T + l3M * ramT;
    const amatL2 = l2T > 0 ? l2T + l2M * (l3T > 0 ? amatL3 : ramT) : (l3T > 0 ? amatL3 : ramT);
    const amat = l1T + l1M * amatL2;
    const globalRamMiss = l1M * (l2T > 0 ? l2M : 1) * (l3T > 0 ? l3M : 1);
    return { amat, amatL2, amatL3, l1M, l2M, l3M, globalRamMiss };
  }

  /* ==========================================================================
     3. LOGIC GATES, 4-BIT RIPPLE-CARRY ADDER & K-MAP SIMPLIFIER
     ========================================================================== */
  function evalGates(a, b, cin) {
    const A = a ? 1 : 0, B = b ? 1 : 0, C = cin ? 1 : 0;
    return {
      A, B, Cin: C,
      AND: A & B,
      OR: A | B,
      NOT_A: A ^ 1,
      NAND: (A & B) ^ 1,
      NOR: (A | B) ^ 1,
      XOR: A ^ B,
      XNOR: (A ^ B) ^ 1,
      Sum: A ^ B ^ C,
      Cout: (A & B) | (C & (A ^ B))
    };
  }

  function rippleAdder4(aVal, bVal, isSub) {
    const A = (aVal & 0xF);
    const B = (bVal & 0xF);
    const sub = isSub ? 1 : 0;
    let carry = sub;
    const stages = [];
    let res = 0;
    for (let i = 0; i < 4; i++) {
      const ai = (A >> i) & 1;
      const biRaw = (B >> i) & 1;
      const bi = biRaw ^ sub;
      const cin = carry;
      const sum = ai ^ bi ^ cin;
      const cout = (ai & bi) | (cin & (ai ^ bi));
      stages.push({ bit: i, a: ai, bRaw: biRaw, bEff: bi, cin, sum, cout });
      res |= (sum << i);
      carry = cout;
    }
    const c3 = stages[2].cout;
    const c4 = stages[3].cout;
    const flags = {
      C: c4,
      V: c3 ^ c4,
      Z: res === 0 ? 1 : 0,
      N: (res >> 3) & 1
    };
    const signedRes = signExtend(res, 4);
    return { A, B, isSub: !!sub, res, signedRes, flags, stages };
  }

  // Exact minimal SOP simplifier for 2-var & 3-var K-Maps (Quine-McCluskey exact cover)
  function simplifyKMap(vars, vals) {
    const names = vars === 2 ? ['A', 'B'] : ['A', 'B', 'C'];
    const total = 1 << vars;
    const minterms = [];
    for (let i = 0; i < total; i++) if (vals[i]) minterms.push(i);
    if (minterms.length === 0) return { expr: '0', minterms };
    if (minterms.length === total) return { expr: '1', minterms };

    // Build implicants as { mask, bits, cov } where mask bit=1 means don't care
    let groups = minterms.map(m => ({ bits: m, mask: 0, cov: new Set([m]) }));
    const primes = [];
    const seen = new Set();

    while (groups.length) {
      const used = new Set();
      const next = [];
      for (let i = 0; i < groups.length; i++) {
        for (let j = i + 1; j < groups.length; j++) {
          const g1 = groups[i], g2 = groups[j];
          if (g1.mask !== g2.mask) continue;
          const diff = (g1.bits ^ g2.bits) & (~g1.mask);
          if (diff && (diff & (diff - 1)) === 0) {
            used.add(i); used.add(j);
            const nMask = g1.mask | diff;
            const nBits = g1.bits & (~diff);
            const key = `${nMask}:${nBits}`;
            if (!seen.has(key)) {
              seen.add(key);
              const cov = new Set([...g1.cov, ...g2.cov]);
              next.push({ bits: nBits, mask: nMask, cov });
            }
          }
        }
      }
      groups.forEach((g, idx) => { if (!used.has(idx)) primes.push(g); });
      groups = next;
    }

    // Exact minimum cover (tiny search space: at most 8 minterms)
    let best = null;
    const nP = primes.length;
    for (let s = 1; s < (1 << Math.min(nP, 12)); s++) {
      const chosen = [];
      const cov = new Set();
      for (let i = 0; i < Math.min(nP, 12); i++) {
        if (s & (1 << i)) {
          chosen.push(primes[i]);
          primes[i].cov.forEach(m => cov.add(m));
        }
      }
      if (cov.size === minterms.length) {
        const litCount = chosen.reduce((acc, p) => {
          let l = 0;
          for (let b = 0; b < vars; b++) if (!(p.mask & (1 << b))) l++;
          return acc + l;
        }, 0);
        if (!best || chosen.length < best.chosen.length || (chosen.length === best.chosen.length && litCount < best.litCount)) {
          best = { chosen, litCount };
        }
      }
    }

    const terms = (best ? best.chosen : primes).map(p => {
      const parts = [];
      for (let b = vars - 1; b >= 0; b--) {
        if (p.mask & (1 << b)) continue;
        const name = names[vars - 1 - b];
        const bit = (p.bits >> b) & 1;
        parts.push(bit ? name : name + "'");
      }
      return parts.join('') || '1';
    });
    return { expr: terms.join(' + '), minterms };
  }

  /* ==========================================================================
     4. IEEE 754 FLOAT32 / FLOAT64 ENGINE
     ========================================================================== */
  function inspectIEEE754(rawInput, precision = 32) {
    const str = String(rawInput).trim();
    let num;
    if (str.toLowerCase() === '0.1+0.2' || str.toLowerCase() === '0.1 + 0.2') num = 0.1 + 0.2;
    else if (str === '-0') num = -0;
    else if (str.toLowerCase() === 'nan') num = NaN;
    else if (str.toLowerCase() === 'infinity' || str.toLowerCase() === 'inf' || str === '+inf') num = Infinity;
    else if (str.toLowerCase() === '-infinity' || str.toLowerCase() === '-inf') num = -Infinity;
    else num = Number(str);

    const is64 = precision === 64;
    const buf = new ArrayBuffer(is64 ? 8 : 4);
    const dv = new DataView(buf);
    let bin = '', hex = '', decoded = 0;

    if (is64) {
      dv.setFloat64(0, num, false);
      decoded = dv.getFloat64(0, false);
      for (let i = 0; i < 8; i++) {
        const byte = dv.getUint8(i);
        bin += byte.toString(2).padStart(8, '0');
        hex += byte.toString(16).toUpperCase().padStart(2, '0');
      }
    } else {
      dv.setFloat32(0, num, false);
      decoded = dv.getFloat32(0, false);
      for (let i = 0; i < 4; i++) {
        const byte = dv.getUint8(i);
        bin += byte.toString(2).padStart(8, '0');
        hex += byte.toString(16).toUpperCase().padStart(2, '0');
      }
    }

    const expBitsLen = is64 ? 11 : 8;
    const mantBitsLen = is64 ? 52 : 23;
    const bias = is64 ? 1023 : 127;

    const signBit = bin[0];
    const expBits = bin.slice(1, 1 + expBitsLen);
    const mantBits = bin.slice(1 + expBitsLen);
    const expRaw = parseInt(expBits, 2);
    const expMax = (1 << expBitsLen) - 1;
    const isMantZero = /^0+$/.test(mantBits);

    let cls = 'Normal', unbiased = expRaw - bias, formula = '';
    if (expRaw === expMax) {
      if (isMantZero) { cls = signBit === '1' ? '-Infinity' : '+Infinity'; formula = cls; }
      else { cls = 'NaN'; formula = 'Exponent all 1s, Mantissa ≠ 0 → Not a Number'; }
    } else if (expRaw === 0) {
      if (isMantZero) { cls = signBit === '1' ? '-Zero' : '+Zero'; formula = signBit === '1' ? '(-1)^1 × 0 = -0' : '(-1)^0 × 0 = +0'; }
      else { cls = 'Subnormal'; unbiased = 1 - bias; formula = `(-1)^${signBit} × 0.${mantBits.slice(0, 12)}… × 2^(${unbiased})`; }
    } else {
      formula = `(-1)^${signBit} × 1.${mantBits.slice(0, 12)}${is64 ? '…' : ''} × 2^(${expRaw} − ${bias} = ${unbiased})`;
    }

    const err = (Number.isFinite(num) && Number.isFinite(decoded)) ? (decoded - num) : 0;
    const exactStr = Number.isFinite(decoded) ? (Object.is(decoded, -0) ? '-0' : decoded.toPrecision(is64 ? 17 : 9)) : String(decoded);
    const exactFull = Number.isFinite(decoded) ? (Object.is(decoded, -0) ? '-0' : decoded.toPrecision(is64 ? 21 : 12)) : String(decoded);

    return {
      precision: is64 ? 64 : 32,
      input: str, num, decoded, exactStr, exactFull, err,
      hex: '0x' + hex, bin, signBit, expBits, mantBits,
      expBitsLen, mantBitsLen, expRaw, bias, unbiased, cls, formula
    };
  }

  /* ==========================================================================
     5. NUMBER SYSTEMS & STEP-BY-STEP BINARY ARITHMETIC
     ========================================================================== */
  function convertBases(raw, radix = 10, bits = 8) {
    const s = String(raw).trim().replace(/^0[xXbBoO]/, '');
    const neg = String(raw).trim().startsWith('-');
    const cleaned = neg ? '-' + s.replace(/^-/, '') : s;
    const val = parseInt(cleaned, radix);
    if (!Number.isFinite(val)) return { error: 'Invalid integer input for base ' + radix };

    const b = [8, 16, 32].includes(bits) ? bits : 8;
    const mask = b === 32 ? 0xFFFFFFFFn : ((1n << BigInt(b)) - 1n);
    const maxPos = (1n << BigInt(b - 1)) - 1n;
    const minNeg = -(1n << BigInt(b - 1));
    const vBig = BigInt(val);
    const inSignedRange = vBig >= minNeg && vBig <= maxPos;
    const magMax = (1n << BigInt(b - 1)) - 1n;
    const inMagRange = vBig >= -magMax && vBig <= magMax;

    const uBig = vBig & mask;
    const twosBin = uBig.toString(2).padStart(b, '0');
    const hex = '0x' + uBig.toString(16).toUpperCase().padStart(b / 4, '0');
    const oct = '0o' + uBig.toString(8);

    const absVal = vBig < 0n ? -vBig : vBig;
    const magBits = (absVal & ((1n << BigInt(b - 1)) - 1n)).toString(2).padStart(b - 1, '0');
    const signMag = inMagRange ? (vBig < 0n ? '1' : '0') + magBits : 'Out of range';
    const onesBin = inMagRange ? (vBig < 0n ? ('1' + magBits.split('').map(c => c === '0' ? '1' : '0').join('')) : ('0' + magBits)) : 'Out of range';

    return {
      val, bits: b,
      dec: String(val),
      unsignedDec: uBig.toString(10),
      hex, oct, twosBin,
      signMag,
      onesComp: onesBin,
      inSignedRange,
      rangeStr: `[${minNeg.toString()}, ${maxPos.toString()}]`
    };
  }

  function binaryArith8(aIn, bIn, op = '+') {
    const a = Math.max(-128, Math.min(127, Math.trunc(Number(aIn) || 0)));
    const b = Math.max(-128, Math.min(127, Math.trunc(Number(bIn) || 0)));
    const isSub = op === '-';
    const aU = a & 0xFF;
    const bRawU = b & 0xFF;
    const bEffU = isSub ? ((~bRawU) & 0xFF) : bRawU;
    let carry = isSub ? 1 : 0;
    const cols = [];
    let resU = 0;

    for (let i = 0; i < 8; i++) {
      const ab = (aU >> i) & 1;
      const bb = (bEffU >> i) & 1;
      const cin = carry;
      const s = ab ^ bb ^ cin;
      const cout = (ab & bb) | (cin & (ab ^ bb));
      cols.unshift({ bit: i, a: ab, b: bb, cin, s, cout });
      resU |= (s << i);
      carry = cout;
    }
    const c6 = cols[1].cout; // carry into MSB (bit 7)
    const c7 = cols[0].cout; // carry out of MSB
    const signedOverflow = c6 ^ c7;
    const signedRes = signExtend(resU, 8);
    const trueRes = isSub ? a - b : a + b;
    return { a, b, op, isSub, aU, bRawU, bEffU, resU, signedRes, trueRes, cols, cOut: c7, cIntoMsb: c6, signedOverflow };
  }

  /* ==========================================================================
     6. VIRTUAL MEMORY, TLB & MULTI-LEVEL PAGE TABLES
     ========================================================================== */
  function createVMemSim(vaBits = 16, pageSize = 4096, tlbSize = 4) {
    const pageTable = {
      0x0: 0x3, 0x1: 0x7, 0x2: 0xA, 0x3: 0x1,
      0x5: 0xC, 0x8: 0x4, 0x9: 0xF, 0xB: 0x2
    };
    let nextFreeFrame = 0x10;
    let tlb = [];
    let log = [];
    let stats = { hits: 0, misses: 0, faults: 0 };

    function config(newVa, newPs, newTlb) {
      vaBits = Number(newVa) || 16;
      pageSize = Number(newPs) || 4096;
      tlbSize = Number(newTlb) || 4;
      while (tlb.length > tlbSize) tlb.shift();
    }

    function translate(hexStr) {
      const clean = String(hexStr || '0').trim();
      const va = clean.startsWith('0x') || clean.startsWith('0X') ? parseInt(clean, 16) : parseInt(clean, 16);
      const offBits = log2Int(pageSize);
      const vpnBits = Math.max(1, vaBits - offBits);
      const off = va & (pageSize - 1);
      const vpn = Math.floor(va / pageSize);

      let event = '', pfn = 0;
      const tIdx = tlb.findIndex(e => e.vpn === vpn);
      if (tIdx !== -1) {
        event = 'TLB_HIT';
        stats.hits++;
        const entry = tlb.splice(tIdx, 1)[0];
        pfn = entry.pfn;
        tlb.push(entry);
      } else {
        stats.misses++;
        if (pageTable[vpn] !== undefined) {
          event = 'TLB_MISS_PT_HIT';
          pfn = pageTable[vpn];
        } else {
          event = 'PAGE_FAULT';
          stats.faults++;
          pfn = nextFreeFrame++;
          pageTable[vpn] = pfn;
        }
        if (tlb.length >= tlbSize) tlb.shift();
        tlb.push({ vpn, pfn });
      }

      const pa = pfn * pageSize + off;
      const rec = {
        va, vpn, off, pfn, pa, event, vaBits, vpnBits, offBits, pageSize,
        vaHex: '0x' + va.toString(16).toUpperCase(),
        vpnHex: '0x' + vpn.toString(16).toUpperCase(),
        offHex: '0x' + off.toString(16).toUpperCase(),
        pfnHex: '0x' + pfn.toString(16).toUpperCase(),
        paHex: '0x' + pa.toString(16).toUpperCase()
      };
      log.unshift(rec);
      if (log.length > 18) log.pop();
      return { rec, tlb: [...tlb].reverse(), log: [...log], stats: { ...stats } };
    }

    function reset() { tlb = []; log = []; stats = { hits: 0, misses: 0, faults: 0 }; }
    return { config, translate, reset, getState: () => ({ tlb: [...tlb].reverse(), log: [...log], stats: { ...stats }, vaBits, pageSize, tlbSize }) };
  }

  function computeEAT(p) {
    const tlbT = Number(p.tlbT) || 1;
    const h = Math.min(1, Math.max(0, Number(p.tlbH) / 100));
    const memT = Number(p.memT) || 80;
    const levels = Math.max(1, Number(p.levels) || 1);
    const pf = Math.max(0, Number(p.pfRate) / 100);
    const diskNs = (Number(p.diskMs) || 0.1) * 1e6;

    const hitPath = tlbT + memT;
    const missPath = tlbT + (levels + 1) * memT;
    const baseEat = h * hitPath + (1 - h) * missPath;
    const eat = (1 - pf) * baseEat + pf * diskNs;
    return { hitPath, missPath, baseEat, eat, slowdown: eat / memT };
  }

  function comparePageTableSizes() {
    // 48-bit VA, 4KB pages, 8-byte PTEs, sparse process using 64 MB (16,384 pages across 3 regions)
    const pteBytes = 8;
    const totalPages48 = Math.pow(2, 36); // 68.7B pages
    const oneLevelGB = (totalPages48 * pteBytes) / (1024 ** 3);
    const oneLevel32MB = (Math.pow(2, 20) * 4) / (1024 ** 2); // 32-bit classic 4MB
    return [
      { scheme: '1-Level (32-bit VA, 4B PTE)', va: '32-bit', max: '4 MB fixed', sparse: '4 MB', walks: 1 },
      { scheme: '2-Level (32-bit VA, 4KB pages)', va: '32-bit', max: '4 MB + 4 KB', sparse: '68 KB', walks: 2 },
      { scheme: '1-Level (48-bit VA, 8B PTE)', va: '48-bit', max: `${oneLevelGB.toFixed(0)} GB fixed`, sparse: `${oneLevelGB.toFixed(0)} GB`, walks: 1 },
      { scheme: '4-Level (x86-64 PML4, 4KB pages)', va: '48-bit', max: '~512 GB max', sparse: '164 KB', walks: 4 },
      { scheme: '5-Level (x86-64 LA57, 4KB pages)', va: '57-bit', max: '~256 TB max', sparse: '168 KB', walks: 5 }
    ];
  }

  /* ==========================================================================
     7. PERFORMANCE, AMDAHL'S LAW, GUSTAFSON & DYNAMIC POWER
     ========================================================================== */
  function computePerformance(p) {
    const icM = Number(p.icM) || 500;
    const freqGHz = Math.max(0.05, Number(p.freqGHz) || 3.2);
    const wAlu = Number(p.alu) || 0;
    const wMem = Number(p.mem) || 0;
    const wBr = Number(p.br) || 0;
    const wFp = Number(p.fp) || 0;
    const sumW = wAlu + wMem + wBr + wFp || 1;
    const cpi = (wAlu * 1 + wMem * 3 + wBr * 2 + wFp * 4) / sumW;
    const cycleNs = 1 / freqGHz;
    const cycles = icM * 1e6 * cpi;
    const timeMs = (cycles / (freqGHz * 1e9)) * 1000;
    const mips = (freqGHz * 1000) / cpi;
    return { cpi, cycleNs, timeMs, mips, totalPct: sumW };
  }

  function computeAmdahl(pPct, nCores) {
    const p = Math.min(0.9999, Math.max(0, Number(pPct) / 100));
    const s = 1 - p;
    const n = Math.max(1, Number(nCores) || 1);
    const amdahl = 1 / (s + p / n);
    const maxSpeedup = s > 0 ? 1 / s : Infinity;
    const gustafson = s + p * n;
    const eff = (amdahl / n) * 100;
    const points = [1, 2, 4, 8, 16, 32, 64, 128].map(c => ({
      n: c,
      amdahl: 1 / (s + p / c),
      gustafson: s + p * c
    }));
    return { p, s, n, amdahl, maxSpeedup, gustafson, eff, points };
  }

  function computePower(alpha, capNF, volt, freqGHz) {
    const a = Number(alpha) || 0.35;
    const c = (Number(capNF) || 40) * 1e-9;
    const v = Number(volt) || 1.1;
    const f = (Number(freqGHz) || 3.2) * 1e9;
    const watts = a * c * v * v * f;
    const baseWatts = a * c * (1.20 ** 2) * (3.5 * 1e9);
    const deltaPct = ((watts - baseWatts) / baseWatts) * 100;
    return { watts, baseWatts, deltaPct };
  }

  /* ==========================================================================
     8. RV32I INSTRUCTION DECODER & ENDIANNESS
     ========================================================================== */
  const ABI = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];

  function decodeRV32I(hexStr) {
    const clean = String(hexStr || '').trim().replace(/^0x/i, '');
    if (!/^[0-9a-fA-F]{1,8}$/.test(clean)) return { error: 'Enter a valid 32-bit hex instruction (e.g. 0x003100b3).' };
    const inst = parseInt(clean, 16) >>> 0;
    const bin = inst.toString(2).padStart(32, '0');
    const opcode = inst & 0x7F;
    const rd = (inst >>> 7) & 0x1F;
    const funct3 = (inst >>> 12) & 0x7;
    const rs1 = (inst >>> 15) & 0x1F;
    const rs2 = (inst >>> 20) & 0x1F;
    const funct7 = (inst >>> 25) & 0x7F;

    let format = '?', mnemonic = 'unknown', asm = 'unknown', imm = 0, fields = [], desc = '';
    const bSlice = (hi, lo) => bin.slice(31 - hi, 32 - lo);

    if (opcode === 0x33) {
      format = 'R';
      const key = `${funct7}:${funct3}`;
      const map = { '0:0': 'add', '32:0': 'sub', '0:1': 'sll', '0:2': 'slt', '0:3': 'sltu', '0:4': 'xor', '0:5': 'srl', '32:5': 'sra', '0:6': 'or', '0:7': 'and' };
      mnemonic = map[key] || `r-op(${funct3},${funct7})`;
      asm = `${mnemonic} x${rd}, x${rs1}, x${rs2}`;
      desc = 'Register-register ALU operation';
      fields = [
        { name: 'funct7', bits: bSlice(31, 25), range: '31:25', cls: 'rv-f-f7' },
        { name: 'rs2', bits: bSlice(24, 20), range: '24:20', cls: 'rv-f-rs2' },
        { name: 'rs1', bits: bSlice(19, 15), range: '19:15', cls: 'rv-f-rs1' },
        { name: 'funct3', bits: bSlice(14, 12), range: '14:12', cls: 'rv-f-f3' },
        { name: 'rd', bits: bSlice(11, 7), range: '11:7', cls: 'rv-f-rd' },
        { name: 'opcode', bits: bSlice(6, 0), range: '6:0', cls: 'rv-f-op' }
      ];
    } else if (opcode === 0x13 || opcode === 0x03 || opcode === 0x67) {
      format = 'I';
      imm = signExtend(inst >>> 20, 12);
      if (opcode === 0x13) {
        const map = { 0: 'addi', 2: 'slti', 3: 'sltiu', 4: 'xori', 6: 'ori', 7: 'andi', 1: 'slli', 5: (funct7 === 32 ? 'srai' : 'srli') };
        mnemonic = map[funct3] || 'i-alu';
        asm = `${mnemonic} x${rd}, x${rs1}, ${imm}`;
        desc = 'Immediate ALU operation';
      } else if (opcode === 0x03) {
        const map = { 0: 'lb', 1: 'lh', 2: 'lw', 4: 'lbu', 5: 'lhu' };
        mnemonic = map[funct3] || 'load';
        asm = `${mnemonic} x${rd}, ${imm}(x${rs1})`;
        desc = 'Load from memory [rs1 + imm] → rd';
      } else {
        mnemonic = 'jalr';
        asm = `jalr x${rd}, ${imm}(x${rs1})`;
        desc = 'Jump and link register';
      }
      fields = [
        { name: 'imm[11:0]', bits: bSlice(31, 20), range: '31:20', cls: 'rv-f-imm' },
        { name: 'rs1', bits: bSlice(19, 15), range: '19:15', cls: 'rv-f-rs1' },
        { name: 'funct3', bits: bSlice(14, 12), range: '14:12', cls: 'rv-f-f3' },
        { name: 'rd', bits: bSlice(11, 7), range: '11:7', cls: 'rv-f-rd' },
        { name: 'opcode', bits: bSlice(6, 0), range: '6:0', cls: 'rv-f-op' }
      ];
    } else if (opcode === 0x23) {
      format = 'S';
      imm = signExtend(((inst >>> 25) << 5) | ((inst >>> 7) & 0x1F), 12);
      const map = { 0: 'sb', 1: 'sh', 2: 'sw' };
      mnemonic = map[funct3] || 'store';
      asm = `${mnemonic} x${rs2}, ${imm}(x${rs1})`;
      desc = 'Store rs2 to memory [rs1 + imm]';
      fields = [
        { name: 'imm[11:5]', bits: bSlice(31, 25), range: '31:25', cls: 'rv-f-imm' },
        { name: 'rs2', bits: bSlice(24, 20), range: '24:20', cls: 'rv-f-rs2' },
        { name: 'rs1', bits: bSlice(19, 15), range: '19:15', cls: 'rv-f-rs1' },
        { name: 'funct3', bits: bSlice(14, 12), range: '14:12', cls: 'rv-f-f3' },
        { name: 'imm[4:0]', bits: bSlice(11, 7), range: '11:7', cls: 'rv-f-imm' },
        { name: 'opcode', bits: bSlice(6, 0), range: '6:0', cls: 'rv-f-op' }
      ];
    } else if (opcode === 0x63) {
      format = 'B';
      const b12 = (inst >>> 31) & 1;
      const b11 = (inst >>> 7) & 1;
      const b10_5 = (inst >>> 25) & 0x3F;
      const b4_1 = (inst >>> 8) & 0xF;
      imm = signExtend((b12 << 12) | (b11 << 11) | (b10_5 << 5) | (b4_1 << 1), 13);
      const map = { 0: 'beq', 1: 'bne', 4: 'blt', 5: 'bge', 6: 'bltu', 7: 'bgeu' };
      mnemonic = map[funct3] || 'branch';
      asm = `${mnemonic} x${rs1}, x${rs2}, ${imm}`;
      desc = 'PC-relative conditional branch (offset × 2)';
      fields = [
        { name: 'imm[12|10:5]', bits: bSlice(31, 25), range: '31:25', cls: 'rv-f-imm' },
        { name: 'rs2', bits: bSlice(24, 20), range: '24:20', cls: 'rv-f-rs2' },
        { name: 'rs1', bits: bSlice(19, 15), range: '19:15', cls: 'rv-f-rs1' },
        { name: 'funct3', bits: bSlice(14, 12), range: '14:12', cls: 'rv-f-f3' },
        { name: 'imm[4:1|11]', bits: bSlice(11, 7), range: '11:7', cls: 'rv-f-imm' },
        { name: 'opcode', bits: bSlice(6, 0), range: '6:0', cls: 'rv-f-op' }
      ];
    } else if (opcode === 0x37 || opcode === 0x17) {
      format = 'U';
      imm = (inst >>> 12) & 0xFFFFF;
      mnemonic = opcode === 0x37 ? 'lui' : 'auipc';
      asm = `${mnemonic} x${rd}, 0x${imm.toString(16)}`;
      desc = opcode === 0x37 ? 'Load upper 20-bit immediate into rd[31:12]' : 'Add upper immediate to PC';
      fields = [
        { name: 'imm[31:12]', bits: bSlice(31, 12), range: '31:12', cls: 'rv-f-imm' },
        { name: 'rd', bits: bSlice(11, 7), range: '11:7', cls: 'rv-f-rd' },
        { name: 'opcode', bits: bSlice(6, 0), range: '6:0', cls: 'rv-f-op' }
      ];
    } else if (opcode === 0x6F) {
      format = 'J';
      const j20 = (inst >>> 31) & 1;
      const j10_1 = (inst >>> 21) & 0x3FF;
      const j11 = (inst >>> 20) & 1;
      const j19_12 = (inst >>> 12) & 0xFF;
      imm = signExtend((j20 << 20) | (j19_12 << 12) | (j11 << 11) | (j10_1 << 1), 21);
      mnemonic = 'jal';
      asm = `jal x${rd}, ${imm}`;
      desc = 'Jump and link: rd ← PC+4; PC ← PC + imm';
      fields = [
        { name: 'imm[20|10:1|11|19:12]', bits: bSlice(31, 12), range: '31:12', cls: 'rv-f-imm' },
        { name: 'rd', bits: bSlice(11, 7), range: '11:7', cls: 'rv-f-rd' },
        { name: 'opcode', bits: bSlice(6, 0), range: '6:0', cls: 'rv-f-op' }
      ];
    } else {
      desc = 'Unrecognized or non-RV32I base opcode';
      fields = [{ name: 'raw[31:7]', bits: bSlice(31, 7), range: '31:7', cls: 'rv-f-imm' }, { name: 'opcode', bits: bSlice(6, 0), range: '6:0', cls: 'rv-f-op' }];
    }

    return {
      hex: '0x' + inst.toString(16).padStart(8, '0'),
      bin, format, mnemonic, asm, desc,
      opcode, opcodeHex: '0x' + opcode.toString(16).padStart(2, '0'),
      funct3, funct7, rs1, rs2, rd, imm,
      abiRs1: ABI[rs1], abiRs2: ABI[rs2], abiRd: ABI[rd],
      fields
    };
  }

  function endianLayout(hexStr, numBytes = 4) {
    const clean = String(hexStr || '').trim().replace(/^0x/i, '').replace(/[^0-9a-fA-F]/g, '');
    const padded = clean.padStart(numBytes * 2, '0').slice(-numBytes * 2).toUpperCase();
    const big = [];
    for (let i = 0; i < numBytes; i++) {
      const bHex = padded.slice(i * 2, i * 2 + 2);
      const val = parseInt(bHex, 16);
      const ascii = val >= 32 && val <= 126 ? `'${String.fromCharCode(val)}'` : '·';
      big.push({ addr: '0x' + (0x1000 + i).toString(16).toUpperCase(), hex: bHex, ascii, role: i === 0 ? 'MSB' : (i === numBytes - 1 ? 'LSB' : '') });
    }
    const little = [...big].reverse().map((x, idx) => ({
      ...x,
      addr: '0x' + (0x1000 + idx).toString(16).toUpperCase()
    }));
    return { big, little, full: '0x' + padded };
  }

  /* ==========================================================================
     9. MESI 2-CORE CACHE COHERENCE SIMULATOR
     ========================================================================== */
  function createMESISim() {
    let sameLine = true;
    let state = [{ line0: 'I', line1: 'I' }, { line0: 'I', line1: 'I' }]; // core -> line state
    let stats = { ops: 0, hits: 0, misses: 0, busMsgs: 0, invalidations: 0 };
    let log = [];
    let lastBus = 'Idle';

    function lineOf(v) { return (sameLine || v === 'X') ? 'line0' : 'line1'; }

    function access(core, op, variable) {
      const other = core === 0 ? 1 : 0;
      const ln = lineOf(variable);
      const beforeMe = state[core][ln];
      const beforeOther = state[other][ln];
      let bus = 'None', action = 'L1 Hit', isMiss = false;

      if (op === 'R') {
        if (beforeMe === 'I') {
          isMiss = true;
          stats.misses++;
          stats.busMsgs++;
          if (beforeOther === 'M') {
            bus = 'BusRd + Flush (WB)';
            state[core][ln] = 'S';
            state[other][ln] = 'S';
            action = 'Miss; Core' + other + ' flushes M→RAM, both → S';
          } else if (beforeOther === 'E' || beforeOther === 'S') {
            bus = 'BusRd';
            state[core][ln] = 'S';
            state[other][ln] = 'S';
            action = 'Miss; shared with Core' + other + ', both → S';
          } else {
            bus = 'BusRd (from RAM)';
            state[core][ln] = 'E';
            action = 'Miss; fetched sole copy → E';
          }
        } else {
          stats.hits++;
          action = `Read Hit (${beforeMe})`;
        }
      } else { // Write
        if (beforeMe === 'M') {
          stats.hits++;
          action = 'Write Hit (silent M→M)';
        } else if (beforeMe === 'E') {
          stats.hits++;
          state[core][ln] = 'M';
          action = 'Silent upgrade E→M (no bus traffic!)';
        } else if (beforeMe === 'S') {
          stats.hits++;
          stats.busMsgs++;
          bus = 'BusUpgr (Invalidate)';
          state[core][ln] = 'M';
          if (beforeOther === 'S') { state[other][ln] = 'I'; stats.invalidations++; }
          action = 'S→M; invalidated Core' + other + ' copy';
        } else { // I
          isMiss = true;
          stats.misses++;
          stats.busMsgs++;
          state[core][ln] = 'M';
          if (beforeOther === 'M') {
            bus = 'BusRdX (Flush + Inv)';
            state[other][ln] = 'I';
            stats.invalidations++;
            action = 'Miss; Core' + other + ' flushed M→I, Core' + core + ' → M';
          } else if (beforeOther === 'E' || beforeOther === 'S') {
            bus = 'BusRdX (Invalidate)';
            state[other][ln] = 'I';
            stats.invalidations++;
            action = 'Miss; invalidated Core' + other + ' → I, Core' + core + ' → M';
          } else {
            bus = 'BusRdX (from RAM)';
            action = 'Miss; loaded exclusively for write → M';
          }
        }
      }

      stats.ops++;
      lastBus = bus;
      log.unshift({
        step: stats.ops, core, op, variable, line: ln === 'line0' ? (sameLine ? 'Line A (X,Y)' : 'Line A (X)') : 'Line B (Y)',
        beforeMe, afterMe: state[core][ln], beforeOther, afterOther: state[other][ln],
        bus, action, isMiss
      });
      if (log.length > 30) log.pop();
      return getState();
    }

    function setSameLine(v) { sameLine = !!v; }
    function reset() {
      state = [{ line0: 'I', line1: 'I' }, { line0: 'I', line1: 'I' }];
      stats = { ops: 0, hits: 0, misses: 0, busMsgs: 0, invalidations: 0 };
      log = [];
      lastBus = 'Idle';
      return getState();
    }
    function getState() {
      return {
        sameLine,
        state: [{ ...state[0] }, { ...state[1] }],
        stats: { ...stats },
        log: [...log],
        lastBus
      };
    }
    return { access, setSameLine, reset, getState };
  }

  root.COAEngines = {
    PIPE_PRESETS,
    parseRiscProgram,
    simulatePipeline,
    createBranchPredictor,
    simulateCache,
    computeAMAT,
    evalGates,
    rippleAdder4,
    simplifyKMap,
    inspectIEEE754,
    convertBases,
    binaryArith8,
    createVMemSim,
    computeEAT,
    comparePageTableSizes,
    computePerformance,
    computeAmdahl,
    computePower,
    decodeRV32I,
    endianLayout,
    createMESISim
  };
})(typeof window !== 'undefined' ? window : globalThis);
