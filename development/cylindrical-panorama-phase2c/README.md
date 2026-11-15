# Reach cylindrical panorama, Phase 2C: galaxy sprite consistency

**Isolated outcome: GO.** The prototype's one experimental shader correction removes the obvious shape and brightness jump seen when the synthetic spiral galaxy crosses an internal sector boundary. This decision is based on the *selected final panorama during a yaw crossing*, matched visual frames, and repeatable native-resolution measurements. It is not approval to integrate into production or begin black-hole work. Owner visual acceptance in the installed screensaver was not tested.

## Run and controls

From `C:\Storage\Universe`:

```powershell
node node_modules/vite/bin/vite.js --config development/cylindrical-panorama-phase2c/vite.config.js
```

Open `http://127.0.0.1:5181/`. Select cylindrical sectors, Reach bloom/output, yaw -23 degrees, and the primary view to compare the galaxy at the internal +17-degree boundary. The `Galaxy shader` control switches the unchanged production shader and the prototype-only correction. Yaw -25, -23, -21 shows the boundary crossing. Yaw -15 places the galaxy at the primary/right monitor boundary. The distance control selects 10, 15, or 30 galaxy radii. Roll can be set to 15 degrees. Sector raster remains 1.0x in every mode and output scale.

Focused validation command:

```powershell
node node_modules/vite/bin/vite.js build --config development/cylindrical-panorama-phase2c/vite.config.js
```

The generated `build/` is ignored. The original rectilinear and single-monitor controls remain in this copied harness; no production camera, renderer, shader, host, profile, or journey code was changed.

## Root cause and correction

The production `src/render/shaders/galaxy.vert` projects the galaxy center with `projectionMatrix * mv` but takes the disc's screen axes directly from `(modelViewMatrix * worldAxis).xy`. The latter omits the derivative of perspective divide at an off-axis center. Adjacent sector cameras view the same world-space normal and major axis from different optical-axis offsets, so their `xy`-only projected ellipses differ even though their galaxy centers coincide. The native control's forced-sector centers differed by only 0.40 physical pixel at the reference size, while moment axis ratios differed by 0.680 and axis angles by 23.31 degrees. This isolates a shape calculation error from the already-passing panorama geometry.

`galaxy-correction.js` builds one prototype-only vertex-shader variant from the production shader. It replaces only the screen-axis calculation with the local derivative of `view.xy / -view.z` for the original 3D galaxy major, normal, and cross axes. It obtains the face/edge factor from the world-space normal and galaxy ray, so inclination continues to reflect real disc orientation. It enlarges the square point footprint enough to contain the projected ellipse, while the fragment shader's radius mapping keeps galaxy scale tied to the existing `uPxPerRad`, radius, and distance. The production fragment shader, spiral arms, bulge, dust lane, colour, brightness calibration, and additive blending remain unchanged. The authoritative panorama pose, four sector cameras, selection rule, 1216-pixel shift, and cylindrical focal scale remain unchanged.

This is not a forced face-on billboard. Each sector projects the same world-space 3D disc geometry through its own perspective matrix. The correction supplies the missing local projection differential. At the sector optical axis, the horizontal derivative reduces to the original axis projection. Camera roll rotates both the galaxy position and its projected 3D axes. Object distance still determines apparent size, magnitude, and LOD through the production shader and `GalaxySprites.update()`.

The isolated production galaxy fragment shader uses procedural `gl_PointCoord` calculations and has no sampled texture. Raw rendering already shows the discrepancy, so neither texture sampling nor bloom creates the primary difference. Bloom amplifies the original mismatch; residual 1-level source differences after correction are consistent with rasterization and sampling, but that attribution is an inference. Additive transparency is exercised with one galaxy; multi-galaxy overlap and all galaxy types remain untested.

## Quantitative results

The source-pair RGB comparison uses the same final cylindrical output pixels rendered from sector 2 and sector 3. It measures the 64-physical-pixel band around the internal +17-degree boundary, only where the galaxy is active. A source-pair difference is diagnostic; visible continuity was checked separately in the selected-sector output.

| Output, Reach post | Shader | Mean / p95 / p99 / max RGB levels | Active pixels over 20 |
| --- | --- | --- | ---: |
| 50% preview, post off | Original | 11.66 / 50 / 62.33 / 71.33 | 16.31% |
| 50% preview, post off | Corrected | 1.25 / 5.67 / 8.33 / 10.67 | 0% |
| 50% preview, post on | Original | 14.34 / 50.33 / 84.33 / 103.67 | 26.90% |
| 50% preview, post on | Corrected | 1.28 / 4 / 6.33 / 9.67 | 0% |
| Native 8320x2160, post on | Original | 22.58 / 78 / 96.67 / 107 | 41.29% |
| Native 8320x2160, post on | Corrected | 1.08 / 3.33 / 4 / 5.33 | 0% |

