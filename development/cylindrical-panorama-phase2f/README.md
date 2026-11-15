# Reach cylindrical panorama Phase 2F - isolated per-display renderer

This is a development-only browser experiment. It does not use the native
host, installed screensaver, owner journey, profiles, or production state.
Phase 1 through Phase 2E remain unchanged. `evidence/FILES.txt` lists every
retained Phase 2F measurement and image.

## Open and validate

From `C:\Storage\Universe`, with existing dependencies installed:

```powershell
node .\node_modules\vite\bin\vite.js --config development\cylindrical-panorama-phase2f\vite.config.js --host 127.0.0.1
```

Open `http://127.0.0.1:5184/dashboard.html` for the full-versus-independent
comparison. `index.html?display=left`, `primary`, or `right` opens an
individual context. `index.html` retains the full-panorama control. The
dashboard has native output, synchronized yaw samples, repeated 300-frame
timing, and cube-face diagnostics. Source build:

```powershell
node .\node_modules\vite\bin\vite.js build --config development\cylindrical-panorama-phase2f\vite.config.js
```

The build is ignored under `build/`. Do not use a production Reach build or
the installed screensaver to run this fixture.

## Coordinate and sector contract

For physical virtual-desktop coordinate `(x,y)` with top-left origin, the
camera-relative cylindrical direction is

```text
theta = (x - 8320/2 - 1216) / 2316
elevation = atan((2160/2 - y) / 2316)
```

The 50-degree vertical FOV remains the composition baseline; sector source
cameras retain the Phase 2E 60-degree vertical FOV, 70-degree horizontal
coverage, and 50-degree center spacing. The 60-degree source height covers
the direct rays at elevated monitor corners. A deflected black-hole ray can
leave these bounds, so every renderer keeps a full-direction cube fallback.

| Display | Physical bounds | Azimuth range | Elevation range | Required source centers | Worst nearest-center offset | Vertical guard at that offset |
| --- | --- | --- | --- | --- | --- | --- |
| Left | 0,0 3840x2160 | -132.997 to -37.999 deg | -25.001 to +25.001 deg | -107.997, -57.997 deg | 25 deg | 2.619 deg |
| Primary | 3840,720 2560x1440 | -37.999 to +25.333 deg | -25.001 to +8.835 deg | -57.997, -7.997, +42.003 deg | 25 deg | 2.619 deg |
| Right | 6400,1080 1920x1080 | +25.333 to +72.832 deg | -25.001 to 0 deg | +42.003 deg | 30.83 deg | 1.369 deg |

The 2/3/1 counts are the exact nearest-sector requirements for direct
display pixels under this layout. The right outer edge retains only about
4.17 degrees of horizontal source guard. Yaw and roll rotate the one shared
camera pose and all sectors together, so camera-relative display coverage
does not change; world-space sampled directions do. The 1216-pixel shift and
approximately 206-degree total azimuth range remain fixed.

## Implementation

`prototype.js` is an isolated Phase 2E copy with a `?display=` path. Each
display creates its own Three.js WebGLRenderer, scene, camera pose, physical
canvas, selected sector targets, cube fallback, and Reach bloom/output
composer. It renders only its physical output buffer, while the ray shader
uses absolute virtual-desktop coordinates. The full path remains the Phase
2E-style control. `coverage.js` computes the direct-ray sector intervals.

`dashboard.js` sends the same deterministic pose and material settings to
three same-origin iframe contexts, reassembles their physical outputs, and
compares them with a separate full-panorama capture. It releases the full
reference before loading the three local contexts for ordinary comparisons
and benchmarks. The synchronized yaw sequence temporarily uses four contexts
at preview scale only. The copied `reach-materials.js` and
`galaxy-correction.js` retain the actual Reach material fixtures and Phase
2C galaxy correction. The copied `lens-projection.js` retains the Phase 2E
physics and adds a diagnostic that encodes which cube face each deflected
fallback lookup requested. Normal imagery is unchanged when that diagnostic
is disabled. No production shader is edited.

## Visual and numerical regression

At native 8320x2160, the material-only full and reassembled images match
exactly in all three physical display rectangles. This includes Earth and
atmosphere, Saturn and rings, Mars, Venus, stars, nebula, and corrected galaxy.
The matched galaxy sprite at the right monitor seam and at an internal sector
boundary also has zero RGB difference in all physical pixels. This establishes
identical geometry placement and monitor continuity for these fixed poses.

For the black-hole cases, small localized differences come from a local
sector using the cube fallback where the full renderer can use another
perspective sector. Native image analysis in
`evidence/phase2f-native-image-diffs.json` found:

| Pose | Pixels with mean RGB difference above 20 | Largest channel-mean RGB difference | Visible result |
| --- | ---: | ---: | --- |
| Hole at left monitor seam | 33 across left and primary | 107.7 | No added lensing cut observed |
| Hole at right monitor seam | 3 | 178.3 | No added lensing cut observed |
| Roll 15 deg | 2 | 215.7 | Disc and shadow remain aligned |
| Rearward hole at -125 deg | 12 | 105.3 | Full rearward coverage retained |
| Galaxy at monitor seam, no hole | 0 | 0 | Sprite shape and glow identical |
| Galaxy at sector boundary, no hole | 0 | 0 | Sprite shape and glow identical |

The 15-step synchronized yaw sequence from -7 to +7 degrees used one
authoritative pose at each step. No frame had more than 5 RGB levels of
full-versus-assembled difference within any display. This is a sampled pose
sequence, not a 60 Hz voyage or long-duration flicker certification. The
native material-only pixel match and unchanged physical output rectangles
support zero-pixel monitor geometry displacement. No missing objects or
black-hole background cuts were observed in the inspected captures.

