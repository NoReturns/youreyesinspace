import type { ReachObservation } from './ReachInfoCard';
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { CameraController } from '../camera/CameraController';
import type { CelestialBody } from '../core/CelestialBody';
import { DAY_S, PARSEC_KM } from '../core/constants';
import { StarSystem } from '../core/StarSystem';
import type { TimeSystem } from '../core/TimeSystem';
import type { Universe } from '../core/Universe';
import { SOLAR_SYSTEM } from '../data/solarSystem';
import { LANDMARKS, isSystemLandmark } from '../data/landmarks';
import { LANDMARK_IMAGES } from '../data/landmarkImages';
import {
  REACH_ITINERARY_ID, REACH_ITINERARY_VERSION,
  reachStopIdsForVersion, REACH_METRIC_ROUTE_BASELINE_STOP_IDS,
  reachStopPredecessor, reachStopSuccessor, V8_STOP_IDS, V9_STOP_IDS, type ReachDirection,
  type JourneyPhase, type Quat, type ReachFlightState, type ReachJourneyState, type ReachTimingCheckpoint, type Vec3,
} from './JourneyState';
import { ReachTiming } from './ReachTiming';
import { REACH_MAINTENANCE_IDS_SET, reachLmcClosePose, reachLmcCruiseAim, reachSombreroVantage } from './ReachLegacyMaintenance';
import { reachBlackHoleVantage } from './ReachBlackHoleEncounter';
import { CARTWHEEL_GALAXY_ID, HORSESHOE_GALAXY_ID, QUINTET_GALAXY_ID, reachImageAxes, reachImageVantage } from './ReachEncounterImages';
import { reachGalaxyIndex, reachGalaxyVantage } from './ReachGalaxyEncounter';
import { addReachDistance, reachDistanceKm, REACH_ZERO_DISTANCE, type ReachDistanceParts } from './ReachDistanceAccumulator';
import { reachDevelopmentJourneyKey, reachNavigationLegKm, recalibratedLegKm, REACH_RECALIBRATED_METRIC,
  REACH_LOCAL_ROUTE_ID } from './ReachNavigation';
import { geometricLegKm, type ReachDistanceLeg } from './ReachOdometer';
import { destinationRef, destinationSystem, REACH_NEARBY_OBSERVATION_RADII,
  REACH_NEARBY_STAR_PREVIEWS, REACH_PROXIMA_PILOT, REACH_ALPHA_CENTAURI_PREVIEW,
  type ReachRoute, type ReachStop } from './ReachDestinations';
import { applyNearEarth, captureNearEarth, clearNearEarth, isReachNearEarthId, nearEarthDirection,
  nearEarthOffset, placeNearEarth,
  REACH_NEAR_EARTH_IDS } from './ReachNearEarthPlacement';
import { isReachCraft, reachCraftOrbitRate, reachCraftVantage } from './ReachSpacecraft';
import { reachArrivalTraceEnabled } from './ReachArrivalTrace';
import { canHoldTimingEndpoint, isExpeditionTimingRoute, restoredFinaleDurations, REACH_TIMING_LIMITS, type ReachExpeditionTiming, type TimingContext,
  type TimingRecipe, type TimingResolution } from './ReachExpeditionTiming';
import { ALPHA_A_INDEX, ALPHA_B_INDEX, ALPHA_BARY_ID, ALPHA_SYSTEM_ID, ReachAlphaCinematic } from './ReachAlphaCentauri';
import { ReachSagittariusPreview } from './ReachSagittariusPreview';
import { ALPHA_BINARY_TOUR_R3, alphaTourSegment, stepAlphaTour } from './recipes/AlphaBinaryTourR3';
import { MIRA_CAMERA_MOTION } from './recipes/CameraObservation04C1';
import { M60_UCD1_CAMERA_MOTION } from './recipes/CameraObservation04C5';
import { M49_CAMERA_MOTION } from './recipes/CameraObservation04C6';
import { subjectCameraAxis, subjectCameraDegrees, subjectMotion, subjectReframeDegrees, type SubjectMotion } from './recipes/V17SubjectMotion';
import { ALPHA_BINARY_SHOTS_R1, hasAuthoredDemonstration, observationDegrees, recipeIdFor, recipeRevision, SAGITTARIUS_SEQUENCE_R1,
  type RecipeRevision, type SpatialCameraDefinition } from './ReachRecipeRevisions';

import { isReachStage3Encounter, reachStage3BodyRadiusKm, reachStage3Stops } from './ReachStage3';
import { isReachV12Encounter, REACH_V12_STAGE1_STOPS, reachV12ObserveSeconds } from './ReachV12Stage1';
import { isReachV12Stage2Encounter, REACH_V12_STAGE2_STOPS, reachV12Stage2ObserveSeconds } from './ReachV12Stage2';
import { isReachV12Stage3Encounter, REACH_V12_STAGE3_STOPS, reachV12Stage3ObserveSeconds } from './ReachV12Stage3';
import { isReachV12Stage4Encounter, REACH_V12_STAGE4_STOPS, reachV12Stage4ObserveSeconds } from './ReachV12Stage4';
import { isReachV13Stage1Encounter, REACH_V13_STAGE1_INSERTIONS,
  reachV13Stage1ObserveSeconds } from './ReachV13Stage1';
import { isReachV13Stage2Encounter, reachV13Stage2Following,
  reachV13Stage2ObserveSeconds } from './ReachV13Stage2';
import { isReachV13Stage3Encounter, reachV13Stage3Following,
  reachV13Stage3ObserveSeconds } from './ReachV13Stage3';
import { isReachV13Stage4Encounter, reachV13Stage4Following,
  reachV13Stage4ObserveSeconds } from './ReachV13Stage4';
import { isReachV14Stage1Encounter, REACH_V14_STAGE1_INSERTIONS, REACH_V14_STAGE1_STOPS,
  reachV14Stage1ObserveSeconds } from './ReachV14Stage1';
import { isReachV14Stage2Encounter, REACH_V14_STAGE2_INSERTIONS, REACH_V14_STAGE2_STOPS,
  reachV14Stage2ObserveSeconds } from './ReachV14Stage2';
import { isReachV14Stage3Encounter, REACH_V14_STAGE3_INSERTIONS, REACH_V14_STAGE3_STOPS,
  REACH_V14_TURNAROUND_REVIEWS, reachV14Stage3ObserveSeconds } from './ReachV14Stage3';
import { isReachV14Stage4Encounter, REACH_V14_STAGE4_INSERTIONS, REACH_V14_STAGE4_STOPS,
  reachV14Stage4ObserveSeconds } from './ReachV14Stage4';
import { REACH_V14_EXTRAGALACTIC_ORDER } from './ReachV14Route';
import { isReachV15Encounter, REACH_V15_STOPS } from './ReachV15Preview';
import { isReachV17Encounter, reachV17Hold, reachV17Visibility } from './ReachV17';
import { REACH_V17_STAGE1_STOPS } from './ReachV17Stage1';
import { REACH_V17_STAGE2_STOPS } from './ReachV17Stage2';
import { REACH_V17_STAGE3_STOPS } from './ReachV17Stage3';
import { REACH_V17_STAGE4_STOPS } from './ReachV17Stage4';
import { reachV18Batch1Axes, V18_CLOCK_LEAD, V18_DEPARTURE_SECONDS, v18TurnRate, v18WorldPose } from './ReachV18Batch1';
import { isReachV18Batch2Encounter, V18_BODY_DEPARTURE_SECONDS, v18BodyAxes, v18BodyLeaves, v18BodyPose, type ReachV18Batch2Encounter } from './ReachV18Batch2';
import { isReachBodyEncounter, isV18Encounter, V18_STOPS, v18BodyTurnRate, v18Motion, v18StopsAfter, type V18Encounter } from './ReachV18Registry';
import { SYSTEM_POLE } from './ReachV18Systems';
import { isReachV16Encounter, REACH_V16_STOPS, reachV16Hold } from './ReachV16Stage1';
import { isReachV16Stage4Encounter, REACH_V16_STAGE4_STOPS, reachV16Stage4Hold } from './ReachV16Stage4';
import { isReachV16Stage3Encounter, REACH_V16_STAGE3_STOPS, reachV16Stage3Hold } from './ReachV16Stage3';
import { isReachV16Stage2Encounter, REACH_V16_STAGE2_STOPS, reachV16Stage2Hold } from './ReachV16Stage2';
import { insertReachV15Stops } from './ReachV15Route';
import { ORC1_ENCOUNTER, ORC1_HOLD_SECONDS } from './ReachV15Orc1';
import { isReachV15BatchEncounter, reachV15BatchObserveSeconds } from './ReachV15Stage1Batch';
import { isReachV15Stage2Encounter, reachV15Stage2ObserveSeconds } from './ReachV15Stage2';
import { isReachV15Stage3Encounter, reachV15Stage3ObserveSeconds } from './ReachV15Stage3';
import { isReachV15Stage4Encounter, reachV15Stage4ObserveSeconds } from './ReachV15Stage4';
import { REACH_STAGE2_STOPS } from './ReachStage2';
import { REACH_STAGE1_STOPS, reachDeveloperPose, type ReachDeveloperEncounter } from './ReachStage1';
import { BOOTES_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS } from './survey/BootesVoidChoreography';
import { COMA_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS } from './survey/ComaClusterChoreography';
import { SURVEY_BOOTES_LEAVING_CROWD_ID } from './survey/SurveyBootesMotion';
import { SURVEY_COMA_INSIDE_CROWD_ID } from './survey/SurveyComaMotion';
import { REACH_V18_INTEGRATION_COMA } from './ReachV18ComaFlag';
import { effectiveStarPresentation, STELLAR_PHOTOSPHERE_MOTION_ID, stellarPhotosphereBinding } from './ReachStellarPhotosphereIntegration';

/** Seconds of the integrated photosphere's presentation clock that run during the final approach. */
const STELLAR_CLOCK_LEAD = 20;

type Stop = ReachStop;
export const REACH_ALPHA_DESTINATION_ID = 'alpha-centauri-ab';
const nearbyStar = (id: string, starId: string, label: string): Stop => ({
  id, profile: 'star', label, ref: { kind: 'star', starId },
  starPresentation: { observationDistanceRadii: REACH_NEARBY_OBSERVATION_RADII,
    surfaceMotion: 0.6, coronaMotion: 0.2, colorWarmth: 0 },
});
const landmarkStar = (landmarkId: string, label: string): Stop => {
  const index = LANDMARKS.findIndex((entry) => entry.id === landmarkId && entry.kind === 'star' && entry.star);
  if (index < 0) throw new Error(`Missing stellar landmark ${landmarkId}`);
  return nearbyStar(`star:l${index}`, `l${index}`, label);
};
const photographedLandmark = (id: string, label: string): Stop => ({
  id, profile: 'landmark', label, ref: { kind: 'landmark', landmarkId: id },
});

const systemBody = (id: string, systemId: string, label: string): Stop => ({
  id, profile: 'star', label, ref: { kind: 'body', systemId, bodyId: id },
});
const pulsar = (id: string, label: string): Stop => {
  const index = LANDMARKS.findIndex((entry) => entry.id === id && isSystemLandmark(entry));
  if (index < 0) throw new Error(`Missing pulsar landmark ${id}`);
  return systemBody(id, `l${index}`, label);
};
/** Stage 1 authored encounters, shared by V9 production and isolated previews.
 * Keep existing catalogue identities and SMC -> M31 -> M33 outbound grouping.
 */
export const REACH_V9_STAGE1_STOPS: readonly Stop[] = [
  photographedLandmark('l-ngc346', 'NGC 346'),
  landmarkStar('l-m31v1', "Hubble's V1 Cepheid"),
  photographedLandmark('l-ngc604', 'NGC 604'),
];

export const REACH_V9_STAGE2_STOPS: readonly Stop[] = [
  { id: 'galaxy:g4', profile: 'galaxy', label: 'Small Magellanic Cloud', ref: { kind: 'galaxy', galaxyId: 'g4' } },
  { id: 'galaxy:g1', profile: 'galaxy', label: 'Andromeda (M31)', ref: { kind: 'galaxy', galaxyId: 'g1' } },
  { id: 'galaxy:g25', profile: 'galaxy', label: 'Virgo A (M87)', ref: { kind: 'galaxy', galaxyId: 'g25' } },
];

/** Approved whole-galaxy development set; catalogue order and production history are untouched. */
export const REACH_V9_STAGE3_STOPS: readonly Stop[] = [
  ["g3", "Large Magellanic Cloud"],
  ["g4", "Small Magellanic Cloud"],
  ["g5", "M32"],
  ["g1", "Andromeda (M31)"],
  ["g6", "M110"],
  ["g2", "Triangulum (M33)"],
  ["g16", "NGC 300"],
  ["g14", "Sculptor Galaxy (NGC 253)"],
  ["g20", "Cigar Galaxy (M82)"],
  ["g19", "Bode's Galaxy (M81)"],
  ["g17", "Centaurus A"],
  ["g22", "Pinwheel Galaxy (M101)"],
  ["g36", "M106"],
  ["g23", "Whirlpool Galaxy (M51)"],
  ["g24", "Sombrero Galaxy (M104)"],
  ["g25", "Virgo A (M87)"],

].map<Stop>(([galaxyId, label]) => ({
  id: `galaxy:${galaxyId}`, profile: 'galaxy', label, ref: { kind: 'galaxy', galaxyId },
}));

/** Seven approved internal candidates, isolated from production/history. */
export const REACH_V9_STAGE4_STOPS: readonly Stop[] = [
  { ...systemBody('lmcx1', 'lmcx1', 'LMC X-1'), hostGalaxyId: 'g3',
    blackHolePresentation: { observationDistanceRadii: 182, inclinationDeg: 55 } },
  { ...systemBody('lmcx3', 'lmcx3', 'LMC X-3'), hostGalaxyId: 'g3',
    blackHolePresentation: { observationDistanceRadii: 168, inclinationDeg: 65 } },
  { id: 'l-g1', profile: 'landmark', label: 'Mayall II / G1', hostGalaxyId: 'g1',
    ref: { kind: 'landmark', landmarkId: 'l-g1' } },
  { id: 'l-ngc206', profile: 'landmark', label: 'NGC 206', hostGalaxyId: 'g1',
    ref: { kind: 'landmark', landmarkId: 'l-ngc206' } },
  { ...systemBody('m31star', 'm31star', 'M31*'), hostGalaxyId: 'g1',
    blackHolePresentation: { observationDistanceRadii: 96, inclinationDeg: 50 } },
  { ...systemBody('cenastar', 'cenastar', 'Centaurus A*'), hostGalaxyId: 'g17',
    blackHolePresentation: { observationDistanceRadii: 144, inclinationDeg: 65 } },
  { ...systemBody('m87star', 'b1', 'M87*'), hostGalaxyId: 'g25',
    blackHolePresentation: { observationDistanceRadii: 128, inclinationDeg: 25 } },
];

const SAGITTARIUS_STOP = systemBody('sgra', 'b0', 'Sagittarius A*');

// Presentation only. JourneyState owns the historical and current stop order.
const destinations: readonly Stop[] = [
  { id: 'earth', profile: 'planet' },
  { id: 'iss', profile: 'probe' },
  { id: 'moon', profile: 'moon' },
  { id: 'hubble', profile: 'probe' },
  { id: 'jwst', profile: 'probe' },
  { id: 'mars', profile: 'planet' },
  { id: 'sun', profile: 'sun' },
  { id: 'parker', profile: 'probe' },
  { id: 'mercury', profile: 'planet' },
  { id: 'venus', profile: 'planet' },
  { id: 'phobos', profile: 'moon' },
  { id: 'deimos', profile: 'moon' },
  { id: 'vesta', profile: 'small' },
  { id: 'ceres', profile: 'planet' },
  { id: 'jupiter', profile: 'planet' },
  { id: 'juno', profile: 'probe' },
  { id: 'io', profile: 'moon' },
  { id: 'europa', profile: 'moon' },
  { id: 'ganymede', profile: 'moon' },
  { id: 'callisto', profile: 'moon' },
  { id: 'saturn', profile: 'planet' },
  { id: 'mimas', profile: 'moon' },
  { id: 'enceladus', profile: 'moon' },
  { id: 'tethys', profile: 'moon' },
  { id: 'dione', profile: 'moon' },
  { id: 'rhea', profile: 'moon' },
  { id: 'titan', profile: 'moon' },
  { id: 'iapetus', profile: 'moon' },
  { id: 'halley', profile: 'small' },
  { id: 'uranus', profile: 'planet' },
  { id: 'miranda', profile: 'moon' },
  { id: 'ariel', profile: 'moon' },
  { id: 'umbriel', profile: 'moon' },
  { id: 'titania', profile: 'moon' },
  { id: 'oberon', profile: 'moon' },
  { id: 'neptune', profile: 'planet' },
  { id: 'triton', profile: 'moon' },
  { id: 'pluto', profile: 'planet' },
  { id: 'charon', profile: 'moon' },
  { id: 'haumea', profile: 'planet' },
  { id: 'makemake', profile: 'planet' },
  { id: 'newhorizons', profile: 'probe' },
  { id: 'eris', profile: 'planet' },
  { id: 'pioneer11', profile: 'probe' },
  { id: 'pioneer10', profile: 'probe' },
  { id: 'voyager2', profile: 'probe' },
  { id: 'voyager1', profile: 'probe' },
  REACH_PROXIMA_PILOT.stops[1],
  { id: REACH_ALPHA_DESTINATION_ID, profile: 'star', label: 'Alpha Centauri A/B',
    ref: { kind: 'body', systemId: ALPHA_SYSTEM_ID, bodyId: ALPHA_BARY_ID }, binaryOverview: true },
  nearbyStar('star:c80155', 'c80155', "Barnard's Star"),
  nearbyStar('star:c108500', 'c108500', 'Wolf 359'),
  nearbyStar('star:c49269', 'c49269', 'Lalande 21185'),
  nearbyStar('star:c29786', 'c29786', 'Sirius A'),
  nearbyStar('star:c109365', 'c109365', 'Ross 248'),
  nearbyStar('star:c15247', 'c15247', 'Epsilon Eridani'),
  nearbyStar('star:c7458', 'c7458', 'Tau Ceti'),
  nearbyStar('star:c83130', 'c83130', 'Vega'),
  nearbyStar('star:c19796', 'c19796', 'Aldebaran'),
  nearbyStar('star:c10818', 'c10818', 'Polaris'),
  photographedLandmark('l-pleiades', 'Pleiades (M45)'),
  nearbyStar('star:c25822', 'c25822', 'Betelgeuse'),
  nearbyStar('star:c73646', 'c73646', 'Antares'),
  photographedLandmark('l-helix', 'Helix Nebula (NGC 7293)'),
  nearbyStar('star:c22577', 'c22577', 'Rigel'),
  photographedLandmark('l-m42', 'Orion Nebula (M42)'),
  nearbyStar('star:c92866', 'c92866', 'Deneb'),
  photographedLandmark('l-m1', 'Crab Nebula (M1)'),
  landmarkStar('l-etacar', 'Eta Carinae'),
  landmarkStar('l-r136a1', 'R136a1'),
  photographedLandmark('l-30dor', 'Tarantula Nebula (30 Doradus)'),
  landmarkStar('l-wohg64', 'WOH G64'),
  pulsar('l-vela', 'Vela Pulsar'),
  photographedLandmark('l-m27', 'Dumbbell Nebula (M27)'),
  pulsar('l-lich', 'Lich (PSR B1257+12)'),
  photographedLandmark('l-m57', 'Ring Nebula (M57)'),
  systemBody('a0620', 'b4', 'A0620-00'),
  photographedLandmark('l-m8', 'Lagoon Nebula (M8)'),
  photographedLandmark('l-m16', 'Eagle Nebula (M16)'),
  pulsar('l-crabpsr', 'Crab Pulsar'),
  systemBody('cygx1', 'c89466', 'Cygnus X-1'),
  systemBody('v404', 'b3', 'V404 Cygni'),
  photographedLandmark('l-carina', 'Carina Nebula (NGC 3372)'),
  photographedLandmark('l-casa', 'Cassiopeia A'),
  photographedLandmark('l-omegacen', 'Omega Centauri'),
  SAGITTARIUS_STOP,
  photographedLandmark('l-sn1987a', 'SN 1987A'),
];
const destinationsById = new Map(destinations.map((stop) => [stop.id, stop]));
if (destinationsById.size !== destinations.length || new Set(V8_STOP_IDS).size !== destinations.length)
  throw new Error('Reach v8 itinerary identity mismatch');
export const REACH_ITINERARY: readonly Stop[] = V8_STOP_IDS.map((id) => {
  const stop = destinationsById.get(id);
  if (!stop) throw new Error(`Missing Reach v8 stop ${id}`);
  return stop;
});

