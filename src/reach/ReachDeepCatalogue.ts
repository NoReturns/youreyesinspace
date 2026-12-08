import { REACH_COSMICFLOWS_GALAXIES } from './ReachCosmicflowsGalaxies';
import { REACH_DEEP_RADIO_GALAXIES } from './ReachDeepRadioGalaxies';
import { REACH_DEEP_STRUCTURES } from './ReachDeepStructures';
import { REACH_DEEP_TRANSIENTS } from './ReachDeepTransients';
import { convertReachDistance, type ReachDistance } from './ReachDistanceUnits';
import { REACH_NEARBY_GALAXIES } from './ReachNearbyGalaxies';
import type { ReachNavigationPoint } from './ReachNavigation';
import { REACH_REPRESENTATIVE_WAYPOINTS } from './ReachRepresentativeWaypoints';
import { REACH_PILOT_CATALOGUE, reachPilotDistanceRows, reachScientificCatalogue } from './ReachPilotAstronomy';

const records = [...REACH_DEEP_TRANSIENTS, ...REACH_DEEP_RADIO_GALAXIES, ...REACH_NEARBY_GALAXIES, ...REACH_COSMICFLOWS_GALAXIES, ...REACH_DEEP_STRUCTURES, ...REACH_REPRESENTATIVE_WAYPOINTS];
const stage4BIds = new Set([
  'l-v14-at2022tsd',
  'l-v16-3c279',
  'l-v14-3c273',
  'l-v16-at2019qiz',
  'l-v15-at2018cow',
  'l-v14-gw170817',
  'l-v15-pictora',
  'l-v16-3c236',
  'l-v14-herculesa',
  'l-hoag',
  'l-tadpole',
  'galaxy:g3',
  'galaxy:g4',
  'galaxy:g36',
  'galaxy:g25',
  'm87star',
  'l-v15-jo206',
  'l-v14-bootes',
  'l-v14-sloan',
  'l-v12-m77',
  'l-v15-leda074886',
  'l-v15-holmberg2x1',
  'l-v12-ic342',
  'galaxy:g55',
  'l-v14-ugc3697',
  'l-v17-threec75',
  'l-v15-ngc4676',
  'l-v16-penguin-egg',
  'l-v14-ngc5291',
  'l-v15-infinity',
  'l-v15-ngc3314',
  'l-sgr-stream',
  'l-sn1987a',
  'l-v13-sn1993j',
  'l-v13-frb20200120e',
  'l-v15-ngc1569',
  'l-v13-ngc4631',
  'l-v15-ic3418',
  'l-v12-m60ucd1',
  'l-v14-df2',
  'galaxy:g54',
  'galaxy:g23',
  'l-v15-ngc4490',
  'l-v14-ngc6240',
  'l-v14-abell3376',
  'l-v14-bullet',
  'l-v17-j1531',
  'l-v15-orc1',
  'l-v14-hannysvoorwerp',
  'galaxy:g5',
  'galaxy:g1',
  'm31star',
  'l-v12-m31nova',
  'l-v13-sn1885a',
  'galaxy:g6',
  'galaxy:g2',
  'l-v13-ngc300ulx1',
  'galaxy:g24',
  'l-v13-m49',
  'galaxy:g22',
  'galaxy:g33',
  'galaxy:g20',
  'l-v16-snr0509',
  'l-v12-n49',
  'l-v13-snr0540',
  'l-v13-e0102',
  'l-v12-wlm',
  'galaxy:g19',
  'l-v13-s26',
  'l-v16-3c321',
  'l-v12-ngc6822',
  'l-v13-ngc185',
  'galaxy:g16',
  'l-v15-ngc55',
  'galaxy:g14',
  'l-v13-ngc247',
  'galaxy:g49',
  'galaxy:g51',
  'galaxy:g17',
  'cenastar',
  'l-v15-ngc4651',
  'l-v13-ngc4550',
  'galaxy:g48',
  'l-v16-ngc4622',
  'l-v12-ngc4625',
  'l-v12-ngc5474',
  'l-v12-ngc4449',
  'l-v15-ngc4214',
  'l-v12-ngc404',
  'l-v12-ngc6946',
  'l-v15-n6946bh1',
  'l-v15-ngc3079',
  'l-v14-ngc1275',
  'l-v14-abell1367',
  'l-v13-circinusmasers',
  'l-v13-ngc4522',
  'l-markarian-chain',
  'l-v12-ngc4532',
  'galaxy:g56',
  'l-v15-am0644',
  'l-ngc4650a',
  'l-v16-taffy',
  'l-v15-cloud9',
  'l-v16-magellanic-stream',
  'l-v16-virgo-bridge',
  'l-v15-arp194',
  'l-v15-rbh1',
  'l-v14-quipu',
]);

const unresolved = new Map<string, string>();

