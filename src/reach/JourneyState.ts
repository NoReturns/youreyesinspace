import { addReachDistance, compareReachDistance, isReachDistanceParts, reachDistanceKm,
  REACH_ZERO_DISTANCE } from './ReachDistanceAccumulator';
import { isReachBoundedVector, isReachLegSnapshot, recalibratedLegKm, reachDevelopmentJourneyKey, reachNavigationLegKm, REACH_MAX_ANCHOR_KM, REACH_MAX_CRUISE_CAMERA_KM,
  REACH_MAX_CRUISE_OFFSET_KM, REACH_MAX_LOCAL_KM, REACH_MAX_MODELED_LEG_KM, REACH_MAX_PRESENTATION_KM,
  REACH_MAX_ROUND_TRIPS, REACH_RECALIBRATED_METRIC } from './ReachNavigation';
import type { ReachDistanceLeg, ReachOdometerState } from './ReachOdometer';
import { validNearEarth, type ReachNearEarthPlacement } from './ReachNearEarthPlacement';
import { LANDMARKS, isSystemLandmark } from '../data/landmarks';
import { destinationRef, destinationSystem, type ReachRoute, type ReachStop } from './ReachDestinations';
import reachAudit02Baseline from './ReachAudit02Order.json';
import { REACH_LOCAL_ROUTE_ID } from './ReachNavigation';
import { ALPHA_A_INDEX, ALPHA_B_INDEX, ALPHA_BARY_ID, ALPHA_SYSTEM_ID, alphaShotSeconds } from './ReachAlphaCentauri';
import { reachGalaxyIndex } from './ReachGalaxyEncounter';

export const REACH_V8_JOURNEY_KEY = 'the-reach:journey:v1';
export const REACH_V9_JOURNEY_KEY = 'the-reach:journey:v9';
export const REACH_V10_JOURNEY_KEY = 'the-reach:journey:v10';
export const REACH_V11_JOURNEY_KEY = 'the-reach:journey:v11';
export const REACH_V12_JOURNEY_KEY = 'the-reach:journey:v12';
export const REACH_V13_JOURNEY_KEY = 'the-reach:journey:v13';
export const REACH_V14_JOURNEY_KEY = 'the-reach:journey:v14';
export const REACH_V15_JOURNEY_KEY = 'the-reach:journey:v15';
export const REACH_V16_JOURNEY_KEY = 'the-reach:journey:v16';
export const REACH_JOURNEY_KEY = 'the-reach:journey:v17';
import { isReachStage3Encounter, REACH_STAGE3_LANDMARKS } from './ReachStage3';
import { isReachV12Encounter, REACH_V12_STAGE1_LANDMARKS } from './ReachV12Stage1';
import { isReachV12Stage2Encounter, REACH_V12_STAGE2_LANDMARKS } from './ReachV12Stage2';
import { isReachV12Stage3Encounter, REACH_V12_STAGE3_LANDMARKS } from './ReachV12Stage3';
import { isReachV12Stage4Encounter, REACH_V12_STAGE4_LANDMARKS } from './ReachV12Stage4';
import { isReachV13Stage1Encounter, REACH_V13_STAGE1_LANDMARKS } from './ReachV13Stage1';
import { isReachV13Stage2Encounter, REACH_V13_STAGE2_LANDMARKS } from './ReachV13Stage2';
import { isReachV13Stage3Encounter, REACH_V13_STAGE3_LANDMARKS } from './ReachV13Stage3';
import { isReachV13Stage4Encounter, REACH_V13_STAGE4_LANDMARKS } from './ReachV13Stage4';
import { isReachV14Stage1Encounter, REACH_V14_STAGE1_LANDMARKS } from './ReachV14Stage1';
import { isReachV14Stage2Encounter, REACH_V14_STAGE2_LANDMARKS } from './ReachV14Stage2';
import { isReachV14Stage3Encounter, REACH_V14_STAGE3_LANDMARKS } from './ReachV14Stage3';
import { isReachV14Stage4Encounter, REACH_V14_STAGE4_LANDMARKS } from './ReachV14Stage4';
import { isReachV15Encounter, REACH_V15_LANDMARKS } from './ReachV15Preview';
import { isReachV17Encounter, REACH_V17_LANDMARKS } from './ReachV17';
import { isReachV17Body } from './ReachV17Stage3';
import { isReachV16Encounter, REACH_V16_LANDMARKS } from './ReachV16Stage1';
import { isReachV16Stage2Encounter, REACH_V16_STAGE2_LANDMARKS } from './ReachV16Stage2';
import { isReachV16Stage3Encounter, REACH_V16_STAGE3_LANDMARKS } from './ReachV16Stage3';
import { isReachV16Stage4Encounter, REACH_V16_STAGE4_LANDMARKS } from './ReachV16Stage4';
import { REACH_STAGE2_LANDMARKS } from './ReachStage2';
import { REACH_STAGE1_LANDMARKS } from './ReachStage1';

export const REACH_ITINERARY_ID = 'solar-system-41';
export const REACH_ITINERARY_VERSION = 17;
/** Accepted Audit 02 D–H order before isolated V18 stop insertions at itinerary version 10. */
export const REACH_METRIC_ROUTE_BASELINE_STOP_IDS: readonly string[] = reachAudit02Baseline;
export const REACH_METRIC_ROUTE_BASELINE_STOP_COUNT = REACH_METRIC_ROUTE_BASELINE_STOP_IDS.length;

