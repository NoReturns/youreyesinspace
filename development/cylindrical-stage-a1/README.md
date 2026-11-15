# Reach Stage A1 isolated renderer validation

This directory tests the Universe developer-only cylindrical renderer with a
synthetic camera and Phase 2G's deterministic Reach-material fixture. It does
not read a journey, profile, checkpoint, installed bundle, or native host.

From `C:\Storage\Universe`:

```powershell
node .\node_modules\typescript\bin\tsc --noEmit
node .\node_modules\vite\bin\vite.js build --config development\cylindrical-stage-a1\vite.config.js
node .\node_modules\vite\bin\vite.js --config development\cylindrical-stage-a1\vite.config.js --host 127.0.0.1
```

Open `http://127.0.0.1:5186/development/cylindrical-stage-a1/`.
`?display=left|primary|right&mode=rectilinear|cylindrical&scale=0.25|1`
selects the isolated fixture. Optional `hole=1`, `holeAngle=-6.33`, `yaw=-7`,
`roll=15`, `holeDistance=240`, and `measure=1` exercise lensing, orientation,
and CPU submission. The default 240-radii black-hole distance matches the
Phase 2G native seam fixture.
`geometry-checks.html` prints deterministic coordinate checks. The fixture
creates its explicit frozen bootstrap object only for `mode=cylindrical`;
`noBootstrap=1` verifies that a URL alone cannot activate the new renderer.
`invalid=1`, `dispose=1`, `reinit=1`, and `contextLoss=1` exercise lifecycle
paths. `edges=1`, `reference=1`, and `post=raw|bloom|output|both` support
physical edge probes. These query controls belong only to this test page,
not to Reach.

The Stage A2 disposable host injects a validated panorama contract and a
matching frozen `__reachDeveloperProjection` object before document scripts
execute, using a bundle built with `VITE_REACH_CYLINDRICAL_DEV=1`. A normal
bundle without that build flag rejects the developer object, and ordinary URLs
do not select the renderer. Stage A2 coordinates all native displays and
handles group-wide fallback or restart.

Stage A2-R1 adds named states in `native-fixtures.js`, selected only through
the developer host's `--reach-dev-fixture` flag. The page reports exact camera,
object, random seed, shader time, pass, and frame revision values for group
validation. Its `__a1RenderAgain()` diagnostic advances a frozen render
without advancing scene state. The 240 and 26 values are camera distance in
multiples of the synthetic black-hole body radius (the body radius is 1), not
physical astronomical units. The native fixture uses the actual physical
display geometry and refuses an unexpected layout.

Stage A2-R2 lets only the compiled developer host select a diagnostic
physical-pixel bloom guard for native cylindrical fixtures. It also reports
the bright-pass and five blur-mip target sizes and selected half-float
samples. The fixture's `__a1MoveToYaw` entry point advances one controlled
camera yaw in a shared native session, keeping synthetic time and scene
objects frozen. The ordinary Reach entry point cannot call these fixture
controls.

## Measurements and limits

At the 50-degree vertical baseline, focal scale is 2316.067474 physical
pixels. The 8320-pixel desktop spans 205.823401 degrees. At 1216-pixel shift,
the guard-inclusive selected sectors are left 2, primary 3, right 1. The
guarded native post sizes are 3968x2160, 2816x1568, 2048x1208. All three
native display outputs initialized and rendered at 3840x2160, 2560x1440,
1920x1080 respectively. Source targets were 3244x2675 in every display.

The analytical 0.5-degree-radius sphere silhouette check returned width to
height 0.999975 at left outer and left center, 0.979163 at an elevated left
sample, and 0.988107 at the elevated primary center. Six absolute-coordinate
samples at x=3840 and x=6400, y=1080/1500/2000, had zero computed displacement.
This validates mapping arithmetic, not rasterized pixel alignment. The
Phase 2G native raster result remains the prototype baseline; A1 has not yet
repeated a three-context native pixel comparison or a moving-camera visual
acceptance run.

