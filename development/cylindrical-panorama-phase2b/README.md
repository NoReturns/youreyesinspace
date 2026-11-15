# Reach cylindrical panorama, Phase 2B

This is an isolated browser prototype. It imports the existing Reach rendering materials, but it does not load the voyage, write a profile, call the native host, or alter production rendering. Phase 1 and Phase 2A are retained as separate baselines.

## Run

From `C:\Storage\Universe`:

```powershell
node node_modules/vite/bin/vite.js --config development/cylindrical-panorama-phase2b/vite.config.js
```

Open `http://127.0.0.1:5180/`. Select cylindrical sectors and Reach bloom/output to reproduce the comparisons. The raster-scale selector explicitly separates the Phase 2A 1.0x source baseline from the 1.25x reduced-preview experiment. Auto uses 1.25x only below native output resolution, and 1.0x at native resolution. The single-monitor perspective view remains available. The 4x MSAA checkbox is a diagnostic control, not a selected correction.

Focused build: `node node_modules/vite/bin/vite.js build --config development/cylindrical-panorama-phase2b/vite.config.js`. The generated `build/` directory is ignored. Geometry regression: `node development/cylindrical-panorama-phase1/test-geometry.mjs`.

Validation result: the focused Vite build passed (91 modules); the Phase 1 geometry regression passed; all 17 retained JSON measurements parsed; the Phase 2B browser opened without reported errors at preview and native physical resolution. An initial `npm run build` issued from the prototype directory resolved the parent repository script and stopped at Vite's `spawn EPERM` sandbox error after `tsc --noEmit`; it did not validate the prototype. The explicit focused build above then passed. No installed screensaver or native host was run.

## Findings and method

**Decision: REVISE before black-hole compatibility work.** Geometry is stable, and moderate source supersampling improves reduced-preview ordinary-material overlap. However, a production galaxy sprite remains materially different between sectors when centered on an internal join. Its 50% output, postprocessed 64-physical-pixel boundary band has a mean RGB disagreement of 14.34/255 at 1.0x and 14.28/255 at 1.25x; 26.9% of active pixels differ by more than 20 levels. The galaxy shader computes its projected disc axes from each perspective camera's `modelViewMatrix`, so source-view dependence is directly present in the shader. A panorama-aware analytic-sprite basis or equivalent treatment requires a separate, focused investigation. Image blending has not been used because it risks ghosting and invalid transparency.

All RGB statistics compare the *same output pixels* forced through each of two overlapping source sectors. The band spans 64 physical pixels around each internal selection boundary. A pixel is active if any compared RGB channel reaches 12. Mean, 95th, 99th, maximum, active-pixel count, and fraction above 20 are retained in `measurements/`. The bright Phase 1 seam bar is excluded from the `materials` category; the `all` category retains it only as a diagnostic control. Thus low aggregate mean RGB does not establish an invisible join. Layer-specific renders separate opaque surfaces, transparent atmospheres, transparent Saturn rings, stars, nebula, and galaxy.

The four sectors keep the Phase 1 shared pose, 50-degree spacing, overlap, and deterministic selection. Sector centers are -108, -58, -8, and 42 degrees, with selection joins at -83, -33, and 17 degrees. At a selection join each source is 25 degrees off-axis: local horizontal perspective scale is `sec(25 degrees)^2 = 1.217` and vertical scale is `sec(25 degrees) = 1.103` relative to the cylindrical coordinates. Both sources have equal first-order scale magnitude there, but their sample grids, point sprites, transparency, bloom neighborhoods, and view-dependent shaders can differ. This is a mathematical prediction, not a claim that pixels must match.

Each sector reaches 35 degrees from its center, leaving 10 degrees of angular guard after the 25-degree selection edge. At the native 2316-pixel focal scale, this is about `2316 * (tan(35 degrees) - tan(25 degrees)) = 542` source pixels to the horizontal texture edge. Thus the measured joins are not at the sector texture edge; this does not rule out bloom or transparency differences caused by the sector's wider perspective.

### Measured results

