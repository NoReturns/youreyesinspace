# Third-party notices

The source code of Your Eyes In Space is MIT-licensed (see `LICENSE`). The project bundles or
streams the following third-party material, each under its own terms.

## Data

| Item | Files | Source | Licence |
|---|---|---|---|
| Star catalogue (derived) | `public/data/stars.bin`, `public/data/star-names.json` | [HYG Database](https://github.com/astronexus/HYG-Database) by David Nash (Astronexus), compiled from Hipparcos, Yale BSC and Gliese | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) - the derived binary is redistributed under the same licence; build with `scripts/build-stars.mjs` |
| Planetary orbital elements | `src/data/solarSystem.ts` | NASA/JPL, E. M. Standish, *Keplerian Elements for Approximate Positions of the Major Planets* | Public domain (US Government work) |
| Spacecraft state vectors | `src/data/spacecraft.ts` | [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) (approximate, early 2025) | Public domain |
| Galaxy catalogue | `src/galaxy/galaxies.ts` | NED / literature values | Facts; no copyright claimed |
| Deep-sky landmarks (positions, distances, sizes, magnitudes) | `src/data/landmarks.ts` | Literature / SIMBAD / NED values | Facts; no copyright claimed |
| Boötes Void DESI galaxy sample (integration bundle) | `reach-survey/bootes-void/` | DESI DR1 Iron v1.5 BGS Bright | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); see `src/reach/survey/DesiAttribution.ts` and manifest hash |
| Coma cluster DESI galaxy sample (integration bundle, optional) | `reach-survey/coma-cluster/` | DESI DR1 Iron SV3 bright, 05B-3A membership | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); DESI-only; see `DesiAttribution.ts` and manifest hash |
| Pulsars (periods, distances, ages, fields, companions) | `src/data/pulsars.ts` | ATNF Pulsar Catalogue (Manchester et al. 2005) / literature | Facts; no copyright claimed |
| Black holes (masses, distances, S-star and binary orbital elements) | `src/data/blackholes.ts` | Literature values: GRAVITY Collaboration (S2), Gillessen et al. (S-stars), EHT Collaboration (Sgr A*, M87*), Miller-Jones et al. (Cygnus X-1), El-Badry et al. (Gaia BH1), Miller-Jones et al. (V404 Cygni), Cantrell et al. (A0620-00) | Facts; no copyright claimed |

Procedural stars, galaxies and the cosmic web are generated deterministically and are not real
catalogue objects.

## 3D models