/** Retained V8 checkpoint and destination index contract. */
export const REACH_V8_ROUTE: ReachRoute = {
  id: REACH_ITINERARY_ID, version: 8, stops: REACH_ITINERARY, repeat: true,
};
const v9Definitions = new Map([...REACH_ITINERARY, ...REACH_V9_STAGE1_STOPS,
  ...REACH_V9_STAGE3_STOPS, ...REACH_V9_STAGE4_STOPS].map(stop => [stop.id, stop]));
if (V9_STOP_IDS.length !== 112 || new Set(V9_STOP_IDS).size !== 112 || v9Definitions.size !== 112)
  throw new Error('Reach v9 itinerary identity mismatch');
export const REACH_V9_ITINERARY: readonly Stop[] = V9_STOP_IDS.map(id => {
  const stop = v9Definitions.get(id);
  if (!stop) throw new Error(`Missing Reach v9 stop ${id}`);
  return stop;
});
export const REACH_V9_ROUTE: ReachRoute = {
  id: REACH_ITINERARY_ID, version: 9, stops: REACH_V9_ITINERARY, repeat: true,
};

const REACH_V10_STAGE1_STOPS: readonly Stop[] = [
  { id: 'galaxy:g49', profile: 'galaxy', label: 'NGC 1300',
    ref: { kind: 'galaxy', galaxyId: 'g49' }, galaxyPresentation: 'face-on' },
  { id: 'galaxy:g48', profile: 'galaxy', label: 'Needle Galaxy (NGC 4565)',
    ref: { kind: 'galaxy', galaxyId: 'g48' }, galaxyPresentation: 'edge-on' },
];

const NGC1850_STOP: Stop = { ...photographedLandmark('l-ngc1850', 'NGC 1850'), hostGalaxyId: 'g3' };
const M64_STOP: Stop = { id: 'galaxy:g33', label: 'Black Eye Galaxy (M64)', profile: 'galaxy',
  ref: { kind: 'galaxy', galaxyId: 'g33' }, encounterImage: 'm64' };
const CARTWHEEL_STOP: Stop = { id: 'galaxy:' + CARTWHEEL_GALAXY_ID, label: 'Cartwheel Galaxy', profile: 'galaxy',
  ref: { kind: 'galaxy', galaxyId: CARTWHEEL_GALAXY_ID }, encounterImage: 'cartwheel' };
const V10_STAGE2_INSERTIONS = new Map<string, Stop>([
  ['lmcx3', NGC1850_STOP], ['cenastar', M64_STOP], ['galaxy:g48', CARTWHEEL_STOP],
]);

const QUINTET_STOP: Stop = { id: 'galaxy:' + QUINTET_GALAXY_ID, label: "Stephan's Quintet", profile: 'galaxy',
  ref: { kind: 'galaxy', galaxyId: QUINTET_GALAXY_ID }, encounterImage: 'quintet' };
const HORSESHOE_STOP: Stop = { id: 'galaxy:' + HORSESHOE_GALAXY_ID, label: 'Cosmic Horseshoe', profile: 'galaxy',
  ref: { kind: 'galaxy', galaxyId: HORSESHOE_GALAXY_ID }, encounterImage: 'horseshoe' };
const V10_STAGE3_INSERTIONS = new Map<string, Stop>([
  ['galaxy:g48', QUINTET_STOP], [CARTWHEEL_STOP.id, HORSESHOE_STOP],
]);

function insertStops(stops: readonly Stop[], insertions: ReadonlyMap<string, Stop>): Stop[] {
  return stops.flatMap(stop => {
    const addition = insertions.get(stop.id);
    return addition ? [stop, addition] : [stop];
  });
}

const v10Stage1Route: ReachRoute = {
  id: REACH_ITINERARY_ID, version: 10, repeat: true,
  stops: REACH_V9_ITINERARY.flatMap(stop => stop.id === 'galaxy:g24'
    ? [stop, ...REACH_V10_STAGE1_STOPS] : [stop]),
};
const v10Stage2Route: ReachRoute = { ...v10Stage1Route,
  stops: insertStops(v10Stage1Route.stops, V10_STAGE2_INSERTIONS),
};
export const REACH_V10_ROUTE: ReachRoute = { ...v10Stage2Route,
  stops: insertStops(v10Stage2Route.stops, V10_STAGE3_INSERTIONS),
};

const stage3Stops = reachStage3Stops(REACH_ITINERARY.find(stop => stop.id === 'halley')!,
  landmarkStar('l-etacar', 'Eta Carinae'));
const v11Treatments = new Map([...REACH_STAGE1_STOPS, ...REACH_STAGE2_STOPS, ...stage3Stops]
  .map(stop => [stop.id, stop]));
const v11Insertions: Readonly<Record<string, readonly string[]>> = {
  cygx1: ['l-v838-echo'],
  sgra: ['l-sgr-stream'],
  'l-ngc346': ['l-ngc602'],
  'l-ngc604': ['m33x7'],
  'galaxy:g23': ['galaxy:g54'],
  'galaxy:g49': ['galaxy:g51'],
  'galaxy:g48': ['l-ngc4650a'],
  [HORSESHOE_STOP.id]: ['l-tadpole', 'l-hoag', 'l-markarian-chain'],
};

export const REACH_V11_ROUTE: ReachRoute = {
  ...REACH_V10_ROUTE, version: 11,
  stops: REACH_V10_ROUTE.stops.flatMap(stop => {
    const treatment = v11Treatments.get(stop.id)?.developerEncounter;
    const integrated = treatment ? { ...stop, developerEncounter: treatment } : stop;
    return [integrated, ...(v11Insertions[stop.id] ?? []).map(id => v11Treatments.get(id)!)];
  }),
};

const v12Treatments = new Map([
  ...REACH_V12_STAGE1_STOPS, ...REACH_V12_STAGE2_STOPS, ...REACH_V12_STAGE3_STOPS, ...REACH_V12_STAGE4_STOPS,
].map(stop => [stop.id, stop]));
const v12Insertions: Readonly<Record<string, readonly string[]>> = {
  'l-sn1987a': ['l-v12-n49'],
  'galaxy:g3': ['l-v12-n44'],
  'l-ngc602': ['l-v12-ngc6822'],
  'l-ngc206': ['l-v12-m31nova'],
  'm33x7': ['l-v12-wlm'],
  'galaxy:g16': ['l-v12-ic342'],
  'galaxy:g14': ['l-v12-ngc404'],
  'galaxy:g19': ['l-v12-ngc4449'],
  cenastar: ['l-v12-ngc5253'],
  'galaxy:g22': ['l-v12-ngc5474', 'l-v12-ngc6946'],
  'galaxy:g36': ['l-v12-ngc4625'],
  'galaxy:g48': ['l-v12-m77'],
  'l-hoag': ['l-v12-ngc4532'],
  'l-markarian-chain': ['l-v12-m60ucd1'],
};
export const REACH_V12_ROUTE: ReachRoute = {
  ...REACH_V11_ROUTE, version: 12,
  stops: REACH_V11_ROUTE.stops.flatMap(stop =>
    [stop, ...(v12Insertions[stop.id] ?? []).map(id => v12Treatments.get(id)!)]),
};

const v12StopIds = new Set(REACH_V12_ROUTE.stops.map(stop => stop.id));
export const REACH_V13_ROUTE: ReachRoute = {
  ...REACH_V12_ROUTE, version: 13,
  stops: REACH_V12_ROUTE.stops
    .flatMap(stop => {
      const following = REACH_V13_STAGE1_INSERTIONS.get(stop.id);
      return following ? [stop, following] : [stop];
    })
    .flatMap(stop => [stop, ...reachV13Stage2Following(stop.id)])
    .flatMap(stop => [stop, ...reachV13Stage3Following(stop.id)])
    .flatMap(stop => [stop, ...reachV13Stage4Following(stop.id)]),
};

const v14Stops = [...REACH_V14_STAGE1_STOPS, ...REACH_V14_STAGE2_STOPS,
  ...REACH_V14_STAGE3_STOPS, ...REACH_V14_STAGE4_STOPS];
const v14StopsById = new Map([...REACH_V13_ROUTE.stops, ...v14Stops].map(stop => [stop.id, stop]));
const extragalacticStart = REACH_V13_ROUTE.stops.findIndex(stop => stop.id === 'm33x7') + 1;
export const REACH_V14_ROUTE: ReachRoute = {
  ...REACH_V13_ROUTE, version: 14, roundTrip: true,
  stops: [...REACH_V13_ROUTE.stops.slice(0, extragalacticStart).flatMap(stop => {
    const following = REACH_V14_STAGE1_INSERTIONS.get(stop.id);
    return following ? [stop, following] : [stop];
  }),
    ...REACH_V14_EXTRAGALACTIC_ORDER.map(id => v14StopsById.get(id)!)],
};

export const REACH_V15_ROUTE: ReachRoute = {
  ...REACH_V14_ROUTE, version: 15,
  stops: insertReachV15Stops(REACH_V14_ROUTE.stops),
};

const v16Stops = new Map([
  ...REACH_V16_STOPS, ...REACH_V16_STAGE2_STOPS, ...REACH_V16_STAGE3_STOPS, ...REACH_V16_STAGE4_STOPS,
].map(stop => [stop.id, stop]));

// Insertion anchors are retained V15 identities, in outbound order.
const v16Insertions = new Map<string, readonly string[]>([
  ['star:c83130', ['l-v16-ar-scorpii']],
  ['star:c19796', ['l-v16-mira']],
  ['star:c10818', ['l-v16-red-rectangle']],
  ['star:c73646', ['l-v16-double-pulsar']],
  ['l-helix', ['l-v16-r-aquarii']],
  ['star:c92866', ['l-v16-spaghetti']],
  ['l-lich', ['l-v16-guitar-nebula']],
  ['l-v13-boomerang', ['l-v16-fleming1']],
  ['l-crabpsr', ['l-v16-sn1006']],
  ['cygx1', ['l-v16-ck-vul']],
  ['l-sgr-stream', ['galaxy:g0']],
  ['l-sn1987a', ['l-v16-snr0509']],
  ['l-v13-hh1177', ['l-v16-magellanic-stream']],
  ['l-v13-m49', ['l-v16-virgo-bridge']],
  ['galaxy:g48', ['l-v16-ngc4622']],
  ['l-v15-pictora', ['l-v16-3c321']],
  ['l-v14-at2022tsd', ['l-v16-dragon-arc']],
  ['l-v14-sunburst', ['l-v16-zigzag']],
  ['l-v15-at2022cmc', ['l-v16-3c279']],
  ['l-v15-arp194', ['l-v16-taffy']],
  ['l-v15-ngc3314', ['l-v16-penguin-egg']],
  ['l-v14-gw170817', ['l-v16-at2019qiz']],
  ['l-tadpole', ['l-v16-3c236']],
]);

function v16Stop(id: string): Stop {
  const stop = v16Stops.get(id);
  if (!stop) throw new Error(`Unknown V16 destination ${id}`);
  return stop;
}

function legacyMaintenanceStop(stop: Stop): Stop {
  if (!REACH_MAINTENANCE_IDS_SET.has(stop.id)) return stop;
  return {
    ...stop, legacyMaintenance: true,
    ...(stop.id === 'galaxy:g23' ? { developerEncounter: 'whirlpool-companion' as const } : {}),
    ...(stop.id === 'galaxy:g24' ? { encounterImage: 'sombrero-optical' as const } : {}),
  };
}

/** The installed V16 voyage, kept so V17 insertions are anchored to its exact order. */
export const REACH_V16_ROUTE: ReachRoute = {
  ...REACH_V15_ROUTE, version: 16,
  stops: REACH_V15_ROUTE.stops.flatMap(stop => [
    legacyMaintenanceStop(stop), ...(v16Insertions.get(stop.id) ?? []).map(v16Stop),
  ]),
};

const v17Stops = new Map([
  ...REACH_V17_STAGE1_STOPS, ...REACH_V17_STAGE2_STOPS, ...REACH_V17_STAGE3_STOPS, ...REACH_V17_STAGE4_STOPS,
].map(stop => [stop.id, stop]));

// Each V17 stop follows one V16 identity, in outbound order. Some anchors are V16 additions themselves.
const v17Insertions = new Map<string, string>([
  ['callisto', 'comet-67p'],
  ['newhorizons', 'arrokoth'],
  ['star:c80155', 'l-v17-luhman16'],
  ['star:c19796', 'l-v17-hr8799'],
  ['l-v16-red-rectangle', 'l-v17-gworionis'],
  ['star:c25822', 'l-v17-barnard68'],
  ['star:c73646', 'l-v17-pds70'],
  ['l-v16-double-pulsar', 'l-v17-wasp121'],
  ['l-m42', 'l-v17-hh211'],
  ['star:c92866', 'l-v17-radcliffe'],
  ['l-v16-spaghetti', 'l-v17-epsaur'],
  ['cygx1', 'l-v17-wr140'],
  ['l-v16-ck-vul', 'l-v17-pa30'],
  ['l-carina', 'l-v17-llpegasi'],
  ['l-casa', 'l-v17-ss433'],
  ['sgra', 'l-v17-radioarc'],
  ['l-sgr-stream', 'l-v17-africa'],
  ['l-v14-ngc1275', 'l-v17-threec75'],
  ['l-v16-dragon-arc', 'l-v17-slug'],
  ['galaxy:g57', 'l-v17-j1531'],
]);

function v17Stop(id: string): Stop {
  const stop = v17Stops.get(id);
  if (!stop) throw new Error(`Unknown V17 destination ${id}`);
  return stop;
}

export const REACH_PRODUCTION_ROUTE: ReachRoute = {
  ...REACH_V16_ROUTE, version: REACH_ITINERARY_VERSION,
  stops: REACH_V16_ROUTE.stops.flatMap(stop => {
    const following = v17Insertions.get(stop.id);
    return [stop, ...v18StopsAfter(stop.id), ...(following ? [v17Stop(following)] : [])];
  }),
};

export function reachSpatialObservationSeconds(encounter: ReachDeveloperEncounter): number {
  if (isReachV17Encounter(encounter)) return reachV17Hold(encounter);
  if (isReachV16Stage4Encounter(encounter)) return reachV16Stage4Hold(encounter);
  if (isReachV16Stage3Encounter(encounter)) return reachV16Stage3Hold(encounter);
  if (isReachV16Stage2Encounter(encounter)) return reachV16Stage2Hold(encounter);
  if (isReachV16Encounter(encounter)) return reachV16Hold(encounter);
  if (encounter === ORC1_ENCOUNTER) return ORC1_HOLD_SECONDS;
  if (isReachV15BatchEncounter(encounter)) return reachV15BatchObserveSeconds(encounter);
  if (isReachV15Stage2Encounter(encounter)) return reachV15Stage2ObserveSeconds(encounter);
  if (isReachV15Stage4Encounter(encounter)) return reachV15Stage4ObserveSeconds(encounter);
  if (isReachV15Stage3Encounter(encounter)) return reachV15Stage3ObserveSeconds(encounter);
  if (isReachV14Stage3Encounter(encounter)) return reachV14Stage3ObserveSeconds(encounter);
  if (isReachV14Stage4Encounter(encounter)) return reachV14Stage4ObserveSeconds(encounter);
  if (isReachV14Stage2Encounter(encounter)) return reachV14Stage2ObserveSeconds(encounter);
  if (isReachV14Stage1Encounter(encounter)) return reachV14Stage1ObserveSeconds(encounter);
  if (isReachV13Stage4Encounter(encounter)) return reachV13Stage4ObserveSeconds(encounter);
  if (isReachV13Stage3Encounter(encounter)) return reachV13Stage3ObserveSeconds(encounter);
  if (isReachV13Stage2Encounter(encounter)) return reachV13Stage2ObserveSeconds(encounter);
  if (isReachV13Stage1Encounter(encounter)) return reachV13Stage1ObserveSeconds(encounter);
  if (isReachV12Stage4Encounter(encounter)) return reachV12Stage4ObserveSeconds(encounter);
  if (isReachV12Stage3Encounter(encounter)) return reachV12Stage3ObserveSeconds(encounter);
  if (isReachV12Stage2Encounter(encounter)) return reachV12Stage2ObserveSeconds(encounter);
  if (isReachV12Encounter(encounter)) return reachV12ObserveSeconds(encounter);
  return 24;
}

// Numeric Destination Jump selections are retained across production route insertions.
const v11StopsById = new Map(REACH_V11_ROUTE.stops.map(stop => [stop.id, stop]));
const v10StopIds = new Set(REACH_V10_ROUTE.stops.map(stop => stop.id));
export const REACH_DESTINATION_JUMP_STOPS: readonly Stop[] = [
  ...REACH_V10_ROUTE.stops.map(stop => v11StopsById.get(stop.id)!),
  ...REACH_V11_ROUTE.stops.filter(stop => !v10StopIds.has(stop.id)),
  ...REACH_V12_ROUTE.stops.filter(stop => !v11StopsById.has(stop.id)),
  ...REACH_V13_ROUTE.stops.filter(stop => !v12StopIds.has(stop.id)),
  ...v14Stops,
  ...REACH_V15_STOPS,
  // Tokens 207-229 are allocated once in the V16 outbound order.
  ...Array.from(v16Insertions.values()).flat().map(v16Stop),
  // Tokens 230-249 are allocated once in the V17 outbound order.
  ...REACH_PRODUCTION_ROUTE.stops.filter(stop => v17Stops.has(stop.id)),
  // Tokens 250-252 exist only in the isolated V18 builds, 253-255 only in the Batch 2 and 3 builds, and 256 only in the Batch 3 build.
  ...V18_STOPS,
].map(legacyMaintenanceStop);

/** Initial apparent radius is 40% of the vertical half-FOV, leaving room for the photo field and card. */
export function reachLandmarkObservationDistance(radiusKm: number, verticalFovRad: number): number {
  return radiusKm / (0.4 * Math.tan(verticalFovRad / 2));
}

/** A two-stop development route using authored itinerary entries and the normal voyage director. */
export function reachDestinationTestRoute(fromIndex: number, toIndex: number): ReachRoute | null {
  if (!Number.isSafeInteger(fromIndex) || !Number.isSafeInteger(toIndex)
    || fromIndex < 0 || toIndex < 0 || fromIndex >= REACH_DESTINATION_JUMP_STOPS.length
    || toIndex >= REACH_DESTINATION_JUMP_STOPS.length || fromIndex === toIndex) return null;
  const from = REACH_DESTINATION_JUMP_STOPS[fromIndex];
  if (destinationRef(from).kind === 'landmark') return null;
  return { id: 'preview:destination-jump', version: 1, repeat: false,
    stops: [from, REACH_DESTINATION_JUMP_STOPS[toIndex]] };
}

/** Stage tokens that play one encounter between Earth and the Moon. */
export const REACH_SCOPED_PREVIEW_STOPS: ReadonlyMap<string, readonly Stop[]> = new Map<string, readonly Stop[]>([
  ['v16-stage1', REACH_V16_STOPS], ['v16-stage2', REACH_V16_STAGE2_STOPS],
  ['v16-stage3', REACH_V16_STAGE3_STOPS], ['v16-stage4', REACH_V16_STAGE4_STOPS],
  ['v17-stage1', REACH_V17_STAGE1_STOPS], ['v17-stage2', REACH_V17_STAGE2_STOPS], ['v17-stage3', REACH_V17_STAGE3_STOPS], ['v17-stage4', REACH_V17_STAGE4_STOPS],
]);

