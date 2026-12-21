import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';
import { REACH_GALAXY_MEMBER_CATALOGUE, reachGalaxyMemberDistanceRows, reachGalaxyMemberStatus } from './ReachGalaxyMemberCatalogue';
import { reachScientificCatalogue } from './ReachPilotAstronomy';
import { V18_SIGHTLINES } from './ReachV18Batch1';
import { REACH_V18_BATCH1 } from './ReachV18Batch1Flag';

type ExtendedRecord = Extract<ReachAstronomicalDistance, { kind: 'extended' }>;
type Observation = Extract<ExtendedRecord['waypoint']['observation'], { kind: 'measured-distance' }>;

type Placement = Readonly<{
  id: string;
  subject: string;
  raDeg: number;
  decDeg: number;
  directionSource: string;
  pc: number;
  interval?: readonly [number, number];
  method: Observation['method'];
  association: Observation['association'];
  measuredFor: string;
  distanceSource: string;
  placementNote: string;
}>;

const placements: readonly Placement[] = [
  {
    id: 'l-pleiades', subject: 'Pleiades catalogue cluster centre',
    raDeg: 56.60083333333, decDeg: 24.11388888889,
    directionSource: 'https://simbad.harvard.edu/simbad/sim-id?Ident=Cl+Melotte+22', pc: 136.2, interval: [135, 137.4],
    method: 'parallax', association: 'direct', measuredFor: 'Pleiades VLBI stellar sample',
    distanceSource: 'https://arxiv.org/abs/1408.6544',
    placementNote: 'Member distances vary. The catalogue pointing and cluster mean provide an ensemble waypoint.',
  },
  {
    id: 'l-v17-barnard68', subject: 'Barnard 68 ESO extinction field',
    raDeg: 260.65929166667, decDeg: -23.82616388889,
    directionSource: 'https://www.eso.org/public/images/eso0102a/', pc: 125,
    method: 'other', association: 'proxy', measuredFor: 'Ophiuchus association distance',
    distanceSource: 'https://doi.org/10.1086/444619',
    placementNote: 'The 6.83 arcmin square is the observed field. Association distance is provisional. Cloud depth remains unresolved.',
  },
  {
    id: 'l-helix', subject: 'Helix central white dwarf WD 2226-210',
    raDeg: 337.41060583333, decDeg: -20.83715194444,
    directionSource: 'https://doi.org/10.1038/s41586-026-10724-z', pc: 198.6, interval: [196.8, 200.2],
    method: 'parallax', association: 'direct', measuredFor: 'Helix central star Gaia distance',
    distanceSource: 'https://doi.org/10.1038/s41586-026-10724-z',
    placementNote: 'The ionizing white dwarf sets the waypoint. The main rings, halo and outer shocks have separate footprints and depths. HST measured 216 +14/-12 pc.',
  },
  {
    id: 'l-m27', subject: 'Dumbbell central star optical pointing',
    raDeg: 299.90151291667, decDeg: 22.72119777778,
    directionSource: 'https://simbad.u-strasbg.fr/simbad/sim-basic?Ident=M+27', pc: 389.1, interval: [383.5, 394.8],
    method: 'parallax', association: 'direct', measuredFor: 'Dumbbell central star Gaia EDR3 parallax',
    distanceSource: 'https://doi.org/10.1051/0004-6361/202039657',
    placementNote: 'Gaia inverse-parallax interval propagates the random term. HST 405 +28/-25 pc is consistent. Bright lobes and fainter halo have different extents.',
  },
  {
    id: 'l-m42', subject: 'M42 bright Orion Nebula field',
    raDeg: 83.82010000000, decDeg: -5.38760000000,
    directionSource: 'https://simbad.harvard.edu/simbad/sim-id?Ident=M+42', pc: 414,
    method: 'parallax', association: 'proxy', measuredFor: 'Orion Nebula Cluster VLBI stars',
    distanceSource: 'https://doi.org/10.1051/0004-6361:20078247',
    placementNote: 'The 414 +/- 7 pc cluster scale represents the ionized field. The Trapezium illuminates gas on the near surface of Orion A. Gas depth is unresolved.',
  },
  {
    id: 'l-v17-radcliffe', subject: 'Perseus cloud at the NGC 1333 field',
    raDeg: 52.29708333333, decDeg: 31.32111111111,
    directionSource: 'https://simbad.harvard.edu/simbad/sim-id?Ident=NGC+1333', pc: 293,
    method: 'parallax', association: 'proxy', measuredFor: 'NGC 1333 Gaia young-star mean',
    distanceSource: 'https://arxiv.org/abs/1808.03499',
    placementNote: 'Perseus is a named member of the roughly 2.7 kpc wave. The member-field proxy uses the 293 +/- 22 pc result. It defines a waypoint on the chain. Geometry varies across the wave.',
  },
  {
    id: 'l-m57', subject: 'Ring Nebula central star optical pointing',
    raDeg: 283.39623708333, decDeg: 33.02913388889,
    directionSource: 'https://simbad.u-strasbg.fr/simbad/sim-basic?Ident=M+57', pc: 787.6, interval: [761.4, 815.8],
    method: 'parallax', association: 'direct', measuredFor: 'Ring Nebula central star Gaia EDR3 parallax',
    distanceSource: 'https://doi.org/10.1051/0004-6361/202039657',
    placementNote: 'The central star supplies the pointing and parallax. The bright ring, halo and polar emission have separate shapes. Interval reflects the reported random parallax error.',
  },
  {
    id: 'l-m8', subject: 'M8 Lagoon Nebula catalogue field',
    raDeg: 270.90416666667, decDeg: -24.38666666667,
    directionSource: 'https://simbad.harvard.edu/simbad/sim-id?Ident=M+8', pc: 1272,
    method: 'parallax', association: 'proxy', measuredFor: 'Lagoon star-forming region dust distance',
    distanceSource: 'https://doi.org/10.1051/0004-6361/201936145',
    placementNote: 'A sightline through the observed emission field at the associated dust scale. Ionizing stars, dust lanes and molecular gas occupy different parts of the region.',
  },
  {
    id: 'l-m16', subject: 'M16 Eagle Nebula catalogue field',
    raDeg: 274.68800000000, decDeg: -13.79200000000,
    directionSource: 'https://simbad.harvard.edu/simbad/sim-id?Ident=M+16', pc: 1706,
    method: 'parallax', association: 'proxy', measuredFor: 'NGC 6611 Gaia member ensemble',
    distanceSource: 'https://arxiv.org/abs/2207.08452',
    placementNote: 'The measured 1706 +/- 7 pc refers to the NGC 6611 member mean. It is used provisionally for the surrounding ionized field. The pillars and gas have unresolved depth.',
  },
  {
    id: 'l-carina', subject: 'NGC 3372 Carina Nebula catalogue field',
    raDeg: 161.28554166667, decDeg: -59.86669444444,
    directionSource: 'https://simbad.harvard.edu/simbad/sim-id?Ident=NGC+3372', pc: 2350,
    method: 'parallax', association: 'proxy', measuredFor: 'Carina complex Gaia EDR3 cluster scale',
    distanceSource: 'https://arxiv.org/abs/2201.09097',
    placementNote: 'The field represents the Carina complex. Gaia cluster estimates of 2.34 and 2.36 kpc motivate the nominal radius. Eta Carinae retains a distinct accepted stellar anchor.',
  },
  {
    id: 'l-omegacen', subject: 'Omega Centauri stellar cluster centre',
    raDeg: 201.69683333333, decDeg: -47.47956944444,
    directionSource: 'https://cdsarc.cds.unistra.fr/viz-bin/ReadMe/J/ApJ/958/8?format=html&tex=true', pc: 5430, interval: [5380, 5480],
    method: 'other', association: 'direct', measuredFor: 'Omega Centauri combined distance estimate',
    distanceSource: 'https://doi.org/10.1093/mnras/stab1474',
    placementNote: 'The projected stellar centre and ensemble distance define the navigation point. Stars occupy a finite depth and the core centre can depend on the tracer.',
  },
  {
    id: 'sgra', subject: 'Sagittarius A* radio core',
    raDeg: 266.41681708333, decDeg: -29.00782444444,
    directionSource: 'https://simbad.u-strasbg.fr/simbad/sim-id?Ident=SGR+A%2A', pc: 8178, interval: [8152, 8204],
    method: 'other', association: 'direct', measuredFor: 'GRAVITY S2 geometric distance',
    distanceSource: 'https://arxiv.org/abs/1904.05721',
    placementNote: 'The S2 fit provides 13 pc statistical and 22 pc systematic error. The displayed 26 pc interval combines them in quadrature. The radio core fixes the observed direction.',
  },
  {
    id: 'l-v17-radioarc', subject: 'Galactic Centre Radio Arc catalogue field',
    raDeg: 266.57041666667, decDeg: -28.81444444444,
    directionSource: 'https://simbad.idia.ac.za/simbad/sim-ref?bibcode=2008ApJS..177..255L', pc: 8178,
    method: 'other', association: 'proxy', measuredFor: 'GRAVITY Galactic Centre scale',
    distanceSource: 'https://arxiv.org/abs/1904.05721',
    placementNote: 'The catalogue field represents the Radio Arc bundle. Its adopted Galactic Centre scale leaves the projected filaments\' individual depths unresolved.',
  },
  {
    id: 'galaxy:g0', subject: 'Milky Way central field at Sagittarius A*',
    raDeg: 266.41681708333, decDeg: -29.00782444444,
    directionSource: 'https://simbad.u-strasbg.fr/simbad/sim-id?Ident=SGR+A%2A', pc: 8178,
    method: 'other', association: 'proxy', measuredFor: 'GRAVITY S2 geometric distance to Sagittarius A*',
    distanceSource: 'https://arxiv.org/abs/1904.05721',
    placementNote: 'The central field shares Sagittarius A*\'s location. The Galaxy surrounds Earth and has no single Earth-to-structure distance.',
  },
  {
    id: 'l-30dor', subject: '30 Doradus Hubble optical field',
    raDeg: 84.59316666667, decDeg: -69.12160000000,
    directionSource: 'https://esahubble.org/images/heic1402b/', pc: 49590,
    method: 'eclipsing-binary', association: 'proxy', measuredFor: 'LMC detached eclipsing binary host mean',
    distanceSource: 'https://doi.org/10.1038/s41586-019-0999-4',
    placementNote: 'The 11.72 by 8.71 arcmin Hubble field represents part of the ionized complex at the LMC mean. Its depth is unresolved. R136a1 retains its own stellar waypoint.',
  },
  {
    id: 'l-v12-n44', subject: 'N44 Hubble central shell field',
    raDeg: 80.57808333333, decDeg: -67.93703055556,
    directionSource: 'https://esahubble.org/images/potm2608a/', pc: 49590,
    method: 'eclipsing-binary', association: 'proxy', measuredFor: 'LMC detached eclipsing binary host mean',
    distanceSource: 'https://doi.org/10.1038/s41586-019-0999-4',
    placementNote: 'The 9.63 by 7.66 arcmin Hubble field encloses the main shell. The field centre is an observed pointing. The different bubbles and gas layers have unresolved depths.',
  },
  {
    id: 'l-ngc346', subject: 'NGC 346 Sc-1 core field',
    raDeg: 14.77166666667, decDeg: -72.17444444444,
    directionSource: 'https://arxiv.org/abs/astro-ph/0609330', pc: 62440,
    method: 'eclipsing-binary', association: 'proxy', measuredFor: 'SMC detached eclipsing binary host mean',
    distanceSource: 'https://arxiv.org/abs/2010.08754',
    placementNote: 'The observed core is subcluster Sc-1. The extended ionized gas and other subclusters span the field. Their three-dimensional distribution remains unresolved.',
  },
  {
    id: 'l-ngc602', subject: 'NGC 602 JWST target field',
    raDeg: 22.37067916667, decDeg: -73.56161666667,
    directionSource: 'https://www.stsci.edu/jwst-program-info/download/jwst/pdf/2662/', pc: 62440,
    method: 'eclipsing-binary', association: 'proxy', measuredFor: 'SMC detached eclipsing binary host mean',
    distanceSource: 'https://arxiv.org/abs/2010.08754',
    placementNote: 'The JWST program 2662 target field represents the young cluster and its ionized cavity. SMC Wing membership does not resolve differential depth.',
  },
  {
    id: 'l-ngc206', subject: 'NGC 206 observed stellar cloud field',
    raDeg: 10.14083333333, decDeg: 40.73944444444,
    directionSource: 'https://simbad.idia.ac.za/simbad/sim-ref?bibcode=1994A%26AS..108..395A&simbo=on', pc: 780000,
    method: 'standard-candle', association: 'proxy', measuredFor: 'M31 multi-indicator host scale',
    distanceSource: 'https://arxiv.org/abs/1405.2124',
    placementNote: 'The catalogue field and alternative photometric apertures select different points in the same association. M31 host scale leaves depth unresolved.',
  },
  {
    id: 'l-ngc604', subject: 'NGC 604 Hubble ionized field',
    raDeg: 23.63708333333, decDeg: 30.78499444444,
    directionSource: 'https://esahubble.org/images/heic1901b/', pc: 859000,
    method: 'standard-candle', association: 'proxy', measuredFor: 'M33 PHATTER nominal host radius',
    distanceSource: 'https://doi.org/10.3847/1538-4357/ac7568',
    placementNote: 'The 1.29 by 1.20 arcmin Hubble pointing samples the complex, which contains several ionizing stars and cavities. The M33 host distance gives no signed displacement through the disc.',
  },
  {
    id: 'l-v12-ngc5253', subject: 'NGC 5253 dominant 7 mm supernebula core',
    raDeg: 204.98317958333, decDeg: -31.64010777778,
    directionSource: 'https://doi.org/10.3847/1538-4357/ab8f94', pc: 3600000,
    method: 'standard-candle', association: 'proxy', measuredFor: 'NGC 5253 host TRGB distance',
    distanceSource: 'https://doi.org/10.1086/386540',
    placementNote: 'The radio core is measured independently of CO D1 and the nearby optical clusters. The 3.6 +/- 0.2 Mpc host TRGB scale is provisional for this core. The core\'s 0.10 by 0.05 arcsec angular size describes radio emission.',
  },
  {
    id: 'l-v13-mrk71', subject: 'Mrk 71 ionized field spanning knots A and B',
    raDeg: 112.17833333333, decDeg: 69.18916666667,
    directionSource: 'https://simbad.u-strasbg.fr/simbad/sim-basic?Ident=Mrk+71', pc: 3440000,
    method: 'standard-candle', association: 'proxy', measuredFor: 'NGC 2366 Cepheid host distance',
    distanceSource: 'https://doi.org/10.1086/422431',
    placementNote: 'The ionized field represents two distinct knots. It belongs to NGC 2366. The independent host distance leaves the knot depths unresolved.',
  },
];

