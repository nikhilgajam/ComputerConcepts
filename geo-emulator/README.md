# Spatial Databases & Geospatial Studio

Zero-dependency, 100% offline (`file://` and GitHub Pages ready) interactive studio for learning geodesy, spatial indexing, computational geometry, map projections, and PostGIS fundamentals.

## 8 Interactive Labs

1. **Haversine Distance, Bearing & Great Circle** — World SVG map with city presets, custom `lat/lon`, curved Great-Circle SLERP arc vs straight Rhumb line, initial/final bearings, midpoint, and step-by-step math breakdown.
2. **Geohash Base32 Encoder, Decoder & Neighbor Finder** — Exact Base32 bit-interleaving encoder/decoder (precision 1–9), live nested cell SVG, all 8 adjacent neighbors with boundary-seam warnings, and exact cell width/height.
3. **QuadTree Spatial Index & Radius Search** — Interactive 2D partitioning with presets (City Clusters, Uniform, Grid, Corner Skew), adjustable bucket capacity, drag-to-query bounding box or circle, and verified speedup vs brute-force scan.
4. **R-Tree Bounding Box Hierarchy (MBR)** — Real Guttman Quadratic Split R-Tree with live insert, synchronized MBR map and balanced tree hierarchy diagram, split log, and brute-force-verified range queries.
5. **Point-in-Polygon (Ray Casting & Winding Number)** — Concave U-Shape, L-Shape, Star, Hole/Courtyard, or custom vertex drawing with live horizontal ray cast, crossing dots, winding delta table, and boundary detection.
6. **Map Projections & Mercator Distortion (Tissot Indicatrix)** — Compare Web Mercator (`EPSG:3857`), Equirectangular, Mollweide, Sinusoidal, and Orthographic Globe with Tissot indicatrix circles and true-area Greenland vs Africa comparison (`14×`).
7. **Nearby Driver Matching (Geo-Proximity / Dispatch)** — Simulated live moving metro fleet comparing **Geohash 9-Cell**, **QuadTree k-NN**, and **Hex Ring (H3-style)** candidate pruning ranked by exact Haversine distance & ETA.
8. **PostGIS / Spatial SQL, GeoJSON & WKT Inspector** — Bidirectional GeoJSON ↔ WKT converter, RFC 7946 right-hand rule validator & auto-fixer, BBOX extractor, spherical/planar Shoelace area, and copyable GiST-friendly PostGIS SQL cheatsheet.

## Built-In Learning Aids

- **18-Lesson Academy** (`Beginner` → `Intermediate` → `Expert`) with `localStorage` completion tracking and one-click *Open Live Lab*.
- **Quick Reference (`?`)** searchable formula & complexity cheatsheet.
- **Command Palette (`Ctrl+K`)** to jump straight to any lab, lesson, or reference row.
- **Keyboard Shortcuts**: `1`–`8` switch labs, `Esc` closes modals.

## Files

- `index.html` — Layout shell, 8 labs, and modals (reuses `../dbms-emulator/css/styles.css`)
- `favicon.svg` — Custom inline SVG globe & great-circle emblem
- `js/engines.js` — Pure exact math engines (`window.GeoEngines`)
- `js/reference.js` — Searchable reference tables (`window.GEO_REFERENCE`)
- `js/tutorial.js` — 18 structured lessons (`window.GEO_TUTORIAL`)
- `js/app.js` — Interactive SVG renderers, pointer handlers, modals & shortcuts
