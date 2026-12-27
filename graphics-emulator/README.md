# Computer Graphics & Shaders Studio

An interactive, zero-dependency, 100% offline (`file://`) studio for learning and verifying computer graphics math — from first-principles 2D rasterization and 4×4 matrix transforms to CPU ray tracing, Cook-Torrance PBR lighting, OKLCH color science, and live fragment shaders.

## 8 Interactive Labs

1. **3D MVP Pipeline & Software Wireframe Renderer** — Real column-major 4×4 matrix math (`M`, `V`, `P`, `MVP`), Cube/Pyramid/Octahedron/Torus/Wave Grid meshes, Perspective vs Orthographic projection, back-face culling toggle, live numeric matrix readout, and per-vertex clip → NDC → viewport trace.
2. **2D Rasterization Lab** — Interactive `32×24` pixel grid supporting **Bresenham Integer Line** (live error term `err` table), **Midpoint Circle** (8-way octant symmetry trace), and **Triangle Barycentric Rasterizer** (exact signed edge functions and interpolated RGB attributes).
3. **Live Mini Raytracer (CPU)** — Recursive ray-sphere & checkered-plane raytracer with hard shadows, reflections, Fresnel boost, FOV/recursion/resolution sliders, 3 presets (**Classic Spheres**, **Mirror Hall**, **Sunset Rim**), and ray telemetry (ms, primary/shadow/reflection rays, bounces).
4. **Phong vs Blinn-Phong & PBR Lighting Lab** — Real-time shaded sphere comparing **Lambertian**, **Phong**, **Blinn-Phong** (`H` halfway vector), and **Cook-Torrance PBR** (`D·G·F / 4(n·l)(n·v)`), with live **BRDF specular lobe SVG** and `F₀` readout.
5. **Z-Buffer & Alpha Blending Lab** — Mutually overlapping cyclic triangle triad demonstrating **Painter's Algorithm artifacts** vs **Exact Z-Buffer**, depth-map visualization, Reverse-Z precision notes, and interactive **Porter–Duff** alpha compositing (`SrcOver`, `Multiply`, `Screen`, `Additive`).
6. **Bézier Curves & Splines Editor** — Draggable 4-control-point SVG (`P0..P3`) supporting **Quadratic Bézier**, **Cubic Bézier**, and **Catmull-Rom Spline**, with animated **de Casteljau geometric construction** (`t = 0..1`) and exact Bernstein polynomial weights.
7. **Color Spaces, Gamma & sRGB Lab** — Bidirectional converter across **RGB**, **Linear RGB**, **HEX**, **HSL**, **HSV**, and **OKLCH** (exact Björn Ottosson matrices), **IEC 61966-2-1 vs `x^2.2` gamma curve SVG**, and live sRGB vs Linear vs OKLCH gradient comparison.
8. **Fragment Shader Sandbox** — Sandboxed CPU pixel shader editor with 6 presets (**UV Gradient**, **Plasma Waves**, **SDF Circle + Smoothstep**, **Interference Ripple**, **Mandelbrot Fractal**, **Anti-Aliased Checkerboard**), Play/Pause animation, FPS counter, and equivalent GLSL snippet.

## Built-In Learning Tools

- **Tutorial Academy (18 Lessons)** — Beginner-to-expert structured curriculum with `localStorage` completion tracking and "Open Live Lab" links.
- **Quick Reference (`? Ref`)** — Searchable cheat sheet covering pipeline stages, 4×4 matrices, vector identities, PBR equations, Porter–Duff blending, shader built-ins, color spaces, and GPU optimization tips.
- **Quick Jump Palette (`Ctrl+K`)** & keyboard shortcuts (`1`–`8` switch labs, `Esc` closes modals).

## Architecture

- `index.html` — Workspace shell reusing `../dbms-emulator/css/styles.css` with minimal graphics-specific CSS.
- `favicon.svg` — Custom cyan/indigo 3D wireframe cube icon.
- `js/engines.js` — Pure mathematical engines (`window.GraphicsEngines`, zero DOM dependency, Node.js testable).
- `js/reference.js` — Searchable reference data (`window.GFX_REFERENCE`).
- `js/tutorial.js` — 18 curriculum lessons (`window.GFX_TUTORIAL`).
- `js/app.js` — Interactive canvas/SVG rendering, dragging, animation loops, and modals.