| Test | Phase 2A-style 1.0x | Phase 2B 1.25x preview | Interpretation |
| --- | ---: | ---: | --- |
| 50% output, post on, all Reach materials, -83-degree mean / p99 / max RGB | 0.88 / 8.33 / 77 | 0.55 / 6.33 / 25.67 | Reduced-preview improvement |
| Same, -33 degrees | 3.07 / 19.67 / 67 | 2.52 / 17 / 43.67 | Reduced-preview improvement; residual ring/star differences |
| Same, -33 degrees, active pixels above 20 | 0.92% | 0.61% | Improvement, not a visual pass by itself |
| 100% physical output, post on, -83-degree mean / p99 / max | 0.40 / 4.33 / 37.33 | 0.62 / 6.33 / 52 | Native supersampling regressed |
| Same, -33 degrees | 1.88 / 12 / 40.67 | 2.02 / 13 / 68.67 | Native supersampling regressed |
| 50% galaxy at +17-degree join, mean / p99 / max | 14.34 / 84.33 / 103.67 | 14.28 / 83.67 / 102 | Unresolved sprite mismatch |

Native output uses 1.0x by default. The native 1.25x values are an explicit diagnostic experiment in `phase2b-native-material-overlap.json`, not the selected configuration. At 50%, 4x offscreen MSAA showed no improvement in the recorded overlap statistics. The unprocessed 50% controls also show differences, so bloom/output is not the sole cause. Bloom and transparent compositing can enlarge or change them; no claim of exact attribution is made from a source-pair delta alone.

Layer isolation at 50% and -33 degrees, with post on, gave means: opaque surface 3.01 to 2.70; atmosphere 1.74 to 0.68; rings 7.40 to 6.86; star points 19.16 to 13.92. At -83 degrees, star points fell from 26.93 to 11.46. The ring and star residuals are still visible-risk areas. The nebula-only band at yaw +7 degrees had no pixels above the active threshold and cannot establish a nebula join pass. A sparse +17-degree result at the default yaw also cannot represent the entire right join.

The wider 90-degree single-perspective reference has sufficient angular reach to cover each join, but is used only where its perspective supports the compared rays. At -83 degrees, source-pair mean was 0.88 before and 0.55 after; the two sectors versus reference were 0.65/0.69 before and 0.57/0.51 after. At -33 degrees, source-pair mean was 3.07 before and 2.53 after; sector-reference means were 3.51/3.46 before and 3.15/3.11 after. This supports a raster/source-view explanation over a large geometric offset; it does not prove all differences are unavoidable. For the galaxy at +17 degrees, the two sectors differ from the reference by 9.82 and 20.48 mean RGB respectively, consistent with the shader's view-dependent projected axes.

Native synthetic white-sphere centroid disagreement at the three internal joins was 0.025, 0.056, and 0.101 physical pixel, respectively. Both actual monitor seam edge tests were 0 physical pixels; forced sector comparisons at those monitor seam pixels were 0.5 and 0 pixel. These tests are separate from the material RGB tests. No projection geometry correction was made.

The deterministic 21-pose yaw sweep from -5 to +5 degrees is in `phase2b-yaw-*.json`. At the -33-degree join, the mean positive join-edge excess averaged 5.02 levels at 1.0x and 3.38 at 1.25x, with peaks of 13.94 and 12.33. At -83 degrees, active-frame means were 7.58 and 4.58, with peaks 78.11 and 55.71. These are edge-change proxies, not human flicker ratings. Two retained browser frames show the live yaw and moving sphere at different positions. No obvious duplicated sphere or geometry break appeared in those frames, but a continuous video review and native-resolution temporal visual acceptance remain open.

### Performance and memory

At equal 4160x1080 output and Reach postprocessing enabled, alternating 120-sample runs in the same Phase 2B page measured GPU elapsed averages 1.14, 1.14 ms at 1.0x versus 1.48, 1.45 ms at 1.25x. Corresponding targets were 1622x1338 versus 2028x1672, four scene submissions in both cases. CPU draw-submission averages were 0.61-0.64 ms; frame interval stayed near the browser's 5.56 ms cadence. Worst samples and historical Phase 2A comparisons are retained in `phase2b-performance*.json`; browser scheduling and warm GPU state limit causal interpretation of those broader comparisons.