const parsecs = (value: number) => ({ value, unit: 'pc' } as const);
const records: ExtendedRecord[] = placements.map(placement => ({
  destinationId: placement.id,
  kind: 'extended',
  waypoint: {
    subject: placement.subject,
    sightline: {
      raDeg: placement.raDeg, decDeg: placement.decDeg,
      frame: 'icrs', epoch: 'J2000', reference: placement.directionSource,
    },
    observation: {
      kind: 'measured-distance', frame: 'barycentric', method: placement.method,
      association: placement.association, distance: parsecs(placement.pc),
      ...(placement.interval && {
        measurementInterval: { lower: parsecs(placement.interval[0]), upper: parsecs(placement.interval[1]) },
      }),
      provenance: { reference: placement.distanceSource, measuredFor: placement.measuredFor },
    },
  },
  dimensions: [],
  placementNote: placement.placementNote,
}));

const crab = REACH_GALAXY_MEMBER_CATALOGUE.get('l-crabpsr')?.record;
if (crab?.kind !== 'single') throw new Error('Crab Nebula needs the accepted Crab Pulsar sightline');
records.push({
  destinationId: 'l-m1',
  kind: 'extended',
  waypoint: { ...crab.target, subject: 'Crab Nebula inner field at the Crab Pulsar' },
  dimensions: [],
  associatedObjects: ['Crab Pulsar', 'Pulsar wind nebula', 'Supernova ejecta'],
  placementNote: 'The pulsar supplies a shared waypoint. The optical filaments and the wind nebula have finite extent.',
});

