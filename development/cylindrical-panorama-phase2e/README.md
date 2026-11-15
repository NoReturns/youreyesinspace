# Reach cylindrical panorama Phase 2E - isolated black-hole lensing

This directory is a development-only browser fixture. It does not connect to the
native host, owner journey, installed screensaver, or production camera path.
Phase 1 through Phase 2D are unchanged. `evidence/FILES.txt` is the exact
inventory of retained PNG and JSON evidence.

## Run

From `C:\Storage\Universe` with the existing dependencies installed:

```powershell
node .\node_modules\vite\bin\vite.js --config development\cylindrical-panorama-phase2e\vite.config.js --host 127.0.0.1
```

Open `http://127.0.0.1:5183/`. Choose `Original sector-local pass` or
`Panorama-aware experiment` under Lensing. The `Original invalid-sample
diagnostic` and `Show invalid background samples` options color unavailable
lookup directions; they are diagnostic variants, not final images. `100%
physical pixels` renders the 8320x2160 virtual output. The View selector
crops that output to the physical left, primary, or right display. `Single
2560x1440` is an independent single-display fixture.

Focused build command:

```powershell
node .\node_modules\vite\bin\vite.js build --config development\cylindrical-panorama-phase2e\vite.config.js
```

The build output is ignored under this directory's `build/`.

## Source contract and failure

`src/render/BlackHolePass.ts` converts black-hole position and disc pole to the
camera frame, preserves the production disc, seed, quality, region angle, and
perspective projection uniforms. The original `src/render/shaders/blackhole.frag`
reconstructs a camera ray through `uProjectionInverse`. Its `background(v)`
projects a deflected ray through that sector's `uProjection`, samples only
`tDiffuse`, and returns black behind the camera or outside the sector UV.
The shader then applies the production weak-field deflection or RK4 null
geodesic, disc emission, shadow, and escape-direction calculation. In the
production pipeline, RenderPass precedes BlackHolePass, bloom, then OutputPass.
There is no depth-texture test inside BlackHolePass; the unlensed scene color is
the background input. This prototype preserves that behavior, including its
foreground-occlusion limitation.

At an internal cylindrical sector join, the deflected source direction can
leave the selected perspective source, so the original pass samples black.
The +17 degree native crop makes the resulting dark patch visible:
`evidence/phase2e-sector-boundary17-crop-native.png` versus
`evidence/phase2e-panorama-boundary17-crop-native.png`. The latter has the
continuous background; the original disc and shadow character remain visible.
The join at +17 degrees is an internal sector boundary, not a physical monitor
join.

## Prototype implementation

- `prototype.js` keeps the Phase 2D four 70-degree perspective sectors at
  -108, -58, -8, and +42 degrees, their common camera pose, the 1216-pixel
  composition shift, and physical display rectangles. In corrected mode it
  captures linear HDR unlensed sector backgrounds, plus a full-direction
  512-pixel cube fallback from the same synthetic scene and camera position.
- `lens-projection.js` derives a development shader from the existing Reach
  fragment shader. Only `rayDir`, `background`, and the unmodified base-scene
  lookup are substituted. Cylindrical output coordinates reconstruct the
  camera-space ray; a deflected direction selects the nearest source sector
  when its horizontal and vertical UV are valid. Otherwise the ray rotates to
  world space and samples the cube. Weak-field and RK4 math, disc emission,
  shadow, and relativistic color code remain from the production shader.
- Per-display lens results pass through the Reach bloom settings and
  OutputPass, then occupy their physical rectangles in one output canvas.
  The original production BlackHolePass in each sector remains a control.
- `reach-materials.js` and `galaxy-correction.js` are local copies of the
  earlier fixture material setup and Phase 2C galaxy experiment. The scene is
  synthetic; no production asset generation or saved voyage is used.

The cube is needed for directions beyond the four sectors' horizontal or
vertical guard regions, including rearward rays. A direction lookup into the
same perspective sector is insufficient. The corrected output avoids a full
duplicate 8320x2160 panorama background, but six cube-face scene submissions
remain a sizable cost. The 512-pixel face resolution is an experiment, not a
production quality decision.

## Reproducible measurements

All numbers below are browser measurements from this isolated synthetic
fixture. `readPixels` row zero is bottom-origin, which is also how the region
sampler reports its `brightCentroidPhysical` y coordinate. A diagnostic red or
blue pixel means the corresponding source lookup would have been outside its
valid perspective UV; in corrected normal mode these directions use the cube.
The marker count is not a count of visibly missing pixels in the final image.

| Case | Resolution | Original invalid source samples | Cube fallback directions | Mean RGB difference in 7-degree ROI | Visible result |
| --- | ---: | ---: | ---: | ---: | --- |
| +17 internal join | 2080x540 | 474 | 40 | 1.47 | Original dark patch removed |
| +17 internal join | 8320x2160 | 7,714 | 636 | 0.85 | Continuous disc/background in native crop |
| -38 left monitor join | 8320x2160 | 644 | 471 | 2.53 | No observed monitor cut |
| +25 right monitor join | 8320x2160 | 572 | 429 | 1.84 | No observed monitor cut |
| +49 right-center, -12 elevation | 8320x2160 | 1,091 | 1,063 | 0.85 | Disc visible in right display |