The first A1 browser edge probe exposed a real 150% DPI defect: explicit
`WebGLRenderer.setViewport()` calls used physical dimensions, which Three.js
multiplied by renderer pixel ratio. Removing those calls restored the left
sector source. A white reference sphere crossing x=3840 then returned, at
preview scale, left/primary edge RGB of (245,245,245)/(245,245,245) at
absolute y=1200. Source target half-float samples at the same ray changed
from black to white on the left. This is a measured correction in A1, not
evidence of a Phase 2G defect.

At 26 radii, a deliberately larger apparent black hole, native x=3839/3840
output RGB matched at four checked yaw -7 rows within one level. At yaw 0,
that near-field configuration produced a bloom-origin difference at selected
rows: raw lens RGB at y=1200 matched
(10,10,11)/(10,10,11), OutputPass without bloom differed by at most two
levels, while bloom plus OutputPass gave (57,57,62)/(41,40,43). At y=1050
the latter was (21,22,25)/(0,0,0). This edge sample is a remaining visual
continuity risk for large nearby black holes, not a geometry displacement.
The four sampled rows do not establish how often the issue appears during
motion. Phase 2G parity at the actual 240-radii fixture is assessed separately.

At the matched 240-radii Phase 2G left-seam pose, the A1 native final RGB
samples at x=3839/3840 were, at yaw 0: y=1050
(27,28,31)/(26,27,30), y=1200 (1,1,2)/(2,2,2), y=1500
(44,30,29)/(44,30,29), y=2000 (0,0,0)/(0,0,0). At yaw -7 the same four
rows differed by 0 to 6 levels. These are neighboring physical pixels,
so a small difference can be scene gradient. The matched pose showed no
large hard edge in those four rows. A full scan and motion sequence are
still required before claiming complete raster parity.

The principal color/depth and composer-pair allocation estimates, excluding
bloom mips, GL driver overhead, and other scene resources, are 364273248,
401919376, and 162590512 bytes for left, primary, and right. Their total is
885.76 MiB. This is calculated allocation, not measured GPU residency, and
uses a narrower accounting scope than Phase 2G's approximately 939 MiB total.
The 512-face cube fallback is retained per context.
The experimental composer pair uses color-only targets because its input is
a full-screen quad and none of its passes reads scene depth. A matched native
left-seam spot check returned identical RGB before and after this depth-buffer
omission. Bloom mips and driver allocations remain outside the estimate.

Native primary, 20 post-warmup synchronous submissions: rectilinear mean
0.50 ms, p95 0.70 ms, worst 2.80 ms; cylinder without a black hole mean
0.515 ms, p95 0.70 ms, worst 0.80 ms; cylinder with a black hole mean
0.725 ms, p95 0.90 ms, worst 1.70 ms. These are JavaScript submission
durations on one browser context, not GPU elapsed time or frame intervals.
The browser timer was coarse and these small samples are not a native
performance comparison.

The material fixture visibly rendered Earth, atmosphere, Saturn/rings,
stars, galaxy sprites, and the production black-hole shader's disc/shadow
through the new pipeline at preview scale. The primary lensed frame also
initialized at native size with 15-degree roll. Surface imagery, spacecraft,
real voyage sequencing, three concurrent contexts, WebView2, device loss
recovery, and owner visual acceptance remain unverified. Perspective-only
object picking is deliberately disabled in the developer cylinder display.

Retained browser viewport captures:

- `reach-stage-a1-rectilinear-primary-preview.png`
- `reach-stage-a1-cylindrical-primary-preview.png`
- `native-primary-black-hole-roll15.png` (26-radii exploratory lens pose,
  native drawing buffer, browser viewport screenshot may scale the canvas)
- `reach-stage-a1-left-lens-preview.png` (corrected left-display preview)
- `reach-stage-a1-phase2g-primary-native.png` (matched 240-radii pose,
  native drawing buffer shown in a browser viewport)

The `build/` directory is isolated ignored output. No earlier prototype or
production asset was regenerated by this harness.