const extended = reachScientificCatalogue(records);
export const REACH_EXTENDED_CATALOGUE = new Map([...REACH_GALAXY_MEMBER_CATALOGUE, ...extended]);
if (REACH_EXTENDED_CATALOGUE.size !== REACH_GALAXY_MEMBER_CATALOGUE.size + records.length)
  throw new Error('Extended-structure waypoints overlap existing catalogue anchors');

export function reachExtendedStatus(id: string) {
  const entry = extended.get(id);
  return entry ? (entry.anchor.distance.observation.association === 'proxy' ? 'provisional' : 'calibrated')
    : reachGalaxyMemberStatus(id);
}

const kpcFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const format = (pc: number) => pc < 1000 ? pc + ' pc' : kpcFormat.format(pc / 1000) + ' kpc';
const rowsById = new Map(records.map(({ destinationId, waypoint }) => {
  const observed = waypoint.observation;
  if (observed.kind !== 'measured-distance') throw new Error('Expected local distance');
  const toPc = observed.distance.unit === 'kpc' ? 1000 : 1;
  const suffix = observed.association === 'proxy' ? ' (provisional proxy)' : '';
  const rows: [string, string][] = [
    ['Navigation distance', 'About ' + format(observed.distance.value * toPc) + suffix],
    ['Representative waypoint', waypoint.subject],
  ];
  if (observed.measurementInterval) {
    const { lower, upper } = observed.measurementInterval;
    rows.push(['Measurement interval', format(lower.value * toPc) + ' to ' + format(upper.value * toPc)]);
  }
  return [destinationId, Object.freeze(rows.map(row => Object.freeze(row)))] as const;
}));