export function reachStopSuccessor(ids: readonly string[], destinationId: string): string | null {
  const index = ids.indexOf(destinationId);
  return index < 0 ? null : ids[(index + 1) % ids.length];
}
export function reachStopPredecessor(ids: readonly string[], destinationId: string): string | null {
  const index = ids.indexOf(destinationId);
  return index < 0 ? null : ids[(index - 1 + ids.length) % ids.length];
}
function isSubsequenceExpansion(baseline: readonly string[], expanded: readonly string[]): boolean {
  let matched = 0;
  for (const id of expanded) if (matched < baseline.length && baseline[matched] === id) matched++;
  return matched === baseline.length;
}
/** Every baseline id appears once in the successor route; order may differ (distance-ordered V18 catalogue). */
function isBaselineMultisetSuccessor(baseline: readonly string[], expanded: readonly string[]): boolean {
  if (expanded.length <= baseline.length || new Set(expanded).size !== expanded.length) return false;
  const present = new Set(expanded);
  return baseline.every((id) => present.has(id));
}
function metricRouteSuccessorMode(baseline: readonly string[], expanded: readonly string[]): 'subsequence' | 'reordered' | null {
  if (expanded.length <= baseline.length) return null;
  if (isSubsequenceExpansion(baseline, expanded)) return 'subsequence';
  if (isBaselineMultisetSuccessor(baseline, expanded)) return 'reordered';
  return null;
}
const EXPANDED_STOP_IDS = new Set(['iss', 'hubble', 'jwst', 'juno', 'newhorizons', 'parker']);
/** Authored version 2 order, retained solely to validate and finish saved legs. */
const V2_STOP_IDS = [
  'earth', 'iss', 'hubble', 'moon', 'jwst', 'mars', 'phobos', 'deimos', 'vesta', 'ceres',
  'jupiter', 'juno', 'io', 'europa', 'ganymede', 'callisto', 'saturn', 'mimas', 'enceladus',
  'tethys', 'dione', 'rhea', 'titan', 'iapetus', 'uranus', 'miranda', 'ariel', 'umbriel',
  'titania', 'oberon', 'neptune', 'triton', 'pluto', 'charon', 'haumea', 'makemake',
  'newhorizons', 'eris', 'pioneer11', 'pioneer10', 'voyager2', 'voyager1', 'halley',
  'sun', 'parker', 'mercury', 'venus',
] as const;
const V1_STOP_IDS: readonly string[] = V2_STOP_IDS.filter((id) => !EXPANDED_STOP_IDS.has(id));
/** The approved version 3 order. Keep it to validate saved legs across the v4 extension. */
const V3_STOP_IDS = [
  'earth', 'iss', 'hubble', 'moon', 'jwst', 'sun', 'parker', 'mercury', 'venus',
  'mars', 'phobos', 'deimos', 'vesta', 'ceres', 'jupiter', 'juno', 'io', 'europa',
  'ganymede', 'callisto', 'saturn', 'mimas', 'enceladus', 'tethys', 'dione',
  'rhea', 'titan', 'iapetus', 'halley', 'uranus', 'miranda', 'ariel', 'umbriel',
  'titania', 'oberon', 'neptune', 'triton', 'pluto', 'charon', 'haumea',
  'makemake', 'newhorizons', 'eris', 'pioneer11', 'pioneer10', 'voyager2', 'voyager1',
] as const;
/** Original v4 order, retained to validate and finish existing journeys. */
export const V4_STOP_IDS = [
  ...V3_STOP_IDS, 'star:c64548', 'alpha-centauri-ab', 'star:c80155',
  'star:c108500', 'star:c49269', 'star:c29786', 'star:c109365',
  'star:c15247', 'star:c7458', 'star:c83130',
] as const;
/** Near-Earth reorder; all other stops keep their v4 relative order. */
export const V5_STOP_IDS = [
  'earth', 'iss', 'moon', 'hubble', 'jwst', 'mars',
  ...V4_STOP_IDS.slice(5).filter((id) => id !== 'mars'),
] as const;
/** Stellar extension; retain v5 for saved outbound and inbound cycles. */
export const V6_STOP_IDS = [
  ...V5_STOP_IDS, 'star:c10818', 'star:c25822', 'star:c73646', 'star:c92866',
  'star:l3', 'star:l15', 'star:l17',
] as const;
/** Seven visual destinations; preserve every v6 ID and its relative order. */
export const V7_STOP_IDS = [
  ...V6_STOP_IDS.slice(0, 57), 'star:c19796',
  'star:c10818', 'l-pleiades', 'star:c25822', 'star:c73646', 'l-helix',
  'star:c22577', 'l-m42', 'star:c92866', 'l-m1', 'star:l3',
  'star:l15', 'l-30dor', 'star:l17',
] as const;
/** New encounters extend the existing route in place without moving its endpoints. */
const V8_INSERTIONS: Readonly<Record<string, readonly string[]>> = {
  'l-helix': ['l-vela', 'l-m27'],
  'star:c92866': ['l-lich', 'l-m57', 'a0620', 'l-m8', 'l-m16'],
  'l-m1': ['l-crabpsr', 'cygx1'],
  'star:l3': ['v404', 'l-carina', 'l-casa', 'l-omegacen', 'sgra'],
  'l-30dor': ['l-sn1987a'],
};
export const V8_STOP_IDS = V7_STOP_IDS.flatMap((id) => [id, ...(V8_INSERTIONS[id] ?? [])]);


/** Approved host-grouped V9 extension; V8 order and indexed identities remain immutable. */
export const V9_STOP_IDS: readonly string[] = [...V8_STOP_IDS,
  'galaxy:g3', 'lmcx1', 'lmcx3', 'galaxy:g4', 'l-ngc346',
  'galaxy:g5', 'galaxy:g1', 'l-g1', 'l-ngc206', 'star:l23', 'm31star', 'galaxy:g6',
  'galaxy:g2', 'l-ngc604', 'galaxy:g16', 'galaxy:g14', 'galaxy:g20', 'galaxy:g19',
  'galaxy:g17', 'cenastar', 'galaxy:g22', 'galaxy:g36', 'galaxy:g23', 'galaxy:g24',
  'galaxy:g25', 'm87star',
];

export type ReachDirection = 'outbound' | 'inbound';
export function reachStopIdsForVersion(version: number): readonly string[] | null {
  if (version === 1) return V1_STOP_IDS;
  if (version === 2) return V2_STOP_IDS;
  if (version === 3) return V3_STOP_IDS;
  if (version === 4) return V4_STOP_IDS;
  if (version === 5) return V5_STOP_IDS;
  if (version === 6) return V6_STOP_IDS;
  if (version === 7) return V7_STOP_IDS;
  if (version === 8) return V8_STOP_IDS;
  if (version === 9) return V9_STOP_IDS;
  return null;
}
export function previousReachStopId(version: number, destinationId: string): string | null {
  const ids = reachStopIdsForVersion(version);
  if (!ids) return null;
  const index = ids.indexOf(destinationId);
  return index < 0 ? null : ids[(index - 1 + ids.length) % ids.length];
}
export function nextReachStopId(version: number, destinationId: string): string | null {
  const ids = reachStopIdsForVersion(version);
  if (!ids) return null;
  const index = ids.indexOf(destinationId);
  return index < 0 ? null : ids[(index + 1) % ids.length];
}
export const REACH_PROXIMA_PILOT_KEY = 'the-reach:journey:pilot-proxima:v4';

import { canHoldTimingEndpoint, isExpeditionTimingRoute, REACH_COSMIC_SCALE_FINALE_LIMITS, REACH_TIMING_LIMITS, restoredFinaleDurations, timingRecipe,
  type TimingRecipe } from './ReachExpeditionTiming';
import { hasAuthoredDemonstration, recipeRevision, recipeIdFor, type RecipeRevision } from './ReachRecipeRevisions';
import { stellarPhotosphereBinding } from './ReachStellarPhotosphereIntegration';
/** Upper bound of a held subject clock (Stage 04B-1): far beyond any configurable observation budget. */
export const REACH_ENCOUNTER_MOTION_MAX_SECONDS = 86_400;

export interface ReachTimingCheckpoint {
  contract: 2;
  configSchemaVersion: 1;
  profileId: string;
  configRevision: string;
  seed: string;
  /**
   * The executable recipe of the authored visit in progress (binary, demonstration, dwell) or, on a
   * departure or cruise, of the incoming visit, pinned when its leg was established (Stage 04A-R). Absent on
   * a departure or cruise = a legacy unpinned leg, which selects its revision at arrival on the current channel.
   */
  recipe?: TimingRecipe;
}

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

interface TimedPhase { elapsed: number; duration: number }
export type JourneyPhase =
  | ({ kind: 'observe' } & TimedPhase)
  | ({ kind: 'demonstration' } & TimedPhase)
  | ({ kind: 'dwell'; completedDemonstration: number } & TimedPhase)
  | ({ kind: 'flyby'; bodyId: string; offset: Vec3; orientation: Quat; up: Vec3 } & TimedPhase)
  | ({ kind: 'departure'; sourceId: string; nextId: string; offset: Vec3; orientation: Quat;
       up: Vec3; orbitRate: number; radialSpeed: number; endRadius: number;
       /** Held presentation turn of the departing body, degrees in (-180, 180]; absent = none (Stage 04A-R). */
       bodyTurn?: number;
       /**
        * Continued subject clock of the departing layer encounter after an `encounter-motion` observation:
        * the source visit's revision and the dwell length, in seconds, the clock continues from. Absent =
        * none (historical). Stage 04B-1.
        */
       encounterMotion?: { revision: number; seconds: number } } & TimedPhase)
  | ({ kind: 'cruise' } & TimedPhase)
  | ({ kind: 'cosmicScale'; simulationEpoch: number } & TimedPhase)
  | ({ kind: 'binary'; shot: string; entryPosition: Vec3; entryTarget: Vec3;
       side: Vec3; up: Vec3 } & TimedPhase);

export interface ReachFlightState {
  targetId: string;
  elapsed: number;
  duration: number;
  startOffset: Vec3;
  endDirection: Vec3;
  endDistance: number;
  startOrientation: Quat;
  up: Vec3 | null;
  gentleStart: boolean;
  /** Absent in checkpoints written before cinematic cruise viewing was introduced. */
  cinematicCruise?: boolean;
  /** Signed local-view roll added over this cruise; absent in older checkpoints. */
  rollDelta?: number;
  /** Held presentation turn of the departed body until it is invisible; absent = none (Stage 04A-R). */
  bodyTurn?: number;
}

