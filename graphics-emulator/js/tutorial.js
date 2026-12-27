/* ============================================================================
   Computer Graphics & Shaders Studio — 18 Structured Lessons (Beginner → Expert)
   NOTE: Titles intentionally have NO leading "1. " prefix to avoid double numbering.
   Exports: window.GFX_TUTORIAL
   ============================================================================ */
(function (global) {
  'use strict';

  global.GFX_TUTORIAL = [
    {
      id: 'how-gpus-draw-pixels', level: 'Beginner', lab: 'mvp',
      title: 'How GPUs Draw Pixels',
      html: `
        <p>Every frame in a 3D game or CAD app is produced by converting <strong>triangles in 3D space</strong> into a 2D grid of colored pixels called the <strong>framebuffer</strong>. Modern GPUs run this transformation at billions of triangles and trillions of pixels per second by organizing work into a massively parallel <em>rendering pipeline</em>.</p>
        <h4>The Five Core Stages</h4>
        <ul>
          <li><strong>Vertex Shader:</strong> Moves each triangle corner (vertex) from 3D world coordinates into 2D screen-aligned clip coordinates.</li>
          <li><strong>Clipping &amp; Perspective Divide:</strong> Discards parts outside the camera frustum and divides by depth <code>w</code> so distant objects look smaller.</li>
          <li><strong>Rasterization:</strong> Determines which discrete pixels lie inside each projected triangle.</li>
          <li><strong>Fragment (Pixel) Shader:</strong> Computes the final RGBA color of each pixel using textures, normals, and lights.</li>
          <li><strong>Output Merger (ROP):</strong> Performs depth (Z-buffer) tests and alpha blending into the framebuffer.</li>
        </ul>
        <div class="callout ok"><strong>Key mental model:</strong> CPUs excel at sequential branching logic; GPUs excel at executing the <em>same</em> shader program simultaneously across thousands of vertices or pixels.</div>
      `
    },
    {
      id: 'coordinate-spaces-homogeneous', level: 'Beginner', lab: 'mvp',
      title: 'Coordinate Spaces & Homogeneous Coords',
      html: `
        <p>A 3D point travels through a chain of coordinate systems before landing on your monitor: <code>Local → World → View (Camera) → Clip → NDC → Screen</code>.</p>
        <h4>Why 4D Vectors <code>(x, y, z, w)</code>?</h4>
        <p>In 3D, rotation and scaling are linear 3×3 matrix multiplications, but <strong>translation</strong> (moving a point) is addition. By adding a fourth coordinate <code>w</code> (homogeneous coordinates), translation becomes a 4×4 matrix multiply too — allowing us to combine every transform into a single <code>MVP</code> matrix!</p>
        <ul>
          <li><strong>Points use <code>w = 1</code>:</strong> Affected by translation, rotation, and scale.</li>
          <li><strong>Direction vectors (normals, light rays) use <code>w = 0</code>:</strong> Unaffected by translation.</li>
          <li><strong>Perspective Divide:</strong> After multiplying by Projection <code>P</code>, dividing <code>(x/w, y/w, z/w)</code> produces Normalized Device Coordinates (NDC) inside <code>[-1, 1]</code>.</li>
        </ul>
      `
    },
    {
      id: 'transformation-matrices', level: 'Beginner', lab: 'mvp',
      title: '2D & 3D Transformation Matrices',
      html: `
        <p>A 4×4 transformation matrix encodes where an object is (<strong>Translation</strong>), how it is oriented (<strong>Rotation</strong>), and how big it is (<strong>Scale</strong>). In column-vector notation (OpenGL/GLSL/WGSL), matrices apply <strong>right-to-left</strong>:</p>
        <pre>M = T * R_y * R_x * R_z * S
v_world = M * v_local</pre>
        <h4>Order Matters!</h4>
        <p>Matrix multiplication is <strong>not commutative</strong>: rotating an object at the origin and then translating it away orbits around nothing, whereas translating first and then rotating orbits around the world origin like a planet around the sun.</p>
        <div class="callout warn"><strong>Normal matrix gotcha:</strong> If you apply non-uniform scale (e.g. stretching only along X), surface normals transformed by <code>M</code> stop being perpendicular to the surface! Always transform normals using <code>transpose(inverse(mat3(M)))</code>.</div>
      `
    },
    {
      id: 'camera-view-projection', level: 'Beginner', lab: 'mvp',
      title: 'Camera, View & Projection (Perspective vs Ortho)',
      html: `
        <p>In 3D graphics, there is no physical camera flying around — instead, the <strong>View matrix</strong> (<code>lookAt</code>) transforms the entire world in the opposite direction so the camera sits at the origin looking down <code>-Z</code>.</p>
        <h4>Perspective vs Orthographic</h4>
        <ul>
          <li><strong>Perspective Projection:</strong> Defines a pyramid-like <em>frustum</em> with vertical FOV, aspect ratio, <code>near</code>, and <code>far</code> planes. Parallel lines converge toward vanishing points, and clip coordinate <code>w = -z_view</code> drives foreshortening.</li>
          <li><strong>Orthographic Projection:</strong> Maps a rectangular box linearly into NDC. Objects stay the exact same size regardless of distance — ideal for CAD, isometric games, UI overlays, and directional shadow maps.</li>
        </ul>
        <p>Open the <strong>3D MVP Pipeline Lab</strong> and switch between <code>Perspective</code> and <code>Orthographic</code> while orbiting the cube to see the clip-space <code>w</code> coordinate change live.</p>
      `
    },
    {
      id: 'rasterization-bresenham', level: 'Beginner', lab: 'raster',
      title: "Rasterization & Bresenham's Algorithm",
      html: `
        <p>Monitors display discrete squares (pixels), so continuous lines and circles must be approximated onto an integer grid. Naive floating-point rounding per step is slow and introduces drift.</p>
        <h4>Bresenham's Integer Line Algorithm</h4>
        <p>Bresenham tracks an integer <strong>error term</strong> <code>err</code> measuring how far the ideal mathematical line deviates from the current pixel center. At each step it chooses the closest neighbor using <em>only integer addition and comparison</em> — zero division, zero floats!</p>
        <pre>dx = |x1 - x0|;  dy = -|y1 - y0|;  err = dx + dy;
while (true) {
  plot(x0, y0);
  if (x0 == x1 && y0 == y1) break;
  e2 = 2 * err;
  if (e2 >= dy) { err += dy; x0 += sx; }
  if (e2 <= dx) { err += dx; y0 += sy; }
}</pre>
        <p>The <strong>Midpoint Circle Algorithm</strong> uses the exact same integer decision idea plus <strong>8-way octant symmetry</strong> so you only compute 1/8th of the circle.</p>
      `
    },
    {
      id: 'barycentric-interpolation', level: 'Intermediate', lab: 'raster',
      title: 'Barycentric Coordinates & Interpolation',
      html: `
        <p>When a GPU rasterizes a triangle <code>(A, B, C)</code>, it evaluates three <strong>signed edge functions</strong> at every pixel center inside the triangle's bounding box:</p>
        <pre>E(A, B, P) = (P.x - A.x)(B.y - A.y) - (P.y - A.y)(B.x - A.x)</pre>
        <p>Dividing each sub-triangle's signed area by the total area gives the <strong>barycentric weights</strong> <code>(w₀, w₁, w₂)</code> where <code>w₀ + w₁ + w₂ = 1</code>:</p>
        <ul>
          <li>A pixel is <strong>inside</strong> the triangle if and only if all three weights are <code>≥ 0</code>.</li>
          <li>Every vertex attribute — color, normal, UV texture coordinate, depth — is interpolated smoothly via <code>attr(P) = w₀·a₀ + w₁·a₁ + w₂·a₂</code>.</li>
        </ul>
        <div class="callout"><strong>Perspective-Correct Interpolation:</strong> On real 3D triangles, interpolating UVs linearly in screen space causes texture warping. GPUs interpolate <code>attr / w</code> and <code>1 / w</code>, then divide at each pixel!</div>
      `
    },
    {
      id: 'depth-buffer-blending', level: 'Intermediate', lab: 'depth',
      title: 'Depth Buffer, Stencil & Transparency/Blending',
      html: `
        <p>Drawing triangles back-to-front (<strong>Painter's Algorithm</strong>) fails whenever triangles intersect or form cyclic overlaps where A overlaps B, B overlaps C, and C overlaps A.</p>
        <h4>The Z-Buffer (Depth Buffer)</h4>
        <p>A secondary per-pixel buffer stores the nearest depth <code>z</code> seen so far. Before overwriting a pixel, the GPU tests <code>z_new &lt; z_buf[x,y]</code>. If it fails, the fragment is discarded — solving arbitrary overlaps per pixel in O(1) extra memory per pixel.</p>
        <h4>Reverse-Z Precision Trick</h4>
        <p>Standard depth puts most precision right next to the camera, causing distant <em>Z-fighting</em>. Mapping <code>near → 1.0</code> and <code>far → 0.0</code> with a floating-point depth buffer cancels perspective nonlinearity and boosts precision across kilometers.</p>
        <h4>Alpha Blending</h4>
        <p>Transparent objects <em>cannot</em> just write depth and stop — they must be rendered <strong>after</strong> opaque geometry, sorted back-to-front, using Porter–Duff compositing like <code>SrcOver</code>.</p>
      `
    },
    {
      id: 'backface-culling-clipping', level: 'Intermediate', lab: 'mvp',
      title: 'Back-Face Culling & Clipping',
      html: `
        <p>For any closed opaque 3D mesh (cube, character, building), roughly <strong>half of all triangles face away from the camera</strong> at any moment. Drawing them wastes vertex, raster, and fragment shader power.</p>
        <h4>Winding Order</h4>
        <p>Triangles define front vs back faces using vertex order (typically <strong>Counter-Clockwise, CCW</strong>, is front-facing). After projecting vertices to screen space, the sign of the 2D cross product tells the rasterizer instantly whether a triangle winds CCW or CW — if CW, discard it before rasterizing a single pixel!</p>
        <h4>Frustum Clipping</h4>
        <p>Triangles straddling the near plane (<code>z_clip &lt; -w_clip</code>) cannot be divided directly by <code>w ≤ 0</code> without inverting geometry behind the camera. The GPU clips those edges against the 6 homogeneous planes <code>-w ≤ x,y,z ≤ w</code> first.</p>
      `
    },
    {
      id: 'color-spaces-gamma', level: 'Intermediate', lab: 'color',
      title: 'Color Spaces, Gamma Correction & Tone Mapping',
      html: `
        <p>Human eyes are far more sensitive to tiny brightness differences in <strong>shadows</strong> than in bright highlights. To save memory in 8-bit images, <strong>sRGB</strong> compresses linear light intensities with a nonlinear curve (roughly <code>x^(1/2.2)</code>).</p>
        <h4>Why Linear Math Matters</h4>
        <p>If you blend or light colors directly in sRGB space, midpoints become dramatically <strong>too dark and muddy</strong>! In the <strong>Color Spaces &amp; Gamma Lab</strong>, compare blending red <code>#ff0000</code> and green <code>#00ff00</code> in sRGB vs Linear vs OKLCH — Linear stays luminous yellow-orange while sRGB collapses into murky brown.</p>
        <h4>Modern Perceptual Spaces</h4>
        <p><strong>OKLCH</strong> (Björn Ottosson) separates perceptual Lightness (<code>L</code>), Chroma (<code>C</code>), and Hue (<code>H</code>) so designers and shaders can interpolate hues without unexpected brightness dips.</p>
      `
    },
    {
      id: 'local-illumination-phong', level: 'Intermediate', lab: 'lighting',
      title: 'Local Illumination: Lambert, Phong & Blinn-Phong',
      html: `
        <p>Real-time lighting approximates how incoming light bounces toward the eye off a surface point with unit normal <code>N</code>, light direction <code>L</code>, and view direction <code>V</code>:</p>
        <ul>
          <li><strong>Ambient:</strong> Constant minimum term faking indirect bounce light so shadows aren't pitch black.</li>
          <li><strong>Lambertian Diffuse:</strong> <code>max(0, N·L)</code>. Light spreading over a tilted surface drops with the cosine of incidence angle.</li>
          <li><strong>Phong Specular:</strong> <code>max(0, R·V)^shininess</code>, comparing view ray <code>V</code> with reflected light ray <code>R</code>.</li>
          <li><strong>Blinn-Phong Specular:</strong> Computes the <strong>halfway vector</strong> <code>H = normalize(L + V)</code> and uses <code>max(0, N·H)^s</code>. Cheaper to compute and avoids harsh cutoff artifacts when <code>R·V &lt; 0</code>!</li>
        </ul>
      `
    },
    {
      id: 'pbr-microfacets', level: 'Advanced', lab: 'lighting',
      title: 'Physically Based Rendering (PBR) & Microfacets',
      html: `
        <p>Classic Phong highlights break down physically: grazing edges look dull, metals look like plastic, and shiny highlights can emit more energy than arrived. Modern engines (Unreal, Unity, Godot, Blender) use the <strong>Cook-Torrance Microfacet BRDF</strong>:</p>
        <pre>f_spec = (D(N,H,α) · G(N,V,L,α) · F(H,V,F₀)) / (4 · (N·L) · (N·V))</pre>
        <ul>
          <li><strong>D — GGX Distribution:</strong> Models what fraction of microscopic surface facets align with halfway vector <code>H</code>. Low roughness produces needle-sharp mirror spikes; high roughness spreads energy wide.</li>
          <li><strong>G — Smith-GGX Geometry:</strong> Accounts for microfacets shadowing and masking each other at grazing angles.</li>
          <li><strong>F — Fresnel (Schlick):</strong> Nearly 100% of light reflects at grazing angles! Non-metals (dielectrics) have <code>F₀ ≈ 0.04</code> (neutral white reflections); metals tint <code>F₀</code> by their albedo and have zero diffuse term (<code>kD = 0</code>).</li>
        </ul>
      `
    },
    {
      id: 'textures-uv-mipmaps', level: 'Intermediate', lab: 'shader',
      title: 'Textures, UV Mapping, Mipmaps & Anisotropic Filtering',
      html: `
        <p><strong>UV mapping</strong> unwraps a 3D mesh's surface onto a flat 2D square <code>[0, 1]²</code> so 2D images (albedo, normal map, roughness map, metallic map) wrap cleanly onto geometry.</p>
        <h4>Aliasing &amp; Mipmaps</h4>
        <p>When a textured wall sits far away, a single screen pixel spans dozens of texture pixels (texels). Point-sampling creates ugly sparkling noise (aliasing). <strong>Mipmaps</strong> precompute a pyramid of half-resolution textures (1024 → 512 → 256 → … → 1) and the GPU selects the level matching the pixel's UV footprint via <code>dFdx/dFdy</code>.</p>
        <ul>
          <li><strong>Trilinear Filtering:</strong> Bilinearly samples the two nearest mip levels and blends between them.</li>
          <li><strong>Anisotropic Filtering (AF):</strong> Takes multiple samples along the stretched viewing angle (up to 16×) so floors and roads stay crisp into the horizon.</li>
        </ul>
      `
    },
    {
      id: 'curves-splines', level: 'Intermediate', lab: 'bezier',
      title: 'Curves & Surfaces (Bézier, B-Splines, Catmull-Rom)',
      html: `
        <p>Smooth typography, vector icons, camera paths, and animation easing rely on parametric curves defined by a few control points.</p>
        <h4>de Casteljau &amp; Bernstein Bézier Curves</h4>
        <p>A cubic Bézier curve blends 4 control points <code>P₀, P₁, P₂, P₃</code> as parameter <code>t</code> sweeps from <code>0</code> to <code>1</code>. <strong>de Casteljau's algorithm</strong> repeatedly linearly interpolates adjacent segments until a single point remains — numerically rock-solid and visually intuitive! It produces the exact same point as the Bernstein polynomial:</p>
        <pre>B(t) = (1-t)³P₀ + 3(1-t)²t P₁ + 3(1-t)t² P₂ + t³P₃</pre>
        <h4>Catmull-Rom Splines</h4>
        <p>Unlike Bézier curves (which usually miss intermediate control points), <strong>Catmull-Rom splines</strong> pass smoothly right through <code>P₁</code> and <code>P₂</code> using <code>P₀</code> and <code>P₃</code> to shape entry/exit tangents — perfect for rail cameras and racing tracks.</p>
      `
    },
    {
      id: 'vertex-fragment-shaders', level: 'Intermediate', lab: 'shader',
      title: 'Vertex & Fragment Shaders (GLSL/WGSL)',
      html: `
        <p>A shader is a tiny C-like program compiled for the GPU that runs independently on every vertex or pixel. Because pixels execute in parallel without sharing mutable global state, shaders are naturally functional:</p>
        <pre>// GLSL fragment shader signature
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 col = 0.5 + 0.5 * cos(uTime + uv.xyx + vec3(0, 2, 4));
  fragColor = vec4(col, 1.0);
}</pre>
        <div class="callout"><strong>Key insight:</strong> Replacing <code>if</code> branches with branchless math functions like <code>step()</code>, <code>smoothstep()</code>, <code>clamp()</code>, and <code>mix()</code> keeps SIMD warps/wavefronts executing at 100% occupancy without divergence!</div>
      `
    },
    {
      id: 'sdfs-raymarching', level: 'Advanced', lab: 'shader',
      title: 'Signed Distance Fields (SDFs) & Raymarching',
      html: `
        <p>Instead of triangles, a <strong>Signed Distance Field (SDF)</strong> defines shapes as a pure mathematical function <code>d = f(p)</code> returning the shortest distance from point <code>p</code> to the surface (negative inside, zero on the boundary, positive outside).</p>
        <pre>float sdCircle(vec2 p, float r) {
  return length(p) - r;
}
float opSmoothUnion(float d1, float d2, float k) {
  float h = clamp(0.5 + 0.5 * (d2 - d1) / k, 0.0, 1.0);
  return mix(d2, d1, h) - k * h * (1.0 - h);
}</pre>
        <p>In 3D, <strong>Sphere Tracing (Raymarching)</strong> steps a ray forward by the exact safe radius <code>d</code> each iteration until <code>d &lt; ε</code>, effortlessly rendering smooth booleans, infinite repeating fractals, crisp anti-aliased fonts (MSDF), and volumetric clouds.</p>
      `
    },
    {
      id: 'raytracing-bvh', level: 'Advanced', lab: 'raytracer',
      title: 'Ray Tracing Basics & Acceleration (BVH)',
      html: `
        <p>Rasterization loops over <em>triangles</em> and finds covered pixels. <strong>Ray tracing</strong> flips the loop: for every <em>pixel</em>, shoot a ray <code>P(t) = O + tD</code> into the scene and find the closest intersection!</p>
        <h4>Why Ray Tracing Looks Natural</h4>
        <ul>
          <li><strong>Hard &amp; Soft Shadows:</strong> Shoot a shadow ray toward each light; if anything blocks it, the point is in shadow.</li>
          <li><strong>Exact Reflections &amp; Refractions:</strong> Reflect <code>R = I - 2(I·N)N</code> recursively to capture mirror halls, glossy spheres, and curved glass.</li>
        </ul>
        <h4>Bounding Volume Hierarchies (BVH)</h4>
        <p>Testing every ray against 10 million triangles is O(N) per ray. A <strong>BVH</strong> wraps geometry in nested axis-aligned bounding boxes (AABBs), reducing intersection checks from O(N) to <strong>O(log N)</strong> — the core structure accelerated by hardware RT cores on modern GPUs.</p>
      `
    },
    {
      id: 'global-illumination-shadows', level: 'Expert', lab: 'raytracer',
      title: 'Global Illumination, Shadow Maps & Ambient Occlusion',
      html: `
        <p>Direct lighting only captures light traveling straight from a bulb to a surface and then to your eye. Real rooms glow with <strong>Global Illumination (GI)</strong> — sunlight bouncing off red carpets onto white ceilings.</p>
        <ul>
          <li><strong>Shadow Maps:</strong> Render the scene depth from the light's viewpoint into a texture; during camera pass, compare each fragment's light-space depth against the map (watch out for <em>shadow acne</em> solved by depth bias!).</li>
          <li><strong>Ambient Occlusion (SSAO / GTAO):</strong> Estimates how exposed each crevice is to ambient sky light using screen-space depth sampling.</li>
          <li><strong>Real-Time GI:</strong> Modern techniques include path-tracing with spatiotemporal denoising (ReSTIR), irradiance probe grids (DDGI), and hybrid voxel/SDF cone tracing (Unreal Lumen).</li>
        </ul>
      `
    },
    {
      id: 'gpu-architecture-webgpu', level: 'Expert', lab: 'shader',
      title: 'Modern GPU Architecture, Compute Shaders & WebGPU',
      html: `
        <p>Modern GPUs group threads into lockstep SIMD bundles called <strong>warps</strong> (32 threads, NVIDIA) or <strong>wavefronts</strong> (32/64 threads, AMD). Thousands of warps stay resident in massive register files to <em>hide memory latency</em>: whenever one warp stalls waiting for VRAM, the scheduler swaps instantly to another ready warp.</p>
        <h4>Compute Shaders &amp; WebGPU</h4>
        <p>Compute shaders break free from triangles and framebuffers entirely, letting you run arbitrary parallel kernels — GPU particle physics, FFT ocean waves, Gaussian splat sorting, BVH building, and AI tensor ops — with fast <strong>workgroup shared memory</strong> and explicit synchronization barriers.</p>
        <div class="callout ok"><strong>The Future on the Web:</strong> <strong>WebGPU</strong> replaces WebGL's implicit global state machine with modern explicit pipelines, command buffers, WGSL shaders, and first-class compute shaders that map cleanly onto Vulkan, Metal, and DirectX 12.</div>
      `
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
