import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';

const virgo = 'https://arxiv.org/abs/astro-ph/0702510';
const circinus = 'https://academic.oup.com/mnras/article/478/2/1611/4898085';
const wallaby = 'https://doi.org/10.1093/mnras/staf1443';
const taffy = 'https://doi.org/10.1088/0004-637X/812/2/118';

export const REACH_REPRESENTATIVE_WAYPOINTS: readonly ReachAstronomicalDistance[] = [
  {
    destinationId: 'l-v13-circinusmasers', kind: 'extended', waypoint: {
      subject: 'Circinus nuclear water-maser field',
      sightline: { raDeg: 213.29146, decDeg: -65.33922, frame: 'icrs', epoch: 'J2000',
        reference: 'https://simbad.harvard.edu/simbad/sim-id?Ident=NAME+CIRCINUS+galaxy' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 4.2, unit: 'Mpc' },
        measurementInterval: { lower: { value: 3.4, unit: 'Mpc' }, upper: { value: 5, unit: 'Mpc' } },
        provenance: { reference: circinus, measuredFor: 'Circinus galaxy (empirical host estimate)' },
      },
    },
    dimensions: [], associatedObjects: ['Warped nuclear maser disk', 'Maser outflow'],
    placementNote: 'LVHIS adopts Freeman et al. (1977). Published Tully-Fisher estimates include 2.82 +/- 0.28 and 4.2 Mpc. The nuclear pointing supplies direction and the host supplies depth.',
  },
  {
    destinationId: 'l-v13-ngc4522', kind: 'extended', waypoint: {
      subject: 'NGC 4522 galaxy nucleus',
      sightline: { raDeg: 188.415458, decDeg: 9.175028, frame: 'icrs', epoch: 'J2000',
        reference: 'https://doi.org/10.1088/0004-6256/147/3/63' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 16.5, unit: 'Mpc' },
        provenance: { reference: virgo, measuredFor: 'Virgo cluster mean (member depth unresolved)' },
      },
    },
    dimensions: [], associatedObjects: ['Ram-pressure stripped gas'],
    placementNote: 'The Virgo mean has a 1.1 Mpc common scale systematic. Member depth is unresolved. Stein et al. list a NED estimate of 16.8 +/- 1.3 Mpc.',
  },
  {
    destinationId: 'l-markarian-chain', kind: 'extended', waypoint: {
      subject: 'M86 (NGC 4406), western chain member',
      sightline: { raDeg: 186.5492, decDeg: 12.9463, frame: 'icrs', epoch: 'J2000',
        reference: 'https://simbad.u-strasbg.fr/simbad/sim-basic?Ident=m86' },
      observation: {
        kind: 'measured-distance', method: 'standard-candle', frame: 'geocentric', association: 'direct',
        distance: { value: 16.9, unit: 'Mpc' },
        measurementInterval: { lower: { value: 16.3, unit: 'Mpc' }, upper: { value: 17.5, unit: 'Mpc' } },
        provenance: { reference: 'https://doi.org/10.3847/1538-4357/adb399', measuredFor: 'M86 JWST TRGB distance' },
      },
    },
    dimensions: [], associatedObjects: ['M84 (NGC 4374)', 'The Eyes (NGC 4435 and NGC 4438)'],
    placementNote: 'M86 represents the bright western pair in the field. Each member has its own depth. M86 has a direct TRGB distance. An earlier SBF-based estimate is 17.1 Mpc.',
  },
  {
    destinationId: 'l-v12-ngc4532', kind: 'extended', waypoint: {
      subject: 'WALLABY H I centre of the NGC 4532 / DDO 137 pair',
      sightline: { raDeg: 188.6, decDeg: 6.419722, frame: 'icrs', epoch: 'J2000', reference: wallaby },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 13.8, unit: 'Mpc' },
        provenance: { reference: wallaby, measuredFor: 'Mean NGC 4532 Tully-Fisher distance adopted for the pair' },
      },
    },
    dimensions: [{
      kind: 'physical-extent', subject: 'Projected ALFALFA H I extension',
      distance: { value: 500, unit: 'kpc' },
      provenance: { reference: 'https://doi.org/10.1086/591124',
        measuredFor: 'ALFALFA H I tail with the original 16.7 Mpc assumption' },
    }],
    associatedObjects: ['NGC 4532', 'DDO 137', 'Southwestern H I tail'],
    placementNote: 'The 13.8 Mpc mean combines 20 Tully-Fisher estimates for NGC 4532. The older ALFALFA scale is an assumed 16.7 Mpc. Its 500 kpc tail is a projected extent in that scale and a separate quantity from the waypoint distance.',
  },
  {
    destinationId: 'galaxy:g56', kind: 'extended', waypoint: {
      subject: 'NGC 7319 nucleus in the interacting group',
      sightline: { raDeg: 339.015008, decDeg: 33.975883, frame: 'icrs', epoch: 'J2000',
        reference: 'https://simbad.idia.ac.za/simbad/sim-ref?bibcode=2014MNRAS.442..495R&simbo=on' },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.022507, uncertainty: 0.000012, peculiarVelocityKmS: 300,
        provenance: { reference: 'https://arxiv.org/abs/2601.15384', measuredFor: 'NGC 7319 (NED redshift in Table 1)' },
      },
    },
    dimensions: [], associatedObjects: ['Interacting NGC 7317, NGC 7318A and NGC 7318B',
      'Foreground NGC 7320 (z=0.002585)'],
    placementNote: 'The compact-group nucleus represents the interacting system. NGC 7320 is a distinct foreground projection. Group recession differences include peculiar motions.',
  },
  {
    destinationId: 'l-v15-am0644', kind: 'extended', waypoint: {
      subject: 'AM 0644-741 off-centre galaxy nucleus',
      sightline: { raDeg: 100.775285, decDeg: -74.236287, frame: 'icrs', epoch: 'J2000',
        reference: 'https://simbad.u-strasbg.fr/simbad/sim-basic?Ident=AM+0644-741' },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.02203, uncertainty: 0.00009, peculiarVelocityKmS: 300,
        provenance: { reference: 'https://doi.org/10.1093/mnras/stae570', measuredFor: 'AM 0644-741 systemic redshift (Table 1)' },
      },
    },
    dimensions: [], placementNote: 'The nucleus lies north of the ring centre. The paper adopts 98.6 Mpc under a different cosmology.',
  },
  {
    destinationId: 'l-ngc4650a', kind: 'extended', waypoint: {
      subject: 'NGC 4650A host nucleus',
      sightline: { raDeg: 191.204313, decDeg: -40.714359, frame: 'icrs', epoch: 'J2000',
        reference: 'https://simbad.u-strasbg.fr/simbad/sim-id?Ident=NGC+4650A' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 38.9, unit: 'Mpc' },
        provenance: { reference: 'https://arxiv.org/abs/astro-ph/9406015',
          measuredFor: 'POTENT flow estimate for NGC 4650A (rescaled to H0=70)' },
      },
    },
    dimensions: [], placementNote: 'POTENT gives an equivalent Hubble velocity of 2725 +/- 71 km/s (about 1 Mpc formal radial spread at H0=70). Flow-model systematics remain; a later adopted scale is 43.4 Mpc.',
  },
  {
    destinationId: 'l-v16-taffy', kind: 'extended', waypoint: {
      subject: 'Chandra Taffy Bridge extraction field',
      sightline: { raDeg: 0.41708333, decDeg: 23.49016667, frame: 'icrs', epoch: 'J2000', reference: taffy },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.0146, peculiarVelocityKmS: 300,
        provenance: { reference: 'https://academic.oup.com/view-large/136507195',
          measuredFor: 'UGC 12914 recession, adopted for the bridge' },
      },
    },
    dimensions: [], associatedObjects: ['UGC 12914 (south)', 'UGC 12915 (north)'],
    placementNote: 'The intergalactic bridge is the focus of the encounter. Chandra reports an approximate polygon centre. The systemic recession of the southwestern parent supplies the radial proxy.',
  },
  {
    destinationId: 'l-v15-cloud9', kind: 'extended', waypoint: {
      subject: 'Cloud-9 VLA H I field',
      sightline: { raDeg: 192.963875, decDeg: 40.301517, frame: 'icrs', epoch: 'J2000',
        reference: 'https://science.nasa.gov/asset/hubble/cloud-9-starless-gas-cloud/' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 4.4, unit: 'Mpc' },
        provenance: { reference: 'https://arxiv.org/abs/2508.20157', measuredFor: 'M94 (assumed association)' },
      },
    },
    dimensions: [], placementNote: 'The field matches the radio gas. Similar recession to M94 supports association. The cloud has no independent measured distance.',
  },
  {
    destinationId: 'l-v16-magellanic-stream', kind: 'extended', waypoint: {
      subject: 'Inner trailing H I Stream toward Fairall 9',
      sightline: { raDeg: 20.940667, decDeg: -58.805778, frame: 'icrs', epoch: 'J2000',
        reference: 'https://xmm-tools.cosmos.esa.int/external/xmm_mission_plan/odf_pps/catstrip_ra_00.shtml' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'heliocentric', association: 'proxy',
        distance: { value: 49, unit: 'kpc' },
        provenance: { reference: 'https://academic.oup.com/mnras/article/383/4/1686/1747439',
          measuredFor: 'Geometrodynamical Stream model near Fairall 9' },
      },
    },
    dimensions: [], associatedObjects: ['21 cm gas and UV absorption on the Fairall 9 sightline'],
    placementNote: 'Fairall 9 is the background lamp behind the measured gas. The nearby (l,b)=(295,-58) model sample gives 47.6 kpc Galactocentric and approximately 49 kpc heliocentric. Other Stream models give different scales.',
  },
  {
    destinationId: 'l-v16-virgo-bridge', kind: 'extended', waypoint: {
      subject: 'Mid-bridge H-alpha emission arc in the Kenney et al. field',
      sightline: { raDeg: 186.744, decDeg: 12.973, frame: 'icrs', epoch: 'J2000',
        reference: 'https://doi.org/10.1086/593300' },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 16.5, unit: 'Mpc' },
        provenance: { reference: virgo, measuredFor: 'Virgo cluster mean (filament depth unresolved)' },
      },
    },
    dimensions: [], associatedObjects: ['M86', 'NGC 4438'],
    placementNote: 'Approximate field at half the reported 23 arcmin span along PA 82 degrees east of M86. This represents the reported curved emission arc. Gas depth remains unmeasured.',
  },
  {
    destinationId: 'l-v15-arp194', kind: 'extended', waypoint: {
      subject: 'Arp 194 northern spiral Na (UGC 6945)',
      sightline: { raDeg: 179.47854, decDeg: 36.39272, frame: 'icrs', epoch: 'J2000',
        reference: 'https://simbad.cds.unistra.fr/simbad/sim-id?Ident=SDSS+J115754.85%2B362333.8' },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 10500 / 299792.458, peculiarVelocityKmS: 300,
        provenance: { reference: 'https://doi.org/10.1093/mnras/stw1905',
          measuredFor: 'Arp 194 N-S system recession' },
      },
    },
    dimensions: [], associatedObjects: ['Northern spiral Na', 'Southern galaxy S', 'Projected northern component Nb'],
    placementNote: 'Na represents the spectroscopically linked N-S pair. Nb is separately projected onto Na; its dynamical role is uncertain.',
  },
  {
    destinationId: 'l-v15-rbh1', kind: 'extended', waypoint: {
      subject: 'Hubble RBH-1 wake imaging field',
      sightline: { raDeg: 40.430917, decDeg: -8.346183, frame: 'icrs', epoch: 'J2000',
        reference: 'https://science.nasa.gov/asset/hubble/runaway-black-hole-near-rcp28/' },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.964,
        provenance: { reference: 'https://doi.org/10.3847/2041-8213/acba86',
          measuredFor: 'RBH-1 line-emitting wake and associated galaxy' },
      },
    },
    dimensions: [],
    placementNote: 'NASA publishes the coordinate of the Hubble wake field. This is a representative pointing for the observed feature. The exact bow-shock apex is a different point within that field.',
  },
  {
    destinationId: 'l-v14-quipu', kind: 'extended', waypoint: {
      subject: 'Abell 496 (CLASSIX RXCJ0433.6-1315)',
      sightline: { raDeg: 68.4099, decDeg: -13.2591, frame: 'icrs', epoch: 'J2000',
        reference: 'https://doi.org/10.26093/cds/vizier.36950059' },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.0326, peculiarVelocityKmS: 300,
        provenance: { reference: 'https://doi.org/10.26093/cds/vizier.36950059',
          measuredFor: 'CLASSIX Abell 496 cluster recession' },
      },
    },
    dimensions: [{
      kind: 'physical-extent', subject: 'CLASSIX end-to-end extent',
      distance: { value: 428, unit: 'Mpc' },
      provenance: { reference: 'https://doi.org/10.1051/0004-6361/202453582',
        measuredFor: 'Largest separation of the selected Quipu member clusters' },
    }],
    placementNote: 'Abell 496 is on the main filament near the branch complex south of the equator in the CLASSIX wedge. The displayed chain remains a schematic of the whole survey structure.',
  },
];