An important inherited limitation is visible in both sides of
`evidence/phase2f-left-monitor-bh-crop-*.png`: a faint vertical brightness
change where the bright lensed Earth/disc crosses the physical x=3840
monitor join. The independent renderer does not create it, but this is not
ideal visual continuity. A per-display bloom/output crop is a plausible
cause, not a source-proven root cause in Phase 2F. This phase did not change
the Phase 2E pipeline to conceal it.

## Cube background coverage and quality

The debug shader counts the final output pixels whose deflected source lookup
used the cube, grouped by world cube face. In the native +17-degree internal
join case, the primary context requested 1,349 fallback pixels distributed
across all six faces (134, 99, 147, 253, 186, 530 in +X,-X,+Y,-Y,+Z,-Z
order). Rearward, rolled, right-monitor-join, and right-galaxy poses also
requested all six faces in their active display. The counts are output pixels,
not the number of texture fetches. Omitting specific cube faces is not safe
for these tested black-hole poses. A tightly bounded conditional cube skip
when an entire display is far from the hole remains unproven; this prototype
keeps the full fallback rather than risking stale/missing backgrounds.

At native pixels, the right-galaxy/black-hole 1200x850 crop was inspected at
256, 512, and 1024 cube pixels per face. Between 512 and 1024, six of
1,020,000 pixels differed by more than 20 mean RGB levels, all near the
small lensed feature; no broad cube-face line was observed. Between 256 and
512, 470 pixels exceeded that difference. The 512 face retained the visual
appearance in this scene and remains the chosen control. These observations
do not establish quality for every production star or galaxy background.
Calculated six-face RGBA16F plus depth allocations are 4.5, 18, and 72 MiB
per context at 256, 512, and 1024 respectively. The actual GPU allocation or
residency was not measured.

## Timing and calculated resources

The benchmark warmed each context for 60 frames, then measured two runs of
300 frames per configuration at both preview and native resolutions. Native
timers returned 30 available, non-disjoint GPU queries per run (one in ten
frames). All contexts rendered; no context creation error appeared. Native
results from `evidence/phase2f-performance-native-final.json`:

| Mode | Scene submissions | CPU submission mean, two runs | GPU elapsed mean, two runs | Frame interval p99 |
| --- | ---: | --- | --- | --- |
| One full panorama | 10 | 0.839 / 0.825 ms | 2.662 / 2.701 ms | 5.7 ms |
| Left alone | 8 | 0.630 / 0.623 ms | 1.835 / 2.166 ms | 5.7 ms |
| Primary alone | 9 | 0.580 / 0.649 ms | 1.994 / 2.209 ms | 7.1 / 6.2 ms |
| Right alone | 7 | 0.572 / 0.572 ms | 1.970 / 2.452 ms | 5.7 ms |
| Left with three active | 8 | 0.593 / 0.559 ms | 1.383 / 1.354 ms | 5.7 ms |
| Primary with three active | 9 | 0.526 / 0.507 ms | 1.533 / 1.604 ms | 5.7 ms |
| Right with three active | 7 | 0.397 / 0.385 ms | 0.461 / 0.470 ms | 5.7 ms |
| Single perspective control | 1 | 0.256 / 0.233 ms | 1.995 / 2.708 ms | 5.7 ms |

Frame intervals were mostly 5.56 ms, likely limited by the browser's display
cadence. The context-local GPU times vary with scheduling and must not be
summed as concurrent wall-clock latency. The JSON retains p50, p95, p99,
worst, valid-query counts, and preview results. This is one browser/GPU,
synthetic scene, and not native WebView2 performance.

At native pixels and the 512 cube, calculated principal color/depth/output
intermediates, excluding bloom mips, caches, and driver overhead, are:

| Renderer | Sector targets | Cube | Output | Composer pair | Subtotal |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full Phase 2E-style context | 397.2 MiB | 18.0 | 68.6 | 214.5 | 698.2 MiB |
| Independent left | 198.6 | 18.0 | 31.6 | 126.6 | 374.8 MiB |
| Independent primary | 297.9 | 18.0 | 14.1 | 56.3 | 386.2 MiB |
| Independent right | 99.3 | 18.0 | 7.9 | 31.6 | 156.9 MiB |
| Three independent total | 595.8 | 54.0 | 53.6 | 214.5 | 917.9 MiB |

The three independent renderers submit 24 scenes per frame in total, versus
10 for one shared full renderer. Total calculated intermediate allocation is
219.7 MiB, or 31.5 percent, higher than the one-context baseline. Each
individual window uses substantially less than a full context. If a future
three-WebView2 host otherwise rendered the entire 698.2 MiB panorama in
each window, the independent total would be below that hypothetical
2,094.6 MiB/30-submission design. This is a comparison scenario, not a
measurement of the existing native host. Browser APIs exposed no reliable
GPU-residency measurement; process memory was not attributed to contexts.

## Decision

**REVISE before planning native integration.** The independent outputs meet
the geometry, material, galaxy, and black-hole comparison goal without a
full virtual output buffer in each context. They do not improve aggregate
cost against one shared renderer: six duplicated sector targets and three
six-face cubes raise calculated memory and scene submissions. The inherited
bright-object monitor join also needs a focused visual correction or owner
acceptance. A next design should set a native three-window memory/frame budget
using these measurements, then test a safe cube-update avoidance condition or
shared-renderer architecture and investigate bloom continuity. None was
integrated here.

No production source or shader, earlier prototype, Screensaver source,
Windows display setting, installed application, journey, profile, backup, or
remote Git state was changed. No commit or push was made.