All native tests use 1.0x sector raster targets of 3244x2675. The near (10 radii), reference (15), and distant (30) corrected cases had native mean source disagreements of 1.09, 1.08, and 0.66 levels; each had 0% active pixels above 20. With 15-degree roll at the reference distance, the mean was 1.39 versus 10.99 for the original. The corrected forced-sector silhouette axis-ratio disagreement was 0.007, 0.006, and 0.004 for near/reference/distant cases, versus 0.721, 0.680, and 0.675 originally. At the reference size, projected-axis angle disagreement fell from 23.31 to 0.36 degrees; at 15-degree roll it fell from 16.56 to 0.20 degrees. Corrected source-centroid disagreement was 0.10-1.34 physical pixels across these cases, below the 2-pixel geometry tolerance.

In the **selected final panorama**, the nine-frame native yaw sweep from -27 to -19 degrees showed the original galaxy moment axis ratio changing from 1.33 to 1.85, with sharp intermediate changes. The corrected ratio stayed between 1.514 and 1.524. Original integrated brightness dropped from 672,429 at yaw -25 to 389,816 at yaw -21; corrected brightness stayed between 725,350 and 728,631 over those same poses. These are deterministic per-frame samples, not a claim of perfect pixel equality or a perceptual flicker score. At the separate primary/right monitor seam, the corrected selected-frame join-edge excess stayed at or below 0.31 RGB level in the seven-pose sweep; the monitor seam was not the source of the original sector artifact.

Near the sector optical axis (yaw +2 degrees), the corrected galaxy retained the spiral-disc visual character but was not pixel-identical to the original: moment axis ratio was 1.498 versus 1.356, and integrated brightness was 747,280 versus 719,264. That difference is expected from correcting the elevation-dependent perspective projection; it is a visual trade-off to review, not concealed by rescaling or brightness adjustment. The synthetic test uses one inclined spiral fixture, so all production galaxy types and inclinations are not certified.

## Visual continuity and performance

Matched primary-view screenshots at yaw -25 show the original galaxy visibly cut at the internal sector selection line. The corrected galaxy remains continuous at that same pose. Matched yaw -23 and -21 frames show the original changing shape as it crosses; the corrected shape remains stable. The 15-degree roll captures retain a recognizable inclined spiral. Near and distant captures show the expected apparent-size change. Separate combined and primary/right captures show the galaxy crossing the physical monitor boundary. Two continuous-yaw captures show the corrected galaxy at different camera angles; no hard seam was observed in that short live check. The retained screenshots are browser viewport captures, while numerical native measurements use the full physical output buffer.

At native output with Reach postprocessing, four scene submissions and target dimensions were identical for both variants. Alternating warmed 120-sample runs measured GPU elapsed averages of 4.62 and 4.64 ms for the original versus 4.67 and 4.57 ms corrected. CPU draw-submission averages were 0.51/0.51 versus 0.50/0.48 ms. The differences are within observed run variation; no significant regression was measured. Four sector RGBA8-plus-depth targets remain an estimated 264.8 MiB; the output RGBA8 buffer is estimated 68.6 MiB. These are allocation estimates, not measured GPU memory. Independent WebView2 contexts and the installed screensaver were not tested.

## Evidence and scope

`measurements/` contains eight JSON files: raw and post preview overlaps, native post overlap, native near/far/roll cases with source silhouettes, preview and native selected crossing sweeps, the near-axis character comparison, and alternating native timing. `screenshots/` contains matched original/corrected internal-boundary, yaw-crossing, roll, and native captures, plus near/far, monitor-boundary, and live-motion views. Every retained evidence file is listed by its exact name in the directory inventory below.

```text
.gitignore
README.md
galaxy-correction.js
index.html
prototype.js
reach-materials.js
vite.config.js
measurements/phase2c-crossings-native.json
measurements/phase2c-crossings-preview.json
measurements/phase2c-native-size-roll.json
measurements/phase2c-near-axis-character-native.json
measurements/phase2c-overlap-native-post.json
measurements/phase2c-overlap-preview-post.json
measurements/phase2c-overlap-preview-raw.json
measurements/phase2c-performance-native.json
screenshots/phase2c-corrected-distance10.png
screenshots/phase2c-corrected-distance30.png
screenshots/phase2c-crossing-yaw-21-corrected.png
screenshots/phase2c-crossing-yaw-21-original.png
screenshots/phase2c-crossing-yaw-23-corrected.png
screenshots/phase2c-crossing-yaw-23-original.png
screenshots/phase2c-crossing-yaw-25-corrected.png
screenshots/phase2c-crossing-yaw-25-original.png
screenshots/phase2c-live-motion-a.png
screenshots/phase2c-live-motion-b.png
screenshots/phase2c-monitor-combined-corrected.png
screenshots/phase2c-monitor-combined-original.png
screenshots/phase2c-monitor-primary-corrected.png
screenshots/phase2c-monitor-right-corrected.png
screenshots/phase2c-native-boundary-corrected.png
screenshots/phase2c-native-boundary-original.png
screenshots/phase2c-primary-boundary-corrected.png
screenshots/phase2c-primary-boundary-original.png
screenshots/phase2c-roll15-corrected.png
screenshots/phase2c-roll15-original.png
```

Phase 1, Phase 2A, Phase 2B, `Preview/`, the previously deleted image state, all tracked production files, the native Screensaver repository, installed software, owner profiles, journeys, and backups were preserved. No commit or push was performed. BlackHolePass was not changed or tested in this phase.
