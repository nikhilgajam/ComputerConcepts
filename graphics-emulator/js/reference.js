/* ============================================================================
   Computer Graphics & Shaders Studio — Searchable Reference Cheat Sheet
   Exports: window.GFX_REFERENCE
   ============================================================================ */
(function (global) {
  'use strict';

  global.GFX_REFERENCE = [
    {
      section: 'Graphics Pipeline Stages (Modern GPU)',
      headers: ['Stage', 'Input → Output', 'Programmable?', 'Key Responsibility'],
      rows: [
        ['Input Assembler', 'Vertex/Index Buffers → Primitives', 'Fixed', 'Reads vertices, builds points, lines, or triangles.'],
        ['Vertex Shader', 'Vertex → Clip-Space Pos + Varyings', 'Yes', 'Applies MVP matrix, skinning, normals, UV pass-through.'],
        ['Tessellation / Geometry', 'Patches / Primitives → More Primitives', 'Optional', 'Dynamic LOD subdivision (mostly replaced by Mesh Shaders).'],
        ['Clipping & Perspective Divide', 'Clip (x,y,z,w) → NDC [-1,1]³', 'Fixed', 'Clips to frustum, divides xyz by w, back-face culls.'],
        ['Rasterizer', 'Triangles → Fragments (Pixels)', 'Fixed', 'Edge-function coverage test + perspective-correct barycentric interpolation.'],
        ['Fragment (Pixel) Shader', 'Interpolated Fragment → RGBA + Depth', 'Yes', 'Samples textures, computes PBR lighting, shadows, fog.'],
        ['Output Merger / ROP', 'Fragment → Framebuffer', 'Fixed', 'Depth (Z) test, stencil test, alpha blending, sRGB encode.']
      ]
    },
    {
      section: '4×4 Homogeneous Transform Matrices',
      headers: ['Transform', 'Key Entries (Row-Major Visual)', 'Notes'],
      rows: [
        ['Translation T(tx,ty,tz)', 'diag(1,1,1,1), last col = (tx,ty,tz,1)', 'Requires w = 1 on points; ignored by direction vectors (w = 0).'],
        ['Scale S(sx,sy,sz)', 'diag(sx, sy, sz, 1)', 'Non-uniform scale requires normal matrix = transpose(inverse(M₃)).'],
        ['Rotate Y (θ)', '[[cos θ,0,sin θ,0],[0,1,0,0],[-sin θ,0,cos θ,0],[0,0,0,1]]', 'Orthogonal: R⁻¹ = Rᵀ; preserves lengths and angles.'],
        ['LookAt (View)', 'Basis (right, up, -forward) + (-dot(axis, eye))', 'Transforms world space into camera space looking down -Z.'],
        ['Perspective (OpenGL)', 'f=1/tan(fov/2), z mapped to [-1,1], w = -z', 'Non-linear depth puts most precision near the near plane!'],
        ['Orthographic', 'Linear box mapping [l,r]×[b,t]×[n,f] → [-1,1]³', 'Parallel lines remain parallel; ideal for CAD, 2D UI, shadow maps.'],
        ['MVP Order', 'v_clip = P · V · M · v_local', 'Multiply right-to-left (column-vector convention).']
      ]
    },
    {
      section: 'Vector & Matrix Identities',
      headers: ['Operation', 'Formula', 'Geometric Meaning'],
      rows: [
        ['Dot Product', 'a·b = Σ aᵢbᵢ = |a||b|cos θ', 'Alignment / projection; 0 = perpendicular, <0 = facing away.'],
        ['Cross Product (3D)', 'a×b = (a₂b₃−a₃b₂, a₃b₁−a₁b₃, a₁b₂−a₂b₁)', 'Right-hand normal vector; |a×b| = parallelogram area.'],
        ['Normalize', 'n = v / |v|', 'Unit vector (|n| = 1) required before lighting dot products.'],
        ['Reflection', 'R = I − 2(I·N)N', 'Mirror bounce of incoming ray I across unit normal N.'],
        ['Halfway Vector', 'H = normalize(L + V)', 'Bisector between light L & view V; used in Blinn-Phong & GGX.'],
        ['Signed Area (2D)', 'E(A,B,P) = (P.x−A.x)(B.y−A.y) − (P.y−A.y)(B.x−A.x)', 'Sign gives left/right side of triangle edge for rasterization.']
      ]
    },
    {
      section: 'Physically Based Rendering (Cook-Torrance BRDF)',
      headers: ['Term', 'Equation', 'Role'],
      rows: [
        ['Rendering Equation', 'L_o = L_e + ∫_Ω f_r(l,v) L_i(l) (n·l) dl', 'Energy balance of outgoing radiance over hemisphere Ω.'],
        ['Cook-Torrance Spec', 'f_spec = (D · G · F) / (4 (n·l)(n·v))', 'Microfacet specular reflectance preserving energy.'],
        ['GGX / Trowbridge-Reitz (D)', 'α² / (π ((n·h)²(α² − 1) + 1)²), α = r²', 'Long-tailed highlight distribution of microfacet normals.'],
        ['Fresnel Schlick (F)', 'F₀ + (1 − F₀)(1 − h·v)⁵', 'Grazing angles become mirror-like; F₀ ≈ 0.04 for dielectrics.'],
        ['Smith-GGX (G)', 'G₁(n·v)·G₁(n·l), k = (r+1)²/8', 'Microfacet self-shadowing and masking attenuation.'],
        ['Diffuse Term', 'kD · (albedo / π), kD = (1 − F)(1 − metallic)', 'Pure metals have zero diffuse reflection (kD = 0).']
      ]
    },
    {
      section: 'Alpha Blending (Porter–Duff Equations)',
      headers: ['Mode', 'Result Equation (Straight Alpha)', 'Use Case'],
      rows: [
        ['SrcOver (Normal)', 'C = (C_s·α_s + C_d·α_d(1−α_s)) / α_out', 'Standard translucent glass, UI overlays, smoke.'],
        ['Premultiplied Over', 'C_p = C_sp + C_dp·(1 − α_s)', 'Avoids dark fringing during mipmap/bilinear texture filtering!'],
        ['Multiply', 'C = C_s · C_d', 'Shadows, ambient occlusion decals, ink tinting.'],
        ['Screen', 'C = 1 − (1 − C_s)(1 − C_d)', 'Soft glows, lens flares, photographic brightening.'],
        ['Additive', 'C = min(1, C_d + C_s · α_s)', 'Fire, sparks, laser beams, bloom layers.']
      ]
    },
    {
      section: 'Shader Built-Ins (GLSL / WGSL / HLSL)',
      headers: ['Function', 'GLSL / WGSL', 'HLSL', 'Description'],
      rows: [
        ['Linear Interpolate', 'mix(a, b, t)', 'lerp(a, b, t)', 'a + (b − a) · t'],
        ['Smooth Threshold', 'smoothstep(e0, e1, x)', 'smoothstep(e0, e1, x)', 'Hermite S-curve clamped to [0, 1].'],
        ['Clamp', 'clamp(x, lo, hi)', 'clamp(x, lo, hi)', 'Constrains x inside [lo, hi].'],
        ['Fractional Part', 'fract(x)', 'frac(x)', 'x − floor(x); great for tiling UVs.'],
        ['Vector Length', 'length(v)', 'length(v)', 'Euclidean norm √(x² + y² + ...).'],
        ['Dot Product', 'dot(a, b)', 'dot(a, b)', 'Inner product of equal-length vectors.'],
        ['Derivative', 'dFdx(x) / dpdx(x)', 'ddx(x)', 'Screen-space finite difference across 2×2 pixel quads.']
      ]
    },
    {
      section: 'Color Spaces & Gamma Formulas',
      headers: ['Conversion / Space', 'Formula / Property', 'Why It Matters'],
      rows: [
        ['sRGB → Linear', 'c ≤ 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4', 'Lighting math MUST run in linear space before tone mapping.'],
        ['Linear → sRGB', 'c ≤ 0.0031308 ? 12.92c : 1.055·c^(1/2.4) − 0.055', 'Perceptually allocates more bits to dark tones in 8-bit buffers.'],
        ['Approx Gamma 2.2', 'linear ≈ srgb^2.2; srgb ≈ linear^(1/2.2)', 'Fast rule-of-thumb; IEC 61966-2-1 uses a linear toe near black.'],
        ['OKLCH (Perceptual)', 'L (Lightness), C (Chroma), H (Hue deg)', 'Uniform perceived brightness & clean hue gradients without gray dips.'],
        ['Reinhard / ACES', 'c / (1 + c)  (or ACES filmic curve)', 'Compresses HDR radiance [0, ∞) gracefully into displayable [0, 1].']
      ]
    },
    {
      section: 'GPU Optimization Tips',
      headers: ['Bottleneck', 'Technique', 'Impact'],
      rows: [
        ['Draw Call Overhead', 'Instancing, batching, indirect draw buffers', 'Reduces CPU→GPU driver submissions dramatically.'],
        ['Fragment Overdraw', 'Front-to-back opaque sorting + Early-Z', 'Rejects occluded pixels before running expensive PBR shaders.'],
        ['Precision Z-Fighting', 'Reverse-Z (near=1.0, far=0.0) + Float32 depth', 'Distributes float exponent precision uniformly across distance.'],
        ['Texture Bandwidth', 'Mipmaps, BC7/ASTC compression, atlas packing', 'Prevents cache thrashing & eliminates shimmering aliasing.'],
        ['Tile-Based GPUs (Mobile)', 'Avoid mid-pass render target switches', 'Keeps framebuffer inside fast on-chip tile SRAM.']
      ]
    }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
