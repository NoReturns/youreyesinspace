# Reach cylindrical panorama Phase 2G - left brightness seam

This is an isolated browser experiment. It does not change the production
renderer, native host, earlier prototypes, installed screensaver, owner
journey, profiles, or backups. `evidence/FILES.txt` is the exact retained
image and measurement inventory.

## Run

From `C:\Storage\Universe` with the existing dependencies installed:

```powershell
node .\node_modules\vite\bin\vite.js --config development\cylindrical-panorama-phase2g\vite.config.js --host 127.0.0.1
```

Open `http://127.0.0.1:5185/dashboard.html`. The dashboard has the full
panorama control, three independent browser WebGL contexts, pass selection,
physical-pixel scale, and 0/32/64/128/256-pixel bloom guards. `index.html`
has a `Measure left seam stages` button that samples native half-float
render targets at virtual x=3838..3841, y=800..1349. It requires `100%
physical pixels` and the combined display. The source build is:

```powershell
node .\node_modules\vite\bin\vite.js build --config development\cylindrical-panorama-phase2g\vite.config.js
```

The ignored output goes to this directory's `build/`.

## Verified root cause

The Phase 2F left-seam pose places a bright lensed Earth and accretion disc
across virtual x=3840. The left and primary monitors are separate physical
rectangles: left x=0..3839, y=0..2159; primary x=3840..6399,
y=720..2159. The comparison uses corresponding absolute virtual pixels,
not matching local window y values.

In the Phase 2E/2F pipeline, each physical rectangle runs its own
`UnrealBloomPass` and `OutputPass` after the panorama-aware lens pass. Bloom
near the right edge of the left target sees a different neighborhood from
bloom near the left edge of the primary target. The bright material just
outside either target is unavailable. The raw lens colour is continuous;
bloom is the first measured stage that introduces a discontinuity.
OutputPass maps that bloom difference to a more obvious 8-bit contrast.
The line appears in the one-context full baseline as well as the assembled
independent output, because both use per-display postprocessing.

The nearest direct perspective sector is -57.997 degrees on both sides of
x=3840. At virtual y=1080, direct camera rays at pixel centers x=3839.5
and 3840.5 differ smoothly: azimuth -38.011643 and -37.986904 degrees,
respectively. The detailed ray samples are in
`evidence/phase2g-seam-rays.json`. The full native source readback at
virtual y=1050 records virtually identical raw linear HDR RGB across the
join: (0.00087,0.00233,0.00625) on both sides. The no-guard post-bloom
samples instead jump from approximately (0.03452,0.03714,0.04581) to
(0.00152,0.00306,0.00713). OutputPass is not the origin: lens plus
OutputPass without bloom has no comparable line. The black-hole shader's
disc physics, sector selection, and final viewport assembly are unchanged.

Cube fallback is active for some deflected rays in this pose, but does not
explain the hard line: its per-face request counts are identical with and
without the guard. For the left and primary displays, the native +X,-X,+Y,
-Y,+Z,-Z counts are respectively [106,0,44,159,25,1505] and
[15,308,89,151,93,64]. The raw lens source and final raw display do not
show the brightness discontinuity. The precise strong-field outgoing
direction at every seam pixel was not logged; this conclusion rests on the
matched raw colour, unchanged shader/lookup path, and pass isolation.

## Smallest supported correction

`prototype.js` extends each physical display's lens/postprocess rectangle
by a configurable physical-pixel guard, clamped to the virtual desktop.
The lens renders the same absolute cylindrical rays into that padded
rectangle. Reach's existing bloom strength, radius, threshold, and
OutputPass then run over real neighboring scene colour. A final texture
crop presents only the display's original physical rectangle. No monitor
image blending or black-hole physics change is used. A 128-pixel guard is
the smallest tested width that returned the left-seam excess brightness
near raw-lens levels: 64 pixels removed the strongest rows but left a
larger mean edge impulse; 256 pixels did not materially improve on 128.

The measured impulse is the positive excess of the x=3839/3840 luminance
step over the average adjacent x=3838/3839 and 3840/3841 steps. It
separates a seam spike from an ordinary scene gradient. The native samples
span virtual y=800..1349. Source RGB in the raw and bloom rows is linear
half-float HDR. OutputPass rows are encoded and must only be compared with
other OutputPass rows. Final display values are 8-bit RGB.

