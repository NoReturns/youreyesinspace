import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';

export const REACH_DEEP_RADIO_GALAXIES: readonly ReachAstronomicalDistance[] = [
  {
    destinationId: "l-v15-pictora", kind: 'single', target: {
      subject: "Pictor A active galaxy nucleus",
      sightline: { raDeg: 79.957179, decDeg: -45.778848, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=ESO%20252-18A" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.0349747, uncertainty: 0.0005, peculiarVelocityKmS: 300,
        provenance: { reference: "https://arxiv.org/abs/2207.12432", measuredFor: "Pictor A active galaxy nucleus" },
      },
    },
  },
  {
    destinationId: "l-v16-3c236", kind: 'single', target: {
      subject: "3C 236 restarted radio-galaxy core",
      sightline: { raDeg: 151.507293, decDeg: 34.902889, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=3C%20236.0" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.09927, uncertainty: 0.0002,
        provenance: { reference: "https://arxiv.org/abs/1210.8039", measuredFor: "3C 236 restarted radio-galaxy core" },
      },
    },
  },
  {
    destinationId: "l-v14-herculesa", kind: 'single', target: {
      subject: "Hercules A (3C 348) radio-galaxy core",
      sightline: { raDeg: 252.783286, decDeg: 4.993208, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=MCG%2B01-43-006" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.1549, uncertainty: 0.0001,
        provenance: { reference: "https://simbad.u-strasbg.fr/simbad/sim-id?Ident=Hercules+A", measuredFor: "Hercules A (3C 348) radio-galaxy core" },
      },
    },
  },
  {
    destinationId: "l-hoag", kind: 'single', target: {
      subject: "Hoag's Object galaxy nucleus",
      sightline: { raDeg: 229.310029, decDeg: 21.585516, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=Hoag's%20Object" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.04242, uncertainty: 0.00001, peculiarVelocityKmS: 300,
        provenance: { reference: "https://ui.adsabs.harvard.edu/abs/2020ApJS..249....3A/abstract", measuredFor: "Hoag's Object galaxy nucleus" },
      },
    },
  },
  {
    destinationId: "l-tadpole", kind: 'single', target: {
      subject: "Tadpole Galaxy (UGC 10214) nucleus",
      sightline: { raDeg: 241.516284, decDeg: 55.425441, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=VV%2029" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.031222, uncertainty: 0.000187, peculiarVelocityKmS: 300,
        provenance: { reference: "https://leda.univ-lyon1.fr/", measuredFor: "Tadpole Galaxy (UGC 10214) nucleus" },
      },
    },
  },
  {
    destinationId: 'l-v16-3c321', kind: 'extended', waypoint: {
      subject: '3C 321 primary active nucleus',
      sightline: { raDeg: 232.931105, decDeg: 24.071943, frame: 'icrs', epoch: 'J2000',
        reference: 'https://simbad.harvard.edu/simbad/sim-id?Ident=3C+321' },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.09645, uncertainty: 0.00001,
        provenance: { reference: 'https://ui.adsabs.harvard.edu/abs/2020ApJS..249....3A/abstract',
          measuredFor: '3C 321 optical spectrum' },
      },
    },
    associatedObjects: ['Radio jet and disturbed emission', 'Companion galaxy northwest of the host'],
    dimensions: [{
      kind: 'projected-separation', subject: 'Primary nucleus to companion galaxy',
      distance: { value: 6.2, unit: 'kpc' },
      provenance: { reference: 'https://arxiv.org/abs/0712.2669', measuredFor: 'Projected nuclear separation' },
    }],
    placementNote: 'The companion and jet interaction are identified separately. Their relative line-of-sight depth is unmeasured.',
  },
  {
    destinationId: "galaxy:g54", kind: 'extended', waypoint: {
      subject: "NGC 4038 Antennae primary",
      sightline: { raDeg: 180.470875, decDeg: -18.867611, frame: 'icrs', epoch: 'J2000',
        reference: 'https://github.com/mattiaverga/OpenNGC/blob/master/database_files/NGC.csv' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 21, unit: 'Mpc' },
        measurementInterval: { lower: { value: 20.3, unit: 'Mpc' }, upper: { value: 21.8, unit: 'Mpc' } },
        provenance: { reference: 'https://edd.ifa.hawaii.edu/catalogs/', measuredFor: "PGC 37967 (Cepheid, TRGB and Type Ia supernovae)" },
      },
    },
    associatedObjects: ["NGC 4039"], dimensions: [],
    placementNote: 'The selected field supplies a waypoint for the collective encounter. Component depths remain unspecified.',
  },
  {
    destinationId: "galaxy:g23", kind: 'extended', waypoint: {
      subject: "NGC 5194 Whirlpool primary",
      sightline: { raDeg: 202.469575, decDeg: 47.195258, frame: 'icrs', epoch: 'J2000',
        reference: 'https://github.com/mattiaverga/OpenNGC/blob/master/database_files/NGC.csv' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 8.34, unit: 'Mpc' },
        measurementInterval: { lower: { value: 8.04, unit: 'Mpc' }, upper: { value: 8.65, unit: 'Mpc' } },
        provenance: { reference: 'https://edd.ifa.hawaii.edu/catalogs/', measuredFor: "PGC 47404 (TRGB and Type II supernovae)" },
      },
    },
    associatedObjects: ["NGC 5195"], dimensions: [],
    placementNote: 'The selected field supplies a waypoint for the collective encounter. Component depths remain unspecified.',
  },
  {
    destinationId: "l-v15-ngc4490", kind: 'extended', waypoint: {
      subject: "NGC 4490 Cocoon primary",
      sightline: { raDeg: 187.651, decDeg: 41.643889, frame: 'icrs', epoch: 'J2000',
        reference: 'https://github.com/mattiaverga/OpenNGC/blob/master/database_files/NGC.csv' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 6.92, unit: 'Mpc' },
        measurementInterval: { lower: { value: 6.22, unit: 'Mpc' }, upper: { value: 7.69, unit: 'Mpc' } },
        provenance: { reference: 'https://edd.ifa.hawaii.edu/catalogs/', measuredFor: "PGC 41333 (TRGB)" },
      },
    },
    associatedObjects: ["NGC 4485"], dimensions: [],
    placementNote: 'The selected field supplies a waypoint for the collective encounter. Component depths remain unspecified.',
  },
  {
    destinationId: "l-v14-ngc6240", kind: 'extended', waypoint: {
      subject: "NGC 6240 catalogue field",
      sightline: { raDeg: 253.245292, decDeg: 2.400917, frame: 'icrs', epoch: 'J2000',
        reference: 'https://github.com/mattiaverga/OpenNGC/blob/master/database_files/NGC.csv' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 90.9, unit: 'Mpc' },
        measurementInterval: { lower: { value: 82.5, unit: 'Mpc' }, upper: { value: 100, unit: 'Mpc' } },
        provenance: { reference: 'https://edd.ifa.hawaii.edu/catalogs/', measuredFor: "PGC 59186 (Type Ia supernovae)" },
      },
    },
    associatedObjects: ["Northern and southern active nuclei"], dimensions: [],
    placementNote: 'The selected field supplies a waypoint for the collective encounter. Component depths remain unspecified.',
  },
  {
    destinationId: "l-v17-threec75", kind: 'extended', waypoint: {
      subject: "3C 75 grouped radio-core catalogue pointing", sightline: { raDeg: 44.4235, decDeg: 6.024444, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=3C+75" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'proxy', redshift: 0.02315, peculiarVelocityKmS: 300,
        provenance: { reference: "https://www.aanda.org/articles/aa/pdf/2003/48/aa4083.pdf", measuredFor: "3C 75 grouped radio-core catalogue pointing" },
      },
    },
    associatedObjects: ["NGC 1128 northern core","NGC 1128 southern core","Four radio jets"], dimensions: [],
    placementNote: "The reported system distance or selected member defines this waypoint. Individual line-of-sight depths remain unassigned.",
  },
  {
    destinationId: "l-v15-ngc4676", kind: 'extended', waypoint: {
      subject: "NGC 4676A (Mice northwestern galaxy)", sightline: { raDeg: 191.542125, decDeg: 30.731917, frame: 'icrs', epoch: 'J2000',
        reference: "https://github.com/mattiaverga/OpenNGC/blob/master/database_files/NGC.csv" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'direct', redshift: 0.02206, peculiarVelocityKmS: 300,
        provenance: { reference: "https://doi.org/10.1051/0004-6361/201321624", measuredFor: "NGC 4676A (Mice northwestern galaxy)" },
      },
    },
    associatedObjects: ["NGC 4676B southeastern galaxy"], dimensions: [],
    placementNote: "The reported system distance or selected member defines this waypoint. Individual line-of-sight depths remain unassigned.",
  },
  {
    destinationId: "l-v16-penguin-egg", kind: 'extended', waypoint: {
      subject: "NGC 2936 (Penguin) nucleus", sightline: { raDeg: 144.433958, decDeg: 2.760806, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=NGC+2936" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'direct', redshift: 0.02331, uncertainty: 0.00013, peculiarVelocityKmS: 300,
        provenance: { reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=NGC+2936", measuredFor: "NGC 2936 (Penguin) nucleus" },
      },
    },
    associatedObjects: ["NGC 2937 (Egg) elliptical galaxy"], dimensions: [],
    placementNote: "The reported system distance or selected member defines this waypoint. Individual line-of-sight depths remain unassigned.",
  },
  {
    destinationId: "l-v14-ngc5291", kind: 'extended', waypoint: {
      subject: "NGC 5291 primary galaxy", sightline: { raDeg: 206.852, decDeg: -30.407, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=NGC+5291" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'direct', redshift: 0.014645, peculiarVelocityKmS: 300,
        provenance: { reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=NGC+5291", measuredFor: "NGC 5291 primary galaxy" },
      },
    },
    associatedObjects: ["Seashell companion","H I ring and tidal dwarf candidates"], dimensions: [],
    placementNote: "The reported system distance or selected member defines this waypoint. Individual line-of-sight depths remain unassigned.",
  },
  {
    destinationId: "l-v15-infinity", kind: 'extended', waypoint: {
      subject: "Infinity Galaxy / Cosmic Owl catalogue field", sightline: { raDeg: 150.059121, decDeg: 2.219908, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=NAME+Infinity+Galaxy" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'proxy', redshift: 1.14,
        provenance: { reference: "https://arxiv.org/abs/2506.10058", measuredFor: "Infinity Galaxy / Cosmic Owl catalogue field" },
      },
    },
    associatedObjects: ["Northern collisional ring","Southern collisional ring","Inter-nuclear emission"], dimensions: [],
    placementNote: "The reported system distance or selected member defines this waypoint. Individual line-of-sight depths remain unassigned.",
  },
  {
    destinationId: "l-v15-ngc3314", kind: 'extended', waypoint: {
      subject: "NGC 3314A foreground galaxy nucleus", sightline: { raDeg: 159.303542, decDeg: -27.683944, frame: 'icrs', epoch: 'J2000',
        reference: "https://github.com/mattiaverga/OpenNGC/blob/master/database_files/NGC.csv" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'heliocentric',
        association: 'direct', redshift: 0.00945654209886761, uncertainty: 0.00005003461427972281, peculiarVelocityKmS: 300,
        provenance: { reference: "https://doi.org/10.1086/131503", measuredFor: "NGC 3314A foreground galaxy nucleus" },
      },
    },
    associatedObjects: ["NGC 3314B background spiral"], dimensions: [],
    placementNote: "The foreground disk is the waypoint. NGC 3314B has a separately observed cz of 4641 ± 6 km/s; the velocity difference does not precisely establish their separation.",
  },
  {
    destinationId: "galaxy:g55", kind: 'single', target: {
      subject: "Cartwheel (MCG-06-02-022a) nucleus", sightline: { raDeg: 9.421305, decDeg: -33.716254, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=Cartwheel" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.029764, uncertainty: 0.000761, peculiarVelocityKmS: 300,
        provenance: { reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=Cartwheel", measuredFor: "Cartwheel (MCG-06-02-022a) nucleus" },
      },
    },
  },
  {
    destinationId: "l-v14-ugc3697", kind: 'single', target: {
      subject: "UGC 3697 Integral Sign Galaxy", sightline: { raDeg: 107.83875, decDeg: 71.835, frame: 'icrs', epoch: 'J2000', reference: "https://arxiv.org/abs/astro-ph/0412391" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.01046390566636603, peculiarVelocityKmS: 300,
        provenance: { reference: "https://arxiv.org/abs/astro-ph/0412391", measuredFor: "UGC 3697 Integral Sign Galaxy" },
      },
    },
  },
];