const calibrated = reachScientificCatalogue(records);
export const REACH_DEEP_CATALOGUE = new Map([...REACH_PILOT_CATALOGUE, ...calibrated]);
const provisional = new Set([
  'l-v12-m77', 'l-v15-leda074886', 'l-v12-m60ucd1', 'l-v15-ic3418', 'l-v14-df2', 'l-v14-abell1367',
  'l-v14-bootes', 'l-v15-ngc3314',
  'l-v15-cloud9', 'l-v16-magellanic-stream', 'l-v16-virgo-bridge', 'l-v15-arp194',
  'l-v13-circinusmasers', 'l-v13-ngc4522', 'l-v12-ngc4532', 'l-ngc4650a', 'l-v16-taffy',
]);

export function reachDeepStatus(id: string) {
  if (unresolved.has(id)) return 'unresolved';
  if (provisional.has(id)) return 'provisional';
  if (REACH_DEEP_CATALOGUE.has(id)) return 'calibrated';
  return 'legacy';
}
if (records.length !== stage4BIds.size || records.some(record => !stage4BIds.has(record.destinationId))
  || calibrated.size + REACH_PILOT_CATALOGUE.size !== REACH_DEEP_CATALOGUE.size
  || [...provisional].some(id => !calibrated.has(id))
  || [...unresolved.keys()].some(id => REACH_DEEP_CATALOGUE.has(id))) {
  throw new Error('Stage 4B astronomical records disagree with their registered scope');
}

export function reachDeepLegacyAnchor(resolveLegacy: (id: string, jd: number) => ReachNavigationPoint) {
  return (id: string, jd: number): ReachNavigationPoint => {
    if (stage4BIds.has(id)) throw new Error(`Missing Stage 4B calibrated waypoint: ${id}`);
    return resolveLegacy(id, jd);
  };
}

function distanceText(distance: ReachDistance): string {
  const ly = convertReachDistance(distance, 'ly').value;
  const [scale, unit] = ly >= 1e9 ? [1e9, 'billion light-years']
    : ly >= 1e6 ? [1e6, 'million light-years'] : [1, 'light-years'];
  const amount = (ly / scale).toLocaleString('en-US', { maximumSignificantDigits: 3 });
  return `${amount} ${unit}`;
}

const representativeIds = new Set(REACH_REPRESENTATIVE_WAYPOINTS.map(record => record.destinationId));

const projectedRows: Readonly<Record<string, readonly [string, string]>> = {
  'galaxy:g56': ['Foreground NGC 7320', 'About 40 million light-years away'],
  'l-v15-arp194': ['Projected galaxy', 'Northern component Nb (role uncertain)'],
};

const distanceRows = new Map(records.map(record => {
  const { anchor } = REACH_DEEP_CATALOGUE.get(record.destinationId)!;
  const { observation, navigation, quantities } = anchor.distance;
  const rows: [string, string][] = [];
  const label = quantities ? 'Navigation (comoving)' : 'Navigation distance';
  rows.push([label, (provisional.has(record.destinationId) ? 'Provisional: ' : '') + distanceText(navigation)]);
  if (quantities) rows.push(['Light-travel distance', distanceText(quantities.lightTravel)]);
  if (observation.kind === 'measured-distance' && observation.measurementInterval) {
    const { lower, upper } = observation.measurementInterval;
    rows.push(['Measurement interval', `${distanceText(lower)} to ${distanceText(upper)}`]);
  } else if (observation.kind === 'observed-redshift' && observation.peculiarVelocityKmS) {
    rows.push(['Distance sensitivity', `Peculiar velocity scale ${observation.peculiarVelocityKmS} km/s`]);
  }
  if (record.kind === 'extended') rows.push(['Representative waypoint', record.waypoint.subject]);
  if (observation.association === 'proxy') rows.push(['Distance proxy', observation.provenance.measuredFor]);
  if (representativeIds.has(record.destinationId) && record.kind === 'extended') {
    for (const dimension of record.dimensions) {
      if (dimension.kind === 'physical-extent') {
        rows.push([dimension.subject, dimension.distance.value + ' ' + dimension.distance.unit]);
      }
    }
    const projected = projectedRows[record.destinationId];
    if (projected) rows.push([...projected]);
  }
  if (representativeIds.has(record.destinationId) && observation.kind === 'measured-distance'
    && observation.distance.unit === 'kpc') {
    rows[0][1] = (provisional.has(record.destinationId) ? 'Provisional: ' : '') + observation.distance.value + ' kpc';
  }
  return [record.destinationId, Object.freeze(rows.map(row => Object.freeze(row)))] as const;
}));

export function reachDeepDistanceRows(id: string): readonly (readonly [string, string])[] | undefined {
  const reason = unresolved.get(id);
  if (reason) return [['Navigation waypoint', `${reason}. V17 waypoint used for provisional mileage.`]];
  return distanceRows.get(id) ?? reachPilotDistanceRows(id);
}