/** Ordered developer queue; the first stop is only the camera's departure source. */
export function reachDestinationQueueRoute(fromIndex: number, queue: readonly string[]): ReachRoute {
  const from = REACH_DESTINATION_JUMP_STOPS[fromIndex];
  if (!from || destinationRef(from).kind === 'landmark')
    throw new Error(`Queue source ${fromIndex} is unavailable as a departure body`);
  if (queue.length === 0) throw new Error('Destination queue is empty');
  const stage = queue[0].split(':', 1)[0];
  const scoped = REACH_SCOPED_PREVIEW_STOPS.get(stage);
  if (scoped) {
    const target = scoped.find(stop => stage + ':' + stop.id === queue[0]);
    if (!target || queue.length !== 2 || queue[1] !== '2' || from.id !== 'earth')
      throw new Error(`Expected a scoped ${stage.slice(0, 3).toUpperCase()} Earth / encounter / Moon preview`);
    return { id: 'preview:' + stage + ':' + target.id, version: 1, repeat: true, roundTrip: true,
      stops: [from, target, REACH_DESTINATION_JUMP_STOPS[2]] };
  }
  const stops = queue.map((token, index) => {
    if (token === 'sgra') return SAGITTARIUS_STOP;
    // Explicit stage + canonical ID keeps development content out of production history.
    const match = /^(v9-stage[1-4]|v10-stage[1-3]|v11-stage[1-3]|v12-stage[1-4]|v14-stage[1-4]|v15):(.+)$/.exec(token);
    const scopedStops = match?.[1] === 'v15' ? REACH_V15_STOPS
      : match?.[1] === 'v14-stage4' ? REACH_V14_STAGE4_STOPS
      : match?.[1] === 'v14-stage3' ? REACH_V14_STAGE3_STOPS
      : match?.[1] === 'v14-stage2' ? REACH_V14_STAGE2_STOPS
      : match?.[1] === 'v14-stage1' ? REACH_V14_STAGE1_STOPS
      : match?.[1] === 'v12-stage4' ? REACH_V12_STAGE4_STOPS
      : match?.[1] === 'v12-stage3' ? REACH_V12_STAGE3_STOPS
      : match?.[1] === 'v12-stage2' ? REACH_V12_STAGE2_STOPS : undefined;
    if (scopedStops && match) {
      const stop = scopedStops.find(candidate => candidate.id === match[2]);
      if (stop) return stop;
      throw new Error(`Queue destination ${index + 1} (${token}) is unavailable`);
    }
    const stop = match
      ? reachPreviewRoute(match[1])?.stops.slice(1).find((candidate) =>
        candidate.id === match[2] && (!/^v1[12]-/.test(match[1]) || !!candidate.developerEncounter))
      : /^(0|[1-9]\d*)$/.test(token) ? REACH_DESTINATION_JUMP_STOPS[Number(token)] : undefined;
    if (!stop) throw new Error(`Queue destination ${index + 1} (${token}) is unavailable`);
    return stop;
  });
  for (const [index, stop] of stops.entries()) {
    if (stop.id === (stops[index - 1] ?? from).id)
      throw new Error(`Queue destination ${index + 1} (${stop.label ?? stop.id}) repeats the previous stop`);
  }
  const maintenance = from.id === 'earth' && stops.length > 1 && stops.at(-1)?.id === 'moon'
    && stops.slice(0,-1).every(stop => REACH_MAINTENANCE_IDS_SET.has(stop.id));
  if (maintenance) {
    const scoped = stops.map(legacyMaintenanceStop);
    return { id: 'preview:destination-queue', version: 1, repeat: true, roundTrip: true, stops: [from, ...scoped] };
  }
  return { id: 'preview:destination-queue', version: 1, repeat: false, stops: [from, ...stops] };
}

/** Development-only routes are isolated from the production itinerary. */
export function reachPreviewRoute(id: string): ReachRoute | null {
  const turnaround = REACH_V14_TURNAROUND_REVIEWS.get(id);
  if (turnaround) {
    const target = [...REACH_V14_STAGE1_STOPS, ...REACH_V14_STAGE2_STOPS, ...REACH_V14_STAGE3_STOPS]
      .find(stop => stop.id === turnaround)!;
    return { id: `preview:${id}`, version: 1, repeat: true, roundTrip: true,
      stops: [REACH_PRODUCTION_ROUTE.stops[0], target] };
  }
  if (id === 'v14-stage4') return { id: 'preview:v14-stage4', version: 1, repeat: true, roundTrip: true,
    stops: [REACH_PRODUCTION_ROUTE.stops[0], ...REACH_V14_STAGE4_STOPS, REACH_V13_ROUTE.stops.at(-1)!] };
  if (id === 'v14-stage4-placement') {
    const stage3 = reachPreviewRoute('v14-stage3-placement')!;
    return { ...stage3, id: 'preview:v14-stage4-placement', stops: stage3.stops.flatMap(stop => {
      const addition = REACH_V14_STAGE4_INSERTIONS.get(stop.id);
      return addition ? [stop, addition] : [stop];
    }) };
  }
  if (id === 'v14-stage3') return { id: 'preview:v14-stage3', version: 1, repeat: true, roundTrip: true,
    stops: [REACH_PRODUCTION_ROUTE.stops[0], ...REACH_V14_STAGE3_STOPS, REACH_V13_ROUTE.stops.at(-1)!] };
  if (id === 'v14-stage3-placement') {
    const stage2 = reachPreviewRoute('v14-stage2-placement')!;
    return { ...stage2, id: 'preview:v14-stage3-placement', stops: stage2.stops.flatMap(stop => {
      const addition = REACH_V14_STAGE3_INSERTIONS.get(stop.id);
      return addition ? [stop, addition] : [stop];
    }) };
  }
  if (id === 'v14-stage2') return { id: 'preview:v14-stage2', version: 1, repeat: true, roundTrip: true,
    stops: [REACH_PRODUCTION_ROUTE.stops[0], ...REACH_V14_STAGE2_STOPS, REACH_V13_ROUTE.stops.at(-1)!] };
  if (id === 'v14-stage2-placement') {
    const stage1 = reachPreviewRoute('v14-stage1-placement')!;
    return { ...stage1, id: 'preview:v14-stage2-placement', stops: stage1.stops.flatMap(stop => {
      const addition = REACH_V14_STAGE2_INSERTIONS.get(stop.id);
      return addition ? [stop, addition] : [stop];
    }) };
  }
  if (id === 'v14-stage1') return { id: 'preview:v14-stage1', version: 1, repeat: true, roundTrip: true,
    stops: [REACH_PRODUCTION_ROUTE.stops[0], ...REACH_V14_STAGE1_STOPS, REACH_V13_ROUTE.stops.at(-1)!] };
  if (id === 'v14-stage1-placement') return { ...REACH_V13_ROUTE, id: 'preview:v14-stage1-placement', version: 1,
    roundTrip: true,
    stops: REACH_V13_ROUTE.stops.flatMap(stop => {
      const addition = REACH_V14_STAGE1_INSERTIONS.get(stop.id);
      return addition ? [stop, addition] : [stop];
    }) };
  if (id === 'v12-stage4') {
    const [mirach, fireworks, starburst] = REACH_V12_STAGE4_STOPS;
    const stage3 = reachPreviewRoute('v12-stage3')!;
    const insertAfter = new Map([
      ['l-v12-ic342', mirach], ['l-v12-ngc5253', starburst], ['l-v12-ngc5474', fireworks],
    ]);
    const stops = stage3.stops.flatMap(stop => {
      const added = insertAfter.get(stop.id);
      return added ? [stop, added] : [stop];
    });
    return { ...stage3, id: 'preview:v12-stage4', stops };
  }
  if (id === 'v12-stage3') {
    const [barnard, displaced, supernebula, shock] = REACH_V12_STAGE3_STOPS;
    const [uv, compact, wlm, infrared] = REACH_V12_STAGE2_STOPS;
    const [n44, nova, m77, bridge] = REACH_V12_STAGE1_STOPS;
    return { id: 'preview:v12-stage3', version: 1, repeat: true, roundTrip: true,
      stops: [REACH_ITINERARY[0], n44, shock, barnard, nova, wlm, infrared, supernebula,
        displaced, uv, m77, bridge, compact, REACH_V13_ROUTE.stops.at(-1)!],
    };
  }
  if (id === 'v12-stage2') {
    const [uv, compact, wlm, infrared] = REACH_V12_STAGE2_STOPS;
    const [n44, nova, m77, bridge] = REACH_V12_STAGE1_STOPS;
    return { id: 'preview:v12-stage2', version: 1, repeat: true, roundTrip: true,
      stops: [REACH_ITINERARY[0], n44, nova, wlm, infrared, uv, m77, bridge, compact,
        REACH_V13_ROUTE.stops.at(-1)!],
    };
  }
  if (id === 'v12-stage1') return { id: 'preview:v12-stage1', version: 1, repeat: true, roundTrip: true,
    stops: [REACH_ITINERARY[0], ...REACH_V12_STAGE1_STOPS, REACH_V13_ROUTE.stops.at(-1)!],
  };
  if (id === 'v11-stage3') return { id: 'preview:v11-stage3', version: 1, repeat: true, roundTrip: true,
    stops: [REACH_ITINERARY[0], ...stage3Stops, REACH_V13_ROUTE.stops.at(-1)!],
  };
  if (id === 'v11-stage1' || id === 'v11-stage2') return { id: `preview:${id}`, version: 1, repeat: true, roundTrip: true,
    stops: [REACH_ITINERARY[0], ...(id === 'v11-stage1' ? REACH_STAGE1_STOPS : REACH_STAGE2_STOPS),
      REACH_V13_ROUTE.stops.at(-1)!],
  };
  if (id === 'v10-stage2') return { id: 'preview:v10-stage2', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], ...V10_STAGE2_INSERTIONS.values()],
  };
  if (id === 'v10-stage3') return { id: 'preview:v10-stage3', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], ...V10_STAGE3_INSERTIONS.values()],
  };
  if (id === 'v10-stage2-route') return v10Stage2Route;
  if (id === 'v10-stage3-route') return REACH_V10_ROUTE;
  if (id === 'v10-stage1') return { id: 'preview:v10-stage1', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], ...REACH_V10_STAGE1_STOPS],
  };
  // Use the full-voyage rules with a separate version. Preview entry points disable the store.
  if (id === 'v10-stage1-route') return v10Stage1Route;
  if (id === 'v9-stage4') return { id: 'preview:v9-stage4', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], ...REACH_V9_STAGE4_STOPS],
  };
  if (id === 'v9-stage3') return { id: 'preview:v9-stage3', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], ...REACH_V9_STAGE3_STOPS],
  };
  if (id === 'v9-stage2') return { id: 'preview:v9-stage2', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], ...REACH_V9_STAGE2_STOPS],
  };
  if (id === 'v9-stage1') return { id: 'preview:v9-stage1', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], ...REACH_V9_STAGE1_STOPS],
  };
  if (id === 'pluto-to-sgra') return { id: 'preview:pluto-to-sgra', version: 1, repeat: false,
    stops: [REACH_ITINERARY.find((stop) => stop.id === 'pluto')!, SAGITTARIUS_STOP] };
  if (id === 'sgra') return { id: 'preview:sgra', version: 1, repeat: false,
    stops: [SAGITTARIUS_STOP] };
  if (id === 'woh-tarantula') return { id: 'preview:woh-tarantula', version: 1, repeat: true,
    stops: [REACH_ITINERARY[REACH_ITINERARY.length - 1],
      { id: 'l-30dor', profile: 'landmark', label: 'Tarantula Nebula (30 Doradus)',
        ref: { kind: 'landmark', landmarkId: 'l-30dor' } }],
  };
  if (id === 'tarantula') return { id: 'preview:tarantula', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], { id: 'l-30dor', profile: 'landmark', label: 'Tarantula Nebula (30 Doradus)',
      ref: { kind: 'landmark', landmarkId: 'l-30dor' } }],
  };
  if (id === 'nebula-transitions') return { id: 'preview:nebula-transitions', version: 1, repeat: true,
    stops: [REACH_ITINERARY[0], ...['l-m42', 'l-m1', 'l-30dor'].map((stopId) =>
      REACH_ITINERARY.find((stop) => stop.id === stopId)!)],
  };
  if (id === 'alpha-centauri') return REACH_ALPHA_CENTAURI_PREVIEW;
  if (id === 'proxima') return {
    id: 'preview:proxima', version: 1, stops: REACH_PROXIMA_PILOT.stops, repeat: false,
  };
  if (id === 'betelgeuse' || id === 'woh-g64') {
    const landmarkIndex = id === 'woh-g64' ? LANDMARKS.findIndex((entry) => entry.id === 'l-wohg64') : -1;
    if (id === 'woh-g64' && (landmarkIndex < 0 || !LANDMARKS[landmarkIndex].star)) return null;
    const starId = id === 'betelgeuse' ? 'c25822' : `l${landmarkIndex}`;
    return { id: `preview:${id}`, version: 1, repeat: false,
      stops: [REACH_ITINERARY[0], {
        id: `star:${starId}`, profile: 'star', label: id === 'betelgeuse' ? 'Betelgeuse' : 'WOH G64',
        ref: { kind: 'star', starId },
        starPresentation: { observationDistanceRadii: REACH_NEARBY_OBSERVATION_RADII,
          surfaceMotion: 0, coronaMotion: 0, colorWarmth: 0 },
      }],
    };
  }
  const nearby = Object.prototype.hasOwnProperty.call(REACH_NEARBY_STAR_PREVIEWS, id)
    ? REACH_NEARBY_STAR_PREVIEWS[id as keyof typeof REACH_NEARBY_STAR_PREVIEWS] : null;
  if (nearby) {
    const [starId, label] = nearby;
    return { id: `preview:${id}`, version: 1, repeat: false,
      stops: [REACH_ITINERARY[0], {
        id: `star:${starId}`, profile: 'star', label, ref: { kind: 'star', starId },
        starPresentation: { observationDistanceRadii: REACH_NEARBY_OBSERVATION_RADII,
          surfaceMotion: 0.6, coronaMotion: 0.2, colorWarmth: 0 },
      }],
    };
  }
  const stop = REACH_ITINERARY.find((candidate) => candidate.id === id);
  if (!stop) return null;
  return { id: `preview:${id}`, version: 1,
    stops: id === 'earth' ? [REACH_ITINERARY[0]] : [REACH_ITINERARY[0], stop], repeat: false };
}

const OBSERVATION_ORBIT = 0.012;
const PHOTOGRAPHIC_ORBIT_RADIANS = 30 * Math.PI / 180;
const MOON_FLYBY_RATE = 0.025;
const MIN_SUNLIT_DOT = 0.2; // correct views with less than 60% of the disk visible
const TARGET_SUNLIT_DOT = 0.6; // 80% of the disk visible
/**
 * Where to look at a moon that no spacecraft has seen whole: latitude and longitude in degrees in the body's own frame,
 * and the least sunlit dot product accepted for the view. The flyby arrives as near to that point as the light allows.
 * Where the pole in The Reach is the map's southern one (BodyImagery.southUp), positive latitude here is south on the map.
 * - Triton: Voyager 2 saw its south and, sharply, only the side facing Neptune.
 * - Uranian moons: Voyager 2 saw only their southern halves, in 1986. Their sunlit side in the 2020s is the unseen north,
 *   so the view leans toward the south pole while keeping 60% of the disc lit, the floor for every moon. Their pole in
 *   The Reach is Uranus's catalogue pole, the IAU north pole of their maps.
 * - Charon: New Horizons imaged the side facing Pluto sharply, near latitude 15 N and longitude 10 E.
 */
const PHOTOGRAPHED_SIDE: Readonly<Record<string, readonly [number, number, number]>> = {
  triton: [35, 0, TARGET_SUNLIT_DOT],
  // Body frames of these moons point +Y along the orbit normal, which DATA-01 made the planet's spin axis: IAU south.
  miranda: [90, 0, MIN_SUNLIT_DOT], ariel: [90, 0, MIN_SUNLIT_DOT], umbriel: [90, 0, MIN_SUNLIT_DOT],
  titania: [90, 0, MIN_SUNLIT_DOT], oberon: [90, 0, MIN_SUNLIT_DOT],
  charon: [-15, -10, TARGET_SUNLIT_DOT],
};
// Keep the departure endpoint shared with the spacecraft arrival-up prediction.
const ALIGNMENT = {
  departureDelay: 0, starWeight: 1, otherWeight: 0.3,
  cruiseFraction: 0.20, maxSeconds: 12,
} as const;

function alignmentSeconds(duration: number): number {
  return Math.min(duration * ALIGNMENT.cruiseFraction, ALIGNMENT.maxSeconds);
}

function smoothstep(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}
const vec = (v: Vector3): Vec3 => [v.x, v.y, v.z];
/**
 * A departed body's held presentation turn is released once its apparent radius, taken generously as
 * REACH_BODY_TURN_EXTENT catalogue radii for an irregular shape, is below REACH_BODY_TURN_RESET_RADIANS:
 * 0.05 px on a 2160-pixel-high 50 degree view, so the release cannot be seen.
 */
export const REACH_BODY_TURN_EXTENT = 2;
export const REACH_BODY_TURN_RESET_RADIANS = 2e-5;
/** A turn in degrees reduced to (-180, 180]; the body's orientation is unchanged. */
export const reachNormalizedTurn = (degrees: number): number => {
  const r = ((degrees % 360) + 360) % 360;
  return r > 180 ? r - 360 : r;
};
const quat = (q: Quaternion): Quat => [q.x, q.y, q.z, q.w];

/** A stable, evenly distributed choice for each directed leg and completed journey. */
export function reachArrivalRollQuarterTurns(fromId: string, toId: string,
  direction: ReachDirection, roundTrips: number): number {
  const key = `${roundTrips}|${direction}|${fromId}|${toId}`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  return hash & 3;
}

/** A passive voyage, independent of missions and tours. */
export class ReachVoyageDirector {
  private readonly arrivalSystem = new StarSystem('reach-arrival', 'c0', 0, new Vector3(), SOLAR_SYSTEM, [], []);
  private stop = 0;
  private stage: 'observe' | 'flyby' | 'departure' | 'cruise' | 'cosmicScale' = 'observe';
  /** Expeditions whose integrated cosmic-scale finale has finished; absent checkpoints use the current count. */
  private cosmicFinaleLatch = 0;
  /** Direct Earth return after the terminal stop observation, before the integrated finale. */
  private awaitingEarthFinale = false;
  private cosmicScaleElapsed = 0;
  private cosmicScaleDuration = 0;
  private cosmicScaleEpoch = 0;
  private cosmicScaleDurations = { outward: 0, observation: 0, back: 0 };
  private cosmicScalePresentationRef: import('./cosmicScale/ReachCosmicScaleFinale').CosmicScaleFinaleHandle | null = null;
  private cosmicScaleSkipOnError = true;
  private observeLeft = 0;
  private observeDuration = 0;
  private completedKm = 0;
  private completedDistanceParts: ReachDistanceParts | undefined;
  private completedEstimatedLegs: number | undefined;
  private roundTripCount = 0;
  private timingSeed = '';
  private timingCheckpoint: ReachTimingCheckpoint | undefined;
  private timingResolution: TimingResolution | undefined;
  /**
   * The authored recipe of the current visit, or, during a departure and the cruise that follows, of the
   * incoming visit (Stage 04A-R pinning). Selected once when the incoming leg is established and
   * authoritative through departure, cruise, arrival, demonstration and observation. Undefined for
   * unauthored stops and for legacy unpinned legs, which select at arrival on the current channel.
   */
  private activeRecipe: TimingRecipe | undefined;
  private completedDemonstration = 0;
  /**
   * Presentation-only orientation the departing body keeps after a constant-rate observation (`body-spin`):
   * its final observation angle, held through the departure and early cruise until the body is far below a
   * pixel. Independent of the body's scientific rotation and ephemeris. Null otherwise (historical).
   */
  private sourceTurn: { bodyId: string; degrees: number } | null = null;
  /**
   * Stage 04B-1: the departing layer encounter's continued subject clock after an `encounter-motion`
   * observation. `seconds` is the dwell length it continues from; the departure clock adds to it, so the
   * subject keeps its motion through the departure. Presentation only. Null otherwise (historical).
   */
  private sourceMotion: { revision: number; motion: string; seconds: number } | null = null;

  get resolvedTiming(): TimingResolution | undefined { return this.timingResolution; }

  private cruiseFault: Error | null = null;
  get terminalFault(): Error | null { return this.cruiseFault; }

  private resolveTiming(phase: TimingContext['phase'], completedDemonstration = 0, record = true,
    index = this.stop): number | undefined {
    if (!this.expeditionTiming) return undefined;
    const current = this.stops[index];
    const activeLeg = phase === 'departure' || phase === 'cruise' ? this.leg : null;
    const inboundVisit = index === this.stops.length - 1 ? false
      : index === 0 ? this.roundTripCount > 0 : this.direction === 'inbound';
    const prior = this.stops[index + (inboundVisit ? 1 : -1)];
    const arriving = !activeLeg && prior !== undefined;
    const direction = activeLeg ? this.direction : inboundVisit ? 'inbound' : 'outbound';
    const resolution = this.expeditionTiming.resolve({
      phase, destinationId: current.id,
      pair: activeLeg ? activeLeg.fromId + '|' + activeLeg.toId : arriving ? prior.id + '|' + current.id : undefined,
      scientificKm: activeLeg?.distanceKm,
      scientificBasis: activeLeg?.snapshot?.basis,
      event: phase !== 'departure' && (activeLeg || arriving) ? 'arrival' : undefined,
      encounterId: current.developerEncounter,
      authoredRecipe: this.recipeFor(current),
      direction, seed: this.timingSeed, cycle: this.roundTripCount, completedDemonstration,
      routeId: this.route.id,
    });
    if (phase === 'cruise' && (!Number.isFinite(resolution.seconds) || resolution.seconds <= 0
      || resolution.seconds > REACH_TIMING_LIMITS.cruise)) throw new Error('Invalid cruise duration');
    if (record) {
      this.timingResolution = resolution;
      this.timingCheckpoint = { contract: 2, configSchemaVersion: resolution.configSchemaVersion,
        profileId: resolution.profileId, configRevision: resolution.revision, seed: this.timingSeed };
    }
    return resolution.seconds;
  }
  private rollQuarterTurns = 0;
  private legacyAlignment = false;
  private direction: ReachDirection = 'outbound';
  private cycleItineraryVersion = REACH_ITINERARY_VERSION;
  private transitionFromVersion: number | null = null;
  private transitionFromRouteLength: number | null = null;
  private leg: ReachDistanceLeg | null = null;
  private flyby: {
    body: CelestialBody; offset: Vector3; orientation: Quaternion; up: Vector3;
    elapsed: number; duration: number;
  } | null = null;
  private departure: {
    source: { id: string; position: Vector3; radius: number }; next: number; offset: Vector3; orientation: Quaternion; up: Vector3;
    orbitRate: number; radialSpeed: number; endRadius: number; duration: number; elapsed: number;
  } | null = null;
  private readonly stops: readonly ReachStop[];
  private alpha: ReachAlphaCinematic | null = null;
  private sagittarius: ReachSagittariusPreview | null = null;