Four RGBA8 plus depth sector targets are **estimated** at 66.2 MiB for the 50% 1.0x control, 103.5 MiB for the 50% 1.25x experiment, and 264.8 MiB at native 8320x2160 output. The native output RGBA8 buffer alone is estimated at 68.6 MiB. Bloom composers, intermediate targets, driver overhead, and retained diagnostic pipelines add memory. These are allocation estimates, not measured GPU memory. One browser context was measured. Three independent WebView2 contexts could multiply per-context sector resources; no native-host performance conclusion is supported here.

### Matched frames and limitations

`screenshots/` contains matched Phase 2A and 2B combined-view captures for yaw 0, Earth at a sector join (yaw -5), 15-degree roll, and a galaxy at the +17-degree join (yaw -23). These are browser viewport captures at 25% output, not pixel-aligned native buffer exports. They show the same static fixture and pose but the Phase 2B controls change the page layout. `phase2b-motion-a/b.png` shows slow yaw plus the animated synthetic white sphere. Earth, Saturn/rings, Venus atmosphere, distant star points, and the galaxy were examined; the nebula-only active-pixel test is inconclusive. Production textures and actual voyage content are not loaded. Full native-resolution material metrics were recorded, but native-resolution moving-camera visual acceptance was not completed.

The reference fixture keeps the 1216-pixel composition shift, one shared pose, and all original objects at fixed world scale. Moving from rectilinear to cylindrical still changes off-axis object positions and apparent sizes as established in Phase 1; source supersampling does not conceal this with object scaling. The same Phase 1 single-monitor perspective control remains functional. No saved journey or profile was used.

The single-monitor 2560x1440 rectilinear control was also opened in the Phase 2B browser at 50% output: it rendered with one scene submission, a 1280x720 output buffer, and no browser errors. Production single-monitor code was not changed.

BlackHolePass is deliberately excluded. A future panorama-aware lensing pass needs cylindrical output rays, lens mapping in a shared angular domain, background and depth sampling across source-sector boundaries, guard coverage for deflected rays, and continuous bloom/output treatment. The existing sector-local BlackHolePass cannot establish this. No black-hole compatibility is claimed.

## Scope and evidence inventory

All files below are new and contained in this directory:

```text
.gitignore
README.md
index.html
prototype.js
reach-materials.js
vite.config.js
measurements/phase2b-baseline-layers-50.json
measurements/phase2b-baseline-raw-50.json
measurements/phase2b-galaxy-boundary-50.json
measurements/phase2b-galaxy-reference-50.json
measurements/phase2b-internal-geometry-native.json
measurements/phase2b-monitor-seams-native.json
measurements/phase2b-msaa-layers-50.json
measurements/phase2b-native-material-overlap.json
measurements/phase2b-nebula-boundary-50.json
measurements/phase2b-performance-repeat.json
measurements/phase2b-performance.json
measurements/phase2b-raster125-layers-50.json
measurements/phase2b-raster125-raw-50.json
measurements/phase2b-reference-baseline-50.json
measurements/phase2b-reference-raster125-50.json
measurements/phase2b-yaw-baseline-25.json
measurements/phase2b-yaw-raster125-25.json
screenshots/phase2b-matched-2a-earth-boundary.png
screenshots/phase2b-matched-2a-galaxy-at-boundary.png
screenshots/phase2b-matched-2a-roll15.png
screenshots/phase2b-matched-2a-yaw0.png
screenshots/phase2b-matched-2b-earth-boundary.png
screenshots/phase2b-matched-2b-galaxy-at-boundary.png
screenshots/phase2b-matched-2b-roll15.png
screenshots/phase2b-matched-2b-yaw0.png
screenshots/phase2b-motion-a.png
screenshots/phase2b-motion-b.png
```

`build/` is ignored generated output. Phase 1, Phase 2A, production sources, the sibling native repository, owner data, `Preview/`, and the pre-existing deleted image state were left untouched. No commit or push was performed.
