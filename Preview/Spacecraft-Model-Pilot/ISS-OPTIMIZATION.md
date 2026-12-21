# NASA VTAD ISS optimization pilot

This is an isolated visual and resource experiment. The original NASA download in `originals/nasa-vtad-iss-stationary.glb` is unchanged. No production model, `dist`, Windows host, or JWST file was edited.

## Launch and inspect

From `C:\Storage\Universe`:

```powershell
$env:PORT = '41575'
node .\Preview\Spacecraft-Model-Pilot\iss-optimization-server.mjs
```

Open `http://127.0.0.1:41575/pilot/iss-optimization.html`. The three panels load the original NASA GLB, the selected optimized variant, and `public/models/iss.glb`. Camera position, apparent display radius, lighting, and screenshot framing match across panels. Orbit, zoom, pan, neutral/space light, and camera presets work in the viewer. The capture button saves a 3300 x 778 PNG. The front and rear labels refer to source +Z and -Z directions.

Run `node .\Preview\Spacecraft-Model-Pilot\inspect-iss.mjs <path-to-glb>` for file counts, image dimensions, embedded bytes, hashes, and decoded resource estimates.

## Source and attribution

NASA Science: [International Space Station 3D Model](https://science.nasa.gov/resource/international-space-station-3d-model/), credited to NASA Visualization Technology Applications and Development (VTAD). Official original download: [ISS_stationary.glb](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/i/ISS_stationary.glb). NASA [media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) apply; attribution does not imply endorsement. This is the same original documented in the existing pilot README. It is a self-contained GLB with no missing external texture assets.

Original bytes: 44,495,916. SHA-256: `26dba905b4b7555edbcb0c5f5a61b5c18659f5166076ab27dbb0e64025759fca`. The hash was rechecked after the optimization work.

## Actual asset inspection

- 325,374 POSITION vertices and 247,547 triangles, 131 glTF meshes, 343 primitives, and 28 materials. All materials are referenced. All source textures are referenced.
- 26 embedded PNG images: 21 at 1024 x 1024 and 5 at 512 x 512. All use four-channel PNG encoding. Seven image entries are byte-identical duplicates: groups `[0,19]`, `[2,10,11,25]`, `[3,4,15]`, and `[22,24]`. These duplicate PNGs are the main avoidable texture cost. No single 1024 texture is clearly oversized for a detailed station close-up.
- The source has 113 primitives below 100 triangles. They contribute external detail, so no triangle simplification or feature deletion was accepted. Deduplication merged 63 accessors, seven textures, and one identical material; pruning removed seven orphan accessors.
- The original's non-image buffer views total 11.35 MiB. Fully decoded RGBA8 images with mipmaps estimate 118.67 MiB, for about 130.0 MiB combined geometry and textures. This excludes driver padding, render targets, and Three.js/JavaScript allocations.
- In the three-quarter browser view, Three.js reported 343 draw calls, 247,547 triangles rendered, 343 renderer geometries, and 27 renderer textures (including a default texture). The five views showed no missing geometry or textures.

## Variant measurements

MiB uses 1,048,576 bytes. Texture GPU estimates assume full mip chains and a desktop BC7 16-byte block for UASTC or BC1/ETC1 8-byte block for opaque ETC1S. The test browser reported `EXT_texture_compression_bptc` and `WEBGL_compressed_texture_s3tc`. Other targets may transcode differently, so these are format-specific estimates, not a driver VRAM measurement. Geometry is non-image GLB buffer-view bytes and may differ from driver allocations.

| Variant | GLB bytes (MiB) | Meshes / draws | Vertices / triangles | Materials / images | Geometry MiB | Texture GPU MiB | Visual result |
|---|---:|---:|---:|---:|---:|---:|---|
| Original NASA | 44,495,916 (42.43) | 131 / 343 | 325,374 / 247,547 | 28 / 26 PNG | 11.35 | 118.67 | Accepted NASA baseline |
| Lossless dedup + prune | 32,184,944 (30.69) | 131 / 343 | 325,374 / 247,547 | 27 / 19 PNG | 11.28 | 85.33 | Same source texture pixels |
| UASTC textures only | 26,362,120 (25.14) | 131 / 343 | 325,374 / 247,547 | 27 / 19 KTX2 | 11.28 | 21.33 | High-quality compressed textures |
| UASTC + joined | 26,574,636 (25.34) | 15 / 28 | 325,374 / 247,547 | 27 / 19 KTX2 | 11.69 | 21.33 | Recommended quality-first pilot |
| ETC1S color + UASTC normal + joined | 16,710,748 (15.94) | 15 / 28 | 325,374 / 247,547 | 27 / 19 KTX2 | 11.69 | 12.33 | Slightly softer in close detail |
| UASTC + joined + AO maps 512 | 22,435,764 (21.40) | 15 / 28 | 325,374 / 247,547 | 27 / 19 KTX2 | 11.69 | 14.33 | Small AO detail loss in close-up |

The joined UASTC model cuts the GLB by about 40%, estimated texture memory by about 82%, and three-quarter draw calls by about 92%, with unchanged vertex and triangle counts. Joining uses larger geometry groups and therefore reduces frustum-culling granularity: in the central close-up, the original drew about 220,000 triangles, while the joined variant drew all 247,547. This is a tradeoff to check on target hardware.

The page exposes actual `renderer.info` counts and rolling 120-frame CPU render submission timings. In a warm local browser run at the three-quarter view, the original measured about 0.65 ms per panel render submission and the UASTC joined version about 0.09 ms. A reload showed original GLB load around 360 ms and joined UASTC around 514 ms; load timings varied with cache and transcoding. These are local browser observations, not GPU timer results or a target screensaver benchmark. The three panels share a page and GPU. The browser API does not expose reliable total driver VRAM allocation.

The KTX2 variants require `KHR_texture_basisu`, Three.js `KTX2Loader`, and the Basis transcoder shipped for offline use. They rendered in this pilot with the repository's Three.js; no production loader was changed. The installed Khronos glTF validator reported no model geometry errors but does not support `KHR_texture_basisu`, so it flags the KTX2 MIME values and extension image references as warnings. Browser loading confirms compatibility in the tested environment, while other graphics devices remain untested.

## Visual captures

Each main capture has original NASA left, quality-first UASTC joined center, and current Universe ISS right, at matched display scale, camera, and light:

- [Three-quarter, neutral](screenshots/iss-opt-three-quarter-neutral.png)
- [Front, neutral](screenshots/iss-opt-front-neutral.png)
- [Rear, neutral](screenshots/iss-opt-rear-neutral.png)
- [Central modules, neutral](screenshots/iss-opt-modules-neutral.png)
- [Solar arrays and trusses, neutral](screenshots/iss-opt-arrays-neutral.png)
- [Three-quarter, space light](screenshots/iss-opt-three-quarter-space.png)

Alternative close-ups: [ETC1S + joined](screenshots/iss-balanced-joined-modules-neutral.png) and [selective AO 512](screenshots/iss-selective-512-modules-neutral.png). At the central module framing, average per-channel image differences against UASTC on non-background pixels were about 2.5/255 for ETC1S and 0.4/255 for AO 512. These pixel differences are supporting observations, not an owner visual acceptance test. The coarse current Universe model lacks the NASA station's individual modules, surface textures, radiator detail, and truss structure.

## Files and reproduction

The five retained variants are under `variants/`; no original or working copy was altered. `toolchain/package-lock.json` pins glTF Transform 4.5.1. The Khronos KTX 4.4.2 command-line binaries were extracted locally into `toolchain/ktx/bin`, without installing software on the Windows host. To regenerate the variants, run `npm ci --prefix .\Preview\Spacecraft-Model-Pilot\toolchain`, add the pilot `toolchain/ktx/bin` directory to the current PowerShell process `PATH`, and use `gltf-transform` in this order: `dedup`, `prune`, `join`, `uastc`; for the compact candidate, `etc1s --slots baseColorTexture --quality 255`, `uastc --slots normalTexture`, then `join`; for selective resolution, `resize --pattern 'ISS_AO_*' --width 512 --height 512` before `uastc`. No global install is needed.

| Retained variant | SHA-256 |
|---|---|
| `iss-dedup-pruned.glb` | `ee9a86a2c335260e1419dca6dc4d01b81ac48ad22e637ffa356c07ae0a10c185` |
| `iss-uastc.glb` | `9fab56dbaefa839ff2d755ad083d2eba34a4ffa8f8a0753489300b2f09dbf7ce` |
| `iss-uastc-joined.glb` | `445b11b724b449f974cc4d2c05f50ecdf0120df312ef0751d91df679c4d68b32` |
| `iss-balanced-joined.glb` | `073fde5db9134fddf651510cdc4813cd476162eeefc8061991cace1b37a51c42` |
| `iss-selective-512.glb` | `a6242f1fe51b1c0997c7879713849c4371f274758bc913ad71de2e995fa7738f` |

## Recommendation

Keep `iss-uastc-joined.glb` as the quality-first candidate for owner acceptance. Its close-up retained the NASA surface appearance while substantially reducing texture memory and draw calls. The ETC1S and selective-resolution variants offer further savings, but their altered texture detail merits owner inspection before choosing them. None is integrated into production. A later integration decision needs device-specific offline KTX2 compatibility and GPU timing checks, plus owner visual approval.
