/* ============================================================================
   Spatial Databases & Geospatial Studio — Searchable Reference (window.GEO_REFERENCE)
   ============================================================================ */
(function (global) {
  'use strict';

  global.GEO_REFERENCE = [
    {
      section: 'Geodesy & Spherical Distance',
      headers: ['Formula / Concept', 'Exact Expression', 'Complexity / Error', 'Notes'],
      rows: [
        ['Mean Earth Radius', 'R = 6371.0088 km (3958.7613 mi)', 'Sphere model', 'Within ~0.5% of WGS-84 ellipsoid for most global routes.'],
        ['Haversine Term (a)', 'sin²(Δφ/2) + cos φ₁ cos φ₂ sin²(Δλ/2)', 'Numerically stable', 'Avoids catastrophic cancellation of spherical law of cosines at small distances.'],
        ['Central Angle (c)', '2 · atan2(√a, √(1−a))', 'Radians [0, π]', 'Distance = R · c. Clamp a ∈ [0, 1] to prevent NaN from floating-point drift.'],
        ['Initial Bearing (θ)', 'atan2(sin Δλ cos φ₂, cos φ₁ sin φ₂ − sin φ₁ cos φ₂ cos Δλ)', 'Normalize mod 360°', 'Heading changes continuously along a great-circle path.'],
        ['Great-Circle vs Rhumb', 'Shortest arc vs constant compass bearing', 'Up to ~20% gap', 'Rhumb lines are straight on Mercator charts but longer on a sphere.'],
        ['SLERP Interpolation', 'A·p₁ + B·p₂ on unit 3D sphere', 'O(steps)', 'Splits smoothly at the antimeridian (±180°) when plotting on 2D maps.']
      ]
    },
    {
      section: 'Geohash Base32 & Precision Table',
      headers: ['Precision', 'Total Bits (Lon / Lat)', 'Cell Width × Height (Equator)', 'Typical Use Case'],
      rows: [
        ['1', '5 bits (3 / 2)', '≤ 5,009 km × 4,992 km', 'Continental sharding'],
        ['2', '10 bits (5 / 5)', '≤ 1,252 km × 624 km', 'Large region / country'],
        ['3', '15 bits (8 / 7)', '≤ 156 km × 156 km', 'Metro region'],
        ['4', '20 bits (10 / 10)', '≤ 39.1 km × 19.5 km', 'City cluster'],
        ['5', '25 bits (13 / 12)', '≤ 4.89 km × 4.89 km', 'Neighborhood / driver bucket'],
        ['6', '30 bits (15 / 15)', '≤ 1.22 km × 0.61 km', 'District / hyperlocal cache'],
        ['7', '35 bits (18 / 17)', '≤ 153 m × 153 m', 'City block / venue'],
        ['8', '40 bits (20 / 20)', '≤ 38.2 m × 19.1 m', 'Building / pickup spot'],
        ['9', '45 bits (23 / 22)', '≤ 4.77 m × 4.77 m', 'Doorway / parking stall'],
        ['Base32 Alphabet', '0123456789bcdefghjkmnpqrstuvwxyz', 'Omits a, i, l, o', 'Avoids visually ambiguous letters; even bits = lon, odd bits = lat.']
      ]
    },
    {
      section: 'Spatial Indexing Structures',
      headers: ['Index', 'Space Partition', 'Best Workload', 'Caveat / Tradeoff'],
      rows: [
        ['QuadTree', 'Recursive 4-way axis-aligned split', 'In-memory 2D points, games, collision', 'Can become deep/skewed on dense clusters without maxDepth.'],
        ['R-Tree (Guttman)', 'Balanced overlapping MBR hierarchy', 'Polygons, lines, PostGIS/SQLite disk pages', 'Poor split choices cause MBR overlap & extra branch visits.'],
        ['Geohash / Z-Order', '1D space-filling curve (B-Tree friendly)', 'Redis GEO, DynamoDB, sharded KV stores', 'Always query center + 8 neighbors near cell boundaries.'],
        ['H3 Hex Grid', 'Icosahedral uniform hexagonal cells', 'Uber dispatch, surge pricing, heatmaps', 'All 6 neighbors share an edge at equal center-to-center distance.'],
        ['GiST (PostGIS)', 'Generalized Search Tree (R-Tree family)', 'ST_DWithin, ST_Intersects, KNN <->', 'Stores 2D/ND bounding boxes; RECHECK filters exact geometry.'],
        ['Linear Scan', 'No index, test every object', 'Tiny datasets (< 200 items)', 'O(N) per query; degrades linearly with fleet/POI growth.']
      ]
    },
    {
      section: 'Computational Geometry & Projections',
      headers: ['Algorithm / Projection', 'Property', 'Formula / Key Rule', 'Watch Out For'],
      rows: [
        ['Ray Casting (Even-Odd)', 'Horizontal ray to +∞', 'Odd hits = inside; even = outside', 'Use half-open (yᵢ > py) !== (yⱼ > py) to avoid vertex double-counting.'],
        ['Winding Number', 'Net CCW wraps around point', 'wn ≠ 0 → inside (Dan Sunday)', 'Handles self-intersecting polygons differently from even-odd.'],
        ['Shoelace Area', 'Signed planar area', '½ Σ (xᵢyᵢ₊₁ − xᵢ₊₁yᵢ)', 'Sign gives orientation: + = CCW, − = CW.'],
        ['Spherical Excess Area', 'True surface area on sphere', '(R²/2) Σ Δλ (2 + sin φ₁ + sin φ₂)', 'Fixes huge degree² distortion at high latitudes.'],
        ['Web Mercator (3857)', 'Conformal (preserves local angles)', 'Scale k = sec φ; Area k² = sec² φ', 'Greenland looks ~Africa-sized even though Africa is 14× larger!'],
        ['Mollweide / Sinusoidal', 'Equal-Area (pseudocylindrical)', 'Preserves area ratios globally', 'Shapes shear near high latitudes and ±180° edges.'],
        ['Orthographic Globe', 'Planar view from infinity', 'cos c = sin φ₀ sin φ + cos φ₀ cos φ cos Δλ', 'Shows true perspective horizon; only one hemisphere visible.']
      ]
    },
    {
      section: 'PostGIS Spatial SQL & Standards',
      headers: ['Function / Format', 'Purpose', 'Example', 'Index Friendly?'],
      rows: [
        ['ST_DWithin(a, b, dist)', 'Exact radius search (meters for geography)', 'ST_DWithin(loc, ST_MakePoint(lon,lat)::geography, 2000)', 'YES (GiST)'],
        ['ST_Contains(a, b)', 'True if b lies completely inside a', 'ST_Contains(zone.geom, driver.geom)', 'YES (GiST)'],
        ['ST_Intersects(a, b)', 'True if geometries share any space', 'ST_Intersects(parcel.geom, flood.geom)', 'YES (GiST)'],
        ['<-> KNN Operator', 'Fastest N-nearest using R-Tree priority queue', 'ORDER BY loc <-> ST_MakePoint(-122.4,37.8) LIMIT 5', 'YES (GiST)'],
        ['ST_SetSRID / ST_Transform', 'Assign vs reproject coordinate system', 'ST_Transform(geom, 3857)', 'Use functional index'],
        ['RFC 7946 GeoJSON', 'JSON geometry standard (WGS-84 lon, lat)', 'Exterior ring CCW, hole rings CW', 'Axis order: [lon, lat]!'],
        ['WKT (OGC Simple Features)', 'Compact human-readable text geometry', 'POLYGON ((0 0, 1 0, 1 1, 0 1, 0 0))', 'First vertex == last vertex']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
