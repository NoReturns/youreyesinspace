# Cylindrical panorama, phase 1

This is a synthetic, isolated browser experiment. It imports Three.js but no production Reach module. It never opens a journey store, WebView2 profile, or native host. The standard Vite development server serves this page independently of the main application.

## Open it

From `C:\Storage\Universe`:

```powershell
npx vite --config development/cylindrical-panorama-phase1/vite.config.js
```

Open `http://127.0.0.1:5178/` in a browser with WebGL2. To produce the standalone bundle, run:

```powershell
npx vite build --config development/cylindrical-panorama-phase1/vite.config.js
```

The build stays under this directory and is ignored by Git. The page starts at 25% output size. Use **Output scale** for 50% or native 8320 x 2160 output. **View** crops the combined output to a physical monitor; **Single 2560x1440** is a separate one-monitor control. The cylindrical focal slider is in virtual-desktop physical pixels. The 1216-pixel panoramic shift stays fixed. Yaw and roll rotate the one scene camera pose. **Measure both modes** freezes the moving sphere and measures the same world positions using color masks. The full result is shown below the canvas. **Save PNG** downloads the current raw scene canvas.

## Geometry and measurement

The rectilinear control renders three `PerspectiveCamera.setViewOffset` slices. Cylinder mode uses 70-degree perspective sectors, spaced 50 degrees apart. At the default 2316-pixel focal scale, their centers are about -108, -58, -8, and 42 degrees. The first sector looks partly behind the forward camera. A fullscreen shader maps each virtual-desktop output pixel to azimuth and elevation, chooses the nearest covering sector, and samples its perspective color target. The 20-degree sector overlap includes both physical monitor seams.

Six small, distinctly colored reference spheres are measured by raster color masks. Bounding-box width/height ratios are compared to axis-aligned local projection predictions. A larger planet is measured separately. A straight 3D bar supplies the seam test. The seam report compares adjacent physical-pixel columns and, when possible, the same output pixel forced through both overlapping source sectors. At 25% and 50% output, measurements are converted back into equivalent physical pixels; expect more quantization than at native output.

The current roll and moving-sphere controls are visual tests. The moving sphere follows -45 to +35 degrees and crosses the world directions of both monitor seams. A roll rotates the shared pose for every sector. Sector sampling is deterministic; it does not blend two differently rasterized images across an overlap.

The displays are adjacent crops, not copies. The primary begins 720 physical pixels below the left display in the virtual desktop. The same feature near their shared edge therefore sits at the lower right of the left monitor and the upper left of the primary monitor. Only disagreement at the shared virtual-desktop seam indicates misalignment.

The page reports frame intervals, CPU draw-submission time, and GPU elapsed time only when `EXT_disjoint_timer_query_webgl2` is available and not disjoint. Color/depth target and output-buffer memory values are estimates, not measured GPU allocations. Timing in this simple scene says nothing about production Reach's atmosphere shaders, lensing, tile globe, voyage director, or full postprocessing chain.

## Validation artifacts

- `measurements.json`: retained 50% and native mask measurements, a repeated native run, and a 15-degree roll measurement.
- `performance.json`: native panorama and single-monitor frame-interval, CPU-submission, and GPU-timer samples.
- `rect-preview-browser.png`, `cyl-preview-browser.png`: browser viewport screenshots of the comparison page. These show scaled preview output; they are not native-resolution screenshots.

Run `node development/cylindrical-panorama-phase1/test-geometry.mjs` for deterministic fixture, coverage, and overlap checks. The mathematical ratios describe small silhouettes. A finite-size planet, transparent atmosphere, point sprite, or ring can differ. Browser screenshots and mask data do not establish owner visual acceptance.