export interface ReachJourneyState {
  schema: 1 | 2;
  timing?: ReachTimingCheckpoint;
  /** Absent for the V17 and earlier coordinate metric. */
  metric?: typeof REACH_RECALIBRATED_METRIC;
  itinerary: { id: string; version: number };
  destinationId: string;
  routeIndex: number;
  direction: ReachDirection;
  /** Inbound follows the route on which the return began, even after a future expansion. */
  cycleItineraryVersion: number;
  /** Original route for a saved departure/cruise crossing an itinerary boundary. */
  transitionFromVersion?: number;
  /** Metric local:v17-1 legs that span insertions keep the baseline stop count until arrival. */
  transitionFromRouteLength?: number;
  phase: JourneyPhase;
  simulation: { jd: number; rate: number };
  frame: { starId: string };
  /** Active presentation placements of ISS and Hubble; absent = none (including every earlier checkpoint). */
  nearEarthPlacements?: ReachNearEarthPlacement[];
  /** Absent in checkpoints written before the odometer was introduced. */
  odometer?: ReachOdometerState;
  /** Expedition finale latch; awaitingEarthFinale marks the direct return from the terminal stop. */
  cosmicFinale?: { latchRoundTrip: number; awaitingEarthFinale?: boolean };
  camera: {
    position: Vec3;
    orientation: Quat;
    referenceId: string;
    targetId: string;
    autoOrbit: number;
    flight: ReachFlightState | null;
    /** Missing on old saves. Keep their active leg on its original easing until arrival. */
    alignmentVersion?: 1;
    /** Arrival orientation in quarter turns; absent in older checkpoints. */
    rollQuarterTurns?: number;
  };
}

/** Replaceable persistence boundary for the eventual native JourneyStateStore. */
export interface ReachJourneyStore {
  read(): string | null;
  write(json: string): void;
}

export interface ReachRouteStop extends ReachStop {}

export const REACH_PRE_EXPANSION_RECOVERY_SCHEMA = 1;

export type ReachPreExpansionRecoveryRecord = {
  schema: typeof REACH_PRE_EXPANSION_RECOVERY_SCHEMA;
  journeyKey: string;
  itinerary: { id: string; version: number };
  metric: typeof REACH_RECALIBRATED_METRIC;
  checkpointBytes: string;
  capturedAtMs: number;
};

export function reachPreExpansionRecoveryKey(journeyKey: string): string {
  return `${journeyKey}:pre-expansion-recovery:v1`;
}

export function reachRejectedCheckpointKey(journeyKey: string): string {
  return `${journeyKey}:rejected-checkpoint:v1`;
}

export function isMetricRouteExpanding(route: ReachRoute): boolean {
  if (route.navigation?.metric !== REACH_RECALIBRATED_METRIC) return false;
  if (route.id !== REACH_LOCAL_ROUTE_ID || route.version !== 10) return false;
  const ids = route.stops.map((stop) => stop.id);
  return metricRouteSuccessorMode(REACH_METRIC_ROUTE_BASELINE_STOP_IDS, ids) !== null;
}

export class LocalStorageReachJourneyStore implements ReachJourneyStore {
  constructor(private readonly key = REACH_JOURNEY_KEY) {}
  get journeyKey(): string { return this.key; }
  static forDevelopmentRoute(route: ReachRoute): LocalStorageReachJourneyStore {
    return new LocalStorageReachJourneyStore(reachDevelopmentJourneyKey(route));
  }
  read(): string | null { return window.localStorage.getItem(this.key); }
  readRecovery(): string | null { return window.localStorage.getItem(reachPreExpansionRecoveryKey(this.key)); }
  writeRecovery(json: string): void {
    window.localStorage.setItem(reachPreExpansionRecoveryKey(this.key), json);
  }
  readRejected(): string | null { return window.localStorage.getItem(reachRejectedCheckpointKey(this.key)); }
  writeRejected(json: string): void {
    window.localStorage.setItem(reachRejectedCheckpointKey(this.key), json);
  }
  write(json: string): void {
    if (this.key === REACH_JOURNEY_KEY && JSON.parse(json).schema === 2)
      throw new Error('Timing checkpoints require an isolated journey key');
    window.localStorage.setItem(this.key, json);
  }
}

const record = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const vec3 = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3
  && v.every((n) => finite(n) && Math.abs(n) < 1e15);
const interstellarVec3 = (v: unknown, limit = 1e21): v is Vec3 => Array.isArray(v) && v.length === 3
  && v.every((n) => finite(n) && Math.abs(n) < limit);
const nonzeroVec = (v: unknown): v is Vec3 => vec3(v) && v.some((n) => n !== 0);
const quat = (v: unknown): v is Quat => Array.isArray(v) && v.length === 4 && v.every(finite)
  && Math.abs(v.reduce((sum: number, n: number) => sum + n * n, 0) - 1) < 1e-3;
const unit = (v: unknown): v is Vec3 => vec3(v)
  && Math.abs(v.reduce((sum: number, n: number) => sum + n * n, 0) - 1) < 1e-3;
const duration = (v: unknown, limit: number = REACH_TIMING_LIMITS.legacy): v is number =>
  finite(v) && v > 0 && v <= limit;
const timingId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9._:-]{1,96}$/.test(value);
const progress = (v: unknown, length: number): v is number => finite(v) && v >= 0 && v <= length;
const MAX_LEG_KM = 1e25;
/** A round trip has fewer than two legs per stop, so this bound grows with every counted trip. */
const maxCompletedKm = (roundTrips: number, stopCount: number): number =>
  (roundTrips + 1) * 2 * stopCount * MAX_LEG_KM;

