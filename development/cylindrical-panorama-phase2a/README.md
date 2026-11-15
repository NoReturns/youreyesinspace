# Cylindrical panorama Phase 2A - isolated Reach material compatibility

## Decision

**REVISE before native-host integration.** The production planet, atmosphere,
ring, star-point, analytic galaxy, nebula-cloud shader, and Reach bloom/output
passes render in the sector compositor. Native-resolution geometry seams meet
the 2-pixel target. However, perspective-sector source images disagree at some
internal boundaries, especially point/ring samples and black-hole lensing.
This prototype does not establish a seamless production panorama or a safe
native-host memory budget.

## Run

From `C:\Storage\Universe`:

```powershell
npx vite --config development/cylindrical-panorama-phase2a/vite.config.js
```

Open `http://127.0.0.1:5179/` in a WebGL2 browser. For a focused bundle check:

```powershell
npx vite build --config development/cylindrical-panorama-phase2a/vite.config.js
node development/cylindrical-panorama-phase1/test-geometry.mjs
```

The phase-2A build is ignored by Git and remains inside this directory. The
browser page is independent of Reach's main app and never opens journey state.
`geometry.js` is imported read-only from Phase 1. The controls select projection,
monitor slice, output scale, yaw, roll, Reach bloom/output passes, and a
25%-only BlackHolePass boundary probe. `Measure body framing` renders isolated
body masks at the same pose. `Measure material overlap` forces the same output
pixels through adjacent sector textures. `Geometry seam control` reuses the
Phase 1 synthetic seam line and masks.

## Source coverage and boundaries

`reach-materials.js` instantiates `BodyView` with actual Solar System data for
Earth, Saturn, Mars, and Venus. It calls `BodyView.update` to set the real
lighting, surface, cloud, atmosphere, and ring uniforms. Procedural imagery
mode intentionally disables tile/map network loading; real image textures and
TileGlobe were excluded from Phase 2A. The harness also uses the production
star-point and nebula-cloud shader pairs on deterministic point geometry, and
constructs a production `GalaxySprites` instance with one synthetic catalogue
entry. The nebula's photo sampling and LOD handoff are not exercised.

The pass chain uses production `RenderPass`, `BlackHolePass` when selected,
`UnrealBloomPass` at the `Engine.ts` settings, and `OutputPass` inside each
source perspective. The harness copies the composer result into its sector
texture, then uses the Phase 1 cylindrical compositor. BlackHolePass source
code is unchanged. The black-hole fixture uses Sgr A* data at -83 degrees,
on an internal sector boundary, with quality 0.25 for a safe preview.

No native WebView2 contexts, voyage director, owner profile, checkpoint,
installed screensaver, deployment backup, or production renderer is opened.

## Measured observations

All coordinates below are top-left virtual-desktop physical pixels. The
composition shift is 1216 px and cylinder focal scale is 2316 px. Masks at
50% output are reported in physical-pixel equivalents. The bodies have the
same world coordinates and sizes in both modes.

| Body | Rect centre / silhouette | Cyl centre / silhouette |
| --- | --- | --- |
| Earth (-38 deg) | (3547,1289), 588 x 464 | (3840,1245), 362 x 364 |
| Saturn (-33 deg) | (3865,1226), 340 x 286 | (4042,1203), 238 x 240 |
| Mars (+31 deg) | (6770,1414), 242 x 210 | (6627,1366), 176 x 178 |
| Venus (-83 deg) | outside rect view | (2020,878), 182 x 186 |

These are sphere-only silhouette masks. Saturn's ring and the transparent
atmospheres are inspected in screenshots and in the source-overlap comparison;
they are not included in the sphere-mask dimensions.

At native 8320 x 2160 output, the geometry-only white line has 0 px vertical
monitor-edge delta at x=3840 and x=6400. Forcing the same seam pixel through
two overlapping sector sources gives 0.5 px and 0 px respectively. This is
a geometry result, not a claim of zero brightness mismatch for Reach materials.

At 50% output with Reach bloom/output processing, the mean RGB difference
between forced adjacent sector sources is 0.89, 1.40, and 0.61 8-bit levels
at internal boundaries -83, -33, and +17 degrees, over active pixels in a
64-physical-pixel-wide band. Maximum differences are 77, 65.67, and 46.33.
The fraction of active pixels with mean RGB difference above 20 is 0.31%,
0.35%, and 0.15%. Point sprites and ring edges can disagree strongly in
individual pixels. The compositor's deterministic source selection avoids
double rendering, but a brightness jump can remain at a sector switch.

The BlackHolePass boundary probe raises mean RGB disagreement at -83 degrees
to 8.12, with 11.92% of active pixels above 20, at 25% output. It visibly
renders a lensed disk, but the sector-border result is **CONDITIONAL**. Its
shader reconstructs rays with each perspective projection matrix and samples
`tDiffuse` only inside that sector. A deflected ray beyond the source sector
returns black, so overlap alone cannot guarantee continuous lensing. A later
architecture needs cross-sector background sampling or a panorama-aware
lensing stage; this phase does not change the production shader.

