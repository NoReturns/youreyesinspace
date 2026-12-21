# JWST alternative model pilot

October 17, 2026. This report compares NASA Model B with the existing NASA Goddard Model A under identical local camera distance and lighting. The two Sketchfab models could not be downloaded through the available authorized browser session; their listing facts are recorded separately. The owner rejects Model A's appearance. None of these candidates was integrated into production.

## Sources, access, and licensing

| Candidate | Source and attribution | Download status and size | Licensing and use notes |
|---|---|---|---|
| NASA Model A, baseline | [NASA Goddard page](https://science.nasa.gov/3d-resources/james-webb-space-telescope-a/), NASA/Goddard Space Flight Center | Existing original GLB, 4,710,016 bytes. SHA-256 `ea4a53f71f1e7477d8b90e30d1299b2cb33faea18acdcaf831dc9d3ebf1b7750`. Identical to current Universe JWST asset. | [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) apply; acknowledge NASA, do not imply endorsement. |
| NASA Model B | [NASA Model B page](https://science.nasa.gov/3d-resources/james-webb-space-telescope-b/), NASA/Christopher R. Meaney. [Official GLB](https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/model/james-webb-space-telescope-(b)/James%20Webb%20Space%20Telescope%20(B).glb). | Downloaded under `originals/nasa-jwst-b.glb`; byte-identical `working/jwst-b.glb`. 1,004,248 bytes. SHA-256 `4958e61e5a564f2efcc32cd516b9d36ea0b9bc644f64dbcfe182ce8a422ae526`. | NASA page credits Christopher R. Meaney. [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) apply; acknowledge NASA and named source, do not imply endorsement. The page does not state a Creative Commons license. |
| Paul | [Sketchfab listing](https://sketchfab.com/3d-models/jwst-james-webb-space-telescope-6c92c08a672640afb58ee44d248fd0fe), Paul (Sketchfab), `@paul_sketch`. | Listing says downloadable, but clicking Download required Sketchfab login. No authorized session was available. File size, hash, geometry, and materials unverified. | Listing displays [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). If obtained and used, credit Paul with model link and license link, and identify changes. The listing says it is a model from NASA; that description does not establish file identity with either NASA download. |
| ExplorNova Studio | [Sketchfab listing](https://sketchfab.com/3d-models/james-webb-space-telescope-f9e4b03e63624e7aa050a798b63bc9c4), ExplorNova Studio, `@pacorama`. | Listing says downloadable, but clicking Download required Sketchfab login. No authorized session was available. File size, hash, geometry, and materials unverified. | Listing displays [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). If obtained and used, credit ExplorNova Studio with model link and license link, and identify changes. |

No Sketchfab model file or texture was extracted from a web preview. No substitute model was used. Sketchfab listing statistics are approximately 98.9k triangles / 67.1k vertices for Paul and 359.6k triangles / 190.6k vertices for ExplorNova. These are site-reported, not locally inspected counts, and do not establish suitability.

## Local technical inspection

The reproducible glTF inspection is `node .\Preview\Spacecraft-Model-Pilot\inspect-models.mjs` from the repository root. Full per-file data is in `report.json`.

| Model | Vertices | Triangles | Meshes / primitives | Materials | Images | Required extension | Estimated decoded geometry GPU memory |
|---|---:|---:|---:|---:|---:|---|---:|
| Model A | 508,474 | 493,785 | 1,600 / 1,657 | 46 | 0 | `KHR_draco_mesh_compression` | 18.2 MiB |
| Model B | 297,717 | 99,239 | 1 / 36 | 36 | 0 | `KHR_draco_mesh_compression` | 10.0 MiB |

Both files are self-contained GLBs with color-only materials and no textures. The glTF material arrays set metallic factor to 0 throughout. Model A roughness is mainly around 0.17 to 0.20; Model B roughness is about 0.62 to 1.0. These values explain some of the visibly duller Model B mirror under the same viewer lights, but visual appearance depends on the eventual production renderer and illumination. Model B loaded in Three.js with the repository Draco decoder and has no missing geometry or image references. Its file bounding size is approximately `12.87 x 11.26 x 21.00` in source units, with no declared physical unit. The viewer applies a 90-degree Y rotation to Model B's display group to align its gold mirror with Model A; it does not change either file. The decoded memory estimates omit WebGL driver allocation, render targets, and browser overhead. Real load time and GPU cost were not measured on target screensaver hardware.

## Matched visual evidence

All comparison PNGs show Model B on the left and Model A on the right, each centered, fit to the same bounding-sphere radius, and rendered with the same camera distance and lighting:

- [Gold mirror front](screenshots/jwst-b-front-neutral-compare.png)
- [Three-quarter telescope](screenshots/jwst-b-three-quarter-neutral-compare.png)
- [Sunshield side](screenshots/jwst-b-side-neutral-compare.png)
- [Rear structure](screenshots/jwst-b-rear-neutral-compare.png)
- [Three-quarter under directional space light](screenshots/jwst-b-three-quarter-space-compare.png)

Observed in these local renders: Model B's front shield is much lighter and its stacked edge is easier to read in the side view. Its mirror is duller and the individual segment depth remains weak at these apparent sizes. Model A's gold face is brighter under neutral lighting, while its shield appears dark and visually compressed. In the rear view, both models simplify the bus and supporting structure; Model B does not show a clear structural realism gain. The side view suggests layered shields, but these renders do not verify five individually separated membranes. NASA's deployed observatory has an [18-segment primary mirror](https://science.nasa.gov/mission/webb/optical-telescope-element-ote/) and a [five-layer sunshield](https://science.nasa.gov/mission/webb/webbs-sunshield/); neither local candidate convincingly communicates both at the tested on-screen size. This is a visual judgment from the captured views, not a geometry-level certification of engineering accuracy.

## Recommendation

There is no confirmed best replacement. Model B is smaller and makes the sunshield easier to see, but it does not solve the owner's mirror-appearance concern and is not a convincing deployed-observatory upgrade in the matched views. Paul and ExplorNova remain unranked because their downloads require an authorized Sketchfab login; their listing images and triangle counts are insufficient for a controlled comparison. Keep Model A only as the pilot baseline until the owner reviews an accessible alternative in the same viewer. No production changes were made.