export function parseReachJourney(raw: string | null, routeInput: readonly ReachRouteStop[] | ReachRoute,
  hasBody: (id: string) => boolean,
  configured?: Parameters<typeof restoredFinaleDurations>[1]): ReachJourneyState | null {
  if (raw === null) return null;
  const route = Array.isArray(routeInput) ? routeInput as readonly ReachRouteStop[] : (routeInput as ReachRoute).stops;
  const routeId = Array.isArray(routeInput) ? REACH_ITINERARY_ID : (routeInput as ReachRoute).id;
  const routeVersion = Array.isArray(routeInput) ? REACH_ITINERARY_VERSION : (routeInput as ReachRoute).version;
  let state: unknown;
  try { state = JSON.parse(raw); } catch { return null; }
  const metricRoute = !Array.isArray(routeInput) && (routeInput as ReachRoute).navigation !== undefined;
  if (metricRoute) {
    try { reachDevelopmentJourneyKey(routeInput as ReachRoute); } catch { return null; }
  }
  if (!record(state) || (metricRoute ? state.metric !== REACH_RECALIBRATED_METRIC
    : Object.hasOwn(state, 'metric'))) return null;
  const routeIds = route.map((stop) => stop.id);
  const metricBaselineIds = metricRoute && routeId === REACH_LOCAL_ROUTE_ID && routeVersion === 10
    ? REACH_METRIC_ROUTE_BASELINE_STOP_IDS : null;
  const metricSuccessorMode = metricBaselineIds !== null
    ? metricRouteSuccessorMode(metricBaselineIds, routeIds) : null;
  const metricRouteExpanding = metricSuccessorMode !== null;
  if (metricRoute && (state.cycleItineraryVersion !== routeVersion || Object.hasOwn(state, 'transitionFromVersion')
    || (Object.hasOwn(state, 'transitionFromRouteLength')
      && (!Number.isSafeInteger(state.transitionFromRouteLength)
        || (state.transitionFromRouteLength as number) !== REACH_METRIC_ROUTE_BASELINE_STOP_COUNT
        || !metricRouteExpanding))
    || (state.direction !== 'outbound' && state.direction !== 'inbound'))) return null;

  const sourceVersion = record(state) && record(state.itinerary) ? state.itinerary.version : null;
  const productionRoute = routeId === REACH_ITINERARY_ID && routeVersion >= 4;
  // V10 and the extended isolated encounters travel beyond the V9 coordinate bound.
  const extendedPreview = !productionRoute && route.some(stop => 'developerEncounter' in stop
    && typeof stop.developerEncounter === 'string'
    && (isReachV15Encounter(stop.developerEncounter)
      || isReachV16Encounter(stop.developerEncounter)
      || isReachV16Stage2Encounter(stop.developerEncounter)
      || isReachV16Stage3Encounter(stop.developerEncounter)
      || isReachV17Encounter(stop.developerEncounter) || isReachV16Stage4Encounter(stop.developerEncounter) || isReachStage3Encounter(stop.developerEncounter) || isReachV12Encounter(stop.developerEncounter)
      || isReachV12Stage2Encounter(stop.developerEncounter) || isReachV12Stage3Encounter(stop.developerEncounter)
      || isReachV12Stage4Encounter(stop.developerEncounter)
      || isReachV13Stage1Encounter(stop.developerEncounter)
      || isReachV13Stage2Encounter(stop.developerEncounter)
      || isReachV13Stage3Encounter(stop.developerEncounter) || isReachV13Stage4Encounter(stop.developerEncounter)
      || isReachV14Stage1Encounter(stop.developerEncounter) || isReachV14Stage2Encounter(stop.developerEncounter)
      || isReachV14Stage3Encounter(stop.developerEncounter) || isReachV14Stage4Encounter(stop.developerEncounter)));
  const deepQuasarRoute = !metricRoute && route.some(stop => stop.id === 'l-v14-j0313');
  const deepTransientRoute = !metricRoute && route.some(stop => stop.id === 'l-v15-at2022cmc'
    || stop.id === 'l-v15-infinity' || stop.id === 'l-v15-rbh1' || stop.id === 'l-v17-slug');
  const coordinateLimit = deepQuasarRoute || deepTransientRoute ? 2e23
    : productionRoute && routeVersion >= 10 || extendedPreview ? 1e23 : 1e21;
  // Each production itinerary from V9 onward starts a separate history.
  if (productionRoute && routeVersion >= 9 && (sourceVersion !== routeVersion
    || !record(state) || state.cycleItineraryVersion !== routeVersion
    || state.transitionFromVersion !== undefined)) return null;
  const migrating = productionRoute && routeVersion < 9 && typeof sourceVersion === 'number'
    && Number.isSafeInteger(sourceVersion) && sourceVersion < routeVersion
    && reachStopIdsForVersion(sourceVersion) !== null;
  const sourceIds: readonly string[] = migrating
    ? reachStopIdsForVersion(sourceVersion as number)! : route.map((stop) => stop.id);
  const destination = record(state) && typeof state.destinationId === 'string'
    ? route.find((stop) => stop.id === state.destinationId) : undefined;
  const savedRouteIndex = record(state) && Number.isSafeInteger(state.routeIndex)
    ? state.routeIndex as number : null;
  const routeIndexValid = (() => {
    if (savedRouteIndex === null || savedRouteIndex < 0 || typeof state.destinationId !== 'string') return false;
    if (metricRouteExpanding) {
      const expandedIndex = routeIds.indexOf(state.destinationId);
      if (expandedIndex < 0) return false;
      if (savedRouteIndex >= routeIds.length && savedRouteIndex >= metricBaselineIds!.length) return false;
      if (routeIds[savedRouteIndex] === state.destinationId) return true;
      const baselineIndex = metricBaselineIds!.indexOf(state.destinationId);
      return baselineIndex >= 0 && savedRouteIndex === baselineIndex;
    }
    if ((migrating || !productionRoute || routeVersion >= 9) && savedRouteIndex >= sourceIds.length) return false;
    if ((migrating || !productionRoute || routeVersion >= 9)
      && sourceIds[savedRouteIndex] !== state.destinationId) return false;
    return true;
  })();
  // Only the local expedition can checkpoint the Earth finale and its direct return.
  const expedition = metricRoute && routeId === REACH_LOCAL_ROUTE_ID && routeVersion === 10
    && state.schema === 2 && (routeInput as ReachRoute).repeat && routeIds[0] === 'earth';
  const finale = expedition && record(state.phase) && state.phase.kind === 'cosmicScale';
  if (!record(state) || (state.schema !== 1 && (state.schema !== 2 || !metricRoute || !isExpeditionTimingRoute(routeId)))
    || !record(state.itinerary)
    || state.itinerary.id !== routeId || (!migrating && sourceVersion !== routeVersion)
    || typeof state.destinationId !== 'string' || !destination
    || !hasBody(state.destinationId) || !routeIndexValid
    || !record(state.simulation) || !finite(state.simulation.jd)
    || state.simulation.jd < 2_000_000 || state.simulation.jd > 3_000_000
    || !finite(state.simulation.rate) || state.simulation.rate <= 0 || state.simulation.rate > 1_000_000
    || !record(state.frame) || typeof state.frame.starId !== 'string'
    || !record(state.camera) || !(metricRoute
      // R3 frames the 14.14 Gpc horizon beyond the normal cruise envelope on panorama displays.
      ? isReachBoundedVector(state.camera.position, (finale ? 2 : 1) * REACH_MAX_CRUISE_CAMERA_KM)
      : interstellarVec3(state.camera.position, coordinateLimit)) || !quat(state.camera.orientation)
    || typeof state.camera.referenceId !== 'string' || !hasBody(state.camera.referenceId)
    || typeof state.camera.targetId !== 'string' || !hasBody(state.camera.targetId)
    || (state.camera.alignmentVersion !== undefined && state.camera.alignmentVersion !== 1)
    || !finite(state.camera.autoOrbit) || Math.abs(state.camera.autoOrbit) > 1
    || (state.camera.rollQuarterTurns !== undefined
      && (!Number.isInteger(state.camera.rollQuarterTurns)
        || (state.camera.rollQuarterTurns as number) < 0
        || (state.camera.rollQuarterTurns as number) > 3))
    || !record(state.phase) || !duration(state.phase.duration, state.schema === 2
      ? finale ? REACH_COSMIC_SCALE_FINALE_LIMITS.phaseMax
        : state.phase.kind === 'cruise' ? REACH_TIMING_LIMITS.cruise
        : state.phase.kind === 'dwell' ? REACH_TIMING_LIMITS.dwell : REACH_TIMING_LIMITS.legacy
      : REACH_TIMING_LIMITS.legacy)
    || !progress(state.phase.elapsed, state.phase.duration)) return null;

  const phase = state.phase;
  // Schema 1 checkpoints predate revision records and always ran the accepted revision 1.
  let recipe: (TimingRecipe & { seconds: number }) | undefined = timingRecipe(state.destinationId);
  let executable: RecipeRevision | undefined = recipe && recipeRevision(recipe, state.destinationId);
  if (state.schema === 2) {
    const timing = state.timing;
    if (!record(timing) || timing.contract !== 2 || timing.configSchemaVersion !== 1
      || !timingId(timing.profileId) || !timingId(timing.configRevision) || !timingId(timing.seed)) return null;
    const hasRecipe = phase.kind === 'binary' || phase.kind === 'demonstration'
      || (phase.kind === 'dwell' && phase.completedDemonstration !== 0);
    // Stage 04A-R: a departure or cruise may pin its incoming visit's recipe. The pin must name the recipe
    // of the stop the leg arrives at and an executable revision of it. Absent: legacy unpinned leg.
    const pinTarget = phase.kind === 'departure' ? phase.nextId : phase.kind === 'cruise' ? state.destinationId : undefined;
    if (timing.recipe !== undefined && typeof pinTarget === 'string') {
      if (!record(timing.recipe) || recipeIdFor(pinTarget) === undefined
        || timing.recipe.recipeId !== recipeIdFor(pinTarget) || Object.keys(timing.recipe).length !== 2
        || !recipeRevision(timing.recipe as unknown as TimingRecipe, pinTarget)) return null;
    } else {
      // Dispatch on the saved revision. An unknown or unavailable revision fails closed (the caller
      // protects the original bytes); the newest revision is never substituted.
      executable = hasRecipe && record(timing.recipe) && timing.recipe.recipeId === recipeIdFor(state.destinationId)
        ? recipeRevision(timing.recipe as unknown as TimingRecipe, state.destinationId) : undefined;
      recipe = executable && { recipeId: executable.recipeId, revision: executable.revision,
        seconds: executable.demonstrationSeconds };
      if (hasRecipe ? !executable : timing.recipe !== undefined) return null;
    }
    if (phase.kind === 'observe') return null;
    if (phase.kind === 'demonstration' && (state.destinationId === 'alpha-centauri-ab'
      || phase.duration !== recipe?.seconds)) return null;
    if (phase.kind === 'dwell' && phase.completedDemonstration !== 0
      && (!recipe || phase.completedDemonstration !== recipe.seconds
        || !canHoldTimingEndpoint(recipe, routeId))) return null;
    if (phase.kind === 'dwell' && phase.completedDemonstration === 0 && timingRecipe(state.destinationId)
      && hasAuthoredDemonstration(state.destinationId)) return null;
  } else if (Object.hasOwn(state, 'timing') || phase.kind === 'demonstration' || phase.kind === 'dwell') return null;
  if (phase.kind === 'observe' && state.destinationId === 'sgra'
    && (productionRoute || (!Array.isArray(routeInput) && (routeInput as ReachRoute).preserveV17Presentation))
    && phase.duration !== recipe?.seconds) return null;
  // Stage 04A-R: a held body turn exists only on timing checkpoints, for a departed irregular encounter body.
  const bodyTurn = (value: unknown, source: ReachRouteStop | undefined): boolean => state.schema === 2
    && finite(value) && value !== 0 && value > -180 && value <= 180
    && source !== undefined && isReachV17Body(source.developerEncounter);
  // Stage 04B-1: a continued subject clock exists only on timing checkpoints, for a departing layer encounter
  // whose saved revision is an executable `encounter-motion` revision of that encounter.
  const encounterMotion = (value: unknown, source: ReachRouteStop | undefined): boolean => {
    if (state.schema !== 2 || !record(value) || Object.keys(value).length !== 2 || !source) return false;
    const { revision, seconds } = value as { revision: unknown; seconds: unknown };
    const recipeId = recipeIdFor(source.id);
    return Number.isSafeInteger(revision) && finite(seconds) && (seconds as number) >= 0
      && (seconds as number) <= REACH_ENCOUNTER_MOTION_MAX_SECONDS && recipeId !== undefined
      && (recipeRevision({ recipeId, revision: revision as number }, source.id)?.observation.kind === 'encounter-motion'
        // A departing integrated photosphere saves the same clock.
        || stellarPhotosphereBinding(source.id, revision as number) !== null);
  };
  const cruiseOffset = (value: unknown): value is Vec3 => metricRoute
    ? isReachBoundedVector(value, REACH_MAX_CRUISE_OFFSET_KM) : interstellarVec3(value, coordinateLimit);
  const active = phase.kind === 'departure' || phase.kind === 'cruise';
  const savedTransition = state.transitionFromVersion;
  if (savedTransition !== undefined && (!Number.isSafeInteger(savedTransition)
    || reachStopIdsForVersion(savedTransition as number) === null
    || (savedTransition as number) >= (sourceVersion as number)
    || !active || !productionRoute)) return null;
  const savedMetricTransition = metricRouteExpanding && Object.hasOwn(state, 'transitionFromRouteLength')
    ? state.transitionFromRouteLength : undefined;
  if (savedMetricTransition !== undefined && (!Number.isSafeInteger(savedMetricTransition)
    || (savedMetricTransition as number) !== REACH_METRIC_ROUTE_BASELINE_STOP_COUNT
    || !active)) return null;
  const transitionVersion: number | null = typeof savedTransition === 'number' ? savedTransition
    : migrating && active ? sourceVersion as number : null;
  let metricTransitionLength: number | null = typeof savedMetricTransition === 'number'
    ? savedMetricTransition as number : null;
  if (transitionVersion !== null && phase.kind !== 'departure' && phase.kind !== 'cruise') return null;
  if (metricTransitionLength !== null && phase.kind !== 'departure' && phase.kind !== 'cruise') return null;
  const direction: ReachDirection = migrating && (sourceVersion as number) < 4 ? 'outbound'
    : state.direction === 'outbound' || state.direction === 'inbound' ? state.direction : 'outbound';
  if (metricRouteExpanding && active && metricTransitionLength === null) {
    const baseNext = direction === 'inbound'
      ? reachStopPredecessor(metricBaselineIds!, state.destinationId)
      : reachStopSuccessor(metricBaselineIds!, state.destinationId);
    const expandedNext = direction === 'inbound'
      ? reachStopPredecessor(routeIds, state.destinationId)
      : reachStopSuccessor(routeIds, state.destinationId);
    if (phase.kind === 'departure' && typeof phase.nextId === 'string' && baseNext !== null
      && phase.nextId === baseNext && phase.nextId !== expandedNext) {
      metricTransitionLength = REACH_METRIC_ROUTE_BASELINE_STOP_COUNT;
    } else if (phase.kind === 'cruise' && record(state.odometer) && record(state.odometer.leg)
      && typeof state.odometer.leg.fromId === 'string' && typeof state.odometer.leg.toId === 'string') {
      const { fromId, toId } = state.odometer.leg as { fromId: string; toId: string };
      const baseLeg = direction === 'inbound'
        ? reachStopPredecessor(metricBaselineIds!, fromId) === toId
        : reachStopSuccessor(metricBaselineIds!, fromId) === toId;
      const expandedLeg = direction === 'inbound'
        ? reachStopPredecessor(routeIds, fromId) === toId
        : reachStopSuccessor(routeIds, fromId) === toId;
      if (baseLeg && !expandedLeg) metricTransitionLength = REACH_METRIC_ROUTE_BASELINE_STOP_COUNT;
    }
  }
  const transitionIds: readonly string[] = metricTransitionLength !== null ? metricBaselineIds!
    : transitionVersion === null ? sourceIds : reachStopIdsForVersion(transitionVersion)!;
  const inRouteTransition = transitionVersion !== null || metricTransitionLength !== null;
  const cycleVersion = migrating && (sourceVersion as number) < 4 ? routeVersion
    : state.cycleItineraryVersion;
  if (productionRoute && (!migrating || (sourceVersion as number) >= 4)
    && (state.direction !== 'outbound' && state.direction !== 'inbound'
      || !Number.isSafeInteger(cycleVersion) || (cycleVersion as number) < 4
      || (cycleVersion as number) > routeVersion
      || ((cycleVersion as number) !== routeVersion
        && !reachStopIdsForVersion(cycleVersion as number)))) return null;
  const cycleIds = productionRoute
    ? (cycleVersion === routeVersion ? route.map((stop) => stop.id)
      : reachStopIdsForVersion(cycleVersion as number)!) : sourceIds;
  const transitionDirection: ReachDirection = metricTransitionLength !== null ? direction
    : transitionVersion !== null && transitionVersion >= 4 ? direction : 'outbound';
  const predecessor = reachStopPredecessor;
  const successor = reachStopSuccessor;
  // One-way expeditions briefly sent a journey that was heading home to the next outbound stop instead. Such a leg is
  // still honest travel: finish it, then resume the return.
  const misdirected = (fromId: unknown, toId: unknown): boolean => expedition && direction === 'inbound' && !inRouteTransition
    && typeof fromId === 'string' && successor(routeIds, fromId) === toId;
  const currentRef = destinationRef(destination);
  const expectedBodyId = currentRef.kind === 'star'
    ? currentRef.starId.startsWith('l')
      ? LANDMARKS[Number(currentRef.starId.slice(1))]?.id
      : `s${currentRef.starId.slice(1)}-star`
    : currentRef.kind === 'landmark' ? currentRef.landmarkId
    : currentRef.kind === 'galaxy' ? `galaxy:${currentRef.galaxyId}` : currentRef.bodyId;
  const pointDestination = currentRef.kind === 'landmark' || currentRef.kind === 'galaxy';
  // Large-scale preview shots have larger departure envelopes.
  const pointOffsetLimit = destination.id === 'l-v14-quipu' ? 3e22
    : destination.id === 'l-v14-bootes' || destination.id === 'l-v14-sloan' ? 4e22
    : destination.id === 'l-v14-bullet' || destination.id === 'l-v16-3c236' ? 3e21 : 1e21;
  const presentationLimit = pointDestination ? REACH_MAX_PRESENTATION_KM : REACH_MAX_LOCAL_KM;
  const phaseOffsetLimit = metricRoute ? presentationLimit : pointDestination ? pointOffsetLimit : 1e15;
  if (metricRoute && !finale && phase.kind !== 'cruise'
    && !isReachBoundedVector(state.camera.position,
      pointDestination ? REACH_MAX_ANCHOR_KM + 2 * presentationLimit : 2 * presentationLimit)) return null;
  const expectedFrame = destinationSystem(destination);
  if (currentRef.kind === 'galaxy' && (!/^g(0|[1-9]\d*)$/.test(currentRef.galaxyId)
    || destination.id !== expectedBodyId)) return null;
  if (currentRef.kind === 'landmark' && ((!metricRoute && ![...LANDMARKS, ...REACH_STAGE1_LANDMARKS, ...REACH_STAGE2_LANDMARKS,
    ...REACH_STAGE3_LANDMARKS, ...REACH_V12_STAGE1_LANDMARKS, ...REACH_V12_STAGE2_LANDMARKS, ...REACH_V12_STAGE3_LANDMARKS,
    ...REACH_V12_STAGE4_LANDMARKS, ...REACH_V13_STAGE1_LANDMARKS, ...REACH_V13_STAGE2_LANDMARKS,
    ...REACH_V13_STAGE3_LANDMARKS, ...REACH_V13_STAGE4_LANDMARKS, ...REACH_V14_STAGE1_LANDMARKS,
    ...REACH_V14_STAGE2_LANDMARKS, ...REACH_V14_STAGE3_LANDMARKS, ...REACH_V14_STAGE4_LANDMARKS,
    ...REACH_V15_LANDMARKS, ...REACH_V16_LANDMARKS, ...REACH_V16_STAGE2_LANDMARKS, ...REACH_V16_STAGE3_LANDMARKS, ...REACH_V16_STAGE4_LANDMARKS, ...REACH_V17_LANDMARKS]
    .some((entry) => entry.id === expectedBodyId && !isSystemLandmark(entry)))
    || destination.id !== expectedBodyId)) return null;
  if (state.frame.starId !== expectedFrame
    || state.camera.referenceId !== (pointDestination ? 'sun' : expectedBodyId)) return null;
  // A placement belongs to a spacecraft on this route, in the Solar System frame or about to be reached from another.
  if (Object.hasOwn(state, 'nearEarthPlacements') && !(validNearEarth(state.nearEarthPlacements)
    && state.nearEarthPlacements.every(({ bodyId }) => route.some((stop) => stop.id === bodyId)
      && (expectedFrame === 'c0' || (phase.kind === 'departure' && phase.nextId === bodyId))))) return null;
  const binaryTargets = [ALPHA_BARY_ID, `s${ALPHA_A_INDEX}-star`, `s${ALPHA_B_INDEX}-star`];
  if (phase.kind !== 'binary' && state.camera.targetId !== expectedBodyId) return null;
  if (phase.kind !== 'observe' && phase.kind !== 'dwell' && state.camera.autoOrbit !== 0) return null;
  if (phase.kind === 'observe' || phase.kind === 'dwell' || phase.kind === 'demonstration') {
    if (destination.profile === 'moon' || state.camera.flight !== null) return null;
  } else if (phase.kind === 'flyby') {
    if (destination.profile !== 'moon' || phase.bodyId !== state.destinationId
      || !nonzeroVec(phase.offset) || !quat(phase.orientation)
      || !unit(phase.up) || state.camera.flight !== null) return null;
  } else if (phase.kind === 'departure') {
    if (phase.sourceId !== expectedBodyId || typeof phase.nextId !== 'string'
      || !route.some((stop) => stop.id === phase.nextId) || !hasBody(phase.nextId)
      || (phase.nextId !== (inRouteTransition
        ? transitionDirection === 'inbound'
          ? predecessor(transitionIds, state.destinationId) : successor(transitionIds, state.destinationId)
        : direction === 'inbound' ? predecessor(cycleIds, state.destinationId)
          : successor(cycleIds, state.destinationId)) && !misdirected(state.destinationId, phase.nextId))
      || !(metricRoute ? isReachBoundedVector(phase.offset, phaseOffsetLimit) && phase.offset.some(n => n !== 0)
        : pointDestination ? interstellarVec3(phase.offset, pointOffsetLimit) && phase.offset.some(n => n !== 0)
        : nonzeroVec(phase.offset)) || !quat(phase.orientation) || !unit(phase.up)
      || !finite(phase.orbitRate) || Math.abs(phase.orbitRate) > 1
      || !finite(phase.radialSpeed) || !finite(phase.endRadius) || phase.endRadius <= 0
      || (metricRoute ? phase.endRadius > phaseOffsetLimit
        || !duration(phase.duration) || phase.radialSpeed < 0 || phase.radialSpeed * phase.duration > phaseOffsetLimit
        : phase.endRadius >= phaseOffsetLimit)
      || (Object.hasOwn(phase, 'bodyTurn') && !bodyTurn(phase.bodyTurn, destination))
      || (Object.hasOwn(phase, 'encounterMotion') && !encounterMotion(phase.encounterMotion, destination))
      || state.camera.flight !== null) return null;
  } else if (phase.kind === 'cruise') {
    const flight = state.camera.flight;
    if (!record(flight) || flight.targetId !== expectedBodyId
      || !duration(flight.duration, REACH_TIMING_LIMITS.cruise) || !progress(flight.elapsed, flight.duration)
      || flight.duration !== phase.duration || flight.elapsed !== phase.elapsed
      || !cruiseOffset(flight.startOffset) || flight.startOffset.every(n => n === 0)
      || !unit(flight.endDirection)
      || !finite(flight.endDistance) || flight.endDistance <= 0
      || (metricRoute ? flight.endDistance > phaseOffsetLimit : flight.endDistance >= phaseOffsetLimit)
      || !quat(flight.startOrientation) || (flight.up !== null && !unit(flight.up))
      || typeof flight.gentleStart !== 'boolean'
      || (flight.cinematicCruise !== undefined && typeof flight.cinematicCruise !== 'boolean')
      || (flight.rollDelta !== undefined && (!finite(flight.rollDelta)
        || ![-Math.PI, -Math.PI / 2, 0, Math.PI / 2, Math.PI].some(
          (angle) => Math.abs(angle - (flight.rollDelta as number)) < 1e-9)))
      || (Object.hasOwn(flight, 'bodyTurn') && !(record(state.odometer) && record(state.odometer.leg)
        && bodyTurn(flight.bodyTurn, route.find((stop) => stop.id === (state.odometer as { leg: { fromId: unknown } }).leg.fromId))))) return null;
  } else if (phase.kind === 'binary') {
    if ((metricRoute && !(routeInput as ReachRoute).preserveV17Presentation)
      || state.destinationId !== 'alpha-centauri-ab'
      || !binaryTargets.includes(state.camera.targetId as string)
      || state.camera.flight !== null
      || typeof phase.shot !== 'string' || executable?.kind !== 'alpha-binary'
      || alphaShotSeconds(phase.shot, executable.shots) !== phase.duration
      || !vec3(phase.entryPosition) || !vec3(phase.entryTarget)
      || !unit(phase.side) || !unit(phase.up)) return null;
  } else if (phase.kind === 'cosmicScale') {
    if (!finale || state.destinationId !== 'earth' || direction !== 'outbound' || state.camera.flight !== null
      || state.camera.autoOrbit !== 0 || !duration(phase.duration, REACH_COSMIC_SCALE_FINALE_LIMITS.phaseMax)
      || !progress(phase.elapsed, phase.duration)
      || !restoredFinaleDurations(phase.duration, configured)
      || !finite(phase.simulationEpoch) || phase.simulationEpoch < 2_000_000 || phase.simulationEpoch > 3_000_000
      || (record(state.odometer) && state.odometer.leg !== null)) return null;
    const latch = record(state.cosmicFinale) ? state.cosmicFinale.latchRoundTrip : undefined;
    const trips = record(state.odometer) ? state.odometer.roundTrips : undefined;
    if (latch !== undefined && (!Number.isSafeInteger(latch) || (latch as number) < 0
      || (latch as number) > ((trips as number) ?? REACH_MAX_ROUND_TRIPS))) return null;
  } else return null;

  let resolvedLeg: ReachDistanceLeg | undefined;
  if (metricRoute && state.odometer === undefined) return null;
  if (state.odometer !== undefined) {
    const odometer = state.odometer;
    if (!record(odometer) || !finite(odometer.completedKm) || odometer.completedKm < 0
      || !Number.isSafeInteger(odometer.roundTrips)
      || (odometer.roundTrips as number) < 0 || (odometer.roundTrips as number) > REACH_MAX_ROUND_TRIPS
      || (!metricRoute && odometer.completedKm > maxCompletedKm(odometer.roundTrips as number, route.length))
      || (odometer.leg !== null && (!record(odometer.leg)
        || typeof odometer.leg.fromId !== 'string' || !hasBody(odometer.leg.fromId)
        || typeof odometer.leg.toId !== 'string' || !hasBody(odometer.leg.toId)
        || !finite(odometer.leg.distanceKm) || odometer.leg.distanceKm < 0 || odometer.leg.distanceKm > (metricRoute ? REACH_MAX_MODELED_LEG_KM * (1 + 8 * Number.EPSILON) : MAX_LEG_KM)
        || !finite(odometer.leg.departureJd) || odometer.leg.departureJd < 2_000_000
        || odometer.leg.departureJd > 3_000_000))) return null;
    if (metricRoute) {
      const completed = odometer.completedDistanceParts;
      if (!isReachDistanceParts(completed) || reachDistanceKm(completed) !== odometer.completedKm) return null;
      const cycleLegs = 2 * (route.length - 1);
      const index = metricRouteExpanding ? routeIds.indexOf(state.destinationId as string) : state.routeIndex as number;
      const latch = state.cosmicFinale;
      if (latch !== undefined && (!record(latch) || !Number.isSafeInteger(latch.latchRoundTrip)
        || (latch.latchRoundTrip as number) < 0 || (latch.latchRoundTrip as number) > (odometer.roundTrips as number)
        || (latch.awaitingEarthFinale !== undefined && latch.awaitingEarthFinale !== true))) return null;
      const returning = expedition && direction === 'outbound' && !inRouteTransition
        && ((phase.kind === 'departure' && index === route.length - 1 && phase.nextId === 'earth')
          || (phase.kind === 'cruise' && index === 0));
      if (returning !== (record(latch) && latch.awaitingEarthFinale === true)) return null;
      if ((returning || finale) && (!record(latch) || latch.latchRoundTrip !== odometer.roundTrips
        || odometer.completedKm <= 0)) return null;
      // Previous trips may include V17.1 reverse routes. The current expedition counts
      // its last outbound leg before the direct flight, then the flight before incrementing trips.
      const currentLegs = finale ? route.length : returning ? route.length - 1
        : (direction === 'outbound' ? index : cycleLegs - index) - Number(phase.kind === 'cruise');
      const terminalOutboundObservation = direction === 'outbound' && index === route.length - 1
        && (phase.kind === 'demonstration' || phase.kind === 'dwell' || phase.kind === 'flyby');
      if (currentLegs < 0 || (direction === 'inbound' && index === 0 && phase.kind !== 'cruise')
        || (direction === 'outbound' && index === route.length - 1 && phase.kind !== 'cruise'
          && !terminalOutboundObservation && !returning)) return null;
      // A misdirected return adds at most the way back out and home again to the distance a journey can have covered.
      const maxLegs = cycleLegs * (odometer.roundTrips as number) + currentLegs
        + (expedition && (direction === 'inbound' || (odometer.roundTrips as number) > 0) ? cycleLegs : 0);
      const max = addReachDistance(REACH_ZERO_DISTANCE, maxLegs * REACH_MAX_MODELED_LEG_KM
        * (1 + 8 * Number.EPSILON));
      if (compareReachDistance(completed, max) > 0) return null;
      const snapshotRoute = (routeInput as ReachRoute).navigation!.snapshotLeg;
      const estimated = odometer.completedEstimatedLegs as number;
      if (snapshotRoute ? !Number.isSafeInteger(estimated) || estimated < 0
        || estimated > maxLegs
        : Object.hasOwn(odometer, 'completedEstimatedLegs')) return null;
    } else if (Object.hasOwn(odometer, 'completedDistanceParts')) return null;
    if (phase.kind === 'cosmicScale' ? odometer.leg !== null
      : phase.kind === 'departure' ? !record(odometer.leg) || odometer.leg.fromId !== state.destinationId
      || odometer.leg.toId !== phase.nextId
      : phase.kind === 'cruise' ? !record(odometer.leg)
        || (odometer.leg.fromId !== (inRouteTransition
          ? transitionDirection === 'inbound'
            ? successor(transitionIds, state.destinationId) : predecessor(transitionIds, state.destinationId)
          : direction === 'inbound' ? successor(cycleIds, state.destinationId)
            : predecessor(cycleIds, state.destinationId)) && !misdirected(odometer.leg.fromId, state.destinationId))
        || odometer.leg.toId !== state.destinationId
        : odometer.leg !== null) return null;
    if (metricRoute && active) {
      const { fromId, toId, departureJd, distanceKm, astronomicalEpochJdTdb, snapshot } = odometer.leg as unknown as ReachDistanceLeg;
      const navigation = (routeInput as ReachRoute).navigation!;
      if (navigation.astronomicalEpochJdTdb
        ? !finite(astronomicalEpochJdTdb) || astronomicalEpochJdTdb < 2_000_000 || astronomicalEpochJdTdb > 3_000_000
        : Object.hasOwn(odometer.leg as object, 'astronomicalEpochJdTdb')) return null;
      try {
        const epoch = astronomicalEpochJdTdb ?? departureJd;
        let expectedKm: number;
        if (navigation.snapshotLeg) {
          if (!isReachLegSnapshot(snapshot)) return null;
          const current = navigation.snapshotLeg(fromId, toId, epoch);
          expectedKm = recalibratedLegKm(snapshot.from, snapshot.to);
          if (snapshot.revision === current.revision) {
            const close = (a: number, b: number) => Math.abs(a - b)
              <= 8 * Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
            const samePoint = (a: typeof snapshot.from, b: typeof snapshot.from) =>
              a.originKm.every((value, i) => close(value, b.originKm[i]))
              && a.offsetKm.every((value, i) => close(value, b.offsetKm[i]));
            if (snapshot.basis !== current.basis || !samePoint(snapshot.from, current.from)
              || !samePoint(snapshot.to, current.to)) return null;
          }
        } else {
          if (Object.hasOwn(odometer.leg as object, 'snapshot')) return null;
          expectedKm = reachNavigationLegKm(navigation, fromId, toId, epoch);
        }
        // Node and WebView2 can round the same norm differently at a few ULPs.
        if (Math.abs(expectedKm - distanceKm) > expectedKm * (4 * Number.EPSILON)) return null;
        resolvedLeg = { fromId, toId, departureJd, distanceKm: snapshot ? distanceKm : expectedKm,
          ...(snapshot ? { snapshot } : {}),
          ...(astronomicalEpochJdTdb === undefined ? {} : { astronomicalEpochJdTdb }) };
      } catch { return null; }
    }
  }

  const parsed = state as unknown as ReachJourneyState;
  const remappedIndex = route.findIndex((stop) => stop.id === parsed.destinationId);
  return { ...parsed, itinerary: { id: routeId, version: routeVersion },
    routeIndex: remappedIndex,
    ...(resolvedLeg && parsed.odometer ? { odometer: { ...parsed.odometer, leg: resolvedLeg } } : {}),
    direction, cycleItineraryVersion: productionRoute ? cycleVersion as number : routeVersion,
  ...(transitionVersion !== null ? { transitionFromVersion: transitionVersion } : {}),
  ...(metricTransitionLength !== null ? { transitionFromRouteLength: metricTransitionLength } : {}) };
}

