# Spacecraft model pilot

Isolated local comparison of NASA candidates and the existing Universe assets. This folder is outside `src`, `public`, and production `dist`. Nothing here is part of the shipped Reach bundle. See [JWST alternatives report](JWST-ALTERNATIVES.md) for the Model B comparison and Sketchfab access results.

## Launch

From `C:\Storage\Universe`:

```powershell
$env:PORT = '41574'
node .\Preview\Spacecraft-Model-Pilot\server.mjs
```

Open `http://127.0.0.1:41574/pilot/index.html`. The server binds to loopback only. If port 41574 is occupied, set `PORT` to another available port. Choose NASA JWST Model B, NASA JWST Model A, or NASA ISS, then a camera preset and neutral or space lighting. Drag to orbit and use the wheel to zoom. `Save candidate` writes the left canvas to `screenshots/`; `Save comparison` writes both canvases in one PNG. The Sketchfab options are disabled until authorized downloads are available.

The right panel loads the current Universe GLB from `public/models/`; the left loads the NASA working copy. Both are centered and fit to the same display radius, with original geometry and materials untouched. Model B receives a viewer-only 90-degree Y rotation to align its primary mirror with Model A's for matched views. The currently configured JWST and ISS appearances use GLB files, not the `ProceduralShips` code path. The comparison target is therefore the existing visual asset, not a runtime procedural ISS or JWST.

## Official sources and provenance

| Candidate | NASA page and credit | Direct NASA download | Original bytes | SHA-256 |
|---|---|---|---:|---|
| JWST Model A | [NASA 3D Resources](https://science.nasa.gov/3d-resources/james-webb-space-telescope-a/), NASA/Goddard Space Flight Center | [Original GLB](https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/model/james-webb-space-telescope-(a)/James%20Webb%20Space%20Telescope%20(A).glb) | 4,710,016 | `ea4a53f71f1e7477d8b90e30d1299b2cb33faea18acdcaf831dc9d3ebf1b7750` |
| JWST Model B | [NASA 3D Resources](https://science.nasa.gov/3d-resources/james-webb-space-telescope-b/), NASA/Christopher R. Meaney | [Original GLB](https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/model/james-webb-space-telescope-(b)/James%20Webb%20Space%20Telescope%20(B).glb) | 1,004,248 | `4958e61e5a564f2efcc32cd516b9d36ea0b9bc644f64dbcfe182ce8a422ae526` |
| ISS stationary | [NASA Science](https://science.nasa.gov/resource/international-space-station-3d-model/), NASA Visualization Technology Applications and Development (VTAD) | [glTF 2.0 GLB](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/i/ISS_stationary.glb) | 44,495,916 | `26dba905b4b7555edbcb0c5f5a61b5c18659f5166076ab27dbb0e64025759fca` |

NASA labels the Model A, Model B, and ISS downloads 4.49 MB, 980.71 KB, and 42.43 MB. Those labels correspond to the above byte lengths expressed in MiB or KiB. The ISS download is a self-contained GLB: its image assets are embedded, with no external buffer or image URIs. `originals/` holds untouched downloads. `working/` contains byte-identical copies used by the viewer. NASA media usage guidelines apply; these credits do not imply NASA endorsement.

## Inspection

Run `node .\Preview\Spacecraft-Model-Pilot\inspect-models.mjs` to regenerate `report.json`. Counts sum glTF mesh primitives and accessors in the file. GPU estimates sum decoded vertex/index accessor bytes plus RGBA8 texture dimensions with mipmaps. They exclude driver allocation, render targets, Three.js objects, and browser overhead. They are planning estimates, not measured GPU memory.

| Asset | Vertices | Triangles | Meshes / primitives | Materials | Images and sizes | Estimated geometry / texture GPU memory |
|---|---:|---:|---:|---:|---|---:|
| NASA JWST Model A | 508,474 | 493,785 | 1,600 / 1,657 | 46 | None | 18.2 / 0 MiB |
| NASA JWST Model B | 297,717 | 99,239 | 1 / 36 | 36 | None | 10.0 / 0 MiB |
| NASA ISS | 325,374 | 247,547 | 131 / 343 | 28 | 26 embedded PNG: 21 at 1024 x 1024, 5 at 512 x 512 | 11.3 / 118.7 MiB |
| Current JWST | 508,474 | 493,785 | 1,600 / 1,657 | 46 | None | 18.2 / 0 MiB |
| Current ISS | 7,565 | 6,642 | 1 / 6 | 6 | None | 0.3 / 0 MiB |

Both JWST GLBs require `KHR_draco_mesh_compression`; the viewer uses Three.js `GLTFLoader` with the repository's Draco decoder. NASA ISS has no required extensions. All three NASA downloads rendered successfully in the local Three.js viewer, with no missing geometry or image references found. Model A's SHA-256 exactly matches the current production asset. The NASA ISS model is 44.5 MB on disk versus 39.7 KB for the current asset. Its embedded PNGs occupy 32.3 MB on disk.

The glTF scenes use Y-up coordinates. Source world-space bounding sizes are JWST `28.36 x 12.03 x 14.77` and ISS `111.99 x 68.85 x 58.74` in file units. The files do not state physical units. The ISS X extent is consistent with a roughly 109 m station, but physical scale remains an inference. The viewer's front and rear labels mean +Z and -Z in model coordinates, not an authoritative mission-facing direction. The viewer centers and scales display groups only; it does not edit files or change source orientation.

## Screenshots

Candidate captures are in `screenshots/`: `jwst-front-neutral.png`, `jwst-rear-neutral.png`, `jwst-three-quarter-neutral.png`, `jwst-three-quarter-space.png`, and the four corresponding `iss-*.png` files. Each capture uses the actual NASA geometry and materials.

## Recommendation

- JWST: The owner rejects Model A's appearance. Model B is a lightweight but incomplete visual alternative; see the [JWST alternatives report](JWST-ALTERNATIVES.md). No production replacement is recommended from the currently downloaded candidates.
- ISS: Promising visual upgrade, but optimize and validate before any production integration. It is much more detailed and textured than the existing simplified GLB. The 44.5 MB download and estimated 130 MiB geometry-plus-texture GPU footprint are too costly to adopt blindly in an offline screensaver. A later integration pass should measure load time and GPU memory on target hardware, reduce texture cost and geometry as appropriate, and obtain owner visual acceptance. No production substitution was made here.