  get galaxyTargetIndex(): number | null {
    const ref = destinationRef(this.stops[this.stop]);
    const host = this.stops[this.stop].hostGalaxyId;
    return ref.kind === 'galaxy' ? reachGalaxyIndex(this.universe.galaxies, ref.galaxyId)
      : host ? reachGalaxyIndex(this.universe.galaxies, host) : null;
  }

  get directing(): boolean {
    return !!this.sagittarius || !!this.alpha || this.stage === 'departure' || this.stage === 'flyby'
      || this.stage === 'cosmicScale';
  }
  get cosmicScaleActive(): boolean { return this.stage === 'cosmicScale'; }
  get cosmicScaleAssetSkipEnabled(): boolean { return this.cosmicScaleSkipOnError; }
  get cosmicScaleClock(): { elapsed: number; duration: number; epoch: number;
    durations: { outward: number; observation: number; back: number } } {
    return { elapsed: this.cosmicScaleElapsed, duration: this.cosmicScaleDuration, epoch: this.cosmicScaleEpoch,
      durations: this.cosmicScaleDurations };
  }
  get cosmicScalePresentation(): import('./cosmicScale/ReachCosmicScaleFinale').CosmicScaleFinaleHandle | null {
    return this.cosmicScalePresentationRef;
  }
  attachCosmicScalePresentation(presentation: import('./cosmicScale/ReachCosmicScaleFinale').CosmicScaleFinaleHandle): void {
    this.cosmicScalePresentationRef = presentation;
  }
  detachCosmicScalePresentation(): void {
    this.cosmicScalePresentationRef = null;
  }
  noteCosmicScaleAssetFailure(): void {
    if (this.cosmicScaleSkipOnError && this.stage === 'cosmicScale') this.completeCosmicScaleFinale();
  }
  /** Active production itinerary length (authoritative at runtime). */
  get itineraryStopCount(): number { return this.stops.length; }
  startDeveloperDeparture(): void {
    const turnaround = this.route.id.startsWith('preview:')
      && REACH_V14_TURNAROUND_REVIEWS.has(this.route.id.slice('preview:'.length));
    if ((this.route.id !== 'preview:pluto-to-sgra' && this.route.id !== 'preview:destination-jump'
      && this.route.id !== 'preview:destination-queue' && !/^preview:v1[67]-stage[1-4]:/.test(this.route.id) && !turnaround)
      || this.stop !== 0 || this.stage !== 'observe')
      throw new Error('Developer departure is unavailable for this route');
    this.observeLeft = 0;
    this.update(0, false);
  }
  get observation(): ReachObservation | null {
    if (this.sagittarius && this.route.id === 'preview:sgra') return { stop: this.stops[0],
      elapsed: Math.min(this.sagittarius.elapsed, 20), remaining: 20, departing: false };
    if (this.stage !== 'observe') return null;
    const remaining = this.alpha ? this.alpha.observationRemaining : this.observeLeft;
    const elapsed = this.alpha ? this.alpha.observationElapsed : Math.max(0, this.observeDuration - remaining);
    const departing = this.route.repeat || this.stop < this.stops.length - 1;
    // Keep the card up across a continuous candidate composition. Check the actual dwell
    // during the fade window so a demonstration that goes straight to departure still fades.
    const revision = this.activeRevision;
    if (revision && (this.visitMotion || revision.observation.kind === 'body-spin' || (revision.revision === 3
      && (revision.recipeId === 'alpha-binary' || revision.recipeId === 'comet-67p')))) {
      if (this.completedDemonstration > 0)
        return { stop: this.stops[this.stop], elapsed: elapsed + this.completedDemonstration, remaining, departing,
          departureFadeLimit: this.observeDuration };
      if (remaining <= 5 && (this.resolveTiming('dwell', revision.demonstrationSeconds, false) ?? 0) > 0)
        return { stop: this.stops[this.stop], elapsed, remaining, departing: false };
    }
    return { stop: this.stops[this.stop], elapsed, remaining, departing };
  }
  /**
   * A moon flyby, shown with a compact card. Flybys never enter the observation stage, so this is separate from
   * `observation` and changes no timing: the card fades in and out within the flyby's own duration.
   */
  get flybyObservation(): ReachObservation | null {
    const f = this.stage === 'flyby' ? this.flyby : null;
    return f ? { stop: this.stops[this.stop], elapsed: f.elapsed, remaining: Math.max(0, f.duration - f.elapsed), departing: true } : null;
  }
  /** Elapsed seconds of the current cruise on its authoritative (saved) flight clock; 0 outside cruise. */
  get cruiseElapsed(): number {
    const flight = this.stage === 'cruise' ? this.camera.autopilot : null;
    return flight ? Math.max(0, flight.t) : 0;
  }
  /** Executable revision of the active authored visit; restoration never substitutes another. */
  private get activeRevision(): RecipeRevision | undefined {
    return recipeRevision(this.activeRecipe, this.stops[this.stop].id);
  }
  /** The visit's recipe as `recipeId@revision`, for diagnostics and followers' inspection. */
  get activeRecipeKey(): string | undefined {
    return this.activeRecipe && this.activeRecipe.recipeId + '@' + this.activeRecipe.revision;
  }
  /**
   * Further turn, in degrees, of the visited body during an approved observation dwell whose recipe
   * keeps the body turning (`body-turn`). Zero otherwise, so revision 1 and every unapproved visit
   * are unchanged. A whole number of rotations, so departure starts from the demonstration's final angle.
   */
  /** Approved observation dwell after a demonstration, for development readiness instrumentation. */
  get observationDwell(): { key: string; elapsed: number; duration: number } | null {
    return this.stage === 'observe' && this.completedDemonstration > 0 && this.activeRecipeKey
      ? { key: this.activeRecipeKey, elapsed: this.observeDuration - this.observeLeft, duration: this.observeDuration } : null;
  }
  get encounterObservationTurn(): number {
    const observation = this.stage === 'observe' && this.completedDemonstration > 0
      ? this.activeRevision?.observation : undefined;
    return observation?.kind === 'body-turn' || observation?.kind === 'body-spin'
      ? observationDegrees(observation, this.observeDuration - this.observeLeft, this.observeDuration) : 0;
  }
  /**
   * The presentation turn to apply to a visited body this frame. During an observation dwell it is the
   * dwell turn, applied to the camera target as before (`bodyId` absent). During the departure and early
   * cruise after a `body-spin` observation it is the held final angle of the departed body.
   */
  get bodyPresentationTurn(): { bodyId?: string; degrees: number } | null {
    if (this.stage === 'observe') {
      const degrees = this.encounterObservationTurn;
      return degrees ? { degrees } : null;
    }
    return (this.stage === 'departure' || this.stage === 'cruise') && this.sourceTurn ? { ...this.sourceTurn } : null;
  }
  /** The active revision's `encounter-motion` definition during its visit, if any (Stage 04B-1). */
  private get visitMotion(): SubjectMotion | undefined {
    const o = this.stage === 'observe' ? this.activeRevision?.observation : undefined;
    return o?.kind === 'encounter-motion' ? subjectMotion(o.motion) : undefined;
  }
  /**
   * Stage 04B-1 subject clock to apply to the visited (or, in departure, the departing) layer encounter:
   * seconds since its demonstration ended. Null when the accepted timeline applies (revision 1, the
   * demonstration itself except when a candidate needs its presentation identity before dwell).
   */
  /**
   * Revision of the integrated photosphere visit for the stop the camera is at or approaching. During departure the
   * leaving star's revision is the one its observation used (`activeRecipe` already names the next stop by then).
   */
  private get stellarVisitRevision(): number | null {
    const stop = this.stops[this.stop];
    if (this.stage === 'departure')
      return this.sourceMotion?.motion === STELLAR_PHOTOSPHERE_MOTION_ID ? this.sourceMotion.revision : null;
    if (this.stage !== 'observe' && this.stage !== 'cruise') return null;
    const revision = this.activeRecipe?.revision ?? this.recipeFor(stop)?.revision ?? 1;
    return stellarPhotosphereBinding(stop.id, revision) ? revision : null;
  }

  /**
   * Active integrated photosphere visit, from the final approach through observation and its departure leg. The
   * photosphere is the star's appearance for the whole visit, so it never changes implementation when the observation
   * timer starts. `approach` marks the cruise leg.
   */
  get integratedStellarPhotosphereVisit(): { destinationId: string; revision: number; seconds: number; approach: boolean } | null {
    const revision = this.stellarVisitRevision;
    const seconds = this.stellarPresentationSeconds;
    if (revision === null || seconds === null) return null;
    return { destinationId: this.stops[this.stop].id, revision, seconds, approach: this.stage === 'cruise' };
  }

  /** Photosphere binding to prepare while cruising toward `countdown.destinationId`. */
  integratedStellarPhotosphereUpcoming(destinationId: string): ReturnType<typeof stellarPhotosphereBinding> {
    const stop = this.stops.find((entry) => entry.id === destinationId);
    if (!stop) return null;
    const revision = this.activeRecipe?.revision ?? this.expeditionTiming?.selectRecipe(destinationId)?.revision ?? 1;
    return stellarPhotosphereBinding(destinationId, revision);
  }

  /**
   * Presentation seconds of the integrated stellar photosphere, or null when inactive. One clock runs from
   * STELLAR_CLOCK_LEAD seconds before arrival (held at 0 earlier in the cruise, while the star is far) through
   * observation and departure, so the surface never restarts or jumps between phases.
   */
  get stellarPresentationSeconds(): number | null {
    if (this.stellarVisitRevision === null) return null;
    if (this.stage === 'cruise') {
      const flight = this.camera.autopilot;
      return flight ? STELLAR_CLOCK_LEAD + Math.max(-STELLAR_CLOCK_LEAD, flight.t - flight.duration) : null;
    }
    if (this.stage === 'observe') return STELLAR_CLOCK_LEAD + this.observeDuration - this.observeLeft;
    if (this.stage === 'departure' && this.departure)
      return STELLAR_CLOCK_LEAD + this.sourceMotion!.seconds + this.departure.elapsed;
    return null;
  }

  get encounterSubject(): { motion: string; seconds: number } | null {
    const stellar = this.stellarPresentationSeconds;
    if (stellar !== null) return { motion: STELLAR_PHOTOSPHERE_MOTION_ID, seconds: stellar };
    const system = this.systemClock;
    if (system) return system;
    if (this.stage === 'observe' && this.completedDemonstration > 0) {
      const motion = this.visitMotion;
      if (!motion) return null;
      const dwell = Math.max(0, this.observeDuration - this.observeLeft);
      return motion.id === SURVEY_BOOTES_LEAVING_CROWD_ID
        ? { motion: motion.id, seconds: BOOTES_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS + dwell }
        : motion.id === SURVEY_COMA_INSIDE_CROWD_ID
          ? { motion: motion.id, seconds: COMA_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS + dwell }
          : { motion: motion.id, seconds: dwell };
    }
    if (this.stage === 'departure' && this.sourceMotion && this.departure)
      return { motion: this.sourceMotion.motion, seconds: this.sourceMotion.seconds + this.departure.elapsed };
    // These candidates need their authored-source masks during approach and demonstration.
    // The existing motion id lets followers apply the same masks without another clock.
    const targetId = this.cameraTargetId;
    const catalogueMotion = targetId === 'l-v16-mira' ? MIRA_CAMERA_MOTION
      : targetId === 'l-v12-m60ucd1' ? M60_UCD1_CAMERA_MOTION
      : targetId === 'l-v13-m49' ? M49_CAMERA_MOTION : undefined;
    if (catalogueMotion && (this.stage === 'cruise' || this.stage === 'observe')) {
      const observation = recipeRevision(this.activeRecipe, targetId)?.observation;
      if (observation?.kind === 'encounter-motion' && observation.motion === catalogueMotion)
        return { motion: catalogueMotion, seconds: 0 };
    }
    return null;
  }
  /**
   * V18 systems keep one clock from the last minutes of the cruise to the end of the departure. It is read from
   * the phase clocks that a checkpoint already stores, so it needs no state of its own.
   */
  private get systemClock(): { motion: string; seconds: number } | null {
    const encounter = this.stops[this.stop].developerEncounter;
    if (this.stage === 'departure') {
      const motion = v18Motion(this.sourceMotion?.motion);
      return motion && this.departure
        ? { motion: motion.id, seconds: V18_CLOCK_LEAD + this.sourceMotion!.seconds + this.departure.elapsed } : null;
    }
    if (!encounter || !isV18Encounter(encounter)) return null;
    const flight = this.camera.autopilot;
    const seconds = this.stage === 'observe' ? this.systemSeconds
      : this.stage === 'cruise' && flight ? Math.max(-V18_CLOCK_LEAD, flight.t - flight.duration) : undefined;
    return seconds === undefined ? null : { motion: 'v18-system:' + encounter, seconds: V18_CLOCK_LEAD + seconds };
  }
  /** Seconds since arrival at a V18 system, across its demonstration and observation. */
  private get systemSeconds(): number {
    return this.completedDemonstration + this.observeDuration - this.observeLeft;
  }
  /** Directions from a visited body to the Sun and to the planet it circles. */
  private bodySight(stop: Stop): { toSun: Vector3; toParent: Vector3 } {
    const body = this.destination(stop);
    return { toSun: body.root.position.clone().sub(body.position), toParent: body.localPosition.clone().negate() };
  }
  private bodyPose(stop: Stop, encounter: ReachV18Batch2Encounter, seconds: number) {
    const { toSun, toParent } = this.bodySight(stop);
    return v18BodyPose(encounter, toSun, toParent, seconds);
  }
  private systemPole(stop: Stop): Vector3 {
    if (isReachV18Batch2Encounter(stop.developerEncounter)) return v18BodyAxes(stop.developerEncounter, this.bodySight(stop).toSun).up;
    const { right, up, direction } = reachV18Batch1Axes(this.point(stop)!.add(this.universe.current.origin));
    return SYSTEM_POLE.clone().applyMatrix4(new Matrix4().makeBasis(right, up, direction)).normalize();
  }
  private updateSystemPose(stop: Stop, encounter: V18Encounter): void {
    if (isReachV18Batch2Encounter(encounter)) {
      const pose = this.bodyPose(stop, encounter, this.systemSeconds);
      this.camera.position.copy(this.destination(stop).position).add(pose.offset);
      this.camera.quaternion.setFromRotationMatrix(pose.orientation);
      return;
    }
    const center = this.point(stop)!;
    const absolute = center.clone().add(this.universe.current.origin).divideScalar(PARSEC_KM);
    const pose = v18WorldPose(encounter, absolute, this.pointRadius(stop), this.systemSeconds);
    this.camera.position.copy(center).add(pose.offset);
    this.camera.quaternion.setFromRotationMatrix(pose.orientation);
  }
  /** Stage 04B-1 card entry for the motion shown, replacing the accepted "Time shown" row of the visit. */
  get encounterMotionCard(): readonly [string, string] | null {
    if (this.activeRevision?.recipeId === 'arrokoth' && this.activeRevision.observation.kind === 'body-spin')
      return ['Motion', 'Accelerated 15.45 h rotation'];
    const card = this.visitMotion?.card;
    return typeof card === 'function' ? card(this.encounterProgress ?? 0) : card ?? null;
  }
  /** Optional override for the existing Artistic row of a pinned visit. */
  get encounterArtisticText(): string | undefined {
    const motion = this.visitMotion;
    return motion && 'artistic' in motion ? motion.artistic : undefined;
  }
  get encounterProgress(): number | undefined {
    if (!this.stops[this.stop].developerEncounter) return undefined;
    if (this.stage === 'departure' || this.completedDemonstration > 0) return 1;
    return this.stage === 'observe' ? (this.observeDuration - this.observeLeft) / this.observeDuration : 0;
  }

  private expeditionFinaleActive(): boolean {
    const config = this.expeditionTiming?.cosmicScaleFinale();
    return !!config?.enabled && config.expeditionFinaleLifecycle && this.route.repeat
      && this.route.id === REACH_LOCAL_ROUTE_ID;
  }

  private get terminalOutboundStop(): boolean {
    return this.direction === 'outbound' && this.stop === this.stops.length - 1;
  }

  private get returnsAlongRoute(): boolean {
    // A journey already heading home when expeditions became one-way finishes that return, stop by stop.
    if (this.expeditionFinaleActive()) return this.direction === 'inbound';
    return this.route.roundTrip === true || (this.route.id === REACH_ITINERARY_ID && this.route.version >= 4);
  }

  get alphaPreview(): boolean { return this.route.id === 'preview:alpha-centauri'; }
  get sagittariusPreviewStatus(): { shot: string; elapsed: number; distanceRs: number } | null {
    if (!this.sagittarius) return null;
    return { shot: this.sagittarius.shot, elapsed: this.sagittarius.elapsed,
      distanceRs: this.camera.position.distanceTo(this.sagittarius.body.position) / this.sagittarius.body.radius };
  }
  get alphaCinematic(): ReachAlphaCinematic | null { return this.alpha; }
  get roundTrips(): number { return this.roundTripCount; }
  get cameraTargetId(): string { return this.camera.target?.id ?? this.stops[this.stop].id; }
  get countdownLabel(): string {
    const id = this.countdown.destinationId;
    const stop = this.stops.find((candidate) => candidate.id === id);
    return stop?.label ?? id;
  }
  get terminalObservation(): boolean {
    if (this.alpha) return this.alpha.terminal;
    return !this.route.repeat && this.stop === this.stops.length - 1 && this.stage === 'observe';
  }
  get queueStatus(): { index: number; count: number; complete: boolean } | null {
    if (this.route.id !== 'preview:destination-queue') return null;
    const count = this.stops.length - 1;
    const index = this.departure?.next ?? this.stop;
    const final = this.stop === count;
    const complete = final && (this.alpha?.terminal
      || this.stage === 'flyby' && !!this.flyby && this.flyby.elapsed >= this.flyby.duration
      || this.stage === 'observe' && this.observeLeft <= 0);
    return { index, count, complete: !!complete };
  }
  queueFailure(error: unknown): string {
    const index = (this.departure?.next ?? this.stop) || 1;
    const stop = this.stops[index];
    const reason = error instanceof Error ? error.message : String(error);
    return `Queue destination ${index}/${this.stops.length - 1} (${stop?.label ?? stop?.id ?? 'unknown'}) failed: ${reason}`;
  }
  get distanceTravelledKm(): number {
    const flight = this.stage === 'cruise' ? this.camera.autopilot : null;
    const progress = flight && flight.duration > 0 ? Math.min(1, Math.max(0, flight.t / flight.duration)) : 0;
    const travelledKm = (this.leg?.distanceKm ?? 0) * progress;
    return this.completedDistanceParts && travelledKm > 0
      ? reachDistanceKm(addReachDistance(this.completedDistanceParts, travelledKm))
      : this.completedKm + travelledKm;
  }

  get hasEstimatedMileage(): boolean {
    return (this.completedEstimatedLegs ?? 0) > 0
      || (this.leg?.snapshot !== undefined && this.leg.snapshot.basis !== 'evaluated');
  }

  /** Cruise progress before adding the cumulative total, for a precise HUD speed sample. */
  get activeLegDistanceKm(): number | null {
    const flight = this.stage === 'cruise' ? this.camera.autopilot : null;
    if (!flight || !this.leg || flight.duration <= 0) return null;
    return this.leg.distanceKm * Math.min(1, Math.max(0, flight.t / flight.duration));
  }
  get odometerStationary(): boolean { return this.stage === 'observe' && !this.alpha; }

