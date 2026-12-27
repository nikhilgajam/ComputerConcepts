/* ============================================================================
   Spatial Databases & Geospatial Studio — Exact Math Engines (window.GeoEngines)
   Pure zero-dependency geodesy, spatial indexing, projections, PIP & WKT/GeoJSON.
   ============================================================================ */
(function (global) {
  'use strict';

  const EARTH_RADIUS_KM = 6371.0088;
  const KM_TO_MI = 0.621371192237334;
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;
  const GEOHASH_BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

  const CITIES = [
    { id: 'nyc', name: 'New York', lat: 40.7128, lon: -74.0060, color: '#38bdf8' },
    { id: 'lon', name: 'London', lat: 51.5074, lon: -0.1278, color: '#34d399' },
    { id: 'tyo', name: 'Tokyo', lat: 35.6762, lon: 139.6503, color: '#fb7185' },
    { id: 'syd', name: 'Sydney', lat: -33.8688, lon: 151.2093, color: '#fbbf24' },
    { id: 'blr', name: 'Bengaluru', lat: 12.9716, lon: 77.5946, color: '#c084fc' },
    { id: 'gru', name: 'São Paulo', lat: -23.5505, lon: -46.6333, color: '#fb923c' },
    { id: 'rek', name: 'Reykjavik', lat: 64.1466, lon: -21.9426, color: '#818cf8' },
    { id: 'sfo', name: 'San Francisco', lat: 37.7749, lon: -122.4194, color: '#2dd4bf' },
    { id: 'cpt', name: 'Cape Town', lat: -33.9249, lon: 18.4241, color: '#f472b6' },
    { id: 'cai', name: 'Cairo', lat: 30.0444, lon: 31.2357, color: '#eab308' }
  ];

  // Simplified offline world landmasses [lon, lat] for crisp projection & distortion visuals
  const WORLD_LAND = [
    { name: 'North America', color: '#1e3a5f', stroke: '#38bdf8', ring: [
      [-168,66],[-162,70],[-140,70],[-125,70],[-110,69],[-94,69],[-84,65],[-78,62],
      [-65,60],[-55,52],[-60,46],[-67,44],[-70,41],[-75,36],[-81,31],[-81,25],
      [-84,30],[-91,29],[-97,26],[-96,19],[-88,21],[-86,15],[-82,9],[-78,8],
      [-80,10],[-85,12],[-92,15],[-100,17],[-105,20],[-110,24],[-114,31],
      [-117,33],[-122,37],[-124,42],[-124,49],[-130,54],[-141,60],[-152,58],
      [-162,55],[-166,60],[-168,66]
    ]},
    { name: 'Greenland', color: '#1e4259', stroke: '#7dd3fc', ring: [
      [-44,60],[-37,65],[-22,70],[-18,77],[-24,82],[-38,83],[-54,82],[-66,78],
      [-60,72],[-52,66],[-48,61],[-44,60]
    ]},
    { name: 'South America', color: '#1f3b4d', stroke: '#34d399', ring: [
      [-78,9],[-72,12],[-62,10],[-51,3],[-48,-1],[-35,-6],[-38,-14],[-41,-22],
      [-48,-26],[-53,-34],[-62,-39],[-66,-44],[-68,-54],[-74,-52],[-74,-43],
      [-72,-35],[-70,-24],[-75,-15],[-81,-5],[-79,2],[-78,9]
    ]},
    { name: 'Europe', color: '#273059', stroke: '#818cf8', ring: [
      [-9,37],[-9,43],[-2,43],[-5,48],[2,51],[8,54],[10,58],[5,61],[11,66],
      [18,69],[28,71],[32,68],[30,60],[22,55],[15,54],[24,47],[30,46],[28,41],
      [23,37],[18,40],[13,45],[9,44],[4,43],[0,39],[-5,36],[-9,37]
    ]},
    { name: 'UK & Ireland', color: '#273059', stroke: '#818cf8', ring: [
      [-6,50],[1,51],[2,53],[-1,56],[-4,58],[-6,56],[-5,53],[-6,50]
    ]},
    { name: 'Africa', color: '#3b2e4d', stroke: '#c084fc', ring: [
      [-17,15],[-16,21],[-10,30],[-5,36],[10,37],[12,33],[22,32],[32,31],
      [39,20],[44,12],[51,12],[48,6],[41,-1],[40,-10],[35,-20],[32,-27],
      [28,-33],[18,-35],[15,-27],[12,-17],[13,-6],[9,4],[2,6],[-6,5],[-13,9],[-17,15]
    ]},
    { name: 'Madagascar', color: '#3b2e4d', stroke: '#c084fc', ring: [
      [44,-25],[47,-25],[50,-15],[49,-12],[46,-15],[44,-20],[44,-25]
    ]},
    { name: 'Asia', color: '#2d3748', stroke: '#fbbf24', ring: [
      [26,40],[35,42],[42,41],[44,37],[36,36],[35,31],[39,22],[44,13],[55,17],
      [60,23],[68,24],[73,20],[76,10],[78,8],[80,14],[85,20],[90,22],[97,17],
      [99,11],[103,2],[104,10],[109,13],[108,20],[114,22],[121,25],[122,31],
      [118,38],[124,40],[129,36],[131,42],[136,44],[141,51],[145,58],[156,51],
      [162,56],[172,62],[178,66],[168,70],[150,72],[130,73],[104,76],[80,73],
      [62,69],[52,66],[42,67],[30,68],[28,60],[30,46],[26,40]
    ]},
    { name: 'Japan', color: '#2d3748', stroke: '#fb7185', ring: [
      [130,31],[133,34],[136,34],[140,35],[141,39],[144,44],[141,45],[139,39],[135,36],[130,33],[130,31]
    ]},
    { name: 'Australia', color: '#3f2e2e', stroke: '#fb923c', ring: [
      [114,-22],[122,-18],[129,-15],[136,-12],[142,-11],[145,-15],[150,-22],
      [153,-28],[150,-35],[147,-38],[140,-38],[135,-34],[128,-32],[122,-34],
      [115,-34],[113,-27],[114,-22]
    ]},
    { name: 'New Zealand', color: '#3f2e2e', stroke: '#fb923c', ring: [
      [167,-46],[171,-44],[174,-41],[177,-37],[174,-35],[172,-40],[169,-43],[167,-46]
    ]},
    { name: 'Antarctica', color: '#1b2638', stroke: '#64748b', ring: [
      [-180,-72],[-150,-75],[-120,-73],[-90,-72],[-62,-65],[-45,-71],[-20,-72],
      [10,-70],[45,-69],[75,-68],[110,-67],[145,-67],[170,-71],[180,-72],
      [180,-85],[-180,-85],[-180,-72]
    ]}
  ];

  // Simplified realistic Greenland & Africa polygons for true-area comparison
  const GREENLAND_POLY = [
    [-44.0,60.0],[-37.2,65.2],[-22.1,70.5],[-18.0,77.0],[-24.5,82.1],[-38.0,83.2],
    [-54.0,82.0],[-66.5,78.0],[-60.0,72.0],[-52.5,66.0],[-48.0,61.0],[-44.0,60.0]
  ];
  const AFRICA_POLY = [
    [-17.5,14.7],[-16.0,21.0],[-10.0,30.0],[-5.5,35.8],[10.2,37.0],[12.0,33.0],
    [22.0,32.5],[32.3,31.2],[39.0,20.0],[43.5,12.0],[51.2,11.8],[48.0,6.0],
    [41.0,-1.0],[40.5,-10.0],[35.0,-20.0],[32.5,-26.5],[28.0,-33.0],[18.4,-34.4],
    [15.0,-27.0],[12.0,-17.0],[13.0,-6.0],[9.0,4.0],[2.0,6.3],[-6.0,5.0],[-13.5,9.5],[-17.5,14.7]
  ];

  // ---- Helpers ----
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function toRad(d) { return d * DEG2RAD; }
  function toDeg(r) { return r * RAD2DEG; }
  function normDeg360(d) { return ((d % 360) + 360) % 360; }
  function wrapLon(lon) {
    let x = ((lon + 180) % 360 + 360) % 360 - 180;
    if (x === -180 && lon > 0) x = 180;
    return x;
  }

  function compassDir(deg) {
    const dirs = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
    return dirs[Math.round(normDeg360(deg) / 22.5) % 16];
  }

  // ============================================================================
  // 1. HAVERSINE, BEARING, MIDPOINT, GREAT CIRCLE & RHUMB LINE
  // ============================================================================
  function haversine(lat1, lon1, lat2, lon2, radius = EARTH_RADIUS_KM) {
    const p1 = toRad(lat1), p2 = toRad(lat2);
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const sinLat = Math.sin(dLat / 2);
    const sinLon = Math.sin(dLon / 2);
    const a = clamp(sinLat * sinLat + Math.cos(p1) * Math.cos(p2) * sinLon * sinLon, 0, 1);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distanceKm = radius * c;
    return {
      distanceKm,
      distanceMi: distanceKm * KM_TO_MI,
      angularRad: c,
      dLatRad: dLat,
      dLonRad: dLon,
      a,
      c
    };
  }

  function initialBearing(lat1, lon1, lat2, lon2) {
    const p1 = toRad(lat1), p2 = toRad(lat2);
    const dLon = toRad(lon2 - lon1);
    const y = Math.sin(dLon) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon);
    return normDeg360(toDeg(Math.atan2(y, x)));
  }

  function finalBearing(lat1, lon1, lat2, lon2) {
    return normDeg360(initialBearing(lat2, lon2, lat1, lon1) + 180);
  }

  function midpoint(lat1, lon1, lat2, lon2) {
    const p1 = toRad(lat1), l1 = toRad(lon1);
    const p2 = toRad(lat2), dLon = toRad(lon2 - lon1);
    const Bx = Math.cos(p2) * Math.cos(dLon);
    const By = Math.cos(p2) * Math.sin(dLon);
    const p3 = Math.atan2(
      Math.sin(p1) + Math.sin(p2),
      Math.sqrt((Math.cos(p1) + Bx) * (Math.cos(p1) + Bx) + By * By)
    );
    const l3 = l1 + Math.atan2(By, Math.cos(p1) + Bx);
    return { lat: toDeg(p3), lon: wrapLon(toDeg(l3)) };
  }

  function greatCirclePath(lat1, lon1, lat2, lon2, steps = 64) {
    const p1 = toRad(lat1), l1 = toRad(lon1);
    const p2 = toRad(lat2), l2 = toRad(lon2);
    const h = haversine(lat1, lon1, lat2, lon2);
    const d = h.angularRad;
    if (d < 1e-9) return [{ lat: lat1, lon: lon1 }, { lat: lat2, lon: lon2 }];
    const sinD = Math.sin(d);
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const A = Math.sin((1 - f) * d) / sinD;
      const B = Math.sin(f * d) / sinD;
      const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
      const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
      const z = A * Math.sin(p1) + B * Math.sin(p2);
      const lat = toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)));
      const lon = toDeg(Math.atan2(y, x));
      pts.push({ lat, lon });
    }
    return pts;
  }

  function rhumbInfo(lat1, lon1, lat2, lon2, radius = EARTH_RADIUS_KM) {
    const p1 = toRad(clamp(lat1, -89.9, 89.9));
    const p2 = toRad(clamp(lat2, -89.9, 89.9));
    const dPhi = p2 - p1;
    const dPsi = Math.log(Math.tan(Math.PI / 4 + p2 / 2) / Math.tan(Math.PI / 4 + p1 / 2));
    const q = Math.abs(dPsi) > 1e-12 ? dPhi / dPsi : Math.cos(p1);
    let dLon = toRad(lon2 - lon1);
    if (Math.abs(dLon) > Math.PI) {
      dLon = dLon > 0 ? -(2 * Math.PI - dLon) : (2 * Math.PI + dLon);
    }
    const distRad = Math.sqrt(dPhi * dPhi + q * q * dLon * dLon);
    const distanceKm = radius * distRad;
    const bearingDeg = normDeg360(toDeg(Math.atan2(dLon, dPsi)));
    return {
      distanceKm,
      distanceMi: distanceKm * KM_TO_MI,
      bearingDeg
    };
  }

  // Split path segments at antimeridian jumps so SVG polylines never slash across the globe
  function splitAntimeridian(pts) {
    const segs = [];
    let cur = [];
    for (let i = 0; i < pts.length; i++) {
      if (i > 0 && Math.abs(pts[i].lon - pts[i - 1].lon) > 180) {
        if (cur.length) segs.push(cur);
        cur = [];
      }
      cur.push(pts[i]);
    }
    if (cur.length) segs.push(cur);
    return segs;
  }

  // ============================================================================
  // 2. GEOHASH BASE32 ENCODER, DECODER, BIT TABLE & 8 NEIGHBORS
  // ============================================================================
  function geohashEncode(lat, lon, precision = 6) {
    const p = clamp(Math.round(precision), 1, 12);
    lat = clamp(lat, -90, 90);
    lon = wrapLon(lon);
    let minLon = -180, maxLon = 180;
    let minLat = -90, maxLat = 90;
    let hash = '';
    let isEven = true;
    let bit = 0;
    let ch = 0;
    const steps = [];
    let bitString = '';

    while (hash.length < p) {
      let mid, axis, val, b;
      if (isEven) {
        axis = 'lon';
        mid = (minLon + maxLon) / 2;
        if (lon >= mid) { b = 1; minLon = mid; } else { b = 0; maxLon = mid; }
        val = lon;
      } else {
        axis = 'lat';
        mid = (minLat + maxLat) / 2;
        if (lat >= mid) { b = 1; minLat = mid; } else { b = 0; maxLat = mid; }
        val = lat;
      }
      ch = (ch << 1) | b;
      bitString += String(b);
      steps.push({
        idx: steps.length,
        axis,
        mid,
        val,
        bit: b,
        min: axis === 'lon' ? minLon : minLat,
        max: axis === 'lon' ? maxLon : maxLat,
        charIdx: hash.length
      });
      isEven = !isEven;
      bit++;
      if (bit === 5) {
        hash += GEOHASH_BASE32[ch];
        bit = 0;
        ch = 0;
      }
    }

    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    const widthKm = haversine(centerLat, minLon, centerLat, maxLon).distanceKm;
    const heightKm = haversine(minLat, centerLon, maxLat, centerLon).distanceKm;
    return {
      hash,
      precision: p,
      minLat, maxLat, minLon, maxLon,
      centerLat, centerLon,
      latErr: (maxLat - minLat) / 2,
      lonErr: (maxLon - minLon) / 2,
      widthKm,
      heightKm,
      bitString,
      steps
    };
  }

  function geohashDecode(hash) {
    const clean = String(hash || '').trim().toLowerCase();
    if (!clean) throw new Error('Empty geohash');
    let minLon = -180, maxLon = 180;
    let minLat = -90, maxLat = 90;
    let isEven = true;
    const steps = [];
    let bitString = '';

    for (let i = 0; i < clean.length; i++) {
      const idx = GEOHASH_BASE32.indexOf(clean[i]);
      if (idx === -1) throw new Error(`Invalid Base32 char "${clean[i]}"`);
      for (let mask = 16; mask >= 1; mask >>= 1) {
        const b = (idx & mask) ? 1 : 0;
        bitString += String(b);
        if (isEven) {
          const mid = (minLon + maxLon) / 2;
          if (b === 1) minLon = mid; else maxLon = mid;
          steps.push({ idx: steps.length, axis: 'lon', mid, bit: b, min: minLon, max: maxLon, charIdx: i });
        } else {
          const mid = (minLat + maxLat) / 2;
          if (b === 1) minLat = mid; else maxLat = mid;
          steps.push({ idx: steps.length, axis: 'lat', mid, bit: b, min: minLat, max: maxLat, charIdx: i });
        }
        isEven = !isEven;
      }
    }
    const lat = (minLat + maxLat) / 2;
    const lon = (minLon + maxLon) / 2;
    return {
      hash: clean,
      precision: clean.length,
      lat, lon,
      centerLat: lat, centerLon: lon,
      minLat, maxLat, minLon, maxLon,
      latErr: (maxLat - minLat) / 2,
      lonErr: (maxLon - minLon) / 2,
      widthKm: haversine(lat, minLon, lat, maxLon).distanceKm,
      heightKm: haversine(minLat, lon, maxLat, lon).distanceKm,
      bitString,
      steps
    };
  }

  function geohashNeighbors(hash) {
    const d = geohashDecode(hash);
    const latSpan = d.maxLat - d.minLat;
    const lonSpan = d.maxLon - d.minLon;
    const p = d.precision;
    function step(dLat, dLon) {
      const tLat = clamp(d.centerLat + dLat * latSpan, -89.999999, 89.999999);
      const tLon = wrapLon(d.centerLon + dLon * lonSpan);
      return geohashEncode(tLat, tLon, p).hash;
    }
    const n = step(1, 0), s = step(-1, 0), e = step(0, 1), w = step(0, -1);
    const ne = step(1, 1), nw = step(1, -1), se = step(-1, 1), sw = step(-1, -1);
    return { center: d.hash, n, ne, e, se, s, sw, w, nw, list: [n, ne, e, se, s, sw, w, nw] };
  }

  function commonPrefixLen(a, b) {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return i;
  }

  // ============================================================================
  // 3. QUADTREE SPATIAL INDEX (2D BOUNDING BOX & CIRCLE RADIUS QUERIES)
  // ============================================================================
  function rectsOverlap(a, b) {
    return !(a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY);
  }

  function rectIntersectsCircle(r, cx, cy, rad) {
    const nx = clamp(cx, r.minX, r.maxX);
    const ny = clamp(cy, r.minY, r.maxY);
    const dx = cx - nx, dy = cy - ny;
    return (dx * dx + dy * dy) <= rad * rad;
  }

  class QuadTree {
    constructor(bounds, capacity = 4, depth = 0, maxDepth = 10) {
      this.bounds = bounds; // { minX, minY, maxX, maxY }
      this.capacity = Math.max(1, capacity);
      this.depth = depth;
      this.maxDepth = maxDepth;
      this.points = [];
      this.divided = false;
      this.children = null; // [nw, ne, sw, se]
    }

    subdivide() {
      const { minX, minY, maxX, maxY } = this.bounds;
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      this.children = [
        new QuadTree({ minX, minY, maxX: midX, maxY: midY }, this.capacity, this.depth + 1, this.maxDepth),
        new QuadTree({ minX: midX, minY, maxX, maxY: midY }, this.capacity, this.depth + 1, this.maxDepth),
        new QuadTree({ minX, minY: midY, maxX: midX, maxY }, this.capacity, this.depth + 1, this.maxDepth),
        new QuadTree({ minX: midX, minY: midY, maxX, maxY }, this.capacity, this.depth + 1, this.maxDepth)
      ];
      this.divided = true;
    }

    containsPoint(pt) {
      const b = this.bounds;
      return pt.x >= b.minX && pt.x <= b.maxX && pt.y >= b.minY && pt.y <= b.maxY;
    }

    insert(pt) {
      if (!this.containsPoint(pt)) return false;
      if (!this.divided) {
        if (this.points.length < this.capacity || this.depth >= this.maxDepth) {
          this.points.push(pt);
          return true;
        }
        this.subdivide();
        const existing = this.points;
        this.points = [];
        for (const p of existing) this._insertIntoChild(p);
      }
      return this._insertIntoChild(pt);
    }

    _insertIntoChild(pt) {
      const midX = (this.bounds.minX + this.bounds.maxX) / 2;
      const midY = (this.bounds.minY + this.bounds.maxY) / 2;
      const idx = (pt.y > midY ? 2 : 0) + (pt.x > midX ? 1 : 0);
      return this.children[idx].insert(pt);
    }

    queryRect(rect) {
      const stats = { visitedNodes: 0, prunedNodes: 0, pointsTested: 0, visitedBounds: [], prunedBounds: [], results: [] };
      const walk = (node) => {
        if (!rectsOverlap(node.bounds, rect)) {
          stats.prunedNodes++;
          stats.prunedBounds.push(node.bounds);
          return;
        }
        stats.visitedNodes++;
        stats.visitedBounds.push(node.bounds);
        if (!node.divided) {
          for (const p of node.points) {
            stats.pointsTested++;
            if (p.x >= rect.minX && p.x <= rect.maxX && p.y >= rect.minY && p.y <= rect.maxY) {
              stats.results.push(p);
            }
          }
        } else {
          for (const c of node.children) walk(c);
        }
      };
      walk(this);
      return stats;
    }

    queryCircle(cx, cy, r) {
      const stats = { visitedNodes: 0, prunedNodes: 0, pointsTested: 0, visitedBounds: [], prunedBounds: [], results: [] };
      const r2 = r * r;
      const walk = (node) => {
        if (!rectIntersectsCircle(node.bounds, cx, cy, r)) {
          stats.prunedNodes++;
          stats.prunedBounds.push(node.bounds);
          return;
        }
        stats.visitedNodes++;
        stats.visitedBounds.push(node.bounds);
        if (!node.divided) {
          for (const p of node.points) {
            stats.pointsTested++;
            const dx = p.x - cx, dy = p.y - cy;
            if (dx * dx + dy * dy <= r2) stats.results.push(p);
          }
        } else {
          for (const c of node.children) walk(c);
        }
      };
      walk(this);
      return stats;
    }

    countNodes() {
      if (!this.divided) return 1;
      let sum = 1;
      for (const c of this.children) sum += c.countNodes();
      return sum;
    }

    collectNodes(out = []) {
      out.push({ bounds: this.bounds, depth: this.depth, divided: this.divided, count: this.points.length });
      if (this.divided) for (const c of this.children) c.collectNodes(out);
      return out;
    }
  }

  // ============================================================================
  // 4. R-TREE WITH GUTTMAN QUADRATIC SPLIT (MINIMUM BOUNDING RECTANGLES)
  // ============================================================================
  function mbrArea(r) {
    return Math.max(0, r.maxX - r.minX) * Math.max(0, r.maxY - r.minY);
  }
  function unionMBR(a, b) {
    return {
      minX: Math.min(a.minX, b.minX),
      minY: Math.min(a.minY, b.minY),
      maxX: Math.max(a.maxX, b.maxX),
      maxY: Math.max(a.maxY, b.maxY)
    };
  }
  function computeMBR(entries) {
    if (!entries.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    let r = { minX: entries[0].minX, minY: entries[0].minY, maxX: entries[0].maxX, maxY: entries[0].maxY };
    for (let i = 1; i < entries.length; i++) {
      const e = entries[i];
      if (e.minX < r.minX) r.minX = e.minX;
      if (e.minY < r.minY) r.minY = e.minY;
      if (e.maxX > r.maxX) r.maxX = e.maxX;
      if (e.maxY > r.maxY) r.maxY = e.maxY;
    }
    return r;
  }

  let _rtreeNodeSeq = 1;
  class RTree {
    constructor(maxEntries = 4) {
      this.maxEntries = Math.max(3, maxEntries);
      this.minEntries = Math.max(2, Math.ceil(this.maxEntries / 2));
      this.root = this._newNode(true);
      this.events = [];
      this.size = 0;
    }

    _newNode(leaf) {
      return { id: 'N' + (_rtreeNodeSeq++), leaf, entries: [], minX: 0, minY: 0, maxX: 0, maxY: 0, parent: null };
    }

    _syncMBR(node) {
      const m = computeMBR(node.entries);
      node.minX = m.minX; node.minY = m.minY; node.maxX = m.maxX; node.maxY = m.maxY;
    }

    insert(item) {
      const entry = {
        id: item.id,
        label: item.label || item.id,
        minX: Math.min(item.minX, item.maxX),
        minY: Math.min(item.minY, item.maxY),
        maxX: Math.max(item.minX, item.maxX),
        maxY: Math.max(item.minY, item.maxY)
      };
      this.size++;
      const leaf = this._chooseLeaf(this.root, entry);
      leaf.entries.push(entry);
      this._syncMBR(leaf);

      let splitNode = null;
      if (leaf.entries.length > this.maxEntries) {
        splitNode = this._quadraticSplit(leaf);
        this.events.unshift(`Split leaf ${leaf.id} → (${leaf.id}, ${splitNode.id}) on insert "${entry.label}"`);
      }
      this._adjustTree(leaf, splitNode);
      if (this.events.length > 24) this.events.length = 24;
      return entry;
    }

    _chooseLeaf(node, entry) {
      if (node.leaf) return node;
      let best = null, bestEnlarge = Infinity, bestArea = Infinity;
      for (const child of node.entries) {
        const curArea = mbrArea(child);
        const enlarged = mbrArea(unionMBR(child, entry)) - curArea;
        if (enlarged < bestEnlarge || (enlarged === bestEnlarge && curArea < bestArea)) {
          bestEnlarge = enlarged;
          bestArea = curArea;
          best = child;
        }
      }
      return this._chooseLeaf(best, entry);
    }

    _quadraticSplit(node) {
      const all = node.entries.slice();
      // Pick seeds with largest wasted area
      let seedA = 0, seedB = 1, maxWaste = -Infinity;
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          const waste = mbrArea(unionMBR(all[i], all[j])) - mbrArea(all[i]) - mbrArea(all[j]);
          if (waste > maxWaste) { maxWaste = waste; seedA = i; seedB = j; }
        }
      }
      const g1 = [all[seedA]];
      const g2 = [all[seedB]];
      const remaining = all.filter((_, idx) => idx !== seedA && idx !== seedB);

      let m1 = computeMBR(g1), m2 = computeMBR(g2);
      while (remaining.length) {
        if (g1.length + remaining.length === this.minEntries) {
          g1.push(...remaining); break;
        }
        if (g2.length + remaining.length === this.minEntries) {
          g2.push(...remaining); break;
        }
        let pickIdx = 0, maxDiff = -1, pickGroup = 1;
        for (let i = 0; i < remaining.length; i++) {
          const e = remaining[i];
          const d1 = mbrArea(unionMBR(m1, e)) - mbrArea(m1);
          const d2 = mbrArea(unionMBR(m2, e)) - mbrArea(m2);
          const diff = Math.abs(d1 - d2);
          if (diff > maxDiff) {
            maxDiff = diff;
            pickIdx = i;
            if (d1 < d2) pickGroup = 1;
            else if (d2 < d1) pickGroup = 2;
            else if (mbrArea(m1) < mbrArea(m2)) pickGroup = 1;
            else if (mbrArea(m2) < mbrArea(m1)) pickGroup = 2;
            else pickGroup = g1.length <= g2.length ? 1 : 2;
          }
        }
        const [chosen] = remaining.splice(pickIdx, 1);
        if (pickGroup === 1) { g1.push(chosen); m1 = unionMBR(m1, chosen); }
        else { g2.push(chosen); m2 = unionMBR(m2, chosen); }
      }

      const sibling = this._newNode(node.leaf);
      node.entries = g1;
      sibling.entries = g2;
      if (!node.leaf) {
        for (const c of g1) c.parent = node;
        for (const c of g2) c.parent = sibling;
      }
      this._syncMBR(node);
      this._syncMBR(sibling);
      return sibling;
    }

    _adjustTree(n, nn) {
      let cur = n, split = nn;
      while (cur !== this.root) {
        const p = cur.parent;
        this._syncMBR(cur);
        let pSplit = null;
        if (split) {
          split.parent = p;
          p.entries.push(split);
          if (p.entries.length > this.maxEntries) {
            pSplit = this._quadraticSplit(p);
            this.events.unshift(`Split internal ${p.id} → (${p.id}, ${pSplit.id})`);
          }
        }
        this._syncMBR(p);
        cur = p;
        split = pSplit;
      }
      if (split) {
        const newRoot = this._newNode(false);
        cur.parent = newRoot;
        split.parent = newRoot;
        newRoot.entries = [cur, split];
        this._syncMBR(newRoot);
        this.root = newRoot;
        this.events.unshift(`Root split → new root ${newRoot.id} (height +1)`);
      }
    }

    search(rect) {
      const stats = { visitedNodes: 0, prunedNodes: 0, visitedIds: new Set(), prunedIds: new Set(), results: [] };
      const walk = (node) => {
        if (!node.entries.length) return;
        if (!rectsOverlap(node, rect)) {
          stats.prunedNodes++;
          stats.prunedIds.add(node.id);
          return;
        }
        stats.visitedNodes++;
        stats.visitedIds.add(node.id);
        if (node.leaf) {
          for (const e of node.entries) {
            if (rectsOverlap(e, rect)) stats.results.push(e);
          }
        } else {
          for (const child of node.entries) walk(child);
        }
      };
      walk(this.root);
      return stats;
    }

    getHeight() {
      let h = 1, cur = this.root;
      while (cur && !cur.leaf && cur.entries.length) { h++; cur = cur.entries[0]; }
      return h;
    }

    getAllNodes() {
      const out = [];
      const walk = (node, depth) => {
        out.push({ node, depth });
        if (!node.leaf) for (const c of node.entries) walk(c, depth + 1);
      };
      walk(this.root, 0);
      return out;
    }
  }

  // ============================================================================
  // 5. POINT-IN-POLYGON (RAY CASTING, WINDING NUMBER, BOUNDARY & SHOELACE)
  // ============================================================================
  function isLeft(ax, ay, bx, by, px, py) {
    return (bx - ax) * (py - ay) - (px - ax) * (by - ay);
  }

  function pointOnSegment(px, py, ax, ay, bx, by, eps = 1e-6) {
    const cross = Math.abs(isLeft(ax, ay, bx, by, px, py));
    const len = Math.hypot(bx - ax, by - ay);
    if (len < eps) return Math.hypot(px - ax, py - ay) <= eps;
    if (cross / len > eps) return false;
    const dot = (px - ax) * (bx - ax) + (py - ay) * (by - ay);
    return dot >= -eps * len && dot <= len * len + eps * len;
  }

  function polygonSignedArea(ring) {
    if (!ring || ring.length < 3) return 0;
    let sum = 0;
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      const ax = Array.isArray(a) ? a[0] : a.x;
      const ay = Array.isArray(a) ? a[1] : a.y;
      const bx = Array.isArray(b) ? b[0] : b.x;
      const by = Array.isArray(b) ? b[1] : b.y;
      sum += ax * by - bx * ay;
    }
    return sum / 2;
  }

  function pointInRingDetailed(px, py, ring, eps = 1e-6) {
    const n = ring.length;
    let crossings = 0;
    let winding = 0;
    let onBoundary = false;
    const edges = [];

    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      const ax = Array.isArray(a) ? a[0] : a.x;
      const ay = Array.isArray(a) ? a[1] : a.y;
      const bx = Array.isArray(b) ? b[0] : b.x;
      const by = Array.isArray(b) ? b[1] : b.y;

      const boundary = pointOnSegment(px, py, ax, ay, bx, by, eps);
      if (boundary) onBoundary = true;

      let rayHit = false;
      let xInt = null;
      if ((ay > py) !== (by > py)) {
        xInt = ax + ((py - ay) * (bx - ax)) / (by - ay);
        if (px < xInt) {
          crossings++;
          rayHit = true;
        }
      }

      let windDelta = 0;
      if (ay <= py) {
        if (by > py && isLeft(ax, ay, bx, by, px, py) > 0) windDelta = 1;
      } else {
        if (by <= py && isLeft(ax, ay, bx, by, px, py) < 0) windDelta = -1;
      }
      winding += windDelta;

      edges.push({ i, ax, ay, bx, by, rayHit, xInt, windDelta, boundary });
    }

    const insideRay = onBoundary || (crossings % 2 === 1);
    const insideWinding = onBoundary || (winding !== 0);
    return { crossings, winding, onBoundary, insideRay, insideWinding, edges };
  }

  function pointInPolygon(px, py, exterior, holes = [], eps = 1e-6) {
    const ext = pointInRingDetailed(px, py, exterior, eps);
    if (ext.onBoundary) {
      return {
        inside: true, onBoundary: true, inHole: false,
        status: 'BOUNDARY', crossings: ext.crossings, winding: ext.winding,
        exterior: ext, holes: []
      };
    }
    const holeResults = holes.map(h => pointInRingDetailed(px, py, h, eps));
    let inHole = false, onHoleBoundary = false;
    let totalCrossings = ext.crossings;
    let totalWinding = ext.winding;
    for (const hr of holeResults) {
      totalCrossings += hr.crossings;
      totalWinding += hr.winding;
      if (hr.onBoundary) onHoleBoundary = true;
      else if (hr.insideRay) inHole = true;
    }
    if (onHoleBoundary) {
      return {
        inside: true, onBoundary: true, inHole: false,
        status: 'BOUNDARY', crossings: totalCrossings, winding: totalWinding,
        exterior: ext, holes: holeResults
      };
    }
    const inside = ext.insideRay && !inHole;
    return {
      inside, onBoundary: false, inHole,
      status: inside ? 'INSIDE' : (inHole ? 'OUTSIDE (IN HOLE)' : 'OUTSIDE'),
      crossings: totalCrossings,
      winding: totalWinding,
      exterior: ext,
      holes: holeResults
    };
  }

  // ============================================================================
  // 6. MAP PROJECTIONS, TISSOT INDICATRIX & SPHERICAL POLYGON AREA
  // ============================================================================
  function projectPoint(lat, lon, proj = 'mercator', centerLat = 20, centerLon = 0) {
    const p = toRad(lat), l = toRad(lon);
    const p0 = toRad(centerLat), l0 = toRad(centerLon);
    const dLon = toRad(wrapLon(lon - centerLon));

    if (proj === 'equirect') {
      return { x: dLon / Math.PI, y: -p / (Math.PI / 2), visible: true };
    }
    if (proj === 'mercator') {
      const pc = clamp(p, toRad(-85.05112878), toRad(85.05112878));
      const y = Math.log(Math.tan(Math.PI / 4 + pc / 2));
      return { x: dLon / Math.PI, y: -y / Math.PI, visible: true };
    }
    if (proj === 'sinusoidal') {
      return { x: (dLon * Math.cos(p)) / Math.PI, y: -p / (Math.PI / 2), visible: true };
    }
    if (proj === 'mollweide') {
      // Solve 2θ + sin(2θ) = π sin(φ) via Newton-Raphson
      const target = Math.PI * Math.sin(p);
      let theta = p;
      for (let i = 0; i < 8; i++) {
        const f = 2 * theta + Math.sin(2 * theta) - target;
        const fp = 2 + 2 * Math.cos(2 * theta);
        if (Math.abs(fp) < 1e-10) break;
        theta -= f / fp;
        if (Math.abs(f) < 1e-9) break;
      }
      return { x: (dLon / Math.PI) * Math.cos(theta), y: -Math.sin(theta), visible: true };
    }
    if (proj === 'ortho') {
      const cosC = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0);
      const x = Math.cos(p) * Math.sin(l - l0);
      const y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0);
      return { x, y: -y, visible: cosC >= 0, cosC };
    }
    return { x: dLon / Math.PI, y: -p / (Math.PI / 2), visible: true };
  }

  // Generate geodesic small circle of angular radius deg around (lat0, lon0) for Tissot indicatrix
  function tissotCircle(lat0, lon0, radiusDeg = 6, samples = 36) {
    const p0 = toRad(lat0), l0 = toRad(lon0), d = toRad(radiusDeg);
    const pts = [];
    for (let i = 0; i <= samples; i++) {
      const brg = (i / samples) * 2 * Math.PI;
      const p = Math.asin(clamp(Math.sin(p0) * Math.cos(d) + Math.cos(p0) * Math.sin(d) * Math.cos(brg), -1, 1));
      const l = l0 + Math.atan2(
        Math.sin(brg) * Math.sin(d) * Math.cos(p0),
        Math.cos(d) - Math.sin(p0) * Math.sin(p)
      );
      pts.push({ lat: toDeg(p), lon: wrapLon(toDeg(l)) });
    }
    return pts;
  }

  // Chamberlain-Duquette spherical polygon area (km²) for [lon, lat] ring
  function sphericalPolygonAreaKm2(ring, radius = EARTH_RADIUS_KM) {
    if (!ring || ring.length < 3) return 0;
    const pts = ring.slice();
    const first = pts[0], last = pts[pts.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) pts.push(first);
    const n = pts.length;
    if (n < 4) return 0;
    let total = 0;
    for (let i = 0; i < n - 1; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % (n - 1)];
      const lon1 = toRad(p1[0]), lat1 = toRad(p1[1]);
      const lon2 = toRad(p2[0]), lat2 = toRad(p2[1]);
      let dLon = lon2 - lon1;
      if (dLon > Math.PI) dLon -= 2 * Math.PI;
      if (dLon < -Math.PI) dLon += 2 * Math.PI;
      total += dLon * (2 + Math.sin(lat1) + Math.sin(lat2));
    }
    return Math.abs((total * radius * radius) / 2);
  }

  function mercatorScaleFactor(lat) {
    const c = Math.cos(toRad(clamp(lat, -85, 85)));
    const k = 1 / c;
    return { linearScale: k, areaInflation: k * k };
  }

  // ============================================================================
  // 7. HEX AXIAL GRID (H3-INSPIRED) FOR DISPATCH LAB
  // ============================================================================
  function latLonToHex(lat, lon, originLat, originLon, hexSizeKm = 0.65) {
    const dx = (lon - originLon) * 111.32 * Math.cos(toRad(originLat));
    const dy = (lat - originLat) * 110.574;
    const qf = ((Math.sqrt(3) / 3) * dx - (1 / 3) * dy) / hexSizeKm;
    const rf = ((2 / 3) * dy) / hexSizeKm;
    return axialRound(qf, rf);
  }

  function axialRound(qf, rf) {
    const sf = -qf - rf;
    let q = Math.round(qf), r = Math.round(rf), s = Math.round(sf);
    const qd = Math.abs(q - qf), rd = Math.abs(r - rf), sd = Math.abs(s - sf);
    if (qd > rd && qd > sd) q = -r - s;
    else if (rd > sd) r = -q - s;
    return { q, r };
  }

  function hexCenterKm(q, r, hexSizeKm = 0.65) {
    return {
      xKm: hexSizeKm * Math.sqrt(3) * (q + r / 2),
      yKm: hexSizeKm * (3 / 2) * r
    };
  }

  function hexRingKeys(cq, cr, k) {
    const cells = [];
    for (let dq = -k; dq <= k; dq++) {
      for (let dr = Math.max(-k, -dq - k); dr <= Math.min(k, -dq + k); dr++) {
        cells.push({ q: cq + dq, r: cr + dr, key: `${cq + dq},${cr + dr}` });
      }
    }
    return cells;
  }

  // ============================================================================
  // 8. GEOJSON <-> WKT CONVERTER, VALIDATOR, BBOX & RFC 7946 WINDING
  // ============================================================================
  function ringClosed(ring) {
    if (!ring || ring.length < 4) return false;
    const a = ring[0], b = ring[ring.length - 1];
    return a[0] === b[0] && a[1] === b[1];
  }

  function geojsonToWKT(input) {
    const obj = typeof input === 'string' ? JSON.parse(input) : input;
    if (!obj || typeof obj !== 'object') throw new Error('Expected GeoJSON object');
    let geom = obj;
    if (obj.type === 'Feature') geom = obj.geometry;
    else if (obj.type === 'FeatureCollection') {
      if (!obj.features || !obj.features.length) throw new Error('Empty FeatureCollection');
      geom = obj.features[0].geometry;
    }
    if (!geom || !geom.type || !geom.coordinates) throw new Error('Missing geometry type or coordinates');

    const fmtPt = c => `${c[0]} ${c[1]}`;
    const fmtLine = arr => arr.map(fmtPt).join(', ');
    const fmtPoly = rings => rings.map(r => `(${fmtLine(r)})`).join(', ');

    switch (geom.type) {
      case 'Point': return `POINT (${fmtPt(geom.coordinates)})`;
      case 'LineString': return `LINESTRING (${fmtLine(geom.coordinates)})`;
      case 'Polygon': return `POLYGON (${fmtPoly(geom.coordinates)})`;
      case 'MultiPoint': return `MULTIPOINT (${geom.coordinates.map(c => `(${fmtPt(c)})`).join(', ')})`;
      case 'MultiLineString': return `MULTILINESTRING (${geom.coordinates.map(l => `(${fmtLine(l)})`).join(', ')})`;
      case 'MultiPolygon': return `MULTIPOLYGON (${geom.coordinates.map(p => `(${fmtPoly(p)})`).join(', ')})`;
      default: throw new Error(`Unsupported GeoJSON type: ${geom.type}`);
    }
  }

  function _splitTopLevel(str) {
    const parts = [];
    let depth = 0, start = 0;
    for (let i = 0; i < str.length; i++) {
      if (str[i] === '(') depth++;
      else if (str[i] === ')') depth--;
      else if (str[i] === ',' && depth === 0) {
        parts.push(str.slice(start, i).trim());
        start = i + 1;
      }
    }
    parts.push(str.slice(start).trim());
    return parts.filter(Boolean);
  }

  function _parseCoordPair(s) {
    const nums = s.trim().split(/\s+/).map(Number);
    if (nums.length < 2 || nums.some(n => !Number.isFinite(n))) {
      throw new Error(`Invalid coordinate pair: "${s}"`);
    }
    return nums.slice(0, 2);
  }

  function _stripParens(s) {
    const t = s.trim();
    if (!t.startsWith('(') || !t.endsWith(')')) throw new Error(`Expected parentheses around: "${t.slice(0, 32)}"`);
    return t.slice(1, -1).trim();
  }

  function wktToGeoJSON(wkt) {
    const s = String(wkt || '').trim();
    const m = s.match(/^([A-Za-z]+)\s*\(([\s\S]*)\)$/);
    if (!m) throw new Error('Invalid WKT syntax. Example: POINT (-122.4194 37.7749)');
    const typeUpper = m[1].toUpperCase();
    const body = m[2].trim();

    if (typeUpper === 'POINT') {
      return { type: 'Point', coordinates: _parseCoordPair(body) };
    }
    if (typeUpper === 'LINESTRING') {
      return { type: 'LineString', coordinates: body.split(',').map(_parseCoordPair) };
    }
    if (typeUpper === 'POLYGON') {
      const rings = _splitTopLevel(body).map(r => _stripParens(r).split(',').map(_parseCoordPair));
      return { type: 'Polygon', coordinates: rings };
    }
    if (typeUpper === 'MULTIPOINT') {
      const pts = _splitTopLevel(body).map(p => _parseCoordPair(p.startsWith('(') ? _stripParens(p) : p));
      return { type: 'MultiPoint', coordinates: pts };
    }
    if (typeUpper === 'MULTILINESTRING') {
      const lines = _splitTopLevel(body).map(l => _stripParens(l).split(',').map(_parseCoordPair));
      return { type: 'MultiLineString', coordinates: lines };
    }
    if (typeUpper === 'MULTIPOLYGON') {
      const polys = _splitTopLevel(body).map(p =>
        _splitTopLevel(_stripParens(p)).map(r => _stripParens(r).split(',').map(_parseCoordPair))
      );
      return { type: 'MultiPolygon', coordinates: polys };
    }
    throw new Error(`Unsupported WKT type: ${typeUpper}`);
  }

  function validateGeometry(geom) {
    const issues = [];
    const warnings = [];
    const coords = [];
    let type = geom.type;
    if (type === 'Feature') { geom = geom.geometry; type = geom && geom.type; }
    if (!geom || !geom.coordinates) return { valid: false, issues: ['Missing geometry or coordinates'], warnings, bbox: null, stats: {} };

    function checkCoord(c) {
      if (!Array.isArray(c) || c.length < 2 || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) {
        issues.push(`Invalid coordinate: ${JSON.stringify(c)}`);
        return;
      }
      if (c[0] < -180 || c[0] > 180) issues.push(`Longitude ${c[0]} out of range [-180, 180]`);
      if (c[1] < -90 || c[1] > 90) issues.push(`Latitude ${c[1]} out of range [-90, 90]`);
      coords.push(c);
    }

    let planarArea = 0, sphericalKm2 = 0, perimeterKm = 0, extCCW = null;

    if (type === 'Point') checkCoord(geom.coordinates);
    else if (type === 'MultiPoint' || type === 'LineString') {
      geom.coordinates.forEach(checkCoord);
      if (type === 'LineString') {
        if (geom.coordinates.length < 2) issues.push('LineString needs at least 2 positions');
        for (let i = 1; i < geom.coordinates.length; i++) {
          const a = geom.coordinates[i - 1], b = geom.coordinates[i];
          perimeterKm += haversine(a[1], a[0], b[1], b[0]).distanceKm;
        }
      }
    } else if (type === 'MultiLineString') {
      geom.coordinates.forEach(line => {
        line.forEach(checkCoord);
        for (let i = 1; i < line.length; i++) {
          perimeterKm += haversine(line[i - 1][1], line[i - 1][0], line[i][1], line[i][0]).distanceKm;
        }
      });
    } else if (type === 'Polygon') {
      geom.coordinates.forEach((ring, ri) => {
        ring.forEach(checkCoord);
        if (ring.length < 4) issues.push(`Ring ${ri} has ${ring.length} positions (minimum 4 for closed polygon)`);
        if (!ringClosed(ring)) issues.push(`Ring ${ri} is NOT closed (first coord !== last coord)`);
        const sa = polygonSignedArea(ring);
        if (ri === 0) {
          extCCW = sa > 0;
          if (sa < 0) warnings.push('Exterior ring is Clockwise — RFC 7946 right-hand rule prefers Counter-Clockwise (CCW)');
          planarArea += Math.abs(sa);
          sphericalKm2 += sphericalPolygonAreaKm2(ring);
        } else {
          if (sa > 0) warnings.push(`Hole ring ${ri} is CCW — RFC 7946 right-hand rule prefers Clockwise (CW)`);
          planarArea = Math.max(0, planarArea - Math.abs(sa));
          sphericalKm2 = Math.max(0, sphericalKm2 - sphericalPolygonAreaKm2(ring));
        }
        for (let i = 1; i < ring.length; i++) {
          perimeterKm += haversine(ring[i - 1][1], ring[i - 1][0], ring[i][1], ring[i][0]).distanceKm;
        }
      });
    } else if (type === 'MultiPolygon') {
      geom.coordinates.forEach((poly, pi) => {
        poly.forEach((ring, ri) => {
          ring.forEach(checkCoord);
          if (!ringClosed(ring)) issues.push(`Polygon ${pi} ring ${ri} is NOT closed`);
          const sa = polygonSignedArea(ring);
          if (ri === 0) {
            planarArea += Math.abs(sa);
            sphericalKm2 += sphericalPolygonAreaKm2(ring);
          } else {
            planarArea = Math.max(0, planarArea - Math.abs(sa));
            sphericalKm2 = Math.max(0, sphericalKm2 - sphericalPolygonAreaKm2(ring));
          }
          for (let i = 1; i < ring.length; i++) {
            perimeterKm += haversine(ring[i - 1][1], ring[i - 1][0], ring[i][1], ring[i][0]).distanceKm;
          }
        });
      });
    }

    let bbox = null, centroid = null;
    if (coords.length) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, sx = 0, sy = 0;
      for (const c of coords) {
        if (c[0] < minX) minX = c[0];
        if (c[1] < minY) minY = c[1];
        if (c[0] > maxX) maxX = c[0];
        if (c[1] > maxY) maxY = c[1];
        sx += c[0]; sy += c[1];
      }
      bbox = [minX, minY, maxX, maxY];
      centroid = [sx / coords.length, sy / coords.length];
    }

    return {
      valid: issues.length === 0,
      type,
      issues,
      warnings,
      bbox,
      centroid,
      stats: { vertices: coords.length, planarAreaDeg2: planarArea, sphericalKm2, perimeterKm, exteriorCCW: extCCW }
    };
  }

  function fixRightHandRule(geom) {
    if (!geom || geom.type !== 'Polygon') return geom;
    const rings = geom.coordinates.map((r, i) => {
      const copy = r.map(c => c.slice());
      if (copy.length >= 3 && (copy[0][0] !== copy[copy.length - 1][0] || copy[0][1] !== copy[copy.length - 1][1])) {
        copy.push(copy[0].slice());
      }
      const sa = polygonSignedArea(copy);
      if (i === 0 && sa < 0) copy.reverse();
      if (i > 0 && sa > 0) copy.reverse();
      return copy;
    });
    return { type: 'Polygon', coordinates: rings };
  }

  global.GeoEngines = {
    EARTH_RADIUS_KM,
    KM_TO_MI,
    GEOHASH_BASE32,
    CITIES,
    WORLD_LAND,
    GREENLAND_POLY,
    AFRICA_POLY,
    compassDir,
    wrapLon,
    haversine,
    initialBearing,
    finalBearing,
    midpoint,
    greatCirclePath,
    rhumbInfo,
    splitAntimeridian,
    geohashEncode,
    geohashDecode,
    geohashNeighbors,
    commonPrefixLen,
    QuadTree,
    rectsOverlap,
    rectIntersectsCircle,
    RTree,
    mbrArea,
    unionMBR,
    polygonSignedArea,
    pointOnSegment,
    pointInRingDetailed,
    pointInPolygon,
    projectPoint,
    tissotCircle,
    sphericalPolygonAreaKm2,
    mercatorScaleFactor,
    latLonToHex,
    hexCenterKm,
    hexRingKeys,
    geojsonToWKT,
    wktToGeoJSON,
    validateGeometry,
    fixRightHandRule
  };
})(typeof window !== 'undefined' ? window : globalThis);