export function reachExtendedDistanceRows(id: string): readonly (readonly [string, string])[] | undefined {
  return rowsById.get(id) ?? reachGalaxyMemberDistanceRows(id);
}

const llPegasi = reachScientificCatalogue([{
  destinationId: 'l-v17-llpegasi', kind: 'extended',
  waypoint: {
    subject: 'LL Pegasi carbon star at the centre of the spiral field',
    sightline: { raDeg: 349.8025, decDeg: 17.19253611111111, frame: 'icrs', epoch: 'J2000',
      reference: 'https://pureadmin.qub.ac.uk/ws/files/645928241/awwww.pdf#page=4' },
    observation: {
      kind: 'measured-distance', method: 'parallax', frame: 'barycentric', association: 'proxy',
      distance: parsecs(1220), measurementInterval: { lower: parsecs(1160), upper: parsecs(1290) },
      provenance: { reference: 'https://doi.org/10.1051/0004-6361/202243670', measuredFor: 'AFGL 3068 carbon star' },
    },
  },
  dimensions: [], placementNote: 'The stellar distance supplies the depth of a representative anchor. Spiral material spans a range of depths.',
}]);
const batch1 = reachScientificCatalogue(!REACH_V18_BATCH1 ? [] : V18_SIGHTLINES.map(star => ({
  destinationId: star.id, kind: 'single' as const,
  target: {
    subject: star.subject,
    sightline: { raDeg: star.raDeg, decDeg: star.decDeg, frame: 'icrs' as const, epoch: 'J2000' as const, reference: star.source },
    observation: {
      kind: 'measured-distance' as const, method: 'parallax' as const, frame: 'barycentric' as const, association: 'direct' as const,
      distance: parsecs(star.distancePc),
      measurementInterval: { lower: parsecs(star.distancePc - star.errorPc), upper: parsecs(star.distancePc + star.errorPc) },
      provenance: { reference: star.source, measuredFor: star.subject },
    },
  },
})));
export const REACH_CONSOLIDATED_CATALOGUE = new Map([...REACH_EXTENDED_CATALOGUE, ...llPegasi, ...batch1]);

export function reachConsolidatedDistanceRows(id: string): readonly (readonly [string, string])[] | undefined {
  if (id === 'l-ngc346') return [['Waypoint', 'NGC 346 central subcluster Sc-1'],
    ['SMC host distance', '62.44 ± 0.47 (stat.) ± 0.81 (sys.) kpc'],
    ['Member depth', 'Unresolved']];
  const star = batch1.has(id) ? V18_SIGHTLINES.find(row => row.id === id) : undefined;
  if (star) return [['Distance', `${(star.distancePc * 3.261564).toFixed(1)} ± ${(star.errorPc * 3.261564).toFixed(star.errorPc < .05 ? 2 : 1)} light-years`]];
  return llPegasi.has(id) ? [['Representative waypoint', 'LL Pegasi carbon star'],
    ['Host star distance', '1.22 kpc (+0.07 / -0.06)'], ['Source', 'Gaia DR3, Andriantsaralaza et al. (2022)'],
    ['Spiral depth', 'Unresolved']] : reachExtendedDistanceRows(id);
}