  /**
   * Presentation-only HUD reading of the authoritative director state (Stage 04A). The countdown
   * enum, its values and the panorama sync contract are unchanged; this only names what is happening
   * now. Authored encounters (any destination with a recipe identity) read OBSERVING while the camera
   * is at the destination, distinguished from the departure that follows. Other stops keep the
   * accepted wording. `until` names the event that `countdown.secondsLeft` counts toward.
   */
  get hudPresentation(): { activity: 'OBSERVING' | null; subjectId: string;
    until: 'DEPARTURE' | 'SEQUENCE-END' | null } {
    const id = this.stops[this.stop].id;
    if (this.stage !== 'observe' || !hasAuthoredDemonstration(id) || this.terminalObservation) return { activity: null, subjectId: id, until: null };
    // During a demonstration whose endpoint is approved, the countdown ends at the sequence end, not
    // at departure (a dwell follows). In production no endpoint is approved, so it is the departure.
    const recipe = this.activeRecipe;
    const sequenceEnd = !!recipe && this.completedDemonstration === 0
      && canHoldTimingEndpoint(recipe, this.route.id);
    return { activity: 'OBSERVING', subjectId: id, until: sequenceEnd ? 'SEQUENCE-END' : 'DEPARTURE' };
  }

  /** Stage 04A diagnostics: the Alpha tour segment of the current dwell, or null. */
  get observationSegment(): string | null {
    const o = this.stage === 'observe' && this.completedDemonstration > 0 ? this.activeRevision?.observation : undefined;
    return o?.kind === 'binary-tour' ? alphaTourSegment(this.observeDuration - this.observeLeft, this.observeDuration) : null;
  }

  get countdown(): { phase: 'NEXT' | 'DEPART' | 'CRUISE'; destinationId: string; routeIndex: number; secondsLeft: number } {
    if (this.alpha) return { phase: 'DEPART', destinationId: this.stops[this.stop].id,
      routeIndex: this.stop, secondsLeft: this.alpha.secondsLeft };
    if (this.stage === 'departure') {
      const d = this.departure!;
      return { phase: 'CRUISE', destinationId: this.stops[d.next].id,
        routeIndex: d.next, secondsLeft: d.duration - d.elapsed };
    }
    const destinationId = this.stops[this.stop].id;
    if (this.stage === 'flyby') return { phase: 'DEPART', destinationId,
      routeIndex: this.stop, secondsLeft: this.flyby!.duration - this.flyby!.elapsed };
    if (this.stage === 'observe') return { phase: 'DEPART', destinationId,
      routeIndex: this.stop, secondsLeft: this.observeLeft };
    if (this.stage === 'cosmicScale') return { phase: 'DEPART', destinationId,
      routeIndex: this.stop, secondsLeft: this.cosmicScaleDuration - this.cosmicScaleElapsed };
    const flight = this.camera.autopilot;
    return { phase: 'NEXT', destinationId, routeIndex: this.stop,
      secondsLeft: flight ? flight.duration - flight.t : 0 };
  }

