import { convertReachDistance } from './ReachDistanceUnits';
import type { ReachRoute } from './ReachDestinations';

export const REACH_RECALIBRATED_METRIC = 'reach-comoving-chord-v1';

export type ReachKmVector = readonly [number, number, number];

/** Double-precision centre and displacement in one explicitly agreed scientific frame. */
export interface ReachNavigationPoint {
  readonly originKm: ReachKmVector;
  readonly offsetKm: ReachKmVector;
}

export interface ReachNavigation {
  readonly metric: typeof REACH_RECALIBRATED_METRIC;
  /** Every stop must resolve from independent science data at the supplied JD. */
  anchorFor(stopId: string, jd: number): ReachNavigationPoint;
  /** Isolated routes may sample an astronomical epoch independently of the scene date. */
  astronomicalEpochJdTdb?(): number;
  /** Moving endpoints may require a common fallback epoch. */
  legKm?(fromId: string, toId: string, jd: number): number;
  readonly snapshotLeg?: (fromId: string, toId: string, jd: number) => ReachLegSnapshot;
}

export interface ReachLegSnapshot {
  revision: string;
  basis: 'evaluated' | 'provisional' | 'compatibility';
  from: ReachNavigationPoint;
  to: ReachNavigationPoint;
}

export function isReachLegSnapshot(value: unknown): value is ReachLegSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Partial<ReachLegSnapshot>;
  return typeof snapshot.revision === 'string' && /^[0-9a-f]{64}:\d+$/.test(snapshot.revision)
    && (snapshot.basis === 'evaluated' || snapshot.basis === 'provisional' || snapshot.basis === 'compatibility')
    && [snapshot.from, snapshot.to].every(point => point && isReachBoundedVector(point.originKm, REACH_MAX_ANCHOR_KM)
      && isReachBoundedVector(point.offsetKm, REACH_MAX_LOCAL_KM));
}

export function reachNavigationLegKm(navigation: ReachNavigation, fromId: string, toId: string, jd: number): number {
  return navigation.legKm?.(fromId, toId, jd)
    ?? recalibratedLegKm(navigation.anchorFor(fromId, jd), navigation.anchorFor(toId, jd));
}

export const REACH_MAX_ANCHOR_KM = convertReachDistance({ value: 15, unit: 'Gpc' }, 'km').value;
export const REACH_MAX_LOCAL_KM = convertReachDistance({ value: 1, unit: 'Mpc' }, 'km').value;
export const REACH_MAX_PRESENTATION_KM = convertReachDistance({ value: 3, unit: 'Gpc' }, 'km').value;
export const REACH_MAX_MODELED_LEG_KM = 2 * (REACH_MAX_ANCHOR_KM + REACH_MAX_LOCAL_KM);
export const REACH_MAX_CRUISE_OFFSET_KM = REACH_MAX_MODELED_LEG_KM + REACH_MAX_PRESENTATION_KM;
export const REACH_MAX_CRUISE_CAMERA_KM = REACH_MAX_CRUISE_OFFSET_KM + REACH_MAX_ANCHOR_KM + REACH_MAX_LOCAL_KM;
export const REACH_MAX_ROUND_TRIPS = 1_000_000;

export function isReachBoundedVector(value: unknown, maxKm: number): value is ReachKmVector {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)
    && Math.hypot(value[0], value[1], value[2]) <= maxKm * (1 + 4 * Number.EPSILON);
}

export const REACH_LOCAL_ROUTE_ID = 'local:v17-1';
/** The private production route also starts independently of every historical key. */
export function reachDevelopmentJourneyKey(route: ReachRoute): string {
  if (route.navigation?.metric !== REACH_RECALIBRATED_METRIC
    || (route.id !== REACH_LOCAL_ROUTE_ID && !/^development:[a-z0-9-]+$/.test(route.id))
    || !Number.isSafeInteger(route.version) || route.version < 1
    || !route.repeat || !route.roundTrip || route.stops.length < 2 || route.stops[0].id !== 'earth'
    || new Set(route.stops.map(stop => stop.id)).size !== route.stops.length) {
    throw new Error('Recalibrated mileage requires a unique, isolated Earth-start round trip');
  }
  return `the-reach:journey:${route.id}:v${route.version}:${route.navigation.metric}`;
}

// Recover the low part of each subtraction before combining origin and local deltas.
function differenceError(a: number, b: number, difference: number): number {
  const virtualB = a - difference;
  return (a - (difference + virtualB)) + (virtualB - b);
}

function axisDisplacement(from: ReachNavigationPoint, to: ReachNavigationPoint, axis: 0 | 1 | 2): number {
  const origin = to.originKm[axis] - from.originKm[axis];
  const local = to.offsetKm[axis] - from.offsetKm[axis];
  return (origin + local) + (differenceError(to.originKm[axis], from.originKm[axis], origin)
    + differenceError(to.offsetKm[axis], from.offsetKm[axis], local));
}

export function recalibratedLegKm(from: ReachNavigationPoint, to: ReachNavigationPoint): number {
  for (const point of [from, to]) {
    if (!point || !isReachBoundedVector(point.originKm, REACH_MAX_ANCHOR_KM)
      || !isReachBoundedVector(point.offsetKm, REACH_MAX_LOCAL_KM)) {
      throw new RangeError('Navigation origin or local displacement is outside the supported frame');
    }
  }
  return Math.hypot(axisDisplacement(from, to, 0), axisDisplacement(from, to, 1), axisDisplacement(from, to, 2));
}