At +17 degrees native, the original/corrected bright-disc centroids differ by
about 0.38 physical pixel. The corrected peak display luminance is 246.07
versus 245.22 in the original, on an 8-bit luminance scale. Its ROI p95 RGB
difference is 4, maximum 160; the maximum is not used as a continuity verdict.
Eleven fixed hole positions from +12 through +22 degrees show original invalid
counts rising from 128 to 474 and falling to 81. Corrected fallback counts
stay 35-41. The corrected bright-centroid residual's largest adjacent step
is 2.02 physical pixels, versus 2.91 for the original. These are fixed-pose
samples, not a continuous-time flicker metric. Three additional live slow-yaw
frames, fixed yaw -15/+15, and roll 15 images are retained; no obvious lensing
cut was seen in those visual checks. The -125-degree case confirms a visible
black hole and valid rearward output near the left extent.

The reused native geometry control reports 0-pixel physical monitor joins at
x=3840 and x=6400, with at most 0.5-pixel same-coordinate source-sector
geometry disagreement. Both 2560x1440 single-monitor control and corrected
mode rendered independently. All captured native fixture diagnostics reported
no browser errors. The 180, 240, and 400 radii views retain the expected
apparent-size change; no per-case object rescaling is applied.

Matched full-frame original/corrected/off images at +17 and -33 degrees are
under `evidence/phase2e-{off,sector,panorama}-angle{17,-33}-native.png`.
Additional monitor, yaw, roll, motion, size, and rearward frames are enumerated
in `evidence/FILES.txt`.

## Performance and allocation

`Measure lens GPU cost` used the browser's disjoint timer query. All recorded
queries were available and non-disjoint. Each mode used the same output pixel
count. CPU is JavaScript render submission time, not end-to-end frame latency.

| Output | Samples per mode | No hole GPU mean/worst ms | Original sector GPU mean/worst ms | Corrected GPU mean/worst ms | Corrected CPU submission mean/worst ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2080x540 | 10 | 0.85 / 1.27 | 0.98 / 1.57 | 0.90 / 1.11 | 0.82 / 1.40 |
| 8320x2160 run 1 | 4 | 2.66 / 2.90 | 3.30 / 3.46 | 2.43 / 2.72 | 0.72 / 0.90 |
| 8320x2160 run 2 | 4 | 2.53 / 2.67 | 3.11 / 3.11 | 2.46 / 2.76 | 0.70 / 0.90 |

Corrected mode submits four perspective scene renders plus six cube faces.
Original and no-hole modes submit four scene renders. The corrected native
GPU number being lower than the no-hole value is a measurement of this one
browser/GPU fixture, not a claim that black-hole lensing is inherently free;
the work is distributed differently between sector targets and output-sized
display passes. Query samples are small and do not predict WebView2 host cost.

At native scale, four 3244x2675 RGBA16F + depth sector targets calculate to
397.2 MiB, the 512 cube's six RGBA16F + depth faces to 18.0 MiB, the final
8320x2160 RGBA8 output to 68.6 MiB, and three display-sized RGBA16F
composer pairs to about 214.5 MiB. This is roughly 698 MiB before bloom
mips, driver overhead, and other textures. The diagnostic fixture can cache
both original and corrected composer targets; its reported cached ping-pong
estimate is 435.5 MiB. These are allocation estimates, not measured GPU
memory. The tested device reports maximum texture/renderbuffer size 16384.
Three independent WebView2 contexts could multiply parts of this cost;
sharing, active-window optimization, and native-host timing were not tested.

## Decision and remaining limits

**GO for the isolated Phase 2E lensing compatibility proof.** The native
matched crop removes the original sector-background hole while retaining the
Reach shadow, disc, glow, and color. Fixed motion, roll, monitor-join, and
rearward examples are repeatable. This does not authorize native-host or
production integration.

Remaining risks: the cube fallback renders sprite, galaxy, and transparent
materials through cube-face cameras, so individual fallback samples can
differ in size/rasterization from a perspective sector even when the final
scene looks continuous. Cube-face edge filtering and 512-pixel sampling need
more scrutiny for larger or brighter black-hole backgrounds. BlackHolePass
does not use a depth buffer, so true foreground occlusion is outside this
prototype's contract. Live camera motion was observed in three frames but
not certified over a long voyage. Per-window rendering and memory behavior
in the native multi-WebView2 host remain untested. A later host design should
first budget render targets and scene submissions, and measure quality at the
physical display distances before integrating any production code.

No production source, shader, native host, journey, profile, or earlier
prototype was changed by this phase. No commit or push was made.