  constructor(
    private readonly universe: Universe, private readonly camera: CameraController, private readonly time: TimeSystem,
    private readonly timing: ReachTiming,
    saved?: ReachJourneyState | null, private readonly onPhaseChange?: () => void,
    private readonly route: ReachRoute = REACH_PRODUCTION_ROUTE,
    private readonly verticalFovRad = 50 * Math.PI / 180,
    private readonly expeditionTiming?: ReachExpeditionTiming,
  ) {
    if (expeditionTiming) {
      if (!isExpeditionTimingRoute(route.id) || !route.navigation)
        throw new Error('Expedition timing requires its isolated route and checkpoint namespace');
      expeditionTiming.assertSelection();
      this.timingSeed = saved?.timing?.seed ?? (saved ? 'legacy:' + route.id : globalThis.crypto.randomUUID());
    }
    if (route.navigation) {
      reachDevelopmentJourneyKey(route);
      this.completedDistanceParts = REACH_ZERO_DISTANCE;
      if (route.navigation.snapshotLeg) this.completedEstimatedLegs = 0;
      if (saved && (saved.metric !== route.navigation.metric || saved.itinerary.id !== route.id
        || saved.itinerary.version !== route.version || !saved.odometer?.completedDistanceParts)) {
        throw new Error('Checkpoint belongs to a different journey metric or itinerary');
      }
    } else if (saved?.metric !== undefined || saved?.odometer?.completedDistanceParts !== undefined) {
      throw new Error('Recalibrated checkpoint cannot restore as a legacy journey');
    }
    this.stops = route.stops;
    this.cycleItineraryVersion = route.version;
    for (const [index, stop] of this.stops.entries()) {
      try {
        const ref = destinationRef(stop);
        if ((ref.kind === 'galaxy' || stop.profile === 'galaxy')
          && (ref.kind !== 'galaxy' || stop.profile !== 'galaxy' || stop.id !== `galaxy:${ref.galaxyId}`))
          throw new Error(`Reach galaxy identity mismatch: ${stop.id}`);
        if (!this.point(stop)) this.destination(stop);
        if (stop.hostGalaxyId) {
          const host = ref.kind === 'landmark' ? this.universe.landmark(ref.landmarkId)?.galaxy
            : ref.kind === 'body' ? this.universe.blackHoles.find((b) => b.systemStarId === ref.systemId && b.entry.bodyId === ref.bodyId)?.galaxy : null;
          if (host !== reachGalaxyIndex(this.universe.galaxies, stop.hostGalaxyId))
            throw new Error(`Reach host galaxy mismatch: ${stop.id}`);
        }
        if (stop.blackHolePresentation) reachBlackHoleVantage(this.destination(stop), new Vector3(0, 0, 1), stop.blackHolePresentation);
      } catch (error) {
        if (route.id !== 'preview:destination-queue') throw error;
        throw new Error(`Queue destination ${index}/${this.stops.length - 1} (${stop.label ?? stop.id}) failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (saved) { this.restore(saved); return; }
    this.placeInitialObservation();
  }

  /** Start a development profile on the normal adjacent leg, using its original timing. */
  startAstronomicalApproach(destinationId: string, direction: ReachDirection): void {
    const target = this.stops.findIndex(stop => stop.id === destinationId);
    const source = target + (direction === 'inbound' ? 1 : -1);
    if (!this.route.navigation || !this.route.preserveV17Presentation || this.stop !== 0
      || this.stage !== 'observe' || target < 0 || source < 0 || source >= this.stops.length)
      throw new Error('Astronomical approach requires an unused development itinerary and an adjacent source');
    this.direction = direction;
    this.stop = source;
    this.universe.switchTo(destinationSystem(this.stops[source]), this.time.jd, this.time.t);
    this.universe.update(this.time.jd, this.time.t);
    this.placeInitialObservation();
    this.beginDeparture(0, 0);
  }

  private placeInitialObservation(): void {
    const { camera, universe } = this;
    const initial = this.stops[this.stop];
    const initialPoint = this.point(initial);
    if (initialPoint) {
      const vantage = this.pointVantage(initial, new Vector3(0, 0.3, 1));
      camera.position.copy(initialPoint).addScaledVector(vantage?.direction ?? new Vector3(0, 0, 1),
        vantage?.distanceKm ?? reachLandmarkObservationDistance(this.pointRadius(initial), this.verticalFovRad));
      camera.setReference(this.universe.star);
      camera.target = null;
      camera.anchor = { position: initialPoint, radius: this.pointRadius(initial) * 0.3, name: this.pointName(initial) };
      camera.quaternion.setFromRotationMatrix(new Matrix4().lookAt(camera.position, initialPoint, vantage?.up ?? new Vector3(0, 1, 0)));
      camera.mode = 'orbit';
      this.observeDuration = this.timing.observe(initial);
      this.observeLeft = this.observeDuration;
      return;
    }
    const body = this.destination(initial);
    if (this.route.id === 'preview:sgra') {
      this.beginSagittariusObservation(body);
      return;
    }
    const view = initial.profile === 'star'
      ? new Vector3(0, 0.3, 1).normalize()
      : new Vector3().subVectors(universe.star.position, body.position).normalize()
        .addScaledVector(body.pole, 0.25).normalize();
    // A binary barycenter has no surface radius. Start at the same overview scale as an arrival.
    const binary = initial.binaryOverview ? this.binaryOverviewVantage(view) : null;
    camera.placeAt(body, binary ? binary.direction.multiplyScalar(binary.distanceKm)
      : view.multiplyScalar(body.radius * (initial.profile === 'star'
        ? initial.starPresentation?.observationDistanceRadii ?? 40 : 4)));
    camera.autoOrbit = OBSERVATION_ORBIT;
    this.observeDuration = this.resolveTiming('dwell') ?? this.timing.observe(initial);
    this.observeLeft = this.observeDuration;
  }

  capture(): ReachJourneyState {
    const current = this.stops[this.stop];
    const c = this.camera;
    if (!c.reference || (!c.target && !this.point(current)))
      throw new Error('Reach camera has no reference or target');
    let phase: JourneyPhase;
    let flight: ReachFlightState | null = null;
    if (this.alpha && (this.route.id === REACH_ITINERARY_ID || this.route.preserveV17Presentation)) {
      phase = this.alpha.capture();
    } else if (this.stage === 'cosmicScale') {
      phase = { kind: 'cosmicScale', elapsed: this.cosmicScaleElapsed, duration: this.cosmicScaleDuration,
        simulationEpoch: this.cosmicScaleEpoch };
    } else if (this.stage === 'observe') {
      const clock = { elapsed: this.observeDuration - this.observeLeft, duration: this.observeDuration };
      phase = !this.timingCheckpoint ? { kind: 'observe', ...clock }
        : this.activeRecipe && !this.completedDemonstration && hasAuthoredDemonstration(current.id) ? { kind: 'demonstration', ...clock }
        : { kind: 'dwell', completedDemonstration: this.completedDemonstration, ...clock };
    } else if (this.stage === 'flyby') {
      const f = this.flyby!;
      phase = { kind: 'flyby', bodyId: f.body.id, offset: vec(f.offset), orientation: quat(f.orientation),
        up: vec(f.up), elapsed: f.elapsed, duration: f.duration };
    } else if (this.stage === 'departure') {
      const d = this.departure!;
      phase = { kind: 'departure', sourceId: d.source.id, nextId: this.stops[d.next].id,
        offset: vec(d.offset), orientation: quat(d.orientation), up: vec(d.up),
        orbitRate: d.orbitRate, radialSpeed: d.radialSpeed, endRadius: d.endRadius,
        elapsed: d.elapsed, duration: d.duration,
        ...(this.sourceTurn ? { bodyTurn: this.sourceTurn.degrees } : {}),
        ...(this.sourceMotion && (this.timingCheckpoint || !v18Motion(this.sourceMotion.motion)) ? { encounterMotion: { revision: this.sourceMotion.revision, seconds: this.sourceMotion.seconds } } : {}) };
    } else {
      const ap = c.autopilot;
      if (!ap || (ap.kind !== 'goto' && ap.kind !== 'gotoPoint')
        || (!ap.target && !ap.point)) throw new Error('Reach cruise has no destination flight');
      phase = { kind: 'cruise', elapsed: ap.t, duration: ap.duration };
      flight = { targetId: ap.target?.id ?? current.id, elapsed: ap.t, duration: ap.duration,
        startOffset: vec(ap.r0), endDirection: vec(ap.dir1), endDistance: ap.dist1,
        startOrientation: quat(ap.q0), up: ap.up1 ? vec(ap.up1) : null,
        gentleStart: ap.gentleStart ?? false, cinematicCruise: ap.cinematicCruise ?? false };
      if (ap.rollDelta !== undefined) flight.rollDelta = ap.rollDelta;
      if (this.sourceTurn) flight.bodyTurn = this.sourceTurn.degrees;
    }
    const placements = captureNearEarth(this.universe);
    return {
      schema: this.timingCheckpoint ? 2 : 1,
      ...(this.timingCheckpoint ? { timing: { ...this.timingCheckpoint,
        // The visit's recipe, or during departure and cruise the pinned recipe of the incoming visit.
        // A presentation-only recipe has no demonstration to resume, so it is not saved: the checkpoint format
        // is the one these visits have always used, and restoration selects the recipe again.
        ...(this.activeRecipe && !this.presentationOnly(this.activeRecipe) && (phase.kind === 'binary' || phase.kind === 'demonstration' || phase.kind === 'dwell'
          || phase.kind === 'departure' || phase.kind === 'cruise')
          ? { recipe: this.activeRecipe } : {}) } } : {}),
      itinerary: { id: this.route.id, version: this.route.version },
      ...(this.completedDistanceParts ? { metric: REACH_RECALIBRATED_METRIC } : {}),
      destinationId: current.id, routeIndex: this.stop, direction: this.direction,
      cycleItineraryVersion: this.cycleItineraryVersion, phase,
      ...(this.transitionFromVersion && (this.stage === 'departure' || this.stage === 'cruise')
        ? { transitionFromVersion: this.transitionFromVersion } : {}),
      ...(this.transitionFromRouteLength && (this.stage === 'departure' || this.stage === 'cruise')
        ? { transitionFromRouteLength: this.transitionFromRouteLength } : {}),
      simulation: { jd: this.time.jd, rate: this.time.rate },
      frame: { starId: this.universe.current.starId },
      ...(placements ? { nearEarthPlacements: placements } : {}),
      odometer: { completedKm: this.completedKm, roundTrips: this.roundTripCount,
        ...(this.completedDistanceParts ? { completedDistanceParts: [...this.completedDistanceParts] as ReachDistanceParts } : {}),
        ...(this.completedEstimatedLegs === undefined ? {} : { completedEstimatedLegs: this.completedEstimatedLegs }),
        leg: this.leg ? { ...this.leg } : null },
      cosmicFinale: { latchRoundTrip: this.cosmicFinaleLatch,
        ...(this.awaitingEarthFinale ? { awaitingEarthFinale: true } : {}) },
      camera: { position: vec(c.position), orientation: quat(c.quaternion),
        referenceId: c.reference.id, targetId: c.target?.id ?? current.id, autoOrbit: c.autoOrbit, flight,
        ...(!this.legacyAlignment && (phase.kind === 'departure' || phase.kind === 'cruise')
          ? { alignmentVersion: 1 as const } : {}),
        rollQuarterTurns: this.rollQuarterTurns },
    };
  }

  private restore(saved: ReachJourneyState): void {
    this.stop = this.stops.findIndex((stop) => stop.id === saved.destinationId);
    this.completedKm = saved.odometer?.completedKm ?? 0;
    this.completedDistanceParts = saved.odometer?.completedDistanceParts;
    this.completedEstimatedLegs = saved.odometer?.completedEstimatedLegs;
    this.roundTripCount = saved.odometer?.roundTrips ?? 0;
    this.cosmicFinaleLatch = saved.cosmicFinale?.latchRoundTrip ?? this.roundTripCount;
    this.awaitingEarthFinale = saved.cosmicFinale?.awaitingEarthFinale === true;
    this.rollQuarterTurns = saved.camera.rollQuarterTurns ?? 0;
    this.direction = saved.direction;
    this.cycleItineraryVersion = saved.cycleItineraryVersion;
    this.transitionFromVersion = saved.transitionFromVersion ?? null;
    this.transitionFromRouteLength = saved.transitionFromRouteLength ?? null;
    const transitionStopIds = this.transitionFromRouteLength !== null ? REACH_METRIC_ROUTE_BASELINE_STOP_IDS
      : this.transitionFromVersion !== null ? reachStopIdsForVersion(this.transitionFromVersion) : null;
    this.leg = saved.odometer?.leg ? { ...saved.odometer.leg } : null;
    if (!saved.odometer && (saved.phase.kind === 'departure' || saved.phase.kind === 'cruise')) {
      const fromId = saved.phase.kind === 'departure' ? saved.destinationId
        : (transitionStopIds
          ? this.direction === 'inbound'
            ? reachStopSuccessor(transitionStopIds, saved.destinationId)
            : reachStopPredecessor(transitionStopIds, saved.destinationId)
          : this.stops[(this.stop + (this.direction === 'inbound' ? 1 : -1)
            + this.stops.length) % this.stops.length].id)!;
      const toId = saved.phase.kind === 'departure' ? saved.phase.nextId : saved.destinationId;
      this.leg = this.makeLeg(fromId, toId);
    }
    // Before any camera reference, flight target or departure source resolves a body position.
    applyNearEarth(this.universe, saved.nearEarthPlacements);
    const c = this.camera;
    c.position.fromArray(saved.camera.position);
    c.quaternion.fromArray(saved.camera.orientation);
    c.setReference(this.body(saved.camera.referenceId));
    // Earlier builds kept JWST exactly on the Sun-Earth line. Move a camera that was beside it to its real orbit.
    const reference = c.reference!, halo = reference.data.orbit;
    if (halo?.kind === 'lagrange' && halo.halo && reference.parent?.parent) {
      const former = new Vector3().subVectors(reference.parent.position, reference.parent.parent.position)
        .setLength(halo.distance).add(reference.parent.position);
      if (c.position.distanceTo(former) < reference.radius * 100)
        c.position.sub(former).add(reference.position);
    }
    const current = this.stops[this.stop];
    this.timingCheckpoint = saved.timing;
    this.activeRecipe = saved.timing?.recipe;
    if (saved.timing && !this.activeRecipe) {
      const id = saved.phase.kind === 'departure' ? saved.phase.nextId : current.id;
      const selected = this.expeditionTiming?.selectRecipe(id);
      if (selected && this.presentationOnly(selected)) this.activeRecipe = selected;
    }
    // Fail closed: a saved visit (or a pinned incoming visit) runs only its own executable revision, never
    // a substitute. A departure's pin belongs to the stop it is leaving for. Set before the cruise flight is
    // rebuilt below, because its aim comes from the pinned revision's opening pose.
    const recipeTarget = saved.phase.kind === 'departure' ? saved.phase.nextId : current.id;
    if (this.activeRecipe && !recipeRevision(this.activeRecipe, recipeTarget))
      throw new Error('Unavailable recipe revision ' + this.activeRecipe.recipeId + '@' + this.activeRecipe.revision);
    const point = this.point(current);
    c.target = point ? null : this.body(saved.camera.targetId);
    c.anchor = point && saved.phase.kind !== 'cruise'
      ? { position: point, radius: this.pointRadius(current) * 0.3, name: this.pointName(current) }
      : null;
    c.mode = 'orbit';
    c.autoOrbit = saved.camera.autoOrbit;
    const flight = saved.camera.flight;
    this.legacyAlignment = saved.camera.alignmentVersion === undefined;
    c.autopilot = flight ? {
      kind: point ? 'gotoPoint' : 'goto', target: point ? null : this.body(flight.targetId), point,
      ...(point ? { anchor: { radius: this.pointRadius(current) * 0.3,
        name: this.pointName(current) } } : {}),
      t: flight.elapsed, duration: flight.duration,
      alignmentSeconds: this.legacyAlignment ? undefined : alignmentSeconds(flight.duration),
      r0: new Vector3().fromArray(flight.startOffset),
      dir1: new Vector3().fromArray(flight.endDirection), dist1: flight.endDistance,
      q0: new Quaternion().fromArray(flight.startOrientation),
      up1: flight.up ? new Vector3().fromArray(flight.up) : undefined,
      pointAim: current.legacyMaintenance && current.id === 'galaxy:g24'
        ? this.pointVantage(current,new Vector3())?.aim
        : current.legacyMaintenance && current.blackHolePresentation && flight.up
          ? reachLmcCruiseAim(flight.endDistance,new Vector3().fromArray(flight.up))
          : (point || isReachBodyEncounter(current.developerEncounter)) && this.usesAuthoredPointAim(current) ? this.developerPose(current, 0).aim : undefined,
      gentleStart: flight.gentleStart,
      cinematicCruise: flight.cinematicCruise ?? false,
      rollDelta: flight.rollDelta,
    } : null;

    const phase = saved.phase;
    this.sourceTurn = phase.kind === 'departure' && phase.bodyTurn !== undefined
      ? { bodyId: phase.sourceId, degrees: phase.bodyTurn }
      : phase.kind === 'cruise' && flight?.bodyTurn !== undefined && this.leg
        ? { bodyId: this.leg.fromId, degrees: flight.bodyTurn } : null;
    // Eta departs physical body l-etacar with the outgoing stop recipe star:l3.
    const heldMotion = phase.kind === 'departure' && phase.encounterMotion ? recipeRevision(
      { recipeId: recipeIdFor(current.id) ?? '', revision: phase.encounterMotion.revision }, current.id)?.observation : undefined;
    const heldMotionId = heldMotion?.kind === 'encounter-motion' ? heldMotion.motion
      : phase.kind === 'departure' && phase.encounterMotion && stellarPhotosphereBinding(current.id, phase.encounterMotion.revision)
        ? STELLAR_PHOTOSPHERE_MOTION_ID : undefined;
    this.sourceMotion = phase.kind === 'departure' && phase.encounterMotion && heldMotionId
      ? { revision: phase.encounterMotion.revision, motion: heldMotionId, seconds: phase.encounterMotion.seconds } : null;
    if (phase.kind === 'departure' && phase.encounterMotion && !this.sourceMotion)
      throw new Error('Unavailable recipe revision');
    this.completedDemonstration = phase.kind === 'dwell' ? phase.completedDemonstration : 0;
    this.stage = phase.kind === 'binary' || phase.kind === 'demonstration' || phase.kind === 'dwell' ? 'observe'
      : phase.kind === 'cosmicScale' ? 'cosmicScale' : phase.kind;
    if (phase.kind === 'cosmicScale') {
      this.cosmicScaleElapsed = phase.elapsed;
      this.cosmicScaleDuration = phase.duration;
      this.cosmicScaleEpoch = phase.simulationEpoch;
      const config = this.expeditionTiming?.cosmicScaleFinale();
      // Finish an in-flight R3 legacy finale on its saved schedule. New expeditions
      // continue to resolve the installed timing in beginCosmicScaleFinale.
      const durations = restoredFinaleDurations(phase.duration, config?.durations);
      if (!durations) throw new Error('Unrecognized saved finale timing');
      this.cosmicScaleDurations = durations;
      this.cosmicScaleSkipOnError = config?.allowSkipOnError ?? false;
    } else if (phase.kind === 'observe' || phase.kind === 'demonstration' || phase.kind === 'dwell') {
      this.observeDuration = phase.duration;
      this.observeLeft = phase.duration - phase.elapsed;
      if (phase.kind !== 'dwell' && this.isSagittariusEncounter(current))
        this.beginSagittariusObservation(this.destination(current), phase.elapsed, phase.duration);
    } else if (phase.kind === 'flyby') {
      this.flyby = { body: this.body(phase.bodyId), offset: new Vector3().fromArray(phase.offset),
        orientation: new Quaternion().fromArray(phase.orientation), up: new Vector3().fromArray(phase.up),
        elapsed: phase.elapsed, duration: phase.duration };
    } else if (phase.kind === 'departure') {
      this.departure = { source: this.point(this.stops[this.stop])
        ? this.pointSource(this.stops[this.stop]) : this.body(phase.sourceId),
        next: this.stops.findIndex((stop) => stop.id === phase.nextId),
        offset: new Vector3().fromArray(phase.offset),
        orientation: new Quaternion().fromArray(phase.orientation), up: new Vector3().fromArray(phase.up),
        orbitRate: phase.orbitRate, radialSpeed: phase.radialSpeed, endRadius: phase.endRadius,
        elapsed: phase.elapsed, duration: phase.duration };
    } else if (phase.kind === 'binary') {
      this.alpha = new ReachAlphaCinematic(c, this.body(ALPHA_BARY_ID),
        this.body(`s${ALPHA_A_INDEX}-star`), this.body(`s${ALPHA_B_INDEX}-star`),
        REACH_NEARBY_OBSERVATION_RADII, phase, this.alphaShots());
      this.stage = 'observe';
    }
  }

  private alphaShots() {
    const revision = this.activeRevision;
    return revision?.kind === 'alpha-binary' ? revision.shots : ALPHA_BINARY_SHOTS_R1;
  }

  private isSagittariusEncounter(stop: ReachStop): boolean {
    return stop.id === SAGITTARIUS_STOP.id
      && (this.route.id === REACH_ITINERARY_ID || this.route.preserveV17Presentation === true);
  }

  private sagittariusSequence(recipe = this.activeRecipe) {
    const revision = recipeRevision(recipe, SAGITTARIUS_STOP.id);
    return revision?.kind === 'sagittarius' ? revision.sequence : SAGITTARIUS_SEQUENCE_R1;
  }

  private beginSagittariusObservation(body: CelestialBody, elapsed = 0, savedDuration?: number): void {
    this.sagittarius = new ReachSagittariusPreview(body, this.camera, this.sagittariusSequence());
    this.sagittarius.start(elapsed);
    this.stage = 'observe';
    this.observeDuration = savedDuration ?? this.sagittarius.duration;
    this.observeLeft = this.observeDuration - elapsed;
    this.rollQuarterTurns = 0;
  }

  /**
   * The recipe a visit to `stop` runs: the pinned recipe when it names this stop's recipe, otherwise the
   * channel's choice for a new visit. The second case is the historical behavior of legacy unpinned legs.
   * A pinned recipe is returned even when unavailable, so its consumers fail closed instead of substituting.
   */
  private recipeFor(stop: ReachStop): TimingRecipe | undefined {
    if (this.activeRecipe && this.activeRecipe.recipeId === recipeIdFor(stop.id)) return this.activeRecipe;
    return this.expeditionTiming?.selectRecipe(stop.id);
  }

  /** Whether the recipe only chooses how a body looks, with no demonstration of its own. */
  private presentationOnly(recipe: TimingRecipe): boolean {
    return recipeRevision(recipe)?.demonstrationSeconds === 0;
  }

  private beginDemonstration(): number | undefined {
    const recipe = this.expeditionTiming ? this.recipeFor(this.stops[this.stop]) : undefined;
    if (!recipe) return undefined;
    this.activeRecipe = { recipeId: recipe.recipeId, revision: recipe.revision };
    // Without a demonstration the visit is one observation of the configured length.
    return this.presentationOnly(recipe) ? undefined : this.resolveTiming('demonstration');
  }

  private finishDemonstration(orbitRate = 0): void {
    // The completed demonstration is charged at its authored recipe duration, never at a frame
    // overshoot, so the saved dwell matches the pinned recipe exactly.
    const completed = this.activeRevision?.demonstrationSeconds;
    const seconds = completed ? this.resolveTiming('dwell', completed) : undefined;
    if (completed && seconds && seconds > 0) {
      this.completedDemonstration = completed;
      this.observeLeft = this.observeDuration = seconds;
      this.camera.autoOrbit = 0;
      this.onPhaseChange?.();
    } else {
      this.tryDepartAfterObservation(orbitRate);
    }
  }

  private shouldBeginCosmicScaleFinale(): boolean {
    const config = this.expeditionTiming?.cosmicScaleFinale();
    if (!config?.enabled || !this.route.repeat) return false;
    if (this.roundTripCount < this.cosmicFinaleLatch) return false;
    if (this.expeditionFinaleActive()) {
      return this.awaitingEarthFinale && this.stops[this.stop].id === 'earth';
    }
    if (!this.returnsAlongRoute) return false;
    if (this.stops[this.stop].id !== 'earth' || this.direction !== 'outbound') return false;
    if (this.roundTripCount <= this.cosmicFinaleLatch) return false;
    return true;
  }

  private tryDepartAfterObservation(orbitRate = 0): void {
    if (this.expeditionFinaleActive() && this.terminalOutboundStop) {
      this.awaitingEarthFinale = true;
      this.cosmicFinaleLatch = this.roundTripCount;
      this.beginDeparture(0, orbitRate);
      return;
    }
    if (this.stops[this.stop].id === 'earth') this.tryDepartAfterEarthHomecoming(orbitRate);
    else this.beginDeparture(0, orbitRate);
  }

  private beginCosmicScaleFinale(): void {
    const config = this.expeditionTiming?.cosmicScaleFinale();
    if (!config) { this.beginDeparture(0, 0); return; }
    this.cosmicScaleDurations = { outward: config.durations.outward, observation: config.durations.observation,
      back: config.durations.back };
    this.cosmicScaleDuration = config.durations.outward + config.durations.observation + config.durations.back;
    this.cosmicScaleElapsed = 0;
    this.cosmicScaleEpoch = this.time.jd;
    this.cosmicScaleSkipOnError = config.allowSkipOnError;
    this.stage = 'cosmicScale';
    this.camera.autoOrbit = 0;
    this.camera.autopilot = null;
    this.onPhaseChange?.();
  }

  private completeCosmicScaleFinale(): void {
    if (this.expeditionFinaleActive()) {
      this.roundTripCount++;
      this.cosmicFinaleLatch = this.roundTripCount;
      this.cycleItineraryVersion = this.route.version;
      this.awaitingEarthFinale = false;
      this.stop = Math.max(0, this.stops.findIndex((stop) => stop.id === 'earth'));
      this.direction = 'outbound';
    } else {
      this.cosmicFinaleLatch = this.roundTripCount;
    }
    if (this.cosmicScalePresentationRef) {
      this.cosmicScalePresentationRef.dispose();
      this.cosmicScalePresentationRef = null;
    }
    this.stage = 'observe';
    this.beginDeparture(0, 0);
    this.onPhaseChange?.();
  }

  private tryDepartAfterEarthHomecoming(orbitRate = 0): void {
    if (this.shouldBeginCosmicScaleFinale()) this.beginCosmicScaleFinale();
    else this.beginDeparture(0, orbitRate);
  }

  update(dt: number, paused: boolean): void {
    if (this.cruiseFault) return;
    if (this.stage === 'cosmicScale' && this.cosmicScaleSkipOnError
      && this.cosmicScalePresentationRef?.presentationError) {
      this.completeCosmicScaleFinale();
      return;
    }
    if (paused) return;
    this.retireNearEarthPlacements();
    if (this.sagittarius) {
      if (this.route.id === 'preview:sgra') {
        this.sagittarius.update(dt);
        this.observeLeft = this.observeDuration - (this.sagittarius.elapsed % this.observeDuration);
      } else {
        const step = Math.min(dt, this.observeLeft);
        this.sagittarius.update(step);
        this.observeLeft -= step;
        if (this.observeLeft <= 0) {
          this.sagittarius = null;
          this.finishDemonstration();
        }
      }
      return;
    }
    if (this.alpha) {
      if (this.alpha.update(dt)) {
        if (this.route.id === 'preview:alpha-centauri') {
          const shot = this.alpha.stage;
          this.stop = shot.endsWith('-a') ? 2 : shot.endsWith('-b') || shot === 'cross-to-b' ? 3 : 4;
        }
        this.onPhaseChange?.();
      }
      if (this.alpha.terminal && (this.route.repeat
        || this.route.id === 'preview:destination-queue' && this.stop < this.stops.length - 1)) {
        this.alpha = null;
        this.finishDemonstration();
      }
      return;
    }
    if (this.stage === 'cosmicScale') {
      this.cosmicScaleElapsed = Math.min(this.cosmicScaleDuration, this.cosmicScaleElapsed + dt);
      if (this.cosmicScaleElapsed >= this.cosmicScaleDuration) this.completeCosmicScaleFinale();
      return;
    }
    if (this.stage === 'departure') { this.updateDeparture(dt); return; }
    if (this.stage === 'flyby') { this.updateFlyby(dt); return; }
    if (this.stage === 'cruise') {
      if (this.sourceTurn && !this.sourceTurnVisible()) this.sourceTurn = null;
      const flight = this.camera.autopilot, ahead = this.stops[this.stop];
      if (flight && isReachV18Batch2Encounter(ahead.developerEncounter)) {
        // The Sun and a parent planet move a little during a long cruise, and the first view is set by them.
        const { offset, up, aim } = this.bodyPose(ahead, ahead.developerEncounter, 0);
        flight.dist1 = offset.length();
        flight.dir1.copy(offset).normalize();
        flight.up1?.copy(up);
        flight.pointAim?.copy(aim);
      }
      if (flight) return;
      this.sourceTurn = null;
      if (this.point(this.stops[this.stop])) this.camera.setReference(this.universe.star);
      if (this.leg && this.leg.toId === this.stops[this.stop].id) {
        if (this.completedEstimatedLegs !== undefined && this.leg.snapshot?.basis !== 'evaluated') {
          this.completedEstimatedLegs++;
        }
        if (this.completedDistanceParts) {
          this.completedDistanceParts = addReachDistance(this.completedDistanceParts, this.leg.distanceKm);
          this.completedKm = reachDistanceKm(this.completedDistanceParts);
        } else {
          this.completedKm += this.leg.distanceKm;
        }
        this.leg = null;
      }
      const preRoundTripArrival = this.transitionFromVersion !== null
        && this.transitionFromVersion < 4;
      if (this.returnsAlongRoute) {
        if (this.stop === this.stops.length - 1 && this.direction === 'outbound') {
          this.direction = 'inbound';
        } else if (this.stops[this.stop].id === 'earth' && this.direction === 'inbound') {
          if (!preRoundTripArrival) this.roundTripCount++;
          this.direction = 'outbound';
          // The finished return closes its trip here, without a finale. The next finale belongs to the next expedition.
          if (this.expeditionFinaleActive()) this.cosmicFinaleLatch = this.roundTripCount;
          this.cycleItineraryVersion = this.route.version;
        }
      } else if (this.route.id === 'preview:woh-tarantula') {
        if (this.stop === this.stops.length - 1) this.direction = 'inbound';
        else if (this.direction === 'inbound') {
          this.roundTripCount++;
          this.direction = 'outbound';
        }
      }
      this.transitionFromVersion = null;
      this.transitionFromRouteLength = null;
      const stop = this.stops[this.stop];
      if (this.awaitingEarthFinale && stop.id === 'earth' && this.expeditionFinaleActive()) {
        this.awaitingEarthFinale = false;
        this.beginCosmicScaleFinale();
        this.onPhaseChange?.();
        return;
      }
      if (this.isSagittariusEncounter(stop)) {
        this.beginDemonstration();
        this.beginSagittariusObservation(this.destination(stop));
        this.onPhaseChange?.();
        return;
      }
      if (stop.binaryOverview && (stop.id === REACH_ALPHA_DESTINATION_ID
        || this.route.id === 'preview:alpha-centauri' && stop.id === 'alpha:establish')) {
        // Alpha's authored up vector becomes the new zero reference; its camera
        // orientation is left untouched and its shots remain wholly authored.
        this.beginDemonstration();
        this.rollQuarterTurns = 0;
        const barycenter = this.body(ALPHA_BARY_ID);
        const a = this.body(`s${ALPHA_A_INDEX}-star`);
        const b = this.body(`s${ALPHA_B_INDEX}-star`);
        this.alpha = new ReachAlphaCinematic(this.camera, barycenter, a, b,
          REACH_NEARBY_OBSERVATION_RADII, undefined, this.alphaShots());
        this.stage = 'observe';
        this.observeDuration = this.alpha.secondsLeft;
        this.observeLeft = this.observeDuration;
        this.onPhaseChange?.();
        return;
      }
      if (stop.profile === 'moon') {
        // A flyby has no demonstration; a pin cannot apply to it.
        this.activeRecipe = undefined;
        const body = this.body(stop.id);
        this.flyby = {
          body, offset: new Vector3().subVectors(this.camera.position, body.position),
          orientation: this.camera.quaternion.clone(),
          up: new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize(),
          elapsed: 0, duration: this.resolveTiming('flyby') ?? this.timing.observe(stop),
        };
        this.stage = 'flyby';
      } else {
        this.stage = 'observe';
        const encounter = stop.developerEncounter;
        this.observeDuration = this.beginDemonstration() ?? this.resolveTiming('dwell')
          ?? (encounter && encounter !== 'whirlpool-companion' ? reachSpatialObservationSeconds(encounter) : this.timing.observe(stop));
        this.observeLeft = this.observeDuration;
        if (stop.developerEncounter) this.updateDeveloperPose(stop, 0);
        const lmcPair = stop.legacyMaintenance && stop.blackHolePresentation;
        if (lmcPair) this.updateLmcPair(stop);
        this.camera.autoOrbit = lmcPair || stop.developerEncounter || stop.profile === 'landmark' || stop.profile === 'galaxy' ? 0
          : stop.profile === 'probe' ? reachCraftOrbitRate(stop.id, this.observeDuration) ?? OBSERVATION_ORBIT * 0.5 : OBSERVATION_ORBIT;
      }
      this.onPhaseChange?.();
      return;
    }
    const elapsed = this.observeDuration - this.observeLeft;
    this.observeLeft = Math.max(0, this.observeLeft - dt);
    const observing = this.stops[this.stop];
    if (observing.profile === 'probe' && isReachCraft(observing.id)) this.steadyCraft(this.body(observing.id));
    const system = observing.developerEncounter;
    if (system && isV18Encounter(system)) this.updateSystemPose(observing, system);
    // Survey choreographies are absolute functions of their clock, through demonstration and dwell alike.
    else if (system && this.completedDemonstration > 0 && this.surveyChoreographySeconds(system) !== undefined)
      this.updateDeveloperPose(observing, 1);
    else if (this.completedDemonstration === 0) this.updateObservationPose(observing, elapsed);
    else this.updateObservationComposition(elapsed, this.observeDuration - this.observeLeft);
    if (this.observeLeft <= 0 && (this.route.repeat || this.stop < this.stops.length - 1)) {
      if (this.activeRecipe && this.completedDemonstration === 0)
        this.finishDemonstration(this.camera.autoOrbit);
      else this.tryDepartAfterObservation(this.camera.autoOrbit);
    }
  }

  /**
   * Rebuild the camera position from its orientation and a fixed distance. At 170 AU a position is exact to 4 mm, and
   * the orbit's own frame-by-frame sum of that error walks a craft out of the picture within minutes.
   */
  private steadyCraft(body: CelestialBody): void {
    if (this.craftRange?.id !== body.id) this.craftRange = { id: body.id, km: this.camera.position.distanceTo(body.position) };
    this.camera.position.copy(body.position)
      .addScaledVector(new Vector3(0, 0, 1).applyQuaternion(this.camera.quaternion), this.craftRange.km);
  }

  private updateObservationPose(observing: Stop, elapsed: number): void {
    if (observing.legacyMaintenance && observing.blackHolePresentation)
      this.updateLmcPair(observing,1-this.observeLeft/this.observeDuration);
    else if (observing.developerEncounter) this.updateDeveloperPose(observing, this.encounterProgress ?? 0);
    else if (observing.legacyMaintenance && (observing.id === 'galaxy:g24' || observing.id === 'galaxy:g48'))
      this.updateLegacyGalaxyObservation(observing, elapsed, this.observeDuration - this.observeLeft);
    else if (Object.hasOwn(LANDMARK_IMAGES, observing.id) || observing.id === NGC1850_STOP.id)
      this.updatePhotographicOrbit(elapsed, this.observeDuration - this.observeLeft);
  }

  /**
   * Approved dwell after a demonstration (Stage 03). Applies only the change of the revision's
   * composition angle between two dwell times to the current pose, as the photographic orbit does,
   * so the result depends on the dwell clock alone and a restore anywhere in the dwell is exact.
   * The rotation axis is invariant under its own rotation (camera up, or the destination's pole).
   */
  private updateObservationComposition(from: number, to: number): void {
    const observation = this.activeRevision?.observation;
    if (observation?.kind === 'binary-tour') {
      // Stage 04A: the versioned Alpha tour recovers its rig from the pose it left at `from`.
      if (observation.tour !== ALPHA_BINARY_TOUR_R3.id || to === from) return;
      stepAlphaTour({ a: this.body(`s${ALPHA_A_INDEX}-star`).position, b: this.body(`s${ALPHA_B_INDEX}-star`).position,
        barycenter: this.body(ALPHA_BARY_ID).position, radiusA: this.body(`s${ALPHA_A_INDEX}-star`).radius },
      from, to, this.observeDuration, this.camera.position, this.camera.quaternion);
      return;
    }
    if (observation?.kind === 'encounter-motion') {
      // Stage 04B-1: an optional slow camera orbit about the scene centre, applied incrementally like `orbit`.
      const motion = subjectMotion(observation.motion);
      const stop = this.stops[this.stop];
      // Stage 3 body encounters have no catalogue point. Use the same live
      // body center as developerPose, leaving the historical pose path alone.
      const center = this.point(stop) ?? (motion && (motion.encounter === 'halley-coma'
        || motion.encounter === 'eta-homunculus') ? this.destination(stop).position : null);
      if (!motion || (!motion.camera && !motion.reframe) || !center || to === from) return;
      const d = this.observeDuration;
      const turn = (subjectCameraDegrees(motion, to, d) - subjectCameraDegrees(motion, from, d)) * Math.PI / 180;
      const pan = (subjectReframeDegrees(motion, to, d) - subjectReframeDegrees(motion, from, d)) * Math.PI / 180;
      if ('overview' in motion && motion.overview) {
        // The restored pose already includes the prior displacement. Apply the
        // local delta before the shared orbit rotates both offset and camera.
        const before = motion.overview(this.direction === 'inbound', from, d);
        const after = motion.overview(this.direction === 'inbound', to, d);
        const delta = new Vector3().fromArray(after).sub(new Vector3().fromArray(before));
        const radius = motion.encounter === 'halley-coma'
          ? reachStage3BodyRadiusKm(motion.encounter) : this.pointRadius(stop);
        this.camera.position.addScaledVector(delta.applyQuaternion(this.camera.quaternion), radius);
      }
      if (turn === 0 && pan === 0) return;
      const absolute = center.clone().add(this.universe.current.origin).divideScalar(PARSEC_KM);
      // One scene-fixed axis for both: rotations about it commute, so the pose is a function of the dwell clock.
      const axis = subjectCameraAxis(motion, absolute);
      if (turn !== 0) {
        const q = new Quaternion().setFromAxisAngle(axis, turn);
        this.camera.position.sub(center).applyQuaternion(q).add(center);
        this.camera.quaternion.premultiply(q).normalize();
      }
      if (pan !== 0) {
        // Turn in place toward the camera's own left (positive about its up), so the subject moves right.
        const up = new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
        this.camera.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis, Math.sign(up.dot(axis) || 1) * pan)).normalize();
      }
      return;
    }
    if (observation?.kind !== 'orbit') return;
    const angle = (observationDegrees(observation, to, this.observeDuration)
      - observationDegrees(observation, from, this.observeDuration)) * Math.PI / 180;
    if (angle === 0) return;
    const stop = this.stops[this.stop];
    const center = observation.center === 'destination' ? this.destination(stop).position : this.camera.target?.position;
    if (!center) return;
    const axis = observation.axis === 'destination-pole' ? this.destination(stop).pole.clone().normalize()
      : new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    const turn = new Quaternion().setFromAxisAngle(axis, angle);
    this.camera.position.sub(center).applyQuaternion(turn).add(center);
    this.camera.quaternion.premultiply(turn).normalize();
  }

  private updateLmcPair(stop: Stop, progress = 0): void {
    const body = this.destination(stop);
    const pose = this.lmcClosePose(body,progress);
    this.camera.position.copy(body.position).add(pose.offset);
    this.camera.quaternion.setFromRotationMatrix(pose.orientation);
  }

  private lmcClosePose(body: CelestialBody, progress = 0) {
    const milkyWay = this.universe.galaxies.model(0).center.clone().multiplyScalar(PARSEC_KM)
      .sub(this.universe.current.origin);
    return reachLmcClosePose(body,this.body(body.id+'-star'),milkyWay,this.verticalFovRad,progress);
  }

  private updateLegacyGalaxyObservation(stop: Stop, from: number, to: number): void {
    const center = this.point(stop)!;
    const start = from / this.observeDuration;
    const end = to / this.observeDuration;
    const arc = stop.id === 'galaxy:g24' ? 0.065 : 0.045;
    const travelSign = this.direction === 'inbound' ? -1 : 1;
    const angle = travelSign * arc * (smoothstep(end) - smoothstep(start));
    const standoff = (progress: number) => 1 - 0.045 * Math.sin(Math.PI * progress) ** 2;
    const up = new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const orbit = new Quaternion().setFromAxisAngle(up, angle);
    // Apply only the elapsed difference to the saved pose, preserving arrival framing and resume.
    this.camera.position.sub(center).applyQuaternion(orbit)
      .multiplyScalar(standoff(end) / standoff(start)).add(center);
    this.camera.quaternion.premultiply(orbit).normalize();
  }

  private updatePhotographicOrbit(from: number, to: number): void {
    const point = this.point(this.stops[this.stop]);
    if (!point || this.observeDuration <= 0) return;
    // Increment from saved elapsed time so a mid-observation checkpoint needs no new fields.
    const angle = PHOTOGRAPHIC_ORBIT_RADIANS
      * (smoothstep(to / this.observeDuration) - smoothstep(from / this.observeDuration));
    const up = new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    const orbit = new Quaternion().setFromAxisAngle(up, angle);
    this.camera.position.sub(point).applyQuaternion(orbit).add(point);
    this.camera.quaternion.premultiply(orbit);
  }

  private updateFlyby(dt: number): void {
    const f = this.flyby!;
    f.elapsed = Math.min(f.duration, f.elapsed + dt);
    const orbit = new Quaternion().setFromAxisAngle(f.up, MOON_FLYBY_RATE * f.elapsed);
    const radius = f.offset.length() * (1 + 0.45 * f.elapsed / f.duration);
    this.camera.position.copy(f.body.position).add(f.offset.clone().applyQuaternion(orbit).setLength(radius));
    this.camera.quaternion.copy(f.orientation).premultiply(orbit);
    if (f.elapsed < f.duration) return;
    const radialSpeed = f.offset.length() * 0.45 / f.duration;
    if (this.route.repeat || this.stop < this.stops.length - 1) {
      this.flyby = null;
      this.beginDeparture(radialSpeed, MOON_FLYBY_RATE);
    }
  }

  private beginDeparture(radialSpeed: number, orbitRate: number): void {
    this.legacyAlignment = false;
    this.transitionFromVersion = null;
    this.transitionFromRouteLength = null;
    const source = this.point(this.stops[this.stop])
      ? this.pointSource(this.stops[this.stop]) : this.destination(this.stops[this.stop]);
    const nextId = this.nextDestinationId();
    const next = this.route.id === 'preview:destination-queue' && !this.returnsAlongRoute
      ? this.stop + 1 : this.stops.findIndex((stop) => stop.id === nextId);
    if (next < 0) throw new Error(`Reach route no longer resolves ${nextId}`);
    this.leg = this.makeLeg(this.stops[this.stop].id, this.stops[next].id);
    const offset = new Vector3().subVectors(this.camera.position, source.position);
    const isMoon = this.stops[this.stop].profile === 'moon';
    // A constant-rate observation leaves the body at its final angle; the departure keeps it.
    const spin = this.stage === 'observe' && this.activeRevision?.observation.kind === 'body-spin'
      ? reachNormalizedTurn(this.encounterObservationTurn) : 0;
    this.sourceTurn = spin ? { bodyId: source.id, degrees: spin } : null;
    // A continued subject clock keeps running through the departure from where the observation left it.
    const motion = this.visitMotion;
    const leavingStop = this.stops[this.stop];
    const leavingRevision = this.activeRecipe?.revision ?? 1;
    const stellarLeave = stellarPhotosphereBinding(leavingStop.id, leavingRevision)
      ? { revision: leavingRevision, motion: STELLAR_PHOTOSPHERE_MOTION_ID, seconds: this.observeDuration - this.observeLeft }
      : null;
    this.sourceMotion = stellarLeave ?? (motion && this.activeRecipe ? { revision: this.activeRecipe.revision, motion: motion.id,
      seconds: this.completedDemonstration > 0
        ? motion.id === SURVEY_BOOTES_LEAVING_CROWD_ID
          ? BOOTES_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS + this.observeDuration
          : motion.id === SURVEY_COMA_INSIDE_CROWD_ID
            ? COMA_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS + this.observeDuration
            : this.observeDuration : 0 } : null);
    // A V18 system leaves with the camera still keeping pace with the orbit, so the departure eases that turn out.
    const encounter = this.stops[this.stop].developerEncounter;
    const system = isV18Encounter(encounter) ? encounter : undefined;
    if (system) {
      this.sourceMotion = { revision: this.activeRecipe?.revision ?? 1, motion: 'v18-system:' + system, seconds: this.systemSeconds };
      if (isReachV18Batch2Encounter(system)) {
        const { toSun, toParent } = this.bodySight(this.stops[this.stop]);
        orbitRate = v18BodyTurnRate(system, toSun, toParent, this.systemSeconds);
      } else orbitRate = v18TurnRate(system, this.systemSeconds);
    }
    this.activeRecipe = undefined;
    this.completedDemonstration = 0;
    const duration = Math.max(isReachV18Batch2Encounter(system) ? V18_BODY_DEPARTURE_SECONDS : system ? V18_DEPARTURE_SECONDS : 0,
      this.resolveTiming('departure') ?? this.timing.departure(this.stops[this.stop]));
    // Pin the incoming visit's recipe now that its leg is established (Stage 04A-R).
    this.activeRecipe = this.expeditionTiming?.selectRecipe(this.stops[next].id);
    this.departure = {
      source, next, offset,
      orientation: this.camera.quaternion.clone(),
      up: system ? this.systemPole(this.stops[this.stop])
        : new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize(),
      orbitRate, radialSpeed,
      endRadius: isReachV18Batch2Encounter(system) ? v18BodyLeaves(system)
        : system ? reachV17Visibility(system) * this.pointRadius(this.stops[this.stop]) : Math.max(offset.length() * (this.stops[this.stop].binaryOverview ? 1.5 : isMoon ? 4 : 6),
        source.radius * (this.stops[next].profile === 'star' ? 300 : 20)),
      duration, elapsed: 0,
    };
    this.placeIncomingSpacecraft(this.stops[next]);
    this.camera.autoOrbit = 0;
    this.stage = 'departure';
    this.onPhaseChange?.();
  }

  /**
   * Near-Earth placement of an incoming ISS or Hubble, once per leg. The departure path is already fixed, so
   * the camera's Earth-relative position at cruise start and its arrival orientation are known, as is the stop
   * that follows. nearEarthDirection chooses from those; nothing here moves the camera.
   */
  private placeIncomingSpacecraft(stop: ReachStop): void {
    if (!isReachNearEarthId(stop.id)) return;
    const d = this.departure!;
    const advance = d.duration * this.time.effectiveRate;
    this.arrivalSystem.update(this.time.jd + advance / DAY_S, this.time.t + advance);
    const earth = this.arrivalSystem.get('earth')!.position;
    const inSolarSystem = this.universe.current.starId === this.arrivalSystem.starId;
    if (!inSolarSystem) this.universe.system(this.arrivalSystem.starId).update(this.time.jd, this.time.t);
    // A departing spacecraft keeps its own placement. Other sources move on their evaluated orbits.
    const placed = isReachNearEarthId(d.source.id) ? nearEarthOffset(this.universe, d.source.id) : null;
    const source = placed ? placed.add(earth)
      : (inSolarSystem ? this.arrivalSystem.get(d.source.id)?.position : undefined)?.clone()
        ?? d.source.position.clone().add(this.universe.current.origin);
    const { offset, orbit } = this.departurePath(d, 1);
    const camera = source.add(offset).sub(earth);
    const after = this.destinationAfter(d.next);
    const next = after && after.id !== 'earth' && !isReachNearEarthId(after.id) ? this.earthDirection(after, earth) : null;
    const craft = this.arrivalSystem.get(stop.id)!;
    placeNearEarth(this.universe, stop.id, nearEarthDirection({
      camera, next, up: this.arrivalUp(d, orbit, camera, stop),
      sun: this.arrivalSystem.star.position.clone().sub(earth).normalize(),
      radiusKm: craft.localPosition.length(), earthRadiusKm: craft.parent!.radius, verticalFovRad: this.verticalFovRad,
    }));
  }

  /** Camera up after the coming flight to a spacecraft, as updateDeparture and goToVantage will leave it. */
  private arrivalUp(d: NonNullable<ReachVoyageDirector['departure']>, orbit: Quaternion, camera: Vector3, stop: ReachStop): Vector3 {
    const back = camera.clone().normalize();
    const orientation = d.orientation.clone().premultiply(orbit);
    const facing = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(back, new Vector3(),
      new Vector3(0, 1, 0).applyQuaternion(orientation)));
    const up = new Vector3(0, 1, 0).applyQuaternion(orientation.slerp(facing, ALIGNMENT.otherWeight));
    return up.addScaledVector(back, -up.dot(back)).normalize()
      .applyAxisAngle(back, this.arrivalRollSteps(stop) * Math.PI / 2);
  }

  /** Direction of a later stop from Earth, at the current epoch; far more precise than the choice needs. */
  private earthDirection(stop: ReachStop, earth: Vector3): Vector3 {
    const solar = this.arrivalSystem.get(stop.id);
    if (solar) return solar.position.clone().sub(earth).normalize();
    const system = this.universe.system(destinationSystem(stop));
    if (system !== this.universe.current) system.update(this.time.jd, this.time.t);
    return system.origin.clone().add(this.destinationPosition(stop, system.origin))
      .sub(this.arrivalSystem.origin).sub(earth).normalize();
  }

  /** The stop that follows `index` on this route, or null at its end. */
  private destinationAfter(index: number): ReachStop | null {
    if (this.route.repeat && this.returnsAlongRoute) {
      const inbound = this.direction === 'inbound';
      return this.stops[index + (inbound ? -1 : 1)] ?? this.stops[index + (inbound ? 1 : -1)] ?? null;
    }
    return this.stops[index + 1] ?? (this.route.repeat ? this.stops[0] : null);
  }

  /**
   * Release a departed spacecraft to its evaluated orbit once it is unresolvable both where it is shown and
   * where it would reappear (the sourceTurn limit, 0.05 px). Never the current stop or the incoming one.
   */
  private retireNearEarthPlacements(): void {
    for (const id of REACH_NEAR_EARTH_IDS) {
      const offset = nearEarthOffset(this.universe, id);
      if (!offset || this.stops[this.stop].id === id || (this.departure && this.stops[this.departure.next].id === id)) continue;
      const body = this.universe.get(id);
      if (body?.parent) {
        const limit = REACH_BODY_TURN_EXTENT * body.radius / REACH_BODY_TURN_RESET_RADIANS;
        const evaluated = body.parent.position.clone().add(body.localPosition);
        if (Math.min(this.camera.position.distanceTo(body.position), this.camera.position.distanceTo(evaluated)) <= limit) continue;
      }
      clearNearEarth(this.universe, id);
    }
  }

  private nextDestinationId(): string {
    if (!this.route.repeat || !this.returnsAlongRoute)
      return this.stops[(this.stop + 1) % this.stops.length].id;
    const ids = this.cycleItineraryVersion !== this.route.version
      ? reachStopIdsForVersion(this.cycleItineraryVersion) : this.stops.map((stop) => stop.id);
    if (!ids) throw new Error('Reach return itinerary is unavailable');
    const index = ids.indexOf(this.stops[this.stop].id);
    if (index < 0) throw new Error('Reach current stop is absent from its cycle');
    if (this.direction === 'outbound' && index === ids.length - 1
      && this.cycleItineraryVersion < this.route.version && this.stop < this.stops.length - 1) {
      this.cycleItineraryVersion = this.route.version;
      return this.stops[this.stop + 1].id;
    }
    return ids[index + (this.direction === 'inbound' ? -1 : 1)]!;
  }

  /** Source-relative camera offset and orbit turn at departure progress `u`. */
  private departurePath(d: NonNullable<ReachVoyageDirector['departure']>, u: number): { offset: Vector3; orbit: Quaternion } {
    const orbitAngle = d.orbitRate * d.duration * (u - u * u + u * u * u / 3);
    const orbit = new Quaternion().setFromAxisAngle(d.up, orbitAngle);
    // Cubic Hermite radius inherits flyby speed and finishes with zero radial speed.
    const startRadius = d.offset.length();
    // A V18 camera pulls back from one planet past its whole system, a factor of thousands, at an even visual pace.
    const radius = v18Motion(this.sourceMotion?.motion)
      ? startRadius * (d.endRadius / startRadius) ** smoothstep(u)
      : startRadius + d.radialSpeed * d.duration * (u - 2 * u * u + u * u * u)
      + (d.endRadius - startRadius) * smoothstep(u);
    return { offset: d.offset.clone().applyQuaternion(orbit).setLength(radius), orbit };
  }

  private updateDeparture(dt: number): void {
    const d = this.departure!;
    const elapsed = Math.min(d.duration, d.elapsed + dt);
    const u = elapsed / d.duration;
    const nextStop = this.stops[d.next];
    // Resolve against the incoming stop while the last departure is still intact.
    let flightDuration: number | undefined;
    if (u >= 1) {
      try {
        flightDuration = this.expeditionTiming
          ? this.resolveTiming('cruise', 0, true, d.next)!
          : this.timing.travel(nextStop);
        if (!Number.isFinite(flightDuration) || flightDuration <= 0) throw new Error('Invalid cruise duration');
      } catch (cause) {
        const detail = cause instanceof Error ? cause.message : 'Timing resolution failed';
        this.cruiseFault = new Error('Cruise timing failed for ' + this.stops[this.stop].id + ' -> '
          + nextStop.id + ': ' + detail, { cause });
        this.cruiseFault.name = 'CruiseTimingError';
        throw this.cruiseFault;
      }
    }
    d.elapsed = elapsed;
    const { offset, orbit } = this.departurePath(d, u);
    this.camera.position.copy(d.source.position).add(offset);

    const orbitOrientation = d.orientation.clone().premultiply(orbit);
    const nextSystem = destinationSystem(nextStop) === this.universe.current.starId
      ? this.universe.current : this.universe.system(destinationSystem(nextStop));
    if (nextSystem !== this.universe.current) nextSystem.update(this.time.jd, this.time.t);
    const direction = nextSystem.origin.clone().add(this.destinationPosition(nextStop, nextSystem.origin))
      .sub(this.universe.current.origin).sub(this.camera.position);
    const up = new Vector3(0, 1, 0).applyQuaternion(orbitOrientation);
    const facing = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), direction, up));
    const star = nextStop.profile === 'star';
    const delay = this.legacyAlignment ? (star ? 0.4 : 0.2) : ALIGNMENT.departureDelay;
    const weight = star ? ALIGNMENT.starWeight : ALIGNMENT.otherWeight;
    this.camera.quaternion.copy(orbitOrientation).slerp(facing, weight * smoothstep((u - delay) / (1 - delay)));

    if (flightDuration === undefined) return;
    this.departure = null;
    this.stop = d.next;
    const stop = this.stops[this.stop];
    if (destinationSystem(stop) !== this.universe.current.starId) {
      const delta = this.universe.switchTo(destinationSystem(stop), this.time.jd, this.time.t);
      const shiftStarted = reachArrivalTraceEnabled() ? performance.now() : 0;
      this.camera.shiftFrame(delta, this.universe.star);
      if (shiftStarted) console.info('[reach-arrival-event]', JSON.stringify({ name: 'camera-frame-shift',
        atMs: Math.round(performance.now()), durationMs: Math.round((performance.now() - shiftStarted) * 100) / 100 }));
    }
    this.retireNearEarthPlacements();
    const point = this.point(stop);
    const destination = point ? null : this.destination(stop);
    const targetPosition = point ?? destination!.position;
    const fromDestination = new Vector3().subVectors(this.camera.position, targetPosition).normalize();
    // Moon approach is on the outside of its parent orbit, with the planet behind the subject.
    const approach = stop.profile === 'moon' && destination!.parent
      ? new Vector3().subVectors(destination!.position, destination!.parent.position).normalize()
      : fromDestination;
    const binary = stop.binaryOverview ? this.binaryOverviewVantage(approach) : null;
    const sagittarius = this.isSagittariusEncounter(stop)
      ? new ReachSagittariusPreview(destination!, this.camera,
        this.sagittariusSequence(this.recipeFor(stop))) : null;
    const sagittariusOffset = sagittarius?.entryOffset;
    const pointVantage = point || stop.developerEncounter ? this.pointVantage(stop, fromDestination) : null;
    const pair = stop.legacyMaintenance && stop.blackHolePresentation
      ? this.lmcClosePose(destination!) : null;
    const blackHoleVantage = pair ? { distanceKm: pair.offset.length(), direction: pair.offset.clone().normalize(), up:pair.up }
      : stop.blackHolePresentation ? reachBlackHoleVantage(destination!, fromDestination, stop.blackHolePresentation) : null;
    const haumeaRing = stop.id === 'haumea' ? destination?.data.rings : undefined;
    const haumeaRingDistance = haumeaRing
      ? reachLandmarkObservationDistance(haumeaRing.outer, this.verticalFovRad) : undefined;
    const craft = stop.profile === 'probe' ? this.craftVantage(stop, flightDuration) : null;
    const distance = craft?.distanceKm ?? blackHoleVantage?.distanceKm ?? pointVantage?.distanceKm ?? sagittariusOffset?.length()
      ?? haumeaRingDistance ?? (point ? reachLandmarkObservationDistance(this.pointRadius(stop), this.verticalFovRad)
      : stop.binaryOverview ? (binary?.distanceKm ?? 0)
      : stop.profile === 'star' || stop.profile === 'sun'
      ? destination!.radius * (effectiveStarPresentation(stop, this.recipeFor(stop)?.revision ?? 1)?.observationDistanceRadii
        ?? stop.starPresentation?.observationDistanceRadii ?? 40)
      : stop.profile === 'probe' ? destination!.radius * 4.5
      : stop.profile === 'moon' ? destination!.radius * 5
      : Math.max(destination!.radius * 3.6, (destination!.data.rings?.outer ?? 0) * 2.2));
    const arrival = craft?.direction ?? blackHoleVantage?.direction ?? pointVantage?.direction ?? sagittariusOffset?.normalize()
      ?? binary?.direction ?? (point || stop.profile === 'star' ? approach
      : this.sunlitArrivalDirection(stop, approach, fromDestination, distance, flightDuration));
    if (haumeaRing) {
      // Keep the measured equatorial plane and open the camera view enough to read the thin ring.
      const pole = destination!.pole;
      const elevation = arrival.dot(pole);
      const minimumOpening = 0.34;
      if (Math.abs(elevation) < minimumOpening) {
        const opening = elevation < 0 ? -minimumOpening : minimumOpening;
        arrival.addScaledVector(pole, -elevation).normalize()
          .multiplyScalar(Math.sqrt(1 - opening * opening)).addScaledVector(pole, opening);
      }
    }
    if (point) {
      this.camera.setReference(this.universe.star);
      this.camera.goToPoint(point, distance, arrival,
        { radius: this.pointRadius(stop) * 0.3, name: this.pointName(stop) },
        flightDuration);
    } else this.camera.goToVantage(destination!, arrival, distance, flightDuration,
      craft?.up ?? blackHoleVantage?.up ?? sagittarius?.up ?? binary?.up, stop.profile !== 'star', true);
    // The stored angle is the arrival orientation. The flight owns the transition from
    // its captured start quaternion, so a restart can reconstruct any point in it.
    if (!this.legacyAlignment) this.camera.autopilot!.alignmentSeconds = alignmentSeconds(flightDuration);
    if (pointVantage?.up) this.camera.autopilot!.up1 = pointVantage.up;
    if ((point || isReachBodyEncounter(stop.developerEncounter)) && pointVantage?.aim) this.camera.autopilot!.pointAim = pointVantage.aim;
    if (pair) this.camera.autopilot!.pointAim = pair.aim;
    if (sagittarius || pointVantage?.up || pair || craft) this.rollQuarterTurns = 0;
    else if (!stop.binaryOverview) {
      const steps = this.arrivalRollSteps(stop);
      this.camera.autopilot!.rollDelta = steps * Math.PI / 2;
      this.rollQuarterTurns = (this.rollQuarterTurns + steps + 4) % 4;
    }
    // The departing layer encounter is no longer drawn once the cruise begins (Stage 04B-1).
    this.sourceMotion = null;
    this.craftRange = null;
    this.stage = 'cruise';
    this.onPhaseChange?.();
  }

  /** Signed quarter turns from the current roll to the arrival roll of the active leg. */
  private arrivalRollSteps(stop: ReachStop): number {
    const steps = (reachArrivalRollQuarterTurns(this.leg!.fromId, stop.id, this.direction, this.roundTripCount)
      - this.rollQuarterTurns + 4) % 4;
    return steps > 2 ? steps - 4 : steps;
  }

  private binaryOverviewVantage(incoming: Vector3) {
    const primary = this.universe.current.get(`s${ALPHA_A_INDEX}-star`);
    const companion = this.universe.current.get(`s${ALPHA_B_INDEX}-star`);
    if (!primary || !companion) return null;
    const separation = companion.position.clone().sub(primary.position);
    const distanceKm = separation.length() * 1.6;
    const direction = this.binaryOverviewDirection(incoming, separation.clone());
    const up = new Vector3().crossVectors(separation, direction).normalize();
    return { distanceKm, direction, up };
  }

  private binaryOverviewDirection(incoming: Vector3, separation: Vector3): Vector3 {
    const axis = separation.normalize();
    const sideways = incoming.clone().addScaledVector(axis, -incoming.dot(axis));
    if (sideways.lengthSq() < 0.01) sideways.copy(this.universe.current.star.pole)
      .addScaledVector(axis, -this.universe.current.star.pole.dot(axis));
    if (sideways.lengthSq() < 0.01) sideways.crossVectors(axis, Math.abs(axis.y) < 0.9
      ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0));
    // A different real line of sight keeps the Large Magellanic Cloud's broad
    // sprite out of the A/B establishing composition. No stellar scale changes.
    return sideways.normalize().applyAxisAngle(axis, 1.2);
  }

  private sunlitArrivalDirection(stop: Stop, proposed: Vector3, incoming: Vector3, distance: number, flightDuration: number): Vector3 {
    if (stop.profile === 'probe' || stop.profile === 'sun') return proposed;

    // Predict once at departure. Keep the chosen endpoint fixed throughout the flight.
    const advance = flightDuration * this.time.effectiveRate;
    this.arrivalSystem.update(this.time.jd + advance / DAY_S, this.time.t + advance);
    const body = this.arrivalSystem.get(stop.id)!;
    const toSun = new Vector3().subVectors(this.arrivalSystem.star.position, body.position).normalize();
    const photographed = PHOTOGRAPHED_SIDE[stop.id];
    if (photographed) {
      const [latitude, longitude] = photographed.slice(0, 2).map(degrees => degrees * Math.PI / 180);
      const sunlit = photographed[2];
      const view = new Vector3(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude),
        -Math.cos(latitude) * Math.sin(longitude)).applyQuaternion(body.rotation);
      // As near to it as the light allows, on the shortest way from the sunlit side.
      const side = view.clone().addScaledVector(toSun, -view.dot(toSun));
      if (view.dot(toSun) < sunlit && side.lengthSq() > 1e-6) view.copy(toSun).multiplyScalar(sunlit)
        .addScaledVector(side.normalize(), Math.sqrt(1 - sunlit ** 2)).normalize();
      if (view.dot(toSun) >= sunlit - 1e-6 && this.moonArrivalClear(stop, view, distance, flightDuration)) return view;
    }
    if (proposed.dot(toSun) >= MIN_SUNLIT_DOT) return proposed;

    // Closest three-quarter direction to the existing composition. An incoming
    // tangent resolves the rare case where the original direction is anti-solar.
    const tangent = proposed.clone().addScaledVector(toSun, -proposed.dot(toSun));
    if (tangent.lengthSq() < 1e-6) tangent.copy(incoming).addScaledVector(toSun, -incoming.dot(toSun));
    if (tangent.lengthSq() < 1e-6) tangent.copy(body.pole).addScaledVector(toSun, -body.pole.dot(toSun));
    if (tangent.lengthSq() < 1e-6) tangent.crossVectors(Math.abs(toSun.x) < 0.9
      ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), toSun);
    tangent.normalize();
    const vantage = (side: Vector3) => toSun.clone().multiplyScalar(TARGET_SUNLIT_DOT)
      .addScaledVector(side, Math.sqrt(1 - TARGET_SUNLIT_DOT ** 2)).normalize();
    const preferred = vantage(tangent);
    if (stop.profile !== 'moon' || this.moonArrivalClear(stop, preferred, distance, flightDuration)) return preferred;

    // Keep the same phase angle while looking for a parent-safe side of the moon.
    for (let step = 1; step <= 12; step++) {
      for (const sign of [1, -1]) {
        const side = tangent.clone().applyAxisAngle(toSun, sign * step * Math.PI / 12);
        const alternative = vantage(side);
        if (this.moonArrivalClear(stop, alternative, distance, flightDuration)) return alternative;
      }
    }
    return proposed;
  }

  /** Observing distance of the pointed spacecraft in view; see steadyCraft. */
  private craftRange: { id: string; km: number } | null = null;

  /** Where the flight to a pointed spacecraft ends, predicted once for the time of arrival. */
  private craftVantage(stop: Stop, flightDuration: number) {
    const advance = flightDuration * this.time.effectiveRate;
    this.arrivalSystem.update(this.time.jd + advance / DAY_S, this.time.t + advance);
    return reachCraftVantage(this.arrivalSystem.get(stop.id)!);
  }

  private moonArrivalClear(stop: Stop, direction: Vector3, distance: number, flightDuration: number): boolean {
    const current = this.body(stop.id);
    const offset = this.camera.position.clone().sub(current.position);
    const startDirection = offset.clone().normalize();
    const angle = Math.acos(Math.min(1, Math.max(-1, startDirection.dot(direction))));
    const sine = Math.sin(angle);
    const advance = flightDuration * this.time.effectiveRate;

    // Sample the same radial and angular easing as CameraController's fixed
    // vantage flight, using the moon and parent at each predicted time.
    for (let i = 0; i <= 32; i++) {
      const raw = i / 32;
      const progress = raw < 0.25 ? raw * smoothstep(raw / 0.25) : raw;
      const s = smoothstep(progress);
      const radius = Math.exp((1 - s) * Math.log(Math.max(offset.length(), 1e-3)) + s * Math.log(distance));
      const flightDirection = angle < 1e-4 ? startDirection.clone()
        : startDirection.clone().multiplyScalar(Math.sin((1 - s) * angle) / sine)
          .addScaledVector(direction, Math.sin(s * angle) / sine);
      this.arrivalSystem.update(this.time.jd + advance * raw / DAY_S, this.time.t + advance * raw);
      const moon = this.arrivalSystem.get(stop.id)!;
      const parent = moon.parent!;
      const camera = moon.position.clone().addScaledVector(flightDirection, radius);
      if (camera.distanceTo(parent.position) <= parent.radius * 1.1) return false;

      if (i === 32) {
        const toMoon = moon.position.clone().sub(camera);
        const toParent = parent.position.clone().sub(camera);
        if (toParent.length() < toMoon.length()) {
          const separation = toMoon.angleTo(toParent);
          const apparentRadii = Math.asin(Math.min(1, moon.radius / toMoon.length()))
            + Math.asin(Math.min(1, parent.radius / toParent.length()));
          if (separation < apparentRadii) return false;
        }
      }
    }
    return true;
  }

  private body(id: string): CelestialBody {
    const body = this.universe.get(id);
    if (!body) throw new Error(`Reach destination missing: ${id}`);
    return body;
  }

  private developerPose(stop: Stop, progress: number) {
    const encounter = stop.developerEncounter!;
    if (isReachV18Batch2Encounter(encounter)) return this.bodyPose(stop, encounter, progress * reachV17Hold(encounter));
    const point = this.point(stop);
    const center = point ?? this.destination(stop).position;
    const radius = point ? this.pointRadius(stop)
      : isReachStage3Encounter(encounter) ? reachStage3BodyRadiusKm(encounter) : this.destination(stop).radius;
    const ref = destinationRef(stop);
    const pole = ref.kind === 'galaxy' ? new Vector3().setFromMatrix3Column(
      this.universe.galaxies.model(reachGalaxyIndex(this.universe.galaxies, ref.galaxyId)).basis, 1).normalize() : undefined;
    // A V14 preview reverses the route at arrival, within the same authored shot.
    const turnaround = this.returnsAlongRoute && stop.id.startsWith('l-v14-') && this.stops.at(-1)?.id === stop.id;
    const absolute = center.clone().add(this.universe.current.origin).divideScalar(PARSEC_KM);
    const inbound = this.direction === 'inbound' && !turnaround;
    // A spatial revision with its own camera runs only that definition; revision 1 runs the accepted pose code.
    const camera = this.spatialCamera(stop);
    const choreographySeconds = this.surveyChoreographySeconds(encounter);
    return camera ? camera.pose({ encounterId: encounter, center: absolute, radius, verticalFovRad: this.verticalFovRad,
      progress, inbound, pole }) : reachDeveloperPose(encounter, absolute, radius, this.verticalFovRad, progress, inbound, pole,
      choreographySeconds === undefined ? undefined : { choreographySeconds });
  }

  private surveyChoreographySeconds(encounter: ReachDeveloperEncounter): number | undefined {
    const revision = this.activeRevision?.revision;
    if (encounter === 'bootes-void' && revision === 3) {
      if (this.stage === 'departure' && this.sourceMotion?.motion === SURVEY_BOOTES_LEAVING_CROWD_ID && this.departure)
        return this.sourceMotion.seconds + this.departure.elapsed;
      if (this.stage === 'observe' && this.completedDemonstration > 0)
        return BOOTES_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS + Math.max(0, this.observeDuration - this.observeLeft);
    }
    if (encounter === 'coma-inside-crowd' && REACH_V18_INTEGRATION_COMA && revision === 1) {
      if (this.stage === 'departure' && this.sourceMotion?.motion === SURVEY_COMA_INSIDE_CROWD_ID && this.departure)
        return this.sourceMotion.seconds + this.departure.elapsed;
      if (this.stage === 'observe' && this.completedDemonstration > 0)
        return COMA_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS + Math.max(0, this.observeDuration - this.observeLeft);
      // Coma has no earlier accepted pose: the approach, arrival and 46 s demonstration
      // run the 05B-3B path from its start, so the dwell bridge at 46 s is continuous.
      if (this.stage === 'observe') return Math.max(0, this.observeDuration - this.observeLeft);
      return 0;
    }
    return undefined;
  }

  /**
   * The executable camera of the spatial revision this stop runs: the saved or active revision during
   * the visit, otherwise the revision a new visit would select (the approach aims at its first pose).
   * Undefined for revision 1, which runs the accepted encounter pose code.
   */
  private spatialCamera(stop: Stop): SpatialCameraDefinition | undefined {
    const revision = recipeRevision(this.recipeFor(stop), stop.id);
    return revision?.kind === 'spatial' ? revision.camera : undefined;
  }

  /** Whether the departed body could still cover any visible fraction of a pixel (see sourceTurn). */
  private sourceTurnVisible(): boolean {
    const body = this.sourceTurn && this.universe.get(this.sourceTurn.bodyId);
    if (!body) return false;
    const distance = this.camera.position.distanceTo(body.position);
    return distance <= 0 || REACH_BODY_TURN_EXTENT * body.radius / distance >= REACH_BODY_TURN_RESET_RADIANS;
  }

  private updateDeveloperPose(stop: Stop, progress: number): void {
    const pose = this.developerPose(stop, progress);
    this.camera.position.copy(this.point(stop) ?? this.destination(stop).position).add(pose.offset);
    this.camera.quaternion.setFromRotationMatrix(pose.orientation);
  }

  private usesAuthoredPointAim(stop: Stop): boolean {
    return stop.developerEncounter === 'whirlpool-companion' || stop.id.startsWith('l-v13-')
      || (stop.developerEncounter !== undefined
        && (isReachV17Encounter(stop.developerEncounter) || isReachV16Stage4Encounter(stop.developerEncounter) || isReachV16Stage3Encounter(stop.developerEncounter) || isReachV16Stage2Encounter(stop.developerEncounter) || isReachV16Encounter(stop.developerEncounter) || isReachV15Encounter(stop.developerEncounter) || isReachV14Stage1Encounter(stop.developerEncounter) || isReachV14Stage2Encounter(stop.developerEncounter)
          || isReachV14Stage3Encounter(stop.developerEncounter) || isReachV14Stage4Encounter(stop.developerEncounter)));
  }

  private pointVantage(stop: Stop, incoming: Vector3): {
    direction: Vector3; distanceKm: number; up?: Vector3; aim?: Vector3;
  } | null {
    if (stop.developerEncounter) {
      const pose = this.developerPose(stop, 0);
      return { distanceKm: pose.offset.length(), direction: pose.offset.normalize(), up: pose.up,
        aim: this.usesAuthoredPointAim(stop) ? pose.aim : undefined };
    }
    const ref = destinationRef(stop);
    if (ref.kind === 'galaxy') {
      const model = this.universe.galaxies.model(reachGalaxyIndex(this.universe.galaxies, ref.galaxyId));
      if (stop.legacyMaintenance && stop.id === 'galaxy:g24') return reachSombreroVantage(model,this.verticalFovRad);
      return stop.encounterImage ? reachImageVantage(model, stop.encounterImage, this.verticalFovRad)
        : reachGalaxyVantage(model, incoming, this.verticalFovRad, stop.galaxyPresentation);
    }
    if (stop.id !== NGC1850_STOP.id) return null;
    return { ...reachImageAxes(this.universe.landmark(stop.id)!.positionPc),
      distanceKm: reachLandmarkObservationDistance(this.pointRadius(stop), this.verticalFovRad) };
  }

  private point(stop: ReachStop): Vector3 | null {
    const ref = destinationRef(stop);
    if (ref.kind === 'galaxy') return this.universe.galaxies.position(reachGalaxyIndex(this.universe.galaxies, ref.galaxyId))
      .multiplyScalar(PARSEC_KM).sub(this.universe.current.origin);
    if (ref.kind !== 'landmark') return null;
    const landmark = this.universe.landmark(ref.landmarkId);
    if (!landmark || landmark.systemId !== null) throw new Error(`Reach landmark missing: ${ref.landmarkId}`);
    return landmark.positionPc.clone().multiplyScalar(PARSEC_KM).sub(this.universe.current.origin);
  }

  private pointRadius(stop: ReachStop): number {
    const ref = destinationRef(stop);
    if (ref.kind === 'galaxy') return this.universe.galaxies.radius[reachGalaxyIndex(this.universe.galaxies, ref.galaxyId)] * PARSEC_KM;
    if (ref.kind !== 'landmark') throw new Error(`Reach destination is not a point: ${stop.id}`);
    return this.universe.landmark(ref.landmarkId)!.def.radiusPc * PARSEC_KM;
  }

  private pointName(stop: ReachStop): string {
    const ref = destinationRef(stop);
    return stop.label ?? (ref.kind === 'galaxy'
      ? this.universe.galaxies.name(reachGalaxyIndex(this.universe.galaxies, ref.galaxyId))
      : this.universe.landmark(stop.id)!.def.name);
  }

  private pointSource(stop: ReachStop): { id: string; position: Vector3; radius: number } {
    return { id: stop.id, position: this.point(stop)!, radius: this.pointRadius(stop) * 0.3 };
  }

  private destinationPosition(stop: ReachStop, origin: Vector3): Vector3 {
    const ref = destinationRef(stop);
    return ref.kind === 'galaxy'
      ? this.universe.galaxies.position(reachGalaxyIndex(this.universe.galaxies, ref.galaxyId)).multiplyScalar(PARSEC_KM).sub(origin)
      : ref.kind === 'landmark'
      ? this.universe.landmark(ref.landmarkId)!.positionPc.clone().multiplyScalar(PARSEC_KM).sub(origin)
      : this.destination(stop).position;
  }

  private destination(stop: ReachStop): CelestialBody {
    const ref = destinationRef(stop);
    if (ref.kind === 'landmark' || ref.kind === 'galaxy') throw new Error(`Reach point has no body: ${stop.id}`);
    const systemId = ref.kind === 'star' ? ref.starId : ref.systemId;
    const system = systemId === this.universe.current.starId
      ? this.universe.current : this.universe.system(systemId);
    const body = ref.kind === 'star' ? system.star : system.get(ref.bodyId);
    if (!body) throw new Error(`Reach destination missing: ${stop.id}`);
    return body;
  }

  /** Evaluated position for distance accounting, without any presentation placement. */
  private scientificPosition(stop: ReachStop, origin: Vector3): Vector3 {
    if (!isReachNearEarthId(stop.id)) return this.destinationPosition(stop, origin);
    const body = this.destination(stop);
    return body.parent!.position.clone().add(body.localPosition);
  }

  private makeLeg(fromId: string, toId: string): ReachDistanceLeg {
    const navigation = this.route.navigation;
    if (navigation) {
      const departureJd = this.time.jd;
      const astronomicalEpochJdTdb = navigation.astronomicalEpochJdTdb?.();
      const epoch = astronomicalEpochJdTdb ?? departureJd;
      const snapshot = navigation.snapshotLeg?.(fromId, toId, epoch);
      return { fromId, toId, departureJd,
        ...(astronomicalEpochJdTdb === undefined ? {} : { astronomicalEpochJdTdb }),
        ...(snapshot ? { snapshot } : {}),
        distanceKm: snapshot ? recalibratedLegKm(snapshot.from, snapshot.to)
          : reachNavigationLegKm(navigation, fromId, toId, epoch) };
    }
    const from = this.stops.find((stop) => stop.id === fromId)!;
    const to = this.stops.find((stop) => stop.id === toId)!;
    const sourceSystem = destinationSystem(from) === this.universe.current.starId
      ? this.universe.current : this.universe.system(destinationSystem(from));
    const targetSystem = destinationSystem(to) === this.universe.current.starId
      ? this.universe.current : this.universe.system(destinationSystem(to));
    if (targetSystem !== this.universe.current) targetSystem.update(this.time.jd, this.time.t);
    return { fromId, toId, departureJd: this.time.jd,
      distanceKm: geometricLegKm(sourceSystem.origin, this.scientificPosition(from, sourceSystem.origin),
        targetSystem.origin.clone().sub(sourceSystem.origin).add(this.scientificPosition(to, targetSystem.origin))) };
  }
}
