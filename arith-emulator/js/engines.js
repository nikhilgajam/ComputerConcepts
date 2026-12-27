/* ============================================================================
   Computer Arithmetic, ECC & OoO Studio — Bit-Exact Core Engines
   Zero dependencies, 100% offline, deterministic & Node-testable.
   Exports: window.ArithEngines
   ============================================================================ */
(function (global) {
  'use strict';

  /* ---------- Binary / Two's Complement Helpers ---------- */
  function toBinUnsigned(val, bits) {
    var mask = (1n << BigInt(bits)) - 1n;
    var u = BigInt(val) & mask;
    return u.toString(2).padStart(bits, '0');
  }

  function toBinSigned(val, bits) {
    var mask = (1n << BigInt(bits)) - 1n;
    var u = BigInt(val) & mask;
    return u.toString(2).padStart(bits, '0');
  }

  function fromTwos(uBig, bits) {
    var signBit = 1n << BigInt(bits - 1);
    var mask = (1n << BigInt(bits)) - 1n;
    var v = uBig & mask;
    return (v & signBit) ? Number(v - (1n << BigInt(bits))) : Number(v);
  }

  function clampSigned(val, bits) {
    var min = -(1 << (bits - 1));
    var max = (1 << (bits - 1)) - 1;
    var n = Math.trunc(Number(val) || 0);
    return Math.max(min, Math.min(max, n));
  }

  function clampUnsigned(val, bits) {
    var max = (1 << bits) - 1;
    var n = Math.trunc(Number(val) || 0);
    return Math.max(0, Math.min(max, n));
  }

  /* ========================================================================
     1. BOOTH'S SIGNED MULTIPLICATION (4 / 6 / 8-bit, exact incl. -2^(n-1))
     Uses (bits+1)-bit accumulator A and multiplicand M so -(-2^(n-1))
     never overflows the sign bit before arithmetic right shift.
     ======================================================================== */
  function boothTrace(mInput, qInput, bits) {
    var n = [4, 6, 8].indexOf(bits) >= 0 ? bits : 4;
    var mVal = clampSigned(mInput, n);
    var qVal = clampSigned(qInput, n);
    var mBig = BigInt(mVal);
    var aWidth = n + 1;
    var aMask = (1n << BigInt(aWidth)) - 1n;
    var qMask = (1n << BigInt(n)) - 1n;
    var signABit = 1n << BigInt(aWidth - 1);

    var A = 0n;
    var Q = BigInt(qVal) & qMask;
    var qMinus1 = 0;

    var steps = [];
    var addCount = 0;
    var subCount = 0;
    var nopCount = 0;

    steps.push({
      cycle: 0,
      phase: 'INIT',
      pair: '-',
      action: 'Load A=0, Q=' + qVal + ', Q-1=0, M=' + mVal,
      aBefore: toBinSigned(A, aWidth),
      qBefore: toBinUnsigned(Q, n),
      qm1Before: qMinus1,
      aAfterOp: toBinSigned(A, aWidth),
      aAfter: toBinSigned(A, aWidth),
      qAfter: toBinUnsigned(Q, n),
      qm1After: qMinus1,
      aDec: 0,
      opType: 'init'
    });

    for (var i = 1; i <= n; i++) {
      var q0 = Number(Q & 1n);
      var pair = '' + q0 + qMinus1;
      var aBeforeBin = toBinSigned(A, aWidth);
      var qBeforeBin = toBinUnsigned(Q, n);
      var qm1Before = qMinus1;

      var opType = 'nop';
      var action = 'NOP (no add/sub)';
      if (pair === '01') {
        A = (A + mBig) & aMask;
        action = 'A = A + M (' + (mVal >= 0 ? '+' : '') + mVal + ')';
        opType = 'add';
        addCount++;
      } else if (pair === '10') {
        A = (A - mBig) & aMask;
        action = 'A = A - M (' + (mVal >= 0 ? '-' : '+') + Math.abs(mVal) + ')';
        opType = 'sub';
        subCount++;
      } else {
        nopCount++;
      }

      var aAfterOpBin = toBinSigned(A, aWidth);

      // Arithmetic Right Shift across combined [A (aWidth bits) | Q (n bits) | qMinus1 (1 bit)]
      var newQm1 = Number(Q & 1n);
      var aLsb = A & 1n;
      var aSign = A & signABit;
      Q = (Q >> 1n) | (aLsb << BigInt(n - 1));
      A = (A >> 1n) | aSign;
      qMinus1 = newQm1;

      steps.push({
        cycle: i,
        phase: 'STEP ' + i,
        pair: pair,
        action: action + ' → ARS',
        aBefore: aBeforeBin,
        qBefore: qBeforeBin,
        qm1Before: qm1Before,
        aAfterOp: aAfterOpBin,
        aAfter: toBinSigned(A, aWidth),
        qAfter: toBinUnsigned(Q, n),
        qm1After: qMinus1,
        aDec: fromTwos(A, aWidth),
        opType: opType
      });
    }

    // Final product is lower n bits of A concatenated with Q (total 2*n bits)
    var prodBits = ((A & qMask) << BigInt(n)) | (Q & qMask);
    var actualProduct = fromTwos(prodBits, 2 * n);
    var expectedProduct = mVal * qVal;

    return {
      bits: n,
      aWidth: aWidth,
      m: mVal,
      q: qVal,
      mBin: toBinSigned(mBig, n),
      mExtBin: toBinSigned(mBig, aWidth),
      negMBin: toBinSigned(-mBig, aWidth),
      qBin: toBinUnsigned(BigInt(qVal) & qMask, n),
      steps: steps,
      addCount: addCount,
      subCount: subCount,
      nopCount: nopCount,
      productBin: toBinUnsigned(prodBits, 2 * n),
      actualProduct: actualProduct,
      expectedProduct: expectedProduct,
      verified: actualProduct === expectedProduct
    };
  }

  /* ========================================================================
     2. RESTORING & NON-RESTORING UNSIGNED BINARY DIVISION
     ======================================================================== */
  function divisionTrace(dividendInput, divisorInput, bits, mode) {
    var n = [4, 6, 8].indexOf(bits) >= 0 ? bits : 4;
    var algo = mode === 'non-restoring' ? 'non-restoring' : 'restoring';
    var dividend = clampUnsigned(dividendInput, n);
    var divisor = Math.max(1, clampUnsigned(divisorInput, n));

    var aWidth = n + 2; // Extra sign + carry headroom for divisor = 2^n - 1
    var qMask = (1 << n) - 1;
    var A = 0;
    var Q = dividend;
    var M = divisor;
    var steps = [];
    var restoreCount = 0;
    var addCount = 0;
    var subCount = 0;

    steps.push({
      cycle: 0,
      phase: 'INIT',
      aBefore: toBinSigned(A, aWidth),
      qBefore: toBinUnsigned(Q, n),
      aShifted: toBinSigned(A, aWidth),
      op: 'Initialize A=0, Q=' + dividend + ', M=' + divisor,
      aAfterOp: toBinSigned(A, aWidth),
      qBit: '-',
      restored: false,
      aAfter: toBinSigned(A, aWidth),
      qAfter: toBinUnsigned(Q, n),
      aDec: A,
      opType: 'init'
    });

    for (var i = 1; i <= n; i++) {
      var aBefore = A;
      var qBefore = Q;
      var msbQ = (Q >>> (n - 1)) & 1;
      var aShifted = (A << 1) | msbQ;
      var qShifted = (Q << 1) & qMask;
      var opStr = '';
      var opType = 'sub';
      var restored = false;
      var qBit = 0;

      if (algo === 'restoring') {
        var trial = aShifted - M;
        subCount++;
        opStr = 'Shift → A = A - M (' + aShifted + ' - ' + M + ' = ' + trial + ')';
        var aAfterOp = trial;
        if (trial < 0) {
          qBit = 0;
          A = aShifted;
          restored = true;
          restoreCount++;
          opStr += ' < 0 → Q0=0, Restore A=' + A;
          opType = 'restore';
        } else {
          qBit = 1;
          A = trial;
          opStr += ' ≥ 0 → Q0=1, Keep A=' + A;
          opType = 'keep';
        }
        Q = qShifted | qBit;
        steps.push({
          cycle: i,
          phase: 'STEP ' + i,
          aBefore: toBinSigned(aBefore, aWidth),
          qBefore: toBinUnsigned(qBefore, n),
          aShifted: toBinSigned(aShifted, aWidth),
          op: opStr,
          aAfterOp: toBinSigned(aAfterOp, aWidth),
          qBit: qBit,
          restored: restored,
          aAfter: toBinSigned(A, aWidth),
          qAfter: toBinUnsigned(Q, n),
          aDec: A,
          opType: opType
        });
      } else {
        // Non-restoring
        var aAfterOpNR;
        if (aBefore >= 0) {
          aAfterOpNR = aShifted - M;
          subCount++;
          opStr = 'A≥0: Shift → A = A - M (' + aShifted + ' - ' + M + ' = ' + aAfterOpNR + ')';
          opType = 'sub';
        } else {
          aAfterOpNR = aShifted + M;
          addCount++;
          opStr = 'A<0: Shift → A = A + M (' + aShifted + ' + ' + M + ' = ' + aAfterOpNR + ')';
          opType = 'add';
        }
        A = aAfterOpNR;
        if (A >= 0) {
          qBit = 1;
          opStr += ' → Q0=1';
        } else {
          qBit = 0;
          opStr += ' → Q0=0';
        }
        Q = qShifted | qBit;
        steps.push({
          cycle: i,
          phase: 'STEP ' + i,
          aBefore: toBinSigned(aBefore, aWidth),
          qBefore: toBinUnsigned(qBefore, n),
          aShifted: toBinSigned(aShifted, aWidth),
          op: opStr,
          aAfterOp: toBinSigned(aAfterOpNR, aWidth),
          qBit: qBit,
          restored: false,
          aAfter: toBinSigned(A, aWidth),
          qAfter: toBinUnsigned(Q, n),
          aDec: A,
          opType: opType
        });
      }
    }

    var finalCorrection = false;
    if (algo === 'non-restoring' && A < 0) {
      var aPreFix = A;
      A = A + M;
      addCount++;
      finalCorrection = true;
      restoreCount = 1;
      steps.push({
        cycle: n + 1,
        phase: 'FIX',
        aBefore: toBinSigned(aPreFix, aWidth),
        qBefore: toBinUnsigned(Q, n),
        aShifted: toBinSigned(aPreFix, aWidth),
        op: 'Final A<0 → A = A + M (' + aPreFix + ' + ' + M + ' = ' + A + ')',
        aAfterOp: toBinSigned(A, aWidth),
        qBit: '-',
        restored: true,
        aAfter: toBinSigned(A, aWidth),
        qAfter: toBinUnsigned(Q, n),
        aDec: A,
        opType: 'restore'
      });
    }

    var expectedQ = Math.floor(dividend / divisor);
    var expectedR = dividend % divisor;
    var verified = (Q === expectedQ) && (A === expectedR) && (dividend === divisor * Q + A) && (A >= 0 && A < divisor);

    return {
      bits: n,
      aWidth: aWidth,
      mode: algo,
      dividend: dividend,
      divisor: divisor,
      dividendBin: toBinUnsigned(dividend, n),
      divisorBin: toBinUnsigned(divisor, n),
      quotient: Q,
      remainder: A,
      quotientBin: toBinUnsigned(Q, n),
      remainderBin: toBinUnsigned(A, n),
      expectedQ: expectedQ,
      expectedR: expectedR,
      subCount: subCount,
      addCount: addCount,
      restoreCount: restoreCount,
      finalCorrection: finalCorrection,
      steps: steps,
      verified: verified
    };
  }

  /* ========================================================================
     3. CARRY-SAVE ADDER (CSA), CLA (G/P) & WALLACE TREE
     ======================================================================== */
  function adderAnalysis(bits) {
    var n = Math.max(4, Math.min(64, Math.trunc(bits) || 16));
    // Standard academic gate-delay model (unit gate delays Δ):
    // RCA: 1 (initial XOR/AND) + 2*n carry chain
    var rcaDelay = 2 * n + 1;
    // Hierarchical 4-bit CLA: levels L = ceil(log4(n))
    var claLevels = Math.max(1, Math.ceil(Math.log(n) / Math.log(4)));
    var claDelay = 4 * claLevels;
    // Kogge-Stone parallel-prefix reference: 2*ceil(log2(n)) + 2
    var ksDelay = 2 * Math.ceil(Math.log2(n)) + 2;

    // Adding n partial products via 3:2 CSA (Wallace reduction)
    var rows = n;
    var stages = [];
    while (rows > 2) {
      var groups = Math.floor(rows / 3);
      var rem = rows % 3;
      var nextRows = groups * 2 + rem;
      stages.push({ rowsIn: rows, csaCount: groups, passthrough: rem, rowsOut: nextRows });
      rows = nextRows;
    }
    var csaDelay = stages.length * 2; // Each 3:2 CSA layer = 2 gate delays, independent of bit-width!
    var wallaceTotalDelay = csaDelay + claDelay;
    var rippleArrayMultDelay = (n - 1) * (2 * n) + 1; // Sequential ripple array multiplier

    return {
      bits: n,
      rcaDelay: rcaDelay,
      claLevels: claLevels,
      claDelay: claDelay,
      ksDelay: ksDelay,
      csaStages: stages.length,
      csaStageList: stages,
      csaDelay: csaDelay,
      wallaceTotalDelay: wallaceTotalDelay,
      rippleArrayMultDelay: rippleArrayMultDelay,
      speedupClaOverRca: +(rcaDelay / claDelay).toFixed(2),
      speedupWallaceOverArray: +(rippleArrayMultDelay / wallaceTotalDelay).toFixed(2)
    };
  }

  function computeGP(aInput, bInput, bits) {
    var n = Math.max(4, Math.min(16, Math.trunc(bits) || 8));
    var mask = (1 << n) - 1;
    var a = aInput & mask;
    var b = bInput & mask;
    var rows = [];
    var c = 0;
    for (var i = 0; i < n; i++) {
      var ai = (a >>> i) & 1;
      var bi = (b >>> i) & 1;
      var g = ai & bi;
      var p = ai ^ bi;
      var s = p ^ c;
      var cNext = g | (p & c);
      rows.push({ bit: i, a: ai, b: bi, g: g, p: p, cIn: c, sum: s, cOut: cNext });
      c = cNext;
    }
    return { bits: n, a: a, b: b, sum: a + b, carryOut: c, rows: rows };
  }

  function wallaceReduceOperands(operands, width) {
    var w = width || 8;
    var bigOps = operands.map(function (v) { return BigInt(v); });
    var exactSum = bigOps.reduce(function (acc, x) { return acc + x; }, 0n);

    var layers = [];
    var curRows = bigOps.slice();
    var maxBitLen = Math.max(w, exactSum === 0n ? 1 : exactSum.toString(2).length);

    function colCounts(arr) {
      var counts = [];
      for (var b = 0; b < maxBitLen; b++) {
        var cnt = 0;
        var mask = 1n << BigInt(b);
        for (var r = 0; r < arr.length; r++) {
          if ((arr[r] & mask) !== 0n) cnt++;
        }
        counts.push(cnt);
      }
      return counts;
    }

    layers.push({
      layer: 0,
      label: 'Partial Products',
      rowCount: curRows.length,
      csaGroups: 0,
      passthrough: curRows.length,
      colCounts: colCounts(curRows),
      rowsHex: curRows.map(function (x) { return '0x' + x.toString(16).toUpperCase(); })
    });

    var layerIdx = 1;
    while (curRows.length > 2) {
      var nextRows = [];
      var groups = Math.floor(curRows.length / 3);
      var rem = curRows.length % 3;
      for (var g = 0; g < groups; g++) {
        var x = curRows[g * 3];
        var y = curRows[g * 3 + 1];
        var z = curRows[g * 3 + 2];
        var sumVec = x ^ y ^ z;
        var carryVec = ((x & y) | (y & z) | (x & z)) << 1n;
        nextRows.push(sumVec, carryVec);
      }
      for (var p = 0; p < rem; p++) {
        nextRows.push(curRows[groups * 3 + p]);
      }
      curRows = nextRows;
      layers.push({
        layer: layerIdx,
        label: '3:2 CSA Stage ' + layerIdx,
        rowCount: curRows.length,
        csaGroups: groups,
        passthrough: rem,
        colCounts: colCounts(curRows),
        rowsHex: curRows.map(function (x) { return '0x' + x.toString(16).toUpperCase(); })
      });
      layerIdx++;
    }

    var finalSum = curRows.reduce(function (acc, x) { return acc + x; }, 0n);
    return {
      inputCount: bigOps.length,
      maxBitLen: maxBitLen,
      exactSum: exactSum.toString(),
      finalRowA: (curRows[0] || 0n).toString(),
      finalRowB: (curRows[1] || 0n).toString(),
      finalRowABin: (curRows[0] || 0n).toString(2).padStart(maxBitLen, '0'),
      finalRowBBin: (curRows[1] || 0n).toString(2).padStart(maxBitLen, '0'),
      layers: layers,
      verified: finalSum === exactSum
    };
  }

  /* ========================================================================
     4. CRC-4 / CRC-8 / CRC-16-CCITT / CRC-32 IEEE POLYNOMIAL LONG DIVISION
     Uses pure bit-string XOR division for crystal-clear educational traces.
     ======================================================================== */
  var CRC_PRESETS = {
    crc4: {
      id: 'crc4',
      name: 'CRC-4 (ITU)',
      degree: 4,
      polyHex: '0x3',
      polyBits: '10011',
      equation: 'x⁴ + x + 1',
      defaultData: '1101011011',
      note: 'Compact 4-bit generator ideal for reading every single XOR step on screen.'
    },
    crc8: {
      id: 'crc8',
      name: 'CRC-8 (SMBus / ATM)',
      degree: 8,
      polyHex: '0x07',
      polyBits: '100000111',
      equation: 'x⁸ + x² + x + 1',
      defaultData: '101100110101',
      note: 'Used in ATM HEC headers, SMBus, I²C sensors, and short telemetry frames.'
    },
    crc16: {
      id: 'crc16',
      name: 'CRC-16-CCITT',
      degree: 16,
      polyHex: '0x1021',
      polyBits: '10001000000100001',
      equation: 'x¹⁶ + x¹² + x⁵ + 1',
      defaultData: '11010011101100',
      note: 'Standard in X.25, Bluetooth, SD cards, and industrial serial links.'
    },
    crc32: {
      id: 'crc32',
      name: 'CRC-32 (IEEE 802.3)',
      degree: 32,
      polyHex: '0x04C11DB7',
      polyBits: '100000100110000010001110110110111',
      equation: 'x³² + x²⁶ + x²³ + x²² + x¹⁶ + x¹² + x¹¹ + x¹⁰ + x⁸ + x⁷ + x⁵ + x⁴ + x² + x + 1',
      defaultData: '101101010011',
      note: 'Direct polynomial division (non-reflected, init=0) as in Ethernet/ZIP/PNG math. Wire standards add bit-reflection & init/final XOR 0xFFFFFFFF.'
    }
  };

  function sanitizeBits(str, fallback) {
    var cleaned = String(str || '').replace(/[^01]/g, '');
    return cleaned.length > 0 ? cleaned : (fallback || '10110011');
  }

  function crcLongDivision(dividendBits, polyBits) {
    var g = sanitizeBits(polyBits, '10011');
    var pLen = g.length;
    var deg = pLen - 1;
    var work = sanitizeBits(dividendBits, '0').split('');
    var steps = [];

    for (var i = 0; i <= work.length - pLen; i++) {
      var leading = work[i];
      if (leading === '1') {
        var beforeWin = work.slice(i, i + pLen).join('');
        var afterArr = [];
        for (var j = 0; j < pLen; j++) {
          var xb = (work[i + j] === g[j]) ? '0' : '1';
          work[i + j] = xb;
          afterArr.push(xb);
        }
        steps.push({
          pos: i,
          triggered: true,
          window: beforeWin,
          poly: g,
          xorOut: afterArr.join('')
        });
      } else {
        steps.push({
          pos: i,
          triggered: false,
          window: work.slice(i, i + pLen).join(''),
          poly: '0'.repeat(pLen),
          xorOut: work.slice(i, i + pLen).join('')
        });
      }
    }

    var remBits = work.slice(work.length - deg).join('');
    var remVal = BigInt('0b' + (remBits || '0'));
    var hexWidth = Math.ceil(deg / 4);
    var remHex = '0x' + remVal.toString(16).toUpperCase().padStart(hexWidth, '0');
    return {
      polyBits: g,
      degree: deg,
      remainderBits: remBits,
      remainderHex: remHex,
      isZero: remVal === 0n,
      steps: steps
    };
  }

  function crcCompute(dataBits, presetId) {
    var preset = CRC_PRESETS[presetId] || CRC_PRESETS.crc8;
    var cleanData = sanitizeBits(dataBits, preset.defaultData);
    var padded = cleanData + '0'.repeat(preset.degree);
    var div = crcLongDivision(padded, preset.polyBits);
    var frame = cleanData + div.remainderBits;
    return {
      preset: preset,
      dataBits: cleanData,
      paddedBits: padded,
      remainderBits: div.remainderBits,
      remainderHex: div.remainderHex,
      frameBits: frame,
      steps: div.steps
    };
  }

  function crcVerify(rxBits, presetId) {
    var preset = CRC_PRESETS[presetId] || CRC_PRESETS.crc8;
    var cleanRx = sanitizeBits(rxBits, '0'.repeat(preset.degree + 1));
    var div = crcLongDivision(cleanRx, preset.polyBits);
    return {
      preset: preset,
      rxBits: cleanRx,
      remainderBits: div.remainderBits,
      remainderHex: div.remainderHex,
      valid: div.isZero,
      steps: div.steps
    };
  }

  function flipBitPositions(bitStr, positions) {
    var arr = String(bitStr).split('');
    var flipped = [];
    for (var i = 0; i < positions.length; i++) {
      var idx = positions[i];
      if (idx >= 0 && idx < arr.length) {
        arr[idx] = arr[idx] === '1' ? '0' : '1';
        flipped.push(idx);
      }
    }
    return { bits: arr.join(''), flipped: flipped };
  }

  /* ========================================================================
     5. HAMMING (7,4) & SECDED (8,4) ERROR CORRECTION
     Positions: 0=p0 (overall), 1=p1, 2=p2, 3=d1, 4=p4, 5=d2, 6=d3, 7=d4
     ======================================================================== */
  var HAMMING_LABELS = ['p0', 'p1', 'p2', 'd1', 'p4', 'd2', 'd3', 'd4'];
  var HAMMING_ROLES = ['overall', 'parity', 'parity', 'data', 'parity', 'data', 'data', 'data'];

  function hammingEncode(dataStr) {
    var dClean = sanitizeBits(dataStr, '1011').slice(0, 4).padEnd(4, '0');
    var d1 = +dClean[0], d2 = +dClean[1], d3 = +dClean[2], d4 = +dClean[3];
    var p1 = d1 ^ d2 ^ d4;
    var p2 = d1 ^ d3 ^ d4;
    var p4 = d2 ^ d3 ^ d4;
    var p0 = p1 ^ p2 ^ d1 ^ p4 ^ d2 ^ d3 ^ d4; // Even parity across all 8 bits
    var bits8 = [p0, p1, p2, d1, p4, d2, d3, d4];
    var bits7 = [p1, p2, d1, p4, d2, d3, d4];
    return {
      dataBits: dClean,
      p0: p0, p1: p1, p2: p2, p4: p4,
      bits7: bits7,
      bits8: bits8,
      code7: bits7.join(''),
      code8: bits8.join(''),
      labels: HAMMING_LABELS,
      roles: HAMMING_ROLES
    };
  }

  function hammingDecode(rxBits8, secded) {
    var b = rxBits8.slice(0, 8).map(function (x) { return Number(x) ? 1 : 0; });
    while (b.length < 8) b.unshift(0);
    var p0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3], b4 = b[4], b5 = b[5], b6 = b[6], b7 = b[7];

    var s1 = b1 ^ b3 ^ b5 ^ b7;
    var s2 = b2 ^ b3 ^ b6 ^ b7;
    var s4 = b4 ^ b5 ^ b6 ^ b7;
    var syndrome = (s4 << 2) | (s2 << 1) | s1;
    var overallParity = p0 ^ b1 ^ b2 ^ b3 ^ b4 ^ b5 ^ b6 ^ b7;

    var status = 'NO_ERROR';
    var message = 'Syndrome = 000, Overall Parity = 0. Codeword is intact.';
    var correctedPos = null;
    var corrected = b.slice();

    if (secded) {
      if (syndrome === 0 && overallParity === 0) {
        status = 'NO_ERROR';
        message = 'Syndrome = 000 & Overall Parity = 0 → No error detected.';
      } else if (syndrome !== 0 && overallParity === 1) {
        status = 'SINGLE_CORRECTED';
        correctedPos = syndrome;
        corrected[syndrome] ^= 1;
        message = 'Syndrome = ' + syndrome.toString(2).padStart(3, '0') + ' (pos ' + syndrome + ' / ' + HAMMING_LABELS[syndrome] + '), Overall Parity = 1 → Single-bit error pinpointed & auto-corrected!';
      } else if (syndrome === 0 && overallParity === 1) {
        status = 'OVERALL_PARITY_ERROR';
        correctedPos = 0;
        corrected[0] ^= 1;
        message = 'Syndrome = 000 & Overall Parity = 1 → Error in overall parity bit p0 (pos 0). Data bits intact!';
      } else {
        status = 'DOUBLE_DETECTED';
        message = 'Syndrome = ' + syndrome.toString(2).padStart(3, '0') + ' ≠ 0, Overall Parity = 0 → UNCORRECTABLE double-bit error detected (DED)!';
      }
    } else {
      if (syndrome === 0) {
        status = 'NO_ERROR';
        message = 'Hamming (7,4): Syndrome = 000 → No single-bit error detected.';
      } else {
        status = 'SINGLE_CORRECTED';
        correctedPos = syndrome;
        corrected[syndrome] ^= 1;
        message = 'Hamming (7,4): Syndrome = ' + syndrome.toString(2).padStart(3, '0') + ' (pos ' + syndrome + ' / ' + HAMMING_LABELS[syndrome] + ') → Flipped bit auto-corrected (note: 2-bit errors alias in plain Hamming!).';
      }
    }

    var recoveredData = '' + corrected[3] + corrected[5] + corrected[6] + corrected[7];
    return {
      secded: !!secded,
      rxBits: b,
      s1: s1, s2: s2, s4: s4,
      syndrome: syndrome,
      syndromeBin: syndrome.toString(2).padStart(3, '0'),
      overallParity: overallParity,
      status: status,
      correctedPos: correctedPos,
      correctedBits: corrected,
      recoveredData: recoveredData,
      message: message
    };
  }

  /* ========================================================================
     6. TOMASULO OUT-OF-ORDER EXECUTION SIMULATOR (RS + RAT + CDB + ROB)
     ======================================================================== */
  var TOMASULO_PRESETS = {
    classic: {
      id: 'classic',
      name: 'Classic WAR / WAW / RAW (DIV → ADD → SUB → MUL)',
      desc: 'Textbook hazard sequence: F0 is RAW, F8 is WAR (resolved by renaming), F6 is WAW (resolved by ROB!). Watch SUB finish before DIV and commit in-order.',
      initRegs: { F0: 0, F2: 60, F4: 6, F6: 0, F8: 4, F10: 25, F12: 5, F14: 3 },
      program: [
        { op: 'DIV', dst: 'F0', src1: 'F2', src2: 'F4', lat: 6 },
        { op: 'ADD', dst: 'F6', src1: 'F0', src2: 'F8', lat: 2 },
        { op: 'SUB', dst: 'F8', src1: 'F10', src2: 'F12', lat: 2 },
        { op: 'MUL', dst: 'F6', src1: 'F8', src2: 'F14', lat: 3 }
      ]
    },
    ilp: {
      id: 'ilp',
      name: 'Parallel ILP Burst (OoO Speedup)',
      desc: 'Independent MUL/ADD/SUB instructions overlap execution across separate Reservation Stations, completing out of order before committing strictly in program order.',
      initRegs: { F0: 0, F2: 7, F4: 8, F6: 0, F8: 15, F10: 9, F12: 4, F14: 2 },
      program: [
        { op: 'MUL', dst: 'F0', src1: 'F2', src2: 'F4', lat: 5 },
        { op: 'ADD', dst: 'F6', src1: 'F8', src2: 'F10', lat: 2 },
        { op: 'SUB', dst: 'F12', src1: 'F8', src2: 'F14', lat: 2 },
        { op: 'ADD', dst: 'F10', src1: 'F6', src2: 'F12', lat: 2 },
        { op: 'MUL', dst: 'F14', src1: 'F0', src2: 'F10', lat: 3 }
      ]
    },
    rawchain: {
      id: 'rawchain',
      name: 'True RAW Dependency Chain',
      desc: 'Every instruction reads the register written by the previous one. Register renaming cannot break true dataflow (RAW) dependencies!',
      initRegs: { F0: 2, F2: 5, F4: 3, F6: 4, F8: 10, F10: 1, F12: 0, F14: 0 },
      program: [
        { op: 'ADD', dst: 'F2', src1: 'F0', src2: 'F4', lat: 2 },
        { op: 'MUL', dst: 'F6', src1: 'F2', src2: 'F8', lat: 3 },
        { op: 'SUB', dst: 'F12', src1: 'F6', src2: 'F4', lat: 2 },
        { op: 'ADD', dst: 'F14', src1: 'F12', src2: 'F10', lat: 2 }
      ]
    }
  };

  function evalOp(op, a, b) {
    if (op === 'ADD') return a + b;
    if (op === 'SUB') return a - b;
    if (op === 'MUL') return a * b;
    if (op === 'DIV') return b === 0 ? 0 : Math.trunc(a / b);
    return 0;
  }

  function rsPoolForOp(op) {
    return (op === 'MUL' || op === 'DIV') ? ['MUL1', 'MUL2'] : ['ADD1', 'ADD2', 'ADD3'];
  }

  function computeReferenceRegs(preset) {
    var regs = Object.assign({}, preset.initRegs);
    preset.program.forEach(function (inst) {
      regs[inst.dst] = evalOp(inst.op, regs[inst.src1], regs[inst.src2]);
    });
    return regs;
  }

  function tomasuloSimulate(presetId) {
    var preset = TOMASULO_PRESETS[presetId] || TOMASULO_PRESETS.classic;
    var prog = preset.program.map(function (ins, idx) {
      return {
        id: idx,
        op: ins.op,
        dst: ins.dst,
        src1: ins.src1,
        src2: ins.src2,
        lat: ins.lat,
        text: ins.op + ' ' + ins.dst + ', ' + ins.src1 + ', ' + ins.src2,
        issue: null,
        execStart: null,
        execEnd: null,
        cdb: null,
        commit: null,
        robId: null,
        rsName: null,
        state: 'WAIT'
      };
    });

    var arf = Object.assign({}, preset.initRegs);
    var rat = {};
    Object.keys(arf).forEach(function (r) { rat[r] = null; });

    var rs = [
      { name: 'ADD1', busy: false, op: null, Vj: null, Vk: null, Qj: null, Qk: null, destRob: null, rem: 0, instId: null, result: null, readyToBroadcast: false, execStartedThisCycle: false },
      { name: 'ADD2', busy: false, op: null, Vj: null, Vk: null, Qj: null, Qk: null, destRob: null, rem: 0, instId: null, result: null, readyToBroadcast: false, execStartedThisCycle: false },
      { name: 'ADD3', busy: false, op: null, Vj: null, Vk: null, Qj: null, Qk: null, destRob: null, rem: 0, instId: null, result: null, readyToBroadcast: false, execStartedThisCycle: false },
      { name: 'MUL1', busy: false, op: null, Vj: null, Vk: null, Qj: null, Qk: null, destRob: null, rem: 0, instId: null, result: null, readyToBroadcast: false, execStartedThisCycle: false },
      { name: 'MUL2', busy: false, op: null, Vj: null, Vk: null, Qj: null, Qk: null, destRob: null, rem: 0, instId: null, result: null, readyToBroadcast: false, execStartedThisCycle: false }
    ];

    var robSize = 6;
    var rob = [];
    for (var ri = 0; ri < robSize; ri++) {
      rob.push({ id: 'ROB' + (ri + 1), busy: false, instId: null, text: '', dest: null, value: null, ready: false, committed: false });
    }
    var robHead = 0;
    var robTail = 0;
    var robCount = 0;
    var nextIssue = 0;
    var committedCount = 0;

    // Count static WAR / WAW hazards in program order
    var wawCount = 0;
    var warCount = 0;
    var rawCount = 0;
    for (var i = 0; i < prog.length; i++) {
      for (var j = i + 1; j < prog.length; j++) {
        if (prog[j].src1 === prog[i].dst || prog[j].src2 === prog[i].dst) rawCount++;
        if (prog[j].dst === prog[i].dst) wawCount++;
        if (prog[i].src1 === prog[j].dst || prog[i].src2 === prog[j].dst) warCount++;
      }
    }

    var snapshots = [];

    function takeSnap(cycle, cdbEvent, events) {
      snapshots.push({
        cycle: cycle,
        cdb: cdbEvent ? Object.assign({}, cdbEvent) : null,
        events: events.slice(),
        arf: Object.assign({}, arf),
        rat: Object.assign({}, rat),
        robHead: robHead,
        rob: rob.map(function (e) { return Object.assign({}, e); }),
        rs: rs.map(function (e) { return Object.assign({}, e); }),
        instructions: prog.map(function (p) { return Object.assign({}, p); }),
        committedCount: committedCount
      });
    }

    takeSnap(0, null, ['Reset complete. ARF loaded, RAT empty, RS/ROB free.']);

    var maxCycles = 45;
    for (var cycle = 1; cycle <= maxCycles && committedCount < prog.length; cycle++) {
      var events = [];
      var cdbEvent = null;

      // Track RS entries that already became busy/ready before this cycle's ticks
      var wasReadyAtStart = rs.map(function (s) {
        return s.busy && !s.readyToBroadcast && s.Qj === null && s.Qk === null;
      });

      // 1. In-order ROB commit (head ready from previous cycle)
      if (robCount > 0 && rob[robHead].busy && rob[robHead].ready) {
        var head = rob[robHead];
        arf[head.dest] = head.value;
        if (rat[head.dest] === head.id) {
          rat[head.dest] = null;
        }
        prog[head.instId].commit = cycle;
        prog[head.instId].state = 'COMMIT';
        events.push('COMMIT ' + head.id + ': ' + head.text + ' → ARF[' + head.dest + '] = ' + head.value);
        head.busy = false;
        head.ready = false;
        head.committed = true;
        robHead = (robHead + 1) % robSize;
        robCount--;
        committedCount++;
      }

      // 2. Single CDB Broadcast (oldest finished RS)
      var finished = rs.filter(function (s) { return s.busy && s.readyToBroadcast; });
      if (finished.length > 0) {
        finished.sort(function (a, b) { return a.instId - b.instId; });
        var win = finished[0];
        var val = win.result;
        var robTag = win.destRob;
        cdbEvent = { robId: robTag, value: val, instId: win.instId, text: prog[win.instId].text, rsName: win.name };
        prog[win.instId].cdb = cycle;
        prog[win.instId].state = 'CDB';
        events.push('CDB BROADCAST ' + robTag + ' = ' + val + ' (from ' + win.name + ' / I' + win.instId + ')');

        // Write into ROB
        for (var k = 0; k < rob.length; k++) {
          if (rob[k].id === robTag && rob[k].busy) {
            rob[k].value = val;
            rob[k].ready = true;
          }
        }
        // Wake up waiting RS stations
        rs.forEach(function (st) {
          if (st.busy) {
            if (st.Qj === robTag) { st.Vj = val; st.Qj = null; events.push('  ↳ ' + st.name + ' snooped Qj=' + robTag + ' → ' + val); }
            if (st.Qk === robTag) { st.Vk = val; st.Qk = null; events.push('  ↳ ' + st.name + ' snooped Qk=' + robTag + ' → ' + val); }
          }
        });

        // Release winning RS
        win.busy = false;
        win.op = null;
        win.Vj = null;
        win.Vk = null;
        win.Qj = null;
        win.Qk = null;
        win.destRob = null;
        win.rem = 0;
        win.instId = null;
        win.result = null;
        win.readyToBroadcast = false;
      }

      // 3. Execute ready RS entries (that were already ready at start of cycle)
      for (var si = 0; si < rs.length; si++) {
        var st = rs[si];
        if (wasReadyAtStart[si] && st.busy && !st.readyToBroadcast && st.Qj === null && st.Qk === null) {
          var inst = prog[st.instId];
          if (inst.execStart === null) {
            inst.execStart = cycle;
            inst.state = 'EXEC';
            events.push('EXEC START ' + st.name + ': I' + st.instId + ' (' + inst.text + ')');
          }
          st.rem--;
          if (st.rem <= 0) {
            st.result = evalOp(st.op, st.Vj, st.Vk);
            st.readyToBroadcast = true;
            inst.execEnd = cycle;
            inst.state = 'DONE';
            events.push('EXEC DONE ' + st.name + ': I' + st.instId + ' = ' + st.result + ' (awaiting CDB)');
          }
        }
      }

      // 4. In-order Issue (at most 1 per cycle)
      if (nextIssue < prog.length) {
        var ins = prog[nextIssue];
        var pool = rsPoolForOp(ins.op);
        var freeRs = null;
        for (var pi = 0; pi < pool.length; pi++) {
          var cand = rs.find(function (x) { return x.name === pool[pi]; });
          if (cand && !cand.busy) { freeRs = cand; break; }
        }
        if (freeRs && robCount < robSize) {
          var slot = rob[robTail];
          slot.busy = true;
          slot.instId = ins.id;
          slot.text = ins.text;
          slot.dest = ins.dst;
          slot.value = null;
          slot.ready = false;
          slot.committed = false;

          freeRs.busy = true;
          freeRs.op = ins.op;
          freeRs.destRob = slot.id;
          freeRs.rem = ins.lat;
          freeRs.instId = ins.id;
          freeRs.result = null;
          freeRs.readyToBroadcast = false;
          freeRs.Vj = null; freeRs.Qj = null;
          freeRs.Vk = null; freeRs.Qk = null;

          // Resolve source 1 via RAT → ROB → ARF
          var tag1 = rat[ins.src1];
          if (tag1) {
            var r1 = rob.find(function (r) { return r.id === tag1 && r.busy; });
            if (r1 && r1.ready) freeRs.Vj = r1.value;
            else freeRs.Qj = tag1;
          } else {
            freeRs.Vj = arf[ins.src1];
          }

          // Resolve source 2 via RAT → ROB → ARF
          var tag2 = rat[ins.src2];
          if (tag2) {
            var r2 = rob.find(function (r) { return r.id === tag2 && r.busy; });
            if (r2 && r2.ready) freeRs.Vk = r2.value;
            else freeRs.Qk = tag2;
          } else {
            freeRs.Vk = arf[ins.src2];
          }

          // Rename destination register in RAT
          rat[ins.dst] = slot.id;

          ins.issue = cycle;
          ins.robId = slot.id;
          ins.rsName = freeRs.name;
          ins.state = 'ISSUE';
          events.push('ISSUE I' + ins.id + ' (' + ins.text + ') → ' + freeRs.name + ', ' + slot.id + ' (RAT[' + ins.dst + ']=' + slot.id + ')');

          robTail = (robTail + 1) % robSize;
          robCount++;
          nextIssue++;
        } else {
          events.push('ISSUE STALL on I' + ins.id + ' (no free ' + (freeRs ? 'ROB' : 'RS') + ')');
        }
      }

      takeSnap(cycle, cdbEvent, events);
    }

    var expectedRegs = computeReferenceRegs(preset);
    var verified = Object.keys(expectedRegs).every(function (k) { return arf[k] === expectedRegs[k]; }) &&
      committedCount === prog.length &&
      prog.every(function (p, idx) { return idx === 0 || p.commit > prog[idx - 1].commit; });

    return {
      preset: preset,
      totalCycles: snapshots.length - 1,
      snapshots: snapshots,
      expectedRegs: expectedRegs,
      finalRegs: arf,
      rawCount: rawCount,
      warCount: warCount,
      wawCount: wawCount,
      verified: verified
    };
  }

  /* ========================================================================
     7. FIXED-POINT (Q8.8 / Q16.16), SATURATING ADD & FLOAT FORMATS (BF16/FP8)
     ======================================================================== */
  function fixedPointConvert(value, intBits, fracBits) {
    var total = intBits + fracBits;
    var scale = Math.pow(2, fracBits);
    var minRaw = -Math.pow(2, total - 1);
    var maxRaw = Math.pow(2, total - 1) - 1;
    var minVal = minRaw / scale;
    var maxVal = maxRaw / scale;
    var num = Number(value);
    if (!isFinite(num)) num = 0;

    var scaled = Math.round(num * scale);
    var clamped = false;
    if (scaled < minRaw) { scaled = minRaw; clamped = true; }
    if (scaled > maxRaw) { scaled = maxRaw; clamped = true; }

    var actual = scaled / scale;
    var absError = Math.abs(num - actual);
    var bigU = BigInt(scaled) & ((1n << BigInt(total)) - 1n);
    var hexDigits = Math.ceil(total / 4);

    return {
      format: 'Q' + intBits + '.' + fracBits,
      intBits: intBits,
      fracBits: fracBits,
      totalBits: total,
      scale: scale,
      lsb: 1 / scale,
      minVal: minVal,
      maxVal: maxVal,
      input: num,
      raw: scaled,
      actual: actual,
      absError: absError,
      clamped: clamped,
      bin: bigU.toString(2).padStart(total, '0'),
      hex: '0x' + bigU.toString(16).toUpperCase().padStart(hexDigits, '0')
    };
  }

  function fixedPointAdd(aVal, bVal, intBits, fracBits, mode) {
    var total = intBits + fracBits;
    var scale = Math.pow(2, fracBits);
    var minRaw = -Math.pow(2, total - 1);
    var maxRaw = Math.pow(2, total - 1) - 1;
    var fa = fixedPointConvert(aVal, intBits, fracBits);
    var fb = fixedPointConvert(bVal, intBits, fracBits);
    var rawIdeal = fa.raw + fb.raw;
    var overflow = rawIdeal < minRaw || rawIdeal > maxRaw;
    var rawOut = rawIdeal;

    if (overflow) {
      if (mode === 'wrap') {
        var mod = Math.pow(2, total);
        rawOut = ((rawIdeal - minRaw) % mod + mod) % mod + minRaw;
      } else {
        rawOut = Math.max(minRaw, Math.min(maxRaw, rawIdeal));
      }
    }

    var bigU = BigInt(rawOut) & ((1n << BigInt(total)) - 1n);
    var hexDigits = Math.ceil(total / 4);
    return {
      mode: mode === 'wrap' ? 'wrap' : 'saturate',
      format: fa.format,
      a: fa,
      b: fb,
      rawIdeal: rawIdeal,
      rawResult: rawOut,
      actualResult: rawOut / scale,
      idealResult: rawIdeal / scale,
      overflow: overflow,
      bin: bigU.toString(2).padStart(total, '0'),
      hex: '0x' + bigU.toString(16).toUpperCase().padStart(hexDigits, '0')
    };
  }

  var FLOAT_FORMATS = [
    { id: 'fp32', name: 'FP32 (IEEE Single)', total: 32, expBits: 8, mantBits: 23, bias: 127, maxExp: 127, minNormal: '1.18×10⁻³⁸', maxFinite: '3.40×10³⁸', decDigits: '~7.2', use: 'General compute, training master weights', color: '#38bdf8' },
    { id: 'bf16', name: 'BFloat16 (Brain Float)', total: 16, expBits: 8, mantBits: 7, bias: 127, maxExp: 127, minNormal: '1.18×10⁻³⁸', maxFinite: '3.39×10³⁸', decDigits: '~2.4', use: 'AI/LLM GPUs & TPUs (same range as FP32!)', color: '#34d399' },
    { id: 'fp16', name: 'FP16 (IEEE Half)', total: 16, expBits: 5, mantBits: 10, bias: 15, maxExp: 15, minNormal: '6.10×10⁻⁵', maxFinite: '65,504', decDigits: '~3.3', use: 'Graphics, inference (needs loss scaling)', color: '#fbbf24' },
    { id: 'fp8e4m3', name: 'FP8 E4M3', total: 8, expBits: 4, mantBits: 3, bias: 7, maxExp: 8, minNormal: '1.56×10⁻²', maxFinite: '448', decDigits: '~1.2', use: 'Forward-pass AI weights/activations', color: '#c084fc' },
    { id: 'fp8e5m2', name: 'FP8 E5M2', total: 8, expBits: 5, mantBits: 2, bias: 15, maxExp: 15, minNormal: '6.10×10⁻⁵', maxFinite: '57,344', decDigits: '~0.9', use: 'AI gradients (matches FP16 exp range)', color: '#fb7185' }
  ];

  function encodeFloatGeneric(val, expBits, mantBits, isE4M3) {
    var sign = (val < 0 || Object.is(val, -0)) ? 1 : 0;
    if (Number.isNaN(val)) {
      return { sign: 0, exp: (1 << expBits) - 1, mant: (1 << mantBits) - 1, decoded: NaN, isInf: false, isNaN: true };
    }
    var abs = Math.abs(val);
    var bias = (1 << (expBits - 1)) - 1;
    var maxBiasedExp = isE4M3 ? (1 << expBits) - 1 : (1 << expBits) - 2; // E4M3 reserves only all-1s mantissa for NaN
    var maxMant = (1 << mantBits) - 1;

    if (!isFinite(abs)) {
      if (isE4M3) return { sign: sign, exp: maxBiasedExp, mant: maxMant - 1, decoded: (sign ? -1 : 1) * 448, isInf: false, isNaN: false };
      return { sign: sign, exp: (1 << expBits) - 1, mant: 0, decoded: sign ? -Infinity : Infinity, isInf: true, isNaN: false };
    }
    if (abs === 0) return { sign: sign, exp: 0, mant: 0, decoded: sign ? -0 : 0, isInf: false, isNaN: false };

    var e = Math.floor(Math.log2(abs));
    var biased = e + bias;
    var expOut = 0, mantOut = 0;

    if (biased <= 0) {
      // Subnormal
      var subScale = Math.pow(2, 1 - bias - mantBits);
      mantOut = Math.round(abs / subScale);
      if (mantOut > maxMant) {
        expOut = 1;
        mantOut = 0;
      } else {
        expOut = 0;
      }
    } else if (biased > maxBiasedExp || (isE4M3 && biased === maxBiasedExp && Math.round((abs / Math.pow(2, e) - 1) * (1 << mantBits)) >= maxMant)) {
      if (isE4M3) {
        expOut = maxBiasedExp;
        mantOut = maxMant - 1; // 448 max finite
      } else {
        expOut = (1 << expBits) - 1;
        mantOut = 0;
      }
    } else {
      var frac = abs / Math.pow(2, e) - 1;
      mantOut = Math.round(frac * (1 << mantBits));
      expOut = biased;
      if (mantOut >= (1 << mantBits)) {
        mantOut = 0;
        expOut++;
        if (expOut > maxBiasedExp) {
          if (isE4M3) { expOut = maxBiasedExp; mantOut = maxMant - 1; }
          else { expOut = (1 << expBits) - 1; mantOut = 0; }
        }
      }
    }

    var decoded;
    if (expOut === 0) {
      decoded = (sign ? -1 : 1) * (mantOut / (1 << mantBits)) * Math.pow(2, 1 - bias);
    } else if (!isE4M3 && expOut === (1 << expBits) - 1) {
      decoded = mantOut === 0 ? (sign ? -Infinity : Infinity) : NaN;
    } else {
      decoded = (sign ? -1 : 1) * (1 + mantOut / (1 << mantBits)) * Math.pow(2, expOut - bias);
    }

    return {
      sign: sign,
      exp: expOut,
      mant: mantOut,
      expBin: expOut.toString(2).padStart(expBits, '0'),
      mantBin: mantOut.toString(2).padStart(mantBits, '0'),
      decoded: decoded,
      error: isFinite(decoded) ? Math.abs(val - decoded) : Infinity
    };
  }

  function compareFloatFormats(value) {
    var v = Number(value);
    if (!isFinite(v)) v = 0;
    return FLOAT_FORMATS.map(function (fmt) {
      var enc = encodeFloatGeneric(v, fmt.expBits, fmt.mantBits, fmt.id === 'fp8e4m3');
      var fullBin = '' + enc.sign + enc.expBin + enc.mantBin;
      var hex = '0x' + BigInt('0b' + fullBin).toString(16).toUpperCase().padStart(fmt.total / 4, '0');
      return Object.assign({}, fmt, enc, { bin: fullBin, hex: hex });
    });
  }

  /* ========================================================================
     8. BRANCH TARGET BUFFER (BTB) & TOURNAMENT PREDICTOR
     Compares 1-bit, 2-bit saturating, Correlating (gshare), & Tournament.
     ======================================================================== */
  var BRANCH_PRESETS = {
    loop: {
      id: 'loop',
      name: 'Loop Branch (TTTTN × 4)',
      desc: 'Classic inner-loop exit pattern. 1-bit mispredicts TWICE per exit; 2-bit saturating absorbs the anomaly and halves mispredicts!',
      branches: (function () {
        var seq = [];
        for (var i = 0; i < 20; i++) {
          seq.push({ pc: 0x100, label: 'LOOP', taken: (i % 5 !== 4) });
        }
        return seq;
      })()
    },
    alternating: {
      id: 'alternating',
      name: 'Alternating Branch (TNTNTNTN...)',
      desc: 'Worst case for 1-bit (0%!) and 2-bit local! Gshare captures the global alternating correlation and rapidly reaches near-100% accuracy.',
      branches: (function () {
        var seq = [];
        for (var i = 0; i < 20; i++) {
          seq.push({ pc: 0x104, label: 'ALT', taken: (i % 2 === 0) });
        }
        return seq;
      })()
    },
    correlated: {
      id: 'correlated',
      name: 'Correlated if/if (a → b)',
      desc: 'Branch B3 outcome is determined by whether B1 and B2 were taken. Tournament learns to trust gshare on B3 while keeping local on the loop!',
      branches: (function () {
        var seq = [];
        var pattern = [
          [true, false], [true, true], [false, false], [true, false],
          [false, true], [true, true], [false, false], [true, false]
        ];
        pattern.forEach(function (pair) {
          seq.push({ pc: 0x100, label: 'B1', taken: pair[0] });
          seq.push({ pc: 0x104, label: 'B2', taken: pair[1] });
          seq.push({ pc: 0x108, label: 'B3', taken: pair[0] && !pair[1] });
        });
        return seq;
      })()
    },
    mixed: {
      id: 'mixed',
      name: 'Mixed Loop + Data Branch',
      desc: 'Combines a steady loop (pc 0x100) with a periodic alternating branch (pc 0x10C) — Tournament switches predictors dynamically.',
      branches: (function () {
        var seq = [];
        for (var i = 0; i < 12; i++) {
          seq.push({ pc: 0x100, label: 'LOOP', taken: (i % 4 !== 3) });
          seq.push({ pc: 0x10C, label: 'TOGL', taken: (i % 2 === 0) });
        }
        return seq;
      })()
    }
  };

  function parseBranchSequence(str, defaultPc) {
    var pc = defaultPc || 0x100;
    var cleaned = String(str || '').toUpperCase().replace(/[^TN]/g, '');
    if (!cleaned) cleaned = 'TTTTNTTTTNTTTTN';
    return cleaned.split('').map(function (ch) {
      return { pc: pc, label: 'B0', taken: ch === 'T' };
    });
  }

  function branchSimulate(branches, penaltyCycles) {
    var penalty = Math.max(1, Math.min(20, Math.trunc(penaltyCycles) || 5));
    var stateNames2 = ['SN', 'WN', 'WT', 'ST'];

    var p1 = {};      // PC -> 0/1
    var p2 = {};      // PC -> 0..3 (init 2 = WT)
    var ghr = 0;      // 4-bit Global History Register
    var gPht = new Array(16).fill(2); // 16-entry 2-bit PHT
    var meta = {};    // PC -> 0..3 (0/1 choose local 2-bit, 2/3 choose gshare; init 1)
    var btb = new Array(8).fill(null); // 8-entry direct-mapped BTB

    var stats = {
      oneBit: { name: '1-Bit Last', correct: 0, miss: 0 },
      twoBit: { name: '2-Bit Saturating', correct: 0, miss: 0 },
      gshare: { name: 'Correlating (gshare)', correct: 0, miss: 0 },
      tournament: { name: 'Tournament (Meta)', correct: 0, miss: 0 },
      btbHits: 0,
      btbMisses: 0
    };

    var trace = [];

    branches.forEach(function (br, idx) {
      var pcKey = br.pc;
      var actual = !!br.taken;
      var pcLow = (br.pc >> 2) & 0xF;
      var btbIdx = (br.pc >> 2) & 0x7;

      var btbEntry = btb[btbIdx];
      var btbHit = !!(btbEntry && btbEntry.pc === br.pc);
      if (btbHit) stats.btbHits++; else stats.btbMisses++;
      if (actual) {
        btb[btbIdx] = { pc: br.pc, target: br.pc + 0x20, label: br.label };
      }

      if (!(pcKey in p1)) p1[pcKey] = 1;
      if (!(pcKey in p2)) p2[pcKey] = 2;
      if (!(pcKey in meta)) meta[pcKey] = 1;

      var gIdx = ghr ^ pcLow;
      var pred1 = p1[pcKey] === 1;
      var pred2 = p2[pcKey] >= 2;
      var predG = gPht[gIdx] >= 2;
      var choseGlobal = meta[pcKey] >= 2;
      var predT = choseGlobal ? predG : pred2;

      var ok1 = pred1 === actual;
      var ok2 = pred2 === actual;
      var okG = predG === actual;
      var okT = predT === actual;

      if (ok1) stats.oneBit.correct++; else stats.oneBit.miss++;
      if (ok2) stats.twoBit.correct++; else stats.twoBit.miss++;
      if (okG) stats.gshare.correct++; else stats.gshare.miss++;
      if (okT) stats.tournament.correct++; else stats.tournament.miss++;

      var row = {
        step: idx + 1,
        pcHex: '0x' + br.pc.toString(16).toUpperCase(),
        label: br.label || 'BR',
        actual: actual ? 'T' : 'N',
        btbHit: btbHit,
        btbIdx: btbIdx,
        ghrBefore: ghr.toString(2).padStart(4, '0'),
        gIdx: gIdx,
        p1: pred1 ? 'T' : 'N', ok1: ok1,
        p2State: stateNames2[p2[pcKey]], p2: pred2 ? 'T' : 'N', ok2: ok2,
        pGState: stateNames2[gPht[gIdx]], pG: predG ? 'T' : 'N', okG: okG,
        tChoice: choseGlobal ? 'GSHARE' : 'LOCAL', pT: predT ? 'T' : 'N', okT: okT
      };
      trace.push(row);

      // Update predictors
      p1[pcKey] = actual ? 1 : 0;
      p2[pcKey] = actual ? Math.min(3, p2[pcKey] + 1) : Math.max(0, p2[pcKey] - 1);
      gPht[gIdx] = actual ? Math.min(3, gPht[gIdx] + 1) : Math.max(0, gPht[gIdx] - 1);
      if (okG && !ok2) meta[pcKey] = Math.min(3, meta[pcKey] + 1);
      else if (ok2 && !okG) meta[pcKey] = Math.max(0, meta[pcKey] - 1);
      ghr = ((ghr << 1) | (actual ? 1 : 0)) & 0xF;
    });

    var total = branches.length || 1;
    ['oneBit', 'twoBit', 'gshare', 'tournament'].forEach(function (k) {
      stats[k].accuracy = +(stats[k].correct / total * 100).toFixed(1);
      stats[k].penaltyCycles = stats[k].miss * penalty;
    });

    return {
      total: branches.length,
      penaltyPerMiss: penalty,
      stats: stats,
      btb: btb,
      ghrFinal: ghr.toString(2).padStart(4, '0'),
      trace: trace
    };
  }

  global.ArithEngines = {
    toBinUnsigned: toBinUnsigned,
    toBinSigned: toBinSigned,
    boothTrace: boothTrace,
    divisionTrace: divisionTrace,
    adderAnalysis: adderAnalysis,
    computeGP: computeGP,
    wallaceReduceOperands: wallaceReduceOperands,
    CRC_PRESETS: CRC_PRESETS,
    crcLongDivision: crcLongDivision,
    crcCompute: crcCompute,
    crcVerify: crcVerify,
    flipBitPositions: flipBitPositions,
    HAMMING_LABELS: HAMMING_LABELS,
    HAMMING_ROLES: HAMMING_ROLES,
    hammingEncode: hammingEncode,
    hammingDecode: hammingDecode,
    TOMASULO_PRESETS: TOMASULO_PRESETS,
    tomasuloSimulate: tomasuloSimulate,
    fixedPointConvert: fixedPointConvert,
    fixedPointAdd: fixedPointAdd,
    FLOAT_FORMATS: FLOAT_FORMATS,
    compareFloatFormats: compareFloatFormats,
    BRANCH_PRESETS: BRANCH_PRESETS,
    parseBranchSequence: parseBranchSequence,
    branchSimulate: branchSimulate
  };
})(typeof window !== 'undefined' ? window : globalThis);
