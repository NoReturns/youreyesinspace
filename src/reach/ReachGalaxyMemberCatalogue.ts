import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';
import { reachScientificCatalogue } from './ReachPilotAstronomy';
import { REACH_STELLAR_CATALOGUE, reachStellarDistanceRows, reachStellarStatus } from './ReachStellarCatalogue';

const hostDistances = {
  lmc: { name: 'Large Magellanic Cloud', kpc: 49.59, method: 'eclipsing-binary',
    reference: 'https://doi.org/10.1038/s41586-019-0999-4' },
  smc: { name: 'Small Magellanic Cloud', kpc: 62.44, method: 'eclipsing-binary',
    reference: 'https://doi.org/10.3847/1538-4357/abbb2b' },
  m31: { name: 'Andromeda (M31)', kpc: 780, method: 'standard-candle',
    reference: 'https://doi.org/10.1088/0004-6256/148/1/17' },
  m33: { name: 'Triangulum (M33)', kpc: 859, method: 'standard-candle',
    reference: 'https://doi.org/10.1088/0004-6256/148/1/17' },
  fornax: { name: 'Fornax dwarf spheroidal', kpc: 147, method: 'standard-candle',
    reference: 'https://doi.org/10.1093/mnras/stab2285' },
} as const;

type Member = Readonly<{
  destinationId: string;
  subject: string;
  host: keyof typeof hostDistances;
  raDeg: number;
  decDeg: number;
  directionSource: string;
  memberDistance?: Readonly<{ kpc: number; lower: number; upper: number; reference: string }>;
}>;

const simbad = (name: string) => 'https://simbad.cds.unistra.fr/simbad/sim-id?Ident=' + encodeURIComponent(name);
const members: readonly Member[] = [
  { destinationId: 'star:l15', subject: 'R136a1 stellar sightline', host: 'lmc',
    raDeg: 84.676650, decDeg: -69.100797, directionSource: simbad('BAT99 108') },
  { destinationId: 'l-v14-vfts352', subject: 'VFTS 352 unresolved binary', host: 'lmc',
    raDeg: 84.618567, decDeg: -69.188647, directionSource: simbad('VFTS 352') },
  { destinationId: 'star:l17', subject: 'WOH G64 infrared system sightline', host: 'lmc',
    raDeg: 73.793667, decDeg: -68.341611, directionSource: simbad('WOH G64') },
  { destinationId: 'lmcx1', subject: 'LMC X-1 donor sightline for the binary', host: 'lmc',
    raDeg: 84.911785, decDeg: -69.743203, directionSource: simbad('LMC X-1') },
  { destinationId: 'lmcx3', subject: 'LMC X-3 donor sightline for the binary', host: 'lmc',
    raDeg: 84.735968, decDeg: -64.084255, directionSource: simbad('LMC X-3') },
  { destinationId: 'l-ngc1850', subject: 'NGC 1850 main cluster centre', host: 'lmc',
    raDeg: 77.188292, decDeg: -68.761667, directionSource: 'https://www.aanda.org/articles/aa/pdf/2023/04/aa44798-22.pdf' },
  { destinationId: 'l-v13-hh1177', subject: 'HH 1177 driving young stellar source', host: 'lmc',
    raDeg: 87.259583, decDeg: -70.090278, directionSource: simbad('HH 1177') },
  { destinationId: 'l-v13-smcx1', subject: 'Sk 160 donor sightline for SMC X-1', host: 'smc',
    raDeg: 19.271441, decDeg: -73.443337, directionSource: simbad('Sk 160') },
  { destinationId: 'l-v13-fornax5', subject: 'Fornax 5 cluster centre', host: 'fornax',
    raDeg: 40.588125, decDeg: -34.101306, directionSource: 'https://academic.oup.com/mnras/article-pdf/340/1/175/3908724/340-1-175.pdf',
    memberDistance: { kpc: 141.9, lower: 137.4, upper: 146.5, reference: 'https://doi.org/10.1088/0004-637x/701/2/1323' } },
  { destinationId: 'l-g1', subject: 'Mayall II / G1 cluster centre', host: 'm31',
    raDeg: 8.19375, decDeg: 39.577778, directionSource: 'https://academic.oup.com/mnras/article/442/4/2929/1342655' },
  { destinationId: 'star:l23', subject: "Hubble's historical V1 Cepheid", host: 'm31',
    raDeg: 10.363750, decDeg: 41.169556, directionSource: 'https://www.aavso.org/aavso-alert-notice-422' },
  { destinationId: 'm33x7', subject: 'M33 X-7 compact X-ray sightline for the binary', host: 'm33',
    raDeg: 23.392208, decDeg: 30.536472, directionSource: 'https://simbad.harvard.edu/simbad/sim-id?Ident=NAME%20M33%20X-7' },
];

const kpc = (value: number) => ({ value, unit: 'kpc' } as const);
const records = members.map((member): ReachAstronomicalDistance => {
  const host = hostDistances[member.host];
  const direct = member.memberDistance;
  return {
    destinationId: member.destinationId,
    kind: 'single',
    target: {
      subject: member.subject,
      sightline: { raDeg: member.raDeg, decDeg: member.decDeg, frame: 'icrs',
        epoch: 'J2000', kind: 'representative-centre', reference: member.directionSource },
      observation: {
        kind: 'measured-distance', frame: 'barycentric', method: direct ? 'standard-candle' : host.method,
        association: direct ? 'direct' : 'proxy',
        distance: kpc(direct?.kpc ?? host.kpc),
        ...(direct && { measurementInterval: { lower: kpc(direct.lower), upper: kpc(direct.upper) } }),
        provenance: { reference: direct?.reference ?? host.reference, measuredFor: direct ? member.subject : host.name },
      },
    },
  };
});

const memberCatalogue = reachScientificCatalogue(records);
export const REACH_GALAXY_MEMBER_CATALOGUE = new Map([...REACH_STELLAR_CATALOGUE, ...memberCatalogue]);
if (REACH_GALAXY_MEMBER_CATALOGUE.size !== REACH_STELLAR_CATALOGUE.size + members.length)
  throw new Error('Stage 4D member waypoints overlap existing catalogue anchors');

export function reachGalaxyMemberStatus(id: string) {
  const member = memberCatalogue.get(id);
  if (!member) return reachStellarStatus(id);
  return member.anchor.distance.observation.association === 'direct' ? 'calibrated' : 'provisional';
}

const memberRows = new Map(members.map(member => {
  const host = hostDistances[member.host];
  const direct = member.memberDistance;
  const rows: [string, string][] = [
    ['Navigation distance', direct ? `About ${direct.kpc} kpc` : `About ${host.kpc} kpc (host proxy)`],
    ['Representative waypoint', member.subject],
    direct ? ['Measurement interval', `${direct.lower} to ${direct.upper} kpc`]
      : ['Member depth', `Unresolved within ${host.name}`],
  ];
  return [member.destinationId, Object.freeze(rows.map(row => Object.freeze(row)))] as const;
}));

export function reachGalaxyMemberDistanceRows(id: string): readonly (readonly [string, string])[] | undefined {
  return memberRows.get(id) ?? reachStellarDistanceRows(id);
}