/** Minimal frame hints from stored checkpoint bytes so the universe can load gateway star bodies before validation. */
export function reachCheckpointStarFrame(raw: string | null): { starId: string; jd: number } | null {
  if (raw === null) return null;
  try {
    const state = JSON.parse(raw);
    if (!record(state) || !record(state.frame) || typeof state.frame.starId !== 'string') return null;
    if (!record(state.simulation) || !finite(state.simulation.jd)
      || state.simulation.jd < 2_000_000 || state.simulation.jd > 3_000_000) return null;
    return { starId: state.frame.starId, jd: state.simulation.jd };
  } catch { return null; }
}

export type ReachCheckpointUniverse = {
  get(id: string): unknown;
  system(id: string): { get(id: string): unknown; star?: { id: string } };
  landmark(id: string): unknown;
  galaxies: Parameters<typeof reachGalaxyIndex>[0];
  current: { starId: string };
  switchTo(starId: string, jd: number, t: number): void;
  update(jd: number, t: number): void;
};

/** Resolve checkpoint body ids against the active route, mirroring production journey restore. */
export function reachCheckpointHasBody(universe: ReachCheckpointUniverse,
  routeStops: readonly ReachStop[]): (id: string) => boolean {
  return (id: string) => {
    const stop = routeStops.find((candidate) => candidate.id === id);
    if (stop) {
      const ref = destinationRef(stop);
      if (ref.kind === 'landmark') return !!universe.landmark(ref.landmarkId);
      if (ref.kind === 'galaxy') {
        try { reachGalaxyIndex(universe.galaxies, ref.galaxyId); return true; } catch { return false; }
      }
      const system = universe.system(ref.kind === 'star' ? ref.starId : ref.systemId);
      return !!(ref.kind === 'star' ? system.star : system.get(ref.bodyId));
    }
    if (universe.get(id) || universe.system('c0').get(id)) return true;
    if (id === ALPHA_BARY_ID || id === `s${ALPHA_A_INDEX}-star` || id === `s${ALPHA_B_INDEX}-star`)
      return !!universe.system(ALPHA_SYSTEM_ID).get(id);
    return routeStops.some((candidate) => {
      const ref = destinationRef(candidate);
      return ref.kind === 'star' && universe.system(ref.starId).star?.id === id;
    });
  };
}

