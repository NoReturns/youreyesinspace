import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';

export const REACH_DEEP_STRUCTURES: readonly ReachAstronomicalDistance[] = [
  {
    destinationId: "l-v14-bootes", kind: 'extended', waypoint: {
      subject: "Kirshner et al. survey-fit centre",
      sightline: { raDeg: 222.945833, decDeg: 45.795556, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=NAME%20Bootes%20Void" },
      observation: {
        kind: 'observed-redshift', method: 'survey-fit', frame: 'as-published', association: 'proxy',
        redshift: 0.051702434755713574,
        provenance: { reference: "https://articles.adsabs.harvard.edu/pdf/1987ApJ...314..493K", measuredFor: "survey-defined void recession coordinate" },
      },
    },
    dimensions: [{
      kind: 'physical-extent', subject: 'Historical survey-fit radius',
      distance: { value: 62, unit: 'Mpc' },
      provenance: { reference: 'https://articles.adsabs.harvard.edu/pdf/1987ApJ...314..493K',
        measuredFor: 'Kirshner et al. spherical void model in its original distance convention' },
    }],
    placementNote: "The historical survey-fit radius is independent of the Stage 1 navigation distance.",
  },
  {
    destinationId: "l-v14-abell1367", kind: 'extended', waypoint: {
      subject: "Yagi et al. orphan-cloud field",
      sightline: { raDeg: 176.105, decDeg: 20.1625, frame: 'icrs', epoch: 'J2000', reference: "https://academic.oup.com/mnras/article/505/4/4702/6290511" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.022, peculiarVelocityKmS: 300,
        provenance: { reference: "https://academic.oup.com/mnras/article/505/4/4702/6290511", measuredFor: "Abell 1367 cluster redshift" },
      },
    },
    dimensions: [],
    placementNote: "Unknown cloud line-of-sight offset from the cluster.",
  },
  {
    destinationId: 'l-v14-sloan', kind: 'extended', waypoint: {
      subject: 'Abell 1773 in the SCl 027 core',
      sightline: { raDeg: 205.536, decDeg: 2.248, frame: 'icrs', epoch: 'J2000',
        reference: 'https://academic.oup.com/view-large/48666536' },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'proxy', redshift: 0.0765, peculiarVelocityKmS: 300,
        provenance: { reference: 'https://academic.oup.com/view-large/48666536', measuredFor: 'Abell 1773 cluster' },
      },
    },
    dimensions: [],
    placementNote: 'Einasto et al. (2016) identify Abell 1773 as the most massive cluster in the high-density core. The wall contains multiple superclusters.',
  },
  {
    destinationId: "l-v14-abell3376", kind: 'extended', waypoint: {
      subject: "Abell 3376 whole-cluster optical aperture",
      sightline: { raDeg: 90.346, decDeg: -40, frame: 'icrs', epoch: 'J2000', reference: "https://doi.org/10.1051/0004-6361/201322082" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.046, peculiarVelocityKmS: 300,
        provenance: { reference: "https://doi.org/10.1051/0004-6361/201322082", measuredFor: "Abell 3376 cluster membership" },
      },
    },
    associatedObjects: ["BCG1 west of the X-ray peak","BCG2 near the X-ray peak","East and west radio relics"],
    dimensions: [], placementNote: "Durret et al. use a 0.29 degree survey aperture around the whole cluster. Its pointing represents both lobes instead of orbiting either BCG.",
  },
  {
    destinationId: "l-v14-bullet", kind: 'extended', waypoint: {
      subject: "1E 0657-56 catalogue position",
      sightline: { raDeg: 104.612, decDeg: -55.9725, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=ClG+0657-56" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.296, peculiarVelocityKmS: 1400,
        provenance: { reference: "https://academic.oup.com/mnras/article/518/3/4595/6835555", measuredFor: "Bullet Cluster spectroscopic member ensemble" },
      },
    },
    associatedObjects: ["Main cluster","Bullet subcluster","Displaced X-ray plasma"],
    dimensions: [], placementNote: "Member velocity dispersion sets a depth sensitivity scale. The catalogue pointing is a representative direction for the merger.",
  },
  {
    destinationId: "l-v17-j1531", kind: 'extended', waypoint: {
      subject: "SDSS J1531+3414 published cluster field",
      sightline: { raDeg: 232.7941667, decDeg: 34.2402778, frame: 'icrs', epoch: 'J2000', reference: "https://academic.oup.com/view-large/16767801" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.335,
        provenance: { reference: "https://arxiv.org/abs/1407.2251", measuredFor: "SDSS J1531+3414 cluster redshift" },
      },
    },
    associatedObjects: ["Two central elliptical galaxies","Projected chain of young stellar knots"],
    dimensions: [], placementNote: "The field identifies the central encounter. The cluster redshift supplies the radial proxy for the knots.",
  },
  {
    destinationId: "l-v15-orc1", kind: 'extended', waypoint: {
      subject: "ORC-1 measured radio-ring field",
      sightline: { raDeg: 315.74292, decDeg: -62.00444, frame: 'icrs', epoch: 'J2000', reference: "https://doi.org/10.3390/galaxies9040083" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.551,
        provenance: { reference: "https://doi.org/10.3390/galaxies9040083", measuredFor: "Central host galaxy of ORC J2103-6200" },
      },
    },
    associatedObjects: ["Radio ring","Central optical host"],
    dimensions: [], placementNote: "Host association supplies the distance. The angular ring field has its own representative pointing.",
  },
  {
    destinationId: "l-v14-hannysvoorwerp", kind: 'extended', waypoint: {
      subject: "Hanny's Voorwerp optical emission field",
      sightline: { raDeg: 145.26584, decDeg: 34.726143, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=SDSS+J094103.80%2B344334.1" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.05001, peculiarVelocityKmS: 300,
        provenance: { reference: "https://doi.org/10.1088/0004-6256/144/2/66", measuredFor: "IC 2497 host recession" },
      },
    },
    associatedObjects: ["IC 2497 active-galaxy host","Photoionized gas cloud"],
    dimensions: [], placementNote: "The host and cloud have concordant velocities. The reported 18 by 33 kpc projected extent does not specify depth.",
  },
  {
    destinationId: 'l-sgr-stream', kind: 'extended', waypoint: {
      subject: 'Sagittarius dwarf spheroidal core field',
      sightline: { raDeg: 283.83, decDeg: -30.55, frame: 'icrs', epoch: 'J2000',
        reference: 'https://doi.org/10.1093/mnras/staa1404' },
      observation: {
        kind: 'measured-distance', method: 'standard-candle', frame: 'heliocentric', association: 'direct',
        distance: { value: 25.14, unit: 'kpc' },
        measurementInterval: { lower: { value: 24.66, unit: 'kpc' }, upper: { value: 25.59, unit: 'kpc' } },
        provenance: { reference: 'https://arxiv.org/abs/2507.20212', measuredFor: 'Sagittarius core RR Lyrae sample' },
      },
    },
    dimensions: [], associatedObjects: ['Sagittarius dwarf remnant', 'Tidal stream'],
    placementNote: 'The observed core supplies the waypoint. The tidal stream spans different depths.',
  },
];
