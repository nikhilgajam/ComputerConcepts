/* ============================================================================
   Spatial Databases & Geospatial Studio — Interactive App Controller (js/app.js)
   ============================================================================ */
(function () {
  'use strict';

  const G = window.GeoEngines;
  const REF = window.GEO_REFERENCE || [];
  const TUT = window.GEO_TUTORIAL || [];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmt = (n, d = 2) => Number.isFinite(n) ? n.toFixed(d) : '—';

  const VIEW_ORDER = ['haversine', 'geohash', 'quadtree', 'rtree', 'pip', 'projections', 'dispatch', 'postgis'];
  const VIEW_LABELS = {
    haversine: 'Haversine & Great Circle',
    geohash: 'Geohash Base32',
    quadtree: 'QuadTree Index',
    rtree: 'R-Tree MBR Hierarchy',
    pip: 'Point-in-Polygon',
    projections: 'Projections & Tissot',
    dispatch: 'Driver Dispatch Sim',
    postgis: 'PostGIS, GeoJSON & WKT'
  };

  function toast(msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    $('toastWrap').appendChild(el);
    setTimeout(() => { el.remove(); }, 2600);
  }

  function svgCoords(svg, evt, vw, vh) {
    const rect = svg.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / Math.max(1, rect.width)) * vw,
      y: ((evt.clientY - rect.top) / Math.max(1, rect.height)) * vh
    };
  }

  function kpiHtml(items) {
    return items.map(it =>
      `<div class="kpi-card"><span class="kpi-label">${esc(it.label)}</span>` +
      `<span class="kpi-value ${it.cls || ''}">${esc(it.value)}</span>` +
      `<span class="kpi-sub">${esc(it.sub || '')}</span></div>`
    ).join('');
  }

  // Deterministic PRNG for clean repeatable presets
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ============================================================================
  // NAVIGATION, MODALS, COMMAND PALETTE & SHORTCUTS
  // ============================================================================
  let currentView = 'haversine';
  function switchView(viewId) {
    if (!VIEW_ORDER.includes(viewId)) return;
    currentView = viewId;
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.toggle('active', btn.dataset.view === viewId));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + viewId));
    if (viewId === 'haversine') renderHaversine();
    else if (viewId === 'geohash') renderGeohash();
    else if (viewId === 'quadtree') renderQuadTree();
    else if (viewId === 'rtree') renderRTree();
    else if (viewId === 'pip') renderPIP();
    else if (viewId === 'projections') renderProjections();
    else if (viewId === 'dispatch') renderDispatch();
    else if (viewId === 'postgis') renderPostGIS();
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
  }
  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  // ============================================================================
  // TUTORIAL MODAL (18 Lessons, localStorage progress, checkboxes, Open Lab)
  // ============================================================================
  const TUT_STORAGE = 'geo_studio_tut_done_v1';
  let tutIdx = 0;
  let tutDone = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(TUT_STORAGE) || '[]');
    if (Array.isArray(saved)) tutDone = new Set(saved);
  } catch (_) {}

  function saveTutDone() {
    try { localStorage.setItem(TUT_STORAGE, JSON.stringify([...tutDone])); } catch (_) {}
  }

  function renderTutorial() {
    const total = TUT.length;
    const lesson = TUT[tutIdx] || TUT[0];
    if (!lesson) return;
    $('tutMeta').textContent = `${tutIdx + 1} / ${total}`;
    const doneCount = tutDone.size;
    $('tutProgFill').style.width = `${Math.round((doneCount / Math.max(1, total)) * 100)}%`;
    $('tutProgText').textContent = `${doneCount} / ${total} done`;

    $('tutNavList').innerHTML = TUT.map((l, i) => {
      const done = tutDone.has(l.id);
      return `<button class="tut-nav-item ${i === tutIdx ? 'active' : ''}" data-tut-idx="${i}">
        <span class="tut-nav-title">${i + 1}. ${esc(l.title)}${done ? '<span class="tut-done-dot">&#10003;</span>' : ''}</span>
        <span class="tut-nav-badge">${esc(l.level)} &bull; ${esc(VIEW_LABELS[l.lab] || l.lab)}</span>
      </button>`;
    }).join('');

    const isDone = tutDone.has(lesson.id);
    $('tutContent').innerHTML =
      `<div class="row-gap"><span class="tag ${lesson.level === 'Beginner' ? 'ok' : (lesson.level === 'Intermediate' ? 'warn' : 'purple')}">${esc(lesson.level)}</span>` +
      `<span class="tag">${esc(VIEW_LABELS[lesson.lab] || lesson.lab)}</span></div>` +
      `<h3>${esc(lesson.title)}</h3>` +
      lesson.html +
      `<div class="tut-done-bar">` +
      `<label class="check-row"><input type="checkbox" id="tutDoneChk" ${isDone ? 'checked' : ''} /> Mark lesson complete (saved locally)</label>` +
      `<span class="muted small">Lesson ${tutIdx + 1} of ${total}</span>` +
      `</div>`;

    $('tutPrev').disabled = tutIdx === 0;
    $('tutNext').disabled = tutIdx === total - 1;
    $('tutDoneChk').addEventListener('change', (e) => {
      if (e.target.checked) tutDone.add(lesson.id); else tutDone.delete(lesson.id);
      saveTutDone();
      renderTutorial();
    });
  }

  // ============================================================================
  // REFERENCE MODAL
  // ============================================================================
  function renderReference(query = '') {
    const q = query.trim().toLowerCase();
    let count = 0;
    const html = REF.map(sec => {
      const rows = sec.rows.filter(r => !q || sec.section.toLowerCase().includes(q) || r.some(c => String(c).toLowerCase().includes(q)));
      if (!rows.length) return '';
      count += rows.length;
      return `<div><h4 class="ref-section-title">${esc(sec.section)}</h4>` +
        `<div class="table-wrap"><table class="mono-table"><thead><tr>${sec.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` +
        `<tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
    }).join('');
    $('refBody').innerHTML = html || `<div class="muted">No reference rows match "${esc(query)}".</div>`;
    $('refCount').textContent = `${count} entries`;
  }

  // ============================================================================
  // COMMAND PALETTE
  // ============================================================================
  let palItems = [];
  let palActive = 0;
  function buildPaletteItems() {
    const items = [];
    VIEW_ORDER.forEach((v, idx) => {
      items.push({ cat: 'LAB ' + (idx + 1), label: VIEW_LABELS[v], act: () => switchView(v) });
    });
    TUT.forEach((l, idx) => {
      items.push({
        cat: 'TUTORIAL',
        label: `${l.title} (${l.level})`,
        act: () => { tutIdx = idx; renderTutorial(); openModal('tutModal'); }
      });
    });
    REF.forEach(sec => {
      sec.rows.forEach(r => {
        items.push({
          cat: 'REF',
          label: `${r[0]} — ${r[1]}`,
          act: () => { $('refSearch').value = r[0]; renderReference(r[0]); openModal('refModal'); }
        });
      });
    });
    return items;
  }

  function renderPalette(q = '') {
    const all = buildPaletteItems();
    const s = q.trim().toLowerCase();
    palItems = all.filter(it => !s || it.label.toLowerCase().includes(s) || it.cat.toLowerCase().includes(s)).slice(0, 32);
    if (palActive >= palItems.length) palActive = 0;
    $('palList').innerHTML = palItems.map((it, i) =>
      `<button class="pal-item ${i === palActive ? 'active' : ''}" data-pal-idx="${i}">` +
      `<span>${esc(it.label)}</span><span class="pal-cat">${esc(it.cat)}</span></button>`
    ).join('') || `<div class="muted small" style="padding:12px;">No matches found.</div>`;
  }

  // ============================================================================
  // LAB 1: HAVERSINE, BEARING & GREAT CIRCLE
  // ============================================================================
  const hvState = {
    latA: 40.7128, lonA: -74.0060,
    latB: 51.5074, lonB: -0.1278,
    mode: 'A'
  };

  function lonLatToMap(lon, lat, w = 960, h = 440) {
    return { x: ((lon + 180) / 360) * w, y: ((90 - lat) / 180) * h };
  }

  function renderHaversine() {
    const { latA, lonA, latB, lonB } = hvState;
    const h = G.haversine(latA, lonA, latB, lonB);
    const brgI = G.initialBearing(latA, lonA, latB, lonB);
    const brgF = G.finalBearing(latA, lonA, latB, lonB);
    const mid = G.midpoint(latA, lonA, latB, lonB);
    const rhumb = G.rhumbInfo(latA, lonA, latB, lonB);
    const diffPct = h.distanceKm > 0.01 ? ((rhumb.distanceKm - h.distanceKm) / h.distanceKm) * 100 : 0;

    $('hvLatA').value = fmt(latA, 4); $('hvLonA').value = fmt(lonA, 4);
    $('hvLatB').value = fmt(latB, 4); $('hvLonB').value = fmt(lonB, 4);

    $('hvKpis').innerHTML = kpiHtml([
      { label: 'Great-Circle (km)', value: `${fmt(h.distanceKm, 1)} km`, sub: `${fmt(h.distanceMi, 1)} miles`, cls: 'ok' },
      { label: 'Initial Bearing', value: `${fmt(brgI, 1)}°`, sub: `Compass: ${G.compassDir(brgI)}`, cls: 'accent' },
      { label: 'Final Bearing', value: `${fmt(brgF, 1)}°`, sub: `Δ turn: ${fmt(Math.abs(((brgF - brgI + 540) % 360) - 180), 1)}°`, cls: 'accent' },
      { label: 'Midpoint', value: `${fmt(mid.lat, 2)}°, ${fmt(mid.lon, 2)}°`, sub: 'Halfway on sphere' },
      { label: 'Rhumb Line', value: `${fmt(rhumb.distanceKm, 1)} km`, sub: `+${fmt(Math.max(0, diffPct), 2)}% vs GC (const ${fmt(rhumb.bearingDeg, 1)}°)`, cls: diffPct > 2 ? 'warn' : '' }
    ]);

    $('hvMathBox').textContent =
`P₁ = (${fmt(latA, 4)}°, ${fmt(lonA, 4)}°)    P₂ = (${fmt(latB, 4)}°, ${fmt(lonB, 4)}°)
Δφ = ${fmt(h.dLatRad, 6)} rad   Δλ = ${fmt(h.dLonRad, 6)} rad

a  = sin²(Δφ/2) + cos(φ₁)·cos(φ₂)·sin²(Δλ/2)
   = ${h.a.toFixed(8)}

c  = 2 · atan2(√a, √(1−a))
   = ${h.c.toFixed(8)} rad  (${fmt(h.c * 180 / Math.PI, 3)}°)

d  = R · c = 6371.0088 × ${h.c.toFixed(6)}
   = ${fmt(h.distanceKm, 3)} km  (${fmt(h.distanceMi, 3)} mi)

Flight est. @ 880 km/h ≈ ${fmt(h.distanceKm / 880, 2)} hrs
Rhumb line extra path  = ${fmt(Math.max(0, rhumb.distanceKm - h.distanceKm), 2)} km`;

    // Build World SVG
    const W = 960, H = 440;
    let s = `<rect width="${W}" height="${H}" fill="#070c14"/>`;
    // Graticule
    for (let lon = -150; lon <= 150; lon += 30) {
      const x = lonLatToMap(lon, 0, W, H).x;
      s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#162235" stroke-width="${lon === 0 ? 1.4 : 0.8}"/>`;
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = lonLatToMap(0, lat, W, H).y;
      s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${lat === 0 ? '#243b55' : '#162235'}" stroke-width="${lat === 0 ? 1.4 : 0.8}"/>`;
    }
    // Landmasses
    G.WORLD_LAND.forEach(land => {
      const d = land.ring.map((pt, i) => {
        const p = lonLatToMap(pt[0], pt[1], W, H);
        return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
      }).join(' ') + ' Z';
      s += `<path d="${d}" fill="#131e2e" stroke="#283d59" stroke-width="1"/>`;
    });

    // Rhumb line (straight in equirectangular approximation; split antimeridian)
    const pA = lonLatToMap(lonA, latA, W, H);
    const pB = lonLatToMap(lonB, latB, W, H);
    if (Math.abs(lonB - lonA) <= 180) {
      s += `<line x1="${pA.x.toFixed(1)}" y1="${pA.y.toFixed(1)}" x2="${pB.x.toFixed(1)}" y2="${pB.y.toFixed(1)}" stroke="#fb7185" stroke-width="2" stroke-dasharray="6 5" opacity="0.9"/>`;
    } else {
      const pWrap = lonB > lonA ? lonLatToMap(lonB - 360, latB, W, H) : lonLatToMap(lonB + 360, latB, W, H);
      s += `<line x1="${pA.x.toFixed(1)}" y1="${pA.y.toFixed(1)}" x2="${pWrap.x.toFixed(1)}" y2="${pWrap.y.toFixed(1)}" stroke="#fb7185" stroke-width="2" stroke-dasharray="6 5" opacity="0.7"/>`;
    }

    // Great-Circle path (antimeridian safe)
    const gcPts = G.greatCirclePath(latA, lonA, latB, lonB, 72);
    const gcSegs = G.splitAntimeridian(gcPts);
    gcSegs.forEach(seg => {
      const d = seg.map((pt, i) => {
        const p = lonLatToMap(pt.lon, pt.lat, W, H);
        return (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
      }).join(' ');
      s += `<path d="${d}" fill="none" stroke="#34d399" stroke-width="2.8" stroke-linecap="round"/>`;
    });

    // Midpoint marker
    const pm = lonLatToMap(mid.lon, mid.lat, W, H);
    s += `<circle cx="${pm.x.toFixed(1)}" cy="${pm.y.toFixed(1)}" r="5" fill="#fbbf24" stroke="#070c14" stroke-width="1.5"/>`;
    s += `<text x="${(pm.x + 8).toFixed(1)}" y="${(pm.y - 6).toFixed(1)}" fill="#fde68a" font-size="10.5" font-family="monospace">MID</text>`;

    // City dots
    G.CITIES.forEach(c => {
      const p = lonLatToMap(c.lon, c.lat, W, H);
      s += `<g class="svg-node" data-hv-city="${c.id}">` +
        `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#94a3b8" stroke="#070c14" stroke-width="1"/>` +
        `<text x="${(p.x + 6).toFixed(1)}" y="${(p.y + 3.5).toFixed(1)}" fill="#94a3b8" font-size="9.5" font-family="sans-serif">${esc(c.name)}</text></g>`;
    });

    // Active A / B pins
    s += `<circle cx="${pA.x.toFixed(1)}" cy="${pA.y.toFixed(1)}" r="7.5" fill="#34d399" stroke="#ecfdf5" stroke-width="2"/>` +
      `<text x="${pA.x.toFixed(1)}" y="${(pA.y + 3.5).toFixed(1)}" text-anchor="middle" fill="#052e16" font-size="9.5" font-weight="800" font-family="monospace">A</text>`;
    s += `<circle cx="${pB.x.toFixed(1)}" cy="${pB.y.toFixed(1)}" r="7.5" fill="#fbbf24" stroke="#fef9c3" stroke-width="2"/>` +
      `<text x="${pB.x.toFixed(1)}" y="${(pB.y + 3.5).toFixed(1)}" text-anchor="middle" fill="#422006" font-size="9.5" font-weight="800" font-family="monospace">B</text>`;

    $('hvMapSvg').innerHTML = s;
  }

  function initHaversine() {
    const opts = G.CITIES.map(c => `<option value="${c.id}">${esc(c.name)} (${fmt(c.lat, 1)}, ${fmt(c.lon, 1)})</option>`).join('');
    $('hvCityA').innerHTML = opts;
    $('hvCityB').innerHTML = opts;
    $('hvCityA').value = 'nyc';
    $('hvCityB').value = 'lon';

    $('hvModeA').addEventListener('click', () => {
      hvState.mode = 'A'; $('hvModeA').classList.add('active'); $('hvModeB').classList.remove('active');
    });
    $('hvModeB').addEventListener('click', () => {
      hvState.mode = 'B'; $('hvModeB').classList.add('active'); $('hvModeA').classList.remove('active');
    });
    $('hvSwap').addEventListener('click', () => {
      [hvState.latA, hvState.latB] = [hvState.latB, hvState.latA];
      [hvState.lonA, hvState.lonB] = [hvState.lonB, hvState.lonA];
      renderHaversine();
    });
    $('hvCityA').addEventListener('change', (e) => {
      const c = G.CITIES.find(x => x.id === e.target.value);
      if (c) { hvState.latA = c.lat; hvState.lonA = c.lon; renderHaversine(); }
    });
    $('hvCityB').addEventListener('change', (e) => {
      const c = G.CITIES.find(x => x.id === e.target.value);
      if (c) { hvState.latB = c.lat; hvState.lonB = c.lon; renderHaversine(); }
    });
    ['hvLatA', 'hvLonA', 'hvLatB', 'hvLonB'].forEach(id => {
      $(id).addEventListener('change', () => {
        hvState.latA = Math.max(-90, Math.min(90, parseFloat($('hvLatA').value) || 0));
        hvState.lonA = G.wrapLon(parseFloat($('hvLonA').value) || 0);
        hvState.latB = Math.max(-90, Math.min(90, parseFloat($('hvLatB').value) || 0));
        hvState.lonB = G.wrapLon(parseFloat($('hvLonB').value) || 0);
        renderHaversine();
      });
    });
    document.querySelectorAll('[data-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [a, b] = btn.dataset.route.split(',');
        const cA = G.CITIES.find(x => x.id === a), cB = G.CITIES.find(x => x.id === b);
        if (cA && cB) {
          hvState.latA = cA.lat; hvState.lonA = cA.lon; $('hvCityA').value = cA.id;
          hvState.latB = cB.lat; hvState.lonB = cB.lon; $('hvCityB').value = cB.id;
          renderHaversine();
        }
      });
    });
    $('hvMapSvg').addEventListener('click', (e) => {
      const cityEl = e.target.closest('[data-hv-city]');
      if (cityEl) {
        const c = G.CITIES.find(x => x.id === cityEl.dataset.hvCity);
        if (c) {
          if (hvState.mode === 'A') { hvState.latA = c.lat; hvState.lonA = c.lon; $('hvCityA').value = c.id; }
          else { hvState.latB = c.lat; hvState.lonB = c.lon; $('hvCityB').value = c.id; }
          renderHaversine();
          return;
        }
      }
      const pt = svgCoords($('hvMapSvg'), e, 960, 440);
      const lon = (pt.x / 960) * 360 - 180;
      const lat = 90 - (pt.y / 440) * 180;
      if (hvState.mode === 'A') { hvState.latA = lat; hvState.lonA = lon; }
      else { hvState.latB = lat; hvState.lonB = lon; }
      renderHaversine();
    });
  }

  // ============================================================================
  // LAB 2: GEOHASH BASE32 ENCODER, DECODER & 8 NEIGHBORS
  // ============================================================================
  const ghState = { lat: 37.7749, lon: -122.4194, precision: 5 };

  function fmtDim(km) {
    return km >= 1 ? `${fmt(km, 2)} km` : `${fmt(km * 1000, 1)} m`;
  }

  function renderGeohash() {
    const enc = G.geohashEncode(ghState.lat, ghState.lon, ghState.precision);
    const nb = G.geohashNeighbors(enc.hash);
    $('ghLat').value = fmt(ghState.lat, 4);
    $('ghLon').value = fmt(ghState.lon, 4);
    $('ghPrec').value = String(ghState.precision);
    $('ghPrecVal').textContent = `${ghState.precision} chars (${ghState.precision * 5} bits)`;
    $('ghInput').value = enc.hash;
    $('ghCellTag').textContent = enc.hash;

    const minShared = Math.min(...nb.list.map(h => G.commonPrefixLen(enc.hash, h)));
    const seamDrop = minShared < Math.max(1, enc.hash.length - 1);

    $('ghKpis').innerHTML = kpiHtml([
      { label: 'Geohash Code', value: enc.hash, sub: `${enc.precision * 5} interleaved bits`, cls: 'ok' },
      { label: 'Cell Width', value: fmtDim(enc.widthKm), sub: `±${fmt(enc.lonErr, 5)}° lon`, cls: 'accent' },
      { label: 'Cell Height', value: fmtDim(enc.heightKm), sub: `±${fmt(enc.latErr, 5)}° lat`, cls: 'accent' },
      { label: 'Decoded Center', value: `${fmt(enc.centerLat, 3)}°, ${fmt(enc.centerLon, 3)}°`, sub: `Max err ≈ ${fmtDim(Math.hypot(enc.widthKm, enc.heightKm) / 2)}` },
      { label: 'Min Shared Prefix', value: `${minShared} / ${enc.hash.length}`, sub: seamDrop ? 'Major boundary seam!' : 'Smooth locality', cls: seamDrop ? 'warn' : '' }
    ]);

    // 3x3 neighbor grid buttons
    const order = [
      ['NW', nb.nw], ['N', nb.n], ['NE', nb.ne],
      ['W', nb.w], ['CENTER', nb.center], ['E', nb.e],
      ['SW', nb.sw], ['S', nb.s], ['SE', nb.se]
    ];
    $('ghNeighborGrid').innerHTML = order.map(([dir, code]) => {
      const pfx = G.commonPrefixLen(enc.hash, code);
      const isCenter = dir === 'CENTER';
      const isSeam = !isCenter && pfx < Math.max(1, enc.hash.length - 1);
      return `<button class="gh-cell-btn ${isCenter ? 'center' : (isSeam ? 'seam' : '')}" data-gh-jump="${esc(code)}">
        <span class="gh-dir">${dir}</span>
        <span class="gh-code">${esc(code)}</span>
        <span class="gh-pfx">${isCenter ? 'target cell' : `shared: ${pfx}/${enc.hash.length}`}</span>
      </button>`;
    }).join('');

    $('ghPrefixExplain').innerHTML = seamDrop
      ? `<strong>Boundary Seam Detected!</strong> Neighbor(s) share only <code>${minShared}</code> prefix char(s) with <code>${esc(enc.hash)}</code>. A naive <code>LIKE '${esc(enc.hash.slice(0, Math.max(1, enc.hash.length - 1)))}%'</code> query would <strong>miss nearby points</strong> — always query all <strong>9 cells</strong>!`
      : `<strong>9-Cell Rule:</strong> Querying <code>${esc(enc.hash)}</code> plus its 8 adjacent cells guarantees full radial coverage around the target point without edge misses.`;

    // Bit strip
    $('ghBitStrip').innerHTML = enc.steps.map(st =>
      `<span class="bit-cell ${st.axis}" title="Bit ${st.idx} (${st.axis}) char #${st.charIdx}">${st.bit}</span>`
    ).join('');

    // Bit bisection table
    $('ghBitTable').innerHTML = enc.steps.map(st =>
      `<tr><td>${st.idx}</td><td style="color:${st.axis === 'lon' ? '#38bdf8' : '#34d399'};font-weight:700;">${st.axis.toUpperCase()}</td>` +
      `<td>${fmt(st.mid, 5)}°</td><td>${fmt(st.val, 5)}°</td><td><strong>${st.bit}</strong></td>` +
      `<td>[${fmt(st.min, 4)}°, ${fmt(st.max, 4)}°]</td><td>${st.charIdx} → <code>${esc(enc.hash[st.charIdx])}</code></td></tr>`
    ).join('');

    // Subdivision + 3x3 Neighborhood SVG
    const W = 640, H = 400;
    const latSpan = enc.maxLat - enc.minLat;
    const lonSpan = enc.maxLon - enc.minLon;
    const padX = lonSpan * 1.45, padY = latSpan * 1.45;
    const vMinLon = enc.minLon - padX, vMaxLon = enc.maxLon + padX;
    const vMinLat = enc.minLat - padY, vMaxLat = enc.maxLat + padY;
    const toX = lo => ((lo - vMinLon) / (vMaxLon - vMinLon)) * W;
    const toY = la => ((vMaxLat - la) / (vMaxLat - vMinLat)) * H;

    let s = `<rect width="${W}" height="${H}" fill="#070a0f"/>`;
    // Parent bounding box if precision > 1
    if (enc.precision > 1) {
      const parent = G.geohashDecode(enc.hash.slice(0, -1));
      const px = toX(parent.minLon), py = toY(parent.maxLat);
      const pw = toX(parent.maxLon) - px, ph = toY(parent.minLat) - py;
      s += `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${Math.max(0, pw).toFixed(1)}" height="${Math.max(0, ph).toFixed(1)}" fill="rgba(129,140,248,0.06)" stroke="#818cf8" stroke-width="1.5" stroke-dasharray="6 4"/>`;
      s += `<text x="${(px + 6).toFixed(1)}" y="${Math.max(14, py + 14).toFixed(1)}" fill="#a5b4fc" font-size="11" font-family="monospace">Parent: ${esc(parent.hash)}</text>`;
    }

    // Draw all 9 cells
    order.forEach(([dir, code]) => {
      const c = G.geohashDecode(code);
      const isCenter = dir === 'CENTER';
      const pfx = G.commonPrefixLen(enc.hash, code);
      const isSeam = !isCenter && pfx < Math.max(1, enc.hash.length - 1);
      // Handle antimeridian cell placement near target
      let cMinLon = c.minLon, cMaxLon = c.maxLon;
      if (cMinLon - enc.centerLon > 180) { cMinLon -= 360; cMaxLon -= 360; }
      if (enc.centerLon - cMaxLon > 180) { cMinLon += 360; cMaxLon += 360; }
      const x = toX(cMinLon), y = toY(c.maxLat);
      const w = Math.max(2, toX(cMaxLon) - x), h = Math.max(2, toY(c.minLat) - y);
      const fill = isCenter ? 'rgba(52,211,153,0.18)' : (isSeam ? 'rgba(251,191,36,0.13)' : 'rgba(56,189,248,0.09)');
      const stroke = isCenter ? '#34d399' : (isSeam ? '#fbbf24' : '#38bdf8');
      s += `<g class="svg-node" data-gh-jump="${esc(code)}">` +
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${isCenter ? 2.4 : 1.2}"/>` +
        `<text x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2 - 4).toFixed(1)}" text-anchor="middle" fill="${isCenter ? '#ecfdf5' : '#cbd5e1'}" font-size="13" font-weight="700" font-family="monospace">${esc(code)}</text>` +
        `<text x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2 + 12).toFixed(1)}" text-anchor="middle" fill="#94a3b8" font-size="9.5" font-family="monospace">${dir}</text></g>`;
    });

    // Target point dot
    const tx = toX(ghState.lon), ty = toY(ghState.lat);
    s += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="6" fill="#fbbf24" stroke="#070a0f" stroke-width="2"/>`;
    $('ghSvg').innerHTML = s;
    $('ghSeamNote').textContent = `Bounds: lat [${fmt(enc.minLat, 5)}°, ${fmt(enc.maxLat, 5)}°] • lon [${fmt(enc.minLon, 5)}°, ${fmt(enc.maxLon, 5)}°]`;
  }

  function initGeohash() {
    const sync = () => {
      ghState.lat = Math.max(-89.99, Math.min(89.99, parseFloat($('ghLat').value) || 0));
      ghState.lon = G.wrapLon(parseFloat($('ghLon').value) || 0);
      ghState.precision = parseInt($('ghPrec').value, 10) || 5;
      renderGeohash();
    };
    $('ghLat').addEventListener('change', sync);
    $('ghLon').addEventListener('change', sync);
    $('ghPrec').addEventListener('input', sync);
    $('ghDecodeBtn').addEventListener('click', () => {
      try {
        const d = G.geohashDecode($('ghInput').value);
        ghState.lat = d.lat; ghState.lon = d.lon; ghState.precision = Math.min(9, d.precision);
        renderGeohash();
        toast(`Decoded "${d.hash}" → (${fmt(d.lat, 4)}, ${fmt(d.lon, 4)})`, 'ok');
      } catch (err) {
        toast(err.message, 'err');
      }
    });
    document.querySelectorAll('[data-gh-city]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [la, lo] = btn.dataset.ghCity.split(',').map(Number);
        ghState.lat = la; ghState.lon = lo;
        renderGeohash();
      });
    });
    const jumpHandler = (e) => {
      const el = e.target.closest('[data-gh-jump]');
      if (!el) return;
      const d = G.geohashDecode(el.dataset.ghJump);
      ghState.lat = d.centerLat; ghState.lon = d.centerLon;
      renderGeohash();
    };
    $('ghNeighborGrid').addEventListener('click', jumpHandler);
    $('ghSvg').addEventListener('click', jumpHandler);
  }

  // ============================================================================
  // LAB 3: QUADTREE SPATIAL INDEX
  // ============================================================================
  const qtState = {
    W: 1000, H: 500,
    capacity: 4,
    mode: 'query', // 'query' | 'add'
    shape: 'circle', // 'circle' | 'rect'
    qx: 500, qy: 250, radius: 95,
    dragging: false,
    points: []
  };

  function seedQuadPoints(preset) {
    const rng = mulberry32(preset === 'clusters' ? 42 : preset === 'uniform' ? 108 : 77);
    const pts = [];
    if (preset === 'clusters') {
      const hubs = [[200, 160, 32], [540, 210, 38], [790, 330, 34], [320, 380, 22]];
      let id = 1;
      hubs.forEach(([hx, hy, n]) => {
        for (let i = 0; i < n; i++) {
          const a = rng() * Math.PI * 2, r = (rng() + rng()) * 55;
          pts.push({ id: id++, x: Math.max(12, Math.min(988, hx + Math.cos(a) * r)), y: Math.max(12, Math.min(488, hy + Math.sin(a) * r)) });
        }
      });
    } else if (preset === 'uniform') {
      for (let i = 0; i < 120; i++) pts.push({ id: i + 1, x: 15 + rng() * 970, y: 15 + rng() * 470 });
    } else if (preset === 'grid') {
      let id = 1;
      for (let gx = 60; gx <= 940; gx += 88) {
        for (let gy = 55; gy <= 445; gy += 65) pts.push({ id: id++, x: gx, y: gy });
      }
    } else if (preset === 'corner') {
      for (let i = 0; i < 80; i++) {
        pts.push({ id: i + 1, x: 20 + Math.pow(rng(), 2.6) * 420, y: 20 + Math.pow(rng(), 2.6) * 260 });
      }
      for (let i = 80; i < 95; i++) pts.push({ id: i + 1, x: 500 + rng() * 460, y: 220 + rng() * 250 });
    }
    qtState.points = pts;
  }

  function renderQuadTree() {
    const qt = new G.QuadTree({ minX: 0, minY: 0, maxX: qtState.W, maxY: qtState.H }, qtState.capacity);
    qtState.points.forEach(p => qt.insert(p));

    const r = qtState.radius;
    const rect = { minX: qtState.qx - r, minY: qtState.qy - r * 0.72, maxX: qtState.qx + r, maxY: qtState.qy + r * 0.72 };
    const res = qtState.shape === 'circle' ? qt.queryCircle(qtState.qx, qtState.qy, r) : qt.queryRect(rect);

    // Brute force verification
    const brute = qtState.shape === 'circle'
      ? qtState.points.filter(p => (p.x - qtState.qx) ** 2 + (p.y - qtState.qy) ** 2 <= r * r)
      : qtState.points.filter(p => p.x >= rect.minX && p.x <= rect.maxX && p.y >= rect.minY && p.y <= rect.maxY);

    const totalNodes = qt.countNodes();
    const speedup = qtState.points.length > 0 && res.pointsTested > 0 ? qtState.points.length / res.pointsTested : 1;
    const hitIds = new Set(res.results.map(p => p.id));
    const testedSet = new Set();
    res.visitedBounds.forEach(b => {
      qtState.points.forEach(p => { if (p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY) testedSet.add(p.id); });
    });

    $('qtKpis').innerHTML = kpiHtml([
      { label: 'Total Points', value: String(qtState.points.length), sub: `${totalNodes} tree nodes (cap=${qtState.capacity})` },
      { label: 'Nodes Visited', value: `${res.visitedNodes}`, sub: `${res.prunedNodes} pruned subtrees`, cls: 'accent' },
      { label: 'Points Tested', value: `${res.pointsTested}`, sub: `vs ${qtState.points.length} linear scan`, cls: 'ok' },
      { label: 'Matches Found', value: `${res.results.length}`, sub: res.results.length === brute.length ? 'Exact match ✓' : 'Mismatch!', cls: res.results.length === brute.length ? 'ok' : 'err' },
      { label: 'Scan Savings', value: `${fmt(speedup, 2)}×`, sub: `${fmt(Math.max(0, 100 - (res.pointsTested / Math.max(1, qtState.points.length)) * 100), 1)}% skipped`, cls: 'warn' }
    ]);

    let s = `<rect width="${qtState.W}" height="${qtState.H}" fill="#070a0f"/>`;
    res.prunedBounds.forEach(b => {
      s += `<rect x="${b.minX}" y="${b.minY}" width="${b.maxX - b.minX}" height="${b.maxY - b.minY}" fill="rgba(148,163,184,0.03)" stroke="#1e293b" stroke-width="0.9"/>`;
    });
    res.visitedBounds.forEach(b => {
      s += `<rect x="${b.minX}" y="${b.minY}" width="${b.maxX - b.minX}" height="${b.maxY - b.minY}" fill="rgba(56,189,248,0.06)" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.7"/>`;
    });

    qtState.points.forEach(p => {
      const hit = hitIds.has(p.id);
      const color = hit ? '#34d399' : (testedSet.has(p.id) ? '#fbbf24' : '#475569');
      s += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${hit ? 4.8 : 3.4}" fill="${color}" stroke="#070a0f" stroke-width="0.8"/>`;
    });

    if (qtState.shape === 'circle') {
      s += `<circle cx="${qtState.qx}" cy="${qtState.qy}" r="${r}" fill="rgba(52,211,153,0.10)" stroke="#34d399" stroke-width="2" stroke-dasharray="6 4"/>`;
    } else {
      s += `<rect x="${rect.minX}" y="${rect.minY}" width="${rect.maxX - rect.minX}" height="${rect.maxY - rect.minY}" fill="rgba(52,211,153,0.10)" stroke="#34d399" stroke-width="2" stroke-dasharray="6 4"/>`;
    }
    s += `<circle cx="${qtState.qx}" cy="${qtState.qy}" r="4.5" fill="#fbbf24" stroke="#070a0f" stroke-width="1.4"/>`;
    $('qtSvg').innerHTML = s;
    $('qtVerifyFoot').textContent = `Verified against brute-force linear scan: QuadTree = ${res.results.length} hits, Brute Force = ${brute.length} hits (${res.results.length === brute.length ? 'IDENTICAL' : 'DIFF'}).`;
  }

  function initQuadTree() {
    seedQuadPoints('clusters');
    $('qtModeQuery').addEventListener('click', () => { qtState.mode = 'query'; $('qtModeQuery').classList.add('active'); $('qtModeAdd').classList.remove('active'); });
    $('qtModeAdd').addEventListener('click', () => { qtState.mode = 'add'; $('qtModeAdd').classList.add('active'); $('qtModeQuery').classList.remove('active'); });
    $('qtShapeCircle').addEventListener('click', () => { qtState.shape = 'circle'; $('qtShapeCircle').classList.add('active'); $('qtShapeRect').classList.remove('active'); renderQuadTree(); });
    $('qtShapeRect').addEventListener('click', () => { qtState.shape = 'rect'; $('qtShapeRect').classList.add('active'); $('qtShapeCircle').classList.remove('active'); renderQuadTree(); });
    $('qtCap').addEventListener('input', () => { qtState.capacity = parseInt($('qtCap').value, 10); $('qtCapVal').textContent = qtState.capacity; renderQuadTree(); });
    $('qtRadius').addEventListener('input', () => { qtState.radius = parseInt($('qtRadius').value, 10); $('qtRadiusVal').textContent = qtState.radius + ' px'; renderQuadTree(); });
    $('qtClear').addEventListener('click', () => { qtState.points = []; renderQuadTree(); });
    document.querySelectorAll('[data-qt-preset]').forEach(btn => {
      btn.addEventListener('click', () => { seedQuadPoints(btn.dataset.qtPreset); renderQuadTree(); });
    });

    const svg = $('qtSvg');
    svg.addEventListener('pointerdown', (e) => {
      const pt = svgCoords(svg, e, qtState.W, qtState.H);
      if (qtState.mode === 'add') {
        qtState.points.push({ id: qtState.points.length + 1, x: pt.x, y: pt.y });
        renderQuadTree();
      } else {
        qtState.dragging = true;
        qtState.qx = pt.x; qtState.qy = pt.y;
        renderQuadTree();
      }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!qtState.dragging) return;
      const pt = svgCoords(svg, e, qtState.W, qtState.H);
      qtState.qx = pt.x; qtState.qy = pt.y;
      renderQuadTree();
    });
    window.addEventListener('pointerup', () => { qtState.dragging = false; });
  }

  // ============================================================================
  // LAB 4: R-TREE MBR HIERARCHY (GUTTMAN QUADRATIC SPLIT)
  // ============================================================================
  const rtState = {
    W: 680, H: 420,
    maxEntries: 4,
    mode: 'query', // 'query' | 'insert'
    qx: 330, qy: 210, qSize: 140,
    dragging: false,
    items: [],
    tree: null
  };

  function rebuildRTree() {
    const t = new G.RTree(rtState.maxEntries);
    rtState.items.forEach(it => t.insert(it));
    rtState.tree = t;
  }

  function seedRTree(preset) {
    const rng = mulberry32(preset === 'blocks' ? 19 : preset === 'clusters' ? 53 : 88);
    const items = [];
    if (preset === 'blocks') {
      for (let i = 0; i < 16; i++) {
        const w = 26 + rng() * 44, h = 22 + rng() * 38;
        const x = 35 + rng() * (600 - w), y = 30 + rng() * (360 - h);
        items.push({ id: 'B' + (i + 1), label: 'B' + (i + 1), minX: x, minY: y, maxX: x + w, maxY: y + h });
      }
    } else if (preset === 'clusters') {
      const centers = [[155, 130], [500, 290]];
      let idx = 1;
      centers.forEach(([cx, cy]) => {
        for (let i = 0; i < 8; i++) {
          const w = 24 + rng() * 28, h = 20 + rng() * 26;
          const x = cx + (rng() - 0.5) * 180, y = cy + (rng() - 0.5) * 145;
          items.push({ id: 'R' + idx, label: 'R' + idx, minX: x, minY: y, maxX: x + w, maxY: y + h });
          idx++;
        }
      });
    } else {
      for (let i = 0; i < 14; i++) {
        const x = 40 + i * 42, y = 35 + i * 24;
        items.push({ id: 'D' + (i + 1), label: 'D' + (i + 1), minX: x, minY: y, maxX: x + 48, maxY: y + 36 });
      }
    }
    rtState.items = items;
    rebuildRTree();
  }

  function renderRTree() {
    if (!rtState.tree) rebuildRTree();
    const t = rtState.tree;
    const hs = rtState.qSize / 2;
    const qRect = { minX: rtState.qx - hs, minY: rtState.qy - hs * 0.7, maxX: rtState.qx + hs, maxY: rtState.qy + hs * 0.7 };
    const srch = t.search(qRect);
    const brute = rtState.items.filter(it => G.rectsOverlap(it, qRect));
    const hitIds = new Set(srch.results.map(e => e.id));
    const allNodes = t.getAllNodes();
    const height = t.getHeight();

    $('rtHeightTag').textContent = `H = ${height}`;
    $('rtKpis').innerHTML = kpiHtml([
      { label: 'Indexed Objects', value: String(rtState.items.length), sub: `M=${t.maxEntries}, m=${t.minEntries}` },
      { label: 'Tree Height', value: `${height}`, sub: `${allNodes.length} total MBR nodes`, cls: 'accent' },
      { label: 'MBRs Visited', value: `${srch.visitedNodes}`, sub: `${srch.prunedNodes} subtrees pruned`, cls: 'ok' },
      { label: 'Query Hits', value: `${srch.results.length}`, sub: srch.results.length === brute.length ? 'Exact vs brute-force ✓' : 'Mismatch!', cls: srch.results.length === brute.length ? 'ok' : 'err' }
    ]);

    // Map SVG
    let s = `<rect width="${rtState.W}" height="${rtState.H}" fill="#070a0f"/>`;
    // Draw MBRs from root down to leaves
    allNodes.forEach(({ node, depth }) => {
      if (!node.entries.length) return;
      const visited = srch.visitedIds.has(node.id);
      const stroke = depth === 0 ? '#c084fc' : (node.leaf ? '#fbbf24' : '#38bdf8');
      const dash = node.leaf ? '' : (depth === 0 ? '' : '6 3');
      s += `<rect x="${node.minX.toFixed(1)}" y="${node.minY.toFixed(1)}" width="${(node.maxX - node.minX).toFixed(1)}" height="${(node.maxY - node.minY).toFixed(1)}" ` +
        `fill="${visited ? 'rgba(56,189,248,0.06)' : 'none'}" stroke="${stroke}" stroke-width="${depth === 0 ? 2.2 : (node.leaf ? 1.5 : 1.7)}" ` +
        `${dash ? `stroke-dasharray="${dash}"` : ''} opacity="${visited ? 0.95 : 0.35}"/>`;
    });

    // Data items
    rtState.items.forEach(it => {
      const hit = hitIds.has(it.id);
      s += `<rect x="${it.minX.toFixed(1)}" y="${it.minY.toFixed(1)}" width="${(it.maxX - it.minX).toFixed(1)}" height="${(it.maxY - it.minY).toFixed(1)}" rx="2" ` +
        `fill="${hit ? 'rgba(52,211,153,0.38)' : 'rgba(148,163,184,0.16)'}" stroke="${hit ? '#34d399' : '#64748b'}" stroke-width="${hit ? 2 : 1}"/>` +
        `<text x="${((it.minX + it.maxX) / 2).toFixed(1)}" y="${((it.minY + it.maxY) / 2 + 3.5).toFixed(1)}" text-anchor="middle" fill="${hit ? '#ecfdf5' : '#cbd5e1'}" font-size="9.5" font-family="monospace">${esc(it.label)}</text>`;
    });

    // Query box
    s += `<rect x="${qRect.minX.toFixed(1)}" y="${qRect.minY.toFixed(1)}" width="${(qRect.maxX - qRect.minX).toFixed(1)}" height="${(qRect.maxY - qRect.minY).toFixed(1)}" ` +
      `fill="rgba(52,211,153,0.08)" stroke="#34d399" stroke-width="2" stroke-dasharray="5 4"/>`;
    $('rtMapSvg').innerHTML = s;
    $('rtVerifyFoot').textContent = `Range search verified: R-Tree = ${srch.results.length} hits, Brute Force = ${brute.length} hits (${srch.results.length === brute.length ? 'IDENTICAL' : 'DIFF'}).`;

    // Tree Hierarchy SVG
    const levels = [];
    allNodes.forEach(({ node, depth }) => {
      if (!levels[depth]) levels[depth] = [];
      levels[depth].push(node);
    });
    const TW = 420, TH = 220;
    const pos = new Map();
    levels.forEach((lvl, d) => {
      const y = 32 + (levels.length === 1 ? 65 : (d / (levels.length - 1)) * (TH - 68));
      lvl.forEach((node, i) => {
        const x = ((i + 0.5) / lvl.length) * TW;
        pos.set(node.id, { x, y, node, depth: d });
      });
    });

    let ts = `<rect width="${TW}" height="${TH}" fill="#070a0f"/>`;
    allNodes.forEach(({ node }) => {
      if (!node.leaf) {
        const p = pos.get(node.id);
        node.entries.forEach(c => {
          const cp = pos.get(c.id);
          if (p && cp) {
            const vis = srch.visitedIds.has(c.id);
            ts += `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${cp.x.toFixed(1)}" y2="${cp.y.toFixed(1)}" stroke="${vis ? '#38bdf8' : '#263449'}" stroke-width="${vis ? 1.8 : 1}"/>`;
          }
        });
      }
    });
    pos.forEach(({ x, y, node, depth }) => {
      const vis = srch.visitedIds.has(node.id);
      const fill = vis ? (depth === 0 ? 'rgba(192,132,252,0.28)' : (node.leaf ? 'rgba(251,191,36,0.22)' : 'rgba(56,189,248,0.24)')) : '#101724';
      const stroke = depth === 0 ? '#c084fc' : (node.leaf ? '#fbbf24' : '#38bdf8');
      ts += `<rect x="${(x - 22).toFixed(1)}" y="${(y - 12).toFixed(1)}" width="44" height="24" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${vis ? 1.8 : 1}" opacity="${vis ? 1 : 0.45}"/>` +
        `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-size="9.5" font-family="monospace">${node.id}(${node.entries.length})</text>`;
    });
    $('rtTreeSvg').innerHTML = ts;
    $('rtLog').innerHTML = t.events.length
      ? t.events.map(ev => `<div class="log-line">${esc(ev)}</div>`).join('')
      : `<div class="muted small">No splits yet — insert more boxes or lower M to trigger Guttman Quadratic Split!</div>`;
  }

  function initRTree() {
    seedRTree('blocks');
    $('rtModeQuery').addEventListener('click', () => { rtState.mode = 'query'; $('rtModeQuery').classList.add('active'); $('rtModeInsert').classList.remove('active'); });
    $('rtModeInsert').addEventListener('click', () => { rtState.mode = 'insert'; $('rtModeInsert').classList.add('active'); $('rtModeQuery').classList.remove('active'); });
    $('rtMax').addEventListener('input', () => { rtState.maxEntries = parseInt($('rtMax').value, 10); $('rtMaxVal').textContent = rtState.maxEntries; rebuildRTree(); renderRTree(); });
    $('rtQSize').addEventListener('input', () => { rtState.qSize = parseInt($('rtQSize').value, 10); $('rtQSizeVal').textContent = rtState.qSize + ' px'; renderRTree(); });
    $('rtClear').addEventListener('click', () => { rtState.items = []; rebuildRTree(); renderRTree(); });
    document.querySelectorAll('[data-rt-preset]').forEach(btn => {
      btn.addEventListener('click', () => { seedRTree(btn.dataset.rtPreset); renderRTree(); });
    });

    const svg = $('rtMapSvg');
    svg.addEventListener('pointerdown', (e) => {
      const pt = svgCoords(svg, e, rtState.W, rtState.H);
      if (rtState.mode === 'insert') {
        const id = 'X' + (rtState.items.length + 1);
        const it = { id, label: id, minX: Math.max(8, pt.x - 18), minY: Math.max(8, pt.y - 14), maxX: Math.min(rtState.W - 8, pt.x + 18), maxY: Math.min(rtState.H - 8, pt.y + 14) };
        rtState.items.push(it);
        rtState.tree.insert(it);
        renderRTree();
      } else {
        rtState.dragging = true;
        rtState.qx = pt.x; rtState.qy = pt.y;
        renderRTree();
      }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!rtState.dragging) return;
      const pt = svgCoords(svg, e, rtState.W, rtState.H);
      rtState.qx = pt.x; rtState.qy = pt.y;
      renderRTree();
    });
    window.addEventListener('pointerup', () => { rtState.dragging = false; });
  }

  // ============================================================================
  // LAB 5: POINT-IN-POLYGON (RAY CASTING & WINDING NUMBER)
  // ============================================================================
  const PIP_PRESETS = {
    ushape: {
      ext: [[130, 70], [260, 70], [260, 260], [420, 260], [420, 70], [550, 70], [550, 350], [130, 350]],
      holes: [], px: 340, py: 210
    },
    lshape: {
      ext: [[150, 60], [300, 60], [300, 230], [530, 230], [530, 350], [150, 350]],
      holes: [], px: 230, py: 260
    },
    star: {
      ext: Array.from({ length: 10 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? 160 : 66;
        return [Math.round(340 + Math.cos(a) * r), Math.round(210 + Math.sin(a) * r)];
      }),
      holes: [], px: 340, py: 210
    },
    hole: {
      ext: [[120, 65], [560, 65], [560, 355], [120, 355]],
      holes: [[[240, 145], [440, 145], [440, 275], [240, 275]]],
      px: 340, py: 210
    }
  };

  const pipState = {
    ext: PIP_PRESETS.ushape.ext.map(p => p.slice()),
    holes: [],
    px: 340, py: 210,
    mode: 'test',
    dragging: false
  };

  function renderPIP() {
    const res = G.pointInPolygon(pipState.px, pipState.py, pipState.ext, pipState.holes, 2.5);
    const badge = $('pipStatusBadge');
    badge.textContent = res.status;
    badge.className = 'status-pill-big ' + (res.onBoundary ? 'bnd' : (res.inside ? 'in' : 'out'));

    const extArea = G.polygonSignedArea(pipState.ext);
    const holeArea = pipState.holes.reduce((s, h) => s + Math.abs(G.polygonSignedArea(h)), 0);
    const netArea = Math.max(0, Math.abs(extArea) - holeArea);
    $('pipAreaTag').textContent = `Area ${Math.round(netArea).toLocaleString()} px²`;

    $('pipSummary').innerHTML =
      `<div class="row-gap" style="justify-content:space-between;">` +
      `<span class="chip ${res.crossings % 2 === 1 ? 'ok' : 'err'}">Ray Hits: ${res.crossings} (${res.crossings % 2 === 1 ? 'ODD' : 'EVEN'})</span>` +
      `<span class="chip ${res.winding !== 0 ? 'ok' : 'err'}">Winding: ${res.winding}</span>` +
      `<span class="chip muted">(${Math.round(pipState.px)}, ${Math.round(pipState.py)})</span></div>`;

    const rows = res.exterior.edges.map(e => ({ ...e, ring: 'E' }))
      .concat(...res.holes.map((hr, hi) => hr.edges.map(e => ({ ...e, ring: 'H' + (hi + 1) }))));

    $('pipEdgeTable').innerHTML = rows.map(e =>
      `<tr style="${e.rayHit ? 'background:rgba(251,113,133,0.1);' : ''}">` +
      `<td>${e.ring}${e.i}</td>` +
      `<td>${e.rayHit ? '<span class="text-err">YES</span>' : '<span class="muted">—</span>'}</td>` +
      `<td class="num">${e.xInt !== null ? fmt(e.xInt, 1) : '—'}</td>` +
      `<td class="num" style="color:${e.windDelta > 0 ? '#34d399' : (e.windDelta < 0 ? '#fb7185' : '#64748b')}">${e.windDelta > 0 ? '+1' : e.windDelta}</td>` +
      `<td>${e.boundary ? '<span class="text-warn">ON EDGE</span>' : ''}</td></tr>`
    ).join('');

    const W = 680, H = 420;
    let s = `<rect width="${W}" height="${H}" fill="#070a0f"/>`;
    // Subtle grid
    for (let x = 40; x < W; x += 40) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#101826" stroke-width="0.8"/>`;
    for (let y = 40; y < H; y += 40) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#101826" stroke-width="0.8"/>`;

    // Compound polygon path (even-odd fill cleanly carves holes!)
    if (pipState.ext.length >= 3) {
      let d = pipState.ext.map((p, i) => (i === 0 ? 'M' : 'L') + p[0] + ',' + p[1]).join(' ') + ' Z';
      pipState.holes.forEach(h => {
        d += ' ' + h.map((p, i) => (i === 0 ? 'M' : 'L') + p[0] + ',' + p[1]).join(' ') + ' Z';
      });
      s += `<path d="${d}" fill="${res.inside ? 'rgba(52,211,153,0.16)' : 'rgba(56,189,248,0.12)'}" fill-rule="evenodd" stroke="${res.inside ? '#34d399' : '#38bdf8'}" stroke-width="2.2"/>`;
    } else if (pipState.ext.length >= 1) {
      s += `<polyline points="${pipState.ext.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="#38bdf8" stroke-width="2"/>`;
    }

    // Horizontal ray to +∞
    s += `<line x1="${pipState.px}" y1="${pipState.py}" x2="${W}" y2="${pipState.py}" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 4"/>`;
    s += `<text x="${W - 44}" y="${pipState.py - 6}" fill="#7dd3fc" font-size="10.5" font-family="monospace">+∞ ray</text>`;

    // Vertices
    pipState.ext.forEach((p, i) => {
      s += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#e2e8f0" stroke="#070a0f" stroke-width="1"/>` +
        `<text x="${p[0] + 6}" y="${p[1] - 5}" fill="#94a3b8" font-size="9.5" font-family="monospace">${i}</text>`;
    });

    // Crossing dots
    rows.filter(e => e.rayHit).forEach(e => {
      s += `<circle cx="${e.xInt.toFixed(1)}" cy="${pipState.py}" r="5.5" fill="#fb7185" stroke="#fff" stroke-width="1.3"/>`;
    });

    // Test point P
    s += `<circle cx="${pipState.px}" cy="${pipState.py}" r="7.5" fill="#fbbf24" stroke="#070a0f" stroke-width="2"/>` +
      `<text x="${pipState.px}" y="${pipState.py - 12}" text-anchor="middle" fill="#fde68a" font-size="11" font-weight="700" font-family="monospace">P</text>`;

    $('pipSvg').innerHTML = s;
    $('pipFoot').textContent = `Orientation (SVG coords): ${extArea >= 0 ? 'CW on screen' : 'CCW on screen'} • Edges: ${rows.length} • Drag P to inspect parity flips across concave dents & holes.`;
  }

  function initPIP() {
    $('pipModeTest').addEventListener('click', () => { pipState.mode = 'test'; $('pipModeTest').classList.add('active'); $('pipModeDraw').classList.remove('active'); });
    $('pipModeDraw').addEventListener('click', () => { pipState.mode = 'draw'; $('pipModeDraw').classList.add('active'); $('pipModeTest').classList.remove('active'); });
    $('pipUndo').addEventListener('click', () => { if (pipState.ext.length) pipState.ext.pop(); renderPIP(); });
    $('pipClearCustom').addEventListener('click', () => {
      pipState.ext = []; pipState.holes = [];
      pipState.mode = 'draw'; $('pipModeDraw').classList.add('active'); $('pipModeTest').classList.remove('active');
      renderPIP();
    });
    document.querySelectorAll('[data-pip-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = PIP_PRESETS[btn.dataset.pipPreset];
        pipState.ext = p.ext.map(c => c.slice());
        pipState.holes = p.holes.map(h => h.map(c => c.slice()));
        pipState.px = p.px; pipState.py = p.py;
        renderPIP();
      });
    });

    const svg = $('pipSvg');
    svg.addEventListener('pointerdown', (e) => {
      const pt = svgCoords(svg, e, 680, 420);
      if (pipState.mode === 'draw') {
        pipState.ext.push([Math.round(pt.x), Math.round(pt.y)]);
        renderPIP();
      } else {
        pipState.dragging = true;
        pipState.px = pt.x; pipState.py = pt.y;
        renderPIP();
      }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!pipState.dragging) return;
      const pt = svgCoords(svg, e, 680, 420);
      pipState.px = pt.x; pipState.py = pt.y;
      renderPIP();
    });
    window.addEventListener('pointerup', () => { pipState.dragging = false; });
  }

  // ============================================================================
  // LAB 6: MAP PROJECTIONS & TISSOT INDICATRIX
  // ============================================================================
  const prjState = { proj: 'mercator', tissot: true, highlight: true, lon0: 0, lat0: 25, probeLat: 72 };
  const PROJ_META = {
    mercator: { title: 'Web Mercator (EPSG:3857) — Conformal, Huge Polar Inflation', tag: 'sec²(φ) Area Inflation' },
    equirect: { title: 'Equirectangular (Plate Carrée) — Uniform Graticule', tag: 'Simple, Distorted Poles' },
    mollweide: { title: 'Mollweide — Pseudocylindrical Equal-Area', tag: 'True Area Ratios!' },
    sinusoidal: { title: 'Sinusoidal — True-Scale Parallels, Equal-Area', tag: 'True Area Ratios!' },
    ortho: { title: 'Orthographic Globe — Perspective from Infinity', tag: 'Realistic Hemisphere' }
  };

  function ringProjectedAreaPx2(ring, proj, centerLat, centerLon, sx, sy, cx, cy) {
    const pts = [];
    for (const [lo, la] of ring) {
      const p = G.projectPoint(la, lo, proj, centerLat, centerLon);
      if (!p.visible) return 0;
      pts.push([cx + p.x * sx, cy + p.y * sy]);
    }
    return Math.abs(G.polygonSignedArea(pts));
  }

  function renderProjections() {
    const { proj, lon0, lat0, probeLat } = prjState;
    const W = 960, H = 470, cx = W / 2, cy = H / 2;
    const sx = proj === 'ortho' ? 205 : 430;
    const sy = proj === 'ortho' ? 205 : 210;

    $('prjMapTitle').textContent = PROJ_META[proj].title;
    $('prjPropTag').textContent = PROJ_META[proj].tag;

    const trueGL = G.sphericalPolygonAreaKm2(G.GREENLAND_POLY);
    const trueAF = G.sphericalPolygonAreaKm2(G.AFRICA_POLY);
    const trueRatio = trueAF / Math.max(1, trueGL);
    const pxGL = ringProjectedAreaPx2(G.GREENLAND_POLY, proj, lat0, lon0, sx, sy, cx, cy);
    const pxAF = ringProjectedAreaPx2(G.AFRICA_POLY, proj, lat0, lon0, sx, sy, cx, cy);
    const mapRatio = pxGL > 0 && pxAF > 0 ? pxAF / pxGL : null;
    const mf = G.mercatorScaleFactor(probeLat);

    $('prjKpis').innerHTML = kpiHtml([
      { label: 'True Africa / Greenland', value: `${fmt(trueRatio, 1)}×`, sub: `30.4M vs 2.17M km² (real)`, cls: 'ok' },
      { label: 'Rendered Map Ratio', value: mapRatio ? `${fmt(mapRatio, 2)}×` : 'Clipped', sub: proj === 'mercator' ? 'Massive Mercator illusion!' : (proj === 'mollweide' || proj === 'sinusoidal' ? 'Matches true area ✓' : 'Varies by latitude'), cls: proj === 'mercator' ? 'err' : 'ok' },
      { label: `Mercator k(${probeLat}°)`, value: `${fmt(mf.linearScale, 2)}×`, sub: `sec(${probeLat}°) linear stretch`, cls: 'accent' },
      { label: `Mercator Area(${probeLat}°)`, value: `${fmt(mf.areaInflation, 2)}×`, sub: `sec²(${probeLat}°) area inflation`, cls: mf.areaInflation > 4 ? 'warn' : '' }
    ]);

    let s = `<rect width="${W}" height="${H}" fill="#070a0f"/>`;
    if (proj === 'ortho') {
      s += `<circle cx="${cx}" cy="${cy}" r="${sx}" fill="#0a1628" stroke="#38bdf8" stroke-width="1.6"/>`;
    } else if (proj === 'mollweide') {
      s += `<ellipse cx="${cx}" cy="${cy}" rx="${sx}" ry="${sy}" fill="#0a1628" stroke="#2d405c" stroke-width="1.4"/>`;
    }

    // Graticule lines
    for (let lon = -180; lon <= 180; lon += 30) {
      let d = '', pen = false;
      for (let lat = -84; lat <= 84; lat += 4) {
        const p = G.projectPoint(lat, lon, proj, lat0, lon0);
        if (!p.visible) { pen = false; continue; }
        const x = cx + p.x * sx, y = cy + p.y * sy;
        d += (pen ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
        pen = true;
      }
      if (d) s += `<path d="${d}" fill="none" stroke="${lon === 0 ? '#2b4566' : '#162235'}" stroke-width="0.9"/>`;
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      let d = '', pen = false;
      for (let lon = -180; lon <= 180; lon += 4) {
        const p = G.projectPoint(lat, lon, proj, lat0, lon0);
        if (!p.visible) { pen = false; continue; }
        const x = cx + p.x * sx, y = cy + p.y * sy;
        if (pen && Math.abs(lon - (-180)) > 0) {
          const prev = G.projectPoint(lat, lon - 4, proj, lat0, lon0);
          if (Math.abs(p.x - prev.x) > 0.9) pen = false;
        }
        d += (pen ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
        pen = true;
      }
      if (d) s += `<path d="${d}" fill="none" stroke="${lat === 0 ? '#2b4566' : '#162235'}" stroke-width="${lat === 0 ? 1.4 : 0.9}"/>`;
    }

    // World landmasses (handle wraparound smoothly)
    G.WORLD_LAND.forEach(land => {
      const isGL = land.name === 'Greenland';
      const isAF = land.name === 'Africa';
      let d = '', pen = false, prevX = 0;
      for (let i = 0; i < land.ring.length; i++) {
        const [lo, la] = land.ring[i];
        const p = G.projectPoint(la, lo, proj, lat0, lon0);
        if (!p.visible) { pen = false; continue; }
        const x = cx + p.x * sx, y = cy + p.y * sy;
        if (pen && Math.abs(x - prevX) > sx * 0.9) pen = false;
        d += (pen ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
        prevX = x; pen = true;
      }
      if (!d) return;
      const hi = prjState.highlight && (isGL || isAF);
      const fill = hi ? (isGL ? 'rgba(251,113,133,0.42)' : 'rgba(52,211,153,0.36)') : land.color;
      const stroke = hi ? (isGL ? '#fb7185' : '#34d399') : land.stroke;
      s += `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${hi ? 2 : 0.9}" fill-opacity="0.88"/>`;
    });

    // Tissot Indicatrix circles
    if (prjState.tissot) {
      const lats = [-60, -30, 0, 30, 60];
      const lons = [-150, -90, -30, 30, 90, 150];
      lats.forEach(la => {
        lons.forEach(lo => {
          const pts = G.tissotCircle(la, lo, 6, 30);
          let d = '', pen = false, prevX = 0;
          for (const pt of pts) {
            const p = G.projectPoint(pt.lat, pt.lon, proj, lat0, lon0);
            if (!p.visible) { pen = false; continue; }
            const x = cx + p.x * sx, y = cy + p.y * sy;
            if (pen && Math.abs(x - prevX) > sx * 0.6) pen = false;
            d += (pen ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
            prevX = x; pen = true;
          }
          if (d) s += `<path d="${d}" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.2"/>`;
        });
      });
    }

    $('prjSvg').innerHTML = s;
    $('prjFoot').textContent = `Highlighted: Greenland (pink, ${fmt(trueGL / 1e6, 2)}M km² true) vs Africa (green, ${fmt(trueAF / 1e6, 2)}M km² true). In Web Mercator, Greenland's polygon swells to look comparable to all of Africa!`;
  }

  function initProjections() {
    document.querySelectorAll('#prjBtns [data-proj]').forEach(btn => {
      btn.addEventListener('click', () => {
        prjState.proj = btn.dataset.proj;
        document.querySelectorAll('#prjBtns [data-proj]').forEach(b => b.classList.toggle('active', b === btn));
        renderProjections();
      });
    });
    $('prjTissot').addEventListener('change', () => { prjState.tissot = $('prjTissot').checked; renderProjections(); });
    $('prjHighlight').addEventListener('change', () => { prjState.highlight = $('prjHighlight').checked; renderProjections(); });
    $('prjLon0').addEventListener('input', () => { prjState.lon0 = parseInt($('prjLon0').value, 10); $('prjLon0Val').textContent = prjState.lon0 + '°'; renderProjections(); });
    $('prjLat0').addEventListener('input', () => { prjState.lat0 = parseInt($('prjLat0').value, 10); $('prjLat0Val').textContent = prjState.lat0 + '°'; renderProjections(); });
    $('prjProbe').addEventListener('input', () => { prjState.probeLat = parseInt($('prjProbe').value, 10); $('prjProbeVal').textContent = prjState.probeLat + '°'; renderProjections(); });
  }

  // ============================================================================
  // LAB 7: NEARBY DRIVER MATCHING (DISPATCH SIM)
  // ============================================================================
  const dpState = {
    originLat: 37.7749, originLon: -122.4194,
    spanLat: 0.068, spanLon: 0.136, // ~7.5 km x 12 km metro box
    riderLat: 37.7749, riderLon: -122.4194,
    algo: 'geohash',
    radiusKm: 2.0,
    fleetSize: 48,
    topK: 5,
    running: true,
    drivers: [],
    timer: null
  };

  function spawnFleet() {
    const rng = mulberry32(Date.now() & 0xffff);
    dpState.drivers = Array.from({ length: dpState.fleetSize }, (_, i) => ({
      id: 'D' + String(i + 1).padStart(2, '0'),
      lat: dpState.originLat + (rng() - 0.5) * dpState.spanLat * 0.94,
      lon: dpState.originLon + (rng() - 0.5) * dpState.spanLon * 0.94,
      vLat: (rng() - 0.5) * 0.00045,
      vLon: (rng() - 0.5) * 0.00065
    }));
  }

  function dpToSvg(lat, lon, W = 680, H = 420) {
    return {
      x: ((lon - (dpState.originLon - dpState.spanLon / 2)) / dpState.spanLon) * W,
      y: (((dpState.originLat + dpState.spanLat / 2) - lat) / dpState.spanLat) * H
    };
  }

  function renderDispatch() {
    const W = 680, H = 420;
    const minLat = dpState.originLat - dpState.spanLat / 2, maxLat = dpState.originLat + dpState.spanLat / 2;
    const minLon = dpState.originLon - dpState.spanLon / 2, maxLon = dpState.originLon + dpState.spanLon / 2;
    const pxPerKmX = W / G.haversine(dpState.originLat, minLon, dpState.originLat, maxLon).distanceKm;
    const pxPerKmY = H / G.haversine(minLat, dpState.originLon, maxLat, dpState.originLon).distanceKm;

    let candidateIds = new Set();
    let overlaySvg = '';
    let algoLabel = '';
    let prunedNote = '';

    if (dpState.algo === 'geohash') {
      const prec = dpState.radiusKm > 2.8 ? 5 : 6;
      const riderGH = G.geohashEncode(dpState.riderLat, dpState.riderLon, prec).hash;
      const nb = G.geohashNeighbors(riderGH);
      const cellSet = new Set([nb.center, ...nb.list]);
      algoLabel = `Geohash-${prec} (9 cells)`;
      cellSet.forEach(code => {
        const d = G.geohashDecode(code);
        const tl = dpToSvg(d.maxLat, d.minLon, W, H);
        const br = dpToSvg(d.minLat, d.maxLon, W, H);
        overlaySvg += `<rect x="${tl.x.toFixed(1)}" y="${tl.y.toFixed(1)}" width="${Math.max(1, br.x - tl.x).toFixed(1)}" height="${Math.max(1, br.y - tl.y).toFixed(1)}" ` +
          `fill="${code === riderGH ? 'rgba(52,211,153,0.12)' : 'rgba(56,189,248,0.08)'}" stroke="${code === riderGH ? '#34d399' : '#38bdf8'}" stroke-width="1.2"/>` +
          `<text x="${((tl.x + br.x) / 2).toFixed(1)}" y="${(tl.y + 13).toFixed(1)}" text-anchor="middle" fill="#7dd3fc" font-size="9.5" font-family="monospace">${esc(code)}</text>`;
      });
      dpState.drivers.forEach(dr => {
        if (cellSet.has(G.geohashEncode(dr.lat, dr.lon, prec).hash)) candidateIds.add(dr.id);
      });
      prunedNote = `Prefix lookup scanned 9 cells`;
    } else if (dpState.algo === 'quadtree') {
      algoLabel = 'QuadTree k-NN';
      const qt = new G.QuadTree({ minX: 0, minY: 0, maxX: W, maxY: H }, 4);
      dpState.drivers.forEach(dr => {
        const p = dpToSvg(dr.lat, dr.lon, W, H);
        qt.insert({ id: dr.id, x: p.x, y: p.y });
      });
      const rp = dpToSvg(dpState.riderLat, dpState.riderLon, W, H);
      const qRes = qt.queryCircle(rp.x, rp.y, dpState.radiusKm * ((pxPerKmX + pxPerKmY) / 2));
      qRes.prunedBounds.forEach(b => {
        overlaySvg += `<rect x="${b.minX.toFixed(1)}" y="${b.minY.toFixed(1)}" width="${(b.maxX - b.minX).toFixed(1)}" height="${(b.maxY - b.minY).toFixed(1)}" fill="none" stroke="#1e293b" stroke-width="0.8"/>`;
      });
      qRes.visitedBounds.forEach(b => {
        overlaySvg += `<rect x="${b.minX.toFixed(1)}" y="${b.minY.toFixed(1)}" width="${(b.maxX - b.minX).toFixed(1)}" height="${(b.maxY - b.minY).toFixed(1)}" fill="rgba(56,189,248,0.06)" stroke="#38bdf8" stroke-width="1"/>`;
      });
      qRes.results.forEach(pt => candidateIds.add(pt.id));
      prunedNote = `${qRes.visitedNodes} visited, ${qRes.prunedNodes} pruned`;
    } else {
      algoLabel = 'Hex Ring (H3-style)';
      const hexSize = 0.72;
      const rHex = G.latLonToHex(dpState.riderLat, dpState.riderLon, dpState.originLat, dpState.originLon, hexSize);
      const kRing = Math.max(1, Math.min(4, Math.ceil(dpState.radiusKm / (hexSize * 1.45))));
      const ring = G.hexRingKeys(rHex.q, rHex.r, kRing);
      const keySet = new Set(ring.map(c => c.key));
      ring.forEach(c => {
        const ctr = G.hexCenterKm(c.q, c.r, hexSize);
        const cx = W / 2 + ctr.xKm * pxPerKmX;
        const cy = H / 2 - ctr.yKm * pxPerKmY;
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 180) * (60 * i - 30);
          pts.push(`${(cx + hexSize * pxPerKmX * Math.cos(ang)).toFixed(1)},${(cy - hexSize * pxPerKmY * Math.sin(ang)).toFixed(1)}`);
        }
        const isCtr = c.q === rHex.q && c.r === rHex.r;
        overlaySvg += `<polygon points="${pts.join(' ')}" fill="${isCtr ? 'rgba(52,211,153,0.14)' : 'rgba(192,132,252,0.08)'}" stroke="${isCtr ? '#34d399' : '#c084fc'}" stroke-width="1"/>`;
      });
      dpState.drivers.forEach(dr => {
        const h = G.latLonToHex(dr.lat, dr.lon, dpState.originLat, dpState.originLon, hexSize);
        if (keySet.has(`${h.q},${h.r}`)) candidateIds.add(dr.id);
      });
      prunedNote = `k=${kRing} ring (${ring.length} uniform hexes)`;
    }

    const candidates = dpState.drivers
      .filter(dr => candidateIds.has(dr.id))
      .map(dr => {
        const distKm = G.haversine(dpState.riderLat, dpState.riderLon, dr.lat, dr.lon).distanceKm;
        const etaMin = (distKm * 1.28) / 0.45; // 1.28 road detour factor @ ~27 km/h city speed
        const gh = G.geohashEncode(dr.lat, dr.lon, 6).hash;
        return { ...dr, distKm, etaMin, gh };
      })
      .filter(dr => dr.distKm <= dpState.radiusKm)
      .sort((a, b) => a.distKm - b.distKm);

    const topMatches = candidates.slice(0, dpState.topK);
    const topIds = new Set(topMatches.map(m => m.id));
    const etaBest = topMatches[0] ? `${fmt(topMatches[0].etaMin, 1)} min` : 'No cars';

    $('dpAlgoTag').textContent = algoLabel;
    $('dpKpis').innerHTML = kpiHtml([
      { label: 'Active Fleet', value: `${dpState.drivers.length}`, sub: 'Simulated moving GPS' },
      { label: 'Index Candidates', value: `${candidateIds.size}`, sub: prunedNote, cls: 'accent' },
      { label: 'Within Radius', value: `${candidates.length}`, sub: `≤ ${fmt(dpState.radiusKm, 2)} km exact`, cls: 'ok' },
      { label: 'Best ETA', value: etaBest, sub: topMatches[0] ? `${topMatches[0].id} (${fmt(topMatches[0].distKm, 2)} km)` : 'Increase radius', cls: topMatches[0] ? 'ok' : 'warn' }
    ]);

    let s = `<rect width="${W}" height="${H}" fill="#070a0f"/>`;
    // Faint city street grid
    for (let x = 0; x <= W; x += 34) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#0e1622" stroke-width="0.8"/>`;
    for (let y = 0; y <= H; y += 34) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#0e1622" stroke-width="0.8"/>`;
    s += overlaySvg;

    const rp = dpToSvg(dpState.riderLat, dpState.riderLon, W, H);
    s += `<ellipse cx="${rp.x.toFixed(1)}" cy="${rp.y.toFixed(1)}" rx="${(dpState.radiusKm * pxPerKmX).toFixed(1)}" ry="${(dpState.radiusKm * pxPerKmY).toFixed(1)}" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="5 4"/>`;

    // Lines from rider to top matches
    topMatches.forEach(m => {
      const mp = dpToSvg(m.lat, m.lon, W, H);
      s += `<line x1="${rp.x.toFixed(1)}" y1="${rp.y.toFixed(1)}" x2="${mp.x.toFixed(1)}" y2="${mp.y.toFixed(1)}" stroke="#34d399" stroke-width="1.3" stroke-opacity="0.7"/>`;
    });

    // Cars
    dpState.drivers.forEach(dr => {
      const p = dpToSvg(dr.lat, dr.lon, W, H);
      const isTop = topIds.has(dr.id);
      const isCand = candidateIds.has(dr.id);
      const fill = isTop ? '#34d399' : (isCand ? '#38bdf8' : '#475569');
      s += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isTop ? 6 : 4.2}" fill="${fill}" stroke="#070a0f" stroke-width="1.1"/>`;
      if (isTop) s += `<text x="${(p.x + 8).toFixed(1)}" y="${(p.y + 3.5).toFixed(1)}" fill="#a7f3d0" font-size="9.5" font-weight="700" font-family="monospace">${dr.id}</text>`;
    });

    // Rider pin
    s += `<circle cx="${rp.x.toFixed(1)}" cy="${rp.y.toFixed(1)}" r="8" fill="#fbbf24" stroke="#fff" stroke-width="2"/>` +
      `<text x="${rp.x.toFixed(1)}" y="${(rp.y - 12).toFixed(1)}" text-anchor="middle" fill="#fde68a" font-size="10.5" font-weight="700" font-family="monospace">RIDER</text>`;
    $('dpSvg').innerHTML = s;

    $('dpTable').innerHTML = topMatches.length
      ? topMatches.map((m, i) => `<tr><td>${i + 1}</td><td><strong>${m.id}</strong></td><td class="num">${fmt(m.distKm, 2)} km</td><td class="num">${fmt(m.etaMin, 1)}m</td><td><code>${esc(m.gh)}</code></td></tr>`).join('')
      : `<tr><td colspan="5" class="muted">No drivers within ${fmt(dpState.radiusKm, 2)} km. Click map or expand radius.</td></tr>`;
    $('dpFoot').textContent = `Checked ${candidateIds.size}/${dpState.drivers.length} drivers (${fmt(100 - (candidateIds.size / Math.max(1, dpState.drivers.length)) * 100, 0)}% filtered before Haversine rerank).`;
  }

  function stepDispatch() {
    if (!dpState.running || currentView !== 'dispatch') return;
    const minLat = dpState.originLat - dpState.spanLat / 2 + 0.002, maxLat = dpState.originLat + dpState.spanLat / 2 - 0.002;
    const minLon = dpState.originLon - dpState.spanLon / 2 + 0.003, maxLon = dpState.originLon + dpState.spanLon / 2 - 0.003;
    dpState.drivers.forEach(d => {
      d.lat += d.vLat; d.lon += d.vLon;
      if (d.lat < minLat || d.lat > maxLat) d.vLat *= -1;
      if (d.lon < minLon || d.lon > maxLon) d.vLon *= -1;
    });
    renderDispatch();
  }

  function initDispatch() {
    spawnFleet();
    dpState.timer = setInterval(stepDispatch, 380);
    $('dpToggleSim').addEventListener('click', () => {
      dpState.running = !dpState.running;
      $('dpToggleSim').innerHTML = dpState.running ? '&#9654; Pause Cars' : '&#9654; Resume Cars';
    });
    $('dpRespawn').addEventListener('click', () => { spawnFleet(); renderDispatch(); });
    document.querySelectorAll('#dpAlgoBtns [data-algo]').forEach(btn => {
      btn.addEventListener('click', () => {
        dpState.algo = btn.dataset.algo;
        document.querySelectorAll('#dpAlgoBtns [data-algo]').forEach(b => b.classList.toggle('active', b === btn));
        renderDispatch();
      });
    });
    $('dpRadius').addEventListener('input', () => { dpState.radiusKm = parseFloat($('dpRadius').value); $('dpRadiusVal').textContent = fmt(dpState.radiusKm, 2) + ' km'; renderDispatch(); });
    $('dpFleet').addEventListener('input', () => { dpState.fleetSize = parseInt($('dpFleet').value, 10); $('dpFleetVal').textContent = dpState.fleetSize + ' cars'; spawnFleet(); renderDispatch(); });
    $('dpK').addEventListener('input', () => { dpState.topK = parseInt($('dpK').value, 10); $('dpKVal').textContent = dpState.topK; renderDispatch(); });
    $('dpSvg').addEventListener('click', (e) => {
      const pt = svgCoords($('dpSvg'), e, 680, 420);
      dpState.riderLon = (dpState.originLon - dpState.spanLon / 2) + (pt.x / 680) * dpState.spanLon;
      dpState.riderLat = (dpState.originLat + dpState.spanLat / 2) - (pt.y / 420) * dpState.spanLat;
      renderDispatch();
    });
  }

  // ============================================================================
  // LAB 8: POSTGIS, GEOJSON & WKT INSPECTOR
  // ============================================================================
  const PG_SAMPLES = {
    sfpoly: {
      type: 'Polygon',
      coordinates: [[[-122.445,37.760],[-122.400,37.760],[-122.400,37.795],[-122.445,37.795],[-122.445,37.760]]]
    },
    holepoly: {
      type: 'Polygon',
      coordinates: [
        [[-122.45,37.75],[-122.39,37.75],[-122.39,37.80],[-122.45,37.80],[-122.45,37.75]],
        [[-122.43,37.765],[-122.43,37.785],[-122.41,37.785],[-122.41,37.765],[-122.43,37.765]]
      ]
    },
    cwbad: {
      type: 'Polygon',
      coordinates: [[[-122.445,37.760],[-122.445,37.795],[-122.400,37.795],[-122.400,37.760],[-122.445,37.760]]]
    },
    unclosed: {
      type: 'Polygon',
      coordinates: [[[-122.445,37.760],[-122.400,37.760],[-122.400,37.795],[-122.445,37.795]]]
    },
    route: {
      type: 'LineString',
      coordinates: [[-122.4194,37.7749],[-118.2437,34.0522],[-112.074,33.4484],[-104.9903,39.7392]]
    },
    point: {
      type: 'Point',
      coordinates: [-122.4783, 37.8199]
    }
  };

  const POSTGIS_SQL = [
    { title: 'Radius Search (GiST Index-Friendly)', sql: `SELECT id, name\nFROM places\nWHERE ST_DWithin(geog, ST_MakePoint(-122.4194, 37.7749)::geography, 1500);` },
    { title: 'Create Spatial GiST Index', sql: `CREATE INDEX idx_places_geog ON places USING GIST (geog);\nANALYZE places;` },
    { title: 'Fastest K-Nearest Neighbors (<->)', sql: `SELECT id, name, ST_Distance(geog, pt) AS meters\nFROM places, (SELECT ST_MakePoint(-122.4194,37.7749)::geography pt) q\nORDER BY geog <-> q.pt LIMIT 5;` },
    { title: 'Point-in-Geofence (ST_Contains)', sql: `SELECT z.name AS zone\nFROM delivery_zones z\nWHERE ST_Contains(z.geom, ST_SetSRID(ST_MakePoint(-122.42, 37.78), 4326));` },
    { title: 'Polygon Overlap (ST_Intersects)', sql: `SELECT p.parcel_id FROM parcels p\nJOIN flood_zones f ON ST_Intersects(p.geom, f.geom);` },
    { title: 'GeoJSON / WKT & Area (m²)', sql: `SELECT ST_AsGeoJSON(geom), ST_AsText(geom), ST_Area(geom::geography)\nFROM districts WHERE code = 'SF01';` }
  ];

  function renderPostGIS() {
    let geom = null, err = null;
    try {
      geom = JSON.parse($('pgJsonIn').value);
    } catch (e) {
      err = 'JSON Parse Error: ' + e.message;
    }

    if (err) {
      $('pgValidTag').textContent = 'INVALID';
      $('pgValidTag').className = 'tag err';
      $('pgDiagBox').className = 'callout err small';
      $('pgDiagBox').textContent = err;
      return;
    }

    const v = G.validateGeometry(geom);
    $('pgValidTag').textContent = v.valid ? (v.warnings.length ? 'WARN' : 'VALID') : 'INVALID';
    $('pgValidTag').className = 'tag ' + (v.valid ? (v.warnings.length ? 'warn' : 'ok') : 'err');

    try { $('pgWktIn').value = G.geojsonToWKT(geom); } catch (_) {}

    $('pgKpis').innerHTML = kpiHtml([
      { label: 'Geometry Type', value: v.type || '?', sub: `${v.stats.vertices || 0} coordinates`, cls: 'accent' },
      { label: 'Spherical Area', value: v.stats.sphericalKm2 > 0 ? `${fmt(v.stats.sphericalKm2, 2)} km²` : '—', sub: v.stats.sphericalKm2 > 0 ? `${fmt(v.stats.sphericalKm2 * 100, 1)} ha` : 'N/A for Point/Line', cls: 'ok' },
      { label: 'Perimeter / Len', value: v.stats.perimeterKm > 0 ? `${fmt(v.stats.perimeterKm, 2)} km` : '—', sub: 'Exact Haversine sum' },
      { label: 'RFC 7946 Check', value: v.valid ? (v.warnings.length ? 'Winding Warn' : 'Pass ✓') : `${v.issues.length} Error(s)`, sub: v.stats.exteriorCCW === null ? 'Non-polygon' : (v.stats.exteriorCCW ? 'Exterior CCW ✓' : 'Exterior CW!'), cls: v.valid && !v.warnings.length ? 'ok' : (v.valid ? 'warn' : 'err') }
    ]);

    if (v.issues.length) {
      $('pgDiagBox').className = 'callout err small';
      $('pgDiagBox').innerHTML = `<strong>Errors:</strong> ${v.issues.map(esc).join(' &bull; ')}`;
    } else if (v.warnings.length) {
      $('pgDiagBox').className = 'callout warn small';
      $('pgDiagBox').innerHTML = `<strong>Warning:</strong> ${v.warnings.map(esc).join(' &bull; ')}`;
    } else {
      $('pgDiagBox').className = 'callout ok small';
      $('pgDiagBox').textContent = 'Valid RFC 7946 geometry! Ring closure, bounds, and winding order pass.';
    }

    // SVG preview
    const W = 560, H = 280, pad = 34;
    let s = `<rect width="${W}" height="${H}" fill="#070a0f"/>`;
    if (v.bbox) {
      let [minX, minY, maxX, maxY] = v.bbox;
      if (maxX === minX) { minX -= 0.02; maxX += 0.02; }
      if (maxY === minY) { minY -= 0.02; maxY += 0.02; }
      const scale = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxY - minY));
      const offX = (W - (maxX - minX) * scale) / 2;
      const offY = (H - (maxY - minY) * scale) / 2;
      const tx = x => offX + (x - minX) * scale;
      const ty = y => H - (offY + (y - minY) * scale);

      $('pgBboxTag').textContent = `[${fmt(v.bbox[0], 3)}, ${fmt(v.bbox[1], 3)}, ${fmt(v.bbox[2], 3)}, ${fmt(v.bbox[3], 3)}]`;
      s += `<rect x="${tx(v.bbox[0]).toFixed(1)}" y="${ty(v.bbox[3]).toFixed(1)}" width="${Math.max(2, tx(v.bbox[2]) - tx(v.bbox[0])).toFixed(1)}" height="${Math.max(2, ty(v.bbox[1]) - ty(v.bbox[3])).toFixed(1)}" fill="none" stroke="#818cf8" stroke-width="1.2" stroke-dasharray="5 4"/>`;

      const g = geom.type === 'Feature' ? geom.geometry : geom;
      if (g.type === 'Point') {
        s += `<circle cx="${tx(g.coordinates[0]).toFixed(1)}" cy="${ty(g.coordinates[1]).toFixed(1)}" r="7" fill="#34d399" stroke="#ecfdf5" stroke-width="2"/>`;
      } else if (g.type === 'LineString') {
        const pts = g.coordinates.map(c => `${tx(c[0]).toFixed(1)},${ty(c[1]).toFixed(1)}`).join(' ');
        s += `<polyline points="${pts}" fill="none" stroke="#38bdf8" stroke-width="2.6"/>`;
        g.coordinates.forEach(c => { s += `<circle cx="${tx(c[0]).toFixed(1)}" cy="${ty(c[1]).toFixed(1)}" r="4" fill="#fbbf24"/>`; });
      } else if (g.type === 'Polygon') {
        const d = g.coordinates.map(r => r.map((c, i) => (i === 0 ? 'M' : 'L') + tx(c[0]).toFixed(1) + ',' + ty(c[1]).toFixed(1)).join(' ') + ' Z').join(' ');
        s += `<path d="${d}" fill="rgba(52,211,153,0.22)" fill-rule="evenodd" stroke="#34d399" stroke-width="2.2"/>`;
      }
      if (v.centroid) {
        s += `<circle cx="${tx(v.centroid[0]).toFixed(1)}" cy="${ty(v.centroid[1]).toFixed(1)}" r="4" fill="#fb7185"/>`;
      }
      $('pgFoot').textContent = `Centroid: [${fmt(v.centroid[0], 4)}, ${fmt(v.centroid[1], 4)}] • Planar Shoelace: ${fmt(v.stats.planarAreaDeg2, 6)} deg² • Dashed = BBOX.`;
    }
    $('pgSvg').innerHTML = s;
  }

  function initPostGIS() {
    $('pgJsonIn').value = JSON.stringify(PG_SAMPLES.sfpoly, null, 2);
    $('pgSqlGrid').innerHTML = POSTGIS_SQL.map((it, i) =>
      `<div class="sql-item"><div class="sql-item-head"><span>${esc(it.title)}</span>` +
      `<button class="btn btn-xs btn-ghost" data-copy-sql="${i}">Copy</button></div><pre>${esc(it.sql)}</pre></div>`
    ).join('');

    $('pgSqlGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-copy-sql]');
      if (!btn) return;
      const sql = POSTGIS_SQL[parseInt(btn.dataset.copySql, 10)].sql;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sql).then(() => toast('SQL copied!', 'ok')).catch(() => toast('Ready to copy', 'warn'));
      } else toast('Copied!', 'ok');
    });

    $('pgToWkt').addEventListener('click', () => {
      try {
        $('pgWktIn').value = G.geojsonToWKT($('pgJsonIn').value);
        renderPostGIS();
        toast('Converted GeoJSON → WKT', 'ok');
      } catch (e) { toast(e.message, 'err'); }
    });
    $('pgToJson').addEventListener('click', () => {
      try {
        const g = G.wktToGeoJSON($('pgWktIn').value);
        $('pgJsonIn').value = JSON.stringify(g, null, 2);
        renderPostGIS();
        toast('Converted WKT → GeoJSON', 'ok');
      } catch (e) { toast(e.message, 'err'); }
    });
    $('pgFixWinding').addEventListener('click', () => {
      try {
        const fixed = G.fixRightHandRule(JSON.parse($('pgJsonIn').value));
        $('pgJsonIn').value = JSON.stringify(fixed, null, 2);
        renderPostGIS();
        toast('Fixed ring closure & RFC 7946 winding!', 'ok');
      } catch (e) { toast(e.message, 'err'); }
    });
    $('pgJsonIn').addEventListener('input', () => { renderPostGIS(); });
    document.querySelectorAll('[data-pg-sample]').forEach(btn => {
      btn.addEventListener('click', () => {
        $('pgJsonIn').value = JSON.stringify(PG_SAMPLES[btn.dataset.pgSample], null, 2);
        renderPostGIS();
      });
    });
  }

  // ============================================================================
  // WIRE GLOBAL SHELL & BOOT
  // ============================================================================
  function initShell() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('btnToggleNav').addEventListener('click', () => { $('sidebar').classList.toggle('is-collapsed'); });
    $('btnTutorial').addEventListener('click', () => { renderTutorial(); openModal('tutModal'); });
    $('btnRef').addEventListener('click', () => {
      renderReference($('refSearch').value);
      openModal('refModal');
      $('refSearch').focus({ preventScroll: true });
    });
    $('btnPalette').addEventListener('click', () => {
      palActive = 0; $('palInput').value = ''; renderPalette('');
      openModal('palModal');
      $('palInput').focus({ preventScroll: true });
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach(bd => {
      bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.add('hidden'); });
    });

    // Tutorial modal controls
    $('tutNavList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tut-idx]');
      if (btn) { tutIdx = parseInt(btn.dataset.tutIdx, 10); renderTutorial(); }
    });
    $('tutPrev').addEventListener('click', () => { if (tutIdx > 0) { tutIdx--; renderTutorial(); } });
    $('tutNext').addEventListener('click', () => { if (tutIdx < TUT.length - 1) { tutIdx++; renderTutorial(); } });
    $('tutOpenLab').addEventListener('click', () => {
      const lesson = TUT[tutIdx];
      if (lesson && lesson.lab) { closeModal('tutModal'); switchView(lesson.lab); }
    });
    $('tutResetProg').addEventListener('click', () => { tutDone.clear(); saveTutDone(); renderTutorial(); toast('Progress cleared'); });

    // Ref search
    $('refSearch').addEventListener('input', (e) => renderReference(e.target.value));

    // Palette controls
    $('palInput').addEventListener('input', (e) => { palActive = 0; renderPalette(e.target.value); });
    $('palInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); palActive = Math.min(palItems.length - 1, palActive + 1); renderPalette($('palInput').value); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); palActive = Math.max(0, palActive - 1); renderPalette($('palInput').value); }
      else if (e.key === 'Enter' && palItems[palActive]) {
        const fn = palItems[palActive].act; closeModal('palModal'); fn();
      }
    });
    $('palList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pal-idx]');
      if (!btn) return;
      const it = palItems[parseInt(btn.dataset.palIdx, 10)];
      if (it) { closeModal('palModal'); it.act(); }
    });

    // Global keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const inInput = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement && document.activeElement.tagName) || '');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        palActive = 0; $('palInput').value = ''; renderPalette('');
        openModal('palModal');
        $('palInput').focus({ preventScroll: true });
        return;
      }
      if (e.key === 'Escape') {
        ['tutModal', 'refModal', 'palModal'].forEach(closeModal);
        return;
      }
      if (inInput) return;
      if (e.key === '?') {
        e.preventDefault(); renderReference(''); openModal('refModal');
        $('refSearch').focus({ preventScroll: true });
      } else if (e.key >= '1' && e.key <= '8') {
        const v = VIEW_ORDER[parseInt(e.key, 10) - 1];
        if (v) switchView(v);
      }
    });
  }

  function boot() {
    initShell();
    initHaversine();
    initGeohash();
    initQuadTree();
    initRTree();
    initPIP();
    initProjections();
    initDispatch();
    initPostGIS();
    renderHaversine();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