export function primeUniverseForReachCheckpoint(universe: ReachCheckpointUniverse, raw: string | null,
  timeSeconds: number): void {
  const frameHint = reachCheckpointStarFrame(raw);
  if (frameHint === null) return;
  if (universe.current.starId !== frameHint.starId)
    universe.switchTo(frameHint.starId, frameHint.jd, timeSeconds);
  universe.update(frameHint.jd, timeSeconds);
}

export function loadReachJourney(store: ReachJourneyStore, route: readonly ReachRouteStop[] | ReachRoute,
  hasBody: (id: string) => boolean): ReachJourneyState | null {
  try { return parseReachJourney(store.read(), route, hasBody); } catch { return null; }
}

/** A rejected checkpoint remains in storage for recovery instead of being replaced by a fresh voyage. */
export function inspectReachJourneyStore(store: ReachJourneyStore, route: ReachRoute,
  hasBody: (id: string) => boolean,
  configured?: Parameters<typeof restoredFinaleDurations>[1]): { state: ReachJourneyState | null; canWrite: boolean } {
  try {
    const raw = store.read();
    const state = parseReachJourney(raw, route, hasBody, configured);
    return { state, canWrite: raw === null || state !== null };
  } catch { return { state: null, canWrite: false }; }
}

export function saveReachJourney(store: ReachJourneyStore, state: ReachJourneyState): boolean {
  if (state.schema === 2 && !isExpeditionTimingRoute(state.itinerary.id)) return false;
  try { store.write(JSON.stringify(state)); return true; } catch { return false; }
}

