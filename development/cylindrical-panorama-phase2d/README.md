# Reach cylindrical panorama Phase 2D

Isolated development investigation of the bright line observed in Phase 2C. The
Phase 1 to 2C directories and production Reach source are read-only inputs.
The native Screensaver host, profiles, and journey state are not loaded.

## Run

From `C:\Storage\Universe`:

```powershell
node node_modules/vite/bin/vite.js --config development/cylindrical-panorama-phase2d/vite.config.js
```

Open `http://127.0.0.1:5182/`. Select Cylindrical sectors and Perspective
derivative experiment for the Phase 2C corrected galaxy. The diagnostic seam
bar is excluded by default. Enable its dedicated checkbox to reproduce the
Phase 2C line. The Measurement layer dropdown applies to measurement routines,
not the ordinary live frame. The Geometry seam control uses a separate scene.

Focused build:

```powershell
node node_modules/vite/bin/vite.js build --config development/cylindrical-panorama-phase2d/vite.config.js
```

## Finding

Verified source cause: Phase 2C retained a 180-unit white, un-tonemapped
diagnostic cylinder in the live material scene. The Layer dropdown filtered
measurement calls only. The raw scene already drew the line. Bloom widened it;
OutputPass alone did not originate it. Removing the diagnostic object from the
live scene while leaving its geometry-only clone intact removes the band.

The correction is `scene.remove(referenceBar)` in this copied harness, with an
explicit checkbox to reinsert it for matched comparisons. Reach bloom strength,
threshold, materials, sector projection, and the Phase 2C galaxy correction are
unchanged.

## Measurements

The display-RGB luminance entries below sample a nine-row physical band at
bottom-origin row 723 in the 8320x2160 cylindrical output. They are within-mode
bar-on versus bar-off comparisons. Bloom-only has no OutputPass and its display
values must not be compared directly with the other pipeline outputs.

| Passes | Bar in scene: mean / pixels above 220 | Bar absent: mean / pixels above 220 |
| --- | ---: | ---: |
| Raw | 35.23 / 9712 | 0.87 / 0 |
| Bloom only | 49.30 / 10019 | 0.87 / 0 |
| OutputPass only | 30.82 / 9593 | 0.29 / 0 |
| Bloom and OutputPass | 66.17 / 10309 | 0.30 / 0 |

The 811x669 RGBA16F composer source for perspective sector 1 was read before
OutputPass at 25 percent output scale. With the bar, bloom raised the count of
pixels above linear luminance 1 from 34 to 1613; without it, the count rose
from 34 to 80. Peak after bloom was 1.338 with the bar and 1.285 without.
The equal raw peak of 1.204 in both conditions does not identify the peak's
source; the increase in over-one area identifies the bar's bloom contribution.

Native monitor seam displacement remained 0 pixels at x=3840 and x=6400.
Forced source sector sphere-centre differences were 0.025, 0.056, and 0.101
physical pixel at the three internal boundaries. The corrected galaxy's
selected output was measured across nine internal-boundary and seven monitor
boundary yaw positions. Internal join positive excess was at most 0.61 RGB
level for active rows; the monitor join was at most 0.20 in that sweep.
The native selected galaxy remained visually coherent in retained screenshots.

Twelve native GPU timer queries per condition, with no disjoint results,
measured 2.82 ms average / 3.22 ms worst with the bar and 2.48 ms average /
2.74 ms worst without it. CPU draw submission averaged 0.72 and 0.53 ms.
At 25 percent output scale, GPU averages were 0.66 and 0.59 ms. The benchmark
uses `gl.finish` after each batch to collect timer results; it does not measure
the native WebView2 host or three independent windows.

## Visual evidence

`evidence/phase2d-baseline-bar-native.png` and
`evidence/phase2d-corrected-native.png` are direct 8320x2160 canvas exports
from matched camera and material states. The remaining preview PNG files show
raw, bloom-only, OutputPass-only, combined, yaw, and roll cases. Measurement
JSON files retain the exact sampled values and fixture metadata.

The corrected native frame keeps visible atmosphere and illuminated surface,
Saturn's rings, stars, and the corrected galaxy. The preview yaw frames at
-15 and +15 degrees and a 15-degree roll did not show a broad white band.
These are visual observations, not automated proof of every frame of motion.

## Limits and next step

No post-composition bloom comparison was implemented. A comparable test needs
linear HDR sector targets and a full-panorama linear HDR intermediate before
bloom and OutputPass. The present sectors are sRGB RGBA8 and would make a simple
after-warp bloom comparison color-space and dynamic-range inequivalent. This
architectural experiment is unnecessary to establish the diagnostic bar as the
bright-line source and would add substantial allocations. Native color plus
depth sector targets are estimated at 264.8 MiB, the 8320x2160 RGBA8 output
at 68.6 MiB, and one 3244x2675 pair of RGBA16F composer buffers at about
132.4 MiB before bloom mip targets. These are allocation estimates, not GPU
memory measurements. Cached diagnostic pass modes can consume more.

The isolated brightness correction is ready for a separate black-hole
compatibility prototype. That work needs panorama-ray reconstruction and
background sampling across perspective-sector edges, with depth and guard
bands defined before bloom/output. The existing BlackHolePass still assumes
one perspective camera projection and samples one sector-local background.
No black-hole implementation or production integration is in this phase.

## New file inventory

Prototype root: `.gitignore`, `galaxy-correction.js`, `index.html`,
`prototype.js`, `reach-materials.js`, `README.md`, `vite.config.js`.
The two material helper files are unchanged copies from Phase 2C.

Retained PNG evidence: `phase2d-bar-bloom-only-preview.png`,
`phase2d-bar-output-only-preview.png`, `phase2d-bar-raw-preview.png`,
`phase2d-baseline-bar-both-preview.png`, `phase2d-baseline-bar-native.png`,
`phase2d-corrected-both-preview.png`, `phase2d-corrected-native.png`,
`phase2d-corrected-preview.png`, `phase2d-corrected-roll15-preview.png`,
`phase2d-corrected-yaw-minus15-preview.png`,
`phase2d-corrected-yaw-plus15-preview.png`.

Retained JSON evidence: `phase2d-native-brightness.json`,
`phase2d-native-galaxy-sweep.json`, `phase2d-native-geometry.json`,
`phase2d-native-monitor-seams.json`, `phase2d-native-performance.json`,
`phase2d-preview-brightness.json`, `phase2d-preview-hdr.json`,
`phase2d-preview-motion.json`, `phase2d-preview-performance.json`.

`build/` is generated by the focused Vite build and ignored by this directory's
`.gitignore`.
