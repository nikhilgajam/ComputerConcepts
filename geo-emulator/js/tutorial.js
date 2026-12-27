/* ============================================================================
   Spatial Databases & Geospatial Studio — 18 Structured Lessons (Beginner → Expert)
   NOTE: Titles intentionally have NO leading numbers to avoid double numbering.
   ============================================================================ */
(function (global) {
  'use strict';

  global.GEO_TUTORIAL = [
    /* ======================== BEGINNER (1–6) ======================== */
    {
      id: 'coords-and-datums', level: 'Beginner', lab: 'haversine',
      title: 'Latitude, Longitude, WGS-84 & Axis Order',
      html: `
        <p>Every modern map pin starts with a pair of angles on Earth's surface: <strong>latitude</strong> (<code>φ ∈ [-90°, +90°]</code> north/south of the Equator) and <strong>longitude</strong> (<code>λ ∈ [-180°, +180°]</code> east/west of the Prime Meridian in Greenwich).</p>
        <h4>The Classic Axis-Order Bug</h4>
        <ul>
          <li><strong>Human / GPS / Haversine APIs:</strong> usually <code>(lat, lon)</code> — e.g. San Francisco <code>(37.7749, -122.4194)</code>.</li>
          <li><strong>GeoJSON (RFC 7946), WKT &amp; PostGIS:</strong> strictly <code>(lon, lat)</code> — i.e. <code>(X, Y)</code> Cartesian order!</li>
        </ul>
        <div class="callout warn"><strong>Real-world pitfall:</strong> Swapping <code>lat</code> and <code>lon</code> silently drops your driver in the middle of the ocean or throws a range error whenever longitude exceeds <code>±90°</code>.</div>
      `
    },
    {
      id: 'why-euclidean-fails', level: 'Beginner', lab: 'haversine',
      title: 'Why Flat Euclidean Distance Fails on Earth',
      html: `
        <p>Using <code>√((Δlat)² + (Δlon)²)</code> treats Earth like a flat sheet of graph paper. That breaks down immediately because <strong>lines of longitude converge at the poles</strong>:</p>
        <ul>
          <li>1° of latitude is always roughly <strong>111.1 km</strong>.</li>
          <li>1° of longitude is <strong>111.3 km</strong> at the Equator, <strong>78.7 km</strong> at 45°N, and <strong>0 km</strong> at the North Pole!</li>
        </ul>
        <div class="callout ok"><strong>Try Lab 1:</strong> Compare New York to London — the straight line on a flat map looks horizontal, yet the true shortest <strong>Great-Circle</strong> arc curves dramatically north past Newfoundland and Ireland (~5,570 km).</div>
      `
    },
    {
      id: 'haversine-formula', level: 'Beginner', lab: 'haversine',
      title: 'Haversine Great-Circle Distance & Bearings',
      html: `
        <p>The <strong>Haversine formula</strong> calculates the shortest distance between two points over a sphere of radius <code>R ≈ 6371.0088 km</code> without suffering floating-point precision loss at short street-level distances:</p>
        <pre>a = sin²(Δφ / 2) + cos(φ₁) · cos(φ₂) · sin²(Δλ / 2)
c = 2 · atan2(√a, √(1 − a))
d = R · c</pre>
        <p>Because great circles bend relative to meridians, the <strong>initial bearing</strong> leaving NYC toward London (~51° NE) differs hugely from the <strong>final bearing</strong> arriving in London (~109° ESE).</p>
      `
    },
    {
      id: 'map-projections-basics', level: 'Beginner', lab: 'projections',
      title: 'Map Projections: Why Every Flat Map Lies',
      html: `
        <p>By Gauss's <em>Theorema Egregium</em>, you cannot flatten a sphere onto a plane without tearing or stretching it. Every map projection chooses which distortion to accept:</p>
        <ul>
          <li><strong>Conformal (Web Mercator):</strong> Preserves local angles &amp; street intersections, making turn-by-turn navigation clean — at the cost of massive area inflation near the poles.</li>
          <li><strong>Equal-Area (Mollweide / Sinusoidal):</strong> Preserves true area ratios globally — ideal for choropleth maps, population density, and climate charts.</li>
          <li><strong>Orthographic:</strong> Simulates viewing Earth from deep space; realistic perspective, only one hemisphere visible at once.</li>
        </ul>
      `
    },
    {
      id: 'geohash-intuition', level: 'Beginner', lab: 'geohash',
      title: 'Geohash: Turning 2D Coordinates Into 1D Strings',
      html: `
        <p>Standard database B-Trees sort <strong>1D keys</strong> (numbers or strings) brilliantly, but struggle to range-scan two separate columns (<code>lat</code> and <code>lon</code>) simultaneously. <strong>Geohash</strong> solves this by encoding a 2D coordinate into a single Base32 string.</p>
        <ul>
          <li>Start with longitude <code>[-180, 180]</code> and latitude <code>[-90, 90]</code>.</li>
          <li>Alternately bisect each range into <code>0</code> (lower half) or <code>1</code> (upper half).</li>
          <li>Group every <strong>5 interleaved bits</strong> into a Base32 character (<code>0–9, b–z</code> skipping <code>a,i,l,o</code>).</li>
        </ul>
        <div class="callout ok"><strong>Prefix magic:</strong> San Francisco <code>(37.7749, -122.4194)</code> becomes <code>9q8yy...</code> — any point sharing the prefix <code>9q8yy</code> lives inside the exact same ~4.9 km cell!</div>
      `
    },
    {
      id: 'geojson-and-wkt', level: 'Beginner', lab: 'postgis',
      title: 'Representing Shapes with GeoJSON & WKT',
      html: `
        <p>APIs and databases exchange vector geometries using two ubiquitous text formats:</p>
        <pre>GeoJSON: { "type": "Point", "coordinates": [-122.4194, 37.7749] }
WKT:     POINT (-122.4194 37.7749)</pre>
        <ul>
          <li><strong>Point:</strong> Single coordinate pair (GPS ping, sensor).</li>
          <li><strong>LineString:</strong> Ordered polyline (road segment, flight track).</li>
          <li><strong>Polygon:</strong> Closed exterior linear ring (first == last vertex) plus zero or more interior hole rings.</li>
        </ul>
      `
    },

    /* ======================== INTERMEDIATE (7–12) ======================== */
    {
      id: 'great-circle-vs-rhumb', level: 'Intermediate', lab: 'haversine',
      title: 'Great-Circle Arcs vs Rhumb Lines & Antimeridian',
      html: `
        <p>A <strong>rhumb line (loxodrome)</strong> crosses every meridian at the same constant compass bearing — appearing as a straight line on a Mercator chart. Sailors once loved rhumb lines because you could hold a steady heading, even though they travel noticeably farther than a great circle.</p>
        <h4>Handling the ±180° Antimeridian</h4>
        <p>Flights from Tokyo (<code>139.6°E</code>) to San Francisco (<code>-122.4°W</code>) cross the International Date Line. Naive linear SVG plotting draws a giant streak across the entire Atlantic &amp; Eurasia! Always interpolate via <strong>3D spherical SLERP</strong> and split polylines whenever <code>|Δlon| &gt; 180°</code>.</p>
      `
    },
    {
      id: 'geohash-boundary-problem', level: 'Intermediate', lab: 'geohash',
      title: 'Geohash Edge Cases & The 9-Cell Neighbor Rule',
      html: `
        <p>Two coffee shops standing <strong>20 meters apart</strong> across a prime meridian or major grid seam can have completely different Geohash prefixes (e.g., <code>gcpuv</code> vs <code>u10j4</code>, sharing <em>zero</em> characters!).</p>
        <div class="callout warn"><strong>Never query only one prefix!</strong> Production geo-proximity queries compute the center Geohash cell plus all <strong>8 adjacent neighbors</strong> (N, NE, E, SE, S, SW, W, NW), run 9 fast prefix lookups, and then filter exact candidates by Haversine distance.</div>
        <p>Inspect Lab 2 near <code>(0, 0)</code> or <code>(51.5, 0)</code> to watch common prefix length collapse across adjacent boundaries.</p>
      `
    },
    {
      id: 'quadtree-spatial-index', level: 'Intermediate', lab: 'quadtree',
      title: 'QuadTree Partitioning & Pruning Speedups',
      html: `
        <p>A <strong>QuadTree</strong> recursively splits a 2D bounding box into four equal quadrants (<code>NW, NE, SW, SE</code>) whenever a leaf node exceeds its bucket capacity <code>C</code>.</p>
        <ul>
          <li>During a range or radius query, if a node's rectangle does <em>not</em> intersect the query shape, the entire subtree is <strong>pruned immediately</strong>.</li>
          <li>Average query time drops from <code>O(N)</code> linear scan to roughly <code>O(log N + K)</code>, where <code>K</code> is the number of matches.</li>
        </ul>
        <p>Switch presets in Lab 3 to see how <strong>City Clusters</strong> cause adaptive deep splits where points are dense while leaving empty ocean as giant single leaves.</p>
      `
    },
    {
      id: 'rtree-mbr-hierarchy', level: 'Intermediate', lab: 'rtree',
      title: 'R-Trees & Minimum Bounding Rectangles (MBR)',
      html: `
        <p>QuadTrees handle points effortlessly, but real maps contain <strong>buildings, roads, and parcels</strong> that span multiple rigid quadrants. An <strong>R-Tree</strong> flips the design: instead of fixed grid splits, it wraps nearby objects into tight, data-driven <strong>Minimum Bounding Rectangles (MBRs)</strong>.</p>
        <ul>
          <li>Every node stores <code>[m, M]</code> entries (typically <code>m = ⌈M/2⌉</code>), keeping the tree <strong>height-balanced</strong> just like a B-Tree.</li>
          <li>Unlike QuadTrees, sibling MBRs <em>may overlap</em> — minimizing wasted area and overlap is the key to fast search performance.</li>
        </ul>
      `
    },
    {
      id: 'point-in-polygon-ray', level: 'Intermediate', lab: 'pip',
      title: 'Point-in-Polygon: Ray Casting & Winding Number',
      html: `
        <p>How does a delivery app instantly know whether your address lies inside a geofenced service zone? Two classic exact algorithms answer this in <code>O(E)</code> time per polygon:</p>
        <ul>
          <li><strong>Ray Casting (Even-Odd):</strong> Shoot a horizontal ray to <code>+∞</code>. Count edge crossings: <strong>odd = inside</strong>, <strong>even = outside</strong>. Using the half-open rule <code>(yᵢ &gt; py) !== (yⱼ &gt; py)</code> prevents double-counting vertices!</li>
          <li><strong>Winding Number (Dan Sunday):</strong> Accumulates <code>+1</code> on upward left-side edges and <code>−1</code> on downward right-side edges. Any nonzero sum means inside.</li>
        </ul>
        <div class="callout ok"><strong>Holes &amp; Courtyards:</strong> Test the <em>Hole-Polygon</em> preset in Lab 5 — a point sitting inside the courtyard crosses both the inner hole wall and the outer wall, yielding an even crossing count (outside!).</div>
      `
    },
    {
      id: 'mercator-tissot-distortion', level: 'Intermediate', lab: 'projections',
      title: 'Mercator Scale Factor & Tissot Indicatrix',
      html: `
        <p>Web Mercator (<code>EPSG:3857</code>) stretches distances by <code>k = sec(φ) = 1 / cos(φ)</code> and inflates <strong>area by <code>sec²(φ)</code></strong>:</p>
        <pre>Equator (0°):   1.00× length,   1.00× area
London  (51°):  1.59× length,   2.52× area
Greenland (72°): 3.24× length, 10.5× area
80° North:      5.76× length,  33.2× area!</pre>
        <p>Nicolas Tissot's <strong>indicatrix</strong> plots identical small circles across the globe: on conformal maps they stay circular yet balloon in size; on equal-area maps they keep identical area yet shear into tilted ellipses.</p>
      `
    },

    /* ======================== EXPERT (13–18) ======================== */
    {
      id: 'rtree-quadratic-split', level: 'Expert', lab: 'rtree',
      title: 'Guttman Quadratic Split & Tree Balancing',
      html: `
        <p>When inserting into a full R-Tree node (<code>M + 1</code> entries), Guttman's <strong>Quadratic Split</strong> builds two sibling nodes that waste as little empty space as possible:</p>
        <ol>
          <li><strong>Pick Seeds:</strong> Find the pair <code>(A, B)</code> maximizing <em>dead space</em>: <code>area(MBR(A,B)) − area(A) − area(B)</code>.</li>
          <li><strong>Pick Next:</strong> For each remaining item, compute enlargement difference <code>|Δarea(G₁) − Δarea(G₂)|</code>; assign the item with the strongest preference first.</li>
          <li><strong>Propagate Up:</strong> Adjust parent MBRs and split recursively; splitting the root increases tree height by 1.</li>
        </ol>
        <p>Modern PostGIS uses <strong>R*-Tree / STR bulk-loading</strong> variants that also penalize MBR overlap and perimeter margin for even cleaner disk page reads.</p>
      `
    },
    {
      id: 'geojson-winding-spherical-area', level: 'Expert', lab: 'postgis',
      title: 'RFC 7946 Right-Hand Rule & Spherical Excess Area',
      html: `
        <p>The GeoJSON specification (RFC 7946) enforces a strict <strong>right-hand rule</strong> for polygon rings:</p>
        <ul>
          <li><strong>Exterior ring:</strong> Counter-Clockwise (CCW) — signed Shoelace area <code>&gt; 0</code>.</li>
          <li><strong>Interior hole rings:</strong> Clockwise (CW) — signed Shoelace area <code>&lt; 0</code>.</li>
        </ul>
        <p>Even more subtly, computing polygon area in <code>degree²</code> is meaningless across latitudes. Use the <strong>Chamberlain-Duquette spherical formula</strong> (<code>(R²/2) Σ Δλ (2 + sin φ₁ + sin φ₂)</code>) to obtain true <code>km²</code> surface area on the sphere. Use Lab 8's <em>Fix Winding Order</em> button to test it live!</p>
      `
    },
    {
      id: 'hex-grids-h3', level: 'Expert', lab: 'dispatch',
      title: 'Hexagonal Grids (H3) vs Square Grids & Geohash',
      html: `
        <p>Squares and Geohash rectangles have <strong>two different neighbor distances</strong>: edge neighbors are <code>1.0×</code> away while diagonal corner neighbors are <code>√2 ≈ 1.414×</code> away. That biases radius smoothing, heatmaps, and driver dispatch circles.</p>
        <ul>
          <li><strong>Hexagons (Uber H3):</strong> Every cell has exactly <strong>6 neighbors</strong>, all sharing an edge at the exact same center-to-center distance.</li>
          <li><strong>Axial coordinates <code>(q, r)</code>:</strong> Expanding a search ring of radius <code>k</code> cleanly inspects <code>1 + 3k(k + 1)</code> cells (1, 7, 19, 37, ...).</li>
        </ul>
      `
    },
    {
      id: 'dispatch-architecture', level: 'Expert', lab: 'dispatch',
      title: 'Building Real-Time Nearby Driver Dispatch',
      html: `
        <p>At ride-hailing scale (hundreds of thousands of moving drivers updating GPS every 3–5 seconds), writing every ping straight into a heavy disk R-Tree creates write contention. Production systems combine a <strong>two-stage pipeline</strong>:</p>
        <ol>
          <li><strong>Fast candidate index (in-memory):</strong> Partition cities into Geohash-5/6 buckets, H3 hex cells, or sharded QuadTrees inside Redis/memory.</li>
          <li><strong>Exact distance &amp; ETA rerank:</strong> Run exact Haversine distance (or OSRM/road-network routing matrix) on the tiny candidate set, not the whole city fleet!</li>
        </ol>
        <div class="callout ok"><strong>Experiment in Lab 7:</strong> Toggle <em>Geohash 9-Cell</em>, <em>QuadTree k-NN</em>, and <em>Hex Ring</em> while varying the radius to compare candidate pool efficiency directly.</div>
      `
    },
    {
      id: 'postgis-gist-knn', level: 'Expert', lab: 'postgis',
      title: 'PostGIS GiST Indexes, ST_DWithin & KNN (<->)',
      html: `
        <p>PostGIS implements spatial indexing using PostgreSQL's <strong>GiST</strong> (Generalized Search Tree), storing bounding boxes of geometries inside a balanced R-Tree-like structure.</p>
        <pre>-- Fast index-accelerated radius search (meters!)
SELECT id, name FROM places
WHERE ST_DWithin(geog, ST_MakePoint(-122.4194, 37.7749)::geography, 1500)
ORDER BY geog &lt;-&gt; ST_MakePoint(-122.4194, 37.7749)::geography
LIMIT 10;</pre>
        <ul>
          <li><strong>Never write <code>WHERE ST_Distance(a,b) &lt; 1500</code>:</strong> PostGIS cannot push that into a GiST index! Always use <code>ST_DWithin</code>.</li>
          <li><strong>Two-step Filter + Refine:</strong> GiST returns candidate MBR overlaps first, then PostgreSQL runs exact geometry intersection (<code>RECHECK</code>) only on survivors.</li>
        </ul>
      `
    },
    {
      id: 'geometry-vs-geography', level: 'Expert', lab: 'postgis',
      title: 'Geometry vs Geography & Choosing the Right SRID',
      html: `
        <p>PostGIS exposes two core spatial column types — choosing the wrong one causes silent unit bugs or 10× slower queries:</p>
        <ul>
          <li><strong><code>geometry</code> (planar Cartesian):</strong> Uses whatever units your SRID defines (degrees for <code>4326</code>, meters for UTM / <code>3857</code>). Blazing fast planar math; great for single cities or projected CAD/parcel data.</li>
          <li><strong><code>geography</code> (spheroidal WGS-84):</strong> Distances and areas are <em>always</em> exact geodesic meters/m², even across the poles and antimeridian — slightly more CPU cost per exact check.</li>
        </ul>
        <div class="callout warn"><strong>Production rule of thumb:</strong> Store global GPS coordinates in <code>EPSG:4326</code>; use <code>geography</code> for global distance checks, or project to a local UTM zone / <code>EPSG:3857</code> only for regional planar overlays and map tiles.</div>
      `
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