| Stage | Guard | Mean source impulse | Mean final 8-bit impulse | Final rows above 20 levels |
| --- | ---: | ---: | ---: | ---: |
| Raw lens HDR | 0 | 0.0016 linear | 0.430 | 0 |
| Lens + bloom | 0 | 0.0096 linear | 2.413 | 1 |
| Lens + OutputPass | 0 | 0.0024 encoded | 0.643 | 0 |
| Lens + bloom + OutputPass | 0 | 0.0304 encoded | 7.719 | 53 |
| Raw lens HDR | 128 | 0.0016 linear | 0.429 | 0 |
| Lens + bloom | 128 | 0.0017 linear | 0.499 | 0 |
| Lens + OutputPass | 128 | 0.0024 encoded | 0.646 | 0 |
| Lens + bloom + OutputPass | 128 | 0.0029 encoded | 0.744 | 0 |

The full HDR row data is retained in
`evidence/phase2g-hdr-left-seam-native.json`; a compact stage summary is
`evidence/phase2g-seam-stage-summary-native.json`. At y=1050, the final
no-guard RGB falls from (36,38,45) at x=3839 to (0,1,4) at x=3840.
With the 128-pixel guard it changes from (28,30,37) to (27,30,36).
The matched native crops are `phase2g-lens-both-guard0-native-crop.png`
and `phase2g-lens-both-guard128-native-crop.png`.

## Regression and movement

The native no-black-hole material frame, black hole at both monitor seams,
black hole at the +17-degree internal sector boundary, away-from-seam
black hole, 15-degree roll, and rearward -125-degree hole were captured
with the 128-pixel guard. Earth/atmosphere, Saturn/rings, Mars, Venus,
stars, galaxy, disc, shadow, and glow remain visible. In the guarded
full-versus-independent comparison, the left-seam black-hole case has 31
left and 2 primary pixels above 20 mean RGB difference out of their
millions of physical pixels; this local sector/cube raster difference is
not a brightness line. Material-only galaxy/stars differ by at most one
8-bit level in the tested outputs. Full per-display comparison results are
in `evidence/phase2g-independent-regression-native.json`.

Native geometry regression still reports zero physical monitor-edge
displacement at x=3840 and x=6400, and no more than 0.5 physical pixel
of same-coordinate overlapping-sector geometry disagreement. The guard
only changes postprocess sampling and final crop; 206-degree coverage,
1216-pixel shift, perspective-sector source cameras, Phase 2C galaxy
basis, and Phase 2E lens math are preserved.

A 15-pose synchronized yaw sweep from -7 to +7 degrees compared the full
renderer with assembled independent contexts at preview scale. Some
positions have genuine bright-object gradients at x=3840, so a simple
adjacent-pixel difference alone is not a seam verdict. At yaw -7, the
native excess-seam impulse fell from mean 19.17 with 136 rows above 20
to mean 1.06 with 2 such rows. The before/after native crops show the hard
vertical brightness boundary removed. This is a reproducible sampled
movement check, not a long-duration owner WebView2 playback test.

## Cost and limits

The 128-pixel guard expands native per-display lens/postprocess dimensions
from 3840x2160, 2560x1440, 1920x1080 to 3968x2160, 2816x1568,
2048x1208. Two RGBA16F composer buffers therefore calculate to 235.91
MiB instead of 214.45 MiB, an additional 21.45 MiB across all three
display rectangles. The full single-context Phase 2E-style principal
intermediate estimate rises from about 698.2 to 719.7 MiB; three
independent contexts rise from about 917.9 to 939.4 MiB. These are
calculated allocations, not measured GPU residency. Bloom mips and
diagnostic pipeline caches add more.

Two 300-frame native runs per configuration returned 30 valid, non-disjoint
GPU timer queries per run. The no-guard full-context GPU means were 16.86
and 15.16 ms, versus 10.29 and 8.23 ms with the guard; CPU submission
means were 1.04/0.96 versus 0.93/0.85 ms. Concurrent-context frame p99
varied considerably. The counterintuitive apparent speedup is not
attributed to the guard: browser/GPU scheduling and other active preview
contexts made these runs nonstationary. The stable prediction is about
10 percent more display-sized postprocess pixels and 21.45 MiB more
principal composer storage. `evidence/phase2g-performance-guard{0,128}-native.json`
retains all frame percentiles, per-display and concurrent timings.

The correction is **visually acceptable in this synthetic native-pixel
prototype**. A controlled native integration plan may proceed, with a
specific host frame/memory budget and owner visual check of bright objects
crossing unequal-height monitor joins. This report does not claim installed
WebView2 or production compatibility. No native or production integration
was performed, and no Git commit or push was made.