function recoveryCapable(store: ReachJourneyStore): store is LocalStorageReachJourneyStore {
  return store instanceof LocalStorageReachJourneyStore
    || (typeof (store as LocalStorageReachJourneyStore).readRecovery === 'function'
      && typeof (store as LocalStorageReachJourneyStore).writeRecovery === 'function');
}

export function readPreExpansionRecovery(store: ReachJourneyStore): ReachPreExpansionRecoveryRecord | null {
  const raw = recoveryCapable(store) ? store.readRecovery() : null;
  if (raw === null) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!record(value) || value.schema !== REACH_PRE_EXPANSION_RECOVERY_SCHEMA
    || value.metric !== REACH_RECALIBRATED_METRIC || !record(value.itinerary)
    || typeof value.checkpointBytes !== 'string' || !finite(value.capturedAtMs)) return null;
  return value as ReachPreExpansionRecoveryRecord;
}

export function shouldCapturePreExpansionRecovery(raw: string | null, route: ReachRoute,
  hasBody: (id: string) => boolean, store: ReachJourneyStore): boolean {
  if (raw === null || !isMetricRouteExpanding(route)) return false;
  if (readPreExpansionRecovery(store) !== null) return false;
  const state = parseReachJourney(raw, route, hasBody);
  if (state === null) return false;
  let parsed: Record<string, unknown>;
  try { parsed = JSON.parse(raw); } catch { return false; }
  const remapped = parsed.routeIndex !== state.routeIndex;
  const transitionAdded = state.transitionFromRouteLength !== undefined
    && !Object.hasOwn(parsed, 'transitionFromRouteLength');
  return remapped || transitionAdded;
}

