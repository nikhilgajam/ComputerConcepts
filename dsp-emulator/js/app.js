/* ============================================================================
   Signals, DSP & Embedded Studio — Main UI Controller (Zero-Dependency JS)
   Connects all 8 interactive labs, crisp SVG plots, modals, Quick Jump,
   localStorage tutorial progress, and keyboard shortcuts.
   ============================================================================ */
(function () {
  'use strict';

  const E = window.DSPEngines;
  const TUTORIALS = window.DSP_TUTORIAL || [];
  const REFERENCE = window.DSP_REFERENCE || [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function parseHex(str, fallback, maxVal) {
    const clean = String(str || '').trim().replace(/^0x/i, '');
    const n = parseInt(clean, 16);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(maxVal, n));
  }

  function svgGrid(W, H, pad, opts) {
    const o = opts || {};
    const rows = o.rows || 4;
    const cols = o.cols || 6;
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    let s = '';
    for (let i = 0; i <= rows; i++) {
      const y = pad.t + (i / rows) * ph;
      s += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${W - pad.r}" y2="${y.toFixed(1)}" stroke="#1e293b" stroke-width="1"/>`;
    }
    for (let j = 0; j <= cols; j++) {
      const x = pad.l + (j / cols) * pw;
      s += `<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${H - pad.b}" stroke="#162032" stroke-width="1"/>`;
    }
    s += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="#2d3d57" stroke-width="1"/>`;
    return s;
  }

  function polyline(points) {
    return points.map((p, i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  }

  /* --------------------------------------------------------------------------
     NAVIGATION & SHORTCUTS
     -------------------------------------------------------------------------- */
  const VIEW_ORDER = ['fourier', 'sampling', 'fft', 'filters', 'uart', 'buses', 'pwm', 'pid'];
  const VIEW_LABELS = {
    fourier: 'Waveform Generator & Fourier Series Builder',
    sampling: 'Sampling, Quantization & Nyquist Aliasing Lab',
    fft: 'Interactive FFT Spectrum Analyzer',
    filters: 'Digital Filters (FIR Moving Avg & IIR Biquad)',
    uart: 'UART Serial Frame Decoder',
    buses: 'SPI & I²C Bus Protocol Timing Visualizer',
    pwm: 'PWM & ADC Sensor Scaling Lab',
    pid: 'PID Control Loop Live Tuner'
  };

  function switchView(viewId) {
    if (!VIEW_ORDER.includes(viewId)) return;
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === viewId));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + viewId));
    const stage = document.querySelector('.stage');
    if (stage) stage.scrollTop = 0;
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  $('btnToggleNav').addEventListener('click', () => $('sidebar').classList.toggle('is-collapsed'));

  /* --------------------------------------------------------------------------
     LAB 1: WAVEFORM GENERATOR & FOURIER SERIES BUILDER
     -------------------------------------------------------------------------- */
  let fsHarmonics = E.FOURIER_PRESETS.square.harmonics.slice();
  let fsIdealType = 'square';
  const FS_COLORS = ['#818cf8', '#a78bfa', '#c084fc', '#e879f9', '#fb7185', '#fb923c', '#34d399'];

  function buildFsSliders() {
    $('fsSliders').innerHTML = fsHarmonics.map((v, i) => `
      <div class="slider-row">
        <label for="fsH${i}" style="color:${FS_COLORS[i]}">H${i + 1} (${i + 1}f)</label>
        <input id="fsH${i}" type="range" min="-1.5" max="1.5" step="0.01" value="${v.toFixed(2)}" />
        <output id="fsHVal${i}">${v.toFixed(2)}</output>
      </div>`).join('');
    fsHarmonics.forEach((_, i) => {
      $('fsH' + i).addEventListener('input', (e) => {
        fsHarmonics[i] = Number(e.target.value);
        $('fsHVal' + i).textContent = fsHarmonics[i].toFixed(2);
        fsIdealType = null;
        document.querySelectorAll('.fs-preset').forEach((b) => b.classList.remove('active'));
        renderFourier();
      });
    });
  }

  function applyFsPreset(key) {
    const pre = E.FOURIER_PRESETS[key];
    if (!pre) return;
    fsHarmonics = pre.harmonics.slice();
    fsIdealType = pre.idealType;
    document.querySelectorAll('.fs-preset').forEach((b) => b.classList.toggle('active', b.dataset.preset === key));
    fsHarmonics.forEach((v, i) => {
      $('fsH' + i).value = v.toFixed(2);
      $('fsHVal' + i).textContent = v.toFixed(2);
    });
    $('fsFormula').textContent = pre.formula;
    renderFourier();
  }

  function renderFourier() {
    const freq = Number($('fsFreq').value) || 2;
    $('fsFreqVal').textContent = freq.toFixed(1);
    const showComps = $('fsShowComps').checked;
    const res = E.generateFourierWave({ harmonics: fsHarmonics, freq, cycles: 2, numSamples: 420, idealType: fsIdealType });
    const st = res.stats;

    $('fsRms').textContent = st.rms.toFixed(3);
    $('fsVpp').textContent = st.vpp.toFixed(3);
    $('fsCrest').textContent = st.crestFactor.toFixed(3);
    $('fsThd').textContent = Number.isFinite(st.thdPct) ? st.thdPct.toFixed(1) + '%' : '∞';
    $('fsPeak').textContent = st.peak.toFixed(3);
    $('fsGibbsNote').textContent = fsIdealType === 'square'
      ? `Gibbs ring: +${((st.peak - 1) * 100).toFixed(1)}% over 1.0`
      : (fsIdealType ? `Ideal target: ${fsIdealType}` : 'Custom harmonic mix');
    if (!fsIdealType) $('fsFormula').textContent = 'Custom: x(t) = Σ Hₖ·sin(2πkft)';

    // Waveform SVG
    const W = 760, H = 280, pad = { l: 48, r: 16, t: 18, b: 30 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const yMax = Math.max(1.35, st.peak * 1.15);
    const toX = (i) => pad.l + (i / (res.sum.length - 1)) * pw;
    const toY = (v) => pad.t + ph / 2 - (v / yMax) * (ph / 2);

    let svg = svgGrid(W, H, pad, { rows: 4, cols: 8 });
    const yZero = toY(0);
    svg += `<line x1="${pad.l}" y1="${yZero.toFixed(1)}" x2="${W - pad.r}" y2="${yZero.toFixed(1)}" stroke="#475569" stroke-width="1.2" stroke-dasharray="4 3"/>`;

    // Y labels
    [-yMax, -yMax / 2, 0, yMax / 2, yMax].forEach((yv) => {
      svg += `<text x="${pad.l - 7}" y="${(toY(yv) + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="10">${yv.toFixed(2)}</text>`;
    });
    // X labels
    for (let j = 0; j <= 4; j++) {
      const tx = (j / 4) * res.duration;
      const x = pad.l + (j / 4) * pw;
      svg += `<text x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">${(tx * 1000).toFixed(0)} ms</text>`;
    }

    if (showComps) {
      res.components.forEach((arr, h) => {
        if (Math.abs(fsHarmonics[h]) < 0.01) return;
        const d = polyline(arr.map((v, i) => [toX(i), toY(v)]));
        svg += `<path d="${d}" fill="none" stroke="${FS_COLORS[h]}" stroke-width="1.1" stroke-opacity="0.48"/>`;
      });
    }

    if (res.ideal && fsIdealType !== 'sine') {
      const idPath = polyline(res.ideal.map((v, i) => [toX(i), toY(v)]));
      svg += `<path d="${idPath}" fill="none" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="6 4" stroke-opacity="0.85"/>`;
    }

    const sumPath = polyline(res.sum.map((v, i) => [toX(i), toY(v)]));
    svg += `<path d="${sumPath}" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linejoin="round"/>`;
    $('fsSvg').innerHTML = svg;

    // Harmonic magnitude bar SVG
    const SW = 760, SH = 120, sp = { l: 48, r: 16, t: 14, b: 24 };
    const spw = SW - sp.l - sp.r, sph = SH - sp.t - sp.b;
    let ssvg = svgGrid(SW, SH, sp, { rows: 2, cols: 7 });
    const barSlot = spw / 7;
    const barW = Math.min(54, barSlot * 0.56);
    const maxAmp = Math.max(1.3, ...fsHarmonics.map((v) => Math.abs(v)));
    fsHarmonics.forEach((v, i) => {
      const mag = Math.abs(v);
      const bh = (mag / maxAmp) * sph;
      const bx = sp.l + i * barSlot + (barSlot - barW) / 2;
      const by = sp.t + sph - bh;
      ssvg += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${FS_COLORS[i]}" fill-opacity="0.8"/>`;
      ssvg += `<text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 3).toFixed(1)}" text-anchor="middle" fill="#e2e8f0" font-family="monospace" font-size="9.5">${v.toFixed(2)}</text>`;
      ssvg += `<text x="${(bx + barW / 2).toFixed(1)}" y="${SH - 8}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">H${i + 1} (${((i + 1) * freq).toFixed(0)}Hz)</text>`;
    });
    $('fsSpecSvg').innerHTML = ssvg;
  }

  document.querySelectorAll('.fs-preset').forEach((b) => b.addEventListener('click', () => applyFsPreset(b.dataset.preset)));
  $('btnFsZero').addEventListener('click', () => {
    fsHarmonics = [0, 0, 0, 0, 0, 0, 0];
    fsIdealType = null;
    fsHarmonics.forEach((_, i) => { $('fsH' + i).value = '0'; $('fsHVal' + i).textContent = '0.00'; });
    document.querySelectorAll('.fs-preset').forEach((b) => b.classList.remove('active'));
    renderFourier();
  });
  $('fsFreq').addEventListener('input', renderFourier);
  $('fsShowComps').addEventListener('change', renderFourier);

  /* --------------------------------------------------------------------------
     LAB 2: SAMPLING, QUANTIZATION & NYQUIST ALIASING LAB
     -------------------------------------------------------------------------- */
  function renderSampling() {
    const f = Number($('nqFreq').value) || 70;
    const fs = Number($('nqFs').value) || 100;
    const bits = Number($('nqBits').value) || 6;
    const showLevels = $('nqShowLevels').checked;

    $('nqFreqVal').textContent = f + ' Hz';
    $('nqFsVal').textContent = fs + ' Hz';
    $('nqBitsVal').textContent = bits + '-bit';

    const sim = E.simulateSampling({ f, fs, bits, duration: 0.1 });
    const al = sim.alias;
    const qm = sim.quant;

    $('nqLimit').textContent = al.nyquist.toFixed(1) + ' Hz';
    $('nqAlias').textContent = al.fAlias.toFixed(1) + ' Hz';
    $('nqFormula').textContent = `|${f} − ${al.k}·${fs}| = ${al.fAlias.toFixed(1)} Hz`;
    $('nqLevels').textContent = qm.levels.toLocaleString();
    $('nqLsb').textContent = `LSB = ${qm.lsb.toFixed(4)} V (±1V)`;
    $('nqSnr').textContent = qm.snrDb.toFixed(2) + ' dB';
    $('nqMeasSnr').textContent = sim.measuredSqnrDb > 120 ? '> 120 dB' : sim.measuredSqnrDb.toFixed(1) + ' dB';
    $('nqRmsErr').textContent = `RMS err = ${sim.rmsError.toFixed(4)}`;
    $('nqZoneTag').textContent = `Nyquist Zone ${al.nyquistZone}`;
    $('nqOsr').textContent = Number.isFinite(al.osr) ? al.osr.toFixed(2) + '×' : '∞';
    $('nqK').textContent = String(al.k);
    $('nqPhase').textContent = al.phaseSign < 0 ? 'Inverted (−)' : 'In-phase (+)';

    const banner = $('nqBanner');
    if (al.isAliased) {
      banner.className = 'callout err';
      banner.innerHTML = `<strong>NYQUIST ALIASING WARNING (f<sub>s</sub> &lt; 2f):</strong> ${f} Hz exceeds Nyquist (${al.nyquist.toFixed(1)} Hz). Reconstructed signal folds down to <strong>${al.fAlias.toFixed(1)} Hz</strong>${al.phaseSign < 0 ? ' (phase-inverted)' : ''}!`;
      $('nqStatus').textContent = 'ALIASED!';
      $('nqAlias').className = 'kpi-value err';
    } else if (al.atNyquist) {
      banner.className = 'callout warn';
      banner.innerHTML = `<strong>Exact Nyquist Boundary (f<sub>s</sub> = 2f):</strong> Sampling right at the limit can collapse a sine to zero if sampled at zero-crossings! Always oversample (f<sub>s</sub> &gt; 2f).`;
      $('nqStatus').textContent = 'Boundary';
      $('nqAlias').className = 'kpi-value warn';
    } else {
      banner.className = 'callout ok';
      banner.innerHTML = `<strong>Nyquist Satisfied (f<sub>s</sub> &gt; 2f):</strong> ${fs} Hz cleanly captures ${f} Hz (${al.osr.toFixed(2)}× oversampling, zero aliasing).`;
      $('nqStatus').textContent = 'Clean ✓';
      $('nqAlias').className = 'kpi-value ok';
    }

    // Main Sampling SVG
    const W = 760, H = 285, pad = { l: 48, r: 16, t: 18, b: 30 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const toX = (t) => pad.l + (t / sim.duration) * pw;
    const toY = (v) => pad.t + ph / 2 - (v / 1.2) * (ph / 2);

    let svg = svgGrid(W, H, pad, { rows: 4, cols: 5 });
    // Optional quantization level lines for <= 5 bits
    if (showLevels && bits <= 5) {
      const levels = qm.levels;
      for (let i = 0; i < levels; i++) {
        const yv = -1 + (i / (levels - 1)) * 2;
        svg += `<line x1="${pad.l}" y1="${toY(yv).toFixed(1)}" x2="${W - pad.r}" y2="${toY(yv).toFixed(1)}" stroke="#334155" stroke-width="0.7" stroke-dasharray="2 4"/>`;
      }
    }
    svg += `<line x1="${pad.l}" y1="${toY(0).toFixed(1)}" x2="${W - pad.r}" y2="${toY(0).toFixed(1)}" stroke="#475569" stroke-width="1"/>`;
    [-1, -0.5, 0, 0.5, 1].forEach((yv) => {
      svg += `<text x="${pad.l - 7}" y="${(toY(yv) + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="10">${yv.toFixed(1)}</text>`;
    });
    for (let j = 0; j <= 5; j++) {
      const t = (j / 5) * sim.duration;
      svg += `<text x="${toX(t).toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">${(t * 1000).toFixed(0)} ms</text>`;
    }

    // Analog wave
    svg += `<path d="${polyline(sim.analog.map((p) => [toX(p.t), toY(p.y)]))}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-opacity="0.85"/>`;
    // Reconstructed alias wave
    if (al.isAliased) {
      svg += `<path d="${polyline(sim.recon.map((p) => [toX(p.t), toY(p.y)]))}" fill="none" stroke="#fb7185" stroke-width="2.2" stroke-dasharray="6 4"/>`;
    }
    // Sample stems
    const y0 = toY(0);
    sim.samples.forEach((s) => {
      const sx = toX(s.t), sy = toY(s.q);
      svg += `<line x1="${sx.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${sx.toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#34d399" stroke-width="1.3" stroke-opacity="0.7"/>`;
      svg += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.6" fill="#34d399" stroke="#070a0f" stroke-width="1"/>`;
    });
    $('nqSvg').innerHTML = svg;

    // Quantization error residual SVG
    const EW = 760, EH = 120, ep = { l: 48, r: 16, t: 14, b: 22 };
    const epw = EW - ep.l - ep.r, eph = EH - ep.t - ep.b;
    const maxErr = Math.max(0.02, ...sim.samples.map((s) => Math.abs(s.err)), (2 / (qm.levels - 1)) * 0.6);
    const eY = (v) => ep.t + eph / 2 - (v / maxErr) * (eph / 2);
    let esvg = svgGrid(EW, EH, ep, { rows: 2, cols: 5 });
    esvg += `<line x1="${ep.l}" y1="${eY(0).toFixed(1)}" x2="${EW - ep.r}" y2="${eY(0).toFixed(1)}" stroke="#475569" stroke-width="1"/>`;
    esvg += `<text x="${ep.l - 7}" y="${(eY(maxErr) + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">+${maxErr.toFixed(3)}</text>`;
    esvg += `<text x="${ep.l - 7}" y="${(eY(-maxErr) + 3).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">-${maxErr.toFixed(3)}</text>`;
    sim.samples.forEach((s) => {
      const sx = ep.l + (s.t / sim.duration) * epw;
      esvg += `<line x1="${sx.toFixed(1)}" y1="${eY(0).toFixed(1)}" x2="${sx.toFixed(1)}" y2="${eY(s.err).toFixed(1)}" stroke="#fbbf24" stroke-width="2"/>`;
      esvg += `<circle cx="${sx.toFixed(1)}" cy="${eY(s.err).toFixed(1)}" r="2.2" fill="#fde68a"/>`;
    });
    $('nqErrSvg').innerHTML = esvg;
  }

  ['nqFreq', 'nqFs', 'nqBits'].forEach((id) => $(id).addEventListener('input', renderSampling));
  $('nqShowLevels').addEventListener('change', renderSampling);
  document.querySelectorAll('.nq-pre').forEach((b) => {
    b.addEventListener('click', () => {
      $('nqFreq').value = b.dataset.f;
      $('nqFs').value = b.dataset.fs;
      $('nqBits').value = b.dataset.b;
      renderSampling();
    });
  });

  /* --------------------------------------------------------------------------
     LAB 3: INTERACTIVE FFT SPECTRUM ANALYZER
     -------------------------------------------------------------------------- */
  let fftWindow = 'rectangular';
  let fftScale = 'db';
  const FFT_FS = 256;

  function renderFFT() {
    const N = Number($('fftSize').value) || 128;
    const f1 = Number($('fftF1').value) || 0;
    const a1 = Number($('fftA1').value) || 0;
    const f2 = Number($('fftF2').value) || 0;
    const a2 = Number($('fftA2').value) || 0;
    const noiseStd = Number($('fftNoise').value) || 0;

    $('fftNTag').textContent = `N = ${N}`;
    $('fftF1Val').textContent = f1.toFixed(1) + ' Hz';
    $('fftA1Val').textContent = a1.toFixed(2);
    $('fftF2Val').textContent = f2.toFixed(1) + ' Hz';
    $('fftA2Val').textContent = a2.toFixed(2);
    $('fftNoiseVal').textContent = noiseStd.toFixed(2);
    $('fftScaleLabel').textContent = fftScale === 'db' ? 'dBFS' : 'Linear Amplitude';

    const sig = E.generateSignalForFFT({ N, fs: FFT_FS, f1, a1, f2, a2, noiseStd, seed: 42 });
    const res = E.analyzeFFT(sig, { fs: FFT_FS, windowType: fftWindow });

    $('fftPeak').textContent = `k=${res.peakBin} · ${res.peakFreq.toFixed(1)} Hz`;
    $('fftPeakEst').textContent = `Interp peak: ${res.estPeakFreq.toFixed(2)} Hz`;
    $('fftDf').textContent = res.dfHz.toFixed(2) + ' Hz';
    $('fftMeta').textContent = `f_s=${FFT_FS} Hz / N=${N}`;
    $('fftWinStat').textContent = `${res.coherentGain.toFixed(2)} / ${res.enbwBins.toFixed(2)}`;
    const pOk = res.parsevalDiff < 1e-6;
    $('fftParseval').textContent = pOk ? 'EXACT ✓' : 'DIFF';
    $('fftParsevalSub').textContent = `E_t=${res.parsevalTimeEnergy.toFixed(2)} · E_f=${res.parsevalFreqEnergy.toFixed(2)}`;

    // Spectrum SVG
    const W = 760, H = 275, pad = { l: 50, r: 18, t: 18, b: 30 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const nyq = FFT_FS / 2;
    const toX = (hz) => pad.l + (hz / nyq) * pw;
    const dbMin = -90, dbMax = 5;
    const linMax = Math.max(1.2, res.peakMag * 1.15);
    const toY = (b) => {
      if (fftScale === 'db') {
        const clamped = Math.max(dbMin, Math.min(dbMax, b.magDb));
        return pad.t + ((dbMax - clamped) / (dbMax - dbMin)) * ph;
      }
      return pad.t + ph - (b.magLinear / linMax) * ph;
    };

    let svg = svgGrid(W, H, pad, { rows: 5, cols: 6 });
    for (let i = 0; i <= 5; i++) {
      const y = pad.t + (i / 5) * ph;
      const lbl = fftScale === 'db'
        ? (dbMax - (i / 5) * (dbMax - dbMin)).toFixed(0) + ' dB'
        : (linMax * (1 - i / 5)).toFixed(2);
      svg += `<text x="${pad.l - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">${lbl}</text>`;
    }
    for (let j = 0; j <= 6; j++) {
      const hz = (j / 6) * nyq;
      svg += `<text x="${toX(hz).toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">${hz.toFixed(0)} Hz</text>`;
    }

    const pts = res.bins.map((b) => [toX(b.freqHz), toY(b)]);
    const fillD = `M${pts[0][0].toFixed(1)},${(pad.t + ph).toFixed(1)} ` + pts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1][0].toFixed(1)},${(pad.t + ph).toFixed(1)} Z`;
    svg += `<path d="${fillD}" fill="#38bdf8" fill-opacity="0.14"/>`;
    svg += `<path d="${polyline(pts)}" fill="none" stroke="#38bdf8" stroke-width="2"/>`;

    const pb = res.bins[res.peakBin];
    const px = toX(pb.freqHz), py = toY(pb);
    svg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="#fbbf24" stroke="#070a0f" stroke-width="1.2"/>`;
    svg += `<text x="${Math.min(W - 80, px + 8).toFixed(1)}" y="${Math.max(pad.t + 12, py - 6).toFixed(1)}" fill="#fde68a" font-family="monospace" font-size="10.5" font-weight="700">${pb.freqHz.toFixed(1)} Hz</text>`;
    $('fftSpecSvg').innerHTML = svg;

    // Windowed Time Buffer SVG
    const TW = 760, TH = 120, tp = { l: 50, r: 18, t: 12, b: 22 };
    const tpw = TW - tp.l - tp.r, tph = TH - tp.t - tp.b;
    const tMax = Math.max(1.2, ...res.windowed.map((v) => Math.abs(v)));
    const tToY = (v) => tp.t + tph / 2 - (v / tMax) * (tph / 2);
    let tsvg = svgGrid(TW, TH, tp, { rows: 2, cols: 8 });
    tsvg += `<line x1="${tp.l}" y1="${tToY(0).toFixed(1)}" x2="${TW - tp.r}" y2="${tToY(0).toFixed(1)}" stroke="#475569" stroke-width="1"/>`;
    tsvg += `<path d="${polyline(res.windowed.map((v, i) => [tp.l + (i / (N - 1)) * tpw, tToY(v)]))}" fill="none" stroke="#34d399" stroke-width="1.6"/>`;
    tsvg += `<text x="${tp.l - 6}" y="${(tp.t + 8).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9">+${tMax.toFixed(1)}</text>`;
    tsvg += `<text x="${tp.l - 6}" y="${(tp.t + tph).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9">-${tMax.toFixed(1)}</text>`;
    tsvg += `<text x="${TW - tp.r}" y="${TH - 6}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">n = 0 .. ${N - 1} (${fftWindow})</text>`;
    $('fftTimeSvg').innerHTML = tsvg;
  }

  document.querySelectorAll('.fft-win').forEach((b) => b.addEventListener('click', () => {
    fftWindow = b.dataset.win;
    document.querySelectorAll('.fft-win').forEach((x) => x.classList.toggle('active', x === b));
    renderFFT();
  }));
  document.querySelectorAll('.fft-scale').forEach((b) => b.addEventListener('click', () => {
    fftScale = b.dataset.scale;
    document.querySelectorAll('.fft-scale').forEach((x) => x.classList.toggle('active', x === b));
    renderFFT();
  }));
  ['fftSize', 'fftF1', 'fftA1', 'fftF2', 'fftA2', 'fftNoise'].forEach((id) => $(id).addEventListener('input', renderFFT));
  $('btnFftLeakDemo').addEventListener('click', () => {
    $('fftSize').value = '128';
    $('fftF1').value = '33';
    $('fftA1').value = '1.0';
    $('fftF2').value = '48';
    $('fftA2').value = '0.08';
    $('fftNoise').value = '0.0';
    renderFFT();
  });

  /* --------------------------------------------------------------------------
     LAB 4: DIGITAL FILTERS (FIR MOVING AVG & IIR BIQUAD)
     -------------------------------------------------------------------------- */
  let fltType = 'lowpass';
  const FLT_FS = 2000;

  function renderFilters() {
    const isMa = fltType === 'ma';
    $('fltTapsRow').classList.toggle('hidden', !isMa);
    $('fltFcRow').classList.toggle('hidden', isMa);
    $('fltQRow').classList.toggle('hidden', isMa);

    const taps = Number($('fltTaps').value) || 7;
    const fc = Number($('fltFc').value) || 180;
    const Q = Number($('fltQ').value) || 0.71;
    $('fltTapsVal').textContent = String(taps);
    $('fltFcVal').textContent = fc + ' Hz';
    $('fltQVal').textContent = Q.toFixed(2);

    const filt = isMa ? E.designMovingAvg(taps) : E.designBiquad({ type: fltType, fc, fs: FLT_FS, Q });
    $('fltOrderTag').textContent = isMa ? `${taps}-tap FIR` : `2nd-Order IIR (${fltType})`;
    $('fltCoeffs').textContent = isMa
      ? `b = [${filt.b.slice(0, 4).map((v) => v.toFixed(3)).join(', ')}${taps > 4 ? ', ...' : ''}] (×${taps})\na = [1.000]  |  Delay = ${((taps - 1) / 2).toFixed(1)} samples`
      : `b = [${filt.b.map((v) => v.toFixed(4)).join(', ')}]\na = [${filt.a.map((v) => v.toFixed(4)).join(', ')}]`;

    const resp = E.computeFreqResponse(filt.b, filt.a, FLT_FS, 220);
    const sig = E.generateFilterTestSignal({ N: 220, fs: FLT_FS, mode: $('fltSigMode').value });
    const out = E.applyFilter(sig, filt.b, filt.a);

    // Frequency Response SVG
    const W = 760, H = 225, pad = { l: 50, r: 16, t: 16, b: 28 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const dbMax = 18, dbMin = -54;
    const toX = (hz) => pad.l + (hz / (FLT_FS / 2)) * pw;
    const toY = (db) => pad.t + ((dbMax - Math.max(dbMin, Math.min(dbMax, db))) / (dbMax - dbMin)) * ph;

    let svg = svgGrid(W, H, pad, { rows: 6, cols: 5 });
    // 0 dB & -3 dB guide lines
    svg += `<line x1="${pad.l}" y1="${toY(0).toFixed(1)}" x2="${W - pad.r}" y2="${toY(0).toFixed(1)}" stroke="#475569" stroke-width="1" stroke-dasharray="4 3"/>`;
    svg += `<line x1="${pad.l}" y1="${toY(-3).toFixed(1)}" x2="${W - pad.r}" y2="${toY(-3).toFixed(1)}" stroke="#fbbf24" stroke-width="0.9" stroke-dasharray="2 3" stroke-opacity="0.7"/>`;
    for (let db = dbMax; db >= dbMin; db -= 12) {
      svg += `<text x="${pad.l - 6}" y="${(toY(db) + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">${db} dB</text>`;
    }
    for (let j = 0; j <= 5; j++) {
      const hz = (j / 5) * (FLT_FS / 2);
      svg += `<text x="${toX(hz).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">${hz.toFixed(0)} Hz</text>`;
    }
    if (!isMa) {
      svg += `<line x1="${toX(fc).toFixed(1)}" y1="${pad.t}" x2="${toX(fc).toFixed(1)}" y2="${pad.t + ph}" stroke="#fb7185" stroke-width="1.2" stroke-dasharray="4 3"/>`;
    }
    svg += `<path d="${polyline(resp.map((r) => [toX(r.freq), toY(r.magDb)]))}" fill="none" stroke="#818cf8" stroke-width="2.5"/>`;
    $('fltRespSvg').innerHTML = svg;

    // Before vs After Time SVG
    const TW = 760, TH = 210, tp = { l: 50, r: 16, t: 16, b: 28 };
    const tpw = TW - tp.l - tp.r, tph = TH - tp.t - tp.b;
    const tMax = Math.max(1.3, ...sig.map((v) => Math.abs(v)), ...out.map((v) => Math.abs(v))) * 1.1;
    const tToX = (i) => tp.l + (i / (sig.length - 1)) * tpw;
    const tToY = (v) => tp.t + tph / 2 - (v / tMax) * (tph / 2);
    let tsvg = svgGrid(TW, TH, tp, { rows: 4, cols: 5 });
    tsvg += `<line x1="${tp.l}" y1="${tToY(0).toFixed(1)}" x2="${TW - tp.r}" y2="${tToY(0).toFixed(1)}" stroke="#475569" stroke-width="1"/>`;
    [-tMax, 0, tMax].forEach((yv) => {
      tsvg += `<text x="${tp.l - 6}" y="${(tToY(yv) + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">${yv.toFixed(1)}</text>`;
    });
    for (let j = 0; j <= 5; j++) {
      const ms = ((j / 5) * (sig.length / FLT_FS)) * 1000;
      tsvg += `<text x="${(tp.l + (j / 5) * tpw).toFixed(1)}" y="${TH - 8}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">${ms.toFixed(0)} ms</text>`;
    }
    tsvg += `<path d="${polyline(sig.map((v, i) => [tToX(i), tToY(v)]))}" fill="none" stroke="#64748b" stroke-width="1.3" stroke-opacity="0.8"/>`;
    tsvg += `<path d="${polyline(out.map((v, i) => [tToX(i), tToY(v)]))}" fill="none" stroke="#34d399" stroke-width="2.3"/>`;
    $('fltTimeSvg').innerHTML = tsvg;
  }

  document.querySelectorAll('.flt-type').forEach((b) => b.addEventListener('click', () => {
    fltType = b.dataset.ft;
    document.querySelectorAll('.flt-type').forEach((x) => x.classList.toggle('active', x === b));
    renderFilters();
  }));
  ['fltSigMode', 'fltTaps', 'fltFc', 'fltQ'].forEach((id) => $(id).addEventListener('input', renderFilters));

  /* --------------------------------------------------------------------------
     LAB 5: UART SERIAL FRAME DECODER
     -------------------------------------------------------------------------- */
  let uartSelIdx = 0;

  function renderUart() {
    const text = $('uartText').value || 'A';
    const baud = Number($('uartBaud').value) || 115200;
    const dataBits = Number($('uartDataBits').value) || 8;
    const parity = $('uartParity').value;
    const stopBits = Number($('uartStopBits').value) || 1;
    const enc = E.encodeUartMessage(text, { baud, dataBits, parity, stopBits });

    if (uartSelIdx >= enc.frames.length) uartSelIdx = 0;

    $('uartCfgTag').textContent = enc.configStr;
    $('uartBitsSub').textContent = `${enc.frameBits} bits/char`;
    $('uartBitTime').textContent = enc.bitTimeUs >= 100 ? enc.bitTimeUs.toFixed(0) + ' µs' : enc.bitTimeUs.toFixed(2) + ' µs';
    $('uartFrameTime').textContent = enc.frameTimeMs.toFixed(3) + ' ms';
    $('uartTotalTime').textContent = enc.totalTimeMs.toFixed(3) + ' ms';
    $('uartTotalSub').textContent = `${enc.totalChars} char${enc.totalChars === 1 ? '' : 's'} · ${enc.totalBits} bits`;
    $('uartEff').textContent = enc.efficiencyPct.toFixed(1) + '%';
    $('uartByteRate').textContent = Math.round(enc.maxBytesPerSec).toLocaleString() + ' B/s max';

    $('uartCharStrip').innerHTML = enc.frames.map((f, i) => `
      <button class="uart-char-btn ${i === uartSelIdx ? 'active' : ''}" data-ui="${i}">'${esc(f.char)}' <span class="muted">${f.hex}</span></button>`).join('');
    $('uartCharStrip').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { uartSelIdx = Number(b.dataset.ui); renderUart(); });
    });

    const frame = enc.frames[uartSelIdx];
    $('uartWaveTitle').textContent = `Waveform Timing Diagram — '${frame.char}' (${frame.hex}, ASCII ${frame.ascii})`;

    // Build timeline with IDLE lead & trail
    const timeline = [{ kind: 'IDLE', label: 'IDLE', value: 1 }, ...frame.bits, { kind: 'IDLE', label: 'IDLE', value: 1 }];
    const W = 760, H = 220, pad = { l: 44, r: 16, t: 36, b: 42 };
    const pw = W - pad.l - pad.r;
    const slotW = pw / timeline.length;
    const yHi = pad.t + 20, yLo = H - pad.b - 22;
    const kindColor = { IDLE: '#64748b', START: '#fb7185', DATA: '#38bdf8', PARITY: '#c084fc', STOP: '#34d399' };

    let svg = `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${H - pad.t - pad.b}" fill="none" stroke="#1e293b"/>`;
    svg += `<text x="${pad.l - 8}" y="${yHi + 4}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="10">1 (V+)</text>`;
    svg += `<text x="${pad.l - 8}" y="${yLo + 4}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="10">0 (0V)</text>`;

    let pathD = '';
    timeline.forEach((b, i) => {
      const x1 = pad.l + i * slotW;
      const x2 = x1 + slotW;
      const y = b.value ? yHi : yLo;
      const col = kindColor[b.kind] || '#38bdf8';
      svg += `<rect x="${x1.toFixed(1)}" y="${pad.t}" width="${slotW.toFixed(1)}" height="${H - pad.t - pad.b}" fill="${col}" fill-opacity="0.07"/>`;
      svg += `<line x1="${x1.toFixed(1)}" y1="${pad.t}" x2="${x1.toFixed(1)}" y2="${H - pad.b}" stroke="#1e293b" stroke-width="1" stroke-dasharray="2 3"/>`;
      if (i === 0) {
        pathD += `M${x1.toFixed(1)},${y.toFixed(1)} L${x2.toFixed(1)},${y.toFixed(1)}`;
      } else {
        const prevY = timeline[i - 1].value ? yHi : yLo;
        if (prevY !== y) pathD += ` L${x1.toFixed(1)},${y.toFixed(1)}`;
        pathD += ` L${x2.toFixed(1)},${y.toFixed(1)}`;
      }
      svg += `<text x="${((x1 + x2) / 2).toFixed(1)}" y="${pad.t - 10}" text-anchor="middle" fill="${col}" font-family="monospace" font-size="10.5" font-weight="700">${esc(b.label)}</text>`;
      svg += `<text x="${((x1 + x2) / 2).toFixed(1)}" y="${(yHi + yLo) / 2 + 4}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="12" font-weight="700">${b.value}</text>`;
      const tUs = i === 0 ? '' : ((i - 1) * enc.bitTimeUs).toFixed(0) + 'µs';
      if (tUs && (timeline.length <= 15 || i % 2 === 1)) {
        svg += `<text x="${x1.toFixed(1)}" y="${H - 18}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="9">${tUs}</text>`;
      }
    });
    svg += `<path d="${pathD}" fill="none" stroke="#f8fafc" stroke-width="2.6"/>`;
    svg += `<text x="${W - pad.r}" y="${H - 6}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">LSB transmitted first → · Frame time: ${enc.frameTimeMs.toFixed(3)} ms</text>`;
    $('uartSvg').innerHTML = svg;

    $('uartTable').innerHTML = `<table class="mono-table"><thead><tr><th>CHAR</th><th>HEX</th><th>DEC</th><th>MSB→LSB</th><th>WIRE ORDER (LSB→MSB)</th><th>PARITY</th><th>FULL FRAME</th></tr></thead><tbody>${enc.frames.map((f, i) => `
      <tr style="${i === uartSelIdx ? 'background:rgba(56,189,248,0.08)' : ''}">
        <td><strong>'${esc(f.char)}'</strong></td><td>${f.hex}</td><td>${f.ascii}</td>
        <td class="muted">${f.binaryMsbFirst}</td><td class="text-accent">${f.binaryLsbFirst}</td>
        <td>${f.parityBit === null ? '—' : f.parityBit}</td>
        <td>${f.bits.map((b) => b.value).join('')}</td>
      </tr>`).join('')}</tbody></table>`;
  }

  ['uartText', 'uartBaud', 'uartDataBits', 'uartParity', 'uartStopBits'].forEach((id) => $(id).addEventListener('input', renderUart));
  document.querySelectorAll('.uart-pre').forEach((b) => {
    b.addEventListener('click', () => {
      $('uartText').value = b.dataset.txt;
      $('uartBaud').value = b.dataset.baud;
      const cfg = b.dataset.cfg;
      $('uartDataBits').value = cfg[0];
      $('uartParity').value = cfg[1] === 'E' ? 'even' : (cfg[1] === 'O' ? 'odd' : 'none');
      $('uartStopBits').value = cfg[2];
      uartSelIdx = 0;
      renderUart();
    });
  });

  /* --------------------------------------------------------------------------
     LAB 6: SPI & I²C BUS PROTOCOL TIMING VISUALIZER
     -------------------------------------------------------------------------- */
  let spiMode = 0;

  function renderSpi() {
    const txByte = parseHex($('spiTx').value, 0xA5, 0xFF);
    const rxByte = parseHex($('spiRx').value, 0x3C, 0xFF);
    const sp = E.buildSpiTiming({ mode: spiMode, txByte, rxByte });

    $('spiEdgeTag').textContent = `Sample ${sp.samplingEdge}`;
    $('spiSummary').textContent = `Idle SCLK: ${sp.idleClk ? 'HIGH' : 'LOW'} · Sample: ${sp.samplingEdge} · Shift: ${sp.shiftEdge}`;

    const W = 760, H = 280, xStart = 76, xEnd = 740, totalSlots = 18;
    const slotW = (xEnd - xStart) / totalSlots; // 0=pre, 1..16=8 bits (2 halves each), 17=post
    const lanes = [
      { label: 'CS̅', yHi: 26, yLo: 54, col: '#fb7185' },
      { label: 'SCLK', yHi: 80, yLo: 112, col: '#fbbf24' },
      { label: 'MOSI', yHi: 142, yLo: 174, col: '#38bdf8' },
      { label: 'MISO', yHi: 204, yLo: 236, col: '#34d399' }
    ];

    let svg = `<rect x="${xStart}" y="14" width="${xEnd - xStart}" height="242" fill="none" stroke="#1e293b"/>`;
    lanes.forEach((l) => {
      svg += `<text x="${xStart - 10}" y="${(l.yHi + l.yLo) / 2 + 4}" text-anchor="end" fill="${l.col}" font-family="monospace" font-size="11.5" font-weight="700">${l.label}</text>`;
    });

    // Vertical sampling edge highlights
    for (let b = 0; b < 8; b++) {
      const edgeSlot = sp.cpha === 0 ? (1 + 2 * b) : (2 + 2 * b);
      const sx = xStart + edgeSlot * slotW;
      svg += `<line x1="${sx.toFixed(1)}" y1="68" x2="${sx.toFixed(1)}" y2="250" stroke="#fbbf24" stroke-width="1.2" stroke-dasharray="3 3" stroke-opacity="0.7"/>`;
      svg += `<polygon points="${(sx - 4).toFixed(1)},73 ${(sx + 4).toFixed(1)},73 ${sx.toFixed(1)},79" fill="#fbbf24"/>`;
    }

    // CS (active low across slots 1..17)
    const csL = lanes[0];
    const csPath = `M${xStart},${csL.yHi} L${(xStart + slotW * 0.6).toFixed(1)},${csL.yHi} L${(xStart + slotW * 0.6).toFixed(1)},${csL.yLo} L${(xStart + slotW * 17.4).toFixed(1)},${csL.yLo} L${(xStart + slotW * 17.4).toFixed(1)},${csL.yHi} L${xEnd},${csL.yHi}`;
    svg += `<path d="${csPath}" fill="none" stroke="${csL.col}" stroke-width="2.2"/>`;

    // SCLK
    const ckL = lanes[1];
    const cY = (v) => (v ? ckL.yHi : ckL.yLo);
    let ckPath = `M${xStart},${cY(sp.idleClk)} L${(xStart + slotW).toFixed(1)},${cY(sp.idleClk)}`;
    let prevClk = sp.idleClk;
    sp.sclk.forEach((v, i) => {
      const x1 = xStart + (1 + i) * slotW;
      const x2 = x1 + slotW;
      if (v !== prevClk) ckPath += ` L${x1.toFixed(1)},${cY(v)}`;
      ckPath += ` L${x2.toFixed(1)},${cY(v)}`;
      prevClk = v;
    });
    if (prevClk !== sp.idleClk) ckPath += ` L${(xStart + 17 * slotW).toFixed(1)},${cY(sp.idleClk)}`;
    ckPath += ` L${xEnd},${cY(sp.idleClk)}`;
    svg += `<path d="${ckPath}" fill="none" stroke="${ckL.col}" stroke-width="2.2"/>`;

    // MOSI & MISO bit boxes
    const renderDataRow = (lane, key) => {
      const yMid = (lane.yHi + lane.yLo) / 2;
      sp.bits.forEach((bitObj, b) => {
        const val = bitObj[key];
        const x1 = xStart + (1 + 2 * b) * slotW + 1;
        const x2 = x1 + 2 * slotW - 2;
        const y = val ? lane.yHi : lane.yLo;
        svg += `<rect x="${x1.toFixed(1)}" y="${lane.yHi}" width="${(x2 - x1).toFixed(1)}" height="${lane.yLo - lane.yHi}" rx="3" fill="${lane.col}" fill-opacity="${val ? 0.14 : 0.04}" stroke="${lane.col}" stroke-opacity="0.4"/>`;
        svg += `<line x1="${x1.toFixed(1)}" y1="${y}" x2="${x2.toFixed(1)}" y2="${y}" stroke="${lane.col}" stroke-width="2.4"/>`;
        svg += `<text x="${((x1 + x2) / 2).toFixed(1)}" y="${yMid + 4}" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="11" font-weight="700">${val}</text>`;
      });
    };
    renderDataRow(lanes[2], 'mosi');
    renderDataRow(lanes[3], 'miso');

    for (let b = 0; b < 8; b++) {
      const cx = xStart + (2 + 2 * b) * slotW;
      svg += `<text x="${cx.toFixed(1)}" y="268" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">B${7 - b}</text>`;
    }
    svg += `<text x="${xEnd}" y="268" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="10">TX ${sp.txHex} · RX ${sp.rxHex}</text>`;
    $('spiSvg').innerHTML = svg;
  }

  function renderI2c() {
    const addr7 = parseHex($('i2cAddr').value, 0x48, 0x7F);
    const rw = Number($('i2cRw').value) || 0;
    const dataByte = parseHex($('i2cData').value, 0x5A, 0xFF);
    const ackAddr = $('i2cAckAddr').checked;
    const ackData = $('i2cAckData').checked;
    const fr = E.buildI2cFrame({ addr7, rw, dataByte, ackAddr, ackData });

    $('i2cByteTag').textContent = `Addr+R/W: ${fr.addrByteHex}`;
    $('i2cDecodeTag').textContent = `S → ${fr.addrHex}(${rw ? 'R' : 'W'}) → ${ackAddr ? 'ACK' : 'NACK'} → ${fr.dataHex} → ${ackData ? 'ACK' : 'NACK'} → P`;

    const W = 760, H = 250, xStart = 58, xEnd = 744;
    const evs = fr.events;
    const slotW = (xEnd - xStart) / evs.length;
    const sclHi = 58, sclLo = 94, sdaHi = 136, sdaLo = 176;
    const colMap = { IDLE: '#64748b', START: '#fb7185', ADDR: '#38bdf8', RW: '#fbbf24', ACK: '#34d399', DATA: '#818cf8', STOP: '#fb7185' };

    let svg = `<rect x="${xStart}" y="30" width="${xEnd - xStart}" height="170" fill="none" stroke="#1e293b"/>`;
    svg += `<text x="${xStart - 8}" y="${(sclHi + sclLo) / 2 + 4}" text-anchor="end" fill="#fbbf24" font-family="monospace" font-size="11" font-weight="700">SCL</text>`;
    svg += `<text x="${xStart - 8}" y="${(sdaHi + sdaLo) / 2 + 4}" text-anchor="end" fill="#38bdf8" font-family="monospace" font-size="11" font-weight="700">SDA</text>`;

    let sclD = '', sdaD = '';
    let prevSda = 1;
    evs.forEach((ev, i) => {
      const x1 = xStart + i * slotW;
      const x2 = x1 + slotW;
      const xm = x1 + slotW * 0.5;
      const col = ev.label === 'NACK' ? '#fb7185' : (colMap[ev.kind] || '#38bdf8');
      svg += `<rect x="${x1.toFixed(1)}" y="30" width="${slotW.toFixed(1)}" height="170" fill="${col}" fill-opacity="0.06"/>`;
      svg += `<line x1="${x1.toFixed(1)}" y1="30" x2="${x1.toFixed(1)}" y2="200" stroke="#1e293b" stroke-width="0.8"/>`;

      // SCL waveform
      if (ev.scl === 'pulse') {
        const p1 = x1 + slotW * 0.25, p2 = x1 + slotW * 0.75;
        sclD += (i === 0 ? 'M' : ' L') + `${x1.toFixed(1)},${sclLo} L${p1.toFixed(1)},${sclLo} L${p1.toFixed(1)},${sclHi} L${p2.toFixed(1)},${sclHi} L${p2.toFixed(1)},${sclLo} L${x2.toFixed(1)},${sclLo}`;
      } else {
        const sy = ev.scl ? sclHi : sclLo;
        sclD += (i === 0 ? 'M' : ' L') + `${x1.toFixed(1)},${sy} L${x2.toFixed(1)},${sy}`;
      }

      // SDA waveform (START/STOP transition mid-slot while SCL is HIGH!)
      if (ev.kind === 'START') {
        sdaD += `M${x1.toFixed(1)},${sdaHi} L${xm.toFixed(1)},${sdaHi} L${xm.toFixed(1)},${sdaLo} L${x2.toFixed(1)},${sdaLo}`;
        prevSda = 0;
      } else if (ev.kind === 'STOP') {
        sdaD += ` L${x1.toFixed(1)},${sdaLo} L${xm.toFixed(1)},${sdaLo} L${xm.toFixed(1)},${sdaHi} L${x2.toFixed(1)},${sdaHi}`;
        prevSda = 1;
      } else {
        const y = ev.sda ? sdaHi : sdaLo;
        if (i === 0) sdaD += `M${x1.toFixed(1)},${y}`;
        else if (ev.sda !== prevSda) sdaD += ` L${x1.toFixed(1)},${y}`;
        sdaD += ` L${x2.toFixed(1)},${y}`;
        prevSda = ev.sda;
      }

      svg += `<text x="${xm.toFixed(1)}" y="24" text-anchor="middle" fill="${col}" font-family="monospace" font-size="8.8" font-weight="700">${esc(ev.label)}</text>`;
      if (ev.kind !== 'IDLE' && ev.kind !== 'START' && ev.kind !== 'STOP') {
        svg += `<text x="${xm.toFixed(1)}" y="${sdaLo + 18}" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="9.5">${ev.sda}</text>`;
      }
    });

    svg += `<path d="${sclD}" fill="none" stroke="#fbbf24" stroke-width="2.1"/>`;
    svg += `<path d="${sdaD}" fill="none" stroke="#38bdf8" stroke-width="2.3"/>`;
    svg += `<text x="${xStart + slotW * 5.5}" y="228" text-anchor="middle" fill="#38bdf8" font-family="monospace" font-size="10">7-Bit Addr (${fr.addrHex})</text>`;
    svg += `<text x="${xStart + slotW * 15}" y="228" text-anchor="middle" fill="#818cf8" font-family="monospace" font-size="10">Data Byte (${fr.dataHex})</text>`;
    $('i2cSvg').innerHTML = svg;
  }

  document.querySelectorAll('.bus-tab').forEach((b) => b.addEventListener('click', () => {
    const isSpi = b.dataset.bt === 'spi';
    document.querySelectorAll('.bus-tab').forEach((x) => x.classList.toggle('active', x === b));
    $('panelSpi').classList.toggle('hidden', !isSpi);
    $('panelI2c').classList.toggle('hidden', isSpi);
  }));
  document.querySelectorAll('.mode-card').forEach((c) => c.addEventListener('click', () => {
    spiMode = Number(c.dataset.mode);
    document.querySelectorAll('.mode-card').forEach((x) => x.classList.toggle('active', x === c));
    renderSpi();
  }));
  ['spiTx', 'spiRx'].forEach((id) => $(id).addEventListener('input', renderSpi));
  ['i2cAddr', 'i2cRw', 'i2cData', 'i2cAckAddr', 'i2cAckData'].forEach((id) => $(id).addEventListener('input', renderI2c));

  /* --------------------------------------------------------------------------
     LAB 7: PWM & ADC SENSOR SCALING LAB
     -------------------------------------------------------------------------- */
  function renderPwm() {
    const dutyPct = Number($('pwmDuty').value) || 0;
    const freqHz = Number($('pwmFreq').value) || 1000;
    const vcc = Number($('pwmVcc').value) || 3.3;
    const timerBits = Number($('pwmBits').value) || 8;
    const p = E.computePwm({ freqHz, dutyPct, vcc, timerBits });

    $('pwmDutyVal').textContent = dutyPct + '%';
    $('pwmFreqVal').textContent = freqHz >= 1000 ? (freqHz / 1000).toFixed(1) + ' kHz' : freqHz + ' Hz';
    $('pwmFreqTag').textContent = $('pwmFreqVal').textContent;
    $('pwmVavgTag').textContent = `V_avg = ${p.vAvg.toFixed(2)} V`;
    $('pwmVavg').textContent = p.vAvg.toFixed(3) + ' V';
    $('pwmVrms').textContent = p.vRms.toFixed(3) + ' V';
    $('pwmPeriod').textContent = p.periodUs >= 1000 ? (p.periodUs / 1000).toFixed(2) + ' ms' : p.periodUs.toFixed(1) + ' µs';
    $('pwmOcr').textContent = `${p.compareCount} / ${p.maxTimer}`;
    $('pwmTimeSub').textContent = `ON ${p.onTimeUs.toFixed(1)}µs · OFF ${p.offTimeUs.toFixed(1)}µs`;

    // LED & Motor preview
    const alpha = Math.max(0.05, dutyPct / 100);
    const led = $('ledBulb');
    led.style.background = `radial-gradient(circle at 35% 35%, rgba(254,240,138,${alpha}), rgba(251,191,36,${alpha * 0.7}))`;
    led.style.boxShadow = dutyPct > 5 ? `0 0 ${Math.round(dutyPct * 0.3)}px rgba(251,191,36,${alpha * 0.85})` : 'none';
    $('ledPct').textContent = dutyPct + '%';
    const rotor = $('motorRotor');
    if (dutyPct === 0) {
      rotor.style.animation = 'none';
    } else {
      const dur = Math.max(0.18, 2.2 - (dutyPct / 100) * 1.98);
      rotor.style.animation = `dspSpin ${dur.toFixed(2)}s linear infinite`;
    }
    $('motorRpm').textContent = dutyPct + '% Speed';

    // PWM SVG (4 cycles)
    const W = 760, H = 190, pad = { l: 48, r: 16, t: 20, b: 28 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const cycles = 4;
    const cycW = pw / cycles;
    const yHi = pad.t + 16, yLo = pad.t + ph - 12;
    const yAvg = yLo - (dutyPct / 100) * (yLo - yHi);

    let svg = svgGrid(W, H, pad, { rows: 2, cols: 4 });
    svg += `<text x="${pad.l - 6}" y="${yHi + 4}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">${vcc.toFixed(1)}V</text>`;
    svg += `<text x="${pad.l - 6}" y="${yLo + 4}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">0.0V</text>`;

    let d = '';
    for (let c = 0; c < cycles; c++) {
      const x0 = pad.l + c * cycW;
      const xOn = x0 + (dutyPct / 100) * cycW;
      const x1 = x0 + cycW;
      if (dutyPct === 0) {
        d += (c === 0 ? `M${x0},${yLo}` : '') + ` L${x1},${yLo}`;
      } else if (dutyPct === 100) {
        d += (c === 0 ? `M${x0},${yHi}` : '') + ` L${x1},${yHi}`;
      } else {
        svg += `<rect x="${x0.toFixed(1)}" y="${yHi}" width="${(xOn - x0).toFixed(1)}" height="${yLo - yHi}" fill="#38bdf8" fill-opacity="0.1"/>`;
        d += (c === 0 ? `M${x0.toFixed(1)},${yLo}` : ` L${x0.toFixed(1)},${yLo}`) + ` L${x0.toFixed(1)},${yHi} L${xOn.toFixed(1)},${yHi} L${xOn.toFixed(1)},${yLo} L${x1.toFixed(1)},${yLo}`;
      }
      svg += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="9.5">T${c + 1}</text>`;
    }
    svg += `<path d="${d}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`;
    svg += `<line x1="${pad.l}" y1="${yAvg.toFixed(1)}" x2="${W - pad.r}" y2="${yAvg.toFixed(1)}" stroke="#34d399" stroke-width="1.8" stroke-dasharray="6 4"/>`;
    svg += `<text x="${W - pad.r - 4}" y="${Math.max(yHi + 10, yAvg - 5).toFixed(1)}" text-anchor="end" fill="#6ee7b7" font-family="monospace" font-size="10">V_avg = ${p.vAvg.toFixed(2)} V</text>`;
    $('pwmSvg').innerHTML = svg;
  }

  function renderAdc(source) {
    const bits = Number($('adcBits').value) || 12;
    const vRef = Number($('adcVref').value) || 3.3;
    const sensor = $('adcSensor').value;
    const res = E.convertAdc({
      source: source || 'voltage',
      bits,
      vRef,
      sensor,
      raw: $('adcRaw').value,
      voltage: $('adcVolt').value,
      tempC: $('adcTemp').value
    });

    if (source !== 'raw') $('adcRaw').value = res.raw;
    if (source !== 'voltage') $('adcVolt').value = res.voltage.toFixed(3);
    if (source !== 'temp') $('adcTemp').value = res.tempC.toFixed(2);
    $('adcRaw').max = String(res.maxCount);
    $('adcVolt').max = String(vRef);

    $('adcResTag').textContent = `${bits}-bit · ${res.lsbMv.toFixed(3)} mV/LSB`;
    $('adcHex').textContent = res.hexRaw;
    $('adcPctFs').textContent = `${res.pctFs.toFixed(1)}% full-scale (${res.raw}/${res.maxCount})`;
    $('adcQVolt').textContent = res.voltage.toFixed(4) + ' V';
    $('adcLsbSub').textContent = `LSB = ${res.lsbMv.toFixed(3)} mV`;
    $('adcTempF').textContent = res.tempF.toFixed(1) + ' °F';
    $('adcTempRes').textContent = `Step ≈ ${res.tempResC.toFixed(3)} °C`;
    $('adcSnr').textContent = (6.02 * bits + 1.76).toFixed(2) + ' dB';
  }

  ['pwmDuty', 'pwmFreq', 'pwmVcc', 'pwmBits'].forEach((id) => $(id).addEventListener('input', renderPwm));
  $('adcRaw').addEventListener('input', () => renderAdc('raw'));
  $('adcVolt').addEventListener('input', () => renderAdc('voltage'));
  $('adcTemp').addEventListener('input', () => renderAdc('temp'));
  ['adcBits', 'adcVref', 'adcSensor'].forEach((id) => $(id).addEventListener('change', () => renderAdc('voltage')));

  /* --------------------------------------------------------------------------
     LAB 8: PID CONTROL LOOP LIVE TUNER
     -------------------------------------------------------------------------- */
  function applyPidPreset(presetKey) {
    const plantKey = $('pidPlant').value;
    const pre = E.PID_PLANTS[plantKey].presets[presetKey];
    if (!pre) return;
    $('pidKp').value = pre.kp;
    $('pidKi').value = pre.ki;
    $('pidKd').value = pre.kd;
    $('pidAw').checked = pre.antiWindup;
    document.querySelectorAll('.pid-pre').forEach((b) => b.classList.toggle('active', b.dataset.pre === presetKey));
    renderPid();
  }

  function renderPid() {
    const plantKey = $('pidPlant').value;
    const kp = Number($('pidKp').value) || 0;
    const ki = Number($('pidKi').value) || 0;
    const kd = Number($('pidKd').value) || 0;
    const antiWindup = $('pidAw').checked;
    const disturbance = $('pidDist').checked;

    $('pidKpVal').textContent = kp.toFixed(1);
    $('pidKiVal').textContent = ki.toFixed(2);
    $('pidKdVal').textContent = kd.toFixed(2);

    const sim = E.simulatePid({ plant: plantKey, kp, ki, kd, antiWindup, disturbance });
    const m = sim.metrics;
    const pl = sim.plant;

    $('pidPlotTitle').textContent = `Closed-Loop Step Response — ${pl.name}`;
    $('pidPlantTag').textContent = pl.unit;
    $('pidUMaxTag').textContent = `0 .. ${pl.uMax} (${antiWindup ? 'Anti-Windup ON' : 'Windup Unclamped'})`;

    $('pidRise').textContent = m.riseTime !== null ? m.riseTime.toFixed(2) + ' s' : '—';
    $('pidOs').textContent = m.overshootPct.toFixed(1) + '%';
    $('pidOs').className = 'kpi-value ' + (m.overshootPct > 20 ? 'err' : (m.overshootPct > 8 ? 'warn' : 'ok'));
    $('pidPeakSub').textContent = `Peak: ${m.peak.toFixed(2)} ${pl.unit}`;
    $('pidSettle').textContent = m.settlingTime !== null ? m.settlingTime.toFixed(2) + ' s' : 'Not settled';
    $('pidSettle').className = 'kpi-value ' + (m.settled ? 'ok' : 'warn');
    $('pidSse').textContent = `${m.steadyStateError.toFixed(2)} ${pl.unit}`;
    $('pidSse').className = 'kpi-value ' + (m.steadyStateErrorPct < 2 ? 'ok' : (m.steadyStateErrorPct < 10 ? 'warn' : 'err'));
    $('pidSsePct').textContent = `${m.steadyStateErrorPct.toFixed(2)}% of setpoint`;
    $('pidIae').textContent = m.iae.toFixed(1);

    // Step Response SVG
    const W = 760, H = 280, pad = { l: 50, r: 16, t: 18, b: 30 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const tMax = sim.t[sim.t.length - 1];
    const yMax = Math.max(pl.setpoint * 1.45, m.peak * 1.12);
    const toX = (t) => pad.l + (t / tMax) * pw;
    const toY = (v) => pad.t + ph - (Math.max(-0.1 * yMax, Math.min(yMax, v)) / yMax) * ph;

    let svg = svgGrid(W, H, pad, { rows: 5, cols: 5 });
    // ±2% settling band
    const bTop = toY(pl.setpoint * 1.02), bBot = toY(pl.setpoint * 0.98);
    svg += `<rect x="${pad.l}" y="${bTop.toFixed(1)}" width="${pw}" height="${Math.max(2, bBot - bTop).toFixed(1)}" fill="#34d399" fill-opacity="0.16"/>`;
    // Disturbance window
    if (disturbance) {
      const dx1 = toX(tMax * 0.58), dx2 = toX(tMax * 0.72);
      svg += `<rect x="${dx1.toFixed(1)}" y="${pad.t}" width="${(dx2 - dx1).toFixed(1)}" height="${ph}" fill="#fb7185" fill-opacity="0.1"/>`;
      svg += `<text x="${((dx1 + dx2) / 2).toFixed(1)}" y="${pad.t + 12}" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="9">LOAD</text>`;
    }
    // Setpoint line
    svg += `<line x1="${pad.l}" y1="${toY(pl.setpoint).toFixed(1)}" x2="${W - pad.r}" y2="${toY(pl.setpoint).toFixed(1)}" stroke="#fbbf24" stroke-width="1.8" stroke-dasharray="6 4"/>`;
    for (let i = 0; i <= 5; i++) {
      const yv = (i / 5) * yMax;
      svg += `<text x="${pad.l - 6}" y="${(toY(yv) + 4).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9.5">${yv.toFixed(0)}</text>`;
    }
    for (let j = 0; j <= 5; j++) {
      const tv = (j / 5) * tMax;
      svg += `<text x="${toX(tv).toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10">${tv.toFixed(1)} s</text>`;
    }
    svg += `<path d="${polyline(sim.y.map((v, i) => [toX(sim.t[i]), toY(v)]))}" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`;
    $('pidSvg').innerHTML = svg;

    // Control Output u(t) SVG
    const UW = 760, UH = 120, up = { l: 50, r: 16, t: 14, b: 22 };
    const upw = UW - up.l - up.r, uph = UH - up.t - up.b;
    const uToY = (v) => up.t + uph - (v / pl.uMax) * uph;
    let usvg = svgGrid(UW, UH, up, { rows: 2, cols: 5 });
    usvg += `<text x="${up.l - 6}" y="${(up.t + 6).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9">${pl.uMax}</text>`;
    usvg += `<text x="${up.l - 6}" y="${(up.t + uph).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="9">0</text>`;
    usvg += `<path d="${polyline(sim.u.map((v, i) => [up.l + (sim.t[i] / tMax) * upw, uToY(v)]))}" fill="none" stroke="#c084fc" stroke-width="2"/>`;
    $('pidUSvg').innerHTML = usvg;
  }

  document.querySelectorAll('.pid-pre').forEach((b) => b.addEventListener('click', () => applyPidPreset(b.dataset.pre)));
  $('pidPlant').addEventListener('change', () => applyPidPreset('pid_tuned'));
  ['pidKp', 'pidKi', 'pidKd'].forEach((id) => $(id).addEventListener('input', () => {
    document.querySelectorAll('.pid-pre').forEach((b) => b.classList.remove('active'));
    renderPid();
  }));
  ['pidAw', 'pidDist'].forEach((id) => $(id).addEventListener('change', renderPid));

  /* --------------------------------------------------------------------------
     TUTORIAL MODAL (18 LESSONS, localStorage PROGRESS)
     -------------------------------------------------------------------------- */
  const TUT_KEY = 'dsp_studio_tut_done_v1';
  let tutDone = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(TUT_KEY) || '[]');
    if (Array.isArray(saved)) tutDone = new Set(saved);
  } catch (_) {}
  let tutIdx = 0;

  function saveTut() {
    try { localStorage.setItem(TUT_KEY, JSON.stringify(Array.from(tutDone))); } catch (_) {}
  }

  function renderTutorial() {
    if (!TUTORIALS.length) return;
    const pct = Math.round((tutDone.size / TUTORIALS.length) * 100);
    $('tutProgFill').style.width = pct + '%';
    $('tutProgPct').textContent = `${tutDone.size}/${TUTORIALS.length} (${pct}%)`;
    $('tutProgress').textContent = `${tutIdx + 1} / ${TUTORIALS.length}`;

    $('tutSidebar').innerHTML = TUTORIALS.map((t, i) => `
      <button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-ti="${i}">
        <span class="tut-nav-title">${esc(t.title)}${tutDone.has(t.id) ? '<span class="tut-done-dot">✓</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(t.level)} &bull; ${esc(t.est)}</span>
      </button>`).join('');
    $('tutSidebar').querySelectorAll('.tut-nav-item').forEach((b) => {
      b.addEventListener('click', () => { tutIdx = Number(b.dataset.ti); renderTutorial(); });
    });

    const cur = TUTORIALS[tutIdx];
    const done = tutDone.has(cur.id);
    $('tutContent').innerHTML = `
      <div class="row-gap mb-8"><span class="tag">${esc(cur.level)}</span><span class="tag purple">${esc(cur.est)}</span></div>
      <h3>${esc(cur.title)}</h3>
      ${cur.body}
      <div class="tut-done-bar">
        <label class="inline-lbl" style="cursor:pointer;"><input type="checkbox" id="tutCheckDone" ${done ? 'checked' : ''} /> Mark lesson complete</label>
        <button id="tutOpenLab" class="btn btn-accent btn-sm">${esc(cur.labLabel || 'Open Live Lab')} &rarr;</button>
      </div>`;
    $('tutCheckDone').addEventListener('change', (e) => {
      if (e.target.checked) tutDone.add(cur.id); else tutDone.delete(cur.id);
      saveTut();
      renderTutorial();
    });
    $('tutOpenLab').addEventListener('click', () => {
      $('tutModal').classList.add('hidden');
      switchView(cur.labView);
    });
    $('btnTutPrev').disabled = tutIdx === 0;
    $('btnTutNext').disabled = tutIdx === TUTORIALS.length - 1;
    $('tutContent').scrollTop = 0;
  }

  $('btnTutorial').addEventListener('click', () => { $('tutModal').classList.remove('hidden'); renderTutorial(); });
  $('btnCloseTut').addEventListener('click', () => $('tutModal').classList.add('hidden'));
  $('btnTutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
  $('btnTutNext').addEventListener('click', () => { if (tutIdx < TUTORIALS.length - 1) { tutIdx++; renderTutorial(); } });
  $('btnResetTut').addEventListener('click', () => { tutDone.clear(); saveTut(); renderTutorial(); });

  /* --------------------------------------------------------------------------
     REFERENCE MODAL (? Ref)
     -------------------------------------------------------------------------- */
  let refCat = 'All';
  function renderRef() {
    const cats = ['All', ...Array.from(new Set(REFERENCE.map((r) => r.cat)))];
    $('refCats').innerHTML = cats.map((c) => `<button class="chip ${c === refCat ? 'ok' : 'muted'}" data-rc="${esc(c)}">${esc(c)}</button>`).join('');
    $('refCats').querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', () => { refCat = b.dataset.rc; renderRef(); });
    });
    const q = $('refSearch').value.trim().toLowerCase();
    const list = REFERENCE.filter((r) => (refCat === 'All' || r.cat === refCat) && (!q || (r.title + r.code + r.notes + r.cat).toLowerCase().includes(q)));
    $('refBody').innerHTML = list.length ? list.map((r) => `
      <div>
        <div class="ref-section-title">${esc(r.cat)} — ${esc(r.title)}</div>
        <pre class="code-block mt-0">${esc(r.code)}</pre>
        <div class="small muted">${esc(r.notes)}</div>
      </div>`).join('') : '<div class="muted small">No reference items matched your search.</div>';
  }
  $('btnRef').addEventListener('click', () => {
    $('refModal').classList.remove('hidden');
    renderRef();
    $('refSearch').focus({ preventScroll: true });
  });
  $('btnCloseRef').addEventListener('click', () => $('refModal').classList.add('hidden'));
  $('refSearch').addEventListener('input', renderRef);

  /* --------------------------------------------------------------------------
     COMMAND PALETTE (Ctrl+K)
     -------------------------------------------------------------------------- */
  function buildPaletteItems() {
    const items = [];
    VIEW_ORDER.forEach((v, i) => items.push({ cat: `Lab ${i + 1}`, label: VIEW_LABELS[v], action: () => switchView(v) }));
    TUTORIALS.forEach((t, i) => items.push({ cat: `Lesson (${t.level})`, label: t.title, action: () => { tutIdx = i; $('tutModal').classList.remove('hidden'); renderTutorial(); } }));
    REFERENCE.forEach((r) => items.push({ cat: 'Ref', label: `${r.cat}: ${r.title}`, action: () => { refCat = 'All'; $('refSearch').value = r.title; $('refModal').classList.remove('hidden'); renderRef(); } }));
    return items;
  }
  const palItems = buildPaletteItems();
  let palActive = 0;

  function renderPalette() {
    const q = $('palInput').value.trim().toLowerCase();
    const list = palItems.filter((it) => !q || (it.label + ' ' + it.cat).toLowerCase().includes(q)).slice(0, 22);
    palActive = Math.min(palActive, Math.max(0, list.length - 1));
    $('palList').innerHTML = list.map((it, i) => `<button class="pal-item ${i === palActive ? 'active' : ''}" data-pi="${i}"><span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`).join('');
    $('palList').querySelectorAll('.pal-item').forEach((b) => {
      b.addEventListener('click', () => { $('palModal').classList.add('hidden'); list[Number(b.dataset.pi)].action(); });
    });
  }
  function openPalette() {
    $('palModal').classList.remove('hidden');
    $('palInput').value = '';
    palActive = 0;
    renderPalette();
    $('palInput').focus({ preventScroll: true });
  }
  $('btnPalette').addEventListener('click', openPalette);
  $('palInput').addEventListener('input', () => { palActive = 0; renderPalette(); });
  $('palInput').addEventListener('keydown', (e) => {
    const btns = $('palList').querySelectorAll('.pal-item');
    if (e.key === 'ArrowDown') { e.preventDefault(); palActive = Math.min(btns.length - 1, palActive + 1); renderPalette(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); palActive = Math.max(0, palActive - 1); renderPalette(); }
    if (e.key === 'Enter' && btns[palActive]) { btns[palActive].click(); }
  });

  ['tutModal', 'refModal', 'palModal'].forEach((id) => {
    $(id).addEventListener('click', (e) => { if (e.target === $(id)) $(id).classList.add('hidden'); });
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if (e.key === 'Escape') {
      ['tutModal', 'refModal', 'palModal'].forEach((id) => $(id).classList.add('hidden'));
      return;
    }
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (e.key === '?') {
      $('refModal').classList.remove('hidden');
      renderRef();
      $('refSearch').focus({ preventScroll: true });
      return;
    }
    const n = Number(e.key);
    if (n >= 1 && n <= 8) switchView(VIEW_ORDER[n - 1]);
  });

  /* --------------------------------------------------------------------------
     BOOT ALL 8 LABS
     -------------------------------------------------------------------------- */
  buildFsSliders();
  applyFsPreset('square');
  renderSampling();
  renderFFT();
  renderFilters();
  renderUart();
  renderSpi();
  renderI2c();
  renderPwm();
  renderAdc('voltage');
  applyPidPreset('pid_tuned');
})();
