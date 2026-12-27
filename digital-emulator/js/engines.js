/* ============================================================================
   Digital Electronics & HDL Studio — Exact Core Simulation & Analysis Engines
   Zero dependencies | Browser (window.DigitalEngines) & Node VM compatible
   ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
     1. FLIP-FLOPS, LATCHES & WAVEFORM TIMING DIAGRAM ENGINE
     -------------------------------------------------------------------------- */
  const FF_SPECS = {
    SR: {
      name: 'SR Flip-Flop',
      inputs: ['S', 'R'],
      charEq: 'Q(n+1) = S + R′·Q   (with S·R = 0)',
      table: [
        { in: [0, 0], next: 'Q', desc: 'Hold (no change)' },
        { in: [0, 1], next: '0', desc: 'Reset' },
        { in: [1, 0], next: '1', desc: 'Set' },
        { in: [1, 1], next: 'X', desc: 'Invalid / Forbidden!', invalid: true }
      ]
    },
    JK: {
      name: 'JK Flip-Flop',
      inputs: ['J', 'K'],
      charEq: 'Q(n+1) = J·Q′ + K′·Q',
      table: [
        { in: [0, 0], next: 'Q', desc: 'Hold (no change)' },
        { in: [0, 1], next: '0', desc: 'Reset' },
        { in: [1, 0], next: '1', desc: 'Set' },
        { in: [1, 1], next: 'Q′', desc: 'Toggle!' }
      ]
    },
    D: {
      name: 'D Flip-Flop',
      inputs: ['D'],
      charEq: 'Q(n+1) = D',
      table: [
        { in: [0], next: '0', desc: 'Capture 0 (Reset)' },
        { in: [1], next: '1', desc: 'Capture 1 (Set)' }
      ]
    },
    T: {
      name: 'T Flip-Flop',
      inputs: ['T'],
      charEq: 'Q(n+1) = T ⊕ Q',
      table: [
        { in: [0], next: 'Q', desc: 'Hold (no change)' },
        { in: [1], next: 'Q′', desc: 'Toggle!' }
      ]
    },
    DLATCH: {
      name: 'D Latch (Level-Sensitive)',
      inputs: ['D'],
      charEq: 'Q = D when EN=1, else hold Q',
      table: [
        { in: [0], next: '0', desc: 'Transparent: follow D=0 (CLK=1)' },
        { in: [1], next: '1', desc: 'Transparent: follow D=1 (CLK=1)' }
      ]
    }
  };

  function stepFlipFlop(type, q, inputs) {
    const curQ = q ? 1 : 0;
    const t = String(type).toUpperCase();
    if (t === 'SR') {
      const s = inputs.S ? 1 : 0;
      const r = inputs.R ? 1 : 0;
      if (s === 0 && r === 0) return { q: curQ, qBar: curQ ^ 1, valid: true, state: 'HOLD' };
      if (s === 0 && r === 1) return { q: 0, qBar: 1, valid: true, state: 'RESET' };
      if (s === 1 && r === 0) return { q: 1, qBar: 0, valid: true, state: 'SET' };
      return { q: 'X', qBar: 'X', valid: false, state: 'INVALID', warning: 'SR = 11 forces Q and Q̄ both low (race / indeterminate state on release).' };
    }
    if (t === 'JK') {
      const j = inputs.J ? 1 : 0;
      const k = inputs.K ? 1 : 0;
      if (j === 0 && k === 0) return { q: curQ, qBar: curQ ^ 1, valid: true, state: 'HOLD' };
      if (j === 0 && k === 1) return { q: 0, qBar: 1, valid: true, state: 'RESET' };
      if (j === 1 && k === 0) return { q: 1, qBar: 0, valid: true, state: 'SET' };
      const nq = curQ ^ 1;
      return { q: nq, qBar: curQ, valid: true, state: 'TOGGLE' };
    }
    if (t === 'D' || t === 'DLATCH') {
      const d = inputs.D ? 1 : 0;
      return { q: d, qBar: d ^ 1, valid: true, state: d ? 'SET' : 'RESET' };
    }
    if (t === 'T') {
      const tv = inputs.T ? 1 : 0;
      const nq = tv ? curQ ^ 1 : curQ;
      return { q: nq, qBar: nq ^ 1, valid: true, state: tv ? 'TOGGLE' : 'HOLD' };
    }
    throw new Error('Unknown flip-flop type: ' + type);
  }

  /**
   * Simulates a 12-cycle waveform at half-cycle resolution (24 samples).
   * edge: 'rising' | 'falling'
   * For DLATCH, Q is transparent while CLK=1 (rising) or CLK=0 (falling).
   */
  function simulateWaveform(type, cycleInputs, options) {
    const opts = options || {};
    const cycles = cycleInputs.length;
    const edge = opts.edge === 'falling' ? 'falling' : 'rising';
    let q = opts.initQ ? 1 : 0;
    const halfSamples = [];
    const cycleResults = [];
    let invalidCount = 0;

    for (let c = 0; c < cycles; c++) {
      const inp = cycleInputs[c] || {};
      const clkFirst = edge === 'rising' ? 0 : 1;
      const clkSecond = edge === 'rising' ? 1 : 0;
      let res;

      if (type === 'DLATCH') {
        // Transparent during active level
        const activeFirst = (edge === 'rising' ? clkFirst === 1 : clkFirst === 0);
        const qBefore = q;
        if (activeFirst) {
          res = stepFlipFlop(type, q === 'X' ? 0 : q, inp);
          q = res.q;
        }
        halfSamples.push({ cycle: c, half: 0, clk: clkFirst, q, qBar: q === 'X' ? 'X' : q ^ 1, inputs: inp, transparent: activeFirst });

        const activeSecond = !activeFirst;
        if (activeSecond) {
          res = stepFlipFlop(type, q === 'X' ? 0 : q, inp);
          q = res.q;
        } else {
          res = { q, qBar: q === 'X' ? 'X' : q ^ 1, valid: true, state: 'HOLD' };
        }
        halfSamples.push({ cycle: c, half: 1, clk: clkSecond, q, qBar: q === 'X' ? 'X' : q ^ 1, inputs: inp, transparent: activeSecond });
        cycleResults.push({ cycle: c, prevQ: qBefore, inputs: inp, q, qBar: res.qBar, valid: res.valid, state: res.state, warning: res.warning || null });
      } else {
        // Edge-triggered FF: holds during first half, samples at edge (start of second half)
        const prevQ = q;
        halfSamples.push({ cycle: c, half: 0, clk: clkFirst, q: prevQ, qBar: prevQ === 'X' ? 'X' : prevQ ^ 1, inputs: inp, isEdge: false });
        res = stepFlipFlop(type, prevQ === 'X' ? 0 : prevQ, inp);
        q = res.q;
        if (!res.valid) invalidCount++;
        halfSamples.push({ cycle: c, half: 1, clk: clkSecond, q, qBar: res.qBar, inputs: inp, isEdge: true, invalid: !res.valid, state: res.state });
        cycleResults.push({ cycle: c, prevQ, inputs: inp, q, qBar: res.qBar, valid: res.valid, state: res.state, warning: res.warning || null });
      }
    }

    return { type, edge, cycles, halfSamples, cycleResults, invalidCount };
  }

  /* --------------------------------------------------------------------------
     2. COUNTERS & SHIFT REGISTERS ENGINE
     -------------------------------------------------------------------------- */
  function createCounterState(mode, initVal) {
    const val = (initVal !== undefined ? initVal : (mode === 'ring' ? 8 : 0)) & 0xF;
    return {
      mode: mode || 'sync', // 'ripple' | 'sync' | 'ring' | 'johnson'
      value: val,
      bits: [(val >> 3) & 1, (val >> 2) & 1, (val >> 1) & 1, val & 1], // [Q3, Q2, Q1, Q0]
      direction: 'up', // 'up' | 'down'
      ticks: 0,
      history: [val]
    };
  }

  function stepCounter(state, tpdPerFF) {
    const tpd = tpdPerFF || 10; // ns
    const prev = state.value & 0xF;
    let next = prev;
    let changedBits = [];
    let rippleStages = [];

    if (state.mode === 'ring') {
      if (state.direction === 'up') {
        next = ((prev >> 1) | ((prev & 1) << 3)) & 0xF;
      } else {
        next = (((prev << 1) & 0xF) | ((prev >> 3) & 1)) & 0xF;
      }
      if (next === 0) next = 8; // self-recover
    } else if (state.mode === 'johnson') {
      const lsb = prev & 1;
      const msb = (prev >> 3) & 1;
      if (state.direction === 'up') {
        next = ((prev >> 1) | ((lsb ^ 1) << 3)) & 0xF;
      } else {
        next = (((prev << 1) & 0xF) | (msb ^ 1)) & 0xF;
      }
    } else {
      // Binary ripple or synchronous
      next = state.direction === 'up' ? (prev + 1) & 0xF : (prev - 1) & 0xF;
    }

    for (let i = 0; i < 4; i++) {
      if (((prev >> i) & 1) !== ((next >> i) & 1)) changedBits.push(i);
    }

    // Build propagation delay intermediate states for ripple counter
    if (state.mode === 'ripple') {
      let cur = prev;
      for (let i = 0; i < 4; i++) {
        const bitChanged = ((prev >> i) & 1) !== ((next >> i) & 1);
        if (bitChanged) {
          cur = cur ^ (1 << i);
          rippleStages.push({ stage: i + 1, ff: 'Q' + i, delayNs: (i + 1) * tpd, value: cur });
        }
      }
    } else {
      rippleStages.push({ stage: 1, ff: 'ALL', delayNs: tpd, value: next });
    }

    const totalDelayNs = state.mode === 'ripple' ? (changedBits.length ? (Math.max.apply(null, changedBits) + 1) * tpd : tpd) : tpd;
    const worstCaseDelayNs = state.mode === 'ripple' ? 4 * tpd : tpd;
    const hasGlitch = state.mode === 'ripple' && rippleStages.length > 1;
    const history = state.history.slice(-15).concat([next]);

    return {
      mode: state.mode,
      value: next,
      bits: [(next >> 3) & 1, (next >> 2) & 1, (next >> 1) & 1, next & 1],
      direction: state.direction,
      ticks: state.ticks + 1,
      history,
      prevValue: prev,
      changedBits,
      rippleStages,
      totalDelayNs,
      worstCaseDelayNs,
      hasGlitch
    };
  }

  function stepShiftRegister(reg, mode, serialIn, parallelData) {
    // reg: 4-bit array [Q3, Q2, Q1, Q0], shifts right Q3 -> Q2 -> Q1 -> Q0 -> serialOut
    const cur = reg.slice(0, 4).map(b => b ? 1 : 0);
    if (mode === 'PISO_LOAD') {
      const next = (parallelData || [0, 0, 0, 0]).slice(0, 4).map(b => b ? 1 : 0);
      return { bits: next, serialOut: next[3], action: 'PARALLEL LOAD' };
    }
    const sin = serialIn ? 1 : 0;
    const serialOut = cur[3];
    const next = [sin, cur[0], cur[1], cur[2]];
    return { bits: next, serialOut, action: 'SHIFT RIGHT (in=' + sin + ', out=' + serialOut + ')' };
  }

  /* --------------------------------------------------------------------------
     3. MEALY vs MOORE FSM ENGINE
     -------------------------------------------------------------------------- */
  const FSM_PRESETS = {
    seq1011: {
      id: 'seq1011',
      name: 'Sequence Detector (1011, overlapping)',
      inputLabel: 'Bit (0/1)',
      alphabet: ['0', '1'],
      defaultStream: '0101101101110',
      description: 'Detects overlapping bit pattern 1011. Notice Moore needs 5 states (output lags 1 cycle on state E), while Mealy needs only 4 states (output asserts immediately on the transition D --1/1--> B).',
      moore: {
        start: 'A',
        states: {
          A: { label: 'A (∅)', out: 0, x: 90, y: 150 },
          B: { label: 'B (1)', out: 0, x: 225, y: 75 },
          C: { label: 'C (10)', out: 0, x: 375, y: 75 },
          D: { label: 'D (101)', out: 0, x: 515, y: 150 },
          E: { label: 'E (1011)', out: 1, x: 300, y: 235 }
        },
        transitions: {
          A: { '0': 'A', '1': 'B' },
          B: { '0': 'C', '1': 'B' },
          C: { '0': 'A', '1': 'D' },
          D: { '0': 'C', '1': 'E' },
          E: { '0': 'C', '1': 'B' }
        }
      },
      mealy: {
        start: 'S0',
        states: {
          S0: { label: 'S0 (∅)', x: 110, y: 150 },
          S1: { label: 'S1 (1)', x: 270, y: 70 },
          S2: { label: 'S2 (10)', x: 450, y: 70 },
          S3: { label: 'S3 (101)', x: 360, y: 225 }
        },
        transitions: {
          S0: { '0': { next: 'S0', out: 0 }, '1': { next: 'S1', out: 0 } },
          S1: { '0': { next: 'S2', out: 0 }, '1': { next: 'S1', out: 0 } },
          S2: { '0': { next: 'S0', out: 0 }, '1': { next: 'S3', out: 0 } },
          S3: { '0': { next: 'S2', out: 0 }, '1': { next: 'S1', out: 1 } }
        }
      }
    },
    traffic: {
      id: 'traffic',
      name: 'Traffic Light Controller',
      inputLabel: 'Sensor (0=NoCar, 1=Car)',
      alphabet: ['0', '1'],
      defaultStream: '01100101',
      description: 'NS Green stays green unless EW sensor=1; then transitions NS Yellow → EW Green → EW Yellow → NS Green.',
      moore: {
        start: 'NS_G',
        states: {
          NS_G: { label: 'NS Green', out: 'NS:G EW:R', x: 130, y: 95 },
          NS_Y: { label: 'NS Yellow', out: 'NS:Y EW:R', x: 450, y: 95 },
          EW_G: { label: 'EW Green', out: 'NS:R EW:G', x: 450, y: 225 },
          EW_Y: { label: 'EW Yellow', out: 'NS:R EW:Y', x: 130, y: 225 }
        },
        transitions: {
          NS_G: { '0': 'NS_G', '1': 'NS_Y' },
          NS_Y: { '0': 'EW_G', '1': 'EW_G' },
          EW_G: { '0': 'EW_Y', '1': 'EW_G' },
          EW_Y: { '0': 'NS_G', '1': 'NS_G' }
        }
      },
      mealy: {
        start: 'NS_G',
        states: {
          NS_G: { label: 'NS Hold', x: 130, y: 95 },
          NS_Y: { label: 'NS Clear', x: 450, y: 95 },
          EW_G: { label: 'EW Hold', x: 450, y: 225 },
          EW_Y: { label: 'EW Clear', x: 130, y: 225 }
        },
        transitions: {
          NS_G: { '0': { next: 'NS_G', out: 'NS:G' }, '1': { next: 'NS_Y', out: 'NS:Y!' } },
          NS_Y: { '0': { next: 'EW_G', out: 'EW:G' }, '1': { next: 'EW_G', out: 'EW:G' } },
          EW_G: { '0': { next: 'EW_Y', out: 'EW:Y!' }, '1': { next: 'EW_G', out: 'EW:G' } },
          EW_Y: { '0': { next: 'NS_G', out: 'NS:G' }, '1': { next: 'NS_G', out: 'NS:G' } }
        }
      }
    },
    vending: {
      id: 'vending',
      name: 'Vending Machine (15¢ soda)',
      inputLabel: 'Coin (N=5¢, D=10¢)',
      alphabet: ['N', 'D'],
      defaultStream: 'NNDNDDN',
      description: 'Accepts nickels (N=5¢) and dimes (D=10¢). Dispenses soda at ≥15¢ (resets balance to 0¢ after dispensing; Mealy signals dispense & change on the coin transition itself).',
      moore: {
        start: 'C0',
        states: {
          C0: { label: '0¢', out: '0', x: 95, y: 155 },
          C5: { label: '5¢', out: '0', x: 235, y: 80 },
          C10: { label: '10¢', out: '0', x: 385, y: 80 },
          C15: { label: '15¢ DISP', out: 'DISP', x: 505, y: 165 },
          C20: { label: '20¢ +5¢', out: 'D+5¢', x: 300, y: 235 }
        },
        transitions: {
          C0: { N: 'C5', D: 'C10' },
          C5: { N: 'C10', D: 'C15' },
          C10: { N: 'C15', D: 'C20' },
          C15: { N: 'C5', D: 'C10' },
          C20: { N: 'C5', D: 'C10' }
        }
      },
      mealy: {
        start: 'C0',
        states: {
          C0: { label: '0¢', x: 120, y: 160 },
          C5: { label: '5¢', x: 310, y: 80 },
          C10: { label: '10¢', x: 480, y: 160 }
        },
        transitions: {
          C0: { N: { next: 'C5', out: '0' }, D: { next: 'C10', out: '0' } },
          C5: { N: { next: 'C10', out: '0' }, D: { next: 'C0', out: 'DISP' } },
          C10: { N: { next: 'C0', out: 'DISP' }, D: { next: 'C0', out: 'D+5¢' } }
        }
      }
    },
    parity: {
      id: 'parity',
      name: 'Odd Parity Checker',
      inputLabel: 'Bit (0/1)',
      alphabet: ['0', '1'],
      defaultStream: '10110100',
      description: 'Outputs 1 whenever the number of 1s seen so far is odd. Classic 2-state machine where Moore and Mealy have identical state counts!',
      moore: {
        start: 'EVEN',
        states: {
          EVEN: { label: 'EVEN (0)', out: 0, x: 185, y: 155 },
          ODD: { label: 'ODD (1)', out: 1, x: 425, y: 155 }
        },
        transitions: {
          EVEN: { '0': 'EVEN', '1': 'ODD' },
          ODD: { '0': 'ODD', '1': 'EVEN' }
        }
      },
      mealy: {
        start: 'EVEN',
        states: {
          EVEN: { label: 'EVEN', x: 185, y: 155 },
          ODD: { label: 'ODD', x: 425, y: 155 }
        },
        transitions: {
          EVEN: { '0': { next: 'EVEN', out: 0 }, '1': { next: 'ODD', out: 1 } },
          ODD: { '0': { next: 'ODD', out: 1 }, '1': { next: 'EVEN', out: 0 } }
        }
      }
    }
  };

  function runFSM(presetId, streamStr) {
    const preset = FSM_PRESETS[presetId];
    if (!preset) throw new Error('Unknown FSM preset: ' + presetId);
    const allowed = new Set(preset.alphabet);
    const tokens = String(streamStr || '').toUpperCase().split('').filter(ch => allowed.has(ch));

    let mState = preset.moore.start;
    let yState = preset.mealy.start;
    const trace = [];

    for (let i = 0; i < tokens.length; i++) {
      const inp = tokens[i];
      const prevMoore = mState;
      const nextMoore = preset.moore.transitions[mState][inp];
      const mooreOut = preset.moore.states[nextMoore].out;

      const prevMealy = yState;
      const mEdge = preset.mealy.transitions[yState][inp];
      const nextMealy = mEdge.next;
      const mealyOut = mEdge.out;

      trace.push({
        step: i + 1,
        input: inp,
        mooreFrom: prevMoore,
        mooreTo: nextMoore,
        mooreOut,
        mealyFrom: prevMealy,
        mealyTo: nextMealy,
        mealyOut
      });
      mState = nextMoore;
      yState = nextMealy;
    }

    return {
      presetId,
      mooreStates: Object.keys(preset.moore.states).length,
      mealyStates: Object.keys(preset.mealy.states).length,
      mooreStartOut: preset.moore.states[preset.moore.start].out,
      finalMoore: mState,
      finalMealy: yState,
      tokens,
      trace
    };
  }

  /* --------------------------------------------------------------------------
     4. 4-VARIABLE K-MAP & EXACT QUINE-MCCLUSKEY MINIMIZER
     -------------------------------------------------------------------------- */
  const GRAY2 = [0, 1, 3, 2]; // 00, 01, 11, 10
  const KMAP_COLORS = [
    '#38bdf8', '#34d399', '#fbbf24', '#fb7185',
    '#c084fc', '#fb923c', '#818cf8', '#2dd4bf'
  ];

  function countOnes(x) {
    let c = 0;
    while (x) { c += x & 1; x >>= 1; }
    return c;
  }

  function implicantToTerm(val, mask, vars) {
    // mask bit = 1 means "don't care / eliminated"
    let s = '';
    let lits = 0;
    for (let i = 0; i < 4; i++) {
      const bitPos = 3 - i;
      if ((mask >> bitPos) & 1) continue;
      const v = vars[i];
      const b = (val >> bitPos) & 1;
      s += b ? v : (v + "′");
      lits++;
    }
    return { term: s || '1', literals: lits };
  }

  function implicantCovers(val, mask, m) {
    return ((m ^ val) & (~mask & 0xF)) === 0;
  }

  function getImplicantRects(val, mask) {
    // Split into row/col masks in Gray order (rows: bits 3,2; cols: bits 1,0)
    const rFixed = (val >> 2) & 3;
    const rMask = (mask >> 2) & 3;
    const cFixed = val & 3;
    const cMask = mask & 3;

    const matchRows = [];
    const matchCols = [];
    for (let ri = 0; ri < 4; ri++) {
      const g = GRAY2[ri];
      if (((g ^ rFixed) & (~rMask & 3)) === 0) matchRows.push(ri);
    }
    for (let ci = 0; ci < 4; ci++) {
      const g = GRAY2[ci];
      if (((g ^ cFixed) & (~cMask & 3)) === 0) matchCols.push(ci);
    }

    // Group contiguous indices into intervals (wrap-around splits cleanly into 2 intervals)
    function toSpans(idxs) {
      if (idxs.length === 4) return [[0, 3]];
      if (idxs.length === 1) return [[idxs[0], idxs[0]]];
      if (idxs.length === 2) {
        if (idxs[1] === idxs[0] + 1) return [[idxs[0], idxs[1]]];
        return [[idxs[0], idxs[0]], [idxs[1], idxs[1]]];
      }
      return idxs.map(i => [i, i]);
    }

    const rSpans = toSpans(matchRows);
    const cSpans = toSpans(matchCols);
    const rects = [];
    rSpans.forEach(rs => {
      cSpans.forEach(cs => {
        rects.push({ r0: rs[0], r1: rs[1], c0: cs[0], c1: cs[1] });
      });
    });
    return rects;
  }

  /**
   * Exact 4-variable Quine-McCluskey with Essential PI extraction & Petrick's Method.
   * cellStates: array[16] of 0 | 1 | 'X' (or 'x' / 2 / -1)
   * vars: optional array of 4 variable names MSB→LSB, default ['A','B','C','D']
   */
  function simplifyKMap4(cellStates, vars) {
    const vNames = Array.isArray(vars) && vars.length === 4 ? vars : ['A', 'B', 'C', 'D'];
    const minterms = [];
    const dontCares = [];
    const norm = [];

    for (let m = 0; m < 16; m++) {
      const raw = cellStates[m];
      if (raw === 1 || raw === '1') { minterms.push(m); norm.push(1); }
      else if (raw === 'X' || raw === 'x' || raw === 2 || raw === -1) { dontCares.push(m); norm.push('X'); }
      else { norm.push(0); }
    }

    if (minterms.length === 0) {
      return {
        vars: vNames, sop: '0', terms: [], groups: [], primeImplicants: [], essentialPIs: [],
        minterms: [], dontCares, totalLiterals: 0, cellStates: norm
      };
    }
    if (minterms.length + dontCares.length === 16) {
      return {
        vars: vNames, sop: '1', terms: ['1'],
        groups: [{ val: 0, mask: 0xF, term: '1', literals: 0, isEssential: true, color: KMAP_COLORS[0], covers: minterms.slice(), allCells: Array.from({ length: 16 }, (_, i) => i), rects: [{ r0: 0, r1: 3, c0: 0, c1: 3 }] }],
        primeImplicants: [{ val: 0, mask: 0xF, term: '1', literals: 0 }],
        essentialPIs: ['1'],
        minterms, dontCares, totalLiterals: 0, cellStates: norm
      };
    }

    // Step 1: Combine minterms + don't cares into prime implicants
    let current = new Map();
    minterms.concat(dontCares).forEach(m => {
      current.set(m + ':0', { val: m, mask: 0, used: false });
    });

    const allPIs = [];
    while (current.size > 0) {
      const arr = Array.from(current.values());
      const next = new Map();
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i];
          const b = arr[j];
          if (a.mask !== b.mask) continue;
          const diff = (a.val ^ b.val) & (~a.mask & 0xF);
          if (countOnes(diff) === 1) {
            a.used = true;
            b.used = true;
            const nMask = a.mask | diff;
            const nVal = a.val & (~nMask & 0xF);
            const key = nVal + ':' + nMask;
            if (!next.has(key)) next.set(key, { val: nVal, mask: nMask, used: false });
          }
        }
      }
      arr.forEach(item => {
        if (!item.used) {
          const covers1 = minterms.filter(m => implicantCovers(item.val, item.mask, m));
          if (covers1.length > 0) {
            const info = implicantToTerm(item.val, item.mask, vNames);
            allPIs.push({
              val: item.val,
              mask: item.mask,
              term: info.term,
              literals: info.literals,
              covers: covers1,
              allCells: Array.from({ length: 16 }, (_, m) => m).filter(m => implicantCovers(item.val, item.mask, m))
            });
          }
        }
      });
      current = next;
    }

    // Step 2: Essential Prime Implicants
    const chosen = new Set();
    const covered = new Set();
    const essentialIndices = new Set();

    minterms.forEach(m => {
      const owners = [];
      allPIs.forEach((pi, idx) => {
        if (implicantCovers(pi.val, pi.mask, m)) owners.push(idx);
      });
      if (owners.length === 1) {
        const ei = owners[0];
        essentialIndices.add(ei);
        chosen.add(ei);
      }
    });

    chosen.forEach(idx => allPIs[idx].covers.forEach(m => covered.add(m)));
    const remaining = minterms.filter(m => !covered.has(m));

    // Step 3: Exact Petrick's Method for any uncovered minterms
    if (remaining.length > 0) {
      let sopTerms = [new Set()]; // array of Sets of PI indices
      for (let r = 0; r < remaining.length; r++) {
        const m = remaining[r];
        const owners = [];
        allPIs.forEach((pi, idx) => {
          if (!chosen.has(idx) && implicantCovers(pi.val, pi.mask, m)) owners.push(idx);
        });
        const nextSop = [];
        for (let a = 0; a < sopTerms.length; a++) {
          for (let b = 0; b < owners.length; b++) {
            const s = new Set(sopTerms[a]);
            s.add(owners[b]);
            nextSop.push(s);
          }
        }
        // Absorb supersets to keep Petrick product tiny
        nextSop.sort((x, y) => x.size - y.size);
        const pruned = [];
        for (let i = 0; i < nextSop.length; i++) {
          const cur = nextSop[i];
          let isSuperset = false;
          for (let j = 0; j < pruned.length; j++) {
            const p = pruned[j];
            if (p.size <= cur.size && Array.from(p).every(v => cur.has(v))) {
              isSuperset = true;
              break;
            }
          }
          if (!isSuperset) pruned.push(cur);
          if (pruned.length >= 256) break;
        }
        sopTerms = pruned;
      }

      // Pick cover minimizing (term count, total literals)
      let best = null;
      let bestScore = Infinity;
      sopTerms.forEach(set => {
        let lits = 0;
        set.forEach(idx => { lits += allPIs[idx].literals; });
        const score = set.size * 100 + lits;
        if (score < bestScore) { bestScore = score; best = set; }
      });
      if (best) best.forEach(idx => chosen.add(idx));
    }

    const groups = Array.from(chosen)
      .map(idx => allPIs[idx])
      .sort((a, b) => a.literals - b.literals || a.term.localeCompare(b.term))
      .map((pi, i) => ({
        val: pi.val,
        mask: pi.mask,
        term: pi.term,
        literals: pi.literals,
        isEssential: essentialIndices.has(allPIs.indexOf(pi)),
        color: KMAP_COLORS[i % KMAP_COLORS.length],
        covers: pi.covers,
        allCells: pi.allCells,
        rects: getImplicantRects(pi.val, pi.mask)
      }));

    const totalLiterals = groups.reduce((acc, g) => acc + g.literals, 0);
    return {
      vars: vNames,
      sop: groups.map(g => g.term).join(' + '),
      terms: groups.map(g => g.term),
      groups,
      primeImplicants: allPIs,
      essentialPIs: Array.from(essentialIndices).map(idx => allPIs[idx].term),
      minterms,
      dontCares,
      totalLiterals,
      cellStates: norm
    };
  }

  /* --------------------------------------------------------------------------
     5. COMBINATIONAL BLOCKS (MUX, DECODER, PRIORITY ENCODER, COMPARATOR)
     -------------------------------------------------------------------------- */
  function evalMux(sel, dataInputs, width) {
    const w = width === 8 ? 8 : 4;
    const s = sel & (w - 1);
    const inputs = [];
    for (let i = 0; i < w; i++) inputs.push(dataInputs[i] ? 1 : 0);
    return { width: w, sel: s, inputs, y: inputs[s] };
  }

  function evalDecoder(en, sel, size) {
    const n = size === 3 ? 3 : 2;
    const outputsCount = 1 << n;
    const s = sel & (outputsCount - 1);
    const outputs = Array(outputsCount).fill(0);
    if (en) outputs[s] = 1;
    return { size: n, en: en ? 1 : 0, sel: s, outputs };
  }

  function evalPriorityEncoder4(d) {
    // d = [D0, D1, D2, D3] where D3 has highest priority
    const bits = [d[0] ? 1 : 0, d[1] ? 1 : 0, d[2] ? 1 : 0, d[3] ? 1 : 0];
    if (bits[3]) return { inputs: bits, y1: 1, y0: 1, v: 1, winner: 3 };
    if (bits[2]) return { inputs: bits, y1: 1, y0: 0, v: 1, winner: 2 };
    if (bits[1]) return { inputs: bits, y1: 0, y0: 1, v: 1, winner: 1 };
    if (bits[0]) return { inputs: bits, y1: 0, y0: 0, v: 1, winner: 0 };
    return { inputs: bits, y1: 0, y0: 0, v: 0, winner: -1 };
  }

  function evalComparator4(a, b) {
    const av = a & 0xF;
    const bv = b & 0xF;
    return {
      a: av,
      b: bv,
      gt: av > bv ? 1 : 0,
      eq: av === bv ? 1 : 0,
      lt: av < bv ? 1 : 0,
      relation: av > bv ? 'A > B' : (av < bv ? 'A < B' : 'A = B')
    };
  }

  /* --------------------------------------------------------------------------
     6. 7-SEGMENT BCD/HEX DECODER & 4-BIT ADDER (CLA vs RCA)
     -------------------------------------------------------------------------- */
  // Active-HIGH common-cathode segment map: [a, b, c, d, e, f, g]
  const SEVEN_SEG_MAP = [
    [1, 1, 1, 1, 1, 1, 0], // 0
    [0, 1, 1, 0, 0, 0, 0], // 1
    [1, 1, 0, 1, 1, 0, 1], // 2
    [1, 1, 1, 1, 0, 0, 1], // 3
    [0, 1, 1, 0, 0, 1, 1], // 4
    [1, 0, 1, 1, 0, 1, 1], // 5
    [1, 0, 1, 1, 1, 1, 1], // 6
    [1, 1, 1, 0, 0, 0, 0], // 7
    [1, 1, 1, 1, 1, 1, 1], // 8
    [1, 1, 1, 1, 0, 1, 1], // 9
    [1, 1, 1, 0, 1, 1, 1], // A
    [0, 0, 1, 1, 1, 1, 1], // b
    [1, 0, 0, 1, 1, 1, 0], // C
    [0, 1, 1, 1, 1, 0, 1], // d
    [1, 0, 0, 1, 1, 1, 1], // E
    [1, 0, 0, 0, 1, 1, 1]  // F
  ];

  // Minimal BCD (0–9, 10–15 don't care) segment equations using A=MSB..D=LSB
  const SEVEN_SEG_BCD_EQS = {
    a: 'A + C + B·D + B′·D′',
    b: 'B′ + C′·D′ + C·D',
    c: 'B + C′ + D',
    d: 'B′·D′ + C·D′ + B·C′·D + B′·C + A',
    e: 'B′·D′ + C·D′',
    f: 'A + C′·D′ + B·C′ + B·D′',
    g: 'A + B·C′ + B′·C + C·D′'
  };

  function evalSevenSeg(val, commonAnode) {
    const v = val & 0xF;
    const raw = SEVEN_SEG_MAP[v].slice();
    const driven = commonAnode ? raw.map(b => b ^ 1) : raw.slice();
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const map = {};
    names.forEach((n, i) => { map[n] = raw[i]; });
    return {
      value: v,
      hex: v.toString(16).toUpperCase(),
      bits: [(v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1],
      isBCD: v <= 9,
      segments: raw,
      driven,
      map,
      commonAnode: !!commonAnode,
      equations: SEVEN_SEG_BCD_EQS
    };
  }

  function evalAdder4(a, b, cin, gateDelayPs) {
    const av = a & 0xF;
    const bv = b & 0xF;
    const c0 = cin ? 1 : 0;
    const gd = gateDelayPs || 100; // ps per gate level

    const p = []; // propagate P_i = A_i XOR B_i
    const g = []; // generate  G_i = A_i AND B_i
    for (let i = 0; i < 4; i++) {
      const ai = (av >> i) & 1;
      const bi = (bv >> i) & 1;
      p.push(ai ^ bi);
      g.push(ai & bi);
    }

    // Carry-Lookahead parallel equations
    const c = [c0];
    c[1] = g[0] | (p[0] & c0);
    c[2] = g[1] | (p[1] & g[0]) | (p[1] & p[0] & c0);
    c[3] = g[2] | (p[2] & g[1]) | (p[2] & p[1] & g[0]) | (p[2] & p[1] & p[0] & c0);
    c[4] = g[3] | (p[3] & g[2]) | (p[3] & p[2] & g[1]) | (p[3] & p[2] & p[1] & g[0]) | (p[3] & p[2] & p[1] & p[0] & c0);

    const sumBits = [];
    for (let i = 0; i < 4; i++) sumBits.push(p[i] ^ c[i]);
    const sum = (sumBits[3] << 3) | (sumBits[2] << 2) | (sumBits[1] << 1) | sumBits[0];
    const rcaLevels = 2 * 4 + 1; // 2 gate delays per carry stage (AND+OR) + XOR
    const claLevels = 4; // 1 (P,G) + 2 (SOP carry tree) + 1 (Sum XOR)
    const nWidthScale = (n) => ({ rca: 2 * n + 1, cla: 2 + 2 * Math.ceil(Math.log(n) / Math.log(4)) + 1 });

    return {
      a: av, b: bv, cin: c0,
      sum, cout: c[4], total: av + bv + c0,
      p, g, carries: c, sumBits,
      rcaLevels, claLevels,
      rcaDelayPs: rcaLevels * gd,
      claDelayPs: claLevels * gd,
      speedup: Number((rcaLevels / claLevels).toFixed(2)),
      scaleTable: [4, 8, 16, 32, 64].map(n => {
        const sc = nWidthScale(n);
        return { bits: n, rcaLevels: sc.rca, claLevels: sc.cla, rcaPs: sc.rca * gd, claPs: sc.cla * gd };
      })
    };
  }

  /* --------------------------------------------------------------------------
     7. STATIC TIMING ANALYSIS (STA) & METASTABILITY / CDC ENGINE
     -------------------------------------------------------------------------- */
  function analyzeTiming(params) {
    const tClkToQ = Number(params.tClkToQ || 0);      // ps
    const tClkToQMin = params.tClkToQMin !== undefined ? Number(params.tClkToQMin) : tClkToQ * 0.7;
    const tComb = Number(params.tComb || 0);          // ps (max path)
    const tCombMin = Number(params.tCombMin !== undefined ? params.tCombMin : tComb * 0.2); // ps (min path)
    const tSetup = Number(params.tSetup || 0);        // ps
    const tHold = Number(params.tHold || 0);          // ps
    const tSkew = Number(params.tSkew || 0);          // ps (t_clk_capture - t_clk_launch)
    const targetPeriod = Number(params.targetPeriod || 0); // ps (0 = use min period)

    const tMinPeriod = tClkToQ + tComb + tSetup - tSkew; // ps
    const fMaxGHz = tMinPeriod > 0 ? 1000 / tMinPeriod : Infinity;
    const fMaxMHz = fMaxGHz * 1000;

    const effPeriod = targetPeriod > 0 ? targetPeriod : tMinPeriod;
    const setupSlack = effPeriod - tMinPeriod;
    const holdLHS = tClkToQMin + tCombMin;
    const holdRHS = tHold + tSkew;
    const holdSlack = holdLHS - holdRHS;

    // 2-FF synchronizer MTBF estimate (simplified standard formula)
    // MTBF = exp(t_res / tau) / (T0 * f_clk * f_data)
    const fClkHz = Number(params.fClkMHz || fMaxMHz) * 1e6;
    const fDataHz = Number(params.fDataMHz || 50) * 1e6;
    const tauPs = Number(params.tauPs || 25);   // FF regeneration time constant (ps)
    const t0Ps = Number(params.t0Ps || 100);    // aperture window (ps)
    const tResPs = Math.max(0, effPeriod - tSetup - tClkToQ);
    const exponent = Math.min(200, tResPs / Math.max(1, tauPs));
    const mtbfSec = (Math.exp(exponent)) / ((t0Ps * 1e-12) * Math.max(1, fClkHz) * Math.max(1, fDataHz));

    return {
      tClkToQ, tClkToQMin, tComb, tCombMin, tSetup, tHold, tSkew,
      tMinPeriod,
      fMaxGHz,
      fMaxMHz,
      effPeriod,
      setupSlack,
      setupPass: setupSlack >= -1e-9,
      holdLHS,
      holdRHS,
      holdSlack,
      holdPass: holdSlack >= -1e-9,
      mtbfSec,
      tResPs
    };
  }

  /* --------------------------------------------------------------------------
     8. VERILOG / SYSTEMVERILOG RTL PRESETS & COMMON BUG LINTER
     -------------------------------------------------------------------------- */
  const VERILOG_PRESETS = {
    dff: {
      id: 'dff',
      name: 'D Flip-Flop (Async Active-Low Reset)',
      spec: 'Positive-edge D-FF with asynchronous active-low reset (rst_n). Non-blocking <= updates Q safely without simulation race conditions.',
      goodCode: `module dff_async_rst (
  input  logic clk,
  input  logic rst_n,
  input  logic d,
  output logic q
);
  always @(posedge clk or negedge rst_n) begin
    if (!rst_n)
      q <= 1'b0;
    else
      q <= d;
  end
endmodule`,
      buggyCode: `module dff_buggy (
  input  reg clk,
  input  reg d,
  output reg q
);
  always @(posedge clk) begin
    q = d; // BUG: blocking '=' inside sequential always block!
  end
endmodule`,
      waveform: {
        signals: [
          { name: 'clk',   bits: [0,1,0,1,0,1,0,1,0,1,0,1] },
          { name: 'rst_n', bits: [0,0,1,1,1,1,1,1,1,0,1,1] },
          { name: 'd',     bits: [1,1,1,1,0,0,1,1,1,1,1,1] },
          { name: 'q',     bits: [0,0,0,1,1,0,0,1,1,0,0,1] }
        ]
      }
    },
    counter: {
      id: 'counter',
      name: '4-Bit Synchronous Counter w/ Enable',
      spec: 'Counts up modulo-16 on posedge clk when en=1; synchronous reset clears count to 4\'d0.',
      goodCode: `module counter4 (
  input  logic       clk,
  input  logic       rst,
  input  logic       en,
  output logic [3:0] count
);
  always @(posedge clk) begin
    if (rst)
      count <= 4'd0;
    else if (en)
      count <= count + 4'd1;
  end
endmodule`,
      buggyCode: `module counter4_buggy (
  input  wire       clk,
  input  wire       sel,
  input  wire [3:0] a,
  output reg  [3:0] y
);
  always @(sel) begin // BUG: incomplete sensitivity list (missing a)
    if (sel)
      y = a; // BUG: missing else -> inferred latch!
  end
endmodule`,
      waveform: {
        signals: [
          { name: 'clk',   bits: [0,1,0,1,0,1,0,1,0,1,0,1] },
          { name: 'rst',   bits: [1,1,0,0,0,0,0,0,0,0,0,0] },
          { name: 'en',    bits: [0,0,1,1,1,1,0,0,1,1,1,1] },
          { name: 'q[0]',  bits: [0,0,0,1,1,0,0,0,0,1,1,0] },
          { name: 'q[1]',  bits: [0,0,0,0,0,1,1,1,1,1,1,0] }
        ]
      }
    },
    mux4: {
      id: 'mux4',
      name: '4:1 Multiplexer (Combinational)',
      spec: 'Purely combinational 4:1 MUX using always @(*) with complete default branch so zero latches are inferred.',
      goodCode: `module mux4to1 (
  input  logic [1:0] sel,
  input  logic [3:0] d,
  output logic       y
);
  always @(*) begin
    case (sel)
      2'b00:   y = d[0];
      2'b01:   y = d[1];
      2'b10:   y = d[2];
      2'b11:   y = d[3];
      default: y = 1'b0;
    endcase
  end
endmodule`,
      buggyCode: `module mux4_latch_bug (
  input  wire [1:0] sel,
  input  wire [3:0] d,
  output reg        y
);
  always @(*) begin
    case (sel)
      2'b00: y = d[0];
      2'b01: y = d[1];
      // BUG: missing 2'b10, 2'b11, and default -> inferred latch!
    endcase
  end
endmodule`,
      waveform: {
        signals: [
          { name: 'sel0', bits: [0,0,1,1,0,0,1,1,0,0,1,1] },
          { name: 'sel1', bits: [0,0,0,0,1,1,1,1,0,0,0,0] },
          { name: 'd[0]', bits: [1,1,1,1,0,0,0,0,0,0,0,0] },
          { name: 'd[1]', bits: [0,0,1,1,0,0,0,0,0,0,1,1] },
          { name: 'y',    bits: [1,1,1,1,0,0,0,0,0,0,1,1] }
        ]
      }
    },
    fsm: {
      id: 'fsm',
      name: 'Moore Sequence Detector FSM (1011)',
      spec: 'Two-always-block style: sequential state register with <= and combinational next-state logic with = and safe default.',
      goodCode: `module seq1011_moore (
  input  logic clk, rst, din,
  output logic match
);
  typedef enum logic [2:0] { A, B, C, D, E } state_t;
  state_t state, next;

  always @(posedge clk) begin
    if (rst) state <= A;
    else     state <= next;
  end

  always @(*) begin
    next = A;
    case (state)
      A: next = din ? B : A;
      B: next = din ? B : C;
      C: next = din ? D : A;
      D: next = din ? E : C;
      E: next = din ? B : C;
      default: next = A;
    endcase
  end

  assign match = (state == E);
endmodule`,
      buggyCode: `module seq1011_buggy (
  input  wire clk, din,
  output reg  match
);
  reg [2:0] state, next;
  always @(posedge clk) begin
    state = next; // BUG: blocking '=' in sequential block!
  end
  always @(*) begin
    match <= (state == 3'd4); // BUG: non-blocking '<=' in comb block!
  end
endmodule`,
      waveform: {
        signals: [
          { name: 'clk',   bits: [0,1,0,1,0,1,0,1,0,1,0,1] },
          { name: 'din',   bits: [1,1,0,0,1,1,1,1,0,0,1,1] },
          { name: 'match', bits: [0,0,0,0,0,0,0,1,0,0,0,0] }
        ]
      }
    },
    fifo: {
      id: 'fifo',
      name: 'Synchronous FIFO (8×8 Ring Buffer)',
      spec: 'Single-clock circular buffer with wr_ptr, rd_ptr, and item count. Full when count==8, empty when count==0.',
      goodCode: `module sync_fifo #(parameter DEPTH = 8) (
  input  logic       clk, rst, wr_en, rd_en,
  input  logic [7:0] din,
  output logic [7:0] dout,
  output logic       full, empty
);
  logic [7:0] mem [0:DEPTH-1];
  logic [2:0] wr_ptr, rd_ptr;
  logic [3:0] count;

  assign full  = (count == DEPTH);
  assign empty = (count == 0);

  always @(posedge clk) begin
    if (rst) begin
      wr_ptr <= 3'd0;
      rd_ptr <= 3'd0;
      count  <= 4'd0;
    end else begin
      if (wr_en && !full) begin
        mem[wr_ptr] <= din;
        wr_ptr      <= wr_ptr + 3'd1;
      end
      if (rd_en && !empty) begin
        dout   <= mem[rd_ptr];
        rd_ptr <= rd_ptr + 3'd1;
      end
      case ({wr_en && !full, rd_en && !empty})
        2'b10: count <= count + 4'd1;
        2'b01: count <= count - 4'd1;
        default: count <= count;
      endcase
    end
  end
endmodule`,
      buggyCode: `module fifo_buggy (
  input  wire clk, wr_en,
  input  wire [7:0] din,
  output reg  [7:0] dout
);
  always @(posedge clk) begin
    if (wr_en)
      dout = din; // BUG: blocking '=' in clocked block!
  end
endmodule`,
      waveform: {
        signals: [
          { name: 'clk',   bits: [0,1,0,1,0,1,0,1,0,1,0,1] },
          { name: 'wr_en', bits: [1,1,1,1,0,0,0,0,1,1,0,0] },
          { name: 'rd_en', bits: [0,0,0,0,1,1,1,1,0,0,1,1] },
          { name: 'empty', bits: [1,0,0,0,0,0,0,1,1,0,0,1] }
        ]
      }
    }
  };

  function lintVerilog(source) {
    const raw = String(source || '');
    const lines = raw.split(/\r?\n/);
    const findings = [];

    // Strip line comments for safer parsing while preserving line indices
    const cleanLines = lines.map(l => l.replace(/\/\/.*$/, ''));

    // Track always blocks by brace/begin-end depth
    let inBlock = false;
    let blockKind = null; // 'seq' | 'comb'
    let blockStart = 0;
    let beginDepth = 0;
    let blockText = '';

    function analyzeBlock(kind, startLine, text, headerLine) {
      const hasIf = /\bif\s*\(/.test(text);
      const hasElse = /\belse\b/.test(text);
      const hasCase = /\bcase[xz]?\s*\(/.test(text);
      const hasDefault = /\bdefault\s*:/.test(text);
      const hasPreAssign = /\b\w+\s*=\s*[^=]/.test(text.split(/\bcase[xz]?\s*\(|\bif\s*\(/)[0] || '');

      const bodyLines = text.split('\n');
      bodyLines.forEach((bl, idx) => {
        const lineNo = startLine + idx + 1;
        // Skip header line
        if (idx === 0 && /\balways\b/.test(bl)) return;
        const trimmed = bl.trim();
        if (!trimmed) return;

        // Ignore for-loop headers / declarations / parameter
        if (/^(for|integer|int|localparam|parameter|genvar)\b/.test(trimmed)) return;

        if (kind === 'seq') {
          // Blocking assignment `=` (not <=, ==, !=, >=, ===, !==)
          if (/(^|[^<>=!])=([^=]|$)/.test(trimmed)) {
            findings.push({
              severity: 'error',
              rule: 'SEQ_BLOCKING',
              line: lineNo,
              message: 'Blocking assignment (=) inside clocked sequential block. Use non-blocking (<=) to avoid simulation race conditions.'
            });
          }
        } else if (kind === 'comb') {
          // Non-blocking assignment `<=` inside combinational block
          if (/\w+\s*<=/.test(trimmed)) {
            findings.push({
              severity: 'error',
              rule: 'COMB_NONBLOCKING',
              line: lineNo,
              message: 'Non-blocking assignment (<=) inside combinational block. Use blocking (=) for combinational logic.'
            });
          }
        }
      });

      if (kind === 'comb') {
        if (hasCase && !hasDefault) {
          findings.push({
            severity: 'error',
            rule: 'INFERRED_LATCH',
            line: startLine + 1,
            message: 'Inferred latch risk: case statement in combinational block is missing a default branch.'
          });
        }
        if (hasIf && !hasElse && !hasPreAssign) {
          findings.push({
            severity: 'warn',
            rule: 'INFERRED_LATCH',
            line: startLine + 1,
            message: 'Inferred latch risk: if statement in combinational block has no else branch (and no default assignment before if).'
          });
        }
        // Check explicit sensitivity list like always @(a) or always @(a or b)
        const sensMatch = headerLine.match(/always\s*@\s*\(([^)]*)\)/);
        if (sensMatch) {
          const sens = sensMatch[1].trim();
          if (sens !== '*' && !/posedge|negedge/.test(sens)) {
            findings.push({
              severity: 'warn',
              rule: 'SENSITIVITY_LIST',
              line: startLine + 1,
              message: 'Explicit combinational sensitivity list @(' + sens + ') can easily miss signals. Use always @(*) or always_comb.'
            });
          }
        }
      }
    }

    for (let i = 0; i < cleanLines.length; i++) {
      const l = cleanLines[i];
      if (!inBlock) {
        if (/\b(always_ff|always_comb|always_latch|always)\b/.test(l)) {
          if (/\balways_ff\b/.test(l) || /\b(posedge|negedge)\b/.test(l)) blockKind = 'seq';
          else blockKind = 'comb';
          inBlock = true;
          blockStart = i;
          blockText = l;
          const bCount = (l.match(/\bbegin\b/g) || []).length;
          const eCount = (l.match(/\bend\b/g) || []).length;
          beginDepth = bCount - eCount;
          if (beginDepth <= 0 && /;/.test(l)) {
            analyzeBlock(blockKind, blockStart, blockText, l);
            inBlock = false;
          }
        }
      } else {
        blockText += '\n' + l;
        const bCount = (l.match(/\bbegin\b/g) || []).length;
        const eCount = (l.match(/\bend\b/g) || []).length;
        beginDepth += bCount - eCount;
        if (beginDepth <= 0) {
          analyzeBlock(blockKind, blockStart, blockText, cleanLines[blockStart]);
          inBlock = false;
        }
      }
    }

    // Extra module-level checks
    if (/^\s*assign\b.*=/m.test(raw)) {
      const assigned = [];
      cleanLines.forEach((l, i) => {
        const m = l.match(/^\s*assign\s+(\w+)\s*=/);
        if (m) assigned.push({ name: m[1], line: i + 1 });
      });
      assigned.forEach(a => {
        const regDecl = new RegExp('\\breg\\b[^;]*\\b' + a.name + '\\b');
        if (regDecl.test(raw)) {
          findings.push({
            severity: 'error',
            rule: 'ASSIGN_TO_REG',
            line: a.line,
            message: 'Continuous assign targets "' + a.name + '" which is declared as reg (must be wire or logic).'
          });
        }
      });
    }

    return {
      ok: findings.filter(f => f.severity === 'error').length === 0,
      errors: findings.filter(f => f.severity === 'error').length,
      warnings: findings.filter(f => f.severity === 'warn').length,
      findings
    };
  }

  /* Export namespace */
  global.DigitalEngines = {
    FF_SPECS,
    stepFlipFlop,
    simulateWaveform,
    createCounterState,
    stepCounter,
    stepShiftRegister,
    FSM_PRESETS,
    runFSM,
    GRAY2,
    KMAP_COLORS,
    simplifyKMap4,
    evalMux,
    evalDecoder,
    evalPriorityEncoder4,
    evalComparator4,
    SEVEN_SEG_MAP,
    SEVEN_SEG_BCD_EQS,
    evalSevenSeg,
    evalAdder4,
    analyzeTiming,
    VERILOG_PRESETS,
    lintVerilog
  };
})(typeof window !== 'undefined' ? window : globalThis);
