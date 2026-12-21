import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';

export const REACH_DEEP_TRANSIENTS: readonly ReachAstronomicalDistance[] = [
  {
    destinationId: "l-v14-at2022tsd", kind: 'single', target: {
      subject: "AT2022tsd optical transient",
      sightline: { raDeg: 50.0452625, decDeg: 8.74878611, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=AT+2022tsd" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.2564, uncertainty: 0.0003,
        provenance: { reference: "https://arxiv.org/abs/2311.10195", measuredFor: "AT2022tsd host narrow emission lines" },
      },
    },
  },
  {
    destinationId: "l-v16-3c279", kind: 'single', target: {
      subject: "3C 279 compact radio core",
      sightline: { raDeg: 194.046527415, decDeg: -5.789312542, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=3C%20279" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.5354184, uncertainty: 0.0005,
        provenance: { reference: "https://arxiv.org/abs/2207.12432", measuredFor: "3C 279 compact radio core" },
      },
    },
  },
  {
    destinationId: "l-v14-3c273", kind: 'single', target: {
      subject: "3C 273 quasar nucleus",
      sightline: { raDeg: 187.277916, decDeg: 2.052388, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=3C%20273" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.1575675, uncertainty: 0.0005,
        provenance: { reference: "https://arxiv.org/abs/2207.12432", measuredFor: "3C 273 quasar nucleus" },
      },
    },
  },
  {
    destinationId: "l-v16-at2019qiz", kind: 'single', target: {
      subject: "AT2019qiz optical transient",
      sightline: { raDeg: 71.657833, decDeg: -10.226367, frame: 'icrs', epoch: 'J2000', reference: "https://www.wis-tns.org/object/2019qiz" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.01513, peculiarVelocityKmS: 300,
        provenance: { reference: "https://academic.oup.com/mnras/article/499/1/482/5920142", measuredFor: "2MASX J04463790-1013349 absorption lines" },
      },
    },
  },
  {
    destinationId: "l-v15-at2018cow", kind: 'single', target: {
      subject: "AT2018cow optical transient",
      sightline: { raDeg: 244.001058, decDeg: 22.268083, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=SN%202018cow" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.0141, peculiarVelocityKmS: 300,
        provenance: { reference: "https://doi.org/10.1093/MNRAS/STY3420", measuredFor: "CGCG 137-068 host recession" },
      },
    },
  },
  {
    destinationId: "l-v14-gw170817", kind: 'single', target: {
      subject: "AT2017gfo optical counterpart of GW170817",
      sightline: { raDeg: 197.450341598, decDeg: -23.3814675445, frame: 'icrs', epoch: 'J2000', reference: "https://www.wis-tns.org/object/2017gfo" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 40.7, unit: 'Mpc' },
        measurementInterval: { lower: { value: 38.34, unit: 'Mpc' }, upper: { value: 43.06, unit: 'Mpc' } },
        provenance: { reference: "https://arxiv.org/abs/1801.06080", measuredFor: "NGC 4993 surface brightness fluctuations" },
      },
    },
  },
];