export function capturePreExpansionRecovery(store: ReachJourneyStore, raw: string,
  route: ReachRoute): boolean {
  if (!recoveryCapable(store)) return false;
  const journeyKey = store instanceof LocalStorageReachJourneyStore ? store.journeyKey
    : reachDevelopmentJourneyKey(route);
  const payload: ReachPreExpansionRecoveryRecord = {
    schema: REACH_PRE_EXPANSION_RECOVERY_SCHEMA,
    journeyKey,
    itinerary: { id: route.id, version: route.version },
    metric: REACH_RECALIBRATED_METRIC,
    checkpointBytes: raw,
    capturedAtMs: Date.now(),
  };
  try {
    const json = JSON.stringify(payload);
    store.writeRecovery(json);
    const readback = store.readRecovery();
    return readback === json && JSON.parse(readback).checkpointBytes === raw;
  } catch { return false; }
}

/** Guards the first expanded-route persistence behind a verified pre-migration byte copy. */
export function saveReachJourneyCheckpoint(store: ReachJourneyStore, route: ReachRoute,
  state: ReachJourneyState, hasBody: (id: string) => boolean,
  configured?: Parameters<typeof restoredFinaleDurations>[1]): boolean {
  const raw = store.read();
  const outgoing = JSON.stringify(state);
  // A save that the next start would reject must never replace one that it would accept.
  if (parseReachJourney(outgoing, route, hasBody, configured) === null) {
    console.warn('Reach checkpoint was not saved because it could not be restored');
    return false;
  }
  if (raw !== null && raw !== outgoing
    && shouldCapturePreExpansionRecovery(raw, route, hasBody, store)
    && !capturePreExpansionRecovery(store, raw, route)) return false;
  return saveReachJourney(store, state);
}

/** Explicit owner recovery: restore the archived pre-expansion bytes to the active journey key. */
export function restorePreExpansionRecoveryCheckpoint(store: ReachJourneyStore): boolean {
  if (!recoveryCapable(store)) return false;
  const recovery = readPreExpansionRecovery(store);
  if (!recovery) return false;
  try {
    store.write(recovery.checkpointBytes);
    return store.read() === recovery.checkpointBytes;
  } catch { return false; }
}

/** Keep one unreadable checkpoint sample for diagnosis; not a rollback source. */
export function preserveRejectedReachCheckpoint(store: LocalStorageReachJourneyStore): void {
  const raw = store.read();
  if (raw === null || store.readRejected() !== null) return;
  try {
    store.writeRejected(JSON.stringify({
      schema: 1, capturedAtMs: Date.now(), checkpointBytes: raw,
    }));
  } catch { /* storage must not stop the voyage */ }
}