The legacy `public/models/*.glb` spacecraft (Voyager, Pioneer, Parker Solar Probe, Hubble, JWST,
Perseverance, Juno, Dawn, Galileo, and the retained `iss.glb` fallback) come from
[NASA 3D Resources](https://science.nasa.gov/3d-resources/) and are Draco-compressed copies.
The production ISS asset, `public/models/iss-vtad-uastc-joined.glb`, is an optimized derivative
of the [NASA VTAD International Space Station 3D Model](https://science.nasa.gov/resource/international-space-station-3d-model/)
([original GLB](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/i/ISS_stationary.glb)).
It retains NASA geometry and surface imagery, with UASTC/KTX2 compressed textures and joined
meshes. The accepted production file is 26,574,636 bytes, SHA-256
`445b11b724b449f974cc4d2c05f50ecdf0120df312ef0751d91df679c4d68b32`.
The original downloads and optimization records remain in `Preview/Spacecraft-Model-Pilot/` and
are not production assets. The mission planner's fictional ships (Star Trek, Star Wars,
The Expanse) use original, schematic primitive-built models (`src/render/ProceduralShips.ts`);
no third-party model or artwork is bundled. NASA material is generally not copyrighted, but the
[NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) apply:
the NASA insignia and name must not be used in a way that implies endorsement.

## Bundled planetary imagery

* `public/textures/jupiter-pia07782.jpg` is the unmodified cylindrical Jupiter map
  [PIA07782](https://www.jpl.nasa.gov/images/pia07782-cassinis-best-maps-of-jupiter-cylindrical-map/)
  from Cassini. Credit: NASA/JPL/Space Science Institute. Use is subject to the
  [JPL image use policy](https://www.jpl.nasa.gov/jpl-image-use-policy/);
  no NASA, JPL or Caltech endorsement is implied.

* The other bundled body maps, `public/textures/reach-*.jpg`, are listed one by one with source, credit, terms and
  processing in `public/textures/reach-assets.manifest.json`. Besides the NASA, JPL, USGS and SVS maps of the Earth,
  Moon, Mars and the Galilean and Saturnian moons, they include Philip Stooke's PDS maps of Phobos and Deimos, Cassini's
  Mimas map (PIA17214), Voyager 2 maps of Triton (PIA18668) and of Miranda, Ariel, Umbriel, Titania and Oberon
  (NASA/JPL-Caltech/USGS global mosaics), the New Horizons Charon mosaic (NASA/JHUAPL/SwRI, distributed by the USGS
  Astrogeology Science Center), and MESSENGER's Mercury (PIA15063, NASA/Johns Hopkins University Applied Physics
  Laboratory/Carnegie Institution of Washington). The
  [MESSENGER usage statement](https://messenger.jhuapl.edu/Explore/Usage-Statement.html) makes that map available, with
  credit, for non-commercial educational and public information purposes; it is not covered by the MIT licence.
  Areas the spacecraft did not observe are shown as one plain tone. No NASA, JPL, USGS or mission endorsement is implied.

* `public/textures/reach-earth-clouds-viirs.jpg` (cloud density) and `public/textures/reach-earth-lights-viirs.jpg`
  (city lights) are derived by `scripts/build-earth-layers.py` from NASA GIBS: *VIIRS Corrected Reflectance* from NOAA-20
  and Suomi NPP for 20 March 2024, and *VIIRS Black Marble*. The GIBS service states no fees and no access constraints
  in its [capabilities](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetCapabilities&VERSION=1.3.0),
  and NASA's records for the [VNP02MOD](https://doi.org/10.5067/VIIRS/VNP02MOD.002) and
  [VJ102MOD](https://doi.org/10.5067/VIIRS/VJ102MOD.021) source data list no use or access constraints. Credit follows the
  [GIBS request](https://nasa-gibs.github.io/gibs-api-docs/) and
  [NASA's media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). We acknowledge the use of imagery
  provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and
  Information System (ESDIS). No NASA endorsement is implied.

## Streamed imagery (not bundled)

Loaded at runtime directly from NASA servers; see `src/data/imagery.ts`.

* Earth — [NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api):
  *Blue Marble Next Generation* and *VIIRS Black Marble* — public domain.
* Moon — [NASA Moon Trek](https://trek.nasa.gov/moon/): *LRO WAC Global Mosaic* — public domain.
* Mars — [NASA Mars Trek](https://trek.nasa.gov/mars/): *Viking MDIM 2.1 Colour Mosaic* — public domain.

## Software dependencies

* [three.js](https://threejs.org/) — MIT
* [Basis Universal transcoder](https://github.com/BinomialLLC/basis_universal) (bundled for offline KTX2 textures) - Apache-2.0
* [Vite](https://vite.dev/), [TypeScript](https://www.typescriptlang.org/) — MIT / Apache-2.0 (build-time only)
* Node.js — MIT (build-time only)

## Trademarks

"Your Eyes In Space", the eye-and-orbit logo and "BigBrains" are trademarks of BigBrains
(https://bigbrains.com.tr). Forks must use their own name and logo.

"Star Trek", "USS Enterprise", "Star Wars", "Millennium Falcon", "X-wing" and "The Expanse" /
"Rocinante" are trademarks of their respective owners (Paramount, Lucasfilm/Disney, Alcon/Amazon).
They are referenced nominatively in the mission planner as well-known fictional vehicles for
educational comparison with real spacecraft; this project is not affiliated with or endorsed by
those owners.

## Deep-sky photographs

Cropped, resized to 512 px and JPEG-encoded copies in `public/nebulae/`. The point clouds built from them are visual
approximations. They keep their own licences and are not relicensed as MIT. No endorsement is implied.

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [ESO](https://www.eso.org/public/outreach/copyright/):

- [Carina Nebula](https://www.eso.org/public/images/eso0905a/): ESO
- [Eagle Nebula](https://www.eso.org/public/images/eso0926a/): ESO
- [Dumbbell Nebula](https://www.eso.org/public/images/eso9846a/): ESO
- [Omega Centauri](https://www.eso.org/public/images/eso0844a/): ESO
- [Lagoon Nebula](https://www.eso.org/public/images/eso0936a/): ESO
- [Tarantula Nebula](https://www.eso.org/public/images/eso1023a/): TRAPPIST/E. Jehin/ESO

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [ESA/Hubble](https://esahubble.org/copyright/):

- [SN 1987A](https://esahubble.org/images/potw1142a/): ESA/Hubble & NASA
- [Orion Nebula](https://esahubble.org/images/heic0601a/): NASA, ESA, M. Robberto (Space Telescope Science Institute/ESA)
  and the Hubble Space Telescope Orion Treasury Project Team
- [Crab Nebula](https://esahubble.org/images/heic0515a/): NASA, ESA and Allison Loll/Jeff Hester (Arizona State
  University). Acknowledgement: Davide De Martin (ESA/Hubble)
- [Ring Nebula](https://esahubble.org/images/opo9901a/): Hubble Heritage Team (AURA/STScI/NASA/ESA)
- [Helix Nebula](https://esahubble.org/images/opo0432d/): NASA, ESA, C.R. O'Dell (Vanderbilt University), and M. Meixner,
  P. McCullough, and G. Bacon (Space Telescope Science Institute)
- [Pleiades](https://esahubble.org/images/opo0420b/): NASA, ESA and AURA/Caltech

[JPL image use policy](https://www.jpl.nasa.gov/jpl-image-use-policy/):

- [Cassiopeia A](https://science.nasa.gov/photojournal/cassiopeia-a-death-becomes-her/): NASA/JPL-Caltech/STScI/CXC/SAO, PIA03519

## V18 encounters and finale

- Didymos and Dimorphos are sculpted meshes fitted to the DART shape models in the
  [NASA Planetary Data System](https://pds-smallbodies.astro.umd.edu/). The Hyperion, Chariklo and 3I/ATLAS bodies are our own
  geometry, made from published measurements.
- Twenty-six galaxies take their sky positions from [OpenNGC](https://github.com/mattiaverga/OpenNGC) by Mattia Verga,
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- The finale's microwave sky is derived from the WMAP nine-year data published by
  [NASA LAMBDA](https://lambda.gsfc.nasa.gov/), which places no restrictions on use. The cosmic web is this project's own
  simulation. Neither is an endorsement by NASA or the WMAP science team.

## V9 photographic encounters (existing assets)

NGC 346, public/nebulae/ngc346.jpg: ESA/Hubble & NASA, A. Nota, P. Massey,
E. Sabbi, C. Murray, M. Zamani (ESA/Hubble). Source:
https://esahubble.org/images/heic2502a/

NGC 604, public/nebulae/ngc604.jpg: Hui Yang (University of Illinois) and
NASA/ESA. Source: https://esahubble.org/images/opo9627c/
The existing local image is rotated relative to this reference. Its scientific
image identity was verified by geometric feature correspondence; a conflicting
Commons NGC 3132 credit is not used as the attribution authority.

Both use Creative Commons Attribution 4.0 International:
https://creativecommons.org/licenses/by/4.0/
Usage terms: https://esahubble.org/copyright/
Existing derivatives were cropped, resized and JPEG-encoded; NGC 604 was also
rotated and carries an existing credit overlay. Their image-derived 3D clouds
are visualization approximations, not measured nebula geometry. These assets
are not relicensed as MIT. No endorsement is implied.

## Reach V10 imagery

The V10 exposures below are licensed individually under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Exact source and
derivative checksums, archive downloads, dimensions, credits, and changes are
recorded in [the offline image inventory](public/reach-encounters/provenance.json).
When bundled, that inventory is available as reach-encounters/provenance.json.

- NGC 1850. ESA, NASA and Martino Romaniello (European Southern Observatory, Germany).
  Aspect-preserving resize, black padding, JPEG re-encoding and a shallow
  image-derived landmark point cloud. [ESA/Hubble heic0108a](https://esahubble.org/images/heic0108a/)
- M64. NASA/ESA and The Hubble Heritage Team (AURA/STScI).
  Aspect-preserving resize and transparent edge feather. [ESA/Hubble opo0404a](https://esahubble.org/images/opo0404a/)
- Cartwheel Galaxy. NASA, ESA, CSA, STScI. Webb near- and mid-infrared publication colors.
  sRGB conversion, aspect-preserving resize and transparent edge feather.
  [ESA/Webb weic2211a](https://esawebb.org/images/weic2211a/)

### Additional V10 observational imagery

- Stephan's Quintet (HCG 92). NASA, ESA, CSA, and STScI. The derivative
  retains the five visible galaxies and central shock structure from the
  near- and mid-infrared composite. [ESA/Webb weic2208a](https://esawebb.org/images/weic2208a/)
- Cosmic Horseshoe (LRG 3-757). ESA/Hubble & NASA. The derivative retains
  the foreground galaxy and complete observed arc. [ESA/Hubble potw1151a](https://esahubble.org/images/potw1151a/)

Both derivatives are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Crops, sRGB conversion, edge feathering, dimensions and source and derivative
checksums are recorded in [the bundled image inventory](public/reach-encounters/provenance.json).

[ESA/Hubble reuse terms](https://esahubble.org/copyright/) and
[ESA/Webb reuse terms](https://esawebb.org/copyright/).

## Reach V16 continuum reconstructions

The atlas textures for Einstein Zigzag's foreground galaxy, the host of
AT 2019qiz, and the Sombrero Galaxy are original procedural continuum images.
The observations informed the shapes and placement. The textures contain no
copied observational imagery. [Einstein Zigzag spectroscopy](https://doi.org/10.1051/0004-6361/202452970),
[AT 2019qiz photometry](https://doi.org/10.1093/mnras/staa2824),
[Sombrero optical morphology](https://science.nasa.gov/asset/hubble/the-majestic-sombrero-galaxy-m104/).

## Reach V17 encounters

The 20 V17 encounters, including the Arrokoth and Comet 67P nuclei, are
original procedural geometry and shaders. They contain no copied observational
imagery, textures, shape models or code. Published measurements set sizes,
orientations, orbits and placement. The Radcliffe Wave uses CC0 cloud positions
from [doi:10.7910/DVN/07L7YZ](https://doi.org/10.7910/DVN/07L7YZ) and
[doi:10.7910/DVN/K16GQX](https://doi.org/10.7910/DVN/K16GQX). Arrokoth's shape
follows [Porter et al. 2026](https://arxiv.org/abs/2605.30069); orbital elements
for both bodies come from JPL Horizons.

## Reach V17 Stage 4F isolated ephemeris

Solar System geometric state vectors are derived from the NASA/JPL Horizons
System, Solar System Dynamics Group. JPL identifies the data as public domain.
Reach repackages the numerical data and uses its own offline interpolation.
This use does not imply NASA, Caltech or JPL endorsement. The data are enabled
only in the isolated Stage 4F development bundle. Mission trajectory predictions
have object-specific coverage and uncertainty.
[JPL data use](https://ssd.jpl.nasa.gov/faq.html) /
[Horizons documentation](https://ssd.jpl.nasa.gov/horizons/manual.html).

## Ephemeris pack, 2020 to 2050

The voyage evaluates geometric positions from `reach-kernel/`, a pack produced by The Reach. It is a modified derivative and not
an official NASA, JPL or NAIF product. The planets, Sun and moons use position coefficients clipped from the JPL solutions
DE440s, MAR099s, JUP365, SAT441, URA111L, NEP097 and PLU060, distributed by the
[Navigation and Ancillary Information Facility](https://naif.jpl.nasa.gov/naif/rules.html) (NAIF). The small bodies are refitted
from [JPL Horizons](https://ssd.jpl.nasa.gov/faq.html) files. `PROVENANCE.txt` beside the pack lists the changes and the source
hashes. Credit: NASA/JPL-Caltech. The pack is not part of the source repository.
