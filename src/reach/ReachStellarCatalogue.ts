import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';
import { REACH_DEEP_CATALOGUE, reachDeepDistanceRows, reachDeepStatus } from './ReachDeepCatalogue';
import { convertReachDistance, type ReachDistance } from './ReachDistanceUnits';
import { reachScientificCatalogue } from './ReachPilotAstronomy';
import { REACH_STELLAR_WAYPOINTS, REACH_UNRESOLVED_STELLAR_WAYPOINTS } from './ReachStellarWaypoints';

const pc = (value: number): ReachDistance<'pc'> => ({ value, unit: 'pc' });
const records: ReachAstronomicalDistance[] = REACH_STELLAR_WAYPOINTS.map(input => ({
  destinationId: input.destinationId,
  kind: 'single',
  target: {
    subject: input.subject,
    sightline: input.sightline,
    observation: {
      kind: 'measured-distance', method: input.method, frame: 'barycentric',
      association: input.association, distance: pc(input.distancePc),
      ...(input.intervalPc && {
        measurementInterval: { lower: pc(input.intervalPc[0]), upper: pc(input.intervalPc[1]) },
      }),
      provenance: { reference: input.source, measuredFor: input.subject },
    },
  },
}));

const stellar = reachScientificCatalogue(records);
export const REACH_STELLAR_CATALOGUE = new Map([...REACH_DEEP_CATALOGUE, ...stellar]);
if (REACH_STELLAR_CATALOGUE.size !== REACH_DEEP_CATALOGUE.size + stellar.size ||
    [...REACH_UNRESOLVED_STELLAR_WAYPOINTS.keys()].some(id => REACH_STELLAR_CATALOGUE.has(id))) {
  throw new Error('Stage 4C waypoint classifications overlap');
}

const stellarStatus = new Map(REACH_STELLAR_WAYPOINTS.map(input => [input.destinationId, input.status]));
export function reachStellarStatus(id: string) {
  if (REACH_UNRESOLVED_STELLAR_WAYPOINTS.has(id)) return 'unresolved';
  return stellarStatus.get(id) ?? reachDeepStatus(id);
}

const amount = (value: number, digits = 3) =>
  value.toLocaleString('en-US', { maximumSignificantDigits: digits });
function distanceRange(lowerPc: number, upperPc: number) {
  const factor = lowerPc >= 1000 ? 1000 : 1;
  const unit = factor === 1000 ? 'kpc' : 'pc';
  const lower = lowerPc / factor, upper = upperPc / factor;
  let digits = 3;
  // Preserve narrow intervals that would otherwise display identical endpoints.
  while (digits < 9 && amount(lower, digits) === amount(upper, digits)) digits++;
  return amount(lower, digits) + ' to ' + amount(upper, digits) + ' ' + unit;
}

const cardRows = new Map(REACH_STELLAR_WAYPOINTS.map(input => {
  const rows: [string, string][] = [
    ['Navigation distance', (input.status === 'provisional' ? 'Provisional: ' : '')
      + (input.distancePc >= 1000 ? amount(input.distancePc / 1000) + ' kpc' : amount(input.distancePc) + ' pc')
      + ' (' + amount(convertReachDistance(pc(input.distancePc), 'ly').value) + ' light-years)'],
  ];
  if (input.intervalPc) rows.push(['Measurement interval', distanceRange(...input.intervalPc)]);
  rows.push(['Representative waypoint', input.subject]);
  return [input.destinationId, Object.freeze(rows.map(row => Object.freeze(row)))] as const;
}));
export function reachStellarDistanceRows(id: string): readonly (readonly [string, string])[] | undefined {
  const reason = REACH_UNRESOLVED_STELLAR_WAYPOINTS.get(id);
  if (reason) return [['Navigation waypoint', reason]];
  return cardRows.get(id) ?? reachDeepDistanceRows(id);
}
