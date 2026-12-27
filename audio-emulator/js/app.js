/* ============================================================================
   Audio & Music DSP Studio — Interactive Application Controller
   Wires all 8 labs, Web Audio synthesis, SVG/Canvas plots, modals, Ctrl+K
   command palette, ? Reference, and 18-lesson Tutorial with localStorage.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.AudioEngines;
  const REF = window.AUDIO_REFERENCE || [];
  const TUT = window.AUDIO_TUTORIAL || [];
  const LS_KEY = 'audio_dsp_tutorial_done_v1';

  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const VIEWS = ['synth', 'theory', 'mel', 'pitch', 'comp', 'eq', 'crush', 'codecs'];
  const VIEW_META = {
    synth: { title: 'Synth & ADSR', sub: 'Playable Web Audio piano, waveforms & LPF' },
    theory: { title: 'MIDI & Theory', sub: 'Chords, scales, 12-TET vs Just Intonation' },
    mel: { title: 'Mel & Spectrogram', sub: 'Triangular filterbank & procedural STFT' },
    pitch: { title: 'Pitch Detection', sub: 'Normalized autocorrelation & YIN-style peak' },
    comp: { title: 'Compressor & Limiter', sub: 'Static transfer curve, knee & crest factor' },
    eq: { title: 'Parametric EQ & Delay', sub: 'RBJ biquad response & feedback echo stems' },
    crush: { title: 'Bitcrusher & PCM', sub: 'Quantization, TPDF dither & PCM sizing' },
    codecs: { title: 'Codecs & Latency', sub: 'Audio buffer delay & codec tradeoffs' }
  };

  const ENV_PRESETS = {
    pluck: { attack: 0.005, decay: 0.18, sustain: 0.12, release: 0.18, cutoff: 3800, q: 2.2 },
    pad: { attack: 0.42, decay: 0.45, sustain: 0.82, release: 0.95, cutoff: 1450, q: 1.4 },
    keys: { attack: 0.015, decay: 0.25, sustain: 0.50, release: 0.35, cutoff: 2600, q: 1.2 },
    organ: { attack: 0.008, decay: 0.04, sustain: 0.96, release: 0.08, cutoff: 6200, q: 0.8 }
  };

  const WAVE_HARMONICS = {
    sawtooth: 'All harmonics (1/k)',
    square: 'Odd harmonics (1/k)',
    triangle: 'Odd harmonics (1/k²)',
    sine: 'Fundamental only'
  };

  const KBD_PIANO_MAP = {
    z: 60, s: 61, x: 62, d: 63, c: 64, v: 65, g: 66, b: 67,
    h: 68, n: 69, j: 70, m: 71, ',': 72
  };

  const state = {
    activeView: 'synth',
    muted: false,
    audioCtx: null,
    activeVoices: new Map(),
    synth: {
      wave: 'sawtooth',
      midi: 69,
      attack: 0.02,
      decay: 0.18,
      sustain: 0.55,
      release: 0.35,
      cutoff: 2400,
      q: 1.5,
      vol: 0.45
    },
    theory: {
      rootMidi: 60,
      pattern: 'maj7'
    },
    mel: {
      preset: 'speech',
      scale: 'mel',
      bands: 16,
      hz: 1000
    },
    pitch: {
      mode: 'harmonic',
      freq: 220,
      noise: 0.06
    },
    comp: {
      thresh: -18,
      ratio: 4,
      knee: 6,
      makeup: 3,
      softClip: false,
      limiter: false
    },
    eq: {
      lowGain: 4,
      midFreq: 1200,
      midGain: -3.5,
      midQ: 1.4,
      highGain: 5,
      dlyMs: 260,
      dlyFb: 0.48,
      dlyWet: 0.52
    },
    crush: {
      bits: 4,
      down: 3,
      dither: false,
      pcmFs: 44100,
      pcmBits: 16,
      pcmCh: 2
    },
    codecs: {
      dur: 4,
      buf: 256,
      fs: 48000,
      extra: 2
    },
    tut: {
      idx: 0,
      done: loadTutDone()
    },
    refCat: 'All',
    palSel: 0,
    palItems: []
  };

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtSigned(v, dec) {
    const d = dec === undefined ? 1 : dec;
    const n = Number(v);
    if (Math.abs(n) < Math.pow(10, -d) / 2) return '+0.' + '0'.repeat(d);
    return (n > 0 ? '+' : '−') + Math.abs(n).toFixed(d);
  }

  function fmtMinus(v, dec) {
    const d = dec === undefined ? 1 : dec;
    const n = Number(v);
    if (n < 0) return '−' + Math.abs(n).toFixed(d);
    return n.toFixed(d);
  }

  function showToast(msg, kind) {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 2400);
  }

  function loadTutDone() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveTutDone() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(Array.from(state.tut.done)));
    } catch (_) {
      /* ignore storage errors */
    }
  }

  /* --------------------------------------------------------------------------
     WEB AUDIO ENGINE (MUTE-SAFE, LAZY UNLOCK)
     -------------------------------------------------------------------------- */
  function updateAudioPill() {
    const pill = $('audioStatus');
    const btn = $('btnMute');
    if (btn) {
      btn.textContent = state.muted ? '🔇 Muted' : '🔊 Audio On';
    }
    if (!pill) return;
    pill.classList.remove('on', 'muted');
    if (state.muted) {
      pill.textContent = 'Output muted';
      pill.classList.add('muted');
    } else if (state.audioCtx && state.audioCtx.state === 'running') {
      pill.textContent = 'Audio ready · ' + state.audioCtx.sampleRate + ' Hz';
      pill.classList.add('on');
    } else {
      pill.textContent = 'Click key to unlock';
    }
  }

  function ensureAudioCtx() {
    if (state.muted) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!state.audioCtx) {
        state.audioCtx = new Ctx();
      }
      if (state.audioCtx.state === 'suspended') {
        state.audioCtx.resume().then(updateAudioPill).catch(() => {});
      }
      updateAudioPill();
      return state.audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playSynthNote(midi, durationSec, overrides) {
    const cfg = Object.assign({}, state.synth, overrides || {});
    state.synth.midi = midi;
    updateSynthKPIs();
    renderSynthScope();
    flashPianoKey('synPiano', midi, durationSec ? Math.max(180, durationSec * 1000) : 450);

    const ctx = ensureAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freq = E.midiToFreq(midi);
    const osc = ctx.createOscillator();
    osc.type = cfg.wave;
    osc.frequency.setValueAtTime(freq, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(E.clamp(cfg.cutoff, 80, Math.min(18000, ctx.sampleRate * 0.45)), now);
    filter.Q.setValueAtTime(E.clamp(cfg.q, 0.2, 18), now);

    const gain = ctx.createGain();
    const peak = E.clamp(cfg.vol, 0, 1) * 0.42;
    const a = Math.max(0.004, cfg.attack);
    const d = Math.max(0.01, cfg.decay);
    const s = E.clamp(cfg.sustain, 0, 1);
    const r = Math.max(0.02, cfg.release);
    const hold = Math.max(a + 0.04, durationSec !== undefined ? durationSec : 0.45);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, peak), now + a);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, peak * s), now + a + d);
    gain.gain.setValueAtTime(Math.max(0.0001, peak * s), now + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + hold + r);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + hold + r + 0.05);
  }

  function startSustainedVoice(midi) {
    state.synth.midi = midi;
    updateSynthKPIs();
    renderSynthScope();
    setPianoKeyActive('synPiano', midi, true);

    if (state.activeVoices.has(midi)) return;
    const ctx = ensureAudioCtx();
    if (!ctx) return;

    const cfg = state.synth;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = cfg.wave;
    osc.frequency.setValueAtTime(E.midiToFreq(midi), now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(E.clamp(cfg.cutoff, 80, Math.min(18000, ctx.sampleRate * 0.45)), now);
    filter.Q.setValueAtTime(E.clamp(cfg.q, 0.2, 18), now);

    const gain = ctx.createGain();
    const peak = E.clamp(cfg.vol, 0, 1) * 0.36;
    const a = Math.max(0.004, cfg.attack);
    const d = Math.max(0.01, cfg.decay);
    const s = E.clamp(cfg.sustain, 0, 1);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, peak), now + a);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, peak * s), now + a + d);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);

    state.activeVoices.set(midi, { osc, filter, gain, release: Math.max(0.03, cfg.release) });
  }

  function stopSustainedVoice(midi) {
    setPianoKeyActive('synPiano', midi, false);
    const voice = state.activeVoices.get(midi);
    if (!voice) return;
    state.activeVoices.delete(midi);
    const ctx = state.audioCtx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const r = Math.max(0.02, state.synth.release);
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
      voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + r);
      voice.osc.stop(now + r + 0.04);
    } catch (_) {
      /* ignore already stopped oscillator */
    }
  }

  function stopAllVoices() {
    Array.from(state.activeVoices.keys()).forEach((m) => stopSustainedVoice(m));
  }

  function playBufferSamples(samples, sampleRate, gainScale) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const buf = ctx.createBuffer(1, samples.length, sampleRate);
    const ch = buf.getChannelData(0);
    const g = gainScale !== undefined ? gainScale : 0.45;
    for (let i = 0; i < samples.length; i++) {
      ch[i] = E.clamp(samples[i], -1, 1) * g;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();
  }

  /* --------------------------------------------------------------------------
     PIANO KEYBOARD BUILDER
     -------------------------------------------------------------------------- */
  function isBlackMidi(midi) {
    const pc = ((midi % 12) + 12) % 12;
    return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
  }

  function buildPiano(containerId, startMidi, endMidi, opts) {
    const container = $(containerId);
    if (!container) return;
    container.innerHTML = '';

    const whites = [];
    for (let m = startMidi; m <= endMidi; m++) {
      if (!isBlackMidi(m)) whites.push(m);
    }
    const whiteW = 100 / whites.length;
    const keyHints = {};
    if (opts && opts.showHints) {
      Object.entries(KBD_PIANO_MAP).forEach(([k, m]) => { keyHints[m] = k.toUpperCase(); });
    }

    const whiteIndex = {};
    whites.forEach((m, i) => {
      whiteIndex[m] = i;
      const btn = document.createElement('div');
      btn.className = 'piano-key white';
      btn.dataset.midi = String(m);
      const name = E.midiToNoteName(m);
      btn.innerHTML = '<span>' + name + '</span>' + (keyHints[m] ? '<span class="kbd-hint">' + keyHints[m] + '</span>' : '');
      attachPianoEvents(btn, m, opts);
      container.appendChild(btn);
    });

    for (let m = startMidi; m <= endMidi; m++) {
      if (!isBlackMidi(m)) continue;
      const prevWhite = whiteIndex[m - 1];
      if (prevWhite === undefined) continue;
      const btn = document.createElement('div');
      btn.className = 'piano-key black';
      btn.dataset.midi = String(m);
      btn.style.width = (whiteW * 0.62) + '%';
      btn.style.left = ((prevWhite + 1) * whiteW - whiteW * 0.31) + '%';
      const label = E.midiToNoteName(m).replace(/\d+$/, '');
      btn.innerHTML = '<span>' + label + '</span>' + (keyHints[m] ? '<span class="kbd-hint">' + keyHints[m] + '</span>' : '');
      attachPianoEvents(btn, m, opts);
      container.appendChild(btn);
    }
  }

  function attachPianoEvents(el, midi, opts) {
    el.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (opts && opts.onDown) opts.onDown(midi);
    });
    el.addEventListener('pointerup', () => {
      if (opts && opts.onUp) opts.onUp(midi);
    });
    el.addEventListener('pointerleave', () => {
      if (opts && opts.onUp) opts.onUp(midi);
    });
    el.addEventListener('pointerenter', (ev) => {
      if (ev.buttons === 1 && opts && opts.onDown) opts.onDown(midi);
    });
  }

  function setPianoKeyActive(containerId, midi, active) {
    const el = document.querySelector('#' + containerId + ' .piano-key[data-midi="' + midi + '"]');
    if (el) el.classList.toggle('active', active);
  }

  function flashPianoKey(containerId, midi, ms) {
    setPianoKeyActive(containerId, midi, true);
    setTimeout(() => setPianoKeyActive(containerId, midi, false), ms || 350);
  }

  /* --------------------------------------------------------------------------
     NAVIGATION & VIEW SWITCHING
     -------------------------------------------------------------------------- */
  function switchView(view) {
    if (!VIEWS.includes(view)) return;
    state.activeView = view;
    $$('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));
    $$('.view').forEach((sec) => sec.classList.toggle('active', sec.id === 'view-' + view));
    const sb = $('sidebar');
    if (sb && window.innerWidth < 960) sb.classList.add('collapsed');
    renderActiveView();
  }

  function renderActiveView() {
    switch (state.activeView) {
      case 'synth':
        updateSynthKPIs();
        renderSynthScope();
        renderSynthADSR();
        break;
      case 'theory':
        renderTheory();
        break;
      case 'mel':
        renderMel();
        break;
      case 'pitch':
        renderPitch();
        break;
      case 'comp':
        renderComp();
        break;
      case 'eq':
        renderEQ();
        break;
      case 'crush':
        renderCrush();
        break;
      case 'codecs':
        renderCodecs();
        break;
    }
  }

  /* --------------------------------------------------------------------------
     LAB 1: SYNTHESIZER & ADSR
     -------------------------------------------------------------------------- */
  function syncSynthSlidersFromState() {
    const s = state.synth;
    $('synAttack').value = s.attack;
    $('synDecay').value = s.decay;
    $('synSustain').value = s.sustain;
    $('synRelease').value = s.release;
    $('synCutoff').value = s.cutoff;
    $('synQ').value = s.q;
    $('synVol').value = s.vol;
    $$('.syn-wave').forEach((b) => b.classList.toggle('active', b.dataset.wave === s.wave));
  }

  function updateSynthKPIs() {
    const s = state.synth;
    const freq = E.midiToFreq(s.midi);
    const name = E.midiToNoteName(s.midi);
    const waveTitle = s.wave.charAt(0).toUpperCase() + s.wave.slice(1);
    $('synNote').textContent = name + ' (' + s.midi + ')';
    $('synFreq').textContent = freq.toFixed(2) + ' Hz';
    $('synPeriod').textContent = 'T = ' + E.freqToPeriodMs(freq).toFixed(2) + ' ms';
    $('synWaveLbl').textContent = waveTitle;
    $('synHarmNote').textContent = WAVE_HARMONICS[s.wave] || '';
    $('synCutLbl').textContent = Math.round(s.cutoff) + ' Hz';
    $('synQLbl').textContent = 'Q = ' + s.q.toFixed(2);
    $('synEnvDur').textContent = (0.80 + s.release).toFixed(2) + ' s';

    $('synAttackVal').textContent = s.attack.toFixed(s.attack < 0.1 ? 3 : 2) + 's';
    $('synDecayVal').textContent = s.decay.toFixed(2) + 's';
    $('synSustainVal').textContent = s.sustain.toFixed(2);
    $('synReleaseVal').textContent = s.release.toFixed(2) + 's';
    $('synCutoffVal').textContent = String(Math.round(s.cutoff));
    $('synQVal').textContent = s.q.toFixed(1);
    $('synVolVal').textContent = Math.round(s.vol * 100) + '%';
  }

  function renderSynthScope() {
    const svg = $('synScopeSvg');
    if (!svg) return;
    const W = 420, H = 200, padL = 32, padR = 12, padT = 14, padB = 22;
    const pw = W - padL - padR, ph = H - padT - padB;
    const s = state.synth;
    const freq = E.midiToFreq(s.midi);
    const fs = 44100;
    const numSamples = Math.max(180, Math.min(720, Math.round((fs / freq) * 2.5)));
    const { raw, filtered } = E.sampleOscWaveform(s.wave, freq, s.cutoff, s.q, Math.max(0.2, s.vol), fs, numSamples);

    const midY = padT + ph / 2;
    const yScale = ph * 0.44;
    const toPath = (arr) => {
      let d = '';
      for (let i = 0; i < arr.length; i++) {
        const x = padL + (i / (arr.length - 1)) * pw;
        const y = midY - E.clamp(arr[i], -1.15, 1.15) * yScale;
        d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
      }
      return d;
    };

    const grid = [
      `<line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#1e293b" stroke-dasharray="3 3"/>`,
      `<line x1="${padL}" y1="${midY}" x2="${W - padR}" y2="${midY}" stroke="#334155"/>`,
      `<line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="#1e293b" stroke-dasharray="3 3"/>`,
      `<text x="${padL - 5}" y="${padT + 4}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">+1</text>`,
      `<text x="${padL - 5}" y="${midY + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">0</text>`,
      `<text x="${padL - 5}" y="${padT + ph + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">−1</text>`,
      `<text x="${padL + pw / 2}" y="${H - 5}" fill="#64748b" font-size="9.5" text-anchor="middle" font-family="monospace">~2.5 cycles of ${E.midiToNoteName(s.midi)} (${freq.toFixed(1)} Hz)</text>`
    ].join('');

    svg.innerHTML = grid +
      `<path d="${toPath(raw)}" fill="none" stroke="#475569" stroke-width="1.4" stroke-dasharray="3 2"/>` +
      `<path d="${toPath(filtered)}" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round"/>`;
  }

  function renderSynthADSR() {
    const svg = $('synAdsrSvg');
    if (!svg) return;
    const W = 420, H = 200, padL = 34, padR = 14, padT = 16, padB = 26;
    const pw = W - padL - padR, ph = H - padT - padB;
    const s = state.synth;
    const holdDur = Math.max(0.55, s.attack + s.decay + 0.25);
    const curve = E.sampleADSRCurve(s, holdDur, 160);
    const xOf = (t) => padL + (t / curve.totalDur) * pw;
    const yOf = (v) => padT + (1 - E.clamp(v, 0, 1)) * ph;

    let line = '';
    curve.points.forEach((p, i) => {
      line += (i === 0 ? 'M' : 'L') + xOf(p.t).toFixed(1) + ',' + yOf(p.v).toFixed(1);
    });
    const area = line + `L${xOf(curve.totalDur).toFixed(1)},${(padT + ph).toFixed(1)}L${padL},${(padT + ph).toFixed(1)}Z`;

    const xa = xOf(curve.attackEnd);
    const xd = xOf(curve.decayEnd);
    const xh = xOf(curve.holdDur);

    svg.innerHTML = `
      <defs>
        <linearGradient id="adsrGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#818cf8" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#818cf8" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#1e293b" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${padT + ph / 2}" x2="${W - padR}" y2="${padT + ph / 2}" stroke="#1e293b" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="#334155"/>
      <line x1="${xa.toFixed(1)}" y1="${padT}" x2="${xa.toFixed(1)}" y2="${padT + ph}" stroke="#334155" stroke-dasharray="2 3"/>
      <line x1="${xd.toFixed(1)}" y1="${padT}" x2="${xd.toFixed(1)}" y2="${padT + ph}" stroke="#334155" stroke-dasharray="2 3"/>
      <line x1="${xh.toFixed(1)}" y1="${padT}" x2="${xh.toFixed(1)}" y2="${padT + ph}" stroke="#334155" stroke-dasharray="2 3"/>
      <path d="${area}" fill="url(#adsrGrad)"/>
      <path d="${line}" fill="none" stroke="#818cf8" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="${xa.toFixed(1)}" cy="${yOf(1).toFixed(1)}" r="3.5" fill="#38bdf8"/>
      <circle cx="${xd.toFixed(1)}" cy="${yOf(s.sustain).toFixed(1)}" r="3.5" fill="#34d399"/>
      <circle cx="${xh.toFixed(1)}" cy="${yOf(s.sustain).toFixed(1)}" r="3.5" fill="#fbbf24"/>
      <text x="${padL - 5}" y="${padT + 4}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">1.0</text>
      <text x="${padL - 5}" y="${padT + ph / 2 + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">0.5</text>
      <text x="${padL - 5}" y="${padT + ph + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">0.0</text>
      <text x="${(padL + xa) / 2}" y="${H - 7}" fill="#38bdf8" font-size="9.5" text-anchor="middle" font-family="monospace">A</text>
      <text x="${(xa + xd) / 2}" y="${H - 7}" fill="#34d399" font-size="9.5" text-anchor="middle" font-family="monospace">D</text>
      <text x="${(xd + xh) / 2}" y="${H - 7}" fill="#fbbf24" font-size="9.5" text-anchor="middle" font-family="monospace">S</text>
      <text x="${(xh + W - padR) / 2}" y="${H - 7}" fill="#f472b6" font-size="9.5" text-anchor="middle" font-family="monospace">R</text>
      <text x="${W - padR}" y="${padT - 4}" fill="#94a3b8" font-size="9" text-anchor="end" font-family="monospace">Total ${curve.totalDur.toFixed(2)}s</text>`;
  }

  /* --------------------------------------------------------------------------
     LAB 2: MUSIC THEORY, MIDI & 12-TET
     -------------------------------------------------------------------------- */
  function renderTheory() {
    const root = E.clamp(Math.round(state.theory.rootMidi), 21, 108);
    state.theory.rootMidi = root;
    const freq = E.midiToFreq(root);
    const built = E.buildChordOrScale(root, state.theory.pattern);

    $('thNoteLbl').textContent = root + ' · ' + E.midiToNoteName(root);
    $('thFreqLbl').textContent = freq.toFixed(2) + ' Hz';
    $('thPeriodLbl').textContent = E.freqToPeriodMs(freq).toFixed(2) + ' ms';
    $('thWaveLbl').textContent = E.freqToWavelengthM(freq).toFixed(2) + ' m';
    $('thPatLbl').textContent = built.def.name.replace(/ Chord| Scale/, '');
    $('thPatFormula').textContent = built.def.formula;

    if (document.activeElement !== $('thMidiInput')) $('thMidiInput').value = String(root);
    if (document.activeElement !== $('thFreqInput')) $('thFreqInput').value = freq.toFixed(2);
    $('thPattern').value = state.theory.pattern;

    // Highlight piano keys
    const activeMidis = new Set(built.notes.map((n) => n.midi));
    $$('#thPiano .piano-key').forEach((el) => {
      const m = Number(el.dataset.midi);
      el.classList.toggle('hl-root', m === root);
      el.classList.toggle('hl', m !== root && activeMidis.has(m));
    });

    const tbody = $('thTableBody');
    tbody.innerHTML = built.notes.map((n) => {
      const c = n.centsDiff;
      const cls = Math.abs(c) < 0.5 ? 'text-muted' : Math.abs(c) <= 4 ? 'text-ok' : 'text-warn';
      return `<tr>
        <td><strong>${escHtml(n.name)}</strong></td>
        <td class="mono">${n.midi}</td>
        <td>${escHtml(n.label)}</td>
        <td class="mono">${escHtml(n.ratioStr)}</td>
        <td class="mono">${n.tetFreq.toFixed(2)}</td>
        <td class="mono">${n.justFreq.toFixed(2)}</td>
        <td class="mono ${cls}">${fmtSigned(c, 1)} ¢</td>
      </tr>`;
    }).join('');
  }

  function playTheoryPattern(arpeggio) {
    const built = E.buildChordOrScale(state.theory.rootMidi, state.theory.pattern);
    const notes = built.notes;
    if (arpeggio) {
      notes.forEach((n, i) => {
        setTimeout(() => {
          playSynthNote(n.midi, 0.36, { wave: 'triangle', attack: 0.01, decay: 0.16, sustain: 0.45, release: 0.25, cutoff: 4200, q: 0.8 });
          flashPianoKey('thPiano', n.midi, 360);
        }, i * 165);
      });
    } else {
      notes.slice(0, 6).forEach((n) => {
        playSynthNote(n.midi, 0.9, { wave: 'triangle', attack: 0.02, decay: 0.25, sustain: 0.55, release: 0.55, cutoff: 3600, q: 0.9, vol: 0.22 });
        flashPianoKey('thPiano', n.midi, 850);
      });
    }
  }

  /* --------------------------------------------------------------------------
     LAB 3: MEL-SCALE FILTERBANK & STFT SPECTROGRAM
     -------------------------------------------------------------------------- */
  function renderMel() {
    const hz = E.clamp(Number(state.mel.hz) || 0, 0, 20000);
    const melVal = E.hzToMel(hz);
    $('melHzOut').textContent = Math.round(hz) + ' Hz';
    $('melValOut').textContent = melVal.toFixed(1) + ' Mel';
    $('melCountOut').textContent = String(state.mel.bands);
    $('melBandsVal').textContent = String(state.mel.bands);
    $('melAxisOut').textContent = state.mel.scale === 'mel' ? 'Log / Mel' : 'Linear Hz';
    if (document.activeElement !== $('melHzInput')) $('melHzInput').value = String(Math.round(hz));
    if (document.activeElement !== $('melMelInput')) $('melMelInput').value = melVal.toFixed(0);

    $$('.mel-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === state.mel.preset));
    $$('.mel-scale').forEach((b) => b.classList.toggle('active', b.dataset.scale === state.mel.scale));

    renderMelBankSvg();
    renderMelSpectrogramCanvas();
  }

  function renderMelBankSvg() {
    const svg = $('melBankSvg');
    if (!svg) return;
    const W = 640, H = 220, padL = 40, padR = 14, padT = 16, padB = 30;
    const pw = W - padL - padR, ph = H - padT - padB;
    const fMax = 4000;
    const bank = E.buildMelFilterbank(state.mel.bands, 0, fMax, 512, 8000);
    const palette = ['#38bdf8', '#818cf8', '#34d399', '#fbbf24', '#f472b6', '#22d3ee', '#a78bfa'];

    const xOf = (f) => padL + (f / fMax) * pw;
    let body = `<line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="#334155"/>
                <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#1e293b" stroke-dasharray="3 3"/>`;

    [0, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000].forEach((f) => {
      const x = xOf(f);
      body += `<line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + ph}" stroke="#141c2b"/>`;
      body += `<text x="${x.toFixed(1)}" y="${H - 10}" fill="#64748b" font-size="9.5" text-anchor="middle" font-family="monospace">${f === 0 ? '0' : (f >= 1000 ? (f / 1000) + 'k' : f)}</text>`;
    });

    bank.filters.forEach((flt, i) => {
      const col = palette[i % palette.length];
      const x1 = xOf(flt.fLeft), x2 = xOf(flt.fCenter), x3 = xOf(flt.fRight);
      const yB = padT + ph, yT = padT + 4;
      body += `<polygon points="${x1.toFixed(1)},${yB} ${x2.toFixed(1)},${yT} ${x3.toFixed(1)},${yB}" fill="${col}" fill-opacity="0.11" stroke="${col}" stroke-width="1.5"/>`;
    });

    // Vertical marker for test Hz if inside [0, 4000]
    if (state.mel.hz <= fMax) {
      const mx = xOf(state.mel.hz);
      body += `<line x1="${mx.toFixed(1)}" y1="${padT}" x2="${mx.toFixed(1)}" y2="${padT + ph}" stroke="#f8fafc" stroke-width="1.2" stroke-dasharray="4 3"/>`;
    }

    body += `<text x="${padL - 6}" y="${padT + 8}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">1.0</text>
             <text x="${padL - 6}" y="${padT + ph + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">0.0</text>
             <text x="${padL + pw / 2}" y="${H - 0}" fill="#94a3b8" font-size="9.5" text-anchor="middle" font-family="monospace">Frequency (Hz) — dense below 1 kHz, wide above 2 kHz</text>`;
    svg.innerHTML = body;
  }

  function heatColor(norm) {
    const v = E.clamp(norm, 0, 1);
    // Deep navy -> purple -> magenta -> amber -> white-yellow (magma-inspired)
    if (v < 0.25) {
      const t = v / 0.25;
      return [Math.round(7 + t * 54), Math.round(10 + t * 8), Math.round(18 + t * 92)];
    }
    if (v < 0.55) {
      const t = (v - 0.25) / 0.30;
      return [Math.round(61 + t * 135), Math.round(18 + t * 34), Math.round(110 + t * 28)];
    }
    if (v < 0.82) {
      const t = (v - 0.55) / 0.27;
      return [Math.round(196 + t * 54), Math.round(52 + t * 138), Math.round(138 - t * 92)];
    }
    const t = (v - 0.82) / 0.18;
    return [Math.round(250 + t * 5), Math.round(190 + t * 62), Math.round(46 + t * 175)];
  }

  function renderMelSpectrogramCanvas() {
    const canvas = $('melCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const sig = E.generateSpectrogramSignal(state.mel.preset, 8000, 1.2);
    const stft = E.computeSpectrogram(sig.samples, sig.sampleRate, 512, 128);
    const frames = stft.frames;
    const nBins = stft.nBins;
    const nyq = stft.nyquist;
    const melMax = E.hzToMel(nyq);

    const img = ctx.createImageData(W, H);
    const data = img.data;
    const useMel = state.mel.scale === 'mel';

    for (let y = 0; y < H; y++) {
      const frac = 1 - y / (H - 1); // bottom = 0 Hz, top = nyquist
      const f = useMel ? E.melToHz(frac * melMax) : frac * nyq;
      const bin = E.clamp(Math.round((f / nyq) * (nBins - 1)), 0, nBins - 1);
      for (let x = 0; x < W; x++) {
        const fi = E.clamp(Math.floor((x / W) * frames.length), 0, frames.length - 1);
        const db = frames[fi][bin];
        const norm = E.clamp((db + 64) / 60, 0, 1);
        const [r, g, b] = heatColor(norm);
        const idx = (y * W + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle axis ticks overlay
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    const ticks = useMel ? [100, 300, 700, 1500, 3000, 3900] : [500, 1000, 2000, 3000, 3800];
    ticks.forEach((f) => {
      const frac = useMel ? E.hzToMel(f) / melMax : f / nyq;
      const y = H - 1 - frac * (H - 1);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.fillRect(0, y, W, 1);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
      ctx.fillText(f >= 1000 ? (f / 1000).toFixed(1) + 'k' : f + 'Hz', 6, Math.max(11, y - 3));
    });
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(W - 96, 6, 90, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(useMel ? 'MEL Y-AXIS' : 'LINEAR HZ', W - 89, 18);
  }

  /* --------------------------------------------------------------------------
     LAB 4: PITCH DETECTION (AUTOCORRELATION)
     -------------------------------------------------------------------------- */
  function renderPitch() {
    const p = state.pitch;
    const fs = 16000;
    const sig = E.synthPitchTestSignal(p.mode, p.freq, fs, 1024, p.noise);
    const det = E.detectPitchAutocorr(sig, fs, 60, 1000);
    const errPct = Math.abs((det.freqHz - p.freq) / p.freq) * 100;

    $('pitTargetLbl').textContent = p.freq.toFixed(1) + ' Hz';
    $('pitEstLbl').textContent = det.freqHz.toFixed(1) + ' Hz';
    $('pitErrLbl').textContent = 'Error: ' + errPct.toFixed(2) + '%';
    $('pitNoteLbl').textContent = det.noteName + ' (' + det.midi + ')';
    $('pitCentsLbl').textContent = fmtSigned(det.cents, 1) + ' cents';
    $('pitLagLbl').textContent = det.refinedLag.toFixed(1) + ' smp';
    $('pitConfLbl').textContent = det.confidence.toFixed(2);
    $('pitFreqVal').textContent = Math.round(p.freq) + ' Hz';
    $('pitNoiseVal').textContent = p.noise.toFixed(2);

    $$('.pit-mode').forEach((b) => b.classList.toggle('active', b.dataset.mode === p.mode));

    // Autocorrelation SVG
    const acSvg = $('pitAcSvg');
    const W = 700, H = 220, padL = 42, padR = 14, padT = 16, padB = 26;
    const pw = W - padL - padR, ph = H - padT - padB;
    const r = det.autocorr;
    const midY = padT + ph / 2;
    const xOf = (lag) => padL + (lag / (r.length - 1)) * pw;
    const yOf = (val) => midY - E.clamp(val, -1, 1) * (ph * 0.46);

    let path = '';
    for (let i = 0; i < r.length; i++) {
      path += (i === 0 ? 'M' : 'L') + xOf(i).toFixed(1) + ',' + yOf(r[i]).toFixed(1);
    }
    const px = xOf(det.refinedLag);
    const py = yOf(det.confidence);
    acSvg.innerHTML = `
      <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#1e293b" stroke-dasharray="3 3"/>
      <line x1="${padL}" y1="${midY}" x2="${W - padR}" y2="${midY}" stroke="#334155"/>
      <line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="#1e293b" stroke-dasharray="3 3"/>
      <line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + ph}" stroke="#34d399" stroke-width="1.6" stroke-dasharray="4 3"/>
      <path d="${path}" fill="none" stroke="#818cf8" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="#34d399" stroke="#0b0f17" stroke-width="1.5"/>
      <text x="${Math.min(W - 95, px + 8).toFixed(1)}" y="${Math.max(padT + 14, py - 6).toFixed(1)}" fill="#6ee7b7" font-size="10.5" font-family="monospace">τ* = ${det.refinedLag.toFixed(1)} (${det.freqHz.toFixed(1)} Hz)</text>
      <text x="${padL - 6}" y="${padT + 5}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">+1.0</text>
      <text x="${padL - 6}" y="${midY + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">0.0</text>
      <text x="${padL - 6}" y="${padT + ph + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">−1.0</text>
      <text x="${padL + pw / 2}" y="${H - 6}" fill="#94a3b8" font-size="9.5" text-anchor="middle" font-family="monospace">Lag τ (samples @ 16 kHz)</text>`;

    // Waveform preview SVG
    const wSvg = $('pitWaveSvg');
    const wW = 700, wH = 95, wMid = wH / 2;
    const count = Math.min(256, sig.length);
    let maxA = 0.01;
    for (let i = 0; i < count; i++) maxA = Math.max(maxA, Math.abs(sig[i]));
    let wp = '';
    for (let i = 0; i < count; i++) {
      const x = 10 + (i / (count - 1)) * (wW - 20);
      const y = wMid - (sig[i] / maxA) * (wH * 0.40);
      wp += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
    }
    wSvg.innerHTML = `<line x1="10" y1="${wMid}" x2="${wW - 10}" y2="${wMid}" stroke="#1e293b"/>
      <path d="${wp}" fill="none" stroke="#38bdf8" stroke-width="1.5"/>`;
  }

  /* --------------------------------------------------------------------------
     LAB 5: DYNAMICS COMPRESSOR, LIMITER & SOFT CLIP
     -------------------------------------------------------------------------- */
  function renderComp() {
    const c = state.comp;
    const effRatio = c.limiter ? Infinity : c.ratio;
    const params = {
      thresholdDb: c.thresh,
      ratio: effRatio,
      kneeDb: c.knee,
      makeupDb: c.makeup,
      softClip: c.softClip
    };

    $('cmpThreshVal').textContent = fmtMinus(c.thresh, 0) + ' dB';
    $('cmpRatioVal').textContent = c.limiter ? '∞:1' : c.ratio.toFixed(1) + ':1';
    $('cmpKneeVal').textContent = c.knee + ' dB';
    $('cmpMakeupVal').textContent = fmtSigned(c.makeup, 1) + ' dB';
    $('cmpRatio').disabled = c.limiter;

    const wave = E.generateTransientTestWave(360);
    const res = E.compressWaveform(wave, params);

    $('cmpInLbl').textContent = fmtMinus(res.peakInDb, 1) + ' / ' + fmtMinus(res.rmsInDb, 1) + ' dB';
    $('cmpOutLbl').textContent = fmtMinus(res.peakOutDb, 1) + ' / ' + fmtMinus(res.rmsOutDb, 1) + ' dB';
    $('cmpGrLbl').textContent = '−' + res.maxGRDb.toFixed(1) + ' dB';
    $('cmpCrestLbl').textContent = res.crestInDb.toFixed(1) + ' → ' + res.crestOutDb.toFixed(1) + ' dB';

    // Static transfer curve SVG
    const svg = $('cmpCurveSvg');
    const W = 380, H = 260, padL = 42, padR = 16, padT = 16, padB = 30;
    const pw = W - padL - padR, ph = H - padT - padB;
    const dbMin = -60, dbMax = 0;
    const xOf = (db) => padL + ((db - dbMin) / (dbMax - dbMin)) * pw;
    const yOf = (db) => padT + (1 - (E.clamp(db, dbMin, dbMax) - dbMin) / (dbMax - dbMin)) * ph;

    let grid = '';
    [-60, -48, -36, -24, -12, 0].forEach((db) => {
      const gx = xOf(db), gy = yOf(db);
      grid += `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${padT + ph}" stroke="#141c2b"/>`;
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#141c2b"/>`;
      grid += `<text x="${gx.toFixed(1)}" y="${H - 12}" fill="#64748b" font-size="9" text-anchor="middle" font-family="monospace">${db}</text>`;
      grid += `<text x="${padL - 5}" y="${gy + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">${db}</text>`;
    });

    let curvePath = '';
    let noMakeupPath = '';
    for (let db = -60; db <= 0; db += 1) {
      const tr = E.evalCompressorTransfer(db, params);
      const yWith = c.softClip ? E.linToDb(Math.tanh(E.dbToLin(tr.outputDb)), -60) : tr.outputDb;
      curvePath += (db === -60 ? 'M' : 'L') + xOf(db).toFixed(1) + ',' + yOf(yWith).toFixed(1);
      noMakeupPath += (db === -60 ? 'M' : 'L') + xOf(db).toFixed(1) + ',' + yOf(tr.outNoMakeupDb).toFixed(1);
    }

    const tx = xOf(c.thresh);
    svg.innerHTML = grid +
      `<line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT}" stroke="#475569" stroke-dasharray="4 3"/>` +
      `<line x1="${tx.toFixed(1)}" y1="${padT}" x2="${tx.toFixed(1)}" y2="${padT + ph}" stroke="#fbbf24" stroke-dasharray="3 3" stroke-opacity="0.7"/>` +
      `<path d="${noMakeupPath}" fill="none" stroke="#818cf8" stroke-width="1.4" stroke-dasharray="3 2" opacity="0.75"/>` +
      `<path d="${curvePath}" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<text x="${Math.min(W - 44, tx + 4).toFixed(1)}" y="${padT + 12}" fill="#fde68a" font-size="9" font-family="monospace">T=${c.thresh}</text>
       <text x="${padL + pw / 2}" y="${H - 1}" fill="#94a3b8" font-size="9" text-anchor="middle" font-family="monospace">Input Level (dBFS)</text>`;

    // Before vs After Waveform SVG
    const wSvg = $('cmpWaveSvg');
    const wMid = padT + ph / 2;
    const toPath = (arr) => {
      let d = '';
      for (let i = 0; i < arr.length; i++) {
        const x = padL + (i / (arr.length - 1)) * pw;
        const y = wMid - E.clamp(arr[i], -1.1, 1.1) * (ph * 0.44);
        d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
      }
      return d;
    };
    const thrLin = E.dbToLin(c.thresh);
    const thrTop = wMid - thrLin * (ph * 0.44);
    const thrBot = wMid + thrLin * (ph * 0.44);
    wSvg.innerHTML = `
      <line x1="${padL}" y1="${wMid}" x2="${W - padR}" y2="${wMid}" stroke="#334155"/>
      <line x1="${padL}" y1="${thrTop.toFixed(1)}" x2="${W - padR}" y2="${thrTop.toFixed(1)}" stroke="#fbbf24" stroke-dasharray="3 3" opacity="0.6"/>
      <line x1="${padL}" y1="${thrBot.toFixed(1)}" x2="${W - padR}" y2="${thrBot.toFixed(1)}" stroke="#fbbf24" stroke-dasharray="3 3" opacity="0.6"/>
      <path d="${toPath(wave)}" fill="none" stroke="#64748b" stroke-width="1.3" opacity="0.85"/>
      <path d="${toPath(res.out)}" fill="none" stroke="#34d399" stroke-width="1.9"/>
      <text x="${padL - 5}" y="${padT + 8}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">0 dB</text>
      <text x="${padL - 5}" y="${wMid + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">−∞</text>
      <text x="${padL + pw / 2}" y="${H - 8}" fill="#94a3b8" font-size="9" text-anchor="middle" font-family="monospace">Transient Envelope — Dry vs Compressed</text>`;
  }

  /* --------------------------------------------------------------------------
     LAB 6: PARAMETRIC EQ (RBJ BIQUAD) & STEREO DELAY
     -------------------------------------------------------------------------- */
  function renderEQ() {
    const q = state.eq;
    const fs = 48000;
    $('eqLowOut').textContent = fmtSigned(q.lowGain, 1) + ' dB';
    $('eqMidOut').textContent = fmtSigned(q.midGain, 1) + ' dB';
    $('eqMidSub').textContent = Math.round(q.midFreq) + ' Hz · Q ' + q.midQ.toFixed(1);
    $('eqHighOut').textContent = fmtSigned(q.highGain, 1) + ' dB';
    $('dlyMsOut').textContent = Math.round(q.dlyMs) + ' ms';

    $('eqLowGainVal').textContent = fmtSigned(q.lowGain, 1) + ' dB';
    $('eqMidFreqVal').textContent = Math.round(q.midFreq) + ' Hz';
    $('eqMidGainVal').textContent = fmtSigned(q.midGain, 1) + ' dB';
    $('eqMidQVal').textContent = q.midQ.toFixed(1);
    $('eqHighGainVal').textContent = fmtSigned(q.highGain, 1) + ' dB';
    $('dlyMsVal').textContent = Math.round(q.dlyMs) + ' ms';
    $('dlyFbVal').textContent = Math.round(q.dlyFb * 100) + '%';
    $('dlyWetVal').textContent = Math.round(q.dlyWet * 100) + '%';

    const dly = E.computeDelayImpulseTaps(q.dlyMs, q.dlyFb, q.dlyWet, 10);
    $('dlyRt60Out').textContent = dly.rt60Ms > 0 ? (dly.rt60Ms / 1000).toFixed(2) + ' s' : '0.00 s';

    // EQ magnitude response SVG
    const eqSvg = $('eqCurveSvg');
    const W = 420, H = 230, padL = 38, padR = 14, padT = 14, padB = 26;
    const pw = W - padL - padR, ph = H - padT - padB;
    const fMin = 20, fMax = 20000;
    const logMin = Math.log10(fMin), logMax = Math.log10(fMax);
    const xOf = (f) => padL + ((Math.log10(f) - logMin) / (logMax - logMin)) * pw;
    const yOf = (db) => padT + (1 - (E.clamp(db, -18, 18) + 18) / 36) * ph;

    let grid = '';
    [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].forEach((f) => {
      const gx = xOf(f);
      grid += `<line x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${padT + ph}" stroke="#141c2b"/>`;
      grid += `<text x="${gx.toFixed(1)}" y="${H - 9}" fill="#64748b" font-size="8.8" text-anchor="middle" font-family="monospace">${f >= 1000 ? (f / 1000) + 'k' : f}</text>`;
    });
    [-18, -12, -6, 0, 6, 12, 18].forEach((db) => {
      const gy = yOf(db);
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="${db === 0 ? '#334155' : '#141c2b'}"/>`;
      grid += `<text x="${padL - 5}" y="${gy + 3}" fill="#64748b" font-size="8.8" text-anchor="end" font-family="monospace">${db > 0 ? '+' + db : db}</text>`;
    });

    const freqs = [];
    for (let i = 0; i <= 140; i++) {
      freqs.push(Math.pow(10, logMin + (i / 140) * (logMax - logMin)));
    }
    const resp = E.evalThreeBandEQ(freqs, fs, {
      lowFreq: 180,
      lowGainDb: q.lowGain,
      midFreq: q.midFreq,
      midGainDb: q.midGain,
      midQ: q.midQ,
      highFreq: 4800,
      highGainDb: q.highGain
    });

    const buildPath = (key) => resp.map((pt, i) => (i === 0 ? 'M' : 'L') + xOf(pt.f).toFixed(1) + ',' + yOf(pt[key]).toFixed(1)).join('');
    eqSvg.innerHTML = grid +
      `<path d="${buildPath('lowDb')}" fill="none" stroke="#818cf8" stroke-width="1.2" opacity="0.55" stroke-dasharray="3 2"/>` +
      `<path d="${buildPath('midDb')}" fill="none" stroke="#fbbf24" stroke-width="1.2" opacity="0.55" stroke-dasharray="3 2"/>` +
      `<path d="${buildPath('highDb')}" fill="none" stroke="#34d399" stroke-width="1.2" opacity="0.55" stroke-dasharray="3 2"/>` +
      `<path d="${buildPath('totalDb')}" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linejoin="round"/>`;

    // Delay stem plot SVG
    const dSvg = $('dlyStemSvg');
    const maxT = Math.max(1000, dly.taps[dly.taps.length - 1].timeMs * 1.05);
    const dxOf = (ms) => padL + (ms / maxT) * pw;
    const dyOf = (amp) => padT + (1 - E.clamp(amp, 0, 1)) * ph;

    let stems = `<line x1="${padL}" y1="${padT + ph}" x2="${W - padR}" y2="${padT + ph}" stroke="#334155"/>
                 <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#141c2b" stroke-dasharray="3 3"/>`;
    dly.taps.forEach((tap, idx) => {
      const x = dxOf(tap.timeMs);
      const y = dyOf(tap.amp);
      const col = idx === 0 ? '#f8fafc' : '#38bdf8';
      stems += `<line x1="${x.toFixed(1)}" y1="${padT + ph}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="${idx === 0 ? 3.2 : 2.2}"/>`;
      stems += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${idx === 0 ? 4 : 3.2}" fill="${idx === 0 ? '#34d399' : '#818cf8'}"/>`;
      if (idx <= 3) {
        stems += `<text x="${x.toFixed(1)}" y="${Math.max(padT + 10, y - 7).toFixed(1)}" fill="#94a3b8" font-size="8.5" text-anchor="middle" font-family="monospace">${idx === 0 ? 'Dry' : (tap.amp * 100).toFixed(0) + '%'}</text>`;
      }
    });
    stems += `<text x="${padL - 5}" y="${padT + 6}" fill="#64748b" font-size="8.8" text-anchor="end" font-family="monospace">1.0</text>
              <text x="${padL - 5}" y="${padT + ph + 3}" fill="#64748b" font-size="8.8" text-anchor="end" font-family="monospace">0.0</text>
              <text x="${padL + pw / 2}" y="${H - 8}" fill="#94a3b8" font-size="9" text-anchor="middle" font-family="monospace">Time (0 – ${Math.round(maxT)} ms) · RT60 = ${(dly.rt60Ms / 1000).toFixed(2)}s</text>`;
    dSvg.innerHTML = stems;
  }

  function playEQDemo(wet) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const q = state.eq;

    // Build a short punchy pluck chord so EQ & delay are clearly audible
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.32, now);
    master.connect(ctx.destination);

    let entry = master;
    if (wet) {
      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 180;
      low.gain.value = q.lowGain;

      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = q.midFreq;
      mid.Q.value = q.midQ;
      mid.gain.value = q.midGain;

      const high = ctx.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 4800;
      high.gain.value = q.highGain;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 1 - q.dlyWet * 0.35;
      const wetGain = ctx.createGain();
      wetGain.gain.value = q.dlyWet;

      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = E.clamp(q.dlyMs / 1000, 0.04, 0.9);
      const fb = ctx.createGain();
      fb.gain.value = E.clamp(q.dlyFb, 0, 0.85);

      low.connect(mid);
      mid.connect(high);
      high.connect(dryGain);
      dryGain.connect(master);

      high.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wetGain);
      wetGain.connect(master);
      entry = low;
    }

    [60, 64, 67, 71].forEach((m, idx) => {
      const t0 = now + idx * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(E.midiToFreq(m), t0);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.28, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      osc.connect(env);
      env.connect(entry);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
    showToast(wet ? 'Playing EQ + Delay wet demo' : 'Playing dry reference chord', 'ok');
  }

  /* --------------------------------------------------------------------------
     LAB 7: BIT DEPTH, SAMPLE RATE & BITCRUSHER
     -------------------------------------------------------------------------- */
  function renderCrush() {
    const cr = state.crush;
    const pcm = E.computePCMMetrics(cr.pcmFs, cr.pcmBits, cr.pcmCh, 60);
    const levels = Math.pow(2, cr.bits);
    const dr = 6.02 * cr.bits + 1.76;

    const N = 160;
    const clean = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      clean[i] = 0.92 * Math.sin(Math.PI * 2 * 2 * (i / (N - 1)));
    }
    const crushed = E.bitcrushSignal(clean, cr.bits, cr.down, cr.dither);

    $('bitLevelsOut').textContent = levels.toLocaleString('en-US');
    $('bitDrOut').textContent = dr.toFixed(2) + ' dB';
    $('bitRateOut').textContent = pcm.bitrateBps.toLocaleString('en-US') + ' bps';
    $('bitRateSub').textContent = (cr.pcmFs / 1000) + 'kHz · ' + cr.pcmBits + 'b · ' + cr.pcmCh + 'ch';
    $('bitSizeOut').textContent = pcm.mbPerMin.toFixed(2) + ' MB/min';
    $('bitSnrOut').textContent = crushed.measuredSnrDb.toFixed(1) + ' dB';
    $('bitDepthVal').textContent = cr.bits + ' bit';
    $('bitDownVal').textContent = cr.down + '×';

    const svg = $('bitSvg');
    const W = 700, H = 250, padL = 42, padR = 16, padT = 16, padB = 26;
    const pw = W - padL - padR, ph = H - padT - padB;
    const midY = padT + ph / 2;
    const xOf = (i) => padL + (i / (N - 1)) * pw;
    const yOf = (v) => midY - E.clamp(v, -1.05, 1.05) * (ph * 0.44);

    let origPath = '';
    let stepPath = '';
    for (let i = 0; i < N; i++) {
      const x = xOf(i);
      origPath += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + yOf(clean[i]).toFixed(1);
      if (i === 0) {
        stepPath = 'M' + x.toFixed(1) + ',' + yOf(crushed.out[i]).toFixed(1);
      } else {
        stepPath += 'H' + x.toFixed(1) + 'V' + yOf(crushed.out[i]).toFixed(1);
      }
    }

    // Quantization guide lines (skip if > 32 levels)
    let guides = '';
    if (levels <= 16) {
      for (let k = 0; k < levels; k++) {
        const val = -1 + (k / Math.max(1, levels - 1)) * 2;
        guides += `<line x1="${padL}" y1="${yOf(val).toFixed(1)}" x2="${W - padR}" y2="${yOf(val).toFixed(1)}" stroke="#141c2b"/>`;
      }
    }

    svg.innerHTML = guides +
      `<line x1="${padL}" y1="${midY}" x2="${W - padR}" y2="${midY}" stroke="#334155"/>
       <path d="${origPath}" fill="none" stroke="#475569" stroke-width="1.8" stroke-dasharray="4 3"/>
       <path d="${stepPath}" fill="none" stroke="#fbbf24" stroke-width="2.3"/>
       <text x="${padL - 6}" y="${padT + 8}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">+1.0</text>
       <text x="${padL - 6}" y="${midY + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">0.0</text>
       <text x="${padL - 6}" y="${padT + ph + 3}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">−1.0</text>
       <text x="${padL + pw / 2}" y="${H - 6}" fill="#94a3b8" font-size="9.5" text-anchor="middle" font-family="monospace">${cr.bits}-bit (${levels} steps) · ${cr.down}× Hold · Dither ${cr.dither ? 'ON' : 'OFF'}</text>`;
  }

  /* --------------------------------------------------------------------------
     LAB 8: CODECS & LATENCY
     -------------------------------------------------------------------------- */
  function renderCodecs() {
    const cd = state.codecs;
    const lat = E.computeAudioLatency(cd.buf, cd.fs, cd.extra);
    $('latBufOut').textContent = lat.bufferSamples + ' smp';
    $('latFsSub').textContent = lat.sampleRate + ' Hz';
    $('latOneOut').textContent = lat.bufferMs.toFixed(2) + ' ms';
    $('latRtOut').textContent = lat.roundtripMs.toFixed(2) + ' ms';
    $('latFeelOut').textContent = lat.feel.split(' (')[0];
    $('latExtraVal').textContent = cd.extra.toFixed(1) + ' ms';
    $('codDurLbl').textContent = String(cd.dur);

    const maxBr = E.CODECS[0].bitrateKbps;
    $('codTableBody').innerHTML = E.CODECS.map((c) => {
      const sz = E.estimateCodecSizeMB(c.bitrateKbps, cd.dur);
      const pct = Math.max(4, (c.bitrateKbps / maxBr) * 100);
      return `<tr>
        <td><strong>${escHtml(c.name)}</strong></td>
        <td class="small muted">${escHtml(c.type)}</td>
        <td class="mono" style="min-width:120px">${Math.round(c.bitrateKbps)} kbps<div class="bar-track" style="margin-top:4px"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div></td>
        <td class="mono">${sz.toFixed(2)} MB</td>
        <td class="mono">${escHtml(c.ratio)}</td>
        <td class="mono">${escHtml(c.latency)}</td>
        <td class="small">${escHtml(c.useCase)}</td>
      </tr>`;
    }).join('');

    // Latency bar diagram SVG
    const svg = $('latSvg');
    const W = 320, H = 120, padL = 12, barY = 44, barH = 28;
    const total = Math.max(1, lat.roundtripMs);
    const availW = W - padL * 2;
    const wBuf = (lat.bufferMs / total) * availW;
    const wExt = (lat.extraMs / total) * availW;
    svg.innerHTML = `
      <text x="${padL}" y="24" fill="#94a3b8" font-size="10" font-family="monospace">Roundtrip Signal Path (${lat.roundtripMs.toFixed(2)} ms)</text>
      <rect x="${padL}" y="${barY}" width="${Math.max(4, wBuf).toFixed(1)}" height="${barH}" rx="3" fill="#38bdf8"/>
      <rect x="${(padL + wBuf).toFixed(1)}" y="${barY}" width="${Math.max(0, wExt).toFixed(1)}" height="${barH}" fill="#fbbf24"/>
      <rect x="${(padL + wBuf + wExt).toFixed(1)}" y="${barY}" width="${Math.max(4, wBuf).toFixed(1)}" height="${barH}" rx="3" fill="#818cf8"/>
      <text x="${(padL + wBuf / 2).toFixed(1)}" y="${barY + 18}" fill="#05131f" font-size="9" font-weight="700" text-anchor="middle" font-family="monospace">IN</text>
      <text x="${(padL + wBuf + wExt + wBuf / 2).toFixed(1)}" y="${barY + 18}" fill="#0f172a" font-size="9" font-weight="700" text-anchor="middle" font-family="monospace">OUT</text>
      <text x="${padL}" y="94" fill="#38bdf8" font-size="9" font-family="monospace">■ Input Buf ${lat.bufferMs.toFixed(2)}ms</text>
      <text x="${padL + 114}" y="94" fill="#fbbf24" font-size="9" font-family="monospace">■ ADC ${lat.extraMs.toFixed(1)}ms</text>
      <text x="${padL + 206}" y="94" fill="#818cf8" font-size="9" font-family="monospace">■ Out Buf ${lat.bufferMs.toFixed(2)}ms</text>
      <text x="${padL}" y="110" fill="#64748b" font-size="8.8" font-family="monospace">${escHtml(lat.feel)}</text>`;
  }

  /* --------------------------------------------------------------------------
     MODALS: TUTORIAL (18 LESSONS), REFERENCE & COMMAND PALETTE
     -------------------------------------------------------------------------- */
  function openModal(id) {
    closeAllModals();
    const el = $(id);
    if (el) el.classList.remove('hidden');
  }

  function closeAllModals() {
    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      const el = $(id);
      if (el) el.classList.add('hidden');
    });
  }

  function openTutorial(idx) {
    if (idx !== undefined && idx >= 0 && idx < TUT.length) state.tut.idx = idx;
    renderTutorial();
    openModal('tutModal');
  }

  function renderTutorial() {
    const done = state.tut.done;
    const total = TUT.length || 1;
    const doneCount = done.size;
    const pct = Math.round((doneCount / total) * 100);
    $('tutProgress').textContent = (state.tut.idx + 1) + ' / ' + total;
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = doneCount + '/' + total + ' (' + pct + '%)';

    $('tutSidebar').innerHTML = TUT.map((l, i) => {
      const isActive = i === state.tut.idx;
      const isDone = done.has(l.id);
      return `<button class="tut-nav-item${isActive ? ' active' : ''}" data-idx="${i}">
        <div>
          <div class="tut-nav-title">${escHtml(l.title)}${isDone ? '<span class="tut-done-dot">✓</span>' : ''}</div>
          <div class="tut-nav-badge">${escHtml(l.level)} · ${escHtml(l.est)}</div>
        </div>
      </button>`;
    }).join('');

    $$('#tutSidebar .tut-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tut.idx = Number(btn.dataset.idx);
        renderTutorial();
      });
    });

    const cur = TUT[state.tut.idx];
    if (!cur) return;
    const isDone = done.has(cur.id);
    $('tutContent').innerHTML = `
      <div class="row-gap">
        <span class="tag">${escHtml(cur.level)}</span>
        <span class="tag purple">${escHtml(cur.est)}</span>
      </div>
      <h3>${escHtml(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <button id="btnTutLiveLab" class="btn btn-accent btn-sm">▶ ${escHtml(cur.labLabel || 'Open Live Lab')}</button>
        <button id="btnTutMarkDone" class="btn ${isDone ? 'btn-ghost' : 'btn-ok'} btn-sm">${isDone ? '✓ Completed' : 'Mark Lesson Complete'}</button>
      </div>`;

    const liveBtn = $('btnTutLiveLab');
    if (liveBtn) {
      liveBtn.addEventListener('click', () => {
        closeAllModals();
        switchView(cur.labView || 'synth');
        showToast('Opened ' + (VIEW_META[cur.labView]?.title || 'Lab'), 'ok');
      });
    }
    const markBtn = $('btnTutMarkDone');
    if (markBtn) {
      markBtn.addEventListener('click', () => {
        if (done.has(cur.id)) done.delete(cur.id);
        else done.add(cur.id);
        saveTutDone();
        renderTutorial();
      });
    }

    $('btnTutPrev').disabled = state.tut.idx <= 0;
    $('btnTutNext').disabled = state.tut.idx >= total - 1;
  }

  function openRef() {
    renderRefCats();
    renderRefBody();
    openModal('refModal');
    setTimeout(() => {
      const inp = $('refSearch');
      if (inp) inp.focus({ preventScroll: true });
    }, 30);
  }

  function renderRefCats() {
    const cats = ['All'].concat(Array.from(new Set(REF.map((r) => r.cat))));
    $('refCats').innerHTML = cats.map((c) =>
      `<button class="btn btn-seg btn-sm ref-cat${state.refCat === c ? ' active' : ''}" data-cat="${escHtml(c)}">${escHtml(c)}</button>`
    ).join('');
    $$('#refCats .ref-cat').forEach((b) => {
      b.addEventListener('click', () => {
        state.refCat = b.dataset.cat;
        renderRefCats();
        renderRefBody();
      });
    });
  }

  function renderRefBody() {
    const q = ($('refSearch').value || '').trim().toLowerCase();
    const filtered = REF.filter((r) => {
      if (state.refCat !== 'All' && r.cat !== state.refCat) return false;
      if (!q) return true;
      return (r.title + ' ' + r.cat + ' ' + r.code + ' ' + r.notes).toLowerCase().includes(q);
    });
    if (!filtered.length) {
      $('refBody').innerHTML = '<div class="muted small">No reference cards match "' + escHtml(q) + '".</div>';
      return;
    }
    const grouped = {};
    filtered.forEach((r) => {
      (grouped[r.cat] = grouped[r.cat] || []).push(r);
    });
    $('refBody').innerHTML = Object.entries(grouped).map(([cat, items]) => `
      <div>
        <div class="ref-section-title">${escHtml(cat)}</div>
        ${items.map((it) => `
          <div class="card" style="margin-bottom:8px">
            <div class="card-head"><span>${escHtml(it.title)}</span></div>
            <div class="card-body">
              <pre style="margin:0 0 6px;background:#070a0f;border:1px solid var(--border);border-radius:6px;padding:8px 10px;font-family:var(--font-mono);font-size:11.8px;color:#e2e8f0;overflow-x:auto">${escHtml(it.code)}</pre>
              <div class="small muted">${escHtml(it.notes)}</div>
            </div>
          </div>`).join('')}
      </div>`).join('');
  }

  function buildPaletteItems() {
    const items = [];
    VIEWS.forEach((v, i) => {
      items.push({
        cat: 'Lab ' + (i + 1),
        title: VIEW_META[v].title + ' — ' + VIEW_META[v].sub,
        run: () => switchView(v)
      });
    });
    TUT.forEach((l, i) => {
      items.push({
        cat: 'Tutorial · ' + l.level,
        title: l.title,
        run: () => openTutorial(i)
      });
    });
    REF.forEach((r) => {
      items.push({
        cat: 'Ref · ' + r.cat,
        title: r.title,
        run: () => {
          state.refCat = 'All';
          $('refSearch').value = r.title.split(' ')[0];
          openRef();
        }
      });
    });
    return items;
  }

  function openPalette() {
    $('palInput').value = '';
    state.palSel = 0;
    renderPaletteList();
    openModal('palModal');
    setTimeout(() => {
      const inp = $('palInput');
      if (inp) inp.focus({ preventScroll: true });
    }, 20);
  }

  function renderPaletteList() {
    const q = ($('palInput').value || '').trim().toLowerCase();
    const all = buildPaletteItems();
    const list = q ? all.filter((it) => (it.title + ' ' + it.cat).toLowerCase().includes(q)) : all;
    state.palItems = list.slice(0, 24);
    if (state.palSel >= state.palItems.length) state.palSel = Math.max(0, state.palItems.length - 1);
    $('palList').innerHTML = state.palItems.map((it, i) => `
      <button class="pal-item${i === state.palSel ? ' active' : ''}" data-i="${i}">
        <span>${escHtml(it.title)}</span>
        <span class="pal-cat">${escHtml(it.cat)}</span>
      </button>`).join('') || '<div class="muted small" style="padding:10px">No matches</div>';
    $$('#palList .pal-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.palItems[Number(btn.dataset.i)];
        closeAllModals();
        if (item) item.run();
      });
    });
  }

  /* --------------------------------------------------------------------------
     EVENT WIRING
     -------------------------------------------------------------------------- */
  function bindEvents() {
    // Topbar & Sidebar
    $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('collapsed'));
    $('btnMute').addEventListener('click', () => {
      state.muted = !state.muted;
      if (state.muted) stopAllVoices();
      updateAudioPill();
      showToast(state.muted ? 'Audio output muted' : 'Audio output enabled', state.muted ? 'warn' : 'ok');
    });
    $('btnPalette').addEventListener('click', openPalette);
    $('btnRef').addEventListener('click', openRef);
    $('btnTutorial').addEventListener('click', () => openTutorial());

    $$('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Lab 1: Synth
    $$('.syn-wave').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.synth.wave = btn.dataset.wave;
        syncSynthSlidersFromState();
        updateSynthKPIs();
        renderSynthScope();
      });
    });
    $$('.syn-env-pre').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pre = ENV_PRESETS[btn.dataset.pre];
        if (!pre) return;
        Object.assign(state.synth, pre);
        syncSynthSlidersFromState();
        updateSynthKPIs();
        renderSynthScope();
        renderSynthADSR();
        playSynthNote(state.synth.midi, 0.45);
      });
    });
    $('btnSynDemo').addEventListener('click', () => playSynthNote(state.synth.midi, 0.55));

    const bindRange = (id, handler) => {
      const el = $(id);
      if (el) el.addEventListener('input', () => handler(Number(el.value)));
    };
    bindRange('synAttack', (v) => { state.synth.attack = v; updateSynthKPIs(); renderSynthADSR(); });
    bindRange('synDecay', (v) => { state.synth.decay = v; updateSynthKPIs(); renderSynthADSR(); });
    bindRange('synSustain', (v) => { state.synth.sustain = v; updateSynthKPIs(); renderSynthADSR(); });
    bindRange('synRelease', (v) => { state.synth.release = v; updateSynthKPIs(); renderSynthADSR(); });
    bindRange('synCutoff', (v) => { state.synth.cutoff = v; updateSynthKPIs(); renderSynthScope(); });
    bindRange('synQ', (v) => { state.synth.q = v; updateSynthKPIs(); renderSynthScope(); });
    bindRange('synVol', (v) => { state.synth.vol = v; updateSynthKPIs(); });

    // Lab 2: Theory
    $('thMidiInput').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (!Number.isFinite(v)) return;
      state.theory.rootMidi = E.clamp(Math.round(v), 21, 108);
      renderTheory();
    });
    $('thFreqInput').addEventListener('input', (e) => {
      const f = Number(e.target.value);
      if (!Number.isFinite(f) || f <= 0) return;
      state.theory.rootMidi = E.clamp(E.freqToMidi(f).midi, 21, 108);
      renderTheory();
    });
    $('thPattern').addEventListener('change', (e) => {
      state.theory.pattern = e.target.value;
      renderTheory();
    });
    $('btnThA4').addEventListener('click', () => { state.theory.rootMidi = 69; renderTheory(); playSynthNote(69, 0.45); });
    $('btnThC4').addEventListener('click', () => { state.theory.rootMidi = 60; renderTheory(); playSynthNote(60, 0.45); });
    $('btnPlayChord').addEventListener('click', () => playTheoryPattern(false));
    $('btnPlayArp').addEventListener('click', () => playTheoryPattern(true));

    // Lab 3: Mel & Spectrogram
    $$('.mel-preset').forEach((b) => b.addEventListener('click', () => { state.mel.preset = b.dataset.preset; renderMel(); }));
    $$('.mel-scale').forEach((b) => b.addEventListener('click', () => { state.mel.scale = b.dataset.scale; renderMel(); }));
    bindRange('melBands', (v) => { state.mel.bands = v; renderMel(); });
    $('melHzInput').addEventListener('input', (e) => {
      state.mel.hz = E.clamp(Number(e.target.value) || 0, 0, 20000);
      renderMel();
    });
    $('melMelInput').addEventListener('input', (e) => {
      const m = E.clamp(Number(e.target.value) || 0, 0, 4000);
      state.mel.hz = E.melToHz(m);
      renderMel();
    });
    $('btnMelPlay').addEventListener('click', () => {
      const sig = E.generateSpectrogramSignal(state.mel.preset, 8000, 1.2);
      playBufferSamples(sig.samples, sig.sampleRate, 0.5);
      showToast('Auditioning ' + state.mel.preset + ' spectrogram signal', 'ok');
    });

    // Lab 4: Pitch
    $$('.pit-mode').forEach((b) => b.addEventListener('click', () => { state.pitch.mode = b.dataset.mode; renderPitch(); }));
    $$('.pit-pre').forEach((b) => b.addEventListener('click', () => {
      state.pitch.freq = Number(b.dataset.f);
      $('pitFreq').value = state.pitch.freq;
      renderPitch();
    }));
    bindRange('pitFreq', (v) => { state.pitch.freq = v; renderPitch(); });
    bindRange('pitNoise', (v) => { state.pitch.noise = v; renderPitch(); });
    $('btnPitPlay').addEventListener('click', () => {
      const sig = E.synthPitchTestSignal(state.pitch.mode, state.pitch.freq, 16000, 9600, state.pitch.noise * 0.4);
      playBufferSamples(sig, 16000, 0.35);
    });

    // Lab 5: Compressor
    $$('.cmp-pre').forEach((b) => {
      b.addEventListener('click', () => {
        state.comp.thresh = Number(b.dataset.t);
        const r = Number(b.dataset.r);
        state.comp.limiter = r >= 100;
        if (!state.comp.limiter) state.comp.ratio = r;
        state.comp.knee = Number(b.dataset.k);
        state.comp.makeup = Number(b.dataset.m);
        $('cmpThresh').value = state.comp.thresh;
        $('cmpRatio').value = state.comp.ratio;
        $('cmpKnee').value = state.comp.knee;
        $('cmpMakeup').value = state.comp.makeup;
        $('cmpLimiter').checked = state.comp.limiter;
        renderComp();
      });
    });
    bindRange('cmpThresh', (v) => { state.comp.thresh = v; renderComp(); });
    bindRange('cmpRatio', (v) => { state.comp.ratio = v; renderComp(); });
    bindRange('cmpKnee', (v) => { state.comp.knee = v; renderComp(); });
    bindRange('cmpMakeup', (v) => { state.comp.makeup = v; renderComp(); });
    $('cmpSoftClip').addEventListener('change', (e) => { state.comp.softClip = e.target.checked; renderComp(); });
    $('cmpLimiter').addEventListener('change', (e) => { state.comp.limiter = e.target.checked; renderComp(); });

    // Lab 6: EQ & Delay
    bindRange('eqLowGain', (v) => { state.eq.lowGain = v; renderEQ(); });
    bindRange('eqMidFreq', (v) => { state.eq.midFreq = v; renderEQ(); });
    bindRange('eqMidGain', (v) => { state.eq.midGain = v; renderEQ(); });
    bindRange('eqMidQ', (v) => { state.eq.midQ = v; renderEQ(); });
    bindRange('eqHighGain', (v) => { state.eq.highGain = v; renderEQ(); });
    bindRange('dlyMs', (v) => { state.eq.dlyMs = v; renderEQ(); });
    bindRange('dlyFb', (v) => { state.eq.dlyFb = v; renderEQ(); });
    bindRange('dlyWet', (v) => { state.eq.dlyWet = v; renderEQ(); });
    $('btnEqFlat').addEventListener('click', () => {
      state.eq.lowGain = 0; state.eq.midGain = 0; state.eq.highGain = 0;
      $('eqLowGain').value = 0; $('eqMidGain').value = 0; $('eqHighGain').value = 0;
      renderEQ();
    });
    $('btnEqDry').addEventListener('click', () => playEQDemo(false));
    $('btnEqWet').addEventListener('click', () => playEQDemo(true));

    // Lab 7: Bitcrusher
    $$('.bit-pre').forEach((b) => {
      b.addEventListener('click', () => {
        state.crush.bits = Number(b.dataset.b);
        state.crush.down = Number(b.dataset.d);
        state.crush.pcmFs = Number(b.dataset.fs);
        $('bitDepth').value = state.crush.bits;
        $('bitDown').value = state.crush.down;
        $('pcmFs').value = String(state.crush.pcmFs);
        renderCrush();
      });
    });
    bindRange('bitDepth', (v) => { state.crush.bits = v; renderCrush(); });
    bindRange('bitDown', (v) => { state.crush.down = v; renderCrush(); });
    $('bitDither').addEventListener('change', (e) => { state.crush.dither = e.target.checked; renderCrush(); });
    $('pcmFs').addEventListener('change', (e) => { state.crush.pcmFs = Number(e.target.value); renderCrush(); });
    $('pcmBits').addEventListener('change', (e) => { state.crush.pcmBits = Number(e.target.value); renderCrush(); });
    $('pcmCh').addEventListener('change', (e) => { state.crush.pcmCh = Number(e.target.value); renderCrush(); });
    $('btnBitPlay').addEventListener('click', () => {
      const fs = 22050;
      const N = Math.floor(fs * 0.75);
      const raw = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        const t = i / fs;
        const env = Math.min(1, t / 0.02) * Math.exp(-t * 2.1);
        raw[i] = env * (0.65 * Math.sin(Math.PI * 2 * 261.63 * t) + 0.35 * Math.sin(Math.PI * 2 * 392 * t));
      }
      const res = E.bitcrushSignal(raw, state.crush.bits, state.crush.down, state.crush.dither);
      playBufferSamples(res.out, fs, 0.55);
    });

    // Lab 8: Codecs & Latency
    $('codDur').addEventListener('input', (e) => {
      state.codecs.dur = E.clamp(Number(e.target.value) || 1, 1, 120);
      renderCodecs();
    });
    $('latBuf').addEventListener('change', (e) => { state.codecs.buf = Number(e.target.value); renderCodecs(); });
    $('latFs').addEventListener('change', (e) => { state.codecs.fs = Number(e.target.value); renderCodecs(); });
    bindRange('latExtra', (v) => { state.codecs.extra = v; renderCodecs(); });

    // Modals
    $('btnCloseTut').addEventListener('click', closeAllModals);
    $('btnCloseRef').addEventListener('click', closeAllModals);
    $('btnTutPrev').addEventListener('click', () => {
      if (state.tut.idx > 0) { state.tut.idx--; renderTutorial(); }
    });
    $('btnTutNext').addEventListener('click', () => {
      if (state.tut.idx < TUT.length - 1) { state.tut.idx++; renderTutorial(); }
    });
    $('btnResetTut').addEventListener('click', () => {
      state.tut.done.clear();
      saveTutDone();
      renderTutorial();
      showToast('Tutorial progress reset', 'warn');
    });
    $('refSearch').addEventListener('input', renderRefBody);
    $('palInput').addEventListener('input', () => { state.palSel = 0; renderPaletteList(); });
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.palSel = Math.min(state.palItems.length - 1, state.palSel + 1);
        renderPaletteList();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.palSel = Math.max(0, state.palSel - 1);
        renderPaletteList();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = state.palItems[state.palSel];
        closeAllModals();
        if (item) item.run();
      }
    });

    ['tutModal', 'refModal', 'palModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => {
        if (e.target.id === id) closeAllModals();
      });
    });

    // Global keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
        return;
      }
      if (e.key === 'Escape') {
        closeAllModals();
        stopAllVoices();
        return;
      }
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === '?') {
        e.preventDefault();
        openRef();
        return;
      }
      if (e.key >= '1' && e.key <= '8' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        switchView(VIEWS[Number(e.key) - 1]);
        return;
      }
      if (state.activeView === 'synth' && !e.repeat && !e.ctrlKey && !e.metaKey) {
        const midi = KBD_PIANO_MAP[e.key.toLowerCase()];
        if (midi !== undefined) startSustainedVoice(midi);
      }
    });

    window.addEventListener('keyup', (e) => {
      const midi = KBD_PIANO_MAP[e.key.toLowerCase()];
      if (midi !== undefined && state.activeVoices.has(midi)) {
        stopSustainedVoice(midi);
      }
    });
  }

  /* --------------------------------------------------------------------------
     INITIALIZATION
     -------------------------------------------------------------------------- */
  function init() {
    buildPiano('synPiano', 60, 79, {
      showHints: true,
      onDown: (m) => startSustainedVoice(m),
      onUp: (m) => stopSustainedVoice(m)
    });
    buildPiano('thPiano', 60, 84, {
      showHints: false,
      onDown: (m) => {
        state.theory.rootMidi = m;
        renderTheory();
        playSynthNote(m, 0.35, { wave: 'triangle', attack: 0.01, decay: 0.14, sustain: 0.45, release: 0.25, cutoff: 4000, q: 0.8 });
      }
    });

    syncSynthSlidersFromState();
    bindEvents();
    updateAudioPill();
    renderSynthScope();
    renderSynthADSR();
    updateSynthKPIs();
    renderTheory();
    renderMel();
    renderPitch();
    renderComp();
    renderEQ();
    renderCrush();
    renderCodecs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