The screenshots are browser viewport captures of the reduced-resolution
preview, not native-size canvas exports. Native output was used for geometry
and performance measurements. Neither these screenshots nor automated masks
constitute owner visual acceptance.

## Performance and memory

The retained `phase2a-performance.json` contains 120 recent samples per mode
at native 8320 x 2160 virtual output and at single-monitor 2560 x 1440 output.
`phase2a-performance-repeat.json` contains an independent 120-frame native
panorama repeat after reopening the preview. Its GPU means were 2.60/3.52 ms
for raw rectilinear/cylindrical and 3.42/4.70 ms with Reach passes, so the
ordering remained the same while absolute GPU timing varied.
On this browser/GPU, without postprocessing, panorama GPU elapsed averages
were 2.11 ms rectilinear and 3.17 ms cylindrical. With Reach bloom/output
passes they were 3.44 and 4.94 ms. Worst recorded GPU samples were 4.30,
5.20, 5.05, and 6.64 ms respectively. CPU draw-submission averages were
0.25, 0.31, 0.44, and 0.44 ms. These are synthetic-fixture results; the
per-frame interval near 5.56 ms reflects browser scheduling and is not the
sum of GPU and CPU work. The single-monitor perspective control rendered;
its raw GPU average was 0.24 ms. The optional cylindrical single-monitor
mode rendered with two sectors. Production single-monitor code is unchanged.

At native panorama output the rectilinear control submits 3 scene renders
and the cylinder submits 4. The four 3244 x 2675 RGBA8+depth sector targets
have a **264.8 MiB estimate**, and the virtual output RGBA8 buffer a
**68.6 MiB estimate**. One sector-size composer's two RGBA8 ping-pong targets
alone add a **66.2 MiB lower-bound estimate**, before bloom mips, other depth
buffers, driver overhead, or the browser compositor. The reported composer
allocation value in `phase2a-performance.json` reflects *all pipeline sizes
retained during that browser session*, including earlier preview and rect
cases; it is not an isolated per-mode memory measurement. WebGL reported
`MAX_TEXTURE_SIZE=16384` and `MAX_RENDERBUFFER_SIZE=16384`; sector targets
fit those limits on this machine. GPU allocation itself was not measured.

In a native three-WebView2 design, rendering all four sectors independently
per context could allocate twelve sector targets (about 794.4 MiB for only
their RGBA8+depth storage). Angular clipping suggests left, primary, right
could select roughly 2, 3, and 1 sectors respectively (six targets, about
397.2 MiB), before overlap guards and per-window composer storage. This is
a projection-coordinate estimate, not a host implementation or measured
allocation. The actual native process/driver sharing and GPU frame time are
unknown. The right window may need additional off-screen angular guard for
bloom or lensing.

## Compatibility classification

| Area | Phase 2A finding |
| --- | --- |
| Planet surfaces | Renders using actual terrestrial and gas shader materials; procedural texture mode only. |
| Clouds / atmospheres | Render and blend; 50% source-overlap differences remain measurable. Inside-atmosphere case untested. |
| Rings | Actual Saturn ring geometry and shader render; edge pixels disagree between sector sources. |
| Stars | Production point-sprite shader renders; point-size and subpixel raster differences remain. |
| Nebula | Production cloud shader pair renders with synthetic cloud geometry; photo-based sampling/LOD untested. |
| Galaxy | Actual `GalaxySprites` material and class render with synthetic catalogue entry; galaxy cloud/LOD untested. |
| Bloom / tone / output | Production pass types/settings render per source view; final seam photometry is not zero. |
| Black hole | **CONDITIONAL**: renders in a sector; source-boundary background sampling is not panorama-safe. |

## Remaining gates

- Resolve source-view brightness/point-sprite differences at internal boundaries
  and prove no visible discontinuity with production-scale scenes.
- Give BlackHolePass access to deflected background rays across sectors, then
  validate lensing, depth, and bloom across boundaries without changing its
  production implementation in this phase.
- Validate real imagery, TileGlobe, nebula photo/LOD, galaxy cloud/LOD, inside
  atmospheres, and fully populated Reach scenes in a later isolated phase.
- Measure three independent WebView2 contexts, monitor-specific sector culling,
  resize/DPI events, and GPU memory before native-host integration.

The eight matched `phase2a-{rect,cyl}-{all,left,primary,right}.png` captures,
roll capture, single-monitor capture, and two black-hole captures are retained
beside the JSON. The screenshots show the local dev UI as well as the scene.
They are visual evidence at preview scale, with exact numeric evidence in the
JSON files.
